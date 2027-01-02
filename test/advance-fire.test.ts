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
  ['lancer'],['mastiff'],['spire'],['matriarch',undefined,false],['hunter',undefined,false],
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
        if(e.t==='hit' && e.unit===front.id)assert.equal(front.alive,false,'opening volley should finish the scout');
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

test('a paired launcher needs both missiles away and tracking to count a finishing volley',()=>{
  for(const situation of ['held','intercepted']){
    const {b,driver,u,front}=column('spire');
    if(situation==='held')u.mounts[1].cooldown=10;
    while(!b.projectiles.length && b.tick<120)b.step();
    const missiles=b['projs'].filter(p=>p.src===u.id);
    assert.equal(missiles.length,situation==='held'?1:2);
    if(situation==='intercepted'){
      assert.ok(driver.throughTick>=0);
      missiles[1].dead=true;
    }else assert.ok(driver.throughTick<0);
    for(let i=0;i<25;i++)b.step();
    assert.ok(front.alive && front.hp<front.maxHp);
    assert.equal(driver.lvy,0);
  }
});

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

test('a contact shell can hit a braking scout without losing a scout that keeps charging',()=>{
  for(const stance of ['advance','charge'] as const)for(const offset of [0,2,5]){
    const {b,u,front,driver}=column('tankbuster',undefined,'buzzsaw',18,0,'buzzsaw');
    front.x+=offset;
    const foe=b['ints'][front.id];
    foe.stance=stance;
    let shots=0,approach=0,impact=0,stopped=false;
    while(front.alive && b.tick<80){
      b.step();
      if(b.events.some(e=>e.t==='fire' && e.unit===u.id)){
        shots++;
        approach=Math.hypot(foe.lvx,foe.lvy);
      }
      if(shots && Math.hypot(driver.lvx,driver.lvy)<.01)stopped=true;
      if(!front.alive)impact=Math.hypot(foe.lvx,foe.lvy);
    }
    assert.equal(shots,1,stance+' at offset '+offset);
    assert.ok(!front.alive && approach>3);
    if(stance==='advance')assert.ok(impact<.6*approach,'the scout should brake inside its own range');
    else assert.ok(impact>.95*approach,'the charge should keep closing');
    if(offset===0)assert.equal(stopped,stance==='charge','preserve room for a charge and roll past a braking scout');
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

function scoutLine(gap=12){
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,fit('jackal'),2,[{x:48,y:81}]);
  for(let i=0;i<3;i++)b.spawnBlock(1,i+2,fit('buzzsaw'),1,[{x:i===1?49.5:48,y:66.5-i*gap}]);
  b.spawnBlock(1,5,fit('bulwark'),1,[{x:49.5,y:30.5}]);
  for(const target of b['ints'].slice(1))target.stance='holdPos';
  return b;
}

test('use the three loaded shells in stride, then pay a full reload for the fourth target',()=>{
  const b=scoutLine(),driver=b['ints'][0],m=driver.u.mounts[0];
  const shots:number[]=[],ammo:number[]=[];
  let minimum=1,approach=0,parked=0;
  while(!b.done && b.tick<500 && shots.length<4){
    b.step();
    for(const e of b.events)if(e.t==='fire' && e.unit===0){
      assert.equal(e.target,shots.length+1,'engage each contact in order');
      shots.push(b.tick);
      ammo.push(m.ammo!);
    }
    if(shots.length && b.units[3].alive)minimum=Math.min(minimum,-driver.lvy/driver.speed);
    if(!b.units[3].alive && m.reloading){
      const speed=-driver.lvy/driver.speed;
      if(speed<.01)parked++;
      if(speed>.35 && speed<.85)approach++;
    }
  }
  assert.deepEqual(ammo,[2,1,0,2]);
  assert.ok(b.units.slice(1,4).every(t=>!t.alive));
  assert.ok(minimum>.35,'hesitated in the scout line at '+minimum+' of cruise');
  assert.ok(shots[3]-shots[2]>=100,'the empty gun still needs five seconds');
  assert.ok(shots[3]-shots[2]<=102,'time the approach to be in range at the end of the reload');
  assert.ok(approach>60 && parked===0,'close at a steady part throttle instead of sprinting and waiting');
});

test('an approaching driver can still top up if the next soft contact is far away',()=>{
  const {b,driver,front}=column('jackal',85,'buzzsaw',36,0,'buzzsaw');
  const m=driver.u.mounts[0];
  b.units[2].hp=85;
  while(b.tick<160 && !m.reloading)b.step();
  assert.ok(!front.alive && m.reloading && m.ammo===2);
  while(b.tick<230 && m.reloading)b.step();
  assert.equal(m.ammo,3);
  assert.ok(b.units[2].alive && driver.u.moving);
});
