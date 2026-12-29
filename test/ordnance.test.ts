import test from 'node:test';
import assert from 'node:assert/strict';
import { MODULES, MODULE_BY_ID } from '../src/shared/parts.ts';
import { ordnanceScale } from '../src/client/render3d/ordnance.ts';

test('all weapon styles have bounded, positive per-discharge responses', () => {
  for (const m of MODULES) if (m.kind === 'weapon') {
    for (const [key,value] of Object.entries(ordnanceScale(m))) {
      assert.ok(value > 0 && value <= 2.7, m.id+' '+key);
    }
  }
});

test('a rifle, tank cannon, siege gun and strategic artillery read at different scales', () => {
  const styles = ['mg','cannon','siege240','doomsday'].map(id => ordnanceScale(MODULE_BY_ID.get(id)!));
  for (const [i,smaller] of styles.slice(0,-1).entries()) {
    const larger = styles[i+1];
    for (const key of ['flash','plume','trace','impulse','blast'] as const) {
      assert.ok(larger.size * larger[key] > smaller.size * smaller[key], key+' at '+i);
    }
  }
});

test('rate of fire restrains sustained smoke and kick while price alone leaves effects unchanged', () => {
  const gun = MODULE_BY_ID.get('cannon')!;
  const normal = ordnanceScale(gun), rapid = ordnanceScale({...gun,cooldown:.06});
  assert.ok(rapid.plume < normal.plume && rapid.impulse < normal.impulse);
  assert.equal(rapid.blast, normal.blast);
  assert.deepEqual(ordnanceScale({...gun,cost:gun.cost*4}),normal);
});
