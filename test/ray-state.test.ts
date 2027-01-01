import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installation, rangeTarget } from '../scripts/3d/arsenal.ts';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { Battle } from '../src/shared/sim/battle.ts';

function range(id:string, level=1, contacts=1) {
  const battle=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  const def=MODULE_BY_ID.get(id)!;
  const gun=installation(id,id==='plasma'?'warlord':undefined);
  battle.spawnBlock(0,1,gun,level,[{x:48,y:52}]);
  for (let i=0;i<contacts;i++) {
    battle.spawnBlock(1,2+i,rangeTarget(false),3,[{x:48,y:contacts>1?44-i*4:47-def.range!}]);
  }
  const [unit,victim]=battle.units;
  const mount=unit.mounts[gun.mounts.indexOf(id)];
  const trigger=()=>{
    for (let i=0;i<100 && !battle.done;i++) {
      battle.step();
      const beam=battle.events.find(e=>e.t==='beam' && e.moduleId===id);
      if (beam) return beam;
    }
    assert.fail(id+' never fired');
  };
  return {battle,unit,victim,mount,trigger};
}

for (const id of ['annihilator','twinlaser','heatray','leech','slowbeam','entropy','plasma']) {
  test(id+' keeps the actual outgoing sample between damage ticks',()=>{
    const {battle,mount,victim,trigger}=range(id,3);
    const first=trigger(), start=battle.tick;
    let last=first, tick=start;
    const opened=mount.transmission;
    assert.ok(opened);
    for (let i=0;i<24;i++) {
      const pulse=battle.events.find(e=>e.t==='beam' && e.moduleId===id);
      if (pulse) { last=pulse; tick=battle.tick; }
      const ray=mount.transmission;
      assert.ok(ray);
      assert.equal(ray.start,start);
      assert.equal(ray.tick,tick);
      assert.equal(ray.target,victim.id);
      assert.equal(ray.beam,last);
      assert.ok(ray.beam.energy!>0);
      assert.equal(!!ray.rail,id==='plasma');
      if (!pulse && ray.beam.focus!==undefined) assert.ok(mount.focus!>ray.beam.focus);
      battle.step();
    }
    assert.ok(tick>start);
    assert.equal(opened.tick,start);
    assert.equal(opened.beam,first);
  });
}

test('a retained cut records the final shield point and the subsequent plate contact separately',()=>{
  const {battle,mount,victim,trigger}=range('annihilator');
  victim.shield=1;
  trigger();
  assert.equal(victim.shield,0);
  const shield=mount.transmission!;
  assert.equal(shield.beam.shieldHit,true);
  battle.step();
  assert.equal(mount.transmission,shield);
  trigger();
  assert.equal(mount.transmission!.start,shield.start);
  assert.equal(mount.transmission!.beam.shieldHit,undefined);
  assert.equal(shield.beam.shieldHit,true);
});

test('a held plasma column preserves crossings in order and releases a missed primary',()=>{
  const {battle,unit,mount,trigger}=range('plasma',1,2);
  trigger();
  const ray=mount.transmission!, rail=ray.rail!;
  assert.equal(rail.shot,battle.events.find(e=>e.t==='fire'));
  assert.equal(ray.beam.target,undefined);
  assert.equal(ray.target,rail.shot.target);
  assert.deepEqual(rail.hits,battle.events.filter(e=>e.t==='hit'));
  assert.deepEqual(rail.hits.map(e=>e.unit),[1,2]);
  assert.ok(rail.hits[0].energy!>rail.hits[1].energy!);
  // Force an off-axis pass that still crosses the back hull. A hit
  // somewhere along the ray is insufficient to hold the original lock.
  battle.units[ray.target].x+=20;
  const shot=rail.shot, mi=shot.mount;
  const w=battle['ints'][unit.id].wpns[mi]!;
  const start=battle.events.length;
  battle['rail'](unit,w,shot.angle,shot.energy!,0,1,shot.x,shot.y,null,1,mi,ray.target,0,shot);
  assert.deepEqual(battle.events.slice(start).filter(e=>e.t==='hit').map(e=>e.unit),[2]);
  assert.equal(mount.transmission,undefined);
});

test('slew, paralysis, disarm or a ready gun holding fire interrupt transmission',()=>{
  for (const mode of ['slew','stun','disarm','hold']) {
    const {battle,unit,mount,victim,trigger}=range('heatray');
    const read=()=>mount.transmission;
    trigger();
    const start=battle.tick;
    if (mode==='slew') mount.angle+=Math.PI;
    if (mode==='stun') unit.para=unit.maxHp*1.1;
    if (mode==='disarm') battle['ints'][unit.id].disarmDmg=unit.maxHp*1.1;
    if (mode==='hold') {
      battle['incoming'][victim.id]=victim.maxHp*5;
      mount.cooldown=.01;
    }
    battle.step();
    assert.equal(mount.target,victim.id,mode);
    assert.equal(read(),undefined,mode);
    battle['incoming'][victim.id]=0;
    trigger();
    assert.ok(read()!.start>start,mode);
  }
});

test('replacement and destruction remove the old ray immediately',()=>{
  const {battle,mount,victim,trigger}=range('heatray');
  trigger();
  const next=battle.replaceUnit(victim.id,victim.design);
  const read=()=>mount.transmission;
  assert.equal(read(),undefined);
  trigger();
  assert.equal(read()!.target,next);
  assert.equal(read()!.start,battle.tick);
  battle.units[next].hp=1;
  trigger();
  assert.equal(battle.units[next].alive,false);
  assert.equal(read(),undefined);
});

test('pulses, split beams and rail slugs leave no resumable path',()=>{
  for (const id of ['laser','prism','voidlance','disarm','gravity','lightrail','railgun','massdriver']) {
    const {mount,trigger}=range(id);
    trigger();
    assert.equal(mount.transmission,undefined,id);
  }
});
