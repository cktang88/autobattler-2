// Battle simulation contract. Implemented in src/shared/sim/battle.ts; consumed by
// match.ts (headless resolution), the server, and the client renderer (live playback).
//
// Determinism: given identical BattleInput the sim MUST produce identical results on any JS engine
// run. Use makeRng(input.seed) only; iterate units in stable (array) order; no Date/Math.random.

import type { Design, Placement, Side, UnitStats } from '../types.ts';
import type { BombFlight } from './artillery.ts';

export const TICK_RATE = 20; // ticks per second
export const DT = 1 / TICK_RATE;
/** Held targets remain valid out to this multiple of range. Piercing rails travel this far too. */
export const RANGE_KEEP = 1.08;
export const MAX_TICKS = TICK_RATE * 180; // 180s battle cap (480 x 460 m field)

/** What dealt a killing blow, for the wreck's look: bullets/rails/blades perforate, explosives tear apart and scatter,
 *  energy melts, fire (burn ticks, fire fields) chars, crush flattens. */
export type DeathKind = 'kinetic' | 'explosive' | 'energy' | 'fire' | 'crush';
/** 0 intact (perforated) hull, 1 burnt and broken, 2 broken apart into pieces, 3 blown to smithereens (scorch + debris) */
export type WreckLevel = 0 | 1 | 2 | 3;
const WRECK_KIND_K: Record<DeathKind, number> = { kinetic: 0.75, explosive: 1.3, energy: 1, fire: 0.5, crush: 0.45 };

/** Destruction level of a wreck from the killing blow: a unit chewed up by many small hits leaves a whole hull, one
 *  giant hit (nuke, doomsday shell, mass driver slug) leaves next to nothing. `hit` and `overkill` are in max hp;
 *  `heft` scales for the weapon's class (titan weapons tear apart even what a small fraction of their hit kills). */
export function wreckLevel(hit: number, overkill: number, kind: DeathKind, heft = 1): WreckLevel {
  const s = (0.55 * hit + 0.45 * overkill) * WRECK_KIND_K[kind] * heft;
  return s < 0.12 ? 0 : s < 0.45 ? 1 : s < 1.8 ? 2 : 3;
}

export interface SideInput {
  /** the player's deck; placements reference these by id */
  designs: Design[];
  units: Placement[];
}

export interface BattleInput {
  seed: number;
  sides: [SideInput, SideInput];
  /** tug of war (shared/tug.ts): an endless fight that blocks join mid-battle (Battle.spawnBlock); it ends only when
   *  a side's core (Battle.cores) is destroyed, and units ignore enemies far off their lane and march on the core */
  tug?: boolean;
}

export interface MountState {
  moduleId: string | null;
  /** World angle of the mount in radians (0 = +x, PI/2 = +y). On a
   * shared walker this is the waist for the lead gun and the actual
   * direction of each independently driven wrist. */
  angle: number;
  /** Tuned ground-artillery velocity used to lay the physical tube. */
  arcSpeed?: number;
  /** A lower plate selected while tracking a tall target at close range. */
  aimHeight?: number;
  /** Continuous cutting channel on target. Absent while the beam is off. */
  focus?: number;
  /** Visible low-power line between adjacent contacts. The last paid
   * pulse ends on 'from'. No damage or status is applied in transit.
   * Times are in ticks, in the same clock as transmission. */
  guide?: {
    from:number; target:number; start:number; end:number;
    /** Retain the most recent sample for a viewer joining mid-sweep. */
    previous: NonNullable<MountState['transmission']>;
  };
  /** Visual snapshot between damage samples. Both ticks use Battle.tick
   * after step(). The last emitted energy belongs to beam.focus, while
   * the mount's focus can keep rising between samples. */
  transmission?: {
    target: number;
    start: number;
    tick: number;
    beam: Extract<BattleEvent, { t: 'beam' }>;
    rail?: {
      shot: Extract<BattleEvent, { t: 'fire' }>;
      hits: Extract<BattleEvent, { t: 'hit' }>[];
    };
  };
  /** seconds until it can fire again */
  cooldown: number;
  /** 0..1 visual recoil / muzzle flash, decays after firing */
  flash: number;
  /** uid (SimUnit.id) currently targeted, or -1 */
  target: number;
  /** shots left in the magazine (weapons with a magazine only) */
  ammo?: number;
  /** Cells emptied in this rack cycle, including rounds already lost in flight. */
  firedTubes?: number;
  /** true while the magazine reloads */
  reloading?: boolean;
}

/** Last contact feeding the dominant burn. Horizontal offsets are in
 * cells in the victim's frame, so a replay can join after the shot. */
export interface BurnSpot {
  x: number; y: number;
  moduleId: string;
  ground: boolean;
  tick: number;
  /** The direct jet can reach this plate during its launch tick. */
  src?: number;
  mount?: number;
  aimHeight?: number;
}

