import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {trucks} from '../src/client/proto3d/foundry/truckGear.ts'
import {frameGuns} from '../src/shared/frames.ts'
import {MODULE_BY_ID} from '../src/shared/parts.ts'
import {fireOffsets} from '../src/shared/mountgeo.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {obstruction,obstacle,solidsFor} from '../src/client/render3d/bore-clearance.ts'

function build(gun:string,far=false){
  const u=buildFoundryUnit({id:'jackal',name:'Jackal',chassis:'jackal',mobility:'wheels',mounts:[gun,null]},0,far,()=>new T.Mesh())
  u.root.scale.setScalar(foundryScale(u.S))
  u.root.updateMatrixWorld(true)
  return u
}

test('Jackal wheel arches leave room for both front tires at full steering lock',()=>{
  const {radius,half,axles}=trucks.jackal
  for(const far of [false,true]){
    const unit=build('sniper',far)
    const hull=unit.body.getObjectByName('hull') as T.Mesh
    const parts=solidsFor(unit,[hull])
    const a=new T.Vector3(),b=new T.Vector3()
    for(const [x,z] of axles)for(const side of [-1,1])for(const turn of x>0?[-24,-12,0,12,24]:[0]){
      const lock=turn*Math.PI/180,c=Math.cos(lock),s=Math.sin(lock)
      // Sweep both shoulders and the middle of the tire. Each probe
      // spans its full width, not just the rim's centre plane.
      for(const r of [radius,radius*.71])for(let j=0;j<32;j++){
        const angle=j*Math.PI/16,dx=r*Math.cos(angle),dy=r*Math.sin(angle)
        const edge=(v:T.Vector3,d:number)=>v.set(x*unit.L+(dx*c-d*s)*unit.W,
          dy*unit.W,(side*z+dx*s+d*c)*unit.W).applyMatrix4(hull.matrixWorld)
        assert.ok(!obstacle(parts,undefined,0,edge(a,-half),edge(b,half)),[far,x,side,turn,r,j].join('/'))
      }
    }
  }
})

test('Jackal scans while stopped and elevates the rear shot over its moving sensor head',()=>{
  const u=build('sniper')
  const pivot=u.body.getObjectByName('jackalScanner')!
  const t=u.turrets[0]
  const home=t.yaw.position.clone()
  u.animate(.72,.016,0)
  assert.ok(pivot.rotation.y>.7)
  assert.ok(t.yaw.position.equals(home))
  assert.equal(t.yaw.rotation.y,0)
  const at=new T.Vector3(-6,.42,0)
  layGun(t,t.yaw.parent!.matrixWorld,at,0)
  assert.ok(t.yaw.position.y>home.y+.2)
  at.x=6
  layGun(t,t.yaw.parent!.matrixWorld,at,0)
  assert.ok(t.yaw.position.equals(home))
})

test('Jackal sights every permitted gun past both wheel arches, canopy and scanner',()=>{
  for(const gun of frameGuns('jackal',0))for(const far of [false,true]){
    const u=build(gun,far),t=u.turrets[0]
    const meshes:T.Mesh[]=[]
    u.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(u,meshes)
    meshes.forEach((m,i)=>{if(m.name==='bearing0')parts.owner[i]=-1})
    const origin=fireOffsets(u.design)[0]
    assert.ok(Math.abs(t.yaw.position.x-origin.x)<1e-6&&Math.abs(origin.x-.42)<1e-6)
    const heights=MODULE_BY_ID.get(gun)!.targetsAir?[.42,2.3]:[.42]
    for(const h of heights)for(let i=0;i<24;i++)for(const r of [2,3,6,12]){
      const a=i*Math.PI/12
      u.animate(a+.71*r,.016,1,a)
      u.root.updateMatrixWorld(true)
      const at=new T.Vector3(r*Math.cos(a),h,r*Math.sin(a))
      layGun(t,t.yaw.parent!.matrixWorld,at,0)
      t.yaw.updateMatrixWorld(true)
      const id=[gun,far,i,h,r].join('/')
      if(r>=3)assert.equal(obstruction(parts,undefined,0,t,0,at),null,id)
      const loc=t.muzzles[0].matrixWorld
      const tip=new T.Vector3().setFromMatrixPosition(loc)
      const pin=new T.Vector3().setFromMatrixPosition(t.pitch.matrixWorld)
      const radius=(t.boreDiameter??t.store?.diameter??.02)*u.root.scale.x*.5
      const edge=new T.Vector3().setFromMatrixColumn(loc,1).normalize().multiplyScalar(-radius)
      assert.equal(obstacle(parts,undefined,0,pin.add(edge),tip.add(edge))?.name,undefined,id)
      if(!t.atStop)assert.equal(obstacle(parts,undefined,0,tip,at)?.name,undefined,id)
    }
  }
})
