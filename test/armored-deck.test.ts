import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {frameDrive} from '../src/shared/frames.ts'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {solidsFor,obstacle} from '../src/client/render3d/bore-clearance.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {deploy} from './helpers/actuators.ts'

// Even when the target is too close to permit firing, the outside of
// the barrel must clear the physical deck while resting on its stop.
for(const [id,gun] of [['mastiff','gauss'],['warden','cannon']] as const)
test(id+' clears its periscopes and rear service covers at maximum depression',()=>{
  for(const far of [false,true]){
    const mounts=id==='mastiff'?[gun,null,null]:[gun,null]
    const rig=buildFoundryUnit({id,name:id,chassis:id,mobility:frameDrive(id),mounts},0,far,()=>new T.Mesh())
    rig.root.scale.setScalar(foundryScale(rig.S))
    const hull=rig.root.getObjectByName('hull') as T.Mesh
    deploy(hull.geometry,new Set())
    const parts=solidsFor(rig,[hull]),t=rig.turrets[0]
    const radius=.5*(t.boreDiameter??rig.W*.016)*rig.root.scale.x
    const at=new T.Vector3(),tip=new T.Vector3(),back=new T.Vector3(),axis=new T.Vector3()
    for(const angle of [0,12,27,43,142,144,146,180,214,216,218,317,333,348]){
      const a=T.MathUtils.degToRad(angle)
      rig.animate(angle*.141,.04,1,a)
      rig.root.updateMatrixWorld(true)
      at.set(.8*Math.cos(a),.42,.8*Math.sin(a))
      layGun(t,t.yaw.parent!.matrixWorld,at,0)
      t.yaw.updateMatrixWorld(true)
      const loc=t.muzzles[0].matrixWorld
      axis.setFromMatrixColumn(loc,0).normalize()
      tip.setFromMatrixColumn(loc,1).normalize().multiplyScalar(-radius)
        .add(new T.Vector3().setFromMatrixPosition(loc))
      const depth=back.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip).dot(axis)
      back.copy(tip).addScaledVector(axis,depth)
      assert.equal(obstacle(parts,undefined,0,back,tip)?.name,undefined,[id,far,angle].join('/'))
    }
  }
})
