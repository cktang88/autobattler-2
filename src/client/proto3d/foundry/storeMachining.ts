import * as T from 'three';
import type { battery } from './heavyMounts.ts';
import type { Surface } from './hulls.ts';

// Same subassembly bench as the capital missile cassette. Coordinates
// are axial stations and radii before independent length and beam fit.
export type Bench = Parameters<typeof battery>[0];
export const sides=[-1,1] as const;

export function turn(t:Bench,tag:Surface,y:number,z:number,n:number,...profile:[number,number][]){
  const curve=profile.map(([x,r])=>new T.Vector2(r,x));
  return t.mesh(tag,new T.LatheGeometry(curve,n).rotateZ(-Math.PI/2),0,y,z);
}

// Include the inside wall and machine a radius on both shoulders. A
// dark plane across the tube would block the line through its bore.
export function collar(t:Bench,tag:Surface,y:number,z:number,n:number,
    x0:number,x1:number,r0:number,r1:number,inside:number){
  const d=Math.min(.003,(x1-x0)*.22,(Math.min(r0,r1)-inside)*.45);
  return turn(t,tag,y,z,n,[x0,inside],[x0,r0-d],[x0+d,r0],
    [x1-d,r1],[x1,r1-d],[x1,inside],[x0,inside]);
}

export function travel(part:T.Mesh,actuator:4|5,x:number,y=0,z=0){
  // Feed stroke (4) and pre-fire release (5) already share an instanced
  // stream with the breech. No extra objects need to move each frame.
  part.userData.machine=[actuator,x,y,z];
}
