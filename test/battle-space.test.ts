import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import { STANDARD_FIELD, setField } from '../src/shared/grid.ts';
import { TICK_RATE } from '../src/shared/sim/types.ts';
import { TUG } from '../src/shared/tug.ts';

const car = { id: 'car', name: 'Car', chassis: 'scout', mobility: 'wheels', mounts: ['mg'] };

test('targeting at the edge of either field includes the last column and row', () => {
  try {
    for (const f of [STANDARD_FIELD, TUG.field]) {
      setField(f);
      for (const x of [.75, f.w - .75]) {
        const b = new Battle({ seed: 83, sides: [{ designs: [], units: [] }, { designs: [], units: [] }] });
        b.spawnBlock(0, 1, car, 1, [{ x, y: f.h - .75 }], 5);
        b.spawnBlock(1, 1, car, 1, [{ x, y: f.h - 5.75 }], 5);
        b.step();
        assert.deepEqual(b.units.map(u => u.mounts[0].target), [1, 0], [f.w, f.h, x].join('/'));
      }
    }
  } finally {
    setField(STANDARD_FIELD);
  }
});

test('a distant target returns when the last smoke cloud clears and can be replaced', () => {
  const guard = { id: 'guard', name: 'Guard', chassis: 'warden', mobility: 'treads', mounts: ['hmg', 'smoke'] };
  const b = new Battle({ seed: 2, sides: [{ designs: [], units: [] }, { designs: [], units: [] }] });
  const [shooter] = b.spawnBlock(0, 1, car, 1, [{ x: 95.1, y: 85 }], 15);
  const [target] = b.spawnBlock(1, 1, guard, 1, [{ x: 95.1, y: 75 }], 15);
  b.units[target].hp *= .59;
  const gun = b.units[shooter].mounts[0];
  let clears = 0;
  while (!clears && b.tick < TICK_RATE && !b.done) {
    b.step();
    for (const e of b.events) if (e.t === 'smoke') clears = b.tick + e.duration * TICK_RATE;
  }
  assert.ok(clears > 0);
  assert.equal(gun.target, target);
  while (b.tick < clears - 1 && !b.done) {
    b.step();
    assert.equal(gun.target, -1);
  }
  for (let i = 0; i < TICK_RATE; i++) b.step();
  assert.equal(gun.target, target);
  const replacement = b.replaceUnit(target, { ...guard, mounts: ['hmg', null] });
  for (let i = 0; i < TICK_RATE; i++) b.step();
  assert.equal(gun.target, replacement);
});
