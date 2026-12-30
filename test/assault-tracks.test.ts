import {artilleryPitch} from '../src/shared/sim/artillery.ts';
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {solidsFor,obstacle,obstruction} from '../src/client/render3d/bore-clearance.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'
import {fireOffsets} from '../src/shared/mountgeo.ts'
import {CHASSIS_BY_ID,MODULE_BY_ID} from '../src/shared/parts.ts'

function tracked(chassis:string,id:string,pair:boolean,far:boolean){
  const {mounts,footprint}=CHASSIS_BY_ID.get(chassis)!
  const d={id:'assault',name:'Assault',chassis,mobility:'treads',
    mounts:mounts.map((_,i)=>i===0||pair&&i===1?id:null)}
  const u=buildFoundryUnit(d,0,far,()=>new T.Mesh())
  const seats=fireOffsets(d)
  assert.equal(u.turrets.length,pair?2:1)
  for(const [i,t] of u.turrets.entries()){
    const p=t.pitch.getWorldPosition(new T.Vector3())
    assert.ok(Math.hypot(p.x-seats[i].x,p.z-seats[i].y)<1e-6,id+' axis')
    assert.equal(t.muzzles.length,id==='minigun'?6:id==='quad20'?4:id==='twin120'?2:1)
    for(const [tube,tip] of t.muzzles.entries())assert.equal(tip.parent,id==='minigun'?t.spin:id==='twin120'&&tube?t.second:t.recoil)
    assert.ok(t.boreDiameter && t.boreDiameter>0,id+' bore')
  }
  u.root.scale.setScalar(foundryScale(u.S))
  const box=new T.Box3().setFromObject(u.root,true)
  assert.ok(Math.max(-box.min.z,box.max.z)<=footprint![0]/2,chassis+' lane')
  assert.ok(Math.abs(box.min.y)<1e-6,chassis+' track contact')
  return u
}

// Include the lower tubes at oblique bearings. These pass just over the
// exposed drive housings and the moving wrist pins of the Riot's blade.
function traverse(chassis:string,id:string,pair:boolean,far:boolean,r:number,height=.42){
  const u=tracked(chassis,id,pair,far)
  const meshes:T.Mesh[]=[]
  u.root.traverse(o=>{if(o instanceof T.Mesh&&o.geometry.attributes.position)meshes.push(o)})
  const parts=solidsFor(u,meshes),arc=id==='grenade'
  // Include the trunnion casting, even though runtime clearance accepts
  // a gun inside its own socket. The lowest rotary flute passes close to
  // its slew race and two AA batteries converge around a common journal.
  const table=meshes.findIndex(m=>m.name==='bearing0')
  assert.ok(table>=0)
  parts.owner[table]=-1
  const sectors=id==='twin120'?64:16
  for(let j=0;j<sectors;j++)for(const [tube] of u.turrets[0].muzzles.entries()){
    const angle=j*2*Math.PI/sectors,p=new T.Vector3(r*Math.cos(angle),height,r*Math.sin(angle))
    u.animate(.29+.08*tube,.016,1,0)
    u.root.updateMatrixWorld(true)
    for(const t of u.turrets){
      if(arc)t.pitch.rotation.z=artilleryPitch(MODULE_BY_ID.get(id)!,r)
      if(chassis==='riot'&&t.spin)t.spin.rotation.x=angle*.73
      layGun(t,t.yaw.parent!.matrixWorld,p,tube,arc,t.spin)
      t.yaw.updateMatrixWorld(true)
    }
    for(const [i,t] of u.turrets.entries()){
      const m=t.muzzles[tube].matrixWorld
      const v=p.clone().sub(new T.Vector3().setFromMatrixPosition(m))
      const axis=new T.Vector3().setFromMatrixColumn(m,0)
      if(arc){v.y=0;axis.y=0}
      const tag=[id,i,j,tube,pair,far].join('/')
      if(chassis==='bastion' && u.turrets[0].atStop){
        assert.ok(Math.cos(angle)<.1,'lost front arc '+tag)
        continue
      }
      if(chassis==='riot'){
        // A low contact needs the slot over the plow. At broadside
        // range, or firing up, only the aft stop constrains the table.
        // The lead tube sits to port, shifting the paired arc by a sector.
        const close=!arc && height===.42 && r===2
        const held=close ? j>=3&&j<=13 : j>=(pair?5:6)&&j<=10
        const lead=u.turrets[0]
        assert.equal(lead.atStop,held,tag)
        if(held){
          assert.ok(obstruction(parts,undefined,0,lead,tube,p,arc),tag)
          const end=new T.Vector3().setFromMatrixPosition(m)
          const bore=new T.Vector3().setFromMatrixColumn(m,0).normalize()
          const pin=t.pitch.getWorldPosition(new T.Vector3())
          const back=pin.sub(end).dot(bore)
          assert.equal(obstacle(parts,undefined,i,pin.copy(end).addScaledVector(bore,back),end),null,tag)
          continue
        }
      }
      assert.ok(axis.normalize().dot(v.normalize())>.999999,tag)
      assert.equal(obstruction(parts,undefined,i,t,tube,p,arc),null,tag)
      if(chassis==='riot'&&t.host!==undefined){
        const end=new T.Vector3().setFromMatrixPosition(m)
        const start=new T.Vector3().setFromMatrixPosition(t.pitch.matrixWorld)
        const back=start.sub(end).dot(axis)
        start.copy(end).addScaledVector(axis,back)
        assert.equal(obstacle(parts,undefined,i,start,end)?.name,undefined,tag+' common journal')
      }
      if(chassis==='bastion'&&!pair&&tube===1){
        const jacket=t.muzzles[tube].position.y-.114
        const start=new T.Vector3(.201,jacket,0).applyMatrix4(t.pitch.matrixWorld)
        const end=new T.Vector3(.971,jacket,0).applyMatrix4(t.pitch.matrixWorld)
        assert.equal(obstacle(parts,undefined,i,start,end)?.name,undefined,tag+' lower jacket')
      }
    }
  }
}

