import type { ModuleDef } from '../../shared/types.ts';
import { moduleTier } from '../../shared/parts.ts';
import { classPos } from '../../shared/weaponsize.ts';

const clamp = (x:number, lo:number, hi:number) => Math.min(hi, Math.max(lo, x));
// The M socket accepts two distinct receiver sizes. Measure the gun, not
// the chassis it is on. Keep the five bands disjoint even at their edges.
const receiver = [0, .28, .58, .84, 1.47, 2.54];

function firingSize(m: ModuleDef) {
  // classPos combines the model's calibre and housing mass. The final
  // allowance accounts for weapons with a deliberately narrow emitter.
  return receiver[moduleTier(m)] * (.88 + .18 * classPos(m) + .06 * clamp(m.caliber ?? .5, 0, 1));
}

// Reserve the last part of the range for boosts. A flat clamp made
// an upgraded mass driver recoil exactly like a damaged one.
function response(value: number, floor: number, ceiling: number) {
  const room = .16;
  const extra = value - (ceiling - room);
  return extra <= 0 ? Math.max(floor, value) : ceiling - room * room / (room + extra);
}

/**
 * One discharge, evaluated when caching a weapon style. An attack can
 * launch many pellets in one flash or several missiles in separate events.
 * Neither the magazine's total damage nor the reload is the muzzle energy.
 * Elite guidance equipment costs more without needing more propellant.
 */
export function ordnanceScale(m?:ModuleDef, payload?:number) {
  if (!m) return { size:.6, blast:1, flash:1, trace:1, plume:1, impulse:1 };
  const size = firingSize(m);
  const pellets = Math.max(1,m.pellets ?? 1);
  const damage = Math.max(0,payload ?? m.damage ?? 0);
  // The propellant in a scatter cartridge drives one muzzle event.
  // Only a *single* pellet's work accompanies it downrange, even when
  // the parent weapon releases a dozen bodies at the same instant.
  const shot = Math.log2(1 + damage / 20);
  const output = pellets===1 ? shot : Math.log2(1 + damage*Math.sqrt(pellets)/20);
  const continuous = m.projectile === 'beam' || m.projectile === 'flame' || m.id==='plasma';
  const rapid = continuous ? 0 : clamp((.22 - (m.cooldown ?? 1)) / .17, 0, 1);
  const hardware=Math.sqrt(size);
  const energy = .554 + .157 * output + .147 * hardware;
  const flash = response(energy * (1 - .19 * rapid), .42, 1.97);
  const plume = response((.56+.146*output+.166*hardware) * (1 - .34 * rapid), .40, 1.91);
  const blast = response(.59 + .14 * shot + .115 * hardware, .55, 1.94);
  const trace = response(.525 + .122 * shot + .225 * hardware, .54, 1.86);
  const impulse = response((.62+.134*output+.141*hardware) * (1 - .31 * rapid), .47, 1.63);
  return { size, flash, plume, blast, trace, impulse };
}

/** Couple pressure to the installed throat without a hard ceiling.
 * A hot round through a small liner has room to expand once it clears
 * the crown. An oversized brake on a weak gun has much less influence.
 * Both arguments are predicted jet lengths in field cells. */
export function gasReach(load:number,port:number):number {
  if(!(port>0) || !(load>0))return Math.max(0,load);
  return load*(port/load)**(load>port?.68:.19);
}

/** Relative work for a family tuned at a known nominal discharge.
 * Radius grows more slowly than energy. Axial alignment, vent spacing,
 * the nose clearance and the metal projectile itself must never change. */
export function gasScale(load:number, reference:number):number {
  return ((.12+Math.max(0,load))/(.12+reference))**.43;
}

/** Natural size of a rapid burst through its fitted receiver. */
export function rapidFlash(kind:'gun'|'ac'|'gatling', energy:number, diameter:number):number {
  const nominal = kind==='gun' ? .068+energy*.46 : (kind==='ac' ? .097 : .12)+energy*.62;
  if (!(diameter>0)) return nominal;
  const lip = kind==='gun' ? .04+4.5*diameter : kind==='ac' ? .044+6.4*diameter : .057+7.15*diameter;
  return gasReach(nominal,lip);
}

/** Scale the 75 mm autoloader, heavy smoothbore and twin tank guns
 * together. The brake redistributes gas sideways, it cannot make a
 * lighter cartridge dwarf the full-bore round on the same vehicle. */
export function cannonJet(load:number, diameter:number, smooth:boolean):number {
  const drive=load*(smooth?.93:.71);
  return diameter>0 ? gasReach(drive,.142+diameter*16.4) : drive;
}
