// Procedural stylized 3D weapons for every ModuleDef (src/shared/parts.ts), by visual family / mount class / calibre.
// Turret frame: +X = muzzle direction, +Y = up, origin on the deck at the turret ring centre.
// Static parts are merged into one mesh per material per rig group (yaw / pitch / recoil / spin).
//
// SIZING (see src/client/render/weaponsize.ts):
//   housing diameter D = weaponD(mod) x unit scale: a band per size tier (S < M < M-heavy < L < XL) placed by calibre
//   and weight, so a 75 mm gun is always bigger than a 40 mm one and no M weapon outgrows an L one.
//   barrel radius from the real calibre (boreOf(mm)), barrel length from the family x D; bigger calibre = fatter, longer.
// FAMILIES live in weapons/*.ts (guns, launchers, energy, melee, utility); weapons/wkit.ts holds the shared kit.

import * as THREE from 'three';
import { DRAW_D, unitWeaponScale } from '../../shared/mountgeo.ts';
import { moduleTier } from '../../shared/parts.ts';
import type { ModuleDef, MountClass } from '../../shared/types.ts';
import { CLASS_RANK, boreOf, calibreMm, classPos, weaponD } from '../render/weaponsize.ts';
import type { Kit } from './materials.ts';
import { Bld, geoDetail, loft, type P2 } from './geo.ts';
import { accent, deckRing, finishHousing, openBearing, type WCtx } from './weapons/wkit.ts';
import { buildGun } from './weapons/guns.ts';
import { buildLauncher } from './weapons/launchers.ts';
import { cassettes } from './weapons/cassettes.ts';
import { buildEnergy } from './weapons/energy.ts';
import { buildMelee } from './weapons/melee.ts';
import { buildUtility } from './weapons/utility.ts';
import { limitPitch } from './pitchStops.ts';
import { blades } from './weapons/blades.ts';
import { arc, artillery, carbine, cradle, emitter, flame, lens, railDriver, rotary } from './weapons/w2500.ts';

