import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts'
import { obstacle, obstruction, solidsFor } from '../src/client/render3d/bore-clearance.ts'
import { layGun } from '../src/client/render3d/fireControl.ts'
import { frameDrive, frameGuns } from '../src/shared/frames.ts'
import { fireOffsets } from '../src/shared/mountgeo.ts'

test('Lance pins agree with the simulation and the active tube clears both bearings through a stride',()=>{
  for(const main of [null,...frameGuns('lance',0)])for(const aux of [null,...frameGuns('lance',1)]){
    if(!main&&!aux)continue
    const design={id:'press',name:'Lance',chassis:'lance',mobility:frameDrive('lance'),mounts:[main,aux]}
    const fire=fireOffsets(design).filter((_,i)=>design.mounts[i])
    for(const far of [false,true]){
      const u=buildFoundryUnit(design,0,far,()=>new T.Mesh())
      const label=[main,aux,far].join('/')
      assert.equal(u.turrets.length,fire.length,label)
      for(const [i,t] of u.turrets.entries()){
        const pin=t.pitch.getWorldPosition(new T.Vector3())
        assert.ok(Math.hypot(pin.x-fire[i].x,pin.z-fire[i].y)<1e-6,label)
      }
      u.root.scale.setScalar(foundryScale(u.S))
      const box=new T.Box3().setFromObject(u.root,true)
      assert.ok(Math.max(-box.min.z,box.max.z)<=u.W/2,label)
      const meshes:T.Mesh[]=[]
      u.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
      const solids=solidsFor(u,meshes)
      // The live query skips a barrel's own trunnion. In this test both
      // moving saddles count as armor, including the AA cantilever.
      meshes.forEach((mesh,i)=>{if(mesh.name.startsWith('bearing'))solids.owner[i]=-1})
      const [lead,cover]=u.turrets
      const tip=new T.Vector3(),axis=new T.Vector3(),back=new T.Vector3()
      for(let step=0;step<16;step++){
        const a=Math.PI*step/8
        u.animate(step/16,.016,1,a)
        u.root.updateMatrixWorld(true)
        // Low aligned crossing, point blank, then an independent target
        // while the XL weapon rests at its depression stop.
        for(const [r,range,bearing] of [[6,6,a],[2,2,2*a],[2,18,2*a]]){
          for(let tube=0;tube<Math.max(lead.muzzles.length,cover?.muzzles.length??0);tube++){
            const aim=u.turrets.map((t,i)=>{
              const d=i?range:r,ang=i?bearing:a
              const y=(i?aux:main??aux)==='heavyflak'?2.3:.42
              const point=new T.Vector3(d*Math.cos(ang),y,d*Math.sin(ang))
              layGun(t,t.yaw.parent!.matrixWorld,point,tube)
              t.yaw.updateMatrixWorld(true)
              return point
            })
            for(const [i,t] of u.turrets.entries()){
              const context=[label,step,range,i,tube].join('/')
              const marker=t.muzzles[tube%t.muzzles.length].matrixWorld
              tip.setFromMatrixPosition(marker)
              axis.setFromMatrixColumn(marker,0).normalize()
              const length=back.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip).dot(axis)
              back.copy(tip).addScaledVector(axis,length)
              // Don't serialize the entire linked scene graph on failure.
              assert.equal(obstacle(solids,undefined,i,back,tip)?.name,undefined,context)
              if(r===6){
                // A retreating shin can mask the chin cannon's rear arc.
                // Its occupied barrel must still clear the entire rig.
                if(!i||aux!=='cannon'||Math.cos(a)>=0){
                  assert.equal(obstruction(solids,undefined,i,t,tube,aim[i]),null,context)
                }
                assert.ok(back.subVectors(aim[i],tip).cross(axis).length()<1e-5,context)
              }else if(i===0)assert.ok(t.atStop,context)
            }
          }
        }
      }
    }
  }
})
