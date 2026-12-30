import type { Turret } from './weapons3d.ts';

type Joint = Pick<Turret,'pitch'|'yaw'|'table'|'atStop'|'elevation'|'depression'>;

/** The same cam controls a live fire solution and an idle traverse.
 * Keep any existing shoulder stop while solving a firing order. */
export function limitPitch(t:Joint, want:number, firing=false) {
  const c = Math.cos((t.table ?? t.yaw).rotation.y);
  const low = t.depression ? -t.depression(c) : -1.49;
  const high = t.elevation ? t.elevation(c) : 1.49;
  if (!firing) t.atStop = false;
  else if ((t.depression && want < low-1e-6) || (t.elevation && want > high+1e-6)) t.atStop = true;
  t.pitch.rotation.z = Math.min(high, Math.max(low, want));
}
