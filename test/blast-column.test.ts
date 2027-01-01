import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, MeshStandardMaterial, ShaderLib, Vector3 } from 'three';
import { STANDARD_FIELD } from '../src/shared/grid.ts';
import { FieldSurface } from '../src/client/render3d/fieldSurface.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';

function withEffects(check: (fx: Fx3D) => void) {
  const globals = globalThis as { document?: unknown };
  const saved = globals.document, random = Math.random;
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  globals.document ??= { createElement: () => ({ getContext: () => ctx }) };
  let seed = 5;
  const fx = new Fx3D();
  try {
    Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    check(fx);
  } finally {
    Math.random = random;
    fx.dispose();
    if (saved === undefined) delete globals.document; else globals.document = saved;
  }
}

test('fire overlaps its rolling column at artillery range without synchronizing equal-size charges', () => withEffects(fx => {
  const { fire } = fx.emitters;
  const { iPos, iSR, iTex } = fire.mesh.geometry.attributes;
  const ages = new Set<number>();
  for (const hz of [20, 60]) for (let shot = 0; shot < 12; shot++) {
    fx.clear();
    fx.explosion(2, 5, 2.25);
    for (let frame = 1; frame <= .5 * hz; frame++) {
      fire.update(1/hz);
      assert.ok(fire.n >= 2 && fire.n <= 8);
      const base = new Vector3().fromBufferAttribute(iPos, 0);
      const head = new Vector3().fromBufferAttribute(iPos, 1);
      const extent = .5 * (iSR.getX(0) + iSR.getX(1));
      assert.ok(base.distanceTo(head) < extent, 'hot head detached from pressure column');
      if (frame === hz/2) ages.add(Math.floor((iTex.getX(1) % 1) * 64));
    }
  }
  assert.ok(ages.size > 5, 'simultaneous blasts repeat the same flipbook frame');
}));

test('cooling armour strips retain their profiles through pool compaction and upload only live fragments', () => withEffects(fx => {
  const { debris } = fx.emitters;
  const { mesh } = debris, matrix = new Matrix4();
  const profile = (i: number) => {
    mesh.getMatrixAt(i, matrix);
    return new Vector3().setFromMatrixScale(matrix);
  };
  for (let i = 0; i < 24; i++) debris.add(i, 1, 0, 0, 1, 0, 1, .5, i % 2, true);
  debris.update(0);
  const sizes = Array.from({ length: mesh.count }, (_, i) => profile(i));
  assert.ok(sizes.every(s => s.y < .4*s.x && s.z < s.x));
  assert.ok(Math.max(...sizes.map(s => s.z)) > 2 * Math.min(...sizes.map(s => s.z)));
  for (let frame = 0; frame < 120; frame++) debris.update(1/60);
  assert.ok(mesh.count > 0 && mesh.count < sizes.length);
  assert.deepEqual(mesh.instanceMatrix.updateRanges, [{ start: 0, count: mesh.count * 16 }]);
  for (let i = 0; i < mesh.count; i++) {
    const current = profile(i).normalize(), original = sizes[matrix.elements[12]];
    assert.ok(current.distanceTo(original.normalize()) < 1e-5);
    assert.equal(mesh.geometry.attributes.iHeat.getX(i), 0);
  }
  debris.update(2);
  assert.equal(mesh.count, 0);
}));

test('armour and permanent wreckage share filtered wear without another pass or metallic soil', () => withEffects(fx => {
  const { debris, scrap } = fx.emitters;
  const matrix = new Matrix4(), scale = new Vector3();
  for (let i = 0; i < 60; i++) {
    const soil = i % 3 === 0;
    debris.add(i, 1, 0, .3, 1, -.2, .2, .37, soil ? 0 : i%2, !soil, soil);
  }
  for (let i = 0; i < 4; i++) {
    debris.update(.15);
    for (let j = 0; j < debris.mesh.count; j++) {
      debris.mesh.getMatrixAt(j, matrix);
      scale.setFromMatrixScale(matrix);
      // The shader identifies clods from the die thickness. Spinning,
      // cooling and shrinking must all leave that distinction intact.
      const thickness = scale.y / Math.max(scale.x, scale.z);
      assert.ok(j % 3 === 0 ? thickness > .8 : thickness < .4);
    }
  }
  for (const { mesh } of [debris, scrap]) {
    const { geometry, material } = mesh;
    const triangles = (geometry.index?.count ?? geometry.attributes.position.count) / 3;
    assert.ok(triangles <= (mesh === debris.mesh ? 28 : 38));
    assert.ok(material instanceof MeshStandardMaterial);
    const sh = { ...ShaderLib.standard, uniforms: {} } as Parameters<typeof material.onBeforeCompile>[0];
    material.onBeforeCompile(sh, {} as Parameters<typeof material.onBeforeCompile>[1]);
    assert.equal(sh.uniforms.scaleMap.value, fx['noise']);
    assert.equal(sh.uniforms.scaleMap.value.generateMipmaps, true);
  }
}));

test('a flying strip has a torn silhouette and finite normals across the fold', () => withEffects(fx => {
  const { position, normal } = fx.emitters.debris.mesh.geometry.attributes;
  const rim = new Map<number, number>();
  const n = new Vector3();
  for (let i = 0; i < position.count; i++) {
    assert.ok(Math.abs(n.fromBufferAttribute(normal,i).length() - 1) < 1e-5);
    const x = position.getX(i), z = position.getZ(i);
    if (z < 0) rim.set(x,z);
  }
  // In plan view the torn edge has a bite out of it between two
  // projecting corners, even when the material is too small to resolve.
  const lip = [...rim].sort(([a],[b]) => a-b).map(([,z]) => z);
  assert.ok(lip.slice(1,-1).some((z,i) => z > Math.max(lip[i],lip[i+2]) + .15));
}));

test('torn panels and narrow ribs lie on the deck or grade without standing on end', () => withEffects(fx => {
  const { scrap } = fx.emitters, { mesh } = scrap;
  const matrix = new Matrix4(), scale = new Vector3(), point = new Vector3();
  const { position } = mesh.geometry.attributes;
  const slope = new FieldSurface('plains',STANDARD_FIELD);
  try {
    for (const bed of [null,slope]) {
      fx.setSurface(bed);
      scrap.clear();
      for (let i=0; i<64; i++) {
        const x=68+i%8, z=44+Math.floor(i/8);
        scrap.add(x,(bed?.height(x,z) ?? 0)+.6,z,i*.71,1.6,.45,.12,i%2===0);
      }
      for (let j=0; j<90; j++) scrap.update(1/60);
      assert.equal(mesh.count,64);
      for (let i=0; i<mesh.count; i++) {
        mesh.getMatrixAt(i,matrix);
        scale.setFromMatrixScale(matrix);
        assert.ok(i%2===0 ? scale.z>.5*scale.x : scale.z<.5*scale.x);
        let lo=Infinity, hi=-Infinity;
        for (let j=0; j<position.count; j++) {
          point.fromBufferAttribute(position,j).applyMatrix4(matrix);
          const y=point.y-(bed?.height(point.x,point.z) ?? 0);
          lo=Math.min(lo,y);
          hi=Math.max(hi,y);
        }
        assert.ok(lo<=.001 && lo>-.04*scale.x, 'unseated or buried scrap');
        assert.ok(hi>.06*scale.x && hi<.25*scale.x, 'lost fold or upright block');
      }
      const version=mesh.instanceMatrix.version;
      scrap.update(1/20);
      assert.equal(mesh.instanceMatrix.version,version,'resting scrap should not upload again');
    }
  } finally {
    slope.texture.dispose();
  }
}));
