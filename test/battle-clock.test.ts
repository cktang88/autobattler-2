import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BattleClock} from '../src/client/battleClock.ts';
import {Battle} from '../src/shared/sim/battle.ts';
import {TICK_RATE, type BattleEvent} from '../src/shared/sim/types.ts';
import {installation,rangeTarget} from '../scripts/3d/arsenal.ts';

// Rendering is a separate consumer. Advance the timer queue with or
// without calls to sample(), including tasks arriving late and in bursts.
class Wall {
  ms=0;
  pending?:{at:number; callback:()=>void};
  now() {return this.ms;}
  after(delay:number,callback:()=>void) {
    assert.ok(!this.pending,'only one deadline is armed');
    this.pending={at:this.ms+delay,callback};
    return ()=>{this.pending=undefined;};
  }
  step() {
    const job=this.pending!;
    this.pending=undefined;
    this.ms=Math.max(this.ms,job.at);
    job.callback();
  }
  advance(time:number) {
    let limit=10000;
    while (this.pending && this.pending.at<=time) {
      assert.ok(--limit>0,'timer did not yield');
      this.step();
    }
    this.ms=time;
  }
}

function replay(fps:number,speed=1) {
  const timer=new Wall(), clock=new BattleClock(timer);
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,installation('cannon'),1,[{x:48,y:52}]);
  b.spawnBlock(1,2,rangeTarget(false),1,[{x:48,y:37}]);
  const shots:number[]=[], hits:number[]=[], events:BattleEvent[][]=[];
  clock.play(b,{pushEvents(list) {
    events.push(list);
    for(const e of list) {
      if(e.t==='fire')shots.push(b.tick);
      if(e.t==='hit')hits.push(b.tick);
    }
  }},speed);
  const end=12000/speed;
  for(let i=1;i*1000/fps<=end;i++){
    timer.advance(i*1000/fps);
    const tick=b.tick, sample=clock.sample()!;
    assert.equal(sample.rate,TICK_RATE*speed);
    assert.ok(Math.abs(sample.time-timer.ms*sample.rate/1000)<1e-7);
    assert.equal(tick,b.tick);
  }
  timer.advance(end);
  assert.equal(b.tick,12*TICK_RATE);
  clock.stop();
  assert.equal(timer.pending,undefined);
  return {shots,hits,events,hp:b.units.map(u=>u.hp),rounds:b.projectiles};
}

test('identical releases, flights and impact damage with no draws, at 5–144 FPS and at every replay speed',()=>{
  const headless=replay(0);
  assert.equal(headless.shots.length,5);
  assert.ok(headless.hits.length>=3);
  for(const fps of [5,10,24,30,60,144])assert.deepEqual(replay(fps),headless);
  for(const speed of [.25,.5,2,4])assert.deepEqual(replay(10,speed),headless);
});

test('a late timer repays all steps in bounded tasks and survives another speed change',()=>{
  const timer=new Wall(), clock=new BattleClock(timer), state={tick:0,done:false};
  const steps:number[]=[];
  clock.start(state,()=>steps.push(++state.tick));
  timer.ms=2875;
  timer.step();
  assert.equal(state.tick,32);
  clock.setSpeed(2);
  timer.advance(3000);
  assert.deepEqual(steps,Array.from({length:62},(_,i)=>i+1));
  assert.equal(clock.sample()!.time,62.5);
  clock.stop();
  const heavy={tick:0,done:false};
  clock.start(heavy,()=>{heavy.tick++;timer.ms+=5;});
  timer.ms+=501;
  timer.step();
  assert.equal(heavy.tick,2);
  assert.ok(timer.pending);
  clock.stop();
});

test('speed keys preserve sub-tick phase and pause stops work even if a timer is overdue',()=>{
  const timer=new Wall(), clock=new BattleClock(timer), state={tick:27,done:false};
  clock.start(state,()=>state.tick++);
  timer.advance(35);
  clock.setSpeed(.5);
  timer.advance(45);
  clock.setSpeed(0);
  assert.equal(timer.pending,undefined);
  timer.advance(4000);
  assert.equal(clock.sample()?.time,27.8);
  clock.setSpeed(2);
  timer.advance(4004);
  assert.equal(state.tick,27);
  timer.advance(4005);
  assert.equal(state.tick,28);
  timer.ms+=140;
  clock.setSpeed(0);
  timer.advance(12000);
  assert.equal(state.tick,28);
  clock.setSpeed(1);
  timer.advance(12000);
  assert.equal(state.tick,33);
  clock.stop();
  timer.advance(60000);
  assert.equal(state.tick,33);
  assert.equal(clock.sample(),undefined);
});

