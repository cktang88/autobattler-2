import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { BlastExposure } from '../src/client/render3d/combatTiming.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';
import { payloadScale } from '../src/client/render3d/heavyPayload.ts';

function strike(moduleId:string, boost:number, air=false, height=.2) {
  const def=MODULE_BY_ID.get(moduleId)!;
  const flashes:number[][]=[], flames:number[][]=[], smoke:number[][]=[], lights:number[]=[], cores:number[]=[];
  const rings:number[][]=[], shocks:number[]=[], burns:number[]=[], pending:(()=>void)[]=[];
  const record=(list:number[][])=>({emit:(...p:number[])=>list.push(p)});
  const emitters={
    add:record(flashes),alpha:record(smoke),fire:record(flames),windX:0,windZ:0,heat:new BlastExposure(),
    lights:{pulse:(_:unknown,x:number,y:number,z:number,r:number)=>lights.push(r)},
    lodN:Math.round,debris:{add:()=>{}},later:(_:number,fn:()=>void)=>pending.push(fn),spill:()=>{},
  };
  const fx={
    ...emitters,emitters,flashA:0,trauma:0,hdr:1,flakBurst:Fx3D.prototype.flakBurst,
    aoeRing:(...p:number[])=>rings.push(p),shockwave:(x:number,z:number,r:number)=>shocks.push(r),
    scorchMark:(x:number,z:number,r:number)=>burns.push(r),dirtGeyser:()=>{},
    explosion:(x:number,z:number,r:number)=>cores.push(r),
  };
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx,offscreen:()=>false,impactFor:()=>({x:12,y:height,z:7}),airBurstAt:()=>({x:9,y:6,z:3}),
  });
  view.handleEvent({t:'explode',x:10,y:6,moduleId,air,radius:def.splash!,energy:def.damage!*boost},new Map());
  const stages=pending.map(fn=>{
    const start=flames.length;
    fn();
    return flames.slice(start);
  });
  return {flashes,flames,smoke,lights,cores,rings,shocks,burns,stages,screen:fx.flashA};
}

test('per-warhead expansion is bounded and safe for events without a rated charge',()=>{
  assert.equal(payloadScale(140,140),1);
  assert.equal(payloadScale(140),1);
  assert.equal(payloadScale(NaN,140),1);
  assert.ok(payloadScale(0,140)>0 && payloadScale(0,140)<1);
  assert.ok(payloadScale(1e8,140)<1.3);
});

test('strategic charges power both the contact and the late column without moving the danger boundary',()=>{
  for(const id of ['tactnuke','doomsday']){
    const stock=strike(id,1), hot=strike(id,1.6);
    assert.deepEqual(hot.rings,[[10,0,6,MODULE_BY_ID.get(id)!.splash]]);
    assert.deepEqual(hot.burns,stock.burns);
    assert.equal(hot.screen,stock.screen);
    assert.ok(hot.shocks[0]>1.15*stock.shocks[0]);
    assert.ok(hot.lights.length>1 && hot.lights.every((r,i)=>r>1.15*stock.lights[i]));
    assert.equal(hot.smoke.length,stock.smoke.length);
    assert.equal(hot.flames.length,stock.flames.length);
    if(id==='doomsday')assert.ok(hot.cores[0]>1.15*stock.cores[0]);
    else {
      assert.ok(hot.flames[0][8]>1.15*stock.flames[0][8]);
      assert.ok(hot.smoke.at(-1)![8]>1.15*stock.smoke.at(-1)![8]);
    }
  }
});

test('a nuclear burst on tall armour draws a continuous stem from the ground to the cap',()=>{
  const high=strike('tactnuke',1.6,false,4), low=strike('tactnuke',1.6);
  assert.equal(high.flames.length,low.flames.length);
  // The initial flash and a single cooling glow must serve every stage.
  assert.equal(high.lights.length,2);
  assert.equal(low.lights.length,2);
  const phases=high.stages.filter(group=>group.length>1);
  const stem=phases[0].map(f=>f[1]);
  assert.ok(stem[0]<1 && stem.at(-1)!>=4);
  for(let i=1;i<stem.length;i++)assert.ok(stem[i]-stem[i-1]<1.5);
  // The column cools faster than the rolling cap and follows its updraft.
  for(const phase of phases) {
    const foot=phase[0], cap=phase.at(-1)!;
    assert.ok(foot[4]>0 && foot[6]<cap[6] && foot[14]<cap[14]);
    assert.equal(foot[12],8);
    assert.notEqual(cap[12],foot[12]);
  }
  assert.ok(low.stages.flat().every(f=>f[1]<1.2));
});

test('each missile and heavy flak shell responds once to its own charge at the air or armour contact',()=>{
  for(const id of ['missilebattery','skyfortress']){
    for(const air of id==='missilebattery' ? [true,false] : [true]){
      const stock=strike(id,1,air), hot=strike(id,1.6,air);
      assert.deepEqual(hot.flashes[0].slice(0,3),stock.flashes[0].slice(0,3));
      assert.ok(Math.abs(hot.flashes[0][7]/stock.flashes[0][7]-Math.cbrt(1.6))<1e-6);
      assert.ok(hot.flames[0][8]>1.15*stock.flames[0][8]);
      assert.equal(hot.smoke.length,stock.smoke.length);
      assert.equal(hot.flashes.length,stock.flashes.length);
      if(air){
        assert.ok(hot.flashes[0][1]>=6);
        assert.equal(hot.rings.length+hot.burns.length+hot.shocks.length,0);
      }else assert.deepEqual(hot.rings,[[10,0,6,MODULE_BY_ID.get(id)!.splash]]);
    }
  }
});
