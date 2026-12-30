// Throw a contact close behind each hull using Battle's normal reinforcement
// path. The hull can turn, wait or refuse a shot. No forced yaw or fire events.
import { Battle } from '../../src/shared/sim/battle.ts';
import { CHASSIS, MODULE_BY_ID } from '../../src/shared/parts.ts';
import { frameErrors, frameGuns, refitFrame } from '../../src/shared/frames.ts';
import { computeStats } from '../../src/shared/stats.ts';
import { STARTER_DESIGNS } from '../../src/shared/starters.ts';

export const ids = CHASSIS.map(c => c.id);
const kits = {
  striker: ['minigun','minigun'],
  longarm: ['cannon'],
  strider: ['guidedrocket','guidedrocket'],
  gunship: ['ac40','ac40'],
  crab: ['incendiary'],
  centipede: ['mlrs','mlrs'],
  strategic: ['cannon', null, 'bombs'],
  strikejet: ['aamissile','aamissile'],
  heavyheli: ['heavyflak','heavyflak'],
  juggernaut: ['plasmaorb'],
  citadel: ['annihilator','annihilator','cannon','cannon'],
};

export function drill(selection, seed, rear = true, after = 0) {
  const [id,...kit] = selection.split(':');
  const c = CHASSIS.find(c => c.id === id);
  if (!c) throw Error('Unknown chassis ' + id);
  const mounts = kit.length ? kit.map(w=>w||null) : kits[id] ?? c.mounts.map((_, i) => frameGuns(id, i)[0] ?? null);
  const design = refitFrame({ id, name: id, chassis: id, mounts });
  if (kit.length && mounts.some((w,i)=>w && design.mounts[i]!==w)) throw Error('Unsupported fit '+selection);
  const errors = frameErrors(design);
  if (errors.length) throw Error(id + ' ' + errors.join(', '));
  const s = computeStats(design);
  const primary = MODULE_BY_ID.get(design.mounts.find(Boolean));
  const air = ['riot', 'interceptor', 'heavyheli', 'strikejet'].includes(id);
  const target = air ? refitFrame({id:'contact',name:'contact',chassis:'drone',mounts:['grenade']}) : STARTER_DESIGNS.find(d => d.name === 'Bulwark');
  const distance = Math.max((primary.minRange ?? 0) + s.fh * .5 + 1,
    .5 * s.fh + (s.flying && !air ? .1 : 1.3));
  const side = ids.indexOf(id) % 2;
  function fight() {
    const b = new Battle({ seed, sides: [{ designs: [], units: [] }, { designs: [], units: [] }] });
    b.spawnBlock(side, 1, design, 1, [{ x:48, y:46 }], rear ? 1.7 : 0);
    const heading = b.units[0].angle + (rear ? Math.PI * .91 : .25);
    b.spawnBlock(1-side, 2, target, 1, [{ x:48+distance*Math.cos(heading), y:46+distance*Math.sin(heading) }], 2);
    // Keep the simulation alive during the recovery frames if a point-blank
    // impact kills the target on the firing tick. Reserve is outside range.
    b.spawnBlock(1-side, 3, target, 1, [{ x:8, y:9 }], 30);
    return b;
  }
  const scout = fight();
  const shot = b => b.events.filter(e => e.t === 'fire' && e.unit === 0);
  while (!scout.done && scout.tick < 400) {
    scout.step();
    if (scout.tick > after && shot(scout).length) break;
  }
  const trigger = shot(scout)[0];
  const a = scout.units[0], t = scout.units[1];
  const bearing = Math.atan2(t.y-a.y,t.x-a.x) - a.angle;
  return { fight, shot, tick:scout.tick, id:selection, rear, side, distance,
    weapon:trigger?.moduleId, targetRange: Math.hypot(t.x-a.x,t.y-a.y),
    bearingDegrees: Math.round(Math.acos(Math.cos(bearing))*180/Math.PI) };
}
