// Controlled engagements for roster.cjs. Use service loadouts including
// paired weapons, artillery, AA and close assault. Optional :weapon,weapon
// overrides refer to the actual slots, retaining empty bays with commas.
import { Battle } from '../../src/shared/sim/battle.ts';
import { CHASSIS, CHASSIS_BY_ID, MODULE_BY_ID } from '../../src/shared/parts.ts';
import { frameDrive, frameErrors } from '../../src/shared/frames.ts';
import { computeStats } from '../../src/shared/stats.ts';
import { FIELD_W, FIELD_H } from '../../src/shared/grid.ts';

const kits = {
  petrel: 'laser', jackal: 'cannon75',
  mastiff: 'gauss', monitor: 'plasmaorb',
  scout: 'hmg', drone: 'twinmg', raider: 'ac20,ac20', warden: 'cannon',
  striker: 'minigun,minigun', longarm: 'cannon', aegis: 'twin30,repair',
  gunship: 'ac40,ac40', bastion: 'autocannon,autocannon', colossus: 'railgun',
  mantis: 'buzzsaw', strider: 'guidedrocket,guidedrocket', arachnid: 'flechette,flechette',
  crab: 'napalm', saucer: 'prism', deltawing: 'clusterbombs', warlord: ',cannon,cannon',
  scorpion: 'lightrail', centipede: 'mlrs,mlrs', carriage: 'cannon75', hunter: 'sniper',
  riot: 'quad20,quad20', interceptor: 'aamissile,aamissile', siegeplat: 'howitzer',
  juggernaut: 'plasmaorb', bomberhull: 'bombs', strikejet: 'guidedrocket,guidedrocket',
  stratobomber: 'heavybomb', strategic: 'cannon,,bombs', superfortress: 'ac40,heavybomb',
  heavyheli: 'rockets,rockets', goliath: 'avenger,cannon', leviathan: 'siege240,siege240',
  carrier: 'avenger,cannon', broodmother: 'siege240', dreadnought: 'siegeplasma,cannon',
  titan: 'annihilator,siegeplasma,cannon', citadel: 'doomsday,massdriver',
  arachne: 'annihilator,avenger', lance: 'massdriver,cannon', monolith: 'avenger,cannon',
};
export const ids = CHASSIS.map(c => c.id);

function fit(id, kit) {
  const c = CHASSIS_BY_ID.get(id);
  if (!c || !kit) throw Error('No roster loadout for ' + id);
  const parts = kit.split(',');
  if (parts.length > c.mounts.length) throw Error('Too many parts for ' + id);
  const d = { id, name:c.name, chassis:id, mobility:frameDrive(id), mounts:c.mounts.map((_,i)=>parts[i] || null) };
  const errors = frameErrors(d);
  if (errors.length) throw Error(id + ' ' + errors.join(', '));
  return d;
}

export function engagement(key, side, seed, separation = 0) {
  const [id, kit = kits[id]] = key.split(':');
  const design = fit(id, kit);
  const primary = design.mounts.findIndex(m => MODULE_BY_ID.get(m)?.kind === 'weapon');
  const gun = MODULE_BY_ID.get(design.mounts[primary]);
  if (!gun) throw Error(key + ' has no primary weapon');
  // Same target as hull-check.ts. A sensor instead of a gun keeps a small
  // attacker alive until its first hit. No direct writes to pose, aim or HP.
  // A low-profile target keeps the melee contact patch visible from above.
  const foe = gun.projectile === 'melee' ? 'warden' : gun.targetsGround ? 'goliath' : 'dreadnought';
  const target = fit(foe, ','.repeat(CHASSIS_BY_ID.get(foe).mounts.length - 1) + 'sensor');
  const range = computeStats(design).range;
  const dy = (side ? -1 : 1) * (separation ? separation / 2 : Math.max(10, (range + 12) / 2));
  function fight() {
    const b = new Battle({seed, sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(side, 1, design, 1, [{x:FIELD_W/2, y:FIELD_H/2 + dy}]);
    b.spawnBlock(1-side, 2, target, 3, [{x:FIELD_W/2+Math.sign(dy)*2, y:FIELD_H/2 - dy}], 90);
    return b;
  }
  const probe = fight();
  while (!probe.done && probe.tick < 1600) {
    probe.step();
    if (probe.events.some(e => e.t === 'fire' && e.unit === 0 && e.mount === primary)) {
      return {fight, design, target, primary, tick:probe.tick, angle:probe.units[0].angle};
    }
  }
  throw Error(key + ' did not fire its primary weapon in 80 seconds');
}
