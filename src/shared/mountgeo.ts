// Mount geometry shared by the sim (server + client) and the unit art. Pure data + math: no DOM / canvas.
//
// Hardpoint positions are fractions of the footprint (X = length along the facing, Y = width across; square
// chassis X = Y = S) in the hull-local frame: +x = forward (nose), +y = right.
// These rest poses are gameplay anchors. Only the client has a current weapon pose,
// so it projects each discharge from the animated barrel into the simulation path.

import { CHASSIS_BY_ID, MOBILITY_BY_ID, MODULE_BY_ID, MODULES, MOUNT_RANK } from './parts.ts';
import { assaultRig } from './assault.ts';
import { outboardStations } from './outriggers.ts';
import { titanJoint } from './titanJoints.ts';
import { weaponD } from './weaponsize.ts';
import type { ChassisDef, Design, ModuleDef, MountClass } from './types.ts';

type Pt = [number, number];

/** Mount points per chassis id, fractions of S (chassis whose shape has no footprint-frame table, see FOOT_MOUNTS). */
export const MOUNT_PTS: Record<string, [number, number][]> = {
  scout: [[0.02, 0]],
  drone: [[0.04, 0]],
  raider: [[0.13, -0.2], [0.13, 0.2]],
  warden: [[0.05, 0], [-0.25, 0.15]],
  striker: [[-0.02, -0.25], [-0.02, 0.25], [0.22, 0]],
  longarm: [[0.04, 0]],
  aegis: [[0.06, 0], [-0.22, 0]],
  gunship: [[-0.03, -0.28], [-0.03, 0.28]],
  bastion: [[0.06, 0], [-0.24, -0.25], [-0.24, 0.25]],
  colossus: [[0.0, -0.31], [0.0, 0.31], [0.18, 0], [-0.24, 0]],
  // giants / titans: turrets sit ON the hull with clear deck between them (hull dominates the silhouette)
  goliath: [[0.08, 0], [-0.07, -0.34], [-0.07, 0.34], [-0.31, 0]],
  leviathan: [[0.27, 0], [-0.28, 0], [0.0, -0.205], [0.0, 0.205]],
  carrier: [[0.33, 0], [-0.07, -0.31], [-0.37, -0.25], [-0.37, 0.25]],
  // titan walker: T on the right forearm, G on the left forearm, heavies on the shoulder blades, M on the backpack
  titan: [[0.15, 0.37], [0.15, -0.37], [-0.115, -0.165], [-0.115, 0.165], [-0.34, 0]],
  citadel: [[0.22, -0.26], [0.22, 0.26], [-0.27, 0], [-0.39, -0.39], [-0.39, 0.39], [0.45, 0]],
  // odd shapes: turrets sit where the anatomy carries them (forelimbs, arms, claws, tail tip, spine segments)
  mantis: [[0.31, -0.165], [0.31, 0.165]],
  strider: [[0.32, 0.335], [0.32, -0.335], [-0.04, -0.3]],
  arachnid: [[-0.16, -0.115], [-0.16, 0.115]],
  crab: [[0.33, -0.39], [0.33, 0.39], [-0.04, 0]],
  saucer: [[0.11, -0.19], [0.11, 0.19], [-0.215, 0]],
  deltawing: [[0.02, 0], [-0.22, -0.25], [-0.22, 0.25]],
  warlord: [[-0.04, -0.3], [0.32, 0.36], [0.32, -0.36], [-0.28, 0]],
  scorpion: [[-0.42, -0.28], [0.5, -0.29], [0.5, 0.29]],
  centipede: [[0.22, 0], [0.085, 0], [-0.055, 0], [-0.195, 0]],
  broodmother: [[-0.19, 0], [0.26, 0], [-0.05, -0.25], [-0.05, 0.25], [-0.41, 0]],
  arachne: [[-0.22, 0], [0.24, -0.15], [0.24, 0.15], [-0.43, 0]],
  carriage: [[-0.146, 0]],
  hunter: [[0.08, 0], [-0.25, 0]],
  riot: [[-0.13, -0.15], [-0.13, 0.15]],
  interceptor: [[-0.05, -0.2], [-0.05, 0.2]],
  siegeplat: [[0.02, -0.15], [0.02, 0.15]],
  juggernaut: [[-0.04, 0], [-0.3, 0.2]],
  bomberhull: [[0.24, 0], [-0.1, -0.3], [-0.1, 0.3]],
};

/** Footprint-frame hardpoints per chassis SHAPE, fractions of (X, Y) (take precedence over
 *  MOUNT_PTS). Part-riding ones are overwritten from the part's weapon point (PART_REST). */