test('network orders cap live progress even after a long render stall or clock correction',()=>{
  const timer=new Wall(), clock=new BattleClock(timer), state={tick:0,done:false};
  let frontier=3, offset=0;
  clock.start(state,()=>{state.done=++state.tick===41;},1,now=>Math.min(frontier,now/50-1+offset));
  timer.advance(500);
  assert.equal(state.tick,3);
  frontier=20;
  timer.advance(625);
  assert.equal(state.tick,11);
  assert.equal(clock.sample()?.time,11.5);
  offset=-4;
  timer.advance(700);
  assert.equal(clock.sample()?.time,11.5);
  frontier=40;
  timer.advance(3000);
  assert.equal(state.tick,40);
  frontier=60;
  timer.advance(4000);
  assert.equal(state.tick,41);
  assert.equal(timer.pending,undefined);
  assert.equal(clock.sample()?.time,42);
  assert.equal(clock.sample(),undefined);
});

test('hidden time suspends a local match while a network match must rejoin its frontier',ctx=>{
  const doc=Object.assign(new EventTarget(),{hidden:false});
  const globals=globalThis as {document?:unknown}, original=globals.document;
  globals.document=doc;
  ctx.after(()=>{if(original===undefined)delete globals.document;else globals.document=original;});
  const change=(hidden:boolean)=>{doc.hidden=hidden;doc.dispatchEvent(new Event('visibilitychange'));};
  const timer=new Wall(), local=new BattleClock(timer), state={tick:0,done:false};
  local.start(state,()=>state.tick++);
  timer.advance(128);
  change(true);
  assert.equal(timer.pending,undefined);
  timer.advance(60128);
  change(false);
  timer.advance(60149);
  assert.equal(state.tick,2);
  timer.advance(60150);
  assert.equal(state.tick,3);
  local.stop();
  change(true);
  const net=new BattleClock(timer);
  net.start(state,()=>state.tick++,1,now=>Math.min(80,3+(now-60150)/50));
  timer.advance(66200);
  assert.equal(state.tick,3);
  change(false);
  timer.advance(66201);
  assert.equal(state.tick,80);
  net.stop();
  change(true);
  change(false);
  assert.equal(timer.pending,undefined);
});

test('a speed switch between draws keeps the old rate for the pending interval only',()=>{
  const timer=new Wall(), clock=new BattleClock(timer), state={tick:0,done:false};
  clock.start(state,()=>state.tick++,4);
  timer.advance(200);
  clock.setSpeed(.25);
  const {liveTicks,rate}=clock.sample()!;
  assert.equal(state.tick,16);
  assert.equal(clock.sample()!.elapsed,0,'a repeated draw must not age a second time');
  assert.ok(liveTicks>=16);
  assert.equal(rate,5);
  assert.equal(clock.sample()!.liveTicks,2);
  clock.stop();
});

test('battle time drives motion and muzzle age across slow motion, pause and resume',()=>{
  const timer=new Wall(), clock=new BattleClock(timer), state={tick:0,done:false};
  const sample=(ms:number)=>{timer.advance(ms);return clock.sample()!;};
  clock.start(state,()=>state.tick++);
  assert.equal(sample(50).elapsed,.05);
  clock.setSpeed(.25);
  assert.equal(sample(250).elapsed,.05);
  timer.advance(350);
  clock.setSpeed(0);
  assert.equal(sample(850).elapsed,.025);
  assert.equal(sample(8850).elapsed,0);
  assert.equal(state.tick,2);
  clock.setSpeed(4);
  assert.equal(sample(8875).elapsed,.1);
  assert.equal(state.tick,4);
  clock.stop();
});

test('a new fight between draws cannot inherit fire or a casualty from a recycled id',async()=>{
  const {FieldView3D}=await import('../src/client/render3d/FieldView3D.ts');
  const {BattleQueue}=await import('../src/client/render3d/battleQueue.ts');
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    selectionMarks:{}, deployment:{group:{}}, rateWin:{}, releaseBoard(){},
    pending:new BattleQueue(),usePush:false,pendingBattle:undefined,
    clearBattle(){this.pending=new BattleQueue();this.usePush=false;this.pendingBattle=undefined;},
  });
  const a={},b={},c={};
  const shot:BattleEvent={t:'fire',unit:1,mount:0,moduleId:'cannon',angle:0,x:0,y:0};
  view.pushEvents([{t:'death',unit:1}],a);
  view.pushEvents([shot],b);
  view.reset(b);
  assert.deepEqual(view.pending.drain(()=>assert.fail()),[shot]);
  view.pushEvents([shot],b);
  view.reset(c);
  assert.deepEqual(view.pending.drain(()=>assert.fail()),[]);
});
