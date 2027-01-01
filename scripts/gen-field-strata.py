"""Bake theatre-scale geology, route wear and old impacts. Run at repo root.
The flight surface stays planar. Visual relief sits below the driving line.
Dependencies: numpy, scipy, Pillow.
"""
import json
import numpy as np
craters={}
from scipy.ndimage import zoom, gaussian_filter
from PIL import Image
from pathlib import Path
N=1536
path=Path('public/assets/maps/relief')
def sat(a):
    return np.clip(a,0,1)
def cloud(k):
    return zoom(rng.standard_normal((k,k)).astype('f'), N/k, order=1 if k>200 else 3)
def bell(x):
    return np.exp(-x*x)

def impact(wear, dx, dy, r, rough, sand, rng, deck):
    """A weathered impact below the driving surface. Local fracture
    fields break up the lip without a polar seam or repeating spokes.
    Separate RNG so changes to erosion never move the 3D ejecta."""
    def broken(scale):
        # Correlated, band-limited displacement in world metres.
        a=rng.standard_normal(dx.shape).astype('f')
        return gaussian_filter(a,scale)*(scale*3.43)
    fall=rng.uniform(.0,2*np.pi)
    axis_x,axis_y=np.cos(fall),np.sin(fall)
    along=(axis_x*dx+axis_y*dy)/r
    cross=(axis_x*dy-axis_y*dx)/r
    # A glancing blow folds one edge and carries rubble downrange.
    aspect=rng.uniform(.65,.94)
    a=along+.073*broken(2.5)+.052*rough
    b=cross/aspect+.068*broken(3.4)+.033*rough
    dist=np.hypot(a,b)
    broken_lip=broken(2.)
    d=dist+.028*broken_lip+.041*sand
    rim=sat(.59+.17*along+.29*broken_lip+.22*rough)
    bowl=sat(1.-d*d)
    chip=bell((d-.89)/.24)
    outer=bell((d-1.04)/.56)
    spray=bell((along-.92)/.96)*bell(cross/.57)*sat(.4+.44*rough+.36*sand)
    # Convoys grind down the ridges, carrying soot out of the lane.
    preserved=sat(rng.uniform(.65,1.)-.81*wear)
    # Old pavement spalls into plates and fills with grit. Open ground
    # retains deeper cuts and a more pronounced displaced soil crest.
    height=min(.24 if deck else .34,r*.16)*preserved*(
        (.34 if deck else .51)*chip*rim-bowl*(.64 if deck else .9)
        +.103*rough*outer+.069*spray)
    stain=preserved*(.53*bowl+.13*outer+.3*spray)*sat(.83+.27*rough+.16*sand)
    debris=(.21*outer+.52*chip*rim+.25*spray+.1*bowl)*preserved
    return height,stain,debris

def generate(kind, seed):
    global rng
    rng=np.random.default_rng(seed)
    v,u=np.mgrid[-48:48:N*1j,-48:48:N*1j].astype('f')
    large=cloud(6)
    ridge=cloud(14)
    chips=cloud(320)*.53+cloud(680)*.4+cloud(N)*.3
    rock=cloud(41)*.42+cloud(97)*.31+cloud(154)*.17+chips*.42
    warp=ridge*1.6+rock*.8
    # The theatre is crossed diagonally by a broken fault, with shelves
    # at each side. Former roads cut through it along the direction of travel.
    axis=v+.46*u+6*np.sin(u*.124)+warp
    rim=sat((np.abs(v)-29+5*large+warp)*.104)
    shelves=sat((np.abs(axis)-9)*.13)*sat((22-np.abs(axis))*.22)
    channel=np.abs(v-13*np.sin(u*.072+1.4)-warp)
    runoff=sat(1-channel/6)
    zone=sat(.3+large*.26+ridge*.17+rim*.58+shelves*.46+rock*.25)
    height=.16*zone+.25*rim+.05*large+zone*(.08*ridge+.095*rock)+chips*.009
    # Interleaved ridges, windswept loess and broken crust.
    if kind=='basin':
        height+=.055*np.sin(.68*v+.21*u+ridge+rock*.17)*zone
    if kind=='steppe':
        height+=.041*np.abs(np.sin(.84*u+.49*v+warp*.42))*zone
    if kind=='bastion':
        zone=sat((np.abs(v)-34+warp*1.45)*.16+shelves*.64+runoff*.38+.19*large+.2*rock)
        height=height*.22+zone*(rock*.14+.08*ridge)
    wear=np.zeros_like(u)
    for lane,turn in [(-28,5),(-9,-4),(17,8),(32,3)]:
        d=np.abs(v-lane-turn*np.sin(u*.055+lane)+.5*ridge+.12*rock)
        road=bell(d/3.2)
        height*=1-.78*road
        zone*=1-.8*road
        wear+=.28*road+.36*bell((d-1.35)/.28)
    # Correlated clusters of shell holes, ejected debris and directional scars.
    weather=np.random.default_rng(seed+2871)
    rings=craters[kind]=[]
    soot=np.zeros_like(u)
    for j in range(23):
        cx,cy=rng.uniform(-35,35),rng.uniform(-45,45)
        for q in range(4):
            x,y=cx+rng.normal()*3,cy+rng.normal()*3
            r=rng.uniform(1.55,3.65) if q==0 else rng.uniform(.29,1.25)
            if abs(x)>47 or abs(y)>47:continue
            if r>1.25:
                rings.append([round(x,2),round(y,2),round(r,2)])
            def bound(p):
                return slice(max(0,int((p+48-r*2.7)*16)),int((p+48+r*2.7)*16))
            s=bound(y),bound(x)
            dx,dy=u[s]-x,v[s]-y
            relief,stain,debris=impact(wear[s],dx,dy,r,rock[s],chips[s],weather,kind=='bastion')
            height[s]+=relief
            soot[s]+=stain
            zone[s]+=debris
    height-=.06*wear
    gy,gx=np.gradient(gaussian_filter(height,1.18)*16)
    relief=np.clip(.49-gy*.38+gx*.31,.03,.96)
    cavity=gaussian_filter(height,13)-height
    light=relief-.84*np.maximum(cavity,0)-.115*soot+.09*wear+.028*chips
    film=sat(.13+runoff*.9+.27*large+.19*ridge+rock*.2-.3*zone+.31*soot)
    data=np.stack([sat(zone),sat(light),film],axis=2)
    Image.fromarray((data*255).astype('uint8')).save(path/(kind+'-strata.webp'),quality=89,method=5)
for seed,kind in enumerate(('bastion','plains','steppe','basin')):
    generate(kind,seed+472)

Path('src/client/proto3d/impacts.ts').write_text('// Generated by scripts/gen-field-strata.py\nexport const impacts = {\n'+''.join('  '+k+': '+json.dumps(v)+',\n' for k,v in craters.items())+'};\n')
