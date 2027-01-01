import { spoil } from './driveTrail.ts';
// Effects for the 3D battlefield: GPU-instanced billboard particles (additive glows and velocity-stretched spark streaks,
// lobed flipbook fireballs that cool into soot, sun-lit flipbook smoke / dust with a soft fade against the ground),
// chunky tumbling debris in the dead hull's paint, one crisp shock ring per blast, persistent craters and drifting ground haze,
// camera-facing soft ribbons for beams / lightning / tracers, shell / rocket projectile bodies. The flipbooks come from
// public/assets/fx/fx_atlas.webp (scripts/gen-fx-atlas.py), loaded asynchronously; until then a procedural canvas atlas
// keeps the older soft look. Everything is a handful of draw calls regardless of how much is going on.
// Pure three.js: knows nothing about the sim. FieldView3D feeds it world positions (x, y = height, z).

import * as THREE from 'three';
import { additiveLight } from './additiveLight.ts';
import { BlastExposure, particleStep } from './combatTiming.ts';
import { BattleResidue, surfacePlane } from './battleResidue.ts';
import { HeightBinding, surfaceGLSL, type FieldSurface } from './fieldSurface.ts';
import { ArcPath, arcEnergy, readElectrodes, type ArcTracking, type TerminalPlate } from './discharge.ts';
import { ArcLens, arcLensVertex, arcLensFragment, arcLoad } from './arcLens.ts';
import { cannonJet, gasReach, gasScale, rapidFlash } from './ordnance.ts';
import { plumeNoise } from './plumeNoise.ts';
import { ThermalJets, projectorFlash } from './thermalJets.ts';
import { FlashLights } from './flashLights.ts';
import { BeamChannels, BeamProfile, fieldOnly, type BeamOptions, type ProjectorLight } from './beamChannels.ts';
import type { AirShimmer } from '../proto3d/airShimmer.ts';
import { uploadPrefix } from './upload.ts';
import { deployVanes, MOTOR_PAINT, motorFinish, motorGeometry } from './motorBody.ts';
import { gravityFinish, gravityGeometry, gravityProfile, STORE_PAINT } from './gravityBody.ts';

const R = (a: number, b: number) => a + Math.random() * (b - a);
const _rc = new THREE.Color();
/** share of blast / hit / muzzle smoke and dust puffs actually emitted (see Fx3D.puff) */
const PUFF_KEEP = 0.45;
// Keep light on the receiving plane. Raising the patch to the source
// cuts a horizontal slice through nearby tires, track shoes and feet.
const GROUND_SPILL_Y = .002;
// The port vents almost normal to the tube (about 5° aft). Limit the
// luminous part to the brake's vicinity. The pressure wave carries on.
const BRAKE_CANT = .09;
const ventLength = (q: number) => Math.min(.85, q * .8);
// World-space liner diameter, after fitting a weapon to its station.
const smallBore = (diameter: number) => diameter > 0 && diameter <= .016;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ------------------------------------------------------------------------------------------------ colour ramps */

/** 3-stop colour ramp (rgba x 3) at particle age 0, 0.35, 1. rgb > 1 is HDR (blooms). */
export type Ramp = readonly number[];
export const RAMPS = {
  // Short radiant pulse, followed by amber flame and a dim cooling lip.
  ignition: [5.2, 4.45, 3.05, 1, 3.85, 1.64, 0.29, 0.78, 1.12, 0.085, 0.005, 0],
  powder: [0.84, 0.57, 0.31, 0.12, 0.36, 0.34, 0.31, 0.43, 0.24, 0.25, 0.26, 0],
  // Broad, strongly coloured spill surrounding the much smaller incandescent cores.
  blastSpill: [2.6, .28, .024, .94, 1.54, .093, .008, .69, .44, .018, .002, 0],
  ionSpill: [.035, .42, 2.7, .98, .025, .15, 1.72, .76, .06, .01, .65, 0],
  violetSpill: [.86, .055, 2.3, .98, .39, .04, 1.74, .72, .19, .01, .62, 0],
  fire: [3.8, 2.7, 1.1, 0.9, 2.7, 1.1, 0.16, 0.8, 0.5, 0.12, 0.02, 0],
  flame: [3.6, 2.3, 0.6, 0.95, 2.7, 0.95, 0.12, 0.8, 0.45, 0.08, 0.02, 0],
  plasma: [2.8, 1.6, 3.2, 1, 1.6, 0.5, 2.4, 0.85, 0.2, 0.05, 0.4, 0],
  emp: [2.4, 3.0, 4.0, 1, 0.9, 1.8, 3.2, 0.8, 0.1, 0.3, 0.8, 0],
  spark: [5.0, 3.6, 1.3, 1, 3.6, 1.5, 0.25, 0.95, 1.4, 0.3, 0.05, 0],
  flash: [4.3, 3.5, 2.3, 1, 2.9, 1.7, 0.6, 0.65, 1.2, 0.5, 0.13, 0],
  smoke: [0.15, 0.14, 0.13, 0.5, 0.22, 0.2, 0.18, 0.36, 0.3, 0.28, 0.26, 0],
  smokeLight: [0.22, 0.215, 0.205, 0.26, 0.2, 0.195, 0.185, 0.16, 0.2, 0.195, 0.19, 0],
  /** gameplay smoke screen: stays a readable light grey */
  screen: [0.34, 0.33, 0.31, 0.3, 0.34, 0.33, 0.32, 0.2, 0.34, 0.34, 0.33, 0],
  /** rocket / missile exhaust: a thin light-grey streak that fades fast */
  vapor: [.68,.71,.73,.29,.58,.60,.61,.105,.45,.45,.44,0],
  // The motor stream is hot and nearly transparent at the nozzle.
  // Most of its opacity develops downstream as it mixes with cold air.
  motorVapor: [0.56, 0.55, 0.49, 0.078, 0.47, 0.49, 0.51, 0.24, 0.43, 0.45, 0.5, 0],
  exhaustSmoke: [0.72, 0.77, 0.82, 0.66, 0.58, 0.6, 0.62, 0.37, 0.45, 0.45, 0.44, 0],
  ejector: [.84,.89,.93,.84, .61,.65,.68,.44, .41,.43,.46,0],
  /** flipbook fireball tint: the atlas carries the temperature, this sets the hue and brightness */
  fireball: [3.85, 1.57, 0.32, 1, 2.9, 0.83, 0.105, 1, 1.4, 0.29, 0.02, 0],
  /** explosion smoke: fades in while the fire burns, lingers grey-brown, lit by the sun */
  blastSmoke: [0.08, 0.075, 0.07, 0.05, 0.1, 0.095, 0.09, 0.55, 0.13, 0.125, 0.12, 0],
  heal: [0.7, 2.8, 1.1, 1, 0.3, 1.6, 0.6, 0.6, 0.1, 0.8, 0.3, 0],
  shield: [1.2, 2.6, 3.4, 1, 0.5, 1.5, 2.6, 0.7, 0.2, 0.6, 1.2, 0],
  bolt: [2.8, 3.4, 4.5, 1, 1.6, 2.4, 4.0, 0.8, 0.3, 0.7, 2.0, 0],
  /** slow / freeze: icy glints and mist */
  frost: [1.6, 2.4, 3.0, 0.9, 0.7, 1.4, 2.0, 0.6, 0.4, 0.7, 1.0, 0],
  frostMist: [0.78, 0.92, 1.0, 0.42, 0.72, 0.88, 1.0, 0.28, 0.7, 0.85, 0.95, 0],
  condensate: [.42,.91,1.,.37, .38,.88,1.,.22, .51,.85,.95,0],
  etchant: [1.6,2.6,.22,.84, .71,1.,.11,.57, .27,.24,.04,0],
  oxides: [.58,.67,.21,.62, .39,.37,.18,.48, .18,.18,.16,0],
  /** disarm: amber sputter */
  jam: [3.0, 2.2, 0.4, 1, 2.0, 1.1, 0.1, 0.8, 0.6, 0.2, 0, 0],
  /** gauss slug: blue-white */
  gauss: [1.8, 2.6, 4.0, 1, 0.8, 1.4, 3.0, 0.7, 0.2, 0.4, 1.2, 0],
  /** rail muzzle / impact: white-hot, then electric blue */
  railFlash: [4.0, 4.4, 5.0, 1, 1.4, 2.2, 4.4, 0.8, 0.25, 0.5, 1.6, 0],
  /** flak burst: oily black puffs */
  flakSmoke: [0.05, 0.05, 0.05, 0.8, 0.09, 0.09, 0.09, 0.6, 0.14, 0.14, 0.14, 0],
  /** flak airburst puff: near-black and dense at first, thinning to a dark grey as it hangs and drifts */
  flakPuff: [0.035, 0.034, 0.033, 0.92, 0.06, 0.058, 0.056, 0.7, 0.12, 0.118, 0.115, 0],
  /** rocket motor flame: orange, hot but not blown out */
  exhaust: [2.2, 1.2, 0.35, 0.9, 1.4, 0.45, 0.08, 0.6, 0.4, 0.08, 0.02, 0],
  /** missile contrail: thin white */
  contrail: [0.92, 0.92, 0.9, 0.55, 0.86, 0.86, 0.85, 0.36, 0.8, 0.8, 0.8, 0],
  /** Windborne flakes from burning fuel. Cool through red before disintegrating. */
  cinder: [4.1, 1.15, .15, .95, 3.3, .41, .035, .82, .54, .035, .004, 0],
  /** napalm / incendiary: sticky deep orange + dark smoke */
  ember: [4.2, 2.2, 0.4, 1, 3.2, 1.0, 0.08, 0.95, 0.7, 0.15, 0, 0],
  molten: [3.2, 2.0, 0.8, 1, 2.4, 0.9, 0.15, 0.9, 0.8, 0.15, 0.02, 0],
  gravity: [1.4, 0.6, 2.6, 1, 0.7, 0.25, 1.8, 0.8, 0.15, 0.02, 0.5, 0],
  /** Fine fallout glows at the lip of the danger zone. Heavy ash stays low. */
  rad: [1.7, 2.45, .66, .93, .64, 1.74, .42, .74, .26, .68, .24, 0],
  radHaze: [.31, .32, .19, .12, .22, .27, .17, .21, .2, .21, .17, 0],
  needle: [2.6, 3.0, 3.4, 1, 1.4, 1.8, 2.4, 0.8, 0.3, 0.4, 0.6, 0],
  /** barrel heat (spin-up guns): dull red to orange */
  heat: [1.6, 0.42, 0.08, 0.9, 1.4, 0.32, 0.05, 0.7, 0.8, 0.12, 0.02, 0],
  /** damage wisps (thin, rising): coolant / hydraulic steam hissing out of a joint */
  steam: [0.7, 0.71, 0.72, 0.45, 0.64, 0.65, 0.66, 0.3, 0.6, 0.61, 0.62, 0],
  /** oily engine smoke: brown-black, a little denser */
  oilSmoke: [0.09, 0.08, 0.07, 0.5, 0.13, 0.12, 0.1, 0.38, 0.2, 0.19, 0.17, 0],
  // Incandescent oil condenses into a dense soot column, then dilutes.
  sootColumn: [.52, .113, .019, .52, .034, .031, .029, .79, .133, .128, .119, 0],
  blowback: [.54, .50, .45, .47, .41, .42, .44, .30, .34, .36, .39, 0],
  powderMist: [.49, .47, .44, .16, .39, .4, .41, .068, .32, .34, .36, 0],
  spentGas: [.54, .5, .46, .32, .43, .42, .41, .14, .32, .34, .36, 0],
  /** thick black smoke of a critically damaged / burning hull */
  blackSmoke: [0.05, 0.045, 0.04, 0.42, 0.08, 0.075, 0.07, 0.32, 0.15, 0.14, 0.13, 0],
  fuelSmoke: [.143,.068,.036,.63, .036,.032,.03,.5, .132,.127,.121,0],
  /** electrical smoke off high-tech hulls: blue-grey */
  elecSmoke: [0.32, 0.38, 0.5, 0.4, 0.3, 0.34, 0.44, 0.3, 0.3, 0.32, 0.36, 0],
  /** hot shaped-charge jet: white core, blue-white edge */
  jet: [4.0, 3.6, 3.0, 1, 2.6, 1.6, 0.7, 0.8, 0.8, 0.3, 0.08, 0],
} as const satisfies Record<string, Ramp>;

/* -------------------------------------------------------------------------------------------------- atlas */

/** 2x2 atlas: 0 soft glow, 1 + 2 cloudy puffs, 3 hot spark dot */
function makeAtlas(): THREE.CanvasTexture {
  const T = 128, c = document.createElement('canvas');
  c.width = c.height = T * 2;
  const g = c.getContext('2d')!;
  const tile = (i: number) => [(i % 2) * T, (1 - Math.floor(i / 2)) * T] as const;
  { // glow
    const [x, y] = tile(0);
    const gr = g.createRadialGradient(x + 64, y + 64, 0, x + 64, y + 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x, y, T, T);
  }
  let seed = 17;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (const i of [1, 2]) { // cloudy puffs: many soft blobs inside a radial window
    const [x, y] = tile(i);
    const t = document.createElement('canvas'); t.width = t.height = T;
    const tg = t.getContext('2d')!;
    for (let k = 0; k < 46; k++) {
      const a = rnd() * 6.283, d = Math.pow(rnd(), 0.7) * 0.34 * T, r = (0.1 + rnd() * 0.2) * T;
      const px = T / 2 + Math.cos(a) * d, py = T / 2 + Math.sin(a) * d;
      const gr = tg.createRadialGradient(px, py, 0, px, py, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      tg.fillStyle = gr; tg.fillRect(0, 0, T, T);
    }
    tg.globalCompositeOperation = 'destination-in';
    const win = tg.createRadialGradient(T / 2, T / 2, T * 0.12, T / 2, T / 2, T * 0.5);
    win.addColorStop(0, 'rgba(0,0,0,1)'); win.addColorStop(0.7, 'rgba(0,0,0,0.6)'); win.addColorStop(1, 'rgba(0,0,0,0)');
    tg.fillStyle = win; tg.fillRect(0, 0, T, T);
    g.drawImage(t, x, y);
  }
  { // spark
    const [x, y] = tile(3);
    const gr = g.createRadialGradient(x + 64, y + 64, 0, x + 64, y + 64, 40);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x, y, T, T);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/* ------------------------------------------------------------------------------------------- flipbook atlas */

// public/assets/fx/fx_atlas.webp (scripts/gen-fx-atlas.py): fireball + smoke flipbooks (8x8 frames each, RG = screen
// normal, B = temperature / thinness, A = density) and a row of misc sprites. Loaded once, asynchronously; until it
// arrives (or if it is missing) every effect keeps the procedural canvas atlas above.
let fxBase = 'assets/fx/';
/** Override the effect texture folder (relative to the page). */
export function setFxTextureBase(path: string): void { fxBase = path.endsWith('/') ? path : path + '/'; }
let fxAtlas: THREE.Texture | null = null;
let fxAtlasState: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
const fxAtlasWaiters: ((t: THREE.Texture) => void)[] = [];
function whenFxAtlas(cb: (t: THREE.Texture) => void): void {
  if (fxAtlas) { cb(fxAtlas); return; }
  fxAtlasWaiters.push(cb);
  if (fxAtlasState !== 'idle' || typeof document === 'undefined' || typeof Image === 'undefined') return;
  fxAtlasState = 'loading';
  new THREE.TextureLoader().load(fxBase + 'fx_atlas.webp', (t) => {
    t.colorSpace = THREE.NoColorSpace; // packed data (normals / temperature), not colour
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4;
    t.needsUpdate = true;
    fxAtlas = t; fxAtlasState = 'ready';
    for (const w of fxAtlasWaiters.splice(0)) w(t);
  }, undefined, () => { fxAtlasState = 'failed'; });
}
/** misc sprite tiles of the atlas (bottom half, 8 x 4 tiles of 1/8 x 1/8) */
const MISC = { glow: 0, streak: 1, star: 2, dot: 3, ring: 4, scorch: 5, chip: 6, disc: 7 } as const;
function miscUv(tex: THREE.Texture, tile: number): THREE.Texture {
  const t = tex.clone();
  t.repeat.set(1 / 8, 1 / 8);
  t.offset.set((tile % 8) / 8, 0.5 - (Math.floor(tile / 8) + 1) / 8);
  t.needsUpdate = true;
  return t;
}

/** shared per-frame view uniforms for every effect shader */
const fxView = {
  /** world direction toward the sun (lights the smoke) */
  uSun: { value: new THREE.Vector3(-0.55, 0.62, 0.35).normalize() },
  /** world size of one screen pixel per unit of view distance (2 tan(fov/2) / viewport px): keeps thin streaks >= ~1 px */
  uPxK: { value: 0.0015 },
};

/* ---------------------------------------------------------------------------------------------- particles */

/** Particle tiles (emit `tex`): 0 glow, 1 + 2 billowing puff (fire pool: fireball flipbook, otherwise smoke flipbook;
 *  2 is the mirrored variant), 3 spark (a streak stretched along its velocity once the atlas is in), 4 star flare,
 *  6 muzzle tongue (a flame petal rooted at its position, pointing along its velocity, |velocity| = length / width;
 *  it does not move), 7 ejecta, 8 rising sheet of burning fuel, 9 spill, 10 short ballistic flash,
 *  11 motor wake, 12 + 13 shearing blast gas (fire) or dislodged soil (alpha),
 *  14 + 15 low clouds peeling off a loaded belt. */
class Particles {
  readonly mesh: THREE.Mesh;
  surface: FieldSurface | null = null;
  n = 0;
  private px: Float32Array; private py: Float32Array; private pz: Float32Array;
  private vx: Float32Array; private vy: Float32Array; private vz: Float32Array;
  private age: Float32Array; private life: Float32Array; private s0: Float32Array; private s1: Float32Array;
  private rot: Float32Array; private spin: Float32Array; private drag: Float32Array; private grav: Float32Array;
  private tex: Float32Array; private ramp: Float32Array;
  private aPos: THREE.InstancedBufferAttribute; private aSR: THREE.InstancedBufferAttribute;
  private aCol: THREE.InstancedBufferAttribute; private aTex: THREE.InstancedBufferAttribute;
  private aVel: THREE.InstancedBufferAttribute;
  private geo: THREE.InstancedBufferGeometry;
  private mat: THREE.ShaderMaterial;

  readonly cap: number;
  constructor(cap: number, atlas: THREE.Texture, mode: 'add' | 'alpha' | 'fire', lights: FlashLights, noise: THREE.Texture, heights: HeightBinding) {
    this.cap = cap;
    const f = (k: number) => new Float32Array(cap * k);
    this.px = f(1); this.py = f(1); this.pz = f(1); this.vx = f(1); this.vy = f(1); this.vz = f(1);
    this.age = f(1); this.life = f(1); this.s0 = f(1); this.s1 = f(1); this.rot = f(1); this.spin = f(1);
    this.drag = f(1); this.grav = f(1); this.tex = f(1); this.ramp = f(12);
    const quad = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.getAttribute('position'));
    geo.setAttribute('uv', quad.getAttribute('uv'));
    const mk = (k: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.aPos = mk(3); this.aSR = mk(2); this.aCol = mk(4); this.aTex = mk(1); this.aVel = mk(3);
    geo.setAttribute('iPos', this.aPos); geo.setAttribute('iSR', this.aSR); geo.setAttribute('iCol', this.aCol); geo.setAttribute('iTex', this.aTex); geo.setAttribute('iVel', this.aVel);
    geo.instanceCount = 0;
    this.geo = geo;
    const kind = mode === 'add' ? 0 : mode === 'fire' ? 1 : 2;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...heights.uniforms, uNoise: { value: noise }, uLightPos: { value: lights.positions }, uLightFlux: { value: lights.radiance }, map: { value: atlas }, uMode: { value: 0 }, uSun: fxView.uSun, uPxK: fxView.uPxK },
      defines: { KIND: kind },
      vertexShader: /* glsl */ `
        ${surfaceGLSL}
        attribute vec3 iPos; attribute vec2 iSR; attribute vec4 iCol; attribute float iTex; attribute vec3 iVel;
        uniform vec3 uLightPos[2], uLightFlux[2]; uniform float uMode; uniform vec3 uSun; uniform float uPxK;
        varying vec2 vUv; varying vec4 vCol; varying float vT; varying float vTile; varying vec2 vRot; varying vec3 vSunV;
        varying float vSoft; varying float vGain; varying vec3 vSpill;
        #if KIND == 1
          varying float vBurst;
        #endif
        void main() {
          float tile = floor(iTex);
          vT = clamp(iTex - tile, 0.0, 1.0);
          #if KIND == 2
            bool wake = tile > 13.5;
            if (wake) tile -= 13.;
          #endif
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          float c = cos(iSR.y), s = sin(iSR.y);
          vec2 ax = vec2(c, s), ay = vec2(-s, c);
          vec2 q = position.xy * iSR.x;
          vGain = 1.0;
          float dist = length(cameraPosition - iPos);
          #if KIND == 1
            vBurst = step(11.5, tile);
            if (vBurst > .5) {
              // The gas behind a blast head is slower. Stretch back into
              // the column without turning the rotating billows to face it.
              tile -= 11.;
              vec2 drift = (viewMatrix * vec4(iVel, 0.)).xy;
              float speed = length(drift);
              vec2 dir = vec2(dot(ax, drift), dot(ay, drift)) / max(.01, speed);
              float pull = min(.82, .19 * speed) * smoothstep(.01, .20, vT);
              q += dir * (dot(dir, q) - .36 * iSR.x) * pull;
            }
          #endif
          if (uMode > 0.5 && tile > 2.5 && tile < 3.5) {
            // spark: a streak along its screen-space velocity, long when fast; at least ~1.3 px thick
            vec3 vv = (viewMatrix * vec4(iVel, 0.0)).xyz;
            float sp = length(vv.xy);
            if (sp > 0.25) {
              ax = vv.xy / sp; ay = vec2(-ax.y, ax.x);
              float len = iSR.x * 1.36 + sp * mix(0.053, 0.019, vT);
              float w = iSR.x * 0.5, wMin = uPxK * dist * 2.6;
              vGain = min(1.0, w / wMin) * 1.6;
              // The spark marks its current position, with the shutter trail behind it.
              // Limit the trail on the strike frame so it cannot cross the plate.
              len *= mix(0.36, 1.0, smoothstep(0.0, 0.23, vT));
              q = vec2((position.x - 0.31) * len, position.y * max(w, wMin));
              tile = 5.0; // streak sprite
            }
          }
          #if KIND == 2
          if (tile > 11.5) {
            // A short shutter catches tumbling earth and powder.
            // Keep the exposure below one clod width even on release.
            vec2 vel = (viewMatrix * vec4(iVel,0.)).xy;
            float speed = length(vel);
            if (speed>.001) {
              ax = vel / speed;
              ay = vec2(-ax.y,ax.x);
            }
            q.x += (position.x-.5)*min(.014*speed,.79*iSR.x);
            q.y *= .84;
            tile = 7.;
          } else if (tile > 10.5) {
            // A section of exhaust is carried by its own wind field but
            // stretches along the segment the nozzle actually traversed.
            // Compress it correctly when the camera looks up the plume.
            vec2 tangent=(viewMatrix*vec4(iVel,0.)).xy;
            float stepPx=length(tangent);
            if(stepPx>.0001){
              ax=tangent/stepPx;
              ay=vec2(-ax.y,ax.x);
            }
            float reach=min(stepPx,2.8*iSR.x);
            q.x+=position.x*reach*(3.8-1.5*vT);
            vGain=mix(.64,1.,smoothstep(0.,.75*iSR.x,reach));
          } else
          #endif
          if (tile > 9.5) {
            // Keep the core on the world-space contact. Optical scatter stays
            // parallel to the sensor regardless of the hull or weapon yaw.
            ax = vec2(1.,0.);
            ay = vec2(0.,1.);
            float width = max(iSR.x, min(iSR.x * 2.3, uPxK * dist * 12.0));
            vGain = iSR.x / max(0.001, width);
            q = position.xy * width;
          } else if (tile > 8.5) {
            // Keep a visible scattering radius at overview zoom. Attenuate
            // subpixel sources so small-arms volleys stay below saturation.
            float diameter = max(iSR.x, min(iSR.x * 2.2, uPxK * dist * 18.0));
            vGain = iSR.x / max(0.001, diameter);
            q = position.xy * diameter;
          } else if (tile > 7.5) {
            // Resolve buoyancy in the camera plane. At steep camera pitches
            // the same flame is seen end-on, close to a round pocket of gas.
            vec2 drift = (viewMatrix * vec4(iVel, 0.0)).xy;
            float speed = length(drift);
            ay = speed > 0.01 ? drift / speed : vec2(0.0, 1.0);
            ax = vec2(ay.y, -ay.x);
            q.x *= 1.24;
            q.y *= 1.0 + min(1.34, speed * (0.54 + 0.18 * c));
            q.y += 0.25 * iSR.x;
          } else if (tile > 6.5) {
            // Ejecta fans follow projected velocity, with a short tail trailing
            // the head. Particles keep their world-space ballistic trajectory.
            vec2 vel = (viewMatrix * vec4(iVel, 0.0)).xy;
            float speed = length(vel);
            if (speed > 0.001) {
              ax = vel / speed;
              ay = vec2(-ax.y, ax.x);
            }
            q.x = (position.x - 0.28) * (iSR.x + min(0.126 * speed, 2.7 * iSR.x));
            q.y *= 0.58;
          } else if (tile > 5.5) {
            // muzzle tongue: rooted at iPos, along iVel (screen-projected, so a flash toward the camera foreshortens
            // into a round burst), |iVel| = length / width
            vec3 vv = (viewMatrix * vec4(iVel, 0.0)).xyz;
            float vl = length(vv), sp = length(vv.xy);
            ax = sp > 1e-4 ? vv.xy / sp : vec2(1.0, 0.0); ay = vec2(-ax.y, ax.x);
            float wd = iSR.x / max(1.0, vl);
            float len = max(iSR.x * (vl > 1e-4 ? sp / vl : 0.0), wd * 1.1);
            // Short straight jet, expanding flame, then the last gas travels
            // away from the port. Seen down the bore it stays centred.
            float advance = smoothstep(0.0, 0.32, vT);
            float release = smoothstep(0.28, 1.0, vT);
            float view = sp / max(vl, 1.e-4);
            float head = len * (0.42 + 0.58 * advance + 0.19 * release);
            float tail = head * 0.74 * release;
            float thick = wd * (0.53 + 0.55 * advance + 0.45 * release);
            float width = max(thick, uPxK * dist * 2.1);
            vGain = min(1.0, thick / max(width, 1.e-4));
            q = vec2(mix(tail, head, uv.x) - 0.38 * (head + tail) * (1.0 - view), position.y * width);
          }
          vec2 o = ax * q.x + ay * q.y;
          #if KIND == 2
            // As the tread moves on, fines spread along the ground.
            // Keep their overhead footprint unchanged.
            if (wake) {
              float low = 1. - smoothstep(.24,.69,abs(viewMatrix[1][2]));
              o *= vec2(1. + low * (.40 + 2.34 * vT), 1. + low * (.58 * vT - .11));
              // Low sun shines through flying snow between the denser
              // billows. Keep the extra spray under wheel height.
              if (iCol.b > iCol.r) {
                o.x *= 1. + .52 * low;
                vGain += low * (.5 + .75 * smoothstep(.32,.97,dot(normalize(iPos-cameraPosition),uSun)));
              }
            }
          #endif
          vec3 wp = iPos + right * o.x + up * o.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
          vRot = tile > 7.5 ? vec2(c, s) : ax;
          // Sample the two transient lights at billboard corners. Wrap the
          // flash through smoke without another translucent pass.
          vSpill = vec3(0.0);
          #if KIND != 0
            for (int i = 0; i < 2; ++i) {
              vec3 delta = wp - uLightPos[i];
              vSpill += uLightFlux[i] / (0.7 + dot(delta, delta));
            }
          #endif
          // soft particles against the ground plane: fade as the billboard nears y = 0 along the view ray
          vec3 fwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
          vSoft = ((wp.y - groundHeight(wp.xz)) / max(0.3, -fwd.y)) / max(0.04, iSR.x * 0.3);
          vSunV = normalize((viewMatrix * vec4(uSun, 0.0)).xyz);
          vTile = tile;
          vUv = uv;
          vCol = iCol;
          #if KIND == 2
            if (wake) {
              vCol.rgb *= vGain;
              vCol.a *= min(1.52,vGain);
            }
          #endif
          // A flash below the camera can fill the lens from outside
          // the frame. Keep some glare through the plume and full
          // intensity below 63% of the viewport height.
          float inverseHeight = 2.0 * gl_Position.w / max(0.0001, iSR.x * projectionMatrix[1][1]);
          vCol.a *= mix(0.052, 1.0, smoothstep(0.23, 1.58, inverseHeight));
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D map, uNoise; uniform float uMode;
        varying vec2 vUv; varying vec4 vCol; varying float vT; varying float vTile; varying vec2 vRot; varying vec3 vSunV;
        varying float vSoft; varying float vGain; varying vec3 vSpill;
        #if KIND == 1
          varying float vBurst;
        #endif
        vec2 miscUv(float m, vec2 uv) { return vec2((mod(m, 8.0) + uv.x) / 8.0, 0.5 - (floor(m / 8.0) + 1.0 - uv.y) / 8.0); }
        vec2 flipUv(float region, float fr, vec2 uv) {
          float col = mod(fr, 8.0), row = floor(fr / 8.0);
          return vec2((region * 8.0 + col + uv.x) / 16.0, 1.0 - (row + 1.0 - uv.y) / 16.0);
        }
        void main() {
          vec3 rgb = vCol.rgb; float a;
          #if KIND == 2
          if (vTile > 10.5) {
            // A hot, transparent stream grows into striated condensate.
            // Distort the edges before the centre so there is no row
            // of detached smoke puffs in a fresh trail.
            vec2 p=2.*vUv-1.;
            vec2 uv=vUv*vec2(.84,.42)+vRot-vec2(.32,.11)*vT;
            float curl=texture2D(uNoise,uv).r-.5;
            float fibre=texture2D(uNoise,uv*vec2(2.3,3.6)+curl*.45).r-.5;
            float age=smoothstep(.035,.45,vT);
            float y=p.y+(.32+age*.79)*curl+(.22+.35*age)*fibre;
            float envelope=(1.-smoothstep(.08,1.,abs(p.x)))*(1.-smoothstep(.57,1.,abs(p.y)));
            float density=exp2(-y*y*(9.6-3.5*age));
            float edge=clamp(.75+(1.27+age)*curl+(1.04+age)*fibre,.018,1.36);
            a=vCol.a*vGain*density*envelope*edge*clamp(vSoft,0.,1.);
            rgb*=.65+.18*vSunV.y+.53*curl+.35*fibre;
            rgb+=min(vSpill,vec3(2.2))*(.53-.18*vT);
          } else
          #endif
          if (vTile > 9.5) {
            // Compact burning gas with a much fainter horizontal lens skirt.
            // The glint closes before the last incandescent fragments die.
            vec2 p = 2.0 * vUv - 1.0;
            float r2 = dot(p,p);
            float pulse = 1.0 - smoothstep(0.12, 0.76, vT);
            float core = exp2(-r2 * (19.0 + 36.0 * vT));
            float streak = exp2(-3.8 * p.x*p.x - 420.0 * p.y*p.y);
            float veil = max(0., 1.0-r2);
            a = (core + 0.24 * streak * pulse + 0.31 * veil / (1.0 + 14.0*r2))
                * veil * vCol.a * vGain;
            rgb *= mix(vec3(0.86,0.42,0.13), vec3(1.18,1.17,1.1), max(core, pulse * 0.56));
          } else if (vTile > 8.5) {
            // Lens scattering with a tight inner glow and soft inverse-square skirt.
            vec2 p = vUv * 2.0 - 1.0;
            float r2 = dot(p, p);
            float edge = max(0.0, 1.0 - r2);
            a = vCol.a * vGain * edge * edge / (1.0 + 11.0 * r2);
            // Flat decks also slice the billboard at their depth plane.
            // Fade into the spill before reaching the visible surface.
            a *= smoothstep(0., .17, vSoft);
          } else if (vTile > 7.5) {
            // Fuel carried up through a twisting shear layer. Erode the
            // edges first, leaving separated ribbons at the cooling tip.
            vec2 q = vec2(vUv.x * 2.0 - 1.0, vUv.y);
            vec2 flow = vUv * vec2(0.74, 0.56) + vRot - vec2(0.0, vT * 1.24);
            float bend = texture2D(uNoise, flow * 0.59).r - 0.5;
            float billow = texture2D(uNoise, flow + vec2(0.45, 0.19) * bend).r - 0.5;
            float wisps = texture2D(uNoise, flow * vec2(3.5, 1.8) + billow * 0.48).r - 0.5;
            float flank = abs(q.x + (0.22 + q.y) * (bend * 1.06 + billow * 0.57));
            float fuel = 0.91 - q.y * 0.77 - flank * (1.14 + q.y * 0.28)
                       + billow * 1.02 + wisps * 0.86 - vT * 0.33;
            fuel -= 0.74 * (1.0 - smoothstep(0.0, 0.27, q.y + 0.2 * wisps));
            float filament = 1.0 - smoothstep(.02, .24, abs(fuel - .36));
            fuel += filament * (texture2D(uNoise, flow * vec2(6.1, 2.7) + wisps).r - .5) * .47;
            float flame = smoothstep(0.04, 0.62, fuel);
            float core = smoothstep(0.54, 0.92, fuel);
            vec2 border = smoothstep(vec2(0.0), vec2(0.16, 0.26), 0.5 - abs(vUv - 0.5));
            a = smoothstep(-0.15, 0.35, fuel) * border.x * border.y * vCol.a * clamp(vSoft, 0.0, 1.0);
            rgb *= mix(vec3(0.32, 0.034, 0.005), vec3(0.91, 0.39, 0.12), flame);
            rgb += core * vec3(0.52, 0.86, 0.38) * min(1.0, rgb.r);
          } else if (vTile > 6.5) {
            // Coarse clumps with fine radial streaks, thinned at both ends.
            vec2 q = vUv * 2.0 - 1.0;
            vec2 coord = vUv + vRot * 0.13;
            float mass = texture2D(uNoise, coord * vec2(1.1, 4.9)).r;
            float grit = texture2D(uNoise, coord * 13.0).r;
            float body = 1.0 - q.x * q.x - q.y * q.y * (1.6 + q.x);
            float edge = smoothstep(0.0, 0.43, body);
            a = edge * smoothstep(0.68, 1.26, mass + grit + 0.4 * body) * vCol.a;
            a *= smoothstep(0.0, 0.74, vSoft);
            rgb *= 0.14 + 0.82 * mass + 0.38 * grit;
            rgb += min(vSpill * 0.035, vec3(0.28)) * grit;
          } else if (vTile > 5.5) {
            // muzzle tongue: narrow neck at the muzzle, fat body a third of the way out, pointed tip; white-hot along the
            // axis near the root
            float x = vUv.x, y = vUv.y * 2.0 - 1.0;
            // Underexpanded jet: successive compression cells shrink and
            // cool down the barrel axis. Let turbulence erode the outer flame.
            vec2 flow = vec2(x * 2.3 - vT * 1.58, y * 0.47) + vRot * 0.37;
            float eddy = texture2D(uNoise, flow).r - 0.5;
            float jetBreak = texture2D(uNoise, flow * 2.27 + eddy * 0.35).r - 0.5;
            y += (eddy * 0.48 + jetBreak * 0.26) * smoothstep(0.02, 0.61, x);
            float phase = x * (23.0 + 11.0 * x) - 5.0 * vT;
            float cells = 0.5 + 0.5 * cos(phase);
            float curl = sin(x * 16.0 + y * 5.3 - vT * 11.0)
                       + 0.55 * sin(x * 39.0 - y * 8.0 + vT * 13.0 + sin(y * 15.0 + x * 9.0));
            float prof = pow(x, 0.45) * pow(1.0 - x, 0.9) * (2.02 + 0.12 * cells + 0.32 * curl + eddy * 1.43);
            float d = abs(y) / max(prof, 1e-3);
            a = (1.0 - smoothstep(0.23, 1.0, d)) * smoothstep(0.0, 0.05, x) * vCol.a;
            // white-hot along the axis near the root, burning out to orange-yellow at the edges and the tip
            float core = exp(-d * d * 5.0) * (1.0 - 0.75 * x);
            float diamonds = exp(-d * (4.0 + 9.0 * cells)) * cells * (1.0 - x);
            rgb = mix(rgb * vec3(0.64, 0.24, 0.06), rgb, core) + rgb * vec3(0.7, 0.87, 1.0) * diamonds;
            // The white pressure cells die first. The remaining turbulent
            // fringe breaks up as the gas leaves the bore.
            float decay = smoothstep(0.24, 0.89, vT);
            float tear = smoothstep(-0.21, 0.23, jetBreak + eddy + 0.2 - 0.36 * d);
            rgb *= (0.89 + 0.52 * jetBreak) * mix(vec3(1.), vec3(0.82, 0.51, 0.26), decay);
            a *= vGain * mix(1., tear, decay);
            a *= (1.0 - smoothstep(0.78, 1.0, abs(vUv.y * 2.0 - 1.0))) * (1.0 - smoothstep(0.85, 1.0, x));
          } else if (uMode < 0.5) {
            // procedural fallback atlas (2 x 2)
            float t = vTile > 3.5 ? 0.0 : vTile;
            vec2 cell = vec2(mod(t, 2.0), floor(t / 2.0));
            a = texture2D(map, (cell + vUv) * 0.5).a * vCol.a;
          } else if (vTile > 0.5 && vTile < 2.5) {
            // billowing flipbook puff, two frames blended
            vec2 uv = vTile > 1.5 ? vec2(1.0 - vUv.x, vUv.y) : vUv;
            // Advect fine structure in the rotating particle's frame. The tiled field
            // dissolves into its mip average for small projected smoke puffs.
            vec2 flow = uv * (1.27 - 0.36 * vT) + vRot * 0.37 - vT * vec2(0.08, 0.46);
            float eddy = texture2D(uNoise, flow).r - 0.5;
            float detail = texture2D(uNoise, flow * 2.7 + 0.34 * eddy).r - 0.5;
            float fold = eddy + 0.57 * detail;
            float stretch = .067, age = vT;
            #if KIND == 1
              // Let pockets churn at different rates in a same-tick salvo.
              // Rotation is bound to the particle, not its recycled pool slot.
              stretch += vBurst * .17;
              age += vBurst * .22 * vRot.x * vT * (1. - vT);
            #elif KIND == 2
              // Shear oily smoke at different rates on either side of
              // a wake. Two consecutive cards should not reveal the same
              // advancing flipbook contour against a bright sky.
              float soot = 1. - smoothstep(.11,.26,rgb.g);
              stretch += soot * (.079 + .096 * vT);
              age += soot * .34 * vRot.y * vT * (1. - vT);
            #endif
            uv += vec2(eddy, detail) * stretch * (1.0 - pow(max(abs(uv.x - 0.5), abs(uv.y - 0.5)) * 2.0, 4.0));
            float fr = age * 62.999, f0 = floor(fr);
            float region = ${kind === 1 ? '0.0' : '1.0'};
            vec4 tx = mix(texture2D(map, flipUv(region, f0, uv)), texture2D(map, flipUv(region, min(f0 + 1.0, 63.0), uv)), fr - f0);
            vec2 nxy = tx.rg * 2.0 - 1.0;
            if (vTile > 1.5) nxy.x = -nxy.x;
            nxy = vec2(nxy.x * vRot.x - nxy.y * vRot.y, nxy.x * vRot.y + nxy.y * vRot.x);
            vec3 n = vec3(nxy, sqrt(max(0.0, 1.0 - dot(nxy, nxy))));
            float ndl = dot(n, vSunV);
            float lit = clamp(ndl * 0.62 + 0.42, 0.0, 1.0);
            float soft = clamp(vSoft, 0.0, 1.0);
            float density = clamp(tx.a * (1.0 + fold * (1.7 - tx.a)), 0.0, 1.0);
            a = density * vCol.a * soft;
            #if KIND == 1
              // Burning pockets and partially opaque soot share a surface. Only
              // the hottest folds approach white, keeping the billows visible.
              // Hot gas pockets remain visible through gaps in a cooling
              // soot skin. Oblique surfaces have longer optical paths.
              float depth = density * (1.38 - n.z * 0.74);
              float charred = smoothstep(0.09, 0.81, vT) * depth;
              float shear = vBurst * smoothstep(.03, .39, vT);
              a *= 1. - shear * .78 * (1. - smoothstep(-.35,.12,fold+.12-.10*depth));
              float heat = clamp(tx.b + (0.46 + .34*vBurst)*fold - 0.36*charred - 0.13*vT - .07*shear, 0., 1.);
              float flame = smoothstep(0.23, 0.68, heat);
              float core = smoothstep(0.86, 1.0, heat) * (1.0 - smoothstep(0.07, 0.38, vT));
              vec3 gas = rgb * (0.13 + 0.84 * heat * heat);
              gas *= mix(vec3(0.85, 0.17, 0.035), vec3(1.0, 0.86, 0.72), heat * heat);
              gas *= exp(-vec3(0.8, 1.6, 2.1) * charred);
              gas += vec3(1.08, 1.36, 1.12) * core * min(1.0, dot(rgb, vec3(0.33)));
              vec3 soot = vec3(0.058, 0.052, 0.049) * (0.27 + 1.62 * lit);
              soot += vec3(0.27, 0.047, 0.008) * density * (1.0 - vT) * heat;
              rgb = mix(soot + min(vSpill * 0.044, vec3(0.48)), gas, flame);
              a *= 1.0 - 0.35 * charred;
            #elif KIND == 2
              // Thin lobes transmit sunlight. The dense centre self-shadows
              // and scatters short-lived flashes from nearby detonations.
              // Compress the bright side of the lobe where the smoke
              // itself blocks the sun. Backlit, porous edges stay bright.
              float trans = exp(-density * (2.4 + 1.1 * (1.0 - lit)));
              a *= 1.0 + soot * .46 * (1.0 - density);
              rgb *= 1.0 - soot * .47 * (1.0 - trans) * (1.0 - lit);
              float rim = (1.0 - smoothstep(0.0, 0.46, abs(ndl))) * trans;
              rgb *= (0.19 + 0.86 * lit + 0.41 * trans + 0.35 * rim) * vec3(1.08, 1.0, 0.91);
              rgb += min(vSpill * (0.04 + 0.14 * tx.b), vec3(0.89)) * (0.42 + 0.58 * trans);
            #else
              a *= 0.8;
            #endif
          } else {
            if (vTile > 4.5) {
              // velocity streak: gaussian across, hot head, long tapering tail
              vec2 c = vUv * 2.0 - 1.0;
              rgb *= mix(vec3(0.84, 0.43, 0.17), vec3(1.2, 1.1, 1.0), smoothstep(-0.7, 0.82, c.x));
              a = exp(-c.y * c.y * (11.0 - 4.0 * c.x)) * (1.0 - smoothstep(0.75, 1.0, c.x)) * smoothstep(-1.0, 0.2, c.x) * (0.45 + 0.55 * (c.x * 0.5 + 0.5)) * vCol.a * vGain;
            } else {
              float m = vTile < 0.5 ? ${MISC.glow}.0 : vTile < 3.5 ? ${MISC.dot}.0 : ${MISC.star}.0;
              a = texture2D(map, miscUv(m, vUv)).a * vCol.a * vGain;
            }
          }
          if (a < 0.003) discard;
          gl_FragColor = vec4(rgb, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          // Tone map straight radiance first. Premultiplying before conversion
          // gives faint soot an opaque bright outline in direct rendering.
          #if KIND == 1
            gl_FragColor.rgb *= a;
          #endif
        }`,
      transparent: true, depthWrite: false, depthTest: true,
      ...(mode === 'add' ? additiveLight : mode === 'fire' ? {
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      } : { blending: THREE.NormalBlending }),
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = mode === 'add' ? 8 : mode === 'fire' ? 7 : 6;
  }

  /** switch to the flipbook atlas */
  useAtlas(t: THREE.Texture): void { this.mat.uniforms.map.value = t; this.mat.uniforms.uMode.value = 1; }

  get full(): boolean { return this.n >= this.cap; }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, spin: number, drag: number, grav: number, tex: number, ramp: Ramp, hdr = 1,
       tx=0,ty=0,tz=0): void {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    this.age[i] = -1; this.life[i] = life; this.s0[i] = s0; this.s1[i] = s1;
    this.rot[i] = Math.random() * 6.283; this.spin[i] = spin; this.drag[i] = drag; this.grav[i] = grav; this.tex[i] = tex;
    // Store the fixed wake tangent in the existing instance stream. The
    // simulation velocity still drifts freely with the wind.
    if(tex===11)this.aVel.setXYZ(i,tx,ty,tz);
    const o = i * 12;
    for (let k = 0; k < 12; k++) this.ramp[o + k] = (k & 3) === 3 ? ramp[k] : ramp[k] * hdr;
  }

  update(dt: number): void {
    let i = 0;
    const last = () => this.n - 1;
    while (i < this.n) {
      const step = particleStep(this.age[i], this.life[i], dt);
      const a = this.age[i] = Math.max(0, this.age[i]) + step;
      if (a >= this.life[i]) {
        const l = last();
        if (i !== l) this.copy(l, i);
        this.n--;
        continue;
      }
      if (this.tex[i] === 6) { i++; continue; } // muzzle tongues stay put (their velocity is a direction)
      const dk = Math.max(0, 1 - this.drag[i] * step);
      this.vx[i] *= dk; this.vy[i] = this.vy[i] * dk + this.grav[i] * step; this.vz[i] *= dk;
      this.px[i] += this.vx[i] * step; this.py[i] += this.vy[i] * step; this.pz[i] += this.vz[i] * step;
      if (this.grav[i] < 0) {
        const floor = .03 + (this.surface?.height(this.px[i], this.pz[i]) ?? 0);
        if (this.py[i] < floor) { this.py[i] = floor; this.vy[i] = 0; this.vx[i] *= .5; this.vz[i] *= .5; }
      }
      i++;
    }
    const aP = this.aPos.array as Float32Array, aS = this.aSR.array as Float32Array, aC = this.aCol.array as Float32Array, aT = this.aTex.array as Float32Array, aV = this.aVel.array as Float32Array;
    for (let j = 0; j < this.n; j++) {
      const t = this.age[j] / this.life[j];
      aP[j * 3] = this.px[j]; aP[j * 3 + 1] = this.py[j]; aP[j * 3 + 2] = this.pz[j];
      if (this.tex[j]!==11) {
        aV[j * 3] = this.vx[j]; aV[j * 3 + 1] = this.vy[j]; aV[j * 3 + 2] = this.vz[j];
      }
      this.rot[j] += this.spin[j] * dt;
      aS[j * 2] = this.s0[j] + (this.s1[j] - this.s0[j]) * Math.sqrt(t);
      aS[j * 2 + 1] = this.rot[j];
      const o = j * 12;
      let f: number, a0: number, a1: number;
      if (t < 0.35) { f = t / 0.35; a0 = o; a1 = o + 4; } else { f = (t - 0.35) / 0.65; a0 = o + 4; a1 = o + 8; }
      const fade = Math.min(1, t / 0.06);
      const r = this.ramp;
      aC[j * 4] = r[a0] + (r[a1] - r[a0]) * f; aC[j * 4 + 1] = r[a0 + 1] + (r[a1 + 1] - r[a0 + 1]) * f; aC[j * 4 + 2] = r[a0 + 2] + (r[a1 + 2] - r[a0 + 2]) * f;
      aC[j * 4 + 3] = (r[a0 + 3] + (r[a1 + 3] - r[a0 + 3]) * f) * fade;
      // tile in the integer part, life fraction (flipbook frame) in the fraction
      aT[j] = this.tex[j] + Math.min(0.999, t);
    }
    this.geo.instanceCount = this.n;
    for (const a of this.attrs) uploadPrefix(a, this.n);
  }

  private get attrs() { return [this.aPos, this.aSR, this.aCol, this.aTex, this.aVel]; }
  private copy(from: number, to: number): void {
    // runs per particle death: no per-call array
    this.px[to] = this.px[from]; this.py[to] = this.py[from]; this.pz[to] = this.pz[from];
    this.vx[to] = this.vx[from]; this.vy[to] = this.vy[from]; this.vz[to] = this.vz[from];
    this.age[to] = this.age[from]; this.life[to] = this.life[from]; this.s0[to] = this.s0[from]; this.s1[to] = this.s1[from];
    this.rot[to] = this.rot[from]; this.spin[to] = this.spin[from]; this.drag[to] = this.drag[from]; this.grav[to] = this.grav[from];
    this.tex[to] = this.tex[from];
    if(this.tex[from]===11)this.aVel.copyAt(to,this.aVel,from);
    for (let k = 0; k < 12; k++) this.ramp[to * 12 + k] = this.ramp[from * 12 + k];
  }

  clear(): void { this.n = 0; this.geo.instanceCount = 0; }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}

