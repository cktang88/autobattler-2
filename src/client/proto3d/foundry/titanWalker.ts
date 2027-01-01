import * as T from 'three';
import type {Design,ModuleDef} from '../../../shared/types.ts';
import {titanBalance,titanJoint} from '../../../shared/titanJoints.ts';
import {GunLinkage} from '../gunLinkage.ts';
import type {Unit3D} from '../units3d.ts';
import type {Turret} from '../weapons3d.ts';
import {titanStride} from './titanStride.ts';
import {titanFrame,titanCuff,titanChinCuff,titanClevis,titanUpper,titanRam,titanAxle,titanClaw,titanShoulderX,titanShoulderY,titanChinFork,titanHalfAxle} from './titanFrame.ts';
import {cast} from './metal.ts';
import {buildGun} from './guns.ts';
import {balancePackage,fitGun,type GunCast} from './fitGun.ts';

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
  const leader=mods.findIndex(m=>m.kind==='weapon');
  const high=design.mounts[2]==='heavyflak';
  const chin=design.mounts[2]==='cannon';
  const plasma=design.mounts[1]==='siegeplasma';
  const shell=titanFrame(far,chin,high);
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
      if(slot===2&&!flak){
        const seat=new T.Group();
        seat.position.set((x-titanChinFork)*W,y*W,0);
        yaw.add(seat);
        bake('bearing'+i+'fork',titanClevis(far,titanChinFork,true),seat,W,W,W);
      }
    }else{
      // The yaw motor ends just behind the wrist. The swivel carries
      // the pitch axle forward, leaving a clear swept bore below it.
      // The plasma receiver reaches .225 W behind the axle. Turn the
      // forearm with it, leaving the elbow outside the rib cage. With a
      // chin cannon the crossing barrels meet at .61 rad of inward yaw.
      const wrist=plasma ? (chin?.136:.165) : .061;
      const fork=slot===1?wrist:flak?.088:titanChinFork;
      yaw.position.set((x-fork)*W,y*W,z*W);
      pitch.position.x=fork*W;
      if(slot!==1)bake('bearing'+i+'fork',titanClevis(far,fork,!flak),yaw,W,W,W);
      t.host=leader;
      if(flak)t.roofRing=true;
      else t.shoulderArc=slot===1?(plasma&&chin?.606:.76):.345;
    }
    t.depression=flak?(main?()=>1.19:c=>.135+1.055*T.MathUtils.smoothstep(c,.59,.937)):
      slot===1?()=>1.15:()=>1.34;
    t.elevation=()=>1.32;
    const length=slot===0?.541:slot===1?.367:flak?.251:.227;
    const breadth=slot===0?.403:slot===1?.282:flak?.177:.145;
    const cuff=slot<2?titanAxle(far,titanHalfAxle(slot)):flak?titanCuff(far):titanChinCuff(far);
    bake('bearing'+i,cuff,pitch,W,W,W);
    const gun=buildGun(mod.id,seed,far,design.chassis,slot===0?-1:1,length/breadth);
    balancePackage(gun,titanBalance(mod.id).setback/length);
    fitGun(t,i,gun,bake,length*W,breadth*W,design.chassis);
    t.r=breadth*W*.32;
    t.tris=tris-start;
  }
  const linkage=armLinkage(far,W,turrets,slots,bake,spine,carrier,plasma);
  linkage.updateMatrix();
  return {root,body,design,team,turrets,linkage,L,W,S,flying:false,radius:Math.max(L,W)*.78,tris,
    animate(time,dt,speed,dir=0){step(time,speed,dir)}};
}

