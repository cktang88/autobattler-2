import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { paintFormation } from '../src/client/proto3d/foundry/metal.ts';

test('small formation roofs keep their team paint when simplification retains only side normals', () => {
  const section = new THREE.BufferGeometry();
  // Horizontal triangle followed by a separate vertical plate. The last
  // point of the roof retains the bare-steel finish of its edge.
  section.setIndex([0,1,2,3,4,5]);
  section.setAttribute('position', new THREE.Float32BufferAttribute([
    0,1,0, 0,1,1, 1,1,0, 0,1,0, 0,0,0, 0,0,1,
  ], 3));
  section.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([-1,0,0]).flat(), 3));
  section.setAttribute('uv', new THREE.Float32BufferAttribute([
    .462,.425, .462,.425, .372,.745, .462,.425, .462,.425, .462,.425,
  ], 2));
  section.setAttribute('alloy', new THREE.Float32BufferAttribute(Array(18).fill(.12), 3));
  for (const team of [0, 1]) for (const tiny of [false, true]) for (const size of [1, 2, 3]) {
    const g = section.clone();
    paintFormation(g, team, tiny, size);
    const { alloy, normal } = g.attributes;
    assert.deepEqual(normal.array, section.attributes.normal.array);
    if (size === 3) assert.deepEqual(alloy.array, section.attributes.alloy.array);
    else {
      for (const i of [0,1]) assert.ok(team ? alloy.getX(i) > .2 : alloy.getZ(i) > .2);
      assert.deepEqual(alloy.array.slice(6), section.attributes.alloy.array.slice(6));
    }
  }
});
