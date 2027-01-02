import test from 'node:test';
import assert from 'node:assert/strict';
import { BattleDirector, type Shot } from '../src/client/render3d/director.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { nextAttack, AttackTrack } from '../src/client/render3d/attackTrack.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { DT, type SimUnit } from '../src/shared/sim/types.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { smartDeploy } from '../src/shared/smartdeploy.ts';
import type { Side } from '../src/shared/types.ts';

function army(...lineup:[string,number][]) {
  const blocks=lineup.map(([name,n])=>({d:STARTER_DESIGNS.find(d=>d.id==='starter-'+name)!,n}));
  return {designs:STARTER_DESIGNS,units:smartDeploy(blocks)};
}

const raid=()=>new Battle({seed:5,sides:[
  army(['nightfall',3],['thunderbird',1]),army(['bulwark',3],['skyguard',2],['juggernaut',1]),
]});
const battery=()=>new Battle({seed:5,sides:[
  army(['thunderhead',3],['firestorm',3],['skyguard',2]),army(['hunter',4],['torchbug',3],['skyguard',2]),
]});

function camera() {
  const director=new BattleDirector();
  const state=director as unknown as {attack?:AttackTrack; subject:number; takes:number};
  return {director,state};
}
function follow(b:Battle,viewer:Side,stride=1,rate=1){
  const {director,state}=camera();
  let begin=0, source=-1, launch=0, round=-1, stop=0, arrival=0;
  let shot:Shot|undefined, nearest=Infinity, maxPan=0, landed:Shot|undefined;
  let x=0,y=0,shots=0,fire=0,stayed=0;
  let peakPitch=0, firstShell=Infinity;
  const volley=new Set<number>();
  let lastTake=-100,prior=0;
  while(!b.done && b.tick<340){
    b.step();
    for(const e of b.events){
      director.event(e);
      if(e.t==='fire' && e.moduleId==='howitzer' && e.shot!==undefined){
        firstShell=Math.min(firstShell,b.tick);
        if(b.tick-firstShell<=Math.round(.3/DT))volley.add(e.shot);
      }
      if(e.t==='fire' && e.unit===source && !fire)fire=b.tick;
      if(e.t==='explode' && e.splashRound===round) { x=e.x;y=e.y;arrival=b.tick; }
    }
    if((b.tick-1)%stride)continue;
    const s=director.shot(b,viewer,stride*DT/rate,rate)!;
    assert.ok([s.x,s.y,s.lift,s.field,s.yaw,s.minPitch].every(Number.isFinite));
    if(prior!==state.takes){
      assert.ok((b.tick-lastTake)*DT/rate>=3-1e-6);
      prior=state.takes; lastTake=b.tick;
    }
    const a=state.attack;
    if(!a){
      if(begin){ stop=b.tick;break; }
      continue;
    }
    if(!begin){ begin=b.tick; source=a.source;assert.ok(s.cut); }
    else assert.ok(!s.cut);
    assert.equal(a.source,source);
    if(a.phase==='flight'){
      if(!launch){launch=b.tick;round=a.roundId!;}
      const p=b.projectiles.find(p=>p.id===round)!;
      assert.ok(p);
      assert.equal(p.src,source);
      peakPitch=Math.max(peakPitch,s.minPitch);
      if(a.kind==='artillery' && shots===0)assert.ok(s.liftRate!>8);
      shots++;
      nearest=Math.min(nearest,Math.hypot(p.x-s.x,p.y-s.y));
    }
    if(a.phase==='impact'){
      stayed++;landed=s;
    }
    if(shot)maxPan=Math.max(maxPan,Math.hypot(s.x-shot.x,s.y-shot.y)/s.field*rate/stride);
    shot=s;
  }
  assert.ok(fire>begin && launch>=fire && launch<fire+stride);
  assert.ok(arrival>launch && landed);
  assert.ok(peakPitch<.46 && peakPitch>landed.minPitch+.1,'level out after the descent');
  assert.equal(landed.liftRate,undefined);
  assert.ok(Math.hypot(landed.x-x,landed.y-y)<1.25,'camera missed the actual blast');
  assert.ok(maxPan<.24,'a discontinuity in the ground path');
  assert.ok(nearest<1.4 && shots>3);
  assert.ok(stayed*stride*DT/rate>1.2);
  assert.ok(stop>arrival);
  return {begin,fire,source,round,arrival,stop,firstShell,volley,after:b.units[state.subject],x,y};
}

