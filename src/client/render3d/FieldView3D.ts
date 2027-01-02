import { driveTrail } from './driveTrail.ts';
import { AirframeContact } from './airframeContact.ts';
import { RepulsorWake } from './repulsorWake.ts';
import { crushSole, footfallDust, shoeLead } from './shoe-contact.ts';
import { CutScar, PlateLight } from '../proto3d/foundry/cutScar.ts';
import { ArmorSocket, StatusPatch } from './statusPatch.ts';
import { penetrationScale, piercePlate, railCrossing, railRunout, railSight } from './railCrossing.ts';
import { artilleryPitch, BOMB_FALL, cruiseLoft, gravity as fieldGravity } from '../../shared/sim/artillery.ts';
import { makeRng, mixSeed } from '../../shared/rng.ts';
import { eccentricBore, rocketPitch } from './fireControl.ts';
import { beamSurface, obstacle, surfaceStop } from './bore-clearance.ts';
import { BurnPatch } from './burnPatch.ts';
import { HullDamage, HullFires } from './hullDamage.ts';
import { PlateTarget, arrivingPlate, exposedPlate, withinStops } from './plateTarget.ts';
import { prismFraction } from '../../shared/sim/prism.ts';
import { fitToolStroke, seatTool, toolPlate } from './toolReach.ts';
import { flakCurtain, flakStandoff, graze, pressureWake, spall, ventGas } from './kinetic.ts';
import { Booster } from './booster.ts';
import { MotorApproach, TerminalRun, approachGap, motorStep, steerMotor } from './motorApproach.ts';
import { batteryLane, breechBlast, doomsdayBlast, incendiaryHit, lightMotor, nuclearHit, payloadScale, payloadWake, purgeLauncher, rocketMotor, salvoHit, splitCarrier, spreadSalvo } from './heavyPayload.ts';
import { barrageFlash, barrageTube } from './barrage.ts';
import { GravityRelease, dispenserCell, dropSurface, dropSocket } from './gravity-release.ts';
import { gravityRoll, STORE_FINISH, vaneDeployment } from './gravityBody.ts';
import { DispenserWave, gravityImpact, gravityShock, type DropCue } from './gravityImpact.ts';
import { discharge, readElectrodes, teslaCharge, type ArcContact } from './discharge.ts';
import { arcLoad } from './arcLens.ts';
import { fragmentation } from './fragmentation.ts';
import { PressureFronts } from './pressureFront.ts';
import { ordnanceScale } from './ordnance.ts';
import { beamGauge } from './beamGauge.ts';
import { BattleQueue } from './battleQueue.ts'
import { sharedBlastLosses } from './blastLosses.ts';
import { ToolContacts } from './toolContact.ts';
// FieldView3D: three.js battlefield renderer implementing BattleView (see render/view.ts).
// Perspective camera (narrow FOV) looking down at ~60 degrees from the viewer's side of the board, so nearer units read
// bigger and you look out across the field at the enemy. Camera/CameraControls (render/camera.ts) keep the pan/zoom
// state: k = CSS px per cell at the view centre. worldToScreen/screenToWorld project through the real camera (exact
// picking); scaleAt gives the local ground scale for match.ts's 2D overlays (range rings).
// Scene axes: three x = field x (cells), three z = field y, three y = up (cells).
//
// Layers: terrain (proto3d buildTerrain, restyled per map) -> instanced units (units-adapter) -> effects (fx3d) -> post
// (AO / bloom / grade) -> screen-space overlay (health bars, paralysis meters, level pips; ui3d).

import * as THREE from 'three';
import { battleSfx, setPanFlip } from '../audio.ts';
import { DEPLOY_D, FIELD_H, FIELD_W, fieldKey, fieldKeyOf } from '../../shared/grid.ts';
import { CHASSIS_BY_ID, MODULE_BY_ID } from '../../shared/parts.ts';
import { approxTurretD, bodyScale } from '../../shared/mountgeo.ts';
import { railSpan } from '../../shared/sim/rail.ts';
import type { Battle } from '../../shared/sim/battle.ts';
import { stationOffsets } from '../../shared/sim/stations.ts';
import { laneOpen, stationLanes, type FireLanes } from '../../shared/sim/fireControl.ts';
import { groundAimHeight, laneHeights, laneLayer } from '../../shared/sim/lanes.ts';
import { DT, RANGE_KEEP, type BattleEvent, type DeathKind, type SimProjectile, type SimUnit, type WreckLevel } from '../../shared/sim/types.ts';
import type { ModuleDef, Side } from '../../shared/types.ts';
import { Camera, CameraControls } from '../render/camera.ts';
import type { BoardOverlay, BoardUnit } from '../render/field.ts';
import { MAPS, defaultMap, type BakedSun, type MapTheme } from '../render/ground.ts';
import { clipTerrain } from './terrainRange.ts';
import { HeightBinding, FieldSurface } from './fieldSurface.ts';
import { loadBakedMap, outcropMaterial } from './bakedmap.ts';
import { outcrops } from './outcrops.ts';
import { outcropAlong } from '../proto3d/landmarks.ts';
import { GRASS_BANKS_NAME } from '../proto3d/grassBanks.ts';
import { TerrainCache } from './terrainCache.ts';
import { drawnBore } from '../proto3d/weapons3d.ts';
import { TEAM_PAL } from '../render/palette.ts';
import { flyHeight } from '../render/tilt.ts';
import type { BattleView } from '../render/view.ts';
import type { Playback } from '../battleClock.ts';
import { rockGeometry, buildTerrain, createRenderer, setSurfaceDetail, setupPost, setupStage, type Post, type Stage } from './units-adapter.ts';
import { cripple, hullCharge, updateWreck, type WreckDamage } from './wreckPose.ts';
import { WreckHardware } from './wreckHardware.ts';
import { UnitLayer, setShimmerTime, teamHullRgb, templateKey, type Look, type Rig } from './units-adapter.ts';
import { prepareWeapon } from '../proto3d/weapons3d.ts';
import { BeamProfile, beamDuration } from './beamChannels.ts';
import { burstRadius, contactPower, opticalScar, plateCharge, projectileScar } from './impactScale.ts';
import { fuelFlight, fuelImpact, onNozzle, plasmaFlight, plasmaImpact, boltFlight, boltRelease, boltHue, pulseFlight, pulseHue } from './thermalJets.ts';
import { Fx3D, RAMPS, SHELL_PAT, type MuzzleKind, type ShellLook, type TrailKind, type WispKind } from './fx3d.ts';
import { Overlay, rgb } from './ui3d.ts';
import { ShieldPool, clipShield, onShield, shieldEntry, shieldNormal, shieldStrike, shieldSection } from './shields.ts';
import { arcShield, approachPhase, curveAt, type ArcPath, type Intercept } from './arcShield.ts';
import { UnitOutline } from './outline3d.ts';
import { excludeFromAO } from './occlusion.ts';
import { Horizon, skylineAsset } from './horizon.ts';
import { FieldWeather } from './fieldWeather.ts';
import { SunShadow } from './shadow3d.ts';
import { uploadPrefix } from './upload.ts';
import { Deployment, selectionBatch } from './deployment.ts';
import { BattleDirector } from './director.ts';
import { perimeterPitch } from './perimeterPitch.ts';
import { GroundScatter } from './groundScatter.ts';
import { Ruts, type Axle } from './ruts.ts';
import { FrameQuality, type GraphicsQuality } from './frameQuality.ts';
import { CameraShake, setActiveShake } from './shake3d.ts';
import { loadSuspension, pressureKick, strikeHull, type ImpactMotion } from './impactMotion.ts';
import { ELEV, FOV, pitchAt } from './view3d.ts';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

const GUN_H = 0.55;
/** shadow-map caster tiers (UnitLayer.setShadowTier): a unit casts a sun shadow when its tier (size, +1 flying, +1 tall)
 *  is at least the current minimum; smaller units keep only their soft contact blob */
const SHADOW_TIER = 2;
/** zoom (CSS px per cell) below which units switch to their low-detail build (fit views run ~8-25 px per cell; a 16-sided
 *  barrel is a few px across there) and above which they switch back (hysteresis) */
const LOD_FAR_K = 26;
const LOD_NEAR_K = 30;
/** mobility that does not touch the ground (no travel dust) */
/** seconds a wreck takes to sink away at the end of its wreckLife */
const WRECK_SINK = 2;
const NO_DUST = new Set(['hover', 'gravlift', 'anchor', 'rotor', 'jet']);
const R2 = (a: number, b: number) => a + Math.random() * (b - a);
const normAng = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const lerpAngle = (a: number, b: number, t: number) => a + normAng(b - a) * t;

interface Snap {
  x:number; y:number; angle:number; mounts:number[];
  flightLift?:number; flightPitch?:number; flightRoll?:number;
}
interface PSnap {
  x: number; y: number; z: number; angle: number; progress: number;
  /** A live trigger arrived with later ticks. Preserve its sub-tick phase on redraw. */
  burstAge?:number;
  /** Last plate crossed this step by a still-live slug or dart. */
  crossing?: {x:number; y:number; z:number};
}
interface Release {
  shot?:number; target:number; plate:ArmorSocket;
  dx:number; dz:number; height:number;
  tip?:THREE.Vector3;
}
type Incoming = NonNullable<Extract<BattleEvent,{t:'hit'}>['round']>;
type LastFlight = {round:Incoming; record?:ProjRec; st:WStyle; x:number; y:number; z:number};
interface ClosingMotor {
  path:TerminalRun; unit:number; end:THREE.Vector3; plate?:ArmorSocket;
  length:number; diameter:number; cleared:number; st:WStyle; events:BattleEvent[];
}
/** per-unit presentation state */
interface UView {
  rig: Rig;
  /** Interpolated station angles, overwritten before every pose. */
  headings?: number[];
  motion?: ImpactMotion;
  posePass?: number;
  gunOnly?:boolean;
  fireLines?: ({
    point:THREE.Vector3; until:number; cutting?:boolean; held?:boolean; piercing?:boolean;
    sampleTick?:number; live?:()=>number|undefined; guiding?:boolean;
    lastTubeTick?:number; railRound?:number; tube:number; arc:boolean; target?:number;
    dx?:number; dz?:number; height?:number; terminal?:ArmorSocket; release?:Release;
  }|undefined)[];
  locks?: PlateTarget[];
  jetLanes?: (FireLanes | undefined)[];
  /** A moving torso or banking wing carries each trunnion with it. */
  bearings?: {pin:Readonly<{x:number;y:number}>; point:THREE.Vector3}[];
  lx: number; ly: number; seen: boolean;
  airVX?:number; airVY?:number; airVZ?:number;
  /** heading drawn last frame (gear animation: walkers step round while turning on the spot) */
  la?: number;
  dmgT: number; healT: number; hpLast: number; shLast: number; hpShown: number;
  shT: number; hx: number; hy: number; hz: number;
  /** last 4 shield-bubble hits (x, y, z, time) and the ring index, for the dome ripples */
  shHits?: number[]; shN?: number;
  hits: number;
  strikeAngle?: number;
  fatalPlate?: ArmorSocket;
  breach?:{moduleId:string; point:THREE.Vector3; charge:number};
  opticalAt?:number;
  burn?: BurnPatch;
  burnHit?: Impact;
  burns?: HullFires;
  damage?: HullDamage;
  shock?: StatusPatch;
  frost?: StatusPatch;
  jam?: StatusPatch;
  impact?: { socket:ArmorSocket; time:number; radius:number; ion?:boolean; tap?:number };
  repairAt?: number;
  repair?: ArmorSocket;
  repairPending?: boolean;
  /** rig transforms are current (posed last frame); culled / hidden rigs keep stale muzzle positions */
  posed: boolean;
  /** damage smoke emitters (hull-local points + look), built on first damage */
  dmg?: DmgPt[];
  /** travel dust emission accumulator (heavy ground units) */
  dustAcc?: number;
  dustSide?: boolean;
  raisedFeet?: number;
  axle?: Axle;
}
/** a damage smoke emitter on a hull: hull-local offset (x fwd, z right, y up; turret: rides that mount's turret ring),
 *  what leaks out of it, and per-emitter variation (rate, size), so units don't all smoke alike */
interface DmgPt { x: number; y: number; z: number; mount: number; kind: WispKind; rate: number; size: number; order: number; engine?:boolean; socket?:ArmorSocket }
/** a burning aircraft falling out of the sky (the sim already removed it): flown by the view until it hits the ground */
interface Faller {
  shell: AirframeContact;
  leak?: ArmorSocket;
  previousLeak?: THREE.Vector3;
  trailPhase?: number;
  rig: Rig; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  yaw: number; pitch: number; roll: number; wy: number; wp: number; wr: number;
  heli: boolean; S: number; lv: WreckLevel; kind: DeathKind; t: number; g: number; fire: number; paint?: [number, number, number];
}
/** rig null: the unit was blown to smithereens, only scorch, scattered scrap and smoke remain. smoke / fire: seconds of
 *  smoke and flames left. Damage stores the final shot location and any moving debris. */
interface Wreck {
  id?: number;
  charge?: ArmorSocket;
  rig: Rig | null; x: number; z: number; smoke: number; S: number; fire: number; damage?: WreckDamage; seed: number; hx: number; hz: number; deck: number;
  /** wreck level, initial smoke seconds, hull heading (smoke comes out of holes / hatches / the engine deck) */
  lv: WreckLevel; smoke0: number; ang: number;
  /** battle time (s) it was left at, for wreckLife; y0: its resting height once it starts sinking */
  born: number; y0?: number;
}
function wreckDeck(rig:Rig) {
  return Math.max(.1,rig.height*(rig.tpl.walks?.57:.51)+rig.root.position.y);
}
interface ProjRec {
  release?:Release;
  arrival?:number;
  y0: number; lastH: number; px: number; py: number; bright: boolean; hEnd: number; air: boolean; st: WStyle; k: number; bomblet: boolean;
  /** bomblets: height their cargo shell split at (a hull's roof, else 0): they fall from there to their landing point */
  bh: number;
  /** 3D flight direction, the last trail emission point, launch time, wobble phase */
  dx: number; dy: number; dz: number; ex: number; ey: number; ez: number; born: number; seed: number;
  /** Simulator altitude at first sight and the bore axis for guided launch. */
  altitude: number;
  fuelKey?: number;
  motor?: Booster;
  approach?:MotorApproach;
  lane?: THREE.Vector3;
  drop?: GravityRelease;
  /** Visible body in cells, taken from the gun at launch. A given
   * module can sit in very different scaled saddles. */
  diameter: number;
  length: number;
  fitted: boolean;
  /** A finite shell still riding its tube. Discard as soon as the base clears. */
  bore?: { mount:number; tube:number };
  airborneArc: boolean;
  /** arcing shell's ballistic path (quadratic Bezier: muzzle, control point on the barrel line, aim point) and the sim
   *  progress it started at */
  bz?: ArcPath;
  guard?: Intercept;
  freePhase?: number;
  arcTime?: {start:number; from:number; q:number; phase:number};
  /** bright tracer round (every Nth round of a fast gun) and where the round started (streaks never reach behind it) */
  tracer: boolean; sx: number; sz: number; team: 0 | 1;
  /** Initial sim sample, or previous flight sample for a piercing round. */
  fx0: number; fz0: number; k0: number;
  pierced?: boolean;
  /** the round's module, side and sim kind (to match it to the 'explode' / 'hit' that ends it) */
  mod: string; side: Side; kind: SimProjectile['kind'];
  /** where the drawn round went into an enemy hull's hit box (it is no longer drawn from then on) */
  hit?: Impact;
  /** An arcing casing can pass through an open stance or meet a moving plate. */
  landing?: {k:number; x:number; y:number; z:number; hit:Impact|null};
  /** the impact point worked out for the event that ended it (null: it burst on the ground), shared by its explode / hit */
  imp?: Impact | null;
}

// Use the very same ray for the end of the stream and the shield ripple.
function flightShieldDistance(rig:Rig, rec:ProjRec) {
  const c=rig.root.position;
  return shieldEntry(rig,rec.sx-c.x,rec.y0-c.y,rec.sz-c.z,rec.dx,rec.dy,rec.dz);
}

/** Rough hit box of a drawn unit (hullBox): a rotated box a little inside its solid parts and the sim's footprint.
 *  x, z: drawn centre; ca, sa: facing; cx, cz: box centre offset (unit-local, x forward); hx, hz: half extents; y0, y1: base
 *  and top heights (world). */
interface HullBox { x: number; z: number; ca: number; sa: number; cx: number; cz: number; hx: number; hz: number; y0: number; y1: number }
interface HullCells { tick:number; count:number; cells:Map<number,SimUnit[]> }
const contactReach=(rig:Rig)=>Math.max(rig.L,rig.W)*.75+1.5;
/** where a round struck a hull (world x, height y, world z), its travel direction on the ground (nx, nz) and the unit;
 *  top: it came down on the roof */
interface Impact { plate?:ArmorSocket; shield?:true; fuelKey?: number; x: number; y: number; z: number; nx: number; nz: number; slope?: number; unit: number; top: boolean }
type RailHit = Extract<BattleEvent,{t:'hit'}> & { finalBody?:Rig; wreck?:WreckDamage };
/** sim round kinds that burst on (or stop at) the first enemy hull they reach, as the sim's contact sweep has them */
const HULL_KINDS = new Set<SimProjectile['kind']>(['shell', 'rocket', 'missile', 'arc', 'orb']);
const DIRECT_FLIGHT = new Set(['bullet','shell','orb','flame']);
/** the sim's ROCKET_OVERFLY: a rocket lofted higher than this flies over ground units */
const ROCKET_OVERFLY = 1;
/** rayBox's answer: the line's entry and exit parameters and the axis it enters through (0 x, 1 y = roof / floor, 2 z) */
const RB = { t0: 0, t1: 0, ax: 0 };
/** Does the line p + d t meet the box? Fills RB (t over the whole line, so t0 < 0 when p is inside or past it). */
function rayBox(b: HullBox, px: number, py: number, pz: number, dx: number, dy: number, dz: number): boolean {
  const ox = px - b.x, oz = pz - b.z;
  const o = [ox * b.ca + oz * b.sa - b.cx, py, -ox * b.sa + oz * b.ca - b.cz];
  const d = [dx * b.ca + dz * b.sa, dy, -dx * b.sa + dz * b.ca];
  const lo = [-b.hx, b.y0, -b.hz], hi = [b.hx, b.y1, b.hz];
  let t0 = -Infinity, t1 = Infinity, ax = 0;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return false; continue; }
    let a = (lo[i] - o[i]) / d[i], c = (hi[i] - o[i]) / d[i];
    if (a > c) { const q = a; a = c; c = q; }
    if (a > t0) { t0 = a; ax = i; }
    if (c < t1) t1 = c;
    if (t0 > t1) return false;
  }
  RB.t0 = t0; RB.t1 = t1; RB.ax = ax;
  return true;
}
/** is the ground point (x, z) over the box's footprint, grown by pad? */
function inBox(b: HullBox, x: number, z: number, pad: number): boolean {
  const ox = x - b.x, oz = z - b.z;
  return Math.abs(ox * b.ca + oz * b.sa - b.cx) <= b.hx + pad && Math.abs(-ox * b.sa + oz * b.ca - b.cz) <= b.hz + pad;
}

/** straight round fired at an aircraft: the sim flies those at z = 1 (arcing shells and missiles have their own z) */
const airShot = (p: SimProjectile) => (p.kind === 'bullet' || p.kind === 'shell' || p.kind === 'rocket' || p.kind === 'orb' || p.kind === 'missile') && Math.abs(p.z - 1) < 1e-6;

function aimHeight(rig: Rig): number {
  return rig.flying ? rig.midY : groundAimHeight(rig.height);
}

// Physical armor sits inside a broad walker's simulation footprint.
const fuelInset=(rig:Rig)=>Math.min(2.15,.22*Math.max(rig.L,rig.W));

// A zoomed-in biped can fill more of the frame than a distant Titan.
// The gap between its legs is just as real. Survey optical targets by
// apparent size and retain the cheaper silhouette at tactical scale.
function surveyPlate(rig: Rig, k: number, optical = false): boolean {
  return !rig.inFormation && (rig.S>=4 || optical) &&
    Math.max(rig.L, rig.W) * k >= (rig.S<3 ? 72 : 56);
}

// Camera distance changes the draw batch, never the choice of which
// flank a smaller attacker can see. A long tank can outsize a light
// scout by a whole track even when both are in the same weight class.
function trackArmor(gun:Rig,body:Rig,k:number,optical:boolean) {
  // Equal light walkers cross each other's sight through an open hip
  // joint. Follow the chest plate through the stride at every zoom.
  // Only this pairing needs the solid query among the size-one swarms.
  if(body.S===1 && gun.S===1 && gun.tpl?.walks && body.tpl?.walks)return true;
  // Even medium walkers can have a shoulder gun level with a peer's
  // roof. They need a real plate when looking down over a short cab.
  return body.S>=3 || body.S>gun.S ||
    (body.S===2 && gun.S===2 && !gun.flying && !body.flying && (gun.tpl?.walks || body.tpl?.walks)) ||
    (body.S>=2 &&
    (Math.max(body.L,body.W)>1.14*Math.max(gun.L,gun.W) || body.height>gun.height*1.24)) ||
    (optical && surveyPlate(body,k,true));
}

// Use one contact depth for both tracking and the visible beam endpoint.
function contactRadius(target: SimUnit, rig: Rig): number {
  return target.shield > 0 || target.auraShield > 0
    ? shieldSection(rig, aimHeight(rig)) : Math.min(rig.L, rig.W) * .42;
}

/** beams / bolts: spectrum + duration by module visual */
function beamStyle(moduleId: string): { color: string; life: number; wob: number } {
  const def = MODULE_BY_ID.get(moduleId), v = def?.visual;
  if (def?.disarm) return { color: '#ffcb38', life: 0.26, wob: 0.15 }; // amber jamming beam
  if (def?.ramp) return { color: '#327bff', life: 0.15, wob: 0 };
  if (def?.lifesteal) return { color: '#ff2a5a', life: 0.18, wob: 0.2 }; // leech: crimson
  if (def?.split) return { color: '#8966ff', life: 0.18, wob: 0 }; // prism: short indigo pulse
  if (def?.pctHp) return { color: '#9624ff', life: 0.225, wob: 0.1 }; // void lance: violet
  if (def?.shred) return { color: '#c8e83a', life: 0.16, wob: 0.3 }; // entropy: corrosive yellow-green
  if (v === 'gravity') return { color: '#9a5cff', life: 0.18, wob: 0.45 };
  switch (v) {
    case 'laser': return { color: '#ff6738', life: 0.148, wob: 0 };
    case 'heatray': return { color: '#ff8a2a', life: 0.16, wob: 0.25 };
    case 'plasma': return { color: '#e070ff', life: 0.18, wob: 0.2 };
    case 'tesla': case 'emp': return { color: '#9fc8ff', life: 0.22, wob: 0 };
    case 'slowbeam': return { color: '#25ecff', life: 0.16, wob: 0.35 };
    case 'rail': case 'gauss': return { color: '#9fb8ff', life: 0.24, wob: 0 };
    case 'repair': case 'nanite': return { color: '#7dff9a', life: 0.14, wob: 0.2 };
    default: return { color: '#ffd890', life: 0.14, wob: 0 };
  }
}

/** Weapon families for the effects: every weapon gets a readable signature (tracer / round, muzzle flash, impact). */
type Fam =
  | 'mg' | 'twinmg' | 'hmg' | 'gatling' | 'shotgun' | 'flechette' | 'ac' | 'apc' | 'he' | 'gauss' | 'sniper' | 'rail'
  | 'rocket' | 'incend' | 'missile' | 'bigMissile' | 'grenade' | 'mortar' | 'howitzer' | 'cluster' | 'firebomb' | 'bomb'
  | 'flak' | 'laser' | 'focus' | 'leech' | 'prism' | 'void' | 'entropy' | 'heatray' | 'plasma' | 'plasmaOrb' | 'empOrb' | 'chain' | 'slow' | 'disarm'
  | 'gravity' | 'flame' | 'melee' | 'heal' | 'pd' | 'other';
interface WStyle {
  fam: Fam;
  /** Input damage per body. Cached separately from the physical geometry. */
  energy: number;
  flash: number;
  plume: number;
  trace: number;
  impulse: number;
  blast: number;
  /** Mount class × caliber. */
  s: number;
  /** drawn round diameter (cells): ~0.75 x the bore of the barrel that fires it (7.62 mm ~0.015 .. 240 mm ~0.14) */
  rw: number;
  /** Full length of the drawn shell, used by the launch constraint and base tracer. */
  shellLength: number;
  /** linear rgb of the round's glow: by family, with a subtle per-module shift so similar guns differ a little */
  tint: [number, number, number];
  def: ModuleDef | undefined;
  muzzle: MuzzleKind | null;
  optic?: THREE.Color;
}
// Allow the driving band to clear the flats of the coarsest (hex)
// liner. The unit is scaled once by its battlefield root, after assembly.
function roundDiameter(rig: Rig | undefined, mount: number) {
  const bore = rig?.turrets?.[mount]?.boreDiameter;
  return bore && rig ? bore * rig.root.scale.x * .84 : 0;
}

// Thunderhead's custom slide has a 12.2-unit muzzle marker. Its exposed
// magazine carries 1.353-unit shells with a .161-radius brass band. Use
// the marker's local length so pose, recoil and camera zoom cannot resize it.
function magazineScale(rig: Rig | undefined, mount: number): number {
  const design = rig?.tpl?.design;
  if (!rig || design?.chassis !== 'longarm' || design.mobility !== 'spider') return 0;
  const marker = rig.turrets[mount]?.muzzles[0];
  return marker ? marker.position.x * rig.root.scale.x / 12.2 : 0;
}

function famOf(def: ModuleDef | undefined): Fam {
  if (!def) return 'other';
  if (def.pointDefense) return 'pd';
  if (def.heal) return 'heal';
  const v = def.visual, pk = def.projectile ?? 'bullet', pellets = def.pellets ?? 1;
  if (def.category === 'melee') return 'melee';
  if (def.fireField && pk === 'arc' && def.mount !== 'XL') return 'firebomb'; // the doomsday's burning craters keep its artillery look
  if (def.cluster) return 'cluster';
  switch (def.category) {
    case 'machinegun':
      if (def.spinUp || v === 'gatling') return 'gatling';
      if (pellets > 1) return def.pierce ? 'flechette' : 'shotgun';
      return def.slow ? 'twinmg' : (def.ap ?? 0) >= 0.4 ? 'hmg' : 'mg';
    case 'autocannon': return def.spinUp || v === 'gatling' ? 'gatling' : 'ac';
    case 'cannon': return v === 'gauss' ? 'gauss' : def.impulse && (def.splash ?? 0) >= 1 ? 'he' : 'apc';
    case 'precision': return pk === 'rail' ? 'rail' : 'sniper';
    case 'rocket': return def.burn ? 'incend' : 'rocket';
    case 'missile': return v === 'cruise' || (def.splash ?? 0) >= 2 ? 'bigMissile' : 'missile';
    case 'bomb': return 'bomb';
    case 'artillery': return v === 'mortar' ? (def.mount === 'S' ? 'grenade' : 'mortar') : 'howitzer';
    case 'antiair': return 'flak';
    case 'flame': return 'flame';
    default: break;
  }
  if (pk === 'orb') return v === 'emp' ? 'empOrb' : 'plasmaOrb';
  if (pk === 'lightning') return 'chain';
  if (def.ramp) return 'focus';
  if (def.lifesteal) return 'leech';
  if (def.split) return 'prism';
  if (def.pctHp) return 'void';
  if (def.shred) return 'entropy';
  if (def.disarm) return 'disarm';
  if (def.slow || v === 'slowbeam') return 'slow';
  if (v === 'gravity') return 'gravity';
  if (v === 'heatray') return 'heatray';
  if (v === 'plasma') return 'plasma';
  if (v === 'rail' || v === 'gauss') return 'rail';
  if (pk === 'beam') return 'laser';
  return 'other';
}

const MUZZLE: Partial<Record<Fam, MuzzleKind>> = {
  mg: 'gun', twinmg: 'gun', hmg: 'gun', gatling: 'gatling', shotgun: 'blast', flechette: 'darts', ac: 'ac', apc: 'cannon', he: 'he',
  gauss: 'gauss', sniper: 'sniper', rocket: 'rocket', incend: 'rocket', missile: 'missile', bigMissile: 'missile', grenade: 'grenade',
  mortar: 'mortar', firebomb: 'mortar', howitzer: 'ordnance', cluster: 'ordnance', flak: 'flak', other: 'gun',
};

const STYLES = new Map<string, WStyle>();
function styleOf(id: string): WStyle {
  let st = STYLES.get(id);
  if (!st) {
    const def = MODULE_BY_ID.get(id);
    const fam = famOf(def);
    const {size:s, flash, plume, trace, impulse, blast} = ordnanceScale(def);
    // the round is as wide as the drawn barrel it leaves (battlefield body scale ~0.78)
    const rw = def ? Math.max(0.012, 0.8 * drawnBore(def)) : 0.03;
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    const j = ((h % 1000) / 1000 - 0.5) * 0.12; // +-6% per module
    const base = ROUND_TINT[fam] ?? [1, 0.75, 0.4];
    const shellLength = rw * (id === 'siege240' ? 4.2 : fam === 'flak' ? 3 : fam === 'he' ? 3.2 : 3.5);
    const muzzle = id==='inferno' || id==='siegeplasma' || id==='concussion' ? id :
      id==='cannon' ? 'smoothbore' : MUZZLE[fam] ?? null;
    st = { fam, s, rw, shellLength, energy:def?.damage??0, flash, plume, trace, impulse, blast, tint: [base[0], clamp(base[1] * (1 + j), 0, 1), clamp(base[2] * (1 - j), 0, 1)], def, muzzle };
    STYLES.set(id, st);
  }
  return st;
}
// Common discharges reuse their immutable receiver and response. Bound
// each cache because splash attenuation can take any fractional value.
const variants=new Map<string,Map<number,WStyle>>();
function poweredStyle(id:string,energy?:number):WStyle {
  const base=styleOf(id);
  if (energy===undefined || energy===base.energy || !base.def || !Number.isFinite(energy))return base;
  let cache=variants.get(id);
  if(!cache)variants.set(id,cache=new Map());
  const existing=cache.get(energy);
  if(existing)return existing;
  const {flash,plume,trace,impulse,blast}=ordnanceScale(base.def,energy);
  const style={...base,energy,flash,plume,trace,impulse,blast};
  if(cache.size>=16)cache.clear();
  cache.set(energy,style);
  return style;
}
/** Recoil per family: barrel kick (x the base), run-out rate (1/s), hull rock impulse (rad/s at s = 1) and whether
 *  the muzzle blast kicks up dust off the ground (heavy guns). */
const RECOIL: Partial<Record<Fam | 'inferno' | 'siegeplasma', [number, number, number, boolean]>> = {
  inferno: [.29, 15, .005, false], siegeplasma: [1.43, 4.3, .38, false],
  mg: [0.6, 14, 0, false], twinmg: [0.6, 14, 0, false], hmg: [0.8, 12, .015, false], gatling: [0.5, 14, .02, false],
  shotgun: [1, 10, .10, false], flechette: [1, 10, .065, false], ac: [1, 11, 0.05, false], flak: [1.2, 8, 0.15, false],
  apc: [2.1, 4, 0.55, true], he: [2.3, 3.6, 0.7, true], gauss: [1.4, 4, 0.45, false], sniper: [1.3, 6, 0.05, false],
  rail: [1.6, 3.5, 0.6, false], howitzer: [2.8, 2.4, 0.9, true], cluster: [2.6, 2.6, 0.85, true],
  mortar: [1.6, 5, 0.35, true], firebomb: [1.6, 5, 0.35, true], grenade: [1.2, 8, 0.1, false],
};
/** Warhead size of an explosive round (~0.2 20 mm HE .. 1.6 heavy bomb), for the impact blast on the hull it struck */
function warheadOf(def: ModuleDef | undefined): number {
  return clamp(Math.sqrt(Math.max(1, def?.damage ?? 50) / 100) * 0.5, 0.18, 1.6);
}
/** explosive families: their hits blow up on the hull */
const EXPLOSIVE = new Set<Fam>(['ac', 'apc', 'he', 'rocket', 'incend', 'missile', 'bigMissile', 'grenade', 'mortar', 'howitzer', 'cluster', 'bomb', 'flak', 'firebomb', 'plasmaOrb', 'empOrb']);

/** Penetrators without splash, battery salvos and nuclear strikes use their own contact effects. */
function motorCharge(def?: ModuleDef, splash = def?.splash) {
  return !!splash && (def?.projectile === 'rocket' || def?.projectile === 'missile') &&
    def.id !== 'missilebattery' && def.id !== 'tactnuke';
}
// A conventional charge can burst against armor without disturbing the
// ground. A nuclear strike still affects its full footprint.
function surfaceCharge(def?:ModuleDef) {
  return def?.category==='bomb' || def?.category==='artillery' || def?.id==='missilebattery' || motorCharge(def);
}
/** tracer every Nth round, by fire rate (fast guns: most rounds are dim ball ammo between the tracers) */
function tracerEvery(def: ModuleDef | undefined): number {
  const cd = def?.cooldown ?? 0.3, br = Math.max(1, def?.barrels ?? 1);
  const per = cd / (def?.spinUp ? 1 : Math.min(2, br)); // seconds between rounds
  return per <= 0.05 ? 6 : per <= 0.1 ? 5 : per <= 0.18 ? 4 : per <= 0.3 ? 3 : 1;
}
/** Offset paired belts. A skipped frame or a missile from another gun
 * must not change which rounds get the brighter tracer exposure. */
function litRound(st: WStyle, mount: number | undefined, shot: number): boolean {
  if (st.fam==='shotgun' || st.fam==='flechette') return false;
  if (st.def?.id==='avenger') return shot%4===1;
  const every=tracerEvery(st.def);
  const belt=shot-1+((mount??0)&1)*(every>>1);
  return (AUTOMATIC.has(st.fam) ? belt : shot)%every===0;
}
/** linear rgb of a round's glow by family: MGs warm yellow-orange, heavy MG paler amber, rotaries hot orange, the
 *  suppressor cold blue-white, autocannons whiter, the sniper white-blue. Enemy rounds burn a shade redder. */
const ROUND_TINT: Partial<Record<Fam, [number, number, number]>> = {
  mg: [1, 0.7, 0.3], hmg: [1, 0.8, 0.5], gatling: [1, 0.56, 0.22], twinmg: [0.72, 0.85, 1], shotgun: [1, 0.82, 0.52],
  flechette: [0.72, 0.88, 1], ac: [1, 0.88, 0.7], sniper: [0.86, 0.94, 1], apc: [1, 0.36, 0.16], he: [1, 0.5, 0.18],
  flak: [1, 0.62, 0.26], gauss: [0.45, 0.65, 1],
};
/** Big rounds' paint (linear rgb: body, band + scheme, base-tracer / hot-nose glow): every artillery, siege, bomb and
 *  rocket family gets its own colours on its own silhouette, so you can tell what's incoming. */
const look = (body: [number, number, number], band: [number, number, number], pat: number, glow: [number, number, number] = [0, 0, 0], heat = 0): ShellLook => ({ body, band, pat, glow, heat });
const pulseWeapon=(id?:string)=>id==='empcannon'||id==='plasmaorb';
const LOOK = {
  /** Turned steel and a brass driving band to match the loaded shells. */
  longTom: look([.125, .145, .16], [.72, .415, .125], SHELL_PAT.jacket, [2.4, .95, .25]),
  /** Tungsten core in a copper armature with an ionising tail. */
  gauss: look([.16,.18,.19], [.53,.27,.12], SHELL_PAT.jacket, [.32,.72,1.4]),
  /** barrage: grey steel with bright copper-orange driving bands */
  barrage: look([0.4, 0.42, 0.46], [1.5, 0.5, 0.08], SHELL_PAT.driving, [1.8, 0.7, 0.2]),
  /** shock mortar: gunmetal finned bomb with a pulsing electric-blue band */
  shock: look([0.13, 0.15, 0.18], [0.3, 0.75, 2.4], SHELL_PAT.pulse),
  mortar: look([0.2, 0.23, 0.13], [0.95, 0.72, 0.08], SHELL_PAT.rings),
  /** Incendiary mortar. The tracer cup burns behind a sealed payload. */
  fire: look([.26,.188,.127], [1.14,.237,.038], SHELL_PAT.molten, [2.6,.79,.14]),
  /** cluster cargo shell: dull grey canister, yellow bands */
  cluster: look([0.24, 0.25, 0.22], [1, 0.78, 0.08], SHELL_PAT.rings, [1.6, 0.6, 0.15]),
  /** Dark steel, copper and brass driving bands. Only the base tracer burns white-hot. */
  grenade: look([.105,.128,.074], [.63,.452,.134], SHELL_PAT.driving, [1.83,.68,.134]),
  flak: look([.142,.152,.135], [.82,.47,.13], SHELL_PAT.rings, [1.9,.73,.165]),
  pressure: look([.1,.117,.117], [.63,.57,.37], SHELL_PAT.jacket, [1.7,.61,.16]),
  he: look([.094,.115,.071], [.56,.346,.143], SHELL_PAT.jacket, [2.1,.57,.134]),
  siege: look([.099, .119, .14], [.72, .31, .13], SHELL_PAT.jacket, [2.6, .75, .12], .025),
  doom: look([.069, .082, .105], [.79, .49, .21], SHELL_PAT.jacket, [3.2, .9, .15], .055),
  /** One identification stripe over non-emissive painted metal. */
  nuke: look([.076,.081,.086], [.81,.51,.086], SHELL_PAT.guided),
  guided: look([.081,.098,.114], [.66,.45,.165], SHELL_PAT.guided),
  cruise: look([.142,.157,.169], [.57,.138,.063], SHELL_PAT.guided),
  rocket: look([.084,.103,.077], [.72,.48,.099], SHELL_PAT.rocket),
  mlrs: look([.176,.19,.164], [.98,.58,.058], SHELL_PAT.mlrs),
  incend: look([.107,.079,.065], [.81,.238,.058], SHELL_PAT.rocket),
} as const;

/** Belt-fed rounds expose a short stretch of their actual flight path. */
const AUTOMATIC = new Set<Fam>(['mg', 'hmg', 'gatling', 'twinmg', 'ac']);
// The base charge on a shell sustains a longer burn than belt tracers.
// Use the same exposure on its last display interval as in free flight.
const shellExposure=(trace:number)=>1.33*trace;

/** families whose beam / bolt event draws its own impact (their 'hit' only flares a shield) */
const SELF_IMPACT = new Set<Fam>(['laser', 'focus', 'leech', 'prism', 'void', 'entropy', 'heatray', 'slow', 'disarm', 'gravity', 'heal', 'pd']);
// A drone fires down past the wing. Aiming up at a walker's torso sends
// the grenade across the gap between the legs several cells off the deck.
const ventralGrenade=(id:string,flying:boolean,target?:SimUnit)=>
  id==='grenade' && flying && target?.design?.mobility==='titanlegs' && target.stats?.size>=4;

const _v3 = new THREE.Vector3();
const UP = new THREE.Vector3(0,1,0), gradeRotation = new THREE.Quaternion();
const _pin = new THREE.Vector3();
const _railFollower = [{unit:-1}];
const _v3b = new THREE.Vector3();
const CORNERS: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
/** shake per blast radius by explosion family (others 1): small-arms pops barely, flak bursts in the air, HE hits hard */
const BLAST_SHAKE: Partial<Record<Fam, number>> = {
  mg: 0.15, hmg: 0.15, gatling: 0.15, ac: 0.15, twinmg: 0.15, shotgun: 0.15, sniper: 0.15, apc: 0.15, grenade: 0.3, firebomb: 0.3, pd: 0,
  he: 1.25, flak: 0.35, empOrb: 0.6, chain: 0.6, cluster: 0.75, melee: 0.4,
};
const _col = new THREE.Color();
const _c2 = new THREE.Color();

/** Terrain generation is a ~1 s CPU job (fbm per pixel), so built maps are cached and shared across views (menu backdrop, match, ...). */
interface BuiltTerrain { group: THREE.Group; ground: THREE.Mesh; tint: THREE.Color; surface?: FieldSurface }
const terrainCache = new Map<string, BuiltTerrain>();
function terrainFor(map: MapTheme): BuiltTerrain {
  const key = `${map.id}:${fieldKey()}`; // tug of war plays on its own field size
  let t = terrainCache.get(key);
  if (t) { terrainCache.delete(key); terrainCache.set(key, t); return t; }
  // no baked cell grid: the board reads as a place during battle; the placement grid is an overlay shown while deploying
  const surface = map.id === 'bastion' ? undefined : new FieldSurface(map.id, { w: FIELD_W, h: FIELD_H, deploy: DEPLOY_D });
  const b = buildTerrain(FIELD_H, FIELD_W, { seed: map.seed * 13 + 5, ppc: 14, biome: map.id, grid: false, zoneFrac: 0, props: false, surface });
  // restyle per map: multiply the sandy base by the theme's mid ramp colour (relative to the base's own tone)
  const c1 = new THREE.Color().setRGB(map.ramp[1][0] / 255, map.ramp[1][1] / 255, map.ramp[1][2] / 255, THREE.SRGBColorSpace);
  const ref = new THREE.Color().setRGB(120 / 255, 108 / 255, 84 / 255, THREE.SRGBColorSpace);
  const tint = new THREE.Color(clamp(c1.r / ref.r, 0.35, 2), clamp(c1.g / ref.g, 0.35, 2), clamp(c1.b / ref.b, 0.35, 2));
  // Fragments and scree already carry the local stone colours in their
  // vertex and instance attributes. A second ramp turned snow chips blue.
  (b.ground.material as THREE.MeshStandardMaterial).color.copy(tint);
  t = { group: b.group, ground: b.ground, tint, surface };
  terrainCache.set(key, t);
  // keep the two most recent maps; older ones free their textures
  while (terrainCache.size > 2) {
    const [k, old] = terrainCache.entries().next().value as [string, BuiltTerrain];
    terrainCache.delete(k);
    old.surface?.texture.dispose();
    old.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.MeshStandardMaterial | undefined;
      if (mat) { mat.map?.dispose(); mat.bumpMap?.dispose(); mat.dispose(); }
    });
  }
  return t;
}

const DEFAULT_SUN: BakedSun = { at: [34, 25, -24], color: '#fff0d8', intensity: 3.4 };

/** cells behind each back line shown at the fit view on a baked map: enough to see the fronts of the bases */
const BAKED_FIT_PAD = 13;

/** Baked maps stay loaded for the session (they are only a few big textures, and reloading one would mean a download). */
const bakedCache = new Map<string, BuiltTerrain>();
const bakedLoads = new Map<string, Promise<void>>();
/** baked maps whose files failed to load: these show the procedural terrain for the rest of the session */
const bakedFailed = new Set<string>();
function bakedTerrain(dir: string): Promise<void> {
  let p = bakedLoads.get(dir);
  if (!p) {
    p = loadBakedMap(dir).then((t) => { bakedCache.set(dir, t); }, (e) => { bakedFailed.add(dir); throw e; });
    bakedLoads.set(dir, p);
  }
  return p;
}

/** Start downloading every baked map that plays on the current field (call once the 3D renderer is loaded), so the
 *  first match on one doesn't wait for its files. */
export function preloadBakedMaps(): void {
  for (const m of MAPS) if (m.baked && fieldKey() === fieldKeyOf(m.baked.field)) bakedTerrain(m.baked.dir).catch(() => {});
}

/** Stand-in ground while a baked map's files load: a flat field in the map's colour. The procedural terrain would cost
 *  a second or more of fbm per pixel only to be thrown away the moment the baked map arrives. */
const placeholderCache = new Map<string, BuiltTerrain>();
function placeholderFor(map: MapTheme): BuiltTerrain {
  const key = `${map.id}:${fieldKey()}`;
  let t = placeholderCache.get(key);
  if (!t) {
    const tint = new THREE.Color().setRGB(map.ramp[1][0] / 255, map.ramp[1][1] / 255, map.ramp[1][2] / 255, THREE.SRGBColorSpace);
    // same footprint as buildTerrain (12 cells of pad each way), authored along local x like it
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(FIELD_H + 24, FIELD_W + 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: tint, roughness: 1 }));
    ground.receiveShadow = true;
    const group = new THREE.Group();
    group.name = 'terrain';
    group.add(ground);
    t = { group, ground, tint };
    placeholderCache.set(key, t);
  }
  return t;
}

export class FieldView3D implements BattleView {
  readonly canvas: HTMLCanvasElement;
  viewerSide: Side;
  muted = false;
  shakeScale = 1;
  flashScale = 1;
  /** camera shake: `view.shake.add(x, z, power)`, or shakeAt() from shake3d.ts while this view draws */
  readonly shake = new CameraShake();
  /** this view can draw a turned field (Camera.yaw): screens enable right-drag orbit for it */
  readonly canRotate = true;
  /** sun shadow maps (off = soft contact blobs only); the quality level can still drop them */
  private shadowsOn = true;
  setShadows(on: boolean): void { this.shadowsOn = on; }
  private sunShadow: SunShadow;
  private shadowTier = SHADOW_TIER;
  private shadowZoomThreshold = 12;
  /** visible-region probe for the shadow fit (world x,y,z triplets) */
  private shadowPts = new Float32Array(8 * 3);
  alwaysShowHealth = false;
  /** seconds of battle time a wreck stays before it sinks into the ground (Infinity: the whole battle); scorch marks
   *  stay twice as long */
  private wreckLife_ = Infinity;
  get wreckLife(): number { return this.wreckLife_; }
  set wreckLife(s: number) { this.wreckLife_ = s > 0 ? s : Infinity; this.fx.scorchLife = s > 0 ? s * 2 : Infinity; }
  readonly cam = new Camera(FIELD_W, FIELD_H);
  readonly controls: CameraControls;
  private tiltOn = true;
  private cssW = 300;
  private cssH = 400;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 1, 2000);
  /** Last camera, viewport and director lens parameters. NaN forces placement. */
  private camAt: number[] = [];
  private readonly v3 = new THREE.Vector3();
  private readonly ray = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly horizon = new Horizon();
  private readonly weather = new FieldWeather();
  private readonly overheadClouds: THREE.Object3D[] = [];
  private stage: Stage;
  private mapFill = .52;
  private readonly coolBack = new THREE.Color('#accde5');
  private readonly warmBack = new THREE.Color('#ffdfae');
  private readonly backDir = new THREE.Vector3();
  private sun: THREE.DirectionalLight;
  private post: Post;
  /** dark contact edge around unit silhouettes (post pass fed by a unit coverage mask) */
  private outline = new UnitOutline();
  private map: MapTheme = defaultMap();
  private groundCache = new TerrainCache();
  private terrain: { group: THREE.Group; ground: THREE.Mesh } | null = null;
  private pasture?: THREE.Object3D;
  private rocks: THREE.Object3D[] = [];
  private deployment: Deployment;
  private selectionMatrix = new THREE.Matrix4();
  private surface?: FieldSurface;
  private heights = new HeightBinding();
  private layer = new UnitLayer(this.heights);
  private fx = new Fx3D();
  private shields = new ShieldPool();
  private ui = new Overlay();
  private scatter = new GroundScatter();
  private ruts = new Ruts();
  private lift = new RepulsorWake();
  private pressure = new PressureFronts();
  private selectionMarks = selectionBatch(FIELD_W * FIELD_H);
  private fxRoot = new THREE.Group();
  // live instances
  private deployUsed: Rig[] = [];
  private deployed: BoardUnit[] = [];
  private bu = new Map<number, UView>();
  private tickUnits?: Map<number, SimUnit>;
  private aimCells?: HullCells;
  private shotCells?: HullCells;
  private wrecks: Wreck[] = [];
  /** A cooling contact may outlive a combatant, but never its actual body. */
  private opticalBodies?: WeakMap<Rig,number>;
  private wreckHardware = new WreckHardware();
  // battle state
  private battle: Battle | null = null;
  private director?: BattleDirector;
  private directorInput = 0;
  private lowTake = 0;
  private minTakePitch = 0;
  private lensHeight = 0;
  onDirectorChange?: (enabled: boolean) => void;
  private directorSpan(): number { return Math.min(this.cssH,this.cssW/1.6); }
  setDirector(on: boolean, showcase = false): void {
    this.director = on ? new BattleDirector(showcase, {
      flight: p=>this.projPos(p,true),
      drawn: u=>u.flying ? {...this.drawnAt(u),flightLift:this.flightLiftAt(u)} : this.drawnAt(u),
      ground: (x,y)=>this.surface?.height(x,y)??0,
      hull: id => this.bu.get(id)?.rig.hull,
      span: () => this.directorSpan()/this.cam.minK,
      perimeter: (x,z,dx,dz,d,h) => perimeterPitch(0, this.map.id, x, z, dx, dz, d, h + (this.surface?.height(x,z) ?? 0)),
      distance: field => {
        const k = clamp(this.directorSpan()/field, this.cam.minK, this.cam.maxK);
        return this.cssH / (2*k*Math.tan(FOV*Math.PI/360));
      },
      wrecks: () => this.wrecks,
    }) : undefined;
    if(this.director && showcase){
      const start=this.toVisual(this.cam.cx,this.cam.cy);
      this.director.lens.open(start,this.cam.yaw,this.cam.k/this.cam.minK);
    }
    this.lowTake = this.lensHeight = this.minTakePitch = 0;
    this.camAt[0] = NaN;
    if (on) this.cam.userAt = this.directorInput = performance.now();
    this.onDirectorChange?.(on);
  }
  private lastTick = -1;
  private sinceTick = 0;
  /** Render one step behind the independent game clock to interpolate
   * between known poses. Offline step-by-step captures estimate the phase. */
  private rt = 0;
  private tickRate = 1 / DT;
  private prevTick = 0;
  private curTick = 0;
  private rateWin = { n: 0, t: 0 };
  private alpha = 1;
  private prevU = new Map<number, Snap>();
  private curU = new Map<number, Snap>();
  private prevP = new Map<number, PSnap>();
  private curP = new Map<number, PSnap>();
  private projRec = new Map<number, ProjRec>();
  // A round can be fired, detonate and deal damage between two display
  // frames. Keep its release and the plate it struck until submission.
  private releases?:Map<number,Release>;
  private detonations?:Map<number,Impact>;
  private lastFlights?:LastFlight[];
  private incoming?:Map<number,Incoming>;
  private closing?:Map<number,ClosingMotor>;
  /** this frame's hull hit boxes by unit id (null: not drawn) */
  private boxes = new Map<number, HullBox | null>();
  private pending = new BattleQueue();
  private pendingBattle?: Battle;
  private usePush = false;
  private time = 0;
  private altHeld = false;
  private hitBudget = 0;
  private closeJets: number[] = [];
  private afterPose: (()=>void)[] = [];
  private posePass = 0;
  private contacts = new ToolContacts();
  private withheld?: Set<number>;
  private muzzleQueue: { event: Extract<BattleEvent, { t: 'fire' }>; barrel: number; spin: number }[] = [];
  private burstFlashes?: Map<number,number>;
  // A piercing shot reports one hit per hull before reporting the full path.
  private railOrigin?: {shot:Extract<BattleEvent, { t:'fire' }>; hits:RailHit[]; receiver?:Rig};
  // The simulator emits each contact synchronously with its own fire
  // event. Retain the mount, including when two cutters hit one target.
  private toolOrigin?: Extract<BattleEvent, { t:'fire' }>;
  /** where the beam / arc that just struck a unit came from, and the last blast (this event batch): hits the sim reports
   *  at a unit's centre (beams, arcs, splash) are moved out to the side facing them */
  private shotFrom = new Map<number, { x: number; y: number; moduleId:string }>();
  private lastBlast: { x: number; y: number; r: number; moduleId:string; contact?:Impact } | null = null;
  /** Last discharge spin and time per rotary mount for tracers and residual heat. */
  private spin = new Map<number, { k: number; t: number }>();
  /** where cluster shells just burst (their bomblets are drawn as bomblets) */
  private clusterPts: { x: number; y: number; t: number; h: number; ex: number; ez: number }[] = [];
  /** aircraft going down in flames */
  private fallers: Faller[] = [];
  /** per unit * 16 + mount: the barrel the last shot left (rounds / beams start at that tip) and rounds fired (tracer count) */
  // Fires from several simulation ticks can arrive in the same render frame.
  // Keep the tube chosen for each discharge until its projectiles have been posed.
  private shotBarrels = new Map<number, number>();
  private lastBarrel = new Map<number, number>();
  private shotN = new Map<number, number>();
  /** damage-smoke emission scale this frame (crowded battles thin it out) */
  private dmgK = 1;
  // quality
  /** 'auto' scales AO / bloom / shadows / resolution from frame time; a number pins the level (0 best) */
  quality: GraphicsQuality = 'auto';
  /** Textured surfaces. Respect the explicit off switch even in director close-ups. */
  unitTextures = true;
  setUnitTextures(on: boolean): void { this.unitTextures = on; }
  private level = 0;
  private pacing?: FrameQuality;
  private lastRender = 0;
  private dprNow = 1;
  private lastUnits = 0;
  private onKey: ((e: KeyboardEvent) => void) | null = null;
  private onBlur: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement, viewerSide: Side, opts?: { interactive?: boolean }) {
    this.canvas = canvas;
    this.viewerSide = viewerSide;
    const q = new URLSearchParams(typeof location !== 'undefined' ? location.search : '').get('r3dq');
    if (q === 'high') this.quality = 0; else if (q === 'low') this.quality = 3; else if (q && /^[0-3]$/.test(q)) this.quality = Number(q) as 0 | 1 | 2 | 3;
    this.renderer = createRenderer(canvas);
    this.renderer.info.autoReset = false;
    this.dprNow = this.dprFor(0);
    this.renderer.setPixelRatio(this.dprNow);
    this.controls = new CameraControls(this.cam, canvas, opts?.interactive !== false);
    this.cam.setAspect(this.ay);
    this.cam.ayFn = (z) => Math.sin(pitchAt(z, !!this.battle));
    try { setPanFlip(viewerSide === 1); } catch { /* audio optional */ }

    // sun up-left and a little BEHIND the field as the viewer sees it: lit tops and left flanks, darker faces toward the
    // camera, glints on the painted plates, shadows falling toward the viewer's lower right
    const ss = viewerSide === 1 ? -1 : 1;
    // The sky probe, hard shadows and haze all share the same azimuth.
    const [sx, sy, sz] = this.map.baked?.sun.at ?? DEFAULT_SUN.at;
    this.stage = setupStage(this.renderer, this.scene, { battle: true, fog: true, shadowRes: 2048, sun: [-ss * sx, sy, ss * sz] });
    this.sun = this.stage.sun;
    this.backDir.copy(this.stage.back.position).normalize();
    this.outline.sun = this.sun;
    // one shadow map, fitted every frame to the ground in view (shadow3d.ts); the light itself stays put in the world
    this.sunShadow = new SunShadow(this.sun, [-ss * sx, sy, ss * sz], [FIELD_W / 2, 0, FIELD_H / 2]);
    // the shadow map is drawn once per frame (render() asks for it): the AO / outline passes re-render the scene and
    // must not redraw it each time
    this.renderer.shadowMap.autoUpdate = false;
    this.post = setupPost(this.renderer, this.scene, this.camera, 512, 512, { ao: true, bloom: true, grade: true, battle: true });
    this.outline.install(this.post.composer.passes, (p, i) => this.post.composer.insertPass(p, i));
    excludeFromAO(this.post.gtao, this.fxRoot, () => this.pasture);

    this.deployment = new Deployment(viewerSide);
    this.scene.add(this.deployment.group, this.selectionMarks);
    this.fxRoot.add(this.horizon.mesh, this.weather.mesh, this.scatter.group, this.ruts.mesh, this.lift.mesh, this.fx.group, this.shields.group);
    this.scene.add(this.layer.group, this.fxRoot, this.wreckHardware.group);

    this.setMapNow(this.map);
    this.resize();

    // Alt shows every health bar
    if (typeof window !== 'undefined') {
      this.onKey = (e) => { if (e.key === 'Alt') { this.altHeld = e.type === 'keydown' && this.controls.enabled; if (e.type === 'keydown') e.preventDefault(); } };
      this.onBlur = () => { this.altHeld = false; };
      window.addEventListener('keydown', this.onKey);
      window.addEventListener('keyup', this.onKey);
      window.addEventListener('blur', this.onBlur);
    }
  }

  /* ------------------------------------------------------------------------------------------ settings */

  /** ground foreshortening at the fit view (the Camera's base aspect) */
  get ay(): number { return this.tiltOn ? Math.sin(ELEV) : 1; }
  /** ground foreshortening at the current zoom (the pitch eases lower as you zoom in) */
  private get ayNow(): number { return this.cam.ayAt(this.cam.k); }
  get tilted(): boolean { return this.tiltOn; }
  // Action Cam owns the lens until manual input restores the player's view.
  private get angled(): boolean { return this.tiltOn || !!this.director; }
  setTilt(on: boolean): void {
    if (on === this.tiltOn) return;
    this.tiltOn = on;
    this.cam.ayFn = on ? (z) => Math.sin(pitchAt(z, !!this.battle)) : null;
    this.cam.setAspect(this.ay);
  }
  get mapTheme(): MapTheme { return this.map; }
  setMap(map: MapTheme): void {
    if (map.id !== this.map.id) this.setMapNow(map);
  }

  /** Terrain from proto3d, restyled per map: seed + a colour tint from the theme ramp, map void as the background. */
  private setMapNow(map: MapTheme): void {
    this.map = map;
    if (this.terrain) this.scene.remove(this.terrain.group);
    for (const r of this.rocks) { const im = r as THREE.InstancedMesh; this.scene.remove(im); im.geometry.dispose(); (im.material as THREE.Material).dispose(); im.dispose(); }
    this.rocks = [];
    // a baked map plays on the field size it was authored for; until it has loaded (or if it can't) the procedural
    // terrain stands in
    const baked = map.baked && fieldKey() === fieldKeyOf(map.baked.field) && !bakedFailed.has(map.baked.dir) ? map.baked.dir : null;
    const ready = baked ? bakedCache.get(baked) : undefined;
    if (baked && !ready) {
      bakedTerrain(baked).then(() => { if (this.map === map && fieldKey() === fieldKeyOf(map.baked!.field)) this.setMapNow(map); }, (e) => { console.warn('baked map failed to load', e); if (this.map === map) this.setMapNow(map); });
    }
    const built: BuiltTerrain = ready ?? (baked ? placeholderFor(map) : terrainFor(map));
    this.surface = built.surface;
    this.pressure.surface = this.surface;
    this.camAt[0] = NaN;
    const surface = this.surface ?? null;
    this.heights.setSurface(surface);
    // Ambient occlusion composites after fog. Limit it to the field and
    // nearby works so distant hidden towers cannot outline the haze.
    const reach = surface ? 23 : 42;
    this.post.gtao?.setSceneClipBox(new THREE.Box3(new THREE.Vector3(-reach,-30,-reach),
      new THREE.Vector3(FIELD_W+reach,50,FIELD_H+reach)));
    this.scatter.surface = this.ruts.surface = surface;
    this.lift.setSurface(surface);
    this.fx.setSurface(surface);
    // the cached build is shared between views (textures live as long as the cache entry): each view gets a cheap clone
    const group = built.group.clone(true);
    this.pasture = map.id === 'plains' ? group.getObjectByName(GRASS_BANKS_NAME) : undefined;
    // The baked cloud cards are painted for the overhead camera. Their
    // undersides would appear as flat grey discs against the storm sky.
    this.overheadClouds.length = 0;
    if (ready) group.traverse(o => {
      if (o.name.startsWith('cloud')) this.overheadClouds.push(o);
      else if (o instanceof THREE.Mesh) clipTerrain(o);
    });
    // terrain is authored with deployment zones at its local +-x ends; our zones run along field y, so turn it a quarter
    // and put team 0 (the viewer's colour) at the viewer's end.
    group.rotation.y = this.viewerSide === 0 ? Math.PI / 2 : -Math.PI / 2;
    group.position.set(FIELD_W / 2, 0, FIELD_H / 2);
    this.scene.add(group);
    this.terrain = { group, ground: built.ground };
    if (!ready && !baked) this.scatterRocks(map, group.children[0] as THREE.Mesh);
    this.cam.setFitPadY(ready ? BAKED_FIT_PAD : 0);
    const key = ready && map.baked ? map.baked.sun : DEFAULT_SUN;
    this.setSun(key);
    // atmospheric haze: distance fog toward a light sky-tinted version of the map's void colour (also the background)
    const haze = new THREE.Color({ basin: '#c8ab8c', steppe: '#a3b5c1', plains: '#94a5a5', bastion: '#7d95a6' }[map.id]);
    this.scene.background = haze;
    const side = this.viewerSide === 0 ? 1 : -1;
    const sky=skylineAsset(map.id,this.canvas.clientWidth,this.renderer.capabilities.maxTextureSize,this.quality);
    this.horizon.setLight(haze,-side*key.at[0],side*key.at[2],map.id,sky);
    // Keep shaded armour readable in the lee of the key. Cold overcast
    // snow reflects more skylight than the exposed industrial deck.
    this.scene.environmentIntensity = map.id === 'steppe' ? .68 : map.id === 'basin' ? .54 : .49;
    if (!ready && !baked) {
      this.sun.color.set({ basin: '#ffdeae', plains: '#ffe6bf', steppe: '#fff0d6', bastion: '#ffe6c8' }[map.id]);
      this.sun.intensity = map.id === 'steppe' ? 3.48 : map.id === 'basin' ? 5.46 : 4.71;
    }
    if (map.id==='bastion') {
      this.sun.color.set('#ffe1bc');
      this.sun.intensity=5.3;
      this.scene.environmentIntensity=.46;
    }
    this.mapFill = this.scene.environmentIntensity;
    if (this.scene.fog) (this.scene.fog as THREE.Fog).color.copy(haze);
    const wind = { bastion: [.78, .21], plains: [-.45, .25], basin: [.95, -.3], steppe: [-1.1, -.18] }[map.id];
    this.fx.setWind(wind[0],wind[1]);
    this.weather.setMap(map.id,wind[0],wind[1],-side*key.at[0],side*key.at[2]);
    this.fx.setGround(map.id === 'steppe' ? [.43,.61,.85] : [clamp(map.ramp[1][0] / 255 * 0.9, 0, 1), clamp(map.ramp[1][1] / 255 * 0.9, 0, 1), clamp(map.ramp[1][2] / 255 * 0.9, 0, 1)], map.id);
  }

  private setSun(s: BakedSun): void {
    const ss = this.viewerSide === 1 ? -1 : 1;
    this.sunShadow = new SunShadow(this.sun, [-ss * s.at[0], s.at[1], ss * s.at[2]], [FIELD_W / 2, 0, FIELD_H / 2]);
    this.sun.color.set(s.color);
    this.sun.intensity = s.intensity;
  }

  /** Weathered outcrops sit on the actual berm, with scree around each
   * exposed shoulder. Sample the terrain once when the map loads. */
  private scatterRocks(map: MapTheme, ground: THREE.Mesh): void {
    if (map.id !== 'bastion') {
      // The terrain scan uses world-space projection on instanced batches.
      // One indexed formation contains the entire perimeter, including
      // its local deposits of snow, sediment and loose rock.
      const geo = outcrops(map.id, map.seed, FIELD_W, FIELD_H, ground);
      const rocks = new THREE.InstancedMesh(geo, outcropMaterial(false), 1);
      rocks.name = 'berm';
      rocks.receiveShadow = rocks.castShadow = true;
      this.scene.add(rocks);
      this.rocks.push(rocks);
      return;
    }
    // Keep Sea Bastion's procedural fallback for nonstandard field sizes.
    ground.updateWorldMatrix(true, false);
    const probe = new THREE.Raycaster();
    probe.ray.direction.set(0, -1, 0);
    const geo = rockGeometry(map.seed, .66);
    let s = map.seed * 7919 + 3;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const mat = outcropMaterial(false);
    const vertices = geo.attributes.position;
    const tint = new Float32Array(vertices.count * 3);
    for (let i = 0; i < vertices.count; i++) {
      const y = vertices.getY(i), seam = y * 25 + vertices.getX(i)*3 + vertices.getZ(i)*2;
      const exposure = clamp(.63 + y * .64 + .11 * Math.sin(seam) + .05 * Math.sin(3 * seam), .3, 1.15);
      tint.fill(exposure, i * 3, i * 3 + 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    const base = new THREE.Color(0x856953);
    const rocks = new THREE.InstancedMesh(geo, mat, 128);
    const m = new THREE.Matrix4(), col = new THREE.Color(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const position = new THREE.Vector3(), scale = new THREE.Vector3();
    let count = 0;
    for (let i = 0; i < 32; i++) {
      const d = 3.4 + rnd() * 12, sample = rnd();
      const size = Math.min(d * .38, 1.2 + rnd() * 1.7);
      const lateral = i%2 === 1, side = i%4 === 1 || i%4 === 2 ? -1 : 1;
      const along = outcropAlong(lateral ? FIELD_H : FIELD_W, lateral, side, size, sample);
      const x = lateral ? (side < 0 ? -d : FIELD_W + d) : along;
      const z = lateral ? along : (side < 0 ? -d : FIELD_H + d);
      for (let j = 0; j < 4; j++) {
        const sc = j ? size * (.12 + rnd() * .48) : size;
        const radius = j ? size * (1 + rnd() * .72) : 0;
        const a = rnd() * Math.PI * 2;
        probe.ray.origin.set(x + radius * Math.sin(a), 30, z + radius * Math.cos(a));
        const hit = probe.intersectObject(ground, false)[0];
        if (!hit) continue;
        position.copy(hit.point);
        position.y -= sc * .08;
        q.setFromEuler(e.set(rnd() * .3, rnd() * 6.28, rnd() * .25));
        scale.set(sc * 1.18, sc, sc * .85);
        rocks.setMatrixAt(count, m.compose(position, q, scale));
        rocks.setColorAt(count++, col.copy(base).multiplyScalar(.72 + rnd() * .46));
      }
    }
    rocks.count = count;
    rocks.receiveShadow = rocks.castShadow = true;
    this.scene.add(rocks);
    this.rocks.push(rocks);
  }

  /* ---------------------------------------------------------------------------------------------- camera */

  private dprFor(level: number): number {
    const d = typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1;
    return Math.min(level >= 2 ? 1 : 1.5, d);
  }

  resize(): void {
    const cw = this.canvas.clientWidth || 300, ch = this.canvas.clientHeight || 400;
    this.cssW = cw; this.cssH = ch;
    this.renderer.setPixelRatio(this.dprNow);
    this.renderer.setSize(cw, ch, false);
    this.post.setSize(cw, ch);
    this.cam.setViewport(cw, ch);
  }
  private checkSize(): void {
    if ((this.canvas.clientWidth && this.canvas.clientWidth !== this.cssW) || (this.canvas.clientHeight && this.canvas.clientHeight !== this.cssH)) this.resize();
  }
  private toVisual(x: number, y: number) { return this.viewerSide === 1 ? { x: FIELD_W - x, y: FIELD_H - y } : { x, y }; }
  fit(instant = false): void { this.cam.fit(instant); }
  frameDeploy(instant = false): void {
    this.checkSize();
    const c = this.cam;
    c.tyaw = 0; // deploying is done on the unturned board
    if (instant) c.yaw = 0;
    const rows = DEPLOY_D + 6;
    let k = Math.min(c.vw / FIELD_W, c.vh / (rows * c.ay));
    for (let i = 0; i < 3; i++) k = Math.min(c.vw / FIELD_W, c.vh / (rows * c.ayAt(k)));
    if (c.vw < 640) k = Math.max(k, 11);
    k = Math.max(c.minK, k);
    c.setTarget(FIELD_W / 2, FIELD_H - c.vh / (2 * k * c.ayAt(k)) + 0.4, k, instant);
  }
  focusOn(x: number, y: number, zoom?: number, instant = false): void {
    const v = this.toVisual(x, y);
    this.cam.setTarget(v.x, v.y, zoom === undefined ? this.cam.tk : this.cam.minK * zoom, instant);
  }
  zoomBy(f: number, sx?: number, sy?: number): void { this.cam.zoomBy(f, sx, sy); }
  consumeDrag(): boolean { return this.controls.consumeDrag(); }
  get wasDrag(): boolean { return this.controls.wasDrag; }

  private get ox(): number { return this.cssW / 2 - this.cam.cx * this.cam.k; }
  private get oy(): number { return this.cssH / 2 - this.cam.cy * this.cam.k * this.ayNow; }
  worldToScreen(x: number, y: number, clipNear = false): { x: number; y: number } {
    this.placeCamera();
    const v = this.v3.set(x, this.surface?.height(x,y) ?? 0, y).applyMatrix4(this.camera.matrixWorldInverse);
    // Keep the near edge of a large range contour below the screen as
    // it crosses behind the deployment camera, instead of flipping it.
    if (clipNear) v.z = Math.min(-this.camera.near, v.z);
    v.applyMatrix4(this.camera.projectionMatrix);
    return { x: (v.x + 1) * 0.5 * this.cssW, y: (1 - v.y) * 0.5 * this.cssH };
  }
  private screenRay(px:number,py:number) {
    this.placeCamera();
    this.ndc.set((px / Math.max(1, this.cssW)) * 2 - 1, 1 - (py / Math.max(1, this.cssH)) * 2);
    this.ray.setFromCamera(this.ndc, this.camera);
    return this.ray.ray;
  }
  /** Pick the first solid on a sightline. Test the actual turret or
   * aircraft before falling back to the painted squad area in the UI. */
  pickBoard(px:number,py:number) {
    if(!this.deployUsed.length)return;
    const ray=this.screenRay(px,py);
    const start=ray.at(this.camera.near,_v3);
    const end=ray.at(this.camera.far,_v3b);
    let picked:BoardUnit|undefined;
    for(let i=0;i<this.deployUsed.length;i++){
      const unit=this.deployed[i];
      if(unit.ghost || unit.uid===undefined)continue;
      const rig=this.deployUsed[i];
      // Reject distant squads before touching their triangle bounds.
      const reach=Math.max(rig.radius,rig.height,rig.L,rig.W)+.25;
      if(ray.distanceSqToPoint(rig.root.position)>reach*reach)continue;
      if(surfaceStop(rig.tpl.solids,rig,start,end,false)>=0)picked=unit;
    }
    return picked;
  }
  /** Project the visible aircraft, not their shadows. Members of one flight
   * can have different clearance heights over the same formation. */
  boardCenter(side: Side, uid: number, pending: boolean) {
    if (!this.deployUsed.length) return;
    this.placeCamera();
    let x = 0, y = 0, count = 0;
    for (let i = 0; i < this.deployUsed.length; i++) {
      const unit = this.deployed[i];
      if (unit.side !== side || unit.uid !== uid || !!unit.pending !== pending || unit.ghost) continue;
      const rig = this.deployUsed[i];
      if (!rig.root.visible) continue;
      if (!rig.flying) return; // ground squads keep their footprint center
      const p = this.v3.copy(rig.root.position);
      p.y += rig.midY;
      p.project(this.camera);
      if (Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) <= 1) {
        x += p.x; y += p.y; count++;
      }
    }
    return count ? { x: (1 + x / count) * this.cssW / 2, y: (1 - y / count) * this.cssH / 2 } : null;
  }
  screenToWorld(px: number, py: number, height = 0): { x: number; y: number } {
    const {origin:o,direction:d}=this.screenRay(px,py);
    // A low lens can be below a jet. Accept only forward intersections.
    const distance = Math.abs(d.y) > 1e-6 ? (height-o.y) / d.y : Infinity;
    const t = this.surface && height === 0 ? this.surface.pick(o,d,this.camera.far)
      : distance >= 0 ? Math.min(this.camera.far,distance) : this.camera.far;
    return { x: o.x + d.x * t, y: o.z + d.z * t };
  }
  scaleAt(x: number, y: number): { k: number; ay: number } {
    const a = this.worldToScreen(x, y), b = this.worldToScreen(x + 1, y), c = this.worldToScreen(x, y + 1);
    const k = Math.max(1e-6, Math.hypot(b.x - a.x, b.y - a.y));
    return { k, ay: Math.hypot(c.x - a.x, c.y - a.y) / k };
  }
  centerOn(x: number, y: number): void { const v = this.toVisual(x, y); this.cam.centerOn(v.x, v.y); }
  frameWorldBox(x0: number, y0: number, x1: number, y1: number): void {
    const a = this.toVisual(x0, y0), b = this.toVisual(x1, y1);
    this.cam.frameBox(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(a.x, b.x), Math.max(a.y, b.y));
  }
  /** Position the perspective camera from the Camera state (no shake): looking at the view centre from the
   *  viewer's side at ELEV, at the distance where one cell spans k CSS px across the centre. Cached per state. */
  private placeCamera(): void {
    const c = this.cam, k = c.k;
    const a = this.camAt, tilt = this.angled ? (this.battle ? 2 : 1) : 0;
    // A stationary focus can still change height and pitch through a
    // climb or collapse. A pick between draws needs the same projection.
    const lift=this.lensHeight??0, minimum=this.minTakePitch??0, low=this.lowTake??0;
    if (a[0] === c.cx && a[1] === c.cy && a[2] === k && a[3] === this.cssW && a[4] === this.cssH && a[5] === tilt && a[6] === this.viewerSide && a[7] === c.yaw &&
        a[8]===lift && a[9]===minimum && a[10]===low && a[11]===c.minK) return;
    a[0] = c.cx; a[1] = c.cy; a[2] = k; a[3] = this.cssW; a[4] = this.cssH; a[5] = tilt; a[6] = this.viewerSide; a[7] = c.yaw;
    a[8]=lift; a[9]=minimum; a[10]=low; a[11]=c.minK;
    const t = this.toVisual(c.cx, c.cy); // symmetric: visual centre -> world centre
    // Only the opt-in director may look above the horizon. Deployment
    // and manual zoom keep a valid ground ray at every screen corner.
    const height = lift + (this.surface?.height(t.x,t.y) ?? 0);
    const s = this.viewerSide === 1 ? -1 : 1;
    const D = this.cssH / (2 * k * Math.tan((FOV * Math.PI) / 360));
    // Look slightly up at the bearing from below it. On portrait screens
    // the lens backs out considerably, so cap the drop above the ground.
    // Ease the last fraction of the lift back into the low angle. A
    // direct switch at zero would snap the horizon during a handoff.
    const drop = Math.min(.028, .44 * height / D);
    const lowPitch = minimum - drop*(1-THREE.MathUtils.smoothstep(minimum,0,.05));
    const pitch = Math.max(minimum, pitchAt(k / c.minK, !!this.battle));
    const desired = this.angled ? lerp(pitch,lowPitch,low) : Math.PI / 2 - 1e-3;
    this.camera.aspect = this.cssW / Math.max(1, this.cssH);
    this.camera.near = Math.max(0.5, D * 0.05);
    this.camera.far = D * 4 + 300;
    // turned view (Camera.yaw): the camera orbits the look-at point; screen down is the visual (-sin, cos) direction,
    // which the side-1 flip turns into s * that in the world
    const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
    const e = perimeterPitch(desired, this.map.id, t.x, t.y, -s * sy, s * cy, D, height);
    this.camera.position.set(t.x - s * sy * D * Math.cos(e), height + D * Math.sin(e), t.y + s * cy * D * Math.cos(e));
    if (this.surface && this.camera.position.y < 1.4) {
      const eye = this.camera.position;
      eye.y = Math.max(eye.y, this.surface.height(eye.x, eye.z) + .4);
    }
    // Keep the horizon upright as the director crosses zero pitch.
    this.camera.up.set(s * sy * Math.sin(e), Math.cos(e), -s * cy * Math.sin(e));
    this.camera.lookAt(t.x, height, t.y);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /** photosensitivity-safe shake (shake3d.ts): nothing at the fit view, strongest zoomed in, hard-capped (CSS px) */
  private shakeOffset(): { sx: number; sy: number } {
    this.shake.scale = this.shakeScale;
    return this.shake.offset(this.time);
  }

  /** Camera shake for the booms in this frame's events: located, sized by the blast (see shake3d.ts). Kept apart from
   *  the effects so the effect code stays free to change. */
  private shakeFor(e: BattleEvent, drop?:DropCue): void {
    const sh = this.shake;
    switch (e.t) {
      case 'fire': {
        // the biggest guns kick the camera a little where they fire
        const def = MODULE_BY_ID.get(e.moduleId);
        if ((def?.mount === 'XL' || def?.mount === 'L') && (def.category === 'cannon' || def.category === 'artillery')) {
          const st=poweredStyle(e.moduleId,e.energy);
          sh.add(e.x,e.y,.24*st.s*st.impulse);
        }
        break;
      }
      case 'beam': {
        const st = poweredStyle(e.moduleId,e.energy);
        if (st.fam === 'rail') sh.add(e.x1, e.y1, Math.min(3.3,(.32+.68*st.s)*st.impulse));
        break;
      }
      case 'explode': {
        const st = poweredStyle(e.moduleId,e.energy), r = Math.max(.3,burstRadius(e.radius,st.blast));
        if (st.fam==='bomb' && st.def) {
          if (!drop || drop==='lead') sh.add(e.x,e.y,gravityShock(st.def,r,plateCharge(st.energy,st.blast)));
          break;
        }
        sh.add(e.x, e.y, r * (BLAST_SHAKE[st.fam] ?? 1) * (st.fam === 'cluster' && e.radius < 1.1 ? 0.55 : 1) * (e.air ? 0.5 : 1));
        break;
      }
      case 'death': {
        const lv = e.wreck, sz = e.size * (e.flying ? 0.7 : 1);
        sh.add(e.x, e.y, lv === 0 ? 0.3 + sz * 0.3 : sz * (0.55 + 0.3 * lv));
        break;
      }
    }
  }

  /** place the three camera + sun shadow frustum from the Camera state */
  private syncCamera(): void {
    const c = this.cam, k = c.k;
    const t = this.toVisual(c.cx, c.cy);
    const sh = this.shakeOffset();
    this.camAt[0] = NaN; // re-place (a previous frame's shake moved the camera)
    this.placeCamera();
    this.fitShadow(); // to the steady view, before any shake
    if (sh.sx || sh.sy) {
      this.camAt[0] = NaN; // shaken: the next mapping call re-places it
      if (this.level === 3 && this.battle) {
        // A film-plane shift keeps terrain depth and foreground aligned
        // through shake without invalidating a stationary ground pass.
        const c = this.camera, p = c.projectionMatrix;
        p.elements[8] = 2 * Math.round(sh.sx * this.dprNow) / this.canvas.width;
        p.elements[9] = 2 * Math.round(sh.sy * this.dprNow) / this.canvas.height;
        c.projectionMatrixInverse.copy(p).invert();
      } else {
        const me = this.camera.matrixWorld.elements;
        this.camera.position.x += (me[0] * sh.sx + me[4] * sh.sy) / k;
        this.camera.position.y += (me[1] * sh.sx + me[5] * sh.sy) / k;
        this.camera.position.z += (me[2] * sh.sx + me[6] * sh.sy) / k;
        this.camera.updateMatrixWorld();
      }
    }
    // haze scales with the camera distance: the far side of the view fades a little, more as the pitch drops
    const fog = this.scene.fog as THREE.Fog | null;
    if (fog) {
      const D = this.cssH / (2 * k * Math.tan((FOV * Math.PI) / 360));
      const close = this.battle && this.angled ? clamp((k / c.minK - 2) / 6, 0, 1) : 0;
      fog.near = D * lerp(.86, 1, close);
      fog.far = lerp(D * 2.86, D + 36 + D * .36, close);
      // Reuse the existing kicker for the second break in the cloud bank.
      // Keep the ordinary tactical camera and map lighting at full fill.
      const low = this.battle ? this.lowTake : 0;
      this.scene.environmentIntensity = this.mapFill * (1 - .35 * low);
      this.stage.hemi.intensity = .30 - .16 * low;
      const back = this.stage.back;
      back.color.lerpColors(this.coolBack, this.warmBack, low);
      back.intensity = 1.02 + .98 * low;
      this.horizon.update(this.camera, fog, close, low,this.rt*DT);
      back.position.lerpVectors(this.backDir, this.horizon.breakLight, low);
      for (const card of this.overheadClouds) card.visible = !this.horizon.mesh.visible;
    }
    const hw = this.cssW / (2 * k), hh = this.cssH / (2 * k * this.ayNow);
    this.shake.setView(t.x, t.y, Math.hypot(hw, hh), k / c.minK);
  }

  /** Fit the sun's shadow map to what the (unshaken) camera sees: the ground and the unit tops standing on it, taken
   *  where the four screen corners' rays meet the planes y = 0 and y = 2.2, kept to the field and its rim. */
  private fitShadow(): void {
    const cam = this.camera;
    const pts = this.shadowPts;
    let n = 0;
    for (const [px, py] of CORNERS) {
      this.ndc.set(px, py);
      this.ray.setFromCamera(this.ndc, cam);
      const o = this.ray.ray.origin, d = this.ray.ray.direction;
      for (const h of [0, this.surface ? 3.2 : 2.2]) {
        // rays above the horizon in a low tracking shot stop at the far haze
        const t = d.y < -1e-3 ? clamp((h - o.y) / d.y, 0, cam.far) : cam.far;
        pts[n++] = clamp(o.x + d.x * t, -20, FIELD_W + 20);
        pts[n++] = h;
        pts[n++] = clamp(o.z + d.z * t, -20, FIELD_H + 20);
      }
    }
    this.sunShadow.fit(pts);
  }

  /* ------------------------------------------------------------------------------------------ quality / render */

  /** Frame-time driven level: 0 = AO + bloom + shadows (a 4096 map where the GPU takes it), 1 = no AO, 2 = no bloom +
   *  1x pixels + only the bigger units cast, 3 = no shadow maps (contact blobs only) + direct render. */
  private updateQuality(units: number, load: number): { ao: boolean; bloom: boolean; shadow: boolean; direct: boolean } {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dtMs = this.lastRender ? now - this.lastRender : 16;
    this.lastRender = now;
    const visible = typeof document === 'undefined' || !document.hidden;
    const pacing = this.pacing ??= new FrameQuality();
    const L = this.level = pacing.sample(this.quality, dtMs, visible, load);
    // Adaptive recovery can remove the post passes and shadow map without
    // stripping all surface relief from a single screen-filling vehicle.
    // Explicit low quality and the user's texture switch still take priority.
    const closeDetail = this.quality === 'auto' && this.cam.k >= 70;
    setSurfaceDetail(this.unitTextures && (L < 3 || closeDetail));
    const dpr = this.dprFor(L);
    if (dpr !== this.dprNow) { this.dprNow = dpr; this.resize(); }
    // AO only pays off when zoomed in and the scene is light
    const aoZoom = this.cam.k >= 9;
    const ao = L === 0 && aoZoom && load <= 120;
    this.fx.lod = L >= 2 ? 0.5 : units > 160 ? 0.6 : 1;
    // shadow casters: small units only ever get their contact blob; level 2 and very crowded zoomed-out views keep
    // shadows for the bigger hulls and aircraft only (casters cost the shadow pass their triangles). Wrecks are full
    // hulls too, so they count toward the crowding. The map itself stays on (switching it off recompiles every
    // material: a hitch mid-battle) until level 3.
    const shadow = this.shadowsOn && L <= 2;
    // Give a pinch gesture some travel before switching back. In a
    // crowd each switch throws away the old 2048 or 4096 shadow target.
    const wide = this.cam.k < this.shadowZoomThreshold;
    this.shadowZoomThreshold = wide ? 12.5 : 11.5;
    this.shadowTier = SHADOW_TIER + (L >= 2 ? 1 : 0) + (wide && load > 250 ? 1 : 0) + (wide && load > 420 ? 1 : 0);
    this.layer.setShadowTier(shadow ? this.shadowTier : Infinity);
    this.sunShadow.setMapSize(L === 0 && (!wide || load <= 250) && this.bigShadowOk() ? 4096 : 2048);
    return { ao, bloom: L <= 1, shadow, direct: L >= 3 };
  }

  private bigShadowOk(): boolean {
    try { return this.renderer.capabilities.maxTextureSize >= 8192; } catch { return false; }
  }

  /** units drawn with their far-view (low-detail) geometry: on below LOD_FAR_K px per cell, off again above LOD_NEAR_K */
  private lodFar = false;
  private render(units: number): void {
    this.lastUnits = units;
    this.lodFar = this.cam.k < (this.lodFar ? LOD_NEAR_K : LOD_FAR_K);
    this.layer.setFar(this.lodFar);
    const q = this.updateQuality(units, units + this.wrecks.length);
    this.syncCamera();
    this.scene.userData.fieldTime = this.battle ? this.rt*DT : 0;
    this.scene.userData.reflectDeck = !!this.battle && this.map.id==='bastion' &&
      this.level<=1 && this.camera.position.y<33 && this.cam.k/this.cam.minK>2.7;
    const lens=this.battle && this.angled && this.level<2
      ? THREE.MathUtils.smoothstep(this.cam.k/this.cam.minK,3.6,8.2)*(1-THREE.MathUtils.smoothstep(this.camera.matrixWorld.elements[9],.58,.95))
      : 0;
    this.post.setBattleLens?.(lens,this.cam.k/this.cssH,this.flashScale);
    this.weather.update(this.rt*DT,this.battle ? this.cam.k/this.cam.minK : 0,this.level,this.camera,this.canvas.height);
    this.scatter.update(this.map.id, FIELD_W, FIELD_H, this.camera, this.cam.k, this.level, this.viewerSide, this.cssH);
    // Off-camera casters can still shade visible ground.
    this.layer.flush(this.camera, q.shadow ? this.sunShadow : undefined);
    // compile the wreck / cloak twins of each design as it first shows up, off the frame (the parallel-compile
    // extension), instead of synchronously on its first death mid-fight (a visible hitch)
    // (only the unit layer, lit by the scene: compiling the whole scene again stalled software-GL browsers)
    if (this.layer.prewarm()) this.renderer.compileAsync(this.layer.group, this.camera, this.scene).catch(() => { /* lost context */ });
    this.sun.castShadow = q.shadow;
    this.renderer.shadowMap.enabled = q.shadow;
    this.renderer.shadowMap.needsUpdate = q.shadow;
    const hdr = lerp(0.35, 1, clamp(this.flashScale, 0, 1));
    this.fx.hdr = hdr;
    this.renderer.toneMappingExposure = 1 + this.fx.flashA * 0.16 * clamp(this.flashScale, 0, 1);
    this.renderer.info.reset();
    if (q.direct && this.terrain && this.battle) this.groundCache.draw(this.renderer, this.scene, this.camera, this.terrain.group);
    else if (q.direct) this.renderer.render(this.scene, this.camera);
    else {
      if (this.post.gtao) this.post.gtao.enabled = q.ao;
      if (this.post.bloom) { this.post.bloom.enabled = q.bloom; this.post.bloom.strength = 0.3 + 0.25 * clamp(this.flashScale, 0, 1); }
      // A second geometry pass costs most when armies fill the screen. At
      // close range it also inks the panels like a miniature. Keep only a
      // faint separation edge on lighter tactical views.
      this.outline.enabled = this.lodFar && units + this.wrecks.length <= 180 && this.level < 2;
      if (this.outline.enabled) this.outline.renderMask(this.renderer, this.scene, this.camera);
      this.post.render();
    }
    // overlay on top of the finished frame (exact colours, no tone mapping)
    const r = this.renderer, ac = r.autoClear;
    r.autoClear = false;
    r.clearDepth();
    if (this.showMarkers()) r.render(this.ui.scene, this.camera);
    r.autoClear = ac;
  }

  /** diagnostics for the last frame (all passes: shadow, AO normals, main, bloom, output, overlay) */
  get stats() {
    const i = this.renderer.info;
    return {
      calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures,
      units: this.lastUnits, particles: this.fx.particleCount, level: this.level, frameMs: this.pacing?.meanMs ?? 16, templates: this.layer.stats.templates,
      instancedMeshes: this.layer.liveMeshes, overlayQuads: this.ui.quads, lodFar: this.lodFar,
    };
  }

  /* ------------------------------------------------------------------------------------------- unit pool */

  private teamOf(side: Side): 0 | 1 { return side === this.viewerSide ? 0 : 1; }
  private paints: [number, number, number][] = [];
  /** linear rgb of a side's team body paint (blown-up hull debris) */
  private paintOf(side: Side): [number, number, number] {
    const t = this.teamOf(side);
    if (!this.paints[t]) this.paints[t] = teamHullRgb(t);
    return this.paints[t];
  }
  private clearBattle(): void {
    for (const v of this.bu.values()) this.layer.release(v.rig);
    this.bu.clear();
    this.tickUnits=undefined;
    this.aimCells=undefined;
    this.shotCells=undefined;
    for (const w of this.wrecks) if (w.rig) this.layer.release(w.rig);
    this.wrecks = [];
    this.opticalBodies=undefined;
    this.wreckHardware.reset();
    for (const f of this.fallers) this.layer.release(f.rig);
    this.fallers = [];
    this.shotBarrels.clear(); this.lastBarrel.clear(); this.shotN.clear();
    this.releases?.clear(); this.detonations?.clear(); this.lastFlights=undefined;
    this.afterPose.length=this.muzzleQueue.length=0;
    this.burstFlashes?.clear();
    this.contacts.clear();
    this.ruts.clear();
    this.selectionMarks.visible = true;
    this.fx.clear();
    this.pressure.clear();
    this.shake.clear();
    this.projRec.clear();
    this.closing?.clear(); this.incoming?.clear();
    this.withheld?.clear();
    this.spin.clear(); this.clusterPts.length = 0;
    this.prevU.clear(); this.curU.clear(); this.prevP.clear(); this.curP.clear();
    this.pending = new BattleQueue();
    this.pendingBattle=undefined;
    this.usePush=false;
  }
  private releaseBoard(): void {
    for (const r of this.deployUsed) this.layer.release(r);
    this.deployUsed.length = 0;
    this.deployed = [];
  }

  /* ---------------------------------------------------------------------------------------------- board */

  drawBoard(units: BoardUnit[], overlay: BoardOverlay, time: number): void {
    this.checkSize();
    const dt = this.time ? clamp(time - this.time, 0, 0.1) : 0;
    this.time = time;
    setShimmerTime(time);
    if (this.director) this.setDirector(false);
    if (this.battle) { this.battle = null; this.lastTick = -1; this.clearBattle(); }
    this.cam.update(dt);
    this.fx.eye.copy(this.camera.position);
    this.fx.viewFrom(this.camera, this.renderer.domElement.height, this.sun);
    this.fx.update(dt);
    // shake comes from shake3d (located, sized jolts); the effects' own unlocated trauma is not used
    this.fx.trauma = 0;
    this.shake.update(dt);
    this.fx.flashA = Math.max(0, this.fx.flashA - dt * 3);
    this.deployment.update(units, overlay, time, this.cam.k);
    this.releaseBoard();
    this.deployed=units;
    this.syncCamera();
    this.ui.begin(this.camera, this.cam.k);
    this.shields.begin();
    this.lift.begin(time, this.cam.k, this.post.shimmer);
    let nSel = 0;
    for (const u of units) {
      const team = this.teamOf(u.side);
      const rig = this.layer.acquire(u.design, team);
      this.deployUsed.push(rig);
      const ang = u.side === 0 ? -Math.PI / 2 : Math.PI / 2;
      const h=rig.flying ? flyHeight(rig.S,rig.jet)+.4+this.deployment.liftAt(this.deployUsed.length-1)
        : this.surface?.height(u.x,u.y) ?? 0;
      this.placeRig(rig,u.x,u.y,ang,h);
      rig.carryWeapons();
      if (!u.ghost && (rig.tpl.animates || rig.tpl.hasActuators)) rig.locomote(0, false, time + u.x * 0.37, dt);
      if (!u.ghost && !u.dim && u.design.mobility === 'hover') this.lift.submit(rig,0);
      rig.update(dt);
      const look: Look = u.invalid ? 'invalid' : u.ghost ? 'ghost' : u.dim ? 'cloak' : 'normal';
      rig.look = look;
      // Match the first battle frame at the same lens. A nearby titan
      // can span a hundred pixels with whole squads still in the distance.
      this.layer.submit(rig, look, this.farRank(rig, u.x, rig.root.position.y, u.y, true));
      if (u.selected) {
        const y = rig.flying ? rig.root.position.y + rig.midY : .066;
        this.selectionMatrix.makeScale((rig.W + .28) * 1.25, 1, (rig.L + .28) * 1.25).setPosition(u.x,y,u.y);
        this.selectionMarks.setMatrixAt(nSel++, this.selectionMatrix);
      }
      if (u.level > 1 && !u.ghost) this.drawPips(u.x, u.y, rig, ang, u.level, 1);
    }
    this.shields.end();
    this.ui.end();
    this.selectionMarks.count = nSel;
    uploadPrefix(this.selectionMarks.instanceMatrix, nSel);
    this.syncProjectiles([]);
    this.render(units.length);
  }



  /* --------------------------------------------------------------------------------------------- battle */

  pushEvents(events: BattleEvent[], battle?: Battle): void {
    // A new fight can start before the old fight's last draw. Never
    // resolve an earlier casualty against a recycled unit number.
    if (battle && this.pendingBattle!==battle) {
      this.pending=new BattleQueue();
      this.pendingBattle=battle;
    }
    this.usePush = true;
    if(this.director && (!battle || battle===this.battle)){
      for(const e of events){
        if(e.t==='explode')this.director.event(e);
        if(e.t==='fire'){
          const u=(battle??this.battle)?.units[e.unit];
          if(u && (!u.cloaked || u.side===this.viewerSide))this.director.event(e);
        }
      }
    }
    this.pending.push(events);
  }

  private reset(b: Battle): void {
    if(this.battle && this.director)this.director=this.director.restart();
    // The timer may have posted the opening volley before the first draw.
    const pending = this.usePush && (!this.pendingBattle || this.pendingBattle===b) ? this.pending : null;
    this.clearBattle();
    if (pending) {
      this.pending=pending;
      this.pendingBattle=b;
      this.usePush=true;
    }
    this.selectionMarks.visible = false;
    this.battle = b;
    this.lastTick = -1;
    this.sinceTick = 0;
    this.rt = this.prevTick = this.curTick = 0;
    this.rateWin.n = this.rateWin.t = 0;
    this.deployment.group.visible = false;
    this.selectionMarks.count = 0;
    this.releaseBoard();
  }

  drawBattle(battle: Battle, frameDt: number, playback?: Playback): void {
    this.checkSize();
    // The viewer can move and inspect a frozen frame. Animation, recoil
    // and flight trails advance with the fight, including slow motion.
    // Bound a single effects integration after a stall, never the game clock.
    const cameraDt=clamp(frameDt,0,.1);
    const dt=playback ? Math.min(.2,playback.elapsed) : cameraDt;
    this._lastFrameDt = playback ? dt : dt || 1 / 60;
    this.time += dt;
    if (battle !== this.battle || battle.tick < this.lastTick) this.reset(battle);
    let newTicks: BattleEvent[] | null = null;
    // a big jump (SKIP to the end) is shown as-is: units that died unseen leave their hulks
    let jump = false;
    const newTick = battle.tick !== this.lastTick;
    const gap=battle.tick-Math.max(0,this.lastTick);
    const keep=playback && gap<=playback.liveTicks ? playback.liveTicks : 2;
    const catchUp = newTick && battle.tick > 0 && (this.lastTick<0 || gap>(this.usePush?keep:1));
    if (newTick) {
      this.fx.syncGroundFire(battle.groundFires);
      const n = battle.tick - this.lastTick;
      jump = this.lastTick >= 0 && n > 40;
      if (jump) { this.contacts.clear(); this.pressure.clear(); this.closing?.clear(); }
      // ticks per second as observed by this view (speed x frame pacing), measured over >= 0.2 s windows; the time since
      // the previous snapshot includes this frame; long gaps (pause, background tab) say nothing about the rate
      const span = this.sinceTick + dt;
      if (playback || this.lastTick < 0 || jump || span >= 0.4) this.rateWin.n = this.rateWin.t = 0;
      else if (span >= 0.05 && (n / span > this.tickRate * 1.7 || n / span < this.tickRate * 0.6)) {
        this.tickRate = clamp(n / span, 1, 600);
        this.rateWin.n = this.rateWin.t = 0;
      } else {
        this.rateWin.n += n;
        this.rateWin.t += span;
        const r = this.rateWin.n / this.rateWin.t;
        const changed = this.rateWin.t >= 0.05 && (r > this.tickRate * 1.7 || r < this.tickRate * 0.6);
        if (this.rateWin.t >= 0.2 || changed) {
          this.tickRate = clamp(changed ? r : lerp(this.tickRate, r, 0.6), 1, 600);
          this.rateWin.n = this.rateWin.t = 0;
        }
      }
      const snapJump = this.lastTick < 0 || jump;
      this.prevTick = snapJump ? battle.tick : this.curTick;
      this.curTick = battle.tick;
      if (snapJump) this.rt = battle.tick;
      this.prevU = this.curU; this.curU = new Map();
      for (const u of battle.units) if (u.alive) this.curU.set(u.id, {
        x:u.x,y:u.y,angle:u.angle,mounts:u.mounts.map(m=>m.angle),
        flightLift:u.flightLift,flightRoll:u.flightRoll,flightPitch:u.flightPitch,
      });
      if (snapJump) this.prevU = new Map(this.curU);
      this.prevP = this.curP; this.curP = new Map();
      for (const p of battle.projectiles) this.curP.set(p.id, { x: p.x, y: p.y, z: p.z, angle: p.angle, progress: p.progress });
      if (snapJump) this.prevP = new Map(this.curP);
      this.lastTick = battle.tick;
      this.sinceTick = 0;
      if (!this.usePush) newTicks = battle.events;
    } else this.sinceTick += dt;
    if (playback) {
      // dt already includes playback speed. Velocities derived from
      // snapshots and rotary drives must use the original step length.
      this.tickRate=1/DT;
      this.rt=Math.max(this.rt,playback.time-1);
    } else {
      const target = this.curTick + this.sinceTick * this.tickRate - 1;
      this.rt += dt * this.tickRate;
      this.rt += (target - this.rt) * (1 - Math.exp(-dt * 3));
    }
    this.rt = clamp(this.rt, this.prevTick, this.curTick);
    this.alpha = this.curTick > this.prevTick ? (this.rt - this.prevTick) / (this.curTick - this.prevTick) : 1;
    this.boxes.clear();

    // The same simulation step can feed several display frames. A
    // delayed beam may retain a previous index, so never empty it in
    // place. The playground can also spawn a block while paused.
    const refresh=newTick || this.tickUnits?.size!==battle.units.length;
    const byId=refresh ? new Map<number, SimUnit>() : this.tickUnits!;
    this.tickUnits=byId;
    for (const u of battle.units) {
      if(refresh)byId.set(u.id,u);
      if (!u.alive) continue;
      if (!this.bu.has(u.id)) this.bu.set(u.id, this.acquireActor(u));
    }
    this.hitBudget = 60;
    const events = newTicks ?? this.pending.drain(e => {
      if (e.t !== 'death') { this.handleEvent(e, byId); return; }
      const v = this.bu.get(e.unit);
      if (!v) return;
      // A skipped blast has no surviving surface sample. Restore its
      // wreck without inventing a crater under the hull.
      if (!e.flying) this.toWreck(e.unit, v.rig, e.x, e.y, byId.get(e.unit)?.angle ?? 0, e.wreck, e.kind,
        true,0,undefined,surfaceCharge(MODULE_BY_ID.get(e.moduleId)));
      else { this.layer.release(v.rig); this.bu.delete(e.unit); }
    },keep);
    if (events.length || this.closing?.size) {
      setActiveShake(this.shake);
      if(this.closing?.size)this.finishMotors(byId);
      this.indexArrivals(events,byId);
      const sharedLosses = sharedBlastLosses(events);
      let dispenser:DispenserWave|undefined;
      for (const e of events) {
        if((e.t==='explode'||e.t==='hit') && e.round!==undefined && this.closeMotor(e,byId))continue;
        // One pressure front gives the camera one jolt, even if it
        // catches a whole squad.
        const sharedBlast = e.t === 'death' && sharedLosses?.has(e);
        let drop:DropCue|undefined;
        if (e.t==='explode') {
          const def=MODULE_BY_ID.get(e.moduleId);
          if (def?.category==='bomb' && def.pellets) drop=(dispenser??=new DispenserWave()).next(e,def);
        }
        if (!sharedBlast) this.shakeFor(e,drop);
        this.handleEvent(e, byId, sharedBlast, drop);
      }
      this.incoming?.clear();
      this.railOrigin = this.toolOrigin = undefined;
      this.shotFrom.clear(); this.lastBlast = null;
      if (!this.muted && events.length) try { battleSfx(events); } catch { /* audio optional */ }
    }
    if(catchUp)this.resumeBeams(byId);
    if (this.director && this.cam.userAt !== this.directorInput) this.setDirector(false);
    if (this.director) {
      // Shot length is measured in viewing seconds, excluding pause.
      const takeDt=playback?.rate===0 ? 0 : clamp(frameDt,0,.25);
      const shot = this.director.shot(battle, this.viewerSide, takeDt, playback ? playback.rate*DT : 1);
      if (shot) {
        this.lowTake = shot.cut ? 1 : lerp(this.lowTake,1,1-Math.exp(-takeDt*4));
        // Back off on portrait screens to keep the gun and rear legs in frame.
        const span = this.directorSpan()/this.cam.minK;
        const zoom = shot.field > 0 ? span/shot.field : shot.minField ? Math.min(shot.zoom,span/shot.minField) : shot.zoom;
        const lens=this.director.lens.sample(shot,zoom,takeDt);
        this.cam.tyaw = this.cam.yaw = lens.yaw;
        this.minTakePitch = lens.pitch;
        this.lensHeight = lens.lift;
        this.focusOn(lens.x,lens.y,lens.zoom,true);
      }
    }
    // Hold the exact lens pose, including any unfinished automatic
    // glide. Manual input above releases the director immediately.
    if (!this.director || playback?.rate!==0) this.cam.update(cameraDt);
    this.syncCamera();
    this.ui.begin(this.camera, this.cam.k);
    this.shields.begin();

    this.lift?.begin(this.time, this.cam.k, this.post?.shimmer);
    // units
    let alive = 0;
    for (const u of battle.units) if (u.alive) alive++;
    // damage smoke: full rate up to ~90 units on the field, thinned out beyond (and with the effect LOD)
    this.ruts.update(this.rt * DT, !!this.map.baked, this.map.id);
    this.dmgK = Math.min(1, 90 / Math.max(1, alive)) * this.fx.lod;
    alive = 0;
    // Resolve the walkers' feet before a smaller gun lays on them. A
    // shooter listed first in the army must not aim one stride behind.
    this.posePass++;
    for(let size=5;size>=2;size--) for(const u of battle.units)
      if(u.alive && u.stats.size===size)this.poseLinked(u,dt,byId);
    for (const u of battle.units) {
      if (!u.alive) {
        const v = this.bu.get(u.id);
        if (v && jump && !u.flying) this.toWreck(u.id, v.rig, u.x, u.y, u.angle, 1, 'kinetic', true);
        else if (v) { this.layer.release(v.rig); this.bu.delete(u.id); }
        continue;
      }
      alive++;
      if(u.stats.size<2)this.poseLinked(u,dt,byId);
    }
    this.contacts.flush(dt);
    for(const emit of this.afterPose) emit();
    this.afterPose.length=0;
    for (const {event:e, barrel, spin} of this.muzzleQueue) {
      const rig = this.posedRig(e.unit);
      if (rig?.blocked(e.mount)) continue;
      const m = rig?.muzzleWorld(e.mount, _v3, barrel);
      const st = poweredStyle(e.moduleId,e.energy);
      if (pulseWeapon(e.moduleId) && rig && m) {
        const axis=rig.muzzleDir(e.mount,_v3b,barrel);
        if (axis) boltRelease(this.fx,m,axis,roundDiameter(rig,e.mount)||st.rw,e.moduleId==='empcannon',st.s*st.flash);
        continue;
      }
      if (!st.muzzle) continue;
      const ca = Math.cos(e.angle), sa = Math.sin(e.angle);
      const x = m?.x ?? e.x, y = m?.y ?? GUN_H + (this.surface?.height(e.x,e.y)??0), z = m?.z ?? e.y;
      const bore = roundDiameter(rig,e.mount);
      const direction=rig?.muzzleDir(e.mount, _v3b, barrel) ?? undefined;
      const flak=e.moduleId==='skyfortress', siege=e.moduleId==='siege240';
      // The fire control alternates four mouths. Each is considerably
      // smaller than the other guns of the same mount class.
      const lead=(bore||st.rw)*(siege?7:flak?4:0);
      if (e.moduleId === 'barrage' && rig && m)
        barrageFlash(this.fx, rig, e.mount, bore || st.rw, st.s * st.flash);
      else if (e.moduleId==='doomsday' && direction)
        doomsdayBlast(this.fx,x,y,z,direction,bore||st.rw,barrel,st.s*st.flash,st.s*st.plume);
      else this.fx.muzzleFx(x, y, z, ca, sa, st.s * st.flash * (flak?.56:1), st.muzzle, spin, direction, lead, bore);
      if (direction && (flak || siege || e.moduleId==='avenger'))
        ventGas(this.fx,e.moduleId,x,y,z,direction,bore||st.rw,spin,st.s*st.plume);
      if (direction && e.moduleId==='clusterhow')
        breechBlast(this.fx,x,y,z,direction,bore||st.rw,st.s*st.plume);
      // Blast washes across the ground even from an elevated barbette.
      // Attenuate with height so airborne cannons cannot kick up a full wake.
      const reach = st.s * st.plume;
      if (RECOIL[st.fam]?.[3] && reach >= .45 && !this.posedRig(e.unit)?.flying) {
        const lift = y-(this.surface?.height(x,z)??0);
        const pressure = Math.min(2.55, reach) * clamp(1.28 - lift/(2.6+1.55*reach),0,1);
        if (pressure > .28) this.fx.gunDust(x + ca * .2, z + sa * .2, ca, sa,
          pressure * (st.fam === 'mortar' || st.fam === 'firebomb' ? .6 : 1));
      }
    }
    this.muzzleQueue.length = 0;
    this.burstFlashes?.clear();
    this.syncWrecks(dt);
    this.syncFallers(dt);
    this.syncProjectiles(battle.projectiles, byId);
    // When the fuel travels less than one tick there is no surviving
    // projectile to submit. Check both final poses before bridging it.
    for (const key of this.closeJets) {
      const id=Math.floor(key/16), slot=key%16;
      const rig=this.posedRig(id), mount=byId.get(id)?.mounts[slot];
      if (!rig || !mount?.moduleId || rig.blocked(slot)) continue;
      const plate=this.fedPlate(key,byId.get(mount.target));
      const tip=rig.muzzleWorld(slot,_v3), axis=rig.muzzleDir(slot,_v3b);
      if (plate && tip && axis) this.fx.thermal.pointBlank(key,tip,axis,plate,roundDiameter(rig,slot),mount.moduleId);
    }
    this.closeJets.length=0;
    this.shotBarrels.clear();
    this.releases?.clear(); this.detonations?.clear();
    this.shields.end();
    this.ui.end();
    this.fx.eye.copy(this.camera.position);
    this.fx.viewFrom(this.camera, this.renderer.domElement.height, this.sun);
    this.fx.update(dt,this.post?.shimmer);
    this.pressure.submit(this.post?.shimmer, this.time);
    // shake comes from shake3d (located, sized jolts); the effects' own unlocated trauma is not used
    this.fx.trauma = 0;
    this.shake.update(dt);
    this.fx.flashA = Math.max(0, this.fx.flashA - dt * 3);
    this.render(alive);
  }

  /** True when the full margin around a world point is outside the lens. */
  private offscreen(x: number, y: number, margin: number, height = 0): boolean {
    // Test in view space, before dividing by depth. At low angles points
    // behind the camera otherwise wrap around and submit entire formations.
    this.placeCamera();
    const p = this.v3.set(x, height, y).applyMatrix4(this.camera.matrixWorldInverse);
    const depth = -p.z;
    if (depth + margin < this.camera.near) return true;
    const half = Math.max(0,depth) * Math.tan(FOV * Math.PI / 360);
    return Math.abs(p.x) > half * this.camera.aspect + margin * 1.5 ||
      Math.abs(p.y) > half + margin * 1.1 + 60 / this.cam.k;
  }

  /** A beam can cross the entire frame with both ends outside. Only
   * reject it when a single plane excludes both ends, at their actual
   * heights. Work before the perspective divide for fly-throughs. */
  private spanOutside(ax:number, ay:number, az:number, bx:number, by:number, bz:number, pad:number) {
    this.placeCamera();
    const camera=this.camera;
    const a=_v3.set(ax,ay,az).applyMatrix4(camera.matrixWorldInverse);
    const b=_v3b.set(bx,by,bz).applyMatrix4(camera.matrixWorldInverse);
    if (Math.min(a.z,b.z)>pad-camera.near) return true;
    const slope=Math.tan(FOV*Math.PI/360);
    const av=Math.max(0,-a.z)*slope, bv=Math.max(0,-b.z)*slope;
    const aw=av*camera.aspect+pad*1.5, bw=bv*camera.aspect+pad*1.5;
    const h=pad*1.1+60/this.cam.k;
    return (a.x>aw && b.x>bw) || (a.x< -aw && b.x< -bw)
      || (a.y>av+h && b.y>bv+h) || (a.y< -av-h && b.y< -bv-h);
  }

  /** Two rigs can open fire a tick after spawning. Give both a
   * world-space bearing and armor surface before either surveys the
   * other. No time, ammunition or movement advances here. */
  private acquireActor(u:SimUnit):UView {
    const rig=this.layer.acquire(u.design, this.teamOf(u.side));
    // Joining or seeking into a battle should not restore factory paint.
    if (!u.flying && u.odometer>0 && this.map) rig.collectSoil(this.map.id,u.odometer);
    const posed=u.mounts.some(m=>m.target>=0) ||
      (rig.S>=2 && !this.offscreen(u.x,u.y,rig.radius+Math.max(rig.height,rig.radius)));
    if(posed)this.primeRig(u,rig);
    return { rig, lx: u.x, ly: u.y, seen: false, dmgT: -99, healT: -99, hpLast: u.hp, shLast: u.shield, hpShown: u.hp, shT: -99, hx: 0, hy: 0, hz: 0, hits: 0, posed };
  }

  private placeRig(rig:Rig, x:number, z:number, yaw:number, y:number, jumping=false) {
    rig.surface = this.surface;
    rig.root.position.set(x,y,z);
    rig.root.rotation.set(0,-yaw,0,'YXZ');
    if (this.surface && !rig.flying && !jumping) {
      const slope = this.surface.normal(x,z,Math.max(.64,.28*Math.min(rig.L,rig.W)),_v3);
      // Repulsors compensate for the slope independently of the hull.
      if (rig.tpl.design.mobility==='hover') slope.lerp(UP,.75).normalize();
      rig.root.quaternion.premultiply(gradeRotation.setFromUnitVectors(UP,slope));
    }
  }

  private primeRig(u:SimUnit,rig:Rig) {
    this.placeRig(rig,u.x,u.y,u.angle,this.baseHeight(u,rig),u.leap>0);
    rig.update(0);
  }

  // A first shot can arrive before poseUnit has noticed the new target.
  // Recover the cropped gun's real pivot now, without drawing its hull.
  private primeSource(v:UView,u:SimUnit|undefined,target:number|undefined,optical:boolean) {
    if(v.posed || !u)return;
    const body=this.posedRig(target);
    if(!body?.tpl?.solids || !trackArmor(v.rig,body,this.cam.k,optical))return;
    this.primeRig(u,v.rig);
    v.posed=true;
  }

  /** A heavy target can be wider than a whole attacking squad. Each
   * bearing surveys the armor it can reach. Keep the simulation's clear
   * firing lane for masked plates and indirect fire. */
  private nearPlate(shooter:UView,slot:number,victim:SimUnit|undefined,posed=shooter.posed,ceiling?:number,optical=false,source?:SimUnit) {
    if(!posed || !victim?.alive || victim.cloaked)return;
    const target=this.posedRig(victim.id);
    if(!target?.tpl?.solids)return;
    const gun=shooter.rig.turrets?.[slot];
    if(!gun || gun.fixed || gun.coupled)return;
    _pin.setFromMatrixPosition(gun.pitch.matrixWorld);
    // Continuous rays keep feeding the same wound between damage ticks,
    // even when a walking knee has edged closer on the opposite side.
    const line=shooter.fireLines?.[slot];
    if(line && (line.cutting || (line.held && (line.until>=this.time || line.live?.()!==undefined))) && line.target===victim.id && line.terminal &&
       withinStops(shooter.rig,slot,_pin,line.terminal.pose(target)) &&
       (ceiling===undefined || line.terminal.point.y<=ceiling+(this.surface?.height(victim.x,victim.y)??0)))return line.terminal;
    if(!trackArmor(shooter.rig,target,this.cam.k,optical))return;
    const lock=(shooter.locks??=[])[slot]??=new PlateTarget();
    let reach=0,feed=0,preaim=false;
    if(!optical && source && !source.flying && target.tpl.walks){
      const id=source.mounts[slot]?.moduleId, def=id && MODULE_BY_ID.get(id);
      if(def && def.range && def.projectile && DIRECT_FLIGHT.has(def.projectile)){
        // Train on the fighting compartment during the approach. A live
        // projectile or a fuel stream still needs a plate within reach.
        preaim=def.projectile!=='flame' && source.mounts[slot].target<0 &&
          this.battle?.preaimTarget(source.id,slot)===victim.id;
        const range=def.range*source.stats.rangeMult;
        if(def.projectile==='flame' && this.fedPlate(source.id*16+slot,victim))
          feed=fuelInset(target);
        reach=Math.max(range*RANGE_KEEP,range+feed)+_v3.setFromMatrixPosition(gun.muzzles[0].matrixWorld).distanceTo(_pin);
        // The low projector can briefly see a high knee at the edge
        // of its range. Choose a lane it can still feed when the head
        // of the jet gets there, before the rig crosses the next stop.
        if(gun.elevation && def.projectile==='flame' && def.projectileSpeed && !victim.leap){
          const lanes=(shooter.jetLanes??=stationLanes(source.design))[slot];
          const x=victim.x-source.x,z=victim.y-source.y;
          const bearing=Math.atan2(z,x)-source.angle;
          const speed=(source.moving?source.stats.speed:0)+(victim.moving?victim.stats.speed:0);
          const travel=speed*range/def.projectileSpeed;
          const distance=(Math.hypot(x,z)-travel)*(source.stats.size>=4?.86:1);
          for(let i=laneLayer(ceiling??aimHeight(target));i>=laneLayer(1.56);i--){
            if(!laneOpen(lanes,i,bearing,distance))continue;
            // Leave room for the spray and for the plate to rise.
            ceiling=Math.min(ceiling??Infinity,laneHeights[i])-2*roundDiameter(shooter.rig,slot);
            break;
          }
        }
      }
    }
    const site=lock.track(victim.id,target,_pin,this.curTick,ceiling,reach,feed,gun,shooter.rig.root.rotation.y,shooter.rig,preaim);
    if(site && withinStops(shooter.rig,slot,_pin,site.point,target.root.position))return site;
  }

  /** Pose a live optical contact before solving its gun. Mark on entry
   * so two machines firing at each other can never recurse or advance
   * the same suspension twice in one frame. */
  private poseLinked(u:SimUnit,dt:number,byId:Map<number,SimUnit>) {
    const v=this.bu.get(u.id)!;
    if (v.posePass===this.posePass) return;
    v.posePass=this.posePass;
    if (v.fireLines) for (const line of v.fireLines) {
      if (!line?.terminal || line.release || line.target===undefined || (line.until<this.time && line.live?.()===undefined)) continue;
      const receiver=byId.get(line.target);
      if (receiver?.alive) this.poseLinked(receiver,dt,byId);
    }
    this.poseUnit(u,v,dt,byId);
  }

  private poseUnit(u: SimUnit, v: UView, dt: number, byId: Map<number, SimUnit>): void {
    const rig = v.rig;
    const a = this.alpha;
    const c = this.curU.get(u.id), pr = this.prevU.get(u.id) ?? c;
    let x = u.x, y = u.y, ang = u.angle;

    if (c && pr) {
      x = lerp(pr.x, c.x, a); y = lerp(pr.y, c.y, a);
      const jump=Math.hypot(c.x - pr.x, c.y - pr.y) > 3;
      if (jump) { x = c.x; y = c.y; }
      if (u.flying) {
        const k=!jump && this.curTick>this.prevTick ? this.tickRate/(this.curTick-this.prevTick) : 0;
        v.airVX=(c.x-pr.x)*k;
        v.airVY=((c.flightLift??0)-(pr.flightLift??0))*k;
        v.airVZ=(c.y-pr.y)*k;
      }
      ang = lerpAngle(pr.angle, c.angle, a);
    }
    const ext = u as SimUnit & { cloaked?: boolean };
    const enemyCloak = !!ext.cloaked && u.side !== this.viewerSide;
    const burnHit = v.burnHit;
    v.burnHit = undefined;
    if (!u.burning) { v.burn=undefined; v.burns=undefined; }
    const dist = v.seen ? Math.min(2, Math.hypot(x - v.lx, y - v.ly)) : 0;
    // Accumulate even outside the lens. Ignore reassignment, fast
    // forward snaps and airborne strides when measuring ground travel.
    if (!u.flying && !u.leap && dt>0 && dist>0 && dist<2 && this.map)
      rig.collectSoil(this.map.id,dist,this.surface?.loose(x,y));
    // travel this frame in the hull frame (forward / toward local +z = the field's +90 deg side): walkers stride the
    // way they move (a spider strafing, legs backing up), wheels roll backwards in reverse
    const mdx = dist > 0 ? x - v.lx : 0, mdy = dist > 0 ? y - v.ly : 0, ca0 = Math.cos(ang), sa0 = Math.sin(ang);
    const turn = v.seen && v.la !== undefined ? Math.atan2(Math.sin(ang - v.la), Math.cos(ang - v.la)) : 0;
    const canSurvey=v.posed, hadPose=canSurvey && v.seen;
    v.lx = x; v.ly = y; v.la = ang; v.seen = true;
    this.trackVis(u, v);
    v.posed = false;
    // Keep room for overhanging barrels and projected aircraft shadows,
    // without submitting five extra cells of ground troops on every side.
    const pad = u.flying ? 5 + (u.flightLift ?? 0) : u.leap > 0 ? 5 : Math.max(1, rig.radius, rig.height);
    const gunOnly=v.gunOnly=this.offscreen(x,y,rig.radius+pad);
    if(gunOnly){
      v.axle=undefined;
      v.raisedFeet=0;
      v.burns?.skip();
      // A cropped projector can still be feeding a visible leg. Keep
      // its trunnion current without submitting the off-camera vehicle,
      // dust, shadows or lights. Never propagate to another culled rig.
      let needed=false;
      for(let i=0;i<u.mounts.length;i++){
        const m=u.mounts[i];
        if(!m.moduleId)continue;
        // Form the lock while traversing. Waiting for the fire event
        // leaves an off-camera barrel on the centre of the hull even as
        // its first visible ray is already cutting the near leg.
        const id=m.target>=0 ? m.target : this.battle?.preaimTarget(u.id,i)??-1;
        if(id<0)continue;
        const target=this.bu.get(id);
        if(!target?.posed || target.gunOnly)continue;
        const kind=MODULE_BY_ID.get(m.moduleId)?.projectile;
        if(!trackArmor(rig,target.rig,this.cam.k,kind==='beam'||kind==='lightning'))continue;
        if(kind && (DIRECT_FLIGHT.has(kind)||kind==='beam'||kind==='lightning'||kind==='rail')){
          needed=true;
          break;
        }
      }
      if(!needed)return;
    }
    const h = this.baseHeight(u,rig,x,y);
    this.placeRig(rig,x,y,ang,h,u.leap>0);
    if (v.motion) {
      if (gunOnly || u.leap>0 || u.stats.isStatic || enemyCloak) v.motion=undefined;
      else loadSuspension(v,this.time,ang);
    }
    if (rig.tpl.fanStep) rig.driveDucts(this.time + u.id * .37, dt);
    // mid-leap the legs hang (no strides in the air)
    if (u.leap > 0) rig.locomote(0, false, this.time + u.id * 0.37, dt);
    else {
      // Wheel rotation follows interpolated distance. Load transfer
      // follows the original velocity, independent of replay speed.
      let velocity:number|null=null;
      if(!rig.flying && !rig.tpl.walks && hadPose && c && pr && this.curTick>this.prevTick && dist<2) {
        const dx=c.x-pr.x,dz=c.y-pr.y;
        if(dx*dx+dz*dz<=9)velocity=u.moving
          ? (dx*Math.cos(c.angle)+dz*Math.sin(c.angle))/((this.curTick-this.prevTick)*DT) : 0;
      }
      rig.locomote(dist, u.moving, this.time + u.id * 0.37, dt, mdx * ca0 + mdy * sa0, -mdx * sa0 + mdy * ca0,
        Math.abs(turn) < 0.5 ? turn : 0,velocity);
    }
    if(u.flying && c && pr && c.flightRoll!==undefined)rig.flightPose(
      lerp(pr.flightPitch??0,c.flightPitch??0,a),lerp(pr.flightRoll??0,c.flightRoll,a));
    if (!gunOnly && !enemyCloak && u.design.mobility==='hover' && !u.leap) {
      const thrust=dt>1e-4 ? clamp(dist/dt/3,0,1) : 0;
      this.lift?.submit(rig,thrust,this.fx,dt);
    }
    // A Leviathan's indirect gun can carry the direct gun's trunnion.
    // While both follow the same contact the slower artillery encoder
    // must not drag that common yaw away from the barrel ready to fire.
    let common=-1;
    if (u.design.chassis==='leviathan' && u.mounts[0]?.target>=0 &&
        u.mounts[0].target===u.mounts[1]?.target && byId.get(u.mounts[0].target)?.alive) {
      const host=u.mounts[0].moduleId==='clusterhow'?0:1;
      if (u.mounts[host].moduleId==='clusterhow' && u.mounts[1-host].moduleId==='siege240' &&
          rig.turrets[1-host]?.table===rig.turrets[host]?.yaw) common=host;
    }
    let primed=0;
    const load=rig.tpl?.suspension?.balance;
    // A zero-time deployment preview precedes the first motor order.
    // Seat a Titan on its opening elevation before it can fire at tick 2.
    const opening=load && u.design.chassis==='titan' && this.curTick===1;
    // Carry the shoulder motors through release on the new tick.
    // Other stations use ordinary snapshot interpolation.
    const mounts=v.headings??=[];
    const motors=load && this.curTick-this.prevTick===1;
    for(let i=0;i<u.mounts.length;i++){
      const angle=u.mounts[i].angle;
      const phase=motors && (i===load.lead || rig.turrets[i]?.shoulderArc) ? 1+a : a;
      mounts[i]=c && pr ? lerpAngle(pr.mounts[i]??angle,c.mounts[i]??angle,phase) : angle;
    }
    if(mounts.length>u.mounts.length)mounts.length=u.mounts.length;
    for (let i = 0; i < u.mounts.length; i++) {
      let bearing = mounts[i];
      const m = u.mounts[i]!, def = m.moduleId ? MODULE_BY_ID.get(m.moduleId) : undefined;
      const drive = rig.turrets[i];
      if(m.firedTubes!==undefined)rig.syncRack(i,m.firedTubes,m.cooldown);
      // Hold the firing order until the latest round's tail clears the
      // lip. A jet locks a single rail to its wing during ejection so a
      // banking pass cannot sweep the captive missile across the keel.
      const line=v.fireLines?.[i];
      const captive=line?.railRound!==undefined && this.projRec.get(line.railRound)?.motor?.deployment===0;
      const locked=captive && (rig.jet || (load && def?.projectile==='missile')) && line.lastTubeTick===undefined;
      const direct = def?.projectile==='bullet' || def?.projectile==='flame' ||
        def?.projectile==='missile' || def?.projectile==='beam';
      // Pre-lay from the live pin on offset walker guns, low banking
      // skimmers and long overhung tracks. A direction alone loses the
      // changing tangent between each station and its moving trunnion.
      const hull=u.design.chassis;
      const stabilized=def?.projectile==='rail' || (drive && eccentricBore(drive)) ||
        hull==='arachne' || hull==='petrel' || (hull==='leviathan' && def?.id==='siege240') ||
        ((hull==='goliath'||hull==='carrier') && (def?.id==='avenger'||def?.id==='cannon'));
      let track: THREE.Vector3 | undefined;
      // The simulation slews towards a candidate before it enters range.
      // Start changing elevation then too, so a high trunnion does not
      // have to drop to the target's deck on its first firing tick.
      if (!locked && drive && !drive.fixed && !drive.coupled && def?.projectile && def.projectile !== 'none' &&
          def.projectile !== 'melee' && !def.resupply) {
        const id = m.target >= 0 ? m.target : this.battle?.preaimTarget(u.id, i) ?? -1;
        const target = id >= 0 ? byId.get(id) : undefined;
        const arm=load && (i===load.lead||drive.shoulderArc);
        const nearby=target?.alive && (DIRECT_FLIGHT.has(def.projectile) || def.projectile==='beam' ||
          def.projectile==='lightning' || (def.projectile==='rail' && m.aimHeight!==undefined)) &&
          this.nearPlate(v,i,target,canSurvey,m.aimHeight,def.projectile==='beam'||def.projectile==='lightning',u);
        if(nearby && target){
          const at=this.drawnAt(target);
          const ax=at.x, az=at.y;
          if(def.projectile!=='beam' && def.projectile!=='lightning')
            this.battle?.trackingLead(u.id,i,id,_pin.x,_pin.z,at);
          // Only add the lead, never the full centre-to-edge distance
          // twice. Preserve the encoder's slew when switching enemies.
          const p=nearby.point;
          const lead=def.projectile==='bullet'||def.projectile==='shell'
            ? shoeLead(this.bu.get(id)?.rig,nearby.mesh,_pin,p,at.x-ax,at.y-az) : 1;
          const tx=p.x+(at.x-ax)*lead,tz=p.z+(at.y-az)*lead;
          const diff=normAng(Math.atan2(tz-_pin.z,tx-_pin.x)-bearing);
          const aligned=Math.abs(diff)<.66;
          // After a low pass the azimuth can take a full second to
          // catch up. Start raising a belly gun with the receding face
          // during that traverse, before it can fire off the tail.
          if(aligned || (arm && hull==='titan') || (rig.jet && drive.elevation && !drive.ventralCeiling)){
            const entry=(v.bearings??=[])[i]??={pin:stationOffsets(u.design,u.stats.size)[i],point:new THREE.Vector3()};
            if(aligned)track=entry.point.set(tx,p.y,tz);
            else {
              // Match elevation as the mount turns. Lead bearings are
              // measured at the waist, secondary bearings at the wrist.
              const waist=i===load?.lead;
              const ox=waist ? x : _pin.x, oz=waist ? y : _pin.z;
              const range=Math.hypot(p.x-ox,p.z-oz);
              track=entry.point.set(ox+Math.cos(bearing)*range,p.y,oz+Math.sin(bearing)*range);
            }
          }
        } else if (def.projectile==='rocket' && !u.flying) {
          if (target?.alive) {
            const at=this.drawnAt(target);
            rig.elevate(i,rocketPitch(Math.hypot(at.x-x,at.y-y)),dt,9);
          }
          else rig.elevate(i,0,dt,5);
        } else if (def.projectile === 'arc' && !u.flying) {
          if (target?.alive) {
            // The range to an approaching scout can shrink by a third
            // during flight. Lay for that intercept before the trigger.
            const pin=drive.pitch.matrixWorld.elements;
            const ox=hadPose ? pin[12] : x, oz=hadPose ? pin[14] : y;
            const at=this.drawnAt(target);
            this.battle?.trackingLead(u.id,i,id,ox,oz,at);
            const d=Math.hypot(at.x-ox,at.y-oz);
            // Pre-aim slews toward the current heading. Close the last
            // few degrees of lead without skipping a long traverse.
            const error=normAng(Math.atan2(at.y-oz,at.x-ox)-bearing);
            bearing+=error*(1-THREE.MathUtils.smoothstep(Math.abs(error),.07,.23));
            rig.elevate(i,artilleryPitch(def,d,m.arcSpeed),dt,7);
          } else rig.elevate(i,.075,dt,3.5);
        } else if (target?.alive && (arm || stabilized || drive.rocker || (u.flying && def.projectile!=='arc'))) {
          // Recover the world point from the mount's resting station.
          // Solve from the live wing, shoulder or breech, as at discharge,
          // so an inclined rail doesn't jump at the trigger.
          const {pin,point}=(v.bearings??=[])[i]??={pin:stationOffsets(u.design,u.stats.size)[i],point:new THREE.Vector3()};
          const c=arm ? Math.cos(mounts[load.lead]) : ca0;
          const s=arm ? Math.sin(mounts[load.lead]) : sa0;
          const ox=x+pin.x*c-pin.y*s, oz=y+pin.x*s+pin.y*c;
          const at=this.drawnAt(target);
          const ray=def.projectile==='beam' || def.projectile==='lightning';
          const rail=def.projectile==='rail';
          if (!ray && !rail) this.battle?.trackingLead(u.id,i,id,ox,oz,at);
          if(arm && i===load.lead && drive.shoulderArc){
            // While turning, converge in front of the moving shoulders
            // at the target's range. Save wrist travel for the final
            // sight correction instead of folding it across the chest.
            const error=normAng(Math.atan2(at.y-y,at.x-x)-bearing);
            const aim=bearing+error*(1-THREE.MathUtils.smoothstep(Math.abs(error),.07,.23));
            const reach=Math.hypot(at.x-x,at.y-y);
            at.x=x+Math.cos(aim)*reach;
            at.y=y+Math.sin(aim)*reach;
            bearing=Math.atan2(at.y-oz,at.x-ox);
          }else{
            const correction=normAng(Math.atan2(at.y-oz,at.x-ox)-bearing);
            bearing+=correction*clamp((.65-Math.abs(correction))/.32,0,1);
          }
          // A piercing rail continues beyond the first victim. A beam
          // stops on its near surface, measured from the moving muzzle.
          const dx=Math.cos(bearing), dz=Math.sin(bearing);
          const distance=Math.hypot(at.x-ox,at.y-oz);
          let d=distance;
          const receiver=rail && target.design?.mobility!=='titanlegs' && this.bu.get(id)?.rig;
          if(rail && !receiver){
            // Battle measures the piercing ray from the exit, and clips
            // its *distance*, preserving the angle even in a corner.
            const reach=.5*approxTurretD(def.mount,CHASSIS_BY_ID.get(hull)!.size)*bodyScale(u.stats.size);
            d=railSpan(ox,oz,dx,dz,Math.min(reach,.85*d)+def.range!*u.stats.rangeMult*RANGE_KEEP);
          }
          track=point;
          track.set(ox+dx*d,0,oz+dz*d);
          track.y=rail && !receiver ?
            this.railElevation(canSurvey?v:undefined,i,id,track.x,track.z,byId,u.side,m.aimHeight) :
            this.laneY(m.aimHeight,target)??this.unitHeight(id,byId);
          if(receiver && canSurvey && m.aimHeight===undefined)
            railSight(_pin.setFromMatrixPosition(drive.pitch.matrixWorld),track,receiver);
          // A second broad torso near the range limit can cost an
          // offset shoulder several degrees of yaw. Start that correction
          // before release, using only the endpoint's existing spatial bin.
          if(rail && !receiver && canSurvey && m.aimHeight===undefined && m.cooldown<.32 &&
             target.design?.mobility==='titanlegs' && byId.size>2){
            const body=this.posedRig(id), bin=body && this.aimCandidates(track.x,track.z,byId);
            if(body && bin){
              let far=distance;
              for(const b of bin){
                if(!b.alive || b.side!==target.side || b.id===id || b.cloaked || b.design.mobility!=='titanlegs')continue;
                const x=b.x-ox,z=b.y-oz, along=x*dx+z*dz;
                if(along<=far)continue;
                const rear=this.posedRig(b.id);
                if(!rear || along>d+rear.radius || Math.abs(x*dz-z*dx)>rear.radius)continue;
                far=along;
                _railFollower[0].unit=b.id;
              }
              if(far>distance){
                track.set(at.x,this.baseHeight(target,body)+body.height*.64,at.y);
                railSight(_pin.setFromMatrixPosition(drive.pitch.matrixWorld),track,body,_railFollower,this.bu);
              }
            }
          }
          const victim=ray && this.bu.get(id)?.rig;
          // The Weaver can open up on the first visible tick. Before
          // a muzzle transform exists, use its resting station to find
          // the near face of the target for both the keel and the crown.
          const tip=victim && (hadPose ? rig.muzzleWorld(i,_v3b,rig.peekBarrel(i))
            : hull==='arachne' && _v3b.set(ox,0,oz));
          if (victim && tip) {
            const r=contactRadius(target,victim), len=Math.hypot(track.x-tip.x,track.z-tip.z);
            if (len>r) {
              track.x+=(tip.x-track.x)*r/len;
              track.z+=(tip.z-track.z)*r/len;
            }
          }
        } else if (target?.alive && hadPose) {
          const pivot = _v3.setFromMatrixPosition(drive.pitch.matrixWorld);
          const ready = direct && m.cooldown<=3*DT && !m.reloading && m.target>=0;
          // Keep the encoder, shooter and target on the same render
          // sample through traverse and reload. The actual fire order
          // below still seats the bore on the shot's exact intercept.
          const at=this.drawnAt(target);
          if (def.projectile==='bullet' || def.projectile==='shell' || def.projectile==='orb')
            this.battle?.trackingLead(u.id,i,id,pivot.x,pivot.z,at);
          const dx = at.x - pivot.x, dz = at.y - pivot.z;
          let range = Math.hypot(dx, dz);
          const ray = def.projectile === 'beam' || def.projectile === 'lightning';
          if (ray) {
            // Beams terminate at the facing surface, as in shotEnd().
            const victim = this.bu.get(id)?.rig;
            if (victim) {
              const r = contactRadius(target, victim);
              if (range > r) range -= r;
            }
          }
          if (ready || ray || def.projectile === 'orb' || def.projectile==='shell') {
            const correction = normAng(Math.atan2(dz, dx) - bearing);
            // Blend in the sight correction over the last part of a
            // traverse. A full correction from twenty degrees out can
            // whip a wheeled gun past the target on its first frame.
            bearing += correction * clamp((.6 - Math.abs(correction)) / .47, 0, 1);
          }
          const pitch = Math.atan2((this.laneY(m.aimHeight,target) ?? this.unitHeight(id,byId)) - pivot.y,range);
          rig.elevate(i, clamp(pitch, -1.4, 1.4), dt, ready ? 22 : 13);
        } else {
          rig.elevate(i, rig.tpl?.suspension?.balance?.rest[i]??0, dt, 5);
        }
      }
      // Share the traverse between two armed wrists. Ease back to the
      // lead gun's heading as the orders approach opposite directions.
      if (u.design.chassis==='raider' && drive?.shoulderArc && drive.host===undefined) {
        const other=u.mounts[i+1];
        if (other && other.cooldown<=3*DT && !other.reloading &&
            (other.target>=0 || (this.battle?.preaimTarget(u.id,i+1) ?? -1)>=0)) {
          const d=normAng(other.angle-bearing);
          const split=clamp(d*.5,-drive.shoulderArc,drive.shoulderArc);
          bearing+=split*clamp(2-2*Math.abs(d)/Math.PI,0,1);
        }
      }
      if (drive?.fixed && def?.resupply && def.projectile === 'arc') {
        rig.gravityStore(i, this.battle?.bombRunStage(u.id, i) ?? 'idle', m.flash, !!m.reloading, dt);
      } else if (drive) {
        const tracking=m.target>=0 && u.stun<=0 && u.disarm<=0 && !!byId.get(m.target)?.alive;
        if (drive.spent!==undefined && def?.magazine) {
          // The simulation also accounts for partial tactical reloads,
          // hidden shots, and a camera that joined part way into a burst.
          drive.spent=1-(m.ammo??def.magazine)/def.magazine;
        }
        if (def?.spinUp) drive.rotaryRate=this.battle?.rotaryRate(u.id,i);
        // An opening shot often acquires and fires on the very same
        // simulation tick. Warm only an unblocked, visible projector on
        // its last approach, without acquiring or disturbing the aim.
        // Plasma Lance uses piercing rail hit detection. Keep its optic
        // live without lighting the mechanical slugs in other railguns.
        const emitter=def?.visual==='plasma'||def?.projectile==='beam'||
          def?.projectile==='orb'||def?.projectile==='lightning';
        // Closing a launch shunt also takes time. Only optical emitters
        // get a luminous primer and a post-release field, never a slug.
        const accelerator=def?.id==='gauss'||def?.id==='railgun'||def?.id==='lightrail'||def?.id==='massdriver';
        let preheat=0;
        if (m.target<0 && hadPose && u.stun<=0 && u.disarm<=0 && !m.reloading && m.cooldown<.31 &&
            !drive.atStop && (emitter||accelerator) && def.range) {
          const id=this.battle?.preaimTarget(u.id,i)??-1;
          const next=id<0 ? undefined : byId.get(id);
          if (next?.alive) {
            const pivot=drive.pitch.matrixWorld.elements;
            const edge=next.stats.fw>1||next.stats.fh>1 ? this.battle?.radiusOf(id)??0 : 0;
            const gap=Math.hypot(next.x-pivot[12],next.y-pivot[14])-def.range*u.stats.rangeMult-edge;
            preheat=teslaCharge(m.cooldown,.66*gap);
          }
        }
        prepareWeapon(drive,m.cooldown,tracking,!!m.reloading,dt,def?.ramp ? m.focus??null : undefined,
          preheat,emitter?m.flash:0,accelerator);
        // A short bolt vacates the mouth almost immediately. Keep the
        // hot optic on the recoiling slide as its field collapses.
        const hotBolt=pulseWeapon(def?.id) && m.flash>0;
        if(emitter && def.id!=='tesla' && !def.heal && !def.pointDefense &&
            (hotBolt || (!m.flash && (preheat||tracking))) && !m.reloading && (drive.charge??0)>.18 && rig.W*this.cam.k>42) primed|=1<<i;
      }
      if (locked) continue;
      // Keep a point-blank projector on its own moving contact between
      // fuel packets. The torso can be several metres above that joint.
      const plate=def?.projectile==='flame' && !u.stun && !u.disarm &&
        (m.aimHeight!==undefined || (byId.get(m.target)?.stats.size??0)>=4) &&
        this.fedPlate(u.id*16+i,byId.get(m.target));
      const lit=line?.live ? line.live()!==undefined :
        line?.cutting && m.focus!==undefined && m.target===line.target && byId.get(m.target)?.alive;
      // Match the lost-lock release in BeamChannels. The cooling scar
      // persists on the old victim, while the unlit arm is free to move.
      if(line?.cutting || line?.live)line.until=lit ? this.time+.045 : Math.min(line.until,this.time+.045);
      // A severed pilot leaves no hot endpoint. Hand straight back
      // to the drive rather than pointing at the previous receiver.
      if(line?.guiding && !lit)line.until=-1;
      if(line?.piercing && (m.target!==line.target || u.disarm>0 || u.stun>0 || !byId.get(m.target)?.alive))
        line.until=-1;
      if (plate) {
        if (line && !line.release) v.fireLines![i]=undefined;
        rig.lay(i,plate);
        if (m.flash>.3 && !m.reloading) this.closeJets.push(u.id*16+i);
      } else if (line && (lit || captive || (line.lastTubeTick===undefined ? line.until>=this.time : this.curTick<=line.lastTubeTick))) {
        // Keep the active optic on the same interpolated contact as the
        // ribbon, even if the simulation begins acquiring its next target.
        const target=line.target===undefined ? undefined : byId.get(line.target);
        const victimRig=target?.alive && line.terminal ? this.posedRig(target.id) : undefined;
        if (victimRig && line.terminal) {
          line.point.copy(line.terminal.pose(victimRig));
        } else if (target?.alive) {
          const at=this.drawnAt(target);
          const lane = line.piercing ? line.height : this.laneY(line.height,target);
          line.point.set(at.x+line.dx!,lane??this.unitHeight(target.id,byId),at.y+line.dz!);
        }
        const guide=m.guide;
        if (lit && guide && line.target===guide.from) {
          line.guiding=true;
          const next=byId.get(guide.target);
          if (next?.alive) {
            // The pilot follows the body at either end and grazes the
            // ground between the vehicles. Read the simulation clock
            // so slow motion and a pause keep the aperture on the ray.
            const p=this.drawnAt(next);
            const k=THREE.MathUtils.smoothstep(this.rt,guide.start,guide.end);
            const a=line.point;
            a.x=lerp(a.x,p.x,k); a.z=lerp(a.z,p.y,k);
            const floor=(this.surface?.height(a.x,a.z)??0)+.025;
            const seam=1-THREE.MathUtils.smoothstep(Math.abs(k-.5),.11,.42);
            a.y=lerp(lerp(a.y,this.unitHeight(next.id,byId),k),floor,seam);
          }
        }
        if (drive && line.arc && def?.projectile==='rocket') {
          drive.pitch.rotation.z=rocketPitch(Math.hypot(line.point.x-x,line.point.z-y));
        } else if (drive && line.arc && def?.projectile==='arc') {
          // Resolve the lead point on release, even when the first visible
          // frame of this rig is the firing tick. The launch curve below
          // leaves tangent to this bore and terminates at the real impact.
          const pin=hadPose ? _v3.setFromMatrixPosition(drive.pitch.matrixWorld) : undefined;
          const d=Math.hypot(line.point.x-(pin?.x??x),line.point.z-(pin?.z??y));
          drive.pitch.rotation.z=artilleryPitch(def,d,m.arcSpeed);
        }
        rig.lay(i,line.point,line.tube,line.arc);
      } else {
        if (line) v.fireLines![i]=undefined;
        // The servo damps local yaw. Counter the driver's rotation
        // first so the gun stabilizes in world space, up to the actual
        // stops. Pods inherit this compensation from their turntable.
        if(turn && Math.abs(turn)<.5 && hadPose && i!==common && !u.flying && !load && drive &&
            !drive.fixed && !drive.coupled && !drive.shoulderArc && drive.host===undefined &&
            (m.target>=0 || (this.battle?.preaimTarget(u.id,i)??-1)>=0)){
          const yaw=drive.yaw.rotation.y+turn;
          drive.yaw.rotation.y=drive.sweep ? clamp(yaw,-drive.sweep[1],-drive.sweep[0]) : yaw;
        }
        if (track) {
          const speed=drive?.spin ? clamp((this.tickRate??20)*DT,.5,4) : 1;
          const step=opening || ((load||stabilized) && !hadPose) ? 1 : dt*speed;
          rig.trackBearing(i,track,step);
          if (common>=0) rig.trackBearing(common,track,step,true);
        }
        // Start a newly visible mount at its current heading, especially
        // on replay entry. Its previous pose may still be the bind pose.
        else if (i!==common) rig.aim(i, normAng(bearing - ang), direct && !hadPose ? 1 : dt);
      }
    }

    // All chassis keep their original paint. Resolve the light on the
    // individual struck plate after the weapon and suspension move.
    rig.cut?.pose(this.time,x,y,ang,rig.L,rig.W);
    if (rig.plateLight) rig.plateLight.code=0;
    const large=rig.S>=4;
    const sk = u.slow > 0.02 ? clamp(u.slow / 0.6, 0.25, 1) : 0;
    const hpF = u.maxHp > 0 ? u.hp / u.maxHp : 1;
    rig.tr=rig.tg=rig.tb=1;
    if (load) rig.guideWeapons(mounts,ang,hadPose && !opening ? dt : 1);
    rig.update(dt);
    v.posed = true;
    if(gunOnly)return;
    // cloaked: our own reads as a ghost; an enemy's is a near-invisible shimmer of bent air (never fully invisible)
    const rank=this.farRank(rig,x,h,y);
    const detail=!(rank ?? this.lodFar) && !ext.cloaked;
    const drive=u.design.mobility;
    const rolling=drive==='treads'||drive==='megatracks'||drive==='halftrack'||drive==='wheels';
    if (rolling && !enemyCloak && !u.leap && (drive!=='wheels' || rig.screenScale>=18)) {
      if (!hadPose || dist>=2) v.axle=undefined;
      driveTrail(v,this.ruts,this.fx,ang,mdx,mdy,turn,hadPose?dt:0,ext.cloaked ? 0 : rig.screenScale);
    } else v.axle=undefined;
    const soles=rig.tpl?.soles;
    if (soles?.length) {
      if (!detail || u.leap > 0 || !hadPose) v.raisedFeet = 0;
      else if (dt > 1e-4 && (dist > 1e-4 || v.raisedFeet))
        v.raisedFeet = footfallDust(rig, soles, v.raisedFeet ?? 0, this.fx, this.ruts);
    } else if (!rolling && rig.S>=2 && !enemyCloak && !u.flying && !u.leap &&
        dt>1e-4 && dist>1e-4 && !NO_DUST.has(drive)) {
      // Preserve the travelling wake for fixed-foot rigs such as Thunderhead.
      const k=clamp(dist/dt/1.2,0,1);
      v.dustAcc=(v.dustAcc??0)+dt*(4+3*rig.S)*k*this.fx.lod;
      while (v.dustAcc>=1) {
        v.dustAcc--;
        const side=(Math.random()-.5)*rig.W*.8, back=rig.L*R2(.39,.54);
        this.fx.trackDust(x-ca0*back-sa0*side,y-sa0*back+ca0*side,-ca0,-sa0,rig.S,k);
      }
    }
    this.layer.submit(rig, enemyCloak ? 'shimmer' : ext.cloaked ? 'cloak' : 'normal', rank);
    if (enemyCloak) { v.burns?.skip(); return; } // no status effects to give it away

    // Nozzle positions inherit bank and recoil. Skip even the projection
    // work for far aircraft and leave parked or cloaked engines cold.
    if (rig.jet && u.moving && !ext.cloaked && rig.W * this.cam.k > 70 && rig.tpl.unit.turbines) {
      this.post?.shimmer?.exhaust(rig.flightMatrix, rig.tpl.unit.turbines, u.id);
    }

    // A restrained glow behind each opening before the hot arc takes
    // over. Read the current recoil and suspension matrices, and only
    // pay for resolved, unmasked sources in the camera's view.
    if(primed && !ext.cloaked){
      for(let i=0;i<u.mounts.length;i++)if(primed&(1<<i)){
        const gun=rig.turrets[i]!;
        if(gun.atStop || rig.blocked(i))continue;
        const id=u.mounts[i].moduleId!, st=styleOf(id);
        st.optic??=new THREE.Color(id==='empcannon'?pulseHue:id==='plasmaorb'?boltHue:
          id==='siegeplasma'?'#70d9ff':beamStyle(id).color);
        this.fx.primeProjector(gun,gun.charge!,st.optic,(gun.boreDiameter??0)*rig.root.scale.x,st.fam==='chain');
      }
    }

    // Read the settled pose. On the opening salvo this battery can be
    // fully cooled long before the tracked vehicle reaches the boundary.
    if (!ext.cloaked && u.stun<=0 && u.disarm<=0 && u.design.mounts.includes('tesla')) {
      for(let i=0;i<u.mounts.length;i++){
        const m=u.mounts[i], gun=rig.turrets[i];
        if(m.moduleId!=='tesla'||m.reloading||m.cooldown>=.31||!gun||gun.atStop)continue;
        const id=m.target>=0 ? m.target : this.battle?.preaimTarget(u.id,i)??-1;
        const target=byId.get(id);
        if(!target?.alive)continue;
        const pivot=gun.pitch.matrixWorld.elements,at=this.drawnAt(target);
        const range=MODULE_BY_ID.get(m.moduleId)!.range!*u.stats.rangeMult;
        const edge=target.stats.fw>1||target.stats.fh>1 ? this.battle?.radiusOf(id)??0 : 0;
        const margin=m.target>=0 ? 0 : Math.hypot(at.x-pivot[12],at.y-pivot[14])-range-edge;
        if(!rig.blocked(i))this.fx.primeTesla(gun,teslaCharge(m.cooldown,margin),
          (gun.boreDiameter??0)*rig.root.scale.x);
      }
    }

    // status effects
    if (u.burning>0 && large && u.burnSpots?.length) {
      const burns=v.burns??=new HullFires();
      burns.update(rig,u.burnSpots,aimHeight(rig),this.curTick,dt,this.fx,v.damage??=new HullDamage(),this.rt*DT);
    } else if (u.burning > 0 && u.burnSpot) {
      const patch = v.burn ??= new BurnPatch();
      const p = patch.pose(rig, u.burnSpot, aimHeight(rig), burnHit);
      const r = patch.radius * Math.min(1, .34 + u.burning * 2);
      patch.emission += dt * (14 + 45*r) * Math.max(.5, this.fx.lod);
      while (patch.emission >= 1) {
        patch.emission--;
        this.fx.burning(p.x, p.y, p.z, r, r);
      }
    }
    if(v.damage)rig.scars=detail ? v.damage.pose(rig,this.rt*DT) : undefined;
    if (v.shock && !u.paraSpot) v.shock=undefined;
    if (v.jam && !u.disarm) v.jam=undefined;
    if (v.frost && !sk) v.frost=undefined;
    if (v.repairAt!==undefined && this.time-v.repairAt>=.22) {
      v.repairAt=undefined; v.repair=undefined; v.repairPending=false;
    }
    // A queued optical discharge needs both final poses to identify
    // the exact struck plate before the persistent status is drawn.
    if (v.repairPending || (detail && (u.paraSpot || u.disarmSpot || (sk && u.slowSpot))))
      this.afterPose.push(()=>this.localizedStatus(u,v,detail,sk,dt));
    else if (u.paraSpot || sk || u.disarm || v.repairAt!==undefined || (detail && v.impact && u.hitFlash>0))
      this.localizedStatus(u,v,detail,sk,dt);
    this.heat(u, rig, dt);
    if (hpF < 0.75) this.damageSmoke(u, v, x, h, y, ang, hpF, dt, detail);

    this.drawShield(u, v, x, h, y);
    this.drawBars(u, v, x, h, y, ang, dt);
  }

  /** Distinct contact per status. A sustained volley charges the same
   * piece of metal while the unit walks, turns or aims another gun. */
  private localizedStatus(u:SimUnit,v:UView,detail:boolean,sk:number,dt:number):void {
    const rig=v.rig, fx=this.fx, height=aimHeight(rig);
    const light=detail && !rig.cut ? (rig.plateLight??=new PlateLight()) : undefined;
    // A warm patch on a small receiver should not reach both tracks.
    // Distant ranks keep the glints on a cheap facing point and need
    // neither a surface search nor a per-frame material update.
    const reach=rig.S>=4 ? 1.45 : Math.min(1.2,.43*Math.min(rig.L,rig.W));
    const spread=Math.min(1,reach*1.9);
    const dtL=dt*fx.lod*(rig.S>=4 ? 1 : .6+.1*rig.S);
    if(u.para>0 && u.paraSpot){
      const patch=v.shock??=new StatusPatch();
      const p=patch.contact(rig,u.paraSpot,height,detail);
      const stun=u.stun>0, charge=Math.min(1,u.para/u.maxHp);
      const pulse=.62+.24*Math.sin(this.time*43+u.id*2.1)+.13*Math.sin(this.time*17);
      if(stun)light?.set(p,'shock',Math.min(reach,.64),pulse*.65*fx.hdr);
      patch.emission+=dtL*(stun ? 10 : 2+6*charge);
      if(patch.emission>=1){
        patch.emission%=1;
        if(stun)fx.arcs(p.x,p.y,p.z,.47*spread,.39*spread,p);
        fx.paraSpark(p.x,p.y,p.z,.13*spread,.12*spread);
      }
    }
    if(u.disarm>0 && u.disarmSpot){
      const patch=v.jam??=new StatusPatch();
      const p=patch.contact(rig,u.disarmSpot,height,detail,u);
      light?.set(p,'jam',Math.min(reach,.46),(.37+.2*Math.sin(this.time*9+u.id))*fx.hdr);
      patch.emission+=dtL*7;
      if(patch.emission>=1){patch.emission%=1; fx.jam(p.x,p.y,p.z);}
    }
    if(sk && u.slowSpot){
      const patch=v.frost??=new StatusPatch();
      const p=patch.contact(rig,u.slowSpot,height,detail);
      light?.set(p,'frost',Math.min(reach,.55+.66*sk),sk);
      patch.emission+=dtL*(4+10*sk);
      if(patch.emission>=1){patch.emission%=1; fx.frost(p.x,p.y,p.z,.22*spread,.22*spread,sk);}
    }
    if(u.para>0 && u.stun<=0 && v.shock)light?.set(v.shock.point,'shock',Math.min(reach,.56),fx.hdr*.44*u.para/u.maxHp);
    const hit=v.impact;
    if(hit && light && !u.localHit && u.hitFlash>0 && this.time-hit.time<.24)
      light.set(hit.socket.pose(rig),hit.ion?'plasma':'impact',Math.min(reach,hit.radius),fx.hdr*u.hitFlash*u.hitFlash);
    if(v.repairAt!==undefined){
      let p=v.repair?.pose(rig);
      if(!p){
        // Area repairs and self-repair have no incident ray. Service
        // the same access point that emits smoke at low health.
        const site=(v.dmg??=this.dmgPoints(u,rig))[0];
        if(!site.socket && detail)(site.socket=new ArmorSocket()).seam(rig,site);
        p=site.socket?.pose(rig) ?? _v3.set(site.x,site.y,site.z).applyQuaternion(rig.root.quaternion).add(rig.root.position);
      }
      light?.set(p,'repair',Math.min(reach,.4),.72*(1-(this.time-v.repairAt)/.22)*fx.hdr);
      if(v.repairPending){fx.heal(p.x,p.y,p.z); v.repairPending=false;}
    }
  }

  /** Emitter points for a unit's damage smoke: 2-4 seams / joints picked from its build (turret rings, the engine
   *  deck, hips / track sprockets) with what leaks out of each (coolant steam, oily engine smoke, electrical smoke on
   *  high-tech hulls, grit on brawlers), plus per-emitter variation. Deterministic per unit id. */
  private dmgPoints(u: SimUnit, rig: Rig): DmgPt[] {
    let sd = (u.id * 2654435761) >>> 0;
    const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    const d = u.design, mob = d.mobility;
    const legs = mob === 'legs' || mob === 'titanlegs' || mob === 'jumpjets' || mob === 'spider';
    const tech = mob === 'hover' || mob === 'gravlift' || d.mounts.some((m) => { const c = m ? MODULE_BY_ID.get(m)?.category : undefined; return c === 'energy' || c === 'disruption'; });
    const brawler = d.mounts.some((m) => (m ? MODULE_BY_ID.get(m)?.category === 'melee' : false));
    const L = rig.L, W = rig.W, H = rig.height;
    const pts: DmgPt[] = [];
    const add = (x: number, y: number, z: number, mount: number, kind: WispKind) =>
      pts.push({ x, y, z, mount, kind, rate: 0.75 + 0.5 * rnd(), size: 0.8 + 0.4 * rnd(), order: rnd() });
    // the engine deck at the back: oily smoke (electrical on high-tech hulls)
    add(-L * (0.28 + 0.1 * rnd()), H * 0.62, (rnd() - 0.5) * W * 0.4, -1, tech ? 'elec' : 'oil');
    pts[0].engine=true;
    pts[0].order=-1;
    // the first turret's ring: coolant / hydraulics
    if (rig.turrets.some((t) => t)) add(0, 0, 0, rig.turrets.findIndex((t) => t), tech ? 'elec' : 'steam');
    // joints: hips (walkers) or a track sprocket / wheel hub (vehicles); brawlers shed grit
    const sz = rnd() < 0.5 ? -1 : 1;
    if (legs) add((rnd() - 0.5) * L * 0.3, H * 0.42, sz * W * 0.36, -1, tech ? 'elec' : 'steam');
    else add(L * (0.15 + 0.25 * rnd()), H * 0.3, sz * W * 0.42, -1, brawler ? 'dust' : 'steam');
    if (rig.S >= 3) add(L * (rnd() - 0.5) * 0.6, H * 0.7, -sz * W * 0.3, -1, tech ? 'elec' : 'oil');
    pts.sort((a, b) => a.order - b.order);
    return pts;
  }

  /** Damaged hulls leak smoke from their seams and joints: light damage (< 75 % hp) a thin wisp or two, heavy (< 50 %)
   *  every joint smoking, darker, with sparks, critical (< 25 %) a fire licking out of one hole, thick black smoke off
   *  the engine and sparks. Large vehicles expose individual failure points. */
  private damageSmoke(u: SimUnit, v: UView, x: number, h: number, y: number, ang: number, f: number, dt: number, detail:boolean): void {
    const rig = v.rig, pts = (v.dmg ??= this.dmgPoints(u, rig));
    const stage = f < 0.25 ? 3 : f < 0.5 ? 2 : 1;
    const ca = Math.cos(ang), sa = Math.sin(ang), K = this.dmgK, S = rig.S;
    const sz = 0.55 + 0.25 * Math.min(4, S);
    const n = S>=4 ? Math.min(stage,pts.length) : stage === 1 ? Math.min(2, pts.length) : pts.length;
    // the deck: where the first turret sits on the hull (the model's full height includes its turrets and antennae,
    // so hull points placed by height alone ended up inside the hull, their smoke hidden)
    const t0 = S>=4 ? -1 : rig.turrets.findIndex((t) => t);
    const deck = t0 >= 0 && rig.turretWorld(t0, _v3) ? Math.max(h + 0.15, _v3.y) : h + rig.height * 0.6;
    // critical: the fire burns out of the engine deck
    const fireAt = S>=4 ? pts[0] : pts.find(q=>q.mount<0 && (q.kind==='oil' || q.kind==='elec')) ?? pts[0];
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      let px: number, py: number, pz: number;
      if(detail && !p.socket && (S>=4 || p.engine))(p.socket=new ArmorSocket()).seam(rig,p);
      const tw = p.socket?.pose(rig) ?? (p.mount >= 0 ? rig.turretWorld(p.mount, _v3) : null);
      if (tw) {
        px = tw.x; py = tw.y + 0.08; pz = tw.z;
        if(stage===3 && p===fireAt && detail && !rig.cut && !u.paraSpot && u.slow<=.02){
          const pulse=Math.sin(this.time*23+u.id*3.1)*Math.sin(this.time*7.7+u.id);
          (rig.plateLight??=new PlateLight()).set(tw,'engine',Math.min(.97,.43*rig.W),(.59+.36*pulse)*this.fx.hdr);
        }
      }
      else { px = x + p.x * ca - p.z * sa; py = (S>=4 ? h+p.y : deck) + 0.05; pz = y + p.x * sa + p.z * ca; }
      let kind = p.kind;
      // heavier damage: the engine's oil smoke goes black, steam turns to dirty smoke
      if (stage >= 2 && kind === 'oil') kind = 'black';
      if (stage === 3 && kind === 'steam' && i > 0) kind = 'oil';
      const rate = (stage === 1 ? 6 : stage === 2 ? 9 : 11) * p.rate * K;
      for (let r = rate * dt; r > 0; r--) if (Math.random() < r) this.fx.wisp(px, py, pz, kind, (stage === 1 ? 0.25 : stage === 2 ? 0.55 : 0.85) * p.size * sz);
      if (stage >= 2 && Math.random() < (stage === 2 ? 0.35 : 0.8) * K * dt) this.fx.damageSpark(px, py, pz, p.kind === 'elec');
      if (stage === 3 && p === fireAt && Math.random() < 14 * K * dt) this.fx.smallFire(px, py, pz, 0.2 + 0.08 * Math.min(4, S));
    }
  }

  /** Thin residual gas follows the last fired bore, including off-axis
   *  recoil, then separates from the moving vehicle in the crosswind. */
  private heat(u: SimUnit, rig: Rig, dt: number): void {
    const now = this.curTick * DT;
    for (let i = 0; i < u.mounts.length; i++) {
      const key = u.id * 16 + i, sp = this.spin.get(key);
      const gun = rig.turrets[i], heat = gun?.heat ?? 0;
      const vent = !rig.inFormation && heat > .14 && (gun?.shot === 'shell' || gun?.shot === 'tracer')
        && Math.random() < dt * this.fx.lod * (5 + 14 * heat);
      const temp=gun?.boreHeat??0;
      const glow=sp && sp.k>=.15 && temp>.4
        ? sp.k * (1 - (now-sp.t)/1.2) * THREE.MathUtils.smoothstep(temp,.4,1) : 0;
      if (!vent && glow <= 0) continue;
      const barrel = u.mounts[i].moduleId === 'barrage' ? Math.floor(Math.random() * 3) : this.lastBarrel.get(key) ?? 0;
      const m = rig.muzzleWorld(i, _v3, barrel);
      if (!m) continue;
      const st = styleOf(u.mounts[i].moduleId ?? '');
      if (glow > 0) this.fx.heatGlow(m.x, m.y, m.z, st.s, glow);
      if (vent) {
        const dir = rig.muzzleDir(i, _v3b, barrel);
        const bore = roundDiameter(rig,i) || st.rw;
        if(dir){
          const prev=this.prevU?.get(u.id)?.mounts[i];
          const sweep=prev===undefined ? 0 : Math.min(1,Math.abs(normAng(u.mounts[i].angle-prev))/
            (Math.max(1,this.curTick-this.prevTick)*DT*2.35));
          const artillery=u.design.chassis==='longarm' && u.mounts[i].moduleId==='howitzer';
          this.fx.ventBore(m.x,m.y,m.z,dir,heat,bore,AUTOMATIC.has(st.fam),sweep,artillery);
        }
      }
    }
  }

  /** Keep this shot's intensity when the drive subsequently winds down. */
  private spinShot(unit: number, mount: number): number {
    const key = unit * 16 + mount, now = this.curTick * DT;
    let sp = this.spin.get(key);
    if (!sp) { sp = { k: 0, t: now }; this.spin.set(key, sp); }
    sp.k = this.battle?.rotarySpin(unit,mount) ?? 0;
    sp.t = now;
    return sp.k;
  }

  /** hp / shield change detection (burn, splash, auras) on top of 'hit' events, for the bar visibility timers */
  private trackVis(u: SimUnit, v: UView): void {
    if (u.hp < v.hpLast - 0.01 || u.shield < v.shLast - 0.01) v.dmgT = this.time;
    else if (u.hp > v.hpLast + 0.5) v.healT = this.time;
    v.hpLast = u.hp; v.shLast = u.shield;
  }

  private shieldWave(v:UView,x:number,y:number,z:number,st:WStyle){
    v.shT=this.time; v.hx=x; v.hy=y; v.hz=z;
    v.impact=undefined;
    const center=v.rig.root.position;
    const dx=x-center.x,dy=y-center.y,dz=z-center.z;
    if(!onShield(v.rig,dx,dy,dz))return;
    // Four impacts can travel across the moving field independently.
    const hits=v.shHits??=[0,0,0,-99,0,0,0,-99,0,0,0,-99,0,0,0,-99];
    const offset=(v.shN=((v.shN??0)+1)%4)*4;
    shieldStrike(hits,offset,v.rig,dx,dy,dz,this.time,st.fam==='flame',st.blast);
  }

  private opticalInterception(id:number|undefined,x:number,y:number,z:number,st:WStyle){
    const v=id===undefined ? undefined : this.bu.get(id);
    if(v?.posed)this.shieldWave(v,x,y,z,st);
    if(this.hitBudget>0 && !this.offscreen(x,z,2,y)){
      this.hitBudget--;
      this.fieldFlash(v,x,y,z,st.blast);
    }
  }

  private fieldFlash(v:UView|undefined,x:number,y:number,z:number,blast:number){
    const c=v?.posed && v.rig.root.position;
    this.fx.shieldHit(x,y,z,blast,c ? shieldNormal(v.rig,x-c.x,y-c.y,z-c.z,_v3) : undefined);
  }

  private drawShield(u: SimUnit, v: UView, x: number, h: number, y: number): void {
    const since = this.time - v.shT;
    // Projected shields appear where they intercept a shot. Let the
    // breaking wave finish even if the final round drained the last HP.
    if(u.shield<=0 && since>=.55)return;
    const hit = v.rig.S<4 && since < 0.55 ? 1 - since / 0.55 : 0;
    const frac = u.shield>0 ? u.shield/Math.max(1,u.maxShield) : (u.auraShield||0)/Math.max(1,u.maxAuraShield||0);
    const fade = u.shield>0 ? 1 : Math.max(0,1-since/.55);
    const glow = (0.08 + 0.08 * frac) * clamp(0.6 + 0.4 * this.flashScale, 0, 1)*fade + hit * 0.05;
    this.shields.add(x,h,y,v.rig,this.cam.k,glow,u.id,this.time,v.shHits);
  }

  /* ----------------------------------------------------------------------------------- bars / meters / pips */

  private showMarkers(): boolean {
    // At deck height an unoccluded level pip from the rear rank can
    // appear on an entirely different unit. Keep Alt inspection available.
    return this.alwaysShowHealth || this.altHeld || (!this.director && this.lowTake<=.5);
  }

  private barAlpha(v: UView, S: number): number {
    if (this.alwaysShowHealth || this.altHeld) return 1;
    const hold = S >= 4 ? 5 : 3, fade = 0.7;
    const f = (since: number, hd: number) => (since < hd ? 1 : since < hd + fade ? 1 - (since - hd) / fade : 0);
    return Math.max(f(this.time - v.dmgT, hold), f(this.time - v.healT, 1.2));
  }

  /** half height (cells) of the unit's rotated footprint on screen */
  private halfY(rig: Rig, ang: number): number { ang -= this.cam.yaw; return (Math.abs(Math.sin(ang)) * rig.L + Math.abs(Math.cos(ang)) * rig.W) / 2; }

  private drawBars(u: SimUnit, v: UView, x: number, h: number, y: number, ang: number, dt: number): void {
    const rig = v.rig, ui = this.ui, k = this.cam.k;
    const S = rig.S;
    v.hpShown = v.hpShown > u.hp ? Math.max(u.hp, v.hpShown - (u.maxHp * 0.6 + (v.hpShown - u.hp) * 3) * dt) : u.hp;
    if (!this.showMarkers()) return;
    const detailed = this.alwaysShowHealth || this.altHeld;
    const span = (rig.L + rig.W) * 0.5 * k;
    if (u.level > 1 && (detailed || span >= 18)) this.drawPips(x, y, rig, ang, u.level, 0.9, h);
    const slowed = u.slow > 0.02, disarmed = u.disarm > 0;
    const status = u.para > 0 || slowed || disarmed;
    const vis = Math.max(this.barAlpha(v, S), status ? 1 : 0);
    if (vis <= 0.01) return;
    const top = h + rig.height + 0.05;
    const boss = S >= 4 && detailed;
    const team = this.teamOf(u.side);
    const f = clamp(u.hp / u.maxHp, 0, 1), fs = clamp(v.hpShown / u.maxHp, 0, 1);
    const hy = this.halfY(rig, ang);
    const y0 = hy * k * this.ayNow * (boss ? 1.1 : 1.04) + (detailed ? 4 : 2);
    let w = boss ? Math.max(40, span) : Math.max(14, span * 0.78);
    let bh = boss ? (S >= 5 ? 9 : 7) : S >= 2 ? 4 : 3;
    if (!detailed) {
      // Project on the actual camera plane. Near a large hull, meters at
      // the far end of the field still need the compact treatment.
      const p = this.v3.set(x, top, y).applyMatrix4(this.camera.matrixWorldInverse);
      if (p.z >= 0) return;
      const px = -this.cssH * this.camera.projectionMatrix.elements[5] / (2 * p.z);
      const ratio = px / k, size = span * ratio;
      const compact = size < 22;
      if (compact && !status && f > 0.92 && (u.maxShield <= 0 || u.shield >= u.maxShield)) return;
      const cx = this.cssW * .5 + p.x * px, cy = this.cssH * .5 + p.y * px + y0 * ratio;
      const width = clamp(size * .52, 6, S >= 4 ? 40 : 30);
      const height = clamp(size * .073, 1.35, S >= 4 ? 3 : 2.5);
      const half = width * .5 + 1.5;
      const glyph = compact ? 0 : ((slowed ? 10 : 0) + (disarmed ? 10 : 0)) * ratio;
      if (!ui.reserveMeter(this.cssW, this.cssH, cx - half - glyph, cy - (compact ? 1 : status ? 10 * ratio : 2),
          cx + half + (!compact && u.stun > 0 ? 11 * ratio : 0), cy + height + (compact ? 3 : status ? 7 * ratio : 4))) return;
      w = width / ratio;
      bh = height / ratio;
      if (compact) {
        // A thin secondary stripe replaces the glyph stack when the hull
        // itself is smaller than two glyphs. Keep the health channel clear.
        const pad = .65 / ratio;
        ui.rect(x, top, y, -w / 2 - pad, y0 - pad, w + pad * 2, bh + pad * 2, BLACK, .79 * vis);
        ui.rect(x, top, y, -w / 2, y0, w * f, bh, f < .3 ? (team === 0 ? YELLOW : RED) : BAR_COL[team], .93 * vis);
        if (status || u.shield > 0) {
          const value = u.para > 0 ? clamp(u.para / u.maxHp, 0, 1) : status ? 1 : clamp(u.shield / u.maxShield, 0, 1);
          ui.rect(x, top, y, -w / 2, y0 + bh + pad, w * value, 1 / ratio,
            u.para > 0 ? PARA_COL : disarmed ? JAM_COL : slowed ? ICE_HI : SHIELD_COL, vis);
        }
        return;
      }
    }
    const x0 = -w / 2;
    // status glyphs left of the bar: a snowflake while slowed, a crossed-out gun (amber X) while disarmed
    let gx = x0 - 7;
    const gy = y0 + bh / 2;
    if (disarmed) {
      const r = 3.6, t = 1.1;
      for (const sg of [1, -1]) {
        ui.quad(x, top, y, [gx - r - t, gy - sg * r, gx - r + t, gy - sg * r - t * 1.4, gx + r + t, gy + sg * r, gx + r - t, gy + sg * r + t * 1.4], BLACK, 0.8);
        ui.quad(x, top, y, [gx - r, gy - sg * r, gx - r + t * 0.7, gy - sg * r - t * 0.7, gx + r, gy + sg * r, gx + r - t * 0.7, gy + sg * r + t * 0.7], JAM_COL, 1);
      }
      gx -= 9;
    }
    if (slowed) {
      const r = 3.8;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI + Math.PI / 2, c = Math.cos(a) * r, sn = Math.sin(a) * r, px = -Math.sin(a) * 0.8, py = Math.cos(a) * 0.8;
        ui.quad(x, top, y, [gx - c - px * 1.8, gy - sn - py * 1.8, gx - c + px * 1.8, gy - sn + py * 1.8, gx + c + px * 1.8, gy + sn + py * 1.8, gx + c - px * 1.8, gy + sn - py * 1.8], BLACK, 0.7);
        ui.quad(x, top, y, [gx - c - px, gy - sn - py, gx - c + px, gy - sn + py, gx + c + px, gy + sn + py, gx + c - px, gy + sn - py], ICE_HI, 1);
      }
    }
    const pad = detailed ? (boss ? 3 : 1.5) : 1;
    ui.rect(x, top, y, x0 - pad, y0 - pad, w + pad * 2, bh + pad * 2, boss ? BAR_COL[team] : BLACK, boss ? 0.95 * vis : 0.88 * vis);
    if (boss) ui.rect(x, top, y, x0 - pad + 1.2, y0 - pad + 1.2, w + pad * 2 - 2.4, bh + pad * 2 - 2.4, BLACK, 0.92 * vis);
    ui.rect(x, top, y, x0, y0, w * fs, bh, WHITE, 0.85 * vis);
    ui.rect(x, top, y, x0, y0, w * f, bh, f < 0.3 ? (team === 0 ? YELLOW : RED) : BAR_COL[team], vis);
    if (boss) for (let i = 1; i < 10; i++) ui.rect(x, top, y, x0 + (w * i) / 10 - 0.5, y0, 1, bh, BLACK, 0.6 * vis);
    if (u.maxShield > 0 && u.shield > 0) ui.rect(x, top, y, x0, y0 + bh + 0.5, w * clamp(u.shield / u.maxShield, 0, 1), 1.6, SHIELD_COL, vis);
    // paralysis (Zero-K style): blue meter under the hp bar, pulsing + bolt glyph while stunned
    if (u.para > 0) {
      const pf = clamp(u.para / u.maxHp, 0, 1), stunned = u.stun > 0;
      const py = y0 - bh - 3.5;
      ui.rect(x, top, y, x0 - 1.5, py - 1, w + 3, 4.5, BLACK, 0.88);
      ui.rect(x, top, y, x0, py, w * pf, 2.5, stunned ? (Math.sin(this.time * 14) > 0 ? ICE_HI : ICE_LO) : PARA_COL, 1);
      if (stunned) { // bolt glyph beside the meter
        const bx = x0 + w + 6, by = py + 1.2;
        ui.tri(x, top, y, bx + 2, by + 6, bx - 2, by - 1, bx + 1, by - 1, ICE_HI, 1);
        ui.tri(x, top, y, bx + 1, by - 1, bx - 1, by - 7, bx + 4, by + 1, ICE_HI, 1);
      }
    }
  }

  /** level pips under the unit's footprint */
  private drawPips(x: number, y: number, rig: Rig, ang: number, level: number, alpha: number, baseY = 0): void {
    const ui = this.ui, k = this.cam.k;
    const sz = clamp(k * 0.18, 3, 6);
    const hy = this.halfY(rig, ang) * k * this.ayNow * 0.9;
    const by = -hy - sz * 0.9;
    for (let i = 0; i < level - 1; i++) {
      const cx = (i - (level - 2) / 2) * sz * 1.5;
      const wing = (m: number, pad: number, c: RGB, a: number) => {
        const s = sz + pad;
        ui.quad(x, baseY, y, [cx, by - 0.15 * s, cx + m * 0.6 * s, by + 0.4 * s, cx + m * 0.6 * s, by, cx, by - 0.55 * s], c, a);
      };
      wing(-1, 1.2, BLACK, 0.75 * alpha); wing(1, 1.2, BLACK, 0.75 * alpha);
      wing(-1, 0, GOLD, alpha); wing(1, 0, GOLD, alpha);
    }
  }

  /* ------------------------------------------------------------------------------------------ projectiles */

  private fedPlate(key:number, target?:SimUnit) {
    if (!target?.alive || (target.cloaked && target.side!==this.viewerSide) ||
        target.shield>0 || target.auraShield>0) return;
    const v=this.bu.get(target.id);
    if(v?.posed && v.burns)return v.burns.feed(key,this.curTick)?.point;
    if(!target.burnSpot || target.burnSpot.ground || this.curTick-1-target.burnSpot.tick>3)return;
    return v?.posed && v.burn?.fuelKey===key ? v.burn.point : undefined;
  }

  private projPos(p: SimProjectile, tracking=false):PSnap {
    const c = this.curP.get(p.id), pr = this.prevP.get(p.id);
    if (!c) return p;
    // A slow draw can contain several real discharges of the same gun.
    // Resolve each older round at its own flight time, including the
    // display's one tick of lag. A replay join has no such trigger.
    if ((!pr || pr===c) && p.age!==undefined && p.age>DT && p.shot!==undefined &&
        (p.kind==='bullet'||p.kind==='shell'||p.kind==='orb') &&
        p.sx!==undefined && p.sy!==undefined && (c.burstAge!==undefined || this.shotBarrels.has(p.shot))) {
      c.burstAge=p.age-DT*clamp(this.curTick-this.rt,0,1);
      const k=c.burstAge/p.age;
      const full=c.progress===1 && p.total ? Math.hypot(c.x-p.sx,c.y-p.sy)/p.total : c.progress;
      return {...c,x:lerp(p.sx,c.x,k),y:lerp(p.sy,c.y,k),progress:Math.min(1,full*k)};
    }
    if (!pr) {
      // The display trails the simulation by a tick. A new round has no
      // previous sample, so returning c twice leaves it suspended in world
      // space while the gun recoils. Reconstruct only the missing fraction
      // of this first interval. The launch is rebased to the real muzzle.
      if (p.kind === 'arc' && !p.bomblet && c.progress < 1) {
        const st = styleOf(p.moduleId);
        if (st.fam === 'bomb') return c.progress <= DT / (p.drop?.time??BOMB_FALL) + 1e-5 ? { ...c, progress: c.progress * this.alpha } : c;
        // Preserve the Thunderhead's bespoke magazine exit. For the
        // other launchers, advance from the lip as the cradle retracts.
        // The camera still traverses this first interval. Otherwise it
        // jumps a whole tick on ignition and stops until the next sample.
        if (!tracking && p.moduleId === 'howitzer' && p.src !== undefined && this.bu.get(p.src)?.rig.tpl?.design?.chassis === 'longarm') return c;
        if (p.sx !== undefined && p.sy !== undefined && p.tx !== undefined && p.ty !== undefined) {
          const path = p.total ?? Math.max(.3, Math.hypot(p.tx - p.sx, p.ty - p.sy));
          if (c.progress <= (st.def?.projectileSpeed ?? 15) * DT / path + 1e-5) {
            const progress = c.progress * this.alpha;
            // Recover launch height from z(k) = (z0 + 4Hk)(1-k).
            // This also covers underslung grenades fired from an aircraft.
            const z = (1 - progress) * (c.z / (1 - c.progress) + 4 * (p.arcH ?? 0) * (progress - c.progress));
            return { ...c, progress, z, x: lerp(p.sx,c.x,this.alpha), y: lerp(p.sy,c.y,this.alpha) };
          }
        }
      }
      if ((p.kind === 'shell' || p.kind === 'orb' || p.kind==='flame' || p.kind==='bullet') && c.progress < 1 && p.sx !== undefined && p.sy !== undefined &&
          p.tx !== undefined && p.ty !== undefined) {
        const path = Math.max(.3, Math.hypot(p.tx-p.sx,p.ty-p.sy));
        const step = (styleOf(p.moduleId).def?.projectileSpeed ?? 15) * DT / path;
        if (c.progress>step+1e-5) return c; // joined mid-flight
        return {...c, progress: c.progress - step * clamp(this.curTick - this.rt, 0, 1)};
      }
      return c;
    }
    const a = this.alpha;
    const progress=lerp(pr.progress,c.progress,a);
    // Interpolating two heights directly gives the nose a new pitch at
    // every 20 Hz sample. Follow the same smooth curve between them.
    const z=p.lofted && p.loft && (p.total??0)>=1
      ? p.loft*cruiseLoft(progress) : lerp(pr.z,c.z,a);
    return { x: lerp(pr.x, c.x, a), y: lerp(pr.y, c.y, a), z, angle: lerpAngle(pr.angle, c.angle, a), progress };
  }

  /** The simulator retires a round on contact. Show its last shutter
   * interval even if the entire flight fitted between two snapshots.
   * Resolve the live firing tube only after traverse and recoil. */
  private finishFlight({round,record,st,x,y,z}:LastFlight) {
    let ox:number,oy:number,oz:number,along:number,diameter:number;
    if(record){
      ox=record.px; oy=record.lastH; oz=record.py;
      along=(x-ox)*record.dx+(y-oy)*record.dy+(z-oz)*record.dz;
      diameter=record.diameter;
    }else{
      const slot=round.mount, gun=this.posedRig(round.src);
      if(!gun || slot===undefined || gun.blocked(slot))return;
      // On a seek the launch can predate the two retained event batches.
      // A gun may have turned since then. Never invent a new discharge.
      const tube=this.shotBarrels.get(round.shot??round.id);
      if(tube===undefined)return;
      const tip=gun.muzzleWorld(slot,_v3,tube), axis=gun.muzzleDir(slot,_v3b,tube);
      if(!tip || !axis)return;
      ox=tip.x; oy=tip.y; oz=tip.z;
      along=(x-ox)*axis.x+(y-oy)*axis.y+(z-oz)*axis.z;
      diameter=roundDiameter(gun,slot)||st.rw;
    }
    // A piercing slug still travelling, a receding target behind the
    // muzzle and a shot intercepted to one side cannot leave this streak.
    let gap=Math.hypot(x-ox,y-oy,z-oz);
    if(gap<.04 || along<gap*(record ? .72 : .96))return;
    // A moving plate can carry the impact away from the released line.
    // End the exposure on that line. If the two no longer touch, let
    // the impact speak for itself instead of drawing a sideways tracer.
    if(record?.release){
      if(gap*gap-along*along>Math.max(.0036,diameter*diameter))return;
      x=ox+along*record.dx; y=oy+along*record.dy; z=oz+along*record.dz;
      gap=along;
    }
    // Preserve the original payload and tracer selection through the
    // last exposure. In particular, seven pellets must stay unlit.
    st=record?.st ?? st;
    if(st.def?.projectile==='shell'){
      const gauss=st.fam==='gauss';
      const len=Math.min(gap,diameter*(gauss ? 16 : 8)*st.trace), f=len/gap;
      this.fx.proj.side=undefined;
      this.fx.proj.round(x+(ox-x)*f,y+(oy-y)*f,z+(oz-z)*f,x,y,z,
        diameter*.43*Math.sqrt(st.trace),gauss ? .18 : 1.69,gauss ? .53 : .61,gauss ? 1.17 : .17,gap-len,shellExposure(st.trace));
    }else this.drawBullet(round,record,st,diameter,x,y,z,(x-ox)/gap,(y-oy)/gap,(z-oz)/gap,gap);
  }

  /** One shutter response per round, whether it is in flight or has
   * just arrived. The width of the light varies with payload energy.
   * The actual muzzle and the path length bound the exposure. */
  private drawBullet(p:Pick<SimProjectile,'id'|'shot'|'src'|'mount'|'belt'|'rotary'>,rec:ProjRec|undefined,st:WStyle,diameter:number,
                     x:number,y:number,z:number,dx:number,dy:number,dz:number,flown:number){
    const proj=this.fx.proj, automatic=AUTOMATIC.has(st.fam);
    const source=!rec && p.src!==undefined ? this.battle?.units?.[p.src] : undefined;
    const team=rec?.team ?? (source ? this.teamOf(source.side) : undefined);
    proj.side=automatic ? undefined : team;
    const w=Math.min(diameter,st.rw)*.6*st.trace;
    const tracer=rec?.tracer ?? (p.belt!==undefined ? litRound(st,p.mount,p.belt) : p.id%4===0);
    // Short glints between burning tracers keep a fast belt from
    // joining up into a continuous beam at tactical zoom.
    const shutter=automatic ? (.55+.5*st.trace)*(tracer ? 1 : .58) : 1;
    const stroke=(length:number,width:number,r:number,g:number,b:number)=>{
      const l=Math.min(length,flown);
      proj.round(x-dx*l,y-dy*l,z-dz*l,x,y,z,width,r,g,b,flown-l,shutter);
    };
    if(flown<.001){
      if(automatic && st.def?.id!=='avenger'){
        const l=Math.min(.094,diameter*1.72);
        proj.round(x,y,z,x+dx*l,y+dy*l,z+dz*l,w*1.43,.41,.16,.034,0);
        proj.round(x,y,z,x+dx*l,y+dy*l,z+dz*l,w*.67,2.22,1.34,.51,0);
      }
      return;
    }
    const seed=rec?.seed ?? p.id*.618, age=rec ? this.time-rec.born : 0;
    if(st.fam==='sniper'){
      // Keep the long exposure of the fast rifle round. All three
      // layers meet at the nose and share its white tip at field zoom.
      const tail=Math.min(1.57*st.trace,.25+flown*.4);
      stroke(tail,w*1.28,.37,.16,.05);
      stroke(tail*.72,w*.54,1.14,.76,.25);
      stroke(.15,w*.69,1.55,1.29,.87);
    }else if(automatic){
      const spin=st.fam==='gatling' ? .6+.4*(rec?.k ?? p.rotary ?? 1) : 1;
      const copper=team===1;
      if(st.def?.id==='avenger'){
        const length=(tracer ? .62 : .26)*spin*st.trace;
        const gain=(tracer ? 2.6 : 1.08)*spin;
        const green=st.tint[1]*(copper ? .85 : 1), blue=st.tint[2]*(copper ? .85 : 1);
        stroke(length,w*(tracer ? 1.6 : 1.21),gain*.31,gain*green*.28,gain*blue*.27);
        stroke(.78*length,w*.76,gain,gain*green,gain*blue);
        stroke(.15,w*.71,2.23*spin,1.36*spin,.44*spin);
        return;
      }
      // Tracer combustion is brief in a rifle belt. Leave a longer,
      // hotter magnesium wake on the larger autocannon rounds.
      const heavy=st.fam==='ac', speed=st.def?.projectileSpeed ?? 24;
      if(tracer){
        const gain=(heavy ? 3.14 : 2.25)*spin*st.trace;
        // An entire flight between snapshots has just one visible
        // exposure. Let its streak cover up to half a simulation step.
        const len=Math.min(1.12,speed*(!rec ? DT*.5 : heavy ? .017 : .014)*st.trace);
        stroke(len,w*1.7,gain*.24,gain*(copper?.042:.096),gain*.014);
        stroke(.84*len,w*.68,gain,gain*(copper?.37:.66),gain*(copper?.083:.19));
      }else{
        const roll=.5+.5*Math.sin(seed+age*44);
        const shine=(.26+.46*roll*roll)*spin*(heavy ? 1.21 : 1);
        stroke(speed*(.0035+.004*roll)*st.trace,w*.58,shine,shine*.64,shine*.31);
      }
    }else if(st.fam==='shotgun' || st.fam==='flechette'){
      // A single pellet carries a tracer per cup. The others only
      // glint briefly as the fan opens. Darts expose a longer flank.
      const darts=st.fam==='flechette';
      const marker=((p.id+((p.shot ?? 0)>>>3))&7)===0;
      const open=clamp(flown*1.19,.05,1);
      const glint=.5+.5*Math.sin(seed+age*(darts ? 22 : 37));
      const gain=darts ? marker ? .92 : (.16+.37*glint*glint)*open
        : marker ? 1.43 : (.22+.45*glint*glint)*open;
      const exposure=darts ? (.014+.011*glint)*(marker ? 1.12 : 1)
        : marker ? .0134 : .005+.007*glint;
      const width=w*(darts ? (marker?.52:.29) : (marker?.88:.4));
      const tint=st.tint, red=team===1 ? .85 : 1;
      if(!marker)proj.side=undefined;
      stroke((st.def?.projectileSpeed??20)*exposure,width,1.18*gain*tint[0],
        1.18*gain*tint[1]*red*(darts ? 1.05 : .74),1.18*gain*tint[2]*red*(darts ? 1 : .46));
    }else{
      const [r,g,b]=st.tint, lum=tracer ? 3.6 : 1.18;
      stroke(st.rw*10,w,r*lum,g*lum,b*lum);
    }
  }

  private motorTravel(st:WStyle,dt:number) {
    return motorStep(st.def?.projectileSpeed??16,dt*clamp(this.tickRate*DT,.5,4));
  }

  /** A high camera can lose the road while the roof or aircraft fills
   * the frame. Test a posed victim at the middle of its vertical extent. */
  private victimOutside(x: number, z: number, rig?: Rig) {
    if (!rig) return this.offscreen(x, z, 6);
    const p = rig.root.position, half = rig.height * .5;
    return this.offscreen(p.x, p.z, Math.max(6, half, rig.radius), p.y + half);
  }

  /** The horizontal simulation can finish before an AA missile clears
   * its tube, or a follow-up rocket can still be outside a failed field.
   * Carry just the visual burst and its matched hit to the same surface. */
  private closeMotor(e:Extract<BattleEvent,{t:'hit'|'explode'}>,byId:Map<number,SimUnit>) {
    const id=e.t==='hit' ? e.round?.id : e.round;
    if(id===undefined || e.unit===undefined || this.withheld?.has(id))return false;
    const closing=this.closing?.get(id);
    if(closing){ closing.events.push(e); return true; }
    const rec=this.projRec.get(id);
    if(rec && (!rec.motor || rec.hit))return false;
    const st=rec?.st??poweredStyle(e.moduleId,e.energy), kind=st.def?.projectile;
    if(kind!=='rocket' && kind!=='missile')return false;
    const rig=this.posedRig(e.unit), u=byId.get(e.unit);
    if(!rig || !u?.alive || u.cloaked || this.victimOutside(u.x,u.y,rig))return false;
    const round=e.t==='hit' ? e.round : this.incoming?.get(id);
    const motor=rec?.motor;
    let length:number, diameter:number, cleared:number;
    const from=new THREE.Vector3(), axis=new THREE.Vector3();
    if(rec && motor){
      from.set(rec.px,rec.lastH,rec.py);
      axis.set(rec.dx,rec.dy,rec.dz);
      length=motor.length; diameter=motor.diameter;
      cleared=length*motor.visible+motor.plumeLimit;
    } else {
      if(round?.mount===undefined)return false;
      const gun=this.posedRig(round.src), slot=round.mount;
      const tube=this.shotBarrels.get(round.shot??id)??0;
      if(!gun || gun.blocked(slot) || !gun.muzzleWorld(slot,from,tube) || !gun.muzzleDir(slot,axis,tube))return false;
      const store=gun.turrets?.[slot]?.store;
      length=store ? store.length*gun.root.scale.x : .37+st.s*.28;
      diameter=store ? store.diameter*gun.root.scale.x : .045+st.s*.033;
      cleared=store?.exposed ? length : 0;
    }
    const socket=rec?.approach?.target===u.id ? rec.approach.socket : exposedPlate(rig,from);
    if(!socket)return false;
    const end=socket.pose(rig).clone();
    if(e.shieldHit)clipShield(rig,rig.root.position,rec?.approach?.origin??from,end);
    const gap=from.distanceTo(end), dt=this.frameDt(), speed=this.motorTravel(st,1);
    if(gap<(motor?.visible===1 ? Math.max(.18,speed*dt*1.12) : .18) ||
       axis.dot(_v3.subVectors(end,from))<gap*.25)return false;
    const path=new TerminalRun(from,axis,end,speed,this.time,dt);
    (this.closing??=new Map()).set(id,{path,unit:u.id,plate:e.shieldHit ? undefined : socket,
      end,length,diameter,cleared,st,events:[e]});
    return true;
  }

  private finishMotors(byId:Map<number,SimUnit>) {
    for(const [id,c] of this.closing!){
      const rig=this.posedRig(c.unit), u=byId.get(c.unit);
      if(this.time<c.path.began+c.path.duration && rig && u?.alive && !u.cloaked)continue;
      if(c.plate && rig)c.end.copy(c.plate.pose(rig));
      const {x,y,z}=c.end, a=c.path.axis;
      (this.detonations??=new Map()).set(id,{x,y,z,unit:c.unit,nx:a.x,nz:a.z,top:a.y<-.65,plate:c.plate});
      for(const e of c.events){this.shakeFor(e);this.handleEvent(e,byId);}
      this.closing!.delete(id);
    }
  }

  private drawClosingMotors(alive:Set<number>){
    const proj=this.fx.proj;
    for(const [id,c] of this.closing!){
      alive.add(id);
      const rig=this.posedRig(c.unit);
      if(c.plate && rig)c.end.copy(c.plate.pose(rig));
      const {path,length:L,diameter:D,st}=c;
      path.sample(this.time,c.end);
      const {nose:p,axis:a}=path, record=this.projRec.get(id);
      if(record){
        record.px=p.x;record.lastH=p.y;record.py=p.z;
        record.dx=a.x;record.dy=a.y;record.dz=a.z;
      }
      const d=c.cleared+p.distanceTo(path.from), k=Math.min(1,d/L);
      const center=_v3.copy(p).addScaledVector(a,-L*.5);
      const missile=st.def?.projectile==='missile';
      proj.side=record?.team;
      const dorsal=record?.motor?.bank(a,this.time-record.born,missile) ?? 0;
      proj.shell('rocket',center.x,center.y,center.z,a.x,a.y,a.z,L,D,dorsal,
        this.motorLook(st,missile),1,k,clamp((d-L)/(1.7*D),0,1));
      const clearance=d-L-D*1.5;
      if(clearance<=0)continue;
      const jet=_v3.copy(p).addScaledVector(a,-L);
      const expansion=Math.sqrt(st.trace);
      const tail=_v3b.copy(jet).addScaledVector(a,-Math.min(clearance,(D*3.4+L*.26)*expansion));
      proj.exhaust(tail.x,tail.y,tail.z,jet.x,jet.y,jet.z,D*.4*expansion,.85,.51,missile ? .33 : .13);
      this.fx.trail(jet.x,jet.y,jet.z,missile?'missile':'rocket',.52*expansion);
    }
  }

  private motorLook(st:WStyle,missile:boolean){
    return missile ? st.def?.id==='tactnuke' ? LOOK.nuke : st.fam==='bigMissile' ? LOOK.cruise : LOOK.guided
      : st.fam==='incend' ? LOOK.incend : st.def?.id==='mlrs' ? LOOK.mlrs : LOOK.rocket;
  }

  /** A replay snapshot has the old launch and lead coordinates but no
   * render-time armor socket. Survey the receiver from that bearing.
   * Only add the local armor offset to the recorded intercept. The gun
   * may have switched targets several shots ago. */
  private resumePlate(p:SimProjectile, from:THREE.Vector3, target?:SimUnit):Release|undefined {
    if(!target?.alive || target.flying || target.cloaked || p.src===undefined || p.mount===undefined)return;
    const source=this.bu.get(p.src)?.rig, body=this.posedRig(target.id);
    const gun=source?.turrets?.[p.mount];
    if(!source || source.flying || !gun || gun.fixed || gun.coupled || !body?.tpl?.solids ||
        !trackArmor(source,body,this.cam.k,false))return;
    const plate=exposedPlate(body,from,p.aimHeight,undefined,0,source);
    if(!plate)return;
    const center=body.root.position;
    return {shot:p.shot,target:target.id,plate,dx:plate.point.x-center.x,dz:plate.point.z-center.z,height:plate.point.y};
  }

  private syncProjectiles(list: SimProjectile[], byId?: Map<number, SimUnit>): void {
    const proj = this.fx.proj;
    proj.begin(this.time);
    const seen = this.projRec;
    const alive = new Set<number>();
    const dt = 1 / 60;
    const fdt = this.frameDt();
    const lod = this.fx.lod;
    let fields:SimUnit[]|undefined;
    for (const p of list) {
      alive.add(p.id);
      if (this.withheld?.has(p.id)) continue;
      let rec = seen.get(p.id);
      const pos = this.projPos(p);
      let resumedStore = false;
      let resumedArc = false;
      let resumedDirect = false;
      if (!rec) {
        const st = poweredStyle(p.moduleId,p.dmg);
        const key = !p.bomblet && p.src !== undefined && p.mount !== undefined ? p.src * 16 + p.mount : -1;
        const rig = key < 0 ? undefined : this.posedRig(p.src);
        const booster = p.kind === 'rocket' || p.kind === 'missile';
        // A salvo has a single trigger event. Additional missiles walk the rack,
        // while every pellet of a shotgun discharge leaves the same muzzle.
        const rack = st.fam === 'bomb' ? rig ?? this.bu.get(p.src!)?.rig : undefined;
        const cell = st.fam === 'bomb' ? dispenserCell(p.id-(p.shot ?? p.id), st.def?.pellets ?? 1,
          rack?.muzzleCount?.(p.mount!) ?? st.def?.barrels ?? 1) : undefined;
        // A follow-up pod launch also has no trigger. Only a round
        // already present in the restored snapshot is in flight.
        resumedStore = (booster || !!cell) && pos.progress > 0 && this.prevP.has(p.id)
          && p.sx !== undefined && p.sy !== undefined && (p.shot === undefined || !this.shotBarrels.has(p.shot));
        const salvoIndex = p.moduleId === 'barrage' && p.shot !== undefined ? p.id - p.shot : -1;
        const bi = salvoIndex >= 0 && rig ? barrageTube(rig, p.mount!, salvoIndex >> 1)
          : cell?.tube ?? p.rackTube ?? (p.shot !== undefined ? this.shotBarrels.get(p.shot) : undefined)
          ?? (resumedStore ? (this.shotN.get(key) ?? 0) % (rig?.muzzleCount?.(p.mount!) || 1) : undefined)
          ?? (booster && rig ? rig.nextBarrel(p.mount!) : this.lastBarrel.get(key) ?? 0);
        const tip = rig?.muzzleWorld(p.mount!, _v3, bi);
        const bomblet = !!p.bomblet;
        const cp = bomblet ? this.clusterPts.find(c => Math.abs(c.x-p.sx!)<.001 && Math.abs(c.y-p.sy!)<.001) : undefined;
        // On a replay seek, several pulses from the same valve can
        // already be in flight. Preserve their original spacing and
        // bearings. Relaunching them together makes a zigzag at the nozzle.
        const burner = p.kind==='flame';
        // A live trigger stays on the selected muzzle even if a fast
        // bullet has already covered half its range in that first tick.
        const ballistic = p.kind === 'shell' || (p.kind === 'arc' && !bomblet && st.fam !== 'bomb');
        const joiningRound = (ballistic || p.kind==='bullet'||p.kind==='orb') && p.shot!==undefined && !this.shotBarrels.has(p.shot);
        let initialAge=0;
        if ((burner || joiningRound) && p.sx!==undefined && p.sy!==undefined && p.tx!==undefined && p.ty!==undefined) {
          const elapsed=pos.progress*Math.hypot(p.tx-p.sx,p.ty-p.sy)/(st.def?.projectileSpeed ?? 15);
          if (elapsed>DT+1e-5 || (burner && !tip)) initialAge=elapsed;
        }
        // Keep a live discharge on the selected physical tube and run
        // the normal clearance tests, even if it has already travelled.
        const ageAtDraw=initialAge || pos.burstAge || 0;
        const detached=initialAge || p.drop || (pos.burstAge && !tip);
        const sx = detached ? p.sx! : cp?.ex ?? tip?.x ?? (resumedStore ? p.sx! : pos.x);
        const sz0 = detached ? p.sy! : cp?.ez ?? tip?.z ?? (resumedStore ? p.sy! : pos.y);
        const floor = this.surface?.height(p.tx??pos.x,p.ty??pos.y) ?? 0;
        let y0 = tip?.y ?? GUN_H+(this.surface?.height(sx,sz0)??0);
        const bore = !initialAge && tip && (booster || p.kind === 'arc') ? rig?.muzzleDir(p.mount!, new THREE.Vector3(), bi) ?? undefined : undefined;
        const shots = p.belt ?? (key >= 0 ? (this.shotN.get(key) ?? 0) + 1 : p.id);
        if (key >= 0 && p.belt===undefined) this.shotN.set(key, shots);
        // straight rounds end at the body height of the first enemy along their path (aircraft fly well above the ground);
        // rounds fired at aircraft (the sim flies them at z = 1) climb to the first aircraft along their path
        const air = (p.aimUnit !== undefined ? byId?.get(p.aimUnit)?.flying : undefined) ?? airShot(p);
        // Another hit can remove the target between fire control and
        // projectile submission. Preserve the height used by this discharge.
        const line = p.aimUnit!==undefined && p.aimHeight===undefined && !this.bu.has(p.aimUnit) &&
          p.shot!==undefined && this.shotBarrels.has(p.shot) && key>=0
          ? this.bu.get(p.src!)?.fireLines?.[p.mount!] : undefined;
        const fallback = line && line.point.x===p.tx && line.point.z===p.ty ? line.point.y : undefined;
        const order=key<0 ? undefined : this.bu.get(p.src!)?.fireLines?.[p.mount!];
        const fired=p.shot===undefined ? undefined : this.releases?.get(p.shot) ?? order?.release;
        let release=fired && fired.shot===p.shot && fired.target===p.aimUnit ? fired : undefined;
        if(initialAge && joiningRound && !release && p.kind!=='arc' && p.aimUnit!==undefined && pos.progress<1){
          release=this.resumePlate(p,_pin.set(sx,y0,sz0),byId?.get(p.aimUnit));
          resumedDirect=!!release;
        }
        if(burner && release && p.tx!==undefined && p.ty!==undefined){
          // The simulator disperses fuel at the limit of its range.
          // Applying a hull offset to that fan endpoint a second time
          // would send the core and its smoke beside the aimed plate.
          const point=order?.release===release ? order.point : release.plate.point;
          release.dx=point.x-p.tx;
          release.dz=point.z-p.ty;
        }
        const airborneArc = !!(rig?.flying ?? (p.src !== undefined && byId?.get(p.src)?.flying)) && !bomblet && p.kind === 'arc' && st.fam !== 'bomb';
        const groundArc=p.aimUnit!==undefined && ventralGrenade(p.moduleId,airborneArc,byId?.get(p.aimUnit));
        if(airborneArc && p.moduleId==='grenade' && !tip && p.src!==undefined){
          const source=byId?.get(p.src), frame=this.bu.get(p.src)?.rig;
          if(source && frame)y0=this.baseHeight(source,frame);
        }
        const hEnd = groundArc ? floor+.12 : release ? release.height : !byId ? floor+.42
          : p.aimHeight !== undefined ? p.aimHeight + (air ? 0 : floor)
          : p.aimUnit !== undefined ? this.unitHeight(p.aimUnit, byId, fallback ?? floor+.45)
          : air ? this.aimHeightAlong(pos.x, pos.y, pos.angle, byId, p.side, p.z + 0.12, true)
          : p.z > 0.05 ? floor+.42 : this.aimHeightAlong(pos.x,pos.y,pos.angle,byId,p.side,floor+.42,false);
        // Keep a veto for the lifetime of this round. Recreating it next
        // frame at a new bearing would teleport it through the armor.
        if (!initialAge && !resumedStore && rig && (rig.blocked?.(p.mount!) ||
            (p.tx!==undefined && p.ty!==undefined &&
             rig.clearShot?.(p.mount!,_v3b.set(p.tx+(release?.dx??0),hEnd,p.ty+(release?.dz??0)),bi,(p.kind==='arc'||p.kind==='rocket')&&!rig.flying)===false))) {
          (this.withheld??=new Set()).add(p.id);
          continue;
        }
        if (booster && order) order.railRound=p.id;
        // rotary guns: how far the barrels had spun up when this round left them
        const k = st.fam === 'gatling' && p.src !== undefined && p.mount !== undefined ? p.rotary ?? this.spin.get(p.src * 16 + p.mount)?.k ?? 1 : 1;
        const bh = cp?.h ?? floor;
        if (bomblet || (!tip && st.fam === 'bomb')) y0 = pos.z + .12 + lerp(bh,floor,pos.progress);
        if (cell && resumedStore && !tip && pos.progress < 1) {
          const carrier = p.src === undefined ? undefined : byId?.get(p.src);
          y0 = carrier?.flying ? flyHeight(carrier.stats.size, carrier.design.mobility === 'jet') + .4 + (carrier.flightLift ?? 0)
            : floor + .12 + pos.z / (1 - pos.progress);
        }
        if(p.drop)y0=p.drop.height;
        const ca = Math.cos(pos.angle), sa = Math.sin(pos.angle);
        // Ballistic ground artillery follows the tangent of its elevated gun.
        // An underslung air-to-ground launcher fires down, clear of the wing.
        let bz: ProjRec['bz'];
        if (bore && p.kind === 'arc' && !airborneArc && st.fam !== 'bomb' && p.tx !== undefined && p.ty !== undefined) {
          const distance = Math.hypot(p.tx - sx, p.ty - sz0), horizontal = Math.hypot(bore.x, bore.z);
          if (distance > .5 && horizontal > .05) {
            const s = distance / (2 * horizontal);
            bz = { mx:sx, my:y0, mz:sz0, cx:sx+bore.x*s, cy:y0+bore.y*s, cz:sz0+bore.z*s, tx:p.tx, ty:floor+.15, tz:p.ty };
          }
        }
        // A culled shooter still has reliable local dimensions. Only use
        // the live, posed rig for world coordinates and the release axis.
        let fitted = 0, length = st.shellLength;
        if (key >= 0 && st.fam !== 'bomb' && (p.kind === 'shell' || p.kind === 'arc' || p.kind === 'bullet')) {
          const source = rig ?? this.bu.get(p.src!)?.rig;
          const rack = p.moduleId === 'howitzer' ? magazineScale(source,p.mount!) : 0;
          if (rack) {
            fitted = .322 * rack;
            length = 1.353 * rack;
          } else {
            fitted = roundDiameter(source,p.mount!);
            if (fitted) {
              const bar = (st.def?.pellets ?? 1) > 1;
              length = p.kind !== 'arc' ? st.shellLength * fitted / st.rw
                : fitted * (st.fam === 'cluster' ? 4.2 : st.fam === 'mortar' ? 2.7 : st.fam === 'firebomb' ? 2.6 :
                  st.fam === 'grenade' ? 1.96 : st.def?.mount === 'XL' ? 4.4 : bar ? 3.6 : 5);
            }
          }
        }
        const projector = burner || p.kind==='orb';
        if (projector && key>=0) fitted=roundDiameter(rig ?? this.bu.get(p.src!)?.rig,p.mount!);
        if(!fitted && p.kind==='arc' && st.fam!=='bomb'){
          const doom=st.def?.mount==='XL', bar=(st.def?.pellets??1)>1;
          length=bomblet ? .118 : st.fam==='mortar' ? 2.7*Math.max(.09,st.rw*1.45) :
            st.fam==='grenade' ? .196 : st.fam==='firebomb' ? 2.6*Math.max(.13,st.rw*2) :
            st.fam==='cluster' ? 4.2*st.rw*1.35 : st.rw*(doom ? .78*4.4 : bar ? 1.04*3.6 : 1.13*5);
        }
        const diameter = fitted || st.rw;
        const tracer = litRound(st,p.mount,shots);
        rec = {
          diameter, length, fitted: !!fitted,
          y0, lastH: y0, px: sx, py: sz0, bright: p.id % 3 === 0, hEnd, air, st, k, bomblet, bh,
          dx:bore?.x ?? ca, dy:bore?.y ?? 0, dz:bore?.z ?? sa, ex:sx, ey:y0, ez:sz0, born: this.time-ageAtDraw, seed: (p.id * 0.618) % 1 * 6.283,
          altitude:pos.z, airborneArc, tracer, sx, sz:sz0, team: this.teamOf(p.side),
          fx0: pos.x, fz0: pos.y, k0: ageAtDraw ? 0 : Math.min(pos.progress, 1), mod: p.moduleId, side: p.side, kind: p.kind, bz,
        };
        if(release && p.tx!==undefined && p.ty!==undefined){
          // Progress is measured to the simulated intercept. The first
          // surface is reached earlier. Keep the round's launch speed.
          rec.release=release;
          const path=Math.hypot(p.tx-sx,p.ty-sz0);
          const near=Math.hypot(p.tx+release.dx-sx,p.ty+release.dz-sz0);
          rec.arrival=Math.min(1,near/Math.max(.01,path));
          // Penetrators have a body on the first impact frame. Recover
          // the display's missing fraction of a tick across the approach
          // instead of jumping a full step at contact. Keep a short shot
          // clear of the muzzle before borrowing any of its flight.
          if(st.def?.pierce && !ageAtDraw)
            rec.arrival-=Math.min(rec.arrival*.25,Math.max(0,p.progress-rec.k0));
        }
        // Initialize the tail along the actual firing line. A horizontal
        // fallback here used to drive the wake back through elevated hulls.
        if (bz || ((airborneArc || p.kind==='flame' || p.kind==='shell' || p.kind==='orb' || p.kind==='bullet') &&
            p.tx!==undefined && p.ty!==undefined)) {
          const x=(bz?.cx ?? p.tx!) + (release?.dx??0) - rec.sx, y=(bz?.cy ?? hEnd) - y0,
            z=(bz?.cz ?? p.ty!) + (release?.dz??0) - rec.sz;
          const len=Math.hypot(x,y,z);
          if (len>1e-4) { rec.dx=x/len; rec.dy=y/len; rec.dz=z/len; }
        }
        if (!initialAge && tip && (p.kind === 'shell' || (fitted && p.kind === 'arc') || projector)) {
          rec.bore = { mount:p.mount!, tube:bi };
        }
        if (salvoIndex >= 0 && bz) {
          // Derive the second casing's setback from this liner and the
          // actual launch tangent. Both fly on simulation progress, so a
          // replay seek or slow frame cannot stagger the damage events.
          const tangent = 2 * Math.hypot(bz.cx - sx, bz.cy - y0, bz.cz - sz0);
          rec.k0 = salvoIndex & 1 ? Math.min(.25, (length + diameter) / tangent) : 0;
        }
        if (initialAge && ballistic) {
          // A seek can land after the gun has turned or the shooter has
          // gone. Start the sweep and condensation here, not at the new
          // muzzle or all the way back at the old launch coordinates.
          const arc = p.kind === 'arc' && !airborneArc;
          const q = Math.min(pos.progress, 1);
          rec.px = rec.ex = pos.x;
          rec.py = rec.ez = pos.y;
          rec.lastH = rec.ey = lerp(y0, arc ? floor+.12 : hEnd, q) + (arc ? pos.z : 0);
          if (arc) {
            resumedArc=true;
            rec.fx0 = sx; rec.fz0 = sz0; rec.altitude = 0;
            const x = p.tx! - sx, z = p.ty! - sz0;
            const y = floor+.12 - y0 + 4 * (p.arcH ?? 0) * (1 - 2 * q);
            const length = Math.hypot(x, y, z) || 1;
            rec.dx = x / length; rec.dy = y / length; rec.dz = z / length;
          }
        }
        if (burner && key>=0) rec.fuelKey=key;
        seen.set(p.id, rec);
        if (resumedStore || p.drop) {
          rec.k0 = rec.altitude = 0;
          rec.fx0 = p.sx!; rec.fz0 = p.sy!;
          rec.born -= pos.progress * (cell ? p.drop?.time??BOMB_FALL : (p.total ?? 1) / (st.def?.projectileSpeed ?? 15));
        }
        if (cell) {
          rec.drop = new GravityRelease(rack, p.mount!, cell, _v3.set(sx,y0,sz0), bore ?? _v3b.set(ca,0,sa),
            (.08+.07*warheadOf(st.def)) * (cell.size > 1 ? .62 : 1),p.drop);
          if (resumedStore) {
            rec.drop.resume(tip ? rig : undefined, rec.fx0, rec.fz0, pos.progress);
            rec.sx = rec.drop.origin.x; rec.sz = rec.drop.origin.z;
          }
        }
        if (booster) {
          const heavy = st.fam === 'bigMissile';
          const battery = p.moduleId==='missilebattery';
          const staged = battery || p.moduleId==='tactnuke';
          // Keep the size of a fitted missile when the shooter is out of
          // frame. Never use an unposed rack for the launch transform.
          const rack = !rig && key>=0 ? this.bu.get(p.src!)?.rig : undefined;
          const store = rack?.turrets?.[p.mount!]?.store;
          rec.motor = new Booster(rig, p.mount!, bi, _v3.set(sx,y0,sz0), bore ?? _v3b.set(ca,0,sa),
            store ? store.length*rack!.root.scale.x : (heavy ? .6 : .37) + .28 * st.s,
            store ? store.diameter*rack!.root.scale.x : (heavy ? .085 : .045) + .033 * st.s, rec.fx0, rec.fz0);
          if (resumedStore) rec.motor.resume(pos.x, pos.y, pos.progress);
          if (battery) rec.lane=batteryLane(rig ? bi : shots-1,ca,sa);
          const victim=p.aimUnit===undefined ? undefined : byId?.get(p.aimUnit);
          const body=victim && this.posedRig(victim.id);
          if(body && victim?.alive && !victim.cloaked && !body.inFormation &&
             ((body.S>=4 && Math.max(body.L,body.W)*this.cam.k>=56) || victim.shield>0 || victim.auraShield>0) &&
             p.tx!==undefined && p.ty!==undefined &&
             approachGap(victim,p.tx,p.ty)<.12 && (pos.progress<.4 || resumedStore)){
            const origin = resumedStore ? _v3.set(rec.fx0,y0,rec.fz0) : _v3.set(sx,y0,sz0);
            rec.approach=new MotorApproach(p,victim,body,origin,hEnd);
          }
          if (!resumedStore && !this.offscreen(sx, sz0, 3, y0)) {
            const load=st.s*st.plume;
            if (staged) purgeLauncher(this.fx,rec.motor,sx,y0,sz0,load);
            // Closed tubes vent at the lip. Open rails measure from
            // the seeker to the fitted ejector or the rear shoe.
            const shoe = rig?.turrets?.[p.mount!]?.store?.ejector;
            const back = !rec.motor.exposed ? 0 : shoe === undefined ? rec.motor.length * .85 : shoe * rig!.root.scale.x;
            // Adjacent cells in a rocket pod need a clear central lane.
            // Ejector gas escapes around the departing case, as on AA racks.
            const split = p.kind==='rocket' || p.moduleId==='aamissile' || p.moduleId==='sam';
            const kind = heavy ? 'heavy' : split ? 'split' : 'standard';
            this.fx.launch(sx-rec.dx*back, y0-rec.dy*back, sz0-rec.dz*back, rec.dx, rec.dz, rec.motor.diameter, kind, load, rec.dy);
          }
        }
      }
      if (rec.hit) continue; // burst on a hull (drawn by the event that ends it in the sim)
      // homing missiles turn onto their target after launch: keep re-reading its body height along the heading (they
      // dive into the hull at that height, not at its feet: a titan stands several cells tall)
      if (p.kind === 'missile' && byId) rec.hEnd = p.aimUnit !== undefined && byId.get(p.aimUnit)?.alive
        ? this.unitHeight(p.aimUnit, byId) : this.aimHeightAlong(pos.x, pos.y, pos.angle, byId, p.side, rec.hEnd, rec.air);
      const st = rec.st, sz = st.s;
      const kp = Math.min(pos.progress, 1);
      // The tandem round is inside the tube until its own exit plane.
      if (p.moduleId === 'barrage' && kp < rec.k0) continue;
      const age = this.time - rec.born;
      if(p.kind==='flame' && rec.release && p.src!==undefined && p.mount!==undefined &&
          p.tx!==undefined && p.ty!==undefined && age>0 && this.shotBarrels.size){
        // A closing projector can lose its high firing lane between
        // pulses. Redirect only the tail still attached to that nozzle.
        // A free parcel keeps its own trajectory, even after a retarget.
        const source=this.bu.get(p.src), order=source?.fireLines?.[p.mount], next=order?.release;
        if(source?.posed && order && next && next.shot!==undefined && this.shotBarrels.has(next.shot) &&
           next.target===rec.release.target && next.plate!==rec.release.plate && !source.rig.blocked(p.mount)){
          const tip=source.rig.muzzleWorld(p.mount,_v3,0);
          const axis=source.rig.muzzleDir(p.mount,_v3b,0);
          if(tip && axis && axis.x*rec.dx+axis.y*rec.dy+axis.z*rec.dz>.85 &&
             onNozzle(age,(rec.px-tip.x)**2+(rec.lastH-tip.y)**2+(rec.py-tip.z)**2,p.moduleId==='napalm')){
            rec.release={...next,shot:p.shot,dx:order.point.x-p.tx,dz:order.point.z-p.ty};
            rec.px=rec.sx=tip.x; rec.lastH=rec.y0=tip.y; rec.py=rec.sz=tip.z;
            rec.hEnd=next.height;
            const path=Math.hypot(p.tx-tip.x,p.ty-tip.z);
            rec.arrival=Math.min(1,Math.hypot(order.point.x-tip.x,order.point.z-tip.z)/Math.max(.01,path));
          }
        }
      }
      const lofts = !rec.air && (p.kind === 'arc' || p.kind === 'rocket' || p.kind === 'missile');
      // A point-blank piercing round can already be past its target in
      // the first snapshot. Show the firing pose once before continuing.
      const arrival=rec.arrival??1;
      let q = rec.k0 >= arrival ? Number(age > 0) : clamp((kp - rec.k0) / (arrival - rec.k0), 0, 1);
      // Give a tandem pair equal exit speeds. Repay the bore spacing
      // gradually once the rounds fan apart, reaching each original aim
      // point on the original tick. A linear catch-up can clip the leader.
      if (p.moduleId === 'barrage' && rec.bz) q -= rec.k0 * q * (1 - q);
      let X = pos.x, Z = pos.y, H = lerp(rec.y0, rec.hEnd, q);
      if (rec.bomblet) {
        // The carrier may have hit a roof edge several metres away from
        // the simulation centre. Open there and retain the real impacts.
        X=lerp(rec.sx,p.tx ?? pos.x,q);
        Z=lerp(rec.sz,p.ty ?? pos.y,q);
        H = pos.z + .12 + lerp(rec.bh,this.surface?.height(p.tx??X,p.ty??Z)??0,kp);
      } else if (rec.drop) {
        const tx=p.tx??pos.x, tz=p.ty??pos.y, drop=rec.drop;
        if(byId && drop.needsSurface(q))
          drop.surface(q,this.dropPoint(tx,tz,byId,rec.side,false)?.y??this.surface?.height(tx,tz)??0);
        if (resumedStore) {
          // Keep the inherited aircraft velocity in the first visible
          // attitude, including a split dispenser's outward trajectory.
          const separated = drop.separated;
          const before = drop.advance(Math.max(0,q-.001), tx, tz);
          rec.px = before.x; rec.py = before.z; rec.lastH = before.y;
          drop.separated = separated;
        }
        const center=drop.advance(q,tx,tz);
        X = center.x; H = center.y; Z = center.z;
      } else if (rec.motor) {
        const loft = lofts ? pos.z - rec.altitude * (1 - q) : 0;
        const nose = rec.motor.advance(this.posedRig(p.src), pos.x-rec.fx0, H+loft, pos.y-rec.fz0, q, p.lofted);
        if (rec.lane) spreadSalvo(nose,rec.lane,rec.motor.plumeLimit,q);
        if(rec.approach){
          const target=byId?.get(rec.approach.target), rig=target && this.posedRig(target.id);
          if(!target?.alive || target.cloaked || (p.kind==='missile' && p.target===-1))rec.approach=undefined;
          else if(rig){
            rec.approach.advance(rec.motor,p,target,rig,pos.x,pos.y,pos.progress);
            if(!resumedStore && rec.motor.plumeLimit>0 && !rec.hit)
              steerMotor(nose,rec.px,rec.lastH,rec.py,this.motorTravel(st,fdt));
          }
        }
        X = nose.x; H = nose.y; Z = nose.z;
      } else if (p.tx !== undefined && p.ty !== undefined) {
        // Rebase flight at the mesh, including the first snapshot's progress.
        // A piercing shot continues past the aim point without snapping back.
        X = lerp(rec.sx, p.tx+(rec.release?.dx??0), q);
        Z = lerp(rec.sz, p.ty+(rec.release?.dz??0), q);
        if (p.kind === 'arc' && !rec.airborneArc) {
          H = lerp(rec.y0,.12+(this.surface?.height(p.tx,p.ty)??0),q) + pos.z - rec.altitude*(1-q);
        } else if (q >= 1 && (!rec.release || kp>=1)) {
          X = pos.x; Z = pos.y;
        }
      }
      let arc=rec.bz;
      if(byId && p.kind==='arc' && !rec.drop && p.tx!==undefined && p.ty!==undefined){
        // A barrage or a split shell can come down on a different
        // shielded vehicle. Gather the active fields once per frame.
        if(!fields){
          fields=[];
          for(const u of byId.values())if(u.alive && !u.flying && !u.cloaked && (u.shield>0 || u.auraShield>0))
            fields.push(u);
        }
        if(fields.length || rec.arcTime){
          const track=arc??this.unseenArc(rec,p,p.tx,p.ty);
          q=this.shieldApproach(rec,track,fields,q);
          if(rec.arcTime)arc=track;
        }else rec.freePhase=q;
      }
      if (arc) {
        // Ballistic shell on its barrel-aligned parabola.
        X=curveAt(arc.mx,arc.cx,arc.tx,q);
        H=curveAt(arc.my,arc.cy,arc.ty,q);
        Z=curveAt(arc.mz,arc.cz,arc.tz,q);
        if(resumedArc && rec.guard){
          // After a seek the raw sample may be well inside the dome.
          // Start the wake here and face along the retimed tangent.
          rec.px=rec.ex=X; rec.lastH=rec.ey=H; rec.py=rec.ez=Z;
          const dx=lerp(arc.cx-arc.mx,arc.tx-arc.cx,q);
          const dy=lerp(arc.cy-arc.my,arc.ty-arc.cy,q);
          const dz=lerp(arc.cz-arc.mz,arc.tz-arc.cz,q);
          const speed=Math.hypot(dx,dy,dz)||1;
          rec.dx=dx/speed; rec.dy=dy/speed; rec.dz=dz/speed;
        }
      }
      if(resumedDirect){
        // Rebase both the trail and the sweep after converting the
        // simulator's progress to the shorter path to the armor plate.
        rec.px=rec.ex=X; rec.lastH=rec.ey=H; rec.py=rec.ez=Z;
      }
      if (st.def?.pierce) {
        // The hit flash is current while the interpolated body trails by
        // a step. Cross the plate now, then keep the same ray and speed.
        // The raw sim point can be metres sideways from an aimed knee.
        const snapshot=this.curP.get(p.id), plate=snapshot?.crossing;
        // A point-blank penetration has no previous snapshot yet.
        const first=snapshot && !snapshot.burstAge && !this.prevP.has(p.id);
        const sx=first && p.sx!==undefined ? lerp(p.sx,pos.x,this.alpha) : pos.x;
        const sz=first && p.sy!==undefined ? lerp(p.sy,pos.y,this.alpha) : pos.y;
        if (plate || rec.pierced) {
          let step=age>0 ? Math.hypot(sx-rec.fx0,sz-rec.fz0) : 0;
          if (plate) {
            step=Math.max(step,(plate.x-rec.px)*rec.dx+(plate.y-rec.lastH)*rec.dy+(plate.z-rec.py)*rec.dz);
            snapshot.crossing=undefined;
            rec.pierced=true;
            rec.bore=undefined;
          }
          X=rec.px+step*rec.dx; H=rec.lastH+step*rec.dy; Z=rec.py+step*rec.dz;
        }
        rec.fx0=sx; rec.fz0=sz;
      }
      const landing=rec.landing, site=landing?.hit;
      if(landing && site?.plate){
        const rig=this.posedRig(site.unit);
        if(rig && !rig.inFormation){
          const point=site.plate.pose(rig), t=clamp((kp-landing.k)/(1-landing.k),0,1);
          X=lerp(landing.x,point.x,t); H=lerp(landing.y,point.y,t); Z=lerp(landing.z,point.z,t);
        }
      }
      // A high gun can fill the lens while its ground footprint is
      // entirely out of frame. Cull the rebased round at its true height
      // and retain its flight path so re-entry cannot reverse the trail.
      if (this.offscreen(X, Z, 4, H)) {
        rec.px = rec.ex = X; rec.py = rec.ez = Z; rec.lastH = rec.ey = H;
        continue;
      }
      // While the casing intersects the moving lip, constrain its axis
      // to the live bore. Keep its longitudinal inertia through recoil, and
      // carry the last offset into the remaining segment to the aim point.
      let inTube = false, lipDistance = 0;
      if (rec.bore) {
        const {mount,tube} = rec.bore;
        const rig = this.posedRig(p.src);
        const tip = rig?.muzzleWorld(mount, _v3, tube);
        const axis = tip && rig?.muzzleDir(mount, _v3b, tube);
        if (tip && axis && q < 1) {
          const along = (X-tip.x)*axis.x + (H-tip.y)*axis.y + (Z-tip.z)*axis.z;
          if (along < (rec.length + rec.diameter) * .5) {
            const d = Math.max(0,along);
            const x = tip.x + d * axis.x, h = tip.y + d * axis.y, z = tip.z + d * axis.z;
            // Translate the parabola's first two control points by the
            // same vector. Their weights sum to 1-q², the tangent is
            // unchanged and the final point remains on the original target.
            const b = rec.bz, w = b ? 1-q*q : 1-q;
            const ax=(x-X)/w, ay=(h-H)/w, az=(z-Z)/w;
            if (b) {
              b.mx+=ax; b.my+=ay; b.mz+=az;
              b.cx+=ax; b.cy+=ay; b.cz+=az;
            }
            rec.sx+=ax; rec.y0+=ay; rec.sz+=az;
            X=x; H=h; Z=z;
            rec.dx=axis.x; rec.dy=axis.y; rec.dz=axis.z;
            inTube=true;
            lipDistance=d;
          }
        }
        if (!inTube) rec.bore=undefined;
      }
      // rockets and swarm missiles don't fly on rails: a little corkscrew wobble round the true path (none at the ends)
      if (p.kind === 'rocket' || (p.kind === 'missile' && st.def?.id === 'swarm')) {
        const env = Math.sin(Math.PI * q) ** 2 * Math.min(1,(rec.motor?.plumeLimit ?? 0) * 2), ca = Math.cos(pos.angle), sa = Math.sin(pos.angle);
        const w = (p.kind === 'rocket' ? 0.07 : 0.05) * env;
        const ph = age * 19 + rec.seed;
        X += -sa * Math.sin(ph) * w; Z += ca * Math.sin(ph) * w;
        H += Math.cos(ph * 0.83) * w * 0.7;
      }
      if (resumedStore && rec.motor) {
        // Begin the sweep here, with no trail or bogus contact along
        // the intervening path from the launcher's current position.
        rec.px = rec.ex = X; rec.py = rec.ez = Z; rec.lastH = rec.ey = H;
        const dir = rec.motor.heading(p, q, pos.angle, rec.hEnd - rec.y0, lofts);
        rec.dx = dir.x; rec.dy = dir.y; rec.dz = dir.z;
      }
      // The shield is larger than the hull footprint on which the
      // simulator resolves damage. Keep the last exterior sample for
      // the terminal tracer. Recheck every frame in case the field
      // falls to another shot before ours arrives.
      if(p.aimUnit!==undefined && (p.kind==='bullet'||p.kind==='shell'||p.kind==='orb')){
        const target=byId?.get(p.aimUnit);
        if(target?.alive && (target.shield>0 || target.auraShield>0)){
          const dome=this.posedRig(target.id);
          if(dome){
            const reach=flightShieldDistance(dome,rec);
            const traveled=(X-rec.sx)*rec.dx+(H-rec.y0)*rec.dy+(Z-rec.sz)*rec.dz;
            if(traveled+.5*rec.length>=reach){
              // A penetrator is still in flight behind the field. Keep
              // its hidden sample moving if the shield breaks later.
              if(rec.pierced){rec.px=rec.ex=X; rec.lastH=rec.ey=H; rec.py=rec.ez=Z;}
              continue;
            }
          }
        }
      }
      // a round that reaches an enemy hull's hit box stops there: it doesn't fly on through the model (the sim's contact
      // test has already burst it, or will within a tick)
      if (byId && !landing && !rec.guard && age > 0.05 && this.stopsOnHulls(p, rec, kp, pos.z)) {
        // arcing rounds fly a straight ground track to their aim point: extrapolated from where they were first seen
        const f = p.kind === 'arc' && kp - rec.k0 > 0.05 ? (1 - rec.k0) / (kp - rec.k0) : NaN;
        const hit = p.kind === 'arc' ? this.boxHit(rec,X,H,Z,byId,p.tx,p.ty,kp)
          : this.boxHit(rec, X, H, Z, byId, rec.fx0 + (pos.x - rec.fx0) * f, rec.fz0 + (pos.y - rec.fz0) * f);
        if (hit && !rec.landing && hit.unit!==rec.approach?.target) { rec.hit = hit; continue; }
      }
      // A stationary first sample retains the actual firing axis. A moving
      // round points along its rendered 3D path, including steep depression.
      const mx = X - rec.px, my = H - rec.lastH, mz = Z - rec.py;
      const travel = Math.hypot(mx, my, mz);
      if (!inTube && travel > 1e-5) {
        rec.dx = mx / travel; rec.dy = my / travel; rec.dz = mz / travel;
      }
      if (rec.motor) {
        const facing = rec.motor.orient(rec.dx,rec.dy,rec.dz,travel);
        rec.dx = facing.x; rec.dy = facing.y; rec.dz = facing.z;
      }
      if (rec.drop) {
        const facing = rec.drop.orient(q,rec.dx,rec.dy,rec.dz);
        rec.dx = facing.x; rec.dy = facing.y; rec.dz = facing.z;
      }
      const dx = rec.dx, dy = rec.dy, dz = rec.dz;
      const emit = Math.random() < Math.min(1, fdt * 60);
      /** point `b` cells behind the head along the flight direction */
      const bx = (b: number) => X - dx * b, by = (b: number) => H - dy * b, bz = (b: number) => Z - dz * b;
      // streaks never reach back behind the barrel the round left
      const flown = Math.hypot(X - rec.sx, H - rec.y0, Z - rec.sz);
      proj.side=undefined;
      // Leave enough clearance for the soft cap and the screen-space
      // extension of a subpixel tracer. Neither can cross the muzzle.
      const power=st.trace;
      const spread=Math.sqrt(power);
      const baseTrace=(base:number,length:number,w:number,r:number,g:number,b:number)=>{
        const tail=Math.min(flown,base+length*power);
        if(inTube || tail<=base)return;
        proj.round(bx(tail),by(tail),bz(tail),bx(base),by(base),bz(base),w*spread,r,g,b,flown-tail,
          p.kind==='shell' ? shellExposure(power) : 1);
      };
      /** trail puffs laid every `sp` cells along the path since the last frame, from `back` cells behind the head */
      const trailAlong = (back: number, kind: TrailKind, size: number, sp: number) => {
        if (back > flown) return;
        const tx = bx(back), ty = by(back), tz = bz(back);
        const ex = tx - rec.ex, ey = ty - rec.ey, ez = tz - rec.ez, d = Math.hypot(ex, ey, ez);
        if (d > 6) { rec.ex = tx; rec.ey = ty; rec.ez = tz; return; }
        // Keep motor exhaust connected at tactical zoom. If the frame budget
        // caps the samples, spread them across the full travelled segment.
        const motor = kind === 'rocket' || kind === 'incend' || kind === 'missile' || kind === 'bigMissile';
        const pitch = sp / Math.max(motor ? 0.8 : 0.35, lod);
        const limit = kind==='contrail' ? 24 : 10;
        const n = Math.min(limit, Math.floor(d / pitch));
        if (!n) return;
        const step = n === limit ? d / n : pitch;
        const txStep=ex*step/d, tyStep=ey*step/d, tzStep=ez*step/d;
        for (let i = 1; i <= n; i++) {
          // Condensation is uneven along the path. Keep the sampling
          // interval intact, with one wisp jittered inside each span.
          const sample = kind==='contrail' ? i-.5+Math.random()*.5 : i;
          this.fx.trail(rec.ex + sample*txStep, rec.ey + sample*tyStep, rec.ez + sample*tzStep,
            kind,size,step,txStep,tyStep,tzStep);
        }
        rec.ex += txStep*n; rec.ey += tyStep*n; rec.ez += tzStep*n;
      };
      switch (p.kind) {
        case 'bullet':
          this.drawBullet(p,rec,st,rec.diameter,X,H,Z,dx,dy,dz,flown);
          if(st.fam==='sniper')trailAlong(Math.min(.13,flown*.5),'contrail',Math.min(.77,rec.diameter*22)*spread,.084);
          break;
        case 'shell': {
          // Keep the real driving band and casing fixed to the measured
          // liner. Only the base flare and wake scale with shot energy.
          const d=rec.diameter, base=rec.length*.5, pressure=p.moduleId==='concussion';
          const siege=p.moduleId==='siege240';
          const paint=st.fam==='gauss' ? LOOK.gauss : st.fam==='flak' ? LOOK.flak :
            siege ? LOOK.siege : st.fam==='he' && !pressure ? LOOK.he : LOOK.pressure;
          proj.shell('ogive',X,H,Z,dx,dy,dz,rec.length,d,0,paint,1,inTube ? Math.min(1,.5+lipDistance/rec.length) : 1,undefined,rec.seed);
          if(inTube || flown<=base)break;
          if(st.fam==='gauss'){
            baseTrace(base,d*16,d*.42,.18,.53,1.17);
            baseTrace(base,d*5.9,d*.24,.92,1.34,1.72);
            trailAlong(base,'gauss',Math.min(1.32,d*11*spread),.23);
          }else if(st.fam==='flak'){
            if(p.moduleId==='skyfortress'){
              const arm=clamp((q-.62)*4,0,1);
              baseTrace(base,.46+arm*.35,d*.34,1.52+arm,1.05+arm,.43+arm);
              baseTrace(base,.16,d*.45,2.3,1.7,.9);
              trailAlong(base,'contrail',spread,.14);
            }else baseTrace(base,d*4.1,d*.45,1.6,.95,.4);
          }else if(st.fam==='he'){
            const reach=d*(pressure ? 5.6 : 7.4);
            baseTrace(base,reach,d*.23,1.17,.44,.086);
            baseTrace(base,reach*.4,d*.135,2.06,1.21,.42);
            if(!pressure)trailAlong(base,'shell',(.24+sz*.28)*spread,.21);
          }else if(siege){
            baseTrace(base,d*5.15,d*.39,1.09,.32,.047);
            baseTrace(base,d*2.2,d*.19,2.24,1.26,.27);
            trailAlong(base,'contrail',spread,.185);
          }else{
            // AP shot has a short copper-red base tracer, with a
            // tightly confined incandescent core behind the heel.
            baseTrace(base,d*14,d*.61,1.46,.41,.093);
            baseTrace(base,d*5.4,d*.27,2.14,1.06,.32);
          }
          break;
        }
        case 'arc': {
          switch (st.fam) {
            case 'grenade': {
              // Spin-stabilised 40 mm round. The short tracer is in the
              // base. A live fuse does not leak burning sparks in flight.
              const d=rec.fitted ? rec.diameter : .1, len=1.96*d;
              proj.shell('ogive',X,H,Z,dx,dy,dz,len,d,rec.seed+age*12,LOOK.grenade);
              baseTrace(len*.5,3.8*d,.26*d,1.39,.67,.215);
              break;
            }
            case 'firebomb': {
              const d = rec.fitted ? rec.diameter : Math.max(0.13, st.rw * 2), len = d * 2.6;
              proj.shell('bomb',X,H,Z,dx,dy,dz,len,d,age*6+rec.seed,LOOK.fire,1,
                inTube ? Math.min(1,.5+lipDistance/len) : 1,undefined,rec.seed);
              if (inTube || flown<=len*.5) break;
              const fl=1+.18*Math.sin(rec.seed+age*51), t0=len*.5, t1=Math.min(flown,t0+d*3.46*fl*power);
              proj.exhaust(bx(t1),by(t1),bz(t1),bx(t0),by(t0),bz(t0),d*.329*fl*spread,1.67,.39,.056);
              const hot=t0+.25*(t1-t0);
              this.fx.glow(bx(hot),by(hot),bz(hot),Math.min(t1-t0,d*2.37*spread),dt*1.36,RAMPS.ember);
              trailAlong(hot,'firebomb',d*5.1*spread,.158);
              break;
            }
            case 'bomb': { // dropped bomb, nose tipping down as it falls, its fins turning it slowly; stun / EMP bombs crackle
              const drop = rec.drop!;
              if (!drop.separated && !drop.leader) break;
              const d = drop.diameter * (drop.separated ? .43 : 1);
              const len = drop.length * (drop.separated ? .122 : 1);
              const paint = STORE_FINISH[p.moduleId] ?? STORE_FINISH.bombs;
              proj.shell(drop.separated ? 'ogive' : 'gravity', X, H, Z, dx, dy, dz, len, d,
                gravityRoll(q,age,rec.seed,drop.separated),paint,1,1,
                drop.separated ? 0 : vaneDeployment(drop.origin.y-H,d),rec.seed);
              if (drop.opening && drop.leader) {
                this.fx.trail(X, H, Z, 'spark', .58*spread);
                this.fx.trail(X, H, Z, 'contrail', .41*spread);
              }
              break;
            }
            case 'cluster': {
              if (rec.bomblet) {
                // Follow each of the ten real submunitions until contact.
                proj.body(X,H,Z,dx,dy,dz,.118,.071,.26,.24,.19);
                baseTrace(.059,.266,.038,1.9,.77,.18);
                payloadWake(this.fx,rec,X,H,Z,'fuse',spread);
              } else {
                // Only the carrier travels downrange. Peel the case at
                // separation instead of spawning a second set of pellets.
                const d = rec.fitted ? rec.diameter : st.rw * 1.35, len = d * 4.2;
                proj.shell('ogive',X,H,Z,dx,dy,dz,len,d,0,LOOK.cluster);
                const base=len*.5;
                if (inTube || flown<=base) break;
                const split=THREE.MathUtils.smoothstep(kp,.91,1);
                if (split>0) {
                  const px=-Math.sin(pos.angle), pz=Math.cos(pos.angle);
                  for (let side=-1; side<=1; side+=2) {
                    const off=side*d*(.41+split), k=side*split*.85;
                    proj.body(X+px*off,H,Z+pz*off,dx-px*k,dy,dz-pz*k,len*.73,d*.24,.43,.39,.29);
                  }
                }
                baseTrace(base,d*3.1,d*.31,1.48,.86,.29);
                payloadWake(this.fx,rec,bx(base),by(base),bz(base),'cargo',spread);
              }
              break;
            }
            case 'mortar': { // stubby finned bomb lobbed high, turning on its fins; the shock mortar's waist band pulses electric blue
              const shock = !!st.def?.stun;
              const d = rec.fitted ? rec.diameter : Math.max(0.09, st.rw * 1.45), len = d * 2.7;
              proj.shell('bomb', X, H, Z, dx, dy, dz, len, d, age * 8 + rec.seed, shock ? LOOK.shock : LOOK.mortar, 1,
                inTube ? Math.min(1,.5+lipDistance/len) : 1,undefined,rec.seed);
              if (inTube) break;
              // Its charged band rides on the shell. Only a trace of
              // condensation remains in the air before it discharges.
              if (shock) trailAlong(len*.5,'contrail',Math.min(.62,d*5.5)*spread,.13);
              else {
                this.fx.glow(bx(len * 0.5), by(len * 0.5), bz(len * 0.5), (.18 + .1 * sz)*spread, dt * 2.2, RAMPS.exhaust);
                trailAlong(len * 0.5, 'shell', (.55 + sz)*spread, .2);
              }
              break;
            }
            default: { // howitzer / barrage / doomsday: a big painted shell, a glowing base-bleed tracer and a lazy grey streamer
              const doom = st.def?.mount === 'XL', bar = (st.def?.pellets ?? 1) > 1;
              const d = rec.fitted ? rec.diameter : st.rw * (doom ? .78 : bar ? 1.04 : 1.13);
              const len = rec.fitted ? rec.length : d * (doom ? 4.4 : bar ? 3.6 : 5);
              proj.shell('ogive', X, H, Z, dx, dy, dz, len, d, 0, doom ? LOOK.doom : bar ? LOOK.barrage : LOOK.longTom,1,1,undefined,rec.seed);
              if (inTube) break;
              const t0 = len * .5;
              if (flown <= t0) break;
              // Preserve the original Thunderhead magazine and flight.
              if (p.moduleId==='howitzer' && p.src!==undefined && this.bu.get(p.src)?.rig.tpl?.design?.chassis==='longarm') {
                const tail=Math.min(flown,t0+d*3);
                proj.round(bx(tail),by(tail),bz(tail),bx(t0),by(t0),bz(t0),d*.45,1.7,.6,.14);
                trailAlong(t0,'heavyShell',.8+sz,.2);
                break;
              }
              // The leading heel has one calibre of room before the
              // following nose. Keep heat on the base, not in the wake.
              const lead = bar && rec.k0 === 0;
              baseTrace(t0,d*(lead ? .54 : bar ? 2.3 : 3),d*(bar ? .4 : .45),1.7,bar ? .75 : .6,.14);
              if (doom) {
                this.fx.glow(bx(t0),by(t0),bz(t0),d*2.8*spread,dt*2.2,RAMPS.ember);
                payloadWake(this.fx,rec,bx(t0),by(t0),bz(t0),'incendiary',spread);
              } else if (bar) trailAlong(t0,'contrail',Math.min(.57, d * 13) * spread,.18);
              else trailAlong(t0,'shell',(.8+sz)*spread,.2);
              break;
            }
          }
          break;
        }
        case 'rocket': case 'missile': {
          const motor = rec.motor!;
          if (!motor.visible) break;
          const missile = p.kind === 'missile', big = st.fam === 'bigMissile', inc = st.fam === 'incend';
          const nuke = st.def?.id === 'tactnuke';
          const look = this.motorLook(st,missile);
          const L = motor.length, D = motor.diameter, center = .5 * L;
          proj.shell('rocket', bx(center), by(center), bz(center), dx, dy, dz, L, D,
            motor.bank(motor.direction,age,missile), look, 1, motor.visible, motor.deployment);
          if (motor.plumeLimit <= 0) break;
          lightMotor(this.fx,motor,bx(L),by(L),bz(L),age,dt,spread);
          if (nuke || rec.lane) {
            rocketMotor(this.fx,rec,motor,nuke,X,H,Z,q,age,dt,spread);
            break;
          }
          const ignition = Math.min(1, motor.plumeLimit / (D * 1.35));
          const boost = 1 - THREE.MathUtils.smoothstep(q,.08,big ? .82 : .63);
          const flutter = 1 + .092 * Math.sin(age*83+rec.seed) + .065 * Math.sin(age*137);
          const length = Math.min(motor.plumeLimit, (D * 3.4 + L * .26) * (1 + .69 * boost) * flutter * spread);
          const width = D * (.39 + .17 * boost) * flutter * spread;
          const t = L + length;
          const brightness = ignition * (.78 + boost * .53);
          proj.exhaust(bx(t), by(t), bz(t), bx(L), by(L), bz(L), width, brightness,
            brightness * (inc ? .31 : .67), brightness * (missile ? .39 : .13));
          const hot = L + Math.min(D * .63, length * .48);
          this.fx.glow(bx(hot), by(hot), bz(hot), D * (1.65 + boost) * ignition*spread, dt * 1.55, inc ? RAMPS.ember : RAMPS.exhaust);
          // Smoke starts at the moving nozzle, never at the weapon mount.
          const back = L + Math.min(D * 1.18, length * .65);
          if (!motor.lit) {
            rec.ex = bx(back); rec.ey = by(back); rec.ez = bz(back);
            motor.lit = true;
          }
          trailAlong(back, missile ? big ? 'bigMissile' : 'missile' : inc ? 'incend' : 'rocket',
            Math.min(.44 + warheadOf(st.def) * .68, D * (big ? 13 : 15)) * (1 + .18 * boost)*spread, big ? .13 : .079);
          break;
        }
        case 'flame': {
          const key = rec.fuelKey ?? -p.id-1;
          const target = p.aimUnit!==undefined ? byId?.get(p.aimUnit) : undefined;
          const dome = target?.alive && (target.shield>0 || target.auraShield>0) ? this.posedRig(target.id) : undefined;
          const stop = dome ? flightShieldDistance(dome,rec) : Infinity;
          const close = stop===Infinity && (p.aimHeight!==undefined || (target?.stats?.size??0)>=4) && this.fedPlate(key,target);
          // A settled jet can span half a second of packets. Let the
          // leading parcel follow the same valve while it still feeds
          // this plate. Unconnected droplets retain their own velocity.
          const source = age<(close ? .56 : .178) && key>=0 ? this.posedRig(p.src) : undefined;
          const tip = source?.muzzleWorld(p.mount!,_v3,0);
          // A short stream can have just one parcel left on screen.
          // Keep its core on the active nozzle, even at zero travel.
          const nozzle=close && source?.muzzleDir(p.mount!,_v3b,0);
          if (nozzle && tip && close && !source?.blocked(p.mount!) &&
              (close.x-tip.x)*nozzle.x+(close.y-tip.y)*nozzle.y+(close.z-tip.z)*nozzle.z>.97*tip.distanceTo(close)) {
            fuelFlight(this.fx,key,age,flown,rec.diameter,
              tip.x+nozzle.x*flown,tip.y+nozzle.y*flown,tip.z+nozzle.z*flown,
              nozzle.x,nozzle.y,nozzle.z,emit,tip,p.moduleId,stop,spread);
          } else fuelFlight(this.fx,key,age,flown,rec.diameter,X,H,Z,dx,dy,dz,emit,tip,p.moduleId,stop,spread);
          break;
        }
        case 'orb': {
          if (p.moduleId==='siegeplasma') {
            plasmaFlight(this.fx,X,H,Z,dx,dy,dz,flown,rec.diameter,rec.seed,age,emit,spread);
            break;
          }
          if (p.moduleId==='plasmaorb') {
            boltFlight(this.fx,X,H,Z,dx,dy,dz,flown,rec.diameter,rec.seed,age,spread);
            break;
          }
          pulseFlight(this.fx,X,H,Z,dx,dy,dz,flown,rec.diameter,rec.seed,age,spread);
          break;
        }
        default: break;
      }
      // lofted rounds cast a soft shadow on the ground under them: it reads the arc's height from above
      if (lofts && pos.z > 0.25 && !rec.bomblet) this.fx.shadow(X, Z, (p.kind === 'arc' ? 0.28 : 0.22) + 0.15 * sz, 0.32 / (1 + 0.35 * pos.z), fdt);
      rec.lastH = H; rec.px = X; rec.py = Z;
    }
    if(this.closing?.size)this.drawClosingMotors(alive);
    if(this.lastFlights?.length){
      for(const flight of this.lastFlights)this.finishFlight(flight);
      this.lastFlights.length=0;
    }
    proj.end();
    for (const id of seen.keys()) if (!alive.has(id)) seen.delete(id);
    if (this.withheld) for (const id of this.withheld) if (!alive.has(id)) this.withheld.delete(id);
    if (this.clusterPts.length && this.time - this.clusterPts[0].t > 0.6) this.clusterPts = this.clusterPts.filter((c) => this.time - c.t <= 0.6);
  }

  private _lastFrameDt = 1 / 60;
  private frameDt(): number { return this._lastFrameDt; }

  /* ---------------------------------------------------------------------------------------------- wrecks */

  // Perspective can put an entire battlefield behind a single close hull.
  // Use the same screen-space detail cut for fallen and moving vehicles.
  private farRank(rig: Rig, x: number, h: number, z: number, deploying = false): boolean | 'formation' | 'miniature' | undefined {
    // A fixed preset applies before the first upload. Automatic quality
    // is measured in render(), one frame after the rigs are submitted.
    const level = typeof this.quality === 'number' ? this.quality : this.level;
    const depth = -this.v3.set(x, h, z).applyMatrix4(this.camera.matrixWorldInverse).z;
    const projected = this.cssH / (2 * Math.tan(FOV * Math.PI / 360) * Math.max(.1, depth));
    rig.screenScale = depth > .1 ? projected : 0;
    if (rig.tpl.unit.root.name === 'foundry') {
      const span = projected * Math.max(rig.L, rig.W, rig.height);
      // Keep a rotor or wing in the finer batch longer than a ground hull.
      const density = level >= 2 ? 1 : Math.max(1, this.dprNow || 1);
      // Hysteresis prevents walking or camera shake from toggling the mesh.
      const cutoff = rig.flying ? (level === 3 ? 17 : 14 / density) : level >= 2 ? (rig.S >= 3 ? 30 : 36) : 24;
      rig.inFormation = span < cutoff * (rig.inFormation ? 1.1 : 1);
      // Promote small units by nine display pixels even in a foreshortened
      // view. Preserve the shadowless preset's wider batching threshold.
      const limit = level === 3 ? 14 : 9 / density;
      if (span < limit && (level === 3 || rig.S <= 2)) {
        const nominal = this.cam.k * (Math.max(rig.L, rig.W) + .5 * rig.height);
        rig.inMiniature = Math.max(span, nominal) < (rig.inMiniature ? limit : limit - 1.25 / density);
      } else rig.inMiniature = false;
      if (rig.inMiniature) return 'miniature';
      if (rig.inFormation) return 'formation';
    }
    // A titan can occupy 130 pixels even when a scout is a dozen pixels
    // wide. Preserve its mechanical detail at tactical zoom.
    // Avoid full receiver assemblies in the rear ranks when recovering
    // from a stall. Hero subjects still cross to the near rig on approach.
    if (level >= 2 && rig.tpl.unit.root.name === 'foundry') {
      const span = projected * Math.max(rig.L,rig.W);
      if (level === 2) return span < 106;
      // A barrel or shoulder can cross the bottom edge long before its
      // vehicle enters frame. Spend the hero budget on the visible rank.
      const margin = .14 * span;
      const outside = Math.abs(this.v3.x * projected) > .5 * this.cssW + margin
        || Math.abs(this.v3.y * projected) > .5 * this.cssH + margin;
      return span < 134 || (outside && span < 295);
    }
    // A 0.7-cell scout at 43 px/cell only covers 30 pixels. Keep its
    // animated field mesh until individual links and feed parts resolve.
    // Separate thresholds keep a bobbing camera from swapping every frame.
    // Deployment has no combat effects to budget for. Retain the near
    // assembly when inspecting a small chassis, even in a mixed squad.
    if (deploying && projected >= LOD_NEAR_K) return false;
    if (rig.S <= 2 && rig.tpl.unit.root.name === 'foundry' && rig.tpl.design.chassis !== 'longarm') {
      const extent = Math.max(rig.L, rig.W, rig.height);
      const threshold = Math.max(43, (rig.S === 1 ? 56 : 78) / extent);
      rig.inDetail = projected >= threshold * (rig.inDetail ? 1 : 1.1);
      if (!rig.inDetail) return true;
    }
    if(rig.S>=4 && level<2 && rig.tpl.unit.root.name==='foundry')
      return projected*Math.max(rig.L,rig.W)<88;
    return projected < (rig.S <= 2 ? 43 : 32) ? true : undefined;
  }

  private syncWrecks(dt: number): void {
    this.wreckHardware.reset();
    if (this.wreckLife_ !== Infinity && this.wrecks.length) {
      // endless battles (tug of war): a wreck sinks into the ground over its last seconds, then goes
      const now = this.rt * DT;
      this.wrecks = this.wrecks.filter((w) => {
        const left = this.wreckLife_ - (now - w.born);
        if (left > WRECK_SINK) return true;
        if (left <= 0) {
          if (w.rig) {
            this.opticalBodies?.delete(w.rig);
            this.layer.release(w.rig);
          }
          w.smoke = w.fire = 0;
          return false;
        }
        if (w.rig) {
          const r = w.rig;
          w.y0 ??= r.root.position.y;
          r.root.position.y = w.y0 - (1 - left / WRECK_SINK) * (r.height + 0.3);
          r.frozen = false; r.update(0); r.frozen = true;
        }
        w.smoke = w.fire = 0;
        return true;
      });
    }
    for (const w of this.wrecks) {
      const d = w.damage;
      if (w.rig && d) {
        const falling=d.collapse, before=d.age;
        updateWreck(w.rig,d,dt);
        if(falling)w.deck=w.charge ? Math.max(.1,w.charge.pose(w.rig).y) : wreckDeck(w.rig);
        if(d.landAt && before<d.landAt && d.age>=d.landAt) {
          this.shake.add(w.x,w.z,w.S*.74);
          if (!this.offscreen(w.x,w.z,w.rig.radius+2)) {
            if(w.S>=4 && this.cam.k>12)pressureKick(this.bu.values(),this.time,w.x,w.z,w.S*1.52,w.S*245);
            if(d.supports)for(const {knee} of d.supports)this.fx.dustPuff(knee.x,knee.z,w.S*.31,'landing');
          }
        }
      }
      if (w.fire > 0) w.fire -= dt;
      if (w.smoke > 0) w.smoke -= dt;
      if (this.offscreen(w.x, w.z, (w.rig?.radius ?? w.S) + 3)) continue;
      if (w.rig) {
        if (d && w.y0 === undefined && this.cam.k * w.rig.W >= 24) this.wreckHardware.add(d);
        this.layer.submit(w.rig, 'wreck', this.farRank(w.rig, w.x, w.deck, w.z));
      }
      const x = w.charge?.point.x ?? d?.x ?? w.x, z = w.charge?.point.z ?? d?.z ?? w.z;
      const resolution = clamp((this.cam.k * w.S - 15) / 28, 0, 1);
      if (w.smoke > 0) {
        // thin columns out of two or three holes / hatches (seeded per wreck): black and oily while fresh, thinning to
        // a grey wisp as it burns out
        const k = w.smoke / Math.max(1, w.smoke0), n = k < .32 || d?.kind === 'kinetic' ? 1 : w.lv === 0 ? 2 : 3;
        const ca = Math.cos(w.ang), sa = Math.sin(w.ang);
        for (let i = 0; i < n; i++) {
          const r1 = (w.seed * 7.31 + i * 0.618) % 1, r2 = (w.seed * 3.17 + i * 0.382) % 1;
          const source = i === 0 ? 1.4 + resolution * 4.5 : .8;
          if (Math.random() > dt * (0.9 + 0.35 * w.S) * (0.4 + 0.6 * k) * source * this.fx.lod) continue;
          const lx = (r1 - 0.5) * w.hx * 1.3, lz = (r2 - 0.5) * w.hz * 1.3;
          this.fx.wisp(i ? w.x + lx * ca - lz * sa : x, w.deck + 0.05, i ? w.z + lx * sa + lz * ca : z, k > 0.55 && d?.kind !== 'energy' ? 'black' : k > 0.25 ? 'oil' : 'steam', (0.4 + 0.6 * k) * (0.6 + 0.2 * Math.min(4, w.S)));
        }
      }
      // Let nearby burning wrecks cast light on passing vehicles through
      // the existing two-slot pool. Fireballs retain priority over embers.
      if (w.fire > 0 && this.cam.k >= 14 && this.flashScale > 0) {
        const flicker = .84 + .1 * Math.sin(this.time*13+w.seed*39) + .06 * Math.sin(this.time*27+w.x);
        this.fx.fireLight(x, w.deck, z, w.S, flicker * Math.min(1,w.fire) * this.flashScale);
      }
      if (w.fire > 0) {
        const rate = Math.min(24, 3 + w.hx * w.hz * 6 + resolution * 14);
        const radius = d?.radius ?? Math.min(w.hx, w.hz);
        const fuel = Math.min(1, w.fire * .92) * (d?.kind === 'energy' ? .73 : 1);
        const size = Math.min(.86, radius + resolution * .21) * (.53 + .47 * fuel);
        // Preserve a continuous base through low frame rates. Bound
        // catch-up work on a hitch and taper the source as fuel runs out.
        for (let count = Math.min(2, dt * rate * this.fx.lod * fuel); count > 0; count--) {
          if (Math.random() < count) this.fx.burning(x, w.deck, z, Math.min(w.hx, size), Math.min(w.hz, size));
        }
      }
    }
    this.wreckHardware.end();
  }

  /* ----------------------------------------------------------------------------------------- falling aircraft */

  /** An aircraft killed short of being blown to bits: a burst at its altitude, then it keeps its momentum and falls
   *  burning (jets glide on, nose dropping and rolling over; helicopters lose lift and spin down), trailing fire and
   *  black smoke, and blows up again where it hits the ground, leaving a wreck. */
  private startFall(e: Extract<BattleEvent, { t: 'death' }>, v: UView, du: SimUnit | undefined, breach?:UView['breach']): void {
    const rig = v.rig, fx = this.fx, lv = e.wreck;
    const p = rig.root.position;
    const heli = du ? du.design.mobility !== 'jet' : true;
    const paint = du ? this.paintOf(du.side) : undefined;
    // A kill can precede the aircraft's turn to move. Carry the last
    // measured velocity then, otherwise use its final partial flight.
    const c = this.curU.get(e.unit) ?? e, pr = this.prevU.get(e.unit);
    let vx = v.airVX ?? 0, vz = v.airVZ ?? 0;
    if (pr && this.curTick > this.prevTick && (c.x!==pr.x || c.y!==pr.y) && Math.hypot(c.x-pr.x,c.y-pr.y)<=3) {
      const k = this.tickRate / (this.curTick - this.prevTick);
      vx = (c.x - pr.x) * k; vz = (c.y - pr.y) * k;
    }
    const ang = du?.angle ?? -rig.root.rotation.y;
    const sp = Math.hypot(vx, vz);
    if (!heli && sp < 3) { vx = Math.cos(ang) * 4.5; vz = Math.sin(ang) * 4.5; }
    if (heli) { vx *= 0.6; vz *= 0.6; }
    // the hit that killed it: a burst at altitude (bigger the more it broke up)
    const y = p.y + rig.midY;
    if (lv === 0) {
      if (breach) fx.warheadHit(breach.point.x,breach.point.y,breach.point.z,vx,vz,breach.charge,'plasma',true);
      else fx.warheadHit(p.x, y, p.z, vx, vz, 0.35 + rig.S * 0.15, 'he', true);
    } else fx.explosion(p.x, p.z, 0.45 + rig.S * (lv === 2 ? 0.45 : 0.3), 'fire', y - 0.1, true, lv === 2 ? 1 : 0.7, paint, true);
    if (lv === 2) fx.scatter(p.x, p.z, y, Math.round(4 + rig.S * 2), rig.radius * 1.6 + 0.4, 0.12 + rig.S * 0.06, 0, paint);
    // Camera cuts, particle budgets and skipped frames must not decide
    // which side a destroyed aircraft rolls onto or where it lands.
    const spin=makeRng(mixSeed(e.unit,mixSeed(Math.round(e.x*64),Math.round(e.y*64))));
    const R0 = (a: number, b: number) => a + spin() * (b - a);
    const vy=clamp(v.airVY??0,-3,1.4)+R0(-.31,-.08);
    // The hole rolls with the wing. If an area hit left no direct
    // contact, continue an existing engine leak or find its deck seam.
    const engine=v.dmg?.find(d=>d.engine);
    let leak=v.fatalPlate;
    if (!leak && breach) {
      leak=new ArmorSocket();
      leak.near(rig,breach.point);
    }
    if (!leak) {
      leak=engine?.socket ?? new ArmorSocket();
      if(!engine?.socket)leak.seam(rig,engine??{x:-.31*rig.L,y:.56*rig.height,z:0,mount:-1,engine:true});
    }
    rig.root.rotation.order = 'YXZ';
    this.fallers.push({
      leak, previousLeak:leak.pose(rig).clone(),
      rig, x: p.x, y: p.y, z: p.z, vx, vy, vz,
      shell:new AirframeContact(rig), yaw: -rig.root.rotation.y, pitch: 0, roll: 0,
      wy: heli ? R0(2.5, 4) * (spin() < 0.5 ? -1 : 1) : R0(-0.4, 0.4),
      wp: heli ? R0(-0.3, 0.3) : -R0(0.5, 0.9), wr: heli ? R0(-0.6, 0.6) : R0(1.4, 3.2) * (spin() < 0.5 ? -1 : 1),
      heli, S: rig.S, lv, kind: e.kind, t: 0, g: fieldGravity, fire: lv === 0 ? 0.6 : 1, paint,
    });
  }

  private syncFallers(dt: number): void {
    if (!this.fallers.length) return;
    const fx = this.fx;
    for (let i = this.fallers.length - 1; i >= 0; i--) {
      const f = this.fallers[i], rig = f.rig;
      f.t += dt;
      // Midpoint wing lift through the stall. A vertical or inverted wing
      // no longer holds the jet up. Integrate drag over the full interval.
      const wing=Math.cos(f.pitch+f.wp*dt*.5)*Math.cos(f.roll+f.wr*dt*.5);
      const lift=f.heli ? 0 : Math.max(0,wing)*Math.max(0,1-(f.t-.5*dt)*.5)*.45;
      const dv=f.g*(1-lift)*dt, drag=f.heli ? .8 : .25;
      const loss=-Math.expm1(-drag*dt);
      f.x+=f.vx*loss/drag; f.z+=f.vz*loss/drag;
      f.vx*=1-loss; f.vz*=1-loss;
      f.y+=(f.vy-.5*dv)*dt; f.vy-=dv;
      // The tail drive fails and the helicopter yaws into the fall.
      // Bound the spin even after losing a high-altitude crossing.
      const spinUp=f.heli ? Math.min(dt,Math.max(0,1.3-f.t+dt)) : 0;
      const increase=Math.expm1(.9*spinUp);
      f.yaw+=f.wy*(increase/.9+(dt-spinUp)*(1+increase));
      f.wy*=1+increase;
      f.roll+=f.wr*dt;
      f.pitch = Math.max(-1.1, f.pitch + f.wp * dt);
      f.fire = Math.min(1, f.fire + dt * 0.8);
      rig.root.position.set(f.x, f.y, f.z);
      rig.root.rotation.set(f.roll, -f.yaw, f.pitch);
      if (rig.tpl.fanStep) rig.driveDucts(this.time, dt, f.t);
      rig.locomote(0, false, this.time, dt);
      if (rig.plateLight) rig.plateLight.code=0;
      rig.tr=.42; rig.tg=.36; rig.tb=.33;
      rig.update(dt);
      // A rolled wing or the nose reaches the surface before the centre
      // of the fuselage. Trace both between frames, even at low frame rates.
      const visible=!this.offscreen(f.x,f.z,rig.radius+4,f.y+rig.midY);
      const shell=f.shell;
      shell.sweep(this.surface);
      if(visible)for(const [id,v] of this.bu){
        if(v.posed && !v.rig.flying && !this.battle?.units[id]?.cloaked)shell.intercept(v.rig);
      }
      if(shell.fraction<=1){
        this.fallers.splice(i,1);
        this.crash(f,visible);
        continue;
      }
      if(!visible){ f.previousLeak=undefined; continue; }
      const outlet=f.leak?.pose(rig) ?? _v3.set(f.x,f.y+rig.midY,f.z);
      const last=(f.previousLeak??=outlet.clone());
      const heat=.78+.21*Math.sin(f.t*24)*Math.sin(f.t*9.4);
      if(f.leak && !rig.cut) (rig.plateLight??=new PlateLight()).set(outlet,'engine',Math.min(.63,.33*rig.W),heat*.75*fx.hdr);
      this.layer.submit(rig, 'normal');
      // Lay fuel at regular times along the swept outlet. Rounding up
      // each frame made the same plane lay 144 puffs/s on a 144 Hz panel.
      const span=dt*50*fx.lod;
      const due=(f.trailPhase??0)+span;
      const n=Math.max(0,Math.ceil(due-1e-8));
      f.trailPhase=due-n;
      for(let k=0;k<n;k++){
        const u=(due-k)/span;
        fx.crashTrail(lerp(outlet.x,last.x,u),lerp(outlet.y,last.y,u),lerp(outlet.z,last.z,u),
          Math.min(2.5,f.S),f.fire*heat,f.vx,f.vy,f.vz);
      }
      last.copy(outlet);
    }
  }

  private crash(f:Faller, visible:boolean) {
    const {at,armor}=f.shell, {x,y,z}=at;
    const r=.55+f.S*.45, fx=this.fx;
    if(visible){
      fx.explosion(x,z,r,'fire',y,true,1,f.paint,!!armor,undefined,false);
      this.shake.add(x,z,.7+f.S*.4);
      if(!armor){
        fx.dirtGeyser(x,z,.5+f.S*.3);
        fx.shockwave(x,z,.4+f.S*.25);
      }
    }
    // A broken airframe cannot settle inside the moving hull it struck.
    // Shed the shattered panels at altitude. No second damage event.
    if(armor){
      fx.scatter(x,z,y,5+3*f.S,r*1.5,.12+.08*f.S,.55,f.paint);
      armor.rock(Math.atan2(-f.vz,-f.vx)+armor.root.rotation.y,.13*Math.min(1,f.S/armor.S));
      this.layer.release(f.rig);
      return;
    }
    // Retain the short slide of a jet along its flight path.
    const sp=Math.hypot(f.vx,f.vz);
    const slide=!f.heli && sp>.5 ? .4/sp : 0;
    fx.scorchMark(x,z,.5+f.S*.35);
    this.toWreck(-1,f.rig,f.x+f.vx*slide,f.z+f.vz*slide,f.yaw,f.lv>=2 ? 2 : 1,
      'explosive',false,f.heli ? 0 : -.22);
    // Wreck submission ran earlier in this frame. Carry the silhouette
    // through first contact so it never vanishes between the two pools.
    if(visible){
      const w=this.wrecks.at(-1)!;
      updateWreck(f.rig,w.damage!,0);
      this.layer.submit(f.rig,'wreck',this.farRank(f.rig,f.x,w.deck,f.z));
    }
  }

  /* ------------------------------------------------------------------------------------------------ events */

  private baseHeight(u:SimUnit, rig:Rig, x=u.x, z=u.y) {
    if(!u.flying)return u.leap*1.8*rig.S + (this.surface?.height(x,z) ?? 0);
    return flyHeight(rig.S,rig.jet)+.4+Math.sin(this.time*2.1+u.id)*.05+this.flightLiftAt(u);
  }

  private flightLiftAt(u:SimUnit) {
    const lift=u.flightLift??0;
    // Use the same snap as the horizontal pose on a seek or fast-forward.
    const prev=this.prevU.get(u.id);
    return prev && (prev.x-u.x)**2+(prev.y-u.y)**2<=9 ? lerp(prev.flightLift??0,lift,this.alpha) : lift;
  }

  /** Simulation lane offsets follow the receiver down a grade. A
   * passing aircraft keeps its altitude, irrespective of terrain. */
  private laneY(h:number|undefined, target?:SimUnit) {
    if (h===undefined || !target || target.flying || !this.surface) return h;
    const p=this.drawnAt(target);
    return h+this.surface.height(p.x,p.y);
  }

  private unitHeight(unit: number, byId: Map<number, SimUnit>, fallback = 0.45): number {
    const v = this.bu.get(unit), su = byId.get(unit);
    if (!v || !su) return fallback;
    const rig = v.rig;
    const p=this.surface && !su.flying ? this.drawnAt(su) : undefined;
    return this.baseHeight(su,rig,p?.x,p?.y) + aimHeight(rig);
  }

  /** A drawn unit's rough hit box for rounds (cached per frame): a rotated rectangle inside both its solid parts (80%)
   *  and the sim's footprint box (hullK x footprint), from the ground (aircraft: 15% up the airframe) to 85% of its
   *  height. Where it is drawn this frame (interpolated), like the model. */
  private hullBox(u: SimUnit): HullBox | null {
    let b = this.boxes.get(u.id);
    if (b !== undefined) return b;
    const v = this.bu.get(u.id);
    b = null;
    if (v) {
      const rig = v.rig, c = this.curU.get(u.id), pr = this.prevU.get(u.id) ?? c;
      let x = u.x, y = u.y, ang = u.angle;
      if (c && pr) {
        const a = this.alpha;
        if (Math.hypot(c.x - pr.x, c.y - pr.y) > 3) { x = c.x; y = c.y; } else { x = lerp(pr.x, c.x, a); y = lerp(pr.y, c.y, a); }
        ang = lerpAngle(pr.angle, c.angle, a);
      }
      const [x0, x1, y0, y1, z0, z1] = rig.hull;
      const base = this.baseHeight(u,rig,x,y);
      const lo = u.flying ? y0 : Math.max(0, y0), h = Math.max(0.3, y1 - lo);
      b = {
        x, z: y, ca: Math.cos(ang), sa: Math.sin(ang),
        cx: clamp((x0 + x1) / 2, -0.1 * rig.L, 0.1 * rig.L), cz: clamp((z0 + z1) / 2, -0.1 * rig.W, 0.1 * rig.W),
        hx: Math.max(0.15, Math.min(0.4 * (x1 - x0), 0.45 * rig.L)), hz: Math.max(0.15, Math.min(0.4 * (z1 - z0), 0.45 * rig.W)),
        y0: base + lo + (u.flying ? 0.15 * h : 0), y1: base + lo + 0.85 * h,
      };
    }
    this.boxes.set(u.id, b);
    return b;
  }

  /** which drawn rounds stop at an enemy hull they fly into, by the sim's contact rules: missiles, shells and orbs at
   *  any (not piercing ones), rockets once down low enough to touch (ROCKET_OVERFLY), arcing shells on descent.
   *  Gravity releases descend to an individually sampled surface at the actual burst time. */
  private stopsOnHulls(p: SimProjectile, rec: ProjRec, k: number, z: number): boolean {
    if (rec.drop || !HULL_KINDS.has(p.kind) || rec.st.def?.pierce) return false;
    if (p.kind === 'rocket') return z <= ROCKET_OVERFLY && k > 0.3;
    // Fragments first climb away from the plate that split the carrier.
    // Don't snap one back onto it before it starts descending.
    if (p.kind === 'arc') return k > 0.5;
    return true;
  }

  /** Reconstruct the same quadratic when the shooter was off screen.
   * Starting at k0 removes the first part of the flight, so the
   * remaining height over its chord scales with (1-k0)². */
  private unseenArc(rec:ProjRec,p:SimProjectile,tx:number,tz:number):ArcPath{
    const ty=rec.airborneArc ? rec.hEnd : .12+(this.surface?.height(tx,tz)??0);
    const rise=rec.airborneArc ? 0 : 2*(p.arcH??0)*(1-rec.k0)**2;
    return {mx:rec.sx,my:rec.y0,mz:rec.sz,tx,ty,tz,
      cx:(rec.sx+tx)*.5,cy:(rec.y0+ty)*.5+rise,cz:(rec.sz+tz)*.5};
  }

  private shieldApproach(rec:ProjRec,b:ArcPath,fields:SimUnit[],q:number){
    let hit:Intercept|undefined;
    for(const u of fields){
      if(u.side===rec.side)continue;
      const rig=this.posedRig(u.id);
      if(!rig)continue;
      const at=arcShield(u.id,rig,b,rec.length);
      if(at && (!hit || at.q<hit.q))hit=at;
    }
    if(!hit && !rec.arcTime)return rec.freePhase=q;
    const start=rec.freePhase??0;
    const clock=rec.arcTime??={q:start,phase:start,start,from:start};
    if(hit){
      if(!rec.guard){clock.start=clock.q;clock.from=clock.phase;}
      rec.landing=undefined;
      const source=lerp(clock.from,1,clamp((q-clock.start)/Math.max(.00001,1-clock.start),0,1));
      clock.phase=Math.max(clock.phase,approachPhase(source,clock.from,hit.center));
    }else{
      // A moving field can leave the impact point or collapse between
      // shots. Continue from the last exterior sample without a teleport.
      clock.phase=lerp(clock.phase,1,clamp((q-clock.q)/Math.max(.00001,1-clock.q),0,1));
    }
    rec.guard=hit;
    clock.q=q;
    return clock.phase;
  }

  private indexArrivals(events:readonly BattleEvent[],byId:Map<number,SimUnit>){
    // A blast is queued before its matching hit. Index the release first
    // so even a one-tick strike has the correct approach and tube.
    let storeLoss=false, shields:Map<number,number[]>|undefined;
    for(const e of events)if(e.t==='hit'){
      if(e.round && !this.projRec.has(e.round.id))
        (this.incoming??=new Map()).set(e.round.id,e.round);
      if(e.shieldHit && e.splashRound!==undefined){
        const drop=this.projRec.get(e.splashRound)?.drop;
        if(drop)(drop.intercepted??=[]).push(e.unit);
        else{
          const ids=shields?.get(e.splashRound);
          if(ids)ids.push(e.unit);
          else (shields??=new Map()).set(e.splashRound,[e.unit]);
        }
      }
    }else if(e.t==='death' && MODULE_BY_ID.get(e.moduleId)?.category==='bomb')storeLoss=true;
    // All cells arrive on the same tick. Resolve their individual
    // columns before a lethal one can retire the victim's live rig.
    if(storeLoss || shields)for(const e of events){
      if(e.t!=='explode'||e.splashRound===undefined)continue;
      const targets=shields?.get(e.splashRound);
      const hit=MODULE_BY_ID.get(e.moduleId)?.category==='bomb' ? this.landedStore(e,byId,targets)
        : targets && this.interceptedArc(e.splashRound,e.x,e.y,targets);
      if(hit)(this.detonations??=new Map()).set(e.splashRound,hit);
    }
  }

  /** Shield points can be zero already when the round that used the
   * last of them is shown. Trust the hit events for this exact casing. */
  private interceptedArc(id:number,tx:number,tz:number,targets:number[]){
    const rec=this.projRec.get(id);
    if(rec?.guard && targets.includes(rec.guard.unit))return rec.guard;
    // Seek on impact, or a new field on the last interval. Use the
    // final segment when available and a vertical column otherwise.
    const ty=rec?.airborneArc ? rec.hEnd : .12+(this.surface?.height(tx,tz)??0);
    const mx=rec?.px??tx,my=rec?.lastH??ty+40,mz=rec?.py??tz;
    const path={mx,my,mz,tx,ty,tz,cx:(mx+tx)*.5,cy:(my+ty)*.5,cz:(mz+tz)*.5};
    let best:Intercept|undefined;
    for(const unit of targets){
      const rig=this.posedRig(unit);
      if(!rig)continue;
      const at=arcShield(unit,rig,path,0);
      if(at && (!best || at.q<best.q))best=at;
    }
    return best;
  }

  private landedStore(e:Extract<BattleEvent,{t:'explode'}>,byId:Map<number,SimUnit>,intercepted?:number[]){
    const rec=e.splashRound===undefined ? undefined : this.projRec.get(e.splashRound);
    const hit=this.dropPoint(e.x,e.y,byId,rec?.side,true,rec?.drop?.intercepted??intercepted);
    if(hit && rec?.drop){
      const speed=Math.hypot(rec.dx,rec.dz);
      if(speed>.001){hit.nx=rec.dx/speed;hit.nz=rec.dz/speed;}
    }
    return hit;
  }

  private dropPoint(x:number,z:number,byId:Map<number,SimUnit>,side:Side|undefined,landed:boolean,intercepted?:number[]):Impact|null {
    let best:Impact|null=null;
    for(const u of byId.values()){
      if(u.side===side || u.flying || u.cloaked || (!landed && !u.alive))continue;
      const rig=this.posedRig(u.id);
      // Trajectory and roof contact agree even on a formation mesh.
      if(!rig)continue;
      const c=rig.root.position, reach=Math.max(rig.W,rig.L)+.5;
      if(Math.abs(c.x-x)>reach || Math.abs(c.z-z)>reach)continue;
      const hit=dropSurface(rig,x,z,u.shield>0 || u.auraShield>0 || !!intercepted?.includes(u.id));
      if(!hit || hit.height<=(best?.y??0))continue;
      const d=Math.hypot(c.x-x,c.z-z)||1;
      best={x,y:hit.height,z,unit:u.id,top:true,nx:(c.x-x)/d,nz:(c.z-z)/d,
        shield:hit.mesh<0 ? true : undefined,
        plate:landed ? dropSocket(rig,hit.mesh,x,hit.height,z) : undefined};
    }
    return best;
  }

  /** Test only the segment actually traversed. A round between a walker's
   * feet must land on the ground, even if its splash damages both legs. */
  private arcPlate(rig:Rig,unit:number,rec:ProjRec,x:number,y:number,z:number):Impact|null {
    const from=_v3.set(rec.px,rec.lastH,rec.py), to=_v3b.set(x,y,z);
    const mesh=surfaceStop(rig.tpl.solids,rig,from,to,false);
    if(mesh<0)return null;
    const plate=new ArmorSocket();
    plate.attach(rig,{mesh,point:to});
    const dx=x-from.x, dz=z-from.z, flat=Math.hypot(dx,dz);
    return {unit,plate,x:to.x,y:to.y,z:to.z,nx:dx/(flat||1),nz:dz/(flat||1),top:from.y-y>flat};
  }

  /** The enemy hull hit box (of the round's layer) the drawn round's last step (from where it was drawn last frame to
   *  X, H, Z) went into, and where. Arcing rounds only count the hull they land on (the sim bursts them at the aim
   *  point, estimated from their straight ground track). */
  private boxHit(rec: ProjRec, X: number, H: number, Z: number, byId: Map<number, SimUnit>, lx = NaN, lz = NaN, k=1): Impact | null {
    const px = rec.px, py = rec.lastH, pz = rec.py, dx = X - px, dy = H - py, dz = Z - pz;
    let best: Impact | null = null, bt = Infinity;
    const candidates=this.aimCandidates(X,Z,byId,true);
    if(!candidates)return null;
    for (const u of candidates) {
      if (!u.alive || u.side === rec.side || u.flying !== rec.air) continue;
      const v = this.bu.get(u.id);
      if (!v) continue;
      const reach=contactReach(v.rig);
      if ((u.x - X) ** 2 + (u.y - Z) ** 2 > reach * reach) continue;
      const b = this.hullBox(u);
      if (!b || (!Number.isNaN(lx) && !inBox(b, lx, lz, 0.5))) continue;
      if(rec.kind === 'arc' && v.rig.S >= 4 && !v.rig.inFormation){
        // Sample the last span once, just before the casing reaches the
        // hull. Let it travel all the way to the surface on the hit tick.
        if(!v.posed || u.cloaked || !Number.isFinite(lx) || !inBox(b,X,Z,1.5))continue;
        const hit=this.arcPlate(v.rig,u.id,rec,lx,rec.airborneArc?rec.hEnd:.12+(this.surface?.height(lx,lz)??0),lz);
        rec.landing={x:X,y:H,z:Z,k:Math.min(.9999,k),hit};
        return hit;
      }
      if (!rayBox(b, px, py, pz, dx, dy, dz) || RB.t1 < 0 || RB.t0 > 1) continue;
      const t = Math.max(0, RB.t0), ex = px + dx * t, ez = pz + dz * t;
      // square hulls are a circle to the sim (hullK x size): a round clipping a box corner flies on past
      const sr = v.rig.L === v.rig.W ? 0.5 * v.rig.L : Infinity;
      if (t < bt && (ex - b.x) ** 2 + (ez - b.z) ** 2 <= sr * sr) {
        bt = t;
        const gl = Math.hypot(dx, dz) || 1;
        best = { x: ex, y: py + dy * t, z: ez, nx: dx / gl, nz: dz / gl, unit: u.id, top: RB.ax === 1 && dy < 0 };
      }
    }
    return best;
  }

  /** Where an air burst the sim set off at (x, y) is drawn: beside the aircraft it caught (the nearest flyer within its
   *  reach), at that hull's altitude and pulled in onto its drawn (interpolated) position, so the burst visibly hits the
   *  airframe; with no flyer near (a shell that ran out its flight), at the height its drawn round had climbed to. */
  private airBurstAt(x: number, y: number, R: number, moduleId: string, byId: Map<number, SimUnit>): { x: number; y: number; z: number } {
    let best: SimUnit | null = null, bd = Infinity;
    for (const u of byId.values()) {
      const v = u.flying ? this.bu.get(u.id) : undefined;
      if (!v) continue;
      const d = Math.hypot(u.x - x, u.y - y) - v.rig.radius;
      if (d < R + 1.2 && d < bd) { bd = d; best = u; }
    }
    if (best) {
      const v = this.bu.get(best.id)!, c = this.drawnAt(best);
      let ox = x - best.x, oz = y - best.y;
      if (moduleId==='skyfortress') {
        const box=this.hullBox(best)!;
        const k=flakStandoff(v.rig.hull,box.ca,box.sa,ox,oz,R);
        return {x:c.x+ox*k,y:this.unitHeight(best.id,byId),z:c.y+oz*k};
      }
      const d = Math.hypot(ox, oz), lim = v.rig.radius * 0.75 + 0.2;
      if (d > lim) { ox *= lim / d; oz *= lim / d; }
      return { x: c.x + ox, y: this.unitHeight(best.id, byId) - 0.15 + (Math.random() - 0.5) * 0.3, z: c.y + oz };
    }
    let h = flyHeight(1.5) + 0.4, bd2 = 3.5 * 3.5;
    for (const [id, r] of this.projRec) {
      if (r.mod !== moduleId || this.curP.has(id)) continue;
      const d = (r.px - x) ** 2 + (r.py - y) ** 2;
      if (d < bd2) { bd2 = d; h = Math.max(0.8, r.lastH); }
    }
    return { x, y: h, z: y };
  }

  /** An explosion comes before its damage events. Find the actual visible
   * contact once, while the previous pose and flight are both available.
   * A rocket can be several metres above the simulator's ground footprint. */
  private directImpact(id:number, unit:number, shield:boolean, x:number, z:number,
    moduleId:string, byId:Map<number,SimUnit>, hit?:Incoming):Impact|null {
    const pending=this.detonations?.get(id);
    if(pending?.unit===unit)return pending;
    const rec=this.projRec.get(id), u=byId.get(unit), rig=this.posedRig(unit);
    if(!u || !rig)return shield ? null : this.impactFor(x,z,moduleId,byId,unit,id);
    const round=hit??this.incoming?.get(id);
    const release=rec?.release ?? this.releases?.get(round?.shot??id);
    const c=rig.root.position;
    const angle=round?.angle ?? Math.atan2(u.y-z,u.x-x);
    let nx=rec?.dx??Math.cos(angle), nz=rec?.dz??Math.sin(angle);
    let plate=release?.target===unit ? release.plate : undefined;
    if(rec?.approach?.target===unit){
      const p=rec.approach.contact(rig,shield);
      return {unit,x:p.x,y:p.y,z:p.z,nx,nz,top:rec.dy<-.65,
        plate:shield ? undefined : rec.approach.socket};
    }
    if(shield){
      if(rec){
        const d=flightShieldDistance(rig,rec);
        if(d<Infinity)return {unit,x:rec.sx+rec.dx*d,y:rec.y0+rec.dy*d,z:rec.sz+rec.dz*d,nx,nz,top:false};
      }
      const from=rec ? _v3.set(rec.sx,rec.y0,rec.sz) : release?.tip ??
        (round?.mount!==undefined ? this.posedRig(round.src)?.muzzleWorld(round.mount,_v3,
          this.shotBarrels.get(round.shot??id)??0) : undefined);
      if(from){
        // Never pull the flare back through a gun already inside the
        // field. The hull is still protected, so do not return a socket.
        const armor=plate??exposedPlate(rig,from);
        if(armor){
          const p=clipShield(rig,c,from,_v3b.copy(armor.pose(rig)));
          return {unit,x:p.x,y:p.y,z:p.z,nx,nz,top:false};
        }
      }
      const y=this.unitHeight(unit,byId), r=shieldSection(rig,y-c.y)/(Math.hypot(nx,nz)||1);
      return {unit,x:c.x-nx*r,y,z:c.z-nz*r,nx,nz,top:false};
    }
    const fuel=round?.mount!==undefined && styleOf(moduleId).fam==='flame';
    if(fuel && round.aimUnit===unit){
      // Follow the projecting gun's actual lane as limbs cross. An
      // earlier burst must not pull a retargeted gun back to its victim.
      const source=this.bu.get(round.src), gun=byId.get(round.src)?.mounts[round.mount!];
      if(source && gun?.target===unit)
        plate=this.nearPlate(source,round.mount!,u,source.posed,gun.aimHeight,false,byId.get(round.src))??plate;
    }
    if(plate && rec && !fuel && rec.kind!=='flame')plate=arrivingPlate(rig,plate,rec);
    let top=false;
    if(!plate){
      const box=this.impactFor(x,z,moduleId,byId,unit,id);
      const span=Math.max(rig.L,rig.W);
      if(rig.inFormation || span*this.cam.k<56 || u.cloaked || (rig.S<4 && this.hitBudget<=0))return box;
      // An intercepted shot, a missile or a fixed gun has no bearing
      // lock. Extend the incoming trajectory through the coarse box.
      const px=box?.x??(x+c.x-u.x), pz=box?.z??(z+c.z-u.y);
      const py=box?.y??rec?.lastH??this.unitHeight(unit,byId);
      top=box?.top??false;
      const len=Math.hypot(nx,nz)||1;
      nx/=len; nz/=len;
      plate=new ArmorSocket();
      // A short shot has no previous flight vector. Sight a single
      // round from its own muzzle to its actual dispersed aim point.
      // The horizontal fallback can skip a low blade or sloping deck.
      let from:THREE.Vector3|null|undefined, aim:THREE.Vector3|undefined;
      if(!rec && rig.S<4 && round?.mount!==undefined && round.aimUnit===unit){
        const tube=this.shotBarrels.get(round.shot??id), def=MODULE_BY_ID.get(moduleId);
        if(tube!==undefined && !def?.pellets && (def?.projectile==='bullet'||def?.projectile==='shell')){
          const source=this.bu.get(round.src);
          aim=source?.fireLines?.[round.mount]?.point;
          if(aim && source?.posed)from=source.rig.muzzleWorld(round.mount,_v3,tube);
        }
      }
      if (from && aim) plate.ray(rig,from,aim,span);
      else plate.impact(rig,px,py,pz,nx,nz,box?.slope??(rec ? rec.dy/len : 0));
    }
    const p=plate.pose(rig);
    return {unit,plate,x:p.x,y:p.y,z:p.z,nx,nz,top,
      fuelKey:fuel ? round.src*16+round.mount! : rec?.fuelKey};
  }

  /** Where a shell / rocket / missile / orb that the sim burst at (x, y) struck a hull, on that hull's hit box: where its
   *  drawn flight (the round's record, gone from the sim this tick) enters the box, else the burst point brought onto the
   *  box. null: no such round, or it burst on open ground. `unit`: the unit a 'hit' event names (only that hull, and
   *  only with the round's record). The answer is kept on the record, so a round's 'explode' and 'hit' agree. */
  private impactFor(x: number, y: number, moduleId: string, byId: Map<number, SimUnit>, unit = -1, roundId?: number): Impact | null {
    const def = MODULE_BY_ID.get(moduleId);
    const kind = def?.projectile as SimProjectile['kind'] | undefined;
    if (!kind || (!HULL_KINDS.has(kind) && kind!=='flame' && !(kind==='bullet' && roundId!==undefined))) return null;
    // Splash can ignite neighbours. Only a direct hit can consume the
    // stream, and simultaneous jets must each keep their own endpoint.
    if (unit >= 0 && def?.burn && roundId === undefined) return null;
    const hv = unit >= 0 ? this.bu.get(unit) : undefined;
    const lim = 3.5 + (hv ? Math.max(hv.rig.L, hv.rig.W) * 0.5 : 0);
    let rec = roundId === undefined ? undefined : this.projRec.get(roundId), bd = lim * lim;
    if (roundId === undefined) for (const [id, r] of this.projRec) {
      if (r.mod !== moduleId || this.curP.has(id)) continue;
      const qx = r.hit ? r.hit.x : r.px, qz = r.hit ? r.hit.z : r.py;
      const d = (qx - x) ** 2 + (qz - y) ** 2;
      if (d < bd) { bd = d; rec = r; }
    }
    if (rec && rec.imp !== undefined) {
      if (unit < 0 || rec.imp?.unit === unit) return rec.imp;
      if (roundId === undefined) return null;
    }
    if (!rec && unit >= 0) return null;
    // A neighbouring hull may now be closer to the simulated splash
    // centre. Keep the first plate the casing actually approached.
    const contact=rec?.landing?.hit;
    if(rec && contact?.plate && (unit<0 || unit===contact.unit)){
      const rig=this.posedRig(contact.unit), owner=byId.get(contact.unit);
      if(rig && !rig.inFormation && owner && !owner.cloaked){
        const p=contact.plate.pose(rig);
        return rec.imp={...contact,x:p.x,y:p.y,z:p.z};
      }
    }
    // the struck hull: the burst point (sim) on its box (drawn a moment behind), a little padded
    let su: SimUnit | null = null, sb: HullBox | null = null, sd = Infinity;
    const air = rec ? rec.air : false;
    for (const u of unit >= 0 ? [byId.get(unit)!] : byId.values()) {
      const uv = u && this.bu.get(u.id);
      if (!u || !uv || (rec && u.side === rec.side) || (unit < 0 && u.flying !== air)) continue;
      const reach = Math.max(uv.rig.L, uv.rig.W) + 1;
      if ((u.x - x) ** 2 + (u.y - y) ** 2 > reach * reach) continue;
      const b = this.hullBox(u);
      if (!b) continue;
      const qx = x + b.x - u.x, qz = y + b.z - u.y;
      if (!inBox(b, qx, qz, unit >= 0 ? 0.8 : 0.35)) continue;
      const d = (qx - b.x) ** 2 + (qz - b.z) ** 2;
      if (d < sd) { sd = d; su = u; sb = b; }
    }
    let imp: Impact | null = null;
    if (su && sb) {
      const b = sb;
      const v=kind==='arc' ? this.bu.get(su.id) : undefined;
      if (v && v.rig.S>=4 && !v.rig.inFormation) {
        // The simulator retires the last interval. Check that short span
        // for a point-blank hit or a foot that has just stepped into it.
        if(rec && v.posed && !su.cloaked)
          imp=this.arcPlate(v.rig,su.id,rec,x,rec.airborneArc?rec.hEnd:.12+(this.surface?.height(x,y)??0),y);
      } else if (rec?.hit && rec.hit.unit === su.id) imp = rec.hit;
      else if (rec && rayBox(b, rec.px, rec.lastH, rec.py, rec.dx, rec.dy, rec.dz) && RB.t0 > -6 && RB.t0 < 6) {
        // on along the drawn flight from where the round was last drawn (or back along it, if it was drawn inside)
        const gl = Math.hypot(rec.dx, rec.dz) || 1;
        imp = { x: rec.px + rec.dx * RB.t0, y: rec.lastH + rec.dy * RB.t0, z: rec.py + rec.dz * RB.t0, nx: rec.dx / gl, nz: rec.dz / gl, unit: su.id, top: RB.ax === 1 && rec.dy < 0 };
      } else {
        // no drawn flight to follow: the burst point brought onto the box -- the roof for rounds coming down, else its
        // side at the round's height (or 60% up)
        const top = kind === 'arc' && (!rec || rec.dy < -0.3);
        const ox = x - su.x, oz = y - su.y; // the burst point relative to the hull (sim), applied to the drawn box
        const lx = clamp(ox * b.ca + oz * b.sa - b.cx, -b.hx * 0.9, b.hx * 0.9) + b.cx, lz = clamp(-ox * b.sa + oz * b.ca - b.cz, -b.hz * 0.9, b.hz * 0.9) + b.cz;
        const gx = lx * b.ca - lz * b.sa, gz = lx * b.sa + lz * b.ca, gl = Math.hypot(gx, gz) || 1;
        const hy = top ? b.y1 : clamp(rec ? rec.lastH : b.y0 + 0.6 * (b.y1 - b.y0), b.y0 + 0.25 * (b.y1 - b.y0), b.y1);
        imp = { x: b.x + gx, y: hy, z: b.z + gz, nx: rec ? rec.dx : -gx / gl, nz: rec ? rec.dz : -gz / gl, unit: su.id, top };
      }
    }
    if (imp && rec) {
      if (rec.fuelKey!==undefined) imp.fuelKey=rec.fuelKey;
      imp.slope=rec.dy / (Math.hypot(rec.dx,rec.dz) || 1);
    }
    if (rec) rec.imp = imp;
    return imp;
  }

  /** body height of the first enemy (of a shooter on `side`) whose hull lies across a ray from (x, y) at `ang`; only
   *  units of the round's own layer (the sim's air rounds only hit aircraft, ground rounds only ground units) */
  private aimHeightAlong(x: number, y: number, ang: number, byId: Map<number, SimUnit>, side: Side, fallback: number, air: boolean): number {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    let best = Infinity, id = -1;
    for (const u of byId.values()) {
      if (!u.alive || u.side === side || u.flying !== air) continue;
      const rx = u.x - x, ry = u.y - y, t = rx * dx + ry * dy;
      if (t <= 0 || t >= best) continue;
      const v = this.bu.get(u.id);
      if (Math.abs(rx * dy - ry * dx) < 0.5 + (v ? v.rig.radius : 0.5)) { best = t; id = u.id; }
    }
    if (id < 0 && air) {
      // a round aimed at aircraft with none right on its line (it leads a moving flyer): it still climbs to the
      // altitude of the flyer nearest its line ahead, not along the ground
      let bl = Infinity;
      for (const u of byId.values()) {
        if (!u.alive || u.side === side || !u.flying) continue;
        const rx = u.x - x, ry = u.y - y, t = rx * dx + ry * dy, lat = Math.abs(rx * dy - ry * dx);
        if (t > 0 && lat < bl && lat < 0.6 * t + 3) { bl = lat; id = u.id; }
      }
    }
    return id >= 0 ? this.unitHeight(id, byId, fallback) : fallback;
  }

  /** Rails inspect the aim footprint. Flying rounds check the larger
   * sweep of the interpolated hull. Build each grid once per tick on
   * demand and preserve roster order for simultaneous hits. */
  private aimCandidates(x:number,y:number,byId:Map<number,SimUnit>,flight=false){
    if(byId.size<32)return byId.values();
    const name=flight ? 'shotCells' : 'aimCells';
    const grid=this[name]??={tick:-1,count:0,cells:new Map<number,SimUnit[]>()};
    const cells=grid.cells, size=8;
    if(grid.tick!==this.curTick || grid.count!==byId.size){
      grid.tick=this.curTick;
      grid.count=byId.size;
      for(const list of cells.values())list.length=0;
      for(const u of byId.values()){
        if(!u.alive)continue;
        const rig=this.bu.get(u.id)?.rig;
        if(flight && !rig)continue;
        const r=flight && rig ? contactReach(rig) : 1+(rig?.radius??1);
        const right=Math.floor((u.x+r)/size), bottom=Math.floor((u.y+r)/size);
        for(let j=Math.floor((u.y-r)/size);j<=bottom;j++){
          for(let i=Math.floor((u.x-r)/size);i<=right;i++){
            const key=j*256+i;
            let list=cells.get(key);
            if(!list)cells.set(key,list=[]);
            list.push(u);
          }
        }
      }
    }
    return cells.get(Math.floor(y/size)*256+Math.floor(x/size));
  }

  // A penetrating round keeps the simulation's horizontal bearing. Sight
  // through the trunk of a tall walker. A deck-height sightline passes
  // cleanly between its legs, especially at the edge of nominal range.
  private railElevation(shooter:UView|undefined,slot:number|undefined,id:number|undefined,
    x:number,z:number,byId:Map<number,SimUnit>,side:Side|undefined,ceiling?:number){
    const unit=id===undefined ? undefined : byId.get(id);
    const victim=unit && this.bu.get(unit.id)?.rig;
    const drive=slot===undefined ? undefined : shooter?.rig.turrets?.[slot];
    if(unit && victim && unit.design.mobility==='titanlegs' && drive){
      const at=this.drawnAt(unit);
      const pivot=_pin.setFromMatrixPosition(drive.pitch.matrixWorld);
      const range=Math.hypot(x-pivot.x,z-pivot.z);
      const distance=Math.max(.2,Math.hypot(at.x-pivot.x,at.y-pivot.z));
      const center=this.laneY(ceiling,unit)??this.baseHeight(unit,victim,at.x,at.y)+victim.height*.64;
      return pivot.y+(center-pivot.y)*range/distance;
    }
    return this.laneY(ceiling,unit)??this.aimHeightAt(x,z,byId,side);
  }

  /** body height of the enemy (of a shooter on `side`) unit nearest to a ground point, for beam / bolt end points */
  private aimHeightAt(x: number, y: number, byId: Map<number, SimUnit>, side: Side | undefined, fallback = GUN_H): number {
    fallback+=this.surface?.height(x,y)??0;
    const candidates=this.aimCandidates(x,y,byId);
    if(!candidates)return fallback;
    let best = Infinity, id = -1;
    for (const u of candidates) {
      if (!u.alive || u.side === side) continue;
      const d = (u.x-x)**2+(u.y-y)**2;
      if(d>=best)continue;
      const r=1+(this.bu.get(u.id)?.rig.radius??1);
      if(d<r*r){best=d; id=u.id;}
    }
    return id >= 0 ? this.unitHeight(id, byId, fallback) : fallback;
  }

  /** A shot from (x1, y1) that the sim ends on a unit's centre (x2, y2): where it is drawn to end (that unit's shield
   *  bubble or hull side facing the shooter). Remembers the origin for the 'hit' that follows. */
  private shotEnd(x1: number, y1: number, x2: number, y2: number, byId: Map<number, SimUnit>, target?: number, repair=false, intercepted=false, moduleId=''): { x: number; y: number; target?: number } {
    // A piercing rail has a range endpoint, even if a unit crosses that
    // exact point. Attaching it to a passing knee can wrench the plasma
    // lance sideways and truncate the line for a single discharge.
    if(target===undefined && MODULE_BY_ID.get(moduleId)?.projectile==='rail')return {x:x2,y:y2};
    // A fast-moving target can cross its old position between queued
    // ticks. Only untracked contacts need a search.
    let best = 0.3 * 0.3, t = target===undefined ? undefined : byId.get(target);
    if(target===undefined) for (const u of byId.values()) { const d = (u.x - x2) ** 2 + (u.y - y2) ** 2; if (d < best) { best = d; t = u; } }
    const v = t && this.bu.get(t.id);
    if (!t || !v) return { x: x2, y: y2 };
    if (!repair) this.shotFrom.set(t.id, { x: x1, y: y1, moduleId });
    // the model is drawn interpolated (a tick behind the sim): end on it, not where the sim already has it
    const c = this.drawnAt(t);
    const d = Math.hypot(x1 - c.x, y1 - c.y);
    const r = intercepted ? shieldSection(v.rig,aimHeight(v.rig)) :
      repair && v.rig.S>=4 ? Math.min(v.rig.L,v.rig.W)*.42 : contactRadius(t, v.rig);
    if (d <= r) return { ...c, target: t.id };
    return { x: c.x + ((x1 - c.x) / d) * r, y: c.y + ((y1 - c.y) / d) * r, target: t.id };
  }

  /** Track one armor contact for a beam or an electrical discharge. */
  private armorContact(end:{x:number;y:number;target?:number},byId:Map<number,SimUnit>,moduleId:string,feed?:number,terminal?:ArmorSocket,intercepted=false,focus=0,ceiling?:number,energy?:number):ArcContact|undefined {
    const target=end.target;
    const victim = target !== undefined ? byId.get(target) : undefined;
    if (victim && target !== undefined) {
      const center = this.drawnAt(victim);
      const offsetX = end.x-center.x, offsetZ = end.y-center.y;
      const view=this.bu.get(target)!;
      const offsetY = ceiling??aimHeight(view.rig);
      const shock=victim.paraSpot?.moduleId===moduleId;
      const jam=victim.disarmSpot?.moduleId===moduleId;
      const spot=shock ? victim.paraSpot : jam ? victim.disarmSpot :
        victim.slowSpot?.moduleId===moduleId ? victim.slowSpot : undefined;
      const weapon=MODULE_BY_ID.get(moduleId);
      const def=view.rig.S>=4 || terminal || (view.posed && surveyPlate(view.rig,this.cam.k,true)) ? weapon : undefined;
      const healing=!!weapon?.heal;
      const onArmor=!weapon?.heal && !intercepted;
      if(onArmor)view.opticalAt=this.time;
      let linked=false;
      let remnant:ArmorSocket|undefined;
      const point = new THREE.Vector3();
      let depth=0, sampled=-1;
      return (from,collapse=false) => {
        if(!victim.alive && onArmor && this.opticalBodies?.get(view.rig)===target) {
          // Take a private copy. The shooter's next acquisition may reuse
          // its plate lock while this contact is still cooling on the wreck.
          const body=view.rig;
          if(!remnant) {
            remnant=new ArmorSocket();
            if(terminal) {
              terminal.pose(body);
              remnant.attach(body,terminal);
            } else {
              const pos=body.root.position;
              point.set(pos.x+offsetX,pos.y+offsetY,pos.z+offsetZ);
              const far=body.inFormation || Math.max(body.L,body.W)*this.cam.k<16;
              remnant.ray(body,from,point,far ? 0 : Math.min(body.L,body.W)*.58);
            }
          }
          return point.copy(remnant.pose(body));
        }
        const rig = this.posedRig(target);
        if (!rig) {
          // The contact can leave the frame while the ray is still
          // visible. Never use the stale transform of a culled rig.
          if (!victim.alive || !this.bu.has(target)) return null;
          const c=this.drawnAt(victim);
          return point.set(c.x+offsetX,this.laneY(ceiling,victim)??this.unitHeight(target,byId),c.y+offsetZ);
        }
        const pos = rig.root.position;
        point.set(pos.x+offsetX,pos.y+offsetY,pos.z+offsetZ);
        // Resolve detailed armor on a simulation tick. Interpolate
        // along the current bore on intermediate display frames.
        // Shields and distant vehicles retain the analytic contact.
        const span = Math.min(rig.L,rig.W);
        const distant=!terminal && !surveyPlate(rig,this.cam.k,true);
        if (!healing && (intercepted || victim.shield>0 || victim.auraShield>0)) {
          if(!distant && !terminal)terminal=exposedPlate(rig,from,ceiling);
          if(terminal)point.copy(terminal.pose(rig));
          return clipShield(rig,pos,from,point);
        }
        // Each ray needs its own endpoint, even when only one of several
        // beams feeds the residual effect. A clear line through the legs
        // uses the closest plate instead of terminating in empty air.
        if((healing || !distant) && !victim.cloaked){
          const first=!linked;
          if(!linked){
            linked=true;
            if(!terminal && !distant && !healing)terminal=exposedPlate(rig,from,ceiling);
            if(!terminal){
              terminal=new ArmorSocket();
              terminal.ray(rig,from,point,distant ? 0 : span*.58);
            }
            terminal.pose(rig);
            if(healing && view.repairPending && !view.repair)view.repair=terminal;
            if(spot){
              const patch=shock ? (view.shock??=new StatusPatch()) : jam ? (view.jam??=new StatusPatch()) :
                (view.frost??=new StatusPatch());
              patch.link(rig,spot,terminal,feed);
            }
          }
          point.copy(terminal!.pose(rig));
          // The pilot illuminates the plate. Only the arriving pressure
          // front can put a crater in it.
          if(def && rig.S>=3 && !distant && victim.alive && (def.pctHp ? collapse : first)){
            const etched=def.shred && victim.stats.armor>0;
            const radius=etched
              ? Math.min(.46,.135*rig.S,.074+.054*Math.sqrt(energy??def.damage??0))
              : opticalScar(def,victim.maxHp,focus,energy);
            if(radius){
              if(def.ramp)rig.cut=undefined;
              const damage=view.damage??=new HullDamage();
              damage.strike(rig,terminal!,this.rt*DT,radius,etched?'etch':true);
              rig.scars=damage.marks;
            }
          }
          return point;
        }
        if(distant)return point;
        if (sampled!==this.curTick) {
          sampled=this.curTick;
          depth=beamSurface(rig.tpl.solids,rig,from,point,span*.58);
        }
        const length=from.distanceTo(point);
        return length>.01 ? point.lerp(from,Math.min(.999,-depth/length)) : point;
      };
    }
  }

  /** where a live unit is drawn this frame (the same interpolation poseUnit uses) */
  private drawnAt(u: SimUnit): { x: number; y: number } {
    const c = this.curU.get(u.id), pr = this.prevU.get(u.id) ?? c;
    if (!c || !pr || Math.hypot(c.x - pr.x, c.y - pr.y) > 3) return { x: u.x, y: u.y };
    return { x: lerp(pr.x, c.x, this.alpha), y: lerp(pr.y, c.y, this.alpha) };
  }

  /** a unit's rig, only if its transforms are current (muzzle positions of culled rigs are stale or at the origin) */
  private posedRig(id: number | undefined): Rig | undefined {
    const v = id === undefined ? undefined : this.bu.get(id);
    return v?.posed ? v.rig : undefined;
  }

  // A rail event lists its victims in range order between the trigger
  // and the beam. Resolve them after motion, on the same line that is
  // about to be rendered. Never let a second volley inherit this list.
  private crossArmor(hits:RailHit[],st:WStyle,from:THREE.Vector3,to:THREE.Vector3) {
    const axis=to.clone().sub(from).normalize(), fx=this.fx;
    const stock=st.def ? styleOf(st.def.id) : st;
    const plasma=st.fam==='plasma', size=contactPower(stock.s,stock.blast);
    const flat=Math.hypot(axis.x,axis.z)||1;
    const dx=axis.x/flat, dz=axis.z/flat;
    for(const e of hits){
      const v=this.bu.get(e.unit);
      // Death precedes the beam in the event stream. An intact body
      // keeps its last pose until the first fall update after this pass.
      const rig=v?.posed ? v.rig :
        e.finalBody && this.opticalBodies?.get(e.finalBody)===e.unit ? e.finalBody : undefined;
      if(!rig)continue;
      const pixels=Math.max(rig.L,rig.W)*this.cam.k;
      const cut=railCrossing(rig,from,to,e.shieldHit,pixels);
      if(!cut)continue;
      const {entry:p,front,exit,back}=cut;
      // A preceding hull may have been destroyed or out of shot. Use
      // this hit's incoming energy, never the index in the visible list.
      const energy=e.energy??st.energy;
      if(e.shieldHit){
        this.opticalInterception(e.unit,p.x,p.y,p.z,poweredStyle(e.moduleId,energy));
        continue;
      }
      const scale=penetrationScale(energy,stock.energy)*(cut.graze?.46:1);
      if(front && e.wreck)e.wreck.puncture=front;
      if(v && !plasma && e.damage>0)strikeHull(v,this.time,dx,dz,energy*(cut.graze?.46:1));
      const k=size*scale;
      if(v && front && !rig.inFormation && (rig.S>=4 || pixels>=56)){
        v.impact={socket:front,time:this.time,radius:Math.min(1.45,.32+.57*size)*scale,ion:plasma};
        if(e.damage>0 && rig.S>=4){
          const d=v.damage??=new HullDamage(), r=Math.min(.62,.085+.225*size)*scale;
          if(back)d.strike(rig,back,this.rt*DT,r*.68,plasma);
          d.strike(rig,front,this.rt*DT,r,plasma);
          rig.scars=d.marks;
        }
      }
      if(this.hitBudget<=0 || this.offscreen(p.x,p.z,2,p.y))continue;
      this.hitBudget--;
      if(plasma){
        fx.plasmaPierce(p,axis,k);
        if(exit)fx.plasmaPierce(exit,axis,k,true);
      }else{
        fx.apHit(p.x,p.y,p.z,dx,dz,k,RAMPS.gauss);
        if(exit && pixels>62)spall(fx,exit.x,exit.y,exit.z,dx,dz,st.def?.id==='massdriver',scale);
      }
    }
  }

  /** Resolve a point-defense flash while the preceding frame's casings
   * are still available. A nearby aircraft or hull cannot own this ray. */
  private intercept(e:Extract<BattleEvent,{t:'beam'|'explode'}>,byId:Map<number,SimUnit>) {
    const shot=e.intercept!;
    const rec=this.projRec.get(shot.id);
    const p=new THREE.Vector3();
    if(rec){
      // Motors advance nose first. Shells and gravity stores already
      // record the centre submitted to the renderer.
      const back=rec.motor ? .5*rec.motor.length*rec.motor.visible : 0;
      p.set(rec.px-rec.dx*back,rec.lastH-rec.dy*back,rec.py-rec.dz*back);
    }else{
      const height=shot.airTarget===undefined ? Math.max(.12,shot.height) : this.unitHeight(shot.airTarget,byId,shot.height);
      if(e.t==='beam')p.set(e.x2,height,e.y2);
      else p.set(e.x,height,e.y);
      const launch=shot.launch;
      if(launch){
        const gun=this.posedRig(launch.src), def=MODULE_BY_ID.get(shot.moduleId);
        const index=shot.id-(launch.shot??shot.id);
        const tube=def?.category==='bomb' ? dispenserCell(index,def.pellets??1,gun?.muzzleCount(launch.mount)??1).tube
          : gun && shot.moduleId==='barrage' ? barrageTube(gun,launch.mount,index>>1)
          : launch.tube??this.shotBarrels.get(launch.shot??shot.id)??0;
        gun?.muzzleWorld(launch.mount,p,tube);
      }
    }
    if(e.t==='explode'){
      if(this.offscreen(p.x,p.z,1,p.y))return;
      // Only the casing breaks up. Even a strategic round loses its
      // propellant in a short flash with no blast ring or ground mark.
      const size=rec?.st.s??styleOf(shot.moduleId).s;
      const radius=.052+.06*Math.sqrt(size)+.107*Math.cbrt(shot.energy/170);
      this.fx.pop(p.x,p.y-.1,p.z,radius,RAMPS.spark,false);
      return;
    }
    if(e.unit===undefined)return;
    const owner=byId.get(e.unit), slot=owner?.design.mounts.indexOf(e.moduleId)??-1;
    const height=this.unitHeight(e.unit,byId,GUN_H);
    if(this.spanOutside(e.x1,height,e.y1,p.x,p.y,p.z,3))return;
    const shooter=this.bu.get(e.unit), spec=beamStyle(e.moduleId);
    if(shooter && slot>=0 && shooter.rig.muzzleCount(slot))
      (shooter.fireLines??=[])[slot]={point:p,until:this.time+spec.life,tube:0,arc:false};
    this.afterPose.push(()=>{
      const rig=this.posedRig(e.unit);
      const from=new THREE.Vector3(e.x1,height,e.y1);
      let seat:ArmorSocket|undefined;
      if(rig && !rig.muzzleWorld(slot,from)){
        // Integrated defenses have no separate turret. Bind their
        // emitter to the exposed skin for the duration of the pulse.
        seat=new ArmorSocket();
        from.copy(rig.root.position);
        from.y+=rig.flying ? rig.midY : rig.height*.72;
        from.copy(seat.ray(rig,p,from,rig.radius));
      }
      const emitter=()=>{
        const live=this.posedRig(e.unit);
        return live ? seat?.pose(live)??live.muzzleWorld(slot,from) : null;
      };
      const st=styleOf(e.moduleId);
      const {width}=beamGauge(st.def,st.s,0);
      this.fx.beam(from.x,from.y,from.z,p.x,p.y,p.z,new THREE.Color(spec.color),width,spec.life,0,1.8,emitter,
        {profile:BeamProfile.Field,output:st.flash*(.48+.59*Math.sqrt(st.s))});
    });
  }

  /** The event queue discards old flashes after a seek. Restore only
   * active optical paths. Do not replay a hit, launch, sound or recoil. */
  private resumeBeams(byId:Map<number,SimUnit>) {
    for(const u of byId.values())if(u.alive)for(let i=0;i<u.mounts.length;i++){
      const m=u.mounts[i],g=m.guide;
      const state=m.transmission??g?.previous;
      if(!state || !byId.get(state.target)?.alive)continue;
      if(g && (u.stun>0 || u.disarm>0 || g.target!==m.target || !byId.get(g.target)?.alive))continue;
      if(this.bu.get(u.id)?.fireLines?.[i]?.sampleTick===state.tick)continue;
      if(state.rail)this.railOrigin={...state.rail,receiver:this.bu.get(state.target)?.rig};
      this.handleEvent(state.beam,byId,false,undefined,true);
      this.railOrigin=undefined;
    }
    this.shotFrom.clear();
  }

  private handleEvent(e: BattleEvent, byId: Map<number, SimUnit>, sharedBlast = false, drop?:DropCue, resumed=false): void {
    if((e.t==='beam'||e.t==='explode') && e.intercept)return this.intercept(e,byId);
    const fx = this.fx;
    switch (e.t) {
      case 'fire': {
        const v = this.bu.get(e.unit);
        const st = poweredStyle(e.moduleId,e.energy);
        this.toolOrigin = st.fam === 'melee' ? e : undefined;
        // A lethal crossing can remove its victim before the matching
        // beam event in this batch. Keep the dimensions for the sight,
        // never a live attachment to the wreck.
        if (st.def?.projectile==='rail')
          this.railOrigin={shot:e,hits:[],receiver:e.target===undefined?undefined:this.bu.get(e.target)?.rig};
        // rotary guns track their spin even off screen (the tracers and barrel glow read it)
        const k = st.fam === 'gatling' ? this.spinShot(e.unit, e.mount) : 1;
        if (!v) break;
        if(!v.posed && DIRECT_FLIGHT.has(st.def?.projectile??'bullet'))
          this.primeSource(v,byId.get(e.unit),e.target,false);
        // multi-barrel guns take turns (the round and the flash leave the barrel that fired); pods and racks pick
        // their tube per round as the rounds appear
        const key = e.unit * 16 + e.mount;
        // A damage tick on a live cutter is neither a new discharge
        // nor a request to switch barrels, kick, or reload a magazine.
        const line=v.fireLines?.[e.mount];
        const continuing=line?.held && line.target===e.target && (line.until>=this.time || line.live?.()!==undefined);
        if (st.fam==='focus' || st.fam==='plasma' || continuing) {
          this.lastBarrel.set(key,continuing?line.tube:0);
          break;
        }
        const barrel = e.moduleId === 'barrage' ? barrageTube(v.rig, e.mount, 1) : v.rig.nextBarrel(e.mount);
        this.lastBarrel.set(key, barrel);
        if (e.shot !== undefined) this.shotBarrels.set(e.shot, barrel);
        if (st.fam === 'bomb') {
          // poseUnit drives the doors and ammunition from the actual
          // magazine. Gravity release has no firing flash or recoil.
          break;
        }
        // The simulation uses abstract mount points. Keep its lead solution
        // and reproject it through the actual articulated barrel.
        if(e.aimX!==undefined && e.aimY!==undefined && st.def?.projectile!=='melee') {
          const target=e.target===undefined ? undefined : byId.get(e.target);
          const groundArc=ventralGrenade(e.moduleId,v.rig.flying,target);
          const floor=this.surface?.height(e.aimX,e.aimY)??0;
          const h=groundArc ? floor+.12 : this.laneY(e.aimHeight,target) ?? (e.target===undefined ? floor+GUN_H : this.unitHeight(e.target,byId));
          const socket=target && DIRECT_FLIGHT.has(st.def?.projectile??'bullet') ?
            this.nearPlate(v,e.mount,target,v.posed,e.aimHeight,false,byId.get(e.unit)) : undefined;
          const point=new THREE.Vector3(e.aimX,h,e.aimY);
          let release:Release|undefined;
          if(socket && target){
            // Apply the same step prediction as the tracking gun. Remove
            // only the excess hull lead so each shot keeps its dispersion.
            let dx=socket.point.x-target.x,dz=socket.point.z-target.y;
            if(st.def?.projectile==='bullet'||st.def?.projectile==='shell'){
              const body=this.bu.get(target.id)?.rig;
              if(body?.tpl?.soles && this.battle){
                _v3.set(0,0,0);
                this.battle.trackingLead(e.unit,e.mount,target.id,e.x,e.y,_v3);
                const correction=shoeLead(body,socket.mesh,_pin,socket.point,_v3.x,_v3.y)-1;
                dx+=correction*_v3.x;
                dz+=correction*_v3.y;
              }
            }
            point.set(e.aimX+dx,socket.point.y,e.aimY+dz);
            release={shot:e.shot,target:target.id,plate:socket,dx,dz,height:point.y};
            if(target.shield>0 || target.auraShield>0)
              release.tip=v.rig.muzzleWorld(e.mount,new THREE.Vector3(),barrel)??undefined;
            if(e.shot!==undefined)(this.releases??=new Map()).set(e.shot,release);
          }
          // The rack stays laid on the center of the pattern until the
          // last tube has cleared, including ticks with no trigger event.
          const rockets=st.def?.projectile==='rocket' && !v.rig.flying;
          const count=st.def?.projectile==='rocket' ? st.def.burst??1 : 1;
          // Keep the stabilizer on the firing solution through shell exit.
          // A wall-clock timeout alone expires during a paused or slow replay.
          const lastTubeTick=st.def?.projectile==='bullet' ? this.curTick
            : count>1 ? this.curTick+(count-1)*(count>=8?1:2)
            : st.def?.projectile==='shell'||st.def?.projectile==='arc' ? this.curTick+2 : undefined;
          (v.fireLines??=[])[e.mount]={
            point,release,
            until:this.time+.049, lastTubeTick, tube:barrel,
            arc:rockets || (st.def?.projectile==='arc' && !v.rig.flying),
          };
        }
        // A camera cut can expose an unseen shooter on this tick. Keep
        // its lay even if the previous view can skip the firing effects.
        if ((!v.posed || v.gunOnly) && this.offscreen(e.x, e.y, 3)) break;
        // recoil: the barrel slams back and runs out (slowly on heavy guns), heavy guns rock the whole hull
        const family = st.muzzle==='inferno' || st.muzzle==='siegeplasma' ? st.muzzle : st.fam;
        const rc = RECOIL[family] ?? [1, 9, 0, false];
        // Rail-ejected stores slide out of a rigid sleeve.
        if (st.def?.projectile!=='rocket' && st.def?.projectile!=='missile')
          v.rig.kick(e.mount, rc[0] * (0.8 + 0.4 * Math.min(1.2, st.s)) * Math.sqrt(st.impulse), rc[1], barrel,
            st.energy * Math.sqrt(st.def?.pellets ?? 1));
        // launchers: the warheads / missile / bombs leave the rack and are back once the weapon has reloaded
        if (st.def) v.rig.spent(e.mount, Math.max(st.def.cooldown ?? 1, st.def.reload ?? 0) * 0.9);
        const su = byId.get(e.unit);
        if (st.fam === 'melee' && su && e.target !== undefined) {
          const victim = byId.get(e.target), other = this.posedRig(e.target);
          if (victim && other) fitToolStroke(v.rig, e.mount, this.drawnAt(su), other, this.drawnAt(victim));
        }
        if (rc[2] > 0 && su && !su.flying && v.posed) v.rig.rock(normAng(e.angle - su.angle), rc[2] * st.s * st.impulse, e.mount);
        if (!st.muzzle && !pulseWeapon(e.moduleId)) break; // beams / flame / melee draw their own flare
        // Apply recoil now but sample the barrel after this frame's
        // traverse, elevation and suspension have reached the rig.
        // A belt may have advanced several tubes since the last frame.
        // Keep every release, feed and heat impulse, but only the newest
        // flash is still at the gun. Separate mounts and pods stay separate.
        if (this.curTick!==this.prevTick+1 && e.shot!==undefined && st.def?.projectile==='bullet' && AUTOMATIC.has(st.fam)) {
          const last=(this.burstFlashes??=new Map()).get(key);
          if(last!==undefined){
            this.muzzleQueue[last]={event:e,barrel,spin:k};
            break;
          }
          this.burstFlashes.set(key,this.muzzleQueue.length);
        }
        this.muzzleQueue.push({event:e, barrel, spin:k});
        break;
      }
      case 'beam': {
        const st = poweredStyle(e.moduleId,e.energy);
        const origin=this.railOrigin, shot=origin?.shot;
        const crossings=shot && e.unit===shot.unit && e.mount===shot.mount && e.moduleId===shot.moduleId ?
          origin?.hits : undefined;
        if(crossings)this.railOrigin=undefined;
        const bs = beamStyle(e.moduleId);
        const rk = e.focus ?? 0;
        const energy=e.energy;
        if(e.unit!==undefined && e.splitFrom===undefined){
          const v=this.bu.get(e.unit);
          if(v && !v.posed)this.primeSource(v,byId.get(e.unit),e.target,true);
        }
        const rig = this.posedRig(e.unit);
        const m = rig && e.mount !== undefined ? rig.muzzleWorld(e.mount, new THREE.Vector3(), this.lastBarrel.get(e.unit! * 16 + e.mount) ?? 0) : null;
        const ay = m?.y ?? (e.unit===undefined ? GUN_H : this.unitHeight(e.unit,byId,GUN_H));
        if (!m && this.spanOutside(e.x1,ay,e.y1,e.x2,
            e.target===undefined ? GUN_H : this.unitHeight(e.target,byId),e.y2,3)) break;
        const sx = m ? m.x : e.x1, sz = m ? m.z : e.y1;
        // stop on the target's hull side / shield bubble, not inside the model (its impact flare would be hidden)
        // The range limit of a piercing channel is not a target. Do
        // not shorten it if another vehicle happens to be near its end.
        const end = crossings ? {x:e.x2,y:e.y2,target:undefined} :
          this.shotEnd(sx, sz, e.x2, e.y2, byId, e.target, st.fam==='heal',e.shieldHit,e.moduleId);
        const primary=shot?.target!==undefined && crossings?.some(h=>h.unit===shot.target) ? byId.get(shot.target) : undefined;
        // A posed trunnion can project its existing line through a tall
        // walker's torso. On entry there may be no posed gun yet. Lay on
        // the receiver first or the range fallback goes between the legs.
        const tall=primary?.design.mobility==='titanlegs';
        // railElevation projects from the live target. After a lethal
        // hit use the captured trunk height, even for a single Titan.
        const receiver=primary && (!tall || crossings!.length>1 || !rig || !this.bu.has(primary.id))
          ? origin?.receiver : undefined;
        const by = primary && receiver ? this.laneY(e.aimHeight,primary)??this.baseHeight(primary,receiver)+(tall?receiver.height*.64:aimHeight(receiver))
          : crossings && shot ? this.railElevation(rig?this.bu.get(shot.unit):undefined,shot.mount,shot.target,end.x,end.y,byId,e.side,e.aimHeight)
          : this.laneY(e.aimHeight,end.target===undefined ? undefined : byId.get(end.target))??(end.target === undefined ? this.aimHeightAt(e.x2, e.y2, byId, e.side) : this.unitHeight(end.target, byId));
        const last=crossings?.at(-1);
        const col = _col.set(bs.color).clone();
        const life = bs.life;
        const pulseLaser = e.moduleId==='laser';
        if (st.fam === 'focus') {
          // Sustained focus walks the cobalt sheath up to cyan-white.
          col.lerp(_c2.setRGB(.076,.68,1), rk*.69);
          // Optical width follows the continuously interpolated charge.
        }
        const s = st.s;
        const unit = e.unit, mount = e.mount;
        const tube = unit !== undefined && mount !== undefined ? this.lastBarrel.get(unit * 16 + mount) ?? 0 : 0;
        const shooter = unit===undefined ? undefined : this.bu.get(unit);
        let terminal=shooter && mount!==undefined && end.target!==undefined && e.splitFrom===undefined &&
          st.fam!=='rail' && st.fam!=='heal' ? this.nearPlate(shooter,mount,byId.get(end.target),shooter.posed,e.aimHeight,true) : undefined;
        if(primary && e.aimHeight!==undefined && shooter && mount!==undefined) {
          terminal=this.nearPlate(shooter,mount,primary,shooter.posed,e.aimHeight);
        }
        if(end.target!==undefined && !e.shieldHit && st.fam!=='rail' && !byId.get(end.target)?.alive){
          // The victim can be recycled before afterPose. Freeze the last
          // optical contact so a cutting beam and its breakout agree.
          const v=this.bu.get(end.target);
          const old=mount===undefined ? undefined : shooter?.fireLines?.[mount];
          const cutting=old && (old.cutting || (old.held && (old.live || old.until>=this.time))) &&
            old.target===end.target ? old.terminal : undefined;
          if(v?.posed && (cutting || (shooter && trackArmor(shooter.rig,v.rig,this.cam.k,true)) || surveyPlate(v.rig,this.cam.k,true))){
            // The fatal tick arrives after the target is marked dead.
            // Keep the entry point of a held cutter through the breakout.
            terminal=cutting??exposedPlate(v.rig,m??_v3.set(sx,ay,sz),e.aimHeight,undefined,0,shooter?.rig);
            terminal?.pose(v.rig);
            if(terminal && !st.def?.heal)v.breach={moduleId:e.moduleId,point:terminal.point.clone(),
              charge:Math.max(.35,plateCharge(st.energy,st.blast))};
          }
        }
        const profile = st.fam === 'focus' ? BeamProfile.Focus : st.fam === 'heatray' ? BeamProfile.Thermal
          : st.fam === 'leech' ? BeamProfile.Drain : st.fam === 'void' ? BeamProfile.Void
          : st.fam === 'gravity' ? BeamProfile.Tractor : st.fam === 'slow' ? BeamProfile.Frost
          : st.fam === 'entropy' ? BeamProfile.Corrosion : st.fam === 'disarm' ? BeamProfile.Jammer
          : st.fam === 'prism' ? BeamProfile.Prism : st.fam === 'laser' ? BeamProfile.Pulse
          : st.fam === 'plasma' ? BeamProfile.Plasma : BeamProfile.Field;
        const sight=terminal?.point.clone()??new THREE.Vector3(end.x,by,end.y);
        if(receiver && primary && !terminal){
          const at=this.drawnAt(primary);
          sight.set(at.x,by,at.y);
          const drive=mount===undefined ? undefined : rig?.turrets[mount];
          if(drive && e.aimHeight===undefined)
            railSight(_pin.setFromMatrixPosition(drive.pitch.matrixWorld),sight,receiver,crossings,this.bu);
        }
        const through=!!(crossings && (terminal || receiver));
        const sightTarget=through?shot?.target:end.target;
        const finish=crossings ? new THREE.Vector3() : undefined;
        const span=Math.hypot(end.x-sx,end.y-sz);
        const runout=finish ? (from:THREE.Vector3)=>{
          const body=last && this.posedRig(last.unit);
          return through ? piercePlate(from,sight,span,finish,body) :
            railRunout(from,finish.copy(sight),body);
        } : undefined;
        const interval = st.def?.cooldown;
        // A lance carries on through the receiver. Its range endpoint
        // stays free in space, but successive damage ticks on the same
        // live target belong to one ignition. Never bridge a miss.
        const lock=profile===BeamProfile.Plasma && shooter && primary?.alive ? primary.id : undefined;
        const target=lock??end.target;
        const sustained = (profile===BeamProfile.Focus || profile===BeamProfile.Thermal || profile===BeamProfile.Drain ||
          profile===BeamProfile.Frost || profile===BeamProfile.Corrosion || lock!==undefined)
          && interval && interval <= .26 && unit !== undefined && mount !== undefined && target !== undefined;
        const source = unit===undefined ? undefined : byId.get(unit);
        const station = sustained ? source?.mounts?.[mount] : undefined;
        const state = station?.transmission ?? station?.guide?.previous;
        const active = state && state.target===target && state.beam===e ? state : undefined;
        const receiverUnit = sustained ? byId.get(target) : undefined;
        const training=active && !crossings && !e.shieldHit && !st.def?.ramp && station ? ()=>{
          const g=station.guide;
          return g && g.from===target && g.previous===active && g.target===station.target &&
            source?.alive && !source.stun && !source.disarm && receiverUnit?.alive &&
            byId.get(g.target)?.alive ? g : undefined;
        } : undefined;
        // The rig and the optical envelope share one lock. Wall time
        // continues to pass at quarter speed or while the game is paused.
        const live = station && (active || profile===BeamProfile.Focus) ? () => {
          if (training?.()) return 0;
          if(!source?.alive || !receiverUnit?.alive || station.target!==target ||
              (active && station.transmission?.start!==active.start))return;
          return profile===BeamProfile.Focus ? station.focus : 0;
        } : undefined;
        const elapsed=active ? Math.max(0,(this.battle?.tick??active.tick)-active.start)*DT : 0;
        let branch:THREE.Vector3|undefined;
        if (e.splitFrom!==undefined) {
          // This is the primary target's ID even if it died or its beam
          // was culled. A secondary must never take over the trunnion.
          const line=mount===undefined ? undefined : shooter?.fireLines?.[mount];
          if (line && (line.target===undefined || line.target===e.splitFrom)) branch=line.point;
          else {
            const first=byId.get(e.splitFrom);
            if (!first) break;
            const c=this.drawnAt(first);
            branch=new THREE.Vector3(c.x,this.unitHeight(first.id,byId),c.y);
          }
        } else if (shooter && mount!==undefined) {
          const lines=shooter.fireLines??=[];
          const victim=sightTarget===undefined ? undefined : byId.get(sightTarget);
          const c=victim ? this.drawnAt(victim) : undefined;
          lines[mount]={point:sight,terminal,tube,arc:false,held:!!sustained,live,sampleTick:active?.tick,
            cutting:st.fam==='focus',piercing:through && lock!==undefined,height:through?sight.y:e.aimHeight,
            until:this.time+(st.fam==='rail'?.055:beamDuration(life,sustained?interval:undefined)), target:sightTarget,
            dx:c ? (through?sight.x:end.x)-c.x : 0, dz:c ? (through?sight.z:end.y)-c.y : 0};
        }
        if (st.fam === 'rail') {
          // Freeze this channel at the actual release. Subsequent recoil
          // and traverse cannot move a groove already cut through the air.
          const def=st.def;
          const load=def?.id==='lightrail' ? 'rifle' : def?.id==='massdriver' ? 'driver' : 'heavy';
          this.afterPose.push(()=>{
            if (mount!==undefined && this.posedRig(unit)?.blocked(mount)) return;
            const origin=(mount===undefined ? null : this.posedRig(unit)?.muzzleWorld(mount,_v3,tube))??_v3.set(sx,ay,sz);
            const tip=runout?.(origin)??sight;
            fx.railShot(origin.x,origin.y,origin.z,tip.x,tip.y,tip.z,
              (.3+(def?.beamWidth??.1)*2.2)*st.trace,load,
              mount===undefined ? 0 : roundDiameter(rig ?? shooter?.rig,mount));
            if (load==='driver') pressureWake(fx,origin.x,origin.y,origin.z,tip.x,tip.y,tip.z);
            if(crossings?.length)this.crossArmor(crossings,st,origin,tip);
          });
          break;
        }
        // Events arrive before poseUnit. Resolve again after posing and
        // during recoil. A pooled rig must never drag a beam to a new unit.
        const lens = m ?? new THREE.Vector3();
        // Translate the last aperture with its owner while culled. A
        // moving carrier must not leave its end of the beam behind.
        let dx=source ? sx-source.x : 0, dz=source ? sz-source.y : 0;
        const emitter = unit !== undefined && mount !== undefined
          ? () => {
            let tip=this.posedRig(unit)?.muzzleWorld(mount,lens,tube);
            if (source?.alive && shooter) {
              const c=this.drawnAt(source);
              if (tip) { dx=tip.x-c.x; dz=tip.z-c.y; }
              else tip=lens.set(c.x+dx,ay,c.y+dz);
            }
            if (!branch) return tip??null;
            if (!tip) tip=lens.set(sx,ay,sz);
            return tip.lerp(branch,prismFraction(tip.distanceTo(branch)));
          } : undefined;
        const feed=st.def?.slow && unit!==undefined && mount!==undefined ? unit*16+mount : undefined;
        const intercepted=e.shieldHit;
        const contact = runout??this.armorContact(end,byId,e.moduleId,feed,terminal,intercepted,rk,e.aimHeight,energy);
        const guide=training ? (from:THREE.Vector3)=>{
          const g=training();
          if (!g) return;
          // The drive and the beam share 'sight'. Clip the optical
          // distance to an intervening edge without bending the shaft.
          const d=from.distanceTo(sight);
          if (d<.01) return sight;
          let trim=0;
          for (let j=0;j<2;j++) {
            const r=this.posedRig(j===0 ? g.from : g.target);
            if (r?.tpl?.solids && surveyPlate(r,this.cam.k,true))
              trim=Math.min(trim,beamSurface(r.tpl.solids,r,from,sight,0));
          }
          return trim<0 ? _pin.copy(sight).lerp(from,-trim/d) : sight;
        } : undefined;
        const twin=live && st.fam==='focus' && mount!==undefined && unit!==undefined
          ? (out:THREE.Vector3)=>this.posedRig(unit)?.muzzleWorld(mount,out,1)??null : undefined;
        const blocked = () => mount!==undefined && (!!this.posedRig(unit)?.blocked(mount) ||
          (lock!==undefined && (!source?.alive || source.disarm>0 || source.stun>0 ||
            source.mounts[mount]?.target!==lock || !byId.get(lock)?.alive || shooter?.fireLines?.[mount]?.point!==sight)));
        // A target can cross the junction between simulation ticks.
        // Test the settled segment, including the opposite projector.
        const focus=branch;
        const occluded=focus ? (a:THREE.Vector3,b:THREE.Vector3) => {
          if ((b.x-a.x)*(focus.x-a.x)+(b.y-a.y)*(focus.y-a.y)+(b.z-a.z)*(focus.z-a.z)<=0) return true;
          const owner=this.posedRig(unit);
          return !!owner && !!obstacle(owner.tpl.solids,owner,undefined,a,b);
        } : undefined;
        // Fit the filament and its diffraction spot to the actual iris.
        // A pair of small tractor guns otherwise merges into one flash.
        let focusScale = st.fam === 'focus' ? Math.min(1, Math.sqrt(st.s / 2.6)) : pulseLaser ? .42 : undefined;
        if (st.fam==='heal' && target!==undefined && (this.bu.get(target)?.rig.S??0)>=4)
          focusScale=st.def?.id==='repairM' ? .62 : .46;
        if (st.fam === 'gravity' || st.fam === 'void') {
          const bore = mount === undefined ? 0 : roundDiameter(rig ?? shooter?.rig, mount);
          const iris = bore || (st.fam === 'gravity' ? .045 : .078);
          const voidRay=st.fam==='void';
          // The void lance removes a fraction of maximum armor. A
          // giant throwing off a shower of ions should read differently
          // from grazing a Scout, even through the same physical iris.
          const mass=voidRay && target!==undefined ? Math.min(1,(byId.get(target)?.maxHp??0)/5500) : 0;
          focusScale = voidRay ? .62+.57*mass : clamp(iris*5,.31,.54);
        }
        this.afterPose.push(()=>{
          if (blocked()) return;
          const aperture=emitter?.();
          const x=aperture?.x??sx, y=aperture?.y??ay, z=aperture?.z??sz;
          const surface=contact?.(aperture ?? _v3.set(x,y,z))??terminal?.point;
          if (aperture && occluded?.(aperture,surface ?? _v3.set(end.x,by,end.y))) return;
          const hx=surface?.x??end.x, hy=surface?.y??by, hz=surface?.z??end.y;
          // The prism's secondary rays start in space. Only illuminate
          // the installed optic, never another bright head at the split.
          const sourceRig=this.posedRig(unit);
          const iris=mount===undefined ? undefined : sourceRig?.turrets?.[mount]?.boreDiameter;
          const diameter=iris && sourceRig ? iris*sourceRig.root.scale.x : 0;
          const {width,gain}=beamGauge(st.def,s,diameter,energy,rk);
          fx.beam(x,y,z,hx,hy,hz,col,branch ? width*.73 : width,life,bs.wob,1.8,emitter,{
            target,contact,profile,blocked,occluded,heldFocus:live,guide,twin,focus:rk,intercepted,elapsed,
            openEnd:st.fam==='plasma' && end.target===undefined,
            output:st.flash*(.48+.59*Math.sqrt(st.s))*(st.fam==='void'?1.28:1),
            focusScale,gain,split:!!branch,aperture:branch ? undefined : diameter,
            key:sustained ? unit * 16 + mount : undefined,
            interval:sustained ? interval : undefined,
            tail:st.fam === 'pd' || st.fam === 'heal' || st.fam==='plasma' ? 0 :
              st.fam === 'focus' ? .62 : st.fam === 'void' ? .29 : .205,
          });
          if(resumed || training?.())return;
          if(crossings?.length)this.crossArmor(crossings,st,aperture??new THREE.Vector3(x,y,z),
            new THREE.Vector3(hx,hy,hz));
          if(intercepted){
            this.opticalInterception(target,hx,hy,hz,st);
            return;
          }
          const strike = Math.max(st.s * st.blast, contactPower(st.s, st.blast));
          switch (st.fam) {
            case 'laser': fx.burnHit(hx, hy, hz, strike*.68, 1.04); break;
            case 'focus': break; // continuous molten spray is driven by the optical path
            case 'heatray': fx.burnHit(hx, hy, hz, strike*.63, 1.1); break;
            case 'slow': fx.stripPlate(x, y, z, hx, hy, hz, strike, true); break;
            case 'disarm': fx.beamMotes(x, y, z, hx, hy, hz, RAMPS.jam, strike); fx.jamHit(hx, hy, hz, strike); break;
            // The returning charge is part of the moving optical path.
            case 'gravity': break;
            case 'leech': fx.burnHit(hx, hy, hz, strike, 0.6); break;
            case 'prism': fx.burnHit(hx, hy, hz, strike * 0.6, 0.5); break;
            case 'void': break; // the packet releases metal on arrival
            case 'entropy': fx.stripPlate(x, y, z, hx, hy, hz, strike, false); break;
            case 'plasma': break; // the continuous column carries its own moving gas
            default: break;
          }
        });
        break;
      }
      case 'chain': {
        const {unit,mount,moduleId}=e, sty=styleOf(moduleId);
        const load=arcLoad(e.moduleId);
        const color = new THREE.Color(load.hue);
        const shooter = unit===undefined ? undefined : this.bu.get(unit);
        const tube = unit!==undefined && mount!==undefined ? this.lastBarrel.get(unit*16+mount)??0 : 0;
        const lens = new THREE.Vector3();
        const rig = this.posedRig(unit);
        const muzzle = mount===undefined ? null : rig?.muzzleWorld(mount,lens,tube);
        if (e.points.length<2) break;
        const blocked = () => mount!==undefined && !!this.posedRig(unit)?.blocked(mount);
        let start = muzzle ?? new THREE.Vector3(e.points[0].x,
          unit===undefined ? GUN_H : this.unitHeight(unit,byId,GUN_H),e.points[0].y);
        // The ionized channel can bend, but the first segment must leave
        // along the live electrode axis throughout kick and recovery.
        for (let i=1; i<e.points.length; i++) {
          const p=e.points[i];
          const spec=discharge(sty.s,p.energy??sty.energy,i-1);
          const origin=start;
          const end=this.shotEnd(origin.x,origin.z,p.x,p.y,byId,p.target,false,p.shieldHit,e.moduleId);
          const ceiling=i===1?e.aimHeight:undefined;
          const h=this.laneY(ceiling,end.target===undefined ? undefined : byId.get(end.target))??(end.target===undefined ? this.aimHeightAt(p.x,p.y,byId,e.side) : this.unitHeight(end.target,byId));
          const point=new THREE.Vector3(end.x,h,end.y);
          start=point;
          if ((!muzzle || i>1) && this.spanOutside(origin.x,origin.y,origin.z,point.x,h,point.z,3)) continue;
          const emitter = i===1 && unit!==undefined && mount!==undefined
            ? () => this.posedRig(unit)?.muzzleWorld(mount,lens,tube)??(this.bu.has(unit)?origin:null) : undefined;
          const terminal=i===1 && shooter && mount!==undefined && end.target!==undefined ?
            this.nearPlate(shooter,mount,byId.get(end.target),shooter.posed,ceiling,true) : undefined;
          const contact = this.armorContact(end,byId,e.moduleId,undefined,terminal,p.shieldHit,0,ceiling,p.energy);
          const electrodes=emitter && mount!==undefined
            ? (out:THREE.Vector3[],axis:THREE.Vector3) => readElectrodes(this.posedRig(unit)?.turrets[mount],out,axis)
            : undefined;
          if (i===1 && shooter && mount!==undefined) {
            const victim=end.target===undefined ? undefined : byId.get(end.target);
            const c=victim ? this.drawnAt(victim) : undefined;
            (shooter.fireLines??=[])[mount]={point:terminal?.point.clone()??point.clone(),terminal,tube,arc:false,height:ceiling,
              until:this.time+spec.life,target:end.target,dx:c ? end.x-c.x : 0,dz:c ? end.y-c.y : 0};
          }
          this.afterPose.push(()=>{
            if (blocked()) return;
            const from=emitter?.()??origin;
            // The next link reaches its own moving shield several frames
            // later. Spend only that link's energy on its first arrival.
            let pending:boolean=!!p.shieldHit;
            const follow:ArcContact|undefined=pending ? source=>{
              const hit=contact?.(source)??point;
              if(pending){
                pending=false;
                this.opticalInterception(end.target,hit.x,hit.y,hit.z,poweredStyle(moduleId,p.energy));
              }
              return hit;
            } : contact;
            if(!pending || i===1){
              const surface=follow?.(from);
              if(surface)point.copy(surface);
            }
            fx.lightning(from.x,from.y,from.z,point.x,point.y,point.z,
              color,spec.width,spec.life,spec.flash,{
                emitter,electrodes,contact:follow,load,tube,blocked:i===1 ? blocked : undefined,
                link:{source:i>1 ? origin : undefined,target:point,delay:spec.delay}
              });
          });
        }
        break;
      }
      case 'hit': {
        const v = this.bu.get(e.unit);
        // A damage pulse has no incoming projectile. Let the existing
        // patch carry the light and keep pulses out of the hit budget.
        if (e.burnTick) {
          if (v) v.dmgT = this.time;
          break;
        }
        if(e.shieldHit){
          const kind=MODULE_BY_ID.get(e.moduleId)?.projectile;
          if(kind==='beam' || kind==='lightning'){
            // Use the exact end of the optical path after both rigs
            // move. A separate radial guess can be metres away.
            if(v)v.dmgT=v.shT=this.time;
            break;
          }
        }
        let yh = this.unitHeight(e.unit, byId);
        const su = byId.get(e.unit);
        if (this.railOrigin?.shot.moduleId === e.moduleId) {
          if(v && su && !su.cloaked){
            if(!su.alive && v.posed && !e.shieldHit && e.damage>0){
              // Keep the strike direction for the fall. Resolve the
              // sparks once, from the actual ray after the gun settles.
              const shot=this.railOrigin.shot;
              v.strikeAngle=Math.atan2(e.y-shot.y,e.x-shot.x);
              v.opticalAt=v.dmgT=this.time;
              this.railOrigin.hits.push({...e,finalBody:v.rig});
              break;
            }
            this.railOrigin.hits.push(e);
            if(su.alive){
              v.dmgT=this.time;
              break;
            }
          }
          // The last damaging round can turn its victim into a wreck
          // before the pose pass. Use its final live transform now.
          this.shotFrom.set(e.unit,this.railOrigin.shot);
        }
        const spillX=e.x, spillZ=e.y;
        const d0 = v && su ? Math.hypot(e.x - su.x, e.y - su.y) : 0;
        // direction the shot was travelling when it struck (AP sparks and darts carry on along it)
        let tdx = 0, tdz = 0;
        // Identical ammunition can arrive from opposite directions in one
        // tick. Match by projectile, including contact inside the first step
        // when only the trigger event has reached the renderer.
        const round=e.round;
        const record=round ? this.projRec.get(round.id) : undefined;
        const splash=e.splashRound===undefined ? undefined : this.detonations?.get(e.splashRound);
        const imp=e.indirect || e.moduleId==='crush' ? null : e.splashRound!==undefined ? (splash?.unit===e.unit ? splash : null)
          : round ? this.directImpact(round.id,e.unit,e.shieldHit,e.x,e.y,e.moduleId,byId,round)
          : v && su && !e.shieldHit ? this.impactFor(e.x,e.y,e.moduleId,byId,e.unit,e.fuelParcel) : null;
        const plate=imp?.plate;
        const jet = e.shieldHit && e.fuelParcel!==undefined ? this.projRec.get(e.fuelParcel) : undefined;
        const stop = jet?.kind==='flame' && v?.posed && su && (su.maxShield>0 || su.maxAuraShield>0) ? flightShieldDistance(v.rig,jet) : Infinity;
        if (jet && stop<Infinity) {
          e = { ...e, x:jet.sx+stop*jet.dx, y:jet.sz+stop*jet.dz };
          yh=jet.y0+stop*jet.dy; tdx=jet.dx; tdz=jet.dz;
        } else if (imp) {
          e = { ...e, x: imp.x, y: imp.z };
          yh = imp.y; tdx = imp.nx; tdz = imp.nz;
        } else if (v && su) {
          // hits reported at (about) the centre (beams, arcs, splash) go to the hull side facing the shot or blast;
          // shield hits always flare on the bubble, not inside it
          const lb=this.lastBlast, source=d0<.3 ? this.shotFrom.get(e.unit) : undefined;
          const origin=source?.moduleId===e.moduleId ? source :
            lb?.moduleId===e.moduleId && Math.hypot(lb.x-su.x,lb.y-su.y)<=lb.r+3 ? lb : null;
          const from = round && (d0<.3 || e.shieldHit) ?
            {x:su.x-10*Math.cos(round.angle),y:su.y-10*Math.sin(round.angle)} :
            d0 < 0.3 && e.moduleId !== 'crush' ? origin : null;
          // drawn a tick behind the sim (interpolation): the flare goes on the model as drawn
          const c = this.drawnAt(su);
          if (from || e.shieldHit) {
            const a = from && Math.hypot(from.x - c.x, from.y - c.y) > 0.05 ? Math.atan2(from.y - c.y, from.x - c.x)
              : d0 > 0.05 ? Math.atan2(e.y - su.y, e.x - su.x) : Math.random() * Math.PI * 2;
            const r = e.shieldHit ? shieldSection(v.rig, yh-v.rig.root.position.y) : Math.min(v.rig.L, v.rig.W) * 0.42;
            e = { ...e, x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
            tdx = -Math.cos(a); tdz = -Math.sin(a);
          } else {
            if (d0 > 0.05) { tdx = (su.x - e.x) / d0; tdz = (su.y - e.y) / d0; }
            e = { ...e, x: e.x + c.x - su.x, y: e.y + c.y - su.y };
          }
        }
        if (v && su && !su.alive && (tdx || tdz)) v.strikeAngle = Math.atan2(tdz, tdx);
        if (plate && v && su && !su.alive && !e.shieldHit && e.damage>0 && (v.rig.S>=3 || su.flying))
          v.fatalPlate=plate;
        const st = poweredStyle(e.moduleId,e.energy);
        if (v && su?.alive && !e.shieldHit && e.damage>0 && st.energy>=100) {
          const kind=st.def?.projectile;
          if(kind==='bullet'||kind==='shell'||kind==='melee'||kind==='arc'||kind==='rocket'||kind==='missile'||kind==='orb')
            strikeHull(v,this.time,tdx,tdz,st.energy);
        }
        if (!tdx && !tdz) { const a = Math.random() * Math.PI * 2; tdx = Math.cos(a); tdz = Math.sin(a); }
        if (v) {
          if(!e.shieldHit && st.def?.impulse && v.posed && v.rig.S>=4 && v.rig.tpl.walks)v.rig.braceImpact();
          v.dmgT = this.time;
          const cutter = e.moduleId==='annihilator';
          if (e.fuelParcel!==undefined && !e.shieldHit && v.posed && su?.burnSpots?.length) {
            (v.burns??=new HullFires()).arrive(e.fuelParcel,imp??undefined,plate);
          } else if (imp && su?.burnSpot?.moduleId === e.moduleId && !su.burnSpot.ground) v.burnHit = imp;
          // On a large articulated target the optical contact already
          // burns the plate. A second hull-wide cut would jump between
          // guns and suppress all other local status lights.
          if(cutter && !e.shieldHit && su && e.damage>0 && v.rig.S<4 && !surveyPlate(v.rig,this.cam.k,true)) {
            const cut=v.rig.cut??=new CutScar();
            cut.penetrate(this.time,Math.atan2(tdz,tdx),su.angle,e.damage/Math.max(1,su.maxHp));
          }
          if(e.shieldHit)this.shieldWave(v,e.x,yh,e.y,st);
        }
        // A nearby blast can cost health without punching a hole. Only
        // the hull actually crossed by this casing owns an entry mark.
        if (!e.shieldHit && (e.indirect || (e.splashRound !== undefined && !imp))) break;
        if (st.fam === 'flame' && !e.shieldHit) {
          // Tracking a live stream is independent of the particle cap.
          // Only a direct parcel can feed it. Splash neighbours already
          // have their own burn patches and spend no impact budget.
          if (!v || imp?.fuelKey === undefined || (su?.cloaked && su.side !== this.viewerSide) ||
              this.offscreen(imp.x,imp.z,2,imp.y)) break;
          const key = imp.fuelKey, id = e.moduleId;
          const splash = id !== 'flamer' && this.hitBudget > 0;
          if (splash) this.hitBudget--;
          // Resolve the struck knee, wheel or turret after it moves.
          this.afterPose.push(() => {
            const patch = v.burns?.feed(key,this.curTick) ?? (v.burn?.fuelKey === key ? v.burn : undefined);
            const p = patch?.point ?? imp;
            const inset = patch ? fuelInset(v.rig) : 0;
            fx.thermal.contact(key,p.x,p.y,p.z,tdx,tdz,inset,patch?.point,this.frameDt());
            if (patch && this.hitBudget>0 && !su?.flying) fx.fuelRunoff(patch.point,spillX,spillZ);
            if (splash) fuelImpact(fx,p.x,p.y,p.z,-tdx,-tdz,id === 'napalm');
          });
          break;
        }
        // Crush pulses are ground contacts at the facing rim of the
        // smaller chassis. They can coincide with the start of a saw
        // stroke, before its working edge has even touched metal.
        if (e.moduleId==='crush' && !e.shieldHit) {
          if(this.hitBudget>0 && !this.offscreen(e.x,e.y,1,.06)){
            this.hitBudget--;
            const {x,y:z,energy,damage}=e, load=energy??damage;
            const soles=v?.rig.tpl?.soles;
            if (v && su?.alive && soles?.length) {
              this.afterPose.push(()=>{
                if(crushSole(v.rig,soles,x,z,_v3)) fx.crush(_v3.x,_v3.z,tdx,tdz,load);
              });
            } else fx.crush(x,z,tdx,tdz,load);
          }
          break;
        }
        const bodyOutside=this.offscreen(e.x,e.y,2,yh);
        if(bodyOutside){
          // A foot can fill the lens while the walker's torso is out of
          // shot. Recheck only a paired tool on two live, posed rigs.
          const tool=this.toolOrigin;
          if(st.fam!=='melee' || e.shieldHit || !tool || tool.target!==e.unit || tool.moduleId!==e.moduleId ||
             !v?.posed || v.rig.S<4 || !v.rig.tpl.walks || !this.posedRig(tool.unit)) break;
        }
        const s = contactPower(st.s, st.blast);
        // Scars are independent of the transient particle budget. A row
        // of rifles can perforate several pieces of armor in one volley.
        const puncture=st.fam==='apc' && plate && round;
        if (!e.shieldHit && v?.posed && (v.rig.S>=4 || plate) && su?.alive && !su.cloaked &&
            !v.rig.inFormation && !SELF_IMPACT.has(st.fam) && st.fam!=='chain' && st.fam!=='melee' &&
            (plate || this.hitBudget>0) && Math.max(v.rig.L,v.rig.W)*this.cam.k>(v.rig.S>=4 ? 70 : 56)) {
          const hit=v.impact??={socket:new ArmorSocket(),time:0,radius:0};
          hit.ion=st.fam==='plasmaOrb';
          hit.time=this.time;
          hit.radius=Math.min(1.45,.32+.57*s);
          const p=plate ? hit.socket.attach(v.rig,plate) : hit.socket.impact(v.rig,e.x,yh,e.y,tdx,tdz,imp?.slope);
          e={...e,x:p.x,y:p.z}; yh=p.y;
          // Light direct rounds vibrate the springs without moving the
          // wheel contact or adding the impulses of every pellet together.
          if(v.rig.S<4 && !su.flying && !su.stats.isStatic && e.damage>0 && st.energy<100 &&
             st.def?.projectile==='bullet' && !v.motion && this.time-(hit.tap??-1)>=.12){
            hit.tap=this.time;
            v.rig.rock(Math.atan2(tdz,tdx)+Math.PI-su.angle,.012*Math.sqrt(st.energy));
          }
          const fragment = st.def?.cluster && e.splashRound !== undefined && this.projRec.get(e.splashRound)?.bomblet;
          const mark = st.def && e.damage > 0 && (v.rig.S>=4 || (v.rig.S>=2 && puncture))
            ? projectileScar(st.def, st.s, st.energy, !!fragment) : 0;
          const burn = st.fam === 'plasmaOrb' || st.fam === 'plasma' || !!st.def?.fireField || !!st.def?.burn;
          if (mark) (v.damage ??= new HullDamage()).strike(v.rig, hit.socket, this.rt * DT, v.rig.S===2 ? mark*.66 : mark, burn);
        }
        // An orb's explode event already discharged on this plate.
        // Keep the scar without spending the hit budget on a second flash.
        if (!e.shieldHit && (st.fam==='plasmaOrb' || st.fam==='empOrb') && st.def?.splash) break;
        if (this.hitBudget <= 0) break;
        if(!bodyOutside)this.hitBudget--;
        if(round && (st.def?.projectile==='bullet'||st.def?.projectile==='shell') && !this.withheld?.has(round.id)){
          const live=this.curP.get(round.id);
          // The simulator reports penetrations in travel order, including
          // several hulls within a single step. Draw just one moving body.
          if(!live){
            const flights=this.lastFlights??=[], previous=flights.at(-1);
            if(previous?.round.id===round.id){
              previous.x=e.x; previous.y=yh; previous.z=e.y;
            }else flights.push({round,record,st,x:e.x,y:yh,z:e.y});
          }else if(st.def.pierce)live.crossing={x:e.x,y:yh,z:e.y};
        }
        if (e.shieldHit) { this.fieldFlash(v,e.x,yh,e.y,st.blast); break; }
        // knockback weapons shove the hull: dust kicked up under it
        if (st.fam !== 'melee' && st.def?.impulse && st.def.impulse > 0 && su && !su.flying && v && Math.random() < 0.7) fx.dustPuff(e.x, e.y, 0.3 + v.rig.S * 0.12);
        // A pressure shell generates one coherent wave even when it
        // hits a whole squad. The hit events carry health and shield state.
        if (e.moduleId==='concussion' || st.fam==='grenade' || SELF_IMPACT.has(st.fam) ||
            (round && motorCharge(st.def,round.splash))) break;
        // explosive rounds without a blast radius (AT missiles) burst on the plate they hit; AP shells punch in with a
        // penetrator flash. (Rounds with a splash radius get theirs in 'explode', placed on the hull they struck.)
        if (EXPLOSIVE.has(st.fam) && !(st.def?.splash && st.def.splash > 0) && su) {
          fx.warheadHit(e.x, yh, e.y, tdx, tdz, plateCharge(st.energy, st.blast), st.fam === 'plasmaOrb' ? 'plasma' : st.fam === 'empOrb' ? 'emp' : st.fam === 'missile' || st.fam === 'apc' ? 'heat' : 'he', su.flying);
          break;
        }
        switch (st.fam) {
          case 'mg': case 'gatling':
            fx.impact(e.x, yh, e.y, s * 0.42, true, tdx, tdz);
            if (e.moduleId==='avenger') graze(fx,e.x,yh,e.y,tdx,tdz,record?.dy,plateCharge(st.energy,st.blast));
            break;
          case 'twinmg': fx.impact(e.x, yh, e.y, s * 0.34, true, tdx, tdz); if (Math.random() < 0.35) fx.frostHit(e.x, yh, e.y, 0.15 * st.blast); break;
          case 'hmg': case 'sniper': fx.apHit(e.x, yh, e.y, tdx, tdz, s); break;
          case 'he': break; // already burst on the plate
          case 'apc':
            // A distant unposed unit can lack a resolved armor socket.
            // Only then must the damage event supply the entry point.
            if(e.moduleId!=='siege240' && round && this.detonations?.get(round.id)?.unit!==e.unit)
              fx.piercePlate(e.x,yh,e.y,tdx,tdz,record?.dy??0,s);
            break;
          case 'gauss': case 'rail':
            fx.apHit(e.x, yh, e.y, tdx, tdz, s, RAMPS.gauss);
            if (e.moduleId==='massdriver') spall(fx,e.x,yh,e.y,tdx,tdz,true);
            break;
          case 'shotgun': fx.pelletHit(e.x, yh, e.y, st.blast, tdx, tdz); break;
          case 'flechette': fx.dartHit(e.x, yh, e.y, tdx, tdz, st.blast); break;
          case 'ac': fx.impact(e.x, yh, e.y, s * 0.24, true, tdx, tdz); break; // its 'explode' pops right after
          case 'flak': fx.flakHit(e.x, yh, e.y, tdx, tdz, s); break; // shrapnel from the burst beside it (drawn by 'explode')
          case 'plasma': fx.plasmaHit(e.x, yh, e.y, s); break;
          case 'chain': break; // afterPose resolves the strike once, on the metal
          case 'melee': {
            const vis = st.def?.visual;
            const tool = this.toolOrigin;
            // Splash has no striking edge of its own. Do not replay the
            // primary cut in midair at the centre of each nearby unit.
            if (!tool || tool.target!==e.unit || tool.moduleId!==e.moduleId) {
              if(vis==='hammer')fx.dustPuff(e.x,e.y,.26+s*.17);
              break;
            }
            const victimId=e.unit, damaging=e.damage>0;
            const emit = () => {
              const attacker=this.posedRig(tool.unit), victim=this.posedRig(victimId);
              const tip=attacker?.muzzleWorld(tool.mount,_v3), axis=attacker?.muzzleDir(tool.mount,_v3b);
              if(!tip || !axis || !victim)return;
              const mesh=toolPlate(victim,tip,axis,st.s,vis==='ram'?attacker:undefined);
              if(bodyOutside){
                if(mesh<0 || this.hitBudget<=0 || this.offscreen(tip.x,tip.z,.3,tip.y))return;
                this.hitBudget--;
              }
              if(mesh>=0 && v && damaging && victim.S>=4 && !victim.inFormation &&
                 Math.max(victim.L,victim.W)*this.cam.k>70){
                (v.damage??=new HullDamage()).strike(victim,{mesh,point:tip},this.rt*DT,
                  Math.min(.34,.055+.14*s),vis==='blade');
              }
              const px=tip.x,py=tip.y,pz=tip.z,angle=Math.atan2(axis.z,axis.x);
              if(vis==='hammer' || vis==='ram'){
                fx.strike(px,py,pz,angle,s,vis==='hammer',mesh>=0);
                return;
              }
              if(mesh<0)return;
              if (vis === 'prod' || vis === 'blade') fx.hotContact(px,py,pz,angle,s,vis === 'prod');
              else fx.grind(px,py,pz,s,angle+(tool.mount%2 ? 1 : -1)*Math.PI/2,angle,
                vis==='claw' || vis==='drill' ? vis : undefined,
                vis==='drill' ? wrist ?? undefined : undefined,victimId,this.rt*DT);
            };
            const striker = this.bu.get(tool.unit)?.rig;
            const wrist = striker?.turrets?.[tool.mount];
            if (wrist && wrist.thrust) this.contacts.push(wrist,emit, this.cam.k < 18 ? undefined : (closing,pressing)=>{
              const attacker=this.posedRig(tool.unit), victim=this.posedRig(victimId);
              if(attacker && !attacker.inFormation && victim)seatTool(attacker,tool.mount,victim,closing,pressing);
            }, striker?.tpl.design.chassis === 'mantis');
            else this.afterPose.push(emit);
            break;
          }
          default: fx.impact(e.x, yh, e.y, 0.1 + s * 0.35, true, tdx, tdz); break;
        }
        break;
      }
      case 'explode': {
        this.lastBlast = { x: e.x, y: e.y, r: e.radius, moduleId:e.moduleId };
        const st = poweredStyle(e.moduleId,e.energy);
        // A belt or a six-shell salvo delivers a succession of small
        // charges. Upgrading one must not turn every shot into a second
        // long-lived HE fireball. Grow the existing burst by its yield.
        const rapid=AUTOMATIC.has(st.fam) || e.moduleId==='barrage';
        const stock=rapid ? styleOf(e.moduleId) : st;
        const r=burstRadius(e.radius,stock.blast)*(rapid ? payloadScale(st.energy,stock.energy) : 1);
        // a cluster shell that comes down on a hull splits on its roof (its bomblets fall from there), not under the model
        const cargo = st.fam === 'cluster' && e.radius >= 1.1;
        const direct=e.round!==undefined && e.unit!==undefined ?
          this.directImpact(e.round,e.unit,!!e.shieldHit,e.x,e.y,e.moduleId,byId) : null;
        if(direct && e.shieldHit)direct.shield=true;
        if(direct)(this.detonations??=new Map()).set(e.round!,direct);
        const arrival=e.splashRound!==undefined ? this.detonations?.get(e.splashRound) : undefined;
        const roof = cargo ? arrival ?? this.impactFor(e.x, e.y, e.moduleId, byId,-1,e.splashRound) : null;
        const ground=this.surface?.height(e.x,e.y)??0;
        if (cargo) this.clusterPts.push({ x:e.x, y:e.y, t:this.time, h:roof ? roof.y : ground+.58+.25*r,
          ex:roof?.x ?? e.x, ez:roof?.z ?? e.y });
        // A close lens on a walker roof can exclude the entire ground
        // footprint. Resolve the contact before spending or culling its FX.
        const motor = motorCharge(st.def,e.radius);
        const air = !!e.air || !!(st.def?.targetsAir && !st.def.targetsGround);
        const sky = air ? direct ?? this.airBurstAt(e.x, e.y, e.radius, e.moduleId, byId) : null;
        const imp = arrival ?? (st.fam === 'bomb' ? this.landedStore(e,byId)
          : direct ?? (!sky && !motor && !cargo && st.fam !== 'flak' && EXPLOSIVE.has(st.fam)
            ? this.impactFor(e.x, e.y, e.moduleId, byId, -1, e.splashRound) : null));
        const surface = imp ?? roof;
        if(surface && !air && surfaceCharge(st.def))this.lastBlast.contact=surface;
        if (surface && e.splashRound !== undefined) (this.detonations ??= new Map()).set(e.splashRound, surface);
        const pad = e.radius + 4;
        const x = surface?.x ?? (!motor && sky ? sky.x : e.x);
        const y = surface?.y ?? sky?.y ?? ground;
        const z = surface?.z ?? (!motor && sky ? sky.z : e.y);
        // The centre of the simulation blast can be on a different
        // contour from the struck face. Classify an airburst by clearance
        // over the ground directly beneath that face.
        const bed=surface ? this.surface?.height(x,z)??ground : ground;
        if (this.offscreen(x, z, pad, y) && (!surface || air || this.offscreen(e.x, e.y, pad))) {
          fx.trauma = Math.min(1, fx.trauma + .02);
          break;
        }
        if (this.battle && !air && !e.shieldHit && !surface?.shield && st.energy>=450 && e.radius>=2 && !st.def?.stun && this.cam.k>12) {
          // Only the portion of the wave that reaches the deck can
          // lift a neighbouring hull. A burst high on a Titan dissipates.
          const radius=e.radius*1.65, altitude=Math.max(0,y-bed);
          const footprint=radius*radius-altitude*altitude;
          if(footprint>0)pressureKick(this.bu.values(),this.time,x,z,Math.sqrt(footprint),
            st.energy*1.8*(1-altitude/radius));
        }
        if (motor) {
          // One detonation per casing. A near miss has no entry face,
          // even if its splash also struck a nearby aircraft.
          const stock = styleOf(e.moduleId);
          const size = burstRadius(e.radius, stock.blast) * payloadScale(st.energy, stock.energy) * (air ? .8 : 1);
          const face = e.shieldHit ? undefined : direct ?? undefined;
          fx.explosion(x, z, size, 'fire', Math.max(bed, y - .1 - .3 * size), !air && !e.shieldHit, air ? .7 : 1, undefined,
            air || !!direct || !!e.shieldHit, direct??undefined);
          if (!air) fx.aoeRing(e.x, 0, e.y, e.radius);
          if (st.fam === 'incend') {
            if (face) fuelImpact(fx, x, y, z, -face.nx, -face.nz, true);
            else if (!direct && !air && !e.shieldHit) fx.fireSplash(x, z, size * .8);
          }
          break;
        }
        // an air burst (a round fired at aircraft: a flak shell's proximity burst, an AA missile striking a flyer) goes
        // off at the aircraft's altitude on the hull it caught, and nothing of it reaches the ground: no damage ring,
        // scorch, dust or shock ring under it
        if (sky) {
          const at = sky;
          if (e.moduleId==='skyfortress') {
            const stock=styleOf(e.moduleId);
            flakCurtain(fx,at.x,at.y,at.z,burstRadius(e.radius,stock.blast)*payloadScale(st.energy,stock.energy));
          } else if (e.moduleId==='missilebattery') salvoHit(fx,at.x,at.y,at.z,true,true,payloadScale(st.energy,st.def?.damage),direct);
          else if (st.fam === 'flak') fx.flakBurst(at.x, at.y, at.z, r, (st.def?.caliber ?? 0.5) >= 0.8);
          else if (rapid || e.radius < 0.6) fx.pop(at.x, at.y, at.z, r * 0.8, RAMPS.fire, false);
          else fx.explosion(at.x, at.z, r * 0.8, st.fam === 'plasmaOrb' || st.fam === 'plasma' ? 'plasma' : st.fam === 'empOrb' || st.fam === 'chain' ? 'emp' : 'fire', at.y - 0.1 - r * 0.25, false, 0.7, undefined, true);
          break;
        }
        // a round that burst on a hull goes off where its drawn flight met the hull's hit box (the side it flew into, or
        // the roof it came down on), not on the ground at the sim's burst point inside / under the model: the warhead's
        // blast on the plate and the fireball around it. (The cargo shell of a cluster round splits in the air.)
        let ex = e.x, ez = e.y, ey = ground;
        if (st.fam==='bomb' && st.def) {
          gravityImpact(fx,e,st.def,r,plateCharge(st.energy,st.blast),imp,drop);
          break;
        }
        if (st.fam==='grenade') {
          // Impact stores travel into the target. The fragment cone
          // needs the reverse bearing on a side hit and up on a roof.
          const face=imp && !imp.top ? imp : null;
          fragmentation(fx,imp?.x??e.x,imp?.y??ground,imp?.z??e.y,e.radius,
            face ? -face.nx : 0,face ? -face.nz : 0,payloadScale(st.energy,st.def?.damage),imp?.top);
          break;
        }
        if (e.moduleId==='concussion') {
          this.pressure.strike(fx,e.x,e.y,e.radius,this.time,imp,payloadScale(st.energy,st.def?.damage));
          break;
        }
        if (e.moduleId==='siegeplasma') {
          fx.aoeRing(e.x,0,e.y,e.radius,true);
          const stock=styleOf(e.moduleId);
          plasmaImpact(fx,imp?.x??e.x,imp?.y??ground,imp?.z??e.y,burstRadius(e.radius,stock.blast),
            imp?.nx,imp?.nz,payloadScale(st.energy,stock.energy));
          break;
        }
        // Give each heavy payload a single physical strike.
        // The damage boundary stays centred on the simulation's splash.
        if (st.fam==='cluster' || e.moduleId==='missilebattery' || e.moduleId==='doomsday' || e.moduleId==='tactnuke') {
          fx.aoeRing(e.x,0,e.y,e.radius);
          const at=cargo ? roof : imp;
          const x=at?.x ?? e.x, y=at?.y ?? ground, z=at?.z ?? e.y;
          // Rate each child against its own casing, not the carrier charge.
          const rated=!cargo && st.def?.cluster ? st.def.cluster.damage : st.def?.damage;
          const load=payloadScale(st.energy,rated);
          if (cargo) splitCarrier(fx,x,at?.y??0,z,r,load);
          else if (e.moduleId==='tactnuke') nuclearHit(fx,x,y,z,e.radius,load);
          else if (e.moduleId==='doomsday') incendiaryHit(fx,x,y,z,burstRadius(e.radius,styleOf(e.moduleId).blast),load,at);
          else salvoHit(fx,x,y,z,e.moduleId==='missilebattery',!!e.shieldHit || y-bed>Math.max(.62,r),load,at);
          break;
        }
        if(st.fam==='apc'||st.fam==='he'){
          fx.aoeRing(e.x,0,e.y,e.radius);
          const siege=e.moduleId==='siege240';
          if(!siege && st.fam==='apc'){
            // 75 and 120 mm solid shot. The direct hit owns the entire
            // flash. A near miss can only throw up soil at the burst.
            if(e.round===undefined || e.unit===undefined)fx.pop(e.x,ground,e.y,r*.7);
            else if(direct && !e.shieldHit)fx.piercePlate(direct.x,direct.y,direct.z,direct.nx,direct.nz,
              this.projRec.get(e.round)?.dy??0,contactPower(st.s,st.blast));
            break;
          }
          // One detonation, vented out of the contacted face. Only the
          // siege shell peels metal. Twin HE carries a pressure front.
          const face=e.shieldHit ? undefined : direct??undefined;
          const height=Math.max(bed,y-.1-.3*r);
          fx.explosion(x,z,r*(siege ? 1.34 : 1.02),'fire',height,!e.shieldHit,siege ? .88 : .78,
            undefined,!!e.shieldHit || y-bed>Math.max(.62,r),direct??undefined);
          if(!siege)fx.shockwave(e.x,e.y,r*1.1);
          else if(face)spall(fx,x,y,z,face.nx,face.nz,false,payloadScale(st.energy,st.def?.damage));
          else if(!direct && !e.shieldHit)fx.dirtGeyser(x,z,r*.71);
          break;
        }
        // An orb discharging into armor leaves less of its energy in
        // the surrounding gas. Keep the damage ring at its full radius.
        const cloud=imp && !e.shieldHit && pulseWeapon(e.moduleId) ? .72*r : r;
        if (imp) {
          if (!rapid && !imp.shield && EXPLOSIVE.has(st.fam)) {
            const kind=st.fam==='plasmaOrb' ? 'plasma' : st.fam==='empOrb' ? 'emp' : 'he';
            fx.warheadHit(imp.x,imp.y,imp.z,imp.nx,imp.nz,plateCharge(st.energy,st.blast),kind,
              st.def?.category==='artillery' || imp.y-bed>Math.max(.62,r));
          }
          ex = imp.x; ez = imp.z;
          ey = Math.max(bed,imp.y-.1-(imp.top || imp.shield ? 0 : .3*cloud));
        }
        // the area the blast actually damaged (the sim's splash radius), marked on the ground
        if (st.fam !== 'pd') fx.aoeRing(e.x, 0, e.y, e.radius, st.fam === 'plasmaOrb' || st.fam === 'plasma' || st.fam === 'empOrb' || st.fam === 'chain');
        switch (st.fam) {
          case 'mg': case 'hmg': case 'gatling': case 'ac': case 'twinmg': case 'shotgun': case 'sniper':
            fx.pop(ex, imp?.y??ey, ez, r * 0.8); break; // autocannon HE round: a sharp little pop
          case 'mortar': case 'howitzer':
            fx.explosion(ex,ez,r,'fire',ey,!imp?.shield,1,undefined,!!imp,imp??undefined);
            if(!imp)fx.dirtGeyser(e.x,e.y,r*.7);
            break;
          case 'firebomb': fx.pop(ex, imp?.y??ey, ez, r * 0.8, RAMPS.ember, !imp); break; // the burning patch ('fireField') follows
          case 'flak': { const at = this.airBurstAt(e.x, e.y, e.radius, e.moduleId, byId); fx.flakBurst(at.x, at.y, at.z, r, (st.def?.caliber ?? 0.5) >= 0.8); break; }
          case 'plasmaOrb': case 'plasma': fx.explosion(ex, ez, cloud, 'plasma', ey); break;
          case 'empOrb': case 'chain': {
            fx.explosion(ex, ez, cloud, 'emp', ey, false, 0.7);
            for (let i = 0; i < 4; i++) fx.arcs(ex, ey + 0.3, ez, r * 0.8, r * 0.8);
            break;
          }
          case 'pd': fx.pop(e.x, 1, e.y, 0.25, RAMPS.fire, false); break;
          case 'melee':
            // The primary hit already emits from the moving contact tool.
            // Splash damage must not produce a second spark at hull centre.
            if (this.toolOrigin?.moduleId === e.moduleId) break;
            if (st.def?.visual === 'hammer' || st.def?.visual === 'ram') {
              fx.shockwave(e.x,e.y,r);
              fx.dustPuff(e.x,e.y,r);
            }
            break;
          default: fx.explosion(ex, ez, r, 'fire', ey); break;
        }
        break;
      }
      case 'death': {
        const v = this.bu.get(e.unit);
        const vis = !this.victimOutside(e.x, e.y, v?.posed ? v.rig : undefined);
        const lv = e.wreck, sz = e.size;
        // the hull's team paint: its debris and scrap show it
        const du = byId.get(e.unit);
        const paint = du ? this.paintOf(du.side) : undefined;
        // An intact wreck or a tumbling aircraft retains this very rig.
        // Vaporized and culled targets have no plate to sample.
        if (v?.posed && lv<3 && (!e.flying || vis) && v.opticalAt!==undefined && this.time-v.opticalAt<1)
          (this.opticalBodies??=new WeakMap()).set(v.rig,e.unit);
        // A different weapon can finish the target during the same batch.
        const breach=e.kind==='energy' && v?.opticalAt===this.time && v.breach?.moduleId===e.moduleId ? v.breach : undefined;
        // The struck deck owns its cook-off, including delayed stages.
        // A splash casualty beside the column still has its own wreck.
        const roof=this.lastBlast?.contact?.unit===e.unit && this.lastBlast.moduleId===e.moduleId
          ? this.lastBlast.contact : undefined;
        const charge=vis && v?.posed && !e.flying && sz>=3 ? hullCharge(v.rig) : undefined;
        let falling: WreckDamage | undefined;
        // aircraft not blown to bits catch fire and fall out of the sky (syncFallers flies them down)
        if (e.flying && v && lv < 3 && vis && v.posed) {
          this.bu.delete(e.unit);
          this.startFall(e, v, du, breach);
          break;
        }
        if (vis) {
          const y = e.flying ? (v ? flyHeight(v.rig.S, v.rig.jet) + 0.2 + v.rig.midY + (du?.flightLift??0) : 1) : roof?.y??this.surface?.height(e.x,e.y)??0;
          // the blast grows with the destruction: a perforated hull just coughs fire, a vaporised one goes up whole
          const severed=e.moduleId==='annihilator' && !!v;
          // A light hull hit by a beam vents above the road. Its wreck
          // already owns the patch underneath it, including on replay.
          const scorch=!(e.kind==='energy' && sz===1 && lv<3 && !e.flying);
          if (severed) {
            const c=v.rig.cut;
            c?.pose(this.time,e.x,e.y,du?.angle??0,v.rig.L,v.rig.W);
            const p=breach?.point;
            fx.cutThrough(p?.x??c?.x??e.x,p?.y??y+.59*v.rig.height,p?.z??c?.z??e.y,
              c?.axis??v.strikeAngle??du?.angle??0,c?.radius??.45);
          }
          // The shell already lit the ground. Vent the individual hulls
          // without a second light pool or a chain of delayed cook-offs.
          const at=charge?.point??roof;
          if (sharedBlast) fx.pop(at?.x??e.x, at?.y??y+.16*sz, at?.z??e.y, .28 + .17 * sz + .055 * lv, RAMPS.fire, false);
          else if (lv>0) {
            // A vaporized rig returns to the pool. Its magazine flash
            // must keep the final position even if another unit spawns.
            const body=lv<3 ? v?.rig : undefined;
            const site=charge??roof?.plate;
            const deck=site && (()=>body ? site.pose(body) : site.point);
            // A bracing arm changes when the knees will touch. Solve
            // that stop before timing the secondary magazine failure.
            if (charge && body && sz>=4 && body.tpl.design.mobility==='titanlegs')
              falling=this.toWreck(e.unit,body,e.x,e.y,du?.angle??0,lv,e.kind,false,0,charge,!!roof);
            const delay=fx.bigExplosion(e.x,e.y,e.flying ? Math.max(1,sz*.8) : sz+(lv-1)*.6,y,paint,e.flying||!!roof,deck,scorch,falling?.landAt);
            if (!e.flying && sz>=4) {
              // The stage count depends on the local heat and quality.
              if (delay) this.shake.add(e.x,e.y,sz*.9,delay);
              if (this.battle && this.cam.k>12) pressureKick(this.bu.values(),this.time,e.x,e.y,sz*1.7,sz*420);
            }
          }
          // A perforated walker vents through the entry wound. Never
          // detonate the same optical hit at the road below its feet.
          if (!severed) {
            if (breach) fx.warheadHit(breach.point.x,breach.point.y,breach.point.z,0,0,breach.charge,'plasma',true);
            else if (lv===0 || e.kind==='energy') {
              const radius=lv===0 ? .45+sz*.4 : .5+sz*.45;
              const entry=at && {y:at.y,nx:0,nz:0,top:false,internal:true};
              fx.explosion(at?.x??e.x,at?.z??e.y,radius,e.kind==='energy'?'plasma':'fire',y,
                lv===0 && e.kind!=='kinetic',lv===0 ? .7 : .6,lv===0 ? paint : undefined,e.flying||!!roof,entry,scorch);
            }
          }
          if (lv === 3 && !sharedBlast) {
            if(!roof)fx.dirtGeyser(e.x,e.y,.6+sz*.4);
            fx.trauma = Math.min(1, fx.trauma + 0.1 + sz * 0.04);
          }
        }
        // blown apart: torn scrap all around (aircraft rain theirs onto the ground below)
        if (lv >= 2) {
          const r0 = v?.rig.radius ?? 0.3 + sz * 0.3;
          // The shell already throws up soil and kicks the camera. Keep
          // a few torn plates at each casualty instead of burying the squad.
          const scraps=sharedBlast ? (lv===3 ? 5 : 3) : Math.round((lv===3 ? 10 : 5)+sz*(lv===3 ? 5 : 2.5));
          fx.scatter(e.x,e.y,e.flying ? 1.2 : .2+(this.surface?.height(e.x,e.y)??0),scraps,r0*(lv===3 ? 3.2 : 2)+.4,
            sharedBlast ? .16 : .14+sz*.07,e.kind==='energy' ? .5 : 0,paint);
        }
        if (falling) break;
        if (v && !e.flying) this.toWreck(e.unit, v.rig, e.x, e.y, du?.angle ?? 0, lv, e.kind,false,0,charge,!!roof);
        else if (v) { this.layer.release(v.rig); this.bu.delete(e.unit); }
        break;
      }
      case 'heal': {
        const v = this.bu.get(e.unit);
        // culled / never-drawn rigs keep a stale (or origin) transform: only units drawn last frame sparkle
        if (v) {
          v.healT = this.time;
          v.repairAt=this.time; v.repair=undefined; v.repairPending=true;
        }
        break;
      }
      case 'leap': {
        const v = this.bu.get(e.unit);
        if (v?.posed) fx.dustPuff(v.rig.root.position.x, v.rig.root.position.z, 0.5 + v.rig.S * 0.2);
        break;
      }
      case 'smoke':
        fx.smokeScreen(e.x, e.y, e.radius, e.duration);
        break;
      case 'fireField':
        if (e.rad) fx.radField(e.x, e.y, e.radius, e.duration);
        break;
      default:
    }
  }

  /** The final shot determines which side collapses and where the wreck burns.
   *  A seek restores the settled, cooled pose without replaying the blast. */
  private toWreck(id: number, rig: Rig, x: number, y: number, angle: number, lv: WreckLevel, kind: DeathKind, catchUp = false, nose = 0, charge?:ArmorSocket, roof=false): WreckDamage | undefined {
    const last=this.bu.get(id), incoming=last?.strikeAngle;
    this.bu.delete(id);
    const S = rig.S;
    const hx = rig.L * 0.5, hz = rig.W * 0.5;
    const fire = catchUp ? 0 : kind === 'fire' ? 5 + S * 2 : kind === 'explosive' && lv >= 1 ? 2 + S * lv : kind === 'energy' && lv >= 1 ? 1.5 + S : kind === 'energy' && rig.cut ? 1.1+.37*S : 0;
    // (a whole hull smokes too: a thin column out of its holes for a good while)
    const smoke = catchUp ? 0 : (14 + S * 5) * (lv === 3 || kind === 'kinetic' ? 0.5 : kind === 'fire' ? 1.4 : 1);
    if (lv === 3) {
      this.layer.release(rig);
      if(!roof)this.fx.scorchMark(x, y, 0.3 + rig.radius * 0.75);
      this.wrecks.push({ rig: null, x, z: y, smoke, S, fire: 0, seed: 0, hx, hz, deck: .1+(this.surface?.height(x,y)??0), lv, smoke0: smoke, ang: angle, born: this.rt * DT });
      return;
    }
    const settle=!!charge || (this.opticalBodies?.get(rig)===id && (rig.S>=4 || Math.max(rig.L,rig.W)*this.cam.k>=24));
    rig.surface = this.surface;
    const damage = cripple(rig, id, x, y, angle, lv, kind, incoming, nose, catchUp, settle);
    if(kind==='kinetic' && rig.S>=3){
      // Ordinary shells already have a socket. Penetrators resolve
      // after the weapon pose while this same wreck still owns the rig.
      damage.puncture=last?.fatalPlate;
      const hit=this.railOrigin?.hits.at(-1);
      if(hit?.finalBody===rig)hit.wreck=damage;
    }
    const deck = charge ? Math.max(.1,charge.pose(rig).y) : wreckDeck(rig);
    // A pinhole in an elevated hull cannot ignite the road. An aircraft
    // already left its mark where the wing or the nose hit the ground.
    if (!roof && S===1 && kind==='energy' && !rig.flying)
      this.fx.scorchMark(x, y, .7*Math.min(hx,hz));
    else if (!roof && !rig.flying && (kind!=='energy' || lv!==0 || S<3))
      this.fx.scorchMark(damage.x, damage.z, Math.max(.18, damage.radius * 1.9));
    this.wrecks.push({ id, rig, x, z: y, smoke, S, fire, damage, charge, seed: damage.seed, hx, hz, deck, lv, smoke0: smoke, ang: angle, born: this.rt * DT });
    return damage;
  }

  destroy(): void {
    this.surface?.texture.dispose();
    this.controls.destroy();
    this.outline.dispose();
    if (typeof window !== 'undefined') {
      if (this.onKey) { window.removeEventListener('keydown', this.onKey); window.removeEventListener('keyup', this.onKey); }
      if (this.onBlur) window.removeEventListener('blur', this.onBlur);
    }
    // Free this renderer's GPU copies of everything it drew. Many of these resources are module-level caches shared by
    // every view (terrain builds, unit materials / geometry, look materials); the renderer registers 'dispose' listeners
    // on them that would otherwise keep each destroyed renderer + its WebGL context alive for the rest of the session.
    // Only one view lives at a time (screens are destroyed before the next is built) and the next one has its own context,
    // so this costs nothing: the CPU-side data stays and is uploaded again on first use.
    const done = new Set<object>();
    const free = (o: { dispose(): void } | null | undefined) => { if (o && !done.has(o)) { done.add(o); o.dispose(); } };
    const visit = (obj: THREE.Object3D) => obj.traverse((o) => {
      const m = o as THREE.Mesh;
      free(m.geometry);
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const mat of mats) {
        for (const v of Object.values(mat)) if ((v as THREE.Texture)?.isTexture) free(v as THREE.Texture);
        // own uniforms (ShaderMaterial) and the renderer's per-material ones (e.g. three's global DFG LUT)
        const ru = (this.renderer.properties.get(mat) as { uniforms?: Record<string, THREE.IUniform> }).uniforms;
        for (const un of [(mat as THREE.ShaderMaterial).uniforms, ru]) {
          if (un) for (const u of Object.values(un)) if ((u?.value as THREE.Texture)?.isTexture) free(u.value as THREE.Texture);
        }
        free(mat);
      }
    });
    try {
      visit(this.scene); visit(this.ui.scene);
      if (this.scene.environment) free(this.scene.environment);
    } catch { /* best effort */ }
    this.layer.dispose();
    this.wreckHardware.dispose();
    this.scatter.dispose();
    this.ruts.dispose();
    this.lift.dispose();
    this.post.shimmer?.dispose();
    this.groundCache.dispose();
    this.fx.dispose();
    this.shields.dispose();
    this.renderer.dispose();
    try { this.renderer.forceContextLoss(); } catch { /* */ }
  }
}

const BLACK = [0, 0, 0] as const;
const WHITE = [1, 1, 1] as const;
const RED = rgb('#ff3a2a');
const YELLOW = rgb('#ffd24a');
const GOLD = rgb('#ffd24a');
const SHIELD_COL = rgb('#8fe0ff');
const PARA_COL = rgb('#4aa8ff');
const ICE_HI = rgb('#e6f6ff');
const ICE_LO = rgb('#7fd0ff');
const JAM_COL = rgb('#ffb02a');
const BAR_COL = [rgb(TEAM_PAL[0].bar), rgb(TEAM_PAL[1].bar)] as const;
type RGB = readonly [number, number, number];
void templateKey;