export const FOOT_MOUNTS: Record<string, Pt[]> = {
  long: [[-0.17, 0]],
  // striker: the hero weapon stands on the torso at the centre (the other M rides it as a pod), utility over the prow
  cross: [[-0.06, -0.05], [-0.06, 0.05], [0.3, 0]],
  airframe: [[0.04, -0.37], [0.04, 0.37]],
  delta: [[0.12, 0], [-0.22, -0.28], [-0.22, 0.28]],
  interceptor: [[-0.06, -0.3], [-0.06, 0.3]],
  strikejet: [[0.06, 0], [-0.1, -0.33], [-0.1, 0.33]],
  stratobomber: [[0.28, 0], [0.08, 0], [-0.22, 0], [-0.46, 0]],
  // giant / titan bombers: bays down the belly (bombs drop in a stick), defensive guns at nose, tail and waist
  strategic: [[0.22, 0], [0.07, 0], [-0.08, 0], [-0.23, 0], [0.42, 0], [-0.47, 0]],
  superfortress: [[0.25, 0], [0.09, 0], [-0.07, 0], [-0.23, 0], [0.0, -0.2], [0.0, 0.2], [0.44, 0], [-0.47, 0], [-0.14, -0.4], [-0.14, 0.4]],
  // airship: the bow gun on the keel's nose, four keel bays clustered amidships (a hovering bomber drops from right
  // over its target, so every bay must reach it from there), gun blisters on the two gasbags
  airship: [[0.3, 0], [0.08, -0.1], [0.08, 0.1], [-0.08, -0.1], [-0.08, 0.1], [-0.28, -0.3], [-0.28, 0.3]],
  heavyheli: [[0.42, 0], [-0.02, 0.36], [-0.02, -0.36]],
  bomber: [[0.33, 0], [0.0, -0.3], [0.0, 0.3]],
  carrier: [[0.24, 0], [-0.2, 0.0], [-0.1, -0.33], [-0.1, 0.33]],
  leviathan: [[0.325, 0], [-0.325, 0], [0.0, -0.3], [0.0, 0.3]],
  goliath: [[0.15, 0], [-0.16, -0.37], [-0.16, 0.37], [-0.34, 0]],
  titan: [[0.02, -0.3], [0.02, 0.3], [0.38, 0], [-0.34, 0]],
  mantis: [[0.3, -0.27], [0.3, 0.27]],
  crab: [[0.3, -0.4], [0.3, 0.4], [-0.08, 0]],
  warlord: [[-0.12, 0.26], [0.06, -0.39], [0.06, 0.39], [-0.1, -0.26]],
  mech: [[-0.105, -0.29], [0.04, -0.37], [0.04, 0.37]],
  scorpion: [[-0.33, -0.27], [0.47, -0.3], [0.47, 0.3]],
  centipede: [[0.2, 0], [0.04, 0], [-0.12, 0], [-0.28, 0]],
  broodmother: [[-0.06, 0], [0.34, 0], [-0.08, -0.24], [-0.08, 0.24], [-0.38, 0]],
  arachne: [[-0.06, 0], [0.22, -0.16], [0.22, 0.16], [-0.38, 0]],
  riot: [[-0.12, -0.2], [-0.12, 0.2]],
  juggernaut: [[-0.14, 0], [-0.3, 0.2]],
  siegeplat: [[0.2, 0], [-0.16, 0]],
  hunter: [[0.12, 0], [-0.3, 0]],
  // titan walker (torso: weapons drawn where the torso carries them): titan gun on the right shoulder (edge slot, a fist
  // hangs on the right arm), giant gun on the left forearm, mediums on the left pauldron and the backpack
  colossal: [[0.2, 0.38], [0.04, -0.38], [-0.06, -0.3], [-0.36, -0.12], [-0.36, 0.12]],
  citadel: [[0.22, -0.26], [0.22, 0.26], [-0.27, 0], [-0.39, -0.39], [-0.39, 0.39], [0.45, 0]],
  // lance: the titan gun in its keel between the trunnion cheeks (centreline), the medium on the command tower behind
  // the breech; monolith: the giant gun in the casemate's front slot, the medium on the rear-right corner tower
  lance: [[0.06, 0], [-0.38, 0]],
  monolith: [[0.14, 0], [-0.235, 0.21]],
  petrel: [[0.145, 0]],
  jackal: [[0.14, 0], [-0.32, 0]],
  mastiff: [[0.125, 0], [-0.33, -0.21], [-0.33, 0.21]],
  monitor: [[0.196, 0], [-0.19, -0.32], [-0.19, 0.32]],
  pod: [[-0.04, 0]],
  box: [[0.06, -0.24], [0.06, 0.24]],
  hex: [[0.04, 0], [-0.24, 0]],
  round: [[-0.02, 0], [-0.39, 0]],
};

// The Backstop's four hips straddle a slewing ring just ahead of centre.
export const backstopPivot = .06;
// The Bastion slews between the long front skid and short rear bogie.
export const bastionPivot = -.275;

// Alternate the two firing lanes while keeping the bogies on the spine.
export const trainLane = (car:number) => car%2 ? .19 : -.19;
export const trainSeats = [.195, 0, -.195, -.39];
// Wheel centers in fractions of hull length, for the carriage frame.
export const carriageAxles = [-.339, -.061, .319];

/** Rest-pose positions (hull-local cells) of mounts riding animated parts on footprint frames, per chassis id and
 *  mount index (null = not part-riding). Check these against the actual frame when moving a station. */
export const PART_REST: Record<string, (Pt | null)[]> = {
  mantis: [[0.498, -0.29500000000000004], [0.498, 0.29500000000000004]],
  strider: [null, [0.2, -0.544], [0.2, 0.544]],
  // The legacy crawler's crossbeam scales to fit the narrower footprint.
  // Production fire control uses the offset gun or central wrist below.
  crab: [-1,1].map<Pt|null>(side => {
    const [w,l] = CHASSIS_BY_ID.get('crab')!.art!;
    const k = Math.min(l / 2, w / 3);
    return [(.86 - .16) * k, side * 1.02 * k];
  }).concat(null),
  warlord: [null, [0.10500000000000001, -1.3399999999999999], [0.10500000000000001, 1.3399999999999999], null],
  scorpion: [[-1.54, -0.798], [1.83, -0.99], [1.83, 0.99]],
  centipede: trainSeats.map((x,i) => {
    const [width,length]=CHASSIS_BY_ID.get('centipede')!.art!;
    return [x*length, trainLane(i)*width] as Pt;
  }),
};

