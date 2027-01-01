import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Vector3} from 'three';
import {approachGap, motorStep, steerMotor, TerminalRun} from '../src/client/render3d/motorApproach.ts';
import type {SimUnit} from '../src/shared/sim/types.ts';

test('arrival uses the oriented footprint even on a narrow target running across the line',()=>{
  const u={x:0,y:0,angle:0,stats:{size:4,fw:3,fh:9}} as SimUnit;
  assert.equal(approachGap(u,2,0),0);
  const side=approachGap(u,0,2);
  assert.ok(side>0);
  u.angle=Math.PI/2;
  assert.equal(approachGap(u,2,0),side);
  assert.equal(approachGap(u,0,2),0);
});

for(const fps of [20,60,120])test('no instant crossing of a dropped shield at '+fps+' fps',()=>{
  const start=new Vector3(0,4,6), destination=new Vector3(0,3,1);
  const cap=motorStep(16,1/fps);
  const nose=destination.clone();
  steerMotor(nose,start.x,start.y,start.z,cap);
  assert.ok(Math.abs(nose.distanceTo(start)-cap)<1e-6);
  // The sweep ends this tick. A brief visible final flight must arrive
  // at the same plate even if it moved while boost was still lit.
  const axis=destination.clone().sub(start).normalize();
  const path=new TerminalRun(nose,axis,destination,motorStep(16,1),1/fps,1/fps);
  let prev=nose.clone();
  for(let i=1;i<=fps;i++) {
    destination.x=Math.min(.1,i*.4/fps);
    const t=path.sample(i/fps,destination);
    assert.ok(path.nose.distanceTo(prev)<cap*1.4);
    assert.ok(prev.z>=path.nose.z);
    prev.copy(path.nose);
    if(t===1){
      assert.ok(path.nose.distanceTo(destination)<1e-6);
      assert.ok(path.axis.dot(axis)>.98);
      return;
    }
  }
  assert.fail('never reached armor');
});

test('a point-blank AA missile clears the tube on its own axis before steering up',()=>{
  const tip=new Vector3(2,1,3), axis=new Vector3(.5,.866,0).normalize();
  const end=new Vector3(3,4,3.7);
  const path=new TerminalRun(tip,axis,end,24,0,0);
  assert.equal(path.sample(0,end),0);
  assert.deepEqual(path.nose,tip);
  assert.ok(path.axis.dot(axis)>.999999);
  path.sample(.05,end);
  assert.ok(path.nose.y>1 && path.nose.y<4);
  assert.equal(path.sample(1,end),1);
  assert.ok(path.nose.distanceTo(end)<1e-6);
});
