import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, InstancedBufferGeometry, ShaderMaterial } from 'three';
import { Fx3D } from '../src/client/render3d/fx3d.ts';

test('rail salvo preserves the attack after a hitch, retires fading paths and releases its batch', () => {
  // Instantiate the real FX layer in Node with a canvas stub for the sprite atlas.
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const globals = globalThis as { document?: unknown };
  const saved = globals.document;
  globals.document ??= { createElement: () => ({ getContext: () => ctx }) };
  const fx = new Fx3D();
  let releases = 0;
  try {
    const mesh = fx.group.getObjectByName('rail-channels');
    assert.ok(mesh instanceof Mesh && mesh.geometry instanceof InstancedBufferGeometry && mesh.material instanceof ShaderMaterial);
    const geo = mesh.geometry;
    geo.addEventListener('dispose', () => releases++);
    mesh.material.addEventListener('dispose', () => releases++);
    const starts = geo.getAttribute('iA'), ends = geo.getAttribute('iB'), ages = geo.getAttribute('iAge');
    assert.equal(starts.count, 32);
    fx.railShot(0, 2, 1, 22, 1, 1, .6);
    for (let i = 1; i < starts.count; i++) fx.railShot(i, 2, 1, i + 14, 1, 1, .4);
    fx.update(1.5);
    assert.equal(geo.instanceCount, starts.count);
    assert.ok(ages.getX(0) > 0 && ages.getX(0) < .02);

    // A new mass driver replaces only one of the cooling rifle paths.
    fx.update(.3);
    fx.railShot(70, 2, 1, 95, 1, 1, 1.3, true);
    fx.update(.016);
    assert.equal(geo.instanceCount, starts.count);
    assert.equal(starts.getX(0), 0);
    assert.equal(starts.getX(1), 70);
    fx.update(.4);
    assert.equal(geo.instanceCount, 1);
    assert.equal(starts.getX(0), 70);
    assert.equal(ends.getX(0), 95);
    assert.ok(Math.abs(ages.getX(0) - .416) < .0001);
    fx.update(1);
    assert.equal(mesh.visible, false);

    fx.railShot(3, 1, 1, 22, 1, 1, .5);
    fx.clear();
    fx.update(.016);
    assert.equal(geo.instanceCount, 0);
  } finally {
    fx.dispose();
    if (saved === undefined) delete globals.document;
  }
  assert.equal(releases, 2);
});
