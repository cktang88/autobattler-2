import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {MODULE_BY_ID} from '../src/shared/parts.ts'
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'

test('Citadel centers a single capital gun and clears its rear sky battery during traverse',()=>{
  for(const far of [false,true]){
    const unit=buildFoundryUnit({id:'sparse',name:'Citadel',chassis:'citadel',mobility:'megatracks',
      mounts:[null,'massdriver','heavyflak','cannon',null,null]},0,far,()=>new T.Mesh())
    unit.root.scale.setScalar(foundryScale(unit.S))
    unit.root.updateMatrixWorld(true)
    const [main,aa,chin]=unit.turrets
    const mounts=unit.turrets.map(t=>t.yaw.position.clone())
    assert.equal(main.yaw.position.z,0)
    assert.ok(chin.yaw.position.x>main.yaw.position.x&&chin.yaw.position.y<main.yaw.position.y)
    assert.ok(aa.yaw.position.x<0&&aa.yaw.position.y>chin.yaw.position.y)
    const meshes:T.Mesh[]=[]
    unit.root.traverse(obj=>{if(obj instanceof T.Mesh)meshes.push(obj)})
    const parts=solidsFor(unit,meshes)
    for(const x of [25,-25,25]){
      const point=new T.Vector3(x,.42,0)
      layGun(main,main.yaw.parent!.matrixWorld,point,0)
      unit.root.updateMatrixWorld(true)
      if(x<0)assert.ok(main.yaw.position.y>mounts[0].y+.5)
      else assert.ok(mounts[0].equals(main.yaw.position))
      assert.ok(mounts[1].equals(aa.yaw.position)&&mounts[2].equals(chin.yaw.position))
      assert.equal(obstruction(parts,undefined,0,main,0,point),null)
    }
  }
})

for(const mounts of [
  ['massdriver','massdriver','heavyflak','heavyflak'],
  ['annihilator','annihilator','cannon','cannon'],
  ['doomsday','annihilator','heavyflak'],
  ['massdriver',null,'heavyflak','heavyflak'],
])test('Citadel '+mounts.join('/')+' keeps every bore clear on a moving split traverse',()=>{
  const guns=mounts.flatMap(id=>id?[MODULE_BY_ID.get(id)!]:[])
  for(const far of [false,true]){
    const unit=buildFoundryUnit({id:'split',name:'Citadel',chassis:'citadel',mobility:'megatracks',mounts},0,far,()=>new T.Mesh())
    unit.root.scale.setScalar(foundryScale(unit.S))
    const meshes:T.Mesh[]=[]
    unit.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(unit,meshes)
    // Include the trunnion stubs on the firing gun. They flank the
    // moving tubes and must not form a solid axle through either one.
    meshes.forEach((m,i)=>{if(m.name.startsWith('bearing'))parts.owner[i]=-1})
    const tip=new T.Vector3(),axis=new T.Vector3(),start=new T.Vector3()
    const count=Math.max(...unit.turrets.map(t=>t.muzzles.length))
    for(const degrees of [0,30,60,90,135,150,180,210,225,270,330]){
      const a=degrees*Math.PI/180
      for(const r of [5.5,6,7,8,12,16])for(const split of [false,true]){
        unit.animate(.141*degrees+r,.016,1,a)
        unit.root.updateMatrixWorld(true)
        for(let tube=0;tube<count;tube++){
          const targets=unit.turrets.map((t,i)=>{
            const gun=guns[i],arc=gun.projectile==='arc'
            const angle=split&&i%2?a+Math.PI:a
            const y=!gun.targetsGround||split&&gun.targetsAir?2.3:.42
            const at=new T.Vector3(r*Math.cos(angle),y,r*Math.sin(angle))
            if(arc)t.pitch.rotation.z=Math.atan(4*(1/r+.2))
            layGun(t,t.yaw.parent!.matrixWorld,at,tube,arc)
            t.yaw.updateMatrixWorld(true)
            return at
          })
          for(const [i,t] of unit.turrets.entries()){
            const id=[far,i,degrees,r,split,tube].join('/')
            const loc=t.muzzles[tube%t.muzzles.length].matrixWorld
            tip.setFromMatrixPosition(loc)
            axis.setFromMatrixColumn(loc,0).normalize()
            start.setFromMatrixPosition(t.pitch.matrixWorld)
            const back=start.sub(tip).dot(axis)
            start.copy(tip).addScaledVector(axis,back)
            // Even held orders pose the gun. Check the occupied tube all
            // the way back to the pin, including the lower AA apertures.
            assert.equal(obstacle(parts,undefined,i,start,tip)?.name,undefined,id)
            const arc=guns[i].projectile==='arc'
            if(!split&&r>=8&&degrees===(guns[i].targetsGround?0:180)){
              assert.equal(obstruction(parts,undefined,i,t,tube,targets[i],arc),null,id)
            }
            if(!arc&&!t.atStop){
              const delta=start.subVectors(targets[i],tip)
              if(delta.dot(axis)>0)assert.ok(delta.cross(axis).length()<1e-5,id)
            }
          }
        }
      }
    }
  }
})