test('approach, release and impact stay together on both sides of the first bombing run',()=>{
  for(const viewer of [0,1] as const){
    const run=follow(raid(),viewer);
    assert.equal(run.fire,112);
    assert.ok((run.fire-run.begin)*DT>=1);
    assert.ok(run.arrival>=155);
  }
});

test('a long shot leaves the artillery position, follows the shell and hands back to the front',()=>{
  for(const stride of [1,4]){
    const run=follow(battery(),0,stride);
    assert.ok(run.arrival-run.fire>=50);
    // Ground acceleration changes the range-entry tick. Catch an actual
    // round from the first battery scan, even if several guns release.
    assert.ok(run.begin<run.firstShell && run.volley.has(run.round));
    assert.ok(Math.hypot(run.after.x-run.x,run.after.y-run.y)<13);
    assert.notEqual(run.after.design.chassis,'longarm');
  }
});

test('a visible titan ahead of a clear gun sends the tracking camera down the opposite side',()=>{
  const actor=(id:number,x:number,y:number,size:number,side:Side)=>({
    id, x, y, alive:true, side, stats:{size,speed:1}, flying:false,
  } as SimUnit);
  const source=actor(0,53,86,3,0), target=actor(1,53,40,1,1), walker=actor(2,58,78,5,1);
  const b={units:[source,target,walker],tick:0,projectiles:[]} as unknown as Battle;
  const scene={distance:(field:number)=>field*1.74,wrecks:()=>[],
    hull:(id:number)=>id===walker.id ? [-4,5,0,12,-4,4] as const : undefined};
  const lens=()=>{
    const track=new AttackTrack({source,target,kind:'artillery',eta:1,mount:0},b,0,scene,1);
    return track.shot(b,0,3)!;
  };
  assert.ok(lens().yaw>0);
  walker.cloaked=true;
  const hidden=lens();
  assert.ok(hidden.yaw<0);
  walker.x-=10;
  assert.deepEqual(lens(),hidden);
});

test('neither a hidden gun crew nor a hidden target gives the camera a bearing',()=>{
  const b=battery();
  while(b.tick<88)b.step();
  assert.ok(nextAttack(b,0,false,true,1));
  for(const u of b.units)if(u.side===1)u.cloaked=true;
  assert.equal(nextAttack(b,0,false,true,1),undefined);
  for(const u of b.units)u.cloaked=u.side===0;
  assert.equal(nextAttack(b,1,false,true,1),undefined);
});

test('the shell stays public after the gun disappears, an interception ends it at the intercept',()=>{
  const b=battery();
  const {director,state}=camera();
  while(b.tick<110){b.step();director.shot(b,0,DT);}
  const a=state.attack!;
  const p=b.projectiles.find(p=>p.id===a.roundId)!;
  assert.ok(p);
  const u=b.units[a.source];
  u.alive=false;u.x=-100;u.y=-100;
  const s=director.shot(b,0,DT)!;
  assert.ok(s.x>0 && s.y>0 && !s.cut);
  director.event({t:'explode',moduleId:'pd',x:p.x,y:p.y,radius:.3,
    intercept:{id:p.id,moduleId:p.moduleId,energy:5,height:p.z}});
  b.projectiles=[];
  for(let i=0;i<17;i++){
    const hit=director.shot(b,0,DT)!;
    assert.equal(hit.cut,false);
    if(i===16)assert.ok(Math.hypot(hit.x-p.x,hit.y-p.y)<1);
  }
  assert.equal(a.phase,'impact');
  assert.deepEqual(a.arrival,{x:p.x,y:p.y});
});

