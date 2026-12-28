import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BlastExposure, particleStep } from '../src/client/render3d/combatTiming.ts';

test('a muzzle flash survives the first slow frame and expires on the next', () => {
  const life = 0.045;
  const first = particleStep(-1, life, 0.05);
  assert.ok(first >= life * 0.06 && first < life);
  assert.ok(first + particleStep(first, life, 0.05) >= life);
  assert.equal(particleStep(-1, life, 0.002), 0.002);
});

test('a sustained barrage only limits nearby glare and recovers with elapsed time', () => {
  const heat = new BlastExposure();
  for (let i = 0; i < 200; i++) heat.add(10, 10, 1);
  assert.equal(heat.at(11, 11), 4);
  assert.equal(heat.at(70, 10), 0);
  heat.decay(0.18);
  assert.equal(heat.at(10, 10), 2);
  heat.decay(0.09);
  heat.decay(0.09);
  assert.ok(Math.abs(heat.at(10, 10) - 1) < 1e-6);
  heat.clear();
  assert.equal(heat.at(10, 10), 0);
});

test('the deep end of a tug-of-war field has distinct exposure cells', () => {
  const heat = new BlastExposure();
  heat.add(20, 115, 1);
  assert.equal(heat.at(20, 96), 0);
  assert.equal(heat.at(20, 115), 1);
});
