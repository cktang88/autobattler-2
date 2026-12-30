import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'
import {frameGuns} from '../src/shared/frames.ts'
import {MODULE_BY_ID} from '../src/shared/parts.ts'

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
