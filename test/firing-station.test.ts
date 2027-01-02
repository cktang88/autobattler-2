import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { rangeRig } from '../scripts/3d/arsenal.ts';

const fit = (name: string) => STARTER_DESIGNS.find(d => d.id === 'starter-' + name)!;

function fortress(y: number) {
  const b = new Battle({ seed:13, sides:[{designs:[],units:[]},{designs:[],units:[]}] });
  b.spawnBlock(0,1,rangeRig('citadel',['doomsday','massdriver']),1,[{x:48,y:46}]);
  b.spawnBlock(1,2,fit('buzzsaw'),1,[{x:48,y}],30);
  const target = b.units[1];
  target.hp = target.maxHp = 1e6;
  target.para = target.maxHp * 100;
  return b;
}

test('the capital battery opens room for its mass driver while turning out of a rear ambush',()=>{
  for (const hold of [true,false]) {
    const b=fortress(50.1), u=b.units[0], driver=b['ints'][0];
    if (hold) driver.stance='holdPos';
    let first=0;
    while (b.tick<400 && !first) {
      b.step();
      if (b.tick===40) {
        if (hold) assert.equal(u.y,46,'standing orders prohibit a withdrawal');
        else assert.ok(u.y<45,'use the stride before completing the turn');
      }
      for (const e of b.events) if (e.t==='fire' && e.unit===0) {
        assert.equal(e.moduleId,'massdriver');
        assert.ok(!driver.wpns[e.mount]!.masked);
        first=b.tick;
      }
    }
    if (hold) assert.equal(first,0,'no shot through the deck');
    else assert.ok(first>0,'clear the nose and fire');
  }
});

test('a kiting fortress settles on the clear bearing after rail knockback',()=>{
  const b=fortress(39),u=b.units[0];
  let fired=false, yaw=0, previous=0, reversals=0;
  while (b.tick<100) {
    const before=u.angle;
    b.step();
    if (b.events.some(e=>e.t==='fire' && e.unit===0)) fired=true;
    if(!fired)continue;
    const d=Math.atan2(Math.sin(u.angle-before),Math.cos(u.angle-before));
    if (Math.abs(d)>Math.PI/360) {
      if (previous*d<0)reversals++;
      previous=d;
      yaw+=Math.abs(d);
    }
  }
  assert.ok(fired && yaw>.06);
  assert.ok(reversals<=1,'inset must not probe past the intended heading');
});

for (const [me, foe, back, front] of [
  ['medic','ripper',5,7], ['riot','ripper',5,7], ['dynamo','ripper',5,7], ['ripper','buzzsaw',1.2,1.35],
] as const) {
  test(`${me} engages the clear contact ahead before turning for a nearer enemy behind`, () => {
    for (const delay of [0,10]) {
      const b = new Battle({ seed:5, sides:[{designs:[],units:[]},{designs:[],units:[]}] });
      b.spawnBlock(0,1,fit(me),1,[{x:48,y:50}],delay);
      b.spawnBlock(1,2,fit(foe),1,[{x:48,y:50+back}],10);
      b.spawnBlock(1,3,fit(foe),1,[{x:48,y:50-front}],10);
      let first: number | undefined;
      while (!b.done && b.tick<12 && first===undefined) {
        b.step();
        for (const e of b.events) if (e.t==='fire' && e.unit===0) first ??= e.target;
      }
      assert.equal(first,2,`opening shot with a ${delay}s movement delay`);
    }
  });
}

test('after a kill the next barrel covers the open sector during reload',()=>{
  for (const me of ['riot','dynamo']) {
    const b = new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(0,1,fit(me),1,[{x:48,y:50}],10);
    for (const y of [47,55,43]) b.spawnBlock(1,b.units.length+1,fit('ripper'),1,[{x:48,y}],10);
    b.units[1].hp=1;
    const victims=new Set<number>();
    while (!b.done && b.tick<60 && victims.size<2) {
      b.step();
      for (const e of b.events) if (e.t==='fire' && e.unit===0 && e.target!==undefined) victims.add(e.target);
    }
    assert.ok(!b.units[1].alive);
    assert.deepEqual([...victims],[1,3],me);
  }
});

// A stationary opposing hull at the edge of a traverse or elevation stop.
// Use the production mounts, trigger, clearance tables and transmission.
function encounter(me: string, other: string, range: number, degrees: number) {
  const b = new Battle({ seed: 13, sides: [{ designs: [], units: [] }, { designs: [], units: [] }] });
  const angle = -Math.PI / 2 + degrees * Math.PI / 180;
  b.spawnBlock(0, 1, fit(me), 1, [{ x: 48, y: 46 }]);
  b.spawnBlock(1, 2, fit(other), 1, [{ x: 48 + range * Math.cos(angle), y: 46 + range * Math.sin(angle) }]);
  const [u, t] = b.units;
  t.hp = t.maxHp = 1e6;
  t.para = t.maxHp * 100;
  const gun = b['ints'][u.id].wpns[0]!;
  let switches = 0, reversals = 0, toggles = 0, shots = 0, previous = 0;
  while (!b.done && b.tick < 100) {
    const heading = u.angle, moving = u.moving, masked = gun.masked;
    b.step();
    const turn = Math.atan2(Math.sin(u.angle - heading), Math.cos(u.angle - heading));
    if (b.tick > 20) {
      if (gun.masked !== masked) switches++;
      if (moving !== u.moving) toggles++;
      if (Math.abs(turn) > .01 && turn * previous < 0) reversals++;
    }
    if (Math.abs(turn) > .01) previous = turn;
    for (const e of b.events) {
      if (e.t !== 'fire' || e.unit !== u.id || e.mount !== 0) continue;
      assert.ok(!gun.masked, 'fired through an obstruction');
      shots++;
    }
  }
  return { switches, reversals, toggles, shots, distance: Math.hypot(u.x - t.x, u.y - t.y) };
}

for (const [me, other, range, bearing] of [
  ['matriarch', 'buzzsaw', 6, -90],
  ['matriarch', 'buzzsaw', 3, -180],
  ['hornet', 'hornet', 1.2, 30],
  ['medic', 'buzzsaw', 3, -90],
  ['mastiff', 'buzzsaw', 4, -90],
  ['juggernaut', 'buzzsaw', 9, -30],
] as const) {
  test(`${me} holds its firing lane against a contact at ${bearing} degrees`, () => {
    const result = encounter(me, other, range, bearing);
    assert.ok(result.distance > range + .06, 'moved out to a firing station');
    assert.ok(result.shots > 0, 'main gun never fired');
    assert.ok(result.switches <= 3, `${result.switches} changes in gun clearance`);
    assert.ok(result.reversals <= 2, `${result.reversals} hull reversals`);
    assert.ok(result.toggles <= 3, `${result.toggles} starts and stops`);
  });
}