export interface Turret {
  /** yaw group: rotate .rotation.y for traverse */
  yaw: THREE.Group;
  /** Hard stops on the hull race in radians, measured from the nose
   * toward +Z. Unlike a wrist, it must go through the front to change sides. */
  sweep?: readonly [min:number,max:number];
  /** Maximum downward angle in radians at the current traverse cosine.
   * The drive hits this stop before the tube can enter its own roof. */
  depression?: (cosine:number, hostPitch?:number)=>number;
  /** The lower gun under a roof mount. Its live elevation drives the
   * interlock through the shared forward sector. */
  clearancePitch?: THREE.Group;
  /** A belly gun clears the fuselage at this maximum upward angle. */
  elevation?: (cosine:number)=>number;
  /** Rising breech. At positive elevations the cradle bears on a second
   * shaft behind the main pin. Its horizontal travel is along the bore. */
  rocker?: { rest:number; arm:number };
  /** Dorsal missile rails eject above the nose before guidance takes over. */
  exitPitch?: number;
  /** A suspended launcher ejects below the wing before turning toward
   * an elevated target. A gun on the same fork needs a direct sightline. */
  ventralCeiling?: (cosine:number)=>number;
  /** A secondary trunnion turns relative to this common race. The
   * clearance cam beneath it follows the race's hull-relative angle. */
  table?: THREE.Group;
  /** The sight must look over the outer cheek at this radius. Both
   * dimensions are in hull space, before the game scale is applied.
   * A contoured glacis can change the radius with signed table yaw. */
  apron?: { radius:number | ((yaw:number)=>number); level:number };
  atStop?: boolean;
  /** A paired arm has its own horizontal trunnion. Train the shared
   * torso on the target and converge at this pin instead of the waist. */
  shoulderArc?: number;
  /** pitch group (barrels hang off this) */
  pitch: THREE.Group;
  /** barrel assembly that kicks back on firing */
  recoil: THREE.Group;
  second?: THREE.Group;
  action?: THREE.Group;
  travel?: [number, number, number];
  /** Outward travel of a powered cutter ram on contact. */
  thrust?: number;
  /** Resting depression on a two-stage breaching tool. */
  cutterDip?: number;
  /** Electrodes draw their peak current at the end of a lunge. */
  poweredContact?: boolean;
  /** Travel stop for a tracked ram, and rotation of a closing grapple. */
  ramLimit?: number;
  bite?: number;
  /** A covered return lets the visible cutting run repeat by one tooth. */
  chain?: { radius: number; teeth: number };
  cycle?: ShotCycle;
  secondCycle?: ShotCycle;
  /** Local to the live turret, never its shared geometry. */
  heat?: number;
  /** Slow thermal load of a ballistic tube, independent of vent pressure. */
  boreHeat?: number;
  charge?: number;
  feed?: number;
  /** Fraction of visible magazine positions vacated on this receiver. */
  spent?: number;
  /** Time remaining in the ammunition transfer stroke. */
  feedLeft?: number;
  feedTime?: number;
  muzzles: THREE.Object3D[];
  /** Live contacts around a single electrical aim point, in muzzle coordinates. */
  electrodes?: THREE.Vector3[];
  /** spinning barrel cluster (gatling), saw disc or drill: rotated about its local X */
  spin?: THREE.Object3D;
  /** visible ammunition (warheads in a launcher's cells, a missile on its erector, bombs on a rack): the renderer
   *  hides it when the weapon fires and shows it again once reloaded */
  ammo?: THREE.Object3D;
  /** Inside diameter of the muzzle in model units, before battlefield scaling. */
  boreDiameter?: number;
  /** Physical round before the unit scale is applied. Open rails expose the whole casing. */
  store?: { length: number; diameter: number; exposed: boolean; ejector?: number };
  /** Cyclic rate (rounds/s) supplied by a live rotary weapon drive. */
  rotaryRate?: number;
  /** Angular velocity (rad/s) of the rotating cluster or tool. */
  spinV: number;
  /** spin rate at rest: 0 for rotary barrels (a parked gatling holds still), a slow idle for saw discs / drills */
  idleSpin: number;
  /** weapon fires fixed forward (aircraft hardpoints) */
  fixed: boolean;
  /** weapon pod riding another turret (index into the unit's turrets): it turns with its host and aims only a little
   *  on its own (aimPod) */
  host?: number;
  /** Elevated remote station with clearance to traverse independently. */
  roofRing?: boolean;
  /** A twin saddle shares traverse, but each receiver has its own recoil and elevation. */
  coupled?: boolean;
  /** visual projectile style */
  shot: 'tracer' | 'shell' | 'beam' | 'orb' | 'rocket' | 'flame' | 'none';
  /** cooldown seconds between visual shots */
  rate: number;
  /** turret radius (cells) */
  r: number;
  /** triangle count (for stats) */
  tris: number;
}

const GUNS = new Set(['gun', 'gatling', 'shotgun', 'cannon', 'gauss', 'sniper', 'rail', 'flak', 'pointdef']);
const LAUNCH = new Set(['rocketPod', 'missileRack', 'cruise', 'mortar', 'artillery', 'charge']);
const ENERGY = new Set(['laser', 'heatray', 'plasma', 'flamer', 'tesla', 'emp', 'slowbeam', 'gravity']);
const MELEE = new Set(['saw', 'chainsaw', 'hammer', 'claw', 'blade', 'drill', 'prod', 'ram']);

/** Unit-size scale applied to reference weapon sizes (bigger hulls carry proportionally bigger hardware). */
// Share the bearing diameter with seat placement, socket previews and firing origins.
export { DRAW_D };
/** reference cells -> drawn cells for ground weapons (DRAW_D M 1.5 over the M band middle 0.52) */
export const DRAW_K = 1.5 / 0.52;
/** drawn barrel radius of a ground weapon (cells): what its rounds / rockets / beams are sized from */
export const drawnBore = (mod: ModuleDef, cls: MountClass = mod.mount): number =>
  Math.max(boreOf(calibreMm(mod)) * 0.4 * DRAW_K, (DRAW_D[cls] / 2) * 0.075);

export const unitScale = unitWeaponScale;

/** `cls` overrides the size class (a utility shrunk to a smaller hardpoint). */
/** `drawD` (cells) fixes the housing diameter: ground units pass their size class's drawn size (units3d DRAW_D), so a
 *  class's housing is the same on every hull; bores (calibre) and barrel lengths (class position) still vary per
 *  weapon on top of it, scaled by the same drawing scale. Without it, hull scale and the mount fit factor apply (aircraft and arms). */
