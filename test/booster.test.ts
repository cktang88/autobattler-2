import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import { Booster } from '../src/client/render3d/booster.ts';
import type { Rig } from '../src/client/render3d/units-adapter.ts';

function launcher(exposed = false, jet = false, slewing = false) {
  const axis = new Vector3(1,0,0), lip = new Vector3(4,3,6);
  const rig = {
    root: { scale: { x: .8 }, position: slewing ? lip.clone() : lip }, jet, L: 3.1,
    turrets: [{ store: { length: .625, diameter: .0625, exposed } }],
    muzzleWorld: (_:number,v:Vector3,tube:number) => {
      assert.equal(tube,1);
      return v.copy(lip);
    },
    muzzleDir: (_:number,v:Vector3) => v.copy(axis),
  } as unknown as Rig;
  const shot = new Booster(rig,0,1,lip,axis,.93,.07);
  return { rig, axis, lip, shot };
}

test('folded vanes stay seated in their own banked shoe, then follow the motor across the vertical',()=>{
  const {rig,axis,shot}=launcher(true,true);
  const mount=rig.turrets[0], rail=new Matrix4();
  assert.ok(mount);
  Object.assign(mount,{muzzles:[{matrixWorld:new Matrix4()}, {matrixWorld:rail}]});
  for(const r of [.36,.45,.42]){
    rail.makeRotationX(r);
    shot.advance(rig,.31,3,0,.01);
    assert.ok(shot.bank(axis,.01,false).distanceTo(new Vector3(0,Math.cos(r),Math.sin(r)))<1e-8);
  }
  shot.advance(rig,5,3,0,.37);
  rail.makeRotationX(-.72);
  shot.advance(rig,6,3,0,.47);
  let prev=shot.bank(axis,.55,true).clone();
  assert.ok(Math.abs(prev.z-Math.sin(.42))<1e-8);
  for(let frame=1;frame<=120;frame++){
    const theta=frame*.016;
    const dir=new Vector3(Math.cos(theta),Math.sin(theta),0);
    const up=shot.bank(dir,.55+frame/60,true);
    assert.ok(Math.abs(up.dot(dir))<1e-7 && up.dot(prev)>.9998);
    prev.copy(up);
  }
});

test('a rocket waits until its vanes clear before spinning, including at low frame rates',()=>{
  const {rig,axis,shot}=launcher();
  for(const d of [.12,.35,.5,.72]){
    shot.advance(rig,d,3,0,d/8);
    assert.ok(shot.bank(axis,d/8,false).distanceTo(new Vector3(0,1,0))<1e-6);
  }
  for(const dt of [.008,.033,.095,.17]){
    const up=shot.bank(axis,.72/8+dt,false);
    assert.ok(up.distanceTo(new Vector3(0,Math.cos(7*dt),Math.sin(7*dt)))<1e-6);
  }
});

test('Strike Jet advances faster than its ejected missile in the first ticks without overtaking its plume', () => {
  const { rig, lip, shot } = launcher(false,true);
  assert.equal(shot.length,.5);
  assert.equal(shot.diameter,.05);
  const samples = [0,0,.31,.67,1.06,1.49,1.96,2.46,3,3.58,4.2,4.87];
  let last = 4;
  for (const [i,d] of samples.entries()) {
    lip.x = 4 + i*.36;
    const nose = shot.advance(rig,d,3,0,d/10);
    assert.ok(nose.x >= last && nose.x >= lip.x);
    assert.ok(shot.plumeLimit === 0 || nose.x - shot.length - shot.plumeLimit > lip.x);
    if (d < rig.L) assert.ok(nose.x - lip.x >= d * .98, 'case fell back over the wing');
    if (d < shot.length) {
      assert.equal(shot.visible,d/shot.length);
      assert.equal(shot.plumeLimit,0);
    } else {
      assert.equal(shot.visible,1);
      assert.ok(shot.plumeLimit>0);
    }
    last=nose.x;
  }
});

