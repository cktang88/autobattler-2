import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'
import {frameGuns} from '../src/shared/frames.ts'
import {MODULE_BY_ID} from '../src/shared/parts.ts'

test('Raider keeps the launcher guide shoes and optical coolant covers on their own wrists',()=>{
  for(const gun of ['atgm','laser']){
    const unit=buildFoundryUnit({id:'r',name:'Raider',chassis:'raider',mobility:'legs',
      mounts:[gun,gun]},0,false,()=>new T.Mesh())
    for(const [index,t] of unit.turrets.entries()){
      const receiver=t.pitch.getObjectByName(index+'receiver') as T.Mesh
      const a=receiver.geometry.getAttribute('machine'),v=receiver.geometry.getAttribute('position')
      const sides=new Set<number>()
      for(let i=0;i<a.count;i++){
        if(a.getX(i)!==(gun==='laser'?3:4))continue
        sides.add(Math.sign(v.getZ(i)))
        if(gun==='laser'){
          assert.ok(a.getW(i)>0,'shutter opens away from the optical bench')
          assert.ok(v.getY(i)>.09)
        }else{
          assert.ok(a.getY(i)<0,'guide retracts towards the trunnion')
          const radius=t.store!.diameter/(2*receiver.scale.y)
          assert.ok(Math.hypot(v.getY(i),v.getZ(i))>radius,'guide stroke crosses the payload')
        }
      }
      assert.ok(sides.has(-1)&&sides.has(1),gun+' left a side fixed')
      assert.equal(t.muzzles.length,1)
      assert.equal(t.muzzles[0].parent,t.recoil)
    }
  }
})

for(const gun of frameGuns('raider',0))test('Raider twin '+gun+' converges and holds across the chest',()=>{
  const weapon=MODULE_BY_ID.get(gun)!
  for(const far of [false,true]){
    const unit=buildFoundryUnit({id:'r',name:'Raider',chassis:'raider',mobility:'legs',
      mounts:[gun,gun]},0,far,()=>new T.Mesh())
    unit.root.scale.setScalar(foundryScale(unit.S))
    const meshes:T.Mesh[]=[]
    unit.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(unit,meshes)
    // Also check each fork against its own bore. A solid axle between
    // the cheek pins could otherwise pass all the outgoing ray tests.
    meshes.forEach((m,i)=>{if(m.name==='bearing0')parts.owner[i]=-1})
    const tip=new T.Vector3(),axis=new T.Vector3(),start=new T.Vector3()
    for(const h of weapon.targetsAir?[.42,2.3]:[.42]){
      for(const degrees of [0,32,90,137,180,240,270,315])for(const [r,split] of [
        [.5,0],[1,0],[1.5,-.12],[3,.12],[12,0],[1,Math.PI/2],[6,-Math.PI/2],[8,Math.PI],
      ]){
        const a=degrees*Math.PI/180
        unit.animate(.141*degrees+r,.016,1,a)
        unit.root.updateMatrixWorld(true)
        const targets=unit.turrets.map((t,i)=>{
          const angle=a+i*split
          const at=new T.Vector3(r*Math.cos(angle),h,r*Math.sin(angle))
          layGun(t,t.yaw.parent!.matrixWorld,at,0)
          t.yaw.updateMatrixWorld(true)
          return at
        })
        for(const [i,t] of unit.turrets.entries()){
          const id=[far,h,degrees,r,split,i].join('/')
          const loc=t.muzzles[0].matrixWorld
          tip.setFromMatrixPosition(loc)
          axis.setFromMatrixColumn(loc,0).normalize()
          start.setFromMatrixPosition(t.pitch.matrixWorld)
          const back=start.sub(tip).dot(axis)
          start.copy(tip).addScaledVector(axis,back)
          assert.equal(obstacle(parts,undefined,i,start,tip)?.name,undefined,id)
          // With both wrists toed in, the rim of a missile can catch
          // the inside of a trunnion even when the centerline is clear.
          const radius=.5*(t.boreDiameter??t.store?.diameter??0)*unit.root.scale.x
          if(radius>0)for(const side of [-1,1]){
            const rim=new T.Vector3().setFromMatrixColumn(loc,2).setLength(side*radius)
            const hit=obstacle(parts,undefined,i,start.clone().add(rim),tip.clone().add(rim))
            assert.equal(hit?.name,undefined,id)
          }
          const held=i===1&&Math.abs(split)>1
          assert.equal(t.atStop,held,id)
          if(held)continue
          assert.equal(obstruction(parts,undefined,i,t,0,targets[i]),null,id)
          assert.ok(start.subVectors(targets[i],tip).cross(axis).length()<1e-5,id)
        }
      }
    }
  }
})
