import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DepthTexture, PerspectiveCamera, Vector3, Vector4, WebGLRenderTarget } from 'three';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { deckReflection } from '../src/client/proto3d/deckReflection.ts';

function fixture() {
  const pass=new OutputPass();
  const camera=new PerspectiveCamera(35,16/9,.5,190);
  const prepare=deckReflection(pass,camera);
  const target=new WebGLRenderTarget(256,144);
  return {camera,target,pass,prepare};
}

test('a dry or depthless frame cannot sample a stale deck image',()=>{
  const {camera,target,pass,prepare}=fixture();
  camera.position.set(1,2,3);
  prepare(target,true);
  assert.equal(pass.uniforms.deckEye.value,0);
  target.depthTexture=new DepthTexture(256,144);
  prepare(target,true);
  assert.equal(pass.material.uniforms.deckDepth.value,target.depthTexture);
  assert.equal(pass.material.uniforms.deckEye.value,2);
  prepare(target,false);
  assert.equal(pass.uniforms.deckDepth.value,null);
  assert.equal(pass.uniforms.deckEye.value,0);
});

test('focus can use scene depth on a dry map and releases it on a tactical cut',()=>{
  const {camera,target,pass,prepare}=fixture();
  target.depthTexture=new DepthTexture(256,144);
  camera.position.set(-4,8,2);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  const {deckDepth,deckEye,focus,flowOrigin}=pass.uniforms;
  prepare(target,false,3.25,1/9,2.4);
  assert.equal(deckDepth.value,target.depthTexture);
  assert.equal(deckEye.value,0);
  assert.deepEqual(focus.value.toArray(),[1/9,2.4]);
  assert.deepEqual(flowOrigin.value.toArray(),[-4,2,3.25]);
  prepare(target,true,.125,1/14,1.2);
  assert.equal(flowOrigin.value.z,.125);
  assert.equal(deckEye.value,8);
  prepare(target,false);
  assert.equal(deckDepth.value,null);
  assert.equal(deckEye.value,0);
  assert.equal(focus.value.y,0);
});

test('the deck trace intersects the projection of the mirrored object while the camera moves',()=>{
  const {camera,target,pass,prepare}=fixture();
  target.depthTexture=new DepthTexture(256,144);
  let cases=0;
  const point=new Vector3(6,0,-2);
  const up=new Vector3(0,1,0);
  for(const yaw of [0,.72,1.4,3,-2])for(const height of [1.6,4,8,16]){
    camera.near=height*.09;
    camera.far=150+height;
    camera.updateProjectionMatrix();
    camera.position.set(13*Math.sin(yaw)+5,height,13*Math.cos(yaw));
    camera.lookAt(5,.6,0);
    camera.updateMatrixWorld();
    prepare(target,true);
    const u=pass.uniforms, lens=u.lens.value as Vector4;
    const projected=point.clone().project(camera);
    const dir=new Vector3(projected.x/lens.x,projected.y/lens.y,-1);
    const reach=-u.deckEye.value/dir.dot(u.deckUp.value);
    const start=lens.z-lens.w/reach;
    assert.ok(Math.abs(start-(.5+.5*projected.z))<1e-6);
    const r=dir.clone().reflect(u.deckUp.value);
    const outgoing=point.clone().sub(camera.position).reflect(up).divideScalar(reach);
    for(const t of [.13,.9,2.5,5,10]){
      const hit=point.clone().addScaledVector(outgoing,t).project(camera);
      const w=t/(reach-t*r.z);
      const x=projected.x+w*lens.x*(r.x+dir.x*r.z);
      const y=projected.y+w*lens.y*(r.y+dir.y*r.z);
      const z=start-w*lens.w*r.z/reach;
      assert.ok(Math.abs(z-(hit.z*.5+.5))<1e-6);
      assert.ok(Math.hypot(x-hit.x,y-hit.y)<1e-6);
      cases++;
    }
  }
  assert.equal(cases,100);
});