test('Riot clears a two-cell bow shot and a broadside at full blade lift, and holds behind cover',()=>{
  for(const id of ['quad20','shotgun','flechette','grenade','tesla','minigun','concussion'])
    for(const pair of [false,true])for(const far of [true,false])for(const r of [2,3.5])traverse('riot',id,pair,far,r)
})

test('Riot converging AA tubes clear the common journal against low aircraft',()=>{
  for(const far of [true,false])traverse('riot','quad20',true,far,2,2.3)
})

test('Riot linked shoes and distant belt give the same ground datum under both gun pins',()=>{
  const near=tracked('riot','minigun',true,false)
  const far=tracked('riot','minigun',true,true)
  for(const [i,t] of near.turrets.entries()){
    const a=t.pitch.getWorldPosition(new T.Vector3())
    const b=far.turrets[i].pitch.getWorldPosition(new T.Vector3())
    assert.ok(a.distanceTo(b)<1e-6,'track LOD shifted gun '+i)
  }
})

test('Riot keeps both blade rams pinned as the plow rises above the leading sprockets',()=>{
  const u=tracked('riot','quad20',true,false)
  const blade=u.root.getObjectByName('splitter')!,slider=u.root.getObjectByName('piston')!
  const gear=u.root.getObjectByName('gear') as T.Mesh
  assert.ok(gear.geometry.attributes.drive)
  const toe=new T.Box3().setFromObject(blade,true).min.y
  let stroke=0
  for(const v of [0,.25,.5,.75,1]){
    u.animate(.2,.016,v)
    u.root.updateMatrixWorld(true)
    for(const z of [-1.251,1.251]){
      const pin=blade.localToWorld(new T.Vector3(.422,.052,z))
      const rod=slider.localToWorld(new T.Vector3(0,0,z))
      assert.ok(pin.distanceTo(rod)<1e-6)
    }
    if(!v)stroke=slider.parent!.position.x
  }
  assert.ok(stroke-slider.parent!.position.x>.03,'live actuator travel')
  assert.ok(new T.Box3().setFromObject(blade,true).min.y>toe+.07,'toe lift')
})

