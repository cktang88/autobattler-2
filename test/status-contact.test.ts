import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Battle } from '../src/shared/sim/battle.ts';
import { CHASSIS_BY_ID } from '../src/shared/parts.ts';
import { frameDrive } from '../src/shared/frames.ts';

function fight(weapon:string, defense='reactive', single=false, target='titan') {
  const make = (chassis:string, slots:(string|null)[]) => ({
    id:chassis, name:chassis, chassis, mobility:frameDrive(chassis),
    mounts:CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>slots[i]??null),
  });
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  const pair=weapon==='stungun', n=single?1:pair?3:4;
  b.spawnBlock(0,1,pair ? make('raider',single?[weapon]:[weapon,weapon]) : make('aegis',[weapon]),3,
    Array.from({length:n},(_,i)=>({x:46+(i-(n-1)/2)*(pair?2:2.25),y:52})));
  b.spawnBlock(1,2,make(target,target==='titan'?[null,null,weapon==='disarm'?'cannon':null,defense]:['mg']),1,[{x:49,y:40}]);
  return {b,t:b.units[n]};
}

for (const [weapon,field,key] of [
  ['stungun','stun','paraSpot'], ['disarm','disarm','disarmSpot'], ['slowbeam','slow','slowSpot'],
] as const) test(weapon+' leaves a facing contact while the effect decays',()=>{
  const {b,t}=fight(weapon);
  while (t[field]<(key==='slowSpot'?.35:.001) && b.tick<160) b.step();
  const spot=t[key];
  assert.ok(t[field]>0 && spot && spot.moduleId===weapon);
  assert.ok(Math.abs(Math.hypot(spot.x,spot.y)-1)<1e-6);
  assert.ok(Math.sin(t.angle)*spot.x+Math.cos(t.angle)*spot.y>.6,'contact faces incoming fire');
  assert.ok(t.localHit && t.hitFlash>0);
  for (const u of b.units) if (u.side===0) u.para=100*u.maxHp;
  for(let i=0;i<8;i++) b.step();
  const last=t[key];
  assert.ok(last);
  t.angle+=1;
  b.step();
  assert.equal(t[key],last);
  for(let i=0;i<800 && t[key];i++) b.step();
  assert.equal(t[key],undefined);
  assert.equal(t[field],0);
});

test('a disabling hit on a lighter chassis retains its bearing through a turn',()=>{
  for(const target of ['scout','crab','warlord'])for(const [weapon,key] of [
    ['stungun','paraSpot'], ['disarm','disarmSpot'], ['slowbeam','slowSpot'],
  ] as const){
    const {b,t}=fight(weapon,'',true,target);
    while(!t[key] && b.tick<100)b.step();
    const p=t[key];
    assert.ok(p && p.moduleId===weapon && t.localHit,target+' '+weapon);
    assert.ok(Math.sin(t.angle)*p.x+Math.cos(t.angle)*p.y>.6);
    t.angle+=1;
    b.units[0].para=100*b.units[0].maxHp;
    b.step();
    assert.equal(t[key],p);
  }
});

test('the last shield point catches an EMP pulse, and hardened hulls never acquire its contact',()=>{
  for (const defense of ['shieldH','hardened']) {
    const {b,t}=fight('stungun',defense,true);
    if (defense==='shieldH') t.shield=1;
    let count=0;
    while(b.tick<30) {
      b.step();
      const hit=b.events.find(e=>e.t==='hit' && e.unit===t.id);
      if (hit?.t!=='hit') continue;
      count++;
      assert.equal(hit.shieldHit,defense==='shieldH');
      if(defense==='shieldH') {
        assert.equal(t.shield,0);
      }
      assert.equal(t.paraSpot,undefined);
      assert.equal(t.para,0);
      if(defense==='shieldH') break;
    }
    assert.ok(count>0);
  }
});
