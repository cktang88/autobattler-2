import type { ModuleDef } from '../../shared/types.ts';

// Render units are five-metre cells. Calibre sets the size of the hole,
// energy drives the incandescent jet and the fan of secondary fragments.
export function contactPower(calibre: number, blast: number): number {
  const energy = Math.max(0, (blast - .45) / .65);
  return Math.min(2.8, .47 * calibre + .53 * energy * energy);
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
