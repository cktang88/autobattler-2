import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ejecta } from '../src/client/proto3d/ejecta.ts';

test('crater fragments fit one batch, with no inverted caps or black skirts', () => {
  for (const biome of ['plains', 'steppe', 'basin', 'bastion'] as const) {
    const {geometry, material} = ejecta(biome, 92, 96);
    const {position: p, color: c, normal: n} = geometry.attributes;
    const index = geometry.index!.array;
    assert.equal(geometry.groups.length, 0);
    assert.ok(index.length > 0 && index.length <= 50000 * 3, biome);
    assert.equal(material.flatShading, false);
    let up = Infinity, low = Infinity, high = 0, roots = 0, peaks = 0;
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i], b = index[i+1], d = index[i+2];
      // Twice the signed area in plan, unchanged by the terrain grade.
      const y = (p.getZ(b)-p.getZ(a))*(p.getX(d)-p.getX(a))
              - (p.getX(b)-p.getX(a))*(p.getZ(d)-p.getZ(a));
      up = Math.min(up, y);
    }
    assert.ok(up > 0, biome + ' folded face');
    for (let i = 0; i < p.count; i++) {
      assert.ok(n.getY(i) > 0, biome);
      if (p.getY(i) < 0) roots++;
      if (p.getY(i) > .01) peaks++;
      const tone = .213*c.getX(i) + .715*c.getY(i) + .072*c.getZ(i);
      low = Math.min(low, tone);
      high = Math.max(high, tone);
    }
    assert.ok(roots > 0 && peaks > 0, biome + ' missing buried or exposed edges');
    assert.ok(low > .14*high && low < .45*high, biome + ' rim contrast');
    geometry.dispose();
    material.dispose();
  }
});
