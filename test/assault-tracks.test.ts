import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {solidsFor,obstruction} from '../src/client/render3d/bore-clearance.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {fireOffsets} from '../src/shared/mountgeo.ts'
import {CHASSIS_BY_ID} from '../src/shared/parts.ts'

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
    assert.equal(t.muzzles.length,id==='quad20'?4:id==='twin120'?2:1)
    for(const tip of t.muzzles)assert.equal(tip.parent,t.recoil)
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
function traverse(chassis:string,id:string,pair:boolean,far:boolean,r:number){
  const u=tracked(chassis,id,pair,far)
  const meshes:T.Mesh[]=[]
  u.root.traverse(o=>{if(o instanceof T.Mesh&&o.geometry.attributes.position)meshes.push(o)})
  const parts=solidsFor(u,meshes),arc=id==='grenade'
  for(let j=0;j<16;j++)for(const [tube] of u.turrets[0].muzzles.entries()){
    const angle=j*Math.PI/8,p=new T.Vector3(r*Math.cos(angle),.42,r*Math.sin(angle))
    u.animate(.29+.08*tube,.016,1,0)
    u.root.updateMatrixWorld(true)
    for(const t of u.turrets){
      if(arc)t.pitch.rotation.z=Math.atan(4*(1/r+.2))
      layGun(t,t.yaw.parent!.matrixWorld,p,tube,arc,t.spin)
      t.yaw.updateMatrixWorld(true)
    }
    for(const [i,t] of u.turrets.entries()){
      const m=t.muzzles[tube].matrixWorld
      const v=p.clone().sub(new T.Vector3().setFromMatrixPosition(m))
      const axis=new T.Vector3().setFromMatrixColumn(m,0)
      if(arc){v.y=0;axis.y=0}
      const tag=[id,i,j,tube,pair,far].join('/')
      assert.ok(axis.normalize().dot(v.normalize())>.999999,tag)
      assert.equal(obstruction(parts,undefined,i,t,tube,p,arc),null,tag)
    }
  }
}

test('Riot clears a low target at two cells on every bearing at full blade lift',()=>{
  for(const id of ['quad20','shotgun','flechette','grenade'])
    for(const pair of [false,true])for(const far of [true,false])traverse('riot',id,pair,far,2)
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
