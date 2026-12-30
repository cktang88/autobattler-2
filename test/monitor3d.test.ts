import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts'
import { monitorPads } from '../src/client/proto3d/foundry/repulsors.ts'
import { obstruction, obstacle, solidsFor } from '../src/client/render3d/bore-clearance.ts'
import { layGun } from '../src/client/render3d/fireControl.ts'
import { frameGuns } from '../src/shared/frames.ts'
import { fireOffsets } from '../src/shared/mountgeo.ts'

function build(gun:string,far=false){
  const d={id:'monitor',name:'Monitor',chassis:'monitor',mobility:'hover',mounts:[gun,'plateM','plateL']}
  const unit=buildFoundryUnit(d,0,far,()=>new T.Mesh())
  unit.root.updateMatrixWorld(true)
  return unit
}

test('Monitor rides on four separate gimbals, with its exit planes above ground through roll and heave',()=>{
  for(const far of [false,true]){
    const u=build('plasmaorb',far)
    const pads=u.body.getObjectsByProperty('name','vector')
    assert.equal(pads.length,4)
    u.root.scale.setScalar(foundryScale(u.S))
    for(let frame=0;frame<12;frame++){
      u.animate(.33*frame,.05,1)
      u.root.updateMatrixWorld(true)
      assert.ok(new T.Box3().setFromObject(u.root,true).min.y>.085)
      for(const [i,gimbal] of pads.entries()){
        const pad=monitorPads[i%2]
        assert.equal(gimbal.position.x,pad.x*u.L)
        assert.equal(Math.abs(gimbal.position.z),pad.z*u.W)
        const discharge=gimbal.localToWorld(new T.Vector3(0,-.043*u.W,0))
        assert.ok(Math.abs(discharge.y-pad.y*u.W*u.root.scale.x)<.045)
      }
    }
    assert.equal(new Set(pads.map(p=>p.rotation.z)).size,4)
  }
})

test('Monitor fires down the bow slot and across the guards but stops before the aft bridge',()=>{
  const ray=new T.Vector3(),goal=new T.Vector3(),start=new T.Vector3(),end=new T.Vector3()
  for(const gun of frameGuns('monitor',0))for(const far of [true,false]){
    const u=build(gun,far),t=u.turrets[0]
    const meshes:T.Mesh[]=[]
    u.root.traverse(m=>{if(m instanceof T.Mesh)meshes.push(m)})
    const solids=solidsFor(u,meshes)
    // Self-shadow the turret as well as the hull to catch interference
    // between the depressed tube and its own thrust ring.
    meshes.forEach((m,i)=>{if(m.name==='bearing0')solids.owner[i]=-1})
    const seat=t.yaw.position.clone()
    const origin=fireOffsets(u.design)[0]
    t.pitch.getWorldPosition(start)
    assert.ok(Math.hypot(start.x-origin.x,start.z-origin.y)<1e-6)
    u.root.scale.setScalar(foundryScale(u.S))
    for(let j=0;j<36;j++){
      const a=j*Math.PI/18
      u.animate(j*.119,.04,1)
      u.root.updateMatrixWorld(true)
      for(const [r,y] of [[2.5,.42],[3.5,.16],[6,.42],[10,2.3]]){
        goal.set(r*Math.cos(a),y,r*Math.sin(a))
        for(const [i,tip] of t.muzzles.entries()){
          const label=[gun,far,j,r,y,i].join('/')
          layGun(t,t.yaw.parent!.matrixWorld,goal,i)
          t.yaw.updateMatrixWorld(true)
          assert.ok(t.yaw.position.equals(seat),label)
          // A near shot has to clear the two sponsons. Outside that
          // pocket, all ten sectors either side of the bow stay live.
          const held=Math.min(j,36-j)>(r===2.5?3:r===3.5?4:10)
          assert.equal(t.atStop,held,label)
          tip.getWorldPosition(end)
          ray.setFromMatrixColumn(tip.matrixWorld,0).normalize()
          t.pitch.getWorldPosition(start)
          const length=start.sub(end).dot(ray)
          start.copy(end).addScaledVector(ray,length)
          assert.equal(obstacle(solids,undefined,0,start,end),null,label)
          if(held){
            assert.ok(obstruction(solids,undefined,0,t,i,goal),label)
            continue
          }
          assert.equal(obstruction(solids,undefined,0,t,i,goal),null,label)
          assert.ok(ray.dot(start.subVectors(goal,end).normalize())>.99999,label)
        }
      }
    }
  }
})
