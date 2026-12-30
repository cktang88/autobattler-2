import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import type { Design } from '../src/shared/types.ts';
import { TICK_RATE } from '../src/shared/sim/types.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';

test('Annihilator reports actual lock strength through saturation and resets on the next hull', () => {
  const battle = new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  const tank:Design = {id:'tank',name:'Tank',chassis:'titan',mobility:'megatracks',
    mounts:['annihilator','siegeplasma','cannon',null,null]};
  const target:Design = {id:'target',name:'Target',chassis:'goliath',mobility:'megatracks',
    mounts:[null,null,null,'sensor']};
  battle.spawnBlock(0, 1, tank, 1, [{x:48,y:60}]);
  battle.spawnBlock(1, 2, target, 3, [{x:50,y:32}], 90);
  battle.spawnBlock(1, 3, target, 3, [{x:45,y:26}], 90);
  let start = -1, victim, saturated = false;
  const ids = new Set();
  while (!battle.done && battle.tick < TICK_RATE * 30) {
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
