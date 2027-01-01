import { Quaternion, Vector3 } from 'three';
import type { Rig } from './units-adapter.ts';

export interface ImpactMotion {
  start: number;
  bearing: number;
  strength: number;
  struck: boolean;
}

interface Receiver {
  rig: Rig;
  posed: boolean;
  motion?: ImpactMotion;
}

const axis = new Vector3(), rotation = new Quaternion();

/** Ignore chip damage. The energy is the work of this one incoming
 * projectile or the attenuated part of the blast that reached the hull. */
export function strikeHull(v:Receiver, time:number, dx:number, dz:number, energy:number, delay=0):void {
  if (!v.posed || energy<100 || !(dx || dz)) return;
  const rig=v.rig;
  if (rig.flying || !rig.tpl?.suspension || rig.tpl.design.chassis==='longarm') return;
  const strength=Math.min(1.64,.32*Math.log2(energy/80));
  const start=time+delay, last=v.motion;
  // One pressure front may have many fragments. Leave the suspension
  // time to land before another burst can lift the same set of wheels.
  if (last && (last.struck || last.strength>=strength)) return;
  v.motion={start,bearing:Math.atan2(dz,dx),strength,struck:false};
}

/** Heavy bursts and a collapsing machine can push air and soil past the
 * damage radius. Move only the light running gear. No damage, translation,
 * targeting or movement is synthesized by this secondary response. */
export function pressureKick(actors:Iterable<Receiver>, time:number, x:number, z:number, radius:number, energy:number):void {
  for(const v of actors) {
    const rig=v.rig;
    if(!v.posed || rig.S>2 || rig.flying)continue;
    const dx=rig.root.position.x-x, dz=rig.root.position.z-z;
    const d2=dx*dx+dz*dz;
    if(d2>=radius*radius)continue;
    const d=Math.sqrt(d2);
    // Propagation across a five-metre cell at about the speed of sound.
    strikeHull(v,time,dx,dz,energy*(1-d/radius)**2,d/67);
  }
}

/** The normal pose has already placed the root on its grade. Drive the
 * same dampers as gun recoil, then let a hard shove unload the close axle
 * about the opposite tyre or track. The next pose restores exact contact. */
export function loadSuspension(v:Receiver, time:number, heading:number):void {
  const hit=v.motion!, rig=v.rig, age=time-hit.start;
  if(age<0)return;
  if(age>.32){v.motion=undefined;return;}
  const a=hit.bearing-heading;
  if(!hit.struck){
    rig.rock(a+Math.PI,hit.strength);
    hit.struck=true;
  }
  const s=rig.tpl.suspension;
  const lift=s.rolling && rig.S<=2 ? Math.min(.145, Math.max(0,(hit.strength*s.response-.63)*.089)) : 0;
  const x=Math.cos(a), z=Math.sin(a);
  const arm=.39*rig.L*Math.abs(x)+.44*rig.W*Math.abs(z);
  const travel=arm*lift;
  const duration=Math.min(.32,Math.sqrt(1.48*travel));
  if(age<duration){
    const t=age/duration, tilt=4*t*(1-t)*lift;
    rig.root.quaternion.multiply(rotation.setFromAxisAngle(axis.set(z,0,-x),tilt));
    rig.root.position.y+=arm*Math.sin(tilt);
  } else if(age>=.18) v.motion=undefined;
}
