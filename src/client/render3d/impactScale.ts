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