export const RANK: Record<MountClass, number> = { S: 1, M: 2, L: 3, XL: 4 };
/** frames whose mounts ride animated anatomy (limbs, claws, tails): hardpoints are fixed to the part */
export const PART_SHAPES = new Set(['mantis', 'mech', 'warlord', 'arachnid', 'broodmother', 'arachne', 'crab', 'saucer', 'scorpion', 'centipede']);

/** Hardpoint points (fractions of X, Y) for a chassis: footprint frame table, else per-chassis table, else a grid. */
export function hardpointsOf(chassis: ChassisDef): Pt[] {
  return FOOT_MOUNTS[chassis.shape] ?? MOUNT_PTS[chassis.id] ?? chassis.mounts.map((_, i, a) => [0.05 - 0.25 * Math.floor(i / 2), a.length === 1 ? 0 : (i % 2 ? 0.2 : -0.2)] as Pt);
}

// Forward tooling has its own mounting geometry. The Scout, for
// example, trades its roof weapon for a ram bolted to both front rails.
export function meleeSlots(chassis: ChassisDef): boolean[] {
  const n = assaultRig(chassis.id)?.stations ?? 0;
  return chassis.mounts.map((_, i) => i < n);
}

/** perm[i] = hardpoint index module i occupies. Sockets are fixed by the chassis: the part the player puts in socket i
 *  sits on hardpoint i (its class and edge/melee eligibility come from that same hardpoint), never re-shuffled by role. */
export function mountPerm(chassis: ChassisDef, _pts: Pt[], _mods: (ModuleDef | null)[]): number[] {
  return chassis.mounts.map((_, i) => i);
}

/** Melee tools (saws, prods, claws, rams...) sit at the hull's front edge so the tool reaches out ahead of it, not on a
 *  mid-deck gun mount. x is hull-local cells (+x forward), X the footprint length. Anatomical frames keep their points. */
export function meleeFront(mod: ModuleDef | null, x: number, X: number): number {
  return mod && mod.kind === 'weapon' && mod.projectile === 'melee' ? Math.max(x, 0.3 * X) : x;
}

/** How much of its footprint a hull's body fills on the battlefield, by size class. Footprints (deploy grid, squad
 *  slots) stay whole cells; the body inside them is drawn and simulated at this scale, so light squads have room
 *  between troopers and big hulls are small next to their weapon ranges. Sim hit shapes, mount origins and the battle
 *  models all scale by it; the designer shows the art at full size. */
export const bodyScale = (size: number) => (size <= 1 ? 0.7 : 0.78);
/** Hull half-extent per footprint cell in the sim (radius = hullK * sqrt(fw * fh); boxes hullK * fw x hullK * fh). */
export const hullK = (size: number) => 0.45 * bodyScale(size);

/** Unit-size factor on turret diameters: a bigger hull carries a slightly bigger mount for the same weapon. */
export const unitK = (S: number) => (S >= 5 ? 1.12 : S >= 4 ? 1.06 : 1 + 0.12 * (S - 1));

/** Middle of each class's turret housing band (reference cells; render weaponsize.ts BAND_D). */
const CLASS_D_MID: Record<MountClass, number> = { S: 0.32, M: 0.52, L: 0.85, XL: 1.06 };
/** Approximate turret housing diameter (cells) of a module class on a hull of size S. The exact drawn size also
 *  depends on calibre / overlap clearing (render-only); the sim uses half of this as a weapon's muzzle reach. */
export const approxTurretD = (cls: MountClass, S: number) => CLASS_D_MID[cls] * unitK(S);

/** Box [w across, l along] in cells the chassis art (and its hardpoints) is laid out in: ChassisDef.art, else the
 *  footprint, else size x size. The footprint itself (collisions, deploy blocks) stays ChassisDef.footprint. */
export const artBox = (c: ChassisDef): [number, number] => c.art ?? c.footprint ?? [c.size, c.size];

const offCache = new Map<string, { x: number; y: number }[]>();

/**
 * Rest-pose mount centres in hull-local cells (+x = forward, +y = right), one per design mount slot: the same
 * values as the render's `layoutOf(design).mounts[i].x/.y`. Rotate by the hull angle and add the unit position for
 * the world point: (ux + cos(a) * x - sin(a) * y, uy + sin(a) * x + cos(a) * y). Cached per design key; do not mutate.
 */
export function mountOffsets(d: Design): { x: number; y: number }[] {
  const key = `${d.chassis}|${d.mounts.map((m) => m ?? '-').join(',')}`;
  let out = offCache.get(key);
  if (out) return out;
  const chassis = CHASSIS_BY_ID.get(d.chassis) ?? CHASSIS_BY_ID.get('scout')!;
  const [Y, X] = artBox(chassis);
  const pts = hardpointsOf(chassis);
  const mods = chassis.mounts.map((_, i) => { const id = d.mounts[i] ?? null; return id ? MODULE_BY_ID.get(id) ?? null : null; });
  const perm = mountPerm(chassis, pts, mods);
  const rest = FOOT_MOUNTS[chassis.shape] && PART_SHAPES.has(chassis.shape) ? PART_REST[chassis.id] : undefined;
  out = chassis.mounts.map((_, i) => {
    const r = rest?.[i];
    if (r) return { x: r[0], y: r[1] };
    const p = pts[perm[i]] ?? [0, 0];
    return { x: PART_SHAPES.has(chassis.shape) ? p[0] * X : meleeFront(mods[i], p[0] * X, X), y: p[1] * Y };
  });
  offCache.set(key, out);
  return out;
}

