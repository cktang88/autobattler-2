// Production frames. Each entry is the running gear followed by the actual
// weapons supported at each bearing. All remaining sockets are equipment
// bays. Null reserves a bay between two bearings (e.g. the bomber spine).
import { CHASSIS_BY_ID, MOBILITY_BY_ID, MODULE_BY_ID, moduleTier, MOUNT_RANK } from './parts.ts';
import { assaultRig } from './assault.ts';
import { hullRole } from './hullRoles.ts';
import { slotError, validateDesign, weaponFitError } from './stats.ts';
import type { ChassisDef, Design, ModuleDef } from './types.ts';

const layouts: Record<string, [string, ...(string|null)[]]> = {
  petrel: ['hover', 'laser ac20 stungun'],
  jackal: ['wheels', 'sniper ac40 atgm cannon75'],
  mastiff: ['wheels', 'gauss twin120 cannon railgun'],
  monitor: ['hover', 'plasmaorb arclance voidlance'],
  scout: ['wheels', 'mg hmg twinmg flamer laser'],
  drone: ['rotor', 'twinmg laser rocketL grenade'],
  raider: ['legs', 'laser atgm ac20 stungun shotgun', 'laser atgm ac20 stungun shotgun'],
  warden: ['treads', 'hmg ac40 cannon tesla cannon75'],
  striker: ['spider', 'mortar minigun lightrail twin30', 'mortar minigun lightrail twin30'],
  longarm: ['spider', 'howitzer cannon gauss cruise'],
  aegis: ['halftrack', 'twin30 hmg slowbeam disarm empcannon'],
  gunship: ['rotor', 'tesla ac40 rockets cannon75', 'tesla ac40 rockets cannon75'],
  bastion: ['treads', 'autocannon cannon75 twin120 plasma', 'autocannon cannon75 twin120 plasma'],
  colossus: ['treads', 'railgun voidlance arclance twin120'],
  mantis: ['legs', null, null],
  strider: ['legs', 'sam laser guidedrocket atgm', 'laser guidedrocket atgm'],
  arachnid: ['spider', 'flechette heatray twinlaser leech', 'flechette heatray twinlaser leech'],
  crab: ['treads', 'napalm incendiary'],
  saucer: ['hover', 'tesla flak prism gravity', 'tesla flak prism gravity'],
  deltawing: ['jet', 'clusterbombs stuncluster bombs empbomb'],
  warlord: ['titanlegs', null, 'cannon autocannon twin30 plasma', 'cannon autocannon twin30 plasma'],
  scorpion: ['spider', 'railgun gauss lightrail entropy'],
  centipede: ['treads', 'mortar mlrs barrage', 'mortar mlrs barrage'],
  carriage: ['halftrack', 'cannon75 rockets ac40 sniper'],
  hunter: ['legs', 'sniper atgm lightrail gauss'],
  riot: ['treads', 'shotgun minigun tesla grenade concussion flechette quad20', 'shotgun minigun tesla grenade concussion flechette quad20'],
  interceptor: ['jet', 'aamissile ac20 laser', 'aamissile ac20 laser'],
  siegeplat: ['treads', 'howitzer barrage mlrs firebomb'],
  juggernaut: ['treads', 'napalm plasmaorb incendiary heatray'],
  bomberhull: ['gravlift', 'bombs stunbomb heavybomb firebomb', 'bombs stunbomb heavybomb firebomb'],
  strikejet: ['jet', 'guidedrocket rocketL aamissile ac20', 'guidedrocket rocketL aamissile ac20'],
  stratobomber: ['jet', 'heavybomb bombs empbomb cruise', 'heavybomb bombs empbomb cruise'],
  strategic: ['jet', 'bombs cannon ac40 flak', null, 'heavybomb bombs stuncluster'],
  superfortress: ['jet', 'ac40 flak cannon', 'heavybomb bombs', 'ac40 flak cannon', 'heavybomb bombs'],
  heavyheli: ['rotor', 'rockets swarm heavyflak autocannon', 'rockets swarm heavyflak autocannon'],
  goliath: ['megatracks', 'avenger inferno skyfortress', 'cannon tesla heavyflak'],
  leviathan: ['megatracks', 'siege240 clusterhow missilebattery', 'siege240 clusterhow missilebattery'],
  carrier: ['gravlift', 'avenger skyfortress missilebattery', 'cannon sam flak'],
  broodmother: ['spider', 'siege240 missilebattery clusterhow', 'cannon heavyflak swarm'],
  dreadnought: ['gravlift', 'siegeplasma avenger skyfortress', 'cannon heavyflak', 'cannon heavyflak'],
  titan: ['titanlegs', 'annihilator massdriver stormcore', 'siegeplasma avenger missilebattery', 'cannon heavyflak'],
  citadel: ['titanlegs', 'doomsday annihilator massdriver', 'massdriver annihilator doomsday', 'cannon heavyflak', 'cannon heavyflak'],
  arachne: ['spider', 'annihilator stormcore tactnuke', 'avenger stormtower', 'avenger stormtower'],
  lance: ['titanlegs', 'massdriver annihilator doomsday', 'cannon heavyflak'],
  monolith: ['titanlegs', 'avenger stormtower siegeplasma', 'cannon heavyflak'],
};

