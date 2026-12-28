import { CHASSIS } from '../src/shared/parts.ts';
import { coatCode } from '../src/client/proto3d/livery.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, InstancedBufferAttribute, Mesh, MeshStandardMaterial } from 'three';
import { applySkin } from '../src/client/proto3d/skins.ts';
import { LAYER } from '../src/client/proto3d/surface3d.ts';

test('one skin and hull stencil per mesh cover the entire batch, including separate turret and gear draws', () => {
  const root = new Group(), body = new Group(), gun = new Group(), material = new MeshStandardMaterial();
  root.add(body);
  body.add(gun);
  const add = (parent: Group) => {
    const mesh = new Mesh(new BoxGeometry(1, 1, 1, 12, 12, 12), material);
    parent.add(mesh);
    return mesh.geometry.attributes;
  };
  const hull = add(body), turret = add(gun), gear = add(root);
  applySkin(root, body, [{ obj: gun, mount: 0 }], material, {
    hull: 'titan', secondary: 'scout', turret: ['arty'], giant: true, size: 5, density: 0.5,
  }, 'test');
  for (const attr of [hull.sdv, hull.sdb, turret.sdv, gear.sdv]) {
    assert.ok(attr instanceof InstancedBufferAttribute);
    assert.equal(attr.count, 1);
    assert.ok(attr.meshPerAttribute >= 1024);
  }
  assert.deepEqual([...hull.sdv.array], [LAYER.titan, 0.5, LAYER.titan, 1]);
  assert.deepEqual([...turret.sdv.array], [LAYER.arty, 0.5, LAYER.titan, 33]);
  assert.deepEqual([...gear.sdv.array], [LAYER.titan, 0.5, LAYER.titan, 65]);
  assert.equal(turret.sdb, undefined);
  assert.equal(gear.sdb, undefined);
});

test('every chassis has its own enamel and recognition panel combination', () => {
  const codes = CHASSIS.map(c => coatCode(c.id));
  assert.ok(codes.every(n => n > 0 && n <= 64));
  assert.equal(new Set(codes).size, codes.length);
});
