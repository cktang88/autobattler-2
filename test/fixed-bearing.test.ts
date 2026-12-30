import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {frameDrive,frameGuns} from '../src/shared/frames.ts'
import {CHASSIS_BY_ID} from '../src/shared/parts.ts'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'
import {limitPitch} from '../src/client/proto3d/pitchStops.ts'

// Profile the actual jacket, muzzle brake and breech heel. A ray along
// the bore alone can pass while the lower slide is buried in the hood.
function underside(pitch:T.Object3D){
  const bins=new Map<number,T.Vector3>()
  const inverse=pitch.matrixWorld.clone().invert(),v=new T.Vector3()
  pitch.traverse(m=>{
    if(!(m instanceof T.Mesh))return
    const verts=m.geometry.attributes.position
    const frame=inverse.clone().multiply(m.matrixWorld)
    for(let j=0;j<verts.count;j++){
      v.fromBufferAttribute(verts,j).applyMatrix4(frame)
      const bin=Math.floor(v.x*8)
      if(!bins.has(bin)||bins.get(bin)!.y>v.y)bins.set(bin,v.clone())
    }
  })
  assert.ok(bins.size>12)
  return [...bins.values()]
}

for(const [id,arc] of [['mastiff',115],['bastion',95],['colossus',120]] as const)
test(id+' fixed race holds against the rear stop and sweeps its complete jacket past the hull',()=>{
  for(const gun of frameGuns(id,0))for(const count of id==='bastion'?[1,2]:[1]){
    const mounts=CHASSIS_BY_ID.get(id)!.mounts.map((_,i)=>i<count?gun:null)
    const u=buildFoundryUnit({id,name:id,chassis:id,mobility:frameDrive(id),mounts},0,false,()=>new T.Mesh())
    u.root.scale.setScalar(foundryScale(u.S))
    u.root.updateMatrixWorld(true)
    const meshes:T.Mesh[]=[]
    u.root.traverse(m=>{if(m instanceof T.Mesh&&m.name)meshes.push(m)})
    const parts=solidsFor(u,meshes)
    const deck=solidsFor(u,meshes.filter(m=>m.name==='hull'||m.name==='intakes'))
    const [main]=u.turrets
    assert.equal(u.turrets.length,count)
    const pins=u.turrets.map(t=>t.yaw.position.clone())
    const profile=u.turrets.map(t=>underside(t.pitch))
    const p=new T.Vector3(),to=new T.Vector3()
    const note=[id,gun,count].join('/')
    for(const [x,y,z] of [[-8,.42,0],[0,.42,8],[0,.42,-8],[5,.42,0],[6,2.3,0]]){
      const target=new T.Vector3(x,y,z)
      for(const [i,t] of u.turrets.entries()){
        layGun(t,t.yaw.parent!.matrixWorld,target,0)
        t.yaw.updateMatrixWorld(true)
        assert.ok(t.yaw.position.equals(pins[i]),note+' moved its pivot')
        if(x<0){
          assert.ok(main.atStop)
          assert.ok(Math.abs(Math.abs(main.yaw.rotation.y)-arc*Math.PI/180)<1e-6)
        }else{
          assert.equal(obstruction(parts,undefined,i,t,0,target),null,note+' to '+target.toArray())
          const tip=t.muzzles[0].matrixWorld
          const ray=new T.Ray(new T.Vector3().setFromMatrixPosition(tip),
            new T.Vector3().setFromMatrixColumn(tip,0).normalize())
          assert.ok(ray.distanceToPoint(target)<1e-6)
        }
      }
    }
    for(let degrees=-arc;degrees<=arc;degrees+=5){
      main.yaw.rotation.y=degrees*Math.PI/180
      for(const [i,t] of u.turrets.entries()){
        for(const want of [-1,1]){
          limitPitch(t,want)
          assert.ok(Math.abs(t.pitch.rotation.z)>.19)
          t.yaw.updateMatrixWorld(true)
          for(const v of profile[i]){
            p.copy(v).applyMatrix4(t.pitch.matrixWorld)
            to.copy(p)
            to.y+=.32
            assert.equal(obstacle(deck,undefined,i,p,to),null,note+' at '+degrees+'°')
          }
        }
      }
    }
  }
})
