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

test('small-unit camera detail follows the projected hull and does not flap near its threshold', async () => {
  const { FieldView3D } = await import('../src/client/render3d/FieldView3D.ts');
  const view = Object.assign(Object.create(FieldView3D.prototype), {
    camera: new THREE.PerspectiveCamera(), v3: new THREE.Vector3(), cssH: 720, level: 0,
  });
  const rig = {
    S: 1, L: .7, W: .65, height: .42, inFormation: false, inDetail: false,
    tpl: { design: {chassis: 'scout'}, unit: {root: {name: 'foundry'}} },
  };
  const { FOV } = await import('../src/client/render3d/view3d.ts');
  const focal = view.cssH / (2 * Math.tan(FOV * Math.PI / 360));
  const rank = (span: number) => view.farRank(rig, 0, 0, -focal*rig.L/span);
  assert.equal(rank(17), 'formation');
  assert.equal(rank(32), true);
  assert.equal(rank(59), true);
  assert.equal(rank(66), undefined);
  assert.equal(rank(59), undefined);
  assert.equal(rank(54), true);
  rig.tpl.design.chassis = 'longarm';
  rig.S = 2;
  rig.L = 2.34;
  assert.equal(rank(104), undefined);
});

test('deployment preserves hero details on a near titan and scouts under inspection', async () => {
  const { FieldView3D } = await import('../src/client/render3d/FieldView3D.ts');
  const { FOV } = await import('../src/client/render3d/view3d.ts');
  const view = Object.assign(Object.create(FieldView3D.prototype), {
    camera: new THREE.PerspectiveCamera(), v3: new THREE.Vector3(), cssH: 720, level: 0, cam: { k: 14 },
  });
  const rig = {
    S: 5, L: 10, W: 7, height: 8, inFormation: false,
    tpl: { design: {chassis: 'titan'}, unit: {root: {name: 'foundry'}} },
  };
  const focal = view.cssH / (2 * Math.tan(FOV * Math.PI / 360));
  const rank = (px: number) => view.farRank(rig, 0, 0, -focal/px, true);
  assert.equal(rank(14), false);
  assert.equal(rank(7), true);
  Object.assign(rig,{S:1,L:.85,W:.78,height:.54});
  assert.equal(rank(14), 'formation');
  assert.equal(rank(48), false);
  view.level = 2;
  assert.equal(rank(48), true);
});

test('low quality keeps the first formation together through pinch zoom and promotes near members', async () => {
  const { FieldView3D } = await import('../src/client/render3d/FieldView3D.ts');
  const { FOV } = await import('../src/client/render3d/view3d.ts');
  const view = Object.assign(Object.create(FieldView3D.prototype), {
    camera: new THREE.PerspectiveCamera(), v3: new THREE.Vector3(), cssH: 720, level: 0,
    quality: 3, cam: { k: 12.4, minK: 7 },
  });
  const rig = {
    S: 1, L: .7, W: .65, height: .42, inFormation: false, inMiniature: false,
    tpl: { design: {chassis: 'scout'}, unit: {root: {name: 'foundry'}} },
  };
  const focal = view.cssH / (2 * Math.tan(FOV * Math.PI / 360));
  const rank = (span: number) => view.farRank(rig, 0, 0, -focal*rig.L/span);
  assert.equal(rank(10), 'miniature');
  view.cam.k = 12.9;
  assert.equal(rank(13.1), 'miniature');
  assert.equal(rank(14.1), 'formation');
  view.cam.k = 12.4;
  assert.equal(rank(13.1), 'formation');
  assert.equal(rank(10), 'miniature');
  view.cam.k = 16;
  assert.equal(rank(10), 'formation');
  view.cam.k = 14.8;
  assert.equal(rank(10), 'formation');
  view.cam.k = 13.8;
  assert.equal(rank(10), 'miniature');
  view.quality = 2;
  assert.equal(rank(10), 'formation');
  view.quality = 'auto';
  view.level = 3;
  assert.equal(rank(10), 'miniature');
});

test('distant small units switch as a group and resolve their rotors on high density displays', async () => {
  const { FieldView3D } = await import('../src/client/render3d/FieldView3D.ts');
  const { FOV } = await import('../src/client/render3d/view3d.ts');
  const view = Object.assign(Object.create(FieldView3D.prototype), {
    camera: new THREE.PerspectiveCamera(), v3: new THREE.Vector3(), cssH: 720, dprNow: 1,
    quality: 1, cam: { k: 4 },
  });
  const rig = {
    S: 1, L: 1, W: .9, height: .45, inFormation: false, inMiniature: false, flying: true,
    tpl: { design: {chassis: 'drone'}, unit: {root: {name: 'foundry'}} },
  };
  const focal = view.cssH / (2 * Math.tan(FOV * Math.PI / 360));
  const rank = (span: number) => view.farRank(rig, 0, 0, -focal/span);
  assert.equal(rank(3), 'miniature');
  assert.equal(rank(8), 'miniature');
  assert.equal(rank(9.1), 'formation');
  assert.equal(rank(8), 'formation');
  assert.equal(rank(17), true);
  view.dprNow = 1.5;
  assert.equal(rank(12), true);
  assert.equal(rank(7), 'formation');
  assert.equal(rank(4), 'miniature');
  view.cam.k = 6;
  assert.equal(rank(4), 'formation');
  view.cam.k = 3;
  rig.S = 4;
  assert.equal(rank(4), 'formation');
});
