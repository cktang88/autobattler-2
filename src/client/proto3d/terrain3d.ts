import { groundSkin, skinDeclarations, skinFragment, skinReady } from './groundSkin.ts';
import { deckDeclarations, rainFilm, rippleNormal, deckGlimmer } from './deckWater.ts';
import { sunScale, readSun, groundFilter, groundLights } from './groundShadow.ts';
import { rangeLights, rangeLightFragment } from './rangeLights.ts';
import { ejecta } from './ejecta.ts';
// Battlefield terrain: fbm-based albedo + height (dirt, sand, gravel, scrub, tire tracks, craters, scorch), a shader
// micro-detail layer for close zoom, instanced rocks / stones / scrub, concrete barriers, and a faint gameplay grid.
// buildTerrain(w, h) is independent of any scene: add the returned group wherever it is needed (centred on the origin).

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { landmarks, type Biome } from './landmarks.ts';
import { haulRoad, roadProfile } from './haulRoad.ts';
import { grassBanks, paintGrassBanks } from './grassBanks.ts';
import { Bld } from './geo.ts';
import { paint, rng } from './materials.ts';
import type { FieldSurface } from '../render3d/fieldSurface.ts';

export interface TerrainOpts {
  surface?: FieldSurface;
  seed?: number;
  biome?: Biome;
  /** pixels per cell for the albedo/height maps */
  ppc?: number;
  grid?: boolean;
  /** fraction of the width used by each deployment zone (0 = none) */
  zoneFrac?: number;
  /** keep-out test for large props (x, z in world cells) */
  keepOut?: (x: number, z: number) => boolean;
  props?: boolean;
}

export interface Terrain { group: THREE.Group; ground: THREE.Mesh }

