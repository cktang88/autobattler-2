import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group,Vector3 } from 'three';
import type { Rig } from '../src/client/render3d/units-adapter.ts';
import { type ImpactMotion, strikeHull, pressureKick, loadSuspension } from '../src/client/render3d/impactMotion.ts';
import { CameraShake, SHAKE_MAX_PX } from '../src/client/render3d/shake3d.ts';

function actor(x:number,size=1) {
  const root=new Group(), impulses:number[]=[];
  root.position.set(x,0,0);
  const rig={
    S:size, L:1.1, W:.87, root, flying:false,
    tpl:{design:{chassis:'scout'},suspension:{rolling:true,response:1.65}},
    rock(angle:number,strength:number){impulses.push(angle,strength);},
  } as unknown as Rig;
  return {rig,posed:true,motion:undefined as ImpactMotion|undefined,impulses};
}

test('a major shock reaches light running gear in order and settles onto the same grade',()=>{
  const close=actor(2), mid=actor(4), far=actor(10), heavy=actor(1,5), hidden=actor(1), air=actor(1);
  hidden.posed=false;
  Object.assign(air.rig,{flying:true});
  pressureKick([close,mid,far,heavy,hidden,air],1,0,0,8,2000);
  assert.ok(close.motion && mid.motion);
  assert.ok(close.motion.start<mid.motion.start);
  assert.ok(close.motion.strength>mid.motion.strength);
  for(const v of [far,heavy,hidden,air])assert.ok(!v.motion);
  const root=close.rig.root;
  const heading=Math.PI*.5;
  const up=new Vector3(0,1,0);
  let peak=0;
  for(let f=0;f<31;f++){
    const time=1+f/60;
    root.rotation.set(.04,-heading,0,'YXZ');
    root.position.set(2,.27,0);
    const normal=up.clone().applyQuaternion(root.quaternion);
    if(close.motion)loadSuspension(close,time,heading);
    assert.equal(root.position.x,2);
    assert.equal(root.position.z,0);
    const lift=root.position.y-.27;
    if(lift>0){
      const tilted=up.clone().applyQuaternion(root.quaternion);
      assert.ok(tilted.x>normal.x);
      assert.ok(Math.abs(lift-.44*close.rig.W*Math.sin(normal.angleTo(tilted)))<1e-6);
    }
    if(f===0)assert.deepEqual(close.impulses,[]);
    if(f<10)strikeHull(close,time,-1,0,300);
    peak=Math.max(peak,lift);
  }
  assert.ok(peak>.027 && peak<.06);
  assert.equal(close.impulses.length,2);
  assert.equal(root.position.y,.27);
  assert.equal(close.motion,undefined);
});

test('small impacts never lift a wheel, even in a rapid burst',()=>{
  const car=actor(1);
  for(let i=0;i<60;i++)strikeHull(car,0,0,1,42);
  assert.equal(car.motion,undefined);
  strikeHull(car,1,1,0,140);
  loadSuspension(car,1.08,.3);
  assert.equal(car.rig.root.position.y,0);
  assert.equal(car.impulses.length,2);
});

test('heavy shock has a repeatable initial beat, a hard cap and no fit-view motion',()=>{
  const shake=new CameraShake();
  shake.setView(12,12,10,7);
  for(let i=0;i<300;i++){
    shake.add(12,12,.09);
    shake.update(1/60);
  }
  assert.ok(shake.trauma<.04);
  shake.clear();
  shake.add(12,12,5);
  shake.update(1/30);
  for(let i=0;i<10;i++)assert.ok(shake.offset(i).sy>0);
  const full=shake.offset(0);
  shake.scale=.5;
  assert.equal(shake.offset(0).sy,full.sy*.5);
  shake.setView(12,12,10,1);
  assert.deepEqual(shake.offset(0),{sx:0,sy:0});
  shake.setView(12,12,10,7);
  for(let i=0;i<60;i++){
    shake.add(12,12,9);
    shake.update(1/60);
    assert.ok(Math.abs(shake.offset(i).sy)<=SHAKE_MAX_PX*.5);
  }
  shake.clear();
  assert.deepEqual(shake.offset(3),{sx:0,sy:0});
});
