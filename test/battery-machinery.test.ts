import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { exerciseMachinery } from './helpers/actuators.ts'
import { buildFoundryUnit,foundryScale } from '../src/client/proto3d/foundry/index.ts'
import { layGun } from '../src/client/render3d/fireControl.ts'
import { obstruction,solidsFor } from '../src/client/render3d/bore-clearance.ts'

for(const [id,fit,drive] of [
  ['centipede','barrage,barrage','feed recoil spin'],
  ['centipede','mortar,mortar','feed recoil spin'],
  ['centipede','mlrs,mlrs','feed charge spin'],
  ['siegeplat','mlrs','charge spin'],
  ['siegeplat','barrage','feed recoil spin'],
  ['siegeplat','howitzer','feed recoil spin'],
  ['siegeplat','firebomb','feed recoil spin'],
  ['longarm','gauss','load feed recoil'],
  ['longarm','cannon','load feed recoil'],
  ['longarm','cruise','load charge'],
])test(id+' / '+fit+' clears the deployed loading gear and tracking head',()=>{
  exerciseMachinery(id,fit,'idle vent '+drive)
})

function spider(far:boolean,gun:string){
  const id='longarm'
  const rig=buildFoundryUnit({id,name:id,chassis:id,mobility:'spider',mounts:[gun]},0,far,()=>new T.Mesh())
  rig.root.scale.setScalar(foundryScale(rig.S))
  return rig
}

test('the direct-fire Longarm keeps a diagonal stance and pins the ankles and knees through a complete stride',()=>{
  for(const far of [false,true]){
    const u=spider(far,'cannon')
    const rest=new T.Box3().setFromObject(u.root,true)
    assert.ok(Math.max(-rest.min.z,rest.max.z)<=1,'pads overhang the two-cell lane')
    const legs=[0,1,2,3].map(i=>['joint','shin','shoe'].map(k=>u.root.getObjectByName(k+i)!))
    const point=(m:T.Object3D,p:T.Vector3)=>p.clone().applyMatrix4(m.matrixWorld)
    const knee=new T.Vector3(.214,.112,0),ankle=new T.Vector3(.299,-.166,0)
    const sole=new T.Vector3(.354,-.233,.039)
    const step=1/32/1.3
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4,previous=new Map<number,T.Vector3>()
      for(let k=0;k<33;k++){
        u.animate(k*step,step,1,a)
        u.root.updateMatrixWorld(true)
        const stance:number[]=[]
        for(const [i,[upper,lower,pad]] of legs.entries()){
          assert.ok(point(upper,knee).distanceTo(point(lower,knee))<1e-5,'open knee')
          assert.ok(point(lower,ankle).distanceTo(point(pad,ankle))<1e-5,'open ankle')
          const foot=point(pad,sole)
          assert.ok(foot.y>=-1e-6,'sole below ground')
          if(foot.y<1e-6){
            stance.push(i)
            const was=previous.get(i)
            if(was){
              const d=3.2*(.14+.17*u.S)*step
              assert.ok(foot.clone().sub(was).add(new T.Vector3(d*Math.cos(a),0,d*Math.sin(a))).length()<1e-5,'sliding pad')
            }
            previous.set(i,foot)
          }else previous.delete(i)
        }
        assert.ok(stance.length===4||stance.join('')==='03'||stance.join('')==='12','off balance')
      }
    }
  }
})

test('alternative Longarm batteries can track around both raised knees and hold inside the nose line',()=>{
  for(const gun of ['cannon','gauss','cruise'])for(const far of [false,true]){
    const u=spider(far,gun),t=u.turrets[0]
    const meshes:T.Mesh[]=[]
    u.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(u,meshes)
    meshes.forEach((m,i)=>{if(m.name==='bearing0')parts.owner[i]=-1})
    for(let i=0;i<36;i++){
      const a=i*Math.PI/18
      u.animate(i*.207,.016,1,a+.37)
      u.root.updateMatrixWorld(true)
      for(const r of [1,2.5,5.5,9,16]){
        const target=new T.Vector3(r*Math.cos(a),.42,r*Math.sin(a))
        for(let tube=0;tube<t.muzzles.length;tube++){
          layGun(t,t.yaw.parent!.matrixWorld,target,tube)
          t.yaw.updateMatrixWorld(true)
          if(gun==='cruise')assert.ok(t.pitch.rotation.z>0,'booster rail slopes into the chassis')
          const blocked=obstruction(parts,undefined,0,t,tube,target)
          if(r>=5.5||r===2.5&&i===0)assert.equal(blocked,null,[gun,r,i,tube,far].join('/'))
          if(r===1&&gun!=='cruise')assert.equal(blocked,'below depression stop')
        }
      }
    }
  }
})