function makeNoise(seed: number) {
  const N = 256;
  const r = rng(seed);
  const lat = new Float32Array(N * N);
  for (let i = 0; i < lat.length; i++) lat[i] = r();
  const at = (x: number, y: number) => lat[((y & 255) << 8) | (x & 255)];
  const noise = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const fbm = (x: number, y: number, oct = 5) => {
    let s = 0, amp = 0.5, f = 1, n = 0;
    for (let i = 0; i < oct; i++) { s += amp * noise(x * f, y * f); n += amp; amp *= 0.5; f *= 2.03; }
    return s / n;
  };
  return { noise, fbm };
}
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function makeMaps(w: number, h: number, pad: number, o: Required<Pick<TerrainOpts, 'seed' | 'ppc' | 'grid' | 'zoneFrac' | 'biome'>>) {
  const PPC = o.ppc;
  const IW = Math.round(w * PPC), IH = Math.round(h * PPC); // interior (field) size in px
  w += pad * 2; h += pad * 2;
  const W = Math.round(w * PPC), H = Math.round(h * PPC);
  const { fbm, noise } = makeNoise(o.seed);
  const r = rng(o.seed + 5);
  const albedo = document.createElement('canvas'); albedo.width = W; albedo.height = H;
  const height = document.createElement('canvas'); height.width = W; height.height = H;
  const ga = albedo.getContext('2d')!, gh = height.getContext('2d')!;
  const ia = ga.createImageData(W, H), ih = gh.createImageData(W, H);
  // The runtime tints these by the biome's mid tone. Vary the *relationship*
  // of the colours as well: broken loess, exposed loam, or slate under rime.
  const frost = o.biome === 'steppe', grass = o.biome === 'plains';
  const soil = frost ? [99, 92, 76] : grass ? [141, 101, 89] : [98, 89, 71];
  const cover = frost ? [147, 136, 112] : grass ? [126, 111, 91] : [130, 117, 91];
  const k = 1 / PPC;
  // Freight routes widen into cuts in the perimeter. Precompute each
  // centreline once. Paint the ruts into both maps before the old craters.
  const roads = !o.grid;
  const east = roadProfile(H,PPC,pad,h-pad*2,w-pad*2,true,o.biome);
  const north = roadProfile(W,PPC,pad,w-pad*2,h-pad*2,false,o.biome);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const cx = x * k, cy = y * k;
      // Bend strata along the contour. Wind streaks break into patches at
      // the edge of exposed ground. A single mask drives height and colour.
      // Wind-packed snow sweeps diagonally across the valley. Silt
      // travels down the washes in the quarry. Neither follows the
      // mottled footprint of pasture on the other side of the range.
      const across = frost ? cy-.39*cx : grass ? cy : cy+.71*cx;
      const land = grass ? fbm(cx*.063,cy*.079,4) : fbm(cx*.039,across*.098,4);
      const fold = fbm(cx*(frost ? .094 : .244)+11,across*.28 + land*2,3);
      const wind = noise(cx * (frost ? .13 : .31), across*(frost ? 1.07 : 1.4)+fold*(frost ? 1.22 : 3));
      const grain = noise(x * 0.91, y * 0.91);
      const edge = land + (fold - 0.5) * 0.59 + (wind - 0.5) * (frost ? 0.25 : 0.10) + (grain - 0.5) * 0.09;
      const weight = sm(frost ? 0.28 : 0.24, frost ? 0.57 : 0.64, edge);
      // Fade the field bake into a dark base beyond the rim. This hides
      // the UV compression while the scanned layer continues in world space.
      const field = sm(3, pad, Math.min(cx, cy, w - cx, h - cy));
      const gain = 1 + (grain - 0.5) * 0.11 + (fold - 0.5) * 0.23 + (wind - 0.5) * (grass ? 0.03 : 0.09);
      const i = (y * W + x) * 4;
      ia.data[i] = 82 * (1 - field) + field * (soil[0] + (cover[0] - soil[0]) * weight) * gain;
      ia.data[i + 1] = 74 * (1 - field) + field * (soil[1] + (cover[1] - soil[1]) * weight) * gain;
      ia.data[i + 2] = 61 * (1 - field) + field * (soil[2] + (cover[2] - soil[2]) * weight) * gain;
      ia.data[i + 3] = 255;
      let hv = 128 + field * (-40 + weight * 40 + fold * 30 + (grain - 0.5) * 8);
      if (roads) {
        const a = (cx+.5*k-east.center[y])*east.normal[y];
        const b = (cy+.5*k-north.center[x])*north.normal[x];
        const road = Math.abs(a)<Math.abs(b);
        const offset = Math.abs(road ? a : b);
        if (offset < 3.45) {
          // The packed approach flares toward the ends. Across the
          // field a lightly used branch breaks up into parallel ruts.
          const gate = 1-sm(pad+2,pad+16,road ? Math.min(cy,h-cy) : Math.min(cx,w-cx));
          const edge = offset+(fold-.5)*.83+(grain-.5)*.48+(wind-.5)*.32;
          const wear = 1-sm(1.03+.63*gate,2.38+.46*gate,edge);
          const nose = offset-.81+(fold-.5)*.22;
          const rut = 1-sm(.058,.28,Math.abs(nose)+(grain-.5)*.1);
          const shoulder = 1-sm(.04,.38,Math.abs(edge-1.98-.43*gate));
          const secondary = road===grass;
          const pack = field*(1-(secondary ? .43 : .07)*(1-gate))*(.83+.25*fold+.09*wind);
          const strength = pack*(.69*wear+.19*rut);
          const luma = (grass ? 81 : frost ? 92 : 105)+21*fold+28*(grain-.5)-rut*22;
          ia.data[i] += (luma * (grass ? 1.38 : 1) - ia.data[i]) * strength;
          ia.data[i+1] += (luma * .91 - ia.data[i+1]) * strength;
          ia.data[i+2] += (luma * .82 - ia.data[i+2]) * strength;
          // Opaque terrain has a spare channel. Restore full opacity
          // after decoding compaction in the ground material.
          ia.data[i+3]=255-170*pack*(.64*wear+.32*rut);
          hv += pack * (shoulder*14-wear*16-rut*24);
        }
      }
      ih.data[i] = ih.data[i + 1] = ih.data[i + 2] = hv; ih.data[i + 3] = 255;
    }
  }
  ga.putImageData(ia, 0, 0); gh.putImageData(ih, 0, 0);
  if (roads && grass) paintGrassBanks(ga,w-2*pad,h-2*pad,pad,PPC,o.seed);

  // tire / track marks: pairs of wobbling lines running across the field, plus herringbone ticks
  const track = (x0: number, y0: number, x1: number, y1: number, gap: number, wd: number, a: number) => {
    const steps = 120, ph = r() * 6, amp = 20 + r() * 40;
    for (const sg of [-1, 1]) {
      ga.beginPath(); gh.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const wob = Math.sin(t * 5 + ph) * amp + Math.sin(t * 13 + ph * 2) * amp * 0.25;
        const px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t + wob + sg * gap * 0.5;
        if (i === 0) { ga.moveTo(px, py); gh.moveTo(px, py); } else { ga.lineTo(px, py); gh.lineTo(px, py); }
      }
      ga.strokeStyle = `rgba(30,24,16,${a})`; ga.lineWidth = wd; ga.lineCap = 'round'; ga.stroke();
      ga.strokeStyle = `rgba(30,24,16,${a * 0.5})`; ga.lineWidth = wd * 0.4; ga.setLineDash([3, 5]); ga.stroke(); ga.setLineDash([]);
      gh.strokeStyle = 'rgba(40,40,40,0.55)'; gh.lineWidth = wd; gh.stroke();
    }
  };
  for (let i = 0; i < 4; i++) track(-50, r() * H, W + 50, r() * H, PPC * (0.7 + r() * 1.0), PPC * (0.07 + r() * 0.06), 0.03 + r() * 0.03);
  for (let i = 0; i < 1; i++) track(r() * W * 0.3, -40, W * (0.4 + r() * 0.5), H + 40, PPC * 1.4, PPC * 0.1, 0.04);

  // blast craters with scorched rims, scorch blotches
  for (let i = 0; i < 12; i++) {
    const x = r() * W, y = r() * H, rad = PPC * (0.25 + r() * r() * 1.5);
    const sc = ga.createRadialGradient(x, y, rad * 0.1, x, y, rad * 1.7);
    sc.addColorStop(0, 'rgba(18,14,10,0.55)'); sc.addColorStop(0.5, 'rgba(28,22,15,0.28)'); sc.addColorStop(1, 'rgba(0,0,0,0)');
    ga.fillStyle = sc; ga.beginPath(); ga.arc(x, y, rad * 1.7, 0, 7); ga.fill();
    // radial blast streaks
    ga.strokeStyle = 'rgba(15,12,9,0.08)'; ga.lineWidth = 2;
    for (let s = 0; s < 8; s++) { const a = r() * 7, l = rad * (1.2 + r() * 1.2); ga.beginPath(); ga.moveTo(x + Math.cos(a) * rad * 0.8, y + Math.sin(a) * rad * 0.8); ga.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ga.stroke(); }
    if (rad > PPC * 0.45) {
      const hg = gh.createRadialGradient(x, y, 0, x, y, rad * 1.15);
      hg.addColorStop(0, 'rgba(25,25,25,0.85)'); hg.addColorStop(0.72, 'rgba(70,70,70,0.7)'); hg.addColorStop(0.88, 'rgba(210,210,210,0.8)'); hg.addColorStop(1, 'rgba(128,128,128,0)');
      gh.fillStyle = hg; gh.beginPath(); gh.arc(x, y, rad * 1.15, 0, 7); gh.fill();
    }
  }
  // dark scorch ellipses and scattered debris flecks
  for (let i = 0; i < 14; i++) {
    const x = r() * W, y = r() * H, rad = PPC * (0.15 + r() * 0.4);
    const g2 = ga.createRadialGradient(x, y, 0, x, y, rad);
    g2.addColorStop(0, 'rgba(14,12,9,0.42)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
    ga.fillStyle = g2; ga.beginPath(); ga.ellipse(x, y, rad, rad * (0.5 + r() * 0.5), r() * 3, 0, 7); ga.fill();
  }

  // deployment-zone boundaries and a faint cell grid (gameplay readability only)
  const zw = IW * o.zoneFrac;
  ga.save(); ga.translate(pad * PPC, pad * PPC);
  if (o.zoneFrac > 0) {
    // concrete deployment aprons: poured slabs (4-cell joints, uneven tone), a painted edge line and hazard chevrons
    // along the front, so the board reads as a designed place even without the gameplay grid
    const apron = (x0: number, x1: number, front: number) => {
      const S = PPC * 4;
      for (let sx = x0; sx < x1 - 1; sx += S) for (let sy = 0; sy < IH - 1; sy += S) {
        const t = 117 + r() * 12;
        ga.fillStyle = `rgba(${t},${t - 3},${t - 10},${0.65 + r() * 0.075})`;
        ga.fillRect(sx, sy, Math.min(S, x1 - sx), Math.min(S, IH - sy));
      }
      ga.strokeStyle = 'rgba(38,35,30,0.2)'; ga.lineWidth = 2;
      for (let sx = x0; sx <= x1 + 0.5; sx += S) { ga.beginPath(); ga.moveTo(sx, 0); ga.lineTo(sx, IH); ga.stroke(); }
      for (let sy = 0; sy <= IH + 0.5; sy += S) { ga.beginPath(); ga.moveTo(x0, sy); ga.lineTo(x1, sy); ga.stroke(); }
      // stains so the concrete is not a flat colour
      for (let i = 0; i < 40; i++) {
        const x = x0 + r() * (x1 - x0), y = r() * IH, rad = PPC * (0.5 + r() * 2);
        const g2 = ga.createRadialGradient(x, y, 0, x, y, rad);
        g2.addColorStop(0, 'rgba(40,34,26,0.16)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
        ga.fillStyle = g2; ga.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      const ex = front > x0 + 1 ? front - PPC * 0.6 : front + PPC * 0.6;
      ga.fillStyle = 'rgba(225,222,210,0.55)'; ga.fillRect(ex - PPC * 0.12, 0, PPC * 0.24, IH);
      const hx = front > x0 + 1 ? front - PPC * 1.3 : front + PPC * 0.9;
      for (let y = PPC * 2; y < IH - PPC * 2; y += PPC * 12) for (let k = 0; k < 6; k++) {
        ga.fillStyle = k % 2 ? 'rgba(25,24,22,0.55)' : 'rgba(222,176,52,0.6)';
        ga.beginPath(); ga.moveTo(hx, y + k * PPC * 0.5); ga.lineTo(hx + PPC * 0.4, y + k * PPC * 0.5 + PPC * 0.4); ga.lineTo(hx + PPC * 0.4, y + k * PPC * 0.5 + PPC * 0.9); ga.lineTo(hx, y + k * PPC * 0.5 + PPC * 0.5); ga.fill();
      }
    };
    apron(0, zw, zw);
    apron(IW - zw, IW, IW - zw);
    ga.setLineDash([PPC * 0.3, PPC * 0.2]); ga.lineWidth = 3;
    ga.strokeStyle = 'rgba(130,215,240,0.4)'; ga.beginPath(); ga.moveTo(zw, 0); ga.lineTo(zw, IH); ga.stroke();
    ga.strokeStyle = 'rgba(255,150,100,0.4)'; ga.beginPath(); ga.moveTo(IW - zw, 0); ga.lineTo(IW - zw, IH); ga.stroke();
    ga.setLineDash([]);
  }
  if (o.grid) {
    for (let i = 0; i <= IW / PPC; i++) { ga.strokeStyle = i % 5 === 0 ? 'rgba(235,232,210,0.11)' : 'rgba(235,232,210,0.045)'; ga.lineWidth = i % 5 === 0 ? 2 : 1; ga.beginPath(); ga.moveTo(i * PPC, 0); ga.lineTo(i * PPC, IH); ga.stroke(); }
    for (let j = 0; j <= IH / PPC; j++) { ga.strokeStyle = j % 5 === 0 ? 'rgba(235,232,210,0.11)' : 'rgba(235,232,210,0.045)'; ga.lineWidth = j % 5 === 0 ? 2 : 1; ga.beginPath(); ga.moveTo(0, j * PPC); ga.lineTo(IW, j * PPC); ga.stroke(); }
  }
  ga.restore();
  const map = new THREE.CanvasTexture(albedo); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const bump = new THREE.CanvasTexture(height); bump.anisotropy = 2;
  return { map, bump };
}


// The scans are packed as normal X, reflectance, normal Y. Their averages
// are measured after compression. Subtract them to keep the sun's angle and
// the map palette independent of the scan's lighting and grade.
const scans: Record<Biome, [number, number, number]> = {
  basin: [0.424, 0.425, 0.455], plains: [0.500, 0.341, 0.503],
  steppe: [0.502, 0.560, 0.498], bastion: [0.571, 0.410, 0.572],
};
const strataCache = new Map<Biome, THREE.Uniform<THREE.Texture>>();
const theatre = {
  bastion: [0x45505c,0x71838b,0x324851],
  plains: [0x483727,0x899448,0x223e33],
  basin: [0x673a2c,0xb98756,0x50332e],
  steppe: [0x596267,0xc4ccc9,0x61727b]
};
const reliefCache = new Map<Biome, THREE.Uniform<THREE.Texture>>();

// A cached shadowless field must pick up scans that completed after its first draw.
export let reliefRevision = 0;

// Capture drills have to wait for this map's three scans to decode. The
// revision also counts earlier maps, and network idle can precede decode.
export function reliefReady(biome:Biome) {
  const scan=reliefCache.get(biome)?.value, strata=strataCache.get(biome)?.value;
  return skinReady(biome) && !!scan && !!strata &&
    !(scan instanceof THREE.DataTexture) && !(strata instanceof THREE.DataTexture);
}

/** Both the GLB pavement and the procedurally graded earth have local Y up.
 * Keep the full-field normal (joints, tracks) and add scanned local slopes. */
export function applyRelief(m: THREE.MeshStandardMaterial, biome: Biome): void {
  const lights = biome==='bastion' && m.emissiveMap ? rangeLights() : undefined;
  if(lights){
    m.emissiveMap!.dispose();
    m.emissiveMap = null;
    m.emissive.setScalar(0);
    m.addEventListener('dispose',()=>lights.dispose());
  }
  let detail = reliefCache.get(biome);
  if (!detail) {
    // A one-pixel neutral texture keeps the board playable before download
    // and offline. The same texture is shared by all fields of this biome.
    const pixel = new Uint8Array([...scans[biome].map(v => Math.round(v * 255)), 255]);
    const neutral = new THREE.DataTexture(pixel, 1, 1);
    neutral.needsUpdate = true;
    // Swap the uniform rather than resizing an already allocated WebGL
    // texture. A slow connection may render several frames before onLoad.
    const scan = new THREE.Uniform<THREE.Texture>(neutral);
    new THREE.TextureLoader().load('assets/maps/relief/' + biome + '.webp', texture => {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 2;
      scan.value = texture;
      neutral.dispose();
      reliefRevision++;
    });
    reliefCache.set(biome, scan);
    detail = scan;
  }
  const scan = detail;
  let layer = strataCache.get(biome);
  if(!layer){
    const neutral=new THREE.DataTexture(new Uint8Array([0,125,0,255]),1,1);
    neutral.needsUpdate=true;
    const uniform=new THREE.Uniform<THREE.Texture>(neutral);
    new THREE.TextureLoader().load('assets/maps/relief/'+biome+'-strata.webp', texture=>{
      texture.wrapS=texture.wrapT=THREE.MirroredRepeatWrapping;
      texture.anisotropy=4;
      uniform.value=texture;
      neutral.dispose();
      reliefRevision++;
    });
    strataCache.set(biome,uniform);
    layer=uniform;
  }
  const skin = groundSkin(biome, () => { reliefRevision++; });
  const strata=layer;
  const deck=biome==='bastion', drift={value:0}, clock={value:0}, reflection={value:false};
  m.onBeforeRender=(_renderer,scene)=>{
    clock.value=scene.userData.fieldTime??performance.now()*.001;
    drift.value=(clock.value*.018)%2;
    reflection.value=!!scene.userData.reflectDeck;
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, skin);
    if(lights)sh.uniforms.rangeMap={value:lights};
    sh.uniforms.detailMap = scan;
    sh.uniforms.fieldMask=strata;
    sh.uniforms.cloudDrift=drift;
    if(deck)sh.uniforms.rainClock=clock;
    if(deck)sh.uniforms.reflectDeck=reflection;
    sh.uniforms.strataColors={value:theatre[biome].map(c=>new THREE.Color(c))};
    sh.uniforms.scanMean = { value: new THREE.Vector3(...scans[biome]) };
    sh.uniforms.scanScale = { value: biome === 'bastion' ? 0.73 : 1 };
    const varyings = 'varying vec2 vGP, vGrade; varying vec3 vEast;' + sunScale;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + varyings)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGP = position.xz * vec2(1.0, -1.0);
        ${readSun}
        // The terrain turns with the key when the player changes sides.
        // Sample the grade before applying aggregate and normal maps.
        vGrade = vec2(position.y, dot(normal.xz, vec2(.577, -.817)));
        vEast = normalize(modelViewMatrix[0].xyz);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <shadowmap_pars_fragment>', groundFilter)
      .replace('#include <lights_fragment_begin>', groundLights)
      .replace('#include <common>', `#include <common>
        ${varyings}
        ${skinDeclarations}
        ${lights?'uniform sampler2D rangeMap;':''}
        uniform sampler2D fieldMask;
        ${deck?'uniform bool reflectDeck;'+deckDeclarations:''}
        uniform vec3 strataColors[3];
        uniform float cloudDrift;
        uniform sampler2D detailMap; uniform vec3 scanMean; uniform float scanScale;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        // Two incommensurate scales break up repetition across the arena.
        // Rotate the finer slopes back into the tangent frame before adding.
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        vec3 bed = texture2D(detailMap, vGP * 0.042).rgb - scanMean;
        // Offset the close grain relative to the larger scanned ridges. Limit
        // the displacement at grazing angles to keep the road edges stable.
        vec3 eye = normalize(vViewPosition);
        vec2 sight = vec2(dot(eye, vEast), dot(eye, cross(normalize(vNormal), vEast)));
        vec2 reliefUV = vGP + sight * clamp(bed.g * 0.34, -0.06, 0.06);
        vec3 grit = texture2D(detailMap, rot * reliefUV * 0.157 + 0.17).rgb - scanMean;
        if(scanScale<.8) {
          // Sea Bastion: abrade the old white range paint where the
          // pavement is pitted, preserving the inset light fixtures.
          float whitePaint = smoothstep(0.15, 0.34, min(diffuseColor.r, diffuseColor.g));
          float chips = smoothstep(-0.14, 0.22, bed.g + grit.g * 0.75);
          vec3 pavement = vec3(0.123, 0.108, 0.09);
          diffuseColor.rgb = mix(diffuseColor.rgb, pavement, whitePaint * (0.97 - 0.29 * chips));
        }
        float distanceFade = smoothstep(0.025, 0.16, length(fwidth(vGP)));
        float tone = (bed.g + grit.g * 0.68) * scanScale * (1.0 - distanceFade * 0.52);
        diffuseColor.rgb *= clamp(1.0 + tone * 1.18, 0.48, 1.6);
        // Crust, exposed rock and water collect on different scales. Sample
        // the moving occluder from a coarse mip to keep its penumbra soft.
        vec2 fieldUV=vGP/96.0+.5;
        vec3 strata=texture2D(fieldMask,fieldUV).rgb;
        vec3 cover=textureLod(fieldMask,fieldUV*.85+vec2(cloudDrift,.42),6.).rgb;
        float sunBreak=smoothstep(.16,.88,cover.r*.64+cover.b*.5);
        float exposure=clamp(strata.g*2.0,.4,1.56);
        float tactical=smoothstep(16.,58.,cameraPosition.y);
        float crest=smoothstep(0.,.67,vGrade.x);
        float rake=clamp(14.*vGrade.y,-1.,1.);
        float rubble=smoothstep(.18,.92,strata.r+tone*.32);
        float wet=smoothstep(.44,.85,strata.b-tone*.24);
        float isDeck=step(scanScale,.8);
        float compacted=${deck?'0.':'clamp(1.5*(1.-diffuseColor.a),0.,1.)'};
        diffuseColor.a=1.;
        if(frozen) {
          // Accumulated snow bridges the fissures in the slate. Wind
          // strips the exposed shoulders, leaving broad connected drifts.
          rubble=clamp(.075+.52*rubble+.35*crest+.11*rake,0.,1.);
          exposure=mix(exposure,1.,.22+.26*tactical);
          wet*=.72;
        } else if(grassland) {
          wet*=1.-.88*crest;
          rubble=clamp(.83*rubble+.08+.08*crest,0.,1.);
        }
        vec3 deposit=mix(strataColors[1],strataColors[0],rubble);
        vec3 surface=diffuseColor.rgb;
        if(isDeck>.5) {
          // Break up the gunnery range markings with wet shale, eroded
          // road shoulders and sunken paired conduits behind each seawall.
          vec2 p=abs(vGP);
          float apron=smoothstep(28.,38.,p.x);
          float damage=max(rubble,1.-smoothstep(.22,.68,strata.g));
          surface*=mix(vec3(.41,.56,.68),vec3(.38,.48,.56),apron);
          surface=mix(surface,deposit*(.54+tone),.71*damage);
          float rail=abs(p.y-40.+max(p.x-26.,0.)*.46);
          float lip=abs(rail-.57);
          float aa=clamp(fwidth(rail),.008,.18);
          float recess=1.-smoothstep(.48,.48+aa,rail);
          float edge=1.-smoothstep(.04,.04+aa,lip);
          surface=mix(surface,vec3(.018,.026,.036)*(1.+tone),recess*.87);
          surface+=vec3(.13,.13,.112)*edge;
          float slots=1.-smoothstep(.39,.39+aa,abs(mod(vGP.x+2.,4.)-2.));
          float glass=1.-smoothstep(.046,.046+aa,abs(rail-.27));
          totalEmissiveRadiance+=vec3(.37,.086,.021)*slots*glass;
        } else {
          float overburden=frozen ? .64+.15*rubble : .25+.58*rubble;
          surface=mix(surface,deposit*(.7+tone),overburden);
          // Packed ice, exposed clay or pale crushed rock remains
          // visible through the local cover. Keep the same micrograin,
          // interrupted by old scars and loose material on each bend.
          vec3 gravel=frozen ? vec3(.13,.165,.19) :
            (grassland ? vec3(.184,.125,.077) : vec3(.343,.196,.101));
          surface=mix(surface,mix(diffuseColor.rgb,gravel*(1.+tone),.63),.78*compacted);
          wet=clamp(wet*(1.-.4*compacted)+compacted*compacted*(grassland ? .56 : .31),0.,1.);
        }
        surface=mix(surface,strataColors[2]*(.6+tone*.75),wet*(frozen ? .39 : .62));
        // Read the long sweep of the ground even from a high camera.
        // Fine material stays cool in the wash. Coarser dry grains on
        // the shoulders pick up the low sun and scatter warm light.
        if(isDeck<.5) {
          vec3 coarse = frozen ? vec3(1.15,1.07,.98) : vec3(1.4,1.28,1.13);
          surface*=mix(vec3(.78,.83,.89),coarse,crest);
          surface*=1.+rake*vec3(.34,.27,.19);
        }
        surface*=mix(vec3(1.15,1.10,1.0),vec3(.61,.71,.82),sunBreak);
        // Preserve the bright snowfield and the shadow under each vehicle.
        // Compress mid-tone pavement under the tactical camera, where
        // fracture detail can otherwise read as individual scout hulls.
        float groundLuma=dot(surface,vec3(.2126,.7152,.0722));
        float shade=(1.-smoothstep(.14,.31,groundLuma))*(.11+.19*tactical);
        surface=mix(surface,vec3(groundLuma),.17*tactical)*(1.-shade);
        diffuseColor.rgb=max(surface*exposure,vec3(.002));
        vec2 slope = (bed.rb + grit.rb * rot * 0.82) * scanScale * (1.0 - distanceFade * 0.4);
        ${skinFragment}
        slope*=1.-.43*compacted;
        glossPatch+=compacted*(frozen ? .21 : grassland ? .12 : .05);
        ${deck?rainFilm:''}
        ${lights?rangeLightFragment:''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        // Dark wind-scoured basalt is still rough and dry. Only liquid
        // films and exposed ice make a sharp reflection.
        float moisture=wet*skinParams.z;
        float grain=roughnessFactor-.09+tone*.38;
        float dryFloor=isDeck>.5 ? .31 : (frozen ? .47 : grassland ? .43 : .77);
        roughnessFactor = clamp(grain-moisture*.39-glossPatch,dryFloor,1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + (vEast * slope.x + cross(normal, vEast) * slope.y) * 1.28);
        ${deck?rippleNormal:''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          // Grazing sunlight can blow out an entire puddle. Roll off only
          // the direct glint before the terrain cache or display transform,
          // preserving its hue, sky reflection, diffuse light and markings.
          vec3 glint = reflectedLight.directSpecular;
          float peak = max(glint.r, max(glint.g, glint.b));
          reflectedLight.directSpecular /= 1. + mix(2.4,3.5,isDeck) * peak;
        }
        ${deck?deckGlimmer:''}`)
      .replace('#include <opaque_fragment>',`#include <opaque_fragment>
        ${deck?'if (reflectDeck) gl_FragColor.a=1.-(.24*sheen+.74*water);':''}`);
  };
  m.customProgramCacheKey = () => lights?'groundStrata10LitDeck':deck?'groundStrata10Deck':'groundStrata10';
}

