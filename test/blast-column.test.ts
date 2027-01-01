import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { Fx3D } from '../src/client/render3d/fx3d.ts';

function withEffects(check: (fx: Fx3D) => void) {
  const globals = globalThis as { document?: unknown };
  const saved = globals.document, random = Math.random;
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  globals.document ??= { createElement: () => ({ getContext: () => ctx }) };
  let seed = 5;
  const fx = new Fx3D();
  try {
    Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    check(fx);
  } finally {
    Math.random = random;
    fx.dispose();
    if (saved === undefined) delete globals.document; else globals.document = saved;
  }
}

test('fire overlaps its rolling column at artillery range without synchronizing equal-size charges', () => withEffects(fx => {
  const { fire } = fx.emitters;
  const { iPos, iSR, iTex } = fire.mesh.geometry.attributes;
  const ages = new Set<number>();
  for (const hz of [20, 60]) for (let shot = 0; shot < 12; shot++) {
    fx.clear();
    fx.explosion(2, 5, 2.25);
    for (let frame = 1; frame <= .5 * hz; frame++) {
      fire.update(1/hz);
      assert.ok(fire.n >= 2 && fire.n <= 8);
      const base = new Vector3().fromBufferAttribute(iPos, 0);
      const head = new Vector3().fromBufferAttribute(iPos, 1);
      const extent = .5 * (iSR.getX(0) + iSR.getX(1));
      assert.ok(base.distanceTo(head) < extent, 'hot head detached from pressure column');
      if (frame === hz/2) ages.add(Math.floor((iTex.getX(1) % 1) * 64));
    }
  }
  assert.ok(ages.size > 5, 'simultaneous blasts repeat the same flipbook frame');
}));

test('cooling armour strips retain their profiles through pool compaction and upload only live fragments', () => withEffects(fx => {
  const { debris } = fx.emitters;
  const { mesh } = debris, matrix = new Matrix4();
  const profile = (i: number) => {
    mesh.getMatrixAt(i, matrix);
    return new Vector3().setFromMatrixScale(matrix);
  };
  for (let i = 0; i < 24; i++) debris.add(i, 1, 0, 0, 1, 0, 1, .5, i % 2, true);
  debris.update(0);
  const sizes = Array.from({ length: mesh.count }, (_, i) => profile(i));
  assert.ok(sizes.every(s => s.y < .4*s.x && s.z < s.x));
  assert.ok(Math.max(...sizes.map(s => s.z)) > 2 * Math.min(...sizes.map(s => s.z)));
  for (let frame = 0; frame < 120; frame++) debris.update(1/60);
  assert.ok(mesh.count > 0 && mesh.count < sizes.length);
  assert.deepEqual(mesh.instanceMatrix.updateRanges, [{ start: 0, count: mesh.count * 16 }]);
  for (let i = 0; i < mesh.count; i++) {
    const current = profile(i).normalize(), original = sizes[matrix.elements[12]];
    assert.ok(current.distanceTo(original.normalize()) < 1e-5);
    assert.equal(mesh.geometry.attributes.iHeat.getX(i), 0);
  }
  debris.update(2);
  assert.equal(mesh.count, 0);
}));
