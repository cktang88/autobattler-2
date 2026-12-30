// The collection has six close-defense batteries with the same hull and
// role. Name what comes out of each muzzle in the card's limited space.
import { CHASSIS, CHASSIS_BY_ID, MODULE_BY_ID } from '../../shared/parts.ts';
import type { DesignInfo } from './deckstats.ts';

const batteries: Record<string, { label: string; tip: string; aliases?: string }> = {
  shotgun: { label: 'Scattergun', tip: 'Eight pellets per gun. Get close for full damage.' },
  tesla: { label: 'Chain lightning', tip: 'Arcs to four targets per coil. Overloads shields and builds up stun.' },
  concussion: { label: 'Shockwave', tip: 'Staggered blasts slow and shove exposed ground units.', aliases: 'aoe' },
  grenade: { label: 'Grenades', tip: 'Four rounds per launcher. Cover the 15 m blind spot during reloads.', aliases: 'nades aoe' },
  flechette: { label: 'Flechettes', tip: 'Fire down a column to pierce several enemies with each dart.' },
  minigun: { label: 'Minigun', tip: 'Sustained fire builds to full speed in 1.5 seconds.', aliases: 'mg machine gun' },
};

export function riotBattery({ d, job }: DesignInfo) {
  if (d.chassis !== 'riot' || job.key !== 'role-riot') return;
  const weapon = d.mounts.find(id => id && MODULE_BY_ID.get(id)?.kind === 'weapon');
  if (weapon) return batteries[weapon];
}

// Search across fields so "riot shotgun" works even when the gun's
// display name is Scattergun and the player's design has a custom name.
function normalize(text: string) {
  return text.toLowerCase().replace(/[-_]/g, ' ').trim();
}

export function armorySearch(query: string) {
  const terms = normalize(query).split(/\s+/);
  // An exact hull name takes precedence over incidental combinations,
  // e.g. the Riot role on a Striker Frame.
  const exact = terms.length > 1 && CHASSIS.find(c => normalize(c.name) === terms.join(' '));
  return ({ d, job, caps }: DesignInfo) => {
    if (exact) return d.chassis === exact.id;
    if (!terms[0]) return true;
    const haystack = normalize([
      d.name, d.chassis, CHASSIS_BY_ID.get(d.chassis)?.name, job.label,
      d.mobility, d.mobility === 'rotor' ? 'helicopter' : '', caps.has('stealth') ? 'stealth cloak' : '',
      ...d.mounts.flatMap(id => {
        const m = id ? MODULE_BY_ID.get(id) : undefined;
        if (!id || !m) return [];
        const battery = batteries[id];
        return [id, m.name, m.category, m.family, battery?.label, battery?.aliases];
      }),
    ].join(' '));
    return terms.every(term => haystack.includes(term));
  };
}
