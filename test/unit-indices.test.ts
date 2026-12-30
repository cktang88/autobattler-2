import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import { indexBatch } from '../src/client/render3d/unitIndices.ts';

await MeshoptSimplifier.ready;

function fitting() {
  const g = new T.BufferGeometry();
  const n = 96;
  // Identical triangles with seams in six independent vertex channels.
  const fields = ['normal', 'alloy', 'uv', 'stamping', 'machine', 'drive'];
  g.setAttribute('position', new T.Float32BufferAttribute(
    Array.from({length:n/3}, () => [0,0,0, 1,0,0, 0,1,0]).flat(), 3));
  for (const [i,key] of fields.entries()) {
    const attr = new T.Float32BufferAttribute(new Float32Array(n*3), 3);
    for (let j = 3*(i+1); j < n; j += 3*(fields.length+1)) attr.setZ(j, .000001);
    g.setAttribute(key, attr);
  }
  g.setAttribute('cycleState', new T.InstancedBufferAttribute(new Uint8Array(6), 3, true));
  g.setIndex(Array.from({length:n}, (_,i) => i));
  return g;
}

function draw(mesh: T.InstancedMesh, depth?: T.MeshDepthMaterial) {
  const g = mesh.geometry, original = g.index;
  if (depth) mesh.onBeforeShadow(null!, null!, null!, null!, g, depth, null!);
  else mesh.onBeforeRender(null!, null!, null!, g, null!, null!);
  const index = g.index!;
  if (depth) mesh.onAfterShadow(null!, null!, null!, null!, g, depth, null!);
  else mesh.onAfterRender(null!, null!, null!, g, null!, null!);
  assert.equal(g.index, original, 'template indices survive every pass');
  return index;
}

test('field batches share exact vertices and reuse only positions during ordinary shadow draws', () => {
  const g = fitting(), mesh = new T.InstancedMesh(g, new T.MeshStandardMaterial(), 2);
  const depth = new T.MeshDepthMaterial();
  indexBatch(mesh, () => { mesh.count = 2; }, () => { mesh.count = 1; });
  const paint = draw(mesh), cast = draw(mesh, depth);
  assert.equal(mesh.count, 1);
  assert.equal(new Set(paint.array).size, 9);
  assert.equal(new Set(cast.array).size, 3);
  for (let i = 0; i < g.index!.count; i++) {
    for (const [key, attr] of Object.entries(g.attributes)) {
      if ('isInstancedBufferAttribute' in attr) continue;
      const point = (j: number) => new T.Vector3().fromBufferAttribute(attr,j);
      assert.deepEqual(point(paint.array[i]), point(i), key);
      if (key === 'position') assert.deepEqual(point(cast.array[i]), point(i));
    }
  }
  mesh.geometry = fitting();
  assert.notEqual(draw(mesh), paint);
  mesh.geometry = g;
  assert.equal(draw(mesh, depth), cast);
  assert.equal(draw(mesh), paint);
});

test('cutouts, displacement, custom depth and deformation keep their original shadow vertices', () => {
  const g = fitting(), mesh = new T.InstancedMesh(g, new T.MeshStandardMaterial(), 1);
  indexBatch(mesh, () => {}, () => {});
  for (const options of [{alphaTest:.5}, {alphaMap:new T.Texture()}, {displacementMap:new T.Texture()}]) {
    assert.equal(draw(mesh, new T.MeshDepthMaterial(options)), g.index);
  }
  const depth = new T.MeshDepthMaterial();
  mesh.customDepthMaterial = depth;
  assert.equal(draw(mesh, depth), g.index);
  for (const kind of ['skin', 'morph']) {
    const shape = fitting();
    if (kind === 'skin') shape.setAttribute('skinIndex', new T.Uint16BufferAttribute([0,0,0,0], 4));
    else shape.morphAttributes.position = [shape.attributes.position];
    const moving = new T.InstancedMesh(shape, mesh.material, 1);
    indexBatch(moving, () => {}, () => {});
    assert.equal(draw(moving, depth), shape.index);
    assert.equal(draw(moving), shape.index);
  }
});
