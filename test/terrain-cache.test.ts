import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {TerrainCache} from '../src/client/render3d/terrainCache.ts';

test('cache preserves terrain depth through shake and invalidates on move, resize and map change', () => {
  const cache=new TerrainCache();
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(45,16/9,.5,300);
  camera.updateMatrixWorld();
  const terrain=new T.Group(), field=new T.Mesh(), water=new T.Mesh(), rig=new T.Group();
  water.name='tide';
  const fog=scene.fog=new T.Fog(0,12,30);
  scene.add(terrain,rig);
  terrain.add(field,water);
  let target:T.WebGLRenderTarget|null=null, width=640, fills=0, frames=0;
  const renderer={
    getDrawingBufferSize(size:T.Vector2) { return size.set(width,360); },
    setRenderTarget(t:T.WebGLRenderTarget|null) { target=t; },
    render(root:T.Scene,c:T.Camera) {
      assert.equal(root,scene);
      if (target) {
        fills++;
        assert.ok(target.depthTexture && target.width>width);
        assert.ok(!rig.visible && field.visible && !water.visible);
        assert.equal(c.projectionMatrix.elements[8],0);
      } else {
        frames++;
        assert.equal(c,camera);
        assert.ok(rig.visible && water.visible);
        assert.equal(fog.near,12);
        if (!field.visible) assert.equal(scene.children.length,3);
      }
    }
  } as unknown as T.WebGLRenderer;
  const draw=()=>cache.draw(renderer,scene,camera,terrain);
  draw();
  assert.equal(fills,0);
  draw();
  camera.projectionMatrix.elements[8]=.02;
  draw();
  assert.equal(fills,1);
  assert.equal(scene.children.length,2);
  assert.ok(field.visible && rig.visible && water.visible);
  camera.position.x++;
  camera.updateMatrixWorld();
  draw(); draw();
  assert.equal(fills,2);
  width=720;
  draw(); draw();
  assert.equal(fills,3);
  const next=new T.Group();
  scene.remove(terrain);
  scene.add(next);
  cache.draw(renderer,scene,camera,next);
  assert.equal(fills,3);
  assert.equal(frames,8);
  cache.dispose();
});