export function buildTurret(mod: ModuleDef, S: number, kit: Kit, fixed = false, cls?: MountClass, drawD = 0, fit = 1): Turret {
  const ov = cls && cls !== mod.mount ? cls : undefined;
  // drawing scale: reference cells -> drawn cells (one global factor for every ground weapon, hull size for aircraft)
  const kS = drawD ? DRAW_K : unitScale(S) * fit;
  const D = drawD || weaponD(mod, ov) * kS;
  const mainL = 0;
  const r = D / 2;
  const yaw = new THREE.Group(), pitch = new THREE.Group(), recoil = new THREE.Group();
  yaw.add(pitch); pitch.add(recoil);
  const t: Turret = { yaw, pitch, recoil, muzzles: [], fixed, shot: 'tracer', rate: 0.5, r, tris: 0, spinV: 0, idleSpin: 0 };
  let spinG: THREE.Group | null = null;
  const C: WCtx = {
    b: new Bld(), p: new Bld(), rc: new Bld(), second: new Bld(), action: new Bld(), sp: new Bld(), am: new Bld(), kit, mod, r, D,
    c: classPos(mod, ov), tier: (ov ? CLASS_RANK[ov] : moduleTier(mod)) as WCtx['tier'], nb: mod.barrels ?? 1,
    // armour level of the weapon body by its size class only (a weapon looks the same on every hull): small weapons
    // are slim exposed guns, medium ones get side pods and a sensor, large / titan weapons the full armoured body
    arm: ((t) => (t <= 1 ? 0.15 : t <= 2 ? 0.5 : t <= 4 ? 0.85 : 1))(ov ? CLASS_RANK[ov] : moduleTier(mod)),
    // stylized but gun-like: barrel radius ~0.4 x the true bore width (long slim tubes read as machines, fat pipes as
    // toys), never thinner than 7.5% of the housing radius so it survives a small screen
    bore: Math.max(boreOf(calibreMm(mod)) * 0.4 * kS, r * 0.075),
    y0: fixed ? 0 : r * 0.1, fixed, mainL, bv: Math.max(0.004, r * 0.05), t,
    muzzle: (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); recoil.add(o); t.muzzles.push(o); },
    spin: (axis = 'x', at = [0, 0, 0]) => {
      spinG = new THREE.Group();
      if (axis === 'z') { const holder = new THREE.Group(); holder.rotation.y = -Math.PI / 2; holder.position.set(...at); holder.add(spinG); recoil.add(holder); }
      else { spinG.position.set(...at); recoil.add(spinG); }
      t.spin = spinG;
    },
  };
  C.b.segMax = C.p.segMax = C.rc.segMax = C.second.segMax = C.action.segMax = geoDetail() >= 1 ? 24 : S >= 2 ? 16 : 10;
  const v = mod.visual;
  if (MELEE.has(v)) t.idleSpin = t.spinV = 6;
  if (!fixed && v !== 'plate' && !MELEE.has(v)) deckRing(C);

  // year-2500 families (weapons/w2500.ts) take precedence over the older modern-weapon builders
  const W25 = v === 'gatling' ? rotary : v === 'rocketPod' || (v === 'missileRack' && C.nb > 2) ? blades : v === 'tesla' ? arc : v === 'laser' ? lens : v === 'plasma' ? cradle : v === 'flamer' ? flame : v === 'rail' ? railDriver
    : v === 'gun' || v === 'shotgun' || v === 'flak' || v === 'pointdef' || v === 'sniper' ? carbine
    : v === 'mortar' || v === 'artillery' ? artillery
    : v === 'heatray' || v === 'emp' || v === 'slowbeam' || v === 'gravity' ? emitter : null;
  if (mod.id === 'mlrs' || mod.id === 'missilebattery') cassettes(C);
  else if (W25) W25(C);
  else if (GUNS.has(v)) buildGun(C);
  else if (LAUNCH.has(v)) buildLauncher(C);
  else if (ENERGY.has(v)) buildEnergy(C);
  else if (MELEE.has(v)) buildMelee(C);
  else buildUtility(C);
  // Giant ground mounts supply their own fork on the completed yaw
  // frame. Retain the same pivot and keep the ordinary yoke in previews.
  finishHousing(C, S >= 4 && drawD > 0 && openBearing(mod, r));

  // team accent: a stripe on the housing's left cheek for weapons that did not place their own
  if (!fixed && t.shot !== 'none' && !C.acc) accent(C, -r * 0.3, C.y0 + r * 0.42, -r * 0.42, r * 0.36, r * 0.07);

  const tris0 = C.b.tris;
  C.b.mount(yaw);
  C.p.mount(pitch);
  if (C.mh && mod.kind === 'weapon') {
    // Receiver serials share the hull stencil attribute. Negative height
    // selects the small side-only version in the common material.
    let serial = 0;
    for (const c of mod.id) serial = (serial * 31 + c.charCodeAt(0)) % 90;
    const { l, h } = C.mh;
    for (const part of pitch.children) if (part instanceof THREE.Mesh && part.material === kit.uber) {
      const pump = mod.visual === 'plasma' && mod.id !== 'annihilator';
      const data = new Float32Array([pump ? -l * 0.35 : -l * 0.27, h * 0.056, -h * 0.195, serial + 10]);
      part.geometry.setAttribute('sdb', new THREE.InstancedBufferAttribute(data, 4, false, 65535));
    }
  }
  C.rc.mount(recoil);
  if (hasGeo(C.second)) {
    const slide = t.second = new THREE.Group();
    pitch.add(slide);
    C.second.mount(slide);
    slide.add(t.muzzles[1]);
  }
  if (C.travel && hasGeo(C.action)) {
    const action = t.action = new THREE.Group();
    pitch.add(action);
    C.action.mount(action);
    t.travel = C.travel;
  }
  if (spinG) C.sp.mount(spinG);
  if (C.am.tris || hasGeo(C.am)) { const ag = new THREE.Group(); recoil.add(ag); C.am.mount(ag); t.ammo = ag; }
  t.tris = C.b.tris - tris0 + C.p.tris + C.rc.tris + C.sp.tris + C.am.tris + C.action.tris + C.second.tris;
  return t;
}