/** One visible fire on a large vehicle. It has no separate damage clock. */
export interface BurnSite extends BurnSpot {
  /** Stable on this victim, even when new fuel refreshes the site. */
  id: number;
  /** First completed battle tick on which this fire is gone. */
  until: number;
  /** SimProjectile.id of the latest direct hit, absent for splash and terrain. */
  parcel?: number;
  /** Last on-anchor hit while testing whether a jet is sweeping onto another plate. */
  nearTick?: number;
}

/** Direction of a disabling hit in the victim's frame. Remains usable
 * after a turn, a replay seek, or time spent outside the camera. */
export interface StatusSpot {
  x: number; y: number;
  top: boolean;
  tick: number;
  moduleId: string;
}

export interface SimUnit {
  /** unique within the battle */
  id: number;
  side: Side;
  /** Placement.uid on its owner's board */
  uid: number;
  design: Design;
  stats: UnitStats;
  level: number;
  /** world center, cells */
  x: number;
  y: number;
  /** body heading, radians */
  angle: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  alive: boolean;
  flying: boolean;
  /** true while its own locomotion moved it this tick (for wheel/leg animation; being shoved aside does not count) */
  moving: boolean;
  /** distance travelled so far (drives tread/leg animation phase) */
  odometer: number;
  /** 0..1 height while leaping (jump legs); 0 otherwise */
  leap: number;
  /** Clearance above nominal flight height, including low-mounted ordnance. */
  flightLift?: number;
  /** Radians at the end of the fixed movement step, including off-screen flight. */
  flightRoll?: number;
  flightPitch?: number;
  mounts: MountState[];
  /** recent damage taken, 0..1 decaying (hit flash) */
  hitFlash: number;
  /** The hit has its own local light. Keep this with the flash across replay seeks and skipped events. */
  localHit?: boolean;
  /** seconds of paralysis remaining (can't move, turn or fire) */
  stun: number;
  /** paralysis damage (Zero-K style): stun weapons pile it up; above maxHp the unit is stunned until it drains back */
  para: number;
  paraSpot?: StatusSpot;
  /** current slow fraction 0..0.6 (reduces move speed and fire rate) */
  slow: number;
  slowSpot?: StatusSpot;
  /** seconds of burning remaining */
  burning: number;
  burnSpot?: BurnSpot;
  /** Independently expiring armor contacts. Damage still uses the dominant burn. */
  burnSpots?: BurnSite[];
  /** seconds remaining during which it can't fire (but can move) */
  disarm: number;
  disarmSpot?: StatusSpot;
  /** true while enemies can't target it (cloak not revealed) */
  cloaked: boolean;
  /** reactive armor charges left */
  reactive: number;
  /** projected shield from allied shield domes (absorbed after the unit's own shield) */
  auraShield: number;
  maxAuraShield: number;
}

export interface SimProjectile {
  id: number;
  /** Per body, including level and overcharge. A pellet or cluster
   * child carries only its own energy. Shared with collision resolution. */
  dmg?: number;
  side: Side;
  moduleId: string;
  kind: 'bullet' | 'shell' | 'rocket' | 'missile' | 'flame' | 'arc' | 'orb';
  x: number;
  y: number;
  /** height above ground in cells (arc shells, missiles) */
  z: number;
  /** travel heading, radians */
  angle: number;
  /** 0..1 progress to impact (useful for arcs) */
  progress: number;
  /** Elapsed simulation seconds since launch for non-arc projectiles. */
  age?: number;
  /** Guided rounds carry their climb profile between simulation samples. */
  lofted?:boolean;
  loft?:number;
  total?:number;
  /** shooter (SimUnit.id) and its mount index, so the view can launch the round from that barrel's tip */
  src?: number;
  mount?: number;
  /** Render metadata. Pellets share one discharge. Secondary fragments originate at the split. */
  shot?: number;
  /** One-based count from this gun, including misses. A replay can start mid-belt. */
  belt?: number;
  /** Barrel speed at discharge, only on ammunition from a rotary gun. */
  rotary?: number;
  /** Zero-based cell of a multi-round rocket or missile rack. */
  rackTube?: number;
  /** Fixed at separation. Independent of the aircraft after release. */
  drop?:BombFlight;
  aimUnit?: number;
  /** Current guidance lock. A jammed seeker flies on to its last fix. */
  target?: number;
  /** A lower armor contact when the normal torso aim is obstructed. */
  aimHeight?: number;
  bomblet?: boolean;
  /** arc shells: launch point, aim point (cells) and apex height above the straight line between them (the sim flies
   *  z = 4 arcH k (1 - k) over a straight ground track) */
  sx?: number; sy?: number; tx?: number; ty?: number; arcH?: number;
}

