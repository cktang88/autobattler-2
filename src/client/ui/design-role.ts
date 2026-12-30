// One primary job for the roster, loadout and deployment cards. A chassis
// trait describes its permanent equipment. Its battlefield job can change
// completely when refitted, even between two legal fits of the Riot frame.
import { CHASSIS_BY_ID, MOUNT_RANK, ROLES } from '../../shared/parts.ts';
import { isChaffClear } from '../../shared/smartdeploy.ts';
import { airRole, AIR_ROLE_INFO, combatModules, weaponDps } from '../../shared/stats.ts';
import type { Design, Role, UnitStats } from '../../shared/types.ts';

export interface DesignRole {
  key: string;
  label: string;
  order: number;
  tip: string;
}

function job(role: Role, tip?: string, label?: string): DesignRole {
  const order = ROLES.findIndex(r => r.id === role);
  const entry = ROLES[order];
  return { key: 'role-' + role, label: label ?? entry.name, order, tip: tip ?? entry.desc };
}

export function designRole(d: Design, s: UnitStats | null): DesignRole {
  const mods = combatModules(d);
  const weapons = mods.filter(m => m.kind === 'weapon');
  const hitsGround = weapons.some(m => m.targetsGround);
  const flight = s?.flying ? airRole(d) : null;
  if (flight) {
    const { label, desc } = AIR_ROLE_INFO[flight];
    const tip = !hitsGround && weapons.some(m => m.targetsAir) ? 'Engages enemy aircraft only.' : desc;
    return { key: 'air-' + flight, label, order: 100 + Object.keys(AIR_ROLE_INFO).indexOf(flight), tip };
  }
  if (s?.isStatic) return { key: 'static', label: 'Emplacement', order: 200, tip: 'Holds its ground.' };

  const main = weapons.sort((a, b) => weaponDps(b) - weaponDps(a) || MOUNT_RANK[b.mount] - MOUNT_RANK[a.mount])[0];
  const frame = CHASSIS_BY_ID.get(d.chassis);
  if (!main && !mods.length) return { key: 'other', label: 'Unarmed', order: 300, tip: 'No weapons fitted.' };
  if (!main || s?.heal || frame?.roles.includes('support')) {
    if (s?.heal && mods.some(m => m.shieldAura)) return job('support', 'Stay behind the line to repair allies and project shields.');
    return job('support');
  }
  if (main.targetsAir && !main.targetsGround) return job('antiair', hitsGround
    ? 'Cover the line against aircraft. A second weapon can also engage ground units.'
    : 'Cover the line against aircraft. Cannot fire at ground units.');
  if (main.projectile === 'melee') {
    if (mods.some(m => m.deathBlast && !m.deathBlast.friendly)) {
      return job('assault', 'An armored melee assault with a demolition charge. Explodes among enemies on death.');
    }
    return job('melee');
  }
  if (frame?.roles.includes('scout') && mods.some(m => m.detect)) {
    return job('scout', 'Fast raider. Screen the advance and reveal cloaked enemies.', 'Scout / Raider');
  }
  const range = (main.range ?? 0) * (s?.rangeMult ?? 1);
  if (main.targetsAir && (main.airBonus ?? 1) >= 1.25) return job('antiair', 'Bonus damage against aircraft. Can also fire at ground units.');
  if (frame && frame.size >= 4 && main.category === 'cannon' && (main.splash ?? 0) >= 1) return job('siege');
  if (range <= 10 && isChaffClear(main)) {
    if (main.chain) return job('riot', 'Chain lightning jumps between nearby targets and overloads shields.');
    if (main.spinUp) return job('riot', 'Keep the barrels spinning against a steady stream of light attackers.');
    if (main.impulse && main.splash) return job('riot', 'Push light ground units apart with expanding pressure waves.');
    if (main.pellets && main.pierce) return job('riot', 'Fire down a packed column. The darts pass through the front rank.');
    if (main.pellets && main.impulse) return job('riot', 'Meet a melee rush at close range. Pellet damage falls off with distance.');
    if (main.minRange) return job('riot', 'Blast groups of light units. Keep an escort inside the minimum range.');
    return job('riot', 'Screen the line against light swarms. Watch for fire and long-range skirmishers.');
  }
  if (main.category === 'artillery' || (main.minRange && range >= 14)) return job('artillery');
  if (frame?.roles.includes('raider') && range < 10) return job('raider');
  if (main.category === 'precision' || main.category === 'missile' || (range >= 12 && s && s.size <= 3) || frame?.roles.includes('skirmisher')) {
    if (range >= 18) return job('siege');
    return job('skirmisher', mods.some(m => m.cloak) ? 'Cloaked fire support. Use range and mobility to kite short-range screens.' : undefined);
  }
  if (s && s.armor >= 12 && s.size >= 3) return job('tank');
  return job('assault');
}
