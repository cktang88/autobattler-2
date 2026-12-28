import { launchFrame, type Rack } from './cassettes.ts';
import type { WCtx } from './wkit.ts';

// Each side of the sight is a removable pack. A short swarm magazine
// leaves more of the elevation fork exposed than the long-range SAMs.
const packs: Record<string, Rack> = {
  rocketL:    { rows: 1, pitch: 0.438, depth: 1.43, angle: 0.21, gap: 0.131 },
  rockets:    { rows: 2, pitch: 0.347, depth: 1.49, angle: 0.29, gap: 0.139 },
  incendiary: { rows: 1, pitch: 0.333, depth: 1.68, angle: 0.36, gap: 0.12 },
  sam:        { rows: 2, pitch: 0.371, depth: 2.16, angle: 0.47, gap: 0.195 },
  swarm:      { rows: 2, pitch: 0.282, depth: 1.24, angle: 0.33, gap: 0.143 },
};

export function blades(C: WCtx): void {
  launchFrame(C, packs[C.mod.id] ?? packs.rockets);
}