// ---- where the 3D model draws each module, and so where the sim fires it from -------------------------------------
// The 3D units (client/proto3d/units3d.ts) build every hull round its main weapon: the hero takes the hull's primary
// seat, the secondary weapons of a small / medium hull ride the hero turret as pods on its flanks, and a module whose
// housing would clash with another moves to the nearest clear spot. drawnSeats() is that placement, shared so the
// battle sim, the range tools and the renderer agree on where every gun is.

/** drawn housing diameter (cells) per weapon class on ground hulls: the same weapon is the same size on every hull */
export const DRAW_D: Record<MountClass, number> = { S: 0.75, M: 1.5, L: 2.64, XL: 4.08 };
/** hulls with a mech torso (client chassis registerTorso): the upper body twists with the guns and the chassis says
 *  where on it each weapon hangs. Kept here as data so the server's sim sees the same list as the client */
export const TORSO_HULLS = new Set(['raider', 'aegis', 'mantis', 'arachnid', 'crab', 'saucer', 'juggernaut', 'broodmother', 'titan', 'arachne', 'lance', 'monolith']);

export interface Seats {
  /** the main weapon's slot (biggest housing, first of a tie), -1 without weapons */
  hero: number;
  /** standing module centres (cells, x forward, y right) per slot, null for empty slots and pods */
  pos: ({ x: number; y: number } | null)[];
  /** pod index on the hero turret per slot (-1 = not a pod) */
  pod: number[];
  /** drawn housing radius per slot (0 = empty) */
  r: number[];
  /** drawn as an aircraft (fixed hardpoint guns); a lifted titan is not */
  flying: boolean;
  torso: boolean;
  /** Lateral displacement from a common rotating saddle to each twin receiver. */
  twin?: number;
  /** Logical slot -> physical limb for mirrored wrist pairs. */
  limbs?: number[];
}

const seatCache = new Map<string, Seats>();
/** class a module is drawn at in slot i (a utility in a smaller hardpoint shrinks to the slot) */
const drawCls = (ch: ChassisDef, mod: ModuleDef, i: number): MountClass => {
  const sl = ch.mounts[i];
  return sl && mod.kind !== 'weapon' && RANK[mod.mount] > RANK[sl] ? sl : mod.mount;
};

/** These walkers have independent forearm and shoulder bearings. The arms
 *  sit below the shoulder sweep, so projected overlap needs no scaling. */
export const independentArms = (id: string) => id === 'strider' || id === 'warlord';
export const unitWeaponScale = (S: number) => unitK(S) * (S > 2 ? 1 + 0.22 * (S - 2) : 1);

function armRadius(ch: ChassisDef, mod: ModuleDef, i: number, armed: boolean): number {
  const r = weaponD(mod, drawCls(ch, mod, i)) * unitWeaponScale(ch.size) / 2;
  if (mod.kind !== 'weapon') return r * (armed ? 0.7 : 0.9);
  if (mod.projectile === 'melee') return r;
  // The Warlord's broad pauldrons carry a larger bearing than the wrist.
  // Leave the inner shoulder edge clear of the helmet as the turret slews.
  if (ch.id === 'warlord') {
    if (i === 0) return Math.min(0.55, r * 1.59);
    if (i === 3) return Math.min(0.42, r * 1.38);
    return Math.min(0.62, r * 2.12);
  }
  if (i === 0) return Math.min(r * 1.1, artBox(ch)[0] * 0.158);
  if (i <= 2) return Math.min(r * 1.86, Math.max(r, 0.316));
  return r * 0.94;
}

