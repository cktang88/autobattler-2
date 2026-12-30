import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'
import {solidsFor,obstruction} from '../src/client/render3d/bore-clearance.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {MODULE_BY_ID} from '../src/shared/parts.ts'
import {artilleryPitch} from '../src/shared/sim/artillery.ts'

const cases=[['siegeplat','howitzer'],['siegeplat','barrage'],['centipede','barrage']] as const

test('field artillery serves each tube through an open muzzle on its moving bed',()=>{
  for(const [chassis,id] of cases)for(const far of [false,true]){
    const mounts=chassis==='centipede'?[id,id]:[id]
    const rig=buildFoundryUnit({id,name:id,chassis,mobility:'treads',mounts},0,far,()=>new T.Mesh())
    rig.root.scale.setScalar(foundryScale(rig.S))
    const tag=chassis+'/'+id+'/'+far
    for(const t of rig.turrets){
      const shot=t.muzzles[0],start=shot.getWorldPosition(new T.Vector3())
      assert.equal(t.muzzles.length,id==='barrage'?3:1,tag)
      recoilKick(t)
      recoilRelax(t,.043)
      assert.ok(shot.getWorldPosition(new T.Vector3()).distanceTo(start)>.015,tag+' missing recoil')
      rig.root.updateMatrixWorld(true)
      const r=t.boreDiameter!*rig.root.scale.x*.5
      for(const tip of t.muzzles){
        assert.equal(tip.parent,t.recoil)
        const back=new T.Vector3(-1,0,0).transformDirection(tip.matrixWorld)
        const up=new T.Vector3(0,1,0).transformDirection(tip.matrixWorld)
        const face=tip.getWorldPosition(new T.Vector3())
        const ray=new T.Raycaster(face.clone().addScaledVector(back,-r),back)
        const bore=ray.intersectObject(t.recoil,true)[0]
        assert.ok(bore && bore.distance>r*4,tag+' blocked bore')
        ray.ray.origin.addScaledVector(up,1.55*r)
        const lip=ray.intersectObject(t.recoil,true)[0]
        assert.ok(lip && Math.abs(lip.distance-r)<.0001,tag+' contact ahead of crown')
        // The last baffle must vent right through both cheeks. A dark
        // material over an unbroken cylinder could pass the bore check.
        const side=new T.Vector3(0,0,1).transformDirection(tip.matrixWorld)
        const reach=tip.position.x*rig.root.scale.x
        const port=face.clone().addScaledVector(back,reach*(id==='barrage'?.044:.035))
        ray.far=r*2.78
        for(const sign of [-1,1]){
          ray.set(port,side.clone().multiplyScalar(sign))
          assert.equal(ray.intersectObject(t.recoil,true).length,0,tag+' sealed side port')
        }
      }
      recoilRelax(t,.066)
      if(!far)assert.ok(t.action!.position.y<-.01,tag+' breech did not drop')
      recoilRelax(t,2)
      assert.ok(shot.getWorldPosition(new T.Vector3()).distanceTo(start)<1e-5)
    }
    const meshes:T.Mesh[]=[]
    rig.root.traverse(o=>{if(o instanceof T.Mesh&&o.geometry.attributes.position)meshes.push(o)})
    const solids=solidsFor(rig,meshes)
    for(let j=0;j<12;j++)for(const [tube] of rig.turrets[0].muzzles.entries()){
      const a=Math.PI*j/6,p=new T.Vector3(12*Math.cos(a),.46,12*Math.sin(a))
      rig.animate(.1*j,.05,1,0)
      rig.root.updateMatrixWorld(true)
      for(const t of rig.turrets){
        t.pitch.rotation.z=artilleryPitch(MODULE_BY_ID.get(id)!,12)
        layGun(t,t.yaw.parent!.matrixWorld,p,tube,true,t.spin)
        t.yaw.updateMatrixWorld(true)
      }
      for(const [i,t] of rig.turrets.entries()){
        assert.equal(obstruction(solids,undefined,i,t,tube,p,true),null,tag+' tube '+tube+' at '+j)
      }
    }
  }
})
