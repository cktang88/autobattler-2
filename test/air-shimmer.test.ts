import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { AirShimmer } from '../src/client/proto3d/airShimmer.ts'

function fixture(){
  const camera=new T.PerspectiveCamera(48,4/3,.1,500)
  camera.position.set(0,4,7)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  const pass=new AirShimmer(camera)
  const read=new T.WebGLRenderTarget(800,600,{type:T.HalfFloatType,samples:4})
  const write=read.clone(),copies:T.Box2[]=[],counts:number[]=[]
  let target:T.WebGLRenderTarget|null=null
  const renderer={
    xr:{isPresenting:false},autoClear:true,
    getRenderTarget(){return target},
    setRenderTarget(next:T.WebGLRenderTarget|null){target=next},
    initRenderTarget(rt:T.WebGLRenderTarget){assert.equal(rt,write)},
    copyTextureToTexture(src:T.Texture,dst:T.Texture,b:T.Box2,origin:T.Vector2){
      assert.equal(src,read.texture)
      assert.equal(dst,write.texture)
      assert.ok(origin.equals(b.min))
      copies.push(b.clone())
    },
    render(m:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>,cam:T.Camera){
      assert.equal(cam,camera)
      assert.equal(target,read)
      assert.ok(read.scissorTest)
      assert.ok(!renderer.autoClear)
      assert.ok(m.material.depthTest&&!m.material.depthWrite)
      counts.push(m.geometry.instanceCount)
    }
  }
  function draw(){
    const scissor=read.scissor.clone()
    pass.render(renderer as unknown as T.WebGLRenderer,write,read)
    assert.equal(target,null)
    assert.ok(renderer.autoClear&&!read.scissorTest)
    assert.ok(read.scissor.equals(scissor))
  }
  return {pass,draw,copies,counts,read,renderer}
}

test('heat refraction leaves empty, distant and off-screen shots alone',()=>{
  const {pass,draw,copies,counts}=fixture()
  pass.begin(1)
  assert.ok(!pass.enabled)
  pass.add(0,.15,0,0)
  pass.add(0,NaN,0,1)
  assert.ok(!pass.enabled)
  pass.add(18,.15,0,.35)
  pass.add(0,.15,-90,.23)
  pass.add(0,.15,60,.23)
  draw()
  assert.equal(copies.length,0)
  assert.equal(counts.length,0)
  pass.dispose()
})

test('visible outlets share one bounded HDR copy and depth-tested draw, even in a crowd',()=>{
  const {pass,draw,copies,counts}=fixture()
  pass.begin(1)
  pass.add(.5,.21,.5,.36)
  pass.add(-.5,.21,-.5,.36)
  draw()
  assert.equal(copies.length,1)
  assert.ok(copies[0].containsPoint(new T.Vector2(400,300)))
  assert.ok(copies[0].getSize(new T.Vector2()).x<400)
  pass.begin(2)
  for(let i=-80;i<80;i++)pass.add(i*.022,.26,0,.45)
  draw()
  pass.begin(3)
  draw()
  assert.equal(copies.length,2)
  assert.deepEqual(counts,[2,24])
  pass.dispose()
})

test('refraction skips multiview cameras and discarded MSAA attachments',()=>{
  const {pass,draw,copies,read,renderer}=fixture()
  pass.begin(1)
  pass.add(0,.16,0,.41)
  read.storeMultisampledDepthBuffer=false
  draw()
  read.storeMultisampledDepthBuffer=true
  read.storeMultisampledColorBuffer=false
  draw()
  read.storeMultisampledColorBuffer=true
  renderer.xr.isPresenting=true
  draw()
  assert.equal(copies.length,0)
  pass.dispose()
})

test('a ground pressure ripple shares one depth-aware pass with engine wash and stays inside the sampled area', () => {
  const { pass,draw,copies,counts }=fixture()
  pass.begin(0)
  pass.pressure(0,0,0,1)
  pass.pressure(0,0,1,-1)
  assert.equal(pass.enabled,false)
  pass.add(.5,.22,0,.28)
  pass.pressure(0,0,1.4,1.1)
  draw()
  assert.deepEqual(counts,[2])
  assert.equal(copies.length,1)
  assert.ok(copies[0].containsPoint(new T.Vector2(400,300)))
  assert.ok(copies[0].getSize(new T.Vector2()).x<550)
  const gain = pass['amplitude']
  assert.ok(gain.getX(0)>0 && gain.getX(1)<0)
  assert.ok(Math.abs(gain.getX(1))<=4.5)
  pass.dispose()
})
