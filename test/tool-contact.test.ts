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

test('a long throw is measured on approach and at contact, skipping duplicate work on slow frames',()=>{
  const [t]=wrists();
  const q=new ToolContacts();
  for(const fps of [10,20,60,144]){
    const order:string[]=[];
    recoilKick(t);
    q.push(t,()=>order.push('hit'),closing=>order.push(closing?'approach':'seat'));
    for(let j=0;j<fps;j++){
      recoilRelax(t,1/fps);
      q.flush(1/fps);
    }
    assert.deepEqual(order,fps<=20?['seat','hit']:['approach','seat','hit']);
  }
});

test('tool travel stops on the first moving guard regardless of mesh order or object scales',async()=>{
  const { toolStop } = await import('../src/client/render3d/bore-clearance.ts');
  const plate = ()=>new T.Mesh(new T.BoxGeometry(1,1,1));
  const long=plate(),lip=plate(),other=plate();
  long.position.x=3.8;
  lip.position.x=2.14;
  lip.scale.set(.28,.7,.3);
  other.position.x=1.1;
  for(const meshes of [[long,other,lip],[lip,long,other]]){
    const parts={meshes,owner:meshes.map(m=>m===other?0:-1)};
    const pose={meshMatrix:(i:number,m:T.Matrix4)=>{meshes[i].updateMatrix();m.copy(meshes[i].matrix);}};
    const a=new T.Vector3(),b=new T.Vector3(6,0,0);
    assert.ok(toolStop(parts,pose,a,b));
    assert.ok(Math.abs(b.x-2)<1e-5);
    lip.position.y=1;
    b.set(6,0,0);
    assert.ok(toolStop(parts,pose,a,b));
    assert.ok(Math.abs(b.x-3.3)<1e-5);
    lip.position.y=0;
  }
});
