// node scripts/hull-check.ts [--all | napalm railgun avenger ...]
// HULL_METERS=150 node scripts/hull-check.ts railgun
// Default to shared weapons. --all includes frame-exclusive weapons too.
// One level-one shooter per legal frame, earliest compatible station, no equipment.
// The target starts ahead and holds position with a sensor and no weapons.
// This isolates approach and fire cadence. Use role-check.ts for equal-supply fights.
import { frameDrive, frameErrors, frameGuns } from '../src/shared/frames.ts';
import { FIELD_H, FIELD_W, METERS_PER_CELL } from '../src/shared/grid.ts';
import { CHASSIS, MODULE_BY_ID } from '../src/shared/parts.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { TICK_RATE } from '../src/shared/sim/types.ts';
import { computeStats, tunedWeapon, turretTurnRate } from '../src/shared/stats.ts';
import type { ChassisDef, Design } from '../src/shared/types.ts';

const meters = Number(process.env.HULL_METERS ?? 100);
if (!(meters >= 50 && meters <= 300)) throw Error('HULL_METERS must be between 50 and 300');
const offset = meters / (2 * METERS_PER_CELL);

function fit(c: ChassisDef, slot: number, part: string): Design {
  return { id: c.id, name: c.id, chassis: c.id, mobility: frameDrive(c.id),
    mounts: c.mounts.map((_, i) => i === slot ? part : null) };
}

const guns = new Map<string, Design[]>();
for (const c of CHASSIS) {
  const seen = new Set<string>();
  for (const i of c.mounts.keys()) for (const gun of frameGuns(c.id, i)) {
    if (seen.has(gun)) continue;
    const design = fit(c, i, gun);
    if (frameErrors(design).length) continue;
    seen.add(gun);
    if (!guns.has(gun)) guns.set(gun, []);
    guns.get(gun)!.push(design);
  }
}

function drill(shooter: Design, gun: string) {
  const id = MODULE_BY_ID.get(gun)!.targetsGround ? 'goliath' : 'dreadnought';
  const c = CHASSIS.find(h => h.id === id)!;
  const target = fit(c, c.mounts.length - 1, 'sensor');
  const errors = frameErrors(target);
  if (errors.length) throw Error(errors.join(', '));
  const b = new Battle({ seed: 5, sides: [{ designs: [], units: [] }, { designs: [], units: [] }] });
  const x = FIELD_W / 2, y = FIELD_H / 2;
  b.spawnBlock(0, 1, shooter, 1, [{ x, y: y + offset }]);
  b.spawnBlock(1, 2, target, 3, [{ x, y: y - offset }], 45);
  const victim = b.units[1];
  let first = 0, shots = 0, hit = 0;
  while (!b.done && victim.alive && b.tick < (first ? first + 10 * TICK_RATE : 35 * TICK_RATE)) {
    b.step();
    for (const e of b.events) if (e.t === 'fire' && e.unit === 0) {
      first ||= b.tick;
      shots++;
    }
    if (victim.hp < victim.maxHp) hit ||= b.tick;
  }
  const sec = (t: number) => t ? (t / TICK_RATE).toFixed(2) : '-';
  return [sec(first), sec(hit), shots, Math.round(victim.maxHp - Math.max(0, victim.hp))];
}

const filter = process.argv.slice(2);
const keys = filter.length === 1 && filter[0] === '--all' ? [...guns.keys()].sort()
  : filter.length ? filter : [...guns.keys()].filter(k => guns.get(k)!.length > 1).sort();
console.log(`${meters} m to a level 3 Warhulk (Dreadnought for AA only). Allow 35 s to fire, then 10 s or until the target dies. A dash means no event.`);
console.log('weapon\thull\tHP\tarmor\tshield\tm/s\thull deg/s\tgun deg/s\treach m\tDPS\tsupply/unit\tfire s\thit s\tshots\tHP loss');
for (const gun of keys) {
  const designs = guns.get(gun);
  if (!designs) throw Error('No legal single-weapon fit for ' + gun);
  for (const d of designs) {
    const s = computeStats(d);
    const w = tunedWeapon(MODULE_BY_ID.get(gun)!, s.tune);
    const traverse = w.spinal != null || (w.projectile === 'arc' && w.resupply && s.flying) ? 'fixed'
      : Math.round(turretTurnRate(w) * 180 / Math.PI);
    console.log([gun, d.chassis, s.hp, s.armor, s.shield, (s.speed * METERS_PER_CELL).toFixed(1),
      Math.round(s.turn * 180 / Math.PI), traverse, (s.range * METERS_PER_CELL).toFixed(1), s.dps,
      s.unitCost.toFixed(1), ...drill(d, gun)].join('\t'));
  }
}
