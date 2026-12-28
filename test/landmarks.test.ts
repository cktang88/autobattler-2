import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh } from 'three';
import { landmarks } from '../src/client/proto3d/landmarks.ts';
import { STANDARD_FIELD } from '../src/shared/grid.ts';

test('each horizon is one unshadowed batch below the 16 degree inspection sightline', () => {
  // Terrain is authored a quarter turn from simulation space.
  const w = STANDARD_FIELD.h, h = STANDARD_FIELD.w;
  const rise = Math.tan(16 * Math.PI / 180);
  for (const biome of ['plains', 'steppe', 'basin', 'bastion'] as const) {
    const group = landmarks(biome, w, h);
    assert.equal(group.children.length, 1);
    const mesh = group.children[0];
    assert.ok(mesh instanceof Mesh);
    assert.equal(mesh.castShadow, false);
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const setback = Math.max(Math.abs(p.getX(i)) - w / 2, Math.abs(p.getZ(i)) - h / 2);
      assert.ok(setback > 0 && p.getY(i) < setback * rise, biome);
    }
  }
});