export function rockGeometry(seed: number, flat: number): THREE.BufferGeometry {
  const { fbm } = makeNoise(seed);
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 4);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  const r = rng(seed);
  const ax = 0.8 + r() * 0.5, az = 0.8 + r() * 0.5;
  // blocky fractured stone: broad fbm lumps + ridged crack lines + a few planar cuts that give hard facets
  const cuts: THREE.Vector3[] = [];
  for (let i = 0; i < 5; i++) cuts.push(new THREE.Vector3(r() - 0.5, (r() - 0.3) * 0.8, r() - 0.5).normalize());
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = fbm(v.x * 1.5 + 5, v.z * 1.5 + v.y * 1.2 + 9, 4);
    const rid = 1 - Math.abs(fbm(v.x * 3.1 + 2, v.y * 3.1 + v.z * 2.7 + 4, 3) * 2 - 1);
    let d = 0.74 + n * 0.55 + rid * 0.12;
    for (const c of cuts) { const k = v.dot(c); if (k > 0.55) d = Math.min(d, 0.92 / k * 0.82); }
    pos.setXYZ(i, v.x * d * ax, Math.max(-0.25, v.y * d * flat), v.z * d * az);
  }
  g.computeVertexNormals();
  return g;
}

/** Broken, partly buried strips along the shoulders of the haul roads and
 * smaller windrows in open country. One batch, low enough for tyres to cross. */