test('the emerging round follows the moving rail and keeps its axis through sideways drift', () => {
  const { rig, lip, axis, shot } = launcher();
  axis.set(.8,-.6,0);
  lip.z += .3;
  const nose = shot.advance(rig,.25,3,0,.02);
  assert.ok(nose.distanceTo(lip.clone().addScaledVector(axis,.25)) < 1e-8);
  assert.ok(shot.orient(.5,0,.86).distanceTo(axis)<1e-8);
  assert.equal(shot.plumeLimit,0);
});

test('a tube or rail clears the tail before vane travel and ignition, even with a moving lip', () => {
  for (const exposed of [false,true]) {
    const {rig,lip,shot}=launcher(exposed);
    const {length:L,diameter:D}=shot;
    for (const d of [0,L/2,L]) {
      shot.advance(rig,d,3,0,.01);
      assert.equal(shot.deployment,0);
      assert.equal(shot.plumeLimit,0);
    }
    // A slewing tip can close the gap without moving the whole vehicle.
    const second=launcher(exposed,false,true);
    second.shot.advance(second.rig,L,3,0,.05);
    second.lip.x+=2.2*D;
    second.shot.advance(second.rig,L+2.1*D,3,0,.06);
    assert.equal(second.shot.deployment,0);
    assert.equal(second.shot.plumeLimit,0);
    shot.advance(rig,L+D,3,0,.08);
    assert.ok(shot.deployment>0 && shot.deployment<1);
    assert.equal(shot.plumeLimit,0);
    const nose=shot.advance(rig,L+D*3,3,0,.1);
    assert.equal(shot.deployment,1);
    assert.ok(shot.plumeLimit>0);
    assert.ok(nose.x-L-shot.plumeLimit>lip.x+D);
  }
});

test('an exposed rail releases a full unlit casing and inherits no movement after separation', () => {
  const { rig, lip, shot } = launcher(true);
  shot.advance(rig,0,3,0,0);
  assert.equal(shot.visible,1);
  assert.equal(shot.plumeLimit,0);
  shot.advance(rig,1,3,0,.1);
  lip.set(0,0,0);
  assert.equal(shot.advance(rig,2,3,0,.2).x,6);
  assert.deepEqual(shot.advance(undefined,10,.4,0,1).toArray(),[14,.4,6]);
});

test('a tube ahead of the first interpolated position still converges on the sim impact', () => {
  const { rig, lip, axis } = launcher(false,true);
  const motor = new Booster(rig,0,1,lip,axis,.93,.07,3.6,6.4);
  const start = motor.advance(rig,0,3,0,0);
  assert.deepEqual(start.toArray(),lip.toArray());
  lip.x += 2.4;
  motor.advance(rig,3.2,3,0,.32);
  const hit = motor.advance(undefined,10,.4,0,1);
  assert.ok(hit.distanceTo(new Vector3(13.6,.4,6.4))<1e-6);
});

test('slewing the released launcher does not drag the departing missile off axis', () => {
  const { rig, lip, axis, shot } = launcher(false,true,true);
  shot.advance(rig,.45,3,0,.045);
  lip.z += .2;
  axis.set(0,0,1);
  const nose = shot.advance(rig,.75,3,0,.075);
  assert.equal(nose.z,6);
  assert.equal(nose.x,4.75);
  assert.equal(shot.orient(1,0,0).x,1);
});

test('a crossing jet carries a released missile sideways without turning its nozzle across the wing',()=>{
  const {rig,lip,shot,axis}=launcher(false,true);
  const previous=lip.clone(), step=new Vector3();
  for(let frame=0;frame<=18;frame++){
    const distance=frame*.15;
    lip.z+=frame?.11:0;
    const nose=shot.advance(rig,distance,3,0,distance/10);
    step.subVectors(nose,previous);
    const travel=step.length();
    step.normalize();
    const direction=shot.orient(step.x,step.y,step.z,travel);
    assert.ok(direction.distanceTo(axis)<1e-8,`inherited velocity turned the motor at frame ${frame}`);
    assert.ok(Math.abs(lip.z-nose.z)<1e-7);
    previous.copy(nose);
  }
});
