import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Color, Vector3} from 'three';
import {BeamChannels, BeamProfile} from '../src/client/render3d/beamChannels.ts';

test('a slow first frame preserves the strike, then the contact cools independently', () => {
  const fx = new BeamChannels({value:.002});
  const g = fx.mesh.geometry, power = g.getAttribute('iPower'), phase = g.getAttribute('iPhase');
  const a = new Vector3(2,3,4), b = new Vector3(9,2,1);
  fx.ignite(1,0,0,7,1,0,new Color(),.05,.15,1.8,()=>a,
    {contact:()=>b,tail:.20,profile:BeamProfile.Thermal});
  fx.update(1,1);
  assert.ok(phase.getX(0) <= .021 && power.getX(0) > 1);
  assert.equal(phase.getZ(0),BeamProfile.Thermal);
  const lens = power.getZ(0);
  a.x++; b.z++;
  fx.update(.045,1);
  assert.ok(power.getZ(0) < lens && power.getX(0) > .9);
  assert.equal(g.getAttribute('iA').getX(0),a.x);
  assert.equal(g.getAttribute('iB').getZ(0),b.z);
  fx.update(.155,1);
  assert.equal(power.getX(0),0);
  assert.equal(power.getZ(0),0);
  assert.ok(power.getW(0) > 0 && phase.getW(0) > 0);
  fx.update(.14,1);
  assert.equal(g.instanceCount,0);
  fx.dispose();
});

test('a repeating lens maintains one path and leaves only a cooling spot on retarget', () => {
  const fx = new BeamChannels({value:.002});
  const g = fx.mesh.geometry, power = g.getAttribute('iPower');
  const shot = (target:number,key=0) => fx.ignite(1,0,0,target,1,0,new Color(),.04,.1,2,undefined,
    {key,target,interval:.15,tail:.18,profile:BeamProfile.Focus});
  for (let i=0;i<8;i++) {
    shot(8);
    fx.update(.015,1);
    fx.update(.135,1);
    assert.equal(g.instanceCount,1);
    assert.ok(power.getX(0) > .99);
  }
  shot(9);
  fx.update(.015,1);
  assert.equal(g.instanceCount,2);
  assert.equal(power.getX(0),0);
  assert.ok(power.getW(0) > 0 && power.getX(1) > 0);
  for(let i=1;i<650;i++) shot(8,i);
  fx.update(.016,1);
  assert.equal(g.instanceCount,power.count);
  fx.clear();
  assert.equal(g.instanceCount,0);
  shot(8);
  fx.update(.016,1);
  assert.equal(g.instanceCount,1);
  fx.dispose();
});

test('concentrated fire shares a halo budget without dimming other targets', () => {
  const fx = new BeamChannels({value:.002});
  for(const target of [0,0,0,0,1])
    fx.ignite(1,0,0,7,1,0,new Color(),.05,.15,1.8,undefined,{target,profile:BeamProfile.Thermal});
  fx.update(.02,1);
  const g = fx.mesh.geometry, b = g.getAttribute('iB'), p=g.getAttribute('iPower');
  assert.equal(b.getW(0),.5);
  assert.equal(b.getW(4),0);
  assert.equal(p.getX(0),p.getX(4));
  fx.dispose();
});

test('pulsed lens flashes before the contact and its shaft dies before the hot mark', () => {
  const fx=new BeamChannels({value:.002});
  fx.ignite(0,1,0,7,1,0,new Color(),.036,.148,1.8,undefined,{profile:BeamProfile.Pulse,tail:.16});
  const power=fx.mesh.geometry.getAttribute('iPower');
  fx.update(.016,1);
  const first=power.getW(0);
  assert.ok(first<power.getZ(0));
  fx.update(.062,1);
  assert.ok(power.getW(0)>first*3);
  fx.update(.10,1);
  assert.equal(power.getX(0),0);
  assert.ok(power.getW(0)>0);
  fx.dispose();
});

test('a slewing gun cuts off a live beam including its afterglow', () => {
  const fx=new BeamChannels({value:.002});
  let masked=false;
  fx.ignite(0,1,0,7,1,0,new Color(),.08,.24,1.8,undefined,
    {blocked:()=>masked,tail:.25,key:7});
  fx.update(.01,1);
  assert.equal(fx.mesh.geometry.instanceCount,1);
  masked=true;
  fx.update(.01,1);
  assert.equal(fx.mesh.geometry.instanceCount,0);
  masked=false;
  fx.update(.01,1);
  assert.equal(fx.mesh.geometry.instanceCount,0);
});

test('the focus sheath builds on a continuous channel and resets on a fresh target',()=>{
  const fx=new BeamChannels({value:.002});
  const g=fx.mesh.geometry, drive=g.getAttribute('iDrive');
  const phase=g.getAttribute('iPhase');
  const fire=(target:number,focus:number)=>fx.ignite(0,1,0,9,1,0,new Color(),.17,.24,1.8,undefined,
    {interval:.2,tail:.17,key:42,target,profile:BeamProfile.Focus,focus});
  fire(1,0);
  fx.update(.02,1);
  fx.update(.18,1);
  assert.equal(drive.getX(0),0);
  const seed=phase.getY(0);
  fire(1,1);
  fx.update(1/60,1);
  assert.equal(g.instanceCount,1);
  assert.ok(drive.getX(0)>0 && drive.getX(0)<.5);
  assert.ok(drive.getY(0)<.02 && phase.getX(0)>.21);
  assert.equal(phase.getY(0),seed);
  fx.update(.15,1);
  assert.ok(drive.getX(0)>.95);
  fire(7,0);
  fx.update(1/60,1);
  assert.equal(g.instanceCount,2);
  assert.equal(drive.getX(1),0);
  assert.equal(g.getAttribute('iPower').getX(0),0);
  fx.dispose();
});

test('a live cutter holds between damage ticks and through slow playback without re-igniting',()=>{
  const fx=new BeamChannels({value:.002});
  const g=fx.mesh.geometry;
  let lock:number|undefined=0;
  const fire=()=>fx.ignite(0,1,0,9,1,0,new Color(),.17,.24,1.8,undefined,
    {interval:.2,tail:.22,key:7,target:3,profile:BeamProfile.Focus,focus:lock,heldFocus:()=>lock});
  fire();
  let last=0;
  for(let i=0;i<150;i++){
    lock=Math.min(1,i/100);
    if(i%40===39)fire(); // two seconds of wall time per damage tick
    fx.update(.05,1);
    assert.equal(g.instanceCount,1);
    assert.ok(g.getAttribute('iPower').getX(0)>.95);
    const drive=g.getAttribute('iDrive');
    assert.ok(drive.getY(0)>last);
    last=drive.getY(0);
  }
  lock=undefined;
  fx.update(.05,1);
  fx.update(.05,1);
  assert.equal(g.getAttribute('iPower').getX(0),0);
  assert.ok(g.getAttribute('iPower').getW(0)>0);
  fx.update(.3,1);
  assert.equal(g.instanceCount,0);
  fx.dispose();
});