function scree(w: number, h: number, seed: number, biome: Biome, surface?: FieldSurface) {
  const r = rng(seed + 341), n = Math.ceil(w * h * .12);
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const height = Math.min(.64 + x * .24, y + .13 * Math.sin(5*x + 8*z));
    pos.setXYZ(i, x + .3*z, height, z);
    colors.fill(.42 + .56 * sm(-.04,.48,height), i*3, i*3+3);
  }
  geo.computeVertexNormals();
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .97, vertexColors: true });
  const base = new THREE.Color(biome === 'steppe' ? 0x90989b : biome === 'plains' ? 0x5e5745 : 0x96735a);
  const batch = new THREE.InstancedMesh(geo, mat, n);
  const p = new THREE.Vector3(), scale = new THREE.Vector3(), q = new THREE.Quaternion();
  const m = new THREE.Matrix4(), up = new THREE.Vector3(0,1,0), color = new THREE.Color();
  let x = 0, z = 0, angle = 0;
  for (let i = 0; i < n; i++) {
    if (i % 7 === 0) {
      x = (r() - .5) * w;
      z = r() < .36 ? haulRoad(x, w, h, false,biome) + (r() < .5 ? -1 : 1) * (2.1 + r()) : (r() - .5) * h;
      angle = (r() - .5) * 1.3;
    }
    const radius = (.055 + r() * .16) * (1 - .1 * (i % 7));
    const d = (r() - .5) * 2.8;
    p.set(x + d * Math.cos(angle), -.006, z + d * Math.sin(angle) + (r()-.5)*.5);
    if (surface) p.y += surface.height(p.z+h/2, w/2-p.x);
    q.setFromAxisAngle(up, angle + r()*.6);
    scale.set(radius, radius * .34, radius * (.45 + r()*.4));
    batch.setMatrixAt(i, m.compose(p, q, scale));
    batch.setColorAt(i, color.copy(base).multiplyScalar(.76 + r()*.45));
  }
  batch.receiveShadow = true;
  return batch;
}

