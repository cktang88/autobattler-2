import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts'
import {wheelStops} from '../src/client/proto3d/foundry/chassis.ts'
import {layGun} from '../src/client/render3d/fireControl.ts'
import {obstacle,obstruction,solidsFor} from '../src/client/render3d/bore-clearance.ts'
import {deploy} from './helpers/actuators.ts'
import {frameGuns} from '../src/shared/frames.ts'
import {MODULE_BY_ID} from '../src/shared/parts.ts'

const scout=(gun:string,far:boolean)=>buildFoundryUnit({
  id:'scout',name:'Scout',chassis:'scout',mobility:'wheels',mounts:[gun],
},0,far,()=>new T.Mesh())

test('Scout mudguards follow the tread crown with room to steer on both locks',()=>{
  for(const far of [false,true]){
    const unit=scout('ram',far)
    unit.root.updateMatrixWorld(true)
    const hull=unit.root.getObjectByName('hull') as T.Mesh
    const pose=unit.body.matrixWorld.clone().invert().multiply(hull.matrixWorld)
    const pos=hull.geometry.attributes.position
    const point=new T.Vector3()
    for(const axle of wheelStops.scout)for(const side of [-1,1]){
      const z=.419*side
      for(const lock of axle>0?[-.37,0,.37]:[0]){
        // Invert the Ackermann rotation from the running-gear shader.
        const a=Math.atan2(Math.sin(lock),Math.cos(lock)-z*.72*Math.sin(lock))
        const c=Math.cos(a),s=Math.sin(a)
        let gap=Infinity
        for(let i=0;i<pos.count;i++){
          point.fromBufferAttribute(pos,i).applyMatrix4(pose)
          const dx=point.x-axle,dz=point.z-z
          if(Math.abs(c*dz-s*dx)>.07)continue
          const radial=Math.hypot(c*dx+s*dz,point.y+.049)
          gap=Math.min(gap,radial-.133)
        }
        assert.ok(gap>.01&&gap<.05,[far,axle,side,lock,gap].join('/'))
      }
    }
  }
})

test('Scout roof station clears the shoulders on every traverse',()=>{
  for(const gun of frameGuns('scout',0))for(const far of [false,true]){
    if(MODULE_BY_ID.get(gun)!.projectile==='melee')continue
    const unit=scout(gun,far)
    unit.root.scale.setScalar(foundryScale(unit.S))
    unit.root.updateMatrixWorld(true)
    const meshes:T.Mesh[]=[]
    unit.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)})
    const parts=solidsFor(unit,meshes)
    const t=unit.turrets[0]
    for(const [tube] of t.muzzles.entries())for(let i=0;i<16;i++)for(const r of [.5,3,12]){
      const a=i*Math.PI/8
      const target=new T.Vector3(r*Math.cos(a),.42,r*Math.sin(a))
      layGun(t,t.yaw.parent!.matrixWorld,target,tube)
      t.yaw.updateMatrixWorld(true)
      assert.equal(obstruction(parts,undefined,0,t,tube,target),null,[gun,far,tube,r,i].join('/'))
    }
  }
})

test('Scout receiver and barrel clear the roof, deployed scoops and wheel arches on both stops',()=>{
  const v=new T.Vector3(),above=new T.Vector3(),bottom=new T.Vector3()
  for(const gun of frameGuns('scout',0))for(const far of [false,true]){
    if(MODULE_BY_ID.get(gun)!.projectile==='melee')continue
    const rig=scout(gun,far),t=rig.turrets[0]
    const hull=rig.root.getObjectByName('hull') as T.Mesh
    deploy(hull.geometry,new Set())
    const deck=solidsFor(rig,[hull]),rest=t.yaw.position.clone()
    rig.root.scale.setScalar(foundryScale(rig.S))
    rig.root.updateMatrixWorld(true)
    for(const angle of [-157,-126,-55,0,55,90,126,157,180]){
      const a=angle*Math.PI/180,aim=new T.Vector3(.5*Math.cos(a),.21,.5*Math.sin(a))
      const info=[gun,angle,far].join('/')
      layGun(t,t.yaw.parent!.matrixWorld,aim,0)
      assert.ok(!t.atStop,info+' masked a low target')
      for(const height of [0,3.05]){
        layGun(t,t.yaw.parent!.matrixWorld,aim.setY(height),0)
        t.yaw.updateMatrixWorld(true)
        assert.ok(t.yaw.position.equals(rest),info+' bearing moved')
        assert.ok(height?t.pitch.rotation.z>1.36:t.pitch.rotation.z<-.22,info+' short stroke')
        // A clear bore can hide a clipped heel on a high shot. Probe
        // the underside of each moving piece, all the way to the pin.
        const underside=new Map<number,T.Vector3>()
        t.pitch.traverse(mesh=>{
          if(!(mesh instanceof T.Mesh))return
          const points=mesh.geometry.attributes.position
          for(let i=0;i<points.count;i++){
            v.fromBufferAttribute(points,i).applyMatrix4(mesh.matrixWorld)
            const key=Math.round(v.x*48)*256+Math.round(v.z*48)
            if(v.y<(underside.get(key)?.y??Infinity))underside.set(key,v.clone())
          }
        })
        assert.ok(underside.size>0)
        for(const point of underside.values()){
          above.copy(point).setY(1)
          bottom.copy(point).y-=.002
          assert.ok(!obstacle(deck,undefined,0,above,bottom),info+' touches the roof at '+height)
        }
      }
    }
  }
})