/** The 3D model's seat for every module of a design (see the section comment). Cached per design; do not mutate. */
export function drawnSeats(d: Design): Seats {
  const key = `${d.chassis}|${d.mobility}|${d.mounts.map((m) => m ?? '-').join(',')}`;
  let out = seatCache.get(key);
  if (out) return out;
  const ch = CHASSIS_BY_ID.get(d.chassis) ?? CHASSIS_BY_ID.get('scout')!;
  const mob = MOBILITY_BY_ID.get(d.mobility);
  // a titan-class ground hull lifted into the air keeps its anatomy and class-size turning guns (units3d liftedTitan);
  // only real aircraft use fixed hardpoint guns
  const flying = ((ch.domain ?? 'ground') !== 'ground' || mob?.kind === 'air') && !(ch.size >= 5 && (ch.domain ?? 'ground') === 'ground');
  const torso = !flying && TORSO_HULLS.has(ch.id);
  const offs = mountOffsets(d);
  const mods = ch.mounts.map((_, i) => { const id = d.mounts[i] ?? null; return id ? MODULE_BY_ID.get(id) ?? null : null; });
  const r = mods.map((m, i) => (!m ? 0 : m.kind === 'weapon' ? DRAW_D[drawCls(ch, m, i)] / 2 : Math.min(DRAW_D[drawCls(ch, m, i)] * 0.6, 1.2) / 2));
  if(ch.id==='goliath'){
    // Size the outboard collar to its remaining lane before drawing either
    // the socket in the editor or the comparison rig's weapon assembly.
    const edge=ch.footprint![0]/(2*bodyScale(ch.size));
    trackedOffsets(d)?.forEach((p,i)=>{
      if(p.y)r[i]=Math.min(r[i],(edge-Math.abs(p.y))/1.1);
    });
  }
  let hero = -1;
  mods.forEach((m, i) => { if (m && m.kind === 'weapon' && (hero < 0 || weaponD(m) > weaponD(mods[hero]!))) hero = i; });
  const pod = mods.map(() => -1);
  if (ch.id === 'centipede') {
    // The tractor has no turret. Empty cars stay in place when a slot is vacant.
    out = { hero, pod, r, flying, torso, pos: offs.map((o,i) => mods[i] ? { ...o } : null) };
    seatCache.set(key, out);
    return out;
  }
  const guns = mods.flatMap((m, i) => m?.kind === 'weapon' ? [i] : []);
  if (flying && (ch.id === 'carrier' || ch.id === 'dreadnought')) {
    // Use the same ordering as the airframe. The two decks assign
    // independent ordinals, even when a service module fills slot zero.
    const [w,l] = artBox(ch);
    const slots = guns.map(i=>({slot:i,mod:mods[i]!})).sort(({mod:a},{mod:b})=>
      MOUNT_RANK[b.mount]-MOUNT_RANK[a.mount] || b.weight-a.weight || a.id.localeCompare(b.id));
    const seats = outboardStations(ch.id,slots.map(({mod})=>mod),d.mobility);
    const pos = offs.map((o,i)=>mods[i] ? { ...o } : null);
    for(const [i,{slot}] of slots.entries()){
      const station=seats[i]!;
      pos[slot]={x:l*station.seat[0]+w*station.scale*.082,y:w*station.seat[2]};
    }
    out = { hero, pos, pod, r, flying, torso };
    seatCache.set(key, out);
    return out;
  }
  const matched = guns.length === 2 && mods[guns[0]] === mods[guns[1]];
  // Reassign complete banks, never individual barrels. Keep equipment in
  // its original position where possible and swap displaced modules into
  // the freed seats. The logical design order stays intact for the sim.
  const bank = (order: number[], targets: number[]) => {
    const slots = mods.map((_, i) => i);
    order.forEach((i, k) => {
      const j = slots.indexOf(targets[k]);
      [slots[i], slots[j]] = [slots[j], slots[i]];
    });
    return slots.map((j, i) => mods[i] ? { ...offs[j] } : null);
  };
  if ((ch.id === 'citadel' || ch.id === 'superfortress') && guns.length === 4) {
    const pair = guns.filter(i => mods[i] === mods[hero]).slice(0, 2);
    const second = guns.filter(i => !pair.includes(i));
    if (pair.length === 2 && mods[second[0]] === mods[second[1]]) {
      const targets = ch.id === 'citadel' ? [0, 1, 3, 4]
        : mods[second[0]]!.mount === 'S' ? [4, 5, 8, 9] : [4, 5, 0, 1];
      out = { hero, pod, r, flying, torso, pos: bank([...pair, ...second], targets) };
      seatCache.set(key, out);
      return out;
    }
  }
  if (matched && ['strikejet', 'deltawing', 'bomberhull', 'heavyheli', 'scorpion'].includes(ch.id)) {
    out = { hero, pod, r, flying, torso, pos: bank(guns, [1, 2]) };
    seatCache.set(key, out);
    return out;
  }
  if (!flying && independentArms(ch.id)) {
    // A matched battery occupies the two forearms even when the player
    // picked the shoulder socket first. Exchange its equipment with that
    // of the vacant wrist, preserving logical indices for firing and refits.
    const limbs = mods.map((_, i) => i);
    if (matched) {
      const free = [1, 2].filter(i => !guns.includes(i));
      for (const i of guns) if (i !== 1 && i !== 2) {
        const j = free.shift()!;
        limbs[i] = j; limbs[j] = i;
      }
    }
    const pos = limbs.map((j, i) => mods[i] ? { ...offs[j] } : null);
    const radii = mods.map((m, i) => m ? armRadius(ch, m, limbs[i], hero >= 0) : 0);
    out = { hero, pos, pod, r: radii, flying, torso, limbs };
    seatCache.set(key, out);
    return out;
  }
  if (!flying && (torso || (ch.size <= 3 && !PART_SHAPES.has(ch.shape))) && hero >= 0) {
    let n = 0;
    const max = torso ? 6 : 3;
    mods.forEach((m, i) => { if (n < max && i !== hero && m && m.kind === 'weapon' && offs[i]) pod[i] = n++; });
  }
  const pos = offs.map((o, i) => (o && mods[i] && pod[i] < 0 ? { x: o.x, y: o.y } : null));
  const saddle = !flying && !torso && ch.size <= 3 && !PART_SHAPES.has(ch.shape);
  let twin: number | undefined;
  if (saddle && matched) {
    // Fit both breeches inside the shoulder width. The hull supports the
    // shared bearing at its centre, and the two fire lanes straddle it.
    const radius = Math.min(r[hero], artBox(ch)[0] * 0.245);
    for (const i of guns) r[i] = radius;
    twin = radius * 1.035;
  }
  if (!flying && !torso && hero >= 0 && pos[hero]) {
    // the hero takes the primary socket (biggest class, first of a tie); the module that was there takes its slot
    let prim = -1;
    ch.mounts.forEach((c, i) => { if (offs[i] && pod[i] < 0 && (prim < 0 || RANK[c] > RANK[ch.mounts[prim]!])) prim = i; });
    if (prim >= 0 && prim !== hero && RANK[ch.mounts[prim]!] >= RANK[ch.mounts[hero]!]) {
      const t = pos[prim] ?? { x: offs[prim]!.x, y: offs[prim]!.y };
      if (pos[prim]) pos[prim] = pos[hero];
      pos[hero] = t;
    }
    if (saddle) pos[hero]!.y = 0;
    if (ch.id === 'scorpion' && d.mobility === 'spider' && guns.length === 1) pos[hero] = { x: backstopPivot, y: 0 };
    if (ch.id === 'bastion' && d.mobility === 'treads' && (guns.length === 1 || matched)) pos[hero] = { x: bastionPivot, y: 0 };
    const stand = pos.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
    const clash = (i: number, x: number, y: number) => stand.some((j) => {
      if (i === j) return false;
      const dy = Math.abs(pos[j]!.y - y);
      return Math.hypot(pos[j]!.x - x, j === hero && twin ? Math.max(0, dy - twin) : dy) < 0.9 * (r[i] + r[j]);
    });
    // move the smaller module of a clashing pair (never the hero); candidates on a grid over the hull, inside its outline
    const [W, L] = artBox(ch);
    for (const i of [...stand].sort((a, b) => r[a] - r[b])) {
      if (i === hero || !clash(i, pos[i]!.x, pos[i]!.y)) continue;
      const hx = Math.max(0, L / 2 - r[i] * 0.8), hy = Math.max(0, W / 2 - r[i] * 0.8);
      let best: { x: number; y: number } | null = null, bd = Infinity;
      for (let gx = -8; gx <= 8; gx++) for (let gy = -8; gy <= 8; gy++) {
        const x = (gx / 8) * hx, y = (gy / 8) * hy, dd = Math.hypot(x - pos[i]!.x, y - pos[i]!.y);
        if (dd < bd && !clash(i, x, y)) { bd = dd; best = { x, y }; }
      }
      if (best) pos[i] = best;
    }
  }
  out = { hero, pos, pod, r, flying, torso, twin };
  seatCache.set(key, out);
  return out;
}

