import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { BlastExposure } from '../src/client/render3d/combatTiming.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';
import { PressureFronts } from '../src/client/render3d/pressureFront.ts';

function strike(moduleId:string, boost:number, child=false) {
  const def=MODULE_BY_ID.get(moduleId)!, round=child ? def.cluster! : def;
  const radius=round.splash!, energy=round.damage!*boost;
  const flashes:number[][]=[], flames:number[][]=[], smoke:number[][]=[], lights:number[]=[];
  const shocks:number[][]=[], rings:unknown[][]=[], pending:(()=>void)[]=[], cores:number[]=[];
  const record=(list:number[][])=>({emit:(...p:number[])=>list.push(p)});
  const emitters={
    add:record(flashes),alpha:record(smoke),fire:record(flames),windX:0,windZ:0,heat:new BlastExposure(),
    lights:{pulse:(_:unknown,x:number,y:number,z:number,r:number)=>lights.push(r)},
    lodN:Math.round,debris:{add:()=>{}},later:(_:number,fn:()=>void)=>pending.push(fn),spill:()=>{},
  };
  const fx={
    ...emitters,emitters,trauma:0,hdr:1,clusterBurst:Fx3D.prototype.clusterBurst,
    aoeRing:(...p:unknown[])=>rings.push(p),impact:()=>{},puff:()=>{},
    explosion:(x:number,z:number,r:number)=>cores.push(r),
  };
  const pressure=new PressureFronts();
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx,pressure,time:0,clusterPts:[],offscreen:()=>false,impactFor:()=>({x:12,y:1.8,z:7,nx:1,nz:0}),
  });
  view.handleEvent({t:'explode',x:10,y:6,moduleId,energy,radius},new Map());
  for(const fn of pending)fn();
  for(const t of [0,.12,.3])pressure.submit({pressure:(...p:number[])=>shocks.push(p)},t);
  return {flashes,flames,smoke,lights,cores,rings,shocks,splits:view.clusterPts};
}

test('a hotter pressure wave bends more light but the front slows at the same combat edge',()=>{
  const base=strike('concussion',1), hot=strike('concussion',1.6);
  assert.equal(hot.shocks.length,3);
  for(const [i,p] of hot.shocks.entries()){
    assert.deepEqual(p.slice(0,3),base.shocks[i].slice(0,3));
    assert.ok(p[3]>1.15*base.shocks[i][3]);
  }
  assert.ok(hot.flashes[0][7]>1.15*base.flashes[0][7]);
  assert.equal(hot.smoke.length,base.smoke.length);
});

test('grenade and siege plasma respond at the struck plate, including the delayed molten discharge',()=>{
  for(const id of ['grenade','siegeplasma']){
    const base=strike(id,1), hot=strike(id,1.6);
    assert.deepEqual(hot.flashes[0].slice(0,3),base.flashes[0].slice(0,3));
    assert.ok(hot.flashes[0][7]>1.15*base.flashes[0][7]);
    assert.ok(hot.lights[0]>1.15*base.lights[0]);
    assert.equal(hot.smoke.length,base.smoke.length);
    assert.equal(hot.flashes.length,base.flashes.length);
    if(id==='siegeplasma'){
      assert.deepEqual(hot.rings,[[10,0,6,MODULE_BY_ID.get(id)!.splash,true]]);
      assert.ok(hot.cores[0]>1.15*base.cores[0]);
    }
  }
});

test('the carrier opens at the roof and each bomblet is rated against its own charge',()=>{
  for(const child of [false,true]){
    const base=strike('clusterhow',1,child), hot=strike('clusterhow',2,child);
    assert.deepEqual(hot.rings,base.rings);
    assert.deepEqual(hot.splits,base.splits);
    assert.equal(hot.splits.length,child?0:1);
    assert.deepEqual(hot.flashes[0].slice(0,3),base.flashes[0].slice(0,3));
    assert.ok(hot.flashes[0][7]>1.15*base.flashes[0][7]);
    assert.ok(Math.abs(hot.lights[0]/base.lights[0]-Math.cbrt(2))<1e-6);
    if(child)assert.ok(Math.abs(base.flashes[0][7]-.82*1.8)<1e-6);
    assert.equal(hot.flashes.length,base.flashes.length);
  }
});
