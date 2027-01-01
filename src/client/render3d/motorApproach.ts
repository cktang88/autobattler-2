import { MathUtils, Vector3 } from 'three';
import { hullK } from '../../shared/mountgeo.ts';
import type { SimProjectile, SimUnit } from '../../shared/sim/types.ts';
import { ArmorSocket } from './statusPatch.ts';
import { clipShield } from './shields.ts';
import { surfaceStop } from './bore-clearance.ts';
import { exposedPlate } from './plateTarget.ts';
import type { Rig } from './units-adapter.ts';
import type { Booster } from './booster.ts';

const aim=new Vector3(), line=new Vector3();

/** Distance to the simulator's contact footprint. A square has a round
 * footprint, elongated units collide on their oriented rectangle. */
export function approachGap(u:SimUnit,x:number,z:number,cx=u.x,cz=u.y,angle=u.angle) {
  const {fw,fh,size}=u.stats, k=hullK(size);
  const dx=x-cx, dz=z-cz;
  if(fw===fh)return Math.max(0,Math.hypot(dx,dz)-k*fw);
  const c=Math.cos(angle), s=Math.sin(angle);
  return Math.hypot(Math.max(0,Math.abs(c*dx+s*dz)-k*fh),Math.max(0,Math.abs(c*dz-s*dx)-k*fw));
}

/** A rocket leaves the real tube along its axis. The simulated round
 * vanishes on the edge of the footprint, often well before it reaches
 * a walker's leg. Close the visual path on metal as that gap runs out. */
export class MotorApproach {
  readonly socket:ArmorSocket;
  readonly origin:Vector3;
  readonly end=new Vector3();
  target:number;
  guided:boolean;
  private fraction=0;
  private length:number;

  constructor(p:SimProjectile, target:SimUnit, rig:Rig, from:Vector3, height:number) {
    this.origin=from.clone();
    this.target=target.id;
    this.guided=p.kind==='missile';
    this.length=Math.hypot((p.tx??target.x)-from.x,(p.ty??target.y)-from.z);
    // Project the individual round's pattern through the armor. A gap
    // between the legs should resolve to the exposed edge on this side.
    const c=rig.root.position;
    aim.set(c.x+(p.tx??target.x)-target.x,height,c.z+(p.ty??target.y)-target.y);
    const mesh=surfaceStop(rig.tpl.solids,rig,from,aim,false);
    if(mesh<0)this.socket=exposedPlate(rig,from)??new ArmorSocket();
    else {
      this.socket=new ArmorSocket();
      this.socket.attach(rig,{mesh,point:aim});
    }
    if(this.socket.mesh<0)this.socket.attach(rig,{mesh:-1,point:aim});
  }

  contact(rig:Rig,shield:boolean) {
    this.end.copy(this.socket.pose(rig));
    if(shield)clipShield(rig,rig.root.position,this.origin,this.end);
    return this.end;
  }

  advance(motor:Booster,p:SimProjectile,u:SimUnit,rig:Rig,x:number,z:number,progress=p.progress) {
    if(motor.visible<1 || motor.plumeLimit<=0)return;
    const shield=u.shield>0 || u.auraShield>0;
    const dest=this.contact(rig,shield);
    const dx=x-this.origin.x,dz=z-this.origin.z;
    const traveled=Math.hypot(dx,dz);
    // Measure both ends at the same interpolated instant. Adding a
    // fraction of the next sim step made the exhaust kink every tick.
    const center=rig.root.position;
    let gap=approachGap(u,x,z,center.x,center.z,-rig.root.rotation.y);
    if(!this.guided && p.loft && p.loft>1 && progress>0 && progress<1){
      // A lofted rocket can pass over the footprint until descent.
      const peak=p.loft;
      const down=.5+.5*Math.sqrt(Math.max(0,1-1/peak));
      gap=Math.max(gap,this.length*(down-progress));
    }
    const q=this.fraction=Math.max(this.fraction,traveled/Math.max(.001,traveled+gap));
    const n=motor.nose;
    // Retain the launch arc, ejection fan and exhaust clearance until the
    // fins have deployed. Close the remaining distance on the terminal
    // bearing without jerking the motor back to a target behind it.
    const free=MathUtils.smoothstep(motor.plumeLimit,0,.9*motor.length);
    const blend=free*MathUtils.smoothstep(q,shield ? 0 : .08,shield ? .49 : .87);
    if(!blend)return;
    // An unguided round cannot follow a dodge beyond the footprint.
    if(!this.guided && p.tx!==undefined && p.ty!==undefined){
      const miss=approachGap(u,p.tx,p.ty);
      if(miss>=.7)return;
      if(miss>0)dest.lerp(n,MathUtils.smoothstep(miss,0,.7));
    }
    line.lerpVectors(this.origin,dest,q);
    n.lerp(line,blend);
  }
}

/** A downed shield can put a second strike several metres farther away
 * in one tick. The same discontinuity occurs on a very steep climb, when
 * the simulator's horizontal sweep ends with the missile still on its rail.
 * Limit *distance* and keep the flight independent of display frame rate. */
export function motorStep(speed:number, dt:number) {
  return Math.max(24, speed * 1.55) * dt;
}

export function steerMotor(nose:Vector3, x:number, y:number, z:number, step:number) {
  const dx=nose.x-x, dy=nose.y-y, dz=nose.z-z;
  const d2=dx*dx+dy*dy+dz*dz;
  if(d2>step*step) {
    const k=step/Math.sqrt(d2);
    nose.set(x+dx*k,y+dy*k,z+dz*k);
  }
}

/** Last fraction of a booster flight after the horizontal sweep has
 * retired it. Preserve the launch tangent on an abbreviated climb. */
export class TerminalRun {
  readonly from:Vector3;
  readonly control:Vector3;
  readonly nose=new Vector3();
  readonly axis=new Vector3();
  readonly duration:number;
  readonly began:number;

  constructor(from:Vector3, axis:Vector3, to:Vector3, speed:number, now:number, dt:number) {
    const gap=from.distanceTo(to);
    this.duration=Math.min(.18,gap/speed);
    this.began=now-Math.min(dt,this.duration*.65);
    this.from=from.clone();
    this.control=from.clone().addScaledVector(axis,gap*.42);
    this.nose.copy(from);
    this.axis.copy(axis);
  }

  sample(now:number, to:Vector3) {
    const t=this.duration>0 ? MathUtils.clamp((now-this.began)/this.duration,0,1) : 1;
    const a=this.nose.lerpVectors(this.from,this.control,t);
    const b=line.lerpVectors(this.control,to,t);
    this.axis.subVectors(b,a).normalize();
    a.lerp(b,t);
    return t;
  }
}
