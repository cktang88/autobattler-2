import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {recoilKick,recoilRelax} from '../src/client/proto3d/weapons3d.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {obstacle,solidsFor} from '../src/client/render3d/bore-clearance.ts'
import {deploy} from './helpers/actuators.ts'

function battery(id:string,far:boolean){
  return buildFoundryUnit({id,name:id,chassis:'riot',mobility:'treads',mounts:[id,id]},0,far,()=>new T.Mesh())
}

// The firing marker and VFX caliber have to describe the actual open
// face. A forward decoration, filled muzzle or capped low LOD all fail.
test('Riot installed bore diameters are measured at the moving crown',()=>{
  const bores:Record<string,number>={}
  for(const gun of ['shotgun','flechette','grenade','concussion'])for(const far of [false,true]){
    const rig=battery(gun,far)
    for(const [i,t] of rig.turrets.entries()){
      const tag=[gun,i,far].join('/')
      const tip=t.muzzles[0],slide=t.recoil.getObjectByName(i+'slide') as T.Mesh
      assert.equal(tip.parent,t.recoil)
      assert.ok(t.boreDiameter)
      const r=.5*t.boreDiameter
      const p=slide.geometry.getAttribute('position')
      let inner=Infinity,outer=0
      for(let j=0;j<p.count;j++){
        const x=p.getX(j)*slide.scale.x
        assert.ok(x<tip.position.x+1e-6,tag+' hardware ahead of bore')
        if(x<tip.position.x-1e-6) continue
        const radius=Math.hypot(p.getY(j)*slide.scale.y-tip.position.y,p.getZ(j)*slide.scale.z-tip.position.z)
        inner=Math.min(inner,radius)
        outer=Math.max(outer,radius)
      }
      assert.ok(Math.abs(inner-r)<1e-6,tag+' aperture')
      assert.ok(outer>1.1*r,tag+' missing crown')
      bores[gun]??=r
      assert.equal(bores[gun],r,tag+' changed caliber at LOD or paired mount')
      t.yaw.rotation.y=i?.22:1.3
      t.pitch.rotation.z=i?.31:-.18
      recoilKick(t)
      recoilRelax(t,.026)
      rig.root.updateMatrixWorld(true)
      const back=new T.Vector3(-1,0,0).transformDirection(tip.matrixWorld)
      const at=tip.getWorldPosition(new T.Vector3()).addScaledVector(back,-.05)
      const ray=new T.Raycaster(at.clone(),back)
      for(let k=0;k<4;k++){
        const up=new T.Vector3(0,Math.cos(k*Math.PI/2),Math.sin(k*Math.PI/2)).transformDirection(tip.matrixWorld)
        ray.ray.origin.copy(at).addScaledVector(up,r*.76)
        const core=ray.intersectObject(t.pitch,true)[0]
        assert.ok(core && core.distance>.05+2.5*r,tag+' bore sealed')
        ray.ray.origin.copy(at).addScaledVector(up,r*1.08)
        const lip=ray.intersectObject(t.pitch,true)[0]
        assert.ok(lip && Math.abs(lip.distance-.05)<1e-5,tag+' muzzle off center')
      }
    }
  }
  assert.ok(bores.flechette*2<bores.shotgun && bores.shotgun<bores.concussion)
})

test('Riot raised feeds, gunner sight and track covers clear the whole bore at the stop and contact',()=>{
  for(const gun of ['shotgun','flechette','minigun','quad20','concussion','tesla'])for(const far of [false,true]){
    const rig=battery(gun,far),meshes:T.Mesh[]=[]
    const channels=new Set<string>()
    rig.root.scale.setScalar(foundryScale(rig.S))
    rig.root.traverse(o=>{
      if(!(o instanceof T.Mesh) || !o.visible)return
      meshes.push(o)
      deploy(o.geometry,channels)
    })
    const parts=solidsFor(rig,meshes)
    const table=meshes.findIndex(m=>m.name==='bearing0')
    assert.notEqual(table,-1)
    parts.owner[table]=-1
    const seats=rig.turrets.map(t=>t.yaw.position.clone())
    for(const [degrees,range,held] of [
      [0,1,true],[0,1.5,false],[90,3,false],[140,1.5,true],[170,2,true],
      [180,2,true],[180,6,true],[230,2,true],[270,3,false],[280,1,true],[330,2.05,false],
    ] as const){
      const angle=T.MathUtils.degToRad(degrees)
      const point=new T.Vector3(Math.cos(angle)*range,.42,Math.sin(angle)*range)
      for(const [tube] of rig.turrets[0].muzzles.entries()){
        rig.animate(.141*degrees+tube*.25,.016,1,angle)
        rig.root.updateMatrixWorld(true)
        for(const [i,t] of rig.turrets.entries()){
          if(t.spin)t.spin.rotation.x=degrees*.213
          layGun(t,t.yaw.parent!.matrixWorld,point,tube,false,t.spin)
          t.yaw.updateMatrixWorld(true)
          assert.ok(t.yaw.position.equals(seats[i]))
          assert.equal(t.atStop,held,[gun,far,range,degrees,i,tube].join('/'))
        }
        for(const [i,t] of rig.turrets.entries()){
          const m=t.muzzles[tube].matrixWorld
          const tip=new T.Vector3().setFromMatrixPosition(m)
          const axis=new T.Vector3().setFromMatrixColumn(m,0).normalize()
          const back=new T.Vector3().setFromMatrixPosition(t.pitch.matrixWorld).sub(tip).dot(axis)
          for(const s of [0,1,-1,2,-2]){
            const u=new T.Vector3().setFromMatrixColumn(m,Math.abs(s)).normalize()
            const end=tip.clone().addScaledVector(u,Math.sign(s)*.5*t.boreDiameter!*rig.root.scale.x)
            const start=end.clone().addScaledVector(axis,back)
            const hit=obstacle(parts,undefined,i,start,end)
            assert.equal(hit?.name,undefined,[gun,far,range,degrees,tube,i,s].join('/'))
          }
        }
      }
    }
  }
})
