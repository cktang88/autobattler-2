import type { ModuleDef } from '../../shared/types.ts';

// Render units are five-metre cells. Calibre sets the size of the hole,
// energy drives the incandescent jet and the fan of secondary fragments.
export function contactPower(calibre: number, blast: number): number {
  const energy = Math.max(0, (blast - .45) / .65);
  return Math.min(2.8, .47 * calibre + .53 * energy * energy);
}

/** Permanent mark left by one body. A large feed or a multi-tube
 * launcher can produce an impressive flash while each penetrator
 * leaves only a small pit. Energy already belongs to this single round.
 * Use receiver size as a modest bore correction, never a second yield. */
export function projectileScar(def: ModuleDef, size: number, energy: number, fragment = false) {
  if (!(energy > 0) || def.visual === 'emp' || (def.category === 'bomb' && def.stun)) return 0;
  // The darts and submunitions fit inside a shared envelope. Barrage
  // instead expels six full-calibre shells through three separate tubes.
  const split = fragment ? def.cluster?.count : def.projectile === 'bullet' || def.category === 'bomb'
    ? def.pellets : undefined;
  const calibre = Math.sqrt(Math.max(0, size) / Math.max(1, split ?? 1));
  const mark = .027 + .068 * calibre + .0158 * Math.sqrt(energy);
  // At the largest scales most excess damage passes into the hull.
  return mark <= .52 ? mark : .62 - .01 / (mark - .42);
}

// Splash already measures a radius. Apply only a fraction of the energy
// correction to flame and smoke so a heavy shell doesn't hide the battle.
// Callers retain the unmodified simulation radius for the damage indicator.
export function burstRadius(radius: number, blast: number): number {
  return Math.min(6.4, Math.max(.15, radius) * (.46 + .54 * blast));
}

// A shaped charge on a plate has no useful splash radius. The listed
// damage represents the round even if only one point of target HP remains.
export function plateCharge(damage: number, blast: number): number {
  return Math.min(1.8, Math.sqrt(Math.max(1, damage)) * (.023 + .027 * blast));
}

/** Corrosion and field-driven disruption have their own material
 * response. Only a hot discharge punches a glowing crater. Scale the
 * affected area with deposited energy including ramp and void damage. */
export function opticalScar(def:ModuleDef,maxHp:number,focus=0,energy?:number) {
  if(!def.damage || def.heal || def.slow || def.shred || def.visual==='gravity' ||
     (def.disarm && def.projectile==='beam'))return 0;
  // A live beam already carries the ramp and target-dependent work.
  // Each reflected or chained leg has its own (usually smaller) value.
  const work=energy??(def.damage*(1+((def.ramp??1)-1)*focus)+(def.pctHp??0)*maxHp);
  if(!(work>0))return 0;
  const sustained=def.ramp ? .04+.16*focus : 0;
  return Math.min(.56,.044+.015*Math.sqrt(Math.max(0,work))+sustained);
}
