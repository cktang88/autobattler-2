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
        const start=new T.Vector3(x+k*r*Math.cos(a),y+.003,
          side*(z+k*r*Math.sin(a)*hull.scale.x/hull.scale.z)).applyMatrix4(hull.matrixWorld)
        const end=start.clone()
        end.y+=.12*hull.scale.y
        assert.ok(!obstacle(parts,undefined,0,start,end),id+' inlet '+x+' '+j+' '+k)
      }
    }
  }
})

test('Dreadnought thrust vanes vector independently without translating their pivots',()=>{
  const fit=['siegeplasma','cannon','cannon']
  const ship=build('dreadnought',fit)
  const vanes=ship.body.getObjectsByProperty('name','vector')
  assert.equal(vanes.length,4)
  const hinges=vanes.map(v=>v.position.clone())
  ship.animate(0,.05,0)
  const idle=vanes.map(v=>v.rotation.z)
  ship.animate(.83,.05,1)
  vanes.forEach((v,i)=>{
    assert.ok(v.position.equals(hinges[i]))
    assert.ok(Math.abs(v.rotation.z-idle[i])>.04)
    assert.ok(v.position.y<0)
  })
  assert.equal(new Set(vanes.map(v=>v.rotation.z)).size,4)
  const distant=build('dreadnought',fit,true)
  assert.equal(distant.body.getObjectsByProperty('name','vector').length,0)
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

test('the carrier projects its primary past the bow and both chin stations clear a crossing target',()=>{
  for(const primary of ['avenger','missilebattery'])for(const secondary of ['cannon','sam'])for(const far of [false,true]){
    const u=build('carrier',[primary,secondary],far)
    const meshes:T.Mesh[]=[]
    u.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(u,meshes)
    const tip=u.turrets[0].muzzles[0].getWorldPosition(new T.Vector3())
    assert.ok(tip.x>.535*u.L && tip.y<0,primary+' hidden under the deck')
    u.root.position.y=2.3
    u.root.scale.setScalar(foundryScale(u.S))
    u.root.updateMatrixWorld(true)
    for(const range of [4,8,12])for(let j=0;j<24;j++){
      const a=j*Math.PI/12
      const point=new T.Vector3(range*Math.cos(a),.37,range*Math.sin(a))
      for(const t of u.turrets){
        layGun(t,t.yaw.parent!.matrixWorld,point,0)
        t.yaw.updateMatrixWorld(true)
      }
      for(const [i,t] of u.turrets.entries())
        assert.equal(obstruction(parts,undefined,i,t,0,point),null,primary+'/'+secondary+' '+i+' '+range+' '+j)
    }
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

test('airship tubes stay outside the keel, adjacent batteries and their own trunnions',()=>{
  for(const [id,guns] of [
    ['carrier',['avenger','sam']],['carrier',['missilebattery','sam']],
    ['carrier',['skyfortress','flak']],['dreadnought',['skyfortress','heavyflak','heavyflak']],
    ['dreadnought',['avenger','cannon','cannon']],
  ] as [string,string[]][])for(const far of [false,true]){
    const u=build(id,guns,far)
    const meshes:T.Mesh[]=[]
    u.root.traverse(part=>{ if(part instanceof T.Mesh)meshes.push(part) })
    const parts=solidsFor(u,meshes)
    // A wide rack can fit the external shell while its top row fires
    // into the yoke. Include the yaw assembly in the occupied-bore test.
    meshes.forEach((m,i)=>{if(m.name.startsWith('bearing'))parts.owner[i]=-1})
    u.root.position.y=id==='carrier'?2.3:2.6
    u.root.scale.setScalar(foundryScale(u.S))
    u.root.updateMatrixWorld(true)
    const start=new T.Vector3(),tip=new T.Vector3(),axis=new T.Vector3()
    for(const radius of [3,4,6,12])for(let j=0;j<24;j++){
      const yaw=j*Math.PI/12
      const targets=guns.map(key=>{
        const m=MODULE_BY_ID.get(key)!
        const y=radius===12?(m.targetsGround?.37:3.3):m.targetsAir?2.3:.42
        return new T.Vector3(radius*Math.cos(yaw),y,radius*Math.sin(yaw))
      })
      for(const [i,t] of u.turrets.entries()){
        layGun(t,t.yaw.parent!.matrixWorld,targets[i],0)
        t.yaw.updateMatrixWorld(true)
      }
      for(const [i,t] of u.turrets.entries()){
        const target=targets[i]
        for(const [tube,muzzle] of t.muzzles.entries()){
          const rotor=t.spin && muzzle.parent===t.spin ? t.spin : undefined
          layGun(t,t.yaw.parent!.matrixWorld,target,tube,false,rotor)
          t.yaw.updateMatrixWorld(true)
          // Fire can be held if another weapon masks the target. The
          // occupied segment up to each aperture must always be clear.
          tip.setFromMatrixPosition(muzzle.matrixWorld)
          axis.setFromMatrixColumn(muzzle.matrixWorld,0).normalize()
          start.setFromMatrixPosition(t.pitch.matrixWorld).sub(tip)
          const reach=start.dot(axis)
          start.copy(tip).addScaledVector(axis,reach)
          const conflict=obstacle(parts,undefined,i,start,tip)
          assert.equal(conflict?.name,undefined,guns[i]+' tube '+tube+' at '+j*15+' degrees')
        }
        layGun(t,t.yaw.parent!.matrixWorld,target,0)
        t.yaw.updateMatrixWorld(true)
      }
    }
  }
})
