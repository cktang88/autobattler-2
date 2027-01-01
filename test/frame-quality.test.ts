import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FrameQuality } from '../src/client/render3d/frameQuality.ts';

function run(p:FrameQuality,hz:number,seconds:number,missEvery=0){
  const dt=1000/hz;
  let level=-1;
  for(let i=0;i<seconds*hz;i++)
    level=p.sample('auto',missEvery && i%missEvery===0 ? 2*dt : dt,true,36);
  return level;
}

test('automatic detail recovers one tier at a time on a vsync-limited display',()=>{
  const p=new FrameQuality();
  assert.equal(p.sample('auto',1640,true,546),0);
  assert.equal(p.sample('auto',1810,true,546),3);
  assert.equal(run(p,60,8),3);
  assert.equal(run(p,60,3),2);
  assert.equal(run(p,60,9,90),1);
  assert.equal(run(p,60,10,90),0);
});

test('the next trial waits longer after an expensive pass immediately drops frames',()=>{
  const p=new FrameQuality();
  assert.equal(p.sample(2,17,true,546),2);
  assert.equal(run(p,60,10),1);
  assert.equal(run(p,30,2),2);
  assert.equal(run(p,60,12),2);
  assert.equal(run(p,60,8),1);
  assert.equal(run(p,60,10),0);
});

test('a hidden tab cannot degrade, recover or carry a stall into the first restored frame',()=>{
  const p=new FrameQuality();
  assert.equal(p.sample(1,17,true,546),1);
  for(let i=0;i<12;i++)assert.equal(p.sample('auto',1800,false,546),1);
  assert.equal(p.sample('auto',1840,true,546),1);
  assert.equal(run(p,50,18),1);
  for(let i=0;i<20;i++)assert.equal(p.sample(0,2020,true,546),0);
  assert.equal(p.sample('auto',1800,true,546),0);
});

test('one stutter does not discard an otherwise steady camera pan',()=>{
  const p=new FrameQuality();
  p.sample(3,16,true,36);
  assert.equal(run(p,60,8),3);
  assert.equal(p.sample('auto',53,true,36),3);
  assert.equal(run(p,60,3),2);
});
