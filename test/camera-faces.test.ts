import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import { indexBatch } from '../src/client/render3d/unitIndices.ts';

function fixture() {
  const g = new T.SphereGeometry(.84, 24, 18).translate(.72, -.4, .3);
  const position = g.attributes.position;
  g.setAttribute('alloy', new T.Float32BufferAttribute(new Float32Array(position.count * 3), 3));
  const moving = new T.Int16BufferAttribute(new Int16Array(position.count * 4), 4);
  for (let i = 1; i < position.count; i += 17) moving.setX(i, 8);
  g.setAttribute('machine', moving);
  const im = new T.InstancedMesh(g, new T.MeshStandardMaterial(), 2);
  im.setMatrixAt(0, new T.Matrix4().makeScale(1.4, .86, 1.2).setPosition(-1, .2, 0));
  im.setMatrixAt(1, new T.Matrix4().makeShear(.14, .1, -.03, .21, .03, -.09).setPosition(1, 0, .3));
  indexBatch(im, () => {}, () => {});
  const eye = new T.PerspectiveCamera(40, 1.68, .1, 200);
  eye.position.set(2, 12, 8);
  eye.lookAt(0, 0, 0);
  eye.updateMatrixWorld();
  function draw(camera: T.Camera = eye) {
    const source = g.index;
    im.onBeforeRender(null!, null!, camera, g, im.material, null!);
    const stream = g.index!;
    im.onAfterRender(null!, null!, camera, g, im.material, null!);
    assert.equal(g.index, source);
    return stream;
  }
  const full = draw(new T.OrthographicCamera());
  return { g, im, eye, draw, full, position, moving };
}

test('a camera batch skips only back faces shared by all copies, never articulated vertices', async () => {
  await MeshoptSimplifier.ready;
  for (const mirror of [1, -1]) {
    const { im, eye, draw, full, position, moving } = fixture();
    im.scale.x = mirror;
    im.updateMatrixWorld();
    const reduced = draw();
    assert.ok(reduced.count < .9 * full.count);
    for (let i = 0; i < im.count; i++) {
      const m = new T.Matrix4();
      im.getMatrixAt(i, m);
      m.premultiply(im.matrixWorld).premultiply(eye.matrixWorldInverse).premultiply(eye.projectionMatrix);
      const point = (j: number) => new T.Vector3().fromBufferAttribute(position, full.getX(j)).applyMatrix4(m);
      let k = 0;
      for (let j = 0; j < full.count; j += 3) {
        if (k < reduced.count && [0,1,2].every(d => full.getX(j+d) === reduced.getX(k+d))) {
          k += 3;
          continue;
        }
        for (let d = 0; d < 3; d++) assert.equal(moving.getX(full.getX(j+d)), 0);
        const a = point(j), b = point(j+1).sub(a), c = point(j+2).sub(a);
        assert.ok((b.x*c.y - b.y*c.x) * mirror < 0);
      }
      assert.equal(k, reduced.count);
    }
    const second = new T.Matrix4();
    im.getMatrixAt(1, second);
    im.setMatrixAt(1, new T.Matrix4().makeRotationX(Math.PI));
    assert.equal(draw(), full);
    im.setMatrixAt(1, second);
    assert.equal(draw(), reduced);
    eye.position.negate();
    eye.lookAt(0, 0, 0);
    eye.updateMatrixWorld();
    assert.equal(draw(), full);
  }
});

test('wireframes, displacement, two-sided paint, drive animations and an eye inside the mesh stay complete', async () => {
  await MeshoptSimplifier.ready;
  const { g, im, eye, draw, full } = fixture();
  assert.notEqual(draw(), full);
  im.material.wireframe = true;
  assert.equal(draw(), full);
  im.material.wireframe = false;
  im.material.side = T.DoubleSide;
  assert.equal(draw(), full);
  im.material.side = T.FrontSide;
  im.material.displacementMap = new T.Texture();
  assert.equal(draw(), full);
  im.material.displacementMap = null;
  g.setAttribute('drive', g.attributes.machine);
  assert.equal(draw(), full);
  g.deleteAttribute('drive');
  eye.position.copy(g.boundingSphere!.center);
  eye.updateMatrixWorld();
  assert.equal(draw(), full);
});
