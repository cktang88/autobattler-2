import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PlaneGeometry, BoxGeometry } from 'three';
import { armorEdges } from '../src/client/proto3d/edges.ts';

test('wear follows plate boundaries and hard folds, never the diagonal of a small quad', () => {
  for (const g of [new PlaneGeometry(0.2, 0.1), new BoxGeometry(0.2, 0.1, 0.15)]) {
    const part = g.toNonIndexed();
    armorEdges(part, true);
    const d = part.attributes.edgeDist;
    for (let i = 0; i < d.count; i += 3) {
      const fields = [0, 1, 2].map(k => [0, 1, 2].map(j => d.getComponent(i + j, k)));
      assert.equal(fields.filter(f => f.every(x => x === 1)).length, 1);
      assert.equal(fields.filter(f => f.filter(x => x === 0).length === 2).length, 2);
    }
    armorEdges(part, false);
    assert.ok(part.attributes.edgeDist.array.every(x => x === 65535));
  }
});
