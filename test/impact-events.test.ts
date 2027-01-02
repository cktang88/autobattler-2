import assert from 'node:assert/strict';
import { test } from 'node:test';
import { frameDrive, frameErrors } from '../src/shared/frames.ts';
import { CHASSIS_BY_ID } from '../src/shared/parts.ts';
import { Battle } from '../src/shared/sim/battle.ts';

function setup() {
  const b = new Battle({seed:13, sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  function add(side: 0|1, chassis: string, slots: (string|null)[], x: number, y: number, n=1, gap=1) {
    const design = {id:chassis, name:chassis, chassis, mobility:frameDrive(chassis),
      mounts:CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>slots[i]??null)};
    assert.deepEqual(frameErrors(design), []);
    const positions=Array.from({length:n},(_,i)=>({x:x+(i-(n-1)/2)*gap,y}));
    return b.units[b.spawnBlock(side,b.units.length+1,design,1,positions)[0]];
  }
  return {b,add};
}

test('a light vehicle shield matches a round to its blast like a Titan shield',()=>{
  const {b,add}=setup();
  const gun=add(0,'mastiff',['cannon'],49,55);
  const t=add(1,'crab',[null,'shieldH'],49,40);
  assert.ok(t.stats.size<4);
  for(let i=0;i<90;i++) {
    b.step();
    const hit=b.events.find(e=>e.t==='hit' && e.unit===t.id);
    if(!hit || hit.t!=='hit')continue;
    const burst=b.events.find(e=>e.t==='explode');
    assert.ok(burst && hit.shieldHit && hit.round);
    assert.equal(hit.round.src,gun.id);
    assert.equal(burst.round,hit.round.id);
    assert.equal(burst.shieldHit,true);
    assert.equal(burst.unit,t.id);
    return;
  }
  assert.fail('missing shield strike');
});

test('the beam that drains the last shield point still ends on the field',()=>{
  const {b,add}=setup();
  add(0,'aegis',['slowbeam'],49,52);
  const t=add(1,'titan',[null,null,null,'shieldH'],49,40);
  for (let i=0;i<40;i++) {
    t.shield=1;
    b.step();
    const beam=b.events.find(e=>e.t==='beam');
    if (!beam) continue;
    assert.equal(t.shield,0);
    assert.equal(beam.shieldHit,true);
    assert.equal(t.slow,0);
    return;
  }
  assert.fail('no beam');
});

test('an allied field catches an attack while the repair beam still reaches the hull',()=>{
  const {b,add}=setup();
  add(0,'aegis',['slowbeam'],49,52);
  const t=add(1,'titan',[null,null,null,'reactive'],49,40);
  add(1,'aegis',[null,'repair'],53,34);
  t.hp-=200;
  for (let i=0;i<20;i++) {
    b.step();
    const beams=b.events.filter(e=>e.t==='beam').filter(e=>e.target===t.id);
    if (beams.length!==2) continue;
    assert.ok(t.shield===0 && t.auraShield>0);
    assert.deepEqual(beams.map(e=>[e.moduleId,e.shieldHit]),[['slowbeam',true],['repair',undefined]]);
    return;
  }
  assert.fail('no simultaneous attack and repair');
});

for (const kind of ['prism','tesla']) test(kind+' records interception independently on the second target',()=>{
  const {b,add}=setup();
  add(0,kind==='prism'?'saucer':'warden',[kind],49,51);
  const open=add(1,'scout',['mg'],49,42);
  const covered=add(1,'crab',[null,'shieldH'],50.5,40);
  for (let i=0;i<40;i++) {
    covered.shield=1;
    b.step();
    const chain=b.events.find(e=>e.t==='chain');
    const rays=chain ? chain.points.slice(1) : b.events.filter(e=>e.t==='beam');
    if (rays.length<2) continue;
    assert.equal(chain!==undefined,kind==='tesla');
    assert.equal(chain?.points[0].shieldHit,undefined);
    assert.deepEqual(rays.map(p=>[p.target,p.shieldHit]),[[open.id,undefined],[covered.id,true]]);
    assert.equal(covered.shield,0);
    return;
  }
  assert.fail('no second contact');
});

test('two cannon bursts on one Titan identify their own direct projectile and only the first hits the field',()=>{
  const {b,add}=setup();
  // Give both crews a loaded breech in range. A staggered start would
  // let the test replenish the shield between impacts.
  add(0,'mastiff',['cannon'],49,51,2,10);
  for(const u of b.units)u.mounts[0].cooldown=0;
  const t=add(1,'titan',[null,null,null,'shieldH'],49,40);
  for (let i=0;i<60;i++) {
    t.shield=1;
    b.step();
    const bursts=b.events.filter(e=>e.t==='explode');
    if (bursts.length!==2) continue;
    const hits=b.events.filter(e=>e.t==='hit');
    assert.equal(new Set(bursts.map(e=>e.round)).size,2);
    assert.deepEqual(bursts.map(e=>e.shieldHit),[true,undefined]);
    for (const burst of bursts) {
      assert.equal(burst.unit,t.id);
      assert.ok(burst.round!==undefined);
      const hit=hits.find(h=>h.unit===t.id && h.round?.id===burst.round);
      assert.equal(hit?.shieldHit,!!burst.shieldHit);
    }
    return;
  }
  assert.fail('no twin burst');
});

test('the pressure wave around a direct hit does not confer the projectile on a neighbour',()=>{
  const {b,add}=setup();
  add(0,'riot',['concussion','concussion'],49,52);
  add(1,'scout',['mg'],49,46,3,1.05);
  for (let i=0;i<100;i++) {
    b.step();
    const hits=b.events.filter(e=>e.t==='hit').filter(e=>e.moduleId==='concussion');
    if (hits.length<2) continue;
    assert.equal(hits.filter(h=>!h.indirect).length,1);
    for (const h of hits.filter(h=>h.indirect)) {
      assert.ok(h.damage>0);
      assert.equal(h.round,undefined);
      assert.equal(h.splashRound,undefined);
    }
    return;
  }
  assert.fail('missing splash neighbour');
});

test('artillery landing on a Titan has no direct victim or projectile claim',()=>{
  const {b,add}=setup();
  add(0,'longarm',['howitzer'],49,62);
  add(1,'titan',[null,null,null,'reactive'],49,40);
  for (let i=0;i<200;i++) {
    b.step();
    const burst=b.events.find(e=>e.t==='explode');
    if (!burst) continue;
    assert.equal(burst.unit,undefined);
    assert.equal(burst.round,undefined);
    assert.equal(burst.shieldHit,undefined);
    const hit=b.events.find(e=>e.t==='hit');
    assert.ok(hit && hit.damage>0 && !hit.round && !hit.burnTick);
    assert.ok(burst.splashRound!==undefined);
    assert.equal(hit.splashRound,burst.splashRound);
    assert.equal(hit.indirect,undefined);
    return;
  }
  assert.fail('no artillery impact');
});

test('fallout shares no incoming round with the missile, even on the first pulse',()=>{
  const {b,add}=setup();
  add(0,'arachne',['tactnuke'],49,65);
  const t=add(1,'titan',[null,null,null,'reactive'],49,40);
  let pulses=0;
  for (let i=0;i<220;i++) {
    b.step();
    const hits=b.events.filter(e=>e.t==='hit').filter(e=>e.unit===t.id);
    if (!hits.length) continue;
    const burst=b.events.find(e=>e.t==='explode');
    if (!pulses) {
      assert.ok(burst && burst.round!==undefined && burst.unit===t.id);
      assert.equal(hits[0].round?.id,burst.round);
      assert.equal(hits[0].burnTick,undefined);
    } else assert.equal(burst,undefined);
    const pulse=hits.at(-1)!;
    assert.ok(pulse.burnTick && !pulse.round && pulse.damage>0);
    assert.equal(t.burning,0);
    assert.equal(t.burnSpots,undefined);
    if (++pulses===3) return;
  }
  assert.fail('missing fallout');
});
