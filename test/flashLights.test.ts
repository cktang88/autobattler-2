import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { FlashLights } from '../src/client/render3d/flashLights.ts';

test('flash pool merges bursts, prioritizes nearby blasts and clears smoke illumination', () => {
  const fx = new FlashLights(), eye = new Vector3(0, 4, 0);
  for (let j = 0; j < 200; j++) fx.pulse(eye, 1, 0, 0, 2, 0.2, 0xff0000, 1);
  assert.equal(fx.lights.filter(l => l.intensity > 0).length, 1);
  fx.pulse(eye, 100, 0, 0, 2, 0.2, 0xffffff, 1);
  fx.pulse(eye, 3, 0, 0, 4, 0.2, 0x0000ff, 1);
  assert.deepEqual(fx.positions.map(p => p.x), [1, 3]);
  const peak = fx.lights[0].intensity;
  fx.update(0.1);
  assert.equal(fx.radiance[0].x, peak / 4);
  fx.update(0.2);
  assert.ok(fx.lights.every(l => !l.intensity));
  fx.pulse(eye, 2, 0, 0, 3, 1, 0xffffff, 1);
  fx.clear();
  assert.ok(fx.radiance.every(v => v.lengthSq() === 0));
});
