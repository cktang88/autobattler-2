import { assaultRig } from '../assault.ts';
import type { Design } from '../types.ts';
import type { SimUnit } from './types.ts';

// The Crab hammer has a longer telescoping shank than its drill and claw.
export function toolTravel(d: Design): number {
  const rig = assaultRig(d.chassis);
  if (!rig || rig.drive !== d.mobility) return 0;
  return d.mounts.includes('hammer') ? 2.02 : rig.travel;
}

// Solid low armor inside the planted shoes, measured on the fitted rigs
// at tool height. Local forward, lateral, half length and half width in
// field cells. Keep gait animation out of the deterministic simulation.
type Shoe = readonly [number, number, number, number];
function four(front: Shoe, rear: Shoe): Shoe[] {
  const mirror = ([x, y, l, w]: Shoe): Shoe => [x, -y, l, w];
  return [front, mirror(front), rear, mirror(rear)];
}
const shoes = new Map<string, Shoe[]>([
  ['titan',      [[.11, 2.81, 1.2, .67], [-.51, -2.81, 1.2, .67]]],
  ['lance',      [[.88, 1.54, 1.31, .54], [.23, -1.54, 1.31, .54]]],
  ['monolith',   [[.35, 1.74, 1.5, .74], [-.30, -1.74, 1.5, .74]]],
  ['warlord',    [[.11, 1.01, .42, .11], [-.07, -1.01, .42, .11]]],
  ['broodmother', four([1.58, 1.99, .25, .25], [-1.58, 1.99, .25, .25])],
  ['citadel',    four([1.82, 3.11, .56, .75], [-2.45, 2.97, .56, .75])],
  ['arachne',    four([2.73, 4.19, .66, .70], [-4, 3.68, .78, .78])],
  ['scorpion',   four([1.39, 1.05, .10, .08], [-1.42, 1.04, .10, .08])],
]);

// At bumper height the outer rubber extends past the sloping toe cap.
// Stop the Scout there so the wheels stay out of the steel. Other tools
// approach the higher armor on their existing adjustable stroke.
const titanSoles:Shoe[]=[[.11,2.81,1.34,.7],[-.51,-2.81,1.34,.7]];

/** Pick the same low plate for pursuit, traverse and the final reach check.
 * Measure from the nose to break near ties in favor of the current
 * approach and keep a bearing even under an overhanging outrigger. */
export function meleeFoot(u: SimUnit, t: SimUnit, out: {x: number; y: number}): boolean {
  // Anchored castles borrow a Monolith chassis but have a continuous base.
  if (t.design.mobility !== 'titanlegs' && t.design.mobility !== 'spider') return false;
  const feet = t.design.chassis==='titan' && u.design.chassis==='scout'
    ? titanSoles : shoes.get(t.design.chassis);
  if (!feet || t.flying) return false;
  const dx = u.x - t.x, dy = u.y - t.y;
  const c = Math.cos(t.angle), s = Math.sin(t.angle);
  const noseX = dx * c + dy * s + .22 * Math.cos(u.angle - t.angle);
  const noseY = dy * c - dx * s + .22 * Math.sin(u.angle - t.angle);
  let best = Infinity;
  for (const [cx, cy, l, w] of feet) {
    const px = Math.max(cx - l, Math.min(cx + l, noseX));
    const py = Math.max(cy - w, Math.min(cy + w, noseY));
    const cost = (px - noseX) ** 2 + (py - noseY) ** 2;
    if (cost >= best - 1e-6) continue;
    best = cost;
    out.x = t.x + px * c - py * s;
    out.y = t.y + px * s + py * c;
  }
  return true;
}
