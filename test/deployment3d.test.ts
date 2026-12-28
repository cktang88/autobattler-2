import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Deployment } from '../src/client/render3d/deployment.ts';
import { FIELD_H, DEPLOY_D } from '../src/shared/grid.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';

for (const side of [0, 1] as const) {
  test('deployment tracks world cells, distinguishes blocked drops from inspection for side ' + side, () => {
    const preview = new Deployment(side);
    const [zone, marker] = preview.group.children as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[];
    const row = side ? 2 : FIELD_H - 5;
    const hover = { col: 10, row, size: 6, w: 6, h: 3, valid: true };
    const unit = { side, x: 12, y: row + 1, design: STARTER_DESIGNS[0], level: 1, ghost: true };
    const u = marker.material.uniforms;
    preview.update([unit], { showZone: true, hover }, 1, 20);
    assert.equal(zone.position.z, side ? DEPLOY_D/2 : FIELD_H - DEPLOY_D/2);
    assert.deepEqual(u.center.value.toArray(), [13, row + 1.5]);
    assert.deepEqual(u.halfSpan.value.toArray(), [3, 1.5]);
    assert.equal(u.direction.value, side ? 1 : -1);
    assert.equal(u.mode.value, 1);
    hover.valid = false;
    preview.update([unit], { hover }, 2, 60);
    assert.equal(u.mode.value, 2);
    assert.equal(zone.visible, false);
    preview.update([{ ...unit, ghost: false }], { hover }, 3, 60);
    assert.equal(u.mode.value, 0);
    preview.update([], {}, 4, 60);
    assert.equal(marker.visible, false);
  });
}
