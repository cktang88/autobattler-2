import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Battle} from '../src/shared/sim/battle.ts';
import {STARTER_DESIGNS} from '../src/shared/starters.ts';

const fit=(id:string)=>STARTER_DESIGNS.find(d=>d.id==='starter-'+id)!;

function column(id:string, hp?:number, first='buzzsaw', gap=12, offset=0, second='bulwark') {
  const b=new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,fit(id),1,[{x:48,y:81}]);
  const driver=b['ints'][0];
  const y=81-driver.wpns[0]!.range-6;
  b.spawnBlock(1,2,fit(first),1,[{x:48,y}]);
  b.spawnBlock(1,3,fit(second),1,[{x:48+offset,y:y-gap}]);
  const [u,front,rear]=b.units;
  for(const target of b['ints'].slice(1))target.stance='holdPos';
  if(hp!==undefined)front.hp=hp;
  return {b,driver,u,front,rear};
}

for(const [name,hp,kite] of [
  ['tankbuster'],['jackal',105],['skyguard',45],['bulwark',12],
  ['lancer'],['mastiff'],['matriarch',undefined,false],['hunter',undefined,false],
] as const){
  test(name+' carries momentum through an isolated kill and engages the next line',()=>{
    const {b,u,driver,front,rear}=column(name,hp);
    if(kite!==undefined)driver.kite=kite;
    let locked=false,fired=false,killed=false,next=false;
    let slowest=1;
    for(let i=0;i<500 && !b.done;i++){
      const wasAlive=front.alive;
      b.step();
      locked ||= u.mounts.some(m=>m.target===front.id);
      for(const e of b.events){
        if(e.t==='fire' && e.unit===u.id){
          if(e.target===front.id)fired=true;
          if(e.target===rear.id)next=true;
        }
        if(e.t==='hit' && e.unit===front.id)assert.equal(front.alive,false,'first impact should finish the scout');
      }
      if((locked||fired) && wasAlive)slowest=Math.min(slowest,-driver.lvy/driver.speed);
      if(!front.alive)killed=true;
      if(next)break;
    }
    assert.ok(fired && killed && next,'complete both engagements');
    assert.ok(slowest > (name==='jackal' ? .45 : .9),'forward speed dropped to '+slowest+' of cruise');
    if(name==='jackal')assert.ok(slowest<.95,'leave braking distance above the inner kite limit');
  });
}

test('a second contact already in range or closing on the line calls for a firing position',()=>{
  for(const approaching of [false,true]){
    const {b,driver,u,front}=column('tankbuster',undefined,'buzzsaw',approaching ? 1.2 : 0,2.35,
      approaching ? 'bulwark' : 'buzzsaw');
    while(front.alive && b.tick<150){
      if(approaching && u.y-front.y<=driver.wpns[0]!.range+1.2)b['ints'][2].stance='advance';
      b.step();
    }
    assert.ok(!front.alive);
    assert.equal(driver.lvy,0);
  }
});

test('a missing or cloaked follow-up cannot draw a shooter forward',()=>{
  for(const hidden of [false,true]){
    const {b,driver,front,rear}=column('tankbuster',undefined,'buzzsaw',12,0,hidden?'shade':'bulwark');
    if(!hidden)rear.alive=false;
    while(front.alive && b.tick<150)b.step();
    if(hidden)assert.ok(rear.cloaked);
    assert.ok(!front.alive);
    assert.equal(driver.lvy,0);
  }
});

test('the driver accounts for shields and armour before predicting a kill',()=>{
  for(const [id,hp] of [['aegiswall',1],['ironclad',14]] as const){
    const {b,driver,front}=column('bulwark',hp,id);
    let hit=false;
    while(!hit && b.tick<170){
      b.step();
      if(b.events.some(e=>e.t==='hit' && e.unit===front.id))hit=true;
    }
    assert.ok(hit && front.alive);
    assert.ok(driver.throughTick<0);
    for (let i=0;i<3;i++)b.step();
    assert.equal(driver.lvy,0);
  }
});

test('a hold order before impact still brakes the drive',()=>{
  const {b,u,front}=column('tankbuster');
  while(front.alive && b.tick<150){
    b.step();
    if(b.events.some(e=>e.t==='fire' && e.unit===u.id))b['ints'][u.id].stance='holdPos';
  }
  assert.ok(!front.alive);
  assert.equal(u.moving,false);
});
