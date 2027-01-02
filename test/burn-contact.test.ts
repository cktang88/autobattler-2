import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Battle } from '../src/shared/sim/battle.ts';
import { DT } from '../src/shared/sim/types.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { laneHeights } from '../src/shared/sim/lanes.ts';
import { stationLanes, laneOpen } from '../src/shared/sim/fireControl.ts';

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
  assert.equal(s.src,attacker.id);
  assert.equal(s.mount,0);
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

test('the last spill expires independently of a moving Titan, even after silent top-ups',()=>{
  const battle=encounter(), [attacker,target]=battle.units;
  let refreshed=false, lastFeed=-1;
  for(let i=0;i<110;i++){
    const prev=new Map(battle.groundFires.map(f=>[f,f.t]));
    battle.step();
    if(battle.tick===46)attacker.mounts[0].cooldown=20;
    for(const f of battle.groundFires){
      const before=prev.get(f);
      if(before===undefined || f.t>before-DT+1e-6){
        lastFeed=battle.tick;
        if(before!==undefined && !battle.events.some(e=>e.t==='fireField'))refreshed=true;
      }
    }
    if(lastFeed!==-1 && battle.groundFires.length===0){
      assert.ok(refreshed);
      assert.ok(Math.abs((battle.tick-lastFeed)*DT-1.5)<=DT+1e-6);
      assert.ok(target.burning>4 && !target.burnSpot?.ground);
      return;
    }
  }
  assert.fail('fuel still visible after its damage expired');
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
    for(const h of hits){
      const spot=b.units[h.unit].burnSpot;
      assert.ok(spot);
      assert.equal(spot.src!==undefined,h.fuelParcel!==undefined);
    }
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

test('a Warhulk can spray a closing Titan below the torso, only through a clear lane',()=>{
  const projector={id:'flame',name:'Warhulk',chassis:'goliath',mobility:'megatracks',mounts:['inferno',null,null,null]};
  const walker={...titan,mounts:[null,null,null,'reactive',null]};
  const lanes=stationLanes(projector)[0];
  assert.ok(lanes);
  for(const gap of [4,7,9,12,15]){
    const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(0,1,projector,1,[{x:46,y:46+gap/2}]);
    b.spawnBlock(1,2,walker,2,[{x:49,y:46-gap/2}]);
    const [gun,target]=b.units;
    let fired=false;
    // Allow the heavy tracks to run up before the 15-cell approach
    // reaches the nozzle's range. The point-blank hold is checked below.
    while(!target.burning && b.tick<2/DT){
      const {x,y,angle}=gun;
      b.step();
      for(const e of b.events)if(e.t==='fire' && e.unit===gun.id){
        assert.ok(e.aimX!==undefined && e.aimY!==undefined);
        const range=.86*Math.hypot(e.aimX-x,e.aimY-y);
        const bearing=Math.atan2(e.aimY-y,e.aimX-x)-angle;
        const open:number[]=laneHeights.filter((h,i)=>h>=1.56 && laneOpen(lanes,i,bearing,range));
        assert.ok(open.length>0,'no safe firing lane');
        assert.equal(e.aimHeight??4.2,open.at(-1));
        assert.equal(gun.mounts[0].aimHeight,e.aimHeight);
        if(!fired && gap>=7){
          const p=b.projectiles.find(p=>p.shot===e.shot);
          assert.ok(p);
          assert.equal(p.aimHeight,e.aimHeight);
          assert.equal(e.aimHeight!==undefined,gap<15);
        }
        fired=true;
      }
      if(gap===4 && b.tick<=5)assert.ok(!fired,'hold fire at point blank until clear');
    }
    assert.ok(fired && target.burning>0,'missed the moving target at gap '+gap);
    assert.equal(target.burnSpot?.src,gun.id);
    assert.equal(target.burnSpot?.mount,0);
    if (gap===4) {
      assert.equal(b.projectiles.length,0);
      assert.equal(target.burnSpot?.aimHeight,1.56);
    }
  }
});