/** Fit the working gun about its physical trunnion. The ring and through-pin
 * remain socket-sized, including on torsos that supply their own bearings.
 * Equal radial scales preserve circular bores and the rotary spin plane.
 * The muzzle, ammunition and both recoil slides inherit the same transform. */
export function fitOrdnance(t: Turret, mod: ModuleDef, length: number, width: number, hull = ''): void {
  if (mod.kind !== 'weapon' || mod.projectile === 'melee' || mod.visual === 'charge') return;
  const v = mod.visual;
  const pod = v === 'rocketPod' || v === 'missileRack' || v === 'cruise';
  const axial = v === 'rail' || v === 'sniper' || v === 'gauss' || v === 'artillery';
  // On narrow decks leave more daylight around the moving breech. Short,
  // broad launch packs need enough height for their cells above the yoke.
  const section = ({ S: 0.91, M: 0.86, L: 0.79, XL: 0.71 })[mod.mount];
  const envelope = Math.min(1, 0.51 * width / (2 * t.r));
  const radial = Math.max(pod ? 0.85 : 0, section * (0.84 + 0.16 * envelope));
  // A long spinal accelerator keeps more of its reach than a beam emitter
  // or a stubby close-support rotary. Short decks trim the overhang first.
  const room = Math.min(1, length / (4 * t.r));
  const reach = pod ? radial : section * (0.8 + 0.2 * room) * (axial ? 1.075 : v === 'gatling' ? 0.955 : 1);
  // Deep bows, recessed arm sockets and plows mask short weapons in plan
  // view. Preserve the socket and recoil axis and clear only the working
  // assembly. Long guns already project beyond these silhouettes.
  const mast = mod.id === 'stormcore' || mod.id === 'stormtower';
  if (mast) {
    const recessed = hull === 'monolith' || hull === 'broodmother';
    t.pitch.scale.setScalar(recessed ? 1.18 : 1);
    return;
  }
  let extension = 1, girth = 1;
  if (!axial) {
    switch (hull) {
      case 'dreadnought': extension = 1.49; girth = 1.36; break;
      case 'arachnid': extension = 1.36; girth = 1.19; break;
      case 'riot': extension = 1.78; girth = 1.21; break;
      case 'juggernaut': extension = 1.31; girth = 1.14; break;
      case 'strider': extension = 1.33; girth = 1.12; break;
      case 'striker': if (pod) extension = 1.14; break;
    }
  }
  if (hull === 'hunter' && mod.mount === 'S' && axial) {
    extension = 1.46;
    girth = 1.17;
  }
  // The siege carriage has a particularly narrow track gauge, which
  // constrains paired breeches laterally but leaves ample barrel length.
  if (hull === 'siegeplat' && axial) extension = Math.min(1.84, Math.max(1, .755 / t.r));
  t.pitch.scale.set(reach * extension, radial * girth, radial * girth);
}

