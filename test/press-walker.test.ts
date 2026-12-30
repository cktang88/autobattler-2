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
    const barrel=unit.root.getObjectsByProperty('name','actuator')
    const rod=unit.root.getObjectsByProperty('name','ram')
    assert.equal(barrel.length,far?0:4)
    assert.equal(rod.length,barrel.length)
    const shortest=links.map(()=>Infinity),longest=links.map(()=>0)
    assert.equal(thigh.length,4)
    const at=(joint:T.Object3D,p:T.Vector3)=>p.clone().applyMatrix4(joint.matrixWorld)
    for(const angle of [0,.963,-.72,1.57,2.41,Math.PI])for(let i=0;i<=32;i++){
      unit.animate(i/(32*1.3),1/60,1,angle)
      unit.root.updateMatrixWorld(true)
      for(const [j,link] of links.entries()){
        const {knee,ankle}=link.userData
        assert.ok(at(thigh[j],knee).distanceTo(at(shin[j],knee))<.00001,'detached Weaver knee '+j)
        assert.ok(at(shin[j],ankle).distanceTo(at(pad[j],ankle))<.00001,'detached Weaver ankle '+j)
        if(!far){
          const [a,b]=link.userData.hydraulic
          const start=at(thigh[j],a),end=at(shin[j],b)
          assert.ok(start.distanceTo(barrel[j].getWorldPosition(new T.Vector3()))<1e-5)
          assert.ok(end.distanceTo(rod[j].getWorldPosition(new T.Vector3()))<1e-5)
          const axis=end.clone().sub(start).normalize()
          for(const joint of [rod[j],barrel[j]])
            assert.ok(new T.Vector3().setFromMatrixColumn(joint.matrixWorld,0).normalize().dot(axis)>.99999)
          const extension=rod[j].position.distanceTo(barrel[j].position)/a.distanceTo(b)
          shortest[j]=Math.min(shortest[j],extension)
          longest[j]=Math.max(longest[j],extension)
        }
      }
    }
    if(!far)for(const i of [0,1,2,3]){
      assert.ok(longest[i]-shortest[i]>.15,'knee cylinder must telescope')
      assert.ok(shortest[i]>.7&&longest[i]<1.28,'piston must remain inside its sleeve')
    }
  }
})

test('Weaver AA guns converge from a single rotating saddle independently of the ventral battery',()=>{
  for(const primary of [null,'stormcore'])for(const far of [false,true]){
    const unit=buildFoundryUnit({id:'weaver',name:'Weaver',chassis:'arachne',mobility:'spider',
      mounts:[primary,'avenger','avenger',null]},0,far,()=>new T.Mesh())
    const [left,right]=unit.turrets.slice(-2)
    assert.notEqual(left.yaw,right.yaw)
    assert.equal(left.yaw.parent,unit.body)
    assert.equal(right.yaw.parent,left.yaw)
    assert.equal(right.host,unit.turrets.indexOf(left))
    assert.equal(left.pitch.position.z,-right.yaw.position.z)
    assert.ok(left.pitch.position.z!==0&&left.yaw.position.y>0)
    assert.equal(left.muzzles.length,7)
    assert.equal(right.muzzles.length,7)
    if(primary){
      const keel=unit.turrets[0]
      assert.equal(keel.yaw.parent,unit.body)
      assert.ok(keel.yaw.position.y<0&&keel.pitch.position.y<0)
      left.yaw.rotation.y=1.7
      assert.equal(keel.yaw.rotation.y,0)
    }
  }
})

