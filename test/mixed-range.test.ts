import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import { CHASSIS_BY_ID, MODULE_BY_ID } from '../src/shared/parts.ts';
import { frameDrive, frameErrors } from '../src/shared/frames.ts';
import { stationOffsets } from '../src/shared/sim/stations.ts';
import { hullK } from '../src/shared/mountgeo.ts';
import { hullRole } from '../src/shared/hullRoles.ts';
import type { Design, Placement } from '../src/shared/types.ts';

function kit(chassis:string, ids:(string|null)[]):Design {
  const c=CHASSIS_BY_ID.get(chassis)!;
  return {id:chassis,name:c.name,chassis,mobility:frameDrive(chassis),mounts:c.mounts.map((_,i)=>ids[i]??null)};
}

// The same inert sensor vehicle as the roster drill keeps the incoming
// weapon order, position and muzzle reach independent of return fire.
const mixed=['stormcore','missilebattery','heavyflak'];
function duel(guns:(string|null)[], orders:Partial<Placement>={}, air=false, distance=30, lateral=2) {
  const d=kit('titan',guns);
  assert.deepEqual(frameErrors(d),[]);
  const place={uid:1,designId:d.id,x:42,y:4,level:1,round:1,...orders};
  const b=new Battle({seed:5,sides:[{designs:[d],units:[place]},{designs:[],units:[]}]});
  const u=b.units[0],start=u.y;
  const target=kit(air?'dreadnought':'goliath',[]);
  target.mounts[target.mounts.length-1]='sensor';
  b.spawnBlock(1,2,target,3,[{x:u.x+lateral,y:u.y-distance}],90);
  const first=[0,0,0];
  let parked=0;
  while(!b.done&&b.tick<470){
    b.step();
    if(b.tick===390)parked=u.odometer;
    for(const e of b.events)if(e.t==='fire'&&e.unit===0)first[e.mount] ||= b.tick;
  }
  // Measure from the installed trunnion to the rectangular target's
  // nearest edge. The two shoulders sit on opposite sides of the torso.
  const v=b.units[1], k=hullK(v.stats.size);
  const c=Math.cos(u.angle),s=Math.sin(u.angle),fx=Math.cos(v.angle),fy=Math.sin(v.angle);
  const fraction=stationOffsets(d,u.stats.size).slice(0,2).map(({x,y},i)=>{
    const range=MODULE_BY_ID.get(guns[i]??'')?.range;
    if (!range) return 0;
    const dx=u.x+x*c-y*s-v.x,dy=u.y+x*s+y*c-v.y;
    const fore=Math.max(0,Math.abs(dx*fx+dy*fy)-k*v.stats.fh);
    const side=Math.max(0,Math.abs(dy*fx-dx*fy)-k*v.stats.fw);
    return Math.hypot(fore,side)/(range*u.stats.rangeMult);
  });
  return {first,advance:start-u.y,lateTravel:u.odometer-parked,fraction};
}

test('auto keeps firing the long launcher on approach, then brings the main gun to bear',()=>{
  const auto=duel(mixed);
  assert.ok(auto.first[1]>0 && auto.first[0]>auto.first[1]);
  assert.equal(auto.first[2],0);
  assert.ok(auto.lateTravel<.05);
  const missiles=duel(mixed,{kiteMount:1});
  assert.equal(missiles.first[1],auto.first[1]);
  const outer=hullRole('titan').kite![1];
  assert.ok(Math.abs(auto.fraction[0]-outer)<.01);
  assert.ok(Math.abs(missiles.fraction[1]-outer)<.01);
  // The range order sets spacing. A weapon already in reach still fires.
  assert.ok(missiles.fraction[0]<1 && missiles.first[0]>missiles.first[1]);
  assert.ok(missiles.advance<auto.advance-2);
  // An AA-only order must fall back to a usable range against ground.
  assert.deepEqual(duel(mixed,{kiteMount:2}),auto);
  const sky=duel(mixed,{},true);
  assert.ok(sky.first.every(t=>t>0));
});

test('a battery order keeps the main gun out of reach on the opposite flank',()=>{
  const auto=duel(mixed,{},false,30,-6);
  const missiles=duel(mixed,{kiteMount:1},false,30,-6);
  assert.ok(auto.first[1]>0 && auto.first[0]>auto.first[1]);
  assert.equal(missiles.first[1],auto.first[1]);
  assert.equal(missiles.first[0],0);
  assert.ok(missiles.fraction[0]>1 && missiles.advance<auto.advance-3 && missiles.lateTravel<.05);
});

test('a short secondary cannot pull a siege gun inside its defensive band',()=>{
  for(const guns of [['massdriver',null,'cannon'],['massdriver','avenger','cannon']]){
    const auto=duel(guns);
    assert.ok(auto.first[0]>0);
    assert.deepEqual(auto,duel(guns,{kiteMount:0}));
    assert.ok(duel(guns,{kiteMount:2}).advance>auto.advance+4);
  }
});

test('mixed batteries keep a retreat margin without overriding hold, charge or kite off',()=>{
  const close=(orders:Partial<Placement>)=>duel(mixed,orders,false,11);
  const auto=close({});
  assert.ok(auto.advance<-2 && auto.lateTravel<.05);
  const inner=hullRole('titan').kite![0];
  for(const run of [auto,duel(mixed,{},false,12)]){
    assert.ok(run.advance<0 && run.lateTravel<.05);
    assert.ok(run.fraction[1]>=inner && run.fraction[1]<inner+.04);
  }
  assert.ok(Math.abs(auto.advance-close({kiteMount:1}).advance)<.5);
  assert.equal(close({kite:false}).advance,0);
  assert.equal(close({stance:'holdPos'}).advance,0);
  assert.ok(close({stance:'charge'}).advance>1);
});
