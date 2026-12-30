import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {carrierDucts,peregrineDuct} from '../src/client/proto3d/foundry/impeller.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'
import {fireOffsets} from '../src/shared/mountgeo.ts'
import {frameDrive} from '../src/shared/frames.ts'
import {CHASSIS_BY_ID,MODULE_BY_ID} from '../src/shared/parts.ts'

function build(id:string,guns:(string|null)[],far=false){
  const ch=CHASSIS_BY_ID.get(id)!
  const mounts=ch.mounts.map((_,i)=>guns[i]??null)
  const design={id,name:id,chassis:id,mobility:frameDrive(id),mounts}
  const u=buildFoundryUnit(design,0,far,()=>new T.Mesh())
  u.root.updateMatrixWorld(true)
  return u
}

test('hover impellers have an unobstructed flow path above the full blade sweep',()=>{
  for(const id of ['carrier','saucer']){
    const u=build(id,[id==='carrier'?'avenger':'tesla'])
    const hull=u.body.getObjectByName('hull') as T.Mesh
    const parts=solidsFor(u,[hull])
    for(const {x,y,z,r} of id==='carrier'?carrierDucts:[peregrineDuct]){
      for(const side of [-1,1])for(let j=0;j<24;j++)for(const k of [.243,.55,.805]){
        const a=j*Math.PI/12
        const start=new T.Vector3(x+k*r*Math.cos(a),y+.015,
          side*(z+k*r*Math.sin(a)*hull.scale.x/hull.scale.z)).applyMatrix4(hull.matrixWorld)
        const end=start.clone()
        end.y+=.12*hull.scale.y
        assert.ok(!obstacle(parts,undefined,0,start,end),id+' inlet '+x+' '+j+' '+k)
      }
    }
  }
})

const fits:[string,(string|null)[]][]=[
  ['carrier',['avenger','cannon']],['carrier',['skyfortress','flak']],
  ['carrier',[null,'sam']],['carrier',['missilebattery','flak']],
  ['dreadnought',['siegeplasma','cannon','cannon']],
  ['dreadnought',['skyfortress','heavyflak','heavyflak']],
  ['dreadnought',['avenger','cannon','heavyflak']],
  ['dreadnought',[null,'heavyflak','cannon']],
]
test('gravlift batteries use the same dorsal and ventral trunnions in simulation and battle',()=>{
  for(const [id,fit] of fits)for(const far of [false,true]){
    const u=build(id,fit,far)
    const offsets=fireOffsets(u.design)
    let i=0
    u.design.mounts.forEach((name,slot)=>{
      if(!name)return
      const p=u.body.worldToLocal(u.turrets[i++].pitch.getWorldPosition(new T.Vector3()))
      const anchor=offsets[slot]
      const label=id+' '+fit.join('/')+' '+slot
      assert.ok(Math.hypot(p.x-anchor.x,p.z-anchor.y)<1e-6,label)
      const aa=!MODULE_BY_ID.get(name)!.targetsGround
      assert.ok(aa?p.y>0:p.y<0,label)
    })
  }
})

test('paired batteries cover the bow and tail together with clear approach and retreat paths',()=>{
  for(const [id,fit] of fits)for(const far of [false,true]){
    const u=build(id,fit,far)
    const meshes:T.Mesh[]=[]
    u.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(u,meshes)
    const guns=fit.flatMap(key=>key?[MODULE_BY_ID.get(key)!]:[])
    u.root.position.y=id==='carrier'?2.3:2.6
    u.root.scale.setScalar(foundryScale(u.S))
    u.root.updateMatrixWorld(true)
    for(const angle of [0,.24,-.24,Math.PI,Math.PI-.24,Math.PI+.24]){
      const target=(i:number)=>{
        const ground=guns[i].targetsGround
        const r=ground?6:10
        return new T.Vector3(r*Math.cos(angle),ground?.42:3.3,r*Math.sin(angle))
      }
      for(const [i,g] of u.turrets.entries()){
        layGun(g,g.yaw.parent!.matrixWorld,target(i),0)
        g.yaw.updateMatrixWorld(true)
      }
      for(const [i,g] of u.turrets.entries()){
        const p=target(i)
        for(let j=0;j<g.muzzles.length;j++){
          layGun(g,g.yaw.parent!.matrixWorld,p,j)
          g.yaw.updateMatrixWorld(true)
          assert.equal(obstruction(parts,undefined,i,g,j,p),null,id+' '+fit.join('/')+' '+i+' '+j+' '+angle)
        }
      }
    }
  }
})
