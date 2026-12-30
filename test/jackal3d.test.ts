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

function build(gun:string,far=false,id:keyof typeof trucks='jackal'){
  const u=buildFoundryUnit({id,name:id,chassis:id,mobility:'wheels',mounts:id==='jackal'?[gun,null]:[gun,null,null]},0,far,()=>new T.Mesh())
  u.root.scale.setScalar(foundryScale(u.S))
  u.root.updateMatrixWorld(true)
  return u
}

for(const id of ['jackal','mastiff'] as const)
test(id+' wheel arches clear every axle at full steering lock',()=>{
  const {radius,half,axles}=trucks[id]
  for(const far of [false,true]){
    const unit=build(id==='jackal'?'sniper':'gauss',far,id)
    const hull=unit.body.getObjectByName('hull') as T.Mesh
    const parts=solidsFor(unit,[hull])
    const a=new T.Vector3(),b=new T.Vector3()
    for(const [x,z] of axles)for(const side of [-1,1])for(const turn of x>0?[-24,-12,0,12,24]:[0]){
      const lock=turn*Math.PI/180*(id==='mastiff'&&x===axles[1][0]?.634:1),c=Math.cos(lock),s=Math.sin(lock)
      // Sweep both shoulders and the middle of the tire. Each probe
      // spans its full width, not just the rim's centre plane.
      for(const r of [radius,radius*.71])for(let j=0;j<72;j++){
        const angle=j*Math.PI/36,dx=r*Math.cos(angle),dy=r*Math.sin(angle)
        const edge=(v:T.Vector3,d:number)=>v.set(x*unit.L+(dx*c-d*s)*unit.W,
          dy*unit.W,(side*z+dx*s+d*c)*unit.W).applyMatrix4(hull.matrixWorld)
        assert.ok(!obstacle(parts,undefined,0,edge(a,-half),edge(b,half)),[far,x,side,turn,r,j].join('/'))
      }
    }
  }
})

test('Jackal scans independently and stops traverse before the aft sensor',()=>{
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
  assert.ok(t.yaw.position.equals(home))
  assert.ok(t.atStop && Math.abs(t.yaw.rotation.y)===2.48)
  at.x=6
  layGun(t,t.yaw.parent!.matrixWorld,at,0)
  assert.equal(t.atStop,false)
  assert.ok(t.yaw.position.equals(home))
})

for(const frame of ['jackal','mastiff'] as const)
test(frame+' sights each fitted barrel past both wheel arches, canopy and deck',()=>{
  for(const gun of frameGuns(frame,0))for(const far of [false,true]){
    const u=build(gun,far,frame),t=u.turrets[0]
    const meshes:T.Mesh[]=[]
    u.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(u,meshes)
    meshes.forEach((m,i)=>{if(m.name==='bearing0')parts.owner[i]=-1})
    const origin=fireOffsets(u.design)[0]
    assert.ok(Math.abs(t.yaw.position.x-origin.x)<1e-6&&Math.abs(origin.x-(frame==='jackal'?.42:.5))<1e-6)
    const seat=t.yaw.position.clone()
    const heights=MODULE_BY_ID.get(gun)!.targetsAir?[.42,2.3]:[.42]
    for(const h of heights)for(let i=0;i<24;i++)for(const r of [2,3,6,12]){
      const a=i*Math.PI/12
      u.animate(a+.71*r,.016,1,a)
      u.root.updateMatrixWorld(true)
      const at=new T.Vector3(r*Math.cos(a),h,r*Math.sin(a))
      layGun(t,t.yaw.parent!.matrixWorld,at,0)
      t.yaw.updateMatrixWorld(true)
      for(let k=0;k<t.muzzles.length;k++){
        const id=[gun,far,i,h,r,k].join('/')
        // At three cells the Mastiff's tall wheel arches screen a low
        // diagonal shot. The AA tube also needs room to elevate.
        assert.ok(t.yaw.position.equals(seat),id)
        if(r>=3){
          const sector=Math.min(i,24-i)
          const held=frame==='jackal'?sector>=10:
            sector>=8||r===3&&(h===2.3||sector===2||sector===3)
          assert.equal(t.atStop,held,id)
          if(held)assert.ok(obstruction(parts,undefined,0,t,k,at),id)
          else assert.equal(obstruction(parts,undefined,0,t,k,at),null,id)
        }
        const loc=t.muzzles[k].matrixWorld
        const tip=new T.Vector3().setFromMatrixPosition(loc)
        const pin=new T.Vector3().setFromMatrixPosition(t.pitch.matrixWorld)
        const radius=(t.boreDiameter??t.store?.diameter??.02)*u.root.scale.x*.5
        const edge=new T.Vector3().setFromMatrixColumn(loc,1).normalize().multiplyScalar(-radius)
        assert.equal(obstacle(parts,undefined,0,pin.add(edge),tip.add(edge))?.name,undefined,id)
        if(!t.atStop)assert.equal(obstacle(parts,undefined,0,tip,at)?.name,undefined,id)
      }
    }
  }
})

test('the Jackal AA breech can swing down into its well at high elevation',()=>{
  for(const far of [false,true]){
    const u=build('ac40',far),t=u.turrets[0]
    const parts=solidsFor(u,['hull','bearing0'].map(key=>u.root.getObjectByName(key) as T.Mesh))
    parts.owner.fill(-1)
    for(const [x,z] of [[.46,0],[.73,.08],[1.1,0],[.31,.58],[-.07,0]]){
      layGun(t,t.yaw.parent!.matrixWorld,new T.Vector3(x,2.3,z),0)
      t.yaw.updateMatrixWorld(true)
      assert.ok(t.pitch.rotation.z>.87)
      // Directly overhead and aft of the pin, the scanner blocks yaw.
      assert.equal(t.atStop,x<0)
      // Sweep the low end of the actual receiver, behind the elevation
      // pin. The ordinary muzzle-to-pin check cannot see this half.
      const p=new T.Vector3(),heel=new T.Vector3(0,Infinity,0)
      t.pitch.traverse(m=>{
        if(!(m instanceof T.Mesh)||!m.visible)return
        const pos=m.geometry.attributes.position
        for(let j=0;j<pos.count;j++){
          p.fromBufferAttribute(pos,j).applyMatrix4(m.matrixWorld)
          if(p.y<heel.y)heel.copy(p)
        }
      })
      assert.ok(Number.isFinite(heel.y))
      const tip=heel.clone()
      tip.y+=.065
      assert.equal(obstacle(parts,undefined,0,heel,tip)?.name,undefined,[far,x,z].join('/'))
    }
  }
})
