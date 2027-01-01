import { FIELD_H, FIELD_W, STANDARD_FIELD } from '../../shared/grid.ts';
import type { MapId } from '../render/ground.ts';

// Orbiting past the tangent to a wall can otherwise whip the camera
// straight up. Limit the pitch response to a change of viewing direction.
const TURN = 1.22, BLEND = .035;

/** Clearance in the vertical plane through focus and eye. The ray reaches
 * the near face after travelling gap / toward cells horizontally. Either
 * look over the roof or keep the eye in front of it, whichever takes less
 * rotation. Both limits are concave in 'toward'. Where their slopes exceed
 * TURN, continue along the tangent to ease in before the wall enters view. */
function clear(pitch: number, rise: number, gap: number, toward: number, distance: number): number {
  const run = Math.max(.5, gap), reach = run / distance;
  if (reach > toward + 1.4) return pitch;

  // atan(toward * rise / run). A roof below the focus can still catch
  // the eye of an upward-looking camera at the far end of the boom.
  const ratio = run / Math.max(.001, rise);
  const face = Math.max(toward, reach, Math.sqrt(Math.max(0, ratio / TURN - ratio * ratio)));
  const over = Math.atan2(face * Math.max(0, rise), run) + Math.min(0, rise) / distance + TURN * (toward - face);
  if (over <= pitch - BLEND) return pitch;

  // acos(reach / toward). The continuation also covers toward <= 0.
  const entry = Math.max(toward, Math.sqrt(.5 * reach * (reach + Math.sqrt(reach * reach + 4 / (TURN * TURN)))));
  const inside = Math.acos(reach / entry) + TURN * (toward - entry);
  const limit = Math.min(over, inside);
  const blend = Math.max(0, BLEND - Math.abs(limit - pitch));
  return Math.max(limit, pitch) + blend * blend / (4 * BLEND);
}

function edge(pitch: number, gap: number, toward: number, distance: number, height: number, side: boolean, fort: boolean) {
  // Heights and setbacks in cells. Bound whole tiers, so panning along a
  // row of posts or individual boulders does not make the camera bob.
  if (!fort) {
    // The rock-strewn berm, its far crest and the two rows of landmarks.
    pitch = clear(pitch, 3.65 - height, gap + 4.35, toward, distance);
    pitch = clear(pitch, 5.25 - height, gap + 11, toward, distance);
    pitch = clear(pitch, 8.2 - height, gap + 28, toward, distance);
    return clear(pitch, 11.5 - height, gap + 39, toward, distance);
  }
  // A little extra width around the optical axis keeps an adjacent gate
  // from filling the lens even when the centre ray just misses it.
  const a = toward + .09 * (1 - toward * toward);
  if (side) {
    // Sea Bastion's lock towers, followed by the machinery on the wall.
    pitch = clear(pitch, 10.1 - height, gap + .65, a, distance);
    return clear(pitch, 13.85 - height, gap + 3.75, a, distance);
  }
  // Blast doors, corner towers, then the keep and its antennae.
  pitch = clear(pitch, 9.8 - height, gap + .55, a, distance);
  pitch = clear(pitch, 15.25 - height, gap + 5.7, a, distance);
  return clear(pitch, 26.5 - height, gap + 19, a, distance);
}

/** Keep the requested focus and orbit distance. (dx,dz) is the unit
 * horizontal direction from the subject back to the camera in world space. */
export function perimeterPitch(
  pitch: number, map: MapId, x: number, z: number, dx: number, dz: number, distance: number, height: number,
) {
  const fort = map === 'bastion' && FIELD_W === STANDARD_FIELD.w && FIELD_H === STANDARD_FIELD.h;
  let p = edge(pitch, x, -dx, distance, height, true, fort);
  p = edge(p, FIELD_W - x, dx, distance, height, true, fort);
  p = edge(p, z, -dz, distance, height, false, fort);
  return edge(p, FIELD_H - z, dz, distance, height, false, fort);
}
