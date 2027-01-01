import { shieldCenter, shieldHeight, shieldRadius } from './shields.ts';

export interface ArcPath {
  mx:number; my:number; mz:number;
  cx:number; cy:number; cz:number;
  tx:number; ty:number; tz:number;
}

export interface Intercept {
  unit:number; x:number; y:number; z:number; nx:number; nz:number; top:boolean;
  /** The nose touches at q. The center still trails by half a casing. */
  q:number; center:number; shield:true;
}

type Dome = Parameters<typeof shieldRadius>[0] & {root:{position:{x:number; y:number; z:number}}};

export function curveAt(m:number,c:number,t:number,q:number) {
  const a=1-q;
  return a*a*m+2*a*q*c+q*q*t;
}

/** The simulation bursts artillery at the end of the ground track. Only
 * intercept a shell inbound to a covered point. A neighbour that took
 * splash damage cannot pull a ground burst onto its shield. */
export function arcShield(unit:number, rig:Dome, b:ArcPath, length:number):Intercept|undefined {
  const p=rig.root.position;
  const dx=b.tx-p.x, dz=b.tz-p.z, R=shieldRadius(rig);
  if(dx*dx+dz*dz>R*R)return;
  const H=shieldHeight(rig), y=p.y+shieldCenter(rig);
  const inside=(q:number)=>{
    const u=(curveAt(b.mx,b.cx,b.tx,q)-p.x)/R, v=(curveAt(b.my,b.cy,b.ty,q)-y)/H;
    const w=(curveAt(b.mz,b.cz,b.tz,q)-p.z)/R;
    return u*u+v*v+w*w<=1;
  };
  if(!inside(1))return;
  let a=0, c=1;
  // A cluster can split on the membrane. Its children fly out of
  // the field and cross it again on descent. A round entirely inside
  // the field has no exterior strike.
  if(inside(0)){
    if(inside(.5))return;
    a=.5;
  }
  for(let i=0;i<19;i++){
    const m=(a+c)*.5;
    if(inside(m))c=m;
    else a=m;
  }
  const q=(a+c)*.5;
  const tx=(b.cx-b.mx)*(1-q)+(b.tx-b.cx)*q;
  const ty=(b.cy-b.my)*(1-q)+(b.ty-b.cy)*q;
  const tz=(b.cz-b.mz)*(1-q)+(b.tz-b.cz)*q;
  const flat=Math.hypot(tx,tz), speed=2*Math.hypot(tx,ty,tz);
  return {unit,q,shield:true,center:Math.max(0,q-length*.5/Math.max(.001,speed)),
    x:curveAt(b.mx,b.cx,b.tx,q),y:curveAt(b.my,b.cy,b.ty,q),z:curveAt(b.mz,b.cz,b.tz,q),
    nx:tx/(flat||1),nz:tz/(flat||1),top:-ty>flat};
}

/** Redistribute only the remaining flight time. Match the initial
 * launch speed when possible without reversing on a short approach. */
export function approachPhase(q:number,start:number,end:number){
  if(q<=start)return q;
  const t=(q-start)/(1-start), span=Math.max(0,end-start);
  return start+span*t+Math.min(1-end,span)*t*(1-t);
}
