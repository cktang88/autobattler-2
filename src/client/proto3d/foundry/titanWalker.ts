import * as T from 'three';
import type {Design,ModuleDef} from '../../../shared/types.ts';
import {titanJoint} from '../../../shared/titanJoints.ts';
import type {Unit3D} from '../units3d.ts';
import type {Turret} from '../weapons3d.ts';
import {titanStride} from './titanStride.ts';
import {titanFrame,titanCuff,titanClevis} from './titanFrame.ts';
import {cast} from './metal.ts';
import {buildGun} from './guns.ts';
import {fitGun} from './fitGun.ts';

export function titanWalker(design:Design,team:0|1,far:boolean,L:number,W:number,S:number,seed:number,
  mods:ModuleDef[],slots:number[],shot:(m:ModuleDef)=>Turret['shot'],
  shadow:(l:number,w:number,base?:T.Group)=>T.Mesh,scale:number):Unit3D{
  const root=new T.Group(),body=new T.Group(),carrier=new T.Group(),base=new T.Group();
  root.name='foundry';
  root.add(base,carrier);
  carrier.add(body);
  let tris=0;
  function bake(key:string,src:T.Group,parent:T.Group,x=1,y=1,z=1){
    const coat=team?0x948276:0x7c888c;
    const part=cast(src,team,far,key,coat);
    if(!part)return;
    part.name=key;part.scale.set(x,y,z);
    parent.add(part);
    tris+=part.geometry.index!.count/3;
  }
  const step=titanStride(base,carrier,W,3.2*(.2+.2*S)/scale,far,bake);
  root.add(shadow(L,W,base));
  const turrets:Turret[]=[],spine=new T.Group();
  body.add(spine);
  const chest=new T.Group();
  spine.add(chest);
  chest.userData.torso=true;
  const occupied=(slot:number)=>mods[slots.indexOf(slot)]?.kind==='weapon';
  const leader=mods.findIndex(m=>m.kind==='weapon');
  const high=design.mounts[2]==='heavyflak';
  const shell=titanFrame(far,occupied(0),occupied(1),occupied(2)&&!high,high);
  bake('hull',shell,chest,W,W,W);
  for(const [i,mod] of mods.entries()){
    const slot=slots[i], main=i===leader, flak=mod.id==='heavyflak';
    const yaw=main?spine:new T.Group(),pitch=new T.Group(),recoil=new T.Group();
    const t:Turret={yaw,pitch,recoil,heat:0,feed:0,charge:0,spinV:0,idleSpin:0,
      shot:shot(mod),fixed:false,rate:mod.cooldown??1,r:0,tris:0,muzzles:[]};
    if(!main)spine.add(yaw);
    yaw.add(pitch);pitch.add(recoil);
    turrets.push(t);
    if(mod.kind!=='weapon')continue;
    const start=tris;
    const [x,y,z]=titanJoint(slot,mod.id);
    if(main){
      // The waist follows the active arm even if the capital station
      // is vacant. Azimuth converges at the shoulder rather than the hip.
      pitch.position.set(x*W,y*W,z*W);
      pitch.rotation.order='YXZ';
      t.shoulderArc=slot===0?.807:slot===1?.855:1.14;
    }else{
      // The yaw motor ends just behind the wrist. The swivel carries
      // the pitch axle forward, leaving a clear swept bore below it.
      const fork=slot===1?.116:flak?.088:.066;
      yaw.position.set((x-fork)*W,y*W,z*W);
      pitch.position.x=fork*W;
      bake('bearing'+i+'fork',titanClevis(far,slot,fork),yaw,W,W,W);
      t.host=leader;
      if(flak)t.roofRing=true;
      else t.shoulderArc=slot===1?.76:.345;
    }
    t.depression=flak?(main?()=>1.19:c=>.135+1.055*T.MathUtils.smoothstep(c,.59,.937)):
      slot===1?()=>1.15:()=>1.34;
    t.elevation=()=>1.32;
    const length=slot===0?.541:slot===1?.367:flak?.251:.227;
    const breadth=slot===0?.403:slot===1?.282:flak?.177:.145;
    bake('bearing'+i,titanCuff(far,slot),pitch,W,W,W);
    const gun=buildGun(mod.id,seed,far,design.chassis,slot===0?-1:1,length/breadth);
    fitGun(t,i,gun,bake,length*W,breadth*W,design.chassis);
    t.r=breadth*W*.32;
    t.tris=tris-start;
  }
  return {root,body,design,team,turrets,L,W,S,flying:false,radius:Math.max(L,W)*.78,tris,
    animate(time,dt,speed,dir=0){step(time,speed,dir)}};
}
