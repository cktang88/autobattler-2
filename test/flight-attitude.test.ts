import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Battle} from '../src/shared/sim/battle.ts';
import {DT} from '../src/shared/sim/types.ts';
import {STARTER_DESIGNS} from '../src/shared/starters.ts';
import {advanceBank,flightBank} from '../src/shared/sim/flightBank.ts';

const design=(name:string)=>STARTER_DESIGNS.find(d=>d.id==='starter-'+name)!;
function pass(name:string){
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,design(name),1,[{x:48,y:66}]);
  b.spawnBlock(1,2,{...design('warlord'),mounts:[null,null,null,null,null]},1,[{x:65,y:38}]);
  return b;
}
const diff=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v));

for(const name of ['viper','valkyrie']){
  test(name+' flares, takes a lateral firing station and settles, keeping its nose trained',()=>{
    const b=pass(name), [u,t]=b.units, I=b['ints'][0];
    let side=0, bank=0, flare=0, shots=0, first=-1, speed=0;
    for(let i=0;i<260;i++){
      const x=I.lvx,y=I.lvy;
      b.step();
      assert.ok(Math.hypot(I.lvx-x,I.lvy-y)<.24,'bounded acceleration through first contact');
      speed=Math.hypot(I.lvx,I.lvy);
      if(u.mounts[0].target<0)continue;
      if(first<0)first=i;
      const slip=I.lvy*Math.cos(u.angle)-I.lvx*Math.sin(u.angle);
      if(Math.abs(slip)>.38){
        side++;
        if(u.flightRoll!*Math.sign(slip)>.032)bank++;
      }
      flare=Math.max(flare,-u.flightPitch!);
      if(i-first>10)assert.ok(Math.abs(diff(Math.atan2(t.y-u.y,t.x-u.x)-u.angle))<.08);
      if(b.events.some(e=>e.t==='fire' && e.unit===u.id) && speed>.25)shots++;
    }
    assert.ok(side>25 && bank>12,'thrust toward the side of the pass');
    assert.ok(flare>.085,'nose rises as forward airspeed falls');
    assert.ok(shots>1,'can shoot through the break');
    assert.ok(speed<.05,'holds station rather than continuously circling');
  });
}

test('a gunship reverses its slide smoothly on a new flank, shooting through the handoff',()=>{
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,design('viper'),1,[{x:48,y:63}]);
  b.spawnBlock(1,2,design('buzzsaw'),1,[{x:45,y:56}]);
  b.spawnBlock(1,3,{...design('bulwark'),mounts:['cannon75','plateL']},1,[{x:52,y:55}]);
  const I=b['ints'][0],u=I.u;
  let left=0,right=0,turn=0,prev=0,changes=0;
  const fired=new Set<number>();
  for(let i=0;i<100;i++){
    const x=I.lvx,y=I.lvy,a=u.angle;
    b.step();
    const da=diff(u.angle-a);
    assert.ok(Math.abs(da-turn)<.035 && Math.hypot(I.lvx-x,I.lvy-y)<.24);
    turn=da;
    if(i>0 && I.bank!.stationSince!==prev)changes++;
    prev=I.bank!.stationSince;
    if(I.lvx<-.4)left=Math.min(left,u.flightRoll!);
    if(I.lvx>.4)right=Math.max(right,u.flightRoll!);
    for(const e of b.events)if(e.t==='fire' && e.unit===u.id && e.target!==undefined &&
      Math.hypot(I.lvx,I.lvy)>.2)fired.add(e.target);
  }
  assert.equal(changes,1);
  assert.ok(left<-.08 && right>.08);
  assert.deepEqual([...fired],[1,2]);
  assert.ok(Math.hypot(I.lvx,I.lvy)<.05);
});

test('a gunship can still hold a post or wait through a delayed departure',()=>{
  const b=pass('viper'),I=b['ints'][0],u=I.u;
  I.delayTicks=25;
  for(let i=1;i<25;i++)b.step();
  assert.deepEqual([u.x,u.y],[48,66]);
  I.stance='holdPos';
  const t=b.units[1];
  t.x=55;t.y=61;
  b['rebuildHash']();
  for(let i=0;i<55;i++)b.step();
  assert.deepEqual([u.x,u.y],[48,66]);
  assert.ok(u.mounts[0].target===1 && Math.abs(diff(u.angle-Math.atan2(t.y-u.y,t.x-u.x)))<.08);
});

test('fixed wings pull up, roll into a turn over several ticks, level and bank the other way',()=>{
  const b=pass('strafer'),I=b['ints'][0],u=I.u;
  let yaw=0, left=0,right=0, pitch=0,turning=0,coast=0;
  for(let i=0;i<250;i++){
    const a=u.angle;
    b.step();
    const da=diff(u.angle-a);
    assert.ok(Math.abs(da-yaw)<I.turn*DT*.26,'no instantaneous switch to full rudder');
    yaw=da;
    pitch=Math.min(pitch,u.flightPitch!);
    right=Math.max(u.flightRoll!,right);
    left=Math.min(u.flightRoll!,left);
    if(Math.abs(da)>.075 && Math.sign(da)===Math.sign(u.flightRoll!))turning++;
    if(i>140 && Math.abs(da)<.001 && Math.abs(u.flightRoll!)<.015)coast++;
  }
  assert.ok(pitch<-.2 && left<-.4 && right>.4);
  assert.ok(turning>35 && coast>10);
});

test('thrust tilt is independent of heading and levels at rest without a frame clock',()=>{
  for(const a of [0,.75,Math.PI,-Math.PI/2]){
    const b=flightBank(a,2,false);
    for(let i=0;i<12;i++)advanceBank(b,a,-i*.12*DT*Math.sin(a),i*.12*DT*Math.cos(a));
    assert.ok(b.angle>.1 && Math.abs(b.pitch)<1e-10);
    for(let i=0;i<50;i++)advanceBank(b,a,0,0);
    assert.equal(b.angle,0);
    assert.equal(b.pitch,0);
  }
});