/** The disabled casing. Keep it separate from the defensive laser's own output.
 * A round intercepted on release has no prior flight sample in the renderer. */
export interface Intercept {
  id: number;
  moduleId: string;
  energy: number;
  height: number;
  airTarget?: number;
  launch?: { src: number; mount: number; shot?: number; tube?: number };
}

export type BattleEvent =
  | { t: 'fire'; unit: number; mount: number; moduleId: string; x: number; y: number; angle: number; aimX?:number; aimY?:number; aimHeight?:number; target?:number; shot?:number; energy?:number; raking?:true }
  /** Capture shield interception per ray or hop, even when that pulse drains the field.
   * Energy is emitted damage after weapon modifiers, before mitigation or overkill.
   * Repair and point defence beams have no damage sample. */
  | { t: 'beam'; target?: number; splitFrom?: number; focus?: number; energy?: number; moduleId: string; x1: number; y1: number; x2: number; y2: number; side: Side; unit?: number; mount?: number; shieldHit?: true; aimHeight?:number; intercept?: Intercept }
  | { t: 'chain'; moduleId: string; points: { x: number; y: number; target?: number; shieldHit?: true; energy?: number }[]; side: Side; unit?: number; mount?: number; aimHeight?:number }
  /** Only the direct victim owns a fuel parcel. Burn and fallout pulses
   * carry burnTick because neither has an incoming round. */
  | { t: 'hit'; unit: number; damage: number; energy?:number; shieldHit: boolean; x: number; y: number; moduleId: string; burnTick?: true; fuelParcel?: number;
      /** ID of the arcing projectile whose burst reached this unit. */
      splashRound?: number;
      /** Blast reached this neighbour without the projectile touching it.
       * Arcing shots resolve their own contact via splashRound instead. */
      indirect?: true;
      /** Direct trajectories include rounds spent before the first display sample. */
      round?: { id: number; src: number; mount?: number; angle: number; aimUnit?: number; shot?: number; splash?: number; belt?: number; rotary?: number } }
  /** air: the blast went off in the air (a round fired at aircraft, e.g. a flak proximity burst): only flyers are hit,
   *  and the renderers draw it at the aircraft's altitude with no mark on the ground (absent for ground bursts) */
  | { t: 'explode'; x: number; y: number; radius: number; moduleId: string; energy?:number; air?: true; intercept?: Intercept;
      /** Match a tracked projectile's own direct hit to its burst, excluding splash victims. */
      round?: number; unit?: number; shieldHit?: true;
      /** Area fire has no direct victim. The separate projectile ID
       * keeps the contacts of a shared release in their own lanes. */
      splashRound?: number; shot?: number }
  | { t: 'heal'; unit: number; amount: number; from: number }
  /** overkill / hit: how far below 0 hp the killing blow went, and that blow's size (after armour), both in max hp;
   *  kind: what killed it; wreck: WreckLevel derived from the three (visual only) */
  | { t: 'death'; unit: number; x: number; y: number; size: number; flying: boolean; moduleId: string; overkill: number; hit: number; kind: DeathKind; wreck: WreckLevel }
  | { t: 'leap'; unit: number }
  | { t: 'smoke'; x: number; y: number; radius: number; duration: number }
  /** a firebomb's burning patch on the ground (ModuleDef.fireField); lasts `duration` s */
  | { t: 'fireField'; x: number; y: number; radius: number; duration: number; moduleId: string; rad?: boolean }
  | { t: 'end'; winner: Side | -1 };

/** A unit's combat record over one battle (accounting only: the fight never reads it). Damage counts shields too. */
export interface UnitTally {
  /** damage dealt to enemies; dealtAir is the part dealt to flying ones */
  dealt: number;
  dealtAir: number;
  /** damage taken from any source; shieldTaken is the part its own / dome shields soaked */
  taken: number;
  shieldTaken: number;
  /** hp repaired on allies (repair beams, repair aura) */
  healed: number;
  /** SimUnit.ids of the enemies it landed the killing blow on */
  kills: number[];
  /** SimUnit.id of the enemy that killed it, or -1 */
  killedBy: number;
  /** tick it died, or -1 while alive */
  deathTick: number;
  /** dealt and kills split by the module that did it (weapon id; burns count for the igniting weapon, death blasts for
   *  the blast module, 'crush' for running enemies over) */
  byWeapon: Record<string, { dealt: number; dealtAir: number; kills: number[] }>;
}

export interface BattleSummary {
  winner: Side | -1;
  ticks: number;
  /** surviving Placement.uids per side */
  survivors: [number[], number[]];
  /** per side: fraction (0..1] of each surviving placement uid's units still alive (squads); keys = survivors */
  aliveFraction: [Record<number, number>, Record<number, number>];
  /** total damage dealt by each side */
  damageDealt: [number, number];
}
