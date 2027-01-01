import * as T from 'three'
import type {Design,ModuleDef} from '../../../shared/types.ts'
import {fireOffsets} from '../../../shared/mountgeo.ts'
import type {Unit3D} from '../units3d.ts'
import type {Turret} from '../weapons3d.ts'
import {cast} from './metal.ts'
import {buildGun} from './guns.ts'
import {fitGun} from './fitGun.ts'
import {fieldLegs,type WalkingGear} from './fieldLegs.ts'
import {truckGear} from './truckGear.ts'
import {runningGear} from './drivetrain.ts'
import type {CastPart} from './outriderMill.ts'

export interface Battery {
  hull:T.Group
  gear:WalkingGear|'treads'|'wheels'
  equipment?:(body:T.Group,bake:CastPart)=>Unit3D['animate']
  deck:T.Group|((offset:number)=>T.Group)
  ring:number
  axis:number
  sweep?:Turret['sweep']
  followerSweep?:Turret['sweep']
  elevation?:Turret['elevation']
  // Physical clearance cams for the jacket and the converging trunnion.
  depression?:(cosine:number)=>number
  convergence?:number
  rocker?:number
  apron?:number | ((yaw:number)=>number)
  finish:[number,number]
  // The pitch frame can carry additional guides and cheek pieces. Mount
  // these in receiver coordinates so they share its draw call and pose.
  fit:(gun:string,side:number)=>{length:number,breadth:number,guard?:T.Group,weapon?:T.Group,yoke?:T.Group}
}

// The barrel kit is made in axes of firing length and breech diameter.
// Convert the custom machined carrier from cells into those local units.
function attach(gun:T.Group,guard:T.Group,length:number,breadth:number) {
  guard.scale.set(1/length,1/breadth,1/breadth)
  guard.updateMatrixWorld(true)
  for(const o of [...guard.children]){
    if(!(o instanceof T.Mesh))continue
    o.geometry.applyMatrix4(o.matrixWorld)
    o.position.setScalar(0);o.quaternion.identity();o.scale.setScalar(1)
    gun.add(o)
  }
}

export function fieldBattery(d:Design,team:0|1,far:boolean,L:number,W:number,S:number,seed:number,
    mods:ModuleDef[],slots:number[],shot:(m:ModuleDef)=>Turret['shot'],
    shadow:(l:number,w:number,base?:T.Group)=>T.Mesh,kit:Battery,scale:number):Unit3D {
  const root=new T.Group(),base=new T.Group(),body=new T.Group()
  root.name='foundry'
  root.add(body,base)
  let tris=0
  function bake(key:string,src:T.Group,parent:T.Group,x=1,y=1,z=1){
    const mesh=cast(src,team,far,key,kit.finish[team])
    if(!mesh)return
    mesh.name=key;mesh.scale.set(x,y,z)
    parent.add(mesh)
    tris+=mesh.geometry.index!.count/3
  }
  let animate:Unit3D['animate']
  if(kit.gear==='wheels'){
    const gear=truckGear(far,d.chassis,W,L)
    base.scale.setScalar(W)
    base.position.y=body.position.y=gear.radius*W
    bake('gear',gear.group,base)
    animate=kit.equipment?.(body,bake)??(()=>{})
  }else if(kit.gear==='treads'){
    // Same sprung datum as the moving links in rolling.ts. Keep the
    // track draw outside body rotation so the lower run stays planted.
    const suspension=Math.min(L,W*1.2)
    const gear=runningGear('treads',seed,far,d.chassis,L/suspension)
    base.scale.set(L,suspension,W)
    base.position.y=body.position.y=-new T.Box3().setFromObject(gear,true).min.y*suspension
    bake('gear',gear,base)
    animate=kit.equipment?.(body,bake)??(()=>{})
  }else animate=fieldLegs(base,far,kit.gear,bake,scale)
  bake('hull',kit.hull,body)
  root.add(shadow(L,W,base))
  const turrets:Turret[]=[],seats=fireOffsets(d)
  const leader=mods.findIndex(m=>m.kind==='weapon')
  for(const [i,mod] of mods.entries()){
    const yaw=new T.Group(),pitch=new T.Group(),recoil=new T.Group()
    body.add(yaw);yaw.add(pitch);pitch.add(recoil)
    const t:Turret={yaw,pitch,recoil,heat:0,feed:0,charge:0,spinV:0,idleSpin:0,
      shot:shot(mod),fixed:false,rate:mod.cooldown??1,r:0,tris:0,muzzles:[]}
    turrets.push(t)
    if(mod.kind!=='weapon')continue
    const start=tris,pin=seats[slots[i]]
    if(i===leader){
      yaw.position.set(pin.x,kit.ring,0)
      pitch.position.set(0,kit.axis,pin.y)
      t.sweep=kit.sweep
      const deck=typeof kit.deck==='function'?kit.deck(Math.abs(pin.y)):kit.deck
      bake('bearing'+i,deck,yaw)
    }else{
      t.host=leader
      turrets[leader].yaw.add(yaw)
      if(mod.projectile==='rocket'){
        t.coupled=true
        pitch.position.set(0,kit.axis,pin.y)
      }else{
        // The second trunnion can converge without orbiting the first.
        t.roofRing=true
        t.sweep=kit.followerSweep
        yaw.position.set(0,kit.axis,pin.y)
      }
    }
    if (kit.rocker) {
      t.rocker={rest:pitch.position.y,arm:kit.rocker}
      t.elevation=()=>1.36
    }
    if (kit.elevation) t.elevation=kit.elevation
    const apron=kit.apron
    if (apron) t.apron={radius:typeof apron==='number'?apron/scale:yaw=>apron(yaw)/scale,level:.42/scale-body.position.y}
    if (kit.depression || kit.apron || kit.elevation) {
      t.depression=kit.depression
      if (t.host!==undefined) t.table=turrets[leader].yaw
    }
    if (t.host!==undefined && kit.convergence) t.shoulderArc=kit.convergence
    const side=Math.sign(pin.y)||1
    const {length,breadth,guard,weapon,yoke}=kit.fit(mod.id,side)
    // A converging bearing carries its own fork. Turn those cheeks with
    // the secondary station while its receiver pitches between them.
    if(yoke){
      yoke.position.copy(pitch.position)
      bake('bearing'+i,yoke,yaw)
    }
    const gun=weapon??buildGun(mod.id,seed,far,d.chassis,side,length/breadth)
    if(gun.userData.countedFeed)t.spent=0
    if(guard)attach(gun,guard,length,breadth)
    // Light rail rifles have a split channel between conductors, with
    // 0.07 breech units of clearance each side of the shot line.
    if(mod.id==='lightrail')gun.userData.boreDiameter??=.14
    t.r=breadth*.39
    fitGun(t,i,gun,bake,length,breadth,d.chassis)
    t.tris=tris-start
  }
  return {root,body,design:d,team,turrets,L,W,S,tris,radius:Math.max(L,W)*.65,flying:false,animate}
}
