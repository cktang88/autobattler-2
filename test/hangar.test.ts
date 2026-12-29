import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Hangar } from '../src/client/render3d/hangar.ts';

test('fixed-scale crew and tools stand on the deck across aircraft, scouts and Titans', () => {
  const hangar = new Hangar();
  const equipment = hangar.root.children.filter(o => o instanceof T.Mesh);
  const props = equipment.slice(0, 6);
  const lift = equipment[6];
  const height = (o: T.Object3D) => new T.Box3().setFromObject(o).getSize(new T.Vector3()).y * 5;
  const initial = props.map(p => p.geometry);
  let heights: number[] | undefined;
  for (const [radius, raised] of [[.78, .34], [7.4, 0], [.78, 0]]) {
    hangar.fit(radius, raised);
    hangar.root.updateMatrixWorld(true);
    const dimensions = props.map(height);
    heights ??= dimensions;
    assert.deepEqual(dimensions, heights);
    for (const h of dimensions.slice(0, 3)) assert.ok(Math.abs(h - 1.8) < 1e-5);
    props.forEach((p, i) => {
      assert.equal(p.geometry, initial[i]);
      assert.ok(Math.abs(new T.Box3().setFromObject(p).min.y * 5) < .02);
    });
    assert.equal(lift.visible, raised > 0);
    assert.ok(Math.abs(height(lift) - raised * 5) < 1e-5);
  }
});

test('walls cut away on orbit and the entire hangar clears for range inspection', () => {
  const hangar = new Hangar(), camera = new T.PerspectiveCamera();
  hangar.fit(7.4, 0);
  const walls = hangar.root.children.filter(o => o instanceof T.Group);
  for (let i = 0; i < 4; i++) {
    camera.position.set(0, 4, -100).applyAxisAngle(new T.Vector3(0, 1, 0), i * Math.PI / 2);
    hangar.root.localToWorld(camera.position);
    hangar.update(camera, false);
    assert.equal(hangar.root.visible, true);
    assert.equal(walls[i].visible, false);
    assert.equal(walls[(i+2)%4].visible, true);
    hangar.update(camera, true);
    assert.equal(hangar.root.visible, false);
  }
});