/** Slew a turret's yaw toward a target given in the owning unit's local XZ plane (x fwd, z right). Returns the remaining error (rad). */
export function aimTurret(t: Turret, lx: number, lz: number, dt: number, rate = 3): number {
  if (t.fixed) return 0;
  const want = -Math.atan2(lz - t.yaw.position.z, lx - t.yaw.position.x);
  const raw = want - t.yaw.rotation.y;
  const diff = t.sweep
    ? THREE.MathUtils.clamp(want, -t.sweep[1], -t.sweep[0]) - t.yaw.rotation.y
    : Math.atan2(Math.sin(raw), Math.cos(raw));
  t.yaw.rotation.y += diff * Math.min(1, dt * rate);
  if (t.shoulderArc) {
    const range = Math.hypot(lx-t.yaw.position.x,lz-t.yaw.position.z);
    const pin = t.pitch.position;
    const angle = THREE.MathUtils.clamp(Math.atan2(pin.z,range-pin.x),-t.shoulderArc,t.shoulderArc);
    t.pitch.rotation.y += (angle-t.pitch.rotation.y)*Math.min(1,dt*rate);
  }
  if (t.depression || t.elevation || t.apron) limitPitch(t,t.pitch.rotation.z);
  return Math.abs(t.sweep ? raw : diff);
}
/** Aim a pod riding a host turret: the pod's yaw is relative to the host, so it takes the wanted unit-local angle
 *  (0 = forward, +ve toward +z) minus the host's traverse, clamped to +-0.4 rad for side brackets. Returns the remaining error (rad). */
export function aimPod(t: Turret, hostYaw: number, localAngle: number, dt: number, rate = 3): number {
  if (t.coupled) return 0;
  let want = -localAngle - hostYaw;
  want = Math.atan2(Math.sin(want), Math.cos(want));
  if (t.shoulderArc) {
    const stop = t.sweep
      ? THREE.MathUtils.clamp(want,-t.sweep[1],-t.sweep[0])
      : THREE.MathUtils.clamp(want, -t.shoulderArc,t.shoulderArc);
    t.yaw.rotation.y += (stop-t.yaw.rotation.y)*Math.min(1,dt*rate);
    if (t.depression || t.elevation || t.apron) limitPitch(t,t.pitch.rotation.z);
    return Math.abs(want-t.yaw.rotation.y);
  }
  if (t.roofRing) {
    const delta = want - t.yaw.rotation.y;
    const arc = Math.atan2(Math.sin(delta), Math.cos(delta));
    t.yaw.rotation.y += arc * Math.min(1, dt * rate);
    if (t.depression || t.elevation || t.apron) limitPitch(t,t.pitch.rotation.z);
    return Math.abs(arc) * (1 - Math.min(1, dt * rate));
  }
  const tgt = Math.max(-0.4, Math.min(0.4, want));
  t.yaw.rotation.y += (tgt - t.yaw.rotation.y) * Math.min(1, dt * rate);
  if (t.depression || t.elevation || t.apron) limitPitch(t,t.pitch.rotation.z);
  return Math.abs(want - t.yaw.rotation.y);
}
interface ShotCycle {
  age: number;
  duration: number;
  stroke: number;
  from: number;
  contactPitch?: number;
  // A drill must hold pressure between damage ticks and withdraw once.
  dwell?: number;
  fromPitch?: number;
}

function ease(t: number): number {
  const x = Math.max(0, Math.min(t, 1));
  return x * x * (3 - 2 * x);
}

/** The simulation owns the instant of discharge. Run up while the mount
 * has a target, retard on disarm and spin down without stopping abruptly. */
