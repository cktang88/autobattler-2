import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InstancedMesh, Matrix4, PerspectiveCamera } from 'three';
import { Fx3D } from '../src/client/render3d/fx3d.ts';

test('tactical burst marks retain their true radius and zoom away independently of dust',()=>{
  const ctx = new Proxy({}, {get: () => () => ({addColorStop(){}})});
  const globals = globalThis as {document?:unknown};
  const saved = globals.document;
  globals.document ??= {createElement: () => ({getContext: () => ctx})};
  const fx = new Fx3D();
  try {
    const overlay=fx.group.getObjectByName('blast-extent');
    const wave=fx.group.getObjectByName('pressure-front');
    assert.ok(overlay instanceof InstancedMesh && wave instanceof InstancedMesh);
    fx.viewFrom(new PerspectiveCamera(60),720);
    fx.eye.set(0,100,0);
    fx.aoeRing(0,0,0,2);
    fx.shockwave(0,0,2);
    fx.update(.17);
    const transform=new Matrix4();
    overlay.getMatrixAt(0,transform);
    assert.equal(overlay.count,1);
    assert.ok(Math.abs(transform.getMaxScaleOnAxis()-2)<1e-5);
    const full=overlay.instanceColor!.getX(0);
    fx.eye.set(0,32,0);
    fx.update(0);
    assert.ok(overlay.instanceColor!.getX(0)<full && overlay.instanceColor!.getX(0)>0);
    fx.eye.set(0,9,0);
    fx.update(0);
    assert.equal(overlay.count,0);
    assert.equal(wave.count,1);
    fx.eye.set(80,8,0);
    fx.update(0);
    assert.equal(overlay.count,0);
    fx.eye.set(0,100,0);
    fx.update(0);
    assert.equal(overlay.count,1);
    assert.equal(overlay.instanceColor!.getX(0),full);
    fx.update(2);
    assert.equal(overlay.count,0);
  } finally {
    fx.dispose();
    if (saved===undefined) delete globals.document; else globals.document=saved;
  }
});
