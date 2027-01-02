import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Battle} from '../src/shared/sim/battle.ts';
import {CHASSIS_BY_ID} from '../src/shared/parts.ts';
import {frameDrive} from '../src/shared/frames.ts';
import {validateDesign} from '../src/shared/stats.ts';
import type {Design} from '../src/shared/types.ts';

function fit(frame:string,gun:string):Design {
  const d={id:frame,name:frame,chassis:frame,mobility:frameDrive(frame),
    mounts:CHASSIS_BY_ID.get(frame)!.mounts.map((_,i)=>i ? null : gun)};
  assert.deepEqual(validateDesign(d),[]);
  return d;
}

function squad(id:string,chassis:string,positions:{x:number;y:number}[],target='scout',weapon='mg') {
  const battle=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  battle.spawnBlock(0,1,fit(chassis,id),3,[{x:48,y:48}]);
  battle.spawnBlock(1,2,fit(target,weapon),1,positions);
  return battle;
}

function lineup(id:string, distance=8, spacing=1.38, chassis='crab') {
  return squad(id,chassis,Array.from({length:7},(_,i)=>({x:48+(i-3)*spacing,y:48-distance})));
}

test('a suppressor walks onto the exposed flank instead of firing through the first rank',()=>{
  const ranks=[{x:48,y:42},{x:48,y:40},{x:50.2,y:42}];
  for(const [gun,chassis] of [['slowbeam','crab'],['twinmg','scout'],['flamer','scout'],['napalm','crab'],['slowbeam','gunship']]){
    const b=squad(gun,chassis,ranks,'mantis','buzzsaw');
    const targets=new Set<number>();
    while(b.tick<14 && targets.size<2){
      b.step();
      for(const e of b.events)if(e.t==='fire' && e.unit===0 && e.target!==undefined)targets.add(e.target);
    }
    // The airborne projector sees the second rank over the first one's roof.
    assert.deepEqual([...targets],[1,chassis==='gunship'?2:3],chassis+' '+gun);
  }
});

test('a second squad screens a beam transfer only at the height of the bore',()=>{
  for(const cover of ['mantis','scout','drone']){
    const b=squad('slowbeam','crab',[{x:48.65,y:43.4},{x:48,y:40.3},{x:51.5,y:42.45}],'mantis','buzzsaw');
    b.spawnBlock(1,3,fit(cover,cover==='mantis'?'buzzsaw':'mg'),1,[{x:48,y:41.9}]);
    for(let i=0;i<9;i++)b.step();
    // The same bore clears a Scout roof and passes below an aircraft.
    assert.ok(b.units[cover==='mantis'?3:2].slow>0,cover);
  }
});

test('a kill hands the Slow Beam to the exposed rank without bouncing back to an ally’s screened target',()=>{
  for(const mode of ['screen','low','airborne','crossing']){
    const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    const gun=mode==='airborne'?'gunship':'crab';
    const front=mode==='low'?fit('scout','mg'):fit('mantis','buzzsaw');
    b.spawnBlock(0,1,fit(gun,'slowbeam'),3,[{x:48,y:48}],10);
    b.spawnBlock(1,2,fit('mantis','buzzsaw'),1,[{x:47.5,y:43.5},{x:48,y:40.5}],10);
    b.spawnBlock(1,3,front,1,[{x:mode==='crossing'?46:48,y:42}],10);
    b.spawnBlock(0,4,fit('scout','mg'),1,[{x:43,y:48}],10);
    b.units[1].hp=1;
    const shots=[];
    for(let i=0;i<18;i++){
      if(i===2)b.units[4].mounts[0].target=2; // ally calls the rear rank after the kill
      if(i===6 && mode==='crossing')b.units[3].x=48; // already locked onto the rear
      b.step();
      for(const e of b.events)if(e.t==='fire' && e.unit===0)shots.push(e.target);
    }
    assert.deepEqual(shots,mode==='screen'?[1,3,3,3,3]:[1,2,2,2,2],mode);
  }
});

