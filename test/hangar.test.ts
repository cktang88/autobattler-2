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

test('the hall faces the orbit camera and clears for range inspection', () => {
  const hangar = new Hangar();
  hangar.fit(7.4, 0);
  for (const yaw of [0, .96, 2.4, 4.72]) {
    hangar.update(yaw, false);
    const center = hangar.root.localToWorld(new T.Vector3(0, 0, -1));
    assert.ok(center.normalize().distanceTo(new T.Vector3(Math.sin(yaw), 0, -Math.cos(yaw))) < 1e-6);
    assert.equal(hangar.root.visible, true);
    hangar.update(yaw, true);
    assert.equal(hangar.root.visible, false);
  }
});

test('the full aircraft bay fits its geometry budget, independent of frame size', () => {
  const hangar = new Hangar();
  for(const radius of [.78, 7.4]){
    hangar.fit(radius, .36);
    let calls = 0, triangles = 0, bytes = 0;
    hangar.root.traverseVisible(o => {
      if(!(o instanceof T.Mesh)) return;
      const geometry: T.BufferGeometry = o.geometry;
      calls++;
      triangles += (geometry.index?.count ?? geometry.attributes.position.count) / 3 * (o instanceof T.InstancedMesh ? o.count : 1);
      bytes += geometry.index?.array.byteLength ?? 0;
      for(const attribute of Object.values(geometry.attributes)) bytes += attribute.array.byteLength;
    });
    assert.ok(calls <= 11 && triangles < 30000 && bytes < 1600000, JSON.stringify({ calls, triangles, bytes }));
  }
});