/* ------------------------------------------------------------------------------------------ flat decal pool */

function drape(mat: THREE.MeshBasicMaterial, heights: HeightBinding) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, heights.uniforms);
    sh.vertexShader = surfaceGLSL + sh.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      if (fieldExtent.x > 0.) {
        transformed.y += groundHeight((instanceMatrix * vec4(transformed, 1.)).xz);
        // The .002 glow film is thinner than the interpolation error
        // over a ridge. Bias by the actual span between samples, keeping
        // small reflections underneath the wheels and tracks.
        if (instanceMatrix[3].y < .01) {
          float cell = length(instanceMatrix[0].xyz) / 8.;
          transformed.y += min(.045,cell*(.006+.004*cell));
        }
      }
    `);
  };
  mat.customProgramCacheKey = () => 'fxSurface';
}

/** ground-plane quads (shock rings, light pools) with life + per-instance colour fade */
class Flats {
  readonly mesh: THREE.InstancedMesh;
  surface: FieldSurface | null = null;
  n = 0;
  private d: { x: number; z: number; y: number; s0: number; s1: number; rot: number; age: number; life: number; r: number; g: number; b: number }[] = [];
  readonly cap: number;
  /** hold: snap out to s1 in the first 18% of the life and stay there while fading (an area marker, not a shock ring) */
  private hold: boolean;
  constructor(cap: number, geo: THREE.BufferGeometry, mat: THREE.Material, order: number, hold = false) {
    this.cap = cap;
    this.hold = hold;
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = order;
  }
  add(x: number, z: number, y: number, s0: number, s1: number, life: number, r: number, g: number, b: number): void {
    if (this.d.length >= this.cap) this.d.shift();
    this.d.push({ x, z, y, s0, s1, rot: Math.random() * 6.28, age: 0, life, r, g, b });
  }
  update(dt: number, eye?: THREE.Vector3): void {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const col = this.mesh.instanceColor!.array as Float32Array;
    let w = 0, alive = 0;
    for (let i = 0; i < this.d.length; i++) {
      const e = this.d[i];
      e.age += dt;
      if (e.age >= e.life) continue;
      this.d[alive++] = e;
      let gain = 1;
      if (eye) {
        // Only the tactical overlay has an exact circular boundary. At
        // ground level keep the physical shock wave and airborne dust.
        // Re-evaluate while paused so a zoom never freezes the overlay.
        const ground = this.surface?.height(e.x,e.z) ?? 0;
        const range = p.set(e.x, ground + e.y, e.z).distanceTo(eye);
        gain = THREE.MathUtils.smoothstep(range * fxView.uPxK.value, 1/36, 1/13)
          * THREE.MathUtils.smoothstep((eye.y - ground - e.y) / Math.max(.01, range), .22, .55);
        if (gain <= .002) continue;
      }
      const t = e.age / e.life;
      const ts = this.hold ? Math.min(1, t / 0.18) : t;
      const sc = e.s0 + (e.s1 - e.s0) * (1 - (1 - ts) * (1 - ts));
      q.setFromAxisAngle(up, e.rot);
      m.compose(p.set(e.x, e.y, e.z), q, s.set(sc, 1, sc));
      m.toArray(this.mesh.instanceMatrix.array as unknown as number[], w * 16);
      const f = this.hold ? gain * (t < 0.18 ? 0.6 + 0.4 * ts : 1 - (t - 0.18) / 0.82) : (1 - t) * (1 - t);
      col[w * 3] = e.r * f; col[w * 3 + 1] = e.g * f; col[w * 3 + 2] = e.b * f;
      w++;
    }
    this.d.length = alive;
    this.n = w;
    this.mesh.count = w;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
  clear(): void { this.d.length = 0; this.n = 0; this.mesh.count = 0; }
}

/* ------------------------------------------------------------------------------------------------- debris */

// Keep the flight and the cast shadow intact as a torn plate crosses
// the lens. Once it spans a large fraction of the view, taper its
// silhouette about its own centre before it can clip the near plane.
const looseVertex = /* glsl */ `
  #include <begin_vertex>
  float width = max(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
  float depth = -(modelViewMatrix * instanceMatrix[3]).z;
  float screens = 2. * depth / max(.0001, projectionMatrix[1][1] * width);
  transformed *= smoothstep(2.1, 13.5, screens);
`;

/** A fractured laminate, shared by flying strips and the plates left on
 * the deck. Sample in the die's coordinates so the wear turns with the
 * steel and survives cooling, pool compaction and the near-camera taper. */
function fragmentMetal(noise: THREE.Texture, flying: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    roughness: flying ? .62 : .82, metalness: flying ? .45 : .32, flatShading: true,
  });
  mat.onBeforeCompile = sh => {
    sh.uniforms.scaleMap = { value: noise };
    const varyings = 'varying vec4 vStock; varying float vHeat;';
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        ${varyings}
        ${flying ? 'attribute float iHeat;' : ''}`)
      .replace('#include <begin_vertex>', `${looseVertex}
        ${flying ? `
        // The soil die is near-cubic. The thickest strip is under .4 of its length.
        vStock = vec4(position.xz, normal.y, step(length(instanceMatrix[1].xyz), .5 * width));` : `
        // Unfold the cut edge onto its long axis and its depth. Sampling
        // XZ down the cut stretches a single glint into a vertical stripe.
        bool cut = abs(normal.y) < .3;
        vec2 side = abs(normal.x) > abs(normal.z) ? position.zy : position.xy;
        // The stock length is constant through flight, taper and rest.
        vStock = vec4(cut ? side : position.xz, float(cut), fract(9.37 * width));`}
        vHeat = ${flying ? 'iHeat * (.56 + .58 * smoothstep(.1, .56, abs(position.x)))' : '0.'};`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        ${varyings}
        uniform sampler2D scaleMap;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 plate = vStock.xy;
        // Preserve a little of the hull's paint in the cooler recesses.
        // The top skin peels back to dark scale and a bright torn lip.
        float seed = dot(diffuseColor.rgb,vec3(2.3,1.7,3.1));
        float oxide = texture2D(scaleMap, plate + seed).r - .5;
        float grit = texture2D(scaleMap, plate * vec2(2.79,4.67) + seed*.61).r - .5;
        float wear = .17*oxide + .12*grit;
        float rim = max(abs(plate.x),abs(plate.y)) + wear;
        float fold = plate.y + .12*plate.x - .055 + .43*wear;
        float fine = 1. - smoothstep(.035,.14,fwidth(fold));
        // Split from the notched rim to the fold. Keep one raw edge;
        // soften both features before the strip becomes subpixel.
        ${flying ? `
        float strip = vStock.w;
        float split = plate.x - .065 - .17*plate.y + .61*wear;
        float torn = fine * (1. - smoothstep(-.14,.09,plate.y));` : `
        // Some pieces retain the crease alone. The rest tear from
        // either edge, at a different angle and station on each strip.
        float strip = 1.;
        float tear = vStock.w - .5;
        float split = plate.x - .48*tear + (.63*tear-.07)*plate.y + .61*wear;
        float torn = fine * smoothstep(.06,.24,abs(tear))
                   * (1. - smoothstep(-.14,.09,plate.y * sign(tear)));`}
        float seam = max(torn * (1. - smoothstep(.008,.042,abs(split))),
                         fine * (1. - smoothstep(.014,.049,abs(fold))));
        float nick = smoothstep(.36,.47,rim) + fine * (1. - smoothstep(.008,.026,abs(fold-.055)))
                   + torn * (1. - smoothstep(.006,.035,abs(split+.044)));
        ${flying ? `float bare = strip * clamp(nick + .72*(1.-abs(vStock.z)) + smoothstep(.065,.11,wear),0.,1.);` : `
        // The exposed core is blackened, with isolated flashes of steel
        // at a torn lamination. Only the peeled skin catches a wide glint.
        float chip = smoothstep(.03,.095,wear);
        float bare = mix(min(.78, .52*nick + .39*chip), .04 + .19*chip, vStock.z);`}
        vec3 skin = diffuseColor.rgb / (1. + 3.6*diffuseColor.rgb);
        skin *= max(.09,.51 + .85*oxide + .67*grit) * (1. - .9*seam);
        vec3 steel = vec3(.185,.195,.20) * (.8 + 1.2*grit);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(skin,steel,bare),strip);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor,.46,bare);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor,.78,bare);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(2.6, .9, .22) * vHeat * vHeat * (1.55 + bare);`);
  };
  mat.customProgramCacheKey = () => flying ? 'fxDebris4' : 'fxScrap3';
  return mat;
}

/** A torn strip with a crimped seam and a tapered, twisted tip. At full
 * thickness the same die makes a clod of earth, all in one instanced draw. */
function shardGeometry(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, .56, 1, 3, 1, 1);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  // Four stations: length, offset, width, bend, shear.
  // A sheared end and a bite out of the lower edge, with enough
  // material behind the split to hold a cold, rolled-over corner.
  const die = [[-.51,.035,.70,.04,.10], [-.235,-.115,.80,-.07,-.045],
               [.115,.155,.57,.075,.14], [.49,-.045,.57,-.16,.06]];
  for (let i = 0; i < p.count; i++) {
    const j = Math.round((p.getX(i) + .5) * 3), z = p.getZ(i);
    const [x, offset, width, bend, shear] = die[j];
    p.setXYZ(i, x + z * shear, p.getY(i) * (j===3 ? .60 : .93) + bend + z*x*.29, offset + z*width);
  }
  g.computeVertexNormals();
  return g;
}

const shardStride = 19;
/** Short-lived flying fragments: strips of torn armour or clods, glowing hot for their first
 *  half second, tumbling, bouncing and shrinking away. */
class Debris {
  readonly mesh: THREE.InstancedMesh;
  surface: FieldSurface | null = null;
  private n = 0;
  private cap: number;
  private a: Float32Array; // x y z vx vy vz rx ry rz wx wy wz length life age heat thickness width loose
  private heatAttr: THREE.InstancedBufferAttribute;
  constructor(cap: number, noise: THREE.Texture) {
    this.cap = cap;
    this.a = new Float32Array(cap * shardStride);
    const geo = shardGeometry();
    this.heatAttr = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    this.heatAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iHeat', this.heatAttr);
    this.mesh = new THREE.InstancedMesh(geo, fragmentMetal(noise, true), cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.castShadow = true;
    this.colors = new Float32Array(cap * 3);
  }
  private colors: Float32Array;
  /** tone: grey level, or an rgb paint colour; heat 0..1: glows orange-hot, cooling over ~0.6 s */
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, tone: number | readonly [number, number, number], heat = 0, armour = false, loose = false): void {
    // Loose soil must leave room in this pool for fresh armour hits.
    if (loose && this.n >= this.cap*.6) return;
    const i = this.n < this.cap ? this.n++ : Math.floor(Math.random() * this.cap);
    const o = i * shardStride, a = this.a;
    const metal = armour || heat > 0;
    a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = vx; a[o + 4] = vy; a[o + 5] = vz;
    a[o + 6] = Math.random() * 6; a[o + 7] = Math.random() * 6; a[o + 8] = Math.random() * 6;
    a[o + 9] = R(-9, 9); a[o + 10] = R(-9, 9); a[o + 11] = R(-9, 9);
    // Derive the strip's aspect from the launch spin once. Cooling and
    // losing momentum must never change a fragment into a different shape.
    a[o + 12] = size * (metal ? 1.2 + .035 * a[o+9] : .94);
    // Give a high ejection time to return to the bed before it crumbles.
    a[o + 13] = loose ? Math.max(R(.62,.95),vy/7+.36) : R(1.6,3.2);
    a[o + 14] = 0; a[o + 15] = heat;
    a[o + 16] = size * (metal ? .21 + .012 * a[o+10] : .82);
    a[o + 17] = size * (metal ? .48 + .032 * a[o+11] : .87);
    a[o + 18] = loose ? 1 : 0;
    if (typeof tone === 'number') { this.colors[i * 3] = tone; this.colors[i * 3 + 1] = tone * 0.92; this.colors[i * 3 + 2] = tone * 0.85; }
    else { this.colors[i * 3] = tone[0]; this.colors[i * 3 + 1] = tone[1]; this.colors[i * 3 + 2] = tone[2]; }
  }
  update(dt: number): void {
    if (!this.n) return;
    const col = this.mesh.instanceColor!.array as Float32Array, ht = this.heatAttr.array as Float32Array;
    let i = 0;
    while (i < this.n) {
      const o = i * shardStride, a = this.a;
      a[o + 14] += dt;
      if (a[o + 14] >= a[o + 13]) { // swap-remove
        const l = (this.n - 1) * shardStride;
        for (let k = 0; k < shardStride; k++) a[o + k] = a[l + k];
        this.colors[i * 3] = this.colors[(this.n - 1) * 3]; this.colors[i * 3 + 1] = this.colors[(this.n - 1) * 3 + 1]; this.colors[i * 3 + 2] = this.colors[(this.n - 1) * 3 + 2];
        this.n--;
        continue;
      }
      a[o + 4] -= 14 * dt;
      a[o] += a[o + 3] * dt; a[o + 1] += a[o + 4] * dt; a[o + 2] += a[o + 5] * dt;
      a[o + 15] = Math.max(0, a[o + 15] - dt * 1.6);
      const floor = (this.surface?.height(a[o],a[o+2]) ?? 0) + a[o+16] * .29;
      if (a[o + 1] < floor) {
        a[o + 1] = floor;
        if (a[o + 18]) {
          // A lump of soil breaks on landing instead of skating like shrapnel.
          a[o+3]=a[o+4]=a[o+5]=a[o+9]=a[o+10]=a[o+11]=0;
        } else if (a[o + 4] < -1) a[o + 4] *= -0.32;
        else {
          a[o + 4] = 0;
          // Roll onto the nearest flat face after the final bounce.
          const roll = Math.min(1, 20 * dt);
          for (let j = o + 6; j <= o + 8; j += 2) a[j] += (Math.round(a[j]/Math.PI)*Math.PI - a[j]) * roll;
        }
        a[o + 3] *= 0.7; a[o + 5] *= 0.7; a[o + 9] *= 0.6; a[o + 10] *= 0.6; a[o + 11] *= 0.6;
      }
      a[o + 6] += a[o + 9] * dt; a[o + 7] += a[o + 10] * dt; a[o + 8] += a[o + 11] * dt;
      i++;
    }
    for (let j = 0; j < this.n; j++) {
      const o = j * shardStride, a = this.a;
      const k = a[o + 13] - a[o + 14] < 0.5 ? Math.max(0.01, (a[o + 13] - a[o + 14]) / 0.5) : 1;
      _q.setFromEuler(_e.set(a[o + 6], a[o + 7], a[o + 8], 'YXZ'));
      _sm.compose(_p.set(a[o], a[o + 1], a[o + 2]), _q, _s.set(a[o+12]*k, a[o+16]*k, a[o+17]*k));
      _sm.toArray(this.mesh.instanceMatrix.array as unknown as number[], j * 16);
      col[j * 3] = this.colors[j * 3]; col[j * 3 + 1] = this.colors[j * 3 + 1]; col[j * 3 + 2] = this.colors[j * 3 + 2];
      ht[j] = a[o + 15];
    }
    this.mesh.count = this.n;
    uploadPrefix(this.mesh.instanceMatrix, this.n);
    uploadPrefix(this.mesh.instanceColor!, this.n);
    uploadPrefix(this.heatAttr, this.n);
  }
  clear(): void { this.n = 0; this.mesh.count = 0; }
}

/* ------------------------------------------------------------------------------------------------- scrap */

// Delaminated armour with a sheared corner and a folded lip. One static
// die for the whole batch, stretched into both broad plates and thin shards.
function tornPlate(): THREE.BufferGeometry {
  // X, Z, lift. One tongue rolls up beside the split, the other lies
  // nearly flat. Keep three corners on the bed to carry the piece.
  const edge = [[-.53,-.32,0],[.14,-.49,0],[.51,-.22,.08],[.26,-.06,.13],
                [.49,.28,.57],[-.32,.46,0],[-.46,.14,.13]];
  const vertices: number[] = [], indices: number[] = [];
  for (const [x, z, curl] of edge) {
    vertices.push(x * .94, -.4 + curl, z, x, .1 + curl, z, x * .85, .25 + curl, z * .85);
  }
  for (let i = 0; i < edge.length; i++) {
    const a = i * 3, b = (a + 3) % (edge.length * 3);
    for (let j = 0; j < 2; j++) indices.push(a+j, a+j+1, b+j, b+j, a+j+1, b+j+1);
    if (i > 0 && i < edge.length - 1) indices.push(0, a, b, 2, b+2, a+2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Wreck scrap that stays for the rest of the battle: torn plates and chunks thrown out by a hull that blew apart.
 *  Pieces fly ballistically, then lie flat where they land; only flying pieces cost per-frame work. */
class Scrap {
  readonly mesh: THREE.InstancedMesh;
  surface: FieldSurface | null = null;
  private n = 0;
  private flying = 0;
  private cap: number;
  private a: Float32Array; // x y z vx vy vz ry rx rz sx sy sz flying
  constructor(cap: number, noise: THREE.Texture) {
    this.cap = cap;
    this.a = new Float32Array(cap * 13);
    this.mesh = new THREE.InstancedMesh(tornPlate(), fragmentMetal(noise, false), cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.castShadow = true; this.mesh.receiveShadow = true;
  }
  /** a piece of size s (cells) thrown from (x, y, z) to land about `d` cells away at heading `ang`; tone = grey level */
  add(x: number, y: number, z: number, ang: number, d: number, s: number, tone: number, plate: boolean, rgb: THREE.Color | null = null): void {
    if (!(s > 0)) return;
    // past the cap a random old piece is recycled
    const i = this.n < this.cap ? this.n++ : Math.floor(Math.random() * this.cap);
    const dx = Math.cos(ang) * d, dz = Math.sin(ang) * d;
    const drop = y - (this.surface?.height(x+dx,z+dz) ?? 0);
    const o = i * 13, a = this.a, vy = R(3, 6.5), t = (vy + Math.sqrt(Math.max(0, vy * vy + 28 * drop))) / 14;
    a[o] = x; a[o + 1] = y; a[o + 2] = z;
    a[o + 3] = dx / t; a[o + 4] = vy; a[o + 5] = dz / t;
    a[o + 6] = Math.random() * 6.28; a[o + 7] = R(-3, 3); a[o + 8] = R(-3, 3);
    // Broad peeled panels and narrow stiffeners from behind them. Size
    // the gauge from the piece itself so even the shortest rib stays thin.
    const length = s * R(.86, 1.42);
    a[o + 9] = length;
    a[o + 10] = length * (plate ? R(.085,.14) : R(.13,.19));
    a[o + 11] = length * (plate ? R(.52,.91) : R(.23,.46));
    a[o + 12] = 1;
    const c = this.mesh.instanceColor!.array as Float32Array;
    if (rgb) { c[i * 3] = rgb.r; c[i * 3 + 1] = rgb.g; c[i * 3 + 2] = rgb.b; } else { c[i * 3] = tone * R(0.95, 1.15); c[i * 3 + 1] = tone; c[i * 3 + 2] = tone * R(0.85, 0.95); }
    this.mesh.instanceColor!.addUpdateRange(i * 3, 3);
    this.mesh.instanceColor!.needsUpdate = true;
    this.flying++;
    this.put(i);
    this.mesh.count = this.n;
  }
  private put(i: number): void {
    const o = i * 13, a = this.a;
    _q.setFromEuler(_e.set(a[o + 7], a[o + 6], a[o + 8], 'YXZ'));
    if (!a[o+12] && this.surface) {
      const n = this.surface.normal(a[o], a[o+2], Math.max(.08, .4*a[o+9]), _p);
      _q.premultiply(_bed.setFromUnitVectors(_up,n));
    }
    _sm.compose(_p.set(a[o], a[o + 1], a[o + 2]), _q, _s.set(a[o + 9], a[o + 10], a[o + 11]));
    _sm.toArray(this.mesh.instanceMatrix.array as unknown as number[], i * 16);
    this.mesh.instanceMatrix.addUpdateRange(i * 16, 16);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  update(dt: number): void {
    if (!this.flying) return;
    let fl = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * 13, a = this.a;
      if (!a[o + 12]) continue;
      a[o + 4] -= 14 * dt;
      a[o] += a[o + 3] * dt; a[o + 1] += a[o + 4] * dt; a[o + 2] += a[o + 5] * dt;
      a[o + 7] += a[o + 3] * dt * 2; a[o + 8] += a[o + 5] * dt * 2;
      // Bed the lowest corners just below the surface. Limit their
      // height difference to a fraction of the gauge, even on long ribs.
      const floor = (this.surface?.height(a[o],a[o+2]) ?? 0) + a[o+10] * .37;
      if (a[o + 1] <= floor) {
        a[o + 1] = floor;
        a[o + 7] = R(-.16,.16) * a[o+10] / a[o+11];
        a[o + 8] = R(-.16,.16) * a[o+10] / a[o+9];
        a[o + 12] = 0;
      } else fl++;
      this.put(i);
    }
    this.flying = fl;
  }
  clear(): void { this.n = 0; this.flying = 0; this.mesh.count = 0; }
}
const _bed = new THREE.Quaternion();
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _sm = new THREE.Matrix4();

/* ----------------------------------------------------------------------------------------------- beams / bolts */

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _mid = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const _bm = new THREE.Matrix4();

/** Camera-facing soft ribbons (tracers, beams, lightning): each segment is one instanced quad turned toward the eye,
 *  with a gaussian cross-section (white-hot core inside a coloured glow), round soft caps and an optional bright head
 *  at the b end. Never thinner than ~1.3 px (thinner ones widen and dim instead, so distant tracers don't shimmer). */
class Ribbons {
  readonly mesh: THREE.Mesh;
  n = 0;
  readonly cap: number;
  private geo: THREE.InstancedBufferGeometry;
  private aA: THREE.InstancedBufferAttribute; private aB: THREE.InstancedBufferAttribute; private aC: THREE.InstancedBufferAttribute;
  private clock = { value: 0 };
  constructor(cap: number, order: number) {
    this.cap = cap;
    const quad = new THREE.PlaneGeometry(1, 2).translate(0.5, 0, 0);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.getAttribute('position'));
    const mk = (k: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.aA = mk(4); this.aB = mk(4); this.aC = mk(4);
    geo.setAttribute('iA', this.aA); geo.setAttribute('iB', this.aB); geo.setAttribute('iC', this.aC);
    geo.instanceCount = 0;
    this.geo = geo;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uPxK: fxView.uPxK, uTime: this.clock },
      vertexShader: /* glsl */ `
        attribute vec4 iA; attribute vec4 iB; attribute vec4 iC;
        uniform float uPxK;
        uniform float uTime;
        varying float vV; varying float vAlong; varying float vLen; varying float vW; varying vec4 vCol; varying float vHead; varying float vCore;
        void main() {
          vec3 A = iA.xyz, B = iB.xyz;
          // One resolved optical spot on a moving electrical contact.
          // It uses the same batch as the filament, including its depth.
          if (iB.w < -1.5) {
            vec4 p = modelViewMatrix * vec4(B, 1.);
            vec2 corner = vec2(2.*position.x-1.,position.y);
            float radius = max(iA.w, 3.8*uPxK*length(p.xyz));
            vV=corner.y; vAlong=corner.x; vLen=1.; vW=radius;
            vCol=vec4(iC.rgb*sqrt(iA.w/radius),1.);
            ${arcLensVertex}
            if(iB.w >= -2.5) p.z += .12*iA.w;
            p.xy += radius * corner;
            vHead=iB.w; vCore=iC.w;
            gl_Position=projectionMatrix*p;
            return;
          }
          vec3 d = B - A; float len = max(1e-4, length(d)); d /= len;
          float w = iA.w;
          // Preserve the incandescent nose at B. At tactical distances a
          // calibre-length slug vanishes between samples. Stretch just the
          // tail at field zoom, preserving the original flight direction.
          float pixel = uPxK * length(cameraPosition - B);
          // A bounded tracer packs spare distance to its muzzle into
          // the mode. Spend that allowance on the tail and its soft cap.
          bool bounded = iB.w >= 2.0;
          float spare = bounded ? iB.w - 2.0 : 1e4;
          // Bounded rounds share one core profile. Use the free component
          // for shutter exposure, so field zoom keeps the difference
          // between a belt tracer and a tank gun's incandescent base.
          float exposure = bounded ? iC.w : 1.;
          if (iB.w > 0.5) {
            float extra = clamp(13.0 * pixel * exposure - len, 0.0, min(spare, min(1.18, len * 2.6)));
            spare -= extra;
            A -= d * extra;
            len += extra;
          }
          vec3 P = mix(A, B, position.x);
          float dist = length(cameraPosition - P);
          float wMin = uPxK * dist * (iB.w > 0.5 ? 2.42 : 2.85);
          float we = max(w, wMin * sqrt(exposure));
          vec3 side = normalize(cross(d, cameraPosition - P) + vec3(1e-5, 0.0, 0.0));
          // Exposure can extend the tail, never the nose into the casing.
          float ext = position.x < .5 ? -min(spare,we) : min(we,max(w,wMin));
          P += d * ext + side * position.y * we;
          vAlong = position.x * len + ext; vLen = len; vW = we;
          vV = position.y;
          float coverage = min(1.0, w / we);
          vCol = vec4(iC.rgb * (iB.w > 0.5 ? sqrt(coverage*exposure) : mix(coverage, sqrt(coverage), 0.72)), 1.0);
          vHead = min(1.0, iB.w); vCore = bounded ? 1.4 : iC.w;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying float vV; varying float vAlong; varying float vLen; varying float vW; varying vec4 vCol; varying float vHead; varying float vCore;
        void main() {
          if(vHead < -1.5) {
            float d2 = vAlong*vAlong+vV*vV;
            ${arcLensFragment}
            float white = max(vCol.r,max(vCol.g,vCol.b))*exp(-98.*d2);
            vec3 ion = vCol.rgb * (.77*exp(-21.*d2)+.29*exp(-3.9*d2));
            gl_FragColor=vec4((ion+vec3(white))*(1.-smoothstep(.57,1.,d2)),1.);
            return;
          }
          float e = max(-vAlong, vAlong - vLen) / vW;
          // the gaussians are still a few % at the quad's border: window them to exactly 0 there (bright, wide bolts such
          // as the rail crackle otherwise show a faint hard-edged box)
          float cap = exp(-max(e, 0.0) * max(e, 0.0) * 3.0) * (1.0 - smoothstep(0.6, 1.0, e)) * (1.0 - smoothstep(0.6, 1.0, abs(vV)));
          float v2 = vV * vV;
          float core = exp(-v2 * 22.0 / max(0.15, vCore)), glow = exp(-v2 * 3.5) * 0.55;
          float x = clamp(vAlong / vLen, 0.0, 1.0);
          if (vCore < 0.0) {
            // Dielectric breakdown. The resolved filament leaves a
            // ragged, colder edge. Taper displacement at the shared ends
            // and integrate to a wider line at tactical distances.
            float resolve = 1.0-smoothstep(.018,.078,fwidth(x));
            float phase = min(42.,vLen/max(vW,.001))*x;
            float seed = min(5.8,vLen*3.7)+uTime*14.2;
            float noise = sin(phase*1.81+seed)+.57*sin(phase*4.37+seed*2.3);
            float bend = noise*resolve*.107*(4.0*x*(1.0-x));
            float f = (vV-bend)/(-vCore);
            float core = exp(-f*f*mix(14.,62.,resolve));
            float fringe = exp(-v2*6.7);
            float peak = max(vCol.r,max(vCol.g,vCol.b));
            vec3 hot = mix(vCol.rgb,vec3(peak),.57);
            vec3 plasma = core*hot*(1.37+.17*noise*resolve)+fringe*vCol.rgb*.48;
            gl_FragColor=vec4(plasma*cap,1.);
            return;
          }
          if (vHead < 0.0) {
            // Exhaust is rooted at B. Compression cells at the nozzle
            // dissolve down the plume and converge to a smooth line at range.
            float resolved = 1.0 - smoothstep(0.05, 0.135, fwidth(x));
            float pulse = sin(13.0 * x + uTime * 29.0);
            float shear = vV + (1.0 - x) * 0.19 * pulse * resolved;
            float cells = 0.5 + 0.5 * cos((1.0 - x) * 33.0 + x * x * 4.0 + pulse * 0.54);
            float shock = mix(0.45, cells, resolved * x);
            float jet = exp(-shear * shear * (8.0 + 38.0 * shock));
            vec3 hot = mix(vCol.rgb, vec3(vCol.r), x * x * 0.79);
            vec3 gas = vCol.rgb * glow * (0.24 + 0.3 * shock) + hot * jet * (0.49 + 0.92 * shock);
            gas *= mix(vec3(1.0, 0.31, 0.12), vec3(1.0), x);
            gl_FragColor = vec4(gas * cap * smoothstep(0.0, 0.86, x), 1.0);
            return;
          }
          // Tracer: short incandescent tip, narrowing coloured wake.
          // Continuous beams keep a uniform inner filament.
          float tip = exp(-pow((1.0 - x) * 10.0, 2.0));
          float k = mix(1.0, 0.12 + 0.88 * x + 0.59 * tip, vHead);
          if (vHead > 0.5) {
            // The head burns white against a coloured wake. Avoid a white
            // line across the whole trajectory during massed volleys.
            float bright = max(vCol.r, max(vCol.g, vCol.b));
            vec3 wake = vCol.rgb * exp(-v2 * (5.8 - 3.0 * x));
            vec3 slug = mix(vCol.rgb, vec3(bright), 0.016 + 0.83 * tip);
            vec3 shot = slug * core * 1.26 + wake * 0.82;
            gl_FragColor = vec4(shot * cap * k, 1.0);
            return;
          }

          vec3 c = vCol.rgb * glow + mix(vCol.rgb, vec3(max(vCol.r, max(vCol.g, vCol.b))), 0.19) * core * 1.4;
          vec3 filament = mix(vCol.rgb, vec3(max(vCol.r, max(vCol.g, vCol.b))), 0.62);
          c += filament * exp(-v2 * 95.0) * 0.36;
          if (vHead == 0.0 && vLen > 1.3) {
            // Sliding hot packets on long continuous beams, filtered at field zoom.
            float phase = vAlong * 6.7 - uTime * 33.0;
            float packet = 0.5 + 0.5 * cos(phase);
            float resolved = 1.0 - smoothstep(0.73, 2.4, fwidth(phase));
            c = c * 0.82 + vCol.rgb * packet * packet * resolved * exp(-v2 * 9.0) * 0.54;
          }
          gl_FragColor = vec4(c * cap * k, 1.0);
        }`,
      // the quad is turned toward the eye in the shader, so its winding depends on the segment's direction: without
      // DoubleSide about half of all beams, bolts and tracers were back-face culled (invisible)
      transparent: true, depthWrite: false, ...additiveLight, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  begin(time = 0): void { this.n = 0; this.clock.value = time; }
  corona(x:number,y:number,z:number,radius:number,r:number,g:number,b:number):void {
    this.seg(x,y,z,x,y,z,radius,r,g,b,-2);
  }
  /** a soft line from a to b, half-width w; head: 1 = brighter toward b (a tracer's tail fades); core: 1 = normal core width */
  seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, r: number, g: number, b: number, head = 0, core = 1): void {
    if (this.n >= this.cap || !(w > 0)) return;
    const i = this.n++, A = this.aA.array as Float32Array, B = this.aB.array as Float32Array, C = this.aC.array as Float32Array;
    A[i * 4] = ax; A[i * 4 + 1] = ay; A[i * 4 + 2] = az; A[i * 4 + 3] = w;
    B[i * 4] = bx; B[i * 4 + 1] = by; B[i * 4 + 2] = bz; B[i * 4 + 3] = head;
    C[i * 4] = r; C[i * 4 + 1] = g; C[i * 4 + 2] = b; C[i * 4 + 3] = core;
  }
  end(): void {
    this.geo.instanceCount = this.n;
    uploadPrefix(this.aA, this.n); uploadPrefix(this.aB, this.n); uploadPrefix(this.aC, this.n);
  }
}

/** Rail shots are instantaneous. The path stays fixed in world space while
 * the conducting filament extinguishes and its cooler pressure wake spreads. */
const RAIL_VERT = /* glsl */ `
uniform float uPxK;
attribute vec4 iA, iB, iC;
attribute vec2 iAge;
varying vec4 vCoord, vTime;
varying vec3 vIon;
varying float vLoad;
void main() {
  vec3 d = iB.xyz - iA.xyz;
  float len = max(1e-4, length(d));
  d /= len;
  vec3 p = mix(iA.xyz, iB.xyz, uv.x);
  float pix = uPxK * length(cameraPosition - p);
  float radius = max(iA.w, 3.2 * pix);
  float x = (uv.x * 2.0 - 1.0) * radius;
  float y = uv.y * 2.0 - 1.0;
  vec3 side = normalize(cross(d, cameraPosition - p) + vec3(1e-6, 0.0, 0.0));
  p += x * d + side * (y * radius);
  vCoord = vec4(uv.x * len + x, y, len, p.y);
  vTime = vec4(iAge.x, iAge.x / iB.w, iC.w, iA.w / radius);
  vLoad = iAge.y;
  vIon = iC.rgb;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const RAIL_FRAG = /* glsl */ `
varying vec4 vCoord, vTime;
varying vec3 vIon;
varying float vLoad;
float hash(float x) { return fract(52.982 * fract(x * .1031) * fract(x * .3173 + .571)); }
float eddy(float x) {
  float i = floor(x), f = fract(x);
  return mix(hash(i), hash(i + 1.), f*f*(3. - 2.*f));
}
float gaussian(float x, float width) {
  x /= width;
  return exp(-x*x);
}
void main() {
  float x = vCoord.x, v = vCoord.y, len = vCoord.z;
  float age = vTime.x, t = vTime.y, seed = vTime.z, coverage = vTime.w;
  float along = clamp(x / len, 0., 1.);
  float endDist = min(x, len - x);
  float endSoft = min(.22, .3 * len);
  float caps = smoothstep(0., endSoft, endDist);
  // The slug deposits its energy in a single simulation tick. Peak heat
  // sweeps towards contact, with a faster collapse at the firing end.
  float local = max(0., age - .029 * along);
  float ignition = .43 + .57 * smoothstep(.0, .014, age);
  float heat = ignition * exp(-local * 13.5);
  float surface = smoothstep(.0, .12, vCoord.w);
  float mask = surface * (1. - smoothstep(.56, 1., abs(v))) * (1. - smoothstep(.66, 1., t));
  float pixel = max(.002, .64 * fwidth(v));
  bool rifle = vLoad < -.5;
  bool driver = vLoad > .5;
  float width = rifle ? .015 + .020 * heat : .027 + .029 * heat;
  float aa = sqrt(width*width + pixel*pixel);
  float axis = gaussian(v, aa) * sqrt(width / aa);
  // Never illuminate the channel behind the muzzle. The rail event
  // reaches max range even when the slug crossed a victim upstream.
  float envelope = smoothstep(0., .07, endDist) * (1. - smoothstep(.94, 1., along));
  // The driver's initial pressure front is still confined to the gap
  // between the rails. It opens into free air forward of the armature.
  if(driver){
    float open=smoothstep(.0,1.56,x);
    float spread=mix(.29,1.,open+.17*(1.-open)*smoothstep(.04,.19,local));
    v/=spread;
    mask*=1.-smoothstep(.61,1.,abs(v));
  }
  float line = axis * caps * heat;
  float aureole = gaussian(v, (rifle ? .115 : .18) + .5 * pixel) * heat;
  // Streamwise eddies break up the expanding condensation shell. Filter
  // the fine layer as turns cross a pixel to avoid sparkling on long shots.
  float large = eddy(x * .78 - age * .91 + seed);
  float detail = 1. - smoothstep(.14, .67, fwidth(x));
  float small = mix(.5, eddy(x * 3.1 + age * 1.7 + seed * 2.), detail);
  float turbulence = (large - .5) * .77 + (small - .5) * .25;
  float offset = v - turbulence * smoothstep(.025, .56, t);
  float radius = .095 + .46 * (1. - exp(-local * 5.)) + turbulence * .12;
  float wall = gaussian(abs(offset) - radius, .045 + .14 * t + .5 * pixel);
  float sheath = gaussian(offset, .14 + .23 * t + .55 * pixel);
  float coolant = (sheath * .82 + wall * (.06 + .31 * small) * detail)
      * exp(-local * 5.) * (.77 + .40 * large);
  float haze = gaussian(offset, .36) * smoothstep(.10, .42, t) * (.035 + .12 * large);
  vec3 white = vec3(.87, .96, 1.) * vIon.b;
  // The shock dissipates around the aperture. A wide, uneven fade
  // keeps the cooling gas from ending at the flat plane of the muzzle.
  float fringe = eddy(x*2.14 + v*3.4 + seed + t*1.2);
  float roll = smoothstep(-.12, min(len*.32,.66+abs(v)*1.35), x + .31*(fringe-.5));
  float gas = (coolant + haze) * roll * (.69+.54*fringe);
  // A thin incandescent tip travels the actual 3D shot axis. Its shock
  // front and cooler wake are painted in this same depth-tested ribbon.
  float flight = driver ? .038 : rifle ? .023 : .031;
  float slug = gaussian(along - age / flight, rifle ? .044 : .058) * caps;
  vec3 color;
  if (rifle) {
    // Quick pressure snap. Collapse the axis well before the vapour
    // spreads so the light rifle cannot read like a sustained laser.
    float snap = exp(-local * 16.);
    float shell = gaussian(abs(offset) - .085 - .32 * (1. - snap), .024 + .07*t + .59*pixel);
    float crack = shell * snap * roll * (.09 + .27 * fringe);
    float jet=gaussian(x-.23,.37)*snap;
    float lip=gaussian(abs(v)-.074-.28*min(.74,x),.043+pixel);
    color = white * (line * 2.9 * snap + axis * slug * 2.3 + jet*gaussian(v,.20)*.84)
          + vIon * (.24 * aureole * snap + .14 * gas + crack + lip*jet*(.49+.44*fringe));
  } else {
    // The hot armature sheds a short, flaring collar of copper vapour.
    // It expands off-axis as the pressure shell overtakes the flash.
    float kick = exp(-local * (driver ? 17. : 19.));
    // The driver's much wider pressure field is mostly clear air. Keep
    // hot metal in a short jet near the armature. Vary each lip along
    // the axis, so noise across the radius cannot fold into bright ribs.
    float chamber = x / (driver ? .99 : .78);
    float taper = smoothstep(0., .36, chamber) * exp(-chamber*chamber*.9);
    float curl=eddy((driver ? x*3.1+.7*small : x*6.1)+sign(v)*7.3-age*11.+seed);
    float cone = .035 + (.26 + .14 * small) * clamp(chamber,.0,1.) + .11*(1.-kick);
    if(driver) cone *= .48;
    float copper=gaussian(abs(v)-cone-(curl-.5)*.038,.025+.03*large+pixel)*taper*kick;
    float collar = gaussian(v,(driver ? .14 : .24) + .21 * fringe) * taper * kick;
    vec3 hot = vec3(2.2, .73, .16) * vIon.b;
    vec3 plume = hot * (.42*collar + 1.28*copper) + white * (.18*collar + .12*copper);
    plume*=mix(1.,.14+1.35*curl*fringe+.47*small,detail);
    if(driver) plume*=mix(1.,.28+1.39*smoothstep(.24,.68,curl*.7+fringe*.3),detail);
    // The expanding pressure front tears around vortices. Weight the
    // two sides independently and let it break up quickly at the breech.
    float expansion = 1. - exp(-10. * local);
    float radius2 = .052 + (.39 + .31 * large) * expansion;
    float ripple = (fringe - .5) * (.1 + .24*t) + turbulence * (.13 + .22*t);
    float density = 1.;
    if(driver){
      // Gas on opposite sides of the pressure front separates at
      // different points. Carry those folds along the shot as they fade.
      float side=step(.0,v);
      float gust=eddy(x*(.58+.21*side)+side*13.7+seed*.63-age*1.1);
      float drift=eddy(x*(.87+.3*side)+side*9.4+seed*1.8+1.87*gust-age*1.9);
      radius2=.052+(.32+.29*gust+.09*large)*expansion;
      ripple=(drift-.5)*(.085+.14*t)+.053*(fringe-.5)+turbulence*(.09+.16*t);
      density=mix(1.,.14+1.31*smoothstep(.2,.79,drift*.51+gust*.23+fringe*.26),detail);
    }
    float outer = abs(offset) - radius2 - ripple;
    float edge = gaussian(outer, .029 + .12*t + .61*pixel);
    float shell = gaussian(outer, .11 + .17*t + pixel);
    float billow = eddy(x*.55 + v*1.45 + seed*.33 + 1.7*t);
    float breakUp = roll * smoothstep(.42,1.48,.62*fringe+small*.5+billow);
    float pressure = (edge*.52 + shell*.26) * breakUp * density * exp(-local*8.);
    vec3 chill = mix(vec3(.056,.35,.73)*vIon.b, white, .08+.39*fringe);
    color = white * (line*2.6*exp(-local*8.) + axis*slug*3.)
          + vIon * (.34*aureole+.22*gas)
          + chill * pressure * (driver ? 1.38 : .88)
          + plume * (driver ? 1.06 : .69);
  }
  gl_FragColor = vec4(color * mask * envelope * sqrt(coverage), 1.);
}`;

/** Keep the whole salvo in one draw. A new shot evicts the most faded
 * channel when full, so old vapour can never suppress a fresh discharge. */
class RailBeams {
  readonly group = new THREE.Group();
  private readonly cap = 32;
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly mat = new THREE.ShaderMaterial({
    uniforms: { uPxK: fxView.uPxK },
    vertexShader: RAIL_VERT, fragmentShader: RAIL_FRAG,
    transparent: true, depthWrite: false, ...additiveLight, toneMapped: false,
    side: THREE.DoubleSide, forceSinglePass: true,
  });
  private readonly mesh = new THREE.Mesh(this.geo, this.mat);
  private attr(name: string, size: number) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * size), size).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute(name, a);
    return a;
  }
  private readonly a = this.attr('iA', 4);
  private readonly b = this.attr('iB', 4);
  private readonly c = this.attr('iC', 4);
  private readonly age = this.attr('iAge', 2);
  private readonly streams = [this.a, this.b, this.c, this.age];
  private n = 0;
  constructor() {
    const quad = new THREE.PlaneGeometry();
    this.geo.index = quad.index;
    this.geo.setAttribute('position', quad.attributes.position);
    this.geo.setAttribute('uv', quad.attributes.uv);
    this.geo.instanceCount = 0;
    this.mesh.frustumCulled = this.mesh.matrixAutoUpdate = this.mesh.visible = false;
    this.mesh.name = 'rail-channels';
    this.mesh.renderOrder = 10;
    this.group.add(this.mesh);
  }
  add(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, life: number, color: THREE.Color, hdr: number, load: -1|0|1): void {
    if (Math.hypot(bx - ax, by - ay, bz - az) < 1e-4) return;
    let i = 0;
    if (this.n < this.cap) i = this.n++;
    else for (let j = 1; j < this.n; j++) {
      if (this.age.getX(j) / this.b.getW(j) > this.age.getX(i) / this.b.getW(i)) i = j;
    }
    this.a.setXYZW(i, ax, ay, az, w * .5);
    this.b.setXYZW(i, bx, by, bz, life);
    this.c.setXYZW(i, color.r * hdr, color.g * hdr, color.b * hdr, Math.random() * 100);
    this.age.setXY(i, -1, load);
  }
  update(dt: number): void {
    let kept = 0;
    if (Number.isFinite(dt)) for (let i = 0; i < this.n; i++) {
      const age = this.age.getX(i);
      // Events arrive before integration. Expose the attack even after a hitch.
      const next = age < 0 ? Math.min(.018, dt) : age + dt;
      if (next >= this.b.getW(i)) continue;
      if (kept !== i) {
        this.a.copyAt(kept, this.a, i);
        this.b.copyAt(kept, this.b, i);
        this.c.copyAt(kept, this.c, i);
      }
      this.age.setXY(kept++, next, this.age.getY(i));
    }
    this.geo.instanceCount = this.n = kept;
    this.mesh.visible = kept > 0;
    for (const a of this.streams) uploadPrefix(a, kept);
  }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}

