import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { frameDrive } from '../src/shared/frames.ts'
import { CHASSIS, MODULE_BY_ID } from '../src/shared/parts.ts'
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts'
import { solidsFor, obstacle } from '../src/client/render3d/bore-clearance.ts'
import { layGun } from '../src/client/render3d/fireControl.ts'

// Apply the vertex shader's decoded full stroke to the actual baked
// assemblies. A clear shot through a cold chassis can be obstructed by
// the same part once a magazine opens or a recuperator extends.
function deploy(g:T.BufferGeometry,channels:Set<string>){
  const {machine:c,position:p}=g.attributes
  if(!c||!g.userData.actuators)return
  const families=['load','feed','recoil','charge','travel','idle','vent','spin']
  const v=new T.Vector3()
  for(let i=0;i<c.count;i++){
    const code=c.getX(i)
    if(code<8)continue
    channels.add(families[Math.floor((code-8)/4)])
    const a=c.getY(i)/2048,b=c.getZ(i)/2048,t=c.getW(i)/2048
    if(code%4===0){
      p.setXYZ(i,p.getX(i)+a,p.getY(i)+b,p.getZ(i)+t)
    }else{
      const j=code%4===2?1:0,k=code%4===1?1:2
      v.fromBufferAttribute(p,i)
      const u=v.getComponent(j)-a,w=v.getComponent(k)-b
      v.setComponent(j,a+u*Math.cos(t)-w*Math.sin(t))
      v.setComponent(k,b+u*Math.sin(t)+w*Math.cos(t))
      p.setXYZ(i,v.x,v.y,v.z)
    }
  }
  g.computeBoundingBox()
}

for(const [chassis,guns,extra] of [
  ['goliath','avenger,heavyflak',''],
  ['leviathan','siege240,siege240','feed spin'],
  ['broodmother','siege240,cannon',''],
  ['titan','annihilator,siegeplasma,cannon','load'],
  ['citadel','annihilator,annihilator,cannon,cannon',''],
  ['arachne','stormcore,stormtower,stormtower',''],
  ['lance','massdriver,heavyflak','feed'],
  ['monolith','stormtower,heavyflak','spin'],
  ['warlord',',twin30,twin30','feed'],
])test(chassis+' deployed machinery clears the bore walls on a moving chassis',()=>{
  const ids=guns.split(',')
  const mounts=CHASSIS.find(c=>c.id===chassis)!.mounts.map((_,i)=>ids[i]||null)
  const modules=mounts.flatMap(id=>id?[MODULE_BY_ID.get(id)!]:[])
  for(const far of [false,true]){
    const rig=buildFoundryUnit({id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts},0,far,()=>new T.Mesh())
    rig.root.scale.setScalar(foundryScale(rig.S))
    const meshes:T.Mesh[]=[],channels=new Set<string>()
    rig.root.traverse(o=>{
      if(!(o instanceof T.Mesh)||!o.visible)return
      meshes.push(o)
      if(o.name==='hull'||o.name.startsWith('bearing'))deploy(o.geometry,channels)
    })
    if(far)assert.equal(channels.size,0)
    else for(const family of ['vent','idle','recoil',...extra.split(' ').filter(Boolean)])
      assert.ok(channels.has(family),chassis+' missing '+family)
    const parts=solidsFor(rig,meshes)
    meshes.forEach((m,j)=>{if(m.name.startsWith('bearing'))parts.owner[j]=-1})
    const count=Math.max(...rig.turrets.map(t=>t.muzzles.length))
    for(const [angle,distance] of [[0,2.5],[54,5.5],[160,3.5],[200,5.5],[225,5.5],[295,16]]){
      const a=T.MathUtils.degToRad(angle)
      for(let tube=0;tube<count;tube++){
        rig.animate(angle*.141+tube*.25,.016,1,a)
        rig.root.updateMatrixWorld(true)
        for(const [i,t] of rig.turrets.entries()){
          if(t.fixed||!t.muzzles.length||t.muzzles[0].parent===t.yaw)continue
          const aim=new T.Vector3(distance*Math.cos(a),modules[i].targetsGround?.42:2.3,distance*Math.sin(a))
          if(t.spin)t.spin.rotation.x=angle*.213
          layGun(t,t.yaw.parent!.matrixWorld,aim,tube,false,t.spin)
          t.yaw.updateMatrixWorld(true)
        }
        for(const [i,t] of rig.turrets.entries()){
          if(t.fixed||tube>=t.muzzles.length||t.muzzles[tube].parent===t.yaw)continue
          const m=t.muzzles[tube].matrixWorld
          const axis=new T.Vector3().setFromMatrixColumn(m,0).normalize()
          const tip=new T.Vector3().setFromMatrixPosition(m)
          const back=new T.Vector3().setFromMatrixPosition(t.pitch.matrixWorld).sub(tip).dot(axis)
          const r=.5*(t.boreDiameter??rig.W*.016)*rig.root.scale.x
          for(const side of [0,1,-1,2,-2]){
            const end=new T.Vector3().setFromMatrixColumn(m,Math.abs(side)).normalize()
              .multiplyScalar(Math.sign(side)*r).add(tip)
            const start=end.clone().addScaledVector(axis,back)
            const hit=obstacle(parts,undefined,i,start,end)
            assert.equal(hit?.name,undefined,[guns,angle,distance,tube,far,side,i].join('/'))
          }
        }
      }
    }
  }
})
