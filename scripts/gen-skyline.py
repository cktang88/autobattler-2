"""Trace the mountain belts seen above the fog in low battle shots.

Run with numpy, scipy and Pillow. Azimuth zero looks toward the primary
light. Each column spans one line of sight, from the foothills through
successive ranges, at a constant ratio of patch size to distance.
"""
from pathlib import Path
import sys
import numpy as np
from scipy.ndimage import map_coordinates, zoom
from PIL import Image

WIDTH, DEPTH, ROWS = 8192, 2900, 384
STEP = 2*np.pi/WIDTH
OUT = Path(__file__).resolve().parents[1]/'public/assets/maps/relief'
MAPS = {'steppe': 16, 'basin': 5, 'bastion': 32, 'plains': 6}

def limit(x):
    return np.clip(x, 0., 1.)

def beds(map_id, rng):
    def octave(n):
        size = round(n*DEPTH/WIDTH)
        lattice = rng.standard_normal((size, n)).astype('f')
        return zoom(lattice, (DEPTH/size, WIDTH/n), order=3 if n<256 else 1,
                    grid_mode=True, mode='grid-wrap')

    # A coastal fault, loess plateau, grassy escarpment and glacial divide.
    # Each uses the same log-polar survey but different weathering. Let
    # higher ridgelines rise through the valleys in the foreground range.
    run = np.arange(DEPTH, dtype='f')[:, None]/DEPTH
    spine = octave(8)
    shoulders = octave(13)
    upland = .27*spine + .24*shoulders + .22*octave(24)
    hills = .04*np.sin(14*run + shoulders*.5) + .59*upland
    if map_id == 'basin':
        hills = .82*np.tanh(hills*2.8) + .27*hills
    # Ridge noise with a positive feedback term. Deep valleys collect
    # fine material, the crumbling rock faces carry finer drainage cuts.
    detail = np.zeros((DEPTH, WIDTH), dtype='f')
    high = 1.
    for index, count in enumerate([27, 52, 111, 217, 465, 862, 1760]):
        spurs = 1.-limit(np.abs(octave(count))*.68)
        cut = spurs*spurs
        detail += (.52**index)*(cut-.31)*high
        high = .34+.66*limit(cut*1.47)
    # Relief starts as a slope from the camera. Cut broad passes through
    # the belts, with streams bending across the nearer shelves. Leave
    # some room for aircraft to clear the skyline against open sky.
    elevation = .038 + .11*run + .023*np.cos(14*run+3.3)
    erosion = detail*.042
    if map_id == 'basin':
        h = .038 + .096*run + hills*.067 + erosion*.84
    elif map_id == 'plains':
        h = elevation*.77 + .061*hills + erosion*.51
    elif map_id == 'bastion':
        h = elevation*.88 + .098*hills + erosion
    else:
        h = elevation + .128*hills + erosion*1.47
    az = (np.arange(WIDTH, dtype='f')+.5)*STEP
    phase = rng.uniform(0,2*np.pi)
    bend = az+.036*shoulders+.055*np.sin(7*run)
    passes = .51+.32*np.sin(5*bend+phase)+.23*np.sin(11*bend-phase)+.1*np.sin(23*bend)
    cuts = limit(passes)*(.27+.73*limit(run*4))
    h -= .092*cuts + .021*limit(.88*spine+shoulders*.52)
    # Clear the foreground and taper off before the far end of the survey.
    h -= .094*limit(1-run*6)**2+.145*limit((run-.895)*9)**2
    # Convert to height before tracing the terrain shadows and strata.
    h = h*np.exp(STEP*DEPTH*run)
    if map_id == 'basin':
        # Bands of soft sediment beneath hard projecting caps.
        h -= .0025*np.sin(149*h+spine) + .0052*np.sin(72*h+shoulders*.71)
    h += (.00065 if map_id=='plains' else .00025)*octave(3402)
    return h.astype('f')

def survey(map_id):
    rng = np.random.default_rng(MAPS[map_id])
    h = beds(map_id, rng)
    # First intersection of every elevating ray. Reproject onto a single
    # vertical cylinder at the same tangent scale as the in-game horizon.
    distances = np.exp(STEP*np.arange(DEPTH, dtype='f'))
    z = h / distances[:, None]
    visible = np.maximum.accumulate(z, axis=0)
    slope = ((np.arange(ROWS, dtype='f')+.5)*(.27/ROWS))[::-1]
    index = np.stack([np.searchsorted(row, slope) for row in visible.T], axis=1)
    # Store the fraction of the top angular texel covered by rock.
    # Shade a grazing pixel using the summit rather than the far plane.
    valid = limit((visible[-1] - slope[:, None])*(ROWS/.27)+.5)
    index = np.where(index == DEPTH, np.argmax(z, axis=0), index)
    index = index.clip(1, DEPTH-2)
    column = np.arange(WIDTH)
    d = distances[index]
    height = h[index,column]
    az = (column.astype('f')+.5)*STEP
    side, front = np.sin(az), np.cos(az)
    right = (h[index,(column+1)%WIDTH]-h[index,column-1])/(2*d*STEP)
    rise = (h[index+1,column]-h[index-1,column])/(2*d*STEP)
    up = 1./np.sqrt(1.+right**2+rise**2)
    sun = .53 if map_id=='bastion' else .60
    cosine = (right*side-rise*front+sun)*up/np.sqrt(1.+sun**2)

    # Trace toward the sun through the actual height field. Near the
    # lit/shaded boundary let a little skylight into the penumbra.
    horizon = np.zeros_like(height)-1.
    for step in np.geomspace(.0038, 2.45, 22, dtype='f'):
        x, y = side, front+step
        ratio = np.sqrt(x*x+y*y)
        probe = index+np.log(ratio)/STEP
        angle = (np.arctan2(x,y)/STEP-.5)%WIDTH
        ridge = map_coordinates(h, (probe, np.broadcast_to(angle, probe.shape)),
                                mode='grid-wrap', order=1, prefilter=False)
        clearance = (ridge-height)/(step*d)
        horizon = np.maximum(horizon, np.where((probe>0)&(probe<DEPTH-1),clearance,-1.))
    lit = limit((sun-horizon)*8+.5)
    # Encode atmospheric distance, illumination and exposed material.
    # The snow line crosses discontinuous faces at a common altitude.
    if map_id == 'steppe':
        deposit = limit((height-.27+up*.139)*9)*limit((up-.34)*3.7)
    elif map_id == 'basin':
        deposit = limit(.37+.14*np.sin(height*201)+.13*np.sin(height*87)+.37*up)
    elif map_id == 'plains':
        deposit = limit(.8*up+.28*np.sin(17*height)-.11)
    else:
        deposit = limit(.54*up+.34*np.sin(height*21)+.18*np.sin(height*64))
    light = .052 + .131*up + limit(cosine)*lit*.84
    shot = np.stack([index/DEPTH, light, deposit, valid], axis=2)
    # Premultiply before filtering. The runtime unpacks the visible
    # fraction after bilinear interpolation at the true angular bearing.
    shot[:,:,:3] *= valid[:,:,None]
    return limit(shot)

if __name__ == '__main__':
    for key in sys.argv[1:] or MAPS:
        pixels = survey(key)
        small = pixels.reshape(ROWS//2,2,WIDTH//2,2,4).mean(axis=(1,3))
        for suffix, data in [('-range', small), ('-range-hd', pixels)]:
            filename = OUT / (key+suffix+'.webp')
            Image.fromarray(np.uint8(data*255+.5)).save(filename, quality=91, method=6)
            print(filename.name, filename.stat().st_size, flush=True)
