import * as T from 'three'
import type { Design,ModuleDef } from '../../../shared/types.ts'
import type { Unit3D } from '../units3d.ts'
import type { Turret } from '../weapons3d.ts'
import { cast } from './metal.ts'
import { jackGun } from './jackgun.ts'
import { jackLegs } from './jacklegs.ts'
import { saddle } from './saddle.ts'

export function artilleryWalker(design:Design,team:0|1,far:boolean,L:number,W:number,S:number,
  mods:ModuleDef[],primary:ModuleDef,shot:Turret['shot'],shadow:(l:number,w:number,base?:T.Group)=>T.Mesh):Unit3D{
  const root=new T.Group(),base=new T.Group(),body=new T.Group()
  root.name='foundry'
  root.add(body,base)
  const k=Math.min(L/11.4,W/8.15)
  let tris=0
  // Normalize just the vertices for the paint and occlusion samplers. All
  // moving transforms including the recoil stroke remain in field units.
  function bake(key:string,src:T.Group,dst:T.Group){
    src.scale.setScalar(1/12)
    const m=cast(src,team,far,key)!
    m.name=key;m.scale.setScalar(12*k);dst.add(m)
    tris+=m.geometry.index!.count/3
  }
  const rail=primary.id==='railgun'
  const {tub,deck}=saddle(far,rail)
  bake('gear',tub,base)
  const legs=jackLegs(far,rail)
  const feet=[...legs.children].map((limb,i)=>{
    legs.remove(limb)
    const p=new T.Group();p.name='limb';base.add(p)
    p.position.copy(limb.position).multiplyScalar(k)
    limb.position.setScalar(0)
    bake('joint'+i,limb as T.Group,p)
    return p
  })
  root.add(shadow(L,W,base))
  const turrets:Turret[]=mods.map((mod,i)=>{
    const yaw=new T.Group(),pitch=new T.Group(),recoil=new T.Group()
    body.add(yaw);yaw.add(pitch);pitch.add(recoil)
    const t:Turret={yaw,pitch,recoil,heat:0,charge:0,feed:0,muzzles:[],fixed:false,shot:'none',rate:mod.cooldown??1,r:0,tris:0,spinV:0,idleSpin:0}
    if(mod!==primary)return t
    const start=tris
    bake('bearing'+i,deck,yaw)
    pitch.position.set(-.6*k,4.83*k,0)
    const gun=jackGun(far,rail),slide=gun.getObjectByName('recoil') as T.Group
    gun.remove(slide)
    bake('receiver'+i,gun,pitch)
    bake('slide'+i,slide,recoil)
    const muzzle=new T.Object3D()
    muzzle.position.x=12.2*k;recoil.add(muzzle);t.muzzles.push(muzzle)
    t.shot=shot;t.r=k*2.7;t.tris=tris-start
    return t
  })
  return {root,body,design,team,turrets,L,W,S,tris,radius:Math.max(L,W)*.65,flying:false,
    animate(time,dt,speed,dir=0){
      for(const [i,p] of feet.entries()){
        const phase=time*5.5+(i===0||i===3?0:Math.PI)
        const swing=.141*speed*Math.sin(phase)
        p.rotation.z=swing*Math.cos(dir);p.rotation.x=-swing*Math.sin(dir)
        p.position.y=k*(2.96+speed*.36*Math.max(0,Math.cos(phase)))
      }
    }}
}
