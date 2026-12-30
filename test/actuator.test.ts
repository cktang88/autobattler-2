import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {hinge,slide,strokeOf} from '../src/client/proto3d/foundry/actuator.ts'
import {cast} from '../src/client/proto3d/foundry/metal.ts'
import type {Rig} from '../src/client/render3d/units-adapter.ts'
import {MechanismBatch} from '../src/client/render3d/mechanism-batch.ts'

function body(name='hull'){
  const group=new T.Group()
  const child=hinge(new T.Group(),'spin','yz',.2,.4,Math.PI*2)
  child.position.set(.4,2,-.2)
  child.scale.set(2,2,-2)
  const gasket=new T.Mesh(new T.BoxGeometry(.04,.021,.032))
  child.add(gasket)
  group.add(child)
  const m=cast(group,0,false,name)!
  m.name=name
  return {group,child,gasket,m}
}

test('cooler hinges and rails inherit the installed orientation, handedness and scale',()=>{
  const {group,child,gasket,m}=body()
  const a=m.geometry.attributes.machine
  assert.equal(a.getX(0),38)
  assert.ok(Math.abs(a.getY(0)/2048-2.4)<.001)
  assert.ok(Math.abs(a.getZ(0)/2048+1)<.001)
  assert.ok(Math.abs(a.getW(0)/2048+Math.PI*2)<.001)
  assert.equal(cast(group,0,true,'hull')!.geometry.attributes.machine,undefined)
  child.rotation.y=Math.PI/2
  child.updateMatrixWorld(true)
  const code=strokeOf(gasket,group)!
  assert.equal(code[0],37)
  assert.equal(Math.sign(code[3]),1)
  slide(child,'recoil',.2,.1,.5)
  const travel=strokeOf(gasket,group)!
  assert.equal(travel[0],16)
  assert.ok(new T.Vector3(...travel.slice(1)).multiplyScalar(4)
    .distanceTo(new T.Vector3(-1,.2,-.4))<.00001)
})

test('engine, barrel and secondary rack respond to the correct individual unit without extra draws',()=>{
  const batch=new MechanismBatch()
  const draws=['hull','1slide','1receiver','0payload','bearing0','joint2'].map((name,i)=>{
    const {m}=body(name)
    const im=new T.InstancedMesh(m.geometry,m.material,2)
    batch.add(i,m,2)
    batch.bind(i,im)
    return im.geometry.attributes as Record<string,T.InstancedBufferAttribute>
  })
  const unit=(firing:boolean)=>({
    mv:firing?.4:0,machineTime:firing?.7:0,S:3,all:[
      {heat:0,feed:0,charge:0},
      {heat:firing?.6:0,feed:firing?.3:0,charge:firing?.4:0,
        secondCycle:{stroke:.4},second:{position:{x:firing?-.35:0}}}
    ]
  }) as unknown as Rig
  const rigs=[unit(true),unit(false)]
  batch.upload(rigs,2)
  const [hull,tube,block,rack,pin,joint]=draws
  assert.equal(hull.driveState,joint.driveState)
  assert.equal(tube.cycleState,block.cycleState)
  assert.equal(rack.cycleState,pin.cycleState)
  assert.notEqual(rack.cycleState,hull.cycleState)
  assert.equal(pin.cycleState.getX(0),0)
  for(const stream of [hull,tube,block,joint]){
    const {driveState:d,cycleState:c}=stream
    assert.ok(Math.abs(c.getX(0)-.6)<.01 && c.getY(0)>.39 && c.getZ(0)>.28)
    assert.equal(c.getX(1),0)
    assert.ok(Math.abs(d.getY(0)-.875)<.0001)
    assert.ok(d.getX(0)>.39 && d.getZ(0)>.1 && d.getW(0)>.2)
    assert.equal(d.getY(1),0)
  }
  const version=hull.driveState.version
  batch.upload(rigs,2)
  assert.equal(hull.driveState.version,version)
  batch.clear()
})
