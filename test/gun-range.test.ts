import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODULES, MODULE_BY_ID } from '../src/shared/parts.ts';
import { METERS_PER_CELL } from '../src/shared/grid.ts';
import { chooseBehavior, profile } from '../src/shared/ai.ts';
import { AI_POOL } from '../src/shared/aipool.ts';
import { makeRng } from '../src/shared/rng.ts';

test('ranged weapons have at least 40 m base reach, preserving bomb runs and melee', () => {
  for (const w of MODULES) {
    if (w.kind !== 'weapon' || w.heal) continue;
    const meters = (w.range ?? 0) * METERS_PER_CELL;
    if (w.resupply || w.projectile === 'melee') assert.ok(meters < 10, w.id);
    else assert.ok(meters >= 40, w.id);
  }
  assert.deepEqual(['flamer', 'napalm', 'inferno'].map(id => MODULE_BY_ID.get(id)!.range! * METERS_PER_CELL), [40, 42.5, 45]);
});

test('heavy flame units advance from the front without artillery holds or delayed starts', () => {
  for (const id of ['pool-infernohulk', 'pool-pyrewall', 'pool-smokecrab']) {
    const p = profile(AI_POOL.find(d => d.id === id)!);
    assert.equal(p.role, 'frontline', id);
    for (let i = 0; i < 12; i++) {
      const orders = chooseBehavior(p, 0, 0, makeRng(i));
      assert.equal(orders.stance, 'advance');
      assert.equal(orders.delay, 0);
    }
  }
});
