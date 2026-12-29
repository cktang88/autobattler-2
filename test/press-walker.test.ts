import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { runningGear } from '../src/client/proto3d/foundry/drivetrain.ts'
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts'

// The foot has to cancel the vehicle's full translation throughout the
// planted half-cycle, including on a diagonal. Check the lower link moves
// independently and still meets its knee pin as the ankle rises.
for(const [chassis,...mounts] of [
  ['monolith','avenger','cannon'],
  ['lance','massdriver','cannon'],
  ['warlord',null,'cannon','cannon',null],
] as const) test(chassis+' keeps its ankle level and its knee engaged through a stride',()=>{
  for(const far of [false,true]) {
    const unit=buildFoundryUnit({id:'walk',name:chassis,chassis,mobility:'titanlegs',mounts},0,far,()=>new T.Mesh())
    unit.root.scale.setScalar(foundryScale(unit.S))
    const {knee,ankle}=runningGear('legs',0,far,chassis).getObjectByName('limb')!.userData.press
    const [leg]=unit.root.getObjectsByProperty('name','limb')
    const thigh=leg.getObjectByName('thigh')!,shin=leg.getObjectByName('shin')!,pad=leg.getObjectByName('shoe')!
    const span=3.2*(.2+.2*unit.S)
    const pos=new T.Vector3()
    for(const angle of [0,.8,Math.PI/2,Math.PI]){
      for(let i=0;i<=32;i++){
        unit.animate(i/32,1/60,1,angle)
        unit.root.updateMatrixWorld(true)
        const at=(joint:T.Object3D,p:T.Vector3)=>p.clone().applyMatrix4(joint.matrixWorld)
        assert.ok(at(thigh,knee).distanceTo(at(shin,knee))<.00001,'detached knee')
        assert.ok(at(shin,ankle).distanceTo(at(pad,ankle))<.00001,'detached ankle')
        if(i===0)pad.getWorldPosition(pos)
        const sole=new T.Box3().setFromObject(pad,true)
        if(i<=16) {
          const drift=pad.getWorldPosition(new T.Vector3()).sub(pos)
            .addScaledVector(new T.Vector3(Math.cos(angle),0,Math.sin(angle)),i*span/32)
          assert.ok(drift.length()<.00001,'foot slip '+drift.length())
          assert.ok(Math.abs(sole.min.y)<.00001,'sole height '+sole.min.y)
        }
        if(i===24) {
          assert.ok(sole.min.y>.1,'shoe failed to lift')
          assert.ok(thigh.quaternion.angleTo(shin.quaternion)>.05,'rigid knee')
        }
        assert.ok(pad.quaternion.angleTo(new T.Quaternion())<.00001,'tilted foot')
      }
    }
  }
})

test('Weaver hip and ankle bearings meet on all four asymmetric struts through full travel',async()=>{
  const {weaverLegs}=await import('../src/client/proto3d/foundry/weaverLegs.ts')
  for(const far of [false,true]){
    const unit=buildFoundryUnit({id:'weaver',name:'Weaver',chassis:'arachne',mobility:'spider',
      mounts:['annihilator','avenger','avenger',null]},0,far,()=>new T.Mesh())
    const links=weaverLegs(far).getObjectsByProperty('name','limb')
    const thigh=unit.root.getObjectsByProperty('name','limb')
    const shin=unit.root.getObjectsByProperty('name','shin')
    const pad=unit.root.getObjectsByProperty('name','shoe')
    assert.equal(thigh.length,4)
    const at=(joint:T.Object3D,p:T.Vector3)=>p.clone().applyMatrix4(joint.matrixWorld)
    for(const angle of [0,.963,-.72,1.57,2.41,Math.PI])for(let i=0;i<=32;i++){
      unit.animate(i/(32*1.3),1/60,1,angle)
      unit.root.updateMatrixWorld(true)
      for(const [j,link] of links.entries()){
        const {knee,ankle}=link.userData
        assert.ok(at(thigh[j],knee).distanceTo(at(shin[j],knee))<.00001,'detached Weaver knee '+j)
        assert.ok(at(shin[j],ankle).distanceTo(at(pad[j],ankle))<.00001,'detached Weaver ankle '+j)
      }
    }
  }
})

test('Weaver heavy sponsons remain independent with or without the dorsal battery',()=>{
  for(const primary of [null,'stormcore'])for(const far of [false,true]){
    const unit=buildFoundryUnit({id:'weaver',name:'Weaver',chassis:'arachne',mobility:'spider',
      mounts:[primary,'avenger','avenger',null]},0,far,()=>new T.Mesh())
    const [left,right]=unit.turrets.slice(-2)
    assert.notEqual(left.yaw,right.yaw)
    assert.equal(left.yaw.parent,unit.body)
    assert.equal(right.yaw.parent,unit.body)
    assert.equal(left.yaw.position.z,-right.yaw.position.z)
    assert.ok(left.yaw.position.z!==0&&left.yaw.position.y<0&&right.yaw.position.y<0)
    assert.equal(left.muzzles.length,7)
    assert.equal(right.muzzles.length,7)
  }
})
