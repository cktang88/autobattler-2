import {test} from 'node:test';
import assert from 'node:assert/strict';
import { CutScar } from '../src/client/proto3d/foundry/cutScar.ts';
import {breachData} from '../src/client/render3d/wreckMetal.ts';

test('an optical wound follows the rotating plate, spreads during a hold and stays charred on release',()=>{
  const c=new CutScar();
  c.penetrate(1,0,0,.028);
  c.pose(1,15,44,0,4,3);
  assert.equal(c.x,15-.23*4);
  assert.equal(c.z,44);
  assert.ok(c.heat>0 && c.heat<.5);
  let k=c.depth;
  for(let j=1;j<=25;j++) {
    const time=1+j*.2;
    c.penetrate(time,0,0,.031);
    c.pose(time,15,44,0,4,3);
    assert.ok(c.depth>=k && c.depth<=1);
    k=c.depth;
  }
  assert.ok(c.heat>.997 && c.depth>.98);
  c.pose(6.05,16,43,Math.PI*.5,4,3);
  assert.equal(c.x,16);
  assert.equal(c.z,43-.23*4);
  c.pose(10,16,43,Math.PI*.5,4,3);
  assert.ok(c.heat<.002);
  assert.equal(c.depth,k);
});

test('a live seam decodes to the same position, radius and direction used for the hot wreck',()=>{
  const c=new CutScar(), fields=new Float32Array(6);
  for(const x of [-64,-10,120,192])for(const heading of [0,Math.PI/2,Math.PI,-.394]) {
    c.penetrate(1,heading,heading,.2);
    c.pose(1.25,x,x,heading,5,4);
    c.tint(fields,3,1,.75,1.125);
    const result=breachData(c.x,c.z,c.radius,c.axis,0,'energy',.3);
    assert.equal(-1-fields[3],result.x%65536+Math.floor(result.z/65536)*65536);
    assert.equal(fields[4],result.z%65536+Math.floor(result.material/65536)*65536);
    assert.deepEqual([1,32,1024].map(k=>Math.floor(fields[5]/k)%32/8),[1,.75,1.125]);
    assert.ok(Math.abs(Math.floor(fields[5]/524288)/31-c.heat)<.017);
    assert.ok(Math.abs(Math.floor(fields[5]/32768)%16/15-c.depth)<.034);
  }
});