export function prepareWeapon(t: Turret, cooldown: number, tracking: boolean, reloading: boolean, dt: number, focus?:number|null, preheat=0, flash=0, accelerator=false): void {
  if (t.heat === undefined) return;
  const active = tracking && !reloading;
  const energy = t.shot === 'beam' || t.shot === 'orb';
  const lead = energy ? .64 : .38;
  // A continuous projector opens its thermal shutters in proportion
  // to the sustained draw. Its damage interval is not a loading cycle.
  // Null prepositions an idle optic. Undefined uses a normal cycle.
  const ready=(energy||accelerator)&&!reloading ? preheat*(focus===null?.19:1) : 0;
  const demand = !active ? ready : focus===undefined ? ease(1 - cooldown / lead)
    : focus===null ? .19 : .38+.62*focus;
  if(active && focus!=null) t.heat=Math.max(t.heat,.21+.79*focus);
  // The cooldown has already rolled over on the firing frame. Use
  // the same flash as the shot, including fast-forwarded playback.
  // Continuous optics must retain lock strength between damage ticks.
  const level = Math.max(t.charge ?? 0, energy && focus===undefined ? flash : 0);
  if (level || demand) {
    const charge = level + (demand - level) * (1 - Math.exp(-dt * (demand > level ? 16 : 8)));
    t.charge = charge < .001 ? 0 : charge;
  }
  if (t.spin && t.rotaryRate === undefined && !t.idleSpin && demand) {
    t.spinV = Math.max(t.spinV, demand * 15);
  }
  // Long magazine changes also drive the breech. The final 15 percent
  // close and lock the block even during an idle tactical reload.
  if (reloading && cooldown > 0 && !t.feedLeft) {
    t.feedTime = t.feedLeft = cooldown;
  }
}

/** Start at the current slide position, including when firing again during run-out.
 * Optional work per trigger heats the steel independently of the travel stop. */
export function recoilKick(t: Turret, k = 1, rate = 9, barrel = 0, energy?: number, unitScale = 1): void {
  const second = t.second && barrel % 2 === 1;
  const slide = second ? t.second! : t.recoil;
  const key = second ? 'secondCycle' : 'cycle';
  const state = t[key] ??= { age: 0, duration: 0, stroke: 0, from: 0 };
  state.age = 0;
  state.duration = Math.max(0.085, Math.min(0.88, 1.92 / rate, t.rate * 0.96));
  state.stroke = t.thrust ? -t.thrust : Math.min(t.r * 0.62, t.r * 0.225 * k);
  state.from = slide.position.x;
  state.contactPitch = undefined;
  if(t.ramLimit){
    state.fromPitch=t.pitch.rotation.z;
    state.dwell=t.spin ? Math.max(.206,t.rate+.048) : t.bite ? .128 : .104;
    state.duration=state.dwell + (t.bite ? .272 : .233);
  }
  if (t.rotaryRate === undefined) t.spinV = 30;
  if (t.heat !== undefined && t.shot !== 'none') {
    const hot = t.shot === 'beam' || t.shot === 'orb';
    const impulse = t.shot === 'rocket' ? .22 : t.rate < .13 ? .155 : hot ? .44 : .57;
    t.heat = Math.min(1, t.heat + impulse);
    // Recoil and vent pressure respond immediately. The larger mass
    // of a steel liner takes repeated rounds to reach incandescence.
    // Firing alternating bores distributes that energy over the bank.
    if(t.shot==='tracer' || t.shot==='shell'){
      const mass=Math.sqrt(Math.max(1,t.muzzles.length));
      let input=.032+Math.min(.134,t.rate*.131);
      const diameter=(t.boreDiameter??0)*unitScale;
      if(diameter>0 && energy!==undefined && energy>=0 && Number.isFinite(energy)){
        // A wider liner absorbs the same charge in more metal. Allow for
        // the chamber at small calibres and limit the change to ±30% so
        // even a hot first round leaves the steel dark.
        const capacity=6+1000*diameter;
        input*=1+.3*(energy-capacity)/(energy+capacity);
      }
      t.boreHeat=Math.min(1,(t.boreHeat??0)+input/mass);
    }
    if (t.rate > .35) t.charge = 0;
    if (t.shot !== 'rocket') {
      t.feedTime = t.feedLeft = Math.min(1.92, Math.max(.095, t.rate * .68));
    }
  }
}

// Fast recoil into the buffer, brief dwell, then a controlled return. Use
// elapsed time so a dropped frame cannot leave a slide stranded or overshoot.
function advanceSlide(s: ShotCycle | undefined, slide: THREE.Group, dt: number): number {
  if (!s || s.age >= s.duration) return 0;
  const before = s.age, stop = Math.min(0.042, s.duration * 0.17);
  s.age = Math.min(s.duration, s.age + dt);
  // A low display rate can step over the brief dwell. Show the fully
  // extended tool for that sample without slowing the recovery clock.
  const peak = s.stroke < 0 && before < stop && s.age >= stop && s.age < s.duration;
  const u = (peak ? stop : s.age) / s.duration;
  const hit = ease(s.age / stop);
  const recovery = s.dwell
    ? ease((u * s.duration - s.dwell) / (s.duration - s.dwell))
    : ease((u - 0.21) / 0.79);
  slide.position.x = (s.from * (1 - hit) - s.stroke * hit) * (1 - recovery);
  // Feed and ejection mechanisms lag the barrel and lock before it returns.
  return ease((u - 0.13) / 0.22) * (1 - ease((u - 0.56) / 0.31));
}

