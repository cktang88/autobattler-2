import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engagement } from '../scripts/3d/roster-drill.js';
import { TICK_RATE } from '../src/shared/sim/types.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';

test('Annihilator reports actual lock strength through saturation and resets on the next hull', () => {
  const { fight, tick, target } = engagement('titan', 0, 5);
  const battle = fight();
  const lead = battle.units[1];
  battle.spawnBlock(1, 3, target, 3, [{ x:lead.x-5, y:lead.y-6 }], 90);
  let start = -1, victim, saturated = false;
  const ids = new Set();
  while (!battle.done && battle.tick < tick + TICK_RATE * 16) {
    battle.step();
    for (const e of battle.events) {
      if (e.t !== 'beam' || e.moduleId !== 'annihilator') continue;
      assert.ok(e.target !== undefined);
      ids.add(e.target);
      if (e.target !== victim) { start = battle.tick; victim = e.target; }
      assert.equal(e.focus, Math.min(1, (battle.tick - start) / (2.5 * TICK_RATE)));
      if (e.focus === 1) saturated = true;
    }
    if (ids.size === 2) break;
  }
  assert.equal(ids.size, 2);
  assert.ok(saturated);
});

test('a queued beam follows the interpolated victim through crossing traffic', () => {
  const rig = { L:2, W:1 };
  const view = Object.assign(Object.create(FieldView3D.prototype), {
    bu: new Map([[1,{rig}], [2,{rig}]]), shotFrom: new Map(), alpha:.5,
    prevU: new Map([[2,{x:5,y:2}]]), curU: new Map([[2,{x:6,y:2}]]),
  });
  const byId = new Map([[1,{id:1,x:4,y:2}], [2,{id:2,x:6,y:2}]]);
  assert.deepEqual(view.shotEnd(0,2,4,2,byId,2), {x:5.5-.42,y:2,target:2});
  assert.deepEqual([...view.shotFrom.keys()], [2]);
  // Losing a victim between queued ticks must not hand the shot to the next vehicle.
  byId.delete(2);
  assert.deepEqual(view.shotEnd(0,2,4,2,byId,2), {x:4,y:2});
  assert.equal(view.shotEnd(0,2,4,2,byId).target, 1);
});
