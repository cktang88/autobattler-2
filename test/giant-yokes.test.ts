import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {frameDrive} from '../src/shared/frames.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {obstacle,solidsFor} from '../src/client/render3d/bore-clearance.ts'

// The live fire gate deliberately ignores the shared trunnion inside the
// breech. A pin that extends too far through a fork can still pierce a side
// tube even when there is a clear line from the muzzle to the target.
const fits:[string,string[]][]=[
  ['titan',['stormcore','missilebattery','heavyflak']],
  ['monolith',['stormtower','heavyflak']],
  ['arachne',['stormcore','avenger','stormtower']],
  ['arachne',['stormcore','stormtower','avenger']]
]

test('shoulder journals clear launch cells, rotary barrel walls and the flak cluster at full depression',()=>{
  const tip=new T.Vector3(),axis=new T.Vector3(),pin=new T.Vector3(),offset=new T.Vector3()
  const start=new T.Vector3(),end=new T.Vector3()
  for(const [chassis,mounts] of fits)for(const far of [false,true]){
    const u=buildFoundryUnit({id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts},0,far,()=>new T.Mesh())
    u.root.scale.setScalar(foundryScale(u.S))
    const meshes:T.Mesh[]=[]
    u.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(u,meshes)
    meshes.forEach((m,i)=>{if(m.name.startsWith('bearing'))parts.owner[i]=-1})
    const count=Math.max(...u.turrets.map(t=>t.muzzles.length))
    for(const deg of [0,135,180,195,260])for(const r of [2.5,3.5,7,16]){
      const a=deg*Math.PI/180
      const target=new T.Vector3(r*Math.cos(a),.42,r*Math.sin(a))
      u.animate(a,.016,1,a)
      u.root.updateMatrixWorld(true)
      for(let tube=0;tube<count;tube++){
        for(const t of u.turrets){
          if(t.spin)t.spin.rotation.x=deg*.213
          layGun(t,t.yaw.parent!.matrixWorld,target,tube%t.muzzles.length,false,t.spin)
          t.yaw.updateMatrixWorld(true)
        }
        for(const [i,t] of u.turrets.entries()){
          if(!i||tube>=t.muzzles.length)continue
          const id=[chassis,mounts[i],far,deg,r,tube].join('/')
          const loc=t.muzzles[tube].matrixWorld
          tip.setFromMatrixPosition(loc)
          axis.setFromMatrixColumn(loc,0).normalize()
          const back=pin.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip).dot(axis)
          pin.copy(tip).addScaledVector(axis,back)
          const radius=.5*(t.boreDiameter??t.store?.diameter??u.W*.016)*u.root.scale.x
          for(const d of [0,1,-1,2,-2]){
            offset.setFromMatrixColumn(loc,Math.abs(d)).normalize().multiplyScalar(Math.sign(d)*radius)
            start.copy(pin).add(offset)
            end.copy(tip).add(offset)
            assert.equal(obstacle(parts,undefined,i,start,end)?.name,undefined,id+' wall '+d)
          }
        }
      }
    }
  }
})
