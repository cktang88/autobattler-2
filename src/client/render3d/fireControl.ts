import * as T from 'three';
import type { Turret } from '../proto3d/weapons3d.ts';

const offset = new T.Vector3();
const target = new T.Vector3(), inverse = new T.Matrix4();
const asin = (v:number) => Math.asin(T.MathUtils.clamp(v,-1,1));

/** Solve in the bearing parent's current frame, after suspension, aircraft
 * bank and any host turntable. The bore may miss both axes of rotation.
 * Project its lateral offset out of the yaw triangle, then the tube height
 * out of the elevation triangle. Recoil only changes distance along +X. */
export function layGun(t:Pick<Turret,'yaw'|'pitch'|'muzzles'|'fixed'|'coupled'|'lift'|'depression'|'atStop'>, parent:T.Matrix4, point:T.Vector3, tube:number, arc=false, spindle?: T.Object3D) {
  const tip=t.muzzles[tube % t.muzzles.length];
  if (t.fixed || t.coupled || !tip) return;
  if (t.depression) t.atStop=false;
  const pivot=t.pitch.position, bearing=t.yaw.position;
  target.copy(point).applyMatrix4(inverse.copy(parent).invert()).sub(bearing);
  const range=Math.hypot(target.x,target.z);
  if (range<1e-5) return;
  // The locator is local to the rotating drum. Its lateral offset changes
  // every frame, even between two shots from the same indexed barrel.
  offset.copy(tip.position);
  if (spindle) offset.applyQuaternion(spindle.quaternion).add(spindle.position);
  const side=pivot.z+offset.z;
  const yaw=-Math.atan2(target.z,target.x)+asin(side/range);
  t.yaw.rotation.y=yaw;
  if (t.lift) {
    const {rest,stroke,start,end,byRange}=t.lift;
    const next=rest+stroke*(1-T.MathUtils.smoothstep(byRange ? range : Math.cos(yaw),end,start));
    target.y+=bearing.y-next;
    bearing.y=next;
  }
  if (arc) return;
  const forward=Math.sqrt(Math.max(0,range*range-side*side))-pivot.x;
  const up=target.y-pivot.y;
  const length=Math.hypot(forward,up);
  if(length<1e-5) return;
  const requested=Math.atan2(up,forward)-asin(offset.y/length);
  const lower=t.depression?-t.depression(Math.cos(yaw)):-1.49;
  if (t.depression) t.atStop=requested<lower-1e-6;
  t.pitch.rotation.z=T.MathUtils.clamp(requested,lower,1.49);
}

/** Slope at release of the rocket loft in battle.ts. Use the mean height
 * across the whole ripple so the launcher doesn't rock between tubes. */
export function rocketPitch(distance:number) {
  const range=Math.max(1,distance);
  return Math.atan(4*(.15+.045*range)/range);
}
