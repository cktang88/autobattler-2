import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, InstancedBufferGeometry } from 'three';
import { ProjLayer } from '../src/client/render3d/fx3d.ts';

test('tracers and exhaust share a bounded batch and clear between volleys', () => {
  const layer = new ProjLayer();
  const ribbons = layer.group.children.filter(o => o instanceof Mesh && o.geometry instanceof InstancedBufferGeometry);
  assert.equal(ribbons.length, 1);
  const geo = (ribbons[0] as Mesh<InstancedBufferGeometry>).geometry;
  layer.begin(0);
  layer.streak(0, 0, 0, 1, 1, 1, 0.05, 1, 0.5, 0.1);
  layer.exhaust(3, 1, 2, 4, 1, 2, 0.08, 1, 0.9, 0.7);
  layer.end();
  assert.equal(geo.instanceCount, 2);
  const tips = geo.getAttribute('iB');
  assert.equal(tips.getW(0), 1);
  assert.equal(tips.getW(1), -1);
  assert.equal(tips.getX(1), 4);
  layer.begin(0.02);
  for (let i = 0; i < tips.count + 20; i++) layer.exhaust(i, 1, 0, i + 1, 1, 0, 0.08, 1, 1, 1);
  layer.end();
  assert.equal(geo.instanceCount, tips.count);
  layer.begin(0.04);
  layer.end();
  assert.equal(geo.instanceCount, 0);
});
