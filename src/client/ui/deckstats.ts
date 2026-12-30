// Deck analysis: what a set of designs can and can't do, so players can see whether a deck has holes before a match.

import { designRole, type DesignRole } from './design-role.ts';
import { METERS_PER_CELL } from '../../shared/grid.ts';
import { isChaffClear } from '../../shared/smartdeploy.ts';
import { START_SUPPLY } from '../../shared/match.ts';
import { TIER_NAMES, TUG } from '../../shared/tug.ts';
import { MODULE_BY_ID } from '../../shared/parts.ts';
import { combatModules, computeStats, levelMult, stackedBonuses, sustainedDps, tunedWeapon, tuneOf } from '../../shared/stats.ts';
import type { Design, ModuleDef, UnitStats } from '../../shared/types.ts';

// ---- firepower as the sim computes it (per unit) ----
// Every number here is for ONE unit. A light / medium design is bought as a block of `st.squad` units (by unit price, stats.ts squadFor): multiply by
// st.squad for the squad total. The UI convention: plain numbers are per unit; squad totals are always labelled.

export interface FireMods { fireRate: number; reloadMult: number; tune?: ReturnType<typeof tuneOf> }
/** Apply the frame and fitted systems together, including stacking penalties. */
export function fireMods(d: Design): FireMods {
  const mods = combatModules(d), stack = stackedBonuses(mods);
  return { fireRate: Math.max(0.3, 1 + stack.fireRate), reloadMult: Math.max(0.2, 1 - stack.reload), tune: tuneOf(mods) };
}
/** A display copy. The sim advances weapon timers faster, not the trip home to rearm. */
export function fittedWeapon(m: ModuleDef, fm: FireMods): ModuleDef {
  const w = tunedWeapon(m, fm.tune);
  if (w.kind !== 'weapon' || (fm.fireRate === 1 && fm.reloadMult === 1)) return w;
  return { ...w, cooldown: w.cooldown && w.cooldown / fm.fireRate, reload: w.reload && w.reload * fm.reloadMult / fm.fireRate };
}
/** Sustained dps of one weapon on one unit vs 0 armor: cooldowns (and clip reloads) tick at fireRate, reloads take
 *  reload x reloadMult, damage x levelMult(level). 0 for non-weapons. */
export function mountDps(m: ModuleDef, fm: FireMods, level = 1): number {
  return sustainedDps(tunedWeapon(m, fm.tune), fm.fireRate, fm.reloadMult) * levelMult(level);
}
/** Per-unit sustained dps vs ground and vs air (air includes airBonus); weapons = number of damaging weapons. */
export function unitDps(d: Design, level = 1): { ground: number; air: number; weapons: number } {
  const fm = fireMods(d);
  let ground = 0, air = 0, weapons = 0;
  for (const id of d.mounts) {
    const m = id ? MODULE_BY_ID.get(id) : undefined;
    if (!m || m.kind !== 'weapon' || !m.damage) continue;
    weapons++;
    const v = mountDps(m, fm, level);
    if (m.targetsGround) ground += v;
    if (m.targetsAir) air += v * (m.airBonus ?? 1);
  }
  return { ground, air, weapons };
}

export type Cap = 'aa' | 'armor' | 'swarm' | 'long' | 'front' | 'support' | 'detect' | 'stealth' | 'air' | 'fast';

export const CAPS: { id: Cap; label: string; tip: string }[] = [
  { id: 'aa', label: 'Anti-air', tip: 'Can shoot aircraft' },
  { id: 'armor', label: 'Anti-armor', tip: 'Armor-piercing or heavy single hits that crack tanks' },
  { id: 'swarm', label: 'Anti-swarm', tip: 'Ground splash, spreading fire, chain lightning or sustained rotary fire against light squads' },
  { id: 'long', label: 'Long range', tip: 'Can engage ground units at 80 m or farther with artillery, snipers or other long-range weapons' },
  { id: 'front', label: 'Frontline', tip: 'A ground unit with enough health, armor or shields to hold the line on its own' },
  { id: 'support', label: 'Support', tip: 'Repairs, shields, jamming or fire support for allies' },
  { id: 'detect', label: 'Detection', tip: 'Sensors that reveal cloaked units' },
  { id: 'stealth', label: 'Stealth', tip: 'Cloaked: hidden from enemies without sensors until it fires' },
  { id: 'air', label: 'Aircraft', tip: 'Flying units: only anti-air can hit them' },
  { id: 'fast', label: 'Fast', tip: 'Moves 15 m/s or faster: raiders, flankers' },
];

export interface DesignInfo {
  d: Design;
  st: UnitStats;
  cost: number;
  /** squad (block) total dps vs ground / air: per-unit dps x st.squad */
  gnd: number;
  air: number;
  /** longest reach in metres */
  rangeM: number;
  speedMs: number;
  caps: Set<Cap>;
  job: DesignRole;
}

