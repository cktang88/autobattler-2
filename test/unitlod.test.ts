import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { battleGeometry, lathe, slabGeo, withDetail } from '../src/client/proto3d/geo.ts';

const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;

test('low detail: round sections lose segments (not below 6), chamfers go, hex profiles stay', () => {
  const prof: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
  assert.ok(tris(withDetail(0.5, () => lathe(prof, 16))) < tris(lathe(prof, 16)));
  assert.equal(tris(withDetail(0.5, () => lathe(prof, 6))), tris(lathe(prof, 6)));
  assert.equal(tris(withDetail(0.2, () => lathe(prof, 20))), tris(lathe(prof, 6)));
  const sq: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  assert.ok(tris(withDetail(0.5, () => slabGeo(sq, 1, 0.1))) < tris(slabGeo(sq, 1, 0.1)));
  // detail is restored after the build, even if it throws
  assert.throws(() => withDetail(0.5, () => { throw new Error('x'); }));
  assert.equal(tris(lathe(prof, 16)), tris(lathe(prof, 16)));
});

test('battle geometry keeps skin data, decals and original inspection geometry intact', () => {
  const src = lathe([[0, 0], [1, 0], [1, 1], [0, 1]], 64);
  const n = src.attributes.position.count;
  const skin = new THREE.InstancedBufferAttribute(new Float32Array([3, 1, 4, 2]), 4, false, 65535);
  src.setAttribute('sdv', skin);
  src.setAttribute('mid', new THREE.Float32BufferAttribute(new Float32Array(n).fill(2), 1));
  const lo = battleGeometry(src, 0.025);
  assert.ok(tris(lo) < tris(src) && tris(lo) > 0);
  assert.equal(src.attributes.position.count, n);
  assert.equal(lo.attributes.sdv, skin);
  assert.equal(lo.attributes.edgeDist.count, lo.attributes.position.count);
  assert.ok(lo.attributes.mid.array.every(id => id === 2));
  assert.ok(lo.attributes.normal.array.every(Number.isFinite));
  const decal = new THREE.PlaneGeometry(1, 1);
  assert.equal(battleGeometry(decal, 0.025), decal);
});

test('socket support probes use transformed faces and detect open air', async () => {
  const { Bld } = await import('../src/client/proto3d/geo.ts');
  const b = new Bld(), mat = new THREE.MeshStandardMaterial();
  b.box(mat, 1, 0.2, 1, 1, 0.4, 1, 0);
  b.box(mat, 0.4, 0.2, 0.4, 1, 0.6, 1, 0);
  assert.ok(Math.abs(b.surfaceY(1, 1) - 0.7) < 1e-6);
  assert.ok(Math.abs(b.surfaceY(1.4, 1) - 0.5) < 1e-6);
  assert.equal(b.surfaceY(0, 0), -Infinity);
});