export function recoilRelax(t: Turret, dt: number): void {
  let opening = advanceSlide(t.cycle, t.recoil, dt);
  if (t.second && t.cutterDip !== undefined && t.cycle) {
    // Equal draw on the two nested pistons keeps both stages captured.
    const dx = t.recoil.position.x;
    t.second.position.x = dx * .5;
    const reach = ease(-dx / t.cycle.stroke);
    if(t.poweredContact && t.heat!==undefined)t.heat=Math.max(t.heat,reach*reach);
    const s=t.cycle;
    const contact=s.contactPitch ?? t.cutterDip;
    if(s.dwell){
      // The guide rides out before the head settles back into the trench.
      // A second bite starts exactly at the previous pitch, mid-stroke.
      const settle=ease((s.age-s.dwell-.048)/(s.duration-s.dwell-.048));
      const angle=THREE.MathUtils.lerp(s.fromPitch ?? t.cutterDip,contact,ease(s.age/.042));
      t.pitch.rotation.z=THREE.MathUtils.lerp(angle,t.cutterDip,settle);
    }else t.pitch.rotation.z=THREE.MathUtils.lerp(t.cutterDip,contact,reach);
    if (t.bite && t.action) t.action.rotation.z = -t.bite * ease((reach - .32) / .68);
  } else if (t.second) opening = Math.max(opening, advanceSlide(t.secondCycle, t.second, dt));
  if (t.heat) {
    t.heat *= Math.exp(-dt * (t.poweredContact ? 7.3 : t.rate < .24 ? 1.28 : .81));
    if (t.heat < .002) t.heat = 0;
  }
  if(t.boreHeat){
    t.boreHeat*=Math.exp(-dt*.236);
    if(t.boreHeat<.003)t.boreHeat=0;
  }
  if (t.feedLeft && t.feedTime) {
    t.feedLeft = Math.max(0, t.feedLeft - dt);
    const phase = 1 - t.feedLeft / t.feedTime;
    // Magazine indexing begins once the slide has picked up the latch.
    // Lock the breech after the transfer shoe is back in battery.
    t.feed = ease((phase - .14) / .34) * (1 - ease((phase - .56) / .32));
    opening = Math.max(opening, ease((phase - .1) / .14) * (1 - ease((phase - .85) / .15)));
  }
  if (t.action && t.travel) {
    if (opening) t.action.position.fromArray(t.travel).multiplyScalar(opening);
    else t.action.position.set(0, 0, 0);
  }
  if (t.spin) {
    if (t.rotaryRate !== undefined) {
      // Advance one chamber per round, including the quarter-rate start.
      // The sim already models spool-down. Coast the last fraction to rest
      // when power cuts, without snapping the bearing to a home angle.
      t.spinV = t.rotaryRate > 0 && t.muzzles.length ? 2 * Math.PI * t.rotaryRate / t.muzzles.length
        : t.idleSpin + (t.spinV - t.idleSpin) * Math.exp(-dt * 14);
    } else {
      const coasting = t.cycle && t.cycle.age < t.cycle.duration * 0.55;
      if (!coasting) t.spinV = t.idleSpin + (t.spinV - t.idleSpin) * Math.exp(-dt * 2.5);
    }
    if (Math.abs(t.spinV - t.idleSpin) < 0.05) t.spinV = t.idleSpin;
    t.spin.rotation.x = (t.spin.rotation.x + dt * t.spinV) % (Math.PI * 2);
    if (t.chain && t.action) {
      const pitch = 2 * Math.PI / t.chain.teeth;
      t.action.position.x = -(t.spin.rotation.x % pitch) * t.chain.radius;
    }
  }
}

/** a builder holds geometry not yet mounted */
const hasGeo = (B: Bld): boolean => (B as unknown as { m: Map<unknown, unknown[]> }).m.size > 0;

export { loft };
export type { P2 };
