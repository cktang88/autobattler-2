import { Vector3 } from 'three';
import type { Rig } from './units-adapter.ts';
import { surfaceStop } from './bore-clearance.ts';
import { ArmorSocket } from './statusPatch.ts';
import { shieldEntry } from './shields.ts';
import { railSpan } from '../../shared/sim/rail.ts';

const stop=new Vector3(), dir=new Vector3(), mid=new Vector3();

/** The volume of hot material thrown from each plate follows the work
 * remaining in the shot. Scale the calibrated impact radius after its
 * limits, so the first few hits of a mass driver can still differ.
 * Extra charge enlarges the flash more slowly above the rated shot. */
export function penetrationScale(energy:number, nominal:number){
  if(!(nominal>0) || !Number.isFinite(energy))return 1;
  const size=Math.cbrt(Math.max(0,energy)/nominal);
  const extra=size-1;
  return extra<=0 ? size : 1+extra/(1+3*extra);
}

/** A single target can present a shin off the centre of its footprint.
 * Sight through the moving plate, preserving the available horizontal
 * travel and field edge. A multi-hit ray retains the original line. */
export function piercePlate(from:Vector3,plate:Vector3,range:number,out:Vector3,rig?:Rig) {
  const dx=plate.x-from.x,dz=plate.z-from.z;
  const d=Math.hypot(dx,dz);
  if(d<.001)return out.copy(plate);
  const reach=railSpan(from.x,from.z,dx/d,dz/d,Math.max(d,range));
  return railRunout(from,out.copy(from).lerp(plate,reach/d),rig);
}

/** The shot may reach a vehicle's ground footprint before the armor.
 * Render the rest of that crossing *only* for a victim that took damage.
 * This never turns the line or changes which units the simulation hit. */
export function railRunout(from:Vector3, end:Vector3, rig?:Rig){
  const dx=end.x-from.x, dz=end.z-from.z;
  const length=Math.hypot(dx,dz);
  if(length<.001)return end;
  let reach=length;
  if(rig){
    const center=rig.root.position;
    const d=((center.x-from.x)*dx+(center.z-from.z)*dz)/length;
    reach=railSpan(from.x,from.z,dx/length,dz/length,Math.max(length,d+.46*Math.max(rig.L,rig.W)));
  }
  if(end.y<from.y)reach=Math.min(reach,length*Math.max(0,from.y-.018)/(from.y-end.y));
  return end.lerp(from,1-reach/length);
}

/** Resolve a hit *reported by the simulation*. The range limit of a
 * rail is not an impact. Depth-test from both ends to find the first
 * entry and last exit, including the swept limbs of a walking vehicle. */
export function railCrossing(rig:Rig, from:Vector3, to:Vector3, shield:boolean, pixels:number) {
  const center=rig.root.position;
  dir.subVectors(to,from);
  const span=dir.length();
  if(span<.001)return;
  dir.divideScalar(span);
  if(shield){
    const d=shieldEntry(rig,from.x-center.x,from.y-center.y,from.z-center.z,dir.x,dir.y,dir.z);
    if(d<=span)return {entry:from.clone().addScaledVector(dir,d)};
    return;
  }
  const along=Math.max(0,Math.min(span,mid.subVectors(center,from).dot(dir)));
  mid.copy(from).addScaledVector(dir,along);
  if(rig.inFormation || pixels<44){
    // Don't traverse a tiny target's detail triangles. Stay on the
    // firing line and bias the light towards its facing side.
    const lead=.37*Math.min(rig.L,rig.W);
    return {entry:mid.clone().addScaledVector(dir,-Math.min(lead,along))};
  }
  const parts=rig.tpl.solids, front=new ArmorSocket();
  stop.copy(to);
  const first=surfaceStop(parts,rig,from,stop,false);
  if(first<0){
    // A capsule can catch an edge even when the visible ray just misses
    // a moving joint. Leave a graze on metal, never a burst in the gap.
    front.near(rig,mid);
    if(front.mesh<0)return;
    const p=front.point;
    const d=stop.subVectors(p,from).dot(dir);
    if(d<0 || d>span || stop.copy(from).addScaledVector(dir,d).distanceToSquared(p)>.09)return;
    return {entry:p,front,graze:true};
  }
  const entry=front.attach(rig,{mesh:first,point:stop});
  stop.copy(from);
  const last=surfaceStop(parts,rig,to,stop,false);
  if(last<0 || stop.distanceToSquared(entry)<.01)return {entry,front};
  const back=new ArmorSocket();
  const exit=back.attach(rig,{mesh:last,point:stop});
  return {entry,front,exit,back};
}