test('a lost approach coasts from the last public pose and pause holds a moving shot exactly',()=>{
  const b=raid(),{director,state}=camera();
  while(b.tick<99){b.step();director.shot(b,1,DT);}
  const a=state.attack!;
  const u=b.units[a.source];
  const before=director.shot(b,1,DT)!;
  assert.deepEqual(director.shot(b,1,0,0),before);
  u.cloaked=true;u.x=-300;
  const lost=director.shot(b,1,DT)!;
  assert.equal(lost.x,before.x);
  assert.equal(a.phase,'lost');
  u.cloaked=false;
  for(let i=0;i<20;i++)assert.ok(director.shot(b,1,DT)!.x>0);
});

test('a slow display binds the first actual discharge even if its next frame is late in the fall',()=>{
  const b=new Battle({seed:5,sides:[army(['kestrel',1]),army(['bulwark',3])]});
  const {director,state}=camera();
  while(b.tick<128){b.step();director.shot(b,0,DT);}
  assert.equal(state.attack?.phase,'approach');
  let fired:number|undefined;
  while(b.tick<144){
    b.step();
    for(const e of b.events){
      director.event(e);
      if(e.t==='fire' && e.moduleId==='bombs')fired??=e.shot;
    }
  }
  const p=b.projectiles.find(p=>p.id===fired)!;
  assert.ok(p.progress>.6);
  director.shot(b,0,.2,4);
  assert.equal(state.attack?.roundId,p.id);
  assert.equal(state.attack?.phase,'flight');
});

test('a kill or a point defence burst on the trigger tick still finishes the take',()=>{
  const b=raid(), {director,state}=camera();
  while(b.tick<111){b.step();director.shot(b,0,DT);}
  assert.equal(state.attack?.phase,'approach');
  b.step();
  const fire=b.events.find(e=>e.t==='fire' && e.unit===state.subject);
  assert.ok(fire?.t==='fire' && fire.shot!==undefined);
  director.event(fire);
  b.projectiles=[];
  director.event({t:'explode',moduleId:'pd',x:fire.x,y:fire.y,radius:.3,
    intercept:{id:fire.shot,moduleId:fire.moduleId,height:3,energy:5,
      launch:{src:fire.unit,mount:fire.mount,shot:fire.shot}}});
  b.done=true;
  assert.ok(director.shot(b,0,DT));
  assert.equal(state.attack?.phase,'impact');
  assert.deepEqual(state.attack?.arrival,{x:fire.x,y:fire.y});
  const takes=state.takes;
  for(let i=0;i<110;i++)director.shot(b,0,DT);
  assert.equal(state.takes,takes);
  assert.equal(director.shot(b,0,DT),null);
});

test('Skip and Replay keep Action Cam on but retire its old attack and all reused IDs',()=>{
  const b=raid(), next=raid(), {director,state}=camera();
  while(b.tick<124){b.step();director.shot(b,0,DT);}
  assert.ok(state.attack?.roundId);
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    battle:b, director, rateWin:{}, clearBattle(){}, selectionMarks:{}, deployment:{group:{}},releaseBoard(){},
  });
  view.reset(next);
  next.step();
  assert.deepEqual(view.director.shot(next,0,DT),new BattleDirector().shot(next,0,DT));
  assert.equal(view.director.attack,undefined);
});

test('the last tank under fire stays in the shot without a lock of its own',()=>{
  const b=new Battle({seed:5,sides:[army(['thunderhead',3]),army(['bulwark',5])]});
  const lens=new BattleDirector(false,{hull:()=>undefined,wrecks:()=>[],distance:f=>f*1.74});
  let last:Shot|undefined;
  while(!b.done){
    b.step();
    for(const e of b.events)lens.event(e);
    last=lens.shot(b,0,DT)??last;
  }
  const death=b.events.find(e=>e.t==='death');
  assert.ok(death?.t==='death' && last);
  const dx=death.x-last.x,dy=death.y-last.y;
  const right=dx*Math.cos(last.yaw)+dy*Math.sin(last.yaw);
  const along=dx*Math.sin(last.yaw)-dy*Math.cos(last.yaw);
  const half=(last.field*1.74+along*Math.cos(last.minPitch))*.287;
  assert.ok(Math.abs(right)<1.6*half && Math.abs(along*Math.sin(last.minPitch))<half);
});
