import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {deploy,exerciseMachinery} from './helpers/actuators.ts'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {frameDrive,frameGuns} from '../src/shared/frames.ts'
import {solidsFor,obstruction} from '../src/client/render3d/bore-clearance.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'

// Sweep the actual installed weapons with the controls at full stroke,
// including across the rear impellers and over both powered side bays.
for(const [id,gear,fits] of [
  ['mastiff','feed vent spin idle',['gauss','cannon','railgun','twin120']],
  ['monitor','vent recoil charge idle',['plasmaorb','arclance','voidlance','plasmaorb,plateM,sensor']],
  ['petrel','travel recoil vent charge',['laser','ac20','stungun']],
] as const)for(const fit of fits)test(id+' / '+fit+' traverses with the auxiliary drives deployed',()=>{
  exerciseMachinery(id,fit,gear)
})

test('fully open cooling and survey equipment clears the close stern sector',()=>{
  for(const id of ['mastiff','monitor'])for(const gun of frameGuns(id,0)){
    const truck=id==='mastiff'
    const mounts=truck?[gun,null,null]:[gun,'plateM','sensor']
    const rig=buildFoundryUnit({id,name:id,chassis:id,mobility:frameDrive(id),mounts},0,false,()=>new T.Mesh())
    rig.root.scale.setScalar(foundryScale(rig.S))
    const meshes:T.Mesh[]=[]
    rig.root.traverse(o=>{
      if(!(o instanceof T.Mesh)||!o.visible)return
      if(o.name==='hull')deploy(o.geometry,new Set())
      meshes.push(o)
    })
    const parts=solidsFor(rig,meshes),t=rig.turrets[0]
    for(const angle of truck?[165,180,195]:[130,180,230]){
      const a=T.MathUtils.degToRad(angle),r=truck?3:2.5
      const at=new T.Vector3(r*Math.cos(a),.42,r*Math.sin(a))
      rig.animate(1,.04,1,a)
      rig.root.updateMatrixWorld(true)
      for(const [tube] of t.muzzles.entries()){
        layGun(t,t.yaw.parent!.matrixWorld,at,tube)
        t.yaw.updateMatrixWorld(true)
        assert.equal(obstruction(parts,undefined,0,t,tube,at),null,[id,gun,angle,tube].join('/'))
      }
    }
  }
})