export function designInfo(d: Design): DesignInfo | null {
  let st: UnitStats;
  try { st = computeStats(d); } catch { return null; }
  const caps = new Set<Cap>();
  const dp = unitDps(d);
  const gnd = dp.ground * st.squad, air = dp.air * st.squad;
  for (const mod of combatModules(d)) {
    const m = tunedWeapon(mod, st.tune);
    if (m.kind === 'weapon') {
      if (m.targetsAir) caps.add('aa');
      // An AA battery can have the longest reach on a tank with a
      // short-range ground gun. Check ground coverage per weapon.
      if (m.targetsGround) {
        if ((m.ap ?? 0) >= 0.3 || (m.damage ?? 0) >= 60) caps.add('armor');
        const reach = (m.range ?? 0) * (m.projectile === 'melee' ? 1 : st.rangeMult);
        if (reach * METERS_PER_CELL >= 80) caps.add('long');
      }
      if (isChaffClear(m)) caps.add('swarm');
    }
    if (m.heal || m.shieldAura || m.jammer || m.fireRateAura || m.paint) caps.add('support');
    if (m.detect) caps.add('detect');
    if (m.cloak) caps.add('stealth');
  }
  const rangeM = st.range * METERS_PER_CELL;
  const speedMs = st.isStatic ? 0 : st.speed * METERS_PER_CELL;
  // Only a ground unit can block a lane. Judge each hull individually.
  if (!st.flying && (st.ehp >= 1500 || st.armor >= 12)) caps.add('front');
  if (st.heal > 0 || st.traits.includes('repairAura')) caps.add('support');
  if (st.flying) caps.add('air');
  if (speedMs >= 15) caps.add('fast');
  return { d, st, job: designRole(d, st), cost: st.cost, gnd, air, rangeM, speedMs, caps };
}

export interface DeckReport {
  infos: DesignInfo[];
  /** designs per capability */
  capCount: Record<Cap, number>;
  /** cost histogram */
  buckets: { label: string; lo: number; hi: number; n: number }[];
  avgCost: number;
  minCost: number;
  maxCost: number;
  avgSpeed: number;
  maxRange: number;
  gnd: number;
  air: number;
  /** designs you can buy from the start: affordable with round-1 supply (match), in the starting tiers (tug) */
  roundOne: number;
  warnings: { level: 'bad' | 'warn' | 'good'; text: string }[];
}

export const COST_BUCKETS: [string, number, number][] = [
  ['< 80', 0, 80], ['80–159', 80, 160], ['160–299', 160, 300], ['300–599', 300, 600], ['600+', 600, Infinity],
];

/** `mode`: a match deck (round supply) or a tug of war roster (gold flow, hull tiers unlocked during the game) */
export function analyzeDeck(deck: Design[], mode: 'match' | 'tug' = 'match'): DeckReport {
  const infos = deck.map(designInfo).filter((x): x is DesignInfo => !!x);
  const capCount = Object.fromEntries(CAPS.map((c) => [c.id, 0])) as Record<Cap, number>;
  for (const i of infos) for (const c of i.caps) capCount[c]++;
  const costs = infos.map((i) => i.cost);
  const n = Math.max(1, infos.length);
  const r: DeckReport = {
    infos, capCount,
    buckets: COST_BUCKETS.map(([label, lo, hi]) => ({ label, lo, hi, n: costs.filter((c) => c >= lo && c < hi).length })),
    avgCost: costs.reduce((a, b) => a + b, 0) / n,
    minCost: costs.length ? Math.min(...costs) : 0,
    maxCost: costs.length ? Math.max(...costs) : 0,
    avgSpeed: infos.filter((i) => i.speedMs > 0).reduce((a, i) => a + i.speedMs, 0) / Math.max(1, infos.filter((i) => i.speedMs > 0).length),
    maxRange: infos.reduce((a, i) => Math.max(a, i.rangeM), 0),
    gnd: infos.reduce((a, i) => a + i.gnd, 0),
    air: infos.reduce((a, i) => a + i.air, 0),
    roundOne: mode === 'tug' ? infos.filter((i) => i.st.size <= TUG.startTier).length : costs.filter((c) => c <= START_SUPPLY).length,
    warnings: [],
  };
  const w = r.warnings;
  if (!infos.length) { w.push({ level: 'bad', text: 'Your deck is empty.' }); return r; }
  if (!capCount.aa) w.push({ level: 'bad', text: 'No anti-air: enemy aircraft will be untouchable.' });
  else if (capCount.aa === 1) w.push({ level: 'warn', text: 'Only one design can hit aircraft. A heavy air push could swamp it.' });
  if (!r.gnd) w.push({ level: 'bad', text: 'No weapon can target ground units. Add a ground attacker.' });
  else {
    if (!capCount.armor) w.push({ level: 'warn', text: 'Heavy tanks can shrug off your fire. Add an armor-piercing gun.' });
    if (!capCount.swarm) w.push({ level: 'warn', text: 'Add a scattergun or a splash weapon to clear ground swarms.' });
    if (!capCount.long) w.push({ level: 'warn', text: 'No ground attack reaches 80 m. Artillery and snipers can outrange you.' });
  }
  if (!capCount.front) w.push({ level: 'warn', text: 'No frontline: nothing tough to soak damage for the rest of the army.' });
  if (!capCount.detect) w.push({ level: 'warn', text: 'No sensors: cloaked units stay hidden until they fire.' });
  if (mode === 'tug') {
    if (!r.roundOne) w.push({ level: 'bad', text: `Nothing ${TIER_NAMES[1]} or ${TIER_NAMES[2]}: you can't buy a unit until you unlock bigger hulls.` });
    else if (r.roundOne === 1) w.push({ level: 'warn', text: `Only one design is buyable at the start (${TIER_NAMES[1]} / ${TIER_NAMES[2]}).` });
  } else if (r.minCost > START_SUPPLY) w.push({ level: 'bad', text: `Nothing fits round 1's ${START_SUPPLY} supply: you can't deploy at all in round 1.` });
  else if (r.minCost > START_SUPPLY / 2) w.push({ level: 'warn', text: `Cheapest design is ${r.minCost}: hard to spend supply efficiently early on.` });
  if (r.buckets[0].n + r.buckets[1].n === 0) w.push({ level: 'warn', text: 'No cheap units (under 160): nothing to fill leftover supply or screen with.' });
  if (infos.length < 6) w.push({ level: 'warn', text: `Only ${infos.length} designs: you have room for more answers.` });
  if (!w.length) w.push({ level: 'good', text: 'Core roles covered.' });
  return r;
}
