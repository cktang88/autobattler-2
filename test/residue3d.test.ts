import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Texture, Vector3 } from 'three';
import { BattleResidue } from '../src/client/render3d/battleResidue.ts';

test('plumes and scars recycle only the oldest spawn and advance without streaming vertices', () => {
  for (const scar of [true, false]) {
    const batch = new BattleResidue(scar, new Texture(), new Vector3(0, 1, 0), 2);
    const { geometry, material } = batch.mesh;
    for (const t of [1, 2, 3]) batch.add(0, 0, 0, t, 1, 1, 0, 4);
    assert.equal(geometry.instanceCount, 2);
    const a = geometry.attributes.origin;
    assert.equal(a.getW(0), 3);
    assert.equal(a.getW(1), 2);
    const version = 'version' in a ? a.version : -1;
    batch.update(3.5, 8);
    assert.equal(material.uniforms.clockS.value, 3.5);
    assert.equal(material.uniforms.longevity.value, 8);
    assert.ok('version' in a && a.version === version);
    batch.clear();
    assert.equal(geometry.instanceCount, 0);
    batch.add(1, 1, 1, 5, 1, 1, 0, 4);
    assert.equal(geometry.instanceCount, 1);
    assert.equal(a.getW(0), 5);
    batch.dispose();
  }
});
