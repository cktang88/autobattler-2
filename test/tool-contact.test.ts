import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { buildFoundryUnit } from '../src/client/proto3d/foundry/index.ts';
import { recoilKick, recoilRelax } from '../src/client/proto3d/weapons3d.ts';
import { ToolContacts } from '../src/client/render3d/toolContact.ts';

function wrists() {
  const design = { id:'saw', name:'Outrider', chassis:'arachnid', mobility:'spider', mounts:['chainsaw','chainsaw'] };
  return buildFoundryUnit(design,0,true,()=>new T.Mesh()).turrets;
}

test('tool contact follows the posed edge exactly once from 10 to 240 Hz',()=>{
  const tools = wrists();
  for (const hz of [10,15,20,30,60,90,120,144,240]) {
    const queue = new ToolContacts(), dt = 1/hz;
    const hits = [0,0];
    for (const [i,t] of tools.entries()) {
      recoilKick(t,1,9);
      queue.push(t,()=>{
        assert.ok(Math.abs(t.recoil.position.x + t.cycle!.stroke)<1e-6,'first impact at '+hz+' Hz');
        hits[i]++;
      });
    }
    for (let i=0;i<hz;i++) {
      for (const t of tools) recoilRelax(t,dt);
      queue.flush(dt);
    }
    assert.deepEqual(hits,[1,1]);
  }
});

test('paused, replaced and skipped tool events cannot duplicate or leak into a new battle',()=>{
  const [a,b] = wrists(), queue = new ToolContacts();
  recoilKick(a);
  recoilKick(b);
  let hits = 0;
  queue.push(a,()=>assert.fail('overwritten'));
  queue.push(a,()=>hits++);
  queue.push(b,()=>hits++);
  for(let i=0;i<100;i++)queue.flush(0);
  assert.equal(hits,0);
  // A culled wrist still drains its last contact within a single tick.
  queue.flush(.05);
  assert.equal(hits,2);
  queue.push(a,()=>assert.fail('stale'));
  queue.clear();
  queue.flush(.1);
});
