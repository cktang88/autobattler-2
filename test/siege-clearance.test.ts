import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts'
import { obstacle, obstruction, solidsFor } from '../src/client/render3d/bore-clearance.ts'
import { layGun } from '../src/client/render3d/fireControl.ts'
import { MODULE_BY_ID } from '../src/shared/parts.ts'

for(const [chassis,...mounts] of [
  ['goliath','avenger','tesla'],
  ['goliath','avenger','heavyflak'],
  ['goliath','skyfortress','heavyflak'],
  ['goliath','inferno','tesla'],
  ['leviathan','siege240','siege240'],
  ['leviathan','missilebattery','missilebattery'],
  ['leviathan','siege240','missilebattery'],
])test(chassis+' '+mounts.join('/')+' clears both guns and the deck while acquiring a close target',()=>{
  const mods=mounts.map(m=>MODULE_BY_ID.get(m)!)
  for(const far of [true,false]){
    const u=buildFoundryUnit({id:chassis,name:chassis,chassis,mobility:'megatracks',mounts},0,far,()=>new T.Mesh())
    const meshes:T.Mesh[]=[]
    u.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(u,meshes)
    // Include each gun's own saddle. The bottom rotor tube or the lower
    // row of a cassette can be inside a race even with a free centreline.
    meshes.forEach((m,i)=>{if(m.name.startsWith('bearing'))parts.owner[i]=-1})
    u.root.scale.setScalar(foundryScale(u.S))
    const tip=new T.Vector3(),back=new T.Vector3(),axis=new T.Vector3()
    const count=Math.max(...u.turrets.map(t=>t.muzzles.length))
    for(const angle of [0,20,35,45,90,135,150,180,210,310]){
      const a=angle*Math.PI/180
      u.animate(.141*angle,.1,0)
      u.root.updateMatrixWorld(true)
      // The sister can be ordered to the opposite limit of the common
      // saddle even when the lead weapon has a clear shot straight ahead.
      for(const [r,split] of [[.5,0],[2,0],[2.5,0],[3.5,0],[6,0],[12,0],[12,-.8],[3,.8]])for(const air of [false,true]){
        if(air&&!mods.some(m=>m.targetsAir&&m.targetsGround))continue
        for(let tube=0;tube<count;tube++){
          const targets=u.turrets.map((t,i)=>{
            const m=mods[i],k=tube%t.muzzles.length
            const y=(!m.targetsGround||air&&m.targetsAir)?2.3:.42
            const bearing=t.host===undefined?a:a+split
            const at=new T.Vector3(r*Math.cos(bearing),y,r*Math.sin(bearing))
            if(t.spin)t.spin.rotation.x=angle*.213
            const rotor=t.muzzles[k].parent===t.spin?t.spin:undefined
            layGun(t,t.yaw.parent!.matrixWorld,at,k,false,rotor)
            t.yaw.updateMatrixWorld(true)
            return at
          })
          for(const [i,t] of u.turrets.entries()){
            const k=tube%t.muzzles.length,loc=t.muzzles[k].matrixWorld
            const label=[far,i,angle,r,split,targets[i].y,k].join('/')
            tip.setFromMatrixPosition(loc)
            axis.setFromMatrixColumn(loc,0).normalize()
            const length=back.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip).dot(axis)
            back.copy(tip).addScaledVector(axis,length)
            // A blocked order still poses the weapon. No tube may fold
            // through the other gun or the hull even while held at a stop.
            assert.equal(obstacle(parts,undefined,i,back,tip)?.name,undefined,label)
            if(!split&&r>=6){
              assert.ok(!t.atStop,label)
              assert.ok(back.subVectors(targets[i],tip).cross(axis).length()<1e-5,label)
              if(angle===0)assert.equal(obstruction(parts,undefined,i,t,k,targets[i]),null,label)
            }
          }
        }
      }
    }
  }
})