function armLinkage(far:boolean,w:number,turrets:Turret[],slots:number[],bake:GunCast,spine:T.Group,pelvis:T.Group,plasma:boolean) {
  const members:T.Group[]=[];
  function member(name:string,src:T.Group) {
    const node=new T.Group();
    node.name=name;
    // These links are armor. Even the gun they support must clear them.
    bake('hull',src,node,w,w,w);
    members.push(node);
    return node;
  }
  function buildArm(slot:number) {
    const heavy=slot===0,s=heavy?-1:1;
    const longReceiver=!heavy&&plasma;
    const arm=turrets[slots.indexOf(slot)];
    const gun=arm?.muzzles.length?arm:undefined;
    const half=gun?titanHalfAxle(slot):.069;
    const length=heavy?.315:.319;
    const station=titanJoint(slot,'');
    const upper=member('upperArm'+slot,titanUpper(far,s,length,half));
    upper.position.set(titanShoulderX,titanShoulderY(s),station[2]).multiplyScalar(w);
    const jaws=gun ? undefined : member('claw'+slot,titanClaw(far));
    const rails=[-1,1].map(side=>({
      side, sleeve:member('sleeve'+slot+':'+side,titanRam(far,side,false,heavy)),
      rod:member('ram'+slot+':'+side,titanRam(far,side,true,heavy)),
    }));
    return (resolve:(node:T.Object3D)=>T.Object3D)=>{
      const link=resolve(upper),jaw=jaws && resolve(jaws),hip=resolve(pelvis);
      const pitch=gun && resolve(gun.pitch),slide=gun && resolve(gun.recoil);
      const swivel=gun && gun.host!==undefined ? resolve(gun.yaw) : undefined;
      const forks=rails.map(r=>({side:r.side,sleeve:resolve(r.sleeve),rod:resolve(r.rod)}));
      const elbow=new T.Vector3(),pin=new T.Vector3(),axle=new T.Vector3();
      const axis=new T.Vector3(1,0,0),dir=new T.Vector3();
      return ()=>{
        // Relax into the load as the bore lowers. The firing impulse
        // reaches the shoulder through the slide, independently per arm.
        const depression=pitch?.rotation.z??-.55;
        const yaw=swivel?.rotation.y??pitch?.rotation.y??0;
        const impulse=Math.min(.15,-(slide?.position.x??0)/w*1.8);
        // The elbow absorbs the weight transfer while the gun stays
        // stabilized. An unloaded claw can swing further with the stride.
        const stride=s*hip.position.z/w;
        const lift=(heavy?-.305:-.158)+.35*depression-impulse+stride*(jaw?4:1.3);
        if(jaw){
          // Lift the empty fingers outside the knee's swept arc.
          jaw.position.set(.14+1.75*stride,-.144,station[2]+s*.038).multiplyScalar(w);
          jaw.rotation.z=-.49+2*stride;
          pin.copy(jaw.position);
        } else if(pitch){
          pin.copy(pitch.position);
          if(swivel)pin.applyQuaternion(swivel.quaternion).add(swivel.position);
        }
        // Pick up the ends of the true elevation shaft. A crossed aim
        // extends one cheek while the inboard rod retracts in its guide.
        axle.set(Math.sin(yaw),0,Math.cos(yaw)).multiplyScalar(half*w);
        // Flare the elbow with the returning breech. Near vertical it
        // clears the guides on its own. The shorter service receiver
        // needs less flare. Limit the span to keep both rams engaged.
        const reach=length*w,forward=pin.x-link.position.x;
        const depth=T.MathUtils.clamp(forward-reach*Math.sin(lift),.325*w,.461*w);
        const cross=longReceiver ? T.MathUtils.smoothstep(Math.abs(yaw),.06,.50)
          : T.MathUtils.smoothstep(Math.abs(yaw),.14,.81);
        const span=T.MathUtils.lerp(depth,(longReceiver?.341:.388)*w,cross);
        const tilt=T.MathUtils.smoothstep(Math.abs(depression),.34,.83);
        const bend=yaw*(longReceiver ? .97*(1-.18*tilt) : (heavy?.90:.67)*(1-.68*tilt));
        const dx=forward-span*Math.cos(bend);
        const dz=pin.z-link.position.z+span*Math.sin(bend);
        // Stop on the shoulder housing, even if a wreck loses its gun.
        const swing=Math.asin(T.MathUtils.clamp(dx/reach,-.7,.7));
        const roll=-Math.asin(T.MathUtils.clamp(dz/(reach*Math.cos(swing)),-.83,.83));
        link.rotation.set(roll,0,swing);
        // Roll the elbow pin around the upper arm's long axis. Its
        // midpoint stays seated while the guides follow the pitch axle.
        if(longReceiver)link.rotateY(.93*yaw);
        elbow.set(0,-reach,0).applyQuaternion(link.quaternion).add(link.position);
        for(let j=0;j<forks.length;j++){
          const {side,sleeve,rod}=forks[j];
          sleeve.position.set(0,0,side*half*w).applyQuaternion(link.quaternion).add(elbow);
          rod.position.copy(pin).addScaledVector(axle,side);
          dir.subVectors(rod.position,sleeve.position).normalize();
          sleeve.quaternion.setFromUnitVectors(axis,dir);
          rod.quaternion.copy(sleeve.quaternion);
        }
      };
    };
  }
  const right=buildArm(0),left=buildArm(1);
  const service=turrets[slots.indexOf(1)];
  const race=service?.host!==undefined ? service.yaw : undefined;
  const linkage=new GunLinkage((resolve,frame)=>{
    const primary=right(resolve),secondary=left(resolve);
    const carrier=race && resolve(race);
    return ()=>{
      // A service-arm traverse can update just that branch of the rig.
      // Follow its encoder while keeping both shoulders in torso space.
      if(carrier){
        frame.quaternion.copy(carrier.quaternion).invert();
        frame.position.copy(carrier.position).negate().applyQuaternion(frame.quaternion);
      }
      primary();
      secondary();
    };
  });
  linkage.add(...members);
  (race??spine).add(linkage);
  return linkage;
}