/** Use the surveyed cells between the two flat aprons. Widen the sample
 * spacing outside the field so a single draw can also cover the distant
 * foothills. UVs compress only in this band. */
export function gradedField(w: number, h: number, pad: number, seed: number, roads: boolean, surface?: FieldSurface) {
  const { fbm, noise } = makeNoise(seed + 8);
  const coord = (half: number, apron: number) => {
    const a: number[] = [];
    if (surface) {
      for (let i=0; i<apron; i+=4) a.push(i-half);
      for (let i=apron; i<=2*half-apron; i++) a.push(i-half);
      for (let i=Math.floor((apron-1)/4)*4; i>=0; i-=4) a.push(half-i);
    } else {
      const n = Math.ceil(half * 0.65);
      for (let i=0; i<=n; i++) a.push(half * (2*i/n - 1));
    }
    for (let i = 1; i <= pad; i++) {
      const at = half + i + 0.12 * i * i;
      a.push(at);
      a.unshift(-at);
    }
    for (const d of [33, 37, 42, 48, 55, 62, 70]) { a.push(half + d); a.unshift(-half - d); }
    a.push(350);
    a.unshift(-350);
    return a;
  };
  const xs = coord(w / 2, surface?.apron ?? 0), zs = coord(h / 2, 0);
  const g = new THREE.PlaneGeometry(700, 700, xs.length - 1, zs.length - 1);
  const pos = g.attributes.position, uv = g.attributes.uv;
  const tex = (x: number, size: number) => {
    const d = Math.max(0, Math.abs(x) - size / 2);
    // Approach the rim of the bake continuously. Clamping both axes to
    // the same texel collapsed whole corner triangles to a point. A zero
    // footprint under anisotropic filtering can poison even fully fogged
    // fragments, punching black holes through the sky and combat effects.
    return 0.5 + Math.sign(x) * (Math.abs(x) - d + d / (1 + d / pad)) / (size + pad * 2);
  };
  for (const [j, z] of zs.entries()) for (const [i, x] of xs.entries()) {
    const k = j * xs.length + i;
    const d = Math.max(Math.abs(x) - w / 2, Math.abs(z) - h / 2);
    let y = surface?.height(z+h/2,w/2-x) ?? 0;
    if (d > 1 && d < 100) {
      const cliff = sm(0.24, 0.76, fbm(x * 0.076, z * 0.076, 4));
      const ledge = Math.abs(noise(x * 0.59, z * 0.59) - 0.5);
      // Break up the berm without clipping its crests to a single plane.
      // Beyond the installations let the relief roll into the mist. The
      // distant ridge itself lives in the sky, with finer angular detail.
      const shoulder = .232 * d * sm(1,8,d) * (1 - .72 * sm(12,59,d));
      y = shoulder * (.15 + .68 * cliff + .34 * ledge);
      if (roads) {
        const cut = Math.min(Math.abs(x - haulRoad(z,h,w,true)), Math.abs(z - haulRoad(x,w,h,false)));
        // Spread deep cuts over more than one coarse edge. Soften the
        // rock noise only where graded fill meets the road embankment.
        const depth = sm(7, 22, d);
        const bank = sm(4, 11 + 5*depth, cut);
        y += (.45*shoulder - y) * .4*depth * (1 - sm(14, 22, cut));
        y *= bank + (1 - bank) * sm(37, 50, d);
      }
    }
    pos.setXYZ(k, x, y, z);
    uv.setXY(k, tex(x, w), tex(-z, h));
  }
  g.computeVertexNormals();
  return g;
}

