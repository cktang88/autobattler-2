import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import { DT, TICK_RATE } from '../src/shared/sim/types.ts';
import { smartDeploy } from '../src/shared/smartdeploy.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';

function side(...groups:[string,number][]) {
  const specs=groups.map(([name,n])=>({d:STARTER_DESIGNS.find(d=>d.id==='starter-'+name)!,n}));
  return {designs:specs.map(({d})=>d),units:smartDeploy(specs)};
}

function wing(plane:string, enemy='bulwark', count=3) {
  return new Battle({seed:5,sides:[side([plane,1]),side([enemy,count])]});
}

function advance(b:Battle,tick:number) {
  while (!b.done && b.tick<tick) b.step();
  assert.equal(b.tick,tick);
}

test('the run is visible before a bay lock and querying it does not change the battle',()=>{
  const b=wing('nightfall'), control=wing('nightfall');
  advance(b,80);
  advance(control,80);
  assert.equal(b.bombRunStage(0,0),'idle');
  const run=b.incomingRun(0,2,0);
  assert.ok(run && run.eta>1);
  assert.deepEqual(b.incomingRun(0,run.eta,1),run);
  assert.equal(b.incomingRun(0,run.eta-DT,0),undefined);
  const release=b.tick+Math.round(run.eta*TICK_RATE);
  while (!b.done && b.tick<release+40) {
    b.incomingRun(0,2,0);
    b.incomingRun(0,2,1);
    b.step(); control.step();
    assert.deepEqual(b.events,control.events);
    if (b.tick===release) {
      const fire=b.events.find(e=>e.t==='fire' && e.unit===0);
      assert.ok(fire?.t==='fire');
      assert.equal(fire.target,run.target);
      assert.equal(fire.mount,run.mount);
      assert.ok(Math.hypot(fire.x-run.x,fire.y-run.y)<.05);
    }
  }
  assert.ok(b.tick>=release);
  assert.deepEqual(b.units,control.units);
  assert.deepEqual(b.projectiles,control.projectiles);
});

test('a wing can cross another target before the mark the bay is tracking',()=>{
  const b=new Battle({seed:5,sides:[
    side(['nightfall',3],['thunderbird',1]),
    side(['bulwark',3],['skyguard',2],['juggernaut',1]),
  ]});
  advance(b,110);
  const run=b.incomingRun(3,1,0);
  assert.ok(run && b.preaimTarget(3,run.mount)>=0);
  assert.notEqual(run.target,b.preaimTarget(3,run.mount));
  advance(b,b.tick+Math.round(run.eta*TICK_RATE));
  assert.ok(b.events.some(e=>e.t==='fire' && e.unit===3 && e.target===run.target && e.mount===run.mount));
});

test('the shared gate spaces a pair and the other wing, then the pass ends',()=>{
  const b=wing('thunderbird','juggernaut',1);
  advance(b,160);
  const u=b.units[0], t=b.units[1];
  const run=b.incomingRun(0,1,0);
  assert.equal(run?.target,t.id);
  u.cloaked=true;
  assert.deepEqual(b.incomingRun(0,1,0),run);
  assert.equal(b.incomingRun(0,1,1),undefined);
  u.cloaked=false;
  t.cloaked=true;
  assert.equal(b.incomingRun(0,1,1),undefined); // its own side sees it, the bomber cannot
  t.cloaked=false;
  b['ints'][t.id].smoked=true;
  assert.equal(b.incomingRun(0,1,0),undefined);
  b['ints'][t.id].smoked=false;
  u.disarm=1;
  assert.equal(b.incomingRun(0,1,0),undefined);
  u.disarm=0;
  for (const [tick,mount] of [[176,0],[180,0],[184,2]]) {
    advance(b,tick-1);
    const next=b.incomingRun(0,DT,0);
    assert.ok(next && next.mount===mount && next.eta===DT);
    b.step();
    const fire=b.events.find(e=>e.t==='fire' && e.unit===0);
    assert.ok(fire?.t==='fire');
    assert.deepEqual([fire.mount,fire.target,fire.x,fire.y],[mount,next.target,next.x,next.y]);
    assert.equal(b.incomingRun(0,3*DT,0),undefined);
  }
  assert.equal(b.incomingRun(0,2,0),undefined);
});

test('one live store remains on the shuttle when the last magazine is debited',()=>{
  const b=wing('kestrel');
  // Follow the second pass, whose entry depends on the bank and the
  // mark's acceleration. A missed run adds a whole extra circuit.
  while(!b.done && b.tick<300 && !b.units[0].mounts[0].reloading)b.step();
  assert.equal(b.units[0].mounts[0].reloading,true);
  advance(b,b.tick+3);
  assert.equal(b.bombRunStage(0,0),'ripple');
  assert.equal(b.incomingRun(0,DT,0)?.mount,0);
  b.step();
  assert.ok(b.events.some(e=>e.t==='fire' && e.unit===0 && e.moduleId==='bombs'));
  assert.equal(b.incomingRun(0,2,0),undefined);
});