test('Bastion clears its idlers and intakes up to each broadside stop at four cells',()=>{
  for(const id of ['twin120','cannon75','autocannon','plasma'])
    for(const pair of [false,true])for(const far of [true,false])traverse('bastion',id,pair,far,4)
})

test('Bastion 120s have four independent open crowns and individually recoiling slides',()=>{
  for(const far of [false,true]){
    const u=tracked('bastion','twin120',true,far)
    const vent=u.root.getObjectByName('intakes')!
    const rest=new T.Box3().setFromObject(vent,true)
    u.animate(.2,.016,1)
    u.root.updateMatrixWorld(true)
    const full=new T.Box3().setFromObject(vent,true)
    assert.ok(full.max.y>rest.max.y+.06)
    const tips=u.turrets.flatMap(t=>t.muzzles)
    const at=(m:T.Object3D)=>m.getWorldPosition(new T.Vector3())
    const before=tips.map(at)
    const ray=new T.Raycaster()
    for(const [i,t] of u.turrets.entries())for(const [tube,tip] of t.muzzles.entries()){
      const k=i*2+tube
      const slide=u.root.getObjectByName(i+(tube?'slide2':'slide')) as T.Mesh
      assert.ok(Math.abs(new T.Box3().setFromObject(slide,true).max.x-at(tip).x)<1e-6)
      for(const h of [-.7,0,.7]){
        const radius=t.boreDiameter!*.5*u.root.scale.x
        ray.set(at(tip).add(new T.Vector3(.2,radius*h,0)),new T.Vector3(-1,0,0))
        const first=ray.intersectObject(slide)[0]
        const depth=(before[k].x-first.point.x)/u.root.scale.x
        // Both baffle windows must be ahead of the dark liner, at
        // station 868 on the 2.332-cell tube.
        assert.ok(Math.abs(depth-.132*2.332)<1e-5,'liner depth '+depth)
      }
      recoilKick(t,1,9,tube)
      recoilRelax(t,.035)
      for(const [j,m] of tips.entries()){
        const delta=before[j].x-at(m).x
        assert.ok(j===k?delta>.015:Math.abs(delta)<1e-6,'only slide '+k+' may move')
      }
      recoilRelax(t,1)
      assert.ok(at(tip).distanceTo(before[k])<1e-6)
    }
  }
})

test('the Bastion stacked guns meet their stops without lifting the table or striking the deck',()=>{
  const u=tracked('bastion','twin120',true,false)
  const meshes:T.Mesh[]=[]
  u.root.traverse(o=>{if(o instanceof T.Mesh&&o.geometry.attributes.position)meshes.push(o)})
  const parts=solidsFor(u,meshes)
  // Include the saddle. Its lower crosspiece is directly under the
  // recoiling jacket even when the top barrel is the active one.
  meshes.forEach((mesh,j)=>{if(mesh.name==='bearing0')parts.owner[j]=-1})
  const pin=u.turrets[0].yaw.position.clone()
  for(const r of [8,4,3,2.5,1.75])for(let j=0;j<24;j++)for(const tube of [0,1]){
    const a=j*Math.PI/12,target=new T.Vector3(r*Math.cos(a),.42,r*Math.sin(a))
    u.animate(.26*j,.016,1,a)
    u.root.updateMatrixWorld(true)
    for(const t of u.turrets){
      layGun(t,t.yaw.parent!.matrixWorld,target,tube)
      t.yaw.updateMatrixWorld(true)
    }
    const main=u.turrets[0]
    assert.ok(main.yaw.position.equals(pin))
    if(r>=4 && Math.cos(a)>.12) assert.ok(!main.atStop)
    if(j===12 || r===1.75) assert.ok(main.atStop)
    for(const [i,t] of u.turrets.entries()){
      // Sample the underside of the liner even when the TOP tube fires.
      const y=t.muzzles[1].position.y-.107
      const start=new T.Vector3(.201,y,0).applyMatrix4(t.pitch.matrixWorld)
      const end=new T.Vector3(2.33,y,0).applyMatrix4(t.pitch.matrixWorld)
      assert.equal(obstacle(parts,undefined,i,start,end)?.name,undefined,[r,j,tube,i].join('/'))
    }
  }
})