/** a pod's place on its hero turret (hero-local cells, x forward, y right, h = height as a fraction of the hero's
 *  trunnion height): side pods right then left by the housing, a third on top at the back */
export function podSeat(slot: number, heroR: number, podR: number): { x: number; y: number; h: number } {
  const s = slot === 0 ? 1 : slot === 1 ? -1 : 0;
  return { x: slot < 2 ? -heroR * 0.12 : -heroR * 0.75, y: s * (heroR * 1.05 + podR * 0.9), h: slot < 2 ? 0.6 : 1 };
}

/** where each torso hull hangs its weapons at rest (cells, x forward, y right), measured from the 3D builders
 *  (scripts/3d/torso-seats.ts): keyed by role (hero 'H' / pod 'P0'.. in slot order) and weapon class, or by slot,
 *  class and role ('S1:M:P'), whichever the hull's torso builder places by */
export const TORSO_SEATS: Record<string, { by: 'role' | 'slot'; at: Record<string, [number, number]> }> = {
  raider: { by: 'role', at: { 'H:S': [0.039, 0.572], 'P0:S': [0.081, -0.572] } },
  aegis: { by: 'slot', at: { 'S0:M:H': [0.1, 0], 'S0:S:H': [0.1, 0], 'S0:S:P': [-0.918, 0.78], 'S1:S:H': [-0.64, 0], 'S1:S:P': [-0.17, 0.78] } },
  crab: { by: 'slot', at: { 'S0:M:H': [0.7, -1.02], 'S0:M:P': [0.815, -1.02], 'S0:S:P': [0.742, -1.02], 'S1:M:H': [0.7, 1.02], 'S1:M:P': [0.815, 1.02], 'S1:S:H': [0.7, 1.02], 'S1:S:P': [0.662, 1.02], 'S2:S:H': [-0.26, 0], 'S2:S:P': [-0.224, 0] } },
  saucer: { by: 'slot', at: { 'S0:M:H': [0, -0.86], 'S0:M:P': [0.115, -0.86], 'S0:S:P': [0.042, -0.86], 'S1:M:H': [0, 0.86], 'S1:M:P': [0.115, 0.86], 'S1:S:H': [0, 0.86], 'S1:S:P': [-0.038, 0.86], 'S2:S:H': [-0.86, 0], 'S2:S:P': [-0.824, 0] } },
  juggernaut: { by: 'role', at: { 'H:M': [-0.06, 0], 'H:S': [-0.06, 0], 'P0:S': [-0.73, 0.96] } },
  broodmother: { by: 'slot', at: { 'S0:L:H': [0.251, 0], 'S0:M:H': [0.143, 0], 'S0:M:P': [0.115, 0], 'S0:S:P': [0.036, 0], 'S1:M:H': [-2.058, 0], 'S1:M:P': [-2.085, 0], 'S1:S:P': [-2.238, 0], 'S2:M:H': [1.093, -1.8], 'S2:M:P': [1.065, -1.8], 'S2:S:P': [0.894, -1.8], 'S3:M:H': [1.093, 1.8], 'S3:M:P': [1.065, 1.8], 'S3:S:P': [1, 1.8], 'S4:S:P': [-1.958, -0.95] } },
  titan: { by: 'slot', at: { 'S0:L:H': [0.301, 2.65], 'S0:M:H': [0.193, 2.65], 'S0:M:P': [0.165, 2.65], 'S0:S:P': [0.092, 2.65], 'S0:XL:H': [0.438, 2.65], 'S1:L:H': [0.601, -3.6], 'S1:M:H': [0.492, -3.6], 'S1:M:P': [0.465, -3.6], 'S1:S:P': [0.392, -3.6], 'S2:M:H': [-0.408, -3], 'S2:M:P': [-0.435, -3], 'S2:S:P': [-0.606, -3], 'S3:M:H': [-2.607, -1.15], 'S3:M:P': [-2.635, -1.15], 'S3:S:P': [-2.7, -1.15], 'S4:M:H': [-4.008, 0.9], 'S4:M:P': [-4.035, 0.9], 'S4:S:P': [-4.206, 0.9] } },
  arachne: { by: 'slot', at: { 'S0:L:H': [0.067, 0], 'S0:M:H': [-0.041, 0], 'S0:M:P': [-0.069, 0], 'S0:S:P': [-0.142, 0], 'S0:XL:H': [0.204, 0], 'S1:L:H': [0.267, -3.3], 'S1:M:H': [0.159, -3.3], 'S1:M:P': [0.131, -3.3], 'S1:S:P': [0.058, -3.3], 'S2:L:H': [0.267, 3.3], 'S2:L:P': [0.269, 3.3], 'S2:M:H': [0.159, 3.3], 'S2:M:P': [0.131, 3.3], 'S2:S:H': [0.087, 3.3], 'S2:S:P': [-0.021, 3.3], 'S3:M:H': [-3.891, 0], 'S3:M:P': [-3.919, 0], 'S3:S:P': [-3.984, 0] } },
  lance: { by: 'slot', at: { 'S0:L:H': [0.801, 0], 'S0:M:H': [0.693, 0], 'S0:M:P': [0.665, 0], 'S0:S:H': [0.621, 0], 'S0:S:P': [0.592, 0], 'S0:XL:H': [0.938, 0], 'S1:M:H': [-3.657, 0], 'S1:M:P': [-3.685, 0], 'S1:S:H': [-3.729, 0], 'S1:S:P': [-3.837, 0] } },
  monolith: { by: 'slot', at: { 'S0:L:H': [1.251, 0], 'S0:M:H': [1.143, 0], 'S0:M:P': [1.115, 0], 'S0:S:H': [1.071, 0], 'S0:S:P': [1.042, 0], 'S1:M:H': [-1.507, 1.45], 'S1:M:P': [-1.535, 1.45], 'S1:S:H': [-1.579, 1.45], 'S1:S:P': [-1.688, 1.45] } },
};