test('Weaver traverses under the brow and clears the four moving legs with every production projector',async()=>{
  const { layGun }=await import('../src/client/render3d/fireControl.ts')
  const { solidsFor, obstacle, obstruction }=await import('../src/client/render3d/bore-clearance.ts')
  for(const primary of ['annihilator','tactnuke','stormcore'])for(const far of [false,true]){
    const u=buildFoundryUnit({id:'weaver',name:'Weaver',chassis:'arachne',mobility:'spider',
      mounts:[primary,'avenger','stormtower',null]},0,far,()=>new T.Mesh())
    u.root.scale.setScalar(foundryScale(u.S))
    const meshes:T.Mesh[]=[]
    u.root.traverse(m=>{if(m instanceof T.Mesh)meshes.push(m)})
    const solids=solidsFor(u,meshes)
    const gun=u.turrets[0],target=new T.Vector3()
    const tip=new T.Vector3(),start=new T.Vector3(),axis=new T.Vector3()
    for(let j=0;j<24;j++){
      const a=j*Math.PI/12
      u.animate(j/19,1/60,1,a)
      u.root.updateMatrixWorld(true)
      for(const height of [.42,2.3])for(let tube=0;tube<gun.muzzles.length;tube++){
        const r=primary==='tactnuke'?10:5.5
        target.set(r*Math.cos(a),height,r*Math.sin(a))
        layGun(gun,gun.yaw.parent!.matrixWorld,target,tube)
        gun.yaw.updateMatrixWorld(true)
        const marker=gun.muzzles[tube].matrixWorld
        tip.setFromMatrixPosition(marker)
        axis.setFromMatrixColumn(marker,0).normalize()
        const span=start.setFromMatrixPosition(gun.pitch.matrixWorld).sub(tip).dot(axis)
        start.copy(tip).addScaledVector(axis,span)
        const label=[primary,far,j,tube,height].join('/')
        assert.ok(tip.y>0&&tip.y<2.75,label)
        assert.equal(obstacle(solids,undefined,0,start,tip)?.name,undefined,label)
        if(j%12===0)assert.equal(obstruction(solids,undefined,0,gun,tube,target),null,label)
      }
    }
  }
})

test('Warlord converges both shoulders without crossing raised knees or the other barrel',async()=>{
  const { layGun } = await import('../src/client/render3d/fireControl.ts')
  const { solidsFor, obstacle, obstruction } = await import('../src/client/render3d/bore-clearance.ts')
  for (const gun of ['cannon','autocannon','plasma','twin30']) for (const far of [true,false]) {
    const u=buildFoundryUnit({id:'check',name:'check',chassis:'warlord',mobility:'titanlegs',
      mounts:[null,gun,gun,null]},0,far,()=>new T.Mesh())
    u.root.scale.setScalar(foundryScale(u.S))
    const meshes:T.Mesh[]=[]
    u.root.traverse(m=>{if(m instanceof T.Mesh)meshes.push(m)})
    const solids=solidsFor(u,meshes)
    // Also check the shoulder guards around the two captive trunnions.
    meshes.forEach((m,i)=>{if(m.name==='bearing0') solids.owner[i]=-1})
    const tip=new T.Vector3(), axis=new T.Vector3(), back=new T.Vector3()
    for(const [step,dir] of [[.0625,Math.PI],[.8125,0],[.33,Math.PI/2]]) {
      u.animate(step,.016,1,dir)
      u.root.updateMatrixWorld(true)
      for(let j=0;j<16;j++)for(const r of [1,2,2.5,6])for(let tube=0;tube<u.turrets[0].muzzles.length;tube++){
        const a=j*Math.PI/8, target=new T.Vector3(r*Math.cos(a),.42,r*Math.sin(a))
        for(const t of u.turrets){
          layGun(t,t.yaw.parent!.matrixWorld,target,tube)
          t.yaw.updateMatrixWorld(true)
        }
        for(const [i,t] of u.turrets.entries()){
          const marker=t.muzzles[tube].matrixWorld
          const label=[gun,i,tube,step,r,j,far].join('/')
          tip.setFromMatrixPosition(marker)
          axis.setFromMatrixColumn(marker,0).normalize()
          const length=back.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip).dot(axis)
          back.copy(tip).addScaledVector(axis,length)
          assert.equal(obstacle(solids,undefined,i,back,tip)?.name,undefined,label)
          if(r<2.5)assert.ok(t.atStop,label)
          else {
            assert.equal(obstruction(solids,undefined,i,t,tube,target),null,label)
            assert.ok(back.subVectors(target,tip).cross(axis).length()<1e-5,label)
          }
        }
      }
    }
  }
})