interface BoltFx extends ArcTracking {
  a:THREE.Vector3; b:THREE.Vector3; path:ArcPath; flare:number;
  r:number; g:number; bColor:number; w:number;
  life:number; age:number;
}

/* ------------------------------------------------------------------------------------------------ projectiles */

const _shadowRamp = [0, 0, 0, 0.3, 0, 0, 0, 0.3, 0, 0, 0, 0];

/** Paint scheme of a big shell (per instance): how its band colour is laid over the body. */
export const SHELL_PAT = { plain: 0, jacket: 1, driving: 2, pulse: 3, rings: 4, molten: 6, ...MOTOR_PAINT } as const;
const SHOCK_BAND = .08; // forward of centre, in shell lengths
/** A big round's look: body paint, band paint + scheme, glow colour (base tracer, and the nose with `heat` > 0). Linear rgb;
 *  band / glow may exceed 1 (they're emissive). Shared constants: no per-shell allocation. */
export interface ShellLook {
  readonly body: readonly [number, number, number];
  readonly band: readonly [number, number, number];
  readonly pat: number;
  readonly glow: readonly [number, number, number];
  /** 0..1: how hot the nose glows (siege / doomsday shells) */
  readonly heat: number;
}
export type ShellShape = 'ogive' | 'bomb' | 'rocket' | 'gravity';

/** lathe profile [axis 0..1 from tail to nose, radius (0.5 = full calibre)] turned so the round points down +x, centred */
function latheX(profile: readonly (readonly [number, number])[], seg: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(profile.map(([a, r]) => new THREE.Vector2(r, a - 0.5)), seg).rotateZ(-Math.PI / 2);
  g.deleteAttribute('uv');
  return g;
}
/** four thin fins at the tail: x0..x1 along the axis, radially r0..r1 */
function fins(x0: number, x1: number, r0: number, r1: number, t: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const b = new THREE.BoxGeometry(x1 - x0, r1 - r0, t).translate((x0 + x1) / 2, (r0 + r1) / 2, 0).rotateX((k * Math.PI) / 2 + Math.PI / 4);
    b.deleteAttribute('uv');
    out.push(b.toNonIndexed());
  }
  return out;
}
/** merge body + fins into one geometry with a per-vertex `part` (0 body, 1 fin) the shell shader paints by */
function withParts(body: THREE.BufferGeometry, fin: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = [body.index ? body.toNonIndexed() : body, ...fin];
  let n = 0;
  for (const g of parts) n += g.getAttribute('position').count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), part = new Float32Array(n);
  let o = 0;
  parts.forEach((g, i) => {
    const c = g.getAttribute('position').count;
    pos.set(g.getAttribute('position').array as Float32Array, o * 3);
    nor.set(g.getAttribute('normal').array as Float32Array, o * 3);
    part.fill(i ? 1 : 0, o, o + c);
    o += c;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('part', new THREE.BufferAttribute(part, 1));
  return out;
}
/** artillery / siege shell: boat tail, driving band, long body, pointed ogive nose */
function ogiveGeometry(): THREE.BufferGeometry {
  const p: [number, number][] = [[0, 0], [0, 0.34], [0.06, 0.43], [0.1, 0.48], [0.13, 0.5], [0.58, 0.5]];
  for (let i = 1; i <= 7; i++) { const t = i / 7; p.push([0.58 + 0.42 * t, 0.5 * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - 0.1 * t) + (i === 7 ? 0.018 : 0)]); }
  p.push([1, 0]);
  return withParts(latheX(p, 14), []);
}
/** Mortar bomb: a teardrop with a tail boom and four fins. */
function bombGeometry(): THREE.BufferGeometry {
  const p: [number, number][] = [[0, 0], [0, 0.13], [0.3, 0.13], [0.46, 0.36], [0.62, 0.5], [0.76, 0.48], [0.88, 0.4], [0.96, 0.25], [1, 0]];
  return withParts(latheX(p, 12), fins(-0.5, -0.17, 0.06, 0.52, 0.035));
}

/** shared material for the big shells: standard lit metal, painted per instance (band scheme + colour, base tracer,
 *  heat-glow nose, pulsing energy band) in the shader from the round's local position. One program for all shapes. */