const fireCache = new Map<string, { x: number; y: number }[]>();
// Shared by the hull, weapon rig, and the simulation at neutral traverse.
// Ring coordinates are fractions of hull length, bearing diameters of width.
export const trackedBeds = {
  crab: { ring:.135, beam:.49, toolLead:.082, gunSide:-.146 },
  juggernaut: { ring:-.058, beam:.51 },
  colossus: { ring:-.09, beam:.45 },
  siegeplat: { ring:-.118, beam:.617 },
  goliath: { ring:-.034, beam:.438, rotary:.513, roof:-.152 },
  titan: { ring:.202, beam:.494, lead:.455, cap:.231, fork:.202, chin:.133, wing:.084 },
};

export function trackedOffsets(d: Design) {
  const id=d.chassis;
  if (!Object.hasOwn(trackedBeds,id) || d.mobility!==(id==='goliath'||id==='titan'?'megatracks':'treads')) return;
  const bed=trackedBeds[id as keyof typeof trackedBeds];
  const slots:number[]=[];
  const weapons:ModuleDef[]=[];
  for(const [i,key] of d.mounts.entries()){
    const mod=key && MODULE_BY_ID.get(key);
    if(mod && mod.kind==='weapon'){ slots.push(i); weapons.push(mod); }
  }
  // Only production weapon stations have bearings in these hulls.
  if(!weapons.length || slots.at(-1)! > (id==='titan'?2:id==='goliath'?1:0))return;
  const [w,l]=artBox(CHASSIS_BY_ID.get(id)!);
  const sides=outboardStations(id,weapons,d.mobility);
  const primary=w*(id==='goliath' && weapons[0].id==='avenger'?trackedBeds.goliath.rotary:bed.beam);
  const out:{x:number;y:number}[]=[];
  for(const [i,slot] of slots.entries()){
    const side=sides[i];
    if(side){
      const fork=id==='titan'?(side.down?trackedBeds.titan.chin:trackedBeds.titan.fork):.082;
      out[slot]={x:l*side.seat[0]+fork*w*side.scale,y:w*side.seat[2]};
    }else if(id==='titan'&&weapons[i].mount!=='XL'){
      out[slot]={x:l*bed.ring+w*trackedBeds.titan.cap,y:0};
    }else if(i===1){
      // A dorsal AA cradle rides on the main turret's rotating bustle.
      out[slot]={x:l*bed.ring+trackedBeds.goliath.roof*primary+.082*w*bed.beam*.63,y:0};
    }else{
      const lead=id==='titan'?trackedBeds.titan.lead:id==='siegeplat'?0:id==='crab' && weapons[i].projectile==='melee'?trackedBeds.crab.toolLead:.082;
      const side=id==='crab' && weapons[i].projectile!=='melee'?trackedBeds.crab.gunSide:0;
      out[slot]={x:l*bed.ring+primary*lead,y:w*side};
    }
  }
  return out;
}

// Siege walkers twist at the lumbar joint. All three pivots are measured
// from that joint in fractions of the beam. A defense gun occupies the
// free wrist or the upper shoulder on the opposite side of the battery.
// The wrist's vertical knuckle is behind the receiver. The elevation
// bearing sits another forefinger length in front, through the gun's CG.
export const lanceBed={race:.129,lead:.323,side:-.319,axis:.052,wrist:[.21,-.028,.364] as const,finger:.205,
  flak:[.318,.538,.397] as const,flakSize:.203,flakLead:.215,flakAxis:.505}
export const monolithBed={race:.135,lead:.312,side:-.331,axis:.092,crown:.339,wrist:[.21,-.011,.372] as const,finger:.202,
  flak:[.346,.552,.368] as const,flakSize:.203,flakLead:.253,flakAxis:.512}

