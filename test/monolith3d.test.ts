import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts'
import { obstacle, obstruction, solidsFor } from '../src/client/render3d/bore-clearance.ts'
import { layGun } from '../src/client/render3d/fireControl.ts'
import { frameDrive, frameGuns } from '../src/shared/frames.ts'
import { fireOffsets } from '../src/shared/mountgeo.ts'

test('Monolith trunnions match the sim and clear the moving knees, casemate and flak pedestal',()=>{
  for(const main of [null,...frameGuns('monolith',0)])for(const aux of [null,...frameGuns('monolith',1)]){
    const mounts=[main,aux],guns=mounts.filter(Boolean)
    if(!guns.length)continue
    const design={id:'keep',name:'Monolith',chassis:'monolith',mobility:frameDrive('monolith'),mounts}
    const pins=fireOffsets(design).filter((_,i)=>mounts[i])
    for(const far of [true,false]){
      const rig=buildFoundryUnit(design,0,far,()=>new T.Mesh())
      const label=[main,aux,far].join('/')
      assert.equal(rig.turrets.length,guns.length,label)
      for(const [i,t] of rig.turrets.entries()){
        const p=t.pitch.getWorldPosition(new T.Vector3())
        assert.ok(Math.hypot(p.x-pins[i].x,p.z-pins[i].y)<1e-6,label)
      }
      rig.root.scale.setScalar(foundryScale(rig.S))
      const mesh:T.Mesh[]=[]
      rig.root.traverse(m=>{if(m instanceof T.Mesh)mesh.push(m)})
      const parts=solidsFor(rig,mesh)
      // A sleeve cannot fold through its own rotating support either.
      mesh.forEach((m,i)=>{if(m.name.startsWith('bearing'))parts.owner[i]=-1})
      const tip=new T.Vector3(),axis=new T.Vector3(),back=new T.Vector3()
      const count=Math.max(...rig.turrets.map(t=>t.muzzles.length))
      for(let step=0;step<16;step++){
        const a=Math.PI*step/8
        rig.animate(step/16,.016,1,a)
        rig.root.updateMatrixWorld(true)
        // At six cells both pins should have a solution. Also turn the
        // lower gun across the advancing knee while the main gun dips.
        for(const [r,range,bearing] of [[6,6,a],[4,4,a],[2,3,2*a],[2,16,2*a]]){
          for(let tube=0;tube<count;tube++){
            const points=rig.turrets.map((t,i)=>{
              const d=i?range:r,theta=i?bearing:a
              const point=new T.Vector3(d*Math.cos(theta),guns[i]==='heavyflak'?2.3:.42,d*Math.sin(theta))
              if(t.spin)t.spin.rotation.x=.167*step
              layGun(t,t.yaw.parent!.matrixWorld,point,tube,false,t.spin)
              t.yaw.updateMatrixWorld(true)
              return point
            })
            for(const [i,t] of rig.turrets.entries()){
              if(guns[i]==='stormtower'||tube>=t.muzzles.length)continue
              const context=[label,step,range,i,tube].join('/')
              const marker=t.muzzles[tube].matrixWorld
              tip.setFromMatrixPosition(marker)
              axis.setFromMatrixColumn(marker,0).normalize()
              const distance=back.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip).dot(axis)
              back.copy(tip).addScaledVector(axis,distance)
              assert.equal(obstacle(parts,undefined,i,back,tip)?.name,undefined,context)
              const blocked=obstruction(parts,undefined,i,t,tube,points[i])
              if(!blocked)assert.ok(back.subVectors(points[i],tip).cross(axis).length()<1e-5,context)
              // A rearward target can hide behind a shin beyond the
              // chin muzzle. Its occupied barrel still has to clear.
              if(r===6&&(!i||aux!=='cannon'||Math.cos(a)>.5))assert.equal(blocked,null,context)
              if(r===2&&!i)assert.ok(t.atStop,context)
            }
          }
        }
      }
    }
  }
})
