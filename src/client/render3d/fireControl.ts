import * as T from 'three';
import { limitPitch } from '../proto3d/pitchStops.ts';
import type { Turret } from '../proto3d/weapons3d.ts';

const offset = new T.Vector3();
const target = new T.Vector3(), inverse = new T.Matrix4();
const asin = (v:number) => Math.asin(T.MathUtils.clamp(v,-1,1));

// A direct-fire barrel offset from the turntable sweeps a tangent around
// it. Shoulder wrists can toe in independently, seekers can turn after
// launch and upright discharge crowns have no bore to align.
type Bearing=Pick<Turret,'yaw'|'pitch'|'shoulderArc'|'host'|'fixed'|'coupled'|'muzzles'> & Partial<Pick<Turret,'shot'>>;
export function eccentricBore(t:Bearing) {
  return !!t.pitch.position.z && !t.fixed && !t.coupled && !t.shoulderArc &&
    t.host===undefined && t.shot!=='rocket' && t.muzzles[0]?.parent!==t.yaw;
}

/** Solve in the bearing parent's current frame, after suspension, aircraft
 * bank and any host turntable. The bore may miss both axes of rotation.
 * Project its lateral offset out of the yaw triangle, then the tube height
 * out of the elevation triangle. Recoil only changes distance along +X. */
export function layGun(t:Bearing & Pick<Turret,'sweep'|'depression'|'apron'|'table'|'rocker'|'elevation'|'exitPitch'|'ventralCeiling'|'atStop'>, parent:T.Matrix4, point:T.Vector3, tube:number, arc=false, spindle?: T.Object3D, mode:'shot'|'survey'='shot', waist?:number) {
  const tip=t.muzzles[tube % t.muzzles.length];
  if (t.fixed || t.coupled || !tip) return;
  const pivot=t.pitch.position, bearing=t.yaw.position;
  target.copy(point).applyMatrix4(inverse.copy(parent).invert()).sub(bearing);
  const range=Math.hypot(target.x,target.z);
  if (range<1e-5) {
    // With no lateral baseline the bore cannot slew onto a target on
    // its own axis. Retain the previous traverse until it passes.
    t.atStop=true;
    return;
  }
  t.atStop=false;
  // The locator is local to the rotating drum. Its lateral offset changes
  // every frame, even between two shots from the same indexed barrel.
  offset.copy(tip.position);
  if (spindle) offset.applyQuaternion(spindle.quaternion).add(spindle.position);
  // A vertical discharge marker lives on the yaw frame itself. Its
  // offset already includes the lateral reach of the hand or shoulder.
  const side=tip.parent===t.yaw?offset.z:pivot.z+offset.z;
  const lead=t.shoulderArc!==undefined && t.host===undefined;
  let yaw=-Math.atan2(target.z,target.x)+(lead ? 0 : asin(side/range));
  if(lead && waist!==undefined)yaw=waist;
  if (t.sweep) {
    // Three rotates +X toward -Z. Convert the hull's physical stops to
    // that convention after resolving the offset of the firing tube.
    yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));
    const reachable=T.MathUtils.clamp(yaw,-t.sweep[1],-t.sweep[0]);
    t.atStop=Math.abs(reachable-yaw)>1e-6;
    yaw=reachable;
  }
  if(t.shoulderArc && !lead) {
    yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));
    t.atStop ||= Math.abs(yaw)>t.shoulderArc+1e-6;
    yaw=T.MathUtils.clamp(yaw,-t.shoulderArc,t.shoulderArc);
  }
  // The limiting heading still gives a smooth track through a flyover.
  // Clamping the sine alone would permit firing at an unreachable point.
  if (!arc && Math.abs(side)>range+1e-6 && mode==='shot' && eccentricBore(t)) t.atStop=true;
  t.yaw.rotation.y=yaw;
  if (arc) {
    if (t.elevation || t.depression) limitPitch(t,t.pitch.rotation.z,true);
    return;
  }
  let forward:number;
  if (t.shoulderArc && lead) {
    // Transform through the moving waist first. A sight correction or
    // beam hold belongs to the wrist, never the entire shoulder bridge.
    const x=(waist===undefined ? range : target.x*Math.cos(yaw)-target.z*Math.sin(yaw))-pivot.x;
    const z=pivot.z-(waist===undefined ? 0 : target.x*Math.sin(yaw)+target.z*Math.cos(yaw));
    const span=Math.hypot(x,z);
    const shoulder=Math.atan2(z,x)+asin(offset.z/Math.max(span,1e-5));
    t.atStop ||= Math.abs(shoulder)>t.shoulderArc+1e-6;
    t.pitch.rotation.y=T.MathUtils.clamp(shoulder,-t.shoulderArc,t.shoulderArc);
    forward=Math.sqrt(Math.max(0,span*span-offset.z*offset.z));
  } else forward=Math.sqrt(Math.max(0,range*range-side*side))-(t.rocker ? 0 : pivot.x);
  const up=target.y-(t.rocker?.rest ?? pivot.y);
  // Solve from the fixed shaft, never from the previous frame's cradle.
  if (t.rocker && up>offset.y) forward+=t.rocker.arm;
  const length=Math.hypot(forward,up);
  if(length<1e-5) return;
  const requested=Math.atan2(up,forward)-asin(offset.y/length);
  if(t.rocker && requested>0 && mode==='shot' &&
      length*length-offset.y*offset.y <= (offset.x+t.rocker.arm+.007)**2) t.atStop=true;
  // The first part of motor travel is constrained to the rail. Above a
  // belly rack's ceiling the seeker pitches up only after clearing the
  // aircraft. Traverse limits and physical obstructions still veto it.
  let launch=t.exitPitch===undefined ? requested : Math.max(t.exitPitch,requested);
  if(t.ventralCeiling){
    // The inboard rail crosses the keel before the opposite pylon.
    // Begin dipping at 6 degrees inboard, reaching -19 by 21 degrees.
    const cross=Math.sin(yaw)*Math.sign(bearing.z);
    const ceiling=t.ventralCeiling(Math.cos(yaw));
    launch=Math.min(launch,T.MathUtils.lerp(ceiling,-.33,T.MathUtils.smoothstep(cross,.10,.36)));
  }
  limitPitch(t,launch,true,offset.y);
}

/** Slope at release of the rocket loft in battle.ts. Use the mean height
 * across the whole ripple so the launcher doesn't rock between tubes. */
export function rocketPitch(distance:number) {
  const range=Math.max(1,distance);
  return Math.atan(4*(.15+.045*range)/range);
}