// An assault rig occupies the same space as the gun it replaces.
const frames = new Map(Object.entries(layouts).map(([id,[drive,...stations]]) => {
  const rig = assaultRig(id);
  const guns = stations.map((s, i) => {
    const weapons = s?.split(' ') ?? [];
    if (rig && i < rig.stations) weapons.push(...rig.tools);
    return weapons;
  });
  return [id,{drive, guns}] as const;
}));
export const frameDrive = (chassisId:string):string => frames.get(chassisId)?.drive ?? '';
export const frameGuns = (chassisId:string,index:number):readonly string[] => frames.get(chassisId)?.guns[index] ?? [];
const grades = ['','Light','Standard','Heavy','Siege','Capital'];
export const weaponGauge = (mod:ModuleDef):string => grades[moduleTier(mod)];

export function frameSlotError(c:ChassisDef,i:number,mod:ModuleDef):string|null {
  const guns = frameGuns(c.id,i);
  if (i < 0 || i >= c.mounts.length) return 'Unknown station';
  if (mod.kind === 'weapon') {
    if (!guns.length) return 'Equipment bay for armor and utility modules';
    if (!guns.includes(mod.id)) return mod.name+' is incompatible with this weapon station';
  } else if (guns.length) return 'Weapon station only';
  const innate = hullRole(c.id).system;
  if (innate && ((mod.detect && (innate.detect ?? 0) >= mod.detect) ||
      (mod.shieldAura && innate.shieldAura && innate.shieldAura.amount >= mod.shieldAura.amount &&
        innate.shieldAura.radius >= mod.shieldAura.radius))) {
    return c.name + ' already provides equal or stronger coverage';
  }
  return slotError(c,frameDrive(c.id),i,mod);
}

export function frameErrors(d:Design):string[] {
  const errors = validateDesign(d);
  if (errors.length) return errors;
  const c = CHASSIS_BY_ID.get(d.chassis)!;
  if (d.mobility !== frameDrive(c.id)) errors.push(c.name+' uses '+MOBILITY_BY_ID.get(frameDrive(c.id))!.name);
  d.mounts.forEach((id,i) => {
    if (!id) return;
    const err = frameSlotError(c,i,MODULE_BY_ID.get(id)!);
    if (err) errors.push(err);
  });
  return errors;
}

/** Preserve matching stations, then fit the largest modules first. A new
 * hull always gets a compatible primary when the old weapon has no seat. */
export function refitFrame(d:Design,chassisId=d.chassis):Design {
  const c = CHASSIS_BY_ID.get(chassisId)!;
  const out:Design = {...d,chassis:chassisId,mobility:frameDrive(chassisId),mounts:c.mounts.map(()=>null)};
  const parts = d.mounts.flatMap((id,i) => {
    const m = id && MODULE_BY_ID.get(id);
    return m && !m.retired ? [{m,i}] : [];
  }).sort((a,b) => MOUNT_RANK[b.m.mount]-MOUNT_RANK[a.m.mount]);
  let armed = false;
  for (const {m,i} of parts) {
    const slots = c.mounts.map((_,k)=>k).filter(k => !out.mounts[k] && !frameSlotError(c,k,m) && !weaponFitError(out,k,m));
    const k = slots.includes(i) ? i : slots[0];
    if (k === undefined) continue;
    out.mounts[k] = m.id;
    armed ||= m.kind === 'weapon';
  }
  if (!armed) {
    const k = c.mounts.findIndex((_,i)=>frameGuns(c.id,i).length);
    if (k >= 0) out.mounts[k] = frameGuns(c.id,k)[0];
  }
  return out;
}
