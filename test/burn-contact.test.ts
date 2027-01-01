import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Battle } from '../src/shared/sim/battle.ts';
import { DT } from '../src/shared/sim/types.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';

const torch = STARTER_DESIGNS.find(d => d.id === 'starter-torchbug')!;
const titan = STARTER_DESIGNS.find(d => d.id === 'starter-warlord')!;

function encounter(mounts: (string | null)[] = []) {
  const b = new Battle({seed:13, sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,torch,1,[{x:46,y:52}]);
  b.spawnBlock(1,2,{...titan, mounts:titan.mounts.map((_,i)=>mounts[i] ?? null)},2,[{x:49,y:40}]);
  return b;
}

test('direct fire records the impact in the moving victim frame and damage pulses do not move it',()=>{
  const b=encounter(), [attacker,target]=b.units;
  while(!target.burning && b.tick<80)b.step();
  const hit=b.events.find(e=>e.t==='hit' && e.unit===target.id);
  assert.ok(hit?.t==='hit' && hit.fuelParcel!==undefined);
  const s=target.burnSpot;
  assert.ok(s && !s.ground && s.moduleId==='flamer');
  assert.equal(target.burning,6);
  assert.ok(target.localHit && target.hitFlash>0);
  assert.ok(Math.hypot(s.x,s.y)>1,'a splash reported at the Titan centre loses the struck side');
  const c=Math.cos(target.angle), sn=Math.sin(target.angle);
  assert.ok(Math.abs(target.x+s.x*c-s.y*sn-hit.x)<1e-6);
  assert.ok(Math.abs(target.y+s.y*c+s.x*sn-hit.y)<1e-6);

  // Stop the shooter and let the remaining parcels land. The weaker
  // burning ground under this moving Titan must not take over the jet.
  attacker.para=100*attacker.maxHp;
  for(let i=0;i<15;i++)b.step();
  const last=target.burnSpot, y=target.y, left=target.burning;
  assert.ok(last && !last.ground);
  let pulses=0, ticks=0;
  while(!b.done && target.burning && ticks++<150){
    b.step();
    for(const e of b.events)if(e.t==='hit' && e.unit===target.id){
      assert.ok(e.burnTick && e.damage>0);
      assert.ok(target.localHit);
      assert.equal(e.fuelParcel,undefined);
      pulses++;
    }
    if(target.burning)assert.equal(target.burnSpot,last);
  }
  assert.ok(pulses>=8 && Math.abs(target.y-y)>1);
  assert.ok(Math.abs(ticks*DT-left)<=DT+1e-7);
  assert.equal(target.burnSpot,undefined);
});

test('one parcel can ignite several adjacent vehicles but has only one direct contact',()=>{
  const b = new Battle({seed:13, sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,torch,1,[{x:46,y:52}]);
  b.spawnBlock(1,2,{...torch,mounts:[null]},2,[{x:47.5,y:40},{x:48.25,y:40},{x:49,y:40}]);
  while(!b.done && b.tick<100){
    b.step();
    const hits=b.events.filter(e=>e.t==='hit').filter(e=>!e.burnTick);
    if(hits.length<2 || hits.some(h=>h.x!==hits[0].x || h.y!==hits[0].y))continue;
    assert.equal(hits.filter(h=>h.fuelParcel!==undefined).length,1);
    for(const h of hits)assert.ok(b.units[h.unit].burnSpot);
    return;
  }
  assert.fail('no shared splash');
});

test('shields and hardened systems stop ignition on contact and from burning terrain',()=>{
  for(const defense of ['shieldH','hardened']){
    const b=encounter([null,null,null,defense]);
    let hits=0;
    for(let i=0;i<45;i++){
      b.step();
      for(const e of b.events)if(e.t==='hit' && e.unit===1){
        hits++;
        assert.ok(b.units[1].localHit,defense);
      }
      assert.equal(b.units[1].burning,0,defense);
      assert.equal(b.units[1].burnSpot,undefined,defense);
    }
    assert.ok(hits>1,defense);
  }
});

test('the flash stays local when a replay skips past the actual burn pulse',()=>{
  const b=encounter(), [attacker,target]=b.units;
  while(!target.burning && b.tick<80)b.step();
  attacker.para=100*attacker.maxHp;
  for(let i=0;i<50;i++){
    b.step();
    if(!b.events.some(e=>e.t==='hit' && e.burnTick && e.unit===target.id))continue;
    b.step();
    b.step();
    assert.ok(target.hitFlash>0 && target.localHit);
    return;
  }
  assert.fail('no burn pulse');
});
