import type { Turret } from './weapons3d.ts';

type Joint = Pick<Turret,'pitch'|'yaw'|'table'|'clearancePitch'|'apron'|'atStop'|'elevation'|'depression'|'rocker'>;

/** The same cam controls a live fire solution and an idle traverse.
 * Keep any existing shoulder stop while solving a firing order. */
export function limitPitch(t:Joint, want:number, firing=false, boreY=0) {
  const c = Math.cos((t.table ?? t.yaw).rotation.y);
  let low = t.depression ? -t.depression(c,t.clearancePitch?.rotation.z) : -1.49;
  if (t.apron) {
    // Intersect the current horizontal bore line with the circular
    // guard. The rotating shoulder offsets the starting point. The two
    // tubes on a stacked slide reach the edge at different inclinations.
    const race = t.table ?? t.yaw;
    const pin = t.table ? t.yaw.position : t.pitch.position;
    const x = race.position.x + pin.z * Math.sin(race.rotation.y);
    const z = race.position.z + pin.z * c;
    const yaw = race.rotation.y + (t.table ? t.yaw.rotation.y : 0);
    const along = x*Math.cos(yaw) - z*Math.sin(yaw);
    const radius=typeof t.apron.radius==='number' ? t.apron.radius : t.apron.radius(race.rotation.y);
    const range = Math.sqrt(Math.max(0,radius**2 - x*x - z*z + along*along)) - along;
    const height = t.apron.level - race.position.y - (t.table ? pin.y : (t.rocker?.rest ?? pin.y));
    low = Math.max(low, Math.atan2(height,range)-Math.asin(boreY/Math.hypot(height,range)));
  }
  const high = t.elevation ? t.elevation(c) : 1.49;
  if (!firing) t.atStop = false;
  else if (((t.depression || t.apron) && want < low-1e-6) || (t.elevation && want > high+1e-6)) t.atStop = true;
  t.pitch.rotation.z = Math.min(high, Math.max(low, want));
  if (t.rocker) {
    // Above the horizon the load transfers to the aft shaft. The
    // receiver lifts out of its trough without sweeping through the deck.
    const {rest,arm}=t.rocker, angle=Math.max(0,t.pitch.rotation.z);
    t.pitch.position.x=arm*(Math.cos(angle)-1);
    t.pitch.position.y=rest+arm*Math.sin(angle);
  }
}
