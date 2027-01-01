import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { Booster } from '../src/client/render3d/booster.ts';
import { MotorApproach } from '../src/client/render3d/motorApproach.ts';
import { cruiseLoft } from '../src/shared/sim/artillery.ts';
import type { SimProjectile } from '../src/shared/sim/types.ts';

test('strike missiles follow the cruise curve between 20 Hz samples, including both joins',()=>{
  const projectile={id:1,total:32,loft:4,lofted:true} as SimProjectile;
  const pose=(progress:number)=>({progress,x:32*progress,y:0,z:4*cruiseLoft(progress),angle:0});
  const view=Object.assign(Object.create(FieldView3D.prototype),{prevP:new Map(),curP:new Map()});
  for(const k of [.1,.3,.5,.65,.83]){
    view.prevP.set(1,pose(k-.02));
    view.curP.set(1,pose(k+.02));
    for(const alpha of [0,1/3,.5,2/3,1]){
      view.alpha=alpha;
      const p=view.projPos(projectile);
      assert.ok(Math.abs(p.z-4*cruiseLoft(p.progress))<1e-9);
    }
    // A late join with only the two poses must not invent an altitude.
    view.alpha=.5;
    const linear=view.projPos({id:1});
    assert.equal(linear.z,(pose(k-.02).z+pose(k+.02).z)*.5);
  }
});

test('the approaching missile tracks the presented time even as the next snapshot advances',()=>{
  const origin=new Vector3(0,1.38,0), contact=new Vector3(30,2,0);
  const sample=(ahead:number)=>{
    const approach=Object.assign(Object.create(MotorApproach.prototype),{
      guided:true,fraction:0,origin,contact:()=>contact});
    const motor={nose:new Vector3(11,5,0),visible:1,plumeLimit:5,length:1};
    const rig={root:{position:new Vector3(32,0,0),rotation:{y:0}}};
    const target={x:32+ahead*.5,y:0,stats:{fw:4,fh:8,size:5},angle:.5*ahead};
    approach.advance(motor,{x:11+ahead,y:0},target,rig,11,0,.35);
    return motor.nose;
  };
  assert.ok(sample(0).distanceTo(sample(.55))<1e-9);
  assert.ok(sample(0).y<5);
});

test('the long booster clears its rail, levels continuously and reaches the original endpoint',()=>{
  const mouth=new Vector3(0,1.38,0), bore=new Vector3(.996,.09,0).normalize();
  const motor=new Booster(undefined,0,0,mouth,bore,1.322,.14);
  const previous=mouth.clone(), v=new Vector3();
  let pitch=Math.atan2(bore.y,bore.x), peak=0, curve=0;
  for(let i=1;i<=320;i++){
    const d=i*.1, k=i/320;
    const nose=motor.advance(undefined,d,mouth.y+2.85*k+4*cruiseLoft(k),0,k,true);
    if(d<1.322)assert.ok(nose.distanceTo(mouth.clone().addScaledVector(bore,d))<1e-8);
    v.subVectors(nose,previous);
    const angle=Math.atan2(v.y,v.x);
    peak=Math.max(peak,angle);
    curve=Math.max(curve,Math.abs(angle-pitch));
    pitch=angle;
    previous.copy(nose);
  }
  assert.ok(peak>.5,'retain the climb');
  assert.ok(curve<.026,`pitch jumped ${curve} radians`);
  assert.ok(previous.distanceTo(new Vector3(32,4.23,0))<1e-8);
});