test('one mounted Slow Beam walks a tight formation between pulses, without hitting in transit',()=>{
  // The outside scout must already be inside range by the third pulse,
  // even while its wheels are accelerating from rest.
  const b=lineup('slowbeam',7.3);
  const gun=b.units[0].mounts[0];
  let last=gun.angle, steps=0;
  const hits=new Set<number>(), shots=[];
  for(let i=0;i<14;i++) {
    b.step();
    const damage=b.events.filter(e=>e.t==='hit' && e.unit!==0);
    const fired=b.events.filter(e=>e.t==='fire' && e.unit===0);
    if(gun.guide) {
      assert.equal(gun.guide.target,gun.target);
      assert.notEqual(gun.guide.from,gun.target);
      assert.equal(gun.transmission,undefined);
      assert.equal(fired.length+damage.length,0);
      const turn=Math.abs(gun.angle-last);
      assert.ok(turn>0 && turn<.1);
      steps++;
    }
    for(const e of fired) if(e.t==='fire') {
      assert.equal(gun.transmission?.target,e.target);
      assert.equal(e.raking,undefined);
      assert.ok(e.target!==undefined);
      hits.add(e.target); shots.push(i);
    }
    last=gun.angle;
  }
  assert.deepEqual(shots,[1,5,9,13]);
  assert.equal(steps,9);
  assert.equal(hits.size,4);
  assert.equal(b.units.filter(u=>u.slow>0).length,4);
});

test('stun, disarm, an intervening shield and broken contact cut a traversing projector',()=>{
  for (const mode of ['stun','disarm','shield','lost','previous','masked','leap']) {
    const b=lineup('slowbeam');
    const u=b.units[0], gun=u.mounts[0];
    for(let i=0;i<3;i++)b.step();
    const travel=gun.guide!;
    assert.ok(travel);
    const next=b.units[travel.target];
    if(mode==='stun')u.para=2*u.maxHp;
    if(mode==='disarm')b['ints'][0].disarmDmg=2*u.maxHp;
    if(mode==='shield')next.shield=100;
    if(mode==='lost')next.alive=false;
    if(mode==='previous')b.units[travel.from].alive=false;
    if(mode==='masked')b['ints'][0].wpns[0]!.lanes=Array.from({length:12},()=>new Uint16Array(256));
    if(mode==='leap')b['ints'][0].leapT=.3;
    b.step();
    assert.equal(gun.guide,undefined,mode);
    assert.equal(gun.transmission,undefined,mode);
    assert.ok(!b.events.some(e=>e.t==='fire' && e.unit===0),mode);
  }
});

test('a focus cutter keeps burning its first live receiver even amid vulnerable neighbours',()=>{
  const b=lineup('twinlaser');
  const m=b.units[0].mounts[0];
  let receiver=-1;
  for(let i=0;i<18;i++){
    b.step();
    assert.equal(m.guide,undefined);
    if(m.focus===undefined) continue;
    if(receiver<0) receiver=m.target;
    assert.equal(m.target,receiver);
    assert.ok(b.units[receiver].alive);
  }
  assert.ok(receiver>0);
  assert.ok(m.focus!>0);
});

test('a held rotary fires a physical crossing round, follows the encoder and never books speculative damage',()=>{
  const b=lineup('minigun',5,1.8);
  let crossing=0;
  for(let i=0;i<50;i++) {
    b.step();
    for(const e of b.events) if(e.t==='fire' && e.unit===0 && e.raking){
      const gun=b.units[0].mounts[0], w=b['ints'][0].wpns[0]!;
      assert.ok(!w.masked && gun.target===e.target);
      assert.ok(Math.abs(Math.sin(e.angle-gun.angle))<1e-8);
      const round=b.projectiles.find(p=>p.id===e.shot);
      assert.ok(round && round.aimUnit===e.target);
      assert.equal(b['projs'].find(p=>p.id===e.shot)?.est,0);
      assert.equal(round.kind,'bullet');
      crossing++;
    }
  }
  assert.ok(crossing>=1);
});

test('a pressure nozzle moves from an established fire to unlit armour within the same squad',()=>{
  const b=lineup('napalm');
  const targets=new Set<number>();
  let first=-1, lit=false;
  for(let i=0;i<60 && !b.done;i++){
    b.step();
    for(const e of b.events) if(e.t==='fire' && e.unit===0 && e.target!==undefined){
      if(first<0) first=e.target;
      if(first!==e.target && b.units[first].alive && b.units[first].burning>1) lit=true;
      targets.add(e.target);
    }
  }
  assert.ok(lit && targets.size>1);
  assert.ok(b.units.filter(u=>u.burning>0).length>=3);
});
