import type { ModuleDef } from '../../shared/types.ts';

const clamp = (x:number, lo:number, hi:number) => Math.min(hi, Math.max(lo, x));
const bore = { S:.3, M:.6, L:1.2, XL:2.1 };

/**
 * One discharge, evaluated when caching a weapon style. An attack can
 * launch many pellets in one flash or several missiles in separate events.
 * Neither the magazine's total damage nor the reload is the muzzle energy.
 * Elite guidance equipment costs more without needing more propellant.
 */
export function ordnanceScale(m?:ModuleDef) {
  if (!m) return { size:.6, blast:1, flash:1, trace:1, plume:1, impulse:1 };
  const size = bore[m.mount] * (.75 + .5 * (m.caliber ?? .5));
  const pellets = Math.max(1,m.pellets ?? 1);
  const damage = Math.max(0,m.damage ?? 0);
  // Sublinear response keeps a strategic payload within the HDR range.
  const output = Math.log2(1 + damage * Math.sqrt(pellets) / 24);
  const continuous = m.projectile === 'beam' || m.projectile === 'flame';
  const rapid = continuous ? 0 : clamp((.22 - (m.cooldown ?? 1)) / .17, 0, 1);
  const energy = .72 + .118 * output + .068 * Math.sqrt(size);
  const flash = clamp(energy * (1 - .22 * rapid), .5, 1.48);
  const plume = clamp(energy * (1 - .36 * rapid), .48, 1.55);
  const blast = clamp(.65 + .133 * Math.log2(1 + damage / 24) + .09 * Math.sqrt(size), .58, 1.64);
  const trace = clamp(.79 + .065 * output + .065 * Math.sqrt(size), .78, 1.29);
  const impulse = clamp(energy * (1 - .32 * rapid), .53, 1.45);
  return { size, flash, plume, blast, trace, impulse };
}

/** Natural size of the gas jet, limited by the liner of the fitted
 * receiver. One gun can be scaled very differently on a jet and a tank.
 * The optical bloom stays readable a little longer than the jet. */
export function rapidFlash(kind:'gun'|'ac'|'gatling', energy:number, diameter:number):number {
  const nominal = kind==='gun' ? .068+energy*.46 : (kind==='ac' ? .097 : .12)+energy*.62;
  if (!(diameter>0)) return nominal;
  const lip = kind==='gun' ? .04+4.5*diameter : kind==='ac' ? .044+6.4*diameter : .057+7.15*diameter;
  return Math.min(nominal,lip);
}
