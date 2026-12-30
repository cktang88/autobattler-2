import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import { DT } from '../src/shared/sim/types.ts';

function screen(gun: string) {
  const battle = new Battle({ seed: 9, sides: [{designs: [], units: []}, {designs: [], units: []}] });
  battle.spawnBlock(0, 1, {id: gun, name: gun, chassis: 'riot', mobility: 'treads', mounts: [gun, null]}, 1, [{x: 48, y: 52}]);
  const targets = [48, 47, 49, 50, 51].map(x => ({ x, y: 44 }));
  battle.spawnBlock(1, 2, {id: 'rush', name: 'Scout', chassis: 'scout', mobility: 'wheels', mounts: ['mg']}, 1, targets, 20);
  for (let i=0; i<80; i++) {
    battle.step();
    if (battle.events.some(e => e.t==='fire' && e.moduleId===gun)) return battle;
  }
  assert.fail(gun + ' failed to fire');
}

test('one Tesla discharge branches to four separate live targets, never hitting one twice', () => {
  const battle = screen('tesla');
  const bolt = battle.events.find(e => e.t==='chain');
  assert.ok(bolt);
  const struck = bolt.points.slice(1).map(p => p.target);
  assert.equal(struck.length, 4);
  assert.equal(new Set(struck).size, 4);
  for (const id of struck) {
    const target = battle.units[id!];
    assert.ok(target.side===1 && target.hp<target.maxHp && target.para>0);
  }
});

test('a concussion shell bursts on the near face, shoves light hulls radially and stops at the blast radius', () => {
  const battle = screen('concussion');
  const shots = battle['projs'];
  const p = shots.find(p => p.moduleId==='concussion');
  assert.ok(p);
  shots.splice(0, shots.length, p);
  const dx=p.vx/p.speed, dy=p.vy/p.speed, step=p.speed*DT;
  const [front, left, right, outer, safe] = battle.units.filter(u=>u.side===1);
  const internals = battle['ints'];
  const radius = internals[front.id].radius;
  // Put a small hull in the first half of the sweep. Impact should be
  // just past the start, even though the step ends behind the target.
  const offset = (step-radius)*.35;
  assert.ok(offset>0);
  const touches = [[front,radius,0], [left,0,-1.1], [right,0,1.1], [outer,0,2+radius-.05], [safe,0,-2-radius-.05]] as const;
  for (const [unit, along, across] of touches) {
    unit.x = p.x+dx*(offset+along)-dy*across;
    unit.y = p.y+dy*(offset+along)+dx*across;
  }
  const x=p.x+dx*offset, y=p.y+dy*offset;
  battle['rebuildHash']();
  battle.events.length=0;
  battle['updateProjectiles']();
  const impact = battle.events.find(e=>e.t==='explode');
  assert.ok(impact && impact.moduleId==='concussion' && impact.radius===2);
  assert.ok(Math.hypot(x-impact.x,y-impact.y) < .003);
  for (const [unit,along,across] of touches) {
    const {kbx,kby} = internals[unit.id];
    if (unit===safe) {
      assert.ok(unit.hp===unit.maxHp && !unit.slow && !kbx && !kby);
      continue;
    }
    assert.ok(unit.hp<unit.maxHp && unit.slow>0);
    assert.ok(kbx*(dx*along-dy*across) + kby*(dy*along+dx*across) > 0, 'pressure must travel outward');
  }
  assert.ok(outer.hp > left.hp && left.hp >= front.hp);
  assert.equal(p.dead,true);
});

test('a grenade salvo arcs over the front line and bursts across eight metres of radius', () => {
  const battle = screen('grenade');
  const round = battle['projs'].find(p => p.moduleId==='grenade');
  assert.ok(round && round.kind==='arc' && round.splash===1.6);
  for (let i=0; i<40; i++) {
    battle.step();
    const impact = battle.events.find(e=>e.t==='explode' && e.moduleId==='grenade');
    if (impact?.t==='explode') {
      assert.equal(impact.radius, 1.6);
      return;
    }
  }
  assert.fail('no grenade burst');
});

test('paired pressure guns deliver distinct waves while each barrel respects its own cooldown', () => {
  const b = new Battle({seed: 712, sides: [{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,{id:'riot',name:'Riot',chassis:'riot',mobility:'treads',mounts:['concussion','concussion']},1,[{x:48,y:52}]);
  b.spawnBlock(1,2,{id:'plate',name:'Wall',chassis:'bastion',mobility:'treads',mounts:[null,null,'plateM']},1,[{x:48,y:45}]);
  const times: number[] = [], mounts: number[] = [];
  for (let i=0;i<110;i++) {
    b.step();
    for (const e of b.events) if (e.t==='fire' && e.moduleId==='concussion') {
      mounts.push(e.mount);
      times.push(b.tick);
    }
  }
  assert.ok(times.length>=5, 'the pair should sustain both firing cycles');
  for (let i=1;i<times.length;i++) {
    assert.notEqual(mounts[i],mounts[i-1]);
    const gap = DT*(times[i]-times[i-1]);
    assert.ok(gap>.6 && gap<1.1, 'unexpected gap between pressure pulses '+gap);
    if (i>=2) assert.ok(DT*(times[i]-times[i-2])>=1.7-DT);
  }
});

test('the eight pellets separate along the flight path without changing their assigned shot or nominal range',()=>{
  for (const [gun,speed,spread] of [['flechette',30,.065],['shotgun',20,.11]] as const) {
    const battle=screen(gun);
    const shots=battle['projs'].filter(p=>p.moduleId===gun);
    assert.equal(shots.length,8);
    assert.equal(new Set(shots.map(p=>p.shot)).size,1);
    assert.equal(new Set(shots.map(p=>p.speed)).size,8);
    assert.ok(shots.some(p=>p.speed>speed) && shots.some(p=>p.speed<speed));
    for(const p of shots){
      assert.ok(Math.abs(p.speed/speed-1)<=spread);
      assert.ok(Math.abs(Math.hypot(p.vx,p.vy)-p.speed)<1e-6);
      assert.ok(p.maxDist>=8);
    }
  }
});