function siegeWalkerOffsets(d:Design) {
  const bed=d.chassis==='lance'?lanceBed:d.chassis==='monolith'?monolithBed:undefined;
  if(!bed||d.mobility!=='titanlegs')return;
  const arms=d.mounts.flatMap((id,slot)=>{
    const mod=id&&MODULE_BY_ID.get(id);
    return mod&&mod.kind==='weapon'?[{slot,mod}]:[];
  });
  if(!arms.length||arms.length>2||arms.some(({slot})=>slot>1))return;
  const [w]=artBox(CHASSIS_BY_ID.get(d.chassis)!);
  const out:{x:number;y:number}[]=[];
  out[arms[0].slot]={x:(arms[0].mod.id==='stormtower'?monolithBed.crown:bed.lead)*w,y:bed.side*w};
  if(arms.length===2){
    const wrist=outboardStations(d.chassis,arms.map(a=>a.mod),'legs')[1];
    out[arms[1].slot]=wrist?{x:w*(bed.wrist[0]+bed.finger),y:w*bed.wrist[2]}:
      {x:w*(bed.flak[0]+bed.flakSize*bed.flakLead),y:w*bed.flak[2]};
  }
  return out;
}

// The Outrider's split traverse and cutter arms use distinct crossheads.
// A centreline installation uses the same pitch bearing as the paired one.
export function outriderSeat(tool:boolean,side:number) {
  return tool ? {x:.324, y:side*.215} : {x:.158, y:side*.402};
}

/**
 * Where each mount fires from at rest (hull-local cells, +x forward, +y right; same frame and scaling as mountOffsets):
 * the 3D model's seat for it (drawnSeats; a pod sits on its hero turret's flank). Torso hulls carry their weapons where
 * the torso holds them, which their mount table already describes. Battle sim and range tools use this.
 */
export function fireOffsets(d: Design): { x: number; y: number }[] {
  const key = `${d.chassis}|${d.mobility}|${d.mounts.map((m) => m ?? '-').join(',')}`;
  let out = fireCache.get(key);
  if (out) return out;
  const offs = mountOffsets(d), st = drawnSeats(d);
  const ts = st.torso ? TORSO_SEATS[d.chassis] : undefined;
  const tracked=trackedOffsets(d)??siegeWalkerOffsets(d);
  out = offs.map((o, i) => {
    if (d.chassis==='titan' && d.mobility==='titanlegs' && d.mounts[i] && i<=2) {
      const [x,,z]=titanJoint(i,d.mounts[i]!);
      const [w]=artBox(CHASSIS_BY_ID.get('titan')!);
      return {x:w*x,y:w*z};
    }
    if (tracked?.[i]) return tracked[i];
    if (st.torso && o && (i === st.hero || st.pod[i] >= 0)) {
      // Split saddles replace the center bearing only with a second
      // weapon installed. Keep the garage and shot origins on that axis.
      if (d.chassis === 'saucer' && !st.pod.includes(0)) return { x: 0, y: 0 };
      if (d.chassis === 'mantis' || d.chassis === 'arachnid') {
        const mate = st.pod.indexOf(0);
        if (d.chassis === 'arachnid' && d.mobility === 'spider') {
          const tool = MODULE_BY_ID.get(d.mounts[i]!)?.projectile === 'melee';
          return outriderSeat(tool, mate < 0 ? 0 : i === st.hero ? -1 : 1);
        }
        const radius = st.r[st.hero];
        const breacher = d.chassis === 'mantis';
        const dz = mate < 0 ? 0 : breacher ? Math.max(.405, radius*1.04) : Math.max(radius,st.r[mate])*1.11;
        return { x: breacher ? .29 : i === st.hero ? .19*radius : 0, y: i === st.hero ? dz : -dz };
      }
      if (!ts) return o;
      const id = d.mounts[i], cls = id ? MODULE_BY_ID.get(id)?.mount : undefined;
      const role = i === st.hero ? 'H' : `P${st.pod[i]}`;
      const p = ts.by === 'role' ? ts.at[`${role}:${cls}`] : ts.at[`S${i}:${cls}:${role[0]}`];
      if (p) return { x: p[0], y: p[1] };
    }
    if (st.torso) return o;
    if (st.flying) return st.pos[i] ?? o;
    if (st.twin && (i === st.hero || st.pod[i] >= 0)) {
      const pivot = st.pos[st.hero]!;
      return { x: pivot.x, y: pivot.y + (i === st.hero ? -st.twin : st.twin) };
    }
    if (st.pod[i] >= 0 && st.pos[st.hero]) {
      const p = podSeat(st.pod[i], st.r[st.hero], st.r[i]);
      return { x: st.pos[st.hero]!.x + p.x, y: st.pos[st.hero]!.y + p.y };
    }
    return st.pos[i] ?? o;
  });
  fireCache.set(key, out);
  return out;
}

/** where a weapon put into slot i would be drawn (an empty socket's ring in the garage): fireOffsets of the design with
 *  a typical gun of the slot's class in it */
export function slotSeat(d: Design, i: number): { x: number; y: number } | null {
  const ch = CHASSIS_BY_ID.get(d.chassis);
  const cls = ch?.mounts[i];
  if (!cls) return null;
  const primary = d.mounts.map(id => id && MODULE_BY_ID.get(id)).find(m => m && m.kind === 'weapon');
  const gun = primary && ch.size <= 3 && RANK[primary.mount] <= RANK[cls] ? primary
    : MODULES.find((m) => m.kind === 'weapon' && m.mount === cls && m.projectile !== 'melee');
  if (!gun) return mountOffsets(d)[i] ?? null;
  return fireOffsets({ ...d, mounts: ch.mounts.map((_, j) => (j === i ? gun.id : d.mounts[j] ?? null)) })[i] ?? null;
}
