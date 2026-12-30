import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { deploy, exerciseMachinery } from './helpers/actuators.ts'
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts'
import { layGun } from '../src/client/render3d/fireControl.ts'
import { obstacle, solidsFor } from '../src/client/render3d/bore-clearance.ts'

for(const gun of ['tesla','prism','gravity','flak']){
  test('Peregrine '+gun+' clears the open inlet vanes, trim tabs and extended fan guards',()=>{
    for(const fit of [gun,gun+','+gun])
      exerciseMachinery('saucer',fit,'idle vent travel load'+(gun==='flak'?' feed':''))
  })
}

// The inner objectives used to point through the opposite barrel at
// one cell. Include the sides of the aperture as well as the centre
// and also test the stop when a target briefly crosses under the bow.
for(const count of [1,2])test('Peregrine '+count+'× Prism tracks across the prow at minimum range',()=>{
  for(const far of [false,true]){
    const d={id:'optics',name:'Peregrine',chassis:'saucer',mobility:'hover',
      mounts:['prism',count===2?'prism':null,null]}
    const u=buildFoundryUnit(d,0,far,()=>new T.Mesh())
    u.root.scale.setScalar(foundryScale(u.S))
    const meshes:T.Mesh[]=[]
    u.root.traverse(o=>{
      if(!(o instanceof T.Mesh)||!o.visible)return
      if(o.name==='hull'||o.name==='bearing0')deploy(o.geometry,new Set())
      meshes.push(o)
    })
    const parts=solidsFor(u,meshes)
    meshes.forEach((m,i)=>{if(m.name==='bearing0')parts.owner[i]=-1})
    for(const d of [.72,1,1.48,1.52])for(const deg of [0,48,168,215,310]){
      const a=deg*Math.PI/180,at=new T.Vector3(d*Math.cos(a),.42,d*Math.sin(a))
      u.animate(.14*deg,.016,1,a)
      u.root.updateMatrixWorld(true)
      // Force the second head against its outer stop as well. The
      // tapered trunnion still has to clear the entire outer lens.
      for(const twist of count===1?[0]:[0,2.1])for(let tube=0;tube<3;tube++){
        for(const [i,t] of u.turrets.entries()){
          const split=i&&twist?new T.Vector3(d*Math.cos(a+twist),.42,d*Math.sin(a+twist)):at
          layGun(t,t.yaw.parent!.matrixWorld,split,tube)
          t.yaw.updateMatrixWorld(true)
        }
        for(const [i,t] of u.turrets.entries()){
          const diag=[far,d,deg,tube,i,twist].join('/')
          const held=d<1||i===1&&twist!==0
          assert.equal(t.atStop,held,diag)
          const m=t.muzzles[tube].matrixWorld
          const tip=new T.Vector3().setFromMatrixPosition(m)
          const axis=new T.Vector3().setFromMatrixColumn(m,0).normalize()
          if(!held)assert.ok(at.clone().sub(tip).normalize().dot(axis)>.999999,diag)
          const back=new T.Vector3().setFromMatrixPosition(t.pitch.matrixWorld).sub(tip).dot(axis)
          for(const k of [0,-1,1,-2,2]){
            const rim=new T.Vector3().setFromMatrixColumn(m,Math.abs(k)).normalize()
              .multiplyScalar(Math.sign(k)*t.boreDiameter!*.5*u.root.scale.x).add(tip)
            const start=rim.clone().addScaledVector(axis,back)
            assert.equal(obstacle(parts,undefined,i,start,rim)?.name,undefined,diag)
          }
        }
      }
    }
  }
})
