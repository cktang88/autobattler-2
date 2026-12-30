import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {STARTER_DESIGNS} from '../src/shared/starters.ts';
import {foundryEnabled,setFoundryEnabled} from '../src/client/foundry-mode.ts';
import {UnitLayer} from '../src/client/render3d/units-adapter.ts';
import {ServiceCycle} from '../src/client/render3d/serviceCycle.ts';

function stage(ctx:TestContext){
  const globals=globalThis as {document?:unknown}, doc=globals.document, previous=foundryEnabled();
  const canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>canvas})};
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{
    layer.dispose();
    setFoundryEnabled(previous);
    if(doc===undefined)delete globals.document;
  });
  const rig=layer.acquire(STARTER_DESIGNS.find(d=>d.id==='starter-warlord')!,0);
  const cycle=new ServiceCycle();
  function advance(seconds:number,step=.02){
    for(let i=0;i<Math.round(seconds/step);i++)rig.update(cycle.advance(rig,step));
  }
  return {rig,cycle,advance};
}

test('the selected Annihilator reaches full draw before recoil, sustains and recovers in the bay',ctx=>{
  const {rig,cycle,advance}=stage(ctx);
  const [beam,other]=rig.turrets;
  cycle.start(rig,0);
  advance(.26);
  assert.ok(beam!.charge!>.54 && beam!.charge!<1);
  assert.equal(beam!.heat,0);
  assert.equal(beam!.recoil.position.x,0);
  advance(.18);
  assert.equal(beam!.charge,1);
  assert.ok(beam!.heat!>0);
  assert.ok(beam!.recoil.position.x<0);
  advance(.62);
  assert.equal(beam!.charge,1);
  assert.equal(other!.charge,0);
  assert.equal(other!.heat,0);
  advance(1.7);
  assert.equal(cycle.active,false);
  assert.equal(beam!.charge,0);
  assert.equal(beam!.heat,0);
  assert.equal(beam!.feed,0);
  assert.ok(Math.abs(beam!.recoil.position.x)<1e-6);
});

test('switching guns cancels a pending release and low frame rates still cycle every selected mount once',ctx=>{
  const {rig,cycle,advance}=stage(ctx);
  const [beam,other]=rig.turrets;
  const kick=rig.kick.bind(rig),hits:number[]=[];
  rig.kick=(i,...args)=>{hits.push(i);kick(i,...args);};
  cycle.start(rig,0);
  advance(.3,.1);
  cycle.start(rig,1);
  advance(.7,.1);
  assert.deepEqual(hits,[1]);
  assert.equal(beam!.charge,0);
  assert.ok(other!.heat!>0);
  hits.length=0;
  cycle.start(rig,null);
  advance(3,.1);
  assert.equal(cycle.active,false);
  assert.deepEqual(hits.sort(),[0,1,2]);
  for(const gun of rig.all){
    assert.equal(gun.charge??0,0);
    assert.equal(gun.feed??0,0);
  }
});
