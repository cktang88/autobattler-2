import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {deploy,exerciseMachinery} from './helpers/actuators.ts'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {frameDrive,frameGuns} from '../src/shared/frames.ts'
import {solidsFor,obstruction,obstacle} from '../src/client/render3d/bore-clearance.ts'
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

test('deployed cooling and survey gear clears each tube at both stops and blocks rearward fire',()=>{
  for(const id of ['mastiff','monitor'])for(const gun of frameGuns(id,0)){
    const truck=id==='mastiff'
    const mounts=truck?[gun,null,null]:[gun,'plateM','sensor']
    const rig=buildFoundryUnit({id,name:id,chassis:id,mobility:frameDrive(id),mounts},0,false,()=>new T.Mesh())
    rig.root.scale.setScalar(foundryScale(rig.S))
    const meshes:T.Mesh[]=[],channels=new Set<string>()
    rig.root.traverse(o=>{
      if(!(o instanceof T.Mesh)||!o.visible)return
      if(o.name==='hull'||o.name==='bearing0')deploy(o.geometry,channels)
      meshes.push(o)
    })
    assert.ok(channels.has('vent'),id+' did not open the cooling vanes')
    const parts=solidsFor(rig,meshes),t=rig.turrets[0],seat=t.yaw.position.clone()
    meshes.forEach((o,i)=>{if(o.name==='bearing0')parts.owner[i]=-1})
    const limit=truck?T.MathUtils.degToRad(115):1.92
    assert.deepEqual(t.sweep,[-limit,limit])
    const up=new T.Vector3(0,1,0)
    // The low Monitor shot needs over 2.5 cells to clear the sponson.
    // Its depression cam must still allow a taller target at that range.
    const ranges=truck?[[3,.42]]:[[2.5,.42],[2.5,.86],[4,.42]]
    for(const sign of [-1,1])for(const a of [Math.PI/2,limit,limit+.06,T.MathUtils.degToRad(truck?165:130)]){
      rig.animate(1,.04,1,sign*a)
      rig.root.updateMatrixWorld(true)
      const parent=t.yaw.parent!.matrixWorld,vertical=up.clone().transformDirection(parent)
      for(const [tube,tip] of t.muzzles.entries())for(const [r,h] of ranges){
        const tag=[id,gun,sign*a,tube,r,h].join('/')
        // Include the offset of the selected tube. Adjust altitude in
        // the bearing frame so suspension roll does not change traverse.
        const at=new T.Vector3(r/rig.root.scale.x,0,t.pitch.position.z+tip.position.z)
          .applyAxisAngle(up,-sign*a).add(seat).applyMatrix4(parent)
        at.addScaledVector(vertical,(h-at.y)/vertical.y)
        layGun(t,parent,at,tube)
        t.yaw.updateMatrixWorld(true)
        const held=a>limit||r===2.5&&h===.42
        assert.ok(t.yaw.position.equals(seat),tag)
        assert.ok(Math.abs(t.yaw.rotation.y+sign*Math.min(a,limit))<1e-6,tag)
        assert.equal(t.atStop,held,tag)
        const start=t.pitch.getWorldPosition(new T.Vector3()),end=tip.getWorldPosition(new T.Vector3())
        assert.equal(obstacle(parts,undefined,0,start,end),null,tag)
        const reason=obstruction(parts,undefined,0,t,tube,at)
        if(held)assert.ok(reason,tag)
        else {
          assert.equal(reason,null,tag)
          const axis=new T.Vector3().setFromMatrixColumn(tip.matrixWorld,0).normalize()
          assert.ok(axis.dot(at.sub(end).normalize())>.999999,tag)
        }
      }
    }
  }
})