function shellMaterial(uTime: { value: number }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.48, metalness: 0.5 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 iBand; attribute vec4 iGlow; attribute float iPhase; attribute float part;
varying vec4 vBand; varying vec4 vGlow; varying vec3 vLoc; varying float vPart; varying float vSeed;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
${deployVanes}
${gravityProfile}
vBand = iBand; vGlow = iGlow; vLoc = transformed; vPart = part; vSeed = iPhase;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uTime;
varying vec4 vBand; varying vec4 vGlow; varying vec3 vLoc; varying float vPart; varying float vSeed;
// Integrate a narrow band across the pixel footprint so it fades as
// the shell recedes instead of blinking on and off between frames.
float shellBand(float x, float center, float radius, float pixel) {
  float d = x - center;
  return max(0.0, min(d + 0.5 * pixel, radius) - max(d - 0.5 * pixel, -radius)) / pixel;
}
float sBand(float x, float c, float w) { return 1.0 - smoothstep(w * 0.75, w, abs(x - c)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float shX = vLoc.x, shA = atan(vLoc.z, vLoc.y);
int shPat = int(vBand.w + 0.5);
float shFin = step(0.5, vPart);
float shPixel = max(0.001, fwidth(shX));
vec2 shRadial = fwidth(vLoc.yz);
// A negative heat value clips only the casing still inside the tube.
// Keep a true profile through emergence instead of stretching the mesh.
if (vGlow.w < 0.0 && shX < -vGlow.w - 0.5) discard;
float shM = 0.0, shE = 0.0, shDark = 0.0, shCeramic = 0.0, shLens = 0.0;
float shStoreSteel = -1.0;
if (shPat == 1) { // turned steel, paired driving bands, threaded fuze collar
  shM = (shellBand(shX,-.325,.032,shPixel) + shellBand(shX,-.262,.012,shPixel)) * (1.0 - shFin);
  shDark = shellBand(shX,.286,.012,shPixel) * .85 + shellBand(shX,-.371,.009,shPixel) * .72;
  diffuseColor.rgb *= 1.0 + 1.6 * smoothstep(.286,.32,shX) + .68 * shellBand(shX,.251,.02,shPixel);
} else if (shPat == 2) { // driving bands: two bright copper-orange rings at the base, a thin one under the nose
  shM = (sBand(shX, -0.34, 0.05) + sBand(shX, -0.24, 0.03) + sBand(shX, 0.12, 0.02)) * (1.0 - shFin);
  shE = shM * 0.45;
} else if (shPat == 3) { // pulsing energy band round the waist (and glowing fin edges)
  float pu = 0.55 + 0.45 * sin(uTime * 15.0 + vSeed * 1.7);
  shM = shellBand(shX, ${SHOCK_BAND}, .079, shPixel) * (1.0 - shFin) + shFin * step(0.42, length(vLoc.yz));
  shE = shM * (0.6 + 2.2 * pu);
} else if (shPat == 4) { // hazard rings: two bands under the nose, one at the base, painted fins
  shM = (sBand(shX, 0.16, 0.035) + sBand(shX, 0.06, 0.025) + sBand(shX, -0.32, 0.035)) * (1.0 - shFin) + shFin;
} else if (shPat == ${MOTOR_PAINT.rocket} || shPat == ${MOTOR_PAINT.guided} || shPat == ${MOTOR_PAINT.mlrs}) {
${motorFinish}
} else if (shPat >= ${STORE_PAINT.iron} && shPat <= ${STORE_PAINT.stunDispenser}) {
${gravityFinish}
} else if (shPat == 6) { // sealed incendiary canister with a hot tracer cup
  float seal = shellBand(shX,-.23,.031,shPixel);
  float fuze = smoothstep(.204,.226,shX);
  float tracer = 1.0-smoothstep(-.428,-.265,shX);
  shStoreSteel=max(fuze,max(seal,shFin));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.32,.33),shStoreSteel);
  shM=(1.-shFin)*(shellBand(shX,.15,.031,shPixel)+.67*seal+tracer);
  shDark=.77*shellBand(shX,.206,.012,shPixel)+.69*shellBand(shX,-.16,.015,shPixel);
  shE=(1.-shFin)*tracer*(1.58+.34*sin(uTime*43.+shA*4.+vSeed));
}
shM = clamp(shM, 0.0, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, vBand.rgb, shM) * (1.0 - 0.9 * shDark);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
if (shPat == 1) roughnessFactor = mix(.39, .25, shM);
if (shStoreSteel >= 0.0) roughnessFactor = mix(.417, .25, shStoreSteel);
if (shPat == ${MOTOR_PAINT.guided}) roughnessFactor = mix(mix(roughnessFactor,.321,shCeramic),.18,shLens);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
if (shPat == 1) metalnessFactor = mix(.65, .84, shM);
if (shStoreSteel >= 0.0) metalnessFactor = mix(.155, .74, shStoreSteel);
if (shPat == ${MOTOR_PAINT.guided}) metalnessFactor *= 1.0-shCeramic;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float shTail = (1.0 - shFin) * (1.0 - smoothstep(-0.5, -0.43, shX));
float shNose = max(0.0,vGlow.w) * smoothstep(0.22, 0.5, shX) * (1.0 - shFin);
totalEmissiveRadiance += vBand.rgb * shE * (1.0 - shDark) + vGlow.rgb * (shTail * 1.6 + shNose * (1.3 + 0.3 * sin(uTime * 9.0 + vSeed)));`);
  };
  m.customProgramCacheKey = () => 'shell3d';
  return m;
}

/** an instanced set of one big-round shape with its per-instance paint attributes */
class ShellSet {
  readonly mesh: THREE.InstancedMesh;
  n = 0;
  // The batch compacts as rounds land. Keep the electrical and heat
  // cycles with the round, even when it changes row between frames.
  private finish: THREE.InstancedInterleavedBuffer;
  readonly cap: number;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, cap: number) {
    this.cap = cap;
    this.finish = new THREE.InstancedInterleavedBuffer(new Float32Array(cap * 9), 9);
    this.finish.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iBand', new THREE.InterleavedBufferAttribute(this.finish, 4, 0));
    geo.setAttribute('iGlow', new THREE.InterleavedBufferAttribute(this.finish, 4, 4));
    geo.setAttribute('iPhase', new THREE.InterleavedBufferAttribute(this.finish, 1, 8));
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  add(m: THREE.Matrix4, L: ShellLook, tint: number, visible: number, deployment: number | undefined, phase: number): void {
    const i = this.n++;
    m.toArray(this.mesh.instanceMatrix.array as unknown as number[], i * 16);
    const c = this.mesh.instanceColor!.array as Float32Array;
    c[i * 3] = L.body[0] * tint; c[i * 3 + 1] = L.body[1] * tint; c[i * 3 + 2] = L.body[2] * tint;
    const a = this.finish.array as Float32Array, o = i * this.finish.stride;
    a[o] = L.band[0]; a[o+1] = L.band[1]; a[o+2] = L.band[2]; a[o+3] = L.pat;
    a[o+4] = L.glow[0]; a[o+5] = L.glow[1]; a[o+6] = L.glow[2];
    a[o+7] = visible < 1 ? visible - 1 : deployment ?? L.heat;
    a[o+8] = phase;
  }
  end(): void {
    this.mesh.count = this.n;
    uploadPrefix(this.mesh.instanceMatrix, this.n); uploadPrefix(this.mesh.instanceColor!, this.n);
    uploadPrefix(this.finish, this.n);
    this.n = 0;
  }
}

export class ProjLayer {
  readonly group = new THREE.Group();
  /** Mark conventional ammunition by side. Energy weapons carry their own spectra. */
  side: 0 | 1 | undefined;
  hdr = 1;
  private streaks = new Ribbons(2400, 9);
  private bodies: THREE.InstancedMesh;
  private nb = 0;
  /** seconds, for the shells' pulsing / flickering paint */
  private readonly uTime = { value: 0 };
  private readonly shells: Record<ShellShape, ShellSet>;
  constructor() {
    this.bodies = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1).rotateZ(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, metalness: 0.8, emissive: '#ff6a20', emissiveIntensity: 0.22 }), 1200);
    this.bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bodies.setColorAt(0, new THREE.Color(1, 1, 1));
    this.bodies.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.bodies.frustumCulled = false; this.bodies.count = 0;
    const mat = shellMaterial(this.uTime);
    this.shells = {
      ogive: new ShellSet(ogiveGeometry(), mat, 600), bomb: new ShellSet(bombGeometry(), mat, 600),
      rocket: new ShellSet(motorGeometry(), mat, 800), gravity: new ShellSet(gravityGeometry(), mat, 600),
    };
    this.group.add(this.bodies, ...Object.values(this.shells).map(set=>set.mesh), this.streaks.mesh);
  }
  begin(time?: number): void { this.streaks.begin(time); this.side = undefined; this.nb = 0; if (time !== undefined) this.uTime.value = time; }
  /** bright streak (tracer round / energy bolt) from tail to head */
  streak(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, r: number, g: number, b: number): void {
    // one soft ribbon: a white-hot core in a coloured glow, brightest at the head
    this.streaks.seg(ax, ay, az, bx, by, bz, w * 1.9, 2.6 * (r + 0.15), 2.6 * (g + 0.12), 2.6 * (b + 0.1), 1, 1.3);
  }
  /** Motor plume runs from the tail of the exhaust to the nozzle. */
  exhaust(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, r: number, g: number, b: number): void {
    this.streaks.seg(ax, ay, az, bx, by, bz, w * 2.5, 2.8 * r, 2.8 * g, 2.8 * b, -1);
  }
  /** Calibre-sized tracer from tail to head. With a known distance to the muzzle,
   *  exposure scales its intensity and minimum screen footprint within that clearance. */
  round(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, r: number, g: number, b: number, tailClearance?: number, exposure=1): void {
    if (this.side !== undefined && r > g && g > b) {
      // Keep the source luminosity and calibre. A narrow white tip carries
      // direction while the tail retains colour even under filmic tonemapping.
      if (this.side === 0) { b = r * 1.28; g *= 0.53; r *= 0.025; }
      else { g *= 0.12; b *= 0.073; }
    }
    const gain = 2 * this.hdr;
    const mode=tailClearance===undefined ? 1 : 2 + Math.max(0,Math.min(4,tailClearance));
    this.streaks.seg(ax, ay, az, bx, by, bz, w, gain * r, gain * g, gain * b, mode, tailClearance===undefined ? 1.4 : exposure);
  }
  /** The orientation is either a spin angle or the dorsal axis carried from a launcher. */
  private basis(cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, len: number, dia: number, roll: number | THREE.Vector3): THREE.Matrix4 {
    const l = Math.hypot(dx, dy, dz) || 1;
    _x.set(dx / l, dy / l, dz / l);
    _z.crossVectors(_x, typeof roll!=='number' ? roll : Math.abs(_x.y) > 0.98 ? _mid.set(1, 0, 0) : _up).normalize();
    _y.crossVectors(_z, _x);
    if (typeof roll==='number' && roll) {
      const c = Math.cos(roll), s = Math.sin(roll);
      _mid.copy(_y).multiplyScalar(c).addScaledVector(_z, s);
      _z.multiplyScalar(c).addScaledVector(_y, -s);
      _y.copy(_mid);
    }
    return _bm.makeBasis(_x.multiplyScalar(len), _y.multiplyScalar(dia), _z.multiplyScalar(dia)).setPosition(cx, cy, cz);
  }
  /** solid body (shell / rocket) centred at c, pointing along (dx,dy,dz) */
  body(cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, len: number, d: number, r: number, g: number, b: number): void {
    if (this.nb >= 1200) return;
    this.basis(cx, cy, cz, dx, dy, dz, len, d, 0).toArray(this.bodies.instanceMatrix.array as unknown as number[], this.nb * 16);
    const c = this.bodies.instanceColor!.array as Float32Array;
    c[this.nb * 3] = r; c[this.nb * 3 + 1] = g; c[this.nb * 3 + 2] = b;
    this.nb++;
  }
  /** A painted shell, bomb or rocket, with independent roll and luminous phase. */
  shell(shape: ShellShape, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, len: number, d: number, roll: number | THREE.Vector3, look: ShellLook, tint = 1, visible = 1, deployment?: number, phase = 0): void {
    const set = this.shells[shape];
    if (set.n >= set.cap) return;
    set.add(this.basis(cx, cy, cz, dx, dy, dz, len, d, roll), look, tint, visible, deployment, phase);
    // The shock band scatters light only where the shell is this frame.
    // A timed particle would stay suspended when the round moved on.
    if (look.pat === SHELL_PAT.pulse && visible >= 1) {
      const x = len * SHOCK_BAND;
      const gain = (.46 + .14 * Math.sin(this.uTime.value*15 + phase*1.7)) * this.hdr;
      this.streaks.corona(cx+dx*x, cy+dy*x, cz+dz*x, d*1.63,
        look.band[0]*gain, look.band[1]*gain, look.band[2]*gain);
    }
  }
  end(): void {
    this.streaks.end();
    this.bodies.count = this.nb;
    uploadPrefix(this.bodies.instanceMatrix, this.nb); uploadPrefix(this.bodies.instanceColor!, this.nb);
    this.shells.ogive.end(); this.shells.bomb.end(); this.shells.rocket.end(); this.shells.gravity.end();
  }
}

/* ---------------------------------------------------------------------------------------- burning ground */

interface FuelPatch {
  x: number; z: number; r: number; left: number;
  acc: number; seed: number; k: number; age: number;
}

/** One instanced draw for all burning fuel. Small pockets of rising flame
 * share the surface fuel pattern, so they stay anchored as the lens turns. */
class GroundFire {
  readonly mesh: THREE.Mesh;
  private geo: THREE.InstancedBufferGeometry;
  private readonly flatCount: number;
  private aA: THREE.InstancedBufferAttribute; // x, z, r, seed
  private aB: THREE.InstancedBufferAttribute; // intensity
  private mat: THREE.ShaderMaterial;
  readonly cap: number;
  constructor(cap: number, noise: THREE.Texture, heights: HeightBinding) {
    this.cap = cap;
    const geo = new THREE.InstancedBufferGeometry();
    // Negative y marks the bed. For a strip, x spans its length, y is
    // normalized height, z places it on a spiral around the spill.
    const vertices: number[] = [], bed: number[] = [], strips: number[] = [];
    for (let j=0;j<=4;j++) for (let i=0;i<=4;i++) {
      const v=j*5+i;
      vertices.push(i*.5-1,-1,j*.5-1);
      if (i<4 && j<4) bed.push(v,v+1,v+6, v,v+6,v+5);
    }
    for (let i=0;i<7;i++) {
      const j=vertices.length/3;
      vertices.push(-1,0,i, 1,0,i, 1,1,i, -1,1,i);
      strips.push(j,j+1,j+2, j,j+2,j+3);
    }
    // The glowing bed must blend before the upright tongues in both
    // ranges. On the deck the four corners alone describe the whole bed.
    this.flatCount=6+strips.length;
    geo.setIndex([0,4,24,0,24,20,...strips, ...bed,...strips]);
    geo.setDrawRange(0,this.flatCount);
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    this.aA = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.aA.setUsage(THREE.DynamicDrawUsage);
    this.aB = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); this.aB.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iA', this.aA); geo.setAttribute('iB', this.aB);
    geo.instanceCount = 0;
    this.geo = geo;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...heights.uniforms, uTime: { value: 0 }, uHdr: { value: 1 }, uNoise: { value: noise }, uWind: { value: new THREE.Vector2() } },
      vertexShader: /* glsl */ `
        ${surfaceGLSL}
        attribute vec4 iA; attribute float iB;
        uniform vec2 uWind;
        varying vec2 vUv; varying float vSeed; varying float vI; varying vec3 vStrip;
        void main() {
          vSeed=iA.w; vI=iB; vStrip=position;
          vUv=position.xz*1.25;
          float lift=0.;
          if(position.y>=0.){
            // Stagger short tongues through the bed instead of spanning
            // the spill with long intersecting walls of flame.
            float r=sqrt(position.z/6.);
            float a=iA.w*6.283+position.z*2.39996;
            float j=sin(iA.w*23.7+position.z*7.29);
            vec2 radial=vec2(cos(a),sin(a));
            vec2 axis=normalize(vec2(-radial.y,radial.x)+radial*.56*j);
            vec2 center=radial*r*(.65+.043*j);
            vUv=center+axis*position.x*mix(.46,.32,r);
            // A wind-bent sheet viewed edge-on would leave a hot needle.
            // Test the eye ray at this particular tongue, even off-centre.
            vec2 base=iA.xy+center*iA.z;
            vec3 eye=normalize(cameraPosition-vec3(base.x,groundHeight(base)+.028,base.y));
            vec3 n=cross(vec3(axis.x,0.,axis.y),vec3(uWind.x,1.,uWind.y));
            vI*=smoothstep(.19,.515,abs(dot(eye,n)));
            // Thin sheets in the lee curl over before reaching the
            // height of a pocket exposed to fresh air. Pin their roots.
            lift=position.y*min(1.22,iA.z*1.33)*smoothstep(0.,.66,iB)*(1.14-.36*r+.37*j);
            vUv+=radial*j*position.y*.13;
          }
          vec2 xz=iA.xy+vUv*iA.z+uWind*lift;
          vec3 p=vec3(xz.x,groundHeight(xz)+.028+lift,xz.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform float uHdr;
        varying vec2 vUv; varying float vSeed; varying float vI; varying vec3 vStrip;
        uniform sampler2D uNoise;
        void main() {
          // Fuel stays fixed on the pavement. Flow over the top makes the
          // hot front travel between connected pockets without moving the bed.
          vec2 p = vUv + vSeed * 17.0;
          float h=max(0.,vStrip.y);
          // Keep the two axes of the rising noise orthogonal on every
          // bearing. World-space XZ can collapse to a line on a vertical face.
          vec2 flow=vStrip.y<0. ? p :
            vStrip.xy*vec2(.46,.58)+vStrip.z*vec2(.317,.513)+vSeed*17.;
          float ash = texture2D(uNoise, flow * 5.75).r;
          float roll = texture2D(uNoise, flow * 1.62 - uTime * vec2(0.34, 1.36)).r;
          float shear = texture2D(uNoise, flow * 3.9 + roll * 0.24 - uTime * vec2(0.55, 3.15)).r;
          float fuel = texture2D(uNoise, p * 1.27 + h * (.45 * roll + .23 * shear - .34)).r;
          float d = length(vUv) + 0.33 * (0.5 - fuel) + 0.12 * (0.5 - ash);
          float body = 1.0 - smoothstep(0.72, 1.04, d);
          float heat = (0.5 * fuel + 0.34 * roll + 0.32 * shear) * body - h*.55;
          float flame = smoothstep(0.39, 0.78, heat);
          float core = smoothstep(0.66, 0.96, heat);
          float cinder = smoothstep(0.64, 0.95, ash) * body;
          vec3 col = vec3(0.045, 0.018, 0.009) * body
                   + vec3(1.9, 0.37, 0.025) * flame * flame
                   + vec3(2.8, 1.65, 0.49) * core
                   + vec3(1.52, 0.19, 0.012) * cinder * (0.3 + roll);
          float a = clamp(body * (0.58 + 0.38 * flame) * vI, 0.0, 1.0);
          if(vStrip.y<0.){
            // Keep the glow low on the pavement. Conserve a little more
            // overhead, where the thin upright flames are edge-on.
            // Warm ground catches the light around the fuel. Keep the
            // halo inside the hazard, even where the flame blows aside.
            float bounce=1.-smoothstep(.18,1.25,length(vUv));
            col*=.38+.44*abs(viewMatrix[1].z);
            col+=vec3(.61,.155,.022)*bounce*(.72+.38*roll);
            a=max(a,.31*bounce*vI);
          } else {
            // Fade into the glowing fuel along a ragged line. At high
            // pitch let the ground carry the heat and lose the thin edges.
            float root=smoothstep(0.,.09+.15*ash,h);
            float edge=1.-smoothstep(.50,.99,abs(vStrip.x));
            float lick=smoothstep(.26,.65,heat)*edge*(1.-smoothstep(.68,1.,h));
            col=vec3(1.23,.086,.009)*lick+vec3(1.7,.67,.072)*flame+vec3(1.1,.86,.38)*core;
            a*=lick*root*(1.-.74*smoothstep(.62,.97,abs(viewMatrix[1].z)));
          }
          if (a < 0.004) discard;
          gl_FragColor = vec4(col * vI * uHdr, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb *= a;
        }`,
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    this.mat.forceSinglePass=true;
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
  drape(enabled: boolean): void {
    this.geo.setDrawRange(enabled ? this.flatCount : 0, enabled ? Infinity : this.flatCount);
  }
  /** write the live patches (intensity 0..~1.3 each) */
  set(list: readonly { x: number; z: number; r: number; seed: number; k: number }[], time: number, hdr: number, wx:number, wz:number): void {
    const A = this.aA.array as Float32Array, B = this.aB.array as Float32Array;
    const n = Math.min(this.cap, list.length);
    for (let i = 0; i < n; i++) { const f = list[i]; A[i * 4] = f.x; A[i * 4 + 1] = f.z; A[i * 4 + 2] = f.r; A[i * 4 + 3] = f.seed; B[i] = f.k; }
    this.geo.instanceCount = n;
    uploadPrefix(this.aA,n);
    uploadPrefix(this.aB,n);
    this.mat.uniforms.uTime.value = time;
    this.mat.uniforms.uHdr.value = hdr;
    this.mat.uniforms.uWind.value.set(wx,wz);
  }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}

/* ------------------------------------------------------------------------------------- fallback decal sprites */

function makeRingTexture(): THREE.Texture {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d')!, m = N / 2, R = m * 0.9;
  const wash = g.createRadialGradient(m, m, R * 0.2, m, m, R);
  wash.addColorStop(0, 'rgba(255,255,255,0)'); wash.addColorStop(1, 'rgba(255,255,255,0.18)');
  g.fillStyle = wash; g.beginPath(); g.arc(m, m, R, 0, 6.2832); g.fill();
  g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 3; g.beginPath(); g.arc(m, m, R, 0, 6.2832); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}

const _scrapRgb = new THREE.Color();
const LIGHT_NEUTRAL = [0.62, 0.63, 0.6] as const, GUNMETAL = [0.1, 0.11, 0.12] as const;
/** colour of one fragment of a blown-up hull: mostly its team paint, some light armour shell, some dark mechanics,
 *  all a little scorched; dirt / rock when there's no hull */
function paintChip(paint: readonly [number, number, number] | undefined, dirt: readonly [number, number, number]): readonly [number, number, number] {
  const u = Math.random();
  if (!paint) return u < 0.5 ? dirt : [0.16, 0.15, 0.14];
  const c = u < 0.5 ? paint : u < 0.75 ? LIGHT_NEUTRAL : GUNMETAL, k = R(0.55, 0.85);
  return [c[0] * k, c[1] * k, c[2] * k];
}

/* ----------------------------------------------------------------------------------------------------- Fx3D */

/** muzzle flash families (Fx3D.muzzleFx) */
export type TrailKind = 'contrail' | 'rocket' | 'incend' | 'missile' | 'bigMissile' | 'shell' | 'heavyShell' | 'firebomb' | 'gauss' | 'spark' | 'flame' | 'bullet';
export type WispKind = 'steam' | 'oil' | 'black' | 'elec' | 'dust';
export type MuzzleKind = 'inferno' | 'siegeplasma' | 'gun' | 'gatling' | 'blast' | 'darts' | 'cannon' | 'smoothbore' | 'concussion' | 'grenade' | 'ordnance' | 'he' | 'gauss' | 'sniper' | 'rocket' | 'missile' | 'mortar' | 'flak' | 'ac';

// Fraction of a full discharge scattered onto nearby armor. Geometry
// and per-round work determine the extent of the hot jet independently.
const MUZZLE_GAIN: Partial<Record<MuzzleKind,number>> = {
  gauss:.62, sniper:.52, grenade:.29, concussion:.33, cannon:.76, smoothbore:.97,
  blast:.215, darts:.215, gun:.46, ac:.52, flak:.54,
};

export interface GlowDef { x: number; y: number; z: number; size: number; life: number; ramp?: Ramp }

export class Fx3D {
  readonly group = new THREE.Group();
  readonly proj = new ProjLayer();
  /** camera shake trauma 0..1 and full-screen flash 0..1; the view decays and applies them */
  trauma = 0;
  flashA = 0;
  /** multiplies HDR brightness of flashes (flashScale accessibility) 0.35..1 */
  get hdr(): number { return this.proj.hdr; }
  set hdr(value: number) { this.proj.hdr = value; }
  /** budget scale 0.3..1 (the view lowers it when the frame rate sags) */
  lod = 1;
  private lights = new FlashLights();
  private atlas = makeAtlas();
  private noise = plumeNoise();
  /** World-space height queries for specialised emitters. Use setSurface to switch maps. */
  surface: FieldSurface | null = null;
  private heights = new HeightBinding();
  readonly thermal = new ThermalJets(this.noise,fxView.uPxK,this.heights);
  private add = new Particles(4000, this.atlas, 'add', this.lights, this.noise, this.heights);
  private fire = new Particles(3000, this.atlas, 'fire', this.lights, this.noise, this.heights);
  private alpha = new Particles(8000, this.atlas, 'alpha', this.lights, this.noise, this.heights);
  private rings: Flats;
  /** splash-radius rings (sized exactly to the sim's blast radius) */
  private aoe: Flats;
  private pools: Flats;
  private debris = new Debris(500, this.noise);
  private scrap = new Scrap(2400, this.noise);
  private scars = new BattleResidue(true, this.noise, fxView.uSun.value, 384, this.heights);
  private wake = new BattleResidue(false, this.noise, fxView.uSun.value, 640, this.heights);
  scorchLife = Infinity;
  private channels = new BeamChannels(fxView.uPxK);
  private air?:Pick<AirShimmer,'add'>;
  private beams = new Ribbons(4000, 10);
  private readonly beamSpill = [0, 0, 0, 1, 0, 0, 0, .53, 0, 0, 0, 0];
  private rails = new RailBeams();
  /** camera position (set by the view each frame) so rail beams can face it */
  readonly eye = new THREE.Vector3(0, 100, 0);
  private bolts: BoltFx[] = [];
  private readonly electrodes=Array.from({length:4},()=>new THREE.Vector3());
  // Priming glows are copied from the posed terminals once per frame.
  // They never linger in world space after the battery moves or fires.
  private readonly primed=new Float32Array(256*7);
  private primedEnd=0;
  private readonly corona=new Float32Array(192*7);
  private coronaEnd=0;
  private readonly arcLens=new ArcLens();
  private readonly ionAxis=new THREE.Vector3();
  /** firebrands: burning chunks flung out of a blast, each trailing flame and a thin smoke streak (x y z vx vy vz life max size acc) */
  private brands: number[][] = [];
  private later: { t: number; fn: () => void }[] = [];
  private smokes: { x: number; z: number; r: number; left: number; acc: number }[] = [];
  /** burning ground patches (sim 'fireField') */
  private fields: FuelPatch[] = [];
  private fuelPatches = new WeakMap<object,FuelPatch>();
  private groundFire = new GroundFire(200, this.noise, this.heights);
  /** radioactive zones (sim 'fireField' with rad): green motes rising and a drifting haze, no flames */
  private radZones: { x: number; z: number; r: number; left: number; acc: number }[] = [];
  private time = 0;
  private disposed = false;
  /** the flipbook atlas is in (effects tuned for it; the fallback keeps the older look) */
  atlasReady = false;
  /** recent blast count (decays): stacked explosions dim each other so mass deaths don't blow out to white */
  private readonly heat = new BlastExposure();
  private drillCuts?: WeakMap<object,{ target:number; time:number }>;
  private dust: number[] = [0.55, 0.46, 0.34, 0.32, 0.5, 0.42, 0.32, 0.18, 0.45, 0.38, 0.3, 0];
  /** travel dust behind heavy ground units: the ground tone, lighter and airier than the hit / blast dust */
  private travelDust: number[] = [0.82, 0.74, 0.6, 0.3, 0.78, 0.7, 0.57, 0.18, 0.74, 0.66, 0.54, 0];
  private biome: keyof typeof spoil = 'basin';
  private dirtRgb: [number, number, number] = [0.3, 0.24, 0.17];

  constructor() {
    this.group.name = 'fx';
    this.scars.mesh.name = 'blast-scars';
    this.wake.mesh.name = 'battle-wake';
    this.beams.mesh.name = 'arc-ribbons';
    this.group.add(this.channels.mesh,this.thermal.mesh);
    this.group.add(...this.lights.lights);
    // Keep the damage marker exact. Only the physical shockfront breaks up
    // into patchy condensation and dust as it rolls along the ground.
    const aoeMat = new THREE.MeshBasicMaterial({ color: '#ffffff', map: makeRingTexture(), transparent: true, depthWrite: false, ...additiveLight, toneMapped: false });
    const ringGeo = surfacePlane(2 / .9, 10).rotateX(-Math.PI/2);
    drape(aoeMat, this.heights);
    const ringMat = new THREE.ShaderMaterial({
      uniforms: { ...this.heights.uniforms, uNoise: { value: this.noise } },
      vertexShader: /* glsl */ `
        ${surfaceGLSL}
        varying vec2 vUv;
        varying vec3 vEnergy;
        varying float vSize;
        void main() {
          vUv = uv * 2.0 - 1.0;
          vEnergy = instanceColor;
          vSize = length(instanceMatrix[0].xyz);
          vec4 pos = instanceMatrix * vec4(position, 1.);
          pos.y += groundHeight(pos.xz);
          gl_Position = projectionMatrix * modelViewMatrix * pos;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vEnergy;
        varying float vSize;
        uniform sampler2D uNoise;
        void main() {
          float r = length(vUv);
          float aa = max(0.013, fwidth(r));
          vec2 p = vUv * (0.85 + 0.16 * vSize);
          float n = texture2D(uNoise, p).r;
          float grit = texture2D(uNoise, p * 3.16).r;
          float front = r - (0.847 + (n - 0.5) * 0.108 + (grit - 0.5) * 0.044);
          float track = 1.0 - smoothstep(0.0, aa * 2.2, abs(front));
          float wake = exp(-abs(front) * 11.0) * (1.0 - smoothstep(-0.04, 0.1, front));
          float strength = track * (0.013 / aa) + wake * 0.59;
          strength *= smoothstep(0.17, 0.79, 0.76 * n + 0.24 * grit);
          gl_FragColor = vec4(vEnergy * strength * (1.0 - smoothstep(0.92, 1.0, r)), 1.0);
        }`,
      transparent: true, depthWrite: false, ...additiveLight, toneMapped: false,
    });
    this.rings = new Flats(220, ringGeo, ringMat, 7);
    // damage-radius markers: the same sprite, held at the sim's exact radius and kept faint
    this.aoe = new Flats(160, ringGeo, aoeMat, 7, true);
    this.aoe.mesh.name = 'blast-extent';
    this.rings.mesh.name = 'pressure-front';
    this.groundFire.mesh.name = 'fuel-bed';
    const poolTex = this.atlas.clone();
    poolTex.repeat.set(0.5, 0.5); poolTex.offset.set(0, 0); poolTex.needsUpdate = true;
    const poolMat = new THREE.MeshBasicMaterial({ color: '#ffffff', map: poolTex, transparent: true, depthWrite: false, ...additiveLight, toneMapped: false });
    drape(poolMat, this.heights);
    this.pools = new Flats(220, surfacePlane(1,8).rotateX(-Math.PI/2), poolMat, 7);
    this.pools.mesh.name = 'ground-lights';
    this.debris.mesh.renderOrder = 3;
    whenFxAtlas((t) => {
      if (this.disposed) return;
      this.add.useAtlas(t); this.fire.useAtlas(t); this.alpha.useAtlas(t);
      aoeMat.map = miscUv(t, MISC.ring); poolMat.map = miscUv(t, MISC.glow);
      for (const m of [aoeMat, poolMat]) m.needsUpdate = true;
      this.atlasReady = true;
    });
    for (const o of [this.scars.mesh, this.wake.mesh, this.groundFire.mesh, this.debris.mesh, this.scrap.mesh, this.alpha.mesh, this.pools.mesh, this.rings.mesh, this.aoe.mesh, this.fire.mesh, this.add.mesh, this.beams.mesh, this.rails.group, this.proj.group]) this.group.add(o);
  }

  /** Projectile, plate and hull anchors are in world space. Ground decals
   * keep their local offsets while the vertex shader follows each grade. */
  setSurface(surface: FieldSurface | null): void {
    this.heights.setSurface(surface);
    this.groundFire.drape(!!surface);
    this.surface = this.thermal.surface = this.scrap.surface = this.debris.surface = surface;
    this.add.surface = this.fire.surface = this.alpha.surface = surface;
    for (const batch of [this.aoe,this.pools,this.rings]) {
      batch.surface = surface;
      batch.mesh.geometry.setDrawRange(surface ? 6 : 0, surface ? Infinity : 6);
    }
    for (const batch of [this.scars,this.thermal]) {
      batch.mesh.geometry.setDrawRange(surface ? 6 : 0, surface ? Infinity : 6);
    }
  }

  /** per-frame view state for the effect shaders: pixel footprint (streak / ribbon minimum width) and the sun direction
   *  (smoke lighting); heightPx = drawing-buffer height */
  viewFrom(camera: THREE.PerspectiveCamera, heightPx: number, sun?: THREE.DirectionalLight): void {
    fxView.uPxK.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(1, heightPx) / Math.max(1e-3, camera.zoom);
    if (sun) fxView.uSun.value.subVectors(sun.position, sun.target.position).normalize();
  }

  private windX = 0.22;
  private windZ = 0.09;

  /** Weapon-specific effects share the same bounded pools, LOD budget,
   * illumination and simulation clock. Bind once, outside the shot loop. */
  readonly emitters = (() => {
    const fx = this;
    return {
      add: fx.add, alpha: fx.alpha, fire: fx.fire, debris: fx.debris, scrap: fx.scrap,
      lights: fx.lights, heat: fx.heat,
      spill: fx.spill.bind(fx), puff: fx.puff.bind(fx), tongue: fx.tongue.bind(fx), lodN: fx.lodN.bind(fx),
      later(delaySeconds: number, fn: () => void) { fx.later.push({ t: fx.time + delaySeconds, fn }); },
      get windX() { return fx.windX; },
      get windZ() { return fx.windZ; },
    } as const;
  })();
  /** Horizontal wind in cells per second. Dense exhaust drifts less near its source. */
  fireLight(x: number, y: number, z: number, size: number, energy: number): void {
    this.lights.pulse(this.eye, x, y + .38, z, 1.6 + .46 * size, .32, 0xff7028, .38 * energy);
  }

  setWind(x: number, z: number): void {
    this.wake.wind.set(x, z);
    this.windX = x * 0.34;
    this.windZ = z * 0.34;
  }

  /** tint ground dust to the map */
  setGround(rgb: [number, number, number], biome: keyof typeof spoil = 'basin'): void {
    this.biome = biome;
    this.scars.soil.set(...rgb); this.wake.soil.set(...rgb);
    if (biome==='bastion') this.scars.bank.set(.14,.15,.16);
    else this.scars.bank.fromArray(spoil[biome].clod);
    const k = 0.8;
    this.dust = [rgb[0] * k, rgb[1] * k, rgb[2] * k, 0.32, rgb[0] * k * 0.92, rgb[1] * k * 0.92, rgb[2] * k * 0.92, 0.18, rgb[0] * 0.8, rgb[1] * 0.8, rgb[2] * 0.8, 0];
    const lt = (c: number, w: number) => c * (1 - w) + w; // lifted toward white so it reads against its own ground
    this.travelDust = [lt(rgb[0], 0.4), lt(rgb[1], 0.4), lt(rgb[2], 0.4), 0.3, lt(rgb[0], 0.35), lt(rgb[1], 0.35), lt(rgb[2], 0.35), 0.18, lt(rgb[0], 0.3), lt(rgb[1], 0.3), lt(rgb[2], 0.3), 0];
    this.dirtRgb = [rgb[0] * 0.55, rgb[1] * 0.5, rgb[2] * 0.45];
  }

  clear(): void {
    this.lights.clear(); this.rails.update(Infinity);
    this.channels.clear();
    this.primedEnd=this.coronaEnd=0;
    this.thermal.clear();
    this.beams.begin(); this.beams.end(); this.proj.begin(); this.proj.end();
    this.add.clear(); this.fire.clear(); this.alpha.clear(); this.rings.clear(); this.aoe.clear(); this.pools.clear(); this.debris.clear(); this.scrap.clear();
    this.scars.clear(); this.wake.clear();
    this.bolts.length = 0; this.brands.length = 0; this.later.length = 0; this.smokes.length = 0; this.fields.length = 0; this.radZones.length = 0;
    this.trauma = 0; this.flashA = 0; this.heat.clear();
    this.drillCuts = undefined;
  }

  get particleCount(): number { return this.add.n + this.fire.n + this.alpha.n; }

  /* ---------------------------------------------------------------------------------------------- helpers */

  private lodN(n: number): number { return Math.max(1, Math.round(n * this.lod)); }

  glow(x: number, y: number, z: number, size: number, life: number, ramp: Ramp = RAMPS.flash, tex = 0): void {
    this.add.emit(x, y, z, 0, 0, 0, life, size, size * 1.25, 0, 0, 0, tex, ramp, this.hdr);
  }

  /** Local scattering uses the additive particle batch and the ground light
   * pool. Only the strongest two sources need real-time point lighting. */
  private spill(x: number, y: number, z: number, size: number, life: number, ramp: Ramp, strength: number, lift = .08): void {
    if (!(strength > 0)) return;
    this.add.emit(x, y + lift, z, 0, 0, 0, life, size * 0.84, size, 0, 0, 0, 9, ramp, strength);
    if (size < 1.4) return;
    const liftY = y - (this.surface?.height(x,z) ?? 0);
    if (liftY > size * .72) return;
    const energy = strength * .47 * (1 - liftY / size);
    this.pools.add(x, z, GROUND_SPILL_Y, size * 0.88, size * 1.35, life, ramp[0] * energy, ramp[1] * energy, ramp[2] * energy);
  }

  /* ----------------------------------------------------------------------------------------------- shooting */

  /** A smoke / dust puff from a blast, hit or gun, toned well down: only some are kept, and those are smaller and
   *  shorter-lived than asked (no big billowing clouds over the fight: a quick dark puff that is gone in a second). */
  private puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, spin: number, drag: number, grav: number, tex: number, ramp: Ramp): void {
    if (Math.random() > PUFF_KEEP) return;
    this.alpha.emit(x, y, z, vx * 0.75, vy, vz * 0.75, life * 0.45, s0 * 0.55, s1 * 0.4, spin, drag, grav, tex, ramp);
  }

  /** one flame tongue of a muzzle flash, rooted at (x, y, z) along the unit vector (ux, uy, uz): len long, len /
   *  aspect wide (Particles tile 6) */
  private tongue(x: number, y: number, z: number, ux: number, uy: number, uz: number, len: number, aspect: number, life: number, ramp: Ramp, h: number): void {
    this.add.emit(x, y, z, ux * aspect, uy * aspect, uz * aspect, life, len, len * 1.02, 0, 0, 0, 6, ramp, h);
  }

  /** A gun's muzzle flash, sized q (~ its tongue length): a small white-hot core, the main tongue straight out of the
   *  barrel (x plume), prongs out of the flash hider at a random roll every shot (so the star changes shot to shot), or
   *  with brake set two jets thrown sideways out of a muzzle brake, and a faint bloom of light. It is over in 2-3 frames. */
  private gunFlash(x: number, y: number, z: number, nx: number, nz: number, q: number, prongs: number, brake: boolean, h: number, plume = 1, life = 0.056, ramp: Ramp = RAMPS.ignition, ny = 0, axial = q, inset = 0): void {
    // Resolve the sideways and upward vectors in a plane perpendicular
    // to the bore. Even an elevated howitzer vents to both sides.
    const flat = Math.hypot(nx, nz);
    const px = flat > 1e-5 ? -nz / flat : 0, pz = flat > 1e-5 ? nx / flat : 1;
    // The hot core collapses first. A longer, transparent jet breaks into cooler lobes at the ports.
    const len = q * R(1.55, 1.94) * plume;
    this.tongue(x, y, z, nx, ny, nz, len, 4.4 * Math.sqrt(plume), life, ramp, h);
    // Keep the flash outside the crown. A large radial sprite centered
    // on the tube erases the brake, especially on overlapping bursts.
    this.add.emit(x + nx*q*.19, y + ny*q*.19, z + nz*q*.19,
      nx*q*1.6, ny*q*1.6, nz*q*1.6, life*.91, q*.76, q*.19, 0, 0, 0, 10, RAMPS.ignition, h*.86);
    this.add.emit(x + nx * len * 0.16, y + ny * len * 0.16, z + nz * len * 0.16, 0, 0, 0,
      life * 1.52, q * 1.36, q * 0.52, 0, 0, 0, 9, RAMPS.exhaust, h * 0.25);
    const roll = brake ? 0 : Math.random() * Math.PI * 2;
    const count = brake ? 2 : prongs ? Math.max(2, this.lodN(prongs)) : 0;
    for (let i = 0; i < count; i++) {
      const a = roll + i * Math.PI * 2 / count, c = Math.cos(a), up = Math.sin(a);
      const f = brake ? -BRAKE_CANT : R(0.36, 0.8), inv = 1 / Math.hypot(f, 1);
      this.tongue(x - nx*inset, y - ny*inset, z - nz*inset, (nx * f + px * c - pz * ny * up) * inv, (ny * f + flat * up) * inv, (nz * f + pz * c + px * ny * up) * inv,
        brake ? ventLength(q) * R(.9, 1.05) : q * R(.46, .82), R(2.6, 3.6), life * (brake ? 1.05 : .95), RAMPS.exhaust, h);
    }
    // A detached knot of still-burning gas moves forward after the
    // sharp flash has vanished. Small bores burn out inside the jet.
    if (!axial) return;
    this.fire.emit(x + nx * len * 0.27, y + ny * len * 0.27, z + nz * len * 0.27, nx * axial * 6, q * 0.65 + ny * axial * 6, nz * axial * 6,
      life * 2.15, q * 0.31, q * 0.9, R(-3, 3), 5, 0, 1, RAMPS.fireball, h * 0.76);
  }

  /** muzzle flash at a barrel tip (machine guns and other small arms): a sharp star of flame and (big guns) a puff of
   *  smoke */
  muzzle(x: number, y: number, z: number, dx: number, dz: number, cal: number, direction?: THREE.Vector3): void {
    const l = Math.hypot(dx, dz) || 1, q = 0.1 + cal * 0.7;
    const nx = direction?.x ?? dx / l, ny = direction?.y ?? 0, nz = direction?.z ?? dz / l;
    this.gunFlash(x, y, z, nx, nz, q, 3, false, this.hdr, 1, 0.056, RAMPS.ignition, ny);
    if (cal > 0.45 && Math.random() < 0.6 * this.lod) {
      this.alpha.emit(x + nx * q, y + ny * q, z + nz * q, nx + this.windX, 0.43 + ny, nz + this.windZ,
        R(0.26, 0.46), q * 0.32, q * 1.24, R(-1, 1), 2, 0, 2, RAMPS.smokeLight);
    }
  }

  /** small impact: sparks + a dust puff (hull or ground) */
  impact(x: number, y: number, z: number, big = 0.5, hot = true, nx = 0, nz = 0): void {
    // Grazing strikes shear off a fan of chips along a single plane.
    const angle = nx || nz ? Math.atan2(nz, nx) : R(0, Math.PI * 2), n = this.lodN(Math.min(11, 1.5 + big * 8));
    // A rifle strike flashes for an instant before the only long chip
    // glances away. Larger rounds leave glowing metal on the surface.
    const flash = .11 + 1.31 * big, spread = Math.min(1.45, .45 + big);
    const h = this.hdr / (1 + this.heat.at(x, z) * 0.09);
    for (let i = 0; i < n; i++) {
      // Incoming direction points into the target. Shed the visible
      // fragments back out of the entry face, with one hotter ricochet.
      const a = angle + Math.PI + (i === 0 ? R(0.88, 1.36) * (Math.random() < 0.5 ? -1 : 1) : R(-0.72, 0.72));
      const speed = (i === 0 ? 10 : R(2, 6)) * spread;
      this.add.emit(x, y, z, Math.cos(a) * speed, R(0.5, 3.5) * spread, Math.sin(a) * speed,
        R(0.09, 0.27) * spread, 0.031 + big * 0.065, 0.012, 0, 2.4, -15, 3, hot ? RAMPS.spark : RAMPS.needle, h);
    }
    this.add.emit(x, y, z, 0, 0, 0, .047 + .055 * spread, flash, flash * .19, 0, 0, 0, hot ? 10 : 4, hot ? RAMPS.ignition : RAMPS.needle, h);
    if (hot && big > .18) this.add.emit(x, y, z, -nx * 0.44, 0.25, -nz * 0.44, .16 * spread, flash * .94, .14, 0, 4, 0, 9, RAMPS.exhaust, h * 0.58);
    if (big > 0.28) this.puff(x, y + 0.06, z, -Math.cos(angle), 0.6, -Math.sin(angle), 0.9, 0.34, 0.86, R(-1, 1), 2.4, 0, 1, y - (this.surface?.height(x,z) ?? 0) < .25 ? this.dust : RAMPS.oilSmoke);
  }

  /** An ionized spray skims the field. Give it a small positive normal
   * velocity so the light never trails back through the protected hull. */
  shieldHit(x:number,y:number,z:number,blast=1,normal?:THREE.Vector3):void{
    const h=this.hdr, seed=x*14.38+y*22.4-z*9.21;
    this.add.emit(x,y,z,0,0,0,.092,.52*blast,.14*blast,0,0,0,4,RAMPS.shield,h*.87);
    if(!normal || normal.lengthSq()<.5)return;
    const n=this.lodN(6*Math.min(1,blast));
    const nx=normal.x,ny=normal.y,nz=normal.z;
    const flat=Math.hypot(nx,nz), c=flat>1e-5 ? nx/flat : 1, s=flat>1e-5 ? nz/flat : 0;
    for (let i = 0; i < n; i++) {
      const a=seed+2.4*i, k=Math.sin(seed*3.15+i*15.71), speed=(5.6+2.3*k)*blast;
      const u=Math.cos(a)*speed,v=Math.sin(a)*speed,w=.18*speed;
      this.add.emit(x,y,z,-s*u-c*ny*v+nx*w,flat*v+ny*w,c*u-s*ny*v+nz*w,.152+k*.048,
        .063,.011,0,3.4,0,3,RAMPS.shield,h);
    }
  }

  heal(x: number, y: number, z: number): void {
    for (let i = 0; i < 3; i++) this.add.emit(x + R(-0.25, 0.25), y, z + R(-0.25, 0.25), 0, R(0.5, 1.3), 0, R(0.6, 1.0), 0.16, 0.05, 0, 0, 0, 0, RAMPS.heal, this.hdr);
  }

  /** a particle of rocket / shell trail (call every frame per projectile; throttles itself) */
  trail(x: number, y: number, z: number, kind: TrailKind, size = 1, spacing = 0, tx=0,ty=0,tz=0): void {
    const pf = 1 + (Math.random() < 0.5 ? 1 : 0);
    switch (kind) {
      case 'contrail': {
        // Condensation is a thin, translucent filament. A skipped
        // sample can break it up but must never inflate it into smoke.
        const roll=Math.sin(8.3*x+6.7*z);
        const width=Math.min(.21*size,Math.max(.098*size,spacing*1.66))*(1+.17*roll);
        this.alpha.emit(x,y,z, this.windX*.63+.04*roll,.035+.05*roll,this.windZ*.63,
          R(.24,.46),width,width*(1.52+.31*roll),roll,.86,.02,0,RAMPS.powderMist);
        break;
      }
      case 'rocket': case 'incend': case 'missile': case 'bigMissile': {
        const guided = kind === 'missile', heavy = kind === 'bigMissile', hot = kind === 'incend';
        // Distance-sampled points share a rolling wake. Vary density, expansion and
        // crosswind together so contrails unravel continuously behind each round.
        const phase = x * 2.24 + y * 3.46 + z * 1.81 - this.time * 3.9;
        const swirl = Math.sin(phase), cross = Math.cos(phase);
        // A dropped frame widens sampling intervals. Do not let one
        // missed sample inflate a rocket plume to the width of its wing.
        const radius = Math.min(size*.37,1.07*spacing + size*(heavy ? .085 : guided ? .039 : .072));
        const life = (heavy ? 1.75 : guided ? 0.81 : 1.04) * (1 + swirl * 0.19);
        const roll=Math.sin(phase*3.1);
        this.alpha.emit(x,y,z,this.windX*.62+(cross+roll*.58)*radius*.94, .08 + (swirl-roll*.62)*radius*.84,
          this.windZ*.62 - (swirl+roll*.6)*radius*.81, life, radius*.8, radius*(2.08+.64*cross),
          cross*.66, .58, .086, 11, hot ? RAMPS.smoke : RAMPS.motorVapor,1,tx,ty,tz);
        // Unburnt gas cools in the slipstream. The nozzle carries the only
        // luminous core, so old samples don't bloom through a passing wing.
        if (hot && Math.random()<.41) {
          this.fire.emit(x, y, z, cross * 0.25, 0.12, swirl * 0.25, .17,
            size * .163, size * .055, swirl * 2, 1, 0, pf, RAMPS.ember, this.hdr*.63);
        }
        if (hot && Math.random() < 0.31) this.add.emit(x, y, z, cross * 0.91, 0.57, swirl * 0.91,
          R(0.29, 0.44), size * 0.052, 0.014, 0, 1, -5, 3, RAMPS.ember, this.hdr);
        break;
      }
      case 'gauss': // streaks of ionised metal cool before the vapour clears
        this.add.emit(x,y,z,R(-.2,.2),R(-.19,.26),R(-.2,.2),R(.095,.24),.066*size,.009,0,2,-.7,3,RAMPS.gauss,this.hdr*.57);
        if(Math.random()<this.lod*.46)this.puff(x,y,z,this.windX,.32,this.windZ,R(.24,.58),.063*size,.31*size,.77,1,.13,1,RAMPS.motorVapor);
        break;
      case 'spark': // bomblet / grenade fuse: a tiny spark trail
        this.add.emit(x, y, z, R(-0.3, 0.3), R(-0.1, 0.3), R(-0.3, 0.3), R(0.12, 0.25), 0.06 * size, 0.02, 0, 1, -3, 3, RAMPS.spark, this.hdr);
        break;
      case 'firebomb': {
        // Wind carries the soot. Small incandescent flecks keep some of
        // the shell's forward momentum, then cool under gravity.
        const swirl=Math.sin(5.1*x+4.73*y+2.8*z);
        this.alpha.emit(x,y,z,this.windX*.59+.14*swirl,.12,this.windZ*.58-.13*swirl,
          .61+swirl*.159,.117*size,.42*size,swirl,1,.06,11,RAMPS.smoke,1,tx,ty,tz);
        if(Math.random()<.46*this.lod){
          const v=R(1.2,3.1)/Math.max(.01,spacing);
          this.add.emit(x,y,z,tx*v+R(-.63,.63),ty*v+R(-.51,.77),tz*v+R(-.67,.67),
            R(.13,.25),size*.036,.006,0,3,-8,3,RAMPS.ember,this.hdr);
        }
        break;
      }
      case 'heavyShell': // Thunderhead retains its original smoke streamer
        if (Math.random() < 0.5) this.alpha.emit(x, y, z, R(-0.05, 0.05) + this.windX * 0.6, R(0, 0.1), R(-0.05, 0.05) + this.windZ * 0.6, R(0.5, 0.8), 0.06 * size, 0.25 * size, R(-1, 1), 0.6, 0, pf, RAMPS.smokeLight);
        if (Math.random() < 0.5) this.add.emit(x, y, z, 0, 0, 0, 0.08, 0.2 * size, 0.08, 0, 0, 0, 0, RAMPS.flame, this.hdr * 0.6);
        break;
      case 'shell': {
        // Only the travelling tracer burns. Centre the cooling vapour
        // on the swept interval and carry it away with the crosswind.
        const eddy=Math.sin(4.7*x+3.3*y+5.1*z);
        const radius=Math.min(.24,.207*size)*(1+.13*eddy);
        this.alpha.emit(x-.5*tx,y-.5*ty,z-.5*tz,
          this.windX*.67+.036*eddy,.063+.04*eddy,this.windZ*.67-.052*eddy,
          .185+.108*size+.033*eddy,radius,radius*(1.86+.32*eddy),
          eddy,1,.044,11,RAMPS.powderMist,1,tx,ty,tz);
        break;
      }
      case 'flame':
        this.fire.emit(x + R(-0.1, 0.1), y, z + R(-0.1, 0.1), R(-0.4, 0.4), R(0.2, 1.0), R(-0.4, 0.4), R(0.25, 0.45), 0.3 * size, 0.9 * size, R(-3, 3), 1, 0, 1 + (Math.random() < 0.5 ? 1 : 0), RAMPS.flame, this.hdr);
        break;
      default: break;
    }
  }

  /* ------------------------------------------------------------------------------------------ beams / bolts */

  beam(ax: number, ay: number, az: number, bx: number, by: number, bz: number, color: THREE.Color, w: number,
       life = 0.12, scatter = 0, core = 1.8, emitter?: () => THREE.Vector3 | null, options: BeamOptions = {}): void {
    const dx = ax-bx, dz = az-bz, range = Math.hypot(dx,ay-by,dz);
    if (!(range > .001 && w > 0 && life > 0)) return;
    this.channels.ignite(ax,ay,az,bx,by,bz,color,w,life,core,emitter,options);
    // Refreshing a lock must not restart the flash, the point lights
    // or the ejection of hot metal. The channel services all three.
    if (options.profile===BeamProfile.Focus || options.openEnd || options.elapsed) return;
    const spill = this.beamSpill;
    spill[0] = spill[4] = color.r;
    spill[1] = spill[5] = color.g;
    spill[2] = spill[6] = color.b;
    // Reflection on nearby metal and ground outlives the pump flash.
    // The brilliant centre stays attached to the moving contact in the shader.
    const size = Math.min(2.3,.64 + w*6);
    if(!options.aperture && !options.split){
      this.spill(ax,ay,az,size,.085,spill,this.hdr*.23);
      this.lights.pulse(this.eye,ax,ay+.06,az,size,.105,color,.56*this.hdr);
    }
    // A void pilot threads the target before the pressure front arrives.
    // Delay both its reflected light and the ejected metal until collapse.
    if(options.profile===BeamProfile.Void && !options.intercepted)return;
    this.spill(bx,by,bz,size*1.56,.17,spill,this.hdr*(.27+scatter*.18));
    this.lights.pulse(this.eye,bx,by+.12,bz,size*1.45,.19,color,.83*this.hdr);
    if (!options.tail || options.intercepted || fieldOnly(options.profile)) return;
    // A cutting spot ejects a fan of incandescent droplets back along
    // the incident axis. Let the larger fragments cool in free fall.
    const hot = options.profile===BeamProfile.Thermal ? .52 : 0;
    const n = this.lodN((options.interval ? 2 : 5) + hot*9);
    const scale = .76 + .38*hot, wind = R(-1.8,1.8)*hot;
    for (let i=0;i<n;i++) {
      const lateral = R(-3.4,3.4) + wind, normal = R(.45,3.8+hot*3.1);
      const large = hot>0 && i%4===1;
      const vx = (dx*normal-dz*lateral)/range * scale;
      const vz = (dz*normal+dx*lateral)/range * scale;
      const vy = R(-.7*hot+.5,4.5+hot*2) + (ay-by)/range;
      this.add.emit(bx,by+.008,bz,vx,vy,vz,
        large ? R(.27,.48) : R(.09,.28), R(.027,.057)+hot*(large?.053:.021), large?.023:.009,
        0,large?1.7:1.25,-13,3,large?RAMPS.molten:RAMPS.spark,this.hdr*(.88+.43*hot));
    }
    if (hot>.22 && this.lod>.45) {
      // Vapor leaves at an oblique angle, then rises and bends downwind.
      const lift = .38 + hot*.68;
      this.alpha.emit(bx+.058*dx/range,by+.046,bz+.058*dz/range,dx/range*.82+this.windX,
        lift,dz/range*.82+this.windZ,R(.37,.72),.092,.41+.53*hot,R(-.92,.92),1.9,.48,2,RAMPS.smokeLight);
    }
  }

  // A violet collapse on the receiving face pulls ionized debris inward.
  // Dense metal carries on out of the plate and falls under gravity.
  private readonly voidStrike=(a:THREE.Vector3,b:THREE.Vector3,size:number)=>{
    const k=clamp(size,.32,1.68), h=this.hdr*Math.sqrt(k);
    const inv=1/Math.max(.001,a.distanceTo(b));
    const dx=(a.x-b.x)*inv,dy=(a.y-b.y)*inv,dz=(a.z-b.z)*inv;
    const x=b.x+.052*dx,y=b.y+.052*dy,z=b.z+.052*dz;
    this.lights.pulse(this.eye,x+.25*dx,y+.25*dy,z+.25*dz,2.06*k,.139,0xaf8cff,1.72*h);
    this.spill(x,y,z,2.14*k,.19,RAMPS.violetSpill,.51*h);
    this.air?.add(x,y,z,.53*k,1.08*h);
    const count=this.lodN(14*k);
    for(let i=0;i<count;i++){
      const depth=R(.82,4.1)*k,side=R(-3.71,3.71)*k;
      const vx=depth*dx-side*dz,vz=depth*dz+side*dx;
      if(i%3){
        const life=R(.068,.126),vy=Math.max(-y/life,depth*dy+R(-3.5,4.9)*k);
        this.add.emit(x+life*vx,y+life*vy,z+life*vz,-vx,-vy,-vz,life,
          .038*k,.014*k,0,0,0,3,RAMPS.gravity,h*1.34);
      }else{
        this.add.emit(x,y,z,vx,depth*dy+R(.53,4.17),vz,R(.24,.49),
          .053*k,.012*k,0,1.29,-13,3,RAMPS.molten,h);
      }
    }
    if(this.lod>.44)this.alpha.emit(x,y,z,this.windX+.71*dx,1.43,this.windZ+.71*dz,
      .55,.12*k,.82*k,R(-1.4,1.4),1.37,.42,2,RAMPS.smokeLight);
  };

  // The pressure jet lights its own hood and adjacent armor. A paired
  // assembly shares one lamp and leaves the second free for the cut.
  private readonly projector:ProjectorLight=({a,b,focus,options,color},other,power,vent)=>{
    const d=options.aperture!,load=options.output??1;
    const k=1/Math.max(.001,a.distanceTo(b));
    const dx=(b.x-a.x)*k,dy=(b.y-a.y)*k,dz=(b.z-a.z)*k;
    const x=(a.x+other.x)*.5, y=(a.y+other.y)*.5, z=(a.z+other.z)*.5;
    const gap=.044+1.37*d;
    const reach=Math.min(3.45,(.22+7.9*d)*Math.sqrt(load)*(1+.4*focus));
    this.lights.pulse(this.eye,x+dx*gap,y+dy*gap,z+dz*gap,reach,.073,color,.59*power);
    if (this.lod<.43 || d<1.75*this.eye.distanceTo(a)*fxView.uPxK.value) return;
    const heat=options.profile===BeamProfile.Thermal || options.profile===BeamProfile.Plasma ||
      options.profile===BeamProfile.Focus;
    if(heat && power>.2){
      const forward=3.4*d;
      this.air?.add(x+dx*forward,y+dy*forward+.77*d,z+dz*forward,1.65*d,Math.min(1.25,power*.59));
    }
    if(!vent || (!heat && d<.04))return;
    // As the arc collapses, a brief wisp separates from the moving collar.
    const jet=.24+3.7*d, width=d*(heat?1.21:.89);
    this.alpha.emit(x+dx*gap,y+dy*gap,z+dz*gap,dx*jet+this.windX*.42,
      dy*jet+.31+1.6*d,dz*jet+this.windZ*.42,R(.34,.53),width,width*3.69,
      R(-1.3,1.3),2.3,1.24,Math.random()<.5?1:2,RAMPS.blowback);
  };

  // Arc-weld flash is cold at the optic and amber on the melting plate.
  private readonly cutter=(a:THREE.Vector3,b:THREE.Vector3,charge:number,strength:number,vent:boolean,size:number)=>{
    const k=this.hdr*strength*size, r=(1.74+charge*1.7)*size;
    const f=1/Math.max(.01,a.distanceTo(b));
    const dx=(a.x-b.x)*f, dy=(a.y-b.y)*f, dz=(a.z-b.z)*f;
    this.lights.pulse(this.eye,b.x+dx*.35,b.y+dy*.35+.16,b.z+dz*.35,r*1.28,.14,0xff6e22,1.03*k);
    if (!vent) return;
    this.spill(b.x,b.y,b.z,r*1.24,.175,RAMPS.blastSpill,k*.195);
    if (this.lod<.42 || size<.7) return;
    // At saturation, paint and insulation start to burn behind the
    // contact, carried out of the path by the prevailing wind.
    if (charge>.54 && Math.random()<.59*charge) {
      this.alpha.emit(b.x-.33*dx,b.y+.18,b.z-.33*dz,this.windX-dx*.37,1.26+charge,this.windZ-dz*.37,
        R(1.1,1.87),.18,1.21+charge*.65,R(-1.3,1.3),.76,.15,1,RAMPS.smoke);
    }
    const strip=R(-1.14,1.14), speed=.78+charge;
    this.alpha.emit(b.x+.12*dx,b.y+.096,b.z+.12*dz,dx*speed-dz*strip+this.windX,
      1.53+charge+dy,dz*speed+dx*strip+this.windZ,R(.57,1.07),.194,.77+charge*.72,R(-2,2),1.85,.66,2,RAMPS.blastSmoke);
  };

  /** The last pulse opens a slot along the existing kerf. Fire escapes
   * into the air, then a pale pressure jet carries dark slag downwind. */
  cutThrough(x:number,y:number,z:number,axis:number,radius:number) {
    const u=Math.cos(axis),v=Math.sin(axis),k=Math.min(1.68,Math.max(.54,radius*1.94));
    const h=this.hdr;
    this.lights.pulse(this.eye,x,y+.23,z,3.15*k,.238,0xff8726,h*1.36);
    this.spill(x,y,z,2.65*k,.33,RAMPS.blastSpill,h*.44);
    this.add.emit(x,y,z,0,.67,0,.118,.95*k,.34*k,0,0,0,0,RAMPS.ignition,h);
    const n=this.lodN(14+19*k);
    for(let i=0;i<n;i++){
      const p=(i/(n-1||1)-.5)*1.32*radius;
      const a=x+(u-.32*v)*p,b=z+(v+.32*u)*p;
      const side=R(-3.6,3.6),forward=R(-1.26,3.5);
      this.add.emit(a,y,b,u*forward-v*side,R(1.42,7.25)*k,v*forward+u*side,
        R(.21,.73),R(.037,.078)*k,.015,0,1.15,-16,3,i%3?RAMPS.molten:RAMPS.spark,h*1.15);
    }
    for(const j of [-1,0,1]){
      const p=j*.48*radius,a=x+u*p,b=z+v*p;
      this.fire.emit(a,y,b,u*.31,1.82*k,v*.31,.391,.43*k,.79*k,j*.97,1.3,.4,2,RAMPS.fireball,h*.78);
      this.alpha.emit(a,y+.08,b,this.windX+v*j,2.97*k,this.windZ-u*j,R(.64,.94),
        .23*k,1.18*k,j*1.42,1.3,.18,1,RAMPS.exhaustSmoke);
      this.alpha.emit(a,y,b,this.windX,.87+.59*k,this.windZ,R(1.51,2.45),
        .35*k,1.68*k,j,1.1,.27,2,RAMPS.smoke);
    }
  }

  primeTesla(gun:TerminalPlate,power:number,bore=0):void {
    // The Peregrine has a single enclosed electrode. Its first light
    // rises behind the carbon rim, before the external stroke forms.
    if(bore && !gun.electrodes?.length && gun.muzzles.length===1){
      this.primeProjector(gun,power,_col.setHex(0x727eff),bore,false);
      return;
    }
    const pins=this.electrodes,p=this.primed;
    if (power<.04 || this.primedEnd>=p.length || readElectrodes(gun,pins)!==2) return;
    const i=this.primedEnd;
    pins[0].toArray(p,i); pins[1].toArray(p,i+3); p[i+6]=power;
    this.primedEnd+=7;
  }

  // The source is seated inside the barrel, behind its depth-tested
  // return lip. Electrical heads instead follow each real contact.
  primeProjector(gun:TerminalPlate,power:number,hue:THREE.Color,bore:number,arc:boolean):void {
    const p=this.corona;
    if(power<.18 || this.coronaEnd>=p.length)return;
    const pins=this.electrodes, axis=this.ionAxis;
    const n=readElectrodes(gun,pins,axis);
    if(!n || this.coronaEnd+n*7>p.length)return;
    const r=arc && n>1 ? pins[0].distanceTo(pins[1])*.47 : bore*1.63;
    if(!(r>0))return;
    const k=power*power*this.hdr*(arc?.52:1.29);
    for(let j=0;j<n;j++){
      const pin=pins[j], i=this.coronaEnd;
      if(!arc)pin.addScaledVector(axis,-bore*.226);
      pin.toArray(p,i);
      p[i+3]=r;
      p[i+4]=hue.r*k; p[i+5]=hue.g*k; p[i+6]=hue.b*k;
      this.coronaEnd+=7;
    }
  }

  private drawPrimers():void {
    const c=this.corona;
    for(let i=0;i<this.coronaEnd;i+=7)
      this.beams.corona(c[i],c[i+1],c[i+2],c[i+3],c[i+4],c[i+5],c[i+6]);
    this.coronaEnd=0;
    const p=this.primed;
    for(let i=0;i<this.primedEnd;i+=7) {
      const power=p[i+6],k=power*power*this.hdr*(.61+.11*Math.sin(73*this.time+p[i]*4.2));
      const gap=Math.hypot(p[i]-p[i+3],p[i+1]-p[i+4],p[i+2]-p[i+5]);
      for(let j=i;j<i+6;j+=3)
        this.beams.corona(p[j],p[j+1],p[j+2],gap*(.29+.36*power),.15*k,.29*k,1.21*k);
      if(power>.78)
        this.beams.seg(p[i],p[i+1],p[i+2],p[i+3],p[i+4],p[i+5],.048*(power-.78),.12*k,.54*k,1.47*k,0,-.61);
    }
    this.primedEnd=0;
  }

  lightning(ax:number, ay:number, az:number, bx:number, by:number, bz:number, color:THREE.Color,
    w=.009, life=.17, flare=.13, tracking?:ArcTracking):void {
    if (!(Math.hypot(bx-ax,by-ay,bz-az)>1e-4)) return;
    this.bolts.push({
      a:tracking?.link?.source??new THREE.Vector3(ax,ay,az), b:tracking?.link?.target??new THREE.Vector3(bx,by,bz), flare,
      path:new ArcPath((Math.random()*1e9)|0),
      r:color.r, g:color.g, bColor:color.b, w, life, age:-1, ...tracking,
    });
    if (this.bolts.length>600) this.bolts.shift();
    // Hull crackle has no staged leader. A real discharge lights its
    // contact and terminals together when the corresponding link arrives.
    if (!tracking?.link) this.add.emit(bx,by,bz,0,0,0,life*.86,flare*1.35,flare*.29,0,0,0,0,RAMPS.bolt,this.hdr*.77);
  }

  /** Hot ejecta flash off the contact and the reflected spill cools
   * behind the second stroke. No full-size EMP ring on each link. */
  arcStrike(x:number,y:number,z:number,source:THREE.Vector3,flash:number,color:THREE.Color):void {
    const dx=source.x-x, dz=source.z-z, span=Math.hypot(dx,dz)||1;
    const h=this.hdr, n=this.lodN(2+12*flash);
    this.lights.pulse(this.eye,x,y+.054,z,.49+3.2*flash,.118,color,h*(.39+flash));
    this.spill(x,y,z,.44+2.5*flash,.125,RAMPS.ionSpill,h*(.17+.25*flash));
    for(let i=0;i<n;i++) {
      const speed=R(.6,2.2+flash*5)/span, side=R(-2.1,2.1)/span;
      this.add.emit(x,y,z,dx*speed-dz*side,R(.55,3.3+flash*3),dz*speed+dx*side,
        R(.087,.27),R(.022,.061)+.068*flash,.012,0,1.38,-12,3,i%3?RAMPS.bolt:RAMPS.spark,h*1.17);
    }
  }

  /** short crackle of arcs crawling over a stunned hull */
  arcs(x: number, y: number, z: number, hx: number, hz: number, socket?:THREE.Vector3): void {
    if (this.bolts.length > 380) return;
    const a = Math.random() * 6.283, b = a + R(0.8, 2.4);
    const col = _col.set('#9fd0ff');
    if(socket){
      // Both ends follow the sparking joint, even on a fast airframe.
      const offset=new THREE.Vector3(Math.cos(a)*hx,R(-.23,.4),Math.sin(a)*hz);
      const tip=offset.clone().add(socket);
      this.lightning(x,y,z,tip.x,tip.y,tip.z,col,.013,.115,.12,{
        emitter:()=>socket,contact:()=>tip.addVectors(socket,offset),
      });
      return;
    }
    this.lightning(x + Math.cos(a) * hx, y + R(-0.1, 0.25), z + Math.sin(a) * hz, x + Math.cos(b) * hx, y + R(-0.1, 0.25), z + Math.sin(b) * hz, col, .007, .1, .075);
  }

  /* --------------------------------------------------------------------------------------------- status */

  /** One tongue, incandescent core and smoke over a local fuel patch or
   *  burning wreck. hx and hz bound the spread around the emitter. */
  burning(x: number, y: number, z: number, hx: number, hz: number, soot=1): void {
    const m = Math.min(hx, hz), px = x + R(-1, 1) * hx * 0.85, pz = z + R(-1, 1) * hz * 0.85, py = y + R(-0.15, 0.1);
    const pf = 1 + (Math.random() < 0.5 ? 1 : 0), s = (0.2 + m * 1.3) * 0.6;
    // a tongue: a fat base puff with a narrower, faster tip stacked above it, so the flame reads tall, not round
    const vy = R(1.1, 2.0), vx = R(-0.25, 0.25), vz = R(-0.25, 0.25);
    this.fire.emit(px, py, pz, vx, vy, vz, R(0.35, 0.6), s * R(0.9, 1.3), s * 0.3, R(-1, 1), 1.6, 1.2, 8, RAMPS.flame, this.hdr);
    this.fire.emit(px + vx * 0.1, py + s * 0.45, pz + vz * 0.1, vx * 1.3, vy * 1.4, vz * 1.3, R(0.22, 0.38), s * 0.6, s * 0.12, R(-1, 1), 1.6, 1.5, 8, RAMPS.flame, this.hdr);
    this.fire.emit(px + vx * 0.2, py + s * 0.8, pz + vz * 0.2, vx * 1.5, vy * 1.8, vz * 1.5, R(0.15, 0.25), s * 0.35, s * 0.08, 0, 1.6, 1.5, pf, RAMPS.flame, this.hdr);
    if (Math.random() < 0.45) this.add.emit(px, py + 0.05, pz, 0, R(0.6, 1.2), 0, R(0.12, 0.22), s * 0.6, s * 0.2, 0, 1, 0, 0, RAMPS.flash, this.hdr * 0.7);
    this.spill(px, py + s * 0.43, pz, s * 3.7, 0.45, RAMPS.blastSpill, this.hdr * 0.41);
    // Neighbouring plumes share the same crosswind and roll, so billows
    // overlap into a column. Give the cap time to drift out of the flame.
    if (Math.random() < .65*soot) {
      const roll = Math.sin(this.time * 5 + x + z) * .21;
      this.alpha.emit(px, py + .42 * s, pz, this.windX * .86 + roll, R(.92, 1.4) + .46 * s,
        this.windZ * .86 - roll, R(1.7, 2.45) + .49 * s, s * .47, .55 + s * 2.55,
        R(-.67, .67), .26, .11, pf, RAMPS.sootColumn);
    }
    // The heavier flakes peel out of a thermal together, spread in the wind
    // and lose lift. Share the ballistic spark batch and its shutter trails.
    if (Math.random() < .12) {
      const count = this.nearField(x, z) ? 4 : 1;
      const lift = R(1.3, 2.5);
      for (let i = 0; i < count; i++) {
        this.add.emit(px, py + .2, pz, this.windX * 3 + R(-.66, .66), lift * R(.72, 1.32),
          this.windZ * 3 + R(-.66, .66), R(.73, 1.64), R(.031, .052), .013, 0, .38, -.96, 3, RAMPS.cinder, this.hdr);
      }
    }
  }

  private nearField(x: number, z: number, grain=.015): boolean {
    // Skip fine spray once its smallest fragments would be subpixel.
    const dy = this.eye.y - (this.surface?.height(x,z)??0);
    const d2 = (x - this.eye.x) ** 2 + (z - this.eye.z) ** 2 + dy * dy;
    return d2 * fxView.uPxK.value ** 2 < grain*grain;
  }

  /** A tread or foot compresses the ground. Two low fans of dislodged
   * material escape across the contact normal, without a gun flash. */
  crush(x:number,z:number,nx:number,nz:number,energy:number):void {
    const ground = this.surface?.height(x,z) ?? 0;
    const s=clamp(Math.sqrt(energy/70),.45,1.35);
    for(let i=0,n=Math.max(2,this.lodN(4*s)); i<n; ++i) {
      const across=(i%2 ? -1 : 1)*s*R(1.5,2.7), push=s*R(.25,.91);
      const dx=nx*push-nz*across, dz=nz*push+nx*across;
      this.alpha.emit(x,ground+.052,z,dx,R(.24,.47)*s,dz,.31+.18*s,.106*s,.57*s,
        R(-1.3,1.3),3.1,-.25,1+(i%2),this.dust);
      if(this.lod>.54) this.debris.add(x,ground+.07,z,dx*.75,R(.84,1.66)*s,dz*.75,
        R(.026,.058)*s,i<2?this.dirtRgb:.16);
    }
  }

  /** Loaded tread or heel. The fines hang above the rut. The heavy
   * fraction leaves on the tangent and falls back through that cloud. */
  trackDust(x: number, z: number, bx: number, bz: number, S: number, k: number,
      source: 'sole'|'tyre'|'belt' = 'belt', radius = 0, run = 0): void {
    const foot = source==='sole', tyre = source==='tyre';
    // A large biped loads the heel and the toe separately. Vent the
    // pressure at the steel, either side of the open arch.
    if (run) {
      this.trackDust(x+bz*run*.46,z-bx*run*.46,bx,bz,S,k,'sole');
      this.trackDust(x-bz*run*.71,z+bx*run*.71,bx,bz,S,k,'sole');
      return;
    }
    if (foot) { x+=bx*radius; z+=bz*radius; }
    const map = this.biome, palette = spoil[map];
    const paved = map==='bastion', powder = map==='steppe', sand = map==='basin';
    const near = this.nearField(x,z);
    if (paved && !near) return;
    const loose = this.surface?.loose(x,z) ?? 0;
    const ground = this.surface?.height(x,z) ?? 0;
    const force = foot ? .73+.073*S : (.35+.65*k)*(tyre?.79:1);
    const volume = (sand ? .72+.46*loose : paved ? .38 : powder && !foot ? .47+.64*loose : .26+.85*loose)*force;
    const spread = (foot ? .43+.18*S : tyre ? .66 : .37+.16*S)*volume;
    // Moist loam binds rather than hanging in the air. Dry ground
    // carries a longer, pale wake which drifts with the crosswind.
    const rolling = (sand || powder) && !foot && radius>0;
    if ((sand || powder) && Math.random()<(sand?.24:.37)*volume) {
      // A negative lifetime identifies a low, lingering wheel or tread wake.
      // Fixed-foot rigs have no rolling radius.
      const life = powder ? R(.51,.81) : tyre ? R(.77,1.20) : R(1.37,2.52);
      this.wake.add(x,.055,z,this.time,-spread,bx*.48*k,bz*.48*k,rolling ? -life : life);
    }
    const cloud = sand || powder || foot || Math.random() < (paved?.24:.74-.43*loose);
    if (cloud && spread>.09) {
      const drift = R(.43,.78)*force*(foot?1.9:1);
      this.alpha.emit(x,ground+.042,z,bx*drift+this.windX*.25,R(.17,.49)*volume,bz*drift+this.windZ*.25,
        R(.68,1.06)*(sand?1.32:powder?.79:.65),spread*.27,spread*1.24,R(-1.6,1.6),1.72,0,
        (rolling ? 13 : 0) + (Math.random()<.5?1:2),palette.fines);
    }
    if (!near || volume<.18 || (!foot && Math.random()>(paved?.46:.89)*k)) return;
    // Fragments resolve only close to the camera. Fan outwards from
    // each edge, with separate speeds so the sheet breaks up in flight.
    const n = Math.ceil((foot?3+S:tyre?4:3+.46*S)*volume*this.lod);
    const y = ground + (foot?.033:.019+.19*radius);
    for (let i=0;i<n;i++) {
      const speed = R(.91,2.03)*force, lateral = speed*R(-.62,.62);
      const vx = bx*speed-bz*lateral, vz = bz*speed+bx*lateral;
      const vy = R(1.07,2.35)*force*(paved?.6:1);
      const size = R(.026,.061)*(.54+.55*volume);
      this.alpha.emit(x,y,z,vx,vy,vz,vy*.17+.087,size*.82,size*1.19,R(-1,1),
        powder?1.56:.69,-11.8,12,palette.spray);
      if (!paved && i%3===0) {
        this.debris.add(x,y,z,vx*.83,vy*1.1,vz*.83,size*.49,palette.clod,0,false,true);
      }
    }
  }

  /** A narrow ribbon rolls out from a lift bell. Stopped craft suspend
   *  light grit, while a pad under load strips a longer wake. */
  liftDust(x:number,z:number,r:number,thrust:number,dt:number):void {
    if(dt<=0||Math.random()>dt*(.6+6*thrust)*this.lod)return;
    const a=R(0,Math.PI*2),c=Math.cos(a),s=Math.sin(a);
    const v=r*R(1.4,2.4)*(1+thrust);
    const twist=v*R(.18,.43);
    const px=x+c*r, pz=z+s*r;
    this.alpha.emit(px,(this.surface?.height(px,pz)??0)+.066,pz,v*c-twist*s,.16+thrust*.17,v*s+twist*c,
      R(.36,.64),r*.64,r*(1.61+thrust),R(-1.4,-.5),2.1,-.23,1,this.travelDust);
  }

  dustPuff(x: number, z: number, r: number, source?: 'landing'): void {
    if (source==='landing') {
      // The knee displaces a thin layer under the guard. A low sheet
      // escapes at the rim, then breaks into much faster drops or grit.
      const map=this.biome, palette=spoil[map], wet=map==='bastion';
      // Grade by the projected size of this spill. At the framing
      // distance of a whole Titan the fine spray of a wheel is invisible,
      // but individual drops from the leading edge of its shin still read.
      const detail=this.nearField(x,z,r*.026), phase=R(0,6.283);
      const n=this.lodN(8), life=wet ? .44 : map==='basin' ? 1.64 : .94;
      for(let i=0;i<n;i++) {
        const a=phase+6.283*i/n+R(-.21,.21), c=Math.cos(a), s=Math.sin(a);
        const lip=r*R(.44,.62), px=x+c*lip, pz=z+s*lip;
        const y=(this.surface?.height(px,pz)??0)+.043;
        const v=r*R(2.34,4.04), size=r*R(.34,.58);
        // On the apron a flat skirt of mist spreads across the paving,
        // with smaller ballistic curls at its rim. The elongated grit
        // streak only suits a contact that throws solid earth.
        const cloud=1+(i&1);
        this.alpha.emit(px,y,pz,c*v+this.windX*.18,R(.48,.96),s*v+this.windZ*.18,
          life*R(.79,1.11),size*(wet?.86:.51),size*2.52,R(-1,1),2.91,-.19,wet?13+cloud:cloud,palette.fines);
        if(!detail)continue;
        const up=R(1.54,3.38), gravity=wet ? 12 : 10;
        this.alpha.emit(px,y,pz,c*v,up,s*v,2*up/gravity,size*(wet?.73:.4),size*(wet?1.55:1.17),
          R(-1,1),1.2,-gravity,wet?cloud:7,palette.spray);
        for(let j=0;j<3;j++) {
          const side=v*R(-.41,.41), rise=up*R(.63,1.22), w=r*R(.032,.068)*(wet?1.32:1);
          this.alpha.emit(px,y,pz,c*v-s*side,rise,s*v+c*side,2*rise/gravity,w,w*.72,0,.54,-gravity,12,palette.spray);
        }
      }
      return;
    }
    const n = this.lodN(4 + Math.round(r * 4));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = R(0.6, 1.8) * r;
      const px=x+Math.cos(a)*r*.3, pz=z+Math.sin(a)*r*.3;
      this.puff(px, (this.surface?.height(px,pz)??0)+.12, pz, Math.cos(a) * s, R(0.1, 0.5), Math.sin(a) * s, R(0.6, 1.1), r * 0.35, r * 1.0, R(-1, 1), 3.2, 0, 1 + (i & 1), this.dust);
    }
  }
  /** a lingering smoke screen (sim 'smoke' event) */
  smokeScreen(x: number, z: number, r: number, dur: number): void { this.smokes.push({ x, z, r, left: dur, acc: 0 }); }

  /* --------------------------------------------------------------------------- weapon signatures (shooting) */

  /** Muzzle signature per weapon family at a barrel tip (dx, dz = firing direction on the ground, s = weapon size
   *  ~0.25 (light gun) .. 1.3 (titan gun)). k: spin-up fraction for rotary guns. */
  muzzleFx(x: number, y: number, z: number, dx: number, dz: number, s: number, kind: MuzzleKind, k = 1, direction?: THREE.Vector3, flashLead = 0, diameter = 0): void {
    if (kind==='inferno' || kind==='siegeplasma')
      return projectorFlash(this,kind==='siegeplasma',x,y,z,dx,dz,direction,diameter,s);
    // Booster ignition happens at the departing motor, never in the pod.
    if (kind === 'rocket' || kind === 'missile') return;
    const cool = kind === 'gauss';
    const sniper = kind === 'sniper';
    // Closely paired autocannons light the same patch of armour. A hot,
    // short pulse keeps the flash local to each tube during a burst.
    const pressure=kind==='concussion';
    const smooth=kind==='smoothbore';
    const scatter=kind==='blast' || kind==='darts';
    const rapid = kind==='gun' || kind==='ac' || kind==='gatling';
    const jet = rapid ? rapidFlash(kind,s,diameter)
      : sniper ? gasReach(.12+s*.8,.16+12*(diameter || .021))
      : cool ? gasReach(.11+.79*s,.15+11*(diameter || .058)) : 0;
    const coupling = rapid ? jet / rapidFlash(kind,s,0) : 1;
    const gain = this.hdr * k * (.25+.75*coupling) * (MUZZLE_GAIN[kind]??1);
    // Keep a burst's reflected light on the fork and the first armor
    // plate. A small gun should never wash out its whole vehicle.
    const pool = rapid ? Math.min(.85+s*2.4,.32+jet*5) : .85+s*2.4;
    // Match the posed barrel, including the pitch of artillery and banked
    // aircraft. Culled shooters fall back to the simulation's horizontal ray.
    const l = Math.hypot(dx, dz) || 1, h = this.hdr;
    const nx = direction?.x ?? dx / l, ny = direction?.y ?? 0, nz = direction?.z ?? dz / l;
    // A large bore vents enough powder for the luminous centre to sit
    // out in the jet. A point light inside the brake clips its entire face.
    if (rapid || sniper) flashLead=jet*.33;
    if (kind==='gauss') flashLead = (diameter || .058) * 2.25;
    if (pressure || smooth) flashLead = (diameter || .07) * 2.1;
    if (scatter) flashLead = (diameter || .04) * 2.8;
    // Centre the corona on the same luminous gas as the point light.
    // Keep the howitzer's raised cloud above the top of its muzzle brake.
    const compact = rapid && smallBore(diameter);
    const lx=x+nx*flashLead, ly=y+ny*flashLead, lz=z+nz*flashLead;
    if (compact || sniper || cool) this.spill(lx, ly, lz, Math.min(pool, jet*3.24),
      .052 + .045*coupling, cool ? RAMPS.ionSpill : sniper ? RAMPS.exhaust : RAMPS.blastSpill, gain * .42, 0);
    else this.spill(lx, ly, lz, pool, rapid ? .072 + .054*coupling : .14 + s*.08,
      RAMPS.blastSpill, gain * .48, kind==='ordnance' ? .08 : 0);
    this.lights.pulse(this.eye, lx, ly, lz,
      rapid ? pool*1.28 : 1.1+s*3.8, (rapid ? .058+.04*coupling : .085+s*.055) / (1+flashLead*.5), cool ? 0x80dfff : 0xffaf61, gain / (1 + flashLead));
    const flat = Math.hypot(nx, nz);
    const px = flat > 1e-5 ? -nz / flat : 0, pz = flat > 1e-5 ? nx / flat : 1;
    switch (kind) {
      case 'gatling': {
        // The posed rig already picked and rotated the firing tube.
        this.gunFlash(x, y, z, nx, nz, jet * (0.65 + 0.48 * k),
          3, false, h, 0.95, 0.048, RAMPS.ignition, ny, compact ? 0 : undefined);
        if (Math.random() < 0.38 * k * this.lod) {
          const sideV = R(-1.7, 1.7);
          this.add.emit(x, y, z, px * sideV + nx * 3, R(0.5, 1.8) + ny * 3, pz * sideV + nz * 3,
            R(0.16, 0.26), 0.044, 0.012, 0, 2.6, -11, 3, RAMPS.spark, h);
        }
        break;
      }
      case 'blast': case 'darts': {
        // One pressure front per barrel, never one flash per pellet.
        // Gas expands out past the shot cup while the dart sabot splits
        // in a much tighter V. Keep the crown dark behind both fans.
        const darts=kind==='darts', d=diameter || .028+s*.023;
        const reach=gasReach(.11+.72*s,.105+d*(darts?9.8:10.8));
        const color=darts ? RAMPS.needle : RAMPS.ignition;
        // Keep all three lobes together through the next replay frame.
        // A longer side jet on its own looks like fire from the idle gun.
        const life=darts?.051:.082;
        this.tongue(x,y,z,nx,ny,nz,reach,darts?6.5:2.48,life,color,h*(darts?.81:.74));
        for (const side of [-1,1]){
          const a=side*(darts?.169:.75), c=Math.cos(a), t=Math.sin(a);
          this.tongue(x,y,z,nx*c+px*t,ny*c,nz*c+pz*t,
            reach*(darts?R(.65,.86):R(.92,1.12)),darts?5:2.65,darts?.047:life,color,h*.65);
          const cross=side*reach*(darts?1.34:2.34), speed=reach*R(2.1,3.4);
          this.puff(x+nx*d*2,y+ny*d*2,z+nz*d*2,nx*speed+px*cross,
            ny*speed+.14,nz*speed+pz*cross,R(.42,.67),reach*.15,reach*.84,
            side*2.2,3,.38,2,RAMPS.smokeLight);
        }
        const length=reach*.31;
        this.add.emit(x+nx*length,y+ny*length,z+nz*length,nx*1.7,ny*1.7,nz*1.7,
          .072,reach*(darts?.33:.52),d*.84,0,0,0,10,color,h*.55);
        // Individual flecks of burning wadding tumble clear of the
        // pressure front and die off before the first pellet hits.
        const count=this.lodN(darts?4:6);
        for(let i=0;i<count;i++){
          const cross=R(-1,1)*reach*(darts?1.24:5.17), up=R(-1.1,2.1)*reach, speed=reach*R(6,12);
          this.add.emit(x+nx*length,y+ny*length,z+nz*length,nx*speed+px*cross-pz*ny*up,
            ny*speed+flat*up,nz*speed+pz*cross+px*ny*up,R(.093,.165),reach*.053,reach*.008,0,3,-6,3,
            darts?RAMPS.needle:RAMPS.spark,h*.82);
        }
        break;
      }
      case 'smoothbore': case 'concussion': case 'cannon': case 'ordnance': case 'he': {
        const heavy = kind === 'he';
        // On the Riot brake the front port sits about half a bore behind
        // the crown. Only the axial flame and the shell start on the lip.
        const inset = pressure ? .62*diameter : 0;
        const q = pressure ? gasReach(s*.78, diameter>0 ? .105+4.75*diameter : .47) :
          smooth || kind==='cannon' ? cannonJet(s,diameter,smooth) : s * (heavy ? 1.27 : 1.05);
        const light = h*(pressure ? .48 : kind==='cannon' ? .87 : 1);
        // Slow arcing shells spend longer beside the muzzle. Vent sideways
        // through the brake so the powder cloud doesn't overtake the round.
        const artillery = kind === 'ordnance';
        const axial = artillery ? Math.min(q, .54) : q;
        const plume = artillery ? .72 * axial / Math.max(.001, q) : Math.min(heavy ? .8 : 1.04, 1.12 / q);
        this.gunFlash(x, y, z, nx, nz, q, smooth ? 0 : 2, !smooth, light * .72,
          pressure ? .8 : plume, pressure ? .059 : .076, RAMPS.ignition, ny, axial, inset);
        const low = y - (this.surface?.height(x,z) ?? 0) < 2.6;
        if (low) this.pools.add(x + nx * q, z + nz * q, GROUND_SPILL_Y, q * 1.8, q * 3.6, 0.17, 0.42 * light, 0.18 * light, 0.06 * light);
        // Break the pressure wake into separate lateral sheets that settle
        // into the same moving air as the wreck plume and vehicle wash.
        if (low && q > 0.45) {
          for (const side of [-1, 1]) {
            this.wake.add(x + nx * q, 0.14, z + nz * q, this.time, -q * 0.86,
              q * (nx * 0.62 + px * side * 1.59), q * (nz * 0.62 + pz * side * 1.59), 1.27);
          }
        }
        // Keep the incandescent gas on the same axis as its port jet.
        // Scaling its radius and offset by the full blast had put a second
        // explosion over the barrel when seen from the front quarter.
        const vent = ventLength(q);
        if (!smooth) for (let sign = -1; sign <= 1; sign += 2) {
          const vx = px * sign - nx * BRAKE_CANT, vy = -ny * BRAKE_CANT, vz = pz * sign - nz * BRAKE_CANT;
          const port = vent * .32, flow = vent * 3.6;
          this.fire.emit(x - nx*inset + vx * port, y - ny*inset + vy * port, z - nz*inset + vz * port, vx * flow, .26 + vy * flow, vz * flow, .12,
            vent * .35, vent * .69, sign * 3, 5, 0, 1, RAMPS.exhaust, light * .52);
          const wash = q * 3.6;
          this.alpha.emit(x - nx*inset + vx * port, y - ny*inset + vy * port, z - nz*inset + vz * port, vx * wash + this.windX, .35 + vy * wash, vz * wash + this.windZ,
            R(.57, .82), vent * .39, q * 1.36, sign * 2.25, 5, .48, 2, RAMPS.powder);
        }
        // A hollow pressure front normal to the bore. Sample the rim in world space.
        const n = this.lodN(heavy ? 8 : 6), phase = R(0, 6.283);
        for (let i = 0; i < n; i++) {
          const a = phase + 6.283 * i / n, c = Math.cos(a), up = Math.sin(a);
          const rad = q * R(0.06, 0.17), speed = q * R(2.1, 3.4);
          const advance = axial * R(0.22, 0.79);
          const rx = px * c - pz * ny * up, ry = flat * up, rz = pz * c + px * ny * up;
          this.alpha.emit(x + nx * advance + rx * rad, y + ny * advance + ry * rad, z + nz * advance + rz * rad,
            nx * axial * 3.6 + rx * speed, ny * axial * 3.6 + ry * speed + 0.34, nz * axial * 3.6 + rz * speed,
            R(0.33, 0.56), q * 0.24, q * 1.04, c * 2, 5.2, 0.48, 1 + (i & 1), RAMPS.powder);
          if (i % 3 === 0) this.add.emit(x, y, z, nx * 7 + rx * 3, ny * 7 + ry * 2.3, nz * 7 + rz * 3,
            R(0.14, 0.28), q * 0.066, 0.012, 0, 3.8, -6, 3, RAMPS.spark, h);
        }
        break;
      }
      case 'gauss': {
        const d=diameter || .058, reach=jet;
        // The armature ionizes the gas at the exit, then a narrow fan
        // of blue-white metal peels away from the travelling sleeve.
        this.tongue(x,y,z,nx,ny,nz,reach,5.2,.061,RAMPS.railFlash,h*1.14);
        this.add.emit(x+nx*d,y+ny*d,z+nz*d,nx*2,ny*2,nz*2,.072,reach*.54,d,0,0,0,10,RAMPS.gauss,h*.73);
        this.add.emit(x+nx*d*3,y+ny*d*3,z+nz*d*3,nx*4,ny*4,nz*4,.088,reach,.0,0,1.2,0,9,RAMPS.gauss,h*.32);
        const n=this.lodN(12);
        for(let i=0;i<n;i++){
          const a=i*6.283/n, lateral=Math.cos(a)*R(.72,2.3), up=Math.sin(a)*R(.71,2.1);
          const v=R(5.2,11.6);
          this.add.emit(x+nx*d,y+ny*d,z+nz*d,nx*v+px*lateral-pz*ny*up,
            ny*v+flat*up,nz*v+pz*lateral+px*ny*up,R(.086,.17),
            Math.min(.061,d*1.09),.008,0,3,-2,3,i%4===0?RAMPS.molten:RAMPS.gauss,h*1.12);
        }
        this.puff(x+nx*d,y+ny*d,z+nz*d,nx*1.52,ny*1.52+.3,nz*1.52,.57,1.7*d,5.7*d,R(-1,1),1.6,.28,1,RAMPS.motorVapor);
        break;
      }
      case 'sniper': { // a long thin tongue, muzzle-brake side jets and a puff of dust
        const q=jet;
        this.gunFlash(x, y, z, nx, nz, q, 2, true, h, 1.6, .06, RAMPS.ignition, ny);
        this.puff(x+nx*q*.67,y+ny*q*.67,z+nz*q*.67,nx*1.5,.2+ny*1.5,nz*1.5,
          R(.6,1),q*.35,q*1.22,R(-1,1),2.5,0,1,RAMPS.smokeLight);
        break;
      }
      case 'grenade': {
        const q=gasReach(.11+.73*s,.19+2.95*(diameter || .064));
        this.tongue(x,y,z,nx,ny,nz,1.34*q,3.71,.052,RAMPS.ignition,h*.62);
        const gas=3.85*q;
        this.alpha.emit(x+nx*q*.23,y+ny*q*.23,z+nz*q*.23,
          nx*gas+this.windX,ny*gas+.24,nz*gas+this.windZ,.48,.51*q,2.2*q,R(-1,1),3.8,.55,2,RAMPS.powder);
        break;
      }
      case 'mortar': {
        const q=gasReach(s,diameter>0?.18+6.2*diameter:s);
        this.tongue(x, y, z, direction ? nx : nx * 0.48, direction ? ny : 0.88, direction ? nz : nz * 0.48, q * 1.8, 3.1, 0.094, RAMPS.flash, h);
        const n = this.lodN(4);
        for (let i = 0; i < n; i++) {
          const side = R(-1, 1);
          this.alpha.emit(x+nx*q*.19, y+ny*q*.19, z+nz*q*.19, nx+px*side, ny+R(.75,1.95), nz+pz*side, R(.43,.72),
            q*.34, q*1.24, side*2, 3, .24, 1+(i&1), RAMPS.smokeLight);
        }
        break;
      }
      case 'flak': { // a hot flash out of the brake, dark smoke
        const q=gasReach(.075+s*.59,.087+13*(diameter || .028));
        this.gunFlash(x, y, z, nx, nz, q, 2, true, h*.83, 1, .055, RAMPS.fire, ny);
        this.puff(x+nx*q*.34,y+ny*q*.34,z+nz*q*.34,nx*1.2,.5+ny*1.2,nz*1.2,
          R(.7,1.2), q*.41,q*1.29,R(-1,1),2,0,1,RAMPS.smoke);
        break;
      }
      case 'ac': {
        this.gunFlash(x, y, z, nx, nz, jet, 2, true, h * .63, 1.05, .031+.013*coupling, RAMPS.ignition, ny, compact ? 0 : jet);
        break;
      }
      case 'gun': {
        if (!diameter) { this.muzzle(x, y, z, dx, dz, s, direction); break; }
        this.gunFlash(x,y,z,nx,nz,jet,3,false,h*.73,1.27,.039,RAMPS.ignition,ny,compact ? 0 : jet);
        break;
      }
      default: this.muzzle(x, y, z, dx, dz, s, direction); break;
    }
  }

  /** Cold launch. A brief puff of ejector gas escapes at the mouth.
   * Exhaust and light are attached to the nozzle after full separation. */
  launch(x: number, y: number, z: number, dx: number, dz: number, diameter: number, kind: 'standard' | 'split' | 'heavy', load:number, dy = 0): void {
    // Cold gas only. The leading puff travels with the case while its
    // lower-pressure collar lingers at the cell and peels away on the wind.
    const d = Math.max(.024,diameter), pressure=gasScale(load,kind==='heavy' ? 1.85 : .6);
    if(kind==='split'){
      // These closely spaced cells vent at the lip. Leave a gap
      // between the two jets so the departing nose stays visible.
      const r=d*pressure, flat=Math.hypot(dx,dz);
      const px=flat>1e-5 ? -dz/flat : 0, pz=flat>1e-5 ? dx/flat : 1;
      for(const side of [-1,1]){
        const port=side*d*.51, v=side*r*6;
        this.alpha.emit(x+px*port,y,z+pz*port,dx*r*17+px*v+this.windX*.4,dy*r*17+.09,dz*r*17+pz*v+this.windZ*.4,
          .173,r*1.28,r*3.42,side*2.1,1.37,.15,side>0?1:2,RAMPS.exhaustSmoke);
      }
      return;
    }
    const size = (.027 + d)*pressure, speed = Math.min(4.6, .51 + size*19);
    this.alpha.emit(x, y, z, dx*speed + this.windX*.26, dy*speed + .11, dz*speed + this.windZ*.26,
      kind === 'heavy' ? .34 : .23, size*1.58, size*5.1, .84, .58, .05, 1, RAMPS.ejector);
    this.alpha.emit(x, y, z, dx*speed*.23 + this.windX, dy*speed*.23 + .095, dz*speed*.23 + this.windZ,
      .33, size*1.63, size*5.76, -.73, .94, .06, 2, RAMPS.exhaustSmoke);
    // The two lips shed cold vapour sideways as the seal breaks. No
    // point light or burning particles until the motor is clear.
    if (this.lod>.65) for (let side=-1;side<=1;side+=2) {
      const v=side*speed*.62;
      this.alpha.emit(x-dz*d*.42*side,y,z+dx*d*.42*side,dx*speed*.4-dz*v,dy*speed*.4+.19,dz*speed*.4+dx*v,
        .184,size*1.13,size*3.63,side*2.8,1.37,.28,side>0?1:2,RAMPS.ejector);
    }
  }

  /** a soft dark spot on the ground under an airborne round, for one frame (dt) */
  shadow(x: number, z: number, r: number, a: number, dt: number): void {
    _shadowRamp[3] = _shadowRamp[7] = _shadowRamp[11] = a;
    this.alpha.emit(x, (this.surface?.height(x,z)??0)+.05, z, 0, 0, 0, dt * 1.5, r, r, 0, 0, 0, 0, _shadowRamp);
  }

  /** the blast's damage radius on the ground: a ring that snaps out to exactly `r` and fades (subtle for small
   *  splash, clear for big blasts); y > 0: an air burst, the ring drawn at that height */
  aoeRing(x: number, y: number, z: number, r: number, cool = false): void {
    if (r < 0.6) return;
    const k = clamp(0.1 + (r - 0.6) * 0.1, 0.1, 0.3) * this.hdr;
    const life = 0.55 + Math.min(0.6, r * 0.15);
    if (cool) this.aoe.add(x, z, y + 0.06, r * 0.55, r, life, 0.55 * k, 0.8 * k, 1.1 * k);
    else this.aoe.add(x, z, y + 0.06, r * 0.55, r, life, 1.2 * k, 0.62 * k, 0.24 * k);
  }

  /** a rotary gun's barrels glowing with heat (k 0..1); call once per frame per gun */
  heatGlow(x: number, y: number, z: number, s: number, k: number): void {
    this.add.emit(x, y, z, 0, 0, 0, 0.05, s * (0.25 + 0.45 * k), s * (0.25 + 0.45 * k), 0, 0, 0, 0, RAMPS.heat, this.hdr * k);
  }

  /* --------------------------------------------------------------------------- weapon signatures (impacts) */

  /** A tank round spends its work inside the plate. A short axial jet
   * and two sheets of metal leave the puncture visible as the flash dies. */
  piercePlate(x:number,y:number,z:number,dx:number,dz:number,dy:number,s:number):void {
    const flat=Math.hypot(dx,dz), nx=flat>1e-5 ? dx/flat : 1, nz=flat>1e-5 ? dz/flat : 0;
    const ay=clamp(dy,-1,1), planar=Math.sqrt(1-ay*ay), ax=nx*planar, az=nz*planar;
    const h=this.hdr/(1+.32*this.heat.at(x,z)), k=Math.sqrt(s);
    this.heat.add(x,z,.28+.22*s);
    this.add.emit(x,y,z,0,0,0,.045+.03*k,.24+1.69*s,.14*k,0,0,0,10,RAMPS.ignition,h*1.28);
    this.spill(x,y,z,.49+2.12*s,.115*k,RAMPS.blastSpill,.63*h);
    this.tongue(x,y,z,ax,ay,az,.14+.33*s,8,.053*k,RAMPS.jet,h);
    const n=this.lodN(6+6*s);
    for(let i=0;i<n;i++){
      // Both tangents are orthogonal to the incoming axis, including
      // steep plunging fire. Every chip has an outward velocity.
      const side=i&1 ? -1 : 1, edge=side*R(2.8,8.1)*k, peel=R(1.8,5.4)*k, rise=R(-1.4,5.3)*k;
      const flatSpeed=-peel*planar-rise*ay;
      const vx=nx*flatSpeed-nz*edge, vy=rise*planar-peel*ay, vz=nz*flatSpeed+nx*edge;
      if(i<2)this.tongue(x,y,z,-.35*ax-.89*nz*side-.29*nx*ay,.29*planar-.35*ay,
        -.35*az+.89*nx*side-.29*nz*ay,.24+.42*s,6,.064*k,RAMPS.needle,h*.87);
      this.add.emit(x,y,z,vx,vy,vz,R(.14,.36)*k,.085*k,.01,0,2.7,-10,3,i%3 ? RAMPS.spark : RAMPS.molten,h);
      if(i===0 && this.lod>.65)this.debris.add(x,y,z,vx*.54,vy*.54,vz*.54,.055*k,.26,.69);
    }
    this.alpha.emit(x,y,z,-ax*.54+this.windX,.49-ay*.54,-az*.54+this.windZ,
      .4*k,.12*k,.63*s,R(-1,1),1.6,.44,1,RAMPS.powder);
  }

  /** armour-piercing hit: a white-hot flash, a cone of sparks punching on through the hull along (dx, dz) and spall
   *  thrown back out of the entry hole */
  apHit(x: number, y: number, z: number, dx: number, dz: number, s: number, ramp: Ramp = RAMPS.spark): void {
    const l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l, h = this.hdr;
    // Thin rounds chip the entry face. Only full-size AP and rail
    // penetrators get a penetrating jet and a broad spill of light.
    if (s < .4) { this.impact(x, y, z, s * .65, true, nx, nz); return; }
    const spread = Math.min(1.45, Math.sqrt(s));
    this.add.emit(x, y, z, 0, 0, 0, .06 + .057 * spread, .24 + s * 1.55, .19 * spread, 0, 0, 0, 10, RAMPS.ignition, h * 1.2);
    const rail = ramp === RAMPS.gauss;
    this.spill(x, y, z, .69 + 3.1 * s, .22 * spread, rail ? RAMPS.ionSpill : RAMPS.blastSpill, h * 0.69);
    this.tongue(x, y, z, nx, 0, nz, (rail ? 2.1 : 1.35) * (0.46 + s), 10, 0.075, rail ? RAMPS.railFlash : RAMPS.jet, h);
    // Faster splinters follow the bore, cooler fragments peel off at the rim.
    const n = this.lodN(4 + Math.round(s * 6));
    for (let i = 0; i < n; i++) {
      const a = R(-1, 1) * (rail ? 0.145 : 0.42), sp = (rail ? 17 : 12) * R(0.65, 1) * spread / (1 + Math.abs(a)), c = Math.cos(a), sn = Math.sin(a);
      this.add.emit(x, y, z, (nx * c - nz * sn) * sp, R(0, 2.5), (nz * c + nx * sn) * sp, R(0.12, 0.3), 0.06 + s * 0.05, 0.015, 0, 2.5, -8, 3, ramp, h);
    }
    // A heavy penetrator peels an incandescent scab from the entry
    // face. It cools in place while fragments fan back towards the gun.
    if (s > 1.2) this.add.emit(x, y, z, -nx * .24, -.12, -nz * .24,
      .2 + .1 * s, s * .54, .09, 0, 1.8, 0, 0, RAMPS.heat, h);
    const nb = this.lodN(3);
    for (let i = 0; i < nb; i++) this.add.emit(x, y, z, -nx * R(1, 3) + R(-1.5, 1.5), R(1, 3), -nz * R(1, 3) + R(-1.5, 1.5), R(0.3, 0.6), 0.06, 0.02, 0, 1, -12, 3, RAMPS.molten, h);
    if (s > 0.55 && this.lod > 0.65) this.debris.add(x, y, z, -nx * 2.7, 3.2, -nz * 2.7, 0.066 * s, 0.25, 0.88);
    this.puff(x, y, z, -nx * 0.4, 0.4, -nz * 0.4, R(0.4, 0.8), 0.15 + s * 0.2, 0.4 + s * 0.6, R(-1, 1), 2, 0, 1, RAMPS.smokeLight);
  }

  /** flechette darts zipping through a hull: thin bright needles continuing on and a glint */
  dartHit(x: number, y: number, z: number, dx: number, dz: number, blast = 1): void {
    const l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l, h = this.hdr;
    this.add.emit(x, y, z, 0, 0, 0, 0.07, 0.3 * blast, 0.1, 0, 0, 0, 3, RAMPS.needle, h);
    this.tongue(x, y, z, nx, 0, nz, 0.68 * blast, 13, 0.07, RAMPS.needle, h * 0.75);
    for (let i = 0; i < this.lodN(2); i++) this.add.emit(x, y, z, nx * R(7, 11) + R(-1, 1), R(-0.3, 1), nz * R(7, 11) + R(-1, 1), R(0.08, 0.16), 0.05, 0.02, 0, 1, -4, 3, RAMPS.needle, h);
    if (Math.random() < 0.5) this.add.emit(x, y, z, R(-2, 2), R(1, 3), R(-2, 2), R(0.15, 0.3), 0.05, 0.02, 0, 1.5, -12, 3, RAMPS.spark, h);
  }

  /** Buckshot flattens on the near plate. Cast the fragments back
   *  against the incoming stream so they clear the victim's silhouette. */
  pelletHit(x: number, y: number, z: number, blast: number, dx: number, dz: number): void {
    const h = this.hdr;
    x -= .04 * dx;
    z -= .04 * dz;
    this.add.emit(x, y, z, 0, 0, 0, .082, .25 * blast, .06, 0, 0, 0, 0, RAMPS.flash, h);
    for (let i=0, n=this.lodN(2); i<n; i++) {
      const back = R(1.2, 3.6), side = (i ? -1 : 1) * R(.8, 3);
      this.add.emit(x, y, z, -dx*back-dz*side, R(.7,2.8), -dz*back+dx*side,
        R(.16,.26), .072, .019, 0, 1.5, -12, 3, RAMPS.spark, h);
    }
  }

  /** laser / heat ray: a glowing molten spot, dripping slag and a curl of smoke (hot 0.5..2.5 scales it) */
  burnHit(x: number, y: number, z: number, s: number, hot = 1): void {
    const h = this.hdr / (1 + this.heat.at(x, z) * 0.07);
    // The pool cools longer than the beam strike, leaving a cherry-red weld.
    if (hot >= 1) this.add.emit(x, y, z, 0, -0.13, 0, 0.34, 0.22 + s * 0.45, 0.06, 0, 1, 0, 0, RAMPS.heat, h);
    this.add.emit(x, y, z, 0, 0, 0, 0.14, 0.25 + s * 0.6 * hot, 0.15, 0, 0, 0, 0, RAMPS.molten, h * Math.min(1.6, hot));
    if (Math.random() < 0.4 + 0.2 * hot) this.add.emit(x, y, z, R(-0.8, 0.8), R(0, 1.2), R(-0.8, 0.8), R(0.3, 0.6), 0.06, 0.02, 0, 0.5, -9, 3, RAMPS.molten, h);
    if (Math.random() < 0.25 + 0.15 * hot) this.puff(x, y + 0.05, z, R(-0.1, 0.1), R(0.6, 1.1), R(-0.1, 0.1), R(0.7, 1.2), 0.08 + s * 0.1, 0.3 + s * 0.4, R(-1, 1), 1, 0, 1, RAMPS.smoke);
  }

  /** electric hit: a blue flare and a few crawling arcs */
  empHit(x: number, y: number, z: number, s: number): void {
    this.add.emit(x, y, z, 0, 0, 0, 0.16, 0.4 + s * 0.6, 0.2, 0, 0, 0, 0, RAMPS.emp, this.hdr);
    const k = this.hdr;
    this.rings.add(x, z, y - (this.surface?.height(x,z)??0) + .02, .035, 0.38 + s * 0.8, 0.19, 0.16 * k, 0.47 * k, 0.9 * k);
    const n = this.lodN(2);
    for (let i = 0; i < n; i++) this.arcs(x, y, z, 0.2 + s * 0.3, 0.2 + s * 0.3);
  }

  /** slowing hit: icy flare and a burst of frost mist */
  frostHit(x: number, y: number, z: number, s: number): void {
    const h = this.hdr;
    this.add.emit(x, y, z, 0, 0, 0, 0.14, 0.3 + s * 0.5, 0.15, 0, 0, 0, 0, RAMPS.frost, h);
    const n = this.lodN(3);
    for (let i = 0; i < n; i++) {
      const a = i * 2.094 + R(-0.12, 0.12);
      this.tongue(x, y, z, Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8, R(0.2, 0.6) * (0.55 + s), 7, 0.16, RAMPS.frost, h * 0.72);
    }
    for (let i = 0; i < n; i++) this.alpha.emit(x + R(-0.15, 0.15), y, z + R(-0.15, 0.15), R(-0.5, 0.5), R(-0.2, 0.3), R(-0.5, 0.5), R(0.5, 0.9), 0.15, 0.45, R(-1, 1), 2, -0.5, 1 + (i & 1), RAMPS.frostMist);
    if (Math.random() < 0.6) this.add.emit(x, y, z, R(-1.5, 1.5), R(0.3, 1.5), R(-1.5, 1.5), R(0.25, 0.5), 0.05, 0.02, 0, 1.5, -3, 3, RAMPS.frost, h);
  }

  /** disarming hit: an amber glitch flash and sputtering sparks */
  jamHit(x: number, y: number, z: number, s: number): void {
    const h = this.hdr;
    this.add.emit(x, y, z, 0, 0, 0, 0.18, 0.35 + s * 0.6, 0.6 + s * 0.6, 0, 0, 0, 0, RAMPS.jam, h);
    this.tongue(x, y, z, 1, 0, 0, 0.2 + s * 0.6, 12, 0.1, RAMPS.jam, h * 0.6);
    this.tongue(x, y + 0.05, z, -1, 0, 0, 0.2 + s * 0.6, 12, 0.14, RAMPS.jam, h * 0.6);
    const n = this.lodN(3);
    for (let i = 0; i < n; i++) this.add.emit(x, y, z, R(-2, 2), R(0.5, 3), R(-2, 2), R(0.25, 0.5), 0.06, 0.02, 0, 1.5, -10, 3, RAMPS.jam, h);
  }

  /** Incandescent metal streams off the facing plate. A smaller, faster
   * spray carries on through the far side once the jet breaks through. */
  plasmaPierce(p:THREE.Vector3,axis:THREE.Vector3,power:number,exit=false):void {
    const k=power*(exit?.64:1), h=k*this.hdr;
    const sign=exit?1:-1;
    const x=p.x+sign*.038*axis.x, y=p.y+sign*.038*axis.y, z=p.z+sign*.038*axis.z;
    this.add.emit(x,y,z,0,0,0,.132,.52*k,.12*k,0,0,0,0,RAMPS.ignition,h*1.2);
    this.add.emit(x,y,z,0,0,0,.098,.96*k,.18*k,0,0,0,9,RAMPS.plasma,h*.72);
    if(!exit)this.lights.pulse(this.eye,x,y+.09,z,1.33*k,.174,0xff873d,h*.81);
    const count=this.lodN((exit?5:10)*k);
    for(let i=0;i<count;i++){
      const speed=sign*(exit?R(2.6,8.8):R(.45,3.26)), spread=R(-2.65,2.65);
      this.add.emit(x,y,z,axis.x*speed-axis.z*spread,axis.y*speed+R(-1.08,4.26),
        axis.z*speed+axis.x*spread,R(.14,.45),R(.028,.054)*k,.012,0,1.38,-12,3,
        i%3?RAMPS.molten:RAMPS.spark,h*1.32);
    }
    if(this.lod>.4 && !exit)this.alpha.emit(x,y,z,this.windX-.41*axis.x,1.17,
      this.windZ-.41*axis.z,.68,.147*k,.73*k,R(-.82,.82),1.23,.35,2,RAMPS.blastSmoke);
  }

  /** plasma splash: violet flare and molten droplets */
  plasmaHit(x: number, y: number, z: number, s: number): void {
    const h = this.hdr;
    this.add.emit(x, y, z, 0, 0, 0, 0.14, 0.35 + s * 0.8, 0.2, 0, 0, 0, 0, RAMPS.plasma, h);
    this.fire.emit(x, y, z, this.windX, 0.82, this.windZ, 0.38, 0.26 + 0.32 * s, 0.38 + s * 0.7, 1.2, 1.8, 0, 2, RAMPS.plasma, h);
    const n = this.lodN(3);
    for (let i = 0; i < n; i++) this.add.emit(x, y, z, R(-2, 2), R(0.5, 2.5), R(-2, 2), R(0.2, 0.4), 0.07, 0.02, 0, 1.5, -10, 3, RAMPS.plasma, h);
  }

  /** Short discharge from the two electrode shoes, or a hot line
   * of cut metal. Confine the light to the working edge of the tool. */
  hotContact(x:number,y:number,z:number,angle:number,size:number,electric:boolean):void {
    const scale = Math.min(1.3, .69+size*.44);
    const dx=Math.cos(angle), dz=Math.sin(angle);
    const heat=this.hdr / (1+.09*this.heat.at(x,z));
    if(electric && this.bolts.length<370){
      const hue=_col.set('#82b4ff');
      for(const side of [-1,1]){
        const along=side*R(.065,.175)*scale,reach=R(.05,.127);
        this.lightning(x-dx*reach-dz*side*.036,y+.05,z-dz*reach+dx*side*.036,
          x-dz*along,y+R(-.046,.12),z+dx*along,hue,.01*scale,.071,.085);
      }
    }
    // The white arc sits at the physical contact. Its reflection and
    // the slower molten fringe sit a short distance back on the tool
    // side of the plate, so the striker cannot bury both in the target.
    const bx=x-dx*.074*scale, by=y+.048*scale, bz=z-dz*.074*scale;
    this.add.emit(x-dx*.023,y+.014,z-dz*.023,0,0,0,.072,.23*scale,.043,0,0,0,0,RAMPS.flash,heat*2.35);
    this.add.emit(bx,by,bz,-dx*.24,.35,-dz*.24,.119,.43*scale,.083,0,0,0,0,
      electric?RAMPS.emp:RAMPS.molten,heat*1.62);
    this.lights.pulse(this.eye,bx,by+.098,bz,.97*scale,.12,electric?0x669bff:0xff711e,.52*heat);
    const n=this.lodN(electric ? 3 : 8);
    for(let i=0;i<n;i++){
      const tangent=(i%2?1:-1)*R(.5,3.1), back=R(.21,1.8);
      this.add.emit(x,y,z,-dx*back-dz*tangent,R(-.25,2.4),-dz*back+dx*tangent,
        R(.065,electric?.144:.291),.033*scale,.005,0,1.8,-13,3,electric?RAMPS.bolt:RAMPS.molten,heat*.91);
    }
  }

  /** A punch digs into metal and throws swarf across the chisel.
   * The low pulse of displaced dust travels both ways along the plate. */
  strike(x:number, y:number, z:number, angle:number, size:number, hammer:boolean, steel=true):void {
    const scale = (hammer ? 1.12 : 1) * Math.min(1.55, .53 + size * .75);
    const h = this.hdr / (1 + this.heat.at(x,z) * .08);
    const nx = Math.cos(angle), nz = Math.sin(angle);
    if(steel){
      // The chisel itself hides the centre. Put a short incandescent
      // edge just outside the plate and let the softer reflection reach
      // the shoulder of the head while it starts to run back.
      const bx=x-nx*.079*scale, by=y+(hammer?.108:.06)*scale, bz=z-nz*.079*scale;
      this.add.emit(x-nx*.027,y+.022,z-nz*.027,0,0,0,.077,.36*scale,.055,0,0,0,0,RAMPS.flash,h*2.2);
      this.add.emit(bx,by,bz,-nx*.28,.37,-nz*.28,.112,(hammer?.58:.51)*scale,.115,0,0,0,0,RAMPS.ignition,h*1.26);
      this.lights.pulse(this.eye,bx,by+.09,bz,1.36*scale,.115,0xffaa63,.79*h);
    }else if (hammer){
      // The hammer's shock travels through the ground between a
      // walker's feet. There is no hot metal in the empty gap.
      this.rings.add(x,z,.035,.09,.94*scale,.23,.21*h,.18*h,.14*h);
    }
    const chips = steel ? this.lodN(5+7*scale) : 0;
    for (let i=0; i<chips; i++) {
      const along = (i&1 ? -1 : 1) * R(2.3,6.4) * scale;
      const back = R(.65,3.1) * scale;
      const vx = -nx*back - nz*along, vz = -nz*back + nx*along;
      const up = R(.9,4.1)*scale;
      this.add.emit(x,y,z,vx,up,vz,R(.115,.24),.058*scale,.007,0,2.4,-17,3,i%3 ? RAMPS.spark : RAMPS.molten,h*1.2);
      if (this.lod > .57 && i < 2) this.debris.add(x,y,z,vx*.65,up,vz*.65,.029*scale,.17,.32);
    }
    const n=this.lodN(2+4*scale);
    for(let i=0; i<n; i++){
      const along = R(1.2,4)*scale*(i&1 ? -1:1);
      const back = R(0,.7);
      this.puff(x,(this.surface?.height(x,z)??0)+.045,z,-nx*back-nz*along,R(.12,.62),-nz*back+nx*along,
        R(.33,.74),.11*scale,R(.32,.82)*scale,R(-1,1),2.6,0,1+(i&1),this.dust);
    }
  }

  /** A saw throws a sheet of filings along its tangent. The Crab's
   * auger and closing jaws force chips out on both sides of the cut. */
  grind(x: number, y: number, z: number, s: number, direction:number, angle:number, head?:'claw'|'drill',
        wrist?:object, target?:number, time=this.time): void {
    const h = this.hdr/(1+this.heat.at(x,z)*.09), scale=Math.min(1.25,.49+.76*s);
    const n = this.lodN(4 + Math.round(s * 4));
    const tangent = direction + Math.sin(this.time * 9) * 0.19;
    const dx=Math.cos(angle),dz=Math.sin(angle);
    // The screw bites once, then cuts continuously. Allow a frame of
    // pose variation around the .15 s cadence, but not a missed strike.
    // Use replay time so changing playback speed cannot restart the cut.
    let cutting=false;
    if(head==='drill' && wrist && target!==undefined){
      const cuts=this.drillCuts??=new WeakMap();
      const last=cuts.get(wrist);
      if(last){
        cutting=last.target===target && time>=last.time && time-last.time<.225;
        last.target=target;
        last.time=time;
      }else cuts.set(wrist,{target,time});
    }
    if(head){
      const claw=head==='claw';
      for(let i=0;i<n;i++){
        // A fast pair clears the lip of the glacis. Shorter curls fall
        // back along the screw or peel away from the closing dies.
        const side=(i&1 ? -1 : 1)*scale*(i<2 ? R(3.8,5.5) : R(3.2,7.6));
        const up=scale*(i<2 ? R(6.4,7.9) : R(2.8,5.6));
        const back=scale*(i<2 ? R(5.6,7.2) : claw ? R(.5,1.7) : R(1.3,3.4));
        this.add.emit(x,y,z,-dx*back-dz*side,up,-dz*back+dx*side,
          R(.115,claw?.25:.19),scale*(claw?.074:.059),.009,0,3.7,-21,3,i%3 ? RAMPS.spark : RAMPS.molten,h*1.26);
      }
      // Incandescent fines follow the first pair up the face of the
      // tool. Drag stops this glint before it can clear the spindle.
      const v=(claw ? 6.4 : 5.65)*scale;
      this.add.emit(x-dx*.106,y+.11,z-dz*.106,-dx*v,v,-dz*v,.09,
        (cutting?.24:.44)*scale,cutting?.074:.14,0,23,-14,9,RAMPS.molten,h*(cutting?.46:.94));
    }else for (let i = 0; i < n; i++) {
      const a = tangent + R(-0.16, 0.16), v = R(2, 6.7)*scale, back=R(.65,2.2);
      this.add.emit(x, y, z, Math.cos(a) * v-dx*back, R(1.3, 4.7)*scale, Math.sin(a) * v-dz*back,
        R(.13,.32), .059*scale, .009, 0, 1.8, -16, 3, i & 1 ? RAMPS.spark : RAMPS.molten, h);
    }
    // Keep a small orange contact between chip showers instead of a
    // white strobe over the rotating flutes. Reuse the first bite's sprite.
    if(cutting)this.add.emit(x-dx*.064,y+.069,z-dz*.064,0,.22,0,.216,.22*scale,.115*scale,0,0,0,0,RAMPS.molten,h*.64);
    else this.add.emit(x-dx*.064,y+.069,z-dz*.064,0,.22,0,.077,.415*scale,.074,0,0,0,0,RAMPS.flash,h*1.73);
    // Reflect the flash off the upper lands of the bit even when the
    // contact itself is hidden behind the shoe or the turret cheeks.
    if(head)this.lights.pulse(this.eye,x-dx*.21,y+.243,z-dz*.21,1.04*scale,cutting?.205:.137,0xff933f,(cutting?.39:.75)*h);
    else this.lights.pulse(this.eye,x-dx*.11,y+.113,z-dz*.11,.73*scale,.085,0xff9a4c,.35*h);
    if(head==='claw')this.add.emit(x-dx*.064,y+.043,z-dz*.064,0,.3,0,.136,.44*scale,.067,0,0,0,0,RAMPS.jam,h);
  }

  /** blunt impact / knockback: dust shoved out along the ground and a pale shock ring */
  shockwave(x: number, z: number, r: number): void {
    const n = this.lodN(Math.min(14, 5 + r * 3));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + Math.random() * 0.5, sp = r * R(4, 7);
      const px=x+Math.cos(a)*r*.32, pz=z+Math.sin(a)*r*.32;
      this.alpha.emit(px, (this.surface?.height(px,pz)??0)+.08, pz, Math.cos(a) * sp,
        R(0.15, 0.56), Math.sin(a) * sp, R(0.36, 0.6), r * 0.22, r * 0.84, R(-1, 1), 4, 0, 1 + (i & 1), this.dust);
    }
    this.rings.add(x, z, 0.08, r * 0.3, r * 1.95, 0.29, 0.29 * this.hdr, 0.26 * this.hdr, 0.21 * this.hdr);
  }

  /** The pressure front lifts loose grains at the perimeter before
   * the denser pieces of earth from the centre can catch it. */
  private groundSurge(x:number,z:number,r:number,phase:number,count:number) {
    const snow=this.biome==='steppe', dry=this.biome==='basin', deck=this.biome==='bastion';
    const loose=this.surface?.loose(x,z)??0;
    const spread=dry ? 1.13 : snow ? .68+.49*loose : deck ? .42 : 1-.47*loose;
    const life=dry ? 1.41 : snow ? .86 : deck ? .39 : 1-.52*loose;
    const tint=spoil[this.biome].fines;
    for(let i=0;i<count;i++) {
      const a=phase+i*6.283/count+R(-.23,.23), dx=Math.cos(a), dz=Math.sin(a);
      const start=r*R(.41,.68), speed=r*R(3.7,5.8);
      const px=x+dx*start, pz=z+dz*start;
      const w=spread*r*R(.74,1.37);
      this.alpha.emit(px,(this.surface?.height(px,pz)??0)+.09,pz,
        dx*speed+this.windX,R(.31,.85)*spread,dz*speed+this.windZ,
        life*R(.72,1.19),w*.21,w,R(-1.8,1.8),3.56,-.23,1+(i&1),tint);
    }
  }

  /** Excavation by a shell that burst in the bed. A handful of
   * coherent jets carry the coarse fragments beyond the fireball.
   * Fines peel off more slowly and drift downwind on the return. */
  dirtGeyser(x: number, z: number, r: number): void {
    const map=this.biome, palette=spoil[map];
    const snow=map==='steppe', dry=map==='basin', deck=map==='bastion';
    const loose=this.surface?.loose(x,z)??0;
    const wet=map==='plains' ? loose : 0;
    const drag=snow ? 1.61 : dry ? 1.04 : .45;
    const size=snow ? .64+.55*loose : deck ? .44 : 1;
    const phase=R(0,6.283), fans=this.lodN(Math.min(7,3+r*1.4));
    for(let i=0;i<fans;i++) {
      const a=phase+i*6.283/fans+R(-.24,.24), dx=Math.cos(a), dz=Math.sin(a);
      const rise=Math.sqrt(r)*R(2.97,5.36)*(deck ? .57 : 1-.18*wet);
      const speed=r*R(3.45,5.41)*(deck ? .66 : 1-.18*wet);
      const lip=r*R(.29,.52), px=x+dx*lip, pz=z+dz*lip;
      const y=(this.surface?.height(px,pz)??0)+.06;
      const width=r*size;
      for(let j=0;j<3;j++) {
        const d=a+R(-.13,.13), k=.72+j*.26, w=width*(.247-j*.078);
        this.alpha.emit(px,y,pz,Math.cos(d)*speed*k,rise*k,Math.sin(d)*speed*k,
          R(.39,.76),w*.28,w,R(-1,1),drag,-11.8,12,palette.spray);
      }
      // Dry powder hangs in the air. Wet spoil falls as a cohesive
      // mass. A fractured concrete deck leaves just a thin grey mist.
      this.alpha.emit(px,y,pz,dx*speed*.81+this.windX,rise*.47,dz*speed*.81+this.windZ,
        R(.81,1.31)*(dry?1.45:deck?.58:1-.38*wet),width*.21,width*1.26,
        R(-1.4,1.4),2.13,-.66,1+(i&1),palette.fines);
      // Fewer chips break free from a slab. They bounce for longer.
      if (deck && (i&1)) continue;
      const chip=R(.049,.10)*(.72+r*.28)*(1+.42*wet);
      this.debris.add(px,y,pz,dx*speed*.77,rise*1.13,dz*speed*.77,chip,
        deck ? .13 : palette.clod,0,false,!deck);
    }
  }

  /** small high-explosive pop (autocannon round, grenade, an AP shell's bursting charge, bomblet): flash, a fist of
   *  flame, sparks and a puff; no smoke column or debris */
  pop(x: number, y: number, z: number, r: number, ramp: Ramp = RAMPS.fire, scorch = true): void {
    if (y===0) y=this.surface?.height(x,z)??0;
    r = clamp(r, 0.1, 2);
    // Small explosive tips burn out quickly. Keep grenades and the
    // bursting charges of large AP shells visible for the full roll.
    const life = Math.min(1, .28 + r * 1.48);
    const h = this.hdr, kq = 1 / (1 + this.heat.at(x, z) * 0.3);
    this.heat.add(x, z, 0.35);
    this.add.emit(x, y + 0.1, z, 0, 0, 0, 0.095 * life, r * 2.2, r * 0.88, 0, 0, 0, 10, RAMPS.ignition, h * kq);
    const fr = ramp === RAMPS.fire ? RAMPS.fireball : ramp;
    const nf = this.lodN((2 + r * 2) * life);
    const marked = scorch && y - (this.surface?.height(x,z)??0) < .2;
    if (marked) this.pools.add(x, z, GROUND_SPILL_Y, r * 0.8, r * 2.4, 0.22, 0.75 * h * kq, 0.28 * h * kq, 0.06 * h * kq);
    for (let i = 0; i < nf; i++) {
      const a = Math.random() * 6.283, sp = r * R(0.8, 2);
      this.fire.emit(x + Math.cos(a) * r * 0.2, y + 0.1 + r * 0.25, z + Math.sin(a) * r * 0.2, Math.cos(a) * sp, R(0.5, 1.5) * (0.6 + r), Math.sin(a) * sp, R(0.27, 0.51) * life, r * R(0.36, 0.54), r * R(1.05, 1.46), R(-1, 1), 4, 0, 1 + (i & 1), fr, h * (0.6 + 0.4 * kq));
    }
    const nk = this.lodN((4 + r * 6) * life);
    for (let i = 0; i < nk; i++) { const a = Math.random() * 6.283, sp = R(3, 8) * life; this.add.emit(x, y + 0.1, z, Math.cos(a) * sp, R(1.5, 5.5), Math.sin(a) * sp, R(0.22, 0.5) * life, 0.05 + r * 0.04, 0.02, 0, 1.0, -10, 3, RAMPS.spark, h); }
    this.puff(x, y + 0.15 + r * 0.2, z, R(-0.2, 0.2) + this.windX, R(0.4, 0.9), R(-0.2, 0.2) + this.windZ, R(1.2, 2.0) * life, r * 0.7, r * 2.0, R(-0.4, 0.4), 1.2, 0, 1, RAMPS.blastSmoke);
    if (ramp === RAMPS.fire && r > 0.4 && Math.random() < r) this.firebrands(x, y + 0.1, z, 1 + Math.round(r), r * 0.6);
    if (marked) {
      this.addScorch(x,z,r*.8);
      if(ramp===RAMPS.fire && r>.19 && y-(this.surface?.height(x,z)??0)<.03)
        this.groundSurge(x,z,r,R(0,6.283),this.lodN(2+2*r));
    }
    this.trauma = Math.min(1, this.trauma + 0.01 + r * 0.03);
  }

  /** Flak airburst at an aircraft's altitude (r: the shell's splash radius; heavy: heavy flak, a bigger burst): a white
   *  flash with a brief orange core, a ball of dark-grey / black smoke that hangs ~1 s and drifts with the breeze, and
   *  shrapnel streaks flung out in every direction. All from the shared particle pools; nothing reaches the ground (no
   *  scorch, ring or dust). */
  flakBurst(x: number, y: number, z: number, r: number, heavy = false): void {
    const k = clamp(r, 0.8, 3) * (heavy ? 1.3 : 1) * 0.5, h = this.hdr, kq = 1 / (1 + this.heat.at(x, z) * 0.35);
    this.heat.add(x, z, heavy ? 0.6 : 0.4);
    // A very short casing flash inside the first tongues of flame.
    // Keep the outer scatter faint so the aircraft and first fragments
    // remain visible even when a battery fires several shells together.
    this.add.emit(x,y,z,0,0,0,.064,1.05*k,.45*k,0,0,0,10,RAMPS.flash,h*1.14*kq);
    this.add.emit(x,y,z,0,0,0,.134,1.68*k,2.16*k,0,0,0,9,RAMPS.fire,h*.21*kq);
    const nf = this.lodN(heavy ? 3 : 2);
    for (let i=0;i<nf;i++) {
      const a=i*2.4+R(-.8,.8), d=R(.07,.16)*k, dx=Math.cos(a)*d, dz=Math.sin(a)*d;
      this.fire.emit(x+dx,y+R(-.1,.12)*k,z+dz,dx*6.5,R(-.64,1.1)*k,dz*6.5,
        R(.16,.26),k*.57,k*1.04,R(-2,2),5,0,1+(i&1),RAMPS.fireball,h*.65*kq);
    }
    // the classic flak puff: a tight ball of oily black smoke (not thinned like other puffs: it is the signature)
    const ns = this.lodN(heavy ? 6 : 4);
    for (let i = 0; i < ns; i++) {
      const a = Math.random() * 6.283, d = R(0, 0.35) * k;
      this.alpha.emit(x + Math.cos(a) * d, y + R(-0.2, 0.25) * k, z + Math.sin(a) * d, Math.cos(a) * R(0.3, 0.9) * k + this.windX * 1.6, R(-0.05, 0.25), Math.sin(a) * R(0.3, 0.9) * k + this.windZ * 1.6,
        R(0.95, 1.35) * (heavy ? 1.15 : 1), k * R(0.75, 1.0), k * R(1.8, 2.4), R(-0.5, 0.5), 2.2, 0.04, 1 + (i & 1), RAMPS.flakPuff);
    }
    // shrapnel: bright streaks radiating out in a full sphere, and a few slower glowing fragments that drop away
    // Stratified directions make each piece readable even under low LOD.
    const nk = this.lodN(heavy ? 20 : 12), phase = R(0, 6.283);
    for (let i = 0; i < nk; i++) {
      const a = phase + i * 2.39996, e = Math.asin(2 * (i + 0.5) / nk - 1), sp = R(7, 17) * (heavy ? 1.15 : 1);
      const dx=Math.cos(a)*Math.cos(e),dy=Math.sin(e),dz=Math.sin(a)*Math.cos(e);
      const shell=(.04+.007*sp)*k;
      this.add.emit(x+dx*shell,y+dy*shell,z+dz*shell,dx*sp,dy*sp,dz*sp,
        R(.14,.25),.046+k*.026,.02,0,2.2,-5,3,i&1?RAMPS.needle:RAMPS.spark,h*kq);
    }
    const nb = this.lodN(heavy ? 5 : 3);
    for (let i = 0; i < nb; i++) { const a = Math.random() * 6.283; this.add.emit(x, y, z, Math.cos(a) * R(1.5, 3.5), R(0, 2), Math.sin(a) * R(1.5, 3.5), R(0.35, 0.6), 0.06, 0.02, 0, 1.2, -9, 3, RAMPS.molten, h); }
    this.trauma = Math.min(1, this.trauma + (heavy ? 0.03 : 0.015));
  }

  /** shrapnel striking an aircraft's hull (a flak burst beside it): a pinpoint flash and sparks skittering off the
   *  side facing the burst ((dx, dz): from the burst toward the hull) */
  flakHit(x: number, y: number, z: number, dx: number, dz: number, s: number): void {
    const l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l, h = this.hdr;
    this.add.emit(x, y, z, 0, 0, 0, 0.06, 0.25 + s * 0.3, 0.1, 0, 0, 0, 0, RAMPS.flash, h);
    const n = this.lodN(4 + Math.round(s * 4));
    for (let i = 0; i < n; i++) {
      const a = (i & 1 ? 1 : -1) * R(0.75, 1.43), sp = R(3.5, 7), c = Math.cos(a), sn = Math.sin(a);
      // glancing off: back out toward the burst side and along the skin
      this.add.emit(x, y, z, (-nx * c - nz * sn) * sp, R(-1, 2.5), (-nz * c + nx * sn) * sp, R(0.1, 0.24), 0.05, 0.015, 0, 2, -9, 3, RAMPS.spark, h);
    }
  }

  /** a cluster shell splitting open just above the ground: a bright crack and a ring of sparks (the bomblets follow) */
  clusterBurst(x: number, z: number, r: number, base = 0, load = 1): void {
    const ground = this.surface?.height(x,z) ?? 0;
    const y = base > 0 ? Math.max(ground,base) + .15 : ground + .7 + r * .25, h = this.hdr;
    // The casing ruptures at the split altitude. Power the fixed crack
    // separately from the spread already represented by the burst radius.
    this.add.emit(x, y, z, 0, 0, 0, 0.12, 1.4 * load + r * 0.6, 0.6 * load, 0, 0, 0, 0, RAMPS.flash, h * 1.2);
    const n = this.lodN(16);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + R(0, 0.3), sp = R(3, 6) * (0.6 * load + r * 0.25);
      this.add.emit(x, y, z, Math.cos(a) * sp, R(0.5, 2.5) * load, Math.sin(a) * sp, R(0.3, 0.55), 0.08 * load, 0.02, 0, 1.5, -10, 3, RAMPS.spark, h);
    }
    const ns = this.lodN(4);
    for (let i = 0; i < ns; i++) this.puff(x + R(-0.3, 0.3), y, z + R(-0.3, 0.3), R(-0.8, 0.8), R(0, 0.4), R(-0.8, 0.8), R(1.2, 2), 0.4 * load, 1.4 * load, R(-1, 1), 1.5, 0, 1 + (i & 1), RAMPS.smokeLight);
  }

  /** incendiary splash: burning globs flung out low, and a column of dark smoke */
  fireSplash(x: number, z: number, r: number): void {
    const ground = this.surface?.height(x,z) ?? 0;
    const h = this.hdr, n = this.lodN(6 + Math.round(r * 6));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, sp = R(1, 3) * r;
      this.fire.emit(x, ground+.2, z, Math.cos(a) * sp, R(1.5, 3.5), Math.sin(a) * sp, R(0.7, 1.3), r * R(0.25, 0.45), r * R(0.15, 0.3), R(-2, 2), 1.5, -6, 1 + (i & 1), RAMPS.ember, h);
    }
    const ns = this.lodN(3);
    for (let i = 0; i < ns; i++) this.puff(x + R(-0.3, 0.3) * r, ground+.4, z + R(-0.3, 0.3) * r, R(-0.3, 0.3), R(0.8, 1.6), R(-0.3, 0.3), R(1.6, 2.6), r * 0.5, r * 1.8, R(-0.6, 0.6), 0.5, 0.2, 1 + (i & 1), RAMPS.smoke);
  }

  /** a radioactive fallout zone (sim 'fireField' with rad) that glows for `dur` seconds */
  radField(x: number, z: number, r: number, dur: number): void {
    if (this.radZones.length >= 24) this.radZones.shift();
    this.radZones.push({ x, z, r, left: dur, acc: 0 });
    this.addScorch(x, z, r * 0.9);
  }

  /** A fuel spill burns on the surface. Only an actual blast excavates a
   * crater. Preserve flicker through top-ups and use the hazard's clock
   * for expiry, including while paused or fast-forwarding. */
  syncGroundFire(active: readonly {x:number; y:number; r:number; t:number; rad:boolean}[]): void {
    let n=0;
    for (const f of active) {
      if (f.rad) continue;
      let patch=this.fuelPatches.get(f);
      if (!patch) {
        patch={x:f.x, z:f.y, r:f.r, left:f.t, acc:0, seed:Math.random(), k:0, age:0};
        this.fuelPatches.set(f,patch);
        if (f.r>=1) this.fireSplash(f.x,f.y,Math.min(1.4,f.r*.6));
      }
      patch.left=f.t;
      this.fields[n++]=patch;
    }
    this.fields.length=n;
  }

  /** Hot runoff makes the connection between an elevated strike and
   * the new spill below it. A refresh creates no extra shower. */
  fuelRunoff(plate: THREE.Vector3, x:number, z:number): void {
    const fall=plate.y-(this.surface?.height(x,z)??0);
    if (fall<.6 || fall>6 || this.lod<.4) return;
    const dx=x-plate.x, dz=z-plate.z;
    const flight=Math.sqrt(2*fall/14);
    if (dx*dx+dz*dz>16*flight*flight) return;
    for (const f of this.fields) {
      if (f.age!==0 || f.x!==x || f.z!==z) continue;
      this.add.emit(plate.x,plate.y,plate.z,dx/flight,0,dz/flight,flight*1.12,
        .065,.025,0,0,-14,3,RAMPS.ember,this.hdr);
      return;
    }
  }

  /* ----------------------------------------------------------------------------------- weapon signatures (trails) */

  /** A rail event spans the entire range. Each pierced hull supplies its
   * own hit event, so the far end is just a cooling channel in the air. */
  railShot(ax: number, ay: number, az: number, bx: number, by: number, bz: number, s: number, load:'rifle'|'heavy'|'driver'='heavy', bore = 0): void {
    const mega=load==='driver', rifle=load==='rifle';
    const h = this.hdr, k = mega ? 1.42 : 1;
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const flat = Math.hypot(dx, dz) || 1, nx = dx / flat, nz = dz / flat;
    const len = Math.hypot(dx, dy, dz) || 1;
    // A rail armature sheds metal forward. A conventional brake's
    // opposing powder jets would fire through the solid pole pieces.
    const d=bore || (.028+.063*s), r=mega ? 1 : Math.min(1,.32+6.7*d);
    const ux=dx/len,uy=dy/len,uz=dz/len;
    // Let the optical scatter form ahead of the mouth, where the
    // armature clears the shoes. The flash itself is fixed on the tip.
    const lead=mega ? .39 + d : d*2.4;
    const x=ax+ux*lead, y=ay+uy*lead, z=az+uz*lead;
    const arc=gasScale(s,mega ? 1.31 : rifle ? .49 : .75);
    const power=(mega ? .54 : rifle ? .48 : .34)*arc;
    this.spill(x,y,z,(rifle?1.1:1.8)+2.3*s,.118,rifle ? RAMPS.ionSpill : RAMPS.blastSpill,h*power*r,0);
    this.lights.pulse(this.eye,x,y,z,1.9+2.8*s,.114,rifle ? 0xbceaff : 0xffab67,h*power*r);
    if (rifle) _rc.setRGB(.32,.71,1);
    else _rc.setRGB(.095,.45,1);
    const width=rifle ? (.35+.17*s)*(.56+.44*r) : (.84+.86*s)*k*r;
    const life=rifle ? .23+.09*s : .57+.26*s;
    this.rails.add(ax,ay,az,bx,by,bz,width,life,_rc,h*(mega?1:.81),mega?1:rifle?-1:0);
    const tongue=mega ? (1.1+d*4)*arc : rifle ? d*11.8*arc : gasReach(.72+s,d*12+.18);
    this.tongue(ax,ay,az,ux,uy,uz,tongue,rifle?6:8,rifle?.048:.061,
      RAMPS.railFlash,h*(rifle?.96:.61)*arc);
    this.add.emit(x,y,z,ux*2,uy*2,uz*2,rifle?.057:.078,d*(rifle?6.1:4.2),d,0,0,0,10,
      rifle?RAMPS.needle:RAMPS.molten,h*(mega?.57:rifle?.79:.27)*arc);
    for(const side of [-1,1]){
      const tx=-nz*side, tz=nx*side, out=mega?4.2:rifle?.94:2.1;
      this.puff(x,y,z,ux*1.8+tx*out,uy*1.8+.44,uz*1.8+tz*out,
        rifle?.37:.76,d*1.6,d*(mega?9:rifle?3.8:6.8),R(-1,1),2.8,.21,2,RAMPS.motorVapor);
    }
    const nv = this.lodN(rifle ? 8 : 5 + Math.round(7 * s));
    for (let i = 0; i < nv; i++) {
      const side=i&1 ? 1:-1, sp=R(.96,3.2)*k, fwd=R(4.3,9.2)*k;
      this.add.emit(x,y,z,ux*fwd-nz*side*sp,uy*fwd+R(-.8,1.4),uz*fwd+nx*side*sp,
        R(.094,.21),.016+.032*s,.008,0,2.5,-8,3,rifle?RAMPS.needle:RAMPS.spark,h*.82);
    }
    // A driver has a separate supersonic wake. A second line of puffs
    // would refill the air gap between its two expanding vapour walls.
    if (!mega) this.railTrail(ax, ay, az, bx, by, bz, RAMPS.gauss, Math.min(1.6, s * 1.3),rifle);
    this.trauma = Math.min(1, this.trauma + (mega ? .35 : .03 + .07 * s));
  }

  /** Pressure pushes condensate out of the channel. Scattered hot flecks
   * drift with the same wind as missile wakes and cool before the mist. */
  railTrail(ax: number, ay: number, az: number, bx: number, by: number, bz: number, ramp: Ramp, s: number, rifle = false): void {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < .12) return;
    const n = this.lodN(Math.min(22, Math.round(len * (rifle?.59:1.1))));
    const flat = Math.hypot(dx, dz) || 1;
    const width=rifle ? .045 : .11+.1*s, spread=rifle ? .28 : .46+.42*s;
    for (let i = 0; i < n; i++) {
      const t = (i + Math.random()) / n, x = ax + dx * t, y = ay + dy * t, z = az + dz * t;
      const lateral = R(-.52, .52) * (.48 + s);
      const vx = this.windX - lateral * dz / flat, vz = this.windZ + lateral * dx / flat;
      this.puff(x, y, z, vx, R(.14, .38), vz, rifle ? R(.38,.71) : R(1.1,1.8),
        width, spread, R(-1,1), .55, .09, 1 + (i & 1), RAMPS.smokeLight);
      if ((i & 1) === 0) {
        this.add.emit(x, y, z, vx * 1.7, R(-.18,.44), vz * 1.7, R(.14, .34), .048 + .046 * s, .013, 0, 1, 0, 0, ramp, this.hdr * .66);
      }
    }
  }

  /** The contact shader follows the plate. Shed only the material that
   * separates: a cold falling fog or rising etchant, and short spicules
   * ejected back out of the surface. No molten burn for either field. */
  stripPlate(ax:number,ay:number,az:number,x:number,y:number,z:number,strike:number,cold:boolean):void {
    const dx=ax-x,dy=ay-y,dz=az-z,len=Math.hypot(dx,dy,dz)||1;
    const nx=dx/len,ny=dy/len,nz=dz/len,plane=Math.hypot(dx,dz);
    const sx=plane>1e-5 ? dz/plane : 1,sz=plane>1e-5 ? -dx/plane : 0;
    const size=Math.sqrt(strike),push=.39+size;
    const mist=cold ? RAMPS.condensate : RAMPS.oxides;
    const shard=cold ? RAMPS.frost : RAMPS.etchant;
    const n=this.lodN(cold?4:3);
    for(let i=0;i<n;i++){
      const fan=(i%2===0 ? 1 : -1)*R(.31,1.44);
      const a=.17*size,along=R(.74,1.34);
      const u=nx*along+sx*fan,v=ny*along+R(-.25,.49),w=nz*along+sz*fan;
      const speed=push*R(2.18,4.43);
      this.add.emit(x+a*nx,y+a*ny,z+a*nz,u*speed,v*speed,w*speed,R(.21,.41),.14*size,.024,0,3.06,-8,3,shard,this.hdr);
      if(i&1)continue;
      const gust=R(.58,1.16)*push;
      this.alpha.emit(x+a*u,y+a*v,z+a*w,u*gust,v*gust+(cold?-.81:.69),w*gust,
        cold?R(.28,.51):R(.52,.84),.4*size,(cold?1.11:1.24)*size,R(-1.4,1.4),1.8,cold?-2.03:.74,1+((i>>1)&1),mist);
    }
  }

  /** Jammer packets travel from the aperture towards the target. */
  beamMotes(ax: number, ay: number, az: number, bx: number, by: number, bz: number, ramp: Ramp, strike: number): void {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1;
    const m = this.lodN(4), size = Math.sqrt(strike);
    for (let i = 0; i < m; i++) {
      const t = Math.random(), sp = R(4, 8);
      const life=Math.min(R(.12,.22),l*(1-t)/sp);
      if(life<.016)continue;
      this.add.emit(ax + dx * t, ay + dy * t, az + dz * t, (dx / l) * sp, (dy / l) * sp, (dz / l) * sp, life, .126*size, .056*size, 0, 0, 0, 0, ramp, this.hdr);
    }
  }

  /* ------------------------------------------------------------------------------------ status indicators */

  /** slowed: frost mist sinking off the hull and ice glints; k = slow strength 0..1 */
  frost(x: number, y: number, z: number, hx: number, hz: number, k: number): void {
    const a = Math.random() * 6.283, px = x + Math.cos(a) * hx * R(0.3, 1), pz = z + Math.sin(a) * hz * R(0.3, 1);
    this.alpha.emit(px, y, pz, R(-0.15, 0.15), R(-0.35, -0.1), R(-0.15, 0.15), R(0.8, 1.4), 0.12 + hx * 0.2, 0.35 + hx * 0.5, R(-0.5, 0.5), 1, 0, 1 + (Math.random() < 0.5 ? 1 : 0), RAMPS.frostMist);
    if (Math.random() < 0.5 + k * 0.5) this.add.emit(px, y + R(0, 0.2), pz, 0, R(0, 0.2), 0, R(0.25, 0.5), 0.07 + k * 0.05, 0.02, 0, 0, 0, 3, RAMPS.frost, this.hdr);
  }

  /** disarmed: amber sparks sputtering out of a dead gun and a wisp of smoke */
  jam(x: number, y: number, z: number): void {
    const h = this.hdr;
    this.add.emit(x, y, z, 0, 0, 0, 0.12, 0.28, 0.4, 0, 0, 0, 0, RAMPS.jam, h * 0.8);
    for (let i = 0; i < 2; i++) this.add.emit(x, y, z, R(-1.5, 1.5), R(0.8, 2.5), R(-1.5, 1.5), R(0.2, 0.4), 0.05, 0.02, 0, 1.5, -10, 3, RAMPS.jam, h);
    if (Math.random() < 0.4) this.puff(x, y + 0.05, z, R(-0.1, 0.1), R(0.5, 0.9), R(-0.1, 0.1), R(0.6, 1.0), 0.08, 0.3, R(-1, 1), 1, 0, 1, RAMPS.smoke);
  }

  /** paralysis building up (not yet stunned): stray blue sparks */
  paraSpark(x: number, y: number, z: number, hx: number, hz: number): void {
    const a = Math.random() * 6.283;
    this.add.emit(x + Math.cos(a) * hx, y + R(-0.1, 0.2), z + Math.sin(a) * hz, R(-1, 1), R(0.5, 1.5), R(-1, 1), R(0.15, 0.3), 0.06, 0.02, 0, 1, -6, 3, RAMPS.emp, this.hdr);
  }

  /* ----------------------------------------------------------------------------------- damage / crashes */

  /** One wisp of damage smoke leaking out of a seam or joint (call at a rate set by the damage). Thin rising trails,
   *  not puffs: steam = light coolant / hydraulic hiss, oil = brown-black engine smoke, black = the thick smoke of a
   *  critically damaged hull, elec = blue-grey electrical smoke with the odd spark, dust = grit shaken loose.
   *  k 0..1 scales size and density; (vx, vz): drift (a moving hull leaves its wisps behind). */
  wisp(x: number, y: number, z: number, kind: WispKind, k: number, vx = 0, vz = 0): void {
    const pf = 1 + (Math.random() < 0.5 ? 1 : 0);
    const black = kind === 'black';
    const ramp = kind === 'steam' ? RAMPS.steam : kind === 'oil' ? RAMPS.oilSmoke : black ? RAMPS.blackSmoke : kind === 'elec' ? RAMPS.elecSmoke : this.dust;
    const s0 = 0.04 + 0.05 * k, s1 = black ? 0.34 + 0.7 * k : 0.14 + 0.25 * k;
    const life = kind === 'steam' ? R(0.5, 0.9) : R(0.9, 1.5) * (0.75 + 0.45 * k) * (black ? 1.47 : 1);
    const up = kind === 'steam' ? R(1.0, 1.7) : black ? R(0.8, 1.4) : R(0.55, 1.0);
    this.alpha.emit(x, y, z, vx + R(-0.07, 0.07) + this.windX * 0.7, up, vz + R(-0.07, 0.07) + this.windZ * 0.7, life, s0, s1, R(-0.8, 0.8), 0.8, 0.12, pf, ramp);
    if (kind === 'elec' && Math.random() < 0.3) this.add.emit(x, y, z, R(-1.5, 1.5), R(0.5, 2.2), R(-1.5, 1.5), R(0.12, 0.25), 0.05, 0.015, 0, 1.5, -9, 3, RAMPS.emp, this.hdr);
  }

  ventBore(x: number, y: number, z: number, dir: THREE.Vector3, heat: number, bore: number,
    automatic = false, sweep=0, artillery=false): void {
    const jet = .24 + .56 * heat, drift = Math.sin(this.time * 9 + x + z) * .11;
    if (automatic && smallBore(bore)) {
      // A belt-fed gun leaves a short veil of propellant. Keep each
      // wisp narrow and let it disperse before it forms a smoke column.
      const throat = .011 + bore * 1.32;
      this.alpha.emit(x, y, z, dir.x * jet + this.windX*.42 + drift, .083 + dir.y * jet,
        dir.z * jet + this.windZ*.42 - drift, R(.17,.27) + .14*heat, throat, throat*3.8 + .067*heat,
        R(-1.9,1.9), 3.9, .83, Math.random() < .5 ? 1 : 2, RAMPS.powderMist);
      return;
    }
    if(!artillery){
      // Propellant streams along the leaving round, then curls off in
      // the wind. A traversing barrel peels the cloud apart faster.
      // Use the filament shader's existing tangent, one instance per vent.
      const width=.018+bore*1.1;
      const spin=R(-1.45,1.45), shear=R(.83,1.15);
      const life=(automatic ? .16+.17*heat : .29+.29*heat)*shear*(1-.48*sweep);
      const pull=width*(1.46+heat*.65)*shear;
      const vx=dir.x*jet+this.windX*.38+drift;
      const vy=dir.y*jet+.17;
      const vz=dir.z*jet+this.windZ*.38-drift;
      this.alpha.emit(x+dir.x*.55*pull,y+dir.y*.55*pull,z+dir.z*.55*pull,
        vx,vy,vz,life,width*1.12,width*(3.7+.67*heat)*shear,spin,2.95,1.22,11,
        automatic?RAMPS.powderMist:RAMPS.spentGas,1,pull*vx,pull*vy,pull*vz);
      return;
    }
    const throat = .035 + bore * 1.5;
    this.alpha.emit(x, y, z, dir.x * jet + this.windX * .3 + drift, .25 + dir.y * jet,
      dir.z * jet + this.windZ * .3 - drift, .49 + heat * .58, throat, throat * 3 + .13 * heat,
      R(-1.5, 1.5), 2.6, 1.58, Math.random() < .5 ? 1 : 2, RAMPS.blowback);
  }

  /** a short fizz of sparks out of a damaged joint (heavy / critical damage) */
  damageSpark(x: number, y: number, z: number, elec = false): void {
    const h = this.hdr, n = 2 + Math.floor(Math.random() * 3);
    if (Math.random() < 0.5) this.add.emit(x, y, z, 0, 0, 0, 0.06, 0.16, 0.06, 0, 0, 0, 0, elec ? RAMPS.emp : RAMPS.flash, h * 0.8);
    for (let i = 0; i < n; i++) this.add.emit(x, y, z, R(-2, 2), R(0.6, 2.8), R(-2, 2), R(0.15, 0.35), 0.045, 0.015, 0, 1.2, -11, 3, elec ? RAMPS.emp : RAMPS.spark, h);
  }

  /** a small fire licking out of a hole / hatch of a critically damaged hull: one flame tongue, now and then smoke */
  smallFire(x: number, y: number, z: number, s: number): void {
    const pf = 1 + (Math.random() < 0.5 ? 1 : 0), h = this.hdr;
    const vy = R(0.9, 1.6);
    this.fire.emit(x, y, z, R(-0.15, 0.15), vy, R(-0.15, 0.15), R(0.35, 0.55), s * R(1.1, 1.4), s * 0.5, R(-1, 1), 1.6, 1.2, 8, RAMPS.flame, h);
    this.fire.emit(x, y + s * 0.4, z, R(-0.15, 0.15), vy * 1.4, R(-0.15, 0.15), R(0.22, 0.36), s * 0.75, s * 0.2, R(-1, 1), 1.6, 1.4, 3 - pf, RAMPS.flame, h);
    if (Math.random() < 0.5) this.add.emit(x, y + 0.05, z, 0, 0.5, 0, R(0.12, 0.22), s * 1.4, s * 0.5, 0, 1, 0, 0, RAMPS.fire, h * 0.6);
  }

  /** a burning aircraft falling: flames streaming off it and a black smoke trail; k 0..1 = how hard it burns */
  crashTrail(x: number, y: number, z: number, s: number, k: number, vx=0, vy=0, vz=0): void {
    const pf = 1 + (Math.random() < 0.5 ? 1 : 0), h = this.hdr;
    // Burning fuel leaves the breach with some airframe momentum.
    // Hot fragments carry further. Soot rolls up into the slipstream.
    const r=(.22+.25*s)*(.63+.5*k), entrain=R(.055,.18);
    this.fire.emit(x,y,z,vx*.34+R(-.35,.35),vy*.34+R(.37,1.1),vz*.34+R(-.35,.35),
      R(.24,.44),r*R(.88,1.29),r*.46,R(-3,3),2.3,.75,pf,RAMPS.fireball,h);
    this.alpha.emit(x,y+.07,z,vx*entrain+this.windX+R(-.41,.41),vy*entrain+R(.64,1.42),vz*entrain+this.windZ+R(-.41,.41),
      R(1.83,3.07),r*R(.41,.67),r*R(2.1,3.22),R(-1.29,1.29),.71,.18,3-pf,RAMPS.fuelSmoke);
    if (Math.random()<.26) this.add.emit(x,y,z,vx*.62+R(-1.6,1.6),vy*.62+R(-.2,1.9),vz*.62+R(-1.6,1.6),
      R(.37,.68),.05,.02,0,.6,-6,3,RAMPS.ember,h);
  }

  /** Explosive warhead striking a hull that survives it (the kill gets its own, bigger blast): w = warhead size
   *  ~0.2 (20 mm HE) .. 1.6 (heavy bomb), (dx, dz) = direction of travel.
   *  heat: shaped charge / AT missile: a white-hot star, a jet of spall punching on through, molten spatter blown
   *        back out of the hole, a tight fireball clinging to the plate and a puff of dark smoke.
   *  he:   high-explosive shell / rocket: flash, a lobed fireball on the hull, a ring of sparks, grey-black smoke.
   *  plasma / emp: a coloured burst of the same size. */
  warheadHit(x: number, y: number, z: number, dx: number, dz: number, w: number, kind: 'heat' | 'he' | 'plasma' | 'emp', air = false): void {
    w = clamp(w, 0.15, 1.8);
    const l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l, h = this.hdr;
    const kq = 1 / (1 + this.heat.at(x, z) * 0.3);
    this.heat.add(x, z, 0.4 + w * 0.3);
    this.spill(x, y, z, 1.7 + 3.1 * w, 0.3, kind === 'plasma' ? RAMPS.violetSpill : kind === 'emp' ? RAMPS.ionSpill : RAMPS.blastSpill, h * kq);
    if (kind === 'plasma' || kind === 'emp') {
      const rp = kind === 'plasma' ? RAMPS.plasma : RAMPS.emp;
      this.add.emit(x, y, z, 0, 0, 0, 0.1, 0.5 + 1.3 * w, 0.3, 0, 0, 0, 4, rp, h * kq);
      this.add.emit(x, y, z, 0, 0, 0, 0.2, 0.4 + 1.0 * w, 0.9 + 1.4 * w, 0, 0, 0, 0, rp, h * kq * 0.8);
      const n = this.lodN(6 + Math.round(w * 8));
      for (let i = 0; i < n; i++) this.add.emit(x, y, z, R(-3, 3), R(0.5, 3.5), R(-3, 3), R(0.2, 0.45), 0.07, 0.02, 0, 1.5, -9, 3, rp, h);
      if (kind === 'emp') this.empHit(x, y, z, w);
      else this.plasmaHit(x, y, z, w);
      return;
    }
    // Incandescent contact decays ahead of the expanding bloom.
    this.add.emit(x, y, z, 0, 0, 0, 0.115, (0.85 + 1.66 * w) * (kind === 'heat' ? 1.2 : 1), 0.45, 0, 0, 0, 10, kind === 'heat' ? RAMPS.jet : RAMPS.ignition, h * kq);
    this.add.emit(x, y, z, 0, 0, 0, 0.23, 0.67 + 0.91 * w, 1.0 + 1.88 * w, 0, 0, 0, 9, RAMPS.fire, h * kq * 0.53);
    if (!air) this.pools.add(x, z, GROUND_SPILL_Y, 0.6 + w, 1.4 + 2 * w, 0.2, 0.7 * h * kq, 0.4 * h * kq, 0.15 * h * kq);
    if (kind === 'heat') {
      // the jet: hot spall streaking on through and out of the far side, in a narrow cone
      this.tongue(x, y, z, nx, 0, nz, 0.74 + 1.45 * w, 11, 0.105, RAMPS.jet, h * kq);
      const n = this.lodN(6 + Math.round(w * 9));
      for (let i = 0; i < n; i++) {
        const a = R(-0.3, 0.3), sp = R(9, 17), c = Math.cos(a), sn = Math.sin(a);
        this.add.emit(x, y, z, (nx * c - nz * sn) * sp, R(-0.5, 2.5), (nz * c + nx * sn) * sp, R(0.12, 0.3), 0.07 + w * 0.04, 0.015, 0, 2, -6, 3, i & 1 ? RAMPS.jet : RAMPS.spark, h);
      }
      const nb = this.lodN(4 + Math.round(w * 3));
      for (let i = 0; i < nb; i++) this.add.emit(x, y, z, -nx * R(1, 3.5) + R(-1.5, 1.5), R(1, 3.5), -nz * R(1, 3.5) + R(-1.5, 1.5), R(0.35, 0.7), 0.06, 0.02, 0, 0.8, -12, 3, RAMPS.molten, h);
    } else {
      this.tongue(x, y, z, -nx * 0.8, 0.6, -nz * 0.8, 0.42 + 0.85 * w, 3, 0.11, RAMPS.flame, h * kq);
      const n = this.lodN(5 + Math.round(w * 7));
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, sp = R(3, 8) * (0.7 + w * 0.4); this.add.emit(x, y, z, Math.cos(a) * sp - nx * 1.5, R(1, 5), Math.sin(a) * sp - nz * 1.5, R(0.25, 0.5), 0.05 + w * 0.04, 0.02, 0, 1, -10, 3, RAMPS.spark, h); }
    }
    // fireball clinging to the plate (blown back off it a little), cooling to soot
    const r = (kind === 'heat' ? 0.3 : 0.32) + (kind === 'heat' ? 0.42 : 0.55) * w;
    const nf = this.lodN(3 + Math.round(w * 3));
    for (let i = 0; i < nf; i++) {
      const a = Math.random() * 6.283, sp = r * R(0.6, 1.6);
      this.fire.emit(x - nx * r * 0.3 + Math.cos(a) * r * 0.2, y + r * 0.15, z - nz * r * 0.3 + Math.sin(a) * r * 0.2, Math.cos(a) * sp - nx * r, R(0.4, 1.2) * (0.6 + r), Math.sin(a) * sp - nz * r,
        R(0.35, 0.55) * (0.85 + w * 0.2), r * R(0.6, 0.85), r * R(1.4, 1.9), R(-1, 1), 4, 0, 1 + (i & 1), RAMPS.fireball, h * (0.6 + 0.4 * kq));
    }
    const ns = this.lodN(1 + Math.round(w * 2));
    for (let i = 0; i < ns; i++) this.puff(x - nx * r * 0.4, y + r * 0.3, z - nz * r * 0.4, R(-0.25, 0.25) - nx * 0.4 + this.windX, R(0.5, 1.0), R(-0.25, 0.25) - nz * 0.4 + this.windZ, R(1.2, 2.2), r * 0.6, r * 2.4, R(-0.4, 0.4), 1.1, 0, 1 + (i & 1), RAMPS.blastSmoke);
    if (w > 0.7 && !air) this.rings.add(x, z, Math.max(.06, y - (this.surface?.height(x,z)??0) - .2), r * .4, r * 2.6, 0.22, 0.4 * h * kq, 0.36 * h * kq, 0.3 * h * kq);
  }

  /** a heavy gun's muzzle blast slapping the ground under the barrel: a dust ring shoved out (mostly forward) and a
   *  faint shock ring; s = gun size */
  gunDust(x: number, z: number, nx: number, nz: number, s: number): void {
    // Twin pressure lobes race outward along the ground. Keep a clear path down the
    // centreline for the tracer and let the wind carry the slower dust back across it.
    const n = this.lodN(2 + Math.round(s * 3));
    const close = this.nearField(x, z);
    for (let sign = -1; sign <= 1; sign += 2) {
      if (close) {
        // A broad, slower sheet persists under each brake jet after the
        // pressure front passes. No new draw call or per-frame CPU work.
        const lateral = sign * s * R(.9, 1.4);
        this.wake.add(x, .08, z, this.time, -s * R(.85, 1.15),
          nx * s * .4 - nz * lateral, nz * s * .4 + nx * lateral, R(1.04, 1.55));
      }
      for (let i = 0; i < n; i++) {
        const a = (i + R(0.24, 0.76)) / n * 1.91 + 0.22;
        const c = Math.cos(a), sn = sign * Math.sin(a);
        const ux = nx * c - nz * sn, uz = nz * c + nx * sn;
        const speed = s * R(3.7, 5.5) * (1 + 0.43 * c);
        const distance = s * R(0.11, 0.42);
        const px=x+ux*distance, pz=z+uz*distance;
        this.alpha.emit(px, (this.surface?.height(px,pz)??0)+.094, pz, ux * speed + this.windX,
          R(0.14, 0.36), uz * speed + this.windZ, R(0.34, 0.62), s * R(0.19, 0.37), s * R(0.72, 1.22),
          sign * R(0.5, 1.5), 4, 0.14, 1 + (i & 1), this.dust);
      }
    }
    this.rings.add(x, z, 0.062, s * 0.27, s * 2.16, 0.15, 0.046 * this.hdr, 0.037 * this.hdr, 0.025 * this.hdr);
  }

  /* ------------------------------------------------------------------------------------------- explosions */

  /** Explosion scaled by radius r (cells): a short white flash, a few big lobed flipbook fireballs that roll over into
   *  dark soot, a column of sun-lit smoke that lingers and drifts, a ground-hugging dust shove, long hot spark streaks,
   *  one crisp shock ring, chunky tumbling debris (in `paint` where a hull blew up) and a soft scorch. r > 3.2 (titan
   *  deaths, nukes) adds a rising fire column and a slow wide dust wave. style picks the palette. */
  /** air: it went off in the air (a round striking an aircraft, an aircraft blowing up): no light pool, dust, shock ring
   *  or scorch on the ground */
  explosion(x: number, z: number, r: number, style: 'fire' | 'plasma' | 'emp' = 'fire', y = 0, debris = true, q = 1,
    paint?: readonly [number, number, number], air = false,
    entry?: { y: number; nx: number; nz: number; top: boolean; internal?: boolean; shield?:boolean }, scorch = true): void {
    // A detonation high on a walker or its shield cannot leave a crater
    // on the road below. Keep surface interaction for a low ground burst.
    const internal=entry?.internal;
    const field=entry?.shield;
    if(field){air=true;debris=false;}
    const ground = this.surface?.height(x,z) ?? 0;
    // Height arguments are world-space. A missing/zero base denotes
    // a ground burst even on the raised shoulder of a ridge.
    if (ground>0) y = Math.max(ground, y);
    if ((internal ? entry.y : y) - ground > Math.max(.48, r * .75)) air = true;
    r = clamp(r, 0.3, 9);
    this.lights.pulse(this.eye, x, internal ? entry.y+.22*r : y + 0.35 + 0.58 * r, z, Math.min(10, 2 + 2.6 * r), 0.24 + 0.065 * r,
      style === 'fire' ? 0xff963b : style === 'emp' ? 0x74cbff : 0xb687ff, q * this.hdr);
    const kq = 1 / (1 + this.heat.at(x, z) * 0.3), h = this.hdr * kq;
    this.heat.add(x, z, q);
    const lodN = (n: number) => this.lodN(n * q * (0.55 + 0.45 * kq));
    const fire = style === 'plasma' ? RAMPS.plasma : style === 'emp' ? RAMPS.emp : RAMPS.fireball;
    // The trajectory runs into the plate. A side hit vents back out
    // of it. A deck hit can spread around the entire upper hemisphere.
    const wall = entry && !entry.top && Math.hypot(entry.nx, entry.nz) > .05 ? entry : undefined;
    const face = wall ? Math.atan2(-wall.nz, -wall.nx) : undefined;
    const cy = entry ? entry.y + (entry.top ? .055 : 0) : y + 0.1 + r * 0.3, phase = R(0, 6.283);
    const red = (style === 'fire' ? 1 : style === 'emp' ? 0.16 : 0.64) * h;
    const green = (style === 'fire' ? 0.39 : style === 'emp' ? 0.68 : 0.28) * h;
    const blue = (style === 'fire' ? 0.09 : 1) * h;
    this.add.emit(x, cy, z, 0, 0, 0, field ? .081 : .14, r * (field ? 1.48 : internal ? 1.68 : 2.45), r * .84, 0, 0, 0, style === 'fire' ? 10 : 4, style === 'fire' ? RAMPS.ignition : fire, h);
    this.spill(x, cy, z, Math.min(11, 1.4 + 4.4 * r), 0.42 + r * 0.06,
      style === 'fire' ? RAMPS.blastSpill : style === 'emp' ? RAMPS.ionSpill : RAMPS.violetSpill, h * q * 0.82);
    // The pressure front outruns the rising flame and leaves a hot pocket inside the smoke.
    this.add.emit(x, cy, z, 0, r * 1.5, 0, 0.19, r * 1.24, r * 0.34, 0, 2, 0, 0,
      style === 'fire' ? RAMPS.jet : fire, h * (field ? .57 : 1.15));
    this.add.emit(x, cy, z, 0, 0.3, 0, 0.42, r * 1.3, r * 1.9, 0, 0, 0, 0, style === 'fire' ? RAMPS.fire : fire, h * 0.18);
    if (!air) {
      this.pools.add(x, z, GROUND_SPILL_Y, r, r * 2.3, 0.42, red, green, blue);
      if (q >= 1) this.rings.add(x, z, y-ground+.07, r * 0.35, r * 2.6, 0.2 + r * 0.03, red * 0.52, green * 0.72, blue * 0.76);
    }
    if (style !== 'fire') {
      // Plasma collapses inward while an EMP spits charge out along the discharge paths.
      if (style === 'emp') for (let i = 0, n = lodN(3); i < n; i++) this.arcs(x, cy, z, r, r);
      const n = lodN(10 + r * 4);
      for (let i = 0; i < n; i++) {
        const a = phase + i * 6.283 / n, u = Math.cos(a), v = Math.sin(a);
        const d = style === 'emp' ? 0 : R(0.85, 1.45) * r;
        const life = R(0.16, 0.34), sp = d ? -d / life : r * R(4, 8);
        this.add.emit(x + u * d, cy, z + v * d, u * sp, R(0, 2), v * sp, life, 0.084 + r * 0.025, 0.026, 0, 0, 0, 3, fire, h);
      }
      this.fire.emit(x, cy, z, this.windX, 1, this.windZ, 0.51, r * 1.4, r * 0.42, 1.6, 1, 0, 2, fire, h);
    } else {
      // Vent in a few connected jets. Flame and soot roll off each jet with the same momentum.
      const jets = Math.min(7, lodN(3 + r * 0.85));
      // Let the hottest pocket rise into the shared column. Only sparks
      // and fragments should outrun its supporting gas.
      const lift = .5 + .5 * Math.sin(phase * 2);
      const duration = clamp(.44 + .18 * r, .48, 1.24) * (1 + .10 * Math.cos(phase));
      this.fire.emit(x, cy, z, 0, .93 + r * (.48 + .22 * lift), 0, duration,
        r * .66, r * 1.86, .35, 1, .82, 12, fire, h);
      for (let i = 0; i < jets; i++) {
        // Centre the hottest jet on the breach and alternate vents to
        // either side. The weaker lobes rise as they lose pressure.
        const lane = (i & 1 ? 1 : -1) * Math.ceil(i * .5);
        const a = face === undefined ? phase + i * 6.283 / jets + R(-0.34, 0.34)
          : face + (lane + R(-.18, .18)) * 2.53 / jets;
        const e = i === 0 ? (face === undefined ? R(.91, 1.42) : R(.15, .62)) : R(.12, .89);
        const u = Math.cos(a) * Math.cos(e), v = Math.sin(a) * Math.cos(e), w = Math.sin(e);
        const sp = r * (i === 0 ? R(3.1, 4.15) : R(1.6, 3.48)), d = r * .14;
        const curl = i & 1 ? -1 : 1;
        const vent=internal ? (i===0 ? .34 : .28) : (i===0 ? .65 : .46);
        this.tongue(x, cy, z, u, w, v, sp * vent, R(3.5, 6.5), R(0.095, 0.17), RAMPS.ignition, h);
        this.fire.emit(x + u*d, cy + w*d, z + v*d, u*sp, w*sp + 0.35, v*sp,
          duration * (i === 0 ? .95 + .27 * lift : R(.74, 1.19)), r * .38, r * R(1.12, 1.72),
          curl * R(.5, 1.6), 3.92 - .54 * lift, .79, 12 + (i & 1), fire, h * (i === 0 ? 1.06 : .82));
        this.alpha.emit(x + u*d, cy + w*d, z + v*d, u*sp * .48 + this.windX, w*sp * .52 + .55, v*sp * .48 + this.windZ,
          R(1.6, 2.85), r * .33, r * R(1.45, 2.19), curl * R(.23, .57), 1, .47, 1 + (i & 1), RAMPS.blastSmoke);
        for (let j = 0; j < 5; j++) {
          const speed = (j === 0 ? 16 : R(5, 12)) + r * 1.65;
          // Scatter tangent to the plate so a grazing spark cannot
          // disappear into the hull behind its parent flame.
          const side = R(-2, 2);
          const dx = wall ? -wall.nz * side : side;
          const dz = wall ? wall.nx * side : R(-2, 2);
          this.add.emit(x, cy, z, u*speed + dx, w*speed, v*speed + dz, R(0.26, 0.87), 0.068 + r * 0.016, 0.021, 0, 1.2, -14, 3, RAMPS.spark, h);
        }
      }
      if (q >= 0.7) this.firebrands(x, cy, z, Math.min(9, lodN(2 + r * 2)), r, face);
      if (!air) this.groundSurge(x,z,r,phase,lodN(3+r*1.35));
    }
    if (debris) {
      const nc = lodN(3 + Math.round(r * 2));
      for (let i = 0; i < nc; i++) {
        const a = face === undefined ? Math.random() * 6.283 : face + R(-1.37, 1.37), sp = R(1.5, 4.5) + r * 1.2;
        this.debris.add(x, cy, z, Math.cos(a) * sp, R(4, 9) + r * 0.7, Math.sin(a) * sp, R(0.08, 0.18) * (0.7 + r * 0.3), paintChip(paint, this.dirtRgb), Math.random() < 0.6 ? R(0.5, 1) : 0, !!paint);
      }
    }
    if (style === 'fire' && r > 3.2 && q >= 1) {
      // titan-scale: a column of fire climbing out of the blast and a slow, wide dust wave
      const nc = lodN(5 + Math.round(r));
      for (let i = 0; i < nc; i++) {
        const k = i / nc;
        this.fire.emit(x + R(-0.3, 0.3) * r * 0.3, cy + k * r * 0.5, z + R(-0.3, 0.3) * r * 0.3, R(-0.2, 0.2), R(1.2, 2.2) + k * r * 0.5, R(-0.2, 0.2),
          R(1.3, 1.9), r * R(0.4, 0.6), r * R(1.0, 1.4), R(-0.3, 0.3), 1.0, 0.1, 1 + (i & 1), fire, h);
        this.puff(x, cy + k * r * 0.6, z, R(-0.3, 0.3) + this.windX * 2, R(1.2, 2.2) + k * r * 0.4, R(-0.3, 0.3) + this.windZ * 2, R(4, 6), r * 0.5, r * R(1.6, 2.4), R(-0.2, 0.2), 0.5, 0.05, 1 + (i & 1), RAMPS.blastSmoke);
      }
      const nw = air ? 0 : lodN(10 + Math.round(r * 2));
      for (let i = 0; i < nw; i++) {
        const a = (i / nw) * 6.283 + Math.random() * 0.3, sp = r * R(1.6, 2.4);
        const px=x+Math.cos(a)*r*.5, pz=z+Math.sin(a)*r*.5;
        this.puff(px, (this.surface?.height(px,pz)??0)+.2, pz, Math.cos(a) * sp, R(0.2, 0.6), Math.sin(a) * sp, R(2, 3), r * 0.4, r * 1.2, R(-0.3, 0.3), 1.4, 0, 1 + (i & 1), this.dust);
      }
      if (!air) this.rings.add(x, z, y-ground+.08, r * 0.6, r * 3.6, 0.8, 0.22 * h, 0.2 * h, 0.17 * h);
    }
    // A hull vent still throws light and pressure across the ground.
    // The wreck can supply its own, much smaller burn footprint.
    if (!air && scorch) this.addScorch(x, z, r * R(1.0, 1.35));
    if (style === 'fire' && r >= 0.72 && q >= 0.65) {
      // Coarse soot lingers after the flash. Split the cap as the warm
      // column rises, while the thinner ground surge spreads out below it.
      const size = Math.min(3.1, r);
      const side = Math.cos(phase), forward = Math.sin(phase);
      this.wake.add(x, cy, z, this.time, size * 1.07, side * size * 0.33, forward * size * 0.33, 4.1 + size * 0.8);
      if (!air) this.wake.add(x, 0.16, z, this.time, -size * 1.35, -side * size * 0.61, -forward * size * 0.61, 2.6);
      if (size > 1.5) this.wake.add(x, cy, z, this.time, size * 0.82, -side * size * 0.38, -forward * size * 0.38, 5.2);
    }
    this.trauma = Math.min(1, this.trauma + 0.05 + r * 0.07);
    if (style === 'fire' && r > 3.2 && q >= 1) this.flashA = Math.min(1, this.flashA + Math.min(0.25, (r - 3) * 0.08));
  }

  /** n burning chunks flung out of a blast of radius r: they arc, bounce once or twice and burn out (see update) */
  private firebrands(x: number, y: number, z: number, n: number, r: number, face?: number): void {
    for (let i = 0; i < n && this.brands.length < 160; i++) {
      const a = face === undefined ? Math.random() * 6.283 : face + R(-1.37, 1.37), sp = R(2.5, 6.5) + r * 1.4;
      const life = R(0.7, 1.5);
      this.brands.push([x, y, z, Math.cos(a) * sp, R(2.5, 6.5) + r * 0.8, Math.sin(a) * sp, life, life, (0.1 + r * 0.05) * R(0.7, 1.3), Math.random()]);
    }
  }

  /** multi-stage blast for big hulls: chain of secondaries, a rolling fireball and a final cook-off */
  bigExplosion(x: number, z: number, size: number, y = 0, paint?: readonly [number, number, number], air = false,
    deck?: ()=>THREE.Vector3, scorch = true, landAt?:number): number {
    const r = 0.6 + size * 0.7;
    // A walker can lose most of its height between magazine failures.
    // Resolve the machinery deck at ignition, never latch its first pose.
    const ignite=(dx:number,dz:number,radius:number,debris:boolean,q:number)=>{
      const p=deck?.();
      const inside=p ? {y:Math.max((this.surface?.height(p.x+dx,p.z+dz)??0)+.15,p.y),nx:0,nz:0,top:false,internal:true} : undefined;
      this.explosion((p?.x??x)+dx,(p?.z??z)+dz,radius,'fire',y,debris,q,paint,air,inside,scorch);
    };
    ignite(0,0,r,true,1);
    // Ammunition cooks off progressively along a fracture through the hull.
    const stages = size <= 1 ? 0 : Math.min(5, this.lodN((size - 1) * 1.6 / (1 + this.heat.at(x, z) * 0.12)));
    // Keep the first magazine vent immediate. Allow the knee strike
    // and its dust to read separately from the final flash.
    const beat=landAt && stages>1 ? Math.max(.145,(landAt-.45)/(stages-1)) : .145;
    const axis = R(0, 6.283);
    for (let i = 0; i < stages; i++) {
      const t = 0.1 + i * beat + R(0, 0.055);
      const a = axis + R(-0.2, 0.2), d = size * ((i + 0.5) / stages - 0.5);
      const secondary = r * R(0.38, 0.63);
      this.later.push({ t: this.time + t, fn: () => ignite(Math.cos(a)*d, Math.sin(a)*d, secondary, i===0, .56) });
    }
    if (size < 4) return 0;
    const delay = Math.max(.21+stages*.145,landAt ? landAt+.21 : 0);
    this.later.push({ t: this.time+delay, fn: () => ignite(0,0,r*1.13,true,1) });
    return delay;
  }

  /** A hull blown apart (wreck level 2-3): n pieces of scrap up to `reach` cells out that stay on the field, plus a
   *  shower of short-lived fragments. hot: share of glowing (melted) pieces for energy kills. paint: the hull's team
   *  colour (scraps and fragments show it, scorched). */
  scatter(x: number, z: number, y: number, n: number, reach: number, size: number, hot = 0, paint?: readonly [number, number, number]): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, d = reach * Math.sqrt(Math.random()), s = size * R(0.35, 1);
      const melt = Math.random() < hot;
      const tone = melt ? R(0.45, 0.7) : R(0.05, 0.14);
      const rgb = !melt && paint && Math.random() < 0.4 ? _scrapRgb.setRGB(paint[0] * 0.2 + 0.03, paint[1] * 0.2 + 0.03, paint[2] * 0.2 + 0.03) : null;
      this.scrap.add(x + R(-0.3, 0.3) * size, y + R(0.2, 0.6), z + R(-0.3, 0.3) * size, a, d, s, tone, Math.random() < 0.55, rgb);
      if (melt) this.add.emit(x, y + 0.3, z, Math.cos(a) * d * 1.4, R(3, 6), Math.sin(a) * d * 1.4, R(0.6, 1.2), 0.12 + s * 0.3, 0.03, 0, 0.6, -10, 3, RAMPS.ember, this.hdr);
    }
    const nc = this.lodN(n);
    for (let i = 0; i < nc; i++) {
      const a = Math.random() * 6.283, sp = R(2, 5) + reach;
      this.debris.add(x, y + 0.4, z, Math.cos(a) * sp, R(5, 10), Math.sin(a) * sp, size * R(0.3, 0.7), paintChip(paint, this.dirtRgb), Math.random() < 0.5 + hot * 0.5 ? R(0.6, 1) : 0, true);
    }
  }
  /** blackened ground under a wreck / where a unit was vaporised */
  scorchMark(x: number, z: number, r: number): void { this.addScorch(x, z, r); }

  private addScorch(x: number, z: number, r: number): void {
    const wet=this.surface?.loose(x,z)??0;
    const quench=this.biome==='steppe' ? .5+.5*wet : this.biome==='plains' ? .86*wet : 0;
    this.scars.add(x, 0.021, z, this.time, r * R(0.78, 1.05), r * 0.91, quench, Math.random() * 4);
  }

  /* ------------------------------------------------------------------------------------------------ update */

  update(dt: number,air?:Pick<AirShimmer,'add'>): void {
    this.air=air;
    this.lights.update(dt);
    this.time += dt;
    this.scars.update(this.time, this.scorchLife);
    this.wake.update(this.time);
    this.heat.decay(dt);
    for (let i = this.later.length - 1; i >= 0; i--) if (this.later[i].t <= this.time) { const f = this.later[i].fn; this.later.splice(i, 1); f(); }
    // rising flames over the patches share one budget, so a carpet of 160 napalm patches stays affordable
    let area = 0;
    for (const f of this.fields) area += 4 + f.r * f.r * 7;
    const share = Math.min(1, 700 / Math.max(1, area));
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i];
      // Offsetting the first curl keeps simultaneous impacts from
      // releasing every wisp on the same frame, even at low particle LOD.
      if(f.age===0)f.acc=f.seed;
      f.age += dt;
      // flare up on landing, burn steadily, gutter out over the last second
      const fade = Math.min(1, f.left / 1.2) * (0.8 + 0.4 * Math.max(0, 1 - f.age / 0.5));
      // The light jet dribbles a thin film under the hull. Keep the
      // hazard footprint readable without a second white-hot impact.
      const fuel = Math.min(1, f.r / 1.1);
      // One moving draft crosses adjacent pools, opening gaps in a
      // continuous pour. Use world coordinates so a top-up or camera
      // change doesn't restart the motion. The hazard radius stays fixed.
      const x=f.x-this.windX*this.time*3.6, z=f.z-this.windZ*this.time*3.6;
      const draft=.5+.31*Math.sin(1.74*x+.87*z)+.19*Math.sin(2.32*z-1.28*x+this.time*1.5);
      f.k = fuel * fade * Math.min(1, f.age / .12) * (.64+.62*draft);
      f.acc += dt * (4 + f.r * f.r * 7) * share * this.lod * (0.4 + 0.6 * fade) * fuel;
      while (f.acc >= 1) {
        f.acc--;
        const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * f.r;
        const px = f.x + Math.cos(a) * d, pz = f.z + Math.sin(a) * d, edge = 1 - (d / f.r) * 0.45;
        const ground=this.surface?.height(px,pz)??0;
        const updraft = edge*fuel*(.46+.88*draft);
        this.fire.emit(px,ground+.06,pz,this.windX+R(-.17,.17),R(.65,1.37)*updraft,this.windZ+R(-.17,.17),
          R(.32,.66),R(.22,.4)*(.6+.4*fade)*updraft,R(.08,.16),R(-2,2),1.2,.4,8,RAMPS.flame,this.hdr*fuel*(.5+.54*draft));
        if (Math.random() < .18) this.puff(px,ground+.32*updraft,pz,this.windX+R(-.1,.1),R(.6,1.2),this.windZ+R(-.1,.1),
          R(1.4,2.4),.25,.9,R(-.5,.5),.4,0,1+(Math.random()<.5?1:0),RAMPS.smoke);
        if (Math.random() < 0.1) this.add.emit(px, ground+.2, pz, R(-0.4, 0.4), R(1, 2.5), R(-0.4, 0.4), R(0.5, 1), 0.04, 0.02, 0, 0.5, 0.5, 3, RAMPS.ember, this.hdr);
      }
    }
    this.groundFire.set(this.fields, this.time, this.hdr,this.windX,this.windZ);
    for (let i = this.radZones.length - 1; i >= 0; i--) {
      const f = this.radZones[i];
      f.left -= dt;
      if (f.left <= 0) { this.radZones.splice(i, 1); continue; }
      const fade = Math.min(1, f.left / 3);
      f.acc += dt * (6 + f.r * f.r * 2.5) * this.lod * fade;
      while (f.acc >= 1) {
        f.acc--;
        const a = Math.random() * 6.283, d = (Math.random()<.44 ? R(.92,1) : Math.sqrt(Math.random())) * f.r;
        const px = f.x + Math.cos(a) * d, pz = f.z + Math.sin(a) * d;
        const ground=this.surface?.height(px,pz)??0;
        this.add.emit(px,ground+.13,pz,this.windX*.48,R(.28,.95),this.windZ*.48,R(.78,1.95),R(.067,.119),.017,0,.21,.34,3,RAMPS.rad,this.hdr);
        if (Math.random()<.22) this.alpha.emit(px,ground+.23,pz,this.windX,.18,this.windZ,
          R(1.52,2.71),.63,R(2.4,3.3),R(-.3,.3),.35,0,1+(Math.random()<.5?1:0),RAMPS.radHaze);
      }
    }
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.left -= dt;
      if (s.left <= 0) { this.smokes.splice(i, 1); continue; }
      s.acc += dt * (8 + s.r * 4) * this.lod;
      while (s.acc >= 1) {
        s.acc--;
        const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * s.r;
        const px=s.x+Math.cos(a)*d, pz=s.z+Math.sin(a)*d;
        this.alpha.emit(px, (this.surface?.height(px,pz)??0)+R(.15,.6), pz, R(-0.2, 0.2), R(0.05, 0.25), R(-0.2, 0.2), R(1.5, 2.6), s.r * 0.3, s.r * 0.55, R(-0.4, 0.4), 0.3, 0, 1 + (Math.random() < 0.5 ? 1 : 0), RAMPS.screen);
      }
    }
    for (let i = dt>0 ? this.brands.length - 1 : -1; i >= 0; i--) {
      const b = this.brands[i];
      b[6] -= dt;
      if (b[6] <= 0) { this.brands[i] = this.brands[this.brands.length - 1]; this.brands.pop(); continue; }
      b[4] -= 11 * dt;
      const dr = Math.exp(-0.8 * dt);
      b[3] *= dr; b[5] *= dr;
      b[0] += b[3] * dt; b[1] += b[4] * dt; b[2] += b[5] * dt;
      const floor = (this.surface?.height(b[0],b[2])??0)+.05;
      if (b[1] < floor) { b[1] = floor; b[4] = b[4] < -1.5 ? -b[4] * 0.3 : 0; b[3] *= 0.5; b[5] *= 0.5; }
      const k = Math.min(1, b[6] / (b[7] * 0.6)), s = b[8] * (0.4 + 0.6 * k);
      // Only the travelling metal stays incandescent. Balance the
      // exposure for overlapping shutter samples at high refresh rates.
      this.add.emit(b[0], b[1], b[2], b[3], b[4], b[5], 0.042, s * 0.71, s * 0.18,
        0, 1, -11, 3, RAMPS.ember, this.hdr * (.34+.58*k)*Math.min(1,dt*39));
      const rate = 36 * this.lod;
      b[9] += dt * rate;
      while (b[9] >= 1) {
        b[9]--;
        // Centre each wisp on the swept arc. Its tangent belongs to
        // the fragment, its velocity to the wind, like a motor trail.
        const back = Math.min(b[7]-b[6],(b[9]+.5)/rate);
        const bx = b[0] - b[3] * back, bz = b[2] - b[5] * back;
        const by = Math.max((this.surface?.height(bx,bz)??0)+.05, b[1] - b[4] * back - 5.5 * back * back);
        const sweep=.61/rate;
        this.alpha.emit(bx,by,bz,this.windX*.63,R(.08,.26),this.windZ*.63,R(.33,.63),
          s*.94,s*1.93,R(-.5,.5),.5,0,11,RAMPS.smoke,1,b[3]*sweep,(b[4]+11*back)*sweep,b[5]*sweep);
      }
    }
    this.thermal.flush(this.time,this.hdr);
    this.channels.update(dt, this.hdr, this.cutter,this.projector,this.voidStrike);
    this.add.update(dt);
    this.fire.update(dt);
    this.alpha.update(dt);
    this.rings.update(dt);
    this.aoe.update(dt, this.eye);
    this.pools.update(dt);
    this.debris.update(dt);
    this.scrap.update(dt);
    this.rails.update(dt);
    this.beams.begin(this.time);
    // Process in firing order. A child uses the live armor point just
    // updated by its parent. Compact once even during a storm barrage.
    let kept=0;
    for (const f of this.bolts) {
      f.age=f.age<0 ? 0 : f.age+dt;
      const elapsed=f.age-(f.link?.delay??0);
      if (elapsed>=f.life || f.blocked?.()) continue;
      if (f.emitter) {
        const tip=f.emitter();
        if (!tip) continue;
        f.a.copy(tip);
      }
      this.bolts[kept++]=f;
      if (elapsed<0) continue;
      const hit=f.contact?.(f.a);
      if (hit) f.b.copy(hit);
      const t=elapsed/f.life, path=f.path;
      const power=arcEnergy(t)*this.hdr;
      const pins=this.electrodes, axis=this.ionAxis, n=f.electrodes?.(pins,axis)??0;
      const join=f.link && f.emitter ? this.arcLens.draw(this.beams,f.load??arcLoad('tesla'),
        pins,n,axis,f.tube??0,f.a,f.b,f.w,f.r,f.g,f.bColor,t,power,
        this.eye.distanceTo(f.a)*fxView.uPxK.value) : f.a;
      if (f.link && f.flare>0) {
        const a=f.a,b=f.b,s=f.flare,color=_rc.setRGB(f.r,f.g,f.bColor);
        this.arcStrike(b.x,b.y,b.z,a,s,color);
        if (f.emitter) {
          const p=this.arcLens.origin;
          this.lights.pulse(this.eye,p.x,p.y,p.z,.25+s*3,.07,color,this.hdr*(.19+s*.48));
        }
        f.flare=0;
      }
      if (f.link) {
        // The victim moves while the chain progresses. Track the hot
        // point through the return stroke, keeping later jumps legible.
        const r=.107+f.w*15, k=power*(f.link.source ? 2.08 : 1.78);
        this.beams.corona(f.b.x,f.b.y,f.b.z,r,f.r*k,f.g*k,f.bColor*k);
      }
      if (!path.project(join,f.b,t)) continue;
      const p=path.xyz;
      for(let j=1;j<path.count;j++) {
        const main=j<path.spine;
        const tail=main ? 1 : 1-((j-path.spine)%4)*.22;
        const w=f.w * (main ? 2.92 : 1.74*tail);
        const k=power * (main ? (f.link ? (f.link.source ? 1.87 : 2.07) : 1.55) : 1.21*tail);
        const a=path.parent(j)*3,b=j*3;
        this.beams.seg(p[a],p[a+1],p[a+2],p[b],p[b+1],p[b+2],w,
          (.046+f.r)*k,(.095+f.g)*k,(.18+f.bColor)*k,0,main?-1:-.74);
      }
    }
    this.bolts.length=kept;
    this.drawPrimers();
    this.beams.end();
  }

  dispose(): void {
    this.disposed = true;
    this.rails.dispose();
    this.channels.dispose();
    this.thermal.dispose();
    this.add.dispose(); this.fire.dispose(); this.alpha.dispose(); this.groundFire.dispose();
    this.wake.dispose(); this.scars.dispose();
    this.atlas.dispose(); this.noise.dispose();
    (this.rings.mesh.material as THREE.ShaderMaterial).dispose();
  }
}

const _col = new THREE.Color();
