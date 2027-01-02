// Deterministic battle simulation. Fixed tick (DT), seeded RNG only, stable iteration order.
//
// Layout: `units` (public SimUnit) is indexed by SimUnit.id; `ints` holds the matching internal state.
// Each tick: weapons (targeting, turrets, firing) -> movement -> spatial hash -> separation/crush ->
// auras -> projectiles -> bookkeeping -> end check.

import { aboveStop, clearBearing, insideOrbit, laneOpen, raceBearing, slewRace, stationLanes, withinSaddle, wristBearing, type FireLanes } from './fireControl.ts';
import { artilleryRise, bombDrift, cruiseLoft, descent, fallTime, type BombFlight } from './artillery.ts';
import { mechLoad, slewStep } from '../mechLoad.ts';
import { prismFan, prismFraction } from './prism.ts';
import { advanceBank, flightBank, flyHeight, type FlightBank } from './flightBank.ts';
import { Overflight } from './overflight.ts';
import { laneHeights, laneLayer, type BoreOrbit, type Elevation, type MountStops, type Saddle, type Sweep } from './lanes.ts';
import { CHASSIS, CHASSIS_BY_ID, MOBILITY_BY_ID, MODULE_BY_ID } from '../parts.ts';
import { stationOffsets, stationStops } from './stations.ts';
import { approxTurretD, bodyScale, hullK } from '../mountgeo.ts';
import { railSpan, railWindow } from './rail.ts';
import { hullRole } from '../hullRoles.ts';
import { assaultRig, MELEE_SPRINT } from '../assault.ts';
import { meleeFoot, toolTravel } from './melee.ts';
import { isMeleeOnly, combatModules, SPLASH_EDGE, dodgeChance, tunedWeapon, airRole, computeStats, standoffOrbit, damageKinds, stackedBonuses, defaultOrders, isValidDesign, levelMult, turretTurnRate, weaponDps } from '../stats.ts';
import { DEPLOY_D, FIELD_H, FIELD_W, MAX_FIELD_H, MAX_FIELD_W, METERS_PER_CELL, forwardY, normSpacing, placementUnitCenters } from '../grid.ts';
import { makeRng, type Rng } from '../rng.ts';
import { CLOAK_REVEAL, REPAIR_AURA_RANGE, START_DELAYS, STANCES, TARGET_PRIORITIES } from '../types.ts';
import type { Design, ModuleDef, Side, Stance, TargetPriority } from '../types.ts';
import type { AirRole } from '../stats.ts';
import { DT, MAX_TICKS, RANGE_KEEP, TICK_RATE, wreckLevel } from './types.ts';
import type { BattleEvent, BattleInput, BattleSummary, BurnSite, BurnSpot, DeathKind, MountState, SimProjectile, SimUnit, UnitTally } from './types.ts';

// ---- tuning ----
/** Centered shots and follow-up rounds require a laid barrel (~3.4°). */
const AIM_TOLERANCE = 0.06; // rad
const RETARGET_EVERY = 0.3; // s
const GOAL_EVERY = 0.4; // s
const BURST_GAP = 0.1; // s
/** seconds without any target after which a partly spent magazine reloads (tactical reload) */
const TACTICAL_RELOAD = 1;
/** salvo impact cloud: best-of-N candidate points per round (blue-noise scatter: random, but no two rounds stack) */
const SALVO_CANDIDATES = 4;
/** salvo cloud: stretched this much along the line of fire (rockets scatter most in range) */
const SALVO_LONG = 1.3;
/** rockets: speed at ignition as a fraction of the mean (they burn and speed up; flight time is unchanged) */
const ROCKET_V0 = 0.55;
/** rockets: a rocket whose loft carries it this high (cells) overflies ground units instead of striking them */
const ROCKET_OVERFLY = 1;
/** missiles: launch speed (fraction of top speed) and the boost time to reach top speed, by class */
const MSL_V0 = 0.35, MSL_BOOST = 0.6;
const MSL_V0_SWARM = 0.45, MSL_BOOST_SWARM = 0.4;
const MSL_V0_HEAVY = 0.25, MSL_BOOST_HEAVY = 0.9;
/** missiles at least this long-ranged fly a lofted climb-cruise-dive profile */
const MSL_LOFT_RANGE = 18;
/** guided volleys: a missile goes to another target once the damage already headed at its target reaches this
 *  multiple of the target's hp + shields */
const SPLIT_MARGIN = 1.1;
/** a fresh shot is held (and the turret looks for another target) while rounds already in flight are expected to
 *  finish its target off; rechecked every this many seconds */
const OVERKILL_RECHECK = 0.3; // s
/** A live stream may walk onto the next contact without stopping the
 * feed. Beyond this gap reacquisition is a new engagement. */
const STREAM_TICKS = Math.round(.45 * TICK_RATE);
/** cells past a point-defense unit's reach within which a target still counts as covered by it (see pdCovers) */
const PD_COVER_MARGIN = 2;
/** turn-aware 'closest' / 'farthest' picks: candidates whose distance is within max(TURN_TIE_M metres, TURN_TIE_FRAC x
 *  the weapon's range) of the best one count as ties, and the tie that needs the least turning (+ flight) time wins
 *  (METERS_PER_CELL = 5, so the 5 m floor is 1 cell) */
const TURN_TIE_M = 5;
const TURN_TIE_FRAC = 0.1;
/** Turrets at least this fast (rad/s) keep the pure closest / farthest pick: 240 deg/s swings 180 deg in 0.75 s, about
 *  one retarget period plus the aim settle, so the turn saved is not worth taking a farther (nearer) target. Light guns,
 *  lasers, light missile racks and the 4-tube rocket pod (240-300 deg/s) are in this class; medium/heavy guns, cannons,
 *  artillery, rails, heavy launchers (<= ~235 deg/s) and every hull-fixed weapon (spinal guns, bomb bays: the whole hull
 *  must turn) are turn-aware. */
const FAST_TRAVERSE = (240 * Math.PI) / 180;
export const SHIELD_DELAY = 3; // s
export const SHIELD_REGEN = 0.05; // fraction of max per s
const EVADE_CHANCE = 0.2;
const MIN_DMG_FRAC = 0.15;
const CHAIN_JUMP = 2.5; // cells
const CHAIN_FALLOFF = 0.8;
const LEAP_COOLDOWN = 6;
const LEAP_TIME = 0.8;
const AURA_RANGE = REPAIR_AURA_RANGE; // [aura balance] edge to edge, see types.ts
const AURA_RATE = 0.012; // fraction of maxHp per s
const AURA_EVERY = 0.5;
/** [aura balance] a dome projects at most this fraction of the ally's own max hp (light squads would otherwise gain ~70% ehp each) */
const AURA_SHIELD_HP = 0.5;
const HEAL_EVENT_EVERY = 0.3;
const CRUSH_EVERY = 0.3;
const AIR_ARC_ALT = 1.5; // nominal origin for airborne grenade launchers
/** jets keep at least this share of their combined radius apart (soft: JET_SEP_SOFT of the overlap per tick) */
const JET_SEP = 0.55;
/** ... and a giant / titan bomber (size 4+) keeps a wider berth: its wings reach far past its hit radius, and two of
 *  them flying wing in wing at JET_SEP read as one plane stacked on another */
const JET_SEP_BIG = 0.95;
// Roll and swept tips extend past the soft separation capsule on a flyby.
const wingReach = (jet: Internal) => Math.max(jet.bound * 1.12, jet.hw * 1.4);
/** ModuleDef.lifesteal by module id: share of the damage a hit deals that heals the shooter */
const LIFESTEAL = new Map([...MODULE_BY_ID.values()].filter((m) => m.lifesteal).map((m) => [m.id, m.lifesteal!]));
/** armour shred (ModuleDef.shred) holds this long after the last shredding hit, then grows back at SHRED_REGEN / s */
const SHRED_HOLD = 3;
const SHRED_REGEN = 4;
/** ModuleDef.shieldMult by module id (looked up per hit) */
const SHIELD_MULT = new Map([...MODULE_BY_ID.values()].filter((m) => m.shieldMult && m.shieldMult !== 1).map((m) => [m.id, m.shieldMult!]));
/** cells: the closest two friendly units' centres get, even without keep spread (small squads used to pile into one blob) */
const MIN_SEP = 0.75;
// Friendly columns leave space for track guards and a manoeuvring lane.
// Kept separate from hit radii, splash, melee reach and enemy collisions.
const LANE_GAP = .86;
const JET_SEP_SOFT = 0.5;
const CRUSH_DMG = 14; // per size of the crusher, per contact pulse
/** Drive handling (see steer). A ground unit whose move points more than REVERSE_ANGLE off its facing backs up (at
 *  stats.reverse x speed) when the move is short (<= REVERSE_DIST cells: a kiting step, a nudge into place); on a
 *  longer move it turns round and drives there nose first. */
const REVERSE_ANGLE = (100 * Math.PI) / 180;
const REVERSE_DIST = 4;
/** wheeled ('arc' MobilityDef) drives turn at this share of their rate when standing still, and keep rolling at
 *  least ARC_ROLL of their speed through a sharp turn (a small turning circle instead of an on-the-spot pivot) */
const ARC_STILL_TURN = 0.5;
const ARC_ROLL = 0.5;
/** 'pivot' drives (treads) stop and turn on the spot until their heading is within this angle of the move, then
 *  drive on (smoothly: full speed straight on, none at PIVOT_GO off) */
const PIVOT_GO = Math.PI / 4;
const COS_PIVOT_GO = Math.cos(PIVOT_GO);
/** 'hover' drives slide: each second the actual velocity closes this share (per s) of the gap to the wanted one */
const HOVER_GRIP = 3;
/** 'hover' drives take this share of ground-burst splash (shells, bombs and rockets bursting on the ground); direct
 *  hits are unchanged */
export const HOVER_SPLASH = 0.5;
const STALL_CHECK_EVERY = 20; // ticks
/** A battle where nothing at all happens for this long (no unit moves, no shot, hit or heal, no projectile or smoke
 *  in the air, no hp change, every start delay over) can never change again: it ends then, decided exactly as the
 *  time cap would decide it (e.g. two cloaked armies parked out of reveal range used to idle out the full 180 s). */
const QUIET_END = 10 * TICK_RATE; // ticks
const MAX_STUN = 4;
/** Paralysis (Zero-K style): a weapon's `stun` (s) deals stun * PARA_PER_STUN paralysis damage. A unit is stunned while
 *  its paralysis exceeds its max hp, so tough hulls take many more hits; paralysis drains at maxHp * PARA_DECAY per
 *  second, and is capped so one stun lasts at most MAX_STUN seconds. Hits while stunned extend the stun. */
export const PARA_PER_STUN = 150;
const PARA_DECAY = 1 / 20;
/** Disarm works like paralysis (disarm damage vs max hp); slow damage builds toward MAX_SLOW at max hp (Zero-K style)
 *  and drains at maxHp * SLOW_DMG_DECAY per second. */
const DISARM_PER_S = 150;
const SLOW_PER = 1000;
const SLOW_DMG_DECAY = 0.5;
const MAX_SLOW = 0.6;
const BURN_EVERY = 0.5; // s between burn damage pulses
/** spin-up weapons (ModuleDef.spinUp) start at this fraction of their full rate of fire */
const SPIN_MIN = 0.25;
/** focusing beams (ModuleDef.ramp): seconds on one target to reach full power; a pause longer than RAMP_GAP resets */
const RAMP_TIME = 2.5;
const RAMP_GAP = 1;
/** seconds a unit keeps burning after leaving a fire field (it is re-lit every BURN_EVERY while inside) */
const FIELD_BURN = 1;
/** Visible contacts only. All of them share the victim's original burn damage. */
const MAX_BURN_SITES = 10;
const JET_SWEEP_TICKS = Math.round(.45 * TICK_RATE);
const burnTicks = new Map<number, number>();
function burnLifetime(seconds: number): number {
  // Mirror the aggregate countdown exactly, including the last fractional
  // pulse. Cache the handful of fixed weapon and terrain durations.
  let ticks = burnTicks.get(seconds);
  if (ticks === undefined) {
    ticks = 0;
    for (let left = seconds; left > 0; left -= DT) ticks++;
    burnTicks.set(seconds, ticks);
  }
  return ticks;
}
/** most burning ground patches alive at once (flame spam is merged per weapon first, see dropFire) */
const MAX_FIRES = 160;
export const STEALTH_FIRE_REVEAL = 1.5; // s a stealth unit stays visible after firing
export const PHANTOM_FIRE_REVEAL = 3;
export const SMOKE_SIGHT = 2.5; // units inside smoke can only be targeted from within this distance
export const SMOKE_AT = 0.6; // hp fraction that pops smoke
export const REGEN_DELAY = 2;
const REACTIVE_MULT = 0.25;
const CLS_EXPLOSIVE = 1;
const CLS_ENERGY = 2;
/** flame jets, burning and fallout: a steady stream of small pulses, not hits (a deflector doesn't catch them) */
const CLS_FIRE = 4;
const KNOCK_RATE = 0.35; // fraction of pending knockback applied per tick
const FOCUS_RADIUS = 6; // cells: allies this close count towards 'focus'
const RETREAT_BELOW = 0.3; // hp fraction that starts a retreat
const RETREAT_ABOVE = 0.7; // hp fraction that ends it
const FLANK_EDGE = 4; // cells from the field edge a flanker swings out to
const FLANK_TURN_IN = 1.3; // flankers turn in once the goal is within this many weapon ranges
const ESCORT_NEAR = 3; // cells: escorts try to stay this close to the escorted block
const ESCORT_LEASH = 7; // cells: how far from the escorted unit an escort will chase a threat
const ESCORT_GRACE = Math.ceil(GOAL_EVERY / DT); // keep the intercept through one scan
const ESCORT_ORBIT = 2.5; // cells: radius escorting jets circle their charge at (wider if they can't turn that tight)
const ESCORT_THREAT = 12; // cells: threats this close to the escorted unit are engaged
const CHARGE_GUN_FRAC = 0.4; // guns on a charge keep closing until within this fraction of their range
/** ticks between bomb releases of one aircraft: its bays drop a stick, one bomb after another, not all at once */
const BOMB_STAGGER = Math.round(0.22 * TICK_RATE);
const HOLD_BREAK_IDLE = 3 * TICK_RATE; // ticks a holdPos unit sits with no target in reach before chasing whoever is hitting it
const HOLD_BREAK_HIT = 12 * TICK_RATE; // ...if it was hit this recently (long enough to span a slow gun's reload)
const HOLDPOS_MASS = 60; // holdPos units barely get shoved by separation
const ENGAGE_SHARE = 0.999; // ordinary firing position requires all relevant guns in range

// spatial hash
/** tug of war: enemies farther than a unit's longest range plus this (cells) are ignored; it marches on the core */
const TUG_AGGRO = 8;
const THREAT_MEMORY = 6 * TICK_RATE; // ticks a recorded attacker stays 'the threat'
const CELL = 3;
// sized for the largest field (setField): cellOf clamps, so a smaller field just leaves cells empty
const HCOLS = Math.ceil(MAX_FIELD_W / CELL);
const HROWS = Math.ceil(MAX_FIELD_H / CELL);
// One bit per column on all current boards. Wider maps can share a bit
// between adjacent columns since this only rules out empty rectangles.
const COLUMN = CELL * Math.ceil(HCOLS / 32);
/** Centre-to-farthest-point radius of a hull's shape: the circle of radius k * side for square footprints, else the
 *  oriented k * fw x k * fh box that range / edge checks measure to, whose corners reach past k * longest side
 *  (k = hullK(size), the body-scaled 0.45). */
const boundOf = (fw: number, fh: number, size: number) => (fw === fh ? hullK(size) * fw : hullK(size) * Math.hypot(fw, fh));
/** bounding radius of the largest hull's box corners, at least 3 */
const MAX_RADIUS = CHASSIS.reduce((m, c) => Math.max(m, boundOf(c.footprint?.[0] ?? c.size, c.footprint?.[1] ?? c.size, c.size)), 3.0);

const TAU = Math.PI * 2;
function angDiff(a: number, b: number): number {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d < -Math.PI) d += TAU;
  return d;
}
/** Turret slew: always the short way round, but once swinging hard it keeps its direction while the target is near
 *  dead astern (~180°), where the "short way" flips sign tick to tick and would make the barrel reverse mid-swing. */
function slewTurret(w: Wpn, a: number, b: number, max: number): number {
  let d = angDiff(a, b);
  if (w.turnDir !== 0 && Math.abs(d) > Math.PI - 0.35 && Math.sign(d) !== w.turnDir) d += w.turnDir * TAU;
  if (w.drive) {
    const step = w.drive.step = slewStep(d,w.drive.step,max,w.drive.acceleration);
    w.turnDir = step===d ? 0 : Math.sign(step);
    return step===d ? b : a+step;
  }
  // A fast traverse needs two ticks to run up or brake, four to
  // reverse. Keep the final tracking correction exact. A beam guide
  // can ask for less than the motor's full travel on any given tick.
  const step = w.slew = slewStep(d,w.slew,max,Math.max(AIM_TOLERANCE,.55*w.traverse*DT));
  w.turnDir = step===d ? 0 : Math.sign(step);
  return step===d ? b : a+step;
}
/** pre-aim reach: turrets with nothing in range track the nearest enemy out to this multiple of their range */
const PREAIM_MULT = 1.5;
// Lead an approaching contact by half a second. Require a further
// quarter second of separation to break a gunner's existing approach.
const PREAIM_TIME = .5, PREAIM_HOLD = .75;
function turnToward(a: number, b: number, max: number): number {
  const d = angDiff(a, b);
  if (d > max) return a + max;
  if (d < -max) return a - max;
  return b;
}
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
/** turn rate (rad/s) of a ground unit turning where it stands: a wheeled drive needs to roll to turn properly */
const spinRate = (I: { turn: number; arc: boolean }) => (I.arc ? I.turn * ARC_STILL_TURN : I.turn);
/** Exactly `Math.hypot(dx, dy) > r`, but only pays for the (slow) hypot call when the squared distance is within
 *  rounding of r^2; anything clearly inside or outside is decided by the cheap comparison. */
const hypotGt = (dx: number, dy: number, r: number): boolean => {
  const d2 = dx * dx + dy * dy, r2 = r * r;
  if (d2 > r2 * (1 + 1e-9) + 1e-300) return true;
  if (d2 < r2 * (1 - 1e-9)) return false;
  return Math.hypot(dx, dy) > r;
};

interface Wpn {
  /** Presentation only. Count the belt at discharge even when no frame sees the projectile. */
  belt?: number;
  lanes?: FireLanes;
  sweep?: Sweep;
  /** A pair of eccentric guns rides one turntable, with a toe-in
   * on the follower. The bearing drives both trunnion positions. */
  race?: MountState;
  up?: Elevation;
  orbit?: BoreOrbit;
  masked?: boolean;
  laneBearing?: number;
  laneRange?: number;
  /** tick of this gun's last volley, and of its last overcharged one (ModuleDef.overcharge) */
  lastFire: number;
  ocShot: number;
  /** ticks this gun has sat loaded and ready without firing (the overcharge's idle clock: reload time doesn't count) */
  readyT: number;
  def: ModuleDef;
  /** turret traverse rad/s */
  traverse: number;
  /** Continuous projectors, flame nozzles and belt-fed guns only. */
  stream: boolean;
  /** Last hull actually fired at. Its layer informs a short handover. */
  lastContact: number;
  /** Actual fired round, separate from the overkill ledger's unlaunched salvo reservations. */
  outbound?: Proj;
  /** Next check for another hull needing fire or suppression. */
  fanCheck: number;
  heal: number;
  range: number;
  minRange: number;
  hitG: boolean;
  hitA: boolean;
  burstLeft: number;
  burstTimer: number;
  retarget: number;
  aimX: number;
  aimY: number;
  healAcc: number;
  healTimer: number;
  spread: number;
  dps: number;
  melee: boolean;
  cls: number;
  /** nothing in range: enemy (SimUnit.id) within PREAIM_MULT x range the turret swings toward without firing, or -1 */
  preaim: number;
  /** A marginal improvement has to survive a second scan before we traverse. */
  challenger: number;
  /** direction (+1/-1) of the last full-speed swing; keeps a turret committed when the target sits ~180° away */
  turnDir: number;
  /** Signed radians travelled during the previous free traverse. */
  slew: number;
  /** The waist has one world bearing. On a limited wrist the motor
   * controls travel relative to that bearing, including through a turn. */
  drive?: { step:number; acceleration:number; waist:number; centered:boolean; joint?:Saddle };
  /** Gravity station measured from its loaded shoes, including cruise altitude. */
  bomb?:[height:number,span:number];
  /** only reloads over its own deploy zone (bomb bays: a bomber flies home to rearm, see needsResupply) */
  resupply: boolean;
  /** launcher battery (rocket racks, missile pods with 4+ tubes): the whole burst leaves at once as a salvo */
  salvo: boolean;
  /** ripple fire: tubes still to launch in the current salvo, the next tube's index, the salvo size, ticks until the
   *  next tube, ticks between tubes, the salvo's target (-1) and aim point, and the impact points chosen so far */
  salvoLeft: number;
  salvoK: number;
  salvoN: number;
  salvoTimer: number;
  ripple: number;
  salvoTgt: number;
  salvoAx: number;
  salvoAy: number;
  salvoPts: number[];
  /** the salvo switched targets mid-ripple (overkill): the remaining tubes wait until the turret is laid on the new one */
  salvoWait: boolean;
  /** overkill reservation: the tubes still to launch are booked on the salvo's target (incoming) from the moment the
   *  salvo starts, so other shooters see the whole salvo coming, not just the tubes already away: the unit holding it
   *  (-1 none) and what each tube is expected to deal */
  resvTgt: number;
  resvEst: number;
  /** guided volleys (missile salvos and bursts): [unit id, expected damage] committed by this volley's missiles that the
   *  overkill bookkeeping (incoming) does not count, so the volley spreads over several targets */
  split: number[];
  /** tick before which the overkill check is not repeated (no other target was found) */
  okHold: number;
  /** spin-up weapons: 0..1 barrel speed (rate of fire = SPIN_MIN .. 1 of full) */
  spin: number;
  /** focusing beams: unit being focused (-1), tick focus began, tick of the last shot */
  rampT: number;
  rampStart: number;
  rampLast: number;
  /** [mount origins] hull-local mount offset (cells, +x = forward, +y = right; same point the art draws the turret
   *  at, see shared/mountgeo.ts). Ranges, aim and shot origins are measured from here. 0,0 for melee (reach stays
   *  measured from the hull edge). */
  ox: number;
  oy: number;
  /** [mount origins] muzzle reach from the mount centre along the barrel (cells, ~half the turret diameter) */
  muz: number;
}

interface Internal {
  u: SimUnit;
  /** Ground artillery booked on this unit, until impact or interception. */
  artillery?: Set<Proj>;
  wpns: (Wpn | null)[];
  stops?: MountStops;
  /** Resting line of aim, measured on this fitted vehicle in field cells. */
  aimLayer: number;
  /** circle radius used for steering / separation broad-phase (hullK * sqrt(fw*fh); hullK * size for squares) */
  radius: number;
  /** non-square footprint: contact / edge-range use the oriented box */
  elong: boolean;
  /** half extents of the oriented box: hl along facing, hw across */
  hl: number;
  hw: number;
  /** capsule used for separation: radius capR around a segment of half-length capS (along facing, or across when capAcross) */
  capR: number;
  capS: number;
  capAcross: boolean;
  /** bounding radius (centre to farthest point of the footprint box; see boundOf) -- every centre-distance pre-filter
   *  in front of an edge / box check relies on it */
  bound: number;
  mass: number;
  dmgMult: number;
  speed: number;
  turn: number;
  bank?: FlightBank;
  strafe: boolean;
  evasive: boolean;
  canLeap: boolean;
  crush: boolean;
  aura: boolean;
  /** drive handling (see steer): backing-up speed factor, walks any way ('omni'), stops to turn ('pivot'), must roll
   *  to turn (MobilityDef.arc), floats and slides ('hover') */
  reverse: number;
  /** standoff jet (stats.ts jetStandoff): radius (cells) it circles its ground goal at instead of strafing; 0 = strafes */
  standoff: number;
  omni: boolean;
  pivot: boolean;
  /** Signed drive speed in cells/s. Separation and impacts never drive the tracks. */
  trackSpeed: number;
  /** Room left for a stride before the tool touches armor, in cells. */
  toolRoom: number;
  /** Seconds from rest to cruise and from cruise to rest. */
  runUp: number;
  braking: number;
  arc: boolean;
  hover: boolean;
  isStatic: boolean;
  hasWeapon: boolean;
  hasHeal: boolean;
  canHitG: boolean;
  canHitA: boolean;
  maxRange: number;
  minWeaponRange: number;
  goal: number;
  goalTimer: number;
  /** Last tick the driver chose to carry speed through a finishing shot. */
  throughTick: number;
  /** last position at which the current movement goal was visible */
  goalX: number;
  goalY: number;
  goalA: number;
  px: number;
  py: number;
  /** Facing at the same pre-move instant as px, py. */
  pa: number;
  vx: number;
  vy: number;
  /** velocity from this unit's own locomotion this tick (cells/s), without separation shoves: what shots at it lead
   *  (see aimPoint) */
  lvx: number;
  lvy: number;
  sinceDamage: number;
  leapCd: number;
  leapT: number;
  lx0: number;
  ly0: number;
  lx1: number;
  ly1: number;
  strafeT: number;
  /** Cruise fraction while recovering from a missed pass. */
  runThrottle?:number;
  /** turn direction of a jet's loop back to its target (+1 / -1), flipped every pass (figure-eight runs) */
  loopDir: number;
  /** bomber heading home to rearm: set once every bay is empty, cleared once every bay is full again */
  rearming: boolean;
  crushCd: number;
  burnDps: number;
  /** accumulated slow / disarm damage (see SLOW_PER, DISARM_PER_S); u.slow / u.disarm are derived from them */
  slowDmg: number;
  disarmDmg: number;
  burnSide: Side;
  /** SimUnit.id that set the unit alight (damage tally) */
  burnSrc: number;
  burnModule: string;
  burnTick: number;
  nextBurnSite?: number;
  /** pending knockback displacement (cells), applied over a few ticks */
  kbx: number;
  kby: number;
  // ---- utilities ----
  cloak: 'stealth' | 'phantom' | null;
  detect: number;
  sinceFire: number;
  /** s since a repair beam last mended an ally: a cloak shows it like a shot (else a cloaked medic is never seen) */
  sinceHeal: number;
  domeR: number;
  domeAmt: number;
  regen: number;
  fireRate: number;
  reloadMult: number;
  uplinkR: number;
  uplinkBonus: number;
  /** current fire-rate bonus received from allied uplinks */
  rateAura: number;
  pdRange: number;
  pdCooldown: number;
  pdCd: number;
  pdModule: string;
  jammer: number;
  /** inside an allied jammer's radius */
  jammed: boolean;
  smokeR: number;
  smokeDur: number;
  smokeUsed: boolean;
  /** inside an active smoke cloud */
  smoked: boolean;
  energyResist: number;
  hardened: boolean;
  blastDmg: number;
  /** death blast also hurts allies (ammo rack) */
  blastFriendly: boolean;
  // ---- trade-off utilities (ModuleDef berserk / paint / overcharge / killRush / overheat / cloakDamage) ----
  berserkBelow: number; berserkDmg: number;
  paintB: number; paintDur: number;
  ocMult: number; ocIdle: number;
  rushSpeed: number; rushRate: number; rushDur: number; rushT: number;
  overheat: number; cloakDmg: number;
  /** speed / fire rate before a kill rush */
  baseSpeed: number; baseFireRate: number;
  /** marked by an enemy target painter: until this tick, the painting side deals +paintedB to it */
  paintedT: number; paintedSide: number; paintedB: number;
  // ---- small-hull utilities ----
  /** chance to dodge a shell / rocket / orb on contact (evasion thrusters; stats.ts dodgeChance) */
  dodge: number;
  /** chance to dodge a bullet on contact (dodge x the module's dodgeBullets share) */
  dodgeB: number;
  /** flat damage every hull hit loses first (deflector) */
  deflect: number;
  packPer: number; packCap: number; packR: number;
  /** death blast stun (EMP pop) */
  blastStun: number;
  /** death blast slow (scrap mine shrapnel) */
  blastSlow: number;
  blastR: number;
  blastModule: string;
  /** no weapons and no healing: advances as a blocker */
  blocker: boolean;
  /** every weapon is melee: charge into contact */
  meleeOnly: boolean;
  toolTravel: number;
  prio: TargetPriority;
  hold: boolean;
  kite: boolean;
  kiteBand?: readonly [number, number];
  kiteGround?: KitePlan;
  /** Enemy we are opening a gap from, while still inside the kite band. */
  backingFrom: number;
  kiteAir?: KitePlan;
  focus: boolean;
  stance: Stance;
  /** movement is gated until this tick */
  delayTicks: number;
  retreatOn: boolean;
  /** currently falling back (hp < 30% until hp > 70%) */
  retreating: boolean;
  /** flank: swing is over, fight normally */
  flankDone: boolean;
  /** ticks since any of this unit's weapons last held a target (hold position breaks if shot at while idle) */
  idleT: number;
  /** bomb bays: tick before which no bay may release (a stick of bombs walks along the run, one after another) */
  bombGate: number;
  /** armour currently stripped by shredding hits (entropy ray), and s until it starts growing back */
  shred: number;
  shredT: number;
  /** where the unit was deployed (cells): the spot a holdPos jet circles over (a jet can't hover in place) */
  postX: number;
  postY: number;
  /** jet circling a post or an escorted unit this tick with nothing to fight: flying in circles is not activity for the
   *  quiet-battle end (a holdPos / escorting jet otherwise kept a battle nobody could win going for the full 180 s) */
  orbiting: boolean;
  /** escorted block index or -1 */
  escortBlock: number;
  // Smoothed locomotion at tick start, before any guards or their leaders move.
  paceX: number;
  paceY: number;
  escUnit: number;
  escThreat: number;
  /** support module/trait present (heal, dome, uplink, jammer, sensor, repair aura) */
  isSupport: boolean;
  /** air role (stats.ts airRole) steering a flyer's goal choice; null on the ground */
  airRole: AirRole | null;
  /** unitCost x level multiplier (target 'valuable') */
  valueVal: number;
  /** size-major, cost-minor key (target 'swarm': smallest first) */
  swarmKey: number;
  /** index of the placement (block) this unit belongs to */
  block: number;
  /** deployed offset from the block centroid (world cells) */
  offx: number;
  offy: number;
  /** minimum squadmate separation while holding formation (the formation pitch: unit width + spacing) */
  sepMin: number;
  /** target-selection value: damage output incl. level */
  dpsVal: number;
  mainW: Wpn | null;
  avoidSide: number;
  avoidBias: number;
  /** Previous steering increment in radians. */
  turnStep: number;
  lastSteer: number;
  /** Last tick of following a station on the inside of the escort leash. */
  lastIntercept: number;
  interceptAngle: number;
  /** Consecutive forward-march requests while matching an escort. */
  marchTicks: number;
  /** The driver just corrected a masked station. Preserve its firing
   * sector while this gun still owns the same contact. */
  cleared?: { mount: number; target: number; tick: number };
  avoidT: number;
  stuckT: number;
  /** [mount origins] cos/sin of the hull angle, recomputed only when u.angle changes (see mountAt) */
  trigA: number;
  cosA: number;
  sinA: number;
}

interface Smoke {
  x: number;
  y: number;
  r: number;
  t: number;
}

interface KitePlan { mount: number; inner: number }

// Project a mount's reach onto the approach line. A launcher well ahead
// of the turret can park a vehicle before the main gun acquires a target.
function reach(w: Wpn, range: number): number {
  return w.ox + Math.sqrt(Math.max(0, range * range - w.oy * w.oy));
}

/** Pick a stable range at spawn, separately for ground and air. Keep the
 * long gun's retreat distance even when another weapon sets the approach.
 * An explicit order takes priority whenever that gun can hit this layer. */
function kitePlan(wpns: (Wpn | null)[], mount: number, air: boolean, band?: readonly [number,number]): KitePlan | undefined {
  const inner = band?.[0] ?? .70, outer = band?.[1] ?? .90;
  const usable = (w: Wpn | null): w is Wpn => !!w && !w.heal && !w.melee && w.range > 0 && (air ? w.hitA : w.hitG);
  let longest = -1, count = 0;
  for (let i = 0; i < wpns.length; i++) {
    const w = wpns[i];
    if (!usable(w)) continue;
    if (i === mount) return { mount, inner };
    if (longest < 0 || w.range > wpns[longest]!.range) longest = i;
    count++;
  }
  if (longest < 0) return;
  const plan = { mount: longest, inner };
  if (count === 1) return plan;
  const anchor = wpns[longest]!;
  const guard = reach(anchor, Math.max(anchor.minRange, anchor.range * inner));
  const far = reach(anchor, anchor.range * outer);
  // Leave a small margin for off-axis targets and hull steering. A minor
  // backup gun should not drag a sniper into the enemy's firing line.
  function output(stop: number) {
    let dps = 0;
    for (const w of wpns) if (usable(w)) {
      const d2 = (stop - w.ox) ** 2 + w.oy ** 2;
      if (d2 >= w.minRange ** 2 && d2 <= (.96 * w.range) ** 2) dps += w.dps;
    }
    return dps;
  }
  const base = output(far);
  let best = -Infinity;
  for (let i = 0; i < wpns.length; i++) {
    const w = wpns[i];
    if (!usable(w) || w.range >= anchor.range) continue;
    const stop = reach(w, w.range * outer);
    if (stop <= guard || stop >= far || stop <= best) continue;
    const retreat = Math.max(inner, Math.hypot(guard - w.ox, w.oy) / w.range);
    // Keep room between stop and reverse. Take the farthest stop that
    // adds at least half the firepower and repays the lost firing radius.
    if (retreat + .05 > outer) continue;
    const gain = output(stop);
    if (gain < 1.5 * base || gain * stop * stop <= base * far * far) continue;
    plan.mount = i;
    plan.inner = retreat;
    best = stop;
  }
  return plan;
}

/** Damage class of a weapon for reactive armor / energy resist. */
function damageClass(def: ModuleDef): number {
  let c = 0;
  for (const k of damageKinds(def)) c |= k === 'explosive' ? CLS_EXPLOSIVE : k === 'energy' ? CLS_ENERGY : 0;
  return def.projectile === 'flame' ? c | CLS_FIRE : c;
}

/** Hull loss after the shields have taken their share. Evaluating a
 * prospective hit must never consume a reactive plate. */
function hullLoss(T: Internal, dmg: number, ap: number, cls: number): number {
  if ((cls & CLS_ENERGY) && T.energyResist > 0) dmg *= 1 - T.energyResist;
  if ((cls & CLS_EXPLOSIVE) && T.u.reactive > 0) dmg *= REACTIVE_MULT;
  if (T.deflect > 0 && !(cls & CLS_FIRE)) dmg = Math.max(dmg * 0.1, dmg - T.deflect);
  return Math.max(dmg * MIN_DMG_FRAC, dmg - (T.u.stats.armor - T.shred) * (1 - ap));
}

/** Wreck flavour and heft of a weapon's killing blow (visual only; see wreckLevel). */
const deathKinds = new Map<string, [DeathKind, number]>();
function deathKindOf(moduleId: string): [DeathKind, number] {
  let k = deathKinds.get(moduleId);
  if (k) return k;
  const def = MODULE_BY_ID.get(moduleId), p = def?.projectile;
  k = [moduleId === 'crush' ? 'crush' : p === 'flame' ? 'fire' : p === 'beam' || p === 'lightning' || (p === 'orb' && def?.category === 'energy') ? 'energy'
    : p === 'shell' || p === 'rocket' || p === 'missile' || p === 'arc' || p === 'orb' ? 'explosive' : 'kinetic',
    def?.mount === 'XL' ? 4 : (def?.damage ?? 0) >= 600 ? 2.5 : def?.mount === 'L' ? 1.5 : 1]; // huge single hits (blockbuster bomb) count heavy too
  deathKinds.set(moduleId, k);
  return k;
}

type HitEvent = Extract<BattleEvent, { t: 'hit' }>;
type Transmission = NonNullable<MountState['transmission']>;
interface Proj extends SimProjectile {
  /** proximity fuse (flak): bursts as soon as an enemy aircraft is within this many cells of the shell (0 = none) */
  prox?: number;
  /** SimUnit.id of the shooter */
  src: number;
  /** starting altitude of a bomb dropped from a flyer (falls to 0 over the flight) */
  z0: number;
  vx: number;
  vy: number;
  speed: number;
  dmg: number;
  ap: number;
  splash: number;
  airBonus: number;
  air: boolean;
  target: number;
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  total: number;
  traveled: number;
  maxDist: number;
  ignore: number;
  arcH: number;
  dead: boolean;
  pierce: boolean;
  hits: number[];
  fx: ModuleDef | null;
  fxMult: number;
  cls: number;
  /** unit this round was fired at (-1: none) and the damage it is expected to deal there (overkill bookkeeping) */
  aimT: number;
  est: number;
  /** burning patch left where the round lands / bursts (ModuleDef.fireField, any ground round); arc shells: bomblets
   *  released on landing (ModuleDef.cluster) */
  ff: ModuleDef['fireField'] | null;
  cl: ModuleDef['cluster'] | null;
  /** s since launch */
  age: number;
  /** rockets: flight time (s); missiles: launch speed, top speed and boost time (s) */
  tof: number;
  v0: number;
  vmax: number;
  boost: number;
  /** rockets: sideways bow of the flight path (cells, signed; the rocket leaves off-line and corrects onto its
   *  impact point); missiles: weave amplitude (rad) */
  bow: number;
  /** peak height of the rocket's / missile's loft (cells); lofted: climb-cruise-dive profile instead of a hump */
  loft: number;
  lofted: boolean;
}

/** Fast direct fire can land before the first snapshot, even on a scout.
 * Pair a detonation with its direct hit. Splash neighbours own neither ID. */
function tracksContact(p: Proj, target: SimUnit, hit: HitEvent) {
  return p.kind === 'bullet' || p.kind === 'shell' || hit.shieldHit || target.stats.size >= 4 ||
    p.pierce || p.kind === 'missile' || p.kind === 'rocket';
}

/** A firebomb's burning patch (ModuleDef.fireField). */
interface FireField {
  x: number;
  y: number;
  r: number;
  t: number;
  dps: number;
  side: Side;
  src: number;
  moduleId: string;
  /** s until the next ignition pulse */
  pulse: number;
  /** radioactive zone: damages hulls inside directly (armor-piercing, air too) instead of setting them alight */
  rad: boolean;
}

export class Battle {
  readonly input: BattleInput;
  tick = 0;
  done = false;
  winner: 0 | 1 | -1 = -1;
  units: SimUnit[] = [];
  /** tug of war: SimUnit.id of each side's core (castle); -1 = none. Losing it loses the battle. */
  cores: [number, number] = [-1, -1];
  /** tug of war overtime: hp per second every core crumbles by (0 = off) */
  coreDecay = 0;
  projectiles: SimProjectile[] = [];
  /** events produced by the most recent step() only */
  events: BattleEvent[] = [];
  private transmitting = new Map<MountState, SimUnit>();

  private rng: Rng;
  private blockCount = 0;
  private blockAtk: number[] = [];
  private blockAtkT: number[] = [];
  /** Only squads ordered to retaliate need the history of simultaneous attackers. */
  private attackers: Map<number,number>[] = [];
  private blockSide: Side[] = [];
  private blockUid: number[] = [];
  private blockEscortUid: number[] = [];
  private anchorX: Float64Array = new Float64Array(0);
  private anchorY: Float64Array = new Float64Array(0);
  private anchorN: Int32Array = new Int32Array(0);
  private anyHold = false;
  private blockUnits: number[][] = [];
  private healers: Internal[] = [];
  // Few capital ships per side. Reuse their angular intervals for each
  // passing jet, including new arrivals in a tug-of-war wave.
  private airships: { unit: SimUnit; radius: number; bearing: number; arc: number }[] = [];
  private overflight = new Overflight();
  private focusMark: Int32Array = new Int32Array(0);
  /** expected damage of rounds in flight toward each unit (see Proj.est) */
  private incoming: Float64Array = new Float64Array(0);
  /** expected damage of the last round fire() launched (0: not counted) */
  private lastEst = 0;
  private focusStamp = 0;
  /** pickTarget scratch: valid candidates (unit index, score, distance) in scan order */
  private candJ: Int32Array = new Int32Array(0);
  private candS: Float64Array = new Float64Array(0);
  private candD: Float64Array = new Float64Array(0);
  private curSrc = -1;
  /** SimUnit.id credited with damage for the per-block tally (accounting only; never affects the fight) */
  private dmgSrc = -1;
  /** set while a round bursts on the ground (shells, bombs, rockets at the end of their flight): hovercraft take
   *  HOVER_SPLASH of its splash */
  private groundBurst = false;
  /** overrides the killing weapon's DeathKind while a burn tick / death blast deals its damage */
  private dmgKind: DeathKind | null = null;
  /** damage dealt to enemies per block, keyed side * 1e6 + placement uid */
  private blockDmg = new Map<number, number>();
  /** per-unit combat record, indexed by SimUnit.id (accounting only; never affects the fight) */
  private tallies: UnitTally[] = [];
  private ints: Internal[] = [];
  private projs: Proj[] = [];
  private nextProjId = 1;
  private damageDealt: [number, number] = [0, 0];
  private auraTimer = 0;
  /** last tick anything happened (see QUIET_END), the alive-hp total then, and the last tick a start delay runs to */
  private activeTick = 0;
  private hpSum = NaN;
  private maxDelay = 0;
  private head: Int32Array = new Int32Array(HCOLS * HROWS);
  /** highest unit index in each hash cell (chains are ascending), lets separate() skip cells with no j > i */
  private tail: Int32Array = new Int32Array(HCOLS * HROWS);
  /** the same hash split by side (cells of side s start at s * HCOLS * HROWS): one-sided scans skip the other army */
  private sideHead: Int32Array = new Int32Array(2 * HCOLS * HROWS);
  private sideNext: Int32Array = new Int32Array(0);
  /** does side s field any emplacement (the only enemies avoid() steers around)? */
  private staticOn: [boolean, boolean] = [false, false];
  private next: Int32Array = new Int32Array(0);
  private scratch: Int32Array = new Int32Array(0);
  /** ascending unit indexes alive at the last hash rebuild, per side (cheap enemy scans) */
  private liveIdx: [Int32Array, Int32Array] = [new Int32Array(0), new Int32Array(0)];
  private liveN: [number, number] = [0, 0];
  /** position + footprint-bound snapshot per unit index, valid while posSnapOk (positions are frozen during the
   *  goals + weapons phase); used only as a conservative range pre-filter in pickTarget */
  private snapX: Float64Array = new Float64Array(0);
  private snapY: Float64Array = new Float64Array(0);
  private snapB: Float64Array = new Float64Array(0);
  private posSnapOk = false;
  /** movement phase: snapX/snapY hold every unit's position except the one currently moving (synced after each move) */
  private posMoveOk = false;
  /** while posSnapOk / posMoveOk: an upper bound on how far (per axis) any unit has drifted from its hash position */
  private drift = 0;
  /** Occupied columns of each row, by side, frozen for the weapons phase. */
  private occupied = new Int32Array(2 * HROWS);
  /** per unit: max(footprint bound, radius) -- separate()'s conservative contact reach */
  private sepQ: Float64Array = new Float64Array(0);
  private maxSepQ = 0;
  /** unit positions as of the last rebuildHash (what the hash cells were built from) */
  private hashX: Float64Array = new Float64Array(0);
  private hashY: Float64Array = new Float64Array(0);
  /** per unit hull radius (constant), for avoid()'s geometric pre-check */
  private radA: Float64Array = new Float64Array(0);
  private smokes: Smoke[] = [];
  private fires: FireField[] = [];
  /** Stable patch identities, including top-ups that emit no new impact. */
  get groundFires(): readonly Readonly<FireField>[] { return this.fires; }
  private pendingBlasts: number[] = [];
  private hasCloak = false;
  private detectors: Internal[] = [];
  private domes: Internal[] = [];
  private uplinks: Internal[] = [];
  private jammers: Internal[] = [];
  private pds: Internal[] = [];

  constructor(input: BattleInput) {
    this.input = input;
    this.rng = makeRng(input.seed);
    const validCache = new Map<Design, boolean>();
    for (const s of [0, 1] as Side[]) {
      const sideIn = input.sides[s];
      const byId = new Map<string, Design>();
      for (const d of sideIn.designs) if (!byId.has(d.id)) byId.set(d.id, d);
      for (const p of sideIn.units) {
        const d = byId.get(p.designId);
        if (!d) continue;
        let ok = validCache.get(d);
        if (ok === undefined) {
          try { ok = isValidDesign(d); } catch { ok = false; }
          validCache.set(d, ok);
        }
        if (!ok) continue;
        const shape = computeStats(d); // squad count + footprint: the same shape the rules validated the placement with
        const sp = normSpacing(shape, p.spacing);
        const cs = placementUnitCenters(s, { x: p.x, y: p.y, spacing: sp, rot: p.rot && shape.squad > 1 }, shape);
        let mx = 0, my = 0;
        for (const c of cs) { mx += c.x; my += c.y; }
        mx /= cs.length; my /= cs.length;
        const block = this.blockCount++;
        this.blockUnits.push([]);
        this.blockSide.push(s);
        this.blockUid.push(p.uid);
        this.blockEscortUid.push(typeof p.escort === 'number' && p.escort !== p.uid ? p.escort : -1);
        const prio: TargetPriority = p.target && TARGET_PRIORITIES.includes(p.target) ? p.target : 'closest';
        const stance: Stance = p.stance && STANCES.includes(p.stance) ? p.stance : 'advance';
        const delay = p.delay !== undefined && (START_DELAYS as readonly number[]).includes(p.delay) ? p.delay : 0;
        // kite / focus left unset on the placement: the design's defaults (shared with client + AI)
        const defs = defaultOrders(d);
        for (const c of cs) {
          this.blockUnits[block].push(this.units.length);
          this.addUnit(s, p.uid, d, p.level, c.x, c.y, { block, prio, hold: p.hold !== false && cs.length > 1, kite: typeof p.kite === 'boolean' ? p.kite : defs.kite, kiteMount: typeof p.kiteMount === 'number' ? p.kiteMount : -1, focus: typeof p.focus === 'boolean' ? p.focus : defs.focus, stance, delay, retreat: !!p.retreat, offx: c.x - mx, offy: c.y - my, sepMin: sp + Math.min(shape.fw, shape.fh) });
        }
      }
    }
    // resolve escort targets (same side, by placement uid; not itself)
    const byUid: Map<number, number>[] = [new Map(), new Map()];
    for (let b = 0; b < this.blockCount; b++) if (!byUid[this.blockSide[b]].has(this.blockUid[b])) byUid[this.blockSide[b]].set(this.blockUid[b], b);
    const escOf: number[] = [];
    for (let b = 0; b < this.blockCount; b++) {
      const eu = this.blockEscortUid[b];
      const tb = eu >= 0 ? byUid[this.blockSide[b]].get(eu) : undefined;
      escOf.push(tb !== undefined && tb !== b ? tb : -1);
    }
    // escorts that form a loop (A escorts B, B escorts A, ...) have nobody to follow: they huddled together for the
    // whole battle. Every block of such a loop fights normally instead.
    const inLoop = escOf.map((_, b) => {
      let x = escOf[b];
      for (let k = 0; x >= 0 && x !== b && k < this.blockCount; k++) x = escOf[x];
      return x === b;
    });
    for (const I of this.ints) I.escortBlock = inLoop[I.block] ? -1 : escOf[I.block];
    this.registerUnits(0);
  }

  /** Size the per-block and per-unit buffers for the units added since index `from` (and register their support
   *  systems). The constructor calls it once; spawnBlock after each mid-battle spawn. */
  private registerUnits(from: number): void {
    const n = this.units.length, nb = this.blockCount;
    const growF = (a: Float64Array, len: number) => { if (a.length >= len) return a; const b = new Float64Array(len); b.set(a); return b; };
    const growI = (a: Int32Array, len: number) => { if (a.length >= len) return a; const b = new Int32Array(len); b.set(a); return b; };
    while (this.blockAtk.length < nb) { this.blockAtk.push(-1); this.blockAtkT.push(-1e9); }
    this.anchorX = growF(this.anchorX, nb); this.anchorY = growF(this.anchorY, nb); this.anchorN = growI(this.anchorN, nb);
    this.focusMark = growI(this.focusMark, n);
    this.incoming = growF(this.incoming, n);
    this.candJ = growI(this.candJ, n); this.candS = growF(this.candS, n); this.candD = growF(this.candD, n);
    this.next = growI(this.next, n);
    this.sideNext = growI(this.sideNext, n);
    this.liveIdx = [growI(this.liveIdx[0], n), growI(this.liveIdx[1], n)];
    this.scratch = growI(this.scratch, Math.max(16, n));
    this.snapX = growF(this.snapX, n); this.snapY = growF(this.snapY, n); this.snapB = growF(this.snapB, n);
    this.sepQ = growF(this.sepQ, n);
    this.hashX = growF(this.hashX, n); this.hashY = growF(this.hashY, n);
    this.radA = growF(this.radA, n);
    this.auraPulse = null;
    for (let i = from; i < n; i++) {
      const I = this.ints[i];
      if (I.hasHeal || I.aura) this.healers.push(I);
      if (I.cloak) this.hasCloak = true;
      if (I.detect > 0) this.detectors.push(I);
      if (I.domeAmt > 0) this.domes.push(I);
      if (I.uplinkBonus > 0) this.uplinks.push(I);
      if (I.jammer > 0) this.jammers.push(I);
      if (I.pdRange > 0) this.pds.push(I);
      if (I.isStatic) this.staticOn[I.u.side] = true;
      this.overflight.add(I.u);
      this.radA[i] = I.radius;
      this.snapB[i] = I.bound;
      this.sepQ[i] = Math.max(I.bound, I.radius);
      this.maxSepQ = Math.max(this.maxSepQ, this.sepQ[i]);
    }
    this.overflight.update(0);
    this.rebuildHash();
  }

  /** Add a block mid-battle (tug of war: bought and dropped onto the field while the fight runs) at the given world
   *  unit centers, with the design's default orders. Call between step()s only. The design is trusted (the caller
   *  validates it: a castle is an otherwise illegal design). `freeze`: seconds the new units hold still where they
   *  landed (like a start delay: their guns still fire; a jet circles over its spot). Returns the new units' ids. */
  spawnBlock(side: Side, uid: number, design: Design, level: number, centers: { x: number; y: number }[], freeze = 0): number[] {
    const shape = computeStats(design);
    let mx = 0, my = 0;
    for (const c of centers) { mx += c.x; my += c.y; }
    mx /= centers.length; my /= centers.length;
    const from = this.units.length;
    const block = this.blockCount++;
    this.blockUnits.push([]);
    this.blockSide.push(side);
    this.blockUid.push(uid);
    this.blockEscortUid.push(-1);
    const defs = defaultOrders(design);
    for (const c of centers) {
      this.blockUnits[block].push(this.units.length);
      this.addUnit(side, uid, design, level, c.x, c.y, { block, prio: 'closest', hold: centers.length > 1, kite: defs.kite, kiteMount: -1, focus: defs.focus, stance: 'advance', delay: 0, retreat: false, offx: c.x - mx, offy: c.y - my, sepMin: Math.min(shape.fw, shape.fh) });
    }
    this.registerUnits(from);
    const ids: number[] = [];
    const until = this.tick + Math.round(freeze * TICK_RATE);
    for (let i = from; i < this.units.length; i++) { ids.push(i); this.ints[i].delayTicks = until; }
    return ids;
  }

  private addUnit(side: Side, uid: number, design: Design, level: number, cx: number, cy: number, cfg: { block: number; prio: TargetPriority; hold: boolean; kite: boolean; kiteMount: number; focus: boolean; stance: Stance; delay: number; retreat: boolean; offx: number; offy: number; sepMin: number }): void {
    const stats = computeStats(design);
    const lm = levelMult(level);
    const c = { x: cx, y: cy };
    const heading = forwardY(side) < 0 ? -Math.PI / 2 : Math.PI / 2;
    const id = this.units.length;
    const traits = stats.traits;
    const mounts: MountState[] = [];
    const wpns: (Wpn | null)[] = [];
    let canHitG = false, canHitA = false, maxRange = 0, minWeaponRange = Infinity, hasWeapon = false, hasHeal = false;
    // [mount origins] Measured rest pivots are already in field cells. Scale only the estimated muzzle reach.
    const offs = stationOffsets(design,stats.size);
    const lanes = stationLanes(design);
    const stops = stationStops(design);
    const load = mechLoad(design);
    const hullS = (CHASSIS_BY_ID.get(design.chassis) ?? CHASSIS_BY_ID.get('scout')!).size;
    const bs = bodyScale(stats.size), hk = hullK(stats.size);
    for (const mid of design.mounts) {
      const def0 = mid ? MODULE_BY_ID.get(mid) ?? null : null;
      mounts.push({ moduleId: mid ?? null, angle: heading, cooldown: 0, flash: 0, target: -1 });
      if (!def0 || (def0.kind === 'armor') || (def0.kind === 'utility' && !def0.heal)) { wpns.push(null); continue; }
      // trade-off utilities retune the guns (damage, penetration, blast, shell speed, traverse): the same numbers the price uses
      const def = tunedWeapon(def0, stats.tune);
      const isWeapon = def.kind === 'weapon';
      const melee = def.projectile === 'melee';
      // bomb bays (resupplied arc weapons on a flyer): released short of the target and thrown on by the plane's speed,
      // so they reach further. Artillery carried by an aircraft (no resupply) is lobbed from its turret like on the
      // ground: aimed by the turret, real flight time, its own range (a standoff jet circles and keeps firing it)
      if (isWeapon && def.projectile==='arc' && !stats.flying) mounts[mounts.length-1].arcSpeed=def.projectileSpeed;
      const bombBay = isWeapon && def.projectile === 'arc' && stats.flying && !!def.resupply;
      const bomb:Wpn['bomb']=bombBay ? stops?.bay?.[mounts.length-1] ??
        [flyHeight(stats.size,design.mobility==='jet')+.25,0] : undefined;
      const range = (def.range ?? 0) * (melee ? 1 : stats.rangeMult) + (bomb ? stats.speed * fallTime(bomb[0]) : 0);
      const w: Wpn = {
        lanes: melee || bombBay ? undefined : lanes[mounts.length - 1],
        up: stops?.up?.[mounts.length - 1],
        orbit: stops?.orbit?.[mounts.length - 1],
        sweep: stops?.sweep?.[mounts.length - 1],
        def, heal: def.heal ?? 0, range, minRange: def.minRange ?? 0,
        hitG: isWeapon && !!def.targetsGround, hitA: isWeapon && !!def.targetsAir,
        burstLeft: 0, burstTimer: 0, retarget: (id * 0.037) % RETARGET_EVERY, aimX: 0, aimY: 0, healAcc: 0, healTimer: 0, preaim: -1, turnDir: 0,
        salvo: isWeapon && (def.burst ?? 1) > 1 && (def.projectile === 'rocket' || (def.projectile === 'missile' && (def.burst ?? 1) >= 4)),
        salvoLeft: 0, salvoK: 0, salvoN: 0, salvoTimer: 0, ripple: (def.burst ?? 1) >= 8 ? 1 : 2, salvoTgt: -1, salvoAx: 0, salvoAy: 0, salvoPts: [], salvoWait: false, resvTgt: -1, resvEst: 0, split: [],
        okHold: 0, spin: 0, rampT: -1, rampStart: 0, rampLast: 0, lastFire: -1e9, ocShot: -1, readyT: 1e9,
        bomb, resupply: isWeapon && !!def.resupply,
        spread: (def.spread ?? 0) * (stats.spreadMult ?? 1),
        traverse: turretTurnRate(def),
        stream: isWeapon && (def.cooldown ?? 1)<=.3 && (
          def.projectile==='beam' || def.projectile==='rail' || def.projectile==='flame' ||
          (def.projectile==='bullet' && !def.pellets && !def.burst &&
            (def.category==='machinegun' || def.category==='autocannon'))),
        lastContact: -1, fanCheck: 0, challenger: -1, slew: 0,
        dps: isWeapon ? Math.max(1e-3, weaponDps(def)) : 0,
        melee, cls: damageClass(def),
        ox: offs[mounts.length - 1].x, oy: offs[mounts.length - 1].y,
        muz: melee ? 0 : 0.5 * approxTurretD(def.mount, hullS) * bs,
      };
      if (load && isWeapon) {
        const slot=mounts.length-1;
        w.drive = {step:0,acceleration:load.accel[slot]*DT*DT, waist:load.lead,
          centered:design.chassis==='titan'||design.chassis==='warlord',
          joint:stops?.pairs?.find(p=>p[1]===slot)};
      }
      if (isWeapon) {
        hasWeapon = true;
        canHitG ||= w.hitG;
        canHitA ||= w.hitA;
        maxRange = Math.max(maxRange, range);
        minWeaponRange = Math.min(minWeaponRange, range);
        const ms = mounts[mounts.length - 1];
        ms.cooldown = this.rng() * (def.cooldown ?? 1) * 0.5;
        if (def.magazine && def.magazine > 0) { ms.ammo = def.magazine; ms.reloading = false; }
      } else hasHeal = true;
      wpns.push(w);
    }
    for(let i=0;i<wpns.length;i++){
      const w=wpns[i];
      if(w?.sweep?.[4])w.race=mounts[stops?.pairs?.find(p=>p[1]===i)?.[0]??i];
    }
    if (!Number.isFinite(minWeaponRange)) minWeaponRange = 3;
    let cloak: 'stealth' | 'phantom' | null = null, detect = 0, domeR = 0, domeAmt = 0, regen = 0, fireRate = 1, reloadBonus = 0;
    let uplinkR = 0, uplinkBonus = 0, pdRange = 0, pdCooldown = 0, pdModule = '', jammer = 0, smokeR = 0, smokeDur = 0;
    let isSupport = traits.includes('repairAura') || hasHeal;
    let reactive = 0, energyResist = 0, hardened = traits.includes('hardened'), blastDmg = 0, blastR = 0, blastModule = '', blastFriendly = false;
    let dodge = 0, dodgeBullets = 0, deflect = 0, packPer = 0, packCap = 0, packR = 0, blastStun = 0, blastSlow = 0;
    let berserkBelow = 0, berserkDmg = 0, paintB = 0, paintDur = 0, ocMult = 0, ocIdle = 0, rushSpeed = 0, rushRate = 0, rushDur = 0, overheat = 0, cloakDmg = 0;
    const modules = combatModules(design);
    for (const d of modules) {
      if (d.cloak && cloak !== 'phantom') cloak = d.cloak;
      if (d.detect) detect = Math.max(detect, d.detect);
      if (d.shieldAura) { domeR = Math.max(domeR, d.shieldAura.radius); domeAmt = Math.max(domeAmt, d.shieldAura.amount); }
      if (d.fireRateAura && d.fireRateAura.bonus > uplinkBonus) { uplinkBonus = d.fireRateAura.bonus; uplinkR = d.fireRateAura.radius; }
      if (d.pointDefense && d.pointDefense.range > pdRange) { pdRange = d.pointDefense.range; pdCooldown = d.pointDefense.cooldown; pdModule = d.id; }
      if (d.jammer) jammer = Math.max(jammer, d.jammer);
      if (d.smoke) { smokeR = Math.max(smokeR, d.smoke.radius); smokeDur = Math.max(smokeDur, d.smoke.duration); }
      reactive += d.reactive ?? 0;
      if (d.hardened) hardened = true;
      if (d.heal || d.shieldAura || d.fireRateAura || d.jammer || d.detect) isSupport = true;
      if (d.deathBlast) { blastDmg += d.deathBlast.damage; blastR = Math.max(blastR, d.deathBlast.radius); blastModule = d.id; if (d.deathBlast.friendly) blastFriendly = true; }
      // trade-off utilities: repeated copies don't stack (the strongest applies), except overheat, which adds up
      if (d.berserk && d.berserk.damage > berserkDmg) { berserkDmg = d.berserk.damage; berserkBelow = d.berserk.below; }
      if (d.paint && d.paint.bonus > paintB) { paintB = d.paint.bonus; paintDur = d.paint.duration; }
      if (d.overcharge && d.overcharge.mult > ocMult) { ocMult = d.overcharge.mult; ocIdle = d.overcharge.idle; }
      if (d.killRush && d.killRush.fireRate > rushRate) { rushRate = d.killRush.fireRate; rushSpeed = d.killRush.speed; rushDur = d.killRush.duration; }
      overheat += d.overheat ?? 0;
      dodge = Math.max(dodge, d.dodge ?? 0);
      dodgeBullets = Math.max(dodgeBullets, d.dodgeBullets ?? 0);
      deflect = Math.max(deflect, d.deflect ?? 0);
      if (d.pack && d.pack.per > packPer) { packPer = d.pack.per; packCap = d.pack.cap; packR = d.pack.radius; }
      blastStun = Math.max(blastStun, d.deathBlast?.stun ?? 0);
      blastSlow = Math.max(blastSlow, d.deathBlast?.slow ?? 0);
      cloakDmg = Math.max(cloakDmg, d.cloakDamage ?? 0);
    }
    // percentage modules stack with diminishing returns (stats.ts stackedBonuses; same numbers as the price)
    const stack = stackedBonuses(modules);
    regen = stack.regen; fireRate = Math.max(.3, 1 + stack.fireRate); reloadBonus = stack.reload; energyResist = stack.energyResist;
    const maxHp = stats.hp * lm;
    const u: SimUnit = {
      id, side, uid, design, stats, level, x: c.x, y: c.y, angle: heading, hp: maxHp, maxHp,
      shield: stats.shield, maxShield: stats.shield, alive: true, flying: stats.flying, moving: false,
      odometer: 0, leap: 0, mounts, hitFlash: 0, stun: 0, para: 0, slow: 0, burning: 0, disarm: 0,
      cloaked: cloak !== null, reactive, auraShield: 0, maxAuraShield: 0,
    };
    this.units.push(u);
    if (design.mobility === 'gravlift' && stats.size >= 4) {
      this.airships.push({ unit:u, radius:.5*Math.hypot(stats.fw,stats.fh), bearing:0, arc:0 });
    }
    this.tallies.push({ dealt: 0, dealtAir: 0, taken: 0, shieldTaken: 0, healed: 0, kills: [], killedBy: -1, deathTick: -1, byWeapon: {} });
    const kiteBand = hullRole(design.chassis).kite;
    const meleeOnly = isMeleeOnly(design);
    const tracked=traits.includes('pivot'), wheels=design.mobility==='wheels';
    // A running mech plants its feet faster than an armoured vehicle can
    // stop. Preserve the long run-up and braking distance of siege tracks.
    const runUp=meleeOnly ? .22 : tracked ? Math.min(1.05,.43+.155*stats.size)
      : wheels || design.mobility==='halftrack' ? .34+.12*stats.size : .16+.06*stats.size;
    this.ints.push({
      aimLayer: laneLayer(stops?.height ?? (stats.flying ? 2.3 : .7)),
      u, wpns, stops, radius: hk * Math.sqrt(stats.fw * stats.fh), elong: stats.fw !== stats.fh,
      hl: hk * stats.fh, hw: hk * stats.fw, capR: hk * Math.min(stats.fw, stats.fh), capS: hk * Math.abs(stats.fh - stats.fw),
      capAcross: stats.fw > stats.fh, bound: boundOf(stats.fw, stats.fh, stats.size), mass: stats.isStatic ? 1e6 : stats.size * stats.size * (cfg.stance === 'holdPos' ? HOLDPOS_MASS : 1), dmgMult: lm,
      speed: stats.speed, turn: stats.turn,
      bank: stats.flying ? flightBank(heading,stops?.height??2.3,design.mobility==='jet',stats.size) : undefined,
      strafe: traits.includes('strafe'), evasive: traits.includes('evasive'),
      canLeap: traits.includes('leap'), crush: traits.includes('crush'), aura: traits.includes('repairAura'),
      reverse: stats.reverse ?? 1, standoff: 0, omni: traits.includes('omni'), pivot: traits.includes('pivot'), trackSpeed: 0, toolRoom: Infinity, arc: !stats.flying && !!MOBILITY_BY_ID.get(design.mobility)?.arc,
      hover: traits.includes('hover'),runUp,braking:runUp*(meleeOnly ? .45 : .60),
      isStatic: stats.isStatic, hasWeapon, hasHeal, canHitG, canHitA, maxRange, minWeaponRange, throughTick: -2,
      goal: -1, goalTimer: (id * 0.053) % GOAL_EVERY, goalX: c.x, goalY: c.y, goalA: 0, px: c.x, py: c.y, pa: heading, vx: 0, vy: 0, lvx: 0, lvy: 0, sinceDamage: 99,
      leapCd: 1 + this.rng() * 2, leapT: -1, lx0: 0, ly0: 0, lx1: 0, ly1: 0, strafeT: 0, loopDir: id % 2 ? 1 : -1, rearming: false, crushCd: 0,
      burnDps: 0, slowDmg: 0, disarmDmg: 0, burnSide: side, burnSrc: -1, burnModule: '', burnTick: 0, kbx: 0, kby: 0,
      cloak, detect, sinceFire: 99, sinceHeal: 99, domeR, domeAmt, regen, fireRate, reloadMult: Math.max(0.2, 1 - reloadBonus),
      uplinkR, uplinkBonus, rateAura: 0, pdRange, pdCooldown, pdCd: 0, pdModule, jammer, jammed: false,
      smokeR, smokeDur, smokeUsed: false, smoked: false, energyResist: Math.min(0.8, energyResist), hardened,
      blastDmg: blastDmg * lm, blastR, blastModule, blastFriendly, blocker: !hasWeapon && !hasHeal,
      berserkBelow, berserkDmg, paintB, paintDur, ocMult, ocIdle, rushSpeed, rushRate, rushDur, rushT: -1, overheat, cloakDmg,
      baseSpeed: stats.speed, baseFireRate: fireRate, paintedT: -1, paintedSide: -1, paintedB: 0,
      dodge: dodge > 0 ? dodgeChance(dodge, stats.size, stats.speed) : 0, dodgeB: dodge > 0 ? dodgeChance(dodge, stats.size, stats.speed) * dodgeBullets : 0,
      deflect, packPer, packCap, packR, blastStun, blastSlow,
      meleeOnly, toolTravel: meleeOnly ? toolTravel(design) : 0,
      avoidSide: 0, avoidBias: 0, turnStep: 0, lastSteer: -1, lastIntercept: -Infinity, interceptAngle: 0, marchTicks: 0, avoidT: 0, stuckT: 0, trigA: NaN, cosA: 1, sinA: 0,
      prio: cfg.prio, hold: cfg.hold, kite: cfg.kite && !stats.isStatic, kiteBand,
      backingFrom: -1, kiteGround: kitePlan(wpns, cfg.kiteMount, false, kiteBand),
      kiteAir: kitePlan(wpns, cfg.kiteMount, true, kiteBand),
      focus: cfg.focus, stance: cfg.stance,
      delayTicks: Math.round(cfg.delay * TICK_RATE), retreatOn: cfg.retreat && !stats.isStatic, retreating: false, flankDone: false,
      idleT: 0, bombGate: 0, shred: 0, shredT: 0, postX: c.x, postY: c.y, orbiting: false, escortBlock: -1, paceX: 0, paceY: 0, escUnit: -1, escThreat: -1, isSupport, airRole: airRole(design), valueVal: stats.unitCost * lm, swarmKey: stats.size * 1e5 + stats.unitCost,
      block: cfg.block, offx: cfg.offx, offy: cfg.offy, sepMin: cfg.sepMin,
      dpsVal: stats.dps * lm, mainW: wpns.reduce<Wpn | null>((b, w) => (w && w.heal <= 0 && w.range > 0 && (!b || w.range > b.range) ? w : b), null),
    });
    // standoff jet: circles its ground goal inside its guns' reach, clear of their minimum range (stats.ts)
    if (traits.includes('strafe')) this.ints[this.ints.length - 1].standoff = standoffOrbit(design, stats.speed, stats.turn);
    if (cfg.hold) this.anyHold = true;
    this.maxDelay = Math.max(this.maxDelay, Math.round(cfg.delay * TICK_RATE));
  }

  /** Advance one tick (DT seconds). No-op once done. */
  step(): void {
    if (this.done) return;
    this.events = [];
    const ints = this.ints;
    const n = ints.length;

    // timers, decay, shields
    for (let i = 0; i < n; i++) {
      const I = ints[i];
      const u = I.u;
      if (!u.alive) continue;
      u.hitFlash = Math.max(0, u.hitFlash - DT * 4);
      I.sinceDamage += DT;
      I.sinceFire += DT;
      I.sinceHeal += DT;
      // overheat: hot guns cook the hull while they fire (never below a quarter of its hp)
      if (I.overheat > 0 && I.sinceFire < 0.5 && u.hp > u.maxHp * 0.25) u.hp = Math.max(u.maxHp * 0.25, u.hp - u.maxHp * I.overheat * DT);
      // kill rush wears off
      if (I.rushT >= 0 && this.tick >= I.rushT) { I.rushT = -1; I.speed = I.baseSpeed; I.fireRate = I.baseFireRate; }
      if (I.sinceDamage > SHIELD_DELAY) {
        if (u.shield < u.maxShield) u.shield = Math.min(u.maxShield, u.shield + u.maxShield * SHIELD_REGEN * DT);
        if (u.auraShield < u.maxAuraShield) u.auraShield = Math.min(u.maxAuraShield, u.auraShield + u.maxAuraShield * SHIELD_REGEN * DT);
      }
      // Tug castles borrow a Monolith chassis. Its passive repair would
      // erase chip damage and outheal overtime, including after a gun swap.
      if (I.regen > 0 && I.sinceDamage > REGEN_DELAY && u.hp < u.maxHp && this.cores[u.side] !== u.id) {
        u.hp = Math.min(u.maxHp, u.hp + u.maxHp * I.regen * DT);
      }
      if (I.leapCd > 0) I.leapCd -= DT;
      if (I.crushCd > 0) I.crushCd -= DT;
      if (u.para > 0) {
        const rate = u.maxHp * PARA_DECAY;
        u.para = Math.max(0, u.para - rate * DT);
        u.stun = u.para > u.maxHp ? (u.para - u.maxHp) / rate : 0;
      } else if (u.stun > 0) u.stun = 0;
      if (I.disarmDmg > 0) {
        const rate = u.maxHp * PARA_DECAY;
        I.disarmDmg = Math.max(0, I.disarmDmg - rate * DT);
        u.disarm = I.disarmDmg > u.maxHp ? (I.disarmDmg - u.maxHp) / rate : 0;
      } else if (u.disarm > 0) u.disarm = 0;
      if (I.shred > 0) {
        if (I.shredT > 0) I.shredT -= DT;
        else I.shred = Math.max(0, I.shred - SHRED_REGEN * DT);
      }
      if (I.slowDmg > 0) {
        I.slowDmg = Math.max(0, I.slowDmg - u.maxHp * SLOW_DMG_DECAY * DT);
        u.slow = MAX_SLOW * Math.min(1, I.slowDmg / u.maxHp);
      } else if (u.slow > 0) u.slow = 0;
      if (u.paraSpot && !u.para) u.paraSpot = undefined;
      if (u.slowSpot && !u.slow) u.slowSpot = undefined;
      if (u.disarmSpot && !I.disarmDmg) u.disarmSpot = undefined;
      if (u.burning > 0) {
        I.burnTick += DT;
        if (I.burnTick >= BURN_EVERY || u.burning <= DT) {
          const dmg = I.burnDps * I.burnTick;
          I.burnTick = 0;
          this.dmgSrc = I.burnSrc;
          this.dmgKind = 'fire';
          this.damage(u, dmg, 1, 1, I.burnSide, I.burnModule, u.x, u.y, null, 1, NaN, NaN, CLS_FIRE);
          this.dmgSrc = -1;
          this.dmgKind = null;
        }
        u.burning = Math.max(0, u.burning - DT);
        if (!u.burning) u.burnSpot = undefined;
        if (u.burnSpots) {
          let keep = 0;
          for (const site of u.burnSpots) if (site.until > this.tick + 1) u.burnSpots[keep++] = site;
          u.burnSpots.length = keep;
          if (!keep || !u.burning) u.burnSpots = undefined;
        }
        if (!u.alive) continue;
      }
      I.paceX += (I.lvx - I.paceX) * 0.32;
      I.paceY += (I.lvy - I.paceY) * 0.32;
      I.px = u.x;
      I.py = u.y;
      I.pa = u.angle;
    }

    this.updateVisibility();

    // goals + weapons (no unit moves until the movement phase: snapshot positions for the target-scan pre-filter)
    const snapX = this.snapX, snapY = this.snapY;
    const hashX = this.hashX, hashY = this.hashY;
    this.capturePositions();
    this.posSnapOk = true;
    for (let i = 0; i < n; i++) {
      const I = ints[i];
      if (!I.u.alive) continue;
      if (I.goal >= 0 && !this.units[I.goal].alive) I.goal = -1;
      I.goalTimer -= DT;
      if (I.goalTimer <= 0 || I.goal < 0 || !this.units[I.goal].alive || (I.escortBlock >= 0 && I.escUnit >= 0 && !this.units[I.escUnit].alive)) {
        I.goalTimer = GOAL_EVERY;
        const prior=I.goal;
        const next = this.findGoal(I);
        if (next >= 0) I.goal = next;
        if (I.escortBlock >= 0) this.refreshEscort(I);
        if ((I.prio !== 'closest' || I.focus) && I.mainW && !I.blocker && I.goal >= 0) {
          const pt = this.pickTarget(I, I.mainW, 1.5);
          // Automatic focus on a long-range defensive gun must not pull a bomber off its ground run.
          // The gun still tracks and fires independently. Explicit priority orders take precedence.
          const bombing = I.airRole === 'bomber' && !this.units[I.goal].flying && I.prio === 'closest';
          if (pt >= 0 && !(bombing && this.units[pt].flying)) I.goal = pt;
        }
        if(prior>=0 && prior!==I.goal && this.keepCourse(I,prior))I.goal=prior;
      }
      const goal = I.goal >= 0 ? this.units[I.goal] : null;
      if (goal && (goal.side === I.u.side || this.visible(I.u, goal))) {
        I.goalX = goal.x; I.goalY = goal.y; I.goalA = goal.angle;
      }
      this.updateWeapons(I);
    }
    this.posSnapOk = false;

    // movement
    if (this.anyHold) this.computeAnchors();
    this.posMoveOk = true;
    for (let i = 0; i < n; i++) {
      const I = ints[i];
      if (I.u.alive) {
        this.move(I);
        const u = I.u;
        snapX[i] = u.x; snapY[i] = u.y;
        this.drift = Math.max(this.drift, Math.abs(u.x - hashX[i]), Math.abs(u.y - hashY[i]));
      }
    }
    this.posMoveOk = false;

    this.rebuildHash();
    this.separate();

    // repair / support auras
    this.auraTimer -= DT;
    if (this.auraTimer <= 0) {
      this.auraTimer = AURA_EVERY;
      for (let i = 0; i < n; i++) if (ints[i].aura && ints[i].u.alive) this.applyAura(ints[i]);
      this.supportAuras();
    }

    if (this.pds.length) this.pointDefense();
    this.updateProjectiles();
    this.curSrc = -1; // the last round's shooter must not be blamed for fire / blast / crush damage after it
    if (this.fires.length) this.updateFires();
    this.dmgSrc = -1;
    this.flushBlasts();

    // bookkeeping
    this.overflight.update();
    let active = this.events.length > 0 || this.projs.length > 0 || this.smokes.length > 0 || this.fires.length > 0 || this.tick <= this.maxDelay;
    let hpSum = 0;
    for (let i = 0; i < n; i++) {
      const I = ints[i];
      const u = I.u;
      if (!u.alive) { u.moving = false; continue; }
      const dx = u.x - I.px, dy = u.y - I.py;
      const d = Math.sqrt(dx * dx + dy * dy);
      if(I.bank){
        // React to thrust, not a spacing correction from a neighbour.
        advanceBank(I.bank,u.angle,I.lvx*DT,I.lvy*DT,u.flightLift);
        u.flightRoll=I.bank.angle;
        u.flightPitch=I.bank.pitch;
      }
      I.vx = dx / DT;
      I.vy = dy / DT;
      // walking / rolling (drives the gear animation) is the unit's own locomotion; a parked unit nudged by separation
      // from a squadmate is not walking (measured on total displacement, those sub-cell shoves toggled the flag on and
      // off every few ticks and the legs/treads of standing units snapped between stride and rest frames)
      u.moving = (I.lvx * I.lvx + I.lvy * I.lvy) * (DT * DT) > 0.002 * 0.002;
      u.odometer += d;
      if (d > 0.002 && !I.orbiting) active = true;
      // a gun holding a live target fires again once its cooldown runs out (a 20 s nuke reload is not a stalemate)
      if (!active) for (let mi = 0; mi < I.wpns.length; mi++) {
        const w = I.wpns[mi], tg = u.mounts[mi].target;
        if (w && w.heal <= 0 && tg >= 0 && this.units[tg].alive) { active = true; break; }
      }
      hpSum += u.hp;
    }
    if (hpSum !== this.hpSum) { this.hpSum = hpSum; active = true; }
    if (active) this.activeTick = this.tick;
    if (this.coreDecay > 0) for (const c of this.cores) if (c >= 0) this.crumble(this.units[c], this.coreDecay * DT);

    this.tick++;
    this.checkEnd();
    if (this.transmitting.size) this.retireRays();
  }

  // ---------------------------------------------------------------- visibility + support systems

  /** Smoke clouds tick down; cloaked units are revealed by proximity, recent fire or detectors. */
  private updateVisibility(): void {
    const units = this.units, ints = this.ints;
    if (this.smokes.length) {
      let wi = 0;
      for (const c of this.smokes) { c.t -= DT; if (c.t > 0) this.smokes[wi++] = c; }
      this.smokes.length = wi;
      // The last expiry clears every flag here. New units start unmasked.
      for (let i = 0; i < ints.length; i++) {
        const u = units[i];
        let inside = false;
        if (u.alive) for (const c of this.smokes) { const dx = u.x - c.x, dy = u.y - c.y; if (dx * dx + dy * dy <= c.r * c.r) { inside = true; break; } }
        ints[i].smoked = inside;
      }
    }
    if (!this.hasCloak) return;
    for (let i = 0; i < ints.length; i++) {
      const I = ints[i];
      const u = I.u;
      if (!I.cloak || !u.alive) continue;
      let visible = Math.min(I.sinceFire, I.sinceHeal) < (I.cloak === 'phantom' ? PHANTOM_FIRE_REVEAL : STEALTH_FIRE_REVEAL);
      if (!visible) {
        for (const D of this.detectors) {
          const o = D.u;
          if (!o.alive || o.side === u.side) continue;
          // [aura balance] sensor reach is measured edge to edge (sensor hull to cloaked hull)
          const dx = o.x - u.x, dy = o.y - u.y, r = D.detect + I.bound + D.bound;
          if (dx * dx + dy * dy <= r * r && this.gap(D, I) <= D.detect) { visible = true; break; }
        }
      }
      if (!visible && I.cloak === 'stealth') {
        const cnt = this.gather(u.x, u.y, CLOAK_REVEAL + I.bound + MAX_RADIUS);
        for (let q = 0; q < cnt; q++) {
          const j = this.scratch[q];
          const o = units[j];
          if (!o.alive || o.side === u.side) continue;
          if (this.gap(I, ints[j]) <= CLOAK_REVEAL) { visible = true; break; }
        }
      }
      u.cloaked = !visible;
    }
  }

  /** Can `shooter` see (target) `t`? Cloak and smoke. */
  private visible(shooter: SimUnit, t: SimUnit): boolean {
    if (t.cloaked) return false;
    if (this.ints[t.id].smoked) {
      const dx = t.x - shooter.x, dy = t.y - shooter.y;
      if (dx * dx + dy * dy > SMOKE_SIGHT * SMOKE_SIGHT) return false;
    }
    return true;
  }

  /** Shield domes, command uplinks and jammers (refreshed every AURA_EVERY). [aura balance] Radii are measured edge to
   *  edge (carrier footprint to ally footprint) and nothing stacks: each ally keeps the single strongest source. */
  private supportAuras(): void {
    const units = this.units, ints = this.ints;
    const first = this.tick === 0;
    for (const I of ints) { I.rateAura = 0; I.jammed = false; if (this.domes.length) I.u.maxAuraShield = 0; }
    for (const D of this.domes) {
      const d = D.u;
      if (!d.alive) continue;
      const cnt = this.gather(d.x, d.y, D.domeR + D.bound + MAX_RADIUS);
      for (let q = 0; q < cnt; q++) {
        const j = this.scratch[q];
        const o = units[j];
        if (!o.alive || o.side !== d.side || o === d) continue;
        const amt = Math.min(D.domeAmt, o.maxHp * AURA_SHIELD_HP); // [aura balance] at most half the ally's hp
        if (o.maxAuraShield < amt && this.gap(D, ints[j]) <= D.domeR) o.maxAuraShield = amt;
      }
    }
    if (this.domes.length) for (const I of ints) {
      const u = I.u;
      if (first) u.auraShield = u.maxAuraShield;
      if (u.auraShield > u.maxAuraShield) u.auraShield = u.maxAuraShield;
    }
    for (const L of this.uplinks) {
      const l = L.u;
      if (!l.alive) continue;
      const cnt = this.gather(l.x, l.y, L.uplinkR + L.bound + MAX_RADIUS);
      for (let q = 0; q < cnt; q++) {
        const j = this.scratch[q];
        const o = units[j];
        if (!o.alive || o.side !== l.side || o === l || ints[j].rateAura >= L.uplinkBonus) continue;
        if (this.gap(L, ints[j]) <= L.uplinkR) ints[j].rateAura = L.uplinkBonus;
      }
    }
    for (const J of this.jammers) {
      const jm = J.u;
      if (!jm.alive) continue;
      const cnt = this.gather(jm.x, jm.y, J.jammer + J.bound + MAX_RADIUS);
      for (let q = 0; q < cnt; q++) {
        const j = this.scratch[q];
        const o = units[j];
        if (!o.alive || o.side !== jm.side || ints[j].jammed) continue;
        if (o === jm || this.gap(J, ints[j]) <= J.jammer) ints[j].jammed = true;
      }
    }
  }

  /** Point-defense lasers shoot down one incoming explosive projectile per cooldown. */
  private pointDefense(): void {
    for (const I of this.pds) {
      const u = I.u;
      if (!u.alive) continue;
      if (I.pdCd > 0) I.pdCd -= DT;
      if (I.pdCd > 0 || u.stun > 0 || u.disarm > 0) continue;
      // [aura balance] reach is measured from the hull edge, so a titan's PD covers more than its own hull
      let best: Proj | null = null, bestD = I.pdRange;
      const lim = I.pdRange + I.bound, lim2 = lim * lim;
      for (const p of this.projs) {
        if (p.dead || p.side === u.side) continue;
        if (!this.interceptable(p.kind, p.moduleId)) continue;
        const dx = p.x - u.x, dy = p.y - u.y;
        if (dx * dx + dy * dy > lim2) continue;
        const d = this.edgeC(I, p.x, p.y);
        if (d < bestD) { bestD = d; best = p; }
      }
      if (!best) continue;
      best.dead = true;
      I.pdCd = I.pdCooldown;
      // Both cues belong to one disarmed projectile, even inside a salvo.
      const intercept = { id: best.id, moduleId: best.moduleId, energy: best.dmg, height: best.z,
        airTarget: best.air ? best.aimUnit : undefined,
        launch: !best.progress && !best.bomblet && best.mount !== undefined
          ? { src: best.src, mount: best.mount, shot: best.shot, tube: best.rackTube } : undefined };
      this.events.push({ t: 'beam', moduleId: I.pdModule, unit: u.id, x1: u.x, y1: u.y, x2: best.x, y2: best.y, side: u.side, intercept });
      this.events.push({ t: 'explode', x: best.x, y: best.y, radius: 0.3, moduleId: I.pdModule, intercept });
    }
  }

  private flushBlasts(): void {
    const pb = this.pendingBlasts;
    for (let k = 0; k < pb.length; k++) {
      const I = this.ints[pb[k]];
      const u = I.u;
      this.dmgSrc = u.id;
      this.dmgKind = 'explosive';
      this.splash(u.x, u.y, I.blastR + I.radius, I.blastDmg, 0.3, 1, u.side, false, I.blastModule, -1, true, I.blastStun > 0 || I.blastSlow > 0 ? ({ stun: I.blastStun || undefined, slow: I.blastSlow || undefined } as ModuleDef) : null); // [aura balance] radius beyond the hull (EMP pop: the burst stuns; scrap mine: shrapnel slows)
      // an ammo rack cooking off hurts its own side too (at 60%: the hulls around it are braced for it)
      if (I.blastFriendly) this.splash(u.x, u.y, I.blastR + I.radius, I.blastDmg * 0.6, 0.3, 1, (1 - u.side) as Side, false, I.blastModule, -1, false);
      this.dmgSrc = -1;
      this.dmgKind = null;
    }
    pb.length = 0;
  }

  // ---------------------------------------------------------------- targeting

  private canHit(w: Wpn, t: SimUnit): boolean {
    return t.flying ? w.hitA : w.hitG;
  }

  /** Don't steer across a whole column each time two neighbours trade
   * the distance lead. If the same main gun covers air and ground,
   * moving between those layers needs the same lead as any other turn. */
  private keepCourse(I:Internal,prior:number):boolean {
    const old=this.units[prior], next=this.units[I.goal], u=I.u;
    if(!next || !old.alive || I.blocker || I.meleeOnly || I.airRole==='bomber' ||
       (old.side!==u.side && !this.visible(u,old)) ||
       I.goal===this.cores[next.side] || prior===this.cores[old.side])return false;
    if(old.flying!==next.flying && (I.strafe || I.prio!=='closest' || !I.mainW?.hitA || !I.mainW.hitG))return false;
    if(old.side!==u.side && this.doomed(prior)){
      // An entire advancing line can switch back and forth as shots
      // are booked against the last two defenders. If both are already
      // covered, keep the present approach until a better target opens.
      return I.prio==='closest' && !u.flying && this.doomed(next.id) && !!I.mainW &&
        this.canHit(I.mainW,old) && this.inRange(u,I.mainW,old,PREAIM_MULT)>=0;
    }
    if(I.prio==='threat'){
      if(this.recentAttacker(I,prior))return true;
      if(this.recentAttacker(I,I.goal))return false;
    }else if(I.prio!=='closest')return false;
    const d=Math.hypot(u.x-old.x,u.y-old.y);
    return d-Math.hypot(u.x-next.x,u.y-next.y)<Math.min(1.8,Math.max(.45,.1*d));
  }

  /** Movement goal: nearest enemy this unit can attack (support units: nearest armed ally). */
  private findGoal(I: Internal): number {
    const u = I.u;
    const units = this.units;
    let best = -1, bestD = Infinity;
    // tug of war: only enemies near our lane count; with none, march on the enemy core
    const core = this.input.tug ? this.cores[u.side === 0 ? 1 : 0] : -1;
    const aggro = core >= 0 ? (I.maxRange + TUG_AGGRO) ** 2 : Infinity;
    if (I.blocker) {
      // pure walls: head for the nearest visible ground enemy (else any) to body-block it
      let bestA = -1, bestAD = Infinity;
      for (let j = 0; j < units.length; j++) {
        const o = units[j];
        if (!o.alive || o.side === u.side || !this.visible(u, o)) continue;
        const dx = o.x - u.x, dy = o.y - u.y, d = dx * dx + dy * dy;
        if (d > aggro && j !== core) continue;
        if (o.flying) { if (d < bestAD) { bestAD = d; bestA = j; } }
        else if (d < bestD) { bestD = d; best = j; }
      }
      return best >= 0 ? best : bestA >= 0 ? bestA : core >= 0 && units[core].alive ? core : -1;
    }
    if (!I.hasWeapon) {
      for (let j = 0; j < units.length; j++) {
        const o = units[j];
        if (!o.alive || o.side !== u.side || o === u || !this.ints[j].hasWeapon) continue;
        const dx = o.x - u.x, dy = o.y - u.y, d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = j; }
      }
      return best;
    }
    const foes = this.liveIdx[u.side === 0 ? 1 : 0], nf = this.liveN[u.side === 0 ? 1 : 0];
    if (I.airRole && I.airRole !== 'gunship') { const g = this.airGoal(I, foes, nf, aggro, core); return g >= 0 ? g : this.coreGoal(I, core); }
    const snap = this.posSnapOk, sx = this.snapX, sy = this.snapY;
    for (let k = 0; k < nf; k++) {
      const j = foes[k];
      // not nearer than the best so far: skip without touching the unit (snapshot = its current position)
      if (snap) { const dx = sx[j] - u.x, dy = sy[j] - u.y; if (!(dx * dx + dy * dy < bestD)) continue; }
      const o = units[j];
      if (!o.alive) continue;
      if (o.flying ? !I.canHitA : !I.canHitG) continue;
      const dx = o.x - u.x, dy = o.y - u.y, d = dx * dx + dy * dy;
      if (d > aggro && j !== core) continue;
      if (d < bestD && this.visible(u, o)) { bestD = d; best = j; }
    }
    return best >= 0 ? best : this.coreGoal(I, core);
  }

  /** Swap a unit for a re-armed copy of itself (tug of war: a castle buys a new gun): the copy stands where it stood,
   *  keeps its hp, max hp, armour and core role, and the old one leaves the field without a death. Between step()s
   *  only. Returns the new unit's id. */
  replaceUnit(id: number, design: Design): number {
    const old = this.units[id];
    const nid = this.spawnBlock(old.side, old.uid, design, old.level, [{ x: old.x, y: old.y }])[0];
    const u = this.units[nid];
    u.angle = old.angle;
    u.maxHp = old.maxHp;
    u.hp = old.hp;
    u.stats = { ...u.stats, armor: old.stats.armor };
    old.alive = false;
    old.moving = false;
    if (this.transmitting.size) this.retireRays();
    for (const s of [0, 1] as Side[]) if (this.cores[s] === id) this.cores[s] = nid;
    this.rebuildHash();
    return nid;
  }

  /** collision radius of a unit (cells): what other units are kept out of */
  radiusOf(id: number): number { return this.ints[id].radius; }

  /** Visual tracking before a target enters firing range. Read the same
   * candidate used to slew this mount, without running acquisition again. */
  preaimTarget(id:number, mount:number):number {
    return this.ints[id]?.wpns[mount]?.preaim ?? -1;
  }

  /** Read the same spin state as fire control, including target changes
   * and partial spin retained while traversing. No second clock in the view. */
  rotarySpin(id:number, mount:number):number {
    return this.ints[id]?.wpns[mount]?.spin ?? 0;
  }

  /** Installed cyclic rate in rounds/s. Target loss runs the drive down
   * through the same speed range. A stalled or parked drive is unpowered. */
  rotaryRate(id:number, mount:number):number {
    const I = this.ints[id], w = I?.wpns[mount];
    if (!w?.def.spinUp || w.spin < 1e-9 || !I.u.alive || I.u.stun > 0) return 0;
    const speed = (1 - I.u.slow) * (I.fireRate + I.rateAura) * (SPIN_MIN + (1 - SPIN_MIN) * w.spin);
    return Math.min(TICK_RATE, speed / (w.def.cooldown ?? 1));
  }

  /** Apply projectile lead to an interpolated render point. Use the same
   * intercept as fire control without advancing acquisition or the mount. */
  trackingLead(id:number, mount:number, target:number, mx:number, my:number, at:{x:number;y:number}):void {
    const I=this.ints[id], w=I?.wpns[mount], t=this.units[target];
    if (!w || !t?.alive) return;
    const dx=at.x-t.x, dy=at.y-t.y;
    this.aimPoint(I,w,t,mx,my,at);
    at.x+=dx;
    at.y+=dy;
  }

  /** Visual cue only. A fast jet can traverse the pre-aim band between
   * scans. Use its existing flight goal to start travel of the bay doors.
   * The last stick may still have a second round on the shuttle after
   * the magazine has been debited and the return flight has started. */
  bombRunStage(id:number, mount:number): 'idle' | 'approach' | 'ripple' {
    const I = this.ints[id], w = I?.wpns[mount];
    if (!w?.bomb || !I.u.alive || I.u.stun > 0 || I.u.disarm > 0) return 'idle';
    if (w.burstLeft > 0) return 'ripple';
    const u = I.u, m = u.mounts[mount];
    if (m.reloading || I.rearming) return 'idle';
    if (m.target >= 0) return 'approach';
    const t = this.units[w.preaim >= 0 ? w.preaim : I.goal];
    if (!t?.alive || t.flying || t.side === u.side || !this.visible(u,t)) return 'idle';
    const dx = t.x-u.x, dy = t.y-u.y;
    const lead = w.range + this.ints[t.id].bound + I.bound + .43 * I.speed;
    return dx*dx+dy*dy <= lead*lead ? 'approach' : 'idle';
  }

  /** Camera forecast of the first release on the current flight line.
   * The flight goal can be beyond the front rank, and a loaded rack can
   * cross a different enemy before it. Never steer, acquire or advance
   * the simulation here. Replace the forecast with the real drop at fire. */
  incomingRun(id:number,horizonSeconds:number,viewer:Side) {
    const I=this.ints[id], u=I?.u;
    if (!u?.alive || !u.flying || (u.cloaked && u.side!==viewer) || this.done ||
        I.rearming || u.stun>0 || u.disarm>0 || !(horizonSeconds>=DT)) return;
    if (I.strafe && Math.hypot(I.lvx,I.lvy)<.1) return;
    const side=u.side===0 ? 1 : 0, rate=(1-u.slow)*(I.fireRate+I.rateAura);
    const c=Math.cos(u.angle), s=Math.sin(u.angle);
    // Weapons fire before movement. The next tick's release uses the
    // rack at its current location, but the event arrives one tick later.
    let first=Math.floor(horizonSeconds*TICK_RATE+1e-9), score=Infinity;
    let target=-1, mount=-1, x=0, y=0;
    for (let i=0;i<I.wpns.length;i++) {
      const w=I.wpns[i], m=u.mounts[i];
      if (!w?.bomb || (m.reloading && !w.burstLeft)) continue;
      const cooldown=w.burstLeft ? w.burstTimer : m.cooldown;
      const ready=Math.max(0,I.bombGate-this.tick,Math.ceil(cooldown/(DT*rate)-1e-9)-1);
      if (ready>=first) continue;
      const offset=this.mountSide(I,w), fore=this.mountFore(I,w);
      const mx=u.x+c*fore-s*offset, my=u.y+s*fore+c*offset;
      const lead=this.dropLead(w);
      for (let k=0;k<this.liveN[side];k++) {
        const T=this.ints[this.liveIdx[side][k]], t=T.u;
        if (!t.alive || t.flying || !this.visible(u,t) || this.doomed(t.id)) continue;
        const vx=I.lvx-T.lvx, vy=I.lvy-T.lvy, v2=vx*vx+vy*vy;
        const time=this.dropTime(I,w,T), dx=t.x-mx-vx*time, dy=t.y-my-vy*time;
        const tolerance=this.dropTolerance(w,T);
        let wait=ready;
        if (v2>1e-9) {
          // First tick inside both the stick's lead window and the
          // circular release tolerance, in the target's moving frame.
          const along=(dx*vx+dy*vy)/v2, cross=dx*vy-dy*vx;
          const room=tolerance*tolerance-cross*cross/v2;
          if (room<0) continue;
          const open=along-Math.min(lead,Math.sqrt(room/v2));
          wait=Math.max(wait,Math.ceil(open*TICK_RATE-1e-9));
        }
        if (wait>=first || (wait+1===first && mount>=0 && mount!==i)) continue;
        const dt=wait*DT;
        const error=((dx-vx*dt)**2+(dy-vy*dt)**2)/(tolerance*tolerance);
        if (error>1) continue;
        const rank=t.id===m.target ? -1 : error;
        if (wait+1===first && rank>=score) continue;
        first=wait+1; score=rank; target=t.id; mount=i;
        x=mx+I.lvx*dt; y=my+I.lvy*dt;
      }
    }
    if (target>=0) return {target,mount,eta:first/TICK_RATE,x,y};
  }

  /** Widen a unit's collision circle (tug of war: the castle's drawn base reaches past its hull's footprint). Capped at
   *  the largest hull's bound (MAX_RADIUS), which the neighbour scans are sized for. Between step()s only. */
  setRadius(id: number, r: number): void {
    const I = this.ints[id];
    r = Math.min(r, MAX_RADIUS);
    I.radius = r;
    I.bound = Math.max(I.bound, r);
    this.radA[id] = r;
    this.snapB[id] = I.bound;
    this.sepQ[id] = Math.max(I.bound, r);
    this.maxSepQ = Math.max(this.maxSepQ, this.sepQ[id]);
  }

  /** tug of war overtime: a core loses hp past its shields and armour; at 0 it is destroyed */
  private crumble(u: SimUnit, amt: number): void {
    if (!u.alive) return;
    u.hp -= amt;
    if (u.hp > 0) return;
    u.hp = 0;
    u.alive = false;
    this.tallies[u.id].deathTick = this.tick;
    this.events.push({ t: 'death', unit: u.id, x: u.x, y: u.y, size: u.stats.size, flying: u.flying, moduleId: '', overkill: 0, hit: 1, kind: 'explosive', wreck: 3 });
  }

  /** tug of war: the enemy core when nothing nearer is worth a fight and our guns can hit it (-1 otherwise) */
  private coreGoal(I: Internal, core: number): number {
    if (core < 0 || !this.units[core].alive) return -1;
    return (this.units[core].flying ? I.canHitA : I.canHitG) ? core : -1;
  }

  /** Goal of a flyer by air role (stats.ts airRole): fighters hunt aircraft (ground only once the sky is clear),
   *  bombers go for the most valuable ground target in reach of a run, harassers for artillery and support. A
   *  role weight scales the squared distance, so a much nearer target still wins over a far preferred one. */
  private airGoal(I: Internal, foes: ArrayLike<number>, nf: number, aggro = Infinity, core = -1): number {
    const u = I.u, units = this.units, role = I.airRole;
    let best = -1, bestS = Infinity, air = -1, airS = Infinity;
    for (let k = 0; k < nf; k++) {
      const j = foes[k];
      const o = units[j];
      if (!o.alive || (o.flying ? !I.canHitA : !I.canHitG) || !this.visible(u, o)) continue;
      const O = this.ints[j];
      const dx = o.x - u.x, dy = o.y - u.y;
      let sc = dx * dx + dy * dy;
      if (sc > aggro && j !== core) continue;
      if (role === 'fighter') sc *= o.flying ? 0.08 : 3;
      else if (role === 'bomber') {
        // Defensive guns can clean up aircraft once there is nothing left to bomb.
        // Keep the fallback separate: even a passing aircraft cannot outweigh a viable ground run.
        if (o.flying) {
          if (sc < airS) { airS = sc; air = j; }
          continue;
        }
        sc /= Math.max(1, O.valueVal / 20);
      }
      else if (role === 'harasser') sc *= o.flying ? 2 : O.isSupport || o.stats.range >= 10 ? 0.25 : 1;
      if (sc < bestS) { bestS = sc; best = j; }
    }
    return best >= 0 ? best : air;
  }

  /** distance from a world point to the nearest point of O's oriented footprint box (0 inside) */
  private boxDist(O: Internal, px: number, py: number, o = O.u): number {
    const dx = px - o.x, dy = py - o.y, c = Math.cos(o.angle), sn = Math.sin(o.angle);
    const ex = Math.max(Math.abs(dx * c + dy * sn) - O.hl, 0), ey = Math.max(Math.abs(-dx * sn + dy * c) - O.hw, 0);
    return Math.sqrt(ex * ex + ey * ey);
  }

  /** how far an elongated unit's footprint reaches from its centre toward the direction (dx, dy) */
  private extToward(I: Internal, dx: number, dy: number): number {
    const phi = Math.atan2(dy, dx) - I.u.angle;
    return Math.abs(Math.cos(phi)) * I.hl + Math.abs(Math.sin(phi)) * I.hw;
  }

  /** distance from a world point to O's edge (negative inside a round footprint) */
  private edgeC(O: Internal, px: number, py: number, o = O.u): number {
    return O.elong ? this.boxDist(O, px, py, o) : Math.hypot(px - o.x, py - o.y) - O.radius;
  }

  /** edge-to-edge gap between two units (center distance minus both radii for square hulls) */
  private gap(I: Internal, O: Internal, o = O.u): number {
    if (!I.elong && !O.elong) return Math.hypot(o.x - I.u.x, o.y - I.u.y) - I.radius - O.radius;
    const ext = I.elong ? this.extToward(I, o.x - I.u.x, o.y - I.u.y) : I.radius;
    return this.edgeC(O, I.u.x, I.u.y, o) - ext;
  }

  // [mount origins] world position of a weapon's mount, written to mpx/mpy (no allocation). The hull angle's
  // cos/sin are cached on the unit and only recomputed when u.angle has changed since the last call.
  private mpx = 0;
  private mpy = 0;
  private foot = { x: 0, y: 0 };
  private mountSide(I:Internal,w:Wpn) {
    return w.bomb && I.bank ? w.oy*I.bank.cos + (w.bomb[0]-I.bank.level)*I.bank.sin : w.oy;
  }

  private mountFore(I:Internal,w:Wpn) {
    const b=I.bank;
    return w.bomb && b ? w.ox*b.cp+((w.bomb[0]-b.level)*b.cos-w.oy*b.sin)*b.sp : w.ox;
  }

  private mountAt(I: Internal, w: Wpn): void {
    const u = I.u;
    if (w.ox === 0 && w.oy === 0 && !w.bomb) { this.mpx = u.x; this.mpy = u.y; return; }
    if (w.drive) {
      // Even the independent AA bearing rides the turning shoulders.
      // A wrist carries its trunnion a little ahead of the swivel.
      const table=u.mounts[w.drive.waist].angle, c=Math.cos(table), s=Math.sin(table);
      const joint=w.drive.joint, arm=joint?.[5]??0;
      this.mpx=u.x+c*(w.ox-arm)-s*w.oy;
      this.mpy=u.y+s*(w.ox-arm)+c*w.oy;
      if (joint && arm) {
        const yaw=u.mounts[joint[1]].angle;
        this.mpx+=arm*Math.cos(yaw); this.mpy+=arm*Math.sin(yaw);
      }
      return;
    }
    if (I.trigA !== u.angle) { I.trigA = u.angle; I.cosA = Math.cos(u.angle); I.sinA = Math.sin(u.angle); }
    if(w.race && w.sweep){
      const x=w.sweep[2],z=w.sweep[3],fore=w.ox-x,side=w.oy-z;
      const c=Math.cos(w.race.angle),s=Math.sin(w.race.angle);
      this.mpx=u.x+I.cosA*x-I.sinA*z+c*fore-s*side;
      this.mpy=u.y+I.sinA*x+I.cosA*z+s*fore+c*side;
      return;
    }
    const side=this.mountSide(I,w),fore=this.mountFore(I,w);
    this.mpx = u.x + I.cosA * fore - I.sinA * side;
    this.mpy = u.y + I.sinA * fore + I.cosA * side;
  }

  private inRange(u: SimUnit, w: Wpn, t: SimUnit, mult: number): number {
    this.mountAt(this.ints[u.id], w);
    return this.inRangeFrom(this.mpx, this.mpy, u, w, t, mult);
  }

  /** [mount origins] range check measured from the weapon's mount point (px, py); returns the mount-to-target-centre
   *  distance, or -1 when out of range. Melee mounts sit at the unit centre (ox = oy = 0). */
  private inRangeFrom(px: number, py: number, u: SimUnit, w: Wpn, t: SimUnit, mult: number): number {
    const dx = t.x - px, dy = t.y - py;
    const T = this.ints[t.id], U = this.ints[u.id];
    const lim = w.range * mult + T.bound + (w.melee ? U.bound : 0);
    if (dx * dx + dy * dy > lim * lim) return -1;
    const d = Math.sqrt(dx * dx + dy * dy);
    // edge-to-edge: nearest point of the target's (oriented) footprint, minus our own reach toward it for melee
    let edge = T.elong ? this.boxDist(T, px, py) : d - T.radius;
    if (w.melee) edge -= U.elong ? this.extToward(U, dx, dy) : U.radius;
    if (edge > w.range * mult || d < w.minRange) return -1;
    // The footprint is still the range limit. Its empty middle cannot
    // trip a wrist between two legs, even on a held target.
    if (w.melee && U.toolTravel && mult < PREAIM_MULT && meleeFoot(u, t, this.foot)) {
      const reach = U.toolTravel + w.range * (mult - 1);
      if ((this.foot.x - px) ** 2 + (this.foot.y - py) ** 2 > reach * reach) return -1;
    }
    return d;
  }

  private findTarget(u: SimUnit, w: Wpn, m?:MountState): number {
    const I=this.ints[u.id];
    // During a reload the current aim can itself dominate the focus
    // vote. Only exclude departing contacts when this one is leaving.
    let horizon=0;
    if(m && m.target>=0 && m.cooldown>DT && !w.melee && !w.bomb && !w.burstLeft && !w.salvoLeft &&
       !m.guide && I.prio==='closest'){
      this.mountAt(I,w);
      const time=this.nextShot(I,m);
      if(this.outsideRangeAt(I,w,this.units[m.target],this.mpx,this.mpy,time))horizon=time;
    }
    return this.pickTarget(I,w,1,horizon);
  }

  private nextShot(I:Internal,m:MountState) {
    return Math.min(1.4,m.cooldown/Math.max(.1,(1-I.u.slow)*(I.fireRate+I.rateAura)));
  }

  /** Lower scores are better. Use the same orders for first acquisition
   * and judging whether a new contact justifies breaking an existing lock. */
  private priority(I:Internal, O:Internal, d:number):number {
    const o=O.u;
    switch(I.prio){
      case 'farthest': return -d;
      case 'lowestHp': return o.hp;
      case 'highestHp': return -o.hp;
      case 'highestDps': return -O.dpsVal;
      case 'lowestDps': return O.dpsVal;
      case 'aircraft': return o.flying ? 0 : 1;
      case 'armored': return -o.stats.armor;
      case 'longestRange': return -o.stats.range;
      case 'support': return O.isSupport ? 0 : 1;
      case 'valuable': return -O.valueVal;
      case 'swarm': return O.swarmKey;
      default: return I.airRole==='fighter' && o.flying ? d*.3 : d;
    }
  }

  /** Project the mount relative to the target, using their recent travel
   * without separation impulses. This only informs a change of aim. Actual
   * range, clearance and visibility are still checked on the current tick. */
  private outsideRangeAt(I:Internal,w:Wpn,t:SimUnit,mx:number,my:number,time:number,range=w.range*RANGE_KEEP){
    const T=this.ints[t.id];
    const x=mx+(I.paceX-T.paceX)*time, y=my+(I.paceY-T.paceY)*time;
    return this.edgeC(T,x,y)>range ||
      (w.minRange>0 && (t.x-x)**2+(t.y-y)**2<w.minRange*w.minRange);
  }

  /** Only independent ground guns watching the nearest approach.
   * Flight paths, shared joints and minimum ranges need their own lines. */
  private forecastApproach(I:Internal,w:Wpn) {
    return I.prio==='closest' && !I.u.flying && !w.drive && !w.bomb && !w.melee &&
      w.def.spinal==null && !w.minRange;
  }

  /** Decide only between two live contacts. Losing sight, range or a
   * victim bypasses this entirely, as do deliberate sweeps and bomb drops. */
  private handoff(I:Internal,w:Wpn,m:MountState,held:number,cand:number,preaim:boolean):number {
    const confirmed=w.challenger===cand;
    w.challenger=-1;
    if(held<0)return cand;
    const t=this.units[held], u=I.u;
    if(preaim && (!t.alive || !this.visible(u,t) || this.inRange(u,w,t,PREAIM_MULT)<0))return cand;
    if(cand<0 || held===cand)return held;
    if(w.bomb)return cand;
    // The launcher owns the remainder of the ripple. Its transfer
    // logic excludes the rockets still in its own magazine.
    if(w.salvoLeft && w.resvTgt===held)return held;
    const next=this.units[cand];
    if(this.doomed(cand))return held;
    this.mountAt(I,w);
    const mx=this.mpx, my=this.mpy;
    if(!preaim){
      // Even the fallback when nothing is clear can be obstructed. Two
      // blocked lanes must not trade places on every feed tick.
      if(w.lanes || w.sweep || w.up || w.orbit || w.melee){
        const at=this.aimPoint(I,w,next,mx,my);
        if(this.masked(u,w,next,at.x,at.y))return held;
      }
      if(w.masked)return cand;
    }
    if(this.doomed(held))return cand;
    if(!preaim && (w.burstLeft || w.salvoLeft || m.guide))return held;
    if(I.prio==='threat'){
      if(this.recentAttacker(I,held))return held;
      if(this.recentAttacker(I,cand))return cand;
    }
    if(preaim && this.forecastApproach(I,w)){
      if(!this.outsideRangeAt(I,w,next,mx,my,PREAIM_TIME,w.range) && this.outsideRangeAt(I,w,t,mx,my,PREAIM_HOLD,w.range))return cand;
      if(!this.outsideRangeAt(I,w,t,mx,my,PREAIM_TIME,w.range) && this.outsideRangeAt(I,w,next,mx,my,PREAIM_HOLD,w.range))return held;
    }
    const d=Math.hypot(t.x-mx,t.y-my), dc=Math.hypot(next.x-mx,next.y-my);
    const a=this.priority(I,this.ints[held],d), b=this.priority(I,this.ints[cand],dc);
    const closest=I.prio==='closest'||I.prio==='threat';
    if(!closest && I.prio!=='farthest' && a!==b){
      // Keep explicit orders responsive. A few points of damage trading
      // places between similar tanks is not a new health priority.
      if(I.prio!=='lowestHp' && I.prio!=='highestHp')return b<a ? cand : held;
      if(a-b<.1*Math.abs(a))return held;
      if(a-b>.2*Math.abs(a) || confirmed)return cand;
    }else{
      if(!preaim && !w.melee && m.cooldown>DT){
        const time=this.nextShot(I,m);
        const leaving=this.outsideRangeAt(I,w,t,mx,my,time);
        if(leaving!==this.outsideRangeAt(I,w,next,mx,my,time))return leaving ? cand : held;
      }
      const gain=closest || I.prio==='farthest' ? a-b : d-dc;
      const margin=I.prio==='farthest' ? .06 : preaim ? .12 : .18;
      const scale=closest ? a : d;
      if(gain<Math.max(.28,margin*scale))return held;
      if(confirmed || gain>=.4*scale || w.melee ||
          (I.prio==='farthest' && gain>TURN_TIE_FRAC*w.range))return cand;
    }
    w.challenger=cand;
    return held;
  }

  private recentAttacker(I:Internal,id:number):boolean {
    const last=this.blockAtk[I.block]===id ? this.blockAtkT[I.block] : this.attackers[I.block]?.get(id);
    return last!==undefined && this.tick-last<=THREAT_MEMORY;
  }

  /** The previous target may still be alive when the gunner is free
   * to start traversing. Count rounds already on the way. A cutting
   * laser owns its lock until the victim is actually gone. */
  private inStream(w: Wpn) {
    return w.stream && this.tick-w.lastFire <= STREAM_TICKS;
  }

  /** Walk a nozzle or suppressor across one light formation. Once a
   * vehicle is well alight or pinned, further doses on it do little.
   * Stay inside the ordered group, favor an adjacent barrel bearing,
   * and never chase a cloaked unit, an overhead flyby or a blocked lane. */
  private fanTarget(I: Internal,w: Wpn,m: MountState,t: SimUnit) {
    const flame=w.def.projectile==='flame';
    if (flame ? t.burning<1 : !w.def.slow || t.slow<.38) return -1;
    if (t.stats.size>2 || t.leap) return -1;
    w.fanCheck=this.tick+4;
    const u=I.u, block=this.ints[t.id].block;
    const count=this.gatherSideNear(t.side,t.x,t.y,6,4.5);
    this.mountAt(I,w);
    const mx=this.mpx,my=this.mpy;
    let best=-1,cost=Infinity;
    for (let k=0;k<count;k++) {
      const id=this.scratch[k], o=this.units[id];
      if (!o.alive || this.ints[id].block!==block || id===t.id || o.flying!==t.flying || o.leap ||
          (flame ? o.burning>.4 : o.slow>.2) || this.doomed(id)) continue;
      const span=(o.x-t.x)**2+(o.y-t.y)**2;
      if (span>4.5**2 || this.inRangeFrom(mx,my,u,w,o,1)<0 || !this.visible(u,o) || !this.canHit(w,o)) continue;
      const p=this.aimPoint(I,w,o,mx,my);
      const want=w.sweep ? u.angle+raceBearing(w.sweep,p.x-u.x,p.y-u.y,u.angle) : Math.atan2(p.y-my,p.x-mx);
      const turn=Math.abs(angDiff(m.angle,want));
      if (turn>.52 || this.masked(u,w,o,p.x,p.y)) continue;
      const score=turn+.025*span;
      if ((score<cost || (score===cost && id<best)) && this.screeningHull(I,w,mx,my,p.x,p.y,this.ints[id],count)<0) {
        cost=score; best=id;
      }
    }
    return best;
  }

  /** A fan only needs a veto from its gathered neighbours. On a fresh
   * handoff, return the nearest screen among the already legal targets. */
  private screeningHull(I:Internal,w:Wpn,mx:number,my:number,x:number,y:number,O:Internal,count:number,candidates?:Int32Array) {
    // Aerial passes and unmeasured high mounts can see over low roofs.
    if (I.u.flying || I.u.leap || O.u.flying || (!w.up && I.u.stats.size>=3)) return -1;
    const dx=x-mx, dy=y-my, len2=dx*dx+dy*dy;
    const ids=candidates??this.scratch;
    let first=-1, nearest=len2;
    for (let k=0;k<count;k++) {
      const F=this.ints[ids[k]], front=F.u;
      if (F===O || !front.alive || front.flying || front.leap) continue;
      const vx=front.x-mx, vy=front.y-my;
      const along=vx*dx+vy*dy, across=vx*dy-vy*dx;
      if (along<=0 || along>=len2 || across*across>F.capR*F.capR*len2) continue;
      const bore=w.up?.[0]??I.stops?.height??.7, aim=O.stops?.height??.7;
      if (bore+(aim-bore)*along/len2>(F.stops?.section?.[1]??1.2)) continue;
      if (!candidates) {
        if (this.visible(I.u,front)) return front.id;
      } else if (along<nearest || (along===nearest && front.id<first)) {
        first=front.id;
        nearest=along;
      }
    }
    return first;
  }

  /** Choose among valid targets (right layer, visible, within w.range * mult) by the unit's priority. */
  private pickTarget(I: Internal, w: Wpn, mult: number, horizon=0, forecast=false): number {
    const u = I.u;
    const units = this.units;
    const prio = I.prio;
    // [mount origins] ranges are measured from this weapon's mount, computed once per call
    this.mountAt(I, w);
    const mx = this.mpx, my = this.mpy;
    if (prio === 'threat') {
      const a = this.blockAtk[I.block];
      if (a >= 0 && this.tick - this.blockAtkT[I.block] <= THREAT_MEMORY) {
        const o = units[a];
        if (o.alive && o.side !== u.side && !this.doomed(a) && this.canHit(w, o) && this.inRangeFrom(mx, my, u, w, o, mult) >= 0 && this.visible(u, o) &&
            this.strikeHeight(u,w,o,mx,my,o.x,o.y)>=0) return a;
      }
    }
    let best = -1, bestS = Infinity, bestD = Infinity;
    let doomedBest = -1, doomedD = Infinity, highBest = -1, highD = Infinity;
    // valid candidates in scan order, kept for the focus pass (most scans find none, so focus is only worked out
    // when there is something to choose between; nothing in the scan below depends on it)
    const focus = I.focus, candJ = this.candJ, candS = this.candS, candD = this.candD;
    // closest / farthest with a slow turret or a hull-fixed gun: near-ties go to the one quickest to swing onto
    const hot = mult===1 && this.inStream(w);
    // A cold gun or a melee tool must also have an open line to its
    // first victim. Keep explicit orders and the driver's course separate.
    const checkLane = (hot || (mult===1 && prio==='closest')) &&
      (w.lanes || w.sweep || w.up || w.orbit || w.melee);
    let imminent = false;
    const turnAware = (prio === 'closest' || prio === 'farthest') && (hot || this.turnAware(w));
    const keep = focus || turnAware;
    let nc = 0;
    // short-range weapons only look at the spatial hash neighbourhood (hash is at most one step stale);
    // ties are broken by lowest index so the result does not depend on iteration order
    let src = this.liveIdx[u.side === 0 ? 1 : 0];
    let cnt = this.liveN[u.side === 0 ? 1 : 0];
    const reach = w.range * mult + MAX_RADIUS + (w.melee ? I.bound : 0) + 1.5;
    // conservative pre-filter (a hair looser than inRange's own bound check, same positions): skips far units
    // without touching their objects; everything that passes goes through the exact checks below
    // [mount origins] centred on the weapon's mount, like inRangeFrom
    const snap = this.posSnapOk, sx = this.snapX, sy = this.snapY, sb = this.snapB;
    const ux = mx, uy = my, limBase = w.range * mult + (w.melee ? I.bound : 0) + 1e-6;
    // most scans find nothing: no enemy anywhere in range's bounding box means no candidate (and no focus pass)
    if (snap) {
      const L = limBase + this.maxSepQ + 1e-6;
      if (!this.anyIn(u.side === 0 ? 1 : 0, ux - L, ux + L, uy - L, uy + L)) return -1;
    }
    if (reach <= 12) { cnt = this.gatherSideNear(u.side === 0 ? 1 : 0, mx, my, reach, limBase + this.maxSepQ); src = this.scratch; }
    for (let k = 0; k < cnt; k++) {
      const j = src[k];
      if (snap) {
        const dx = sx[j] - ux, dy = sy[j] - uy, lim = limBase + sb[j];
        if (dx * dx + dy * dy > lim * lim) continue;
      }
      const o = units[j];
      if (!o.alive || o.side === u.side || !this.canHit(w, o)) continue;
      const d = this.inRangeFrom(mx, my, u, w, o, mult);
      if (d < 0 || !this.visible(u, o)) continue;
      if (horizon && this.outsideRangeAt(I,w,o,mx,my,horizon)) continue;
      // already doomed by rounds in flight: only a fallback when nothing else is in reach
      if (this.doomed(j)) { if (doomedBest < 0 || d < doomedD) { doomedBest = j; doomedD = d; } continue; }
      // Keep tracking a high contact if it is the only one. A reachable
      // opponent takes priority over a bomber passing above the wing.
      if ((w.up || w.orbit) && this.strikeHeight(u,w,o,mx,my,o.x,o.y)<0) {
        if (d < highD || (d === highD && j < highBest)) { highBest = j; highD = d; }
        continue;
      }
      // The barrel may clear the current vehicle but foul the deck
      // on the lead for its neighbour. Check that exact line. Retain
      // an obstructed contact as a fallback so the driver can open it.
      if (checkLane) {
        const at=this.aimPoint(I,w,o,mx,my);
        if (this.masked(u,w,o,at.x,at.y)) {
          if (d<highD || (d===highD && j<highBest)) { highBest=j; highD=d; }
          continue;
        }
      }
      // Keep focus and turn-time ties within the group that can reach
      // the actual trigger line soon. Keep the usual scan if none can.
      if (forecast) {
        const enters = !this.outsideRangeAt(I,w,o,mx,my,PREAIM_TIME,w.range);
        if (imminent && !enters) continue;
        if (enters && !imminent) {
          imminent = true;
          bestS = bestD = Infinity;
          nc = 0;
        }
      }
      const sc=this.priority(I,this.ints[j],d);
      if (sc < bestS - 1e-9 || (Math.abs(sc - bestS) <= 1e-9 && (d < bestD || (d === bestD && j < best)))) { bestS = sc; bestD = d; best = j; }
      if (keep) { candJ[nc] = j; candS[nc] = sc; candD[nc] = d; nc++; }
    }
    if (nc === 0) return best >= 0 ? best : highBest >= 0 ? highBest : doomedBest;
    if (!focus) return this.turnTie(I, w, mx, my, nc, bestS, -1, mult);
    // focus: enemies that allies nearby (and we ourselves) are already shooting are preferred
    const stamp = ++this.focusStamp;
    const fcnt = this.gatherSideNear(u.side, u.x, u.y, FOCUS_RADIUS + MAX_RADIUS, FOCUS_RADIUS);
    const fr2 = FOCUS_RADIUS * FOCUS_RADIUS * (1 + 1e-9);
    for (let q = 0; q < fcnt; q++) {
      const ai = this.scratch[q];
      // clearly outside the focus radius (exact hypot test below would reject it too): skip without touching it
      if (snap) { const dx = sx[ai] - u.x, dy = sy[ai] - u.y; if (dx * dx + dy * dy > fr2) continue; }
      const a = units[ai];
      if (!a.alive || a.side !== u.side) continue;
      if (a !== u && hypotGt(a.x - u.x, a.y - u.y, FOCUS_RADIUS)) continue;
      for (const m of a.mounts) if (m.target >= 0) this.focusMark[m.target] = stamp;
    }
    let fBest = -1, fS = Infinity, fD = Infinity;
    for (let c = 0; c < nc; c++) {
      const j = candJ[c], sc = candS[c], d = candD[c];
      if (this.focusMark[j] === stamp && (sc < fS - 1e-9 || (Math.abs(sc - fS) <= 1e-9 && (d < fD || (d === fD && j < fBest))))) { fS = sc; fD = d; fBest = j; }
    }
    if (!turnAware) return fBest >= 0 ? fBest : best;
    return this.turnTie(I, w, mx, my, nc, fBest >= 0 ? fS : bestS, fBest >= 0 ? stamp : -1, mult);
  }

  /** Does this weapon's closest / farthest pick weigh turning time (see FAST_TRAVERSE)? */
  private turnAware(w: Wpn): boolean {
    return !!w.bomb || w.def.spinal != null || w.traverse < FAST_TRAVERSE;
  }

  /** Turn-aware tie-break of a closest / farthest pick: among the gathered candidates (candJ/candS/candD, nc of them;
   *  only focus-marked ones when stamp >= 0) whose score is within the tie band of `bestS` -- max(TURN_TIE_M m,
   *  TURN_TIE_FRAC x range), in the score's distance units -- the one the mount (or, for hull-fixed weapons, the hull)
   *  can swing onto fastest. The cost is the turning time plus the round's flight time to it (hitscan: none), i.e.
   *  how soon a round can land: without the flight term slow-shell guns (the barrage) took the tie straight down the
   *  barrel even when it sat a full band farther, losing hits on fast units to the longer flight and wider spread.
   *  Equal costs fall back to score, distance, then lowest index. */
  private turnTie(I: Internal, w: Wpn, mx: number, my: number, nc: number, bestS: number, stamp: number, mult: number): number {
    const hot=this.inStream(w);
    const band = Math.max(TURN_TIE_M / METERS_PER_CELL, (hot ? .19 : TURN_TIE_FRAC) * w.range);
    const u = I.u, units = this.units, candJ = this.candJ, candS = this.candS, candD = this.candD;
    // the mount carrying this weapon (its barrel angle is where the swing starts from)
    const mi = I.wpns.indexOf(w);
    const mAng = mi >= 0 ? u.mounts[mi].angle : u.angle;
    const hull = w.bomb || w.def.spinal != null;
    const spinal = w.bomb ? 0 : w.def.spinal ?? 0;
    const rate = hull ? (w.bomb ? I.turn : spinRate(I) * 0.5) : w.traverse;
    const kind = w.def.projectile ?? 'bullet';
    const hitscan = kind === 'beam' || kind === 'rail' || kind === 'lightning' || kind === 'melee' || kind === 'none';
    const invSpeed = w.bomb || hitscan ? 0 : 1 / Math.max(1e-3, w.def.projectileSpeed ?? 15);
    let best = -1, bT = Infinity, bS = Infinity, bD = Infinity;
    for (let c = 0; c < nc; c++) {
      const j = candJ[c], sc = candS[c], d = candD[c];
      if (sc > bestS + band + 1e-9 || (stamp >= 0 && this.focusMark[j] !== stamp)) continue;
      const o = units[j];
      // Rank near ties by the same intercept the motor is following.
      // A fast vehicle can cross the current tube line long before a
      // shell arrives, while another is already under the laid barrel.
      const at=invSpeed ? this.aimPoint(I,w,o,mx,my) : o;
      const brg = Math.atan2(at.y - my, at.x - mx);
      const ang = hull ? Math.max(0, Math.abs(angDiff(u.angle, brg)) - spinal) : Math.abs(angDiff(mAng, brg));
      // (a hull that cannot turn -- static -- can't trade turning for distance: only the flight time differs)
      // A snap from the ground to an aircraft is often the longest
      // part of the handoff. Within the current priority band, value
      // the neighbouring silhouette the barrel can reach first.
      const layerChange = hot && w.lastContact>=0 && o.flying!==units[w.lastContact].flying;
      const tt = (rate > 1e-6 ? ang / rate : 0) + d * invSpeed + (layerChange ? .22 : 0);
      if (tt < bT - 1e-9 || (Math.abs(tt - bT) <= 1e-9 && (sc < bS - 1e-9 || (Math.abs(sc - bS) <= 1e-9 && (d < bD || (d === bD && j < best)))))) {
        bT = tt; bS = sc; bD = d; best = j;
      }
    }
    // Ally focus or a short traverse can also favour a screened second
    // rank after a kill. Only redirect a new Slow Beam lock on Closest.
    // A crossing hull must never steal a channel already on its target.
    if (hot && mult===1 && w.def.id==='slowbeam' && I.prio==='closest' &&
        best>=0 && best!==w.lastContact && units[best].stats.size<=2 && !units[best].leap) {
      const o=units[best];
      const front=this.screeningHull(I,w,mx,my,o.x,o.y,this.ints[best],nc,candJ);
      if (front>=0) return front;
    }
    return best;
  }

  /** Escort bookkeeping: nearest living unit of the escorted block, and the threat to engage near it. */
  private refreshEscort(I: Internal): void {
    const u = I.u, units = this.units;
    let e = -1, bd = Infinity;
    for (const j of this.blockUnits[I.escortBlock]) {
      const o = units[j];
      if (!o.alive) continue;
      const d = (o.x - u.x) * (o.x - u.x) + (o.y - u.y) * (o.y - u.y);
      if (d < bd) { bd = d; e = j; }
    }
    // Keep a living partner when two squad members trade nearest by inches.
    const current = units[I.escUnit];
    if (current?.alive && e !== I.escUnit && Math.hypot(current.x - u.x, current.y - u.y) <= Math.sqrt(bd) + 0.8) e = I.escUnit;
    if (e !== I.escUnit) I.lastIntercept = -Infinity;
    I.escUnit = e;
    I.escThreat = -1;
    if (e < 0 || !I.hasWeapon) return;
    const E = units[e];
    // the escorted unit's own target, if we can hit it
    for (const m of E.mounts) {
      if (m.target < 0) continue;
      const t = units[m.target];
      if (t.alive && t.side !== u.side && (t.flying ? I.canHitA : I.canHitG) && this.visible(u, t)) { I.escThreat = m.target; return; }
    }
    // else the nearest enemy to it
    let bt = -1, btd = ESCORT_THREAT * ESCORT_THREAT;
    for (let j = 0; j < units.length; j++) {
      const o = units[j];
      if (!o.alive || o.side === u.side || (o.flying ? !I.canHitA : !I.canHitG) || !this.visible(u, o)) continue;
      const d = (o.x - E.x) * (o.x - E.x) + (o.y - E.y) * (o.y - E.y);
      if (d < btd) { btd = d; bt = j; }
    }
    I.escThreat = bt;
  }

  /** Formation anchors for holding squads: mean of (position - deployed offset) over living members. */
  private computeAnchors(): void {
    this.anchorX.fill(0); this.anchorY.fill(0); this.anchorN.fill(0);
    for (let i = 0; i < this.ints.length; i++) {
      const I = this.ints[i];
      if (!I.hold || !I.u.alive) continue;
      this.anchorX[I.block] += I.u.x - I.offx;
      this.anchorY[I.block] += I.u.y - I.offy;
      this.anchorN[I.block]++;
    }
    for (let b = 0; b < this.blockCount; b++) if (this.anchorN[b] > 0) { this.anchorX[b] /= this.anchorN[b]; this.anchorY[b] /= this.anchorN[b]; }
  }

  private findHealTarget(u: SimUnit, w: Wpn): number {
    const units = this.units;
    let best = -1, bestR = 0.999;
    const lim = w.range + MAX_RADIUS, r2 = lim * lim; // [aura balance] heal reach is measured to the target's edge
    this.mountAt(this.ints[u.id], w); // [mount origins] heal range from the emitter's mount
    const mx = this.mpx, my = this.mpy;
    for (let j = 0; j < units.length; j++) {
      const o = units[j];
      if (!o.alive || o.side !== u.side || o === u) continue;
      const ratio = o.hp / o.maxHp;
      if (ratio >= bestR) continue;
      const dx = o.x - mx, dy = o.y - my;
      if (dx * dx + dy * dy > r2 || this.edgeC(this.ints[j], mx, my) > w.range) continue;
      bestR = ratio;
      best = j;
    }
    return best;
  }

  /** Firing stops and sampled lanes are measured from a level aircraft
   * at cruise. Translate the target into that frame, keeping world
   * contact heights on events and projectiles. */
  private firingLayer(u:SimUnit,t:SimUnit,strike=0) {
    const target=this.ints[t.id], lift=(t.flightLift??0)-(u.flightLift??0);
    if(strike>0)return laneLayer(strike-(u.flightLift??0));
    return lift ? laneLayer((target.stops?.height??(t.flying?2.3:.7))+lift) : target.aimLayer;
  }

  /** Zero retains center mass, negative holds the round. A tall walker
   * can put its torso above a jet. Try a lower armor contact before
   * abandoning the pass. Never shoot below a jumping or flying target. */
  private strikeHeight(u:SimUnit,w:Wpn,t:SimUnit,mx:number,my:number,x:number,y:number) {
    if (w.orbit && insideOrbit(w.orbit,x-u.x,y-u.y,u.angle)) return -1;
    if (!w.up || (!u.flying && !t.flying)) return 0;
    const base=t.flying ? t.flightLift??0 : t.leap*1.8*t.stats.size;
    const lift=u.flightLift??0;
    const height=this.ints[t.id].stops?.height ?? (t.flying ? 2.3 : .7);
    const jet=u.design.mobility==='jet', bank=this.ints[u.id].bank;
    const side=u.flying ? w.oy : 0;
    if (!bank && !side && !w.up[3] && base+height-lift<=w.up[0]-.1) return 0;
    const ray=w.def.projectile==='beam' || w.def.projectile==='lightning' ? t : undefined;
    if (!aboveStop(w.up,base+height-lift,x-mx,y-my,u.angle,!!w.masked,jet,ray,bank,side,w.ox)) return 0;
    if (t.flying || ray) return -1;
    const lower=base+height*.55;
    return aboveStop(w.up,lower-lift,x-mx,y-my,u.angle,!!w.masked,jet,undefined,bank,side,w.ox) ? -1 : lower;
  }

  private masked(u:SimUnit,w:Wpn,t:SimUnit|null,x:number,y:number,tracking?:MountState) {
    if (t?.flying && u.design.mobility === 'jet' && w.def.projectile === 'missile') {
      // A crossing target can change during a burst. Keep a store on
      // its rail until the nose and a tick of travel fit in open air.
      const room = wingReach(this.ints[u.id]) + this.ints[t.id].bound + (w.def.projectileSpeed ?? 0) * DT;
      if ((t.x - u.x) ** 2 + (t.y - u.y) ** 2 < room * room) return true;
    }
    if (this.airships.length && u.design.mobility === 'jet') {
      // Hold the trigger if a crossing ship still covers the firing wing.
      const wing = wingReach(this.ints[u.id]);
      for (const {unit, radius} of this.airships) {
        if (unit.alive && (unit.x-u.x)**2 + (unit.y-u.y)**2 < (radius+wing)**2) return true;
      }
    }
    // Rams and wrists have finite travel. Turn into a flank contact
    // instead of making a strike through the hull or over the rear deck.
    if (w.melee) {
      const rig = assaultRig(u.design.chassis);
      return !!rig && Math.abs(angDiff(u.angle, Math.atan2(y-u.y,x-u.x))) > rig.arc;
    }
    if (w.sweep) {
      const angle=raceBearing(w.sweep,x-u.x,y-u.y,u.angle);
      if (angle<w.sweep[0] || angle>w.sweep[1]) return true;
    }
    let strike=0;
    if (w.up && t && (u.flying || t.flying)) {
      this.mountAt(this.ints[u.id],w);
      strike=this.strikeHeight(u,w,t,this.mpx,this.mpy,x,y);
      if (strike<0) return true;
    } else if (w.orbit && insideOrbit(w.orbit,x-u.x,y-u.y,u.angle)) return true;
    if (!w.lanes) return false;
    const dx=x-u.x, dy=y-u.y;
    const bearing=Math.atan2(dy,dx);
    // High-speed aircraft cannot eject back into their own wing or tail.
    // Hold the round during the overshoot and fire on the next approach.
    if (u.design.mobility==='jet' && (w.def.projectile==='missile' || w.def.projectile==='rocket') &&
        dx*Math.cos(u.angle)+dy*Math.sin(u.angle)<0) return true;
    // Tall decks need a margin for recoil, banking and moving running gear.
    // Treat close contacts as one range step nearer on the big chassis.
    const range=Math.sqrt(dx*dx+dy*dy) * (u.stats.size>=4 ? .86 : 1);
    // A wide armored vehicle can be lower than a light walker. Its
    // footprint tells us how early to fire, never how high to aim.
    // When an aircraft has selected a lower plate on a tall walker,
    // test the route to that same plate, not the masked upper contact.
    const layer=t ? this.firingLayer(u,t,strike) : laneLayer(.42);
    if (laneOpen(w.lanes,layer,bearing-u.angle,range)) return false;
    // A tall walker's chest can sit above the elevation stop throughout
    // the gun's entire effective range. Drop to the highest measured
    // clear lane on its legs. Keep the same traverse and recoil margin.
    const kind=w.def.projectile;
    const direct=kind==='bullet' || kind==='shell' || kind==='orb' || kind==='beam' ||
      kind==='lightning' || kind==='rail';
    if (t && !u.flying && !t.flying && !t.leap &&
        (kind==='flame' || (direct && t.stats.size>=4 && layer>laneLayer(1.56)))) {
      for (let lower=layer-1; lower>=laneLayer(1.56); lower--) {
        if (!laneOpen(w.lanes,lower,bearing-u.angle,range)) continue;
        if (tracking) tracking.aimHeight=laneHeights[lower];
        return false;
      }
    }
    return true;
  }

  /** Shared waist in world space, wrist travel in the parent frame.
   * The lead on a two-arm torso toes in. A gun fixed to the side of a
   * siege frame instead sweeps a tangent about the lumbar bearing. */
  private trainWalker(I:Internal,mi:number,w:Wpn,x:number,y:number,point:boolean) {
    const d=w.drive!, u=I.u, m=u.mounts[mi], pair=d.joint;
    if (pair) {
      const base=u.mounts[d.waist].angle;
      const previous=base-I.wpns[d.waist]!.drive!.step;
      const stop=pair[2];
      const local=clamp(angDiff(previous,m.angle),-stop,stop);
      const want=point ? wristBearing(pair,w,base,x-u.x,y-u.y) : 0;
      // While a contact passes dead astern, hold the occupied stop. The
      // small change of sign at ±π must never flip an elbow across its arc.
      const goal=Math.abs(want)>Math.PI-.3 && want*local<0 ? Math.sign(local)*stop : clamp(want,-stop,stop);
      const step=slewStep(goal-local,d.step,w.traverse*DT,d.acceleration);
      const next=clamp(local+step,-stop,stop);
      d.step=next-local;
      m.angle=base+next;
      return Math.abs(want)>stop-.025 ? Infinity : next-want;
    }
    let want=u.angle;
    if (point) {
      const dx=x-u.x,dy=y-u.y;
      want=Math.atan2(dy,dx);
      if (d.waist===mi && !d.centered) {
        want-=Math.asin(clamp(w.oy/Math.max(1e-5,Math.hypot(dx,dy)),-1,1));
      }
    }
    m.angle=slewTurret(w,m.angle,want,w.traverse*DT);
    return angDiff(m.angle,want);
  }

  private updateWeapons(I: Internal): void {
    const u = I.u;
    const units = this.units;
    let anyTarget = false;
    for (const m of u.mounts) if (m.target >= 0) { anyTarget = true; break; }
    I.idleT = anyTarget ? 0 : I.idleT + 1;
    for (let mi = 0; mi < I.wpns.length; mi++) {
      const m = u.mounts[mi];
      if (m.flash > 0) m.flash = Math.max(0, m.flash - DT * 6);
      const w = I.wpns[mi];
      if (!w) continue;
      if (m.focus !== undefined && (u.stun > 0 || u.disarm > 0)) m.focus = undefined;
      if (m.guide && (u.stun>0 || u.disarm>0 || this.tick>=m.guide.end)) m.guide=undefined;
      if (u.stun > 0) {
        // A locked drive loses its previous momentum while paralysed.
        if(w.drive)w.drive.step=0;
        w.slew=w.turnDir=0;
        continue;
      }
      if (m.cooldown > -DT && !(w.resupply && m.reloading && !this.overHome(u))) m.cooldown -= DT * (1 - u.slow) * (I.fireRate + I.rateAura) * (w.def.spinUp ? SPIN_MIN + (1 - SPIN_MIN) * w.spin : 1);
      if (m.reloading && m.cooldown <= 1e-9) {
        m.reloading = false;
        m.ammo = w.def.magazine;
        if(w.bomb)w.burstLeft=0; // replace a partial stick on the rack at home
      }
      if (m.cooldown <= 1e-9 && !m.reloading) w.readyT++; // (firing resets it, see fireImpl)
      // Top up a partial magazine between fights, unless that would cost
      // a loaded shot on the approach. Empty magazines reload on firing.
      if (!m.reloading && m.ammo !== undefined && w.def.magazine && m.ammo < w.def.magazine &&
          !w.def.resupply && I.idleT > TACTICAL_RELOAD * TICK_RATE && w.burstLeft <= 0) {
        const refill = (w.def.reload ?? 0) * I.reloadMult;
        if (m.ammo <= 0 || !this.keepRound(I,w,refill)) {
          m.reloading = true;
          m.cooldown = Math.max(m.cooldown,refill);
        }
      }

      if (w.heal > 0) {
        this.updateHeal(I, w, m);
        continue;
      }

      // validate held target
      if (m.target >= 0) {
        const t = units[m.target];
        if (!t.alive || !this.visible(u,t) || this.inRange(u,w,t,RANGE_KEEP)<0) {
          m.target=-1; w.retarget=0; w.challenger=-1;
        }
      }
      w.retarget -= DT;
      if (w.preaim>=0 && (!units[w.preaim].alive || !this.visible(u,units[w.preaim]))) {
        w.preaim=w.challenger=-1;
        w.retarget=0;
      }
      // At flank speed the normal scan interval can cover an entire
      // vehicle. A wrist in reach of its pursuit target trips immediately.
      if (w.melee && m.target < 0 && w.retarget > 0 && I.goal >= 0) {
        const g = units[I.goal];
        if (g.alive && g.side !== u.side && this.inRange(u,w,g,1) >= 0) w.retarget = 0;
      }
      // Once the cutter ignites, the current victim owns the optical
      // path. Neither a priority scan nor a crossing scout can steal it.
      if (m.focus !== undefined && (m.target < 0 || m.target !== w.rampT)) m.focus = undefined;
      // Start moving during the feed stroke instead of waiting for
      // the next trigger, then losing that shot just to request a scan.
      const hot=this.inStream(w) && !m.reloading && u.disarm<=0;
      const transfer=hot && m.focus===undefined && m.target>=0 && this.tick>=w.okHold &&
        (w.masked || this.doomed(m.target));
      if (transfer) w.retarget=0;
      let refreshed = false;
      if (w.retarget <= 0 && m.focus === undefined) {
        w.retarget = RETARGET_EVERY;
        refreshed = true;
        const cand = this.findTarget(u, w, m);
        if(m.target>=0 || cand>=0){
          const old=m.target;
          m.target=this.handoff(I,w,m,old,cand,false);
          if(transfer){
            // Retry briefly when the entire group is covered. A successful
            // transfer must not inherit a delay from the previous target.
            w.okHold=m.target!==old ? 0 : this.tick+3;
          }
        }
      }

      if (hot && !transfer && m.focus===undefined && I.prio==='closest' &&
          m.target>=0 && m.target===w.lastContact && this.tick>=w.fanCheck) {
        const next=this.fanTarget(I,w,m,units[m.target]);
        if (next>=0) {
          m.target=next;
          w.retarget=RETARGET_EVERY;
        }
      }
      let t = m.target >= 0 ? units[m.target] : null;
      let want = u.angle;
      let ax = 0, ay = 0;
      // [mount origins] the turret aims from its own mount point
      this.mountAt(I, w);
      const mx = this.mpx, my = this.mpy;
      // A bay can pass its entire release window between target scans.
      // Check the footprint below the free-flight path every ready tick.
      let drop=false;
      if(w.bomb && this.tick>=I.bombGate && u.disarm<=0 &&
         (w.burstLeft>0 ? w.burstTimer<=2*DT : !m.reloading && m.cooldown<=1e-9)){
        const contact=this.bombTarget(I,w,m.target,mx,my);
        if(contact>=0){
          drop=true;
          m.target=contact;
          t=units[contact];
        }
      }
      if (t) {
        const p = this.aimPoint(I, w, t, mx, my);
        ax = p.x; ay = p.y;
      }
      // A common turntable can split fire only within its toe-in stops.
      // Keep the first active line until shell exit or beam extinction.
      // Prefer sharing its contact over losing a shot. Independent turrets
      // and a lone active gun keep their full arcs.
      let busy = false;
      const links = I.stops?.pairs;
      if (links && (t || w.burstLeft || w.salvoLeft)) for (const pair of links) {
        if (mi!==pair[0] && mi!==pair[1]) continue;
        const host = mi===pair[0], j = host ? pair[1] : pair[0];
        const other = I.wpns[j]!, contact = units[u.mounts[j].target];
        const kind = other.def.projectile;
        const active = this.tick-other.lastFire <= (kind==='beam' || kind==='lightning' ? 3 : kind==='shell' ? 2 : 1);
        if (active || (mi > j && contact?.alive && !other.masked && t !== contact)) {
          const x = active ? other.aimX : contact.x, y = active ? other.aimY : contact.y;
          const fits = () => host
            ? withinSaddle(pair,u,w,other,t ? ax : w.aimX,t ? ay : w.aimY,x,y)
            : withinSaddle(pair,u,other,w,x,y,t ? ax : w.aimX,t ? ay : w.aimY);
          if (!fits()) {
            if (t && t !== contact && contact?.alive && !this.doomed(contact.id) && this.canHit(w,contact)
                && this.visible(u,contact) && this.inRangeFrom(mx,my,u,w,contact,1)>=0) {
              const p = this.aimPoint(I,w,contact,mx,my);
              if (!this.masked(u,w,contact,p.x,p.y)) {
                t = contact; m.target = t.id; ax = p.x; ay = p.y;
              }
            }
            if (active && !fits()) { busy = true; break; }
          }
        }
      }
      if (t) {
        w.preaim = -1;
        want = w.sweep ? u.angle + raceBearing(w.sweep,ax-u.x,ay-u.y,u.angle) : Math.atan2(ay - my, ax - mx);
      } else {
        // nothing in range: swing toward whatever is closing in (aim only, never fires)
        if (refreshed) {
          const approaching=this.pickTarget(I,w,PREAIM_MULT,0,this.forecastApproach(I,w));
          w.preaim=this.handoff(I,w,m,w.preaim,approaching,true);
        }
        const pa = w.preaim >= 0 ? units[w.preaim] : null;
        if (pa && pa.alive && this.visible(u, pa)) {
          // Pre-lay on the same intercept we use in range. Switching
          // from the body to the lead point at the trigger can cost a
          // slow turret the whole pass, particularly against a jet.
          const at = this.aimPoint(I, w, pa, mx, my);
          want = w.sweep ? u.angle + raceBearing(w.sweep,at.x-u.x,at.y-u.y,u.angle)
            : Math.atan2(at.y - my, at.x - mx);
        } else {
          w.preaim = -1;
          // A free turret can watch the approach beyond acquisition
          // range. Returning to the nose at each short break made the
          // gun chase every steering correction between engagements.
          if (!u.flying && !w.drive && !w.sweep && !w.melee && !w.bomb && w.def.spinal == null) {
            const approach = units[I.goal];
            if (approach?.alive && approach.side !== u.side && this.canHit(w,approach) && this.visible(u,approach))
              want = Math.atan2(approach.y-my,approach.x-mx);
          }
        }
      }
      // With a live projector, use the remaining feed interval to
      // traverse the illuminated seam. Never transfer a focused cut,
      // bridge an air gap, penetrate a shield or skip a linked stop.
      const prior=m.transmission;
      if (hot && t && prior && prior.target!==t.id && !busy && !w.drive && !w.sweep &&
          !links?.length && !u.flying && !t.flying && !t.leap && t.stats.size<=2 &&
          w.def.projectile==='beam' && !w.def.ramp && !prior.beam.shieldHit &&
          t.shield<=0 && t.auraShield<=0 && Math.abs(angDiff(m.angle,want))<.48) {
        const old=units[prior.target], step=DT*(1-u.slow)*(I.fireRate+I.rateAura);
        const remaining=Math.ceil((m.cooldown-1e-9)/step);
        if (remaining>=2 && remaining<=6 && old.alive && !old.flying && !old.leap &&
            old.stats.size<=2 && (old.x-ax)**2+(old.y-ay)**2<=4.5**2) {
          m.guide={from:old.id,target:t.id,start:this.tick,end:this.tick+remaining,previous:prior};
        }
      }
      if (m.guide) {
        const old=units[m.guide.from];
        if (!t || m.guide.target!==t.id || m.cooldown<=1e-9 || busy || I.leapT>=0 ||
            !old.alive || old.leap || t.leap || !this.visible(u,old) ||
            t.shield>0 || t.auraShield>0 || old.shield>0 || old.auraShield>0 ||
            (old.x-t.x)**2+(old.y-t.y)**2>4.5**2) m.guide=undefined;
      }
      let motorError:number|undefined;
      if (w.drive && (w.drive.waist===mi || w.drive.joint)) {
        const pa=units[w.preaim];
        let gx=t ? ax : pa?.x, gy=t ? ay : pa?.y;
        let point=!!(t||pa);
        if (!t && w.burstLeft>0) {
          gx=w.aimX; gy=w.aimY; point=true;
        } else if (!t && w.drive.waist===mi && links) {
          // No lead target. Give a working hand the waist rather than
          // abandoning it to chase something still outside gun range.
          for (const pair of links) {
            const other=units[u.mounts[pair[1]].target];
            if (pair[0]!==mi || !other?.alive || !this.visible(u,other)) continue;
            gx=other.x; gy=other.y; point=true; break;
          }
        }
        motorError=this.trainWalker(I,mi,w,gx,gy,point);
        if (Math.abs(motorError)>=(w.drive.centered && !w.drive.joint ? AIM_TOLERANCE : .022)) busy=true;
      } else if (w.bomb) m.angle = u.angle; // bomb bay: aimed by flying at the target
      else if (w.def.spinal != null) m.angle = u.angle + clamp(angDiff(u.angle, want), -w.def.spinal, w.def.spinal); // fixed in the hull: only the hull's heading aims it
      else if (w.sweep) m.angle=u.angle+slewRace(w.sweep,angDiff(u.angle,m.angle),angDiff(u.angle,want),w.traverse*DT,w);
      else {
        let step=w.traverse * DT;
        if (m.guide) step=Math.min(step,Math.abs(angDiff(m.angle,want))/(m.guide.end-this.tick));
        m.angle = slewTurret(w, m.angle, want, step);
      }
      // Keep tracking a masked target so the drive can open the lane.
      // Do not consume a round, reset a reload or apply hitscan damage.
      if (m.aimHeight !== undefined) m.aimHeight=undefined;
      w.masked = !!t && this.masked(u,w,t,ax,ay,m);
      if (m.guide && t) {
        const old=units[m.guide.from];
        const k=(this.tick+1-m.guide.start)/(m.guide.end-m.guide.start);
        if (w.masked || this.masked(u,w,t,old.x+(ax-old.x)*k,old.y+(ay-old.y)*k)) m.guide=undefined;
      }
      // A low gun approaching a tall walker needs to start traversing
      // toward the clear leg before release. A dry lay never grants
      // a target, blocks the drive or opens fire outside range.
      if (!t && w.preaim>=0 && w.lanes && !u.flying) {
        const closing=units[w.preaim];
        if (closing.stats.size>=4 && !closing.flying)
          this.masked(u,w,closing,closing.x,closing.y,m);
      }
      if (w.masked || (t && I.cleared?.mount === mi && I.cleared.target === t.id)) {
        w.laneBearing=Math.atan2(ay-u.y,ax-u.x);
        w.laneRange=Math.hypot(ax-u.x,ay-u.y)*(u.stats.size>=4 ? .86 : 1);
      }
      const laid=Math.abs(motorError??angDiff(m.angle,want)) < AIM_TOLERANCE;
      // A running belt can send one round through the seam between
      // two nearby hulls. Fire in the barrel's actual direction. Never
      // grant a hitscan, a second trigger, or a bypass of the lane tests.
      let raking=false;
      if (hot && !laid && !busy && !w.masked && t && t.id!==w.lastContact &&
          m.cooldown<=1e-9 && !u.flying && !t.flying && u.stun<=0 && !w.drive &&
          !w.sweep && !links?.length && (w.def.projectile==='bullet' || w.def.projectile==='flame')) {
        const last=units[w.lastContact];
        const error=angDiff(want,m.angle);
        const d=Math.hypot(ax-mx,ay-my);
        const radius=Math.min(.75,this.ints[t.id].radius);
        const edge=w.def.projectile==='flame' ? .82 : .36+.5*w.spread*d/w.range;
        if (last && !last.flying && Math.abs(error)<.21 && d>Math.max(2*w.muz,1.5) &&
            d*Math.abs(Math.sin(error))<radius+edge &&
            (ax-w.aimX)**2+(ay-w.aimY)**2 < 4.5**2) {
          const x=mx+Math.cos(m.angle)*d, y=my+Math.sin(m.angle)*d;
          if (!this.masked(u,w,t,x,y,m)) {
            ax=x; ay=y; raking=true;
          }
        }
      }
      const onTarget = !busy && !w.masked && (w.bomb ? drop : laid || raking);
      if (m.transmission && (!onTarget || t?.id !== m.transmission.target || I.leapT >= 0)) m.transmission = undefined;
      if (m.focus !== undefined) {
        if (!onTarget || !t || t.id !== w.rampT || I.leapT >= 0) m.focus = undefined;
        else m.focus = Math.min(1, (this.tick - w.rampStart) / (RAMP_TIME * TICK_RATE));
      }
      // rotary barrels spin up while laid on a target, and wind down without one
      const su = w.def.spinUp;
      if (su) {
        if (t && u.disarm<=0 && laid) w.spin=Math.min(1,w.spin+DT/su);
        else if (!hot || !t || w.masked) w.spin=Math.max(0,w.spin-DT/su);
      }

      // burst continuation
      if (w.burstLeft > 0) {
        if (u.disarm > 0) { w.burstLeft = 0; continue; }
        w.burstTimer -= DT * (1 - u.slow) * (I.fireRate + I.rateAura);
        // follow-up rounds wait for the barrel too (a target that moves out of the arc pauses the burst)
        // The last X/Z of an aircraft is not a valid point on the
        // ground. Never drop a live AA burst through the rotor deck.
        if (!t && (!w.hitG || this.masked(u,w,t,w.aimX,w.aimY))) { w.burstLeft=0; continue; }
        if (w.burstTimer <= 0 && !busy && (!t || onTarget)) {
          // A stick walks along this run. Never chase a lost contact
          // with the next bomb or empty the rack on a stale coordinate.
          if (w.bomb && !drop) continue;
          // overkill: the rest of the burst goes to another target (the barrel slews onto it first), or waits while the
          // rounds already in flight are expected to finish this one
          if (!w.bomb && t && this.overkillHold(I, w, m, t)) continue;
          if (w.bomb) I.bombGate = this.tick + BOMB_STAGGER;
          w.burstLeft--;
          w.burstTimer = BURST_GAP;
          if (t) { w.aimX = ax; w.aimY = ay; }
          this.fire(I, mi, w, t, w.aimX, w.aimY);
        }
        continue;
      }
      // salvo ripple: the battery's tubes go off one after another at the aim point the salvo was laid on
      if (w.salvoLeft > 0) {
        if (u.disarm > 0) { this.releaseSalvo(w); w.salvoLeft = 0; continue; }
        if (!busy && --w.salvoTimer <= 0) {
          let st = w.salvoTgt >= 0 && units[w.salvoTgt].alive ? units[w.salvoTgt] : null;
          if(w.drive && w.def.projectile==='missile'){
            // Ripple fire must follow the moving arm. After a kill the
            // next missile waits for a valid forward lane on the new contact.
            if(!t || !onTarget){w.salvoTimer=0;continue;}
            st=t; w.salvoTgt=t.id;
          }
          // overkill (unguided salvos; guided ones share out targets per missile, see splitTarget): once the tubes
          // already fired (and everything else in flight) are expected to kill the salvo's target, or it is dead, the
          // rest of the ripple is laid on another target -- or held while there is none (until the rounds in flight
          // land, or something else comes into reach: a strafing jet keeps them for its next pass)
          if (w.def.projectile !== 'missile') {
            // (this salvo's own reservation does not count against its own target)
            const doomedNow = (o: SimUnit | null) => !o || this.doomed(o.id, o.id === w.resvTgt ? w.resvEst * w.salvoLeft : 0);
            if (doomedNow(st) && this.tick >= w.okHold) {
              w.okHold = this.tick + Math.round(OVERKILL_RECHECK * TICK_RATE);
              const c = this.pickTarget(I, w, 1);
              if (c >= 0 && c !== w.salvoTgt && !this.doomed(c)) {
                m.target = c; w.retarget = RETARGET_EVERY;
                w.salvoTgt = c; w.salvoPts.length = 0; w.salvoWait = true;
                st = units[c];
                this.reserveSalvo(w, c);
              }
            }
            if (doomedNow(st)) { w.salvoTimer = 0; continue; }
            if (w.salvoWait) {
              // laid on the new target yet? (a refresh may have moved the turret to another valid one: follow it)
              if (t && t.id !== w.salvoTgt && !this.doomed(t.id)) { w.salvoTgt = t.id; st = t; w.salvoPts.length = 0; this.reserveSalvo(w, t.id); }
              if (!t || t !== st || !onTarget) { w.salvoTimer = 0; continue; }
              w.salvoWait = false;
            }
          }
          const lostAircraft=!st && units[w.salvoTgt]?.flying;
          if (lostAircraft || this.masked(u,w,st,st && t===st ? ax : w.salvoAx,st && t===st ? ay : w.salvoAy)) {
            // The target passed behind the deck in mid-ripple. Release
            // stale overkill reservations so another battery can engage.
            this.releaseSalvo(w); w.salvoLeft=0; continue;
          }
          w.salvoTimer = w.ripple;
          // this tube books its own round (fire): take it off the reservation
          if (w.resvTgt >= 0) { this.incoming[w.resvTgt] = Math.max(0, this.incoming[w.resvTgt] - w.resvEst); if (w.salvoLeft === 1) w.resvTgt = -1; }
          w.salvoLeft--;
          // still laid on the salvo's target: follow its lead point (a moving target is not left behind the cloud)
          if (st && t === st) { w.salvoAx = ax; w.salvoAy = ay; }
          this.fire(I, mi, w, st, w.salvoAx, w.salvoAy, w.salvoK++, w.salvoN);
        }
        continue;
      }
      if (t && m.cooldown <= 1e-9 && u.disarm <= 0 && onTarget && I.leapT < 0 && !(w.bomb && this.tick < I.bombGate)) {
        // Prefer a different target to spending a shot on a predicted kill.
        // An active beam stays on until actual destruction.
        if (m.focus === undefined && !w.bomb && this.doomed(t.id)) {
          if (this.tick >= w.okHold) {
            w.okHold = this.tick + Math.round(OVERKILL_RECHECK * TICK_RATE);
            const c = this.pickTarget(I, w, 1);
            if (c >= 0 && c !== m.target && !this.doomed(c)) {
              m.target = c; w.retarget = RETARGET_EVERY; continue;
            }
          }
          if (!this.canFireBeforeArtillery(I, w, t, ax - mx, ay - my)) continue;
        }
        if (w.bomb) I.bombGate = this.tick + BOMB_STAGGER;
        w.aimX = ax; w.aimY = ay;
        m.cooldown = Math.max(m.cooldown, -DT) + (w.def.cooldown ?? 1); // carry sub-tick remainder
        // The paired pressure guns share a recuperator. Stagger their
        // pulses so the second gun can track a gap opened by the first.
        // Both mounts still aim independently and pay their full cycle.
        if (w.def.id === 'concussion') {
          for (const other of u.mounts) if (other !== m && other.moduleId === m.moduleId) {
            other.cooldown = Math.max(other.cooldown, m.cooldown * 0.45);
          }
        }
        if (m.ammo !== undefined) {
          m.ammo--;
          if (m.ammo <= 0) { m.ammo = 0; m.reloading = true; m.cooldown = Math.max(m.cooldown, (w.def.reload ?? 0) * I.reloadMult); }
        }
        const burst = w.def.burst ?? 1;
        w.split.length = 0; // a new volley
        if (w.salvo) {
          // launcher battery: the tubes ripple-fire (one every `ripple` ticks), all laid on this aim point, their
          // impacts scattered through a cloud around it
          w.salvoPts.length = 0;
          w.salvoN = burst; w.salvoK = 1; w.salvoLeft = burst - 1; w.salvoTimer = w.ripple; w.salvoWait = false;
          w.salvoTgt = t.id; w.salvoAx = ax; w.salvoAy = ay;
          this.fire(I, mi, w, t, ax, ay, 0, burst);
          // book the rest of the salvo on its target now (unguided only: guided volleys share out targets per missile)
          w.resvTgt = -1;
          if (w.def.projectile !== 'missile' && this.lastEst > 0 && w.salvoLeft > 0) {
            w.resvEst = this.lastEst; w.resvTgt = t.id;
            this.incoming[t.id] += w.resvEst * w.salvoLeft;
          }
          continue;
        }
        if (burst > 1) { w.burstLeft = burst - 1; w.burstTimer = BURST_GAP; }
        this.fire(I, mi, w, t, ax, ay, 0, 1, raking);
      }
    }
  }

  private aimScratch = { x: 0, y: 0 };
  /** Where a weapon aims. Projectile weapons lead their target: solve for the point where a round at the weapon's
   *  projectile speed meets a target moving at its current velocity (artillery and rockets need this most; fast
   *  rounds get a small lead so they reliably connect). Homing missiles, beams, rails, lightning and melee aim at
   *  the target itself. A target that changes course after the shot can still slip a slow shell. */
  private aimPoint(I: Internal, w: Wpn, t: SimUnit, mx: number, my: number, p=this.aimScratch): { x: number; y: number } {
    p.x = t.x; p.y = t.y;
    if (w.melee && I.toolTravel) meleeFoot(I.u, t, p);
    const kind = w.def.projectile ?? 'bullet';
    if (kind === 'missile' || kind === 'beam' || kind === 'rail' || kind === 'lightning' || kind === 'melee' || kind === 'flame' || kind === 'none') return p;
    const T = this.ints[t.id];
    // lead the target's own locomotion, not its total displacement: separation shoves inside a packed squad flip
    // direction tick to tick, and multiplied by a slow round's flight time (seconds for a mortar) they swung the lead
    // point -- and with it a parked shooter's turret -- back and forth every few ticks while it held one target
    const vx = T.lvx, vy = T.lvy;
    if (vx * vx + vy * vy < 1e-4) return p;
    const u = I.u;
    let tof: number;
    if (w.bomb) tof = this.dropTime(I,w,T);
    else {
      // |d + v t| = s t  ->  (v.v - s^2) t^2 + 2 (d.v) t + d.d = 0
      const s = w.def.projectileSpeed ?? 15;
      const dx = t.x - mx, dy = t.y - my; // [mount origins] the round leaves from the mount
      const a = vx * vx + vy * vy - s * s, b = 2 * (dx * vx + dy * vy), c = dx * dx + dy * dy;
      if (Math.abs(a) < 1e-6) tof = b < 0 ? -c / b : Math.sqrt(c) / s;
      else {
        const disc = b * b - 4 * a * c;
        if (disc < 0) return p; // can't catch it: aim at it
        const r = Math.sqrt(disc);
        const t1 = (-b - r) / (2 * a), t2 = (-b + r) / (2 * a);
        tof = t1 > 0 && t2 > 0 ? Math.min(t1, t2) : Math.max(t1, t2);
        if (!(tof > 0)) return p;
      }
    }
    tof = Math.min(tof, 8);
    // A grenade can spend most of its flight over a screen that has
    // already parked to shoot. Limit the straight approach to the same
    // stand-off used in move(), including a stop to fight a nearby ally.
    // Crossing traffic, melee rushes and charge orders keep their lead.
    if (w.def.id === 'grenade' && T.kite && !T.meleeOnly && T.stance === 'advance' && T.throughTick < this.tick-1 &&
        !T.retreating && T.escortBlock < 0 && T.leapT < 0 && T.goal >= 0) {
      const G = this.ints[T.goal], g = G.u;
      const plan = g.flying ? T.kiteAir : T.kiteGround;
      if (plan && g.alive && g.side === u.side && this.visible(t, g)) {
        const dx = g.x - t.x, dy = g.y - t.y;
        const closing = (vx * dx + vy * dy) / Math.max(.001, Math.hypot(dx, dy));
        const headOn = .8 * Math.hypot(vx, vy);
        if (closing > headOn && vx * (mx - t.x) + vy * (my - t.y) > headOn * Math.hypot(mx - t.x, my - t.y)) {
          const gun = T.wpns[plan.mount]!;
          const stop = reach(gun, gun.range * (T.kiteBand?.[1] ?? .90));
          tof = Math.min(tof, Math.max(0, this.edgeC(G, t.x, t.y) - stop) / closing);
        }
      }
    }
    p.x = clamp(t.x + vx * tof, 0, FIELD_W);
    p.y = clamp(t.y + vy * tof, 0, FIELD_H);
    return p;
  }


  // ---------------------------------------------------------------- firing

  /** Preserve just the live optical path for a camera joining mid-shot.
   * Keep the original events, including upgrades and shield interception.
   * A view restoring this sample must not issue a new trigger or hit. */
  private transmit(u: SimUnit, mi: number, target: number, beam: Transmission['beam'], rail?: Transmission['rail']) {
    const m = u.mounts[mi], prev = m.transmission, tick = this.tick + 1;
    if (!prev) this.transmitting.set(m, u);
    m.transmission = { target, start: prev?.target === target ? prev.start : tick, tick, beam };
    if (rail) m.transmission.rail = rail;
  }

  /** Later weapons and projectiles can interrupt a gun that already
   * stepped. Retire those paths in the same snapshot. A ready gun
   * holding fire has also stopped, even if it kept the same target. */
  private retireRays() {
    for (const [m, u] of this.transmitting) {
      const ray = m.transmission;
      if (!ray || this.done || !u.alive || u.stun > 0 || u.disarm > 0 ||
          ray.target !== m.target || !this.units[ray.target].alive ||
          (m.cooldown <= 1e-9 && ray.tick !== this.tick)) {
        m.transmission = undefined;
        this.transmitting.delete(m);
      }
    }
  }

  private fire(I: Internal, mi: number, w: Wpn, t: SimUnit | null, ax: number, ay: number, salvoK = 0, salvoN = 1, raking=false): void {
    this.curSrc = this.dmgSrc = I.u.id;
    this.lastEst = 0;
    this.fireImpl(I, mi, w, t, ax, ay, salvoK, salvoN, raking);
    this.curSrc = this.dmgSrc = -1;
  }

  private bayHeight(I:Internal,w:Wpn) {
    const h=w.bomb![0], b=I.bank;
    return (I.u.flightLift??0)+(b ? b.level+((h-b.level)*b.cos-w.oy*b.sin)*b.cp-w.ox*b.sp : h);
  }

  private dropTime(I:Internal,w:Wpn,T:Internal) {
    // Aim for the deck below the sensor mast, not the road beneath
    // the footprint. A high overflight adds real time to the approach.
    const roof=T.stops?.section?.[1];
    return fallTime(this.bayHeight(I,w)-(roof===undefined ? .45 : roof*.86));
  }

  private dropLead(w:Wpn) {
    // Centre a pair across the mark, half the ripple interval before
    // and after crossing. The rest of a stick may wait for the next pass.
    const pair=!w.burstLeft && (w.def.burst??1)>1;
    return (.51+(pair ? .5*BOMB_STAGGER : 0))*DT;
  }

  private dropTolerance(w:Wpn,T:Internal) {
    return T.radius*.78+(w.def.splash??0)*.48;
  }

  private bombTarget(I:Internal,w:Wpn,preferred:number,mx:number,my:number) {
    const u=I.u, speed=Math.hypot(I.lvx,I.lvy);
    if(I.rearming || (I.strafe && speed<.1))return -1;
    const side=u.side===0 ? 1 : 0;
    const travel=fallTime(this.bayHeight(I,w));
    const reach=(speed+6)*travel+MAX_RADIUS+2;
    if(!this.anyIn(side,mx-reach,mx+reach,my-reach,my+reach))return -1;
    const lead=this.dropLead(w);
    let best=-1,score=Infinity;
    for(let i=0;i<this.liveN[side];i++){
      const id=this.liveIdx[side][i],t=this.units[id];
      if(!t.alive || t.flying || Math.abs(t.x-mx)>reach || Math.abs(t.y-my)>reach ||
         !this.visible(u,t) || this.doomed(id))continue;
      const T=this.ints[id],time=this.dropTime(I,w,T);
      const vx=I.lvx-T.lvx,vy=I.lvy-T.lvy;
      const dx=t.x-mx-vx*time,dy=t.y-my-vy*time;
      // Wait while the next release tick will put the stick closer.
      if(dx*vx+dy*vy>lead*(vx*vx+vy*vy))continue;
      const d2=dx*dx+dy*dy;
      const tolerance=this.dropTolerance(w,T);
      if(d2>tolerance*tolerance)continue;
      if(id===preferred)return id;
      const error=d2/(tolerance*tolerance);
      if(error<score){score=error;best=id;}
    }
    return best;
  }

  /** Overkill check for the follow-up rounds of a burst: rounds already in flight are expected to kill `t`. Returns
   *  true when this round must not go at it now: the mount switched to another (not doomed) target (m.target; the
   *  barrel slews onto it before the burst resumes), or nothing else is in reach and the round is held until those
   *  rounds land. The search for another target is repeated every OVERKILL_RECHECK s. */
  private overkillHold(I: Internal, w: Wpn, m: MountState, t: SimUnit): boolean {
    if (!this.doomed(t.id)) return false;
    if (this.tick >= w.okHold) {
      w.okHold = this.tick + Math.round(OVERKILL_RECHECK * TICK_RATE);
      const c = this.pickTarget(I, w, 1);
      if (c >= 0 && c !== t.id && !this.doomed(c)) { m.target = c; w.retarget = RETARGET_EVERY; }
    }
    return true;
  }

  /** Is `t` inside the reach (plus a margin for rounds crossing it on the way in) of a living point-defense unit of
   *  its own side? */
  private pdCovers(t: SimUnit): boolean {
    for (const P of this.pds) {
      if (!P.u.alive || P.u.side !== t.side) continue;
      if (this.edgeC(P, t.x, t.y) <= P.pdRange + PD_COVER_MARGIN) return true;
    }
    return false;
  }

  /** Damage one round is expected to deal to `t` after armour (shields count as hp, see doomed). */
  private expectedHit(t: SimUnit, raw: number, ap: number, airBonus: number): number {
    const r = t.flying ? raw * airBonus : raw;
    if (t.shield > 0 || t.auraShield > 0) return r; // shields soak hits at full strength
    return Math.max(r * MIN_DMG_FRAC, r - (t.stats.armor - this.ints[t.id].shred) * (1 - ap));
  }

  /** projectile kinds point defense shoots down (see pointDefense) */
  /** point defense can shoot it down: rockets, missiles, shells, lobbed rounds and orbs -- not solid kinetic slugs
   *  (ModuleDef.dmgKind 'kinetic': the gauss cannon's shell-like round) */
  private interceptable(k: string, moduleId?: string): boolean {
    if (moduleId && MODULE_BY_ID.get(moduleId)?.dmgKind === 'kinetic') return false;
    return k === 'rocket' || k === 'missile' || k === 'shell' || k === 'arc' || k === 'orb';
  }

  /** Move a salvo's reservation (its tubes still to launch) onto unit `j`. */
  private reserveSalvo(w: Wpn, j: number): void {
    if (w.resvTgt < 0 || w.resvTgt === j) return;
    const amt = w.resvEst * w.salvoLeft;
    this.incoming[w.resvTgt] = Math.max(0, this.incoming[w.resvTgt] - amt);
    this.incoming[j] += amt;
    w.resvTgt = j;
  }

  /** Drop a salvo's reservation (the salvo is cut short). */
  private releaseSalvo(w: Wpn): void {
    if (w.resvTgt < 0) return;
    this.incoming[w.resvTgt] = Math.max(0, this.incoming[w.resvTgt] - w.resvEst * w.salvoLeft);
    w.resvTgt = -1;
  }

  /** Rounds already in flight (and salvos already started, see Wpn.resvTgt) are expected to kill this unit; `minus`:
   *  a share of that not to count (a salvo's own reservation, when it asks about its own target). */
  private doomed(j: number, minus = 0): boolean {
    const inc = this.incoming[j] - minus;
    if (inc <= 0) return false;
    const o = this.units[j];
    return inc >= o.hp + o.shield + o.auraShield;
  }

  /** A target may move or shoot back for seconds before an unguided shell
   * lands. With no better target, let a direct gun answer if it can hit
   * and cycle again in time. Respect the final second of flight, and
   * always count other incoming damage and salvo reservations. */
  private canFireBeforeArtillery(I: Internal, w: Wpn, t: SimUnit, dx: number, dy: number): boolean {
    const T = this.ints[t.id], shells = T.artillery;
    const def = w.def, kind = def.projectile;
    if (!shells?.size || (!t.moving && T.idleT > 0)) return false;
    if (w.melee || def.magazine || def.burst || kind === 'arc' || kind === 'rocket' || kind === 'missile' || kind === 'none') return false;
    const rate = (1 - I.u.slow) * (I.fireRate + I.rateAura) * (def.spinUp ? SPIN_MIN + (1 - SPIN_MIN) * w.spin : 1);
    const flight = def.projectileSpeed ? Math.hypot(dx, dy) / def.projectileSpeed : 0;
    const cycle = (def.cooldown ?? 1) / rate;
    const window = Math.max(1, Math.max(flight, cycle) + OVERKILL_RECHECK);
    let late = 0;
    for (const p of shells) if (p.total * (1 - p.progress) > p.speed * window) late += p.est;
    return late > 0 && !this.doomed(t.id, late);
  }

  /** Damage a guided volley already has headed at unit `id`: what incoming counts plus this volley's uncounted share. */
  private volleyLoad(w: Wpn, id: number): number {
    let d = this.incoming[id];
    const sp = w.split;
    for (let j = 0; j < sp.length; j += 2) if (sp[j] === id) d += sp[j + 1];
    return d;
  }

  /** Guided volleys split up: the next missile keeps the volley's target `t` until the damage headed there would kill
   *  it with margin, then takes the valid target (layer, sight, range) nearest to it that is not covered yet -- back to
   *  `t` when there is none. `t` gone (killed mid-volley): the nearest valid target to the aim point. */
  private splitTarget(I: Internal, w: Wpn, t: SimUnit | null, ax: number, ay: number): SimUnit | null {
    const covered = (o: SimUnit) => this.volleyLoad(w, o.id) >= (o.hp + o.shield + o.auraShield) * SPLIT_MARGIN;
    if (t && t.alive && !covered(t)) return t;
    const u = I.u, units = this.units;
    const rx = t && t.alive ? t.x : ax, ry = t && t.alive ? t.y : ay;
    this.mountAt(I, w);
    const mx = this.mpx, my = this.mpy;
    let best: SimUnit | null = null, bestD = Infinity;
    for (let j = 0; j < units.length; j++) {
      const o = units[j];
      if (!o.alive || o.side === u.side || o === t || !this.canHit(w, o) || !this.visible(u, o)) continue;
      const d = this.inRangeFrom(mx, my, u, w, o, 1);
      if (d < 0 || d < w.minRange || covered(o) || this.masked(u,w,o,o.x,o.y)) continue;
      // The remaining missiles share a moving rack. A newly assigned
      // target must still be ahead of the rail when the motor ignites.
      if (u.flying || w.drive) {
        const ex=ax-mx,ey=ay-my,dx=o.x-mx,dy=o.y-my;
        if (ex*dx+ey*dy < .8*Math.sqrt((ex*ex+ey*ey)*(dx*dx+dy*dy))) continue;
      }
      const dd = (o.x - rx) ** 2 + (o.y - ry) ** 2;
      if (dd < bestD) { bestD = dd; best = o; }
    }
    return best ?? (t && t.alive ? t : null);
  }

  private fireImpl(I: Internal, mi: number, w: Wpn, t: SimUnit | null, ax: number, ay: number, salvoK = 0, salvoN = 1, raking=false): void {
    const u = I.u;
    const def = w.def;
    const m = u.mounts[mi];
    const guidedVolley = def.projectile === 'missile' && (salvoN > 1 || (def.burst ?? 1) > 1);
    if (guidedVolley) {
      // individually guided missiles of one volley share out the targets instead of overkilling one
      const nt = this.splitTarget(I, w, t, ax, ay);
      if (nt && nt !== t) { t = nt; ax = nt.x; ay = nt.y; }
    }
    m.flash = 1;
    // overcharge: the first volley after the gun sat loaded for a while carries the capacitor's charge (read before
    // the clock resets; a long reload alone doesn't charge it, or every shot of a slow gun would be overcharged)
    const overcharged = I.ocMult > 0 && w.readyT >= I.ocIdle * TICK_RATE && salvoK === 0;
    if (salvoK === 0) {
      w.lastFire = this.tick; w.lastContact=t?.id??-1; w.readyT = 0;
      if (w.stream) w.okHold=0;
    }
    if (overcharged) w.ocShot = this.tick;
    const cloakedShot = u.cloaked && I.cloakDmg > 0;
    I.sinceFire = 0;
    // [mount origins] shots leave the muzzle: mount point + barrel direction * muzzle reach
    this.mountAt(I, w);
    const px = this.mpx, py = this.mpy;
    const aim = w.bomb ? u.angle : Math.atan2(ay - py, ax - px);
    // In a vertical pass the horizontal projection of the barrel can
    // shrink to zero. Never start beyond the aim point and shoot backwards.
    const reach = w.bomb ? 0 : Math.min(w.muz, .85 * Math.hypot(ax-px,ay-py));
    let mx = px + Math.cos(aim) * reach;
    let my = py + Math.sin(aim) * reach;
    const fire: Extract<BattleEvent, { t: 'fire' }> | undefined = salvoK === 0 ? { t: 'fire', unit: u.id, mount: mi, moduleId: def.id, x: mx, y: my, angle: aim, aimX: ax, aimY: ay, target:t?.id } : undefined;
    const strike=w.up && u.flying && t && !t.flying ? this.strikeHeight(u,w,t,px,py,ax,ay) : m.aimHeight ?? 0;
    if (fire) {
      if (raking) fire.raking=true;
      if (strike>0) fire.aimHeight=strike;
      this.events.push(fire);
    }
    if (salvoN > 1) {
      // each tube of the pod launches from its own spot across the launcher face
      const lat = ((salvoK + 0.5) / salvoN - 0.5) * Math.min(0.6, 0.08 * salvoN);
      mx += -Math.sin(aim) * lat;
      my += Math.cos(aim) * lat;
    }
    const dist0 = Math.hypot(ax - px, ay - py);
    let raw = (def.damage ?? 0) * I.dmgMult;
    if (I.berserkDmg > 0 && u.hp < u.maxHp * I.berserkBelow) raw *= 1 + I.berserkDmg; // berserker core
    const charged = w.ocShot === this.tick || (salvoK > 0 && w.ocShot >= this.tick - 2 * TICK_RATE && w.ocShot === w.lastFire);
    if (charged) raw *= 1 + I.ocMult;
    if (cloakedShot) raw *= 1 - I.cloakDmg; // the cloak field bleeds the guns' power
    if (I.packPer > 0) raw *= 1 + this.packBonus(I); // pack link: stronger among its own kind
    if (def.falloff != null && def.falloff !== 1 && w.range > 0) raw *= 1 + (def.falloff - 1) * Math.min(1, dist0 / w.range);
    let focus: number | undefined;
    if (def.ramp && def.ramp > 1) {
      // focusing beam: power builds while it stays on one target
      const tid = t ? t.id : -1;
      if (tid !== w.rampT || this.tick - w.rampLast > RAMP_GAP * TICK_RATE) { w.rampT = tid; w.rampStart = this.tick; }
      w.rampLast = this.tick;
      focus = Math.min(1, (this.tick - w.rampStart) / (RAMP_TIME * TICK_RATE));
      m.focus = focus;
      raw *= 1 + (def.ramp - 1) * focus;
    }
    const kind = def.projectile ?? 'bullet';
    if (fire) fire.energy = raw;
    const ap = def.ap ?? 0;
    const airBonus = def.airBonus ?? 1;
    const fx = def.stun || def.slow || def.burn || def.impulse || def.disarm || def.shred ? def : null;
    const lm = I.dmgMult;

    const cls = w.cls;
    if (kind === 'melee') {
      if (!t || !t.alive) return;
      if (def.splash && def.splash > 0) this.splash(t.x, t.y, def.splash, raw, ap, airBonus, u.side, false, def.id, t.id, false, fx, lm, cls, u.x, u.y);
      else {
        const inset = ax === t.x && ay === t.y ? this.ints[t.id].radius * .7 : 0;
        this.damage(t, raw, ap, airBonus, u.side, def.id, ax - Math.cos(aim) * inset, ay - Math.sin(aim) * inset, fx, lm, u.x, u.y, cls);
      }
      return;
    }
    if (kind === 'beam') {
      if (!t || !t.alive) return;
      const beam: Extract<BattleEvent, { t: 'beam' }> = { t: 'beam', moduleId: def.id, x1: mx, y1: my, x2: t.x, y2: t.y, target: t.id, focus, side: u.side, unit: u.id, mount: mi };
      this.events.push(beam);
      // void lance: on top of its own damage, a share of the target's max hp (nothing to a scout, a lot to a titan)
      const pct = def.pctHp ? def.pctHp * lm : 0;
      if (strike>0) beam.aimHeight=strike;
      beam.energy = raw + t.maxHp * pct;
      const hit = this.damage(t, beam.energy, ap, airBonus, u.side, def.id, t.x, t.y, fx, lm, mx, my, cls);
      if (hit?.shieldHit) beam.shieldHit = true;
      if ((def.cooldown ?? 1) <= .26) {
        if (hit) this.transmit(u, mi, t.id, beam);
        else m.transmission = undefined;
      }
      if (def.split && def.split > 1) {
        // A nearby contact can be ahead of the trunnion yet behind the
        // end of the optical path. Measure from the actual split.
        const height=(v:SimUnit)=>(this.ints[v.id].stops?.height??(v.flying?2.3:.7))+
          (v.flying?v.flightLift??0:v.leap*1.8*v.stats.size);
        const z=w.up ? w.up[0]+(u.flightLift??0) : height(u);
        // Rotate the paired optics and their offsets with the turntable
        // as it follows the primary target.
        const hx=t.x-u.x,hy=t.y-u.y;
        const inv=1/Math.max(.001,Math.hypot(hx,hy));
        const x=u.x+(hx*w.ox-hy*w.oy)*inv;
        const y=u.y+(hy*w.ox+hx*w.oy)*inv;
        const dx=t.x-x,dy=t.y-y,dz=height(t)-z;
        const span=Math.max(.001,Math.hypot(dx,dy,dz));
        // The paired projectors are shorter. Use the measured bearing
        // to lens distance before stepping along the exposed beam.
        const tube=Math.min(.85*span,w.up?.[2]??w.muz);
        const fraction=(tube+(span-tube)*prismFraction(span-tube))/span;
        const sx=x+fraction*dx, sy=y+fraction*dy, sz=z+fraction*dz;
        const limit = w.range * RANGE_KEEP;
        const cnt = this.gather(mx, my, limit + MAX_RADIUS);
        const picks: { j: number; d: number }[] = [];
        for (let q = 0; q < cnt; q++) {
          const j = this.scratch[q], o = this.units[j];
          if (j === t.id || !o.alive || o.side === u.side || !this.canHit(w, o) || !this.visible(u, o)) continue;
          const d = this.edgeC(this.ints[j], mx, my);
          if (d <= limit && prismFan(dx,dy,dz,o.x-sx,o.y-sy,height(o)-sz)) picks.push({ j, d });
        }
        picks.sort((a, b) => a.d - b.d || a.j - b.j);
        for (let k = 0; k < Math.min(def.split - 1, picks.length); k++) {
          const o = this.units[picks[k].j];
          const branch: typeof beam = { t: 'beam', moduleId: def.id, x1: mx, y1: my, x2: o.x, y2: o.y, target: o.id, splitFrom: t.id, side: u.side, unit: u.id, mount: mi };
          this.events.push(branch);
          branch.energy = raw + o.maxHp * pct;
          const splitHit = this.damage(o, branch.energy, ap, airBonus, u.side, def.id, o.x, o.y, fx, lm, mx, my, cls);
          if (splitHit?.shieldHit) branch.shieldHit = true;
        }
      }
      return;
    }
    if (kind === 'lightning') {
      if (!t || !t.alive) return;
      this.lightning(u, w, t, raw, ap, airBonus, mx, my, fx, lm, mi);
      return;
    }
    if (kind === 'rail') {
      this.rail(u, w, aim, raw, ap, airBonus, mx, my, fx, lm, mi, t?.id, reach, fire);
      return;
    }
    if (kind === 'none') return;

    const pellets = Math.max(1, def.pellets ?? 1);
    const c = Math.cos(aim), s = Math.sin(aim);
    const err = w.spread * Math.min(1.2, dist0 / Math.max(1, w.range)) * (t && this.ints[t.id].jammed ? 2 : 1);
    const muzzleSpeed = def.projectileSpeed ?? 15;
    const air = kind === 'arc' || kind === 'flame' ? false : t ? t.flying : !w.hitG;
    // overkill bookkeeping: what one round is expected to deal to the target it was fired at. Rounds point defense can
    // shoot down are not counted on while the target sits under a PD umbrella: a squad holding fire for the one
    // missile in the air let a single PD laser swat every shot, one at a time, for the rest of the battle. (This used
    // to exempt them whenever the target's side fielded a PD unit anywhere on the field, which switched overkill
    // prevention off for every rocket, missile and shell against that whole army.)
    // An unguided salvo's rounds land scattered through a cloud around the aim point (radius as below): the share whose
    // blast still reaches the target's hull, from the cloud's size against the blast plus the hull (uniform in a disc)
    const cloudR = Math.max(err, (def.splash ?? 0.5) * 0.35 * Math.sqrt(salvoN));
    const salvoHit = t ? 0.85 * Math.min(1, ((def.splash ?? 0) + this.ints[t.id].radius * 0.8) ** 2 / Math.max(1e-6, cloudR * cloudR * SALVO_LONG)) : 0;
    // A crossing tracer can miss or hit the preceding contact. Don't
    // reserve any damage on the next one until the round actually hits.
    const est = t && !raking && kind !== 'flame' && !(this.interceptable(kind, def.id) && this.pdCovers(t))
      ? this.expectedHit(t, raw, ap, airBonus) * (kind === 'missile' ? 0.9 : salvoN > 1 ? Math.max(0.3, salvoHit) : pellets > 1 ? 0.5 : err > 0 ? 0.7 : 0.9)
      : 0;
    this.lastEst = est;
    if (guidedVolley && t) {
      // this volley's next missiles see what this one will deal, PD or not (incoming already counts est)
      const exp = this.expectedHit(t, raw, ap, airBonus) * 0.9 * pellets - est * pellets;
      if (exp > 0) w.split.push(t.id, exp);
    }
    const shot = this.nextProjId;
    if (fire) fire.shot = shot;
    for (let k = 0; k < pellets; k++) {
      let tx = ax, ty = ay, speed = muzzleSpeed;
      if (salvoN > 1 && kind !== 'missile') {
        // salvo cloud: each round lands at a random point of an ellipse around the aim point (longer along the line of
        // fire, where rockets scatter most) -- the best of a few uniform-in-disc candidates, the one farthest from
        // the salvo's earlier impacts, so the blasts carpet the area at random instead of stacking
        const R = cloudR;
        const pts = w.salvoPts;
        let be1 = 0, be2 = 0, bestD = -1;
        for (let q = 0; q < SALVO_CANDIDATES; q++) {
          const th = this.rng() * TAU, r = R * Math.sqrt(this.rng());
          const e1 = r * Math.sin(th), e2 = r * Math.cos(th) * SALVO_LONG;
          let dmin = Infinity;
          for (let j = 0; j < pts.length; j += 2) { const a = pts[j] - e1, b = (pts[j + 1] - e2) / SALVO_LONG; dmin = Math.min(dmin, a * a + b * b); }
          if (dmin > bestD) { bestD = dmin; be1 = e1; be2 = e2; }
          if (!pts.length) break;
        }
        pts.push(be1, be2);
        tx = ax - s * be1 + c * be2;
        ty = ay + c * be1 + s * be2;
      } else if (kind === 'flame') {
        // Keep the jet footprint at full reach close to the nozzle's original
        // width. A fixed angle would scatter the longer stream past a hull.
        const spread = def.id === 'flamer' ? 2.5 : 3;
        const a = aim + (this.rng() - 0.5) * spread / w.range;
        tx = mx + Math.cos(a) * w.range;
        ty = my + Math.sin(a) * w.range;
      } else if (err > 0) {
        // pellets fan evenly across the spread (with jitter); single shots use a triangular distribution
        const e1 = pellets > 1
          ? ((k + 0.5) / pellets - 0.5) * 2 * err + (this.rng() - 0.5) * (err / pellets)
          : (this.rng() + this.rng() - 1) * err;
        // The long and short pellets separate into a shot string.
        // Use the existing longitudinal dispersion for both speed and
        // aim, keeping one source of truth for impacts and visuals.
        const longitudinal = this.rng() + this.rng() - 1;
        const e2 = longitudinal * err * 0.6;
        if (pellets > 1 && kind === 'bullet') speed *= 1 + longitudinal * (def.pierce ? .065 : .11);
        tx = ax - s * e1 + c * e2;
        ty = ay + c * e1 + s * e2;
      }
      // The lead point is the *earliest* contact with a vehicle coming
      // straight at us. Give the range fuse room for it to brake. A
      // charging vehicle still strikes the same swept path first.
      if (t && kind==='shell' && def.splash && !def.pierce && !air && !u.flying) {
        const T=this.ints[t.id], speed=Math.hypot(T.lvx,T.lvy), length=Math.hypot(tx-mx,ty-my);
        if (!T.hover && T.leapT<0 && T.speed>0 && speed>.01 && length>1) {
          const rx=(tx-mx)/length, ry=(ty-my)/length;
          const closing=-(T.lvx*rx+T.lvy*ry);
          if (closing>.95*speed) {
            // Keep the dispersed bearing and longitudinal error. Fade
            // this allowance out for crossing fire, which needs its lead.
            const lead=(t.x-ax)*rx+(t.y-ay)*ry;
            const coast=.5*Math.max(0,T.braking*speed/T.speed-DT);
            const k=Math.min(1,(closing/speed-.95)/.03);
            const extra=Math.max(0,lead-closing*coast)*k*k*(3-2*k);
            tx+=rx*extra;
            ty+=ry*extra;
          }
        }
      }
      const bomb = w.bomb;
      // A rapid stream, like a shotgun or a salvo, carries the centre
      // of its pattern across the target. The bullets still disperse
      // from the muzzle. Don't kick the whole turret to each random ray.
      if (fire && pellets === 1 && salvoN === 1 && !bomb && !w.stream && kind !== 'flame') {
        fire.aimX = tx; fire.aimY = ty;
      }
      let ox=mx,oy=my,drop:BombFlight|undefined;
      if(bomb && t){
        const time=this.dropTime(I,w,this.ints[t.id]);
        const rail=bomb[1]*(k<pellets/2 ? -.5 : .5);
        const bank=I.bank, across=rail*(bank?.cos??1),rise=-rail*(bank?.sin??0);
        const forward=rise*(bank?.sp??0);
        ox+=c*forward-s*across;
        oy+=s*forward+c*across;
        const height=this.bayHeight(I,w)+rise*(bank?.cp??1);
        const vx=I.lvx,vy=I.lvy;
        drop={height,time,vx,vy,heading:u.angle};
        if (!k) this.overflight.release(u,time);
        // When a fast pursuer is following the fuselage, hold course
        // long enough to carry it under the released bombs.
        if(!k && I.strafe && t.stats.speed>3 && this.ints[t.id].goal===u.id)I.strafeT=Math.max(I.strafeT,time);
        // Small control vanes trim the release error. Even a maximum
        // correction cannot take more than 12% off the forward throw.
        // Retain the seeded dispersion, including the whole carpet.
        const dx=ax-(mx+vx*time),dy=ay-(my+vy*time);
        const trim=Math.min(.85,.12*time*Math.hypot(vx,vy),.5*time*time);
        const miss=Math.hypot(dx,dy);
        const adjust=Math.min(.8,trim/Math.max(.001,miss));
        tx-=(1-adjust)*dx;
        ty-=(1-adjust)*dy;
      }
      const height=drop?.height??(u.flying && kind==='arc' ? AIR_ARC_ALT : 0);
      const total = Math.max(0.3, Math.hypot(tx - ox, ty - oy));
      let ang = Math.atan2(ty - oy, tx - ox);
      // missile salvo: the pod throws its missiles out to either side on launch; they curve back in on the target
      if (salvoN > 1 && kind === 'missile') ang += ((salvoK + 0.5) / salvoN - 0.5) * 1.2 + (this.rng() - 0.5) * 0.35;
      const pierce = !!def.pierce;
      const p: Proj = {
        id: this.nextProjId++, shot, aimUnit: t?.id, side: u.side, moduleId: def.id, kind: kind as Proj['kind'], x: ox, y: oy, z:height, z0:height, src: u.id, angle: ang, progress: 0,
        vx: drop?.vx??Math.cos(ang)*speed, vy: drop?.vy??Math.sin(ang)*speed, speed: drop ? total/drop.time : speed, dmg: raw, ap, splash: def.splash ?? 0, airBonus, air,
        target: kind === 'missile' && t ? t.id : -1, tx, ty, sx: ox, sy: oy, total, traveled: 0,
        aimHeight:strike>0 ? strike : undefined,
        maxDist: kind === 'flame' ? total : kind === 'missile' ? w.range * 1.8 : pierce ? w.range + 1 : total + 2,
        ignore: -1, arcH: kind === 'arc' && !bomb ? artilleryRise(def,total) : 0, dead: false,
        pierce, hits: [], fx, fxMult: lm, cls, mount: mi,
        aimT: est > 0 && t ? t.id : -1, est,
        ff: air ? null : def.fireField ?? null, prox: air ? def.proximity ?? 0 : 0,
        // A cluster carries its opening charge into the bomblets. The
        // level multiplier is applied once when the canister splits.
        cl: kind !== 'arc' || !def.cluster ? null : charged
          ? {...def.cluster, damage: def.cluster.damage * (1 + I.ocMult)} : def.cluster,
        age: 0, tof: 0, v0: speed, vmax: speed, boost: 0, bow: 0, loft: 0, lofted: false,
      };
      if(drop)p.drop=drop;
      if (kind === 'bullet' && pellets === 1 && (def.category === 'machinegun' || def.category === 'autocannon')) {
        p.belt = w.belt = (w.belt ?? 0) + 1;
        if (def.spinUp) p.rotary = w.spin;
      }
      if ((kind === 'rocket' || kind === 'missile') && (def.burst ?? 1) > 1) {
        // Pods share a trigger. Paired interceptors fire two independent
        // triggers, decrementing burstLeft before the second launch.
        p.rackTube = salvoN > 1 ? salvoK : def.burst! - w.burstLeft - 1;
        m.firedTubes = p.rackTube + 1;
      }
      if (kind === 'rocket') {
        // unguided rocket: ignites slow and burns faster (same flight time as a constant-speed round), leaves the
        // tube a little off line and bows back onto its impact point, lofting with range (not from aircraft)
        p.tof = total / speed;
        const bowK = (salvoN > 1 ? 0.07 : 0.035) * (u.flying ? 0.4 : 1);
        p.bow = (this.rng() * 2 - 1) * bowK * total;
        p.loft = u.flying || air ? 0 : (0.15 + 0.045 * total) * (0.75 + 0.5 * this.rng());
      } else if (kind === 'missile') {
        // missile: ejected / boosted slow, accelerating to top speed; top speed is set so a flight of the initial
        // distance takes as long as it did at a constant projectileSpeed. Long-range missiles climb, cruise and dive
        const swarm = salvoN > 1 && w.range < MSL_LOFT_RANGE, heavy = w.range >= MSL_LOFT_RANGE;
        const f0 = swarm ? MSL_V0_SWARM : heavy ? MSL_V0_HEAVY : MSL_V0, tb = swarm ? MSL_BOOST_SWARM : heavy ? MSL_BOOST_HEAVY : MSL_BOOST;
        const tt = total / speed, lag = tb * (1 - f0) / 2;
        const vmax = Math.min(speed * 2, total / Math.max(tt - lag, tt * 0.5));
        p.v0 = vmax * f0; p.vmax = vmax; p.boost = tb; p.speed = p.v0;
        p.vx = Math.cos(ang) * p.v0; p.vy = Math.sin(ang) * p.v0;
        p.bow = swarm ? 0.35 + 0.2 * this.rng() : 0;
        p.lofted = heavy && !air;
        p.loft = air ? 0 : heavy ? Math.min(4, 1 + total * 0.12) : 0.25 + 0.04 * total;
      }
      if (p.aimT >= 0) {
        this.incoming[p.aimT] += est;
        if (kind === 'arc' && !u.flying && !bomb) (this.ints[p.aimT].artillery ??= new Set()).add(p);
        if (!air && !u.flying && pellets === 1 && salvoN === 1 && kind !== 'arc') w.outbound = p;
      }
      if (air && kind !== 'missile') p.z = 1;
      else if (kind === 'orb') p.z = 0.4;
      this.projs.push(p);
    }
  }

  private lightning(u: SimUnit, w: Wpn, first: SimUnit, raw: number, ap: number, airBonus: number, mx: number, my: number, fx: ModuleDef | null, lm: number, mi = -1): void {
    const pts: Extract<BattleEvent, { t: 'chain' }>['points'] = [{ x: mx, y: my }];
    const hit: number[] = [];
    let cur: SimUnit | null = first;
    let dmg = raw;
    const jumps = w.def.chain ?? 0;
    for (let k = 0; k <= jumps && cur; k++) {
      const from = pts[pts.length - 1];
      pts.push({ x: cur.x, y: cur.y, target: cur.id, energy: dmg });
      hit.push(cur.id);
      const strike = this.damage(cur, dmg, ap, airBonus, u.side, w.def.id, cur.x, cur.y, fx, lm, from.x, from.y, w.cls);
      if (strike?.shieldHit) pts[pts.length - 1].shieldHit = true;
      dmg *= CHAIN_FALLOFF;
      if (k === jumps) break;
      // next jump: nearest unhit enemy near the current one
      let best: SimUnit | null = null, bestD = CHAIN_JUMP * CHAIN_JUMP;
      const cnt = this.gather(cur.x, cur.y, CHAIN_JUMP);
      for (let q = 0; q < cnt; q++) {
        const o = this.units[this.scratch[q]];
        if (!o.alive || o.side === u.side || !this.canHit(w, o) || hit.includes(o.id)) continue;
        const dx = o.x - cur.x, dy = o.y - cur.y, d = dx * dx + dy * dy;
        if (d < bestD || (d === bestD && best && o.id < best.id)) { bestD = d; best = o; }
      }
      cur = best;
    }
    this.events.push({ t: 'chain', moduleId: w.def.id, points: pts, side: u.side, unit: u.id, mount: mi, aimHeight:u.mounts[mi]?.aimHeight });
  }

  private rail(u: SimUnit, w: Wpn, aim: number, raw: number, ap: number, airBonus: number, mx: number, my: number,
               fx: ModuleDef | null, lm: number, mi: number, target: number | undefined, reach: number,
               shot?: Extract<BattleEvent, { t: 'fire' }>): void {
    const c = Math.cos(aim), s = Math.sin(aim);
    // reaches as far as a held target may be (range * RANGE_KEEP, to the target's footprint, like inRange): measured to
    // the centre, a big hull whose edge is in range sat beyond the slug and every shot missed
    const len = w.range * RANGE_KEEP;
    const visible = railSpan(mx,my,c,s,len);
    // a thin slug, not a wall: it hits a hull only where the line (plus the weapon's beam half-width) crosses its
    // capsule, and loses punch with every hull it passes through (heavier slugs keep more of it)
    const bw = w.def.beamWidth ?? 0.1, keep = w.def.pierceKeep ?? 0.6;
    const hits: { j: number; t: number }[] = [];
    const units = this.units;
    for (let j = 0; j < units.length; j++) {
      const o = units[j];
      if (!o.alive || o.side === u.side || !this.canHit(w, o)) continue;
      const O = this.ints[j];
      const ob = O.elong ? O.capS + O.capR : O.bound;
      const dx = o.x - mx, dy = o.y - my, along = dx * c + dy * s;
      if (along < -0.3 - ob || along > len + ob || Math.abs(-dx * s + dy * c) > ob + bw) continue;
      const t = this.segCapsule(mx, my, c * (len + ob), s * (len + ob), O, bw);
      // t is a fraction of this hull's own (len + ob) segment: sort by distance along the slug instead
      if (t >= 0) hits.push({ j, t: t * (len + ob) });
    }
    hits.sort((a, b) => a.t - b.t);
    // Intersect vertical firing arcs as well as map footprints. A high
    // shoulder firing down into a small vehicle can hit soil immediately
    // behind it. Conversely a ground slug may pass under an aircraft.
    // Reserve the intended victim first, but apply damage in travel order.
    const pivot=hits.length>1 ? this.ints[u.id].stops?.rail?.[mi] : undefined;
    if(pivot!==undefined){
      const bore=pivot+(u.flightLift??0);
      const primary=hits.find(h=>h.j===target)??hits[0];
      const band=(j:number,first:boolean)=>{
        const o=units[j], body=this.ints[j], lift=o.flightLift??0;
        const section=body.stops?.section;
        const bottom=section?.[0]??(o.flying?1.4:0);
        const height=section ? section[1]-bottom : 1.2;
        const at=(o.x-mx)*c+(o.y-my)*s+reach;
        const drive=o.design.mobility;
        const walks=drive==='legs'||drive==='titanlegs'||drive==='jumpjets'||drive==='spider';
        const near=first?Math.min(.4*body.hl,.68*body.hw):0;
        const fixed=first?u.mounts[mi]?.aimHeight:undefined;
        if(fixed!==undefined){
          const slope=(fixed-bore)/Math.max(.01,at);
          return {low:slope,high:slope};
        }
        return railWindow(bore,at,bottom+lift,height,walks,near);
      };
      const pitch=band(primary.j,true);
      let count=0;
      for(const hit of hits){
        if(hit!==primary){
          const next=band(hit.j,false);
          if(next.low>pitch.high||next.high<pitch.low)continue;
          pitch.low=Math.max(next.low,pitch.low);
          pitch.high=Math.min(next.high,pitch.high);
        }
        hits[count++]=hit;
      }
      hits.length=count;
    }
    const crossings: HitEvent[] | undefined = shot && (w.def.cooldown ?? 1) <= .26 ? [] : undefined;
    let k = 1;
    for (const h of hits) {
      const o = units[h.j];
      const hit = this.damage(o, raw * k, ap, airBonus, u.side, w.def.id, o.x, o.y, fx, lm, mx, my, w.cls);
      if (hit && crossings) crossings.push(hit);
      k *= keep;
    }
    const beam: Transmission['beam'] = { t: 'beam', moduleId: w.def.id, energy:raw, x1: mx, y1: my, x2: mx+c*visible, y2: my+s*visible, side: u.side, unit: u.id, mount: mi, aimHeight:u.mounts[mi]?.aimHeight };
    this.events.push(beam);
    if (crossings && shot) {
      // A crossing in front of the intended contact cannot inherit a
      // continuous lock when the primary falls outside the rail window.
      if (target !== undefined && crossings.some(hit => hit.unit === target))
        this.transmit(u, mi, target, beam, { shot, hits: crossings });
      else u.mounts[mi].transmission = undefined;
    }
  }

  private updateHeal(I: Internal, w: Wpn, m: MountState): void {
    const u = I.u;
    w.retarget -= DT;
    const patient = m.target >= 0 ? this.units[m.target] : null;
    let t = patient;
    this.mountAt(I, w); // [mount origins] heal range / aim from the emitter's mount
    if (t && (!t.alive || t.hp >= t.maxHp || this.edgeC(this.ints[t.id], this.mpx, this.mpy) > w.range * RANGE_KEEP)) { t = null; m.target = -1; } // [aura balance] to the target's edge
    if (w.retarget <= 0 || !t) {
      if (w.retarget <= 0) w.retarget = 0.5;
      const cand = this.findHealTarget(u, w);
      const other=this.units[cand];
      // Don't swap patients every pulse just because the last repair
      // brought the two health bars level. Still answer a casualty.
      if (!t || (other && t.hp/t.maxHp - other.hp/other.maxHp >= (other.hp<.2*other.maxHp ? .04 : .1))) {
        m.target = cand;
        t = other ?? null;
      }
    }
    if(t!==patient && w.healAcc>0)this.flushHeal(u,w,m,patient?.alive ? patient : null);
    if (!t) {
      m.angle = slewTurret(w,m.angle,u.angle,w.traverse*DT);
      return;
    }
    this.mountAt(I, w);
    m.angle = slewTurret(w,m.angle,Math.atan2(t.y-this.mpy,t.x-this.mpx),w.traverse*DT);
    const amt = Math.min(w.heal * DT, t.maxHp - t.hp);
    t.hp += amt;
    if (amt > 0) I.sinceHeal = 0;
    this.tallies[u.id].healed += amt;
    w.healAcc += amt;
    m.flash = Math.max(m.flash, 0.5);
    w.healTimer -= DT;
    if (w.healTimer <= 0) this.flushHeal(u, w, m, t);
  }

  private flushHeal(u: SimUnit, w: Wpn, m: MountState, t: SimUnit | null): void {
    w.healTimer = HEAL_EVENT_EVERY;
    if (w.healAcc <= 0) return;
    const target = t ?? null;
    if (target) {
      this.events.push({ t: 'heal', unit: target.id, amount: w.healAcc, from: u.id });
      this.mountAt(this.ints[u.id], w); // [mount origins] heal beam leaves the emitter's mount
      this.events.push({ t: 'beam', moduleId: w.def.id, x1: this.mpx, y1: this.mpy, x2: target.x, y2: target.y, target: target.id, side: u.side, unit: u.id, mount: u.mounts.indexOf(m) });
    }
    w.healAcc = 0;
    void m;
  }

  /** [aura balance] repair-aura pulse: edge to edge, and an ally is repaired by at most one aura per pulse (no stacking) */
  private auraPulse: Int32Array | null = null;
  private applyAura(I: Internal): void {
    const u = I.u;
    const mark = this.auraPulse ??= new Int32Array(this.units.length).fill(-1);
    const cnt = this.gather(u.x, u.y, AURA_RANGE + I.bound + MAX_RADIUS);
    for (let q = 0; q < cnt; q++) {
      const j = this.scratch[q];
      const o = this.units[j];
      if (!o.alive || o.side !== u.side || o === u || o.hp >= o.maxHp || mark[j] === this.tick) continue;
      if (this.gap(I, this.ints[j]) > AURA_RANGE) continue;
      mark[j] = this.tick;
      const amt = Math.min(o.maxHp * AURA_RATE * AURA_EVERY, o.maxHp - o.hp);
      o.hp += amt;
      this.tallies[u.id].healed += amt;
      if (amt > 0.5) this.events.push({ t: 'heal', unit: o.id, amount: amt, from: u.id });
    }
  }

  // ---------------------------------------------------------------- damage

  private damage(t: SimUnit, raw: number, ap: number, airBonus: number, side: Side, moduleId: string, x: number, y: number, fx: ModuleDef | null = null, fxMult = 1, ox = NaN, oy = NaN, cls = 0, direct?: Proj): HitEvent | undefined {
    if (!t.alive) return;
    // The incoming round's energy is independent of the victim's
    // remaining HP, armor and shield. Splash falloff is already applied.
    const energy=raw;
    const T = this.ints[t.id];
    if (this.curSrc >= 0 && this.units[this.curSrc].side !== t.side) {
      this.blockAtk[T.block] = this.curSrc; this.blockAtkT[T.block] = this.tick;
      if(T.prio==='threat')(this.attackers[T.block]??=new Map()).set(this.curSrc,this.tick);
    }
    // target painter: a marked target takes more from the painting side; a painter's hit (re)marks it
    if (T.paintedT > this.tick && side === T.paintedSide) raw *= 1 + T.paintedB;
    if (this.dmgSrc >= 0 && this.units[this.dmgSrc].side !== t.side) {
      const P = this.ints[this.dmgSrc];
      // Frequent light spotter hits cannot downgrade an active fire mission.
      if (P.paintB > 0 && (T.paintedT <= this.tick || P.paintB >= T.paintedB)) {
        T.paintedT = this.tick + Math.round(P.paintDur * TICK_RATE);
        T.paintedSide = P.u.side;
        T.paintedB = P.paintB;
      }
    }
    // an up shield stops the shot before it touches the hull: no status effects; paralysis drains the shield instead
    const shielded = t.shield > 0 || t.auraShield > 0;
    if (fx && !T.hardened && shielded && fx.stun) {
      const drain = fx.stun * PARA_PER_STUN * fxMult * 0.5;
      const a = Math.min(t.shield, drain);
      t.shield -= a;
      t.auraShield = Math.max(0, t.auraShield - (drain - a));
    }
    if (fx && !T.hardened && !shielded) {
      // Keep separate contacts. A chain can hit a different side from a
      // concurrent slow ray, and both can outlive their source by seconds.
      if (fx.stun || fx.slow || fx.disarm) {
        let dx = x - t.x, dy = y - t.y;
        if (dx * dx + dy * dy < .0025) {
          // Centre hits carry the last chain hop, muzzle, or blast origin.
          dx = ox - t.x; dy = oy - t.y;
          if (!(dx * dx + dy * dy >= .0025)) {
            const source = this.units[this.dmgSrc];
            dx = (source?.x ?? t.x) - t.x; dy = (source?.y ?? t.y) - t.y;
          }
        }
        const c = Math.cos(t.angle), s = Math.sin(t.angle), len = Math.hypot(dx, dy);
        const spot = {
          x: len ? (dx * c + dy * s) / len : 1,
          y: len ? (dy * c - dx * s) / len : 0,
          top: fx.projectile === 'arc', tick: this.tick, moduleId,
        };
        if (fx.stun) t.paraSpot = spot;
        if (fx.slow) t.slowSpot = spot;
        if (fx.disarm) t.disarmSpot = spot;
      }
      // shred: each hit strips armour (never below none); it grows back once the hits stop
      if (fx.shred) { T.shred = Math.min(t.stats.armor, T.shred + fx.shred * fxMult); T.shredT = SHRED_HOLD; }
      // disarm: like paralysis, builds against max hp
      if (fx.disarm) {
        const rate = t.maxHp * PARA_DECAY;
        T.disarmDmg = Math.min(t.maxHp + rate * MAX_STUN, T.disarmDmg + fx.disarm * DISARM_PER_S * fxMult);
        t.disarm = T.disarmDmg > t.maxHp ? (T.disarmDmg - t.maxHp) / rate : 0;
      }
      if (fx.impulse && !t.flying && !t.stats.isStatic && !Number.isNaN(ox)) {
        // knockback by mass: light raiders fly, tanks shrug, titans barely notice
        const mag = fx.impulse * Math.min(1.2, Math.pow(10 / Math.max(1, t.stats.weight), 0.6));
        let dx = t.x - ox, dy = t.y - oy;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > 1e-6) {
          dx /= d; dy /= d;
          // pulls never drag a unit past the puller
          const m2 = mag < 0 ? -Math.min(-mag, Math.max(0, d - 1)) : mag;
          T.kbx += dx * m2;
          T.kby += dy * m2;
        }
      }
      // paralysis piles up against max hp (bigger hulls = more hits to stun); capped at MAX_STUN seconds of stun
      if (fx.stun) {
        const rate = t.maxHp * PARA_DECAY;
        t.para = Math.min(t.maxHp + rate * MAX_STUN, t.para + fx.stun * PARA_PER_STUN * fxMult);
        t.stun = t.para > t.maxHp ? (t.para - t.maxHp) / rate : 0;
      }
      if (fx.slow) {
        T.slowDmg = Math.min(t.maxHp, T.slowDmg + fx.slow * SLOW_PER * fxMult);
        t.slow = MAX_SLOW * Math.min(1, T.slowDmg / t.maxHp);
      }
      if (fx.burn) this.ignite(t, fx.burn.dps * fxMult, fx.burn.duration, side, this.dmgSrc, moduleId, x, y, false, direct);
    }
    if (t.flying) raw *= airBonus;
    // damage rules (stats.ts): shields soak the hit first at full strength (armour and penetration don't matter);
    // what gets through hits the hull, where reactive armour / mirror coating and then flat armour apply
    let dmg = raw;
    let dealt = 0;
    // A paralysis pulse can exhaust the last shield point before raw
    // damage gets here. It still struck the field on this tick.
    const shieldHit = shielded;
    // lightning and the like overload shields: each point of the hit takes `sm` points of shield
    const sm = SHIELD_MULT.get(moduleId) ?? 1;
    if (t.shield > 0) {
      const a = Math.min(t.shield, dmg * sm);
      t.shield -= a;
      dmg -= a / sm;
      dealt += a;
    }
    if (dmg > 0 && t.auraShield > 0) {
      const a = Math.min(t.auraShield, dmg * sm);
      t.auraShield -= a;
      dmg -= a / sm;
      dealt += a;
    }
    if (dmg > 0) {
      dmg = hullLoss(T, dmg, ap, cls);
      if ((cls & CLS_EXPLOSIVE) && t.reactive > 0) t.reactive--;
    }
    const hitDmg = dmg; // what reached the hull: the wreck's "hit size"
    const shieldDealt = dealt;
    if (dmg > 0) {
      const a = Math.min(t.hp, dmg);
      t.hp -= dmg;
      dealt += a;
    }
    this.damageDealt[side] += dealt;
    const tt = this.tallies[t.id];
    tt.taken += dealt;
    tt.shieldTaken += shieldDealt;
    const srcU = this.dmgSrc >= 0 ? this.units[this.dmgSrc] : undefined;
    if (srcU && srcU.side !== t.side) {
      const k = srcU.side * 1e6 + srcU.uid;
      this.blockDmg.set(k, (this.blockDmg.get(k) ?? 0) + dealt);
      const st = this.tallies[srcU.id], wt = (st.byWeapon[moduleId] ??= { dealt: 0, dealtAir: 0, kills: [] });
      st.dealt += dealt;
      wt.dealt += dealt;
      if (t.flying) { st.dealtAir += dealt; wt.dealtAir += dealt; }
    }
    t.hitFlash = 1;
    // The director still sees incoming fire, even if a plate or shield
    // supplies the light and the rest of the vehicle should stay dark.
    t.localHit = this.dmgKind === 'fire' || !!fx?.burn || moduleId === 'annihilator' || moduleId === 'crush'
      || !!(fx?.stun || fx?.slow || fx?.disarm);
    T.sinceDamage = 0;
    if (moduleId === 'crush' && srcU) {
      // Contact takes place on the facing rim of the victim's capsule,
      // including glancing collisions at the ends of long vehicles.
      const c = this.capsuleSep(T,this.ints[srcU.id],t,srcU);
      x = c.ax + c.nx * T.capR;
      y = c.ay + c.ny * T.capR;
    }
    const event: HitEvent = { t: 'hit', unit: t.id, damage: dealt, energy, shieldHit, x, y, moduleId };
    if (this.dmgKind === 'fire') event.burnTick = true;
    this.events.push(event);
    // vampiric weapons: part of what the hit took (hull or shield) flows back into the shooter's hull
    const ls = LIFESTEAL.get(moduleId);
    if (ls && this.dmgSrc >= 0 && dealt > 0) {
      const src = this.units[this.dmgSrc];
      if (src.alive && src.hp < src.maxHp) {
        const amt = Math.min(src.maxHp - src.hp, dealt * ls);
        src.hp += amt;
        if (amt > 0.5) this.events.push({ t: 'heal', unit: src.id, amount: amt, from: t.id });
      }
    }
    if (t.hp <= 0) {
      const overkill = -t.hp / t.maxHp, hit = hitDmg / t.maxHp, [wk, heft] = deathKindOf(moduleId), kind = this.dmgKind ?? wk;
      t.hp = 0;
      t.alive = false;
      if (t.burnSpots) t.burnSpots = undefined;
      tt.deathTick = this.tick;
      for (const dw of this.ints[t.id].wpns) if (dw && dw.salvoLeft > 0) { this.releaseSalvo(dw); dw.salvoLeft = 0; }
      if (srcU && srcU.side !== t.side) { tt.killedBy = srcU.id; this.tallies[srcU.id].kills.push(t.id); this.tallies[srcU.id].byWeapon[moduleId].kills.push(t.id); }
      // kill rush: the killer surges (speed and rate of fire) for a few seconds
      if (srcU && srcU.side !== t.side && srcU.alive) {
        const K = this.ints[srcU.id];
        if (K.rushRate > 0) { K.rushT = this.tick + Math.round(K.rushDur * TICK_RATE); K.speed = K.baseSpeed * (1 + K.rushSpeed); K.fireRate = K.baseFireRate + K.rushRate; }
      }
      t.moving = false;
      t.leap = 0;
      t.cloaked = false;
      this.events.push({ t: 'death', unit: t.id, x: t.x, y: t.y, size: t.stats.size, flying: t.flying, moduleId, overkill, hit, kind, wreck: wreckLevel(hit, overkill, kind, this.dmgKind ? 1 : heft) });
      if (T.blastDmg > 0) this.pendingBlasts.push(t.id);
    } else if (T.smokeR > 0 && !T.smokeUsed && t.hp < t.maxHp * SMOKE_AT) {
      T.smokeUsed = true;
      const sr = T.smokeR + T.radius; // [aura balance] the cloud reaches smokeR beyond the carrier's hull
      this.smokes.push({ x: t.x, y: t.y, r: sr, t: T.smokeDur });
      this.events.push({ t: 'smoke', x: t.x, y: t.y, radius: sr, duration: T.smokeDur });
    }
    return event;
  }

  private splash(x: number, y: number, R: number, raw: number, ap: number, airBonus: number, side: Side, air: boolean, moduleId: string, direct: number, emit: boolean, fx: ModuleDef | null = null, fxMult = 1, cls = 0, ox = x, oy = y, projectile?: Proj): HitEvent | undefined {
    let directHit: HitEvent | undefined;
    const burst: Extract<BattleEvent, { t: 'explode' }> | undefined = emit ? { t: 'explode', x, y, radius: R, energy:raw, moduleId } : undefined;
    if (burst) {
      if (air) burst.air = true;
      if (projectile?.kind === 'arc') {
        burst.splashRound = projectile.id;
        burst.shot = projectile.shot;
      }
      this.events.push(burst);
    }
    const edge = MODULE_BY_ID.get(moduleId)?.splashEdge ?? SPLASH_EDGE; // per-weapon falloff (heavy shells: a flat lethal radius)
    const cnt = this.gather(x, y, R + MAX_RADIUS);
    for (let q = 0; q < cnt; q++) {
      const id = this.scratch[q];
      const o = this.units[id];
      if (!o.alive || o.side === side || o.flying !== air) continue;
      const d = this.edgeC(this.ints[id], x, y);
      if (d > R && id !== direct) continue;
      let f = id === direct ? 1 : 1 - (1 - edge) * Math.max(0, d) / R;
      // a hovercraft rides over a burst on the ground (its own direct hit is not reduced)
      if (this.groundBurst && id !== direct && this.ints[id].hover) f *= HOVER_SPLASH;
      // An incendiary splash touches each victim on the side of the
      // detonation. Keep that contact even for jets with no explosion.
      const event = this.damage(o, raw * f, ap, airBonus, side, moduleId, fx?.burn ? x : o.x, fx?.burn ? y : o.y, fx, fxMult, ox, oy, cls, id === direct ? projectile : undefined);
      if (event && burst?.splashRound !== undefined) event.splashRound = burst.splashRound;
      else if (event && id !== direct) event.indirect = true;
      if (id === direct) directHit = event;
    }
    if (burst && directHit && projectile && tracksContact(projectile, this.units[direct], directHit)) {
      burst.round = projectile.id;
      burst.unit = direct;
      if (directHit.shieldHit) burst.shieldHit = true;
    }
    return directHit;
  }

  // ---------------------------------------------------------------- projectiles

  private updateProjectiles(): void {
    const ps = this.projs;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.dead) continue;
      this.curSrc = this.dmgSrc = p.src;
      if (p.kind === 'arc') {
        p.progress = Math.min(1, p.progress + (p.speed * DT) / p.total);
        const k = p.progress;
        if(p.drop){
          const {vx,vy,time,height}=p.drop;
          const drift=bombDrift(k,!!MODULE_BY_ID.get(p.moduleId)?.pellets);
          p.x=p.sx+vx*time*k+(p.tx-p.sx-vx*time)*drift;
          p.y=p.sy+vy*time*k+(p.ty-p.sy-vy*time)*drift;
          p.z=Math.max(0,height-descent(k*time));
        }else{
          p.x = p.sx + (p.tx - p.sx) * k;
          p.y = p.sy + (p.ty - p.sy) * k;
          p.z = 4 * p.arcH * k * (1 - k) + p.z0 * (1 - k);
        }
        if (k >= 1) {
          this.groundBurst = true;
          this.splash(p.tx, p.ty, p.splash, p.dmg, p.ap, p.airBonus, p.side, false, p.moduleId, -1, true, p.fx, p.fxMult, p.cls, p.tx, p.ty, p);
          this.groundBurst = false;
          p.dead = true;
          this.dropFire(p, p.tx, p.ty);
          if (p.cl) this.releaseCluster(p);
        }
        continue;
      }
      p.age += DT;
      if (p.kind === 'missile') {
        if (p.target >= 0) {
          const t = this.units[p.target];
          // jammed targets break the lock: the missile flies on to its last known point
          if (t.alive && !this.ints[t.id].jammed) { p.tx = t.x; p.ty = t.y; } else p.target = -1;
        }
        // boost: speed builds from launch to top speed
        p.speed = p.age >= p.boost ? p.vmax : p.v0 + (p.vmax - p.v0) * (p.age / p.boost);
        let want = Math.atan2(p.ty - p.y, p.tx - p.x);
        if (p.bow > 0) {
          // swarm missiles weave on their way in, settling as they close
          const dl = Math.hypot(p.tx - p.x, p.ty - p.y);
          want += p.bow * Math.sin(p.age * 11 + p.id * 2.3) * clamp((dl - 0.8) / 3, 0, 1);
        }
        p.angle = turnToward(p.angle, want, 5 * DT);
        p.vx = Math.cos(p.angle) * p.speed;
        p.vy = Math.sin(p.angle) * p.speed;
      }
      const ox = p.x, oy = p.y;
      let step = p.speed * DT;
      if (p.kind === 'rocket') {
        // path parameter k(u) = a u + (1 - a) u^2 over u = age / tof: ignition speed a x the mean, burn-out 2 - a
        const u = Math.min(1, p.age / p.tof), k = u >= 1 ? 1 : ROCKET_V0 * u + (1 - ROCKET_V0) * u * u;
        const lx = p.tx - p.sx, ly = p.ty - p.sy, b = p.bow * Math.sin(Math.PI * k) / p.total;
        p.x = p.sx + lx * k - ly * b;
        p.y = p.sy + ly * k + lx * b;
        p.z = p.loft * 4 * k * (1 - k);
        const mx = p.x - ox, my = p.y - oy;
        step = Math.hypot(mx, my);
        if (step > 1e-9) { p.angle = Math.atan2(my, mx); p.vx = mx / DT; p.vy = my / DT; }
        p.traveled = k * p.total;
        p.progress = k;
      } else {
        p.x += p.vx * DT;
        p.y += p.vy * DT;
        p.traveled += step;
        p.progress = Math.min(1, p.traveled / p.total);
      }
      if (p.kind === 'missile') {
        const k = Math.min(1, p.traveled / Math.max(1, p.total));
        p.z = p.air ? 1 : p.loft * (p.lofted ? cruiseLoft(k) : Math.sin(Math.PI*k));
      }
      // proximity fuse (flak): the shell bursts beside the first enemy aircraft it passes near, so a jet that jinks out
      // of the lead point or an evasive flyer still gets caught in the airburst
      if (p.prox && p.traveled > 1 && this.proxBurst(p)) {
        this.splash(p.x, p.y, p.splash, p.dmg, p.ap, p.airBonus, p.side, true, p.moduleId, -1, true, p.fx, p.fxMult, p.cls);
        p.dead = true;
        continue;
      }
      // contact (a rocket lofted high overflies the ground units under it)
      const contacts = p.kind === 'rocket' && p.z > ROCKET_OVERFLY ? 0 : this.sweepContacts(p, ox, oy);
      for (let k = 0; k < contacts; k++) {
        const hitId = this.candJ[k];
        const t = this.units[hitId];
        if (!t.alive) continue;
        // One opportunity to hit each hull, even when the next segment
        // starts inside it. A successful dodge consumes that opportunity.
        if (p.pierce) p.hits.push(hitId);
        const T = this.ints[hitId];
        if ((T.evasive && this.rng() < EVADE_CHANCE) || (T.dodge > 0 && (p.kind === 'shell' || p.kind === 'rocket' || p.kind === 'orb') && this.rng() < T.dodge) || (T.dodgeB > 0 && p.kind === 'bullet' && this.rng() < T.dodgeB)) {
          p.ignore = hitId;
        } else {
          // A shell can travel farther than a scout is thick in one tick.
          // Bursting past the centre would shove the scout *toward* the gun.
          // Refine only the confirmed pressure hit, from the segment start
          // up to its known closest point. This also handles long chassis.
          let frac = p.pierce ? this.candD[k] : 1;
          if (p.splash > 0 && p.fx?.impulse) {
            let lo = 0;
            frac = this.candD[k];
            for (let n = 0; n < 9; n++) {
              const t = (lo + frac) * 0.5;
              if (this.edgeC(T, ox + (p.x - ox) * t, oy + (p.y - oy) * t) > 0) lo = t;
              else frac = t;
            }
          }
          const x = frac < 1 ? ox + (p.x - ox) * frac : p.x;
          const y = frac < 1 ? oy + (p.y - oy) * frac : p.y;
          const event = p.splash > 0
            ? this.splash(x, y, p.splash, p.dmg, p.ap, p.airBonus, p.side, p.air, p.moduleId, hitId, p.kind !== 'flame', p.fx, p.fxMult, p.cls, x, y, p)
            : this.damage(t, p.dmg, p.ap, p.airBonus, p.side, p.moduleId, x, y, p.fx, p.fxMult, p.x - p.vx * DT, p.y - p.vy * DT, p.cls, p);
          if (event && p.fx?.burn) event.fuelParcel = p.id;
          if (event && tracksContact(p, t, event)) {
            event.round = { id: p.id, src: p.src, mount: p.mount, angle: p.angle, aimUnit: p.aimUnit, shot: p.shot };
            if (p.belt !== undefined) event.round.belt = p.belt;
            if (p.rotary !== undefined) event.round.rotary = p.rotary;
            if (p.splash && (p.kind === 'missile' || p.kind === 'rocket')) event.round.splash = p.splash;
          }
          if (!p.pierce) { this.dropFire(p, p.x, p.y); p.dead = true; }
        }
      }
      if (p.dead) continue;
      if (p.kind === 'missile') {
        const dx = p.tx - p.x, dy = p.ty - p.y;
        if (p.target < 0 && dx * dx + dy * dy < step * step) {
          this.groundBurst = !p.air;
          this.splash(p.tx, p.ty, Math.max(0.4, p.splash), p.dmg, p.ap, p.airBonus, p.side, p.air, p.moduleId, -1, true, p.fx, p.fxMult, p.cls);
          this.groundBurst = false;
          this.dropFire(p, p.tx, p.ty);
          p.dead = true;
          continue;
        }
      } else if (p.splash > 0 && p.kind !== 'flame' && !p.pierce && p.traveled >= p.total) {
        this.groundBurst = !p.air;
        this.splash(p.tx, p.ty, p.splash, p.dmg, p.ap, p.airBonus, p.side, p.air, p.moduleId, -1, true, p.fx, p.fxMult, p.cls);
        this.groundBurst = false;
        this.dropFire(p, p.tx, p.ty);
        p.dead = true;
        continue;
      } else if (p.kind === 'rocket' && p.progress >= 1) {
        p.dead = true; // a dud: no warhead to burst at the end of its flight
        continue;
      }
      if (p.traveled >= p.maxDist || p.x < -2 || p.y < -2 || p.x > FIELD_W + 2 || p.y > FIELD_H + 2) {
        if (p.kind === 'flame' && p.traveled >= p.maxDist) this.dropFire(p, p.x, p.y); // the gel lands where the jet ends
        p.dead = true;
      }
    }
    // compact
    let wi = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (!p.dead) { ps[wi++] = p; continue; }
      if (p.aimT >= 0) {
        const v = this.incoming[p.aimT] - p.est;
        if (p.kind === 'arc') this.ints[p.aimT].artillery?.delete(p);
        this.incoming[p.aimT] = v > 1e-9 ? v : 0;
        const w = p.mount === undefined ? null : this.ints[p.src].wpns[p.mount];
        if (w?.outbound === p) w.outbound = undefined;
      }
    }
    ps.length = wi;
    this.projectiles = ps;
  }

  /** Cluster shell landed: bomblets hop out to random points around the impact and burst there. */
  private releaseCluster(p: Proj): void {
    const cl = p.cl!;
    for (let k = 0; k < cl.count; k++) {
      const th = this.rng() * TAU, r = cl.radius * Math.sqrt(0.15 + 0.85 * this.rng());
      const tx = clamp(p.tx + Math.cos(th) * r, 0, FIELD_W), ty = clamp(p.ty + Math.sin(th) * r, 0, FIELD_H);
      const total = Math.max(0.3, Math.hypot(tx - p.tx, ty - p.ty));
      this.projs.push({
        id: this.nextProjId++, bomblet: true, side: p.side, moduleId: p.moduleId, kind: 'arc', x: p.tx, y: p.ty, z: 0, z0: 0, src: p.src, angle: th, progress: 0,
        vx: 0, vy: 0, speed: 3 + total * 1.2 + this.rng() * 1.5, dmg: cl.damage * p.fxMult, ap: p.ap, splash: cl.splash, airBonus: 1, air: false,
        target: -1, tx, ty, sx: p.tx, sy: p.ty, total, traveled: 0, maxDist: total + 2,
        ignore: -1, arcH: 0.4 + total * 0.3, dead: false, pierce: false, hits: [], fx: null, fxMult: p.fxMult, cls: p.cls, mount: p.mount,
        aimT: -1, est: 0, ff: null, cl: null, age: 0, tof: 0, v0: 0, vmax: 0, boost: 0, bow: 0, loft: 0, lofted: false,
      });
    }
  }

  /** Leave the round's burning patch (ModuleDef.fireField) at x, y. A patch from the same weapon still burning close
   *  by is topped up instead (flamers fire 10x a second: one growing pool, not hundreds of puddles). */
  private dropFire(p: Proj, x: number, y: number): void {
    const ff = p.ff;
    if (!ff || x < 0 || y < 0 || x > FIELD_W || y > FIELD_H) return;
    const dps = ff.dps * p.fxMult;
    for (const f of this.fires) {
      if (f.side !== p.side || f.moduleId !== p.moduleId) continue;
      const dx = f.x - x, dy = f.y - y;
      if (dx * dx + dy * dy > (f.r * 0.6) ** 2 || f.rad) continue;
      const fresh = f.t < ff.duration * 0.5;
      f.t = Math.max(f.t, ff.duration);
      f.dps = Math.max(f.dps, dps);
      if (fresh) this.events.push({ t: 'fireField', x: f.x, y: f.y, radius: f.r, duration: f.t, moduleId: f.moduleId });
      return;
    }
    if (this.fires.length >= MAX_FIRES) return;
    this.fires.push({ x, y, r: ff.radius, t: ff.duration, dps, side: p.side, src: p.src, moduleId: p.moduleId, pulse: 0, rad: !!ff.rad });
    this.events.push({ t: 'fireField', x, y, radius: ff.radius, duration: ff.duration, moduleId: p.moduleId, rad: ff.rad || undefined });
  }

  /** Fire fields burn down; every BURN_EVERY they (re)ignite the enemy ground units inside. */
  private updateFires(): void {
    let wi = 0;
    for (const f of this.fires) {
      f.t -= DT;
      f.pulse -= DT;
      if (f.pulse <= 0) {
        f.pulse += BURN_EVERY;
        const cnt = this.gather(f.x, f.y, f.r + MAX_RADIUS);
        for (let q = 0; q < cnt; q++) {
          const id = this.scratch[q];
          const o = this.units[id];
          // flyers and hovercraft float over burning ground (fallout still reaches them)
          if (!o.alive || o.side === f.side || ((o.flying || this.ints[id].hover) && !f.rad)) continue;
          if (this.edgeC(this.ints[id], f.x, f.y) > f.r) continue;
          if (f.rad) {
            // fallout: a pulse of damage that ignores armor (shields still soak it), fading as the zone decays
            this.dmgSrc = f.src;
            const pulse = this.damage(o, f.dps * BURN_EVERY * Math.min(1, 0.4 + f.t / 10), 1, 1, f.side, f.moduleId, o.x, o.y, null, 1, NaN, NaN, CLS_FIRE);
            if (pulse) pulse.burnTick = true;
            this.dmgSrc = -1;
          } else this.ignite(o, f.dps, FIELD_BURN, f.side, f.src, f.moduleId, f.x, f.y, true);
        }
      }
      if (f.t > 0) this.fires[wi++] = f;
    }
    this.fires.length = wi;
  }

  /** Set a unit alight (burn refreshes, the hottest fire wins; armour sheds heat, shields and hardening block it). */
  private ignite(t: SimUnit, dps: number, duration: number, side: Side, src: number, moduleId: string, x: number, y: number, ground = false, direct?: Proj): void {
    const T = this.ints[t.id];
    if (T.hardened || t.shield > 0 || t.auraShield > 0) return;
    // armour sheds some of the heat: 10 armour halves the burn
    const d = dps * (10 / (10 + t.stats.armor - T.shred));
    const dominant = t.burning <= 0 || d >= T.burnDps;
    t.burning = Math.max(t.burning, duration);
    if (!dominant && t.stats.size < 4) return;
    const dx = x - t.x, dy = y - t.y, c = Math.cos(t.angle), s = Math.sin(t.angle);
    const spot: BurnSpot = { x: dx*c + dy*s, y: dy*c - dx*s, moduleId, ground, tick: this.tick };
    if (direct?.kind === 'flame') {
      spot.src = direct.src; spot.mount = direct.mount; spot.aimHeight = direct.aimHeight;
    }
    if (dominant) {
      T.burnDps = d; T.burnSide = side; T.burnSrc = src; T.burnModule = moduleId;
      t.burnSpot = spot;
    }
    if (t.stats.size >= 4) this.burnSite(T, spot, src, duration, direct);
  }

  /** Keep the original victim-local anchor as a nozzle feeds it. A sustained
   * sweep can light a new plate while the previous one burns down. */
  private burnSite(T: Internal, spot: BurnSpot, src: number, duration: number, direct?: Proj): void {
    const t = T.u, sites = t.burnSpots ??= [];
    const until = this.tick + 1 + burnLifetime(duration);
    const merge = Math.max(.65, .19 * Math.min(t.stats.fw, t.stats.fh));
    const height = laneHeights[T.aimLayer];
    let current: BurnSite | undefined, latest: BurnSite | undefined, best = merge * merge;
    for (const site of sites) {
      if (site.moduleId !== spot.moduleId) continue;
      const dist = (site.x - spot.x) ** 2 + (site.y - spot.y) ** 2 +
        ((site.aimHeight ?? height) - (spot.aimHeight ?? height)) ** 2;
      // A parcel can spill a pool under the same victim on the same tick.
      // Do not light its feet a second time for the very same fuel.
      if (spot.ground && !site.ground && site.until >= until && (site.src === src || dist <= merge * merge)) return;
      if (site.ground !== spot.ground || site.src !== direct?.src || site.mount !== direct?.mount) continue;
      if (dist <= best) { current = site; best = dist; }
      if (direct?.kind === 'flame' && (!latest || site.tick > latest.tick)) latest = site;
    }
    // A stray parcel still feeds the same plate. Only redirect the stream
    // after the spray stays away for a full sweep interval.
    if (latest && latest !== current && this.tick - (latest.nearTick ?? latest.tick) < JET_SWEEP_TICKS) {
      latest.nearTick ??= latest.tick;
      current = latest;
    } else if (current) current.nearTick = undefined;
    if (current) {
      current.tick = this.tick;
      current.until = Math.max(current.until, until);
      if (direct) current.parcel = direct.id;
      return;
    }
    const id = T.nextBurnSite ?? 1;
    const site: BurnSite = { ...spot, id, until };
    if (direct) {
      site.src = direct.src; site.mount = direct.mount; site.parcel = direct.id;
    }
    if (sites.length === MAX_BURN_SITES) {
      // Prefer live, hotter nozzles. Ties keep their existing anchors so a
      // crowded volley cannot churn all the sockets on every simulation tick.
      const rank = (s: BurnSite) => {
        const def = MODULE_BY_ID.get(s.moduleId);
        const heat = (s.ground ? def?.fireField : def?.burn)?.dps ?? 0;
        return (s.parcel !== undefined ? 100 : 0) + heat - Math.max(0, this.tick - s.tick - JET_SWEEP_TICKS);
      };
      let replace = -1, lowest = rank(site);
      for (let i = 0; i < sites.length; i++) {
        const value = rank(sites[i]);
        if (value < lowest) { lowest = value; replace = i; }
      }
      if (replace < 0) return;
      sites[replace] = site;
    } else sites.push(site);
    T.nextBurnSite = id + 1;
  }

  /** pack link: +packPer per ally of the same design within packR cells (centre to centre), capped at packCap */
  private packBonus(I: Internal): number {
    const u = I.u, r = I.packR;
    const cnt = this.gather(u.x, u.y, r);
    let n = 0;
    for (let q = 0; q < cnt; q++) {
      const o = this.units[this.scratch[q]];
      if (o !== u && o.alive && o.side === u.side && o.design.id === u.design.id && (o.x - u.x) ** 2 + (o.y - u.y) ** 2 <= r * r) n++;
    }
    return Math.min(I.packCap, n * I.packPer);
  }

  /** proximity fuse: is an enemy aircraft within the shell's fuse radius (edge to edge)? */
  private proxBurst(p: Proj): boolean {
    const r = p.prox ?? 0;
    const cnt = this.gather(p.x, p.y, r + MAX_RADIUS);
    for (let q = 0; q < cnt; q++) {
      const o = this.units[this.scratch[q]];
      if (o.alive && o.flying && o.side !== p.side && this.edgeC(this.ints[o.id], p.x, p.y) <= r) return true;
    }
    return false;
  }

  /** Gather once per flight segment. Most shots stop at the nearest enemy,
   *  while a dart can cross several hulls in a single 50 ms step. Target
   *  selection has finished, so its buffers are free for the ordered hits.
   *  Damage and blasts may reuse scratch but never these candidates. */
  private sweepContacts(p: Proj, ox: number, oy: number): number {
    const sx = p.x - ox, sy = p.y - oy;
    const len2 = sx * sx + sy * sy;
    const cx = (ox + p.x) / 2, cy = (oy + p.y) / 2;
    const cnt = this.gather(cx, cy, Math.sqrt(len2) / 2 + MAX_RADIUS);
    const ids = this.candJ, times = this.candD;
    const stamp = p.pierce && p.hits.length ? ++this.focusStamp : -1;
    if (stamp >= 0) for (let i = 0; i < p.hits.length; i++) this.focusMark[p.hits[i]] = stamp;
    let count = 0;
    for (let q = 0; q < cnt; q++) {
      const id = this.scratch[q];
      const o = this.units[id];
      if (!o.alive || o.side === p.side || o.flying !== p.air || id === p.ignore || (stamp >= 0 && this.focusMark[id] === stamp)) continue;
      const O = this.ints[id];
      let t: number;
      if (O.elong) {
        t = this.segCapsule(ox, oy, sx, sy, O);
        if (t < 0) continue;
      } else {
        t = len2 > 0 ? clamp(((o.x - ox) * sx + (o.y - oy) * sy) / len2, 0, 1) : 0;
        const qx = ox + sx * t - o.x, qy = oy + sy * t - o.y;
        if (qx * qx + qy * qy > O.radius * O.radius) continue;
      }
      if (!p.pierce) {
        if (!count || t < times[0] || (t === times[0] && id < ids[0])) {
          ids[0] = id; times[0] = t; count = 1;
        }
        continue;
      }
      // Typically one or two contacts. Resolve ties by id so neither
      // damage nor evasion rolls depend on spatial hash traversal order.
      let j = count++;
      while (j > 0 && (t < times[j-1] || (t === times[j-1] && id < ids[j-1]))) {
        times[j] = times[j-1]; ids[j] = ids[j-1]; j--;
      }
      ids[j] = id; times[j] = t;
    }
    return count;
  }

  /** Does the segment (ox, oy) + (sx, sy) * t, t in [0, 1], touch O's capsule? Returns t of its closest approach, or -1. */
  private segCapsule(ox: number, oy: number, sx: number, sy: number, O: Internal, pad = 0): number {
    const o = O.u;
    const ar = O.capAcross ? o.angle + Math.PI / 2 : o.angle;
    const vx = Math.cos(ar) * O.capS, vy = Math.sin(ar) * O.capS;
    // closest points of P(t) = A + d1 t and Q(s) = B + d2 s, t, s in [0, 1] (core segment B = centre - v, d2 = 2v)
    const d1x = sx, d1y = sy, d2x = 2 * vx, d2y = 2 * vy;
    const rx = ox - (o.x - vx), ry = oy - (o.y - vy);
    const a = d1x * d1x + d1y * d1y, e = d2x * d2x + d2y * d2y, f = d2x * rx + d2y * ry;
    let t = 0, s = 0;
    if (a <= 1e-12) s = e > 1e-12 ? clamp(f / e, 0, 1) : 0;
    else {
      const c = d1x * rx + d1y * ry;
      if (e <= 1e-12) t = clamp(-c / a, 0, 1);
      else {
        const b = d1x * d2x + d1y * d2y, den = a * e - b * b;
        t = den > 1e-12 ? clamp((b * f - c * e) / den, 0, 1) : 0;
        s = (b * t + f) / e;
        if (s < 0) { s = 0; t = clamp(-c / a, 0, 1); }
        else if (s > 1) { s = 1; t = clamp((b - c) / a, 0, 1); }
      }
    }
    const qx = rx + d1x * t - d2x * s, qy = ry + d1y * t - d2y * s;
    const r = O.capR + pad;
    return qx * qx + qy * qy <= r * r ? t : -1;
  }

  // ---------------------------------------------------------------- movement

  /** Movement uses a hidden enemy's last detected pose, never its current position. */
  private movementGoal(I: Internal, id: number): SimUnit | null {
    const target = id >= 0 ? this.units[id] : null;
    if (!target?.alive) return null;
    if (target.side === I.u.side || target.id === this.cores[target.side] || this.visible(I.u, target)) return target;
    if (id !== I.goal) return null;
    return { ...target, x: I.goalX, y: I.goalY, angle: I.goalA };
  }

  private followRoom(I: Internal, lead: Internal): number {
    if (I.u.flying !== lead.u.flying) return 0;
    const gap = lead.isStatic || lead.stance === 'holdPos' ? 0 : LANE_GAP * (I.meleeOnly || lead.meleeOnly ? 0.38 : 1);
    return I.bound + lead.bound + gap + 0.1;
  }

  /** Match the leader's velocity throughout the slot, adding only the speed
   *  needed to close the remaining error. A parked leader thus gives a smooth
   *  arrival, while a moving one never trips a stop/restart threshold. */
  private follow(I: Internal, lead: Internal, ox: number, oy: number, slack: number): void {
    const u = I.u;
    const dx = clamp(lead.px + ox, I.radius, FIELD_W - I.radius) - u.x;
    const dy = clamp(lead.py + oy, I.radius, FIELD_H - I.radius) - u.y;
    const d = Math.hypot(dx, dy);
    let correction = d > slack ? 2.5 * (d - slack) / d : 0;
    if (correction && !u.flying && !I.omni && !lead.u.flying) {
      // Only trim the march for small station errors. Pulling harder
      // than the leader's pace can spin the requested velocity through
      // zero and put a whole rank into reverse as the column sets off.
      const pace = Math.hypot(lead.paceX, lead.paceY);
      const error = d - slack;
      const catchUp = error < 1 ? 1.25 * error * error : 2.5 * (error - .5);
      correction = Math.min(correction, (.68 * pace + .14 + catchUp) / d);
    }
    const vx = lead.paceX + dx * correction, vy = lead.paceY + dy * correction;
    const speed = Math.hypot(vx, vy);
    if (speed < 0.05) { this.faceTarget(I); return; }
    this.steer(I, u.x + vx, u.y + vy, 0, lead.u.id, speed, d - slack);
  }

  /** The gearbox, weapon clearance and parked aim all turn the same hull.
   * Coast through a stop before changing direction. A target passing dead
   * astern mustn't restart a half-turn on the opposite side. */
  private steerHull(I: Internal, head: number, top = I.turn * DT): void {
    const u = I.u;
    if (u.flying) { u.angle = head; return; } // rotorMove applies the bank once
    let delta = angDiff(u.angle, head);
    const step = I.lastSteer < this.tick - 1 ? 0 : clamp(I.turnStep, -top, top);
    if (Math.abs(delta) > Math.PI - .35 && step * delta < 0) delta += Math.sign(step) * TAU;
    I.lastSteer = this.tick;
    I.turnStep = slewStep(delta, step, top, Math.min(.08, top * .45));
    u.angle += I.turnStep;
  }

  /** Turrets normally aim independently. If terrain on the vehicle itself
   * masks a station, bring the nearest open sector to bear. Fixed posts
   * may pivot but never break their hold order to gain barrel clearance. */
  private openLane(I:Internal) {
    const u=I.u;
    let best=-1, dps=0;
    for(let i=0;i<I.wpns.length;i++) {
      const w=I.wpns[i];
      if (!w || w.heal || u.mounts[i].target<0 || w.dps<=dps) continue;
      dps=w.dps; best=i;
    }
    if (best < 0) { I.cleared = undefined; return false; }
    if (I.cleared && (best !== I.cleared.mount || u.mounts[best].target !== I.cleared.target))
      I.cleared = undefined;
    const w=I.wpns[best]!;
    if(!w.masked) return false;
    const t=this.units[u.mounts[best].target];
    if(!t.alive)return false;
    const dx=t.x-u.x,dy=t.y-u.y;
    const direction=Math.atan2(dy,dx), distance=Math.hypot(dx,dy);
    if(w.melee){
      I.avoidBias = 0;
      this.steerHull(I, w.laneBearing ?? direction, spinRate(I) * DT);
      return true;
    }
    if (!u.flying) {
      const lock = I.cleared ??= {mount:best, target:t.id, tick:this.tick};
      lock.tick = this.tick;
    }
    const aim=w.laneBearing??direction;
    if (w.sweep) {
      // A legged battery can walk through the pivot. When every angle
      // hits its own deck, use the part of the stride that opens range.
      // Step forward off a rear contact, then back away as the nose
      // comes round. Leave an obstructed path to the normal driver.
      if (u.design.mobility==='titanlegs' && I.stance!=='holdPos' && !t.flying && w.lanes &&
          clearBearing(w.lanes,this.firingLayer(u,t),aim-u.angle,w.laneRange??distance)===undefined) {
        this.steerHull(I,aim,spinRate(I)*DT);
        const c=Math.cos(u.angle), s=Math.sin(u.angle);
        const away=-Math.cos(u.angle-direction), sign=Math.sign(away);
        if (Math.abs(away)>.05 && !this.avoid(I,sign*c,sign*s,t.id,Infinity)) {
          const step=away*I.speed*(away<0 ? I.reverse : 1)*(1-u.slow)*DT;
          u.x+=c*step;
          u.y+=s*step;
        }
        return true;
      }
      const range=(w.laneRange??distance)/(u.stats.size>=4 ? .86 : 1);
      const bearing=raceBearing(w.sweep,range*Math.cos(aim),range*Math.sin(aim),u.angle);
      if (bearing<w.sweep[0] || bearing>w.sweep[1]) {
        // Follow the led point. Once facing it a nose gun might still
        // overhang the contact. In that case restore the standoff first.
        if (Math.abs(angDiff(u.angle,aim))>.01 || I.stance==='holdPos')
          this.steerHull(I,aim,spinRate(I)*DT);
        else this.restoreStandoff(I,t,direction);
        return true;
      }
    }
    if(!w.lanes)return false;
    // A direction that already clears the flat lane but fails the upper
    // stop needs more separation, not another turn toward the same lane.
    const layer=this.firingLayer(u,t);
    const high=w.up && t.flying && laneOpen(w.lanes,layer,aim-u.angle,w.laneRange??distance);
    const inside=w.orbit && insideOrbit(w.orbit,dx,dy,u.angle);
    const lane=high || inside ? undefined : clearBearing(w.lanes,layer,aim-u.angle,w.laneRange??distance);
    // A spider can walk out from under the stop while turning to face
    // the threat. Axle drives need to line up before reversing.
    if(lane!==undefined || I.stance==='holdPos' || (!I.omni && Math.abs(angDiff(u.angle,direction))>.48)) {
      this.steerHull(I,lane===undefined?direction:aim-lane,spinRate(I)*DT);
    } else this.restoreStandoff(I,t,direction);
    return true;
  }

  private restoreStandoff(I: Internal, t: SimUnit, direction: number): void {
    const u = I.u, c = Math.cos(direction), s = Math.sin(direction);
    if (I.airRole === 'gunship' && I.bank) {
      // The old hover point is inside the elevation stop. Move the
      // station with the ship so it won't slide back below the target.
      const b = I.bank;
      b.stationX = clamp(u.x - c*.22, I.radius, FIELD_W-I.radius);
      b.stationY = clamp(u.y - s*.22, I.radius, FIELD_H-I.radius);
      b.stationTarget = t.id;
      b.stationSince = b.stationTick = this.tick;
      b.stationHeading = direction;
    }
    this.steer(I,u.x-c,u.y-s,0,t.id);
  }

  /** Evaluate the next steering order against the same led point and
   * height as fire control. Predicting a blockage may change the drive
   * heading, never the gun's permission to fire. */
  private keepClear(I: Internal, head: number): number {
    const hold = I.cleared;
    if (!hold || hold.tick === this.tick || I.retreating) return head;
    if (!I.omni && I.backingFrom < 0 && this.tick - hold.tick > .6 / DT) {
      I.cleared = undefined;
      return head;
    }
    const u = I.u, m = u.mounts[hold.mount], w = I.wpns[hold.mount]!;
    const t = this.units[hold.target];
    const aim = w.laneBearing, range = w.laneRange;
    if (!t.alive || m.target !== hold.target || w.masked || aim == null || range == null) return head;
    const next = turnToward(u.angle,head,I.turn*DT);
    if (w.sweep) {
      const d = range / (u.stats.size >= 4 ? .86 : 1);
      const az = raceBearing(w.sweep,d*Math.cos(aim),d*Math.sin(aim),next);
      if (az < w.sweep[0] || az > w.sweep[1]) return u.angle;
    }
    if (!w.lanes) return head;
    const layer = this.firingLayer(u,t,m.aimHeight);
    // A reversing axle translates along the hull, so bias the steering
    // a few degrees into the open sector. A spider can slide independently.
    const side = I.omni ? 0 : Math.sign(angDiff(u.angle,next));
    // Do not probe past the final heading. With a narrow nose slot
    // that overshoot kept sending the hull back to the opposite stop.
    const margin = side * Math.min(.028,Math.abs(angDiff(next,head)));
    if (laneOpen(w.lanes,layer,aim-next-margin,range)) return head;
    const lane = clearBearing(w.lanes,layer,aim-u.angle,range);
    if (lane === undefined) return u.angle;
    const inset = lane + side*.063;
    return aim - (laneOpen(w.lanes,layer,inset,range) ? inset : lane);
  }

  private move(I: Internal): void {
    const u = I.u;
    if (I.isStatic) return;
    if (I.kbx !== 0 || I.kby !== 0) {
      const kx = I.kbx * KNOCK_RATE, ky = I.kby * KNOCK_RATE;
      u.x += kx; u.y += ky;
      I.kbx -= kx; I.kby -= ky;
      if (Math.abs(I.kbx) < 0.01 && Math.abs(I.kby) < 0.01) { I.kbx = 0; I.kby = 0; }
    }
    // Record the powered part only. Feeding the shove or the subsequent
    // separation into next tick's thrust would apply it repeatedly.
    const x=u.x,y=u.y;
    this.advanceDrive(I);
    I.lvx=(u.x-x)/DT;
    I.lvy=(u.y-y)/DT;
  }

  private advanceDrive(I:Internal):void {
    const u=I.u;
    if (u.stun > 0 && I.leapT < 0 && !I.strafe) {
      I.trackSpeed = 0;
      return;
    }
    if (I.leapT >= 0) {
      I.leapT = Math.min(1, I.leapT + DT / LEAP_TIME);
      const k = I.leapT;
      u.x = I.lx0 + (I.lx1 - I.lx0) * k;
      u.y = I.ly0 + (I.ly1 - I.ly0) * k;
      u.leap = Math.sin(Math.PI * k);
      if (k >= 1) { I.leapT = -1; u.leap = 0; }
      return;
    }
    // Movement precedence: delay gates everything at the start; then
    //   holdPos > retreat (while active) > charge > escort > kite > flank > advance.
    if (this.tick < I.delayTicks) {
      if (I.strafe) this.strafeMove(I, null, true); // a jet waiting out its start delay circles over its spot
      return;
    }
    if (u.flying) return I.strafe ? this.drive(I) : this.rotorMove(I);
    // Apply every order through the same transmission, including a
    // request to stop. Keep the independent pivot. The starting position
    // here already includes any external impulse.
    const x = u.x, y = u.y;
    if (I.toolTravel) I.toolRoom = Infinity;
    this.drive(I);
    const dx = u.x - x, dy = u.y - y;
    if(I.leapT>=0)return;
    if (I.lastSteer === this.tick - 1 && I.turnStep) {
      // The waypoint disappeared or the guns took over. Brake any
      // remaining yaw instead of freezing a turn at full lock.
      I.avoidBias = 0;
      this.steerHull(I, u.angle);
    }
    if(I.hover){
      // steer already integrates thrust. On a stop request keep the
      // same drag until the hull settles, even if there is no waypoint.
      if(!dx && !dy && I.lvx*I.lvx+I.lvy*I.lvy>.04**2){
        u.x+=I.lvx*DT*(1-HOVER_GRIP*DT);
        u.y+=I.lvy*DT*(1-HOVER_GRIP*DT);
      }
      return;
    }
    if(I.omni){
      // A spider can translate across its heading. Don't project a
      // sideways stride onto the nose of a turning body.
      const ax=dx/DT-I.lvx,ay=dy/DT-I.lvy;
      const rate=I.speed*DT/(I.lvx*ax+I.lvy*ay<0 ? I.braking : I.runUp);
      if(ax*ax+ay*ay>rate*rate){
        const k=rate/Math.hypot(ax,ay);
        u.x=x+(I.lvx+k*ax)*DT;
        u.y=y+(I.lvy+k*ay)*DT;
      }
      return;
    }
    if (!dx && !dy && !I.trackSpeed) return;
    const c = Math.cos(u.angle), s = Math.sin(u.angle);
    const request = (dx*c + dy*s) / DT;
    const v = I.trackSpeed;
    const gear = v * request < 0 ? 0 : request;
    const brake = Math.abs(gear) < Math.abs(v);
    const rate = I.speed * DT / (brake ? I.braking : I.runUp);
    const delta = gear - v;
    I.trackSpeed = Math.abs(delta) <= rate ? gear : v + Math.sign(delta) * rate;
    // A mechanical stop on the ram limits the last stroke. Carrying
    // unused sprint speed into the planted tool clips the vehicle inside
    // the target and makes separation kick it backwards on the next tick.
    if (I.toolTravel && I.trackSpeed * DT > I.toolRoom) I.trackSpeed = I.toolRoom / DT;
    if (I.trackSpeed !== request) {
      u.x = x + c * I.trackSpeed * DT;
      u.y = y + s * I.trackSpeed * DT;
    }
  }

  /** Bank into the turn and start rolling out before reaching the
   * requested heading. Commit to one side when crossing dead astern. */
  private flightTurn(I:Internal,from:number,want:number) {
    const b=I.bank!, top=I.turn*DT;
    let delta=angDiff(from,want);
    if(Math.abs(delta)>Math.PI-.38 && b.step*delta<0)delta+=Math.sign(b.step)*TAU;
    const ramp=(b.jet ? .18 : .12)+.035*I.u.stats.size;
    b.step=slewStep(delta,b.step,top,top*DT/ramp);
    return from+b.step;
  }

  /** A rotorcraft can point at the threat while it backs away or moves
   * sideways. Use one thrust budget for both axes, including the last
   * few metres of a follow order and braking on target acquisition. */
  private rotorMove(I:Internal) {
    const u=I.u, x=u.x,y=u.y,heading=u.angle;
    this.drive(I);
    u.angle=this.flightTurn(I,heading,u.angle);
    const dx=(u.x-x)/DT-I.lvx, dy=(u.y-y)/DT-I.lvy;
    const braking=dx*I.lvx+dy*I.lvy<0;
    const ramp=(braking ? .18 : .24)+.16*u.stats.size;
    const delta=Math.hypot(dx,dy), step=I.speed*DT/ramp;
    if(delta>step){
      u.x=x+(I.lvx+dx*step/delta)*DT;
      u.y=y+(I.lvy+dy*step/delta)*DT;
    }
  }

  /** Slide off the approach line to a firing position. Commit to the
   * point through short interruptions and target swaps within a group.
   * The airframe settles there until a genuine new approach is needed. */
  private hoverStation(I:Internal,canSlide:boolean) {
    const u=I.u, b=I.bank!, t=this.myTarget(I);
    if(!t)return;
    const dx=t.x-u.x,dy=t.y-u.y,d=Math.hypot(dx,dy);
    if(d<.1)return;
    u.angle=Math.atan2(dy,dx);
    if(!canSlide || u.design.mobility!=='rotor')return;
    // Keep the station through quick handoffs along the same rank. A
    // distinct contact on the other flank warrants moving the firing
    // line too. Bank toward it, with time to finish the last manoeuvre.
    const change=angDiff(b.stationHeading,u.angle);
    const across=b.stationTarget>=0 && b.stationTarget!==t.id && Math.abs(change)>.62 &&
      this.tick-b.stationSince>=(this.units[b.stationTarget]?.alive ? 30 : 12);
    if(this.tick-b.stationTick>10 || across){
      const c=dx/d,s=dy/d;
      const offset=Math.min(d*.22,u.stats.size===1 ? .8 : 2.7);
      // The outer file opens outward. A single ship continues the
      // lateral component it already had on the approach, if any.
      const slip=I.lvy*c-I.lvx*s;
      let side=across ? Math.sign(change) : Math.abs(I.offx)>.35 ? Math.sign(I.offx)*(u.side===0 ? 1 : -1) :
        Math.abs(slip)>.2 ? Math.sign(slip) : I.loopDir;
      const r=I.radius+.3;
      if(u.x-s*offset*side<r || u.x-s*offset*side>FIELD_W-r ||
         u.y+c*offset*side<r || u.y+c*offset*side>FIELD_H-r)side=-side;
      const advance=offset*offset/(2*d)+.15;
      b.stationX=clamp(u.x+c*advance-s*offset*side,r,FIELD_W-r);
      b.stationY=clamp(u.y+s*advance+c*offset*side,r,FIELD_H-r);
      b.stationHeading=u.angle;
      b.stationTarget=t.id;
      b.stationSince=this.tick;
    }
    b.stationTick=this.tick;
    const ex=b.stationX-u.x,ey=b.stationY-u.y,left=Math.hypot(ex,ey);
    if(left<.03)return;
    const pace=I.speed*(1-u.slow)*(u.stats.size===1 ? .26 : .42);
    const k=DT*Math.min(1.75,pace/left);
    u.x+=ex*k;u.y+=ey*k;
  }

  /** Conservative hull damage from one direct hit. Use actual launch
   * damage once a round is away. No splash or unlaunched salvo credit. */
  private shotLoss(I: Internal, w: Wpn, t: SimUnit, p?: Proj): number {
    const def = w.def, kind = def.projectile ?? 'bullet', T = this.ints[t.id];
    const raw = p?.dmg ?? (def.damage ?? 0)*I.dmgMult*Math.min(1,def.falloff ?? 1)*(I.u.cloaked ? 1-I.cloakDmg : 1);
    if ((raw < t.hp && p?.kind !== 'missile') || w.salvo || (def.pellets ?? 1) > 1 || kind === 'arc' || kind === 'flame' ||
        T.evasive || T.jammed || (kind === 'bullet' ? T.dodgeB : T.dodge) > 0) return 0;
    const hull = raw - (t.shield+t.auraShield)/(def.shieldMult ?? 1);
    if (hull <= 0 || (this.interceptable(kind,def.id) && this.pdCovers(t))) return 0;
    return hullLoss(T,hull,def.ap ?? 0,w.cls);
  }

  /** An optional reload must fit in the drive to the next easy shot.
   * Compare time on the road to the gun's own reload clock. */
  private keepRound(I: Internal, w: Wpn, refill: number): boolean {
    const u = I.u, t = this.units[I.goal];
    if (!u.moving || u.flying || I.stance !== 'advance' || I.escortBlock >= 0 || I.retreating ||
        !t?.alive || t.flying || t.side === u.side || w.heal || w.melee || !w.hitG ||
        !this.visible(u,t) || this.shotLoss(I,w,t)<t.hp) return false;
    const T = this.ints[t.id], dx = t.x-u.x, dy = t.y-u.y;
    const gap = this.edgeC(T,u.x,u.y)-reach(w,w.range);
    const closing = (dx*(I.lvx-T.paceX)+dy*(I.lvy-T.paceY))/Math.max(.01,Math.hypot(dx,dy));
    return gap <= 0 || gap*(1-u.slow)*(I.fireRate+I.rateAura) < closing*refill;
  }

  /** Seconds to an isolated, credible finishing hit. Only trust an
   * actual round or a ready gun in the last part of acquisition.
   * This prediction neither reserves damage nor changes a gun lock. */
  private finishingTime(I: Internal, t: SimUnit): number {
    const u = I.u;
    if (u.disarm > 0) return Infinity;
    let earliest = Infinity, guided = 0, lastArrival = 0;
    for (let i = 0; i < I.wpns.length; i++) {
      const w = I.wpns[i], m = u.mounts[i];
      if (!w || w.heal || !w.hitG || w.melee) continue;
      if (m.target >= 0 && m.target !== t.id && this.units[m.target].alive) return Infinity;
      const def = w.def, kind = def.projectile ?? 'bullet';
      if (w.masked) continue;

      const p = w.outbound?.aimT === t.id ? w.outbound : undefined;
      let eta: number;
      if (p) {
        if (p.dead || p.ignore === t.id || p.progress >= 1 || (p.kind === 'missile' && p.target !== t.id)) continue;
        eta = p.kind === 'missile' ? Math.max(DT, p.total/(def.projectileSpeed ?? 15) - p.age)
          : p.kind === 'rocket' ? p.tof-p.age : (p.total-p.traveled)/p.speed;
      } else {
        if ((m.target !== t.id && w.preaim !== t.id) || m.reloading || m.cooldown > .2 ||
            w.lastFire >= this.tick-1 || this.inRange(u,w,t,1) < 0) continue;
        const dx = t.x-this.mpx, dy = t.y-this.mpy;
        const turn = Math.abs(angDiff(m.angle,Math.atan2(dy,dx)));
        if (turn > AIM_TOLERANCE + w.traverse*.12) continue;
        const wait = Math.max(0,this.nextShot(I,m),m.target < 0 ? w.retarget : 0);
        const instant = kind === 'beam' || kind === 'rail' || kind === 'lightning';
        eta = wait + (instant ? 0 : Math.hypot(dx,dy)/(def.projectileSpeed ?? 15));
      }
      if (eta > 1.6 || eta >= earliest) continue;
      const loss = this.shotLoss(I,w,t,p);
      if (loss >= t.hp) earliest = eta;
      else if (p?.kind === 'missile' && loss > 0) {
        // Two independent guided launchers can finish a scout together.
        // Count each live lock once, at most its booked damage, and wait
        // for the slower missile. Recompute if one is intercepted.
        guided += Math.min(p.est,loss);
        lastArrival = Math.max(lastArrival,eta);
        if (guided >= t.hp) earliest = Math.min(earliest,lastArrival);
      }
    }
    return earliest;
  }

  /** Keep momentum only when the next visible engagement is farther
   * down the current lane. Leave space to brake if the shot misses or a
   * second vehicle is approaching. A parked unit never restarts here. */
  private carryAdvance(I: Internal, t: SimUnit, room: number): boolean {
    const u = I.u;
    if (!u.moving || u.flying || I.stance !== 'advance' || I.escortBlock >= 0 || I.meleeOnly ||
        !I.hasWeapon || t.side === u.side || t.flying || !this.visible(u,t)) return false;
    const speed = Math.hypot(I.lvx,I.lvy);
    if (speed < I.speed*.15) return false;
    const eta = t.alive ? this.finishingTime(I,t) : 0;
    if (!Number.isFinite(eta)) return false;

    const vx = I.lvx/speed, vy = I.lvy/speed;
    const T = this.ints[t.id], dx = T.px-u.x, dy = T.py-u.y;
    const d = Math.hypot(dx,dy);
    if (dx*vx+dy*vy < d*.5 || d < .01) return false;
    const stop = eta + .5*I.braking + DT;
    const closing = Math.max(0,-(dx*T.paceX+dy*T.paceY)/d);
    let incoming = closing*eta;
    // A fast scout can already be braking by the time our shell leaves.
    // Wait for a measured drop from its smoothed speed, then reserve
    // its stopping distance and one extra step. A charge keeps full lead.
    if (closing>0 && !T.hover && T.leapT<0 && T.speed>0) {
      const now = Math.max(0,-(dx*T.vx+dy*T.vy)/d);
      if (closing-now > .55*T.speed*DT/T.braking)
        incoming = now*Math.min(eta,.5*(T.braking*now/T.speed+DT));
    }
    let pace = Math.min(speed,(room-incoming)/stop);
    if (pace < .15*I.speed) return false;

    // Read start-of-tick positions and pace so earlier movers in the
    // movement loop cannot get an extra head start in the forecast.
    const foes = this.liveIdx[t.side], count = this.liveN[t.side];
    const horizon = Math.max(.65,eta) + I.braking;
    let next = Infinity, ahead = false;
    for (let k = 0; k < count; k++) {
      const j = foes[k], other = this.units[j];
      if (j === t.id || !other.alive || (other.flying ? !I.canHitA : !I.canHitG) || !this.visible(u,other)) continue;
      const O = this.ints[j], x = O.px-u.x, y = O.py-u.y;
      const dist = Math.hypot(x,y);
      const inbound = Math.max(0,-(x*O.paceX+y*O.paceY)/Math.max(.01,dist));
      const clearance = dist-O.bound-I.maxRange-inbound*horizon;
      if (clearance <= .35) return false;
      pace = Math.min(pace,clearance/horizon);
      if (dist < next) {
        next = dist;
        ahead = x*vx+y*vy > dist*.55;
      }
    }
    if (!ahead || pace < .15*I.speed) return false;
    I.throughTick = this.tick;
    this.steer(I,u.x+vx*d,u.y+vy*d,0,t.id,pace);
    return true;
  }

  /** After rolling through a kill, meet the next contact as the gun
   * comes back up. Any ready gun, new order or lost sight takes priority. */
  private approachPace(I: Internal, t: SimUnit): number {
    const u=I.u;
    if (I.throughTick < 0 || !u.moving || u.flying || t.flying || u.side===t.side ||
        I.stance!=='advance' || I.retreating || I.escortBlock>=0 || t!==this.units[t.id]) return Infinity;
    const T=this.ints[t.id];
    let pace=0;
    for (let i=0;i<I.wpns.length;i++) {
      const w=I.wpns[i], m=u.mounts[i];
      if (!w || w.heal || !w.hitG) continue;
      if (w.melee || w.lastFire>I.throughTick || w.lastContact<0 || this.units[w.lastContact].alive ||
          m.cooldown<=0 || w.burstLeft || (m.target>=0 && m.target!==t.id)) return Infinity;
      const wait=m.cooldown/Math.max(.1,(1-u.slow)*(I.fireRate+I.rateAura));
      // Aim just inside the range edge to allow a scan and a little
      // turret travel. A receding contact calls for a faster approach.
      const gap=this.edgeC(T,u.x,u.y)-reach(w,w.range)+Math.min(.075*w.range,RETARGET_EVERY*I.speed);
      const dx=T.px-u.x, dy=T.py-u.y;
      const radial=(dx*T.paceX+dy*T.paceY)/Math.max(.01,Math.hypot(dx,dy));
      pace=Math.max(pace,.25*I.speed,radial+gap/Math.max(DT,wait));
    }
    return pace || Infinity;
  }

  private drive(I: Internal): void {
    const backing = I.backingFrom;
    I.backingFrom = -1;
    const u = I.u;
    if (!I.strafe && !I.retreating && this.openLane(I)) return;
    let goal = this.movementGoal(I, I.goal);
    const goalEdge = (x: number, y: number): number => goal ? this.edgeC(this.ints[goal.id], x, y, goal) : Infinity;
    if (I.stance === 'holdPos') {
      // hold the spot, unless something keeps shooting us from out of reach: then go after it (sitting still while
      // being picked apart helps nobody), and hold again wherever the guns can answer
      const a = this.blockAtk[I.block];
      const att = a >= 0 && this.tick - this.blockAtkT[I.block] <= HOLD_BREAK_HIT ? this.movementGoal(I, a) : null;
      if (!att || !att.alive || I.idleT < HOLD_BREAK_IDLE || !I.hasWeapon || (att.flying ? !I.canHitA : !I.canHitG)) {
        // a jet can't stop in mid-air (it used to hang motionless over its deploy spot): it circles over its post
        if (I.strafe) this.strafeMove(I, null, true);
        else this.faceTarget(I);
        return;
      }
      goal = att;
    }
    if (I.strafe) { this.strafeMove(I, goal); return; }
    // hovering bombers (rotor / grav lift) with empty bays fly back over their own lines and wait there to rearm
    if (this.needsResupply(I)) {
      if (!this.overHome(u)) this.steer(I, u.x, u.side === 0 ? FIELD_H - DEPLOY_D * 0.5 : DEPLOY_D * 0.5, 0.5, -1);
      return;
    }

    if (I.retreatOn) {
      const r = u.hp / u.maxHp;
      if (!I.retreating && r < RETREAT_BELOW) I.retreating = true;
      else if (I.retreating && r > RETREAT_ABOVE) I.retreating = false;
      if (I.retreating) { this.retreatMove(I); return; }
    }
    const charge = I.stance === 'charge';
    let escorting = false;
    if (I.escortBlock >= 0 && I.escUnit >= 0 && !charge) {
      const E = this.units[I.escUnit];
      if (E.alive) {
        const lead = this.ints[E.id];
        const dE = Math.hypot(lead.px - u.x, lead.py - u.y);
        const thr = this.movementGoal(I, I.escThreat);
        const mine = this.myTarget(I);
        // Preserve the deployed screen. Limit the squad centre, not every
        // individual file: projecting a whole rank onto the same circle
        // commanded outer escorts to drive through their neighbours.
        const screen = I.hold && !u.flying && !E.flying && lead.stance !== 'holdPos' && !lead.isStatic;
        let sx = 0, sy = 0;
        if (screen) {
          const cx = I.postX - I.offx - lead.postX, cy = I.postY - I.offy - lead.postY;
          const scale = ESCORT_LEASH / Math.max(ESCORT_LEASH, Math.hypot(cx, cy));
          sx = cx * scale + I.offx;
          sy = cy * scale + I.offy;
          const room = this.followRoom(I, lead);
          if (sx*sx + sy*sy < room*room) sy = (Math.sign(sy) || -forwardY(u.side)) * Math.sqrt(room*room - sx*sx);
        }
        // A wing already on station may answer a threat. Its intercept
        // still leads *inward* to the normal leash, never further afield.
        const recent = this.tick - I.lastIntercept <= ESCORT_GRACE;
        const leash = Math.max(ESCORT_LEASH, Math.hypot(sx,sy) + .8) + (recent ? 1.25 : 0);
        if (this.outrun(I, E, dE)) {
          // the charge is faster and has left us far behind (a jet, a gunship over the enemy lines): chasing it across
          // the map helps no one, so fight our own fight until it comes back within reach
        } else if (thr && dE <= leash) { goal = thr; escorting = true; }
        else if (mine && dE <= leash) { goal = mine; escorting = true; } // shot at / in reach of something: answer it, don't turn our back on it
        else {
          if (recent && dE <= leash) {
            // Coast to the last station across a short gap between
            // contacts. This is a point on our screen, not a target.
            const r = ESCORT_LEASH - .4;
            this.follow(I, lead, Math.cos(I.interceptAngle)*r, Math.sin(I.interceptAngle)*r, .12);
          } else if (screen) {
            this.follow(I, lead, sx, sy, .42);
          } else {
            const near = ESCORT_NEAR + (E.flying && !u.flying ? 0.6 : 0);
            this.follow(I, lead, 0, 0, Math.max(near, this.followRoom(I, lead)));
          }
          return;
        }
      }
    }
    const kiteOn = I.kite && !charge && !escorting;

    // Engaged = every weapon that could hit our goal is holding a target, i.e. the whole armament is in range.
    // Until then keep closing (so a long-range gun alone doesn't park a brawler out of reach of its main guns);
    // after that, stop unless the driver can carry speed through a finishing shot.
    let engagedDps = 0, relevantDps = 0, relevantR = 0, relevantMelee = false;
    // A rotor can slow to a hover over the mark. Keep closing until
    // the rack itself arrives, even while defensive guns are engaged.
    if(I.airRole==='bomber' && goal && !goal.flying && this.nextBay(I)){
      const T=this.ints[goal.id],t=goal===T.u ? Math.min(1.8,Math.hypot(goal.x-u.x,goal.y-u.y)/Math.max(.1,I.speed)) : 0;
      this.steer(I,goal.x+T.lvx*t,goal.y+T.lvy*t,0,goal.id);
      return;
    }
    for (let mi = 0; mi < I.wpns.length; mi++) {
      const w = I.wpns[mi];
      if (!w || w.heal > 0) continue;
      const tg = u.mounts[mi].target;
      if (!goal || this.canHit(w, goal)) { relevantDps += w.dps; relevantR = Math.max(relevantR, w.range); if (w.melee) relevantMelee = true; }
      // only guns that could hit the goal count (a flak gun on a passing jet must not park a cannon out of range)
      if (tg >= 0 && (!goal || this.canHit(w, goal))) engagedDps += w.dps;
    }
    const engaged = engagedDps > 0 && engagedDps >= ENGAGE_SHARE * relevantDps;

    let gx = u.x, gy = u.y, wantMove = false, stopDist = 0, reverse = false;
    const fwd = forwardY(u.side);
    if (goal) {
      const dx = goal.x - u.x, dy = goal.y - u.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      // kiting: how far the kite gun's muzzle reaches into its own range of the goal (1 = right at the edge).
      // [mount origins] measured from the kite mount as it sits with the hull facing the goal (the pose the unit
      // advances and parks in), so it doesn't depend on which way the hull happens to point right now. Only our own
      // weapon's range counts: an enemy that outranges us is closed on until we can shoot it, never run from.
      const plan = kiteOn && !I.meleeOnly ? (goal.flying ? I.kiteAir : I.kiteGround) : undefined;
      const kiteMi = plan?.mount ?? -1;
      let kiteR = Infinity, backUntil = 0;
      if (plan) {
        const w = I.wpns[kiteMi]!, c = dx / Math.max(d, 1e-6), s = dy / Math.max(d, 1e-6);
        // Avoid starting and stopping every other tick as a squad presses
        // forward. Finish a short withdrawal inside the existing band.
        backUntil = plan.inner;
        if (backing === goal.id)
          backUntil += Math.min(.07, ((I.kiteBand?.[1] ?? .9) - plan.inner) * .5);
        kiteR = goalEdge(u.x + c * w.ox - s * w.oy, u.y + s * w.ox + c * w.oy) / w.range;
      }
      if (I.blocker) {
        // wall: march into the nearest enemy and body-block it (straight-ish advance while far)
        const lw = clamp(1 - (d - 4) / 8, 0.3, 1);
        gx = u.x + dx * lw;
        gy = u.y + dy;
        stopDist = 0;
        if (this.gap(I, this.ints[goal.id], goal) <= 0.15) return;
      } else if (!I.hasWeapon) {
        // Unarmed support follows the same moving station as an explicit escort.
        const ally = this.ints[goal.id];
        this.follow(I, ally, 0, -fwd * Math.max(1.6 + ally.radius, this.followRoom(I, ally)), 0.6);
        return;
      } else if (plan && kiteR < backUntil) {
        I.backingFrom = goal.id;
        // kiting: an enemy crossed the inner edge of the engagement band, back away (every unit fires on the move: no pause to shoot)
        gx = clamp(u.x - (dx / Math.max(d, 1e-6)) * 3, I.radius, FIELD_W - I.radius);
        gy = clamp(u.y - (dy / Math.max(d, 1e-6)) * 3, I.radius, FIELD_H - I.radius);
        // Keep the nose toward the threat when the gun cannot shoot
        // over the rear deck. Turning away would fight openLane.
        const gun=I.wpns[plan.mount]!, lanes=gun.lanes;
        if ((I.pivot || I.arc) && lanes) {
          const layer=this.firingLayer(u,goal), range=d*(u.stats.size>=4?.86:1);
          reverse=!!gun.sweep || (!laneOpen(lanes,layer,Math.PI,range) && laneOpen(lanes,layer,0,range));
        }
        stopDist = 0;
      } else {
        // A threat outside the leash can never be reached by shuttling
        // across its edge. Track a moving intercept on the inside instead.
        if (escorting && (!engaged || I.meleeOnly || relevantMelee)) {
          const lead = this.ints[I.escUnit];
          const ex = goal.x - lead.px, ey = goal.y - lead.py;
          const reach = Math.hypot(ex, ey);
          if (reach > ESCORT_LEASH - 0.3) {
            // Spread the squad along the arc so its members don't all
            // push each other across the boundary at the same intercept.
            const files = this.blockUnits[I.block];
            const file = files.indexOf(u.id) - (files.length - 1) * 0.5;
            const radius = ESCORT_LEASH - 0.4;
            // Allow the full length of a turning hull and the same-squad gap.
            const spacing = Math.min(2.1 / files.length, (2 * I.bound + 0.42) / radius);
            let angle = Math.atan2(ey, ex) + file * spacing * clamp(reach - ESCORT_LEASH, 0, 1);
            // A rear guard's direct path to its intercept can run through
            // the leader. Limit the chord to a tangent of the clearance
            // circle so the guard walks around instead of shoving it.
            const room = Math.min(this.followRoom(I, lead), radius - 0.2);
            if (room > 0) {
              const dx = u.x - lead.px, dy = u.y - lead.py;
              const from = Math.atan2(dy, dx);
              const sweep = Math.acos(room / Math.max(room, Math.hypot(dx, dy))) + Math.acos(room / radius);
              let turn = angDiff(from, angle);
              if (this.tick - I.lastIntercept <= ESCORT_GRACE && Math.abs(turn) > Math.PI - .65) {
                // When the threat is across the leader, small changes in
                // bearing mustn't alternate the left and right tangents.
                const previous = angDiff(from, I.interceptAngle);
                if (previous * turn < 0) turn += Math.sign(previous) * TAU;
              }
              angle = from + clamp(turn, -sweep, sweep);
            }
            I.lastIntercept = this.tick;
            I.interceptAngle = angle;
            this.follow(I, lead, Math.cos(angle) * radius, Math.sin(angle) * radius, 0.12);
            return;
          }
        }
        // flank: swing out to the owner's left/right edge, run along it, then turn in
        if ((I.stance === 'flankLeft' || I.stance === 'flankRight') && !I.flankDone) {
          const past = fwd < 0 ? u.y < FIELD_H / 2 : u.y > FIELD_H / 2;
          if (engaged || past || goalEdge(u.x, u.y) <= FLANK_TURN_IN * I.maxRange) I.flankDone = true;
          else {
            // owner's left is -x for side 0 and +x for side 1
            const leftX = u.side === 0 ? -1 : 1;
            const toward = (I.stance === 'flankLeft' ? leftX : -leftX) < 0 ? 0 : 1;
            const edgeX = toward === 0 ? FLANK_EDGE : FIELD_W - FLANK_EDGE;
            const lat = edgeX - u.x;
            if (Math.abs(lat) > 1.5) { this.steer(I, edgeX, u.y + fwd * Math.abs(lat) * 0.25, 0, goal.id); return; }
            this.steer(I, edgeX, u.y + fwd * 10, 0, goal.id);
            return;
          }
        }
        // leap in
        if (I.canLeap && I.leapCd <= 0 && d >= 3 && d <= 7) {
          const land = Math.max(1.5, I.minWeaponRange * 0.6);
          const jump = Math.min(5, d - land);
          if (jump >= 1.5) {
            I.leapT = 0;
            I.leapCd = LEAP_COOLDOWN;
            I.lx0 = u.x; I.ly0 = u.y;
            I.lx1 = clamp(u.x + (dx / d) * jump, I.radius, FIELD_W - I.radius);
            I.ly1 = clamp(u.y + (dy / d) * jump, I.radius, FIELD_H - I.radius);
            u.angle = Math.atan2(dy, dx);
            this.events.push({ t: 'leap', unit: u.id });
            return;
          }
        }
        // far away: advance mostly straight ahead so formations hold their shape
        // only the guns that can hit this goal count (an AA-only long gun must not park us out of reach of a ground goal)
        const engageR = relevantR > 0 ? relevantR : I.maxRange;
        // tug of war: march on the far enemy core straighter still (the lane holds until the core is near)
        const keepLane = !I.meleeOnly && !charge && !u.flying && Math.abs(dy) > Math.abs(dx) * .7;
        const lw = keepLane
          ? clamp(1 - (d - engageR) / 12, .085, 1)
          : clamp(1 - (d - engageR - 2) / 8, goal.id === this.cores[goal.side] ? 0.12 : 0.3, 1);
        let hx = dx, hy = dy;
        if (I.hold && this.anchorN[I.block] > 0) {
          // formation: aim at our slot around the goal, pulled toward our slot around the squad's anchor. The pull
          // fades out as we close to our own weapon range: an outer member's slot can lie farther from the goal than
          // its guns reach, and it used to park there for good (squadmate spacing is still kept by separation).
          const kf = clamp((d - engageR) / (Math.hypot(I.offx, I.offy) + 1), 0, 1);
          // Deploy from the march into a broader firing line. Outer files
          // fan out and rear ranks stagger into the gaps, mirrored for the
          // other team. Release the bias at weapon range or near a sideline.
          const room = clamp((Math.min(u.x, FIELD_W - u.x) - I.radius) / 3, 0, 1);
          const spread = room * clamp((engageR + 22 - d) / 14, 0, 1);
          const lane = clamp(I.offx * .38, -1.2, 1.2) + clamp(I.offy * .23, -.48, .48);
          hx += kf * (I.offx + spread * lane + 0.6 * (this.anchorX[I.block] + I.offx - u.x));
          hy += kf * (I.offy + 0.6 * (this.anchorY[I.block] + I.offy - u.y));
        }
        // Preserve lateral slot correction even during a straight march.
        gx = u.x + (keepLane ? dx * lw + (hx - dx) * .88 : hx * lw);
        gy = u.y + hy;
        stopDist = 0;
        // charge closes in further than advance, never less: a melee weapon that can hit the goal takes it all the way
        // to contact, and every gun that can hit it must have it in reach (a charger with a long gun and a buzzsaw used
        // to park at 40% of the gun's range and never swing; one with a long and a short gun left the short one idle)
        if (charge) wantMove = I.meleeOnly || relevantMelee || !engaged || goalEdge(u.x, u.y) > CHARGE_GUN_FRAC * engageR;
        else if (plan && this.atDepressionStop(I, kiteMi, goal, dx, dy, d)) {
          // A tall hull may have to park outside its preferred band.
          // Don't drive right back across the gun's depression stop.
          this.faceTarget(I);
          return;
        }
        else if (kiteR <= (I.kiteBand?.[1] ?? .90)) {
          if (this.carryAdvance(I,goal,(kiteR-backUntil)*I.wpns[kiteMi]!.range)) return;
          // kiting: parked at our range edge. If the kite gun still has nothing to shoot (the hull came to rest
          // turned away, e.g. after backing off, leaving the mount out of reach) swing the hull back to face the goal.
          if (u.mounts[kiteMi].target < 0 && u.stun <= 0) this.steerHull(I, Math.atan2(dy, dx), spinRate(I) * DT);
          else this.faceTarget(I);
          return;
        }
        // A close screen must still advance after its first long shot. The
        // band applies only when the selected gun can engage this target.
        else if (kiteMi >= 0 && I.kiteBand) wantMove = true;
        else if (engaged && !I.meleeOnly) wantMove = false; // every gun that can hit the goal is in range: hold, don't bum-rush
        else wantMove = true; // close in (every unit fires while moving); brawlers charge all the way into contact
        if (!wantMove) {
          if(I.airRole==='gunship')return this.hoverStation(I,!escorting && !charge);
          if (this.carryAdvance(I,goal,this.gap(I,this.ints[goal.id],goal)-.5)) return;
          // holding: turrets do the aiming; only a spinal (fixed-arc) gun swings the hull toward the fight
          this.faceTarget(I);
          return;
        }
        // [mount origins] pressed against the goal's hull with no gun in reach (e.g. a rear-mounted flamer on a long
        // hull nosed into a big emplacement): pushing on gets nowhere and it sat there for good, so pivot in place to
        // swing the longest-ranged gun's mount toward the goal instead (one that can fire this close: a howitzer's
        // minimum range never lets it, and picking it left a rear-mounted short gun out of reach for good)
        if (!u.flying && !goal.flying && !I.meleeOnly && engagedDps <= 0 && this.gap(I, this.ints[goal.id], goal) <= 0.25) {
          let bw: Wpn | null = null;
          for (const w of I.wpns) if (w && w.heal <= 0 && !w.melee && w.minRange < d && this.canHit(w, goal) && (!bw || w.range > bw.range)) bw = w;
          if (bw && bw.ox * bw.ox + bw.oy * bw.oy > 0.09) {
            this.steerHull(I, Math.atan2(dy, dx) - Math.atan2(bw.oy, bw.ox), spinRate(I) * DT);
            return;
          }
        }
      }
    } else {
      // Instant hits can remove the goal between targeting and movement.
      // Coast through that one tick if there is still a clear route.
      if (I.goal>=0 && !this.units[I.goal].alive) this.carryAdvance(I,this.units[I.goal],Infinity);
      return;
    }

    const pace = reverse ? Infinity : this.approachPace(I,goal);
    this.steer(I, gx, gy, stopDist, goal.id, pace, undefined, reverse);
  }

  private atDepressionStop(I: Internal, index: number, goal: SimUnit, dx: number, dy: number, d: number): boolean {
    const u = I.u, w = I.wpns[index]!, m = u.mounts[index];
    if (m.target !== goal.id || !w.lanes || w.masked || u.flying || goal.flying) return false;
    const bearing = Math.atan2(dy, dx) - u.angle;
    const layer = this.firingLayer(u, goal, m.aimHeight);
    const k = u.stats.size >= 4 ? .86 : 1;
    const margin = Math.min(d, .15 + I.speed * (DT + I.braking * .5));
    return !laneOpen(w.lanes, layer, bearing, (d-margin)*k) && laneOpen(w.lanes, layer, bearing, d*k);
  }

  /** While parked, the turrets do the aiming and the hull stays put, however slowly a heavy turret traverses (turret
   *  traverse is a real trade, priced by stats.ts traverseFactor). The exception is a spinal (fixed-arc) gun
   *  that can only fire along the hull, so the hull turns toward that weapon's target (the
   *  highest-dps such weapon that is engaged) and carries the barrel with it -- the vehicle commits to one arc at a
   *  time. Ground units only; the hull only otherwise turns to steer while moving. */
  private faceTarget(I: Internal): void {
    const u = I.u;
    if(I.airRole==='gunship' && u.stun<=0)return this.hoverStation(I,false);
    if (u.flying || u.stun > 0) return;
    let best = -1, bestDps = -1;
    for (let mi = 0; mi < I.wpns.length; mi++) {
      const w = I.wpns[mi];
      if (!w || w.heal > 0 || w.def.spinal == null || u.mounts[mi].target < 0) continue;
      if (w.dps > bestDps) { bestDps = w.dps; best = mi; }
    }
    if (best < 0) return;
    const m = u.mounts[best];
    const t = this.units[m.target];
    const want = Math.atan2(t.y - u.y, t.x - u.x);
    const prev = u.angle;
    this.steerHull(I, want, spinRate(I) * DT * 0.5);
    // the slow mount rides the hull round (never past its target)
    const yaw = angDiff(prev, u.angle);
    if (yaw * angDiff(m.angle, want) > 0) m.angle = turnToward(m.angle, want, Math.abs(yaw));
  }

  /** Fall back to the nearest friendly repair source (healer / repair aura), else the rear of the own deploy zone. */
  private retreatMove(I: Internal): void {
    const u = I.u;
    let best: Internal | null = null, bd = Infinity;
    for (const H of this.healers) {
      if (H === I || !H.u.alive || H.u.side !== u.side || H.retreating) continue;
      const d = (H.u.x - u.x) * (H.u.x - u.x) + (H.u.y - u.y) * (H.u.y - u.y);
      if (d < bd) { bd = d; best = H; }
    }
    if (best) this.follow(I, best, 0, 0, 1.5 + I.radius + best.radius);
    else this.steer(I, u.x, u.side === 0 ? FIELD_H - I.radius - 0.6 : I.radius + 0.6, 0.1, -1);
  }

  /** Common locomotion: head for (gx, gy), stopping within stopDist. Flyers slide straight there; ground drives
   *  handle by their traits (see REVERSE_ANGLE ... HOVER_GRIP):
   *  - a short move (<= REVERSE_DIST) well behind the facing is backed up at stats.reverse x speed, nose kept on the
   *    enemy (kiting); a longer one is driven nose first after turning round;
   *  - 'omni' walkers move any way at full speed, the hull turning to face the goal (or, with none, a long move);
   *  - 'pivot' drives stop and turn on the spot, 'arc' (wheeled) drives keep rolling through the turn, walkers slow
   *    down in the turn; 'hover' drives slide, their velocity catching up with the wanted one at HOVER_GRIP. */
  private steer(I: Internal, gx: number, gy: number, stopDist: number, goalId: number, pace = Infinity, remaining?: number, preferReverse = false): void {
    const u = I.u;
    let dx = gx - u.x, dy = gy - u.y;
    let d = Math.sqrt(dx * dx + dy * dy);
    if (d <= Math.max(stopDist, 0.05)) return;
    const sprint = I.meleeOnly && goalId >= 0 && this.units[goalId].side !== u.side ? MELEE_SPRINT : 1;
    let footBearing: number | undefined;
    if (sprint > 1 && I.toolTravel && d < 11) {
      const t = this.movementGoal(I, goalId);
      if (t && meleeFoot(u, t, this.foot)) {
        const other = this.ints[goalId];
        const x = this.foot.x - u.x, y = this.foot.y - u.y;
        const advance = Math.hypot(x, y) - I.toolTravel;
        const inRange = this.gap(I, other, t) <= I.minWeaponRange;
        footBearing = Math.atan2(y, x);
        if (advance <= 0 && inRange) {
          I.toolRoom = 0;
          I.avoidBias = 0;
          this.steerHull(I, footBearing);
          return;
        }
        // An inside shoe can be behind the separation capsule. Follow
        // the tangent until the tool reaches it. Outriggers can also
        // overhang the normal range limit, so finish closing on the hull.
        let heading = !inRange && advance < .12 ? Math.atan2(t.y - u.y, t.x - u.x) : footBearing;
        if (advance > .03) {
          const sep = this.capsuleSep(I, other, u, t);
          const clearance = I.capR + other.capR + .05;
          if (sep.d < clearance + advance) {
            const inward = Math.atan2(sep.ny, sep.nx);
            const side = angDiff(inward, heading);
            const tangent = Math.asin(Math.min(1, clearance / sep.d));
            if (Math.abs(side) < tangent || Math.abs(side) > Math.PI / 2)
              heading = inward + (side < 0 ? -tangent : tangent);
          }
        }
        I.toolRoom = d = Math.max(.09, advance + .01);
        dx = Math.cos(heading) * d;
        dy = Math.sin(heading) * d;
      }
    }
    // A rotor slides along its command vector and has vertical clearance.
    // Turning its nose around obstacles on a path it never takes looks
    // like a target swap. Ease ground steering onto and off the detour.
    if (I.lastSteer < this.tick-1) I.avoidBias=0;
    if (sprint > 1 && u.mounts.some(m => m.target===goalId)) I.avoidBias = 0;
    else if (!u.flying) I.avoidBias+=(this.avoid(I,dx/d,dy/d,goalId,pace)-I.avoidBias)*.25;
    const want=Math.atan2(dy,dx)+I.avoidBias;
    const vmax = Math.min(pace, I.speed * sprint * (1 - u.slow));
    let left = d - stopDist * 0.5;
    if (sprint > 1 && footBearing === undefined) {
      // Brake on the tool, not the centre of the enemy. The old constant
      // full advance overcame separation by one complete stride each tick.
      // Keep turning in place for a glancing contact or a fleeing target.
      const other = this.ints[goalId];
      if (d < I.bound + other.bound + 1 && !other.u.flying) {
        const gap = this.gap(I, other);
        const stop = Math.min(.32, I.minWeaponRange * .68);
        left = Math.min(left, Math.max(0, gap - stop));
        I.toolRoom = left;
        // Keep a planted tool inside its reach through small shoves.
        // Resume the pursuit before the target leaves the working arc.
        if (left < .005 || (I.trackSpeed === 0 && gap < Math.min(stop + .14, I.minWeaponRange * .87))) {
          I.avoidBias = 0;
          this.steerHull(I, Math.atan2(other.u.y - u.y, other.u.x - u.x));
          return;
        }
        // Brake over the last strides. Reserve some of the gap for an
        // oncoming enemy. The limit at contact is still the measured gap.
        const braking = I.speed * DT * DT / I.braking;
        if (left > braking) {
          const closing = Math.max(0, -(dx * other.paceX + dy * other.paceY) / d) * DT;
          const speed = Math.sqrt(braking * (2 * left + .25 * braking)) - .5 * braking;
          left = Math.max(braking, speed - .65 * closing);
        }
      }
    }
    if (u.flying) {
      const enemy=I.airRole==='gunship' && this.myTarget(I);
      const facing=enemy && !I.retreating ? Math.atan2(enemy.y-u.y,enemy.x-u.x) : want;
      // Facing is an order for rotorMove. Never yaw through 180 degrees
      // to open a blocked chin gun's lane by backing up one metre.
      const diff = Math.abs(angDiff(u.angle,want));
      u.angle=facing;
      const sp = Math.min(vmax * Math.max(Math.cos(diff),enemy ? .6 : .3) * DT, left);
      if (sp <= 0) return;
      // rotors slide toward the goal directly; body heading follows
      u.x += (dx / d) * sp;
      u.y += (dy / d) * sp;
      return;
    }
    // A rear guard reforming after an intercept can face the enemy
    // while backing one leash length. Turning around for this short
    // withdrawal often meant turning back again on the next contact.
    const regroup = remaining !== undefined && goalId === I.escUnit &&
      this.tick > I.lastIntercept && this.tick - I.lastIntercept < 3.5 / DT;
    const long = (remaining ?? d - stopDist) > (regroup ? ESCORT_LEASH + 1 : REVERSE_DIST);
    let mx: number, my: number;
    if (I.omni) {
      // walks the wanted way at full speed; the hull faces the enemy it is moving against, else (on a long move) the way
      const g = this.movementGoal(I, goalId);
      // Walk around an obstruction without swinging the upper body
      // after each sidestep. Keep the actual course for translation.
      const face = footBearing ?? (g && g.side !== u.side ? Math.atan2(g.y - u.y, g.x - u.x) : long ? Math.atan2(dy, dx) : u.angle);
      this.steerHull(I, this.keepClear(I,face));
      const sp = Math.min(vmax * DT, left);
      if (sp <= 0) return;
      mx = Math.cos(want) * sp; my = Math.sin(want) * sp;
    } else {
      // short move behind us: back up (nose kept where it is pointing); long move: turn round and drive
      const escort = remaining !== undefined ? this.ints[goalId] : undefined;
      // A short backstep by the leader is a reverse order too, not
      // a request to turn around and pursue them in forward gear.
      const marching = escort && escort.paceX * dx + escort.paceY * dy > .35 * d &&
        Math.cos(escort.pa) * dx + Math.sin(escort.pa) * dy > .5 * d;
      // A leader can start rolling again in the middle of a guard's
      // backstep. Don't swap the nose and tail on one velocity sample.
      I.marchTicks = marching ? (I.lastSteer === this.tick - 1 ? I.marchTicks : 0) + 1 : 0;
      const forward = marching && (I.trackSpeed >= 0 || I.marchTicks * DT >= .65);
      const back = !long && !forward && !(I.meleeOnly && sprint > 1) &&
        (preferReverse || Math.abs(angDiff(u.angle, want)) > REVERSE_ANGLE);
      const head = back ? want + (want > 0 ? -Math.PI : Math.PI) : want;
      // Keep the turning circle of a creeping correction proportional
      // to the travel. A near-zero residual vector is a poor compass.
      const trim = escort && !long ? clamp(vmax / (.55 * I.speed), .12, 1) : 1;
      this.steerHull(I, this.keepClear(I,head), I.turn * DT * trim);
      const diff = Math.abs(angDiff(u.angle, head));
      const c = Math.cos(diff);
      let f: number;
      if (I.pivot) f = c > COS_PIVOT_GO ? (c - COS_PIVOT_GO) / (1 - COS_PIVOT_GO) : 0; // stop, pivot, then go
      else if (I.arc || I.hover) f = Math.max(ARC_ROLL, c); // keeps rolling / sliding through the turn
      else f = diff >= Math.PI / 2 ? 0 : c; // walkers: slow down into the turn
      const sp = Math.min(vmax * (back ? I.reverse : 1) * f * DT, left);
      if (sp <= 0 && !I.hover) return;
      const v = back ? -Math.max(0, sp) : Math.max(0, sp);
      mx = Math.cos(u.angle) * v; my = Math.sin(u.angle) * v;
    }
    if (I.hover) {
      // momentum: the velocity swings round toward the wanted one instead of snapping to it (drifts through turns)
      const k = Math.min(1, HOVER_GRIP * DT);
      mx = I.lvx * DT + (mx - I.lvx * DT) * k;
      my = I.lvy * DT + (my - I.lvy * DT) * k;
      const m = Math.sqrt(mx * mx + my * my), cap = Math.min(vmax * DT, left);
      if (m > cap) { mx *= cap / m; my *= cap / m; }
    }
    u.x += mx;
    u.y += my;
  }

  /** Steering offset (radians) to slip around allies (or emplacements) that block the way ahead. */
  private avoid(I: Internal, dirX: number, dirY: number, goalId: number, pace: number): number {
    const u = I.u;
    const look = I.bound + MAX_RADIUS + 1.65;
    // enemies only matter when they field emplacements; otherwise scan just our own side (same order, fewer ids)
    const foeSide = u.side === 0 ? 1 : 0;
    // anything that can pass the along/perp window below (0 < along <= clear + 1.2, |perp| < clear) lies in the
    // bounding box of that window at its widest clear
    let cnt = 0;
    if (this.staticOn[foeSide] || !this.posMoveOk) cnt = this.gather(u.x, u.y, look);
    else {
      // gatherSideBox(u.side, u.x, u.y, look, <window box>), written out here: this runs for every moving unit
      // every tick and a call would box all its float arguments
      const cMax = I.radius + this.maxSepQ + .45, aMax = cMax + 1.2, m = this.drift + 1e-6;
      const bx0 = u.x + (Math.min(0, aMax * dirX) - cMax * Math.abs(dirY)) - m, bx1 = u.x + (Math.max(0, aMax * dirX) + cMax * Math.abs(dirY)) + m;
      const by0 = u.y + (Math.min(0, aMax * dirY) - cMax * Math.abs(dirX)) - m, by1 = u.y + (Math.max(0, aMax * dirY) + cMax * Math.abs(dirX)) + m;
      const x0 = clamp(Math.floor((u.x - look) / CELL), 0, HCOLS - 1), x1 = clamp(Math.floor((u.x + look) / CELL), 0, HCOLS - 1);
      const y0 = clamp(Math.floor((u.y - look) / CELL), 0, HROWS - 1), y1 = clamp(Math.floor((u.y + look) / CELL), 0, HROWS - 1);
      const sc = this.scratch, head = this.sideHead, next = this.sideNext, base = u.side * (HCOLS * HROWS);
      for (let cy = y0; cy <= y1; cy++) {
        if ((cy > 0 && cy * CELL > by1) || (cy < HROWS - 1 && (cy + 1) * CELL < by0)) continue;
        for (let cx = x0; cx <= x1; cx++) {
          if ((cx > 0 && cx * CELL > bx1) || (cx < HCOLS - 1 && (cx + 1) * CELL < bx0)) continue;
          for (let i = head[base + cy * HCOLS + cx]; i >= 0; i = next[i]) sc[cnt++] = i;
        }
      }
    }
    let best = Infinity, bestPerp = 0, bestClear = 1, fixed = false;
    const mySpeed = Math.min(I.speed * .5, pace * .85);
    const radA = this.radA, live = this.posMoveOk, sx = this.snapX, sy = this.snapY;
    const ux = u.x, uy = u.y;
    for (let q = 0; q < cnt; q++) {
      const j = this.scratch[q];
      if (j === u.id || j === goalId) continue;
      // geometry first (all filters here are independent tests, so their order doesn't change the result);
      // other units' positions come from the flat mirror while it is valid
      const rx = (live ? sx[j] : this.units[j].x) - ux, ry = (live ? sy[j] : this.units[j].y) - uy;
      const along = rx * dirX + ry * dirY;
      if (along <= 0) continue;
      const clear = I.radius + radA[j] + (u.flying ? .1 : .45);
      if (along > clear + 1.2) continue;
      const perp = rx * -dirY + ry * dirX; // >0: obstacle on our left (in +perp direction)
      if (Math.abs(perp) >= clear) continue;
      const o = this.units[j];
      if (!o.alive || o.flying !== u.flying) continue;
      const O = this.ints[j];
      if (O.leapT >= 0) continue;
      // The rank's own spacing is handled by separation. Steering around
      // an adjacent file over and over breaks both approach and escort.
      if (O.block===I.block && !O.isStatic) continue;
      // enemies are only obstacles when they can't be pushed (emplacements)
      if (o.side !== u.side && !O.isStatic) continue;
      // The screen follows this block. Steering the leader around its own
      // guards creates a feedback loop that drags the column sideways.
      if (o.side === u.side && O.escortBlock === I.block) continue;
      // allies moving our way at a decent clip aren't in the way
      if (O.vx * dirX + O.vy * dirY > mySpeed) continue;
      // Neighbours in the same rank are not obstacles ahead. Steering
      // around them on tiny differences in progress breaks a whole line.
      if (o.side === u.side && along < clear * .52 && Math.abs(perp) > clear * .6) continue;
      if (along < best) { best = along; bestPerp = perp; bestClear = clear; fixed = O.isStatic; }
    }
    if (best === Infinity) {
      if (I.avoidT > 0) I.avoidT -= DT;
      else I.avoidSide = 0;
      return 0;
    }
    if (I.avoidSide === 0) {
      I.avoidSide = bestPerp > 0.05 ? -1 : bestPerp < -0.05 ? 1 : (u.id & 1 ? 1 : -1);
      // don't dodge into a wall
      const sx = u.x + I.avoidSide * -dirY * (I.radius + 1.5), sy = u.y + I.avoidSide * dirX * (I.radius + 1.5);
      if (sx < I.radius || sx > FIELD_W - I.radius || sy < I.radius || sy > FIELD_H - I.radius) I.avoidSide = -I.avoidSide;
      I.stuckT = 0;
    }
    // making no headway around this obstacle: try the other way. Sliding along it toward the side we dodge to counts as
    // headway: a wide hull working its way round a long obstacle (a row of emplacements) makes no forward progress
    // for a while, and flipping sides every 1.5 s left it rocking in place behind the row for good
    const fwdV = I.vx * dirX + I.vy * dirY, sideV = (I.vy * dirX - I.vx * dirY) * I.avoidSide;
    if (Math.max(fwdV, sideV) < I.speed * 0.15) {
      I.stuckT += DT;
      // (a slow-turning hull needs time to swing its nose round before it can slide off at all)
      if (I.stuckT > 1.5 + 1.2 / Math.max(0.2, I.turn)) { I.avoidSide = -I.avoidSide; I.stuckT = 0; }
    } else I.stuckT = 0;
    I.avoidT = 0.6;
    const strength = 1 - Math.abs(bestPerp) / bestClear; // 1 = dead ahead
    // An emplacement cannot yield. Keep driving past its near corner
    // until the whole chassis has cleared the wall.
    if (fixed) return I.avoidSide * (.5 + .9 * strength);
    // Blend at the edge of the swept path. A grazing wheel used to
    // command an instant half-radian swerve on entering the window.
    const proximity = clamp((bestClear + 1.2 - best) / .8, 0, 1);
    return I.avoidSide * proximity * (Math.min(.5, 2 * strength) + .9 * strength);
  }

  /** over its own deploy zone (where bomb bays rearm) */
  private overHome(u: SimUnit): boolean {
    return u.side === 0 ? u.y >= FIELD_H - DEPLOY_D : u.y <= DEPLOY_D;
  }

  /** every bomb bay is empty: fly home to rearm before the next run, and stay until every bay is full again (a big
   *  bomber with bays of different reload times used to leave as soon as the quickest one was rearmed, and flew its
   *  next runs with the slow bays still empty) */
  private needsResupply(I: Internal): boolean {
    let any = false, empty = true, loading = false;
    for (let mi = 0; mi < I.wpns.length; mi++) {
      const w = I.wpns[mi];
      if (!w || !w.resupply) continue;
      any = true;
      // Complete the current ripple before egress. If its first bomb
      // sufficed, bring the spare home instead of circling for one shot.
      if (w.burstLeft && this.tick<I.bombGate) empty=false;
      else if (I.u.mounts[mi].reloading) loading = true;
      else empty = false;
    }
    if (!any) return false;
    if (empty) I.rearming = true;
    else if (!loading) I.rearming = false;
    return I.rearming;
  }

  /** the escort can't keep up: its charge is clearly faster and already well beyond the leash */
  private outrun(I: Internal, E: SimUnit, dE: number): boolean {
    return dE > ESCORT_LEASH * 1.6 && this.ints[E.id].speed > I.speed * 1.1;
  }

  /** an enemy one of our guns is laid on right now (-> fight it), else null */
  private myTarget(I: Internal): SimUnit | null {
    for (const m of I.u.mounts) if (m.target >= 0 && this.units[m.target].alive && this.units[m.target].side !== I.u.side) return this.units[m.target];
    return null;
  }

  /** an escorting jet's charge, and whether to circle it (true) or to run at the threat near it (goal swapped in).
   *  null: no escort, or a charge the jet can't stay with (faster and far away): then it flies its normal runs. */
  private jetEscort(I: Internal): { E: SimUnit; orbit: boolean; thr: SimUnit | null } | null {
    if (I.escortBlock < 0 || I.escUnit < 0 || I.stance === 'charge') return null;
    const E = this.units[I.escUnit], u = I.u;
    if (!E.alive || this.outrun(I, E, Math.hypot(E.x - u.x, E.y - u.y))) return null;
    const thr = this.movementGoal(I, I.escThreat);
    // engage only threats close to the charge, and break off a run that has dragged the jet far from it
    const near = !!thr && Math.hypot(thr.x - E.x, thr.y - E.y) <= ESCORT_LEASH && Math.hypot(u.x - E.x, u.y - E.y) <= ESCORT_LEASH * 1.6;
    return { E, orbit: !near, thr: near ? thr : null };
  }

  /** Heading that circles (cx, cy) at radius `r` or the tightest one the jet can hold, whichever is wider (escort
   *  orbits, a holdPos jet over its post, a standoff jet round its target). */
  private orbitHeading(I: Internal, cx: number, cy: number, r = 0): number {
    const u = I.u, R = Math.max(r, ESCORT_ORBIT, (1.25 * I.speed) / Math.max(0.5, I.turn));
    const dx = u.x - cx, dy = u.y - cy, d = Math.sqrt(dx * dx + dy * dy);
    return d > 2.2 * R ? Math.atan2(-dy, -dx) : Math.atan2(dy, dx) + I.loopDir * (Math.PI / 2 + clamp((d - R) / R, -0.8, 1.1));
  }

  /** A mobile target can fly in step with a fighter that simply drives
   * through its centre. Leave the space between wings clear on the pass. */
  private flyby(I: Internal, target: Internal, distance: number, bearing: number, speed: number): number | undefined {
    const other = target.u;
    // Capital ships have a separate avoidance pass for the whole group.
    if (other.design.mobility === 'gravlift' && other.stats.size >= 4) return;
    const radius = wingReach(I) + wingReach(target) + .56;
    const offset = angDiff(bearing, I.u.angle);
    // Head-on aircraft both break to their own right. If the other plane
    // turns back into the pass, keep banking until the two wings part.
    const side = offset < -.01 ? -1 : 1;
    if (distance < radius) return bearing + side * (Math.PI - .01);
    if (Math.abs(offset) >= Math.PI / 2) return;
    // The full-rate turn and the clearance circle must be tangent.
    // Allow for closure during the first radian and one steering tick.
    const turn = Math.max(.3, I.turn);
    const tangent = Math.sqrt(radius * (radius + 2 * speed / turn));
    if (distance >= tangent + target.speed / turn + speed * DT) return;
    if (Math.abs(offset) <= 1.2) return bearing + side * Math.asin(radius / distance);
    I.strafeT = 1.1;
    I.loopDir = -side;
    return I.u.angle;
  }

  private nextBay(I:Internal) {
    let next:Wpn|undefined;
    for(let i=0;i<I.wpns.length;i++){
      const w=I.wpns[i];
      if(!w?.bomb)continue;
      if(w.burstLeft)return w;
      if(!I.u.mounts[i].reloading && !next)next=w;
    }
    return next;
  }

  /** `hold`: a holdPos jet with nothing to chase, circling over its post (guns fire at whatever comes in reach) */
  private strafeMove(I: Internal, goal: SimUnit | null, hold = false): void {
    const u = I.u;
    let want: number;
    I.orbiting = false;
    let airspeed = I.speed * (1 - u.slow);
    let throttle=1;
    const esc = hold ? null : this.jetEscort(I);
    if (esc?.thr) goal = esc.thr;
    // The separation pass clamps a heavy bomber at its own radius.
    // Start the out-turn with room to bank, before hitting that clamp.
    const margin=I.airRole==='bomber' ? Math.max(1.5,I.radius+.5) : 1.5;
    if (u.x < margin || u.x > FIELD_W - margin || u.y < margin || u.y > FIELD_H - margin) {
      want = Math.atan2(FIELD_H / 2 - u.y, FIELD_W / 2 - u.x);
      I.strafeT = Math.max(I.strafeT, 0.2);
      I.orbiting = hold || !!esc?.orbit; // an orbit near the edge bounces off it: still just circling
    } else if (hold) {
      want = this.orbitHeading(I, I.postX, I.postY);
      I.strafeT = 0;
      I.orbiting = true;
    } else if (esc?.orbit) {
      // escorting with nothing near the charge to fight: circle the escorted unit instead of tearing across the map.
      // Steer along the circle's tangent, bending in or out to hold the orbit radius (never tighter than the jet can turn)
      const E = esc.E;
      if (this.ints[E.id].strafe) {
        // Blend into the wing slot instead of snapping from pursuit to
        // parallel flight. A faster jet can throttle back without stalling.
        const lead = this.ints[E.id], side = I.loopDir * 1.2;
        const c = Math.cos(E.angle), s = Math.sin(E.angle);
        const dx = lead.px - c * 1.5 - s * side - u.x;
        const dy = lead.py - s * 1.5 + c * side - u.y;
        const cruise = lead.speed * (1 - E.slow);
        const vx = cruise * c + dx * 1.6, vy = cruise * s + dy * 1.6;
        want = Math.atan2(vy, vx);
        airspeed = clamp(Math.hypot(vx, vy), airspeed * 0.35, airspeed);
      } else { want = this.orbitHeading(I, E.x, E.y); I.orbiting = true; }
      I.strafeT = 0;
    } else if (this.needsResupply(I)) {
      // bays empty: head home and circle over the own lines until rearmed. Circle only once deep enough into the
      // zone that the loop (turning radius speed / turn) stays over it: a big, wide-turning bomber that started its
      // loop at the zone's edge spent half of every circle outside, where the bays don't reload
      const hy = u.side === 0 ? FIELD_H - DEPLOY_D * 0.5 : DEPLOY_D * 0.5;
      const depth = u.side === 0 ? u.y - (FIELD_H - DEPLOY_D) : DEPLOY_D - u.y;
      const loopR = I.speed / Math.max(0.3, I.turn);
      want = this.overHome(u) && depth >= Math.min(DEPLOY_D * 0.5, loopR) ? u.angle + 0.8 * I.loopDir : Math.atan2(hy - u.y, (u.x < FIELD_W / 2 ? FIELD_W * 0.35 : FIELD_W * 0.65) - u.x);
    } else if (goal && I.standoff > 0 && !goal.flying) {
      // standoff jet: circle the ground goal inside its guns' reach (artillery, long guns) instead of strafing passes
      // that spend only moments between their minimum and maximum range
      want = this.orbitHeading(I, goal.x, goal.y, I.standoff);
      // The orbit can keep a stationary target just aft of the wing forever.
      // Turn inward to open the launch lane, then return to the orbit.
      if (I.wpns.some((w, i) => w?.masked && u.mounts[i].target === goal.id && u.mounts[i].cooldown <= 0 &&
          (w.def.projectile === 'missile' || w.def.projectile === 'rocket'))) {
        want = Math.atan2(goal.y - u.y, goal.x - u.x);
      }
      I.strafeT = 0;
    } else if (I.strafeT > 0) {
      I.strafeT -= DT;
      want = u.angle;
    } else if (goal) {
      const dx = goal.x - u.x, dy = goal.y - u.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      want = Math.atan2(dy, dx);
      const bay=!goal.flying && I.airRole==='bomber' && this.nextBay(I);
      const recover=bay && this.tick-I.bombGate>4*TICK_RATE;
      if(bay && goal===this.units[goal.id]){
        // Fly the loaded wing through the intercept. A centreline
        // approach on a Superfortress can miss by a whole tank width.
        const T=this.ints[goal.id],s=Math.max(.1,airspeed);
        // |delta + v*t|² = (s*t + rackForward)² + rackSide².
        // The rationalized root also works when the speeds match.
        const a=s*s-T.lvx*T.lvx-T.lvy*T.lvy;
        const b=s*bay.ox-dx*T.lvx-dy*T.lvy;
        const c=d*d-bay.ox*bay.ox-bay.oy*bay.oy;
        const den=b+Math.sqrt(Math.max(0,b*b+a*c));
        const time=clamp(den>.0001 ? c/den : d/s,0,3.5);
        const x=dx+T.lvx*time,y=dy+T.lvy*time;
        want=Math.atan2(y,x)-Math.asin(clamp(bay.oy/Math.max(.1,Math.hypot(x,y)),-.6,.6));
      }
      const pass = goal.flying ? this.flyby(I, this.ints[goal.id], d, want, airspeed) : undefined;
      if (pass !== undefined) {
        want = pass;
      } else if (goal.flying && d < I.radius + this.ints[goal.id].radius &&
          I.wpns.some((w, i) => w?.masked && u.mounts[i].target === goal.id)) {
        // Large airframes can keep a head-on attacker outside its usual
        // overshoot distance. Bank clear instead of pushing the target.
        want = u.angle + I.loopDir;
      } else if (d < 1.2 || (d < 2.5 && Math.abs(angDiff(u.angle, want)) > 1.2)) {
        // A wide turn already opens a full release distance. A loaded
        // tight-turning wing needs to fly farther to roll out in time.
        // Allow more room for a moving mark if we already missed a pass.
        const radius=airspeed/I.turn;
        const drift=recover ? goal.stats.speed : 0;
        I.strafeT=bay && (recover || bay.range>2*radius)
          ? clamp((bay.range+radius+2*drift)/Math.max(.1,airspeed-drift),1.1,6) : 1.1;
        I.loopDir = -I.loopDir; // alternate the loop each pass: runs trace a figure eight over the target
        want = u.angle;
      } else {
        // a target inside the turning circle and off the nose can't be reached by turning toward it: the jet just
        // orbits it for good (a wide-turning gunless giant bomber circled a tank all battle). Fly on to open the
        // distance first, then loop back onto it
        const diff = Math.abs(angDiff(u.angle, want));
        if(recover && d<bay.range*1.7){
          // Bleed airspeed in a tight bank to shorten both the turn
          // radius and the distance carried during a low pass.
          throttle=1-.68*clamp(diff*1.6,0,1)*clamp((1.7-d/bay.range)*2,0,1);
        }
        const loopR = airspeed*throttle / Math.max(0.3, I.turn);
        if (diff > 0.35 && (!recover || diff<1.57) && d < 2 * loopR * Math.sin(Math.min(diff, Math.PI / 2))) want = u.angle;
        else if (diff > 2.4) want = u.angle + I.loopDir; // target behind: swing round in this pass's loop direction
      }
    } else {
      // Jets keep flying, so circle here when there is nothing to pursue.
      want = u.angle + I.loopDir;
      I.orbiting = true;
    }
    // A jet shares altitude with the armored sides of a carrier or
    // dreadnought. Allow a quarter-turn and one cell of deck clearance,
    // including the wider wings of a heavy bomber.
    if (this.airships.length && u.stun <= 0) {
      const loop = airspeed / Math.max(.3,I.turn), wing = wingReach(I);
      let near = 0, throttle = 1;
      for (const ship of this.airships) {
        ship.arc = 0;
        if (!ship.unit.alive) continue;
        const dx = ship.unit.x - u.x, dy = ship.unit.y - u.y, d2 = dx*dx + dy*dy;
        const clearance = ship.radius + wing + 1;
        if (d2 > (clearance + Math.PI * .5 * loop + 1)**2) continue;
        const d = Math.sqrt(d2), room = d - clearance;
        ship.bearing = Math.atan2(dy,dx);
        ship.arc = room > 0 ? Math.asin(clearance/d) : Math.PI/2 + Math.min(1,-room*.54);
        const current = angDiff(ship.bearing,u.angle);
        // Fly through the pass after reaching the beam. Circling tightly
        // can pin an underwing gun against its upward stop indefinitely.
        if (ship.unit === goal && I.strafeT <= 0 && Math.abs(current) > 1.2 && room < 1) {
          I.strafeT = 1.1;
          I.loopDir = -Math.sign(current);
        }
        throttle = Math.min(throttle,1-.6*clamp((2-room)/2,0,1)*Math.max(0,Math.cos(current)));
        near++;
      }
      if (near) {
        // Extend each tangent around any neighboring hull that also
        // masks it. Limit the work in dense formations.
        let left = want, right = want;
        for (let pass=0;pass<Math.min(4,near);pass++) {
          let changed = false;
          for (const {bearing,arc} of this.airships) {
            if (!arc) continue;
            const a = angDiff(left,bearing), b = angDiff(right,bearing);
            if (Math.abs(a)<arc-1e-6) { left += a-arc; changed = true; }
            if (Math.abs(b)<arc-1e-6) { right += b+arc; changed = true; }
          }
          if (!changed) break;
        }
        const dl = Math.abs(angDiff(u.angle,left)), dr = Math.abs(angDiff(u.angle,right));
        want = dl-dr < .08*I.loopDir ? left : right;
        airspeed *= throttle;
      }
    }
    if(throttle!==1 || I.runThrottle!==undefined){
      const old=I.runThrottle??1;
      const next=clamp(throttle,old-DT,old+DT);
      I.runThrottle=next<1 ? next : undefined;
      airspeed*=next;
    }
    // a stunned jet can't steer but keeps gliding
    if (u.stun <= 0) u.angle=this.flightTurn(I,u.angle,want);
    else I.bank!.step=0;
    const sp = airspeed * DT;
    u.x += Math.cos(u.angle) * sp;
    u.y += Math.sin(u.angle) * sp;
    u.x = clamp(u.x, 0.5, FIELD_W - 0.5);
    u.y = clamp(u.y, 0.5, FIELD_H - 0.5);
  }

  // ---------------------------------------------------------------- spatial hash + separation

  private rebuildHash(): void {
    const head = this.head, sideHead = this.sideHead;
    head.fill(-1);
    sideHead.fill(-1);
    const units = this.units;
    const l0 = this.liveIdx[0], l1 = this.liveIdx[1];
    let n0 = 0, n1 = 0;
    for (let i = 0; i < units.length; i++) if (units[i].alive) { if (units[i].side === 0) l0[n0++] = i; else l1[n1++] = i; }
    this.liveN[0] = n0; this.liveN[1] = n1;
    for (let i = units.length - 1; i >= 0; i--) {
      const u = units[i];
      if (!u.alive) continue;
      const c = this.cellOf(u.x, u.y);
      this.hashX[i] = u.x; this.hashY[i] = u.y;
      if (head[c] < 0) this.tail[c] = i;
      this.next[i] = head[c];
      head[c] = i;
      const sc = u.side * (HCOLS * HROWS) + c;
      this.sideNext[i] = sideHead[sc];
      sideHead[sc] = i;
    }
  }

  private cellOf(x: number, y: number): number {
    const cx = clamp(Math.floor(x / CELL), 0, HCOLS - 1);
    const cy = clamp(Math.floor(y / CELL), 0, HROWS - 1);
    return cy * HCOLS + cx;
  }

  /** Fill this.scratch with ids of living units in hash cells overlapping the circle; returns count. */
  private gather(x: number, y: number, r: number): number {
    const x0 = clamp(Math.floor((x - r) / CELL), 0, HCOLS - 1), x1 = clamp(Math.floor((x + r) / CELL), 0, HCOLS - 1);
    const y0 = clamp(Math.floor((y - r) / CELL), 0, HROWS - 1), y1 = clamp(Math.floor((y + r) / CELL), 0, HROWS - 1);
    let n = 0;
    const sc = this.scratch;
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++)
        for (let i = this.head[cy * HCOLS + cx]; i >= 0; i = this.next[i]) sc[n++] = i;
    return n;
  }

  private capturePositions(): void {
    const snapX = this.snapX, snapY = this.snapY;
    const hashX = this.hashX, hashY = this.hashY;
    const occupied = this.occupied;
    occupied.fill(0);
    let drift = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      snapX[i] = u.x; snapY[i] = u.y;
      drift = Math.max(drift, Math.abs(u.x - hashX[i]), Math.abs(u.y - hashY[i]));
      if (!u.alive) continue;
      const cx = clamp(Math.floor(u.x / COLUMN), 0, 31);
      const cy = clamp(Math.floor(u.y / CELL), 0, HROWS - 1);
      occupied[u.side * HROWS + cy] |= 1 << cx;
    }
    this.drift = drift;
  }

  /** At the start of targeting, was any live unit of this side in a bin
   *  touching the box? False positives go through the usual exact checks. */
  private anyIn(side: Side, x0: number, x1: number, y0: number, y1: number): boolean {
    const left = clamp(Math.floor(x0 / COLUMN), 0, 31);
    const right = clamp(Math.floor(x1 / COLUMN), 0, 31);
    const mask = (-1 << left) & (-1 >>> (31 - right));
    const top = clamp(Math.floor(y0 / CELL), 0, HROWS - 1);
    const bottom = clamp(Math.floor(y1 / CELL), 0, HROWS - 1);
    const base = side * HROWS;
    for (let row = top; row <= bottom; row++) {
      if (this.occupied[base + row] & mask) return true;
    }
    return false;
  }

  /** gather() restricted to one side's units: the same ids in the same order as gather() minus the other side */
  private gatherSide(side: Side, x: number, y: number, r: number): number {
    const x0 = clamp(Math.floor((x - r) / CELL), 0, HCOLS - 1), x1 = clamp(Math.floor((x + r) / CELL), 0, HCOLS - 1);
    const y0 = clamp(Math.floor((y - r) / CELL), 0, HROWS - 1), y1 = clamp(Math.floor((y + r) / CELL), 0, HROWS - 1);
    let n = 0;
    const sc = this.scratch, head = this.sideHead, next = this.sideNext, base = side * (HCOLS * HROWS);
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++)
        for (let i = head[base + cy * HCOLS + cx]; i >= 0; i = next[i]) sc[n++] = i;
    return n;
  }

  /** gatherSide(side, x, y, r) over the same cells in the same order, minus whole cells that cannot hold a unit whose
   *  current position is inside the box [bx0, bx1] x [by0, by1]: a unit sits in the cell of its hash position and has
   *  drifted at most this.drift (per axis) since. Only valid while posSnapOk / posMoveOk; otherwise exactly gatherSide(). */
  private gatherSideBox(side: Side, x: number, y: number, r: number, bx0: number, bx1: number, by0: number, by1: number): number {
    if (!this.posSnapOk && !this.posMoveOk) return this.gatherSide(side, x, y, r);
    const x0 = clamp(Math.floor((x - r) / CELL), 0, HCOLS - 1), x1 = clamp(Math.floor((x + r) / CELL), 0, HCOLS - 1);
    const y0 = clamp(Math.floor((y - r) / CELL), 0, HROWS - 1), y1 = clamp(Math.floor((y + r) / CELL), 0, HROWS - 1);
    const m = this.drift + 1e-6;
    bx0 -= m; bx1 += m; by0 -= m; by1 += m;
    let n = 0;
    const sc = this.scratch, head = this.sideHead, next = this.sideNext, base = side * (HCOLS * HROWS);
    // edge rows/columns also hold anything filed from beyond the field, so they are unbounded outward
    for (let cy = y0; cy <= y1; cy++) {
      if ((cy > 0 && cy * CELL > by1) || (cy < HROWS - 1 && (cy + 1) * CELL < by0)) continue;
      for (let cx = x0; cx <= x1; cx++) {
        if ((cx > 0 && cx * CELL > bx1) || (cx < HCOLS - 1 && (cx + 1) * CELL < bx0)) continue;
        for (let i = head[base + cy * HCOLS + cx]; i >= 0; i = next[i]) sc[n++] = i;
      }
    }
    return n;
  }

  /** gatherSideBox() for the units within `need` of (x, y) */
  private gatherSideNear(side: Side, x: number, y: number, r: number, need: number): number {
    return this.gatherSideBox(side, x, y, r, x - need, x + need, y - need, y + need);
  }

  private capSeg = { d: 0, nx: 0, ny: 0, ax: 0, ay: 0 };
  /** closest distance between the core segments of two capsules, with the unit vector from A's point to B's point */
  private capsuleSep(A: Internal, B: Internal, a: SimUnit, b: SimUnit) {
    const ar = A.capAcross ? a.angle + Math.PI / 2 : a.angle, br = B.capAcross ? b.angle + Math.PI / 2 : b.angle;
    const ux = Math.cos(ar) * A.capS, uy = Math.sin(ar) * A.capS, vx = Math.cos(br) * B.capS, vy = Math.sin(br) * B.capS;
    // segments P(s) = a + s*u, Q(t) = b + t*v with s,t in [-1,1]
    const wx = a.x - b.x, wy = a.y - b.y;
    const uu = ux * ux + uy * uy, vv = vx * vx + vy * vy, uv = ux * vx + uy * vy;
    const uw = ux * wx + uy * wy, vw = vx * wx + vy * wy;
    const den = uu * vv - uv * uv;
    let sp = 0, tp = 0;
    if (uu < 1e-9 && vv < 1e-9) { sp = 0; tp = 0; }
    else if (uu < 1e-9) { tp = clamp(vw / vv, -1, 1); }
    else if (vv < 1e-9) { sp = clamp(-uw / uu, -1, 1); }
    else {
      sp = den > 1e-9 ? clamp((uv * vw - vv * uw) / den, -1, 1) : 0;
      tp = clamp((uv * sp + vw) / vv, -1, 1);
      sp = clamp((uv * tp - uw) / uu, -1, 1);
    }
    const px = a.x + ux * sp, py = a.y + uy * sp, qx = b.x + vx * tp, qy = b.y + vy * tp;
    let ddx = qx - px, ddy = qy - py;
    const dd = Math.sqrt(ddx * ddx + ddy * ddy);
    const r = this.capSeg;
    r.ax = px; r.ay = py;
    if (dd < 1e-6) { ddx = b.x - a.x; ddy = b.y - a.y; const l = Math.sqrt(ddx * ddx + ddy * ddy); if (l < 1e-6) { r.nx = 1; r.ny = 0; } else { r.nx = ddx / l; r.ny = ddy / l; } r.d = 0; }
    else { r.nx = ddx / dd; r.ny = ddy / dd; r.d = dd; }
    return r;
  }

  private separate(): void {
    const units = this.units;
    const ints = this.ints;
    const head = this.head, next = this.next, tail = this.tail;
    // positions mirrored into flat arrays (kept in sync with every push below) so distant pairs are rejected
    // before touching either unit's objects; snapX/snapY are free outside the goals + weapons phase
    const px = this.snapX, py = this.snapY, sq = this.sepQ, hx = this.hashX, hy = this.hashY;
    // D: largest per-axis drift of any live unit from the position its hash cell was built from. A unit filed in
    // cell (cx, cy) is within D of that cell's box, so whole cells farther than the contact reach + D from `a`
    // hold only pairs the distance pre-filter would reject anyway, and are skipped without walking them.
    let D = 0;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      px[i] = u.x; py[i] = u.y;
      if (u.alive) D = Math.max(D, Math.abs(u.x - hx[i]), Math.abs(u.y - hy[i]));
    }
    for (let i = 0; i < units.length; i++) {
      const a = units[i];
      if (!a.alive) continue;
      const A = ints[i];
      if (A.leapT >= 0) continue;
      const ccx = clamp(Math.floor(a.x / CELL), 0, HCOLS - 1), ccy = clamp(Math.floor(a.y / CELL), 0, HROWS - 1);
      const reach = Math.max(1, Math.ceil((A.bound + MAX_RADIUS + LANE_GAP) / CELL));
      // (the cells the original neighbourhood scan visits, in this row-major order)
      const rowLo = Math.max(0, ccy - reach), rowHi = Math.min(HROWS - 1, ccy + reach);
      const colLo = Math.max(0, ccx - reach), colHi = Math.min(HCOLS - 1, ccx + reach);
      // a pair is never pushed when its centres are this far apart: no branch below separates beyond both reaches
      // (or A's hold-formation spacing). Units that could be that close now sit in hash cells within that reach + D
      // of `a`, so only those cells are walked; the window is recomputed whenever `a` or D moves.
      const qi = sq[i], holdCap = A.hold ? Math.min(2.9, A.sepMin) * 0.95 : MIN_SEP;
      const far0 = Math.max(qi + this.maxSepQ + LANE_GAP, holdCap) * (1 + 1e-9) + 1e-6;
      let far = far0 + D;
      let wy1 = Math.min(rowHi, clamp(Math.floor((py[i] + far) / CELL), 0, HROWS - 1));
      let wx0 = Math.max(colLo, clamp(Math.floor((px[i] - far) / CELL), 0, HCOLS - 1));
      let wx1 = Math.min(colHi, clamp(Math.floor((px[i] + far) / CELL), 0, HCOLS - 1));
      for (let cy = Math.max(rowLo, clamp(Math.floor((py[i] - far) / CELL), 0, HROWS - 1)); cy <= wy1; cy++) {
        for (let cx = wx0; cx <= wx1; cx++) {
          const c = cy * HCOLS + cx;
          if (head[c] < 0 || tail[c] <= i) continue;
          for (let j = head[c]; j >= 0; j = next[j]) {
            if (j <= i) continue;
            const qx = px[j] - px[i], qy = py[j] - py[i], ql = Math.max(qi + sq[j] + LANE_GAP, holdCap, MIN_SEP) * (1 + 1e-9);
            if (qx * qx + qy * qy >= ql * ql) continue;
            const b = units[j];
            if (!b.alive || b.flying !== a.flying) continue;
            const B = ints[j];
            if (B.leapT >= 0) continue;
            if (A.strafe || B.strafe) {
              // jets fly past each other, but never stack in the same spot: a small soft keep-out (JET_SEP of the
              // combined radius) eases overlapping jets apart a little each tick without stopping them
              const jr = (a.stats.size >= 4 || b.stats.size >= 4 ? JET_SEP_BIG : JET_SEP) * (A.radius + B.radius);
              let jx = b.x - a.x, jy = b.y - a.y;
              const jd2 = jx * jx + jy * jy;
              if (jd2 >= jr * jr) continue;
              let jd = Math.sqrt(jd2);
              if (jd < 1e-6) { const ang = ((i * 7 + j * 13) % 16) * (TAU / 16); jx = Math.cos(ang); jy = Math.sin(ang); jd = 0; } else { jx /= jd; jy /= jd; }
              const push = (jr - jd) * 0.5 * JET_SEP_SOFT;
              a.x -= jx * push; a.y -= jy * push;
              b.x += jx * push; b.y += jy * push;
              px[i] = a.x; py[i] = a.y; px[j] = b.x; py[j] = b.y;
              D = Math.max(D, Math.abs(a.x - hx[i]), Math.abs(a.y - hy[i]), Math.abs(b.x - hx[j]), Math.abs(b.y - hy[j]));
              far = far0 + D;
              wy1 = Math.min(rowHi, clamp(Math.floor((py[i] + far) / CELL), 0, HROWS - 1));
              wx0 = Math.max(colLo, clamp(Math.floor((px[i] - far) / CELL), 0, HCOLS - 1));
              wx1 = Math.min(colHi, clamp(Math.floor((px[i] + far) / CELL), 0, HCOLS - 1));
              continue;
            }
            let dx = b.x - a.x, dy = b.y - a.y;
            // Ease the clearance in as columns depart. Keep static and
            // waiting deployments still. Same-squad files use a narrower
            // interval than independently manoeuvring blocks.
            const friendly = a.side === b.side && !A.isStatic && !B.isStatic
              && A.stance !== 'holdPos' && B.stance !== 'holdPos';
            const marched = friendly ? Math.min(1, (a.odometer + b.odometer) * .33) : 0;
            // Independent formations already have their own ordered pitch.
            // Extra clearance is for traffic and escorts sharing a leader.
            const formed = (A.block === B.block || (A.hold && B.hold)) && A.escortBlock < 0 && B.escortBlock < 0;
            const gap = marched * (formed ? 0 : A.block === B.block ? .42 : LANE_GAP)
              * (A.meleeOnly || B.meleeOnly ? .38 : 1);
            let rr = A.radius + B.radius + gap;
            let d2 = dx * dx + dy * dy;
            if (A.elong || B.elong) {
              // capsule vs capsule: separate along the closest points of the two core segments; squadmates holding
              // formation also keep the formation pitch between centres, like round hulls (long hulls used to close
              // up to touching once in range, whatever spacing the block was deployed with)
              const sp = A.hold && B.hold && A.block === B.block ? Math.min(2.9, A.sepMin) * 0.95 : 0;
              const bb = Math.max(A.bound + B.bound + gap, sp);
              if (d2 >= bb * bb) continue;
              const cd = this.capsuleSep(A, B, a, b);
              if (cd.d < A.capR + B.capR + gap) {
                rr = A.capR + B.capR + gap;
                dx = cd.nx * cd.d; dy = cd.ny * cd.d; d2 = cd.d * cd.d;
              } else if (d2 < sp * sp) rr = sp; // apart along the centre line
              else continue;
            } else {
              if (A.hold && B.hold && A.block === B.block) {
                let pitch = Math.min(2.9, A.sepMin) * .95;
                if (friendly && !a.flying && A.escortBlock >= 0 && !A.meleeOnly && rr < pitch) {
                  // Let a braking guard hold its ground through small
                  // station errors. Keep the full response at contact.
                  const speed2 = Math.min(A.lvx*A.lvx + A.lvy*A.lvy, B.lvx*B.lvx + B.lvy*B.lvy);
                  if (speed2 < 1) pitch -= (1-speed2) * clamp(Math.sqrt(d2)-rr, 0, .4);
                }
                rr = Math.max(rr, pitch);
              } else if (a.side === b.side) rr = Math.max(rr, MIN_SEP); // free-moving units still keep a little room
              if (d2 >= rr * rr) continue;
            }
            let d = Math.sqrt(d2);
            if (d < 1e-6) {
              // deterministic nudge
              const ang = ((i * 7 + j * 13) % 16) * (TAU / 16);
              dx = Math.cos(ang); dy = Math.sin(ang); d = 1;
            } else { dx /= d; dy /= d; }
            // A screening line can be closing on advancing armor from both
            // ends. Restore a little more of its ordered interval per tick
            // before the next pair pushes the same file inward again.
            const spaced = A.hold && B.hold && A.block === B.block && A.sepMin > 2;
            // Two closing assault drives can each use their last stride
            // on the same tick. Keep their working ends outside the hulls.
            const impact = a.side !== b.side && (A.meleeOnly || B.meleeOnly);
            const overlap = (rr - d) * (impact ? .94 : spaced ? .65 : .5);
            const tm = A.mass + B.mass;
            const ka = B.mass / tm, kb = A.mass / tm;
            a.x -= dx * overlap * ka; a.y -= dy * overlap * ka;
            b.x += dx * overlap * kb; b.y += dy * overlap * kb;
            px[i] = a.x; py[i] = a.y; px[j] = b.x; py[j] = b.y;
            D = Math.max(D, Math.abs(a.x - hx[i]), Math.abs(a.y - hy[i]), Math.abs(b.x - hx[j]), Math.abs(b.y - hy[j]));
            far = far0 + D;
            wy1 = Math.min(rowHi, clamp(Math.floor((py[i] + far) / CELL), 0, HROWS - 1));
            wx0 = Math.max(colLo, clamp(Math.floor((px[i] - far) / CELL), 0, HCOLS - 1));
            wx1 = Math.min(colHi, clamp(Math.floor((px[i] + far) / CELL), 0, HCOLS - 1));
            if (a.side !== b.side && !a.flying) {
              if (A.crush && A.crushCd <= 0 && b.stats.size < a.stats.size && !B.hover) {
                A.crushCd = CRUSH_EVERY;
                this.dmgSrc = a.id;
                this.damage(b, CRUSH_DMG * a.stats.size, 0.5, 1, a.side, 'crush', b.x, b.y);
                this.dmgSrc = -1;
              } else if (B.crush && B.crushCd <= 0 && a.stats.size < b.stats.size && !A.hover) {
                B.crushCd = CRUSH_EVERY;
                this.dmgSrc = b.id;
                this.damage(a, CRUSH_DMG * b.stats.size, 0.5, 1, b.side, 'crush', a.x, a.y);
                this.dmgSrc = -1;
              }
            }
          }
        }
      }
    }
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;
      const r = ints[i].radius;
      u.x = clamp(u.x, r, FIELD_W - r);
      u.y = clamp(u.y, r, FIELD_H - r);
    }
  }

  // ---------------------------------------------------------------- end

  private sideValue(side: Side): number {
    let v = 0;
    for (const u of this.units) if (u.alive && u.side === side) v += u.stats.unitCost * (u.hp / u.maxHp);
    return v;
  }

  /** Can any living unit of `side` still hurt a living enemy? (Static units only count with an enemy in range.) */
  private sideCanHit(side: Side): boolean {
    let enemyG = false, enemyA = false;
    for (const u of this.units) if (u.alive && u.side !== side) { if (u.flying) enemyA = true; else enemyG = true; }
    for (let i = 0; i < this.ints.length; i++) {
      const I = this.ints[i];
      const u = I.u;
      if (!u.alive || u.side !== side) continue;
      if (!((I.canHitA && enemyA) || (I.canHitG && enemyG) || (I.crush && enemyG))) continue;
      if (!I.isStatic) return true;
      for (const w of I.wpns) if (w && w.heal <= 0 && this.findTarget(u, w) >= 0) return true;
    }
    return false;
  }

  /** One unit's combat record so far (SimUnit.id). */
  unitTally(id: number): Readonly<UnitTally> {
    return this.tallies[id];
  }

  /** Damage this block (all its squad units) has dealt to enemies so far, shields included. */
  blockDamage(side: Side, uid: number): number {
    return this.blockDmg.get(side * 1e6 + uid) ?? 0;
  }

  private finish(winner: Side | -1): void {
    this.done = true;
    this.winner = winner;
    this.events.push({ t: 'end', winner });
  }

  private checkEnd(): void {
    if (this.input.tug) {
      const [c0, c1] = this.cores;
      const d0 = c0 >= 0 && !this.units[c0].alive, d1 = c1 >= 0 && !this.units[c1].alive;
      if (d0 || d1) this.finish(d0 && d1 ? -1 : d0 ? 1 : 0);
      return;
    }
    let a0 = 0, a1 = 0;
    for (const u of this.units) if (u.alive) { if (u.side === 0) a0++; else a1++; }
    if (a0 === 0 || a1 === 0) {
      this.finish(a0 === 0 && a1 === 0 ? -1 : a0 === 0 ? 1 : 0);
      return;
    }
    const stalled = this.tick % STALL_CHECK_EVERY === 0 && this.projs.length === 0 && !this.sideCanHit(0) && !this.sideCanHit(1);
    if (this.tick >= MAX_TICKS || stalled || this.tick - this.activeTick > QUIET_END) {
      const v0 = this.sideValue(0), v1 = this.sideValue(1);
      this.finish(v0 > v1 * 1.1 ? 0 : v1 > v0 * 1.1 ? 1 : -1);
    }
  }

  summary(): BattleSummary {
    const survivors: [number[], number[]] = [[], []];
    const total: Map<number, number>[] = [new Map(), new Map()];
    const alive: Map<number, number>[] = [new Map(), new Map()];
    for (const u of this.units) {
      total[u.side].set(u.uid, (total[u.side].get(u.uid) ?? 0) + 1);
      if (u.alive) {
        if (!alive[u.side].has(u.uid)) survivors[u.side].push(u.uid);
        alive[u.side].set(u.uid, (alive[u.side].get(u.uid) ?? 0) + 1);
      }
    }
    const aliveFraction: [Record<number, number>, Record<number, number>] = [{}, {}];
    for (const sd of [0, 1] as const) for (const uid of survivors[sd]) aliveFraction[sd][uid] = alive[sd].get(uid)! / total[sd].get(uid)!;
    return {
      aliveFraction,
      winner: this.winner, ticks: this.tick, survivors,
      damageDealt: [Math.round(this.damageDealt[0]), Math.round(this.damageDealt[1])],
    };
  }
}

/** Run to completion headlessly. */
export function runBattle(input: BattleInput): BattleSummary {
  const b = new Battle(input);
  while (!b.done) b.step();
  return b.summary();
}