export function buildTerrain(w: number, h: number, opts: TerrainOpts = {}): Terrain {
  const seed = opts.seed ?? 99;
  const group = new THREE.Group();
  group.name = 'terrain';
  const pad = 12;
  const { map, bump } = makeMaps(w, h, pad, { seed, biome: opts.biome ?? 'basin', ppc: opts.ppc ?? 24, grid: opts.grid ?? true, zoneFrac: opts.zoneFrac ?? 0.22 });
  const material = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.26, roughness: 1, envMapIntensity: 0.5 });
  applyRelief(material, opts.biome ?? 'basin');
  const works = opts.biome && opts.grid === false ? opts.biome : null;
  const ground = new THREE.Mesh(gradedField(w, h, pad, seed, opts.grid === false, opts.surface), material);
  ground.receiveShadow = true;
  group.add(ground);
  if (works === 'plains') group.add(grassBanks(w,h,seed,ground));
  if (opts.grid === false) {
    const chips = ejecta(opts.biome ?? 'basin', w, h);
    if (opts.surface) {
      const p = chips.geometry.attributes.position;
      for (let i=0; i<p.count; i++)
        p.setY(i, p.getY(i) + opts.surface.height(p.getZ(i)+h/2,w/2-p.getX(i)));
    }
    group.add(chips);
  }
  if (works) group.add(landmarks(works === 'bastion' ? 'basin' : works, w, h));
  if (works) group.add(scree(w, h, seed, works, opts.surface));
  if (opts.props === false) return { group, ground };

  const r = rng(seed + 11);
  const keep = opts.keepOut ?? (() => false);
  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, place: (i: number, m: THREE.Matrix4, col: THREE.Color) => boolean, cast = true) => {
    const im = new THREE.InstancedMesh(geo, mat, n);
    const m = new THREE.Matrix4(), col = new THREE.Color();
    let k = 0;
    for (let i = 0; i < n; i++) if (place(i, m, col)) { im.setMatrixAt(k, m); im.setColorAt(k, col); k++; }
    im.count = k;
    im.castShadow = cast; im.receiveShadow = true;
    group.add(im);
    return im;
  };
  const q = new THREE.Quaternion(), e = new THREE.Euler(), vv = new THREE.Vector3(), sc = new THREE.Vector3();
  const rockMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.93, metalness: 0, flatShading: false, envMapIntensity: 0.7 });
  const tones = ['#857d6b', '#6f6a5e', '#968a6e', '#5f5c52', '#7a7058'].map((s) => new THREE.Color(s));
  // large rocks: 3 shape variants, scattered, denser toward the edges
  for (let v = 0; v < 3; v++) {
    const geo = rockGeometry(40 + v * 13, 0.55 + v * 0.1);
    mk(geo, rockMat, 22, (_i, m, col) => {
      let x = (r() - 0.5) * w * 0.99, z = (r() - 0.5) * h * 0.99;
      if (Math.abs(z) < h * 0.3 && Math.abs(x) < w * 0.42 && r() < 0.85) z = (z < 0 ? -1 : 1) * (h * 0.3 + r() * h * 0.2);
      const s = 0.14 + r() * r() * 0.7;
      if (keep(x, z) && s > 0.2) return false;
      e.set((r() - 0.5) * 0.3, r() * 7, (r() - 0.5) * 0.3); q.setFromEuler(e);
      m.compose(vv.set(x, s * 0.12, z), q, sc.set(s * (1 + r() * 0.5), s * (0.8 + r() * 0.5), s * (1 + r() * 0.5)));
      col.copy(tones[Math.floor(r() * tones.length)]).multiplyScalar(0.85 + r() * 0.3);
      return true;
    });
  }
  // small stones (clutter)
  mk(rockGeometry(7, 0.6), rockMat, 420, (_i, m, col) => {
    const x = (r() - 0.5) * w, z = (r() - 0.5) * h, s = 0.03 + r() * 0.07;
    e.set(0, r() * 7, 0); q.setFromEuler(e);
    m.compose(vv.set(x, s * 0.1, z), q, sc.set(s * (1 + r()), s, s * (1 + r())));
    col.copy(tones[Math.floor(r() * tones.length)]).multiplyScalar(0.8 + r() * 0.3);
    return true;
  }, false);
  // concrete barriers: short chamfered slabs in a few staggered lines, and czech hedgehogs
  const b = new Bld();
  const conc = paint('#8e8b80', { rough: 0.9, metal: 0, scale: 0.7, wear: 0.2, bump: 1.6 });
  const rust = paint('#5b4a3a', { rough: 0.85, metal: 0.4, scale: 1.5, wear: 0.8 });
  const lines: [number, number, number, number][] = [[-8, -15, 5, 0.1], [11, 15.5, 4, -0.08], [-1, 16, 3, 0.05], [3, -16, 4, 0.0]];
  for (const [lx, lz, n, a] of lines) for (let i = 0; i < n; i++) {
    const x = lx + i * 1.05 * Math.cos(a), z = lz + i * 1.05 * Math.sin(a);
    b.slab(conc, [[-0.5, -0.2], [0.5, -0.2], [0.5, 0.2], [-0.5, 0.2]], 0.34, 0.03, x, 0, z, [0, -a + (r() - 0.5) * 0.06, 0]);
    b.slab(conc, [[-0.5, -0.12], [0.5, -0.12], [0.5, 0.12], [-0.5, 0.12]], 0.12, 0.02, x, 0.34, z, [0, -a, 0]);
  }
  for (const [hx, hz] of [[-12, 17], [6, -17], [14, 17.5], [-17, -17], [20, -15]] as [number, number][]) {
    for (let k = 0; k < 3; k++) {
      const rot: [number, number, number] = [k === 0 ? Math.PI / 4 : 0, k * 1.0, k === 1 ? Math.PI / 4 : k === 2 ? -Math.PI / 4 : 0];
      b.box(rust, 0.09, 0.09, 0.9, hx, 0.3, hz, 0.01, rot);
    }
  }
  b.mount(group, undefined);
  return { group, ground };
}
