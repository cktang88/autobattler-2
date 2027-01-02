import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';

const fit = (name: string) => STARTER_DESIGNS.find(d => d.id === 'starter-' + name)!;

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
