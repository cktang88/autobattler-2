import { keep, monolithTurret, monolithSling, monolithFlakYoke } from './monolith.ts'
import { wristGrip } from './mantleForge.ts'
import { titanDepression, titanFork, titanWing } from './titanBattery.ts'
import { titanCap } from './titanCap.ts'
import { lanceBed, lanceCradle } from './lance.ts'
import { walkingPress } from './walkingPress.ts'
import { warlordYoke, warlordPin } from './warlord.ts'
import { outboardStations } from '../../../shared/outriggers.ts';
import {titanWalker} from './titanWalker.ts';
import {aegisDeck,radarBlade,aegisDepression} from './aegis.ts';
import { support, raisedRace } from './sponsons.ts';
import { avengerDepression, warhulkArm } from './warhulkArm.ts';
import { siegeDepression } from './leviathanMount.ts';
import { contactPhase, spiderStride } from './giantGait.ts'
import { inductionShield } from './induction.ts'
import { stormCrown } from './stormProjectors.ts'
import { liftFans } from './impeller.ts'
import { lightWalker, walkingDrive, raiderCradle } from './lightWalker.ts'
import { peregrine } from './peregrine.ts'
import { intakeStops, peregrineSeat } from './peregrineRace.ts'
import { navalCradle, navalStop, shipRace } from './liftShips.ts'
import { weaverPin, weaverYoke, weaverShoulder } from './weaverTitan.ts'
import { driveWeaverKnee } from './weaverLegs.ts'
import { batterySpider } from './batterySpider.ts'
import { batteryWell, longarmFork } from './longarmFork.ts'
import { spiderCarriage, spiderChassis } from './weaver.ts'
import { heavyMantle } from './heavywalker.ts'
import { ironclad } from './ironclad.ts'
import { fieldHowitzer } from './fieldHowitzer.ts'
import { riot } from './riot.ts'
import { striker } from './striker.ts'
import { scorpion } from './scorpion.ts'
import { flightControls } from './flightControls.ts'
import { trackedMachinery } from './trackedMachinery.ts'
import { lightMechanisms } from './lightMechanisms.ts'
import { peregrineRest } from './repulsors.ts'
import { mastiff } from './mastiff.ts'
import { jackal } from './jackal.ts'
import { petrel } from './petrel.ts'
import { monitor } from './monitor.ts'
import { fieldBattery } from './fieldBattery.ts'
import {train} from './train.ts'
import {trainLatch} from './trainHardware.ts'
import {monarch} from './monarch.ts'
import { citadelKeel, plantCitadel } from './citadelLegs.ts'
import { citadelPlan, citadelHull, citadelBearing, citadelDepression } from './citadel.ts'
import { monarchSeats } from './redoubt.ts';
import { turretBeds } from './armor.ts';
import { mountMatriarchLegs } from './matriarchLegs.ts'
import { matriarchTub, matriarchTurret, matriarchMantle, matriarchFork, matriarchRoof, linerRadius, raceHeight } from './matriarch.ts'
import { artilleryWalker } from './jack.ts';
import { outrider } from './outrider.ts';
import { aviationGear, flightStations, flightBearing, flightPitchLimit } from './aviation.ts';
import * as T from 'three';
import { CHASSIS_BY_ID, MODULE_BY_ID, MOBILITY_BY_ID } from '../../../shared/parts.ts';
import { artBox, bodyScale, trackedBeds, mountOffsets } from '../../../shared/mountgeo.ts';
import type { Design, ModuleDef } from '../../../shared/types.ts';
import type { Turbine, Unit3D } from '../units3d.ts';
import type { Turret } from '../weapons3d.ts';
import { buildGun } from './guns.ts';
import { fitGun } from './fitGun.ts';
import { impactCar } from './impactCar.ts';
import { buildHull } from './hulls.ts';
import { runningGear } from './drivetrain.ts';
import { siegeMount } from './siege-mount.ts';
import {breachTool} from './breachTools.ts'
import {roadBlade,wardenRace} from './warden.ts';
import { gunDeck } from './gunCarriage.ts'
import { station, roofPivot, axleLead } from './station.ts';
import { cast } from './metal.ts';

// Keep the same ceramic stock across levels of detail. Small exposed
// roof plates carry an extra faction tint on the tactical mesh.
const enamel:Record<string,readonly [number,number]>={
  centipede:[0x617480,0x756c5d],
  crab:[0x536272,0x6d5e51],
  citadel:[0x9b9e98,0xa69887],
  arachne:[0x828d8d,0x917e70],
  monolith:[0x64717b,0x74665c],
  lance:[0x657781,0x736b60],
  warlord:[0x5b6b78,0x72695c],
  strider:[0x586971,0x756454],
  broodmother:[0x627381,0x76716a],
  warden:[0x71807c,0x897967], juggernaut:[0x6c7977,0x837766],
  scout:[0x5b6b72,0x746957], carriage:[0x68757b,0x847668], aegis:[0x727d80,0x817661],
  interceptor:[0x637583,0x787366], strikejet:[0x606f70,0x72695b],
  deltawing:[0x606d78,0x706a62],
  stratobomber:[0x728089,0x817662],
  strategic:[0x576873,0x706759],
  bomberhull:[0x697980,0x777463],
  superfortress:[0x667984,0x766e61],
  saucer:[0x71878a,0x817663],
  carrier:[0x687c83,0x7d7468], dreadnought:[0x536572,0x6d675f],
  gunship:[0x5f727a,0x726c60], heavyheli:[0x697c81,0x797464],
  goliath:[0x5c6e7a,0x796c60], leviathan:[0x6f7d86,0x807970], titan:[0x596b78,0x6b645d],
}

// Frame, roof height, maximum broadside bearing diameter in beams.
// The gun group determines the cross-section and machinery inside that envelope.
const frames:Record<string,[string,number,number]>={
  scout:['scout',.85,.416], drone:['aircraft',.83,.51], raider:['walker',.92,0.38],
  warden:['assault',.96,wardenRace.beam], striker:['siege',.87,.502], longarm:['siege',.91,0.64],
  aegis:['assault',1.02,.61], gunship:['aircraft',.98,.64], bastion:['heavy',.9,0.556],
  colossus:['heavy',1.06,trackedBeds.colossus.beam], mantis:['walker',.86,.72], strider:['walker',1.07,0.68],
  arachnid:['hover',.79,.39], crab:['assault',.83,trackedBeds.crab.beam], saucer:['hover',.69,.447],
  deltawing:['aircraft',.68,.48], warlord:['walker',1.15,.85], scorpion:['siege',.8,.85],
  centipede:['carrier',.91,.78], carriage:['scout',.89,.75], hunter:['walker',.95,.491],
  riot:['assault',.94,0.515], interceptor:['aircraft',.814,.52], siegeplat:['siege',.92,trackedBeds.siegeplat.beam],
  juggernaut:['heavy',.86,trackedBeds.juggernaut.beam], bomberhull:['bomber',1,.55], strikejet:['aircraft',.81,.5],
  stratobomber:['bomber',.76,.6], strategic:['bomber',.86,.54], superfortress:['bomber',.93,.57],
  heavyheli:['bomber',1.02,.66], goliath:['heavy',.89,trackedBeds.goliath.beam], leviathan:['fortress',1.02,0.556],
  carrier:['carrier',.9,.254], broodmother:['carrier',.97,.327], dreadnought:['fortress',.82,.337],
  titan:['walker',1.18,trackedBeds.titan.beam], citadel:['fortress',1.12,0.32], arachne:['hover',.9,.434],
  lance:['siege',.76,.403], monolith:['fortress',1.16,.411]
};

// Length of the primary installation, relative to its family envelope.
const gunLengths:Record<string, number>={
  arachne:.682, scout:.81, carriage:.82, aegis:.562, saucer:.77, carrier:.42, broodmother:.49, dreadnought:.346, lance:.583, monolith:.62,
  warden:.816, longarm:1.04, bastion:.757, colossus:.746, riot:.795, juggernaut:.657, goliath:.781, leviathan:.513,
  striker:.579, raider:.68, warlord:.875, arachnid:.75, crab:.82};

function shot(m:ModuleDef):Turret['shot'] {
  switch(m.projectile){
    case 'rocket': case 'missile':return 'rocket';
    case 'beam': case 'lightning': case 'rail':return 'beam';
    case 'shell': case 'arc':return 'shell';
    case 'flame':case 'orb':return m.projectile;
    case 'bullet':return 'tracer';
    default:return 'none';
  }
}

export function buildFoundryUnit(design:Design,team:0|1,far:boolean,shadow:(l:number,w:number,base?:T.Group)=>T.Mesh):Unit3D{
  const ch=CHASSIS_BY_ID.get(design.chassis)!;
  const [artWidth,L]=artBox(ch), S=ch.size;
  // Citadel's knee hubs and shoulder drives sit outside the arm span.
  // Scale all four hips and both yaw pins with the same lateral datum.
  const W=ch.id==='citadel'?artWidth*.874:artWidth;
  const flying=(ch.domain??'ground')!=='ground'||MOBILITY_BY_ID.get(design.mobility)?.kind==='air';
  const drive=/legs|jump/.test(design.mobility)?'legs':design.mobility==='gravlift'?'hover':design.mobility;
  const [frame,rise,beam]=frames[ch.id]??frames.warden;
  const plane=frame==='aircraft'||frame==='bomber';
  const seed=Array.from(ch.id).reduce((x,c)=>(Math.imul(x,31)+c.charCodeAt(0))>>>0,5);
  const offsets=mountOffsets(design);
  const sockets:number[]=[];
  const mods=design.mounts.flatMap((id,i)=>{
    const mod=id&&offsets[i]&&MODULE_BY_ID.get(id);
    if(mod)sockets.push(i);
    return mod?[mod]:[];
  });
  // Design around the largest weapon even when the editor lists a smaller
  // module first. Keep the simulator's original indices for muzzle events.
  const ranks={S:1,M:2,L:3,XL:4};
  const order=mods.map((_,i)=>i).sort((a,b)=>
    ranks[mods[b].mount]-ranks[mods[a].mount]||mods[b].weight-mods[a].weight||mods[a].id.localeCompare(mods[b].id));
  const weapons=order.filter(i=>mods[i].kind==='weapon');
  const arms=weapons.map(i=>mods[i]);
  const primary=arms[0];
  if(ch.id==='monitor')return monitor(design,team,far,L,W,S,seed,mods,sockets,shot,shadow,foundryScale(S));
  if(ch.id==='petrel')return petrel(design,team,far,L,W,S,seed,mods,sockets,shot,shadow,foundryScale(S));
  if(ch.id==='jackal'||ch.id==='mastiff'){
    const kit=(ch.id==='jackal'?jackal:mastiff)(far,primary?.id??'');
    return fieldBattery(design,team,far,L,W,S,seed,mods,sockets,shot,shadow,kit,foundryScale(S));
  }
  if(ch.id==='titan' && drive==='legs')
    return titanWalker(design,team,far,L,W,S,seed,mods,sockets,shot,shadow,foundryScale(S));
  if(ch.id==='siegeplat' && drive==='treads' && arms.length<=1) {
    const kit=fieldHowitzer(far,primary?.id??'',L*trackedBeds.siegeplat.ring);
    const rig=fieldBattery(design,team,far,L,W,S,seed,mods,sockets,shot,shadow,kit,foundryScale(S));
    if(primary)rig.turrets[weapons[0]].pitch.rotation.z=primary.id==='firebomb'?.69:primary.id==='mlrs'?.29:.43;
    return rig;
  }
  if(ch.id==='bastion' && drive==='treads' && (arms.length<2||arms.length===2&&primary.id===arms[1].id))
    return fieldBattery(design,team,far,L,W,S,seed,mods,sockets,shot,shadow,ironclad(far,primary?.id==='twin120'),foundryScale(S));
  if(ch.id==='riot' && drive==='treads')
    return fieldBattery(design,team,far,L,W,S,seed,mods,sockets,shot,shadow,riot(far,arms.length>1,primary?.id??''),foundryScale(S));
  if(ch.id==='striker' && drive==='spider')
    return fieldBattery(design,team,far,L,W,S,seed,mods,sockets,shot,shadow,striker(far,arms.length>1),foundryScale(S));
  if(ch.id==='arachnid'&&drive==='spider')return outrider(design,team,far,mods,shot,shadow);
  if(ch.id==='scorpion' && drive==='spider' && arms.length<=1)
    return fieldBattery(design,team,far,L,W,S,seed,mods,sockets,shot,shadow,scorpion(far),foundryScale(S));
  if(ch.id==='longarm' && drive==='spider' && arms.length===1 && primary?.id==='howitzer')
    return artilleryWalker(design,team,far,L,W,S,mods,primary,shot(primary),shadow);
  const system=primary?.id??'';
  if(ch.id==='colossus' && drive==='treads' && (!arms.length || arms.length===1&&sockets[weapons[0]]===0)){
    const rig=fieldBattery(design,team,far,L,W,S,seed,mods,sockets,shot,shadow,monarch(far,design,system),foundryScale(S));
    // Keep the long rifle tucked behind the glacis during normal traverse.
    // Raise the pressure sleeve before either tube crosses the near fender.
    const gun=rig.turrets[0];
    if(gun?.lift){
      gun.lift={...gun.lift,start:7.2,end:4.1,byRange:true,travelStop:.181};
      gun.depression=c=>.405-.028*c;
    }
    return rig;
  }
  // Leviathan's two L stations flank one turntable. The independent
  // second trunnion can carry a different system with the same envelope.
  const sharedBattery=ch.id==='leviathan' && primary?.mount==='L' && arms[1]?.mount==='L'
  const twin=sharedBattery||!!primary&&arms[1]?.id===system;
  const auxiliary=Math.max(0,arms.length-(twin?2:1));
  const outriggers=outboardStations(ch.id,arms,drive)
  const titanRace=ch.id==='titan'&&drive==='megatracks'
  const raised=auxiliary-outriggers.slice(twin?2:1).filter(Boolean).length
  const root=new T.Group(), body=new T.Group(), base=new T.Group();
  const H=Math.min(L,W)*rise;
  const suspension=drive==='legs'?Math.min(W,L):Math.min(L,W*1.2);
  const fortress=ch.id==='citadel'?citadelPlan(arms):undefined
  const weaver=ch.id==='arachne'
  const alternateWalker=ch.id==='longarm'&&drive==='spider'&&system!=='howitzer'
  const arachnid=weaver||ch.id==='arachnid'
  const light=lightWalker(ch.id) && drive==='legs'
  const matriarch=ch.id==='broodmother' && drive==='spider'
  const k=Math.min(W/11.7,L/9.7)
  const siegeWalker=matriarch && system==='siege240'
  const gear=fortress||light||matriarch?new T.Group():arachnid&&drive==='spider'?spiderCarriage(ch.id,far):
    alternateWalker?batterySpider(far):plane?aviationGear(ch.id,far,W/L):runningGear(drive,seed,far,ch.id,L/suspension);
  base.scale.set(plane||light?W:L,plane?W:suspension,W*(drive==='spider'?(ch.id==='crab'?.71:.76):1));
  if(weaver)base.scale.z=W
  if(alternateWalker)base.scale.setScalar(suspension)
  let tris=0;
  const gait=light?walkingDrive(ch.id,gear,base,bake,far):undefined
  const clearance=ch.id==='saucer'?peregrineRest*W:fortress?citadelKeel*W:matriarch||flying?0:gait?gait.height*suspension:-new T.Box3().setFromObject(gear,true).min.y*suspension;
  body.position.y=base.position.y=clearance;
  root.add(body,base);

  function bake(key:string,source:T.Group,parent:T.Group,x=1,y=1,z=1){
    const coat=alternateWalker?(team?0x7d6556:0x62747b):enamel[ch.id]?.[team] ?? (far && ch.id!=='longarm' ? team?0x837262:0x6a7f89 : undefined);
    const mesh=cast(source,team,far,key,coat);
    if(!mesh)return;
    mesh.name=key;
    mesh.scale.set(x,y,z);
    parent.add(mesh);
    tris+=mesh.geometry.index!.count/3;
  }
  function castMetric(key:string,src:T.Group,dst:T.Group){
    src.scale.setScalar(1/12)
    bake(key,src,dst,k*12,k*12,k*12)
  }
  if(matriarch)base.scale.setScalar(1)
  const columns=fortress && plantCitadel(base,far,W,3.2*(.2+.2*S)/foundryScale(S),bake)
  const walk=matriarch && mountMatriarchLegs(base,far,k,castMetric)
  const presses:ReturnType<typeof walkingPress>[]=[]
  const moving:T.Group[]=[];
  const strides:ReturnType<typeof spiderStride>[]=[]
  for(const obj of [...gear.children]){
    if(!(obj instanceof T.Group)||!['limb','rotor'].includes(obj.name))continue;
    gear.remove(obj);
    if(obj.userData.press){
      base.scale.setScalar(suspension)
      presses.push(walkingPress(obj,base,bake))
      continue
    }
    const pivot=new T.Group();
    pivot.position.copy(obj.position);pivot.rotation.copy(obj.rotation);pivot.name=obj.name;
    obj.position.setScalar(0);obj.rotation.set(0,0,0);
    if(obj.userData.ankle){
      const extract=(key:string)=>{
        const part=obj.getObjectByName(key) as T.Group
        obj.remove(part)
        const joint=new T.Group()
        joint.name=key
        base.add(joint)
        bake(key+moving.length,part,joint)
        return joint
      }
      const shin=extract('shin')
      const stride=spiderStride(pivot,shin,extract('shoe'),obj.userData.knee,obj.userData.ankle)
      const step=weaver&&!far
        ?driveWeaverKnee(pivot,shin,base,obj.userData.hydraulic,stride,bake,moving.length)
        :stride
      step(0,0,0)
      strides.push(step)
    }
    bake('joint'+moving.length,obj,pivot);base.add(pivot);moving.push(pivot);
  }
  const convoy=ch.id==='centipede'?train(bake,body,base,gear,L,W,suspension,
    design.mounts.map(id=>id&&MODULE_BY_ID.get(id)?.kind==='weapon'?id:null),far,
    drive==='treads'||drive==='halftrack'):undefined
  if(!convoy)bake('gear',gear,base);
  if(!flying)root.add(shadow(L,W,drive==='hover'?undefined:base));
  const lumbar=drive==='legs'?(ch.id==='lance'?lanceBed:ch.id==='monolith'?keep:undefined):undefined;
  const feed=primary?shot(primary):'none';
  const machinery=ch.id==='saucer'&&system==='tesla'&&arms.length===1?'tesla':feed==='rocket'?'missile':feed==='orb'||feed==='beam'?'rail':system;
  const profile=primary?.projectile==='melee'?'manipulator':frame==='scout'?'recon':drive==='legs'?'torso':machinery;
  const services=mods.filter(m=>m.kind!=='weapon').map(m=>m.id).join(' ');
  const racks=plane?flightStations(ch.id,arms):[]
  const offsetBreacher=ch.id==='crab' && drive==='treads' && arms.length===1 && profile!=='manipulator';
  let turbines:Turbine[]|undefined
  const sideFeed=ch.id==='goliath' && arms.length>0 && arms.every((_,i)=>outriggers[i]?.down);
  if(fortress){
    bake('hull',citadelHull(far,fortress),body,W,W,W)
  }else if(matriarch) {
    castMetric('hull',matriarchTub(far,outriggers.some(Boolean)),body)
  } else if(!convoy) {
    // The turntable carries the sky-facing booms. Only the chin mounts
    // anchor to the fixed part of the recovery chassis.
    const workshop=titanRace?{system,outriggers:outriggers.filter(p=>p?.down)}:undefined
    const hull=arachnid?spiderChassis(ch.id,far,arms):buildHull(frame,seed,far,machinery,ch.id,services,arms.length,drive,-clearance/H,racks,{offsetBreacher,sideFeed,workshop})
    if(alternateWalker)batteryWell(hull,far)
    if(flying&&!far)flightControls(hull,ch.id,arms)
    lightMechanisms(hull,ch.id,far,offsetBreacher)
    if(!far&&(ch.id==='goliath'||ch.id==='leviathan'))trackedMachinery(hull,ch.id)
    // Keep the mantle inside the walking envelope. Its inner drive shaft
    // overlaps the shoulder bearing even on the narrow waist variant.
    const mantle=new T.Group()
    if(!workshop)heavyMantle(mantle,ch.id,far)
    hull.add(mantle)
    // An empty frame in the designer still needs the complete torso.
    // A fitted battery later takes that torso onto its own azimuth joint.
    if(lumbar&&!primary){
      const torso=ch.id==='lance'?lanceCradle(far,'',false):monolithTurret('',false,far)
      torso.position.y=lumbar.race*W/H
      torso.scale.set(W/L,W/H,1)
      hull.add(torso)
    }
    const hullWidth=ch.id==='titan'?W*.86:W
    for(const pt of outriggers)if(pt&&!workshop&&!weaver){
      if(lumbar)continue
      if(ch.id==='carrier'||ch.id==='dreadnought')hull.add(shipRace(pt,far,W/L,ch.id))
      else if(ch.id==='goliath' && pt.down)hull.add(warhulkArm(pt,far))
      else support(hull,pt,new T.Vector3(L,H,W),hullWidth,far)
    }
    if(drive==='jet' && hull.userData.turbines){
      turbines=(hull.userData.turbines as Turbine[]).map(([x,y,z,w,h])=>[x*L,y*H,z*hullWidth,w*hullWidth,h*H])
    }
    bake('hull',hull,body,L,H,hullWidth)
  }
  const blade=ch.id==='warden'?new T.Group():undefined
  if(blade){
    const {mesh,fork}=roadBlade(far)
    blade.position.set(fork.x*L,fork.y*H,0)
    body.add(blade)
    bake('roadBlade',mesh,blade,L,H,W)
  }
  const array=ch.id==='aegis'?new T.Group():undefined
  if(array){
    array.position.set(aegisDeck.mast*L,aegisDeck.collar*H,0)
    body.add(array)
    bake('aegisArray',radarBlade(far),array,W,W,W)
  }
  const fans=!far && liftFans(ch.id,body,L,H,W,bake)

  const turrets:Turret[]=Array(mods.length);
  let number=0,leader=-1;
  for(const index of order){
    const mod=mods[index];
    const yaw=new T.Group(),pitch=new T.Group(),recoil=new T.Group();
    // Only a bomb bay follows aircraft heading. Even a wing station can
    // carry a gun that tracks a target while its aircraft circles.
    const fixed=flying && mod.projectile==='arc' && !!mod.resupply;
    const t:Turret={yaw,pitch,recoil,heat:0,charge:0,feed:0,muzzles:[],fixed,shot:shot(mod),rate:mod.cooldown??1,
      r:0,tris:0,spinV:0,idleSpin:0};
    yaw.add(pitch);pitch.add(recoil);body.add(yaw);
    turrets[index]=t;
    if(mod.kind!=='weapon')continue;
    const start=tris,i=number++;
    if(i===0)leader=index;
    if(fortress){
      const p=fortress.stations[i]
      yaw.position.set(p.x,p.y,p.z).multiplyScalar(W)
      pitch.position.set(p.lead,p.height,0).multiplyScalar(W)
      if(p.capital)t.lift={rest:p.y*W,stroke:(p.side?.208:.136)*W,start:.956,end:.17}
      t.depression=citadelDepression(p)
      bake('bearing'+index,citadelBearing(far,p),yaw,W,W,W)
      const gun=buildGun(mod.id,seed,far,ch.id,p.side||1,p.length/p.breadth)
      fitGun(t,index,gun,bake,p.length*W,p.breadth*W,ch.id)
      t.r=p.breadth*W*.34
      t.tris=tris-start
      continue
    }
    if(ch.id==='monolith'&&i===1&&mod.id==='heavyflak'){
      // A forward cantilever opens the downward arc on the nose. The
      // inboard and stern arcs have a higher stop above the casemate.
      const scale=W*keep.flakSize,breadth=scale*.725,length=scale*1.111;
      t.host=leader;
      t.roofRing=true;
      turrets[leader].yaw.add(yaw);
      yaw.position.set(...keep.flak).multiplyScalar(W);
      pitch.position.set(keep.flakLead*scale,keep.flakAxis*scale,0);
      t.depression=c=>.18+1.05*T.MathUtils.smoothstep(c,.08,.38);
      bake('bearing'+index,monolithFlakYoke(far),yaw,scale,scale,scale);
      const gun=buildGun(mod.id,seed,far,ch.id,1,length/breadth);
      fitGun(t,index,gun,bake,length,breadth,ch.id);
      t.r=scale*.3;
      t.tris=tris-start;
      continue
    }
    if(titanRace&&i===0&&mod.mount!=='XL'){
      const {ring,cap}=trackedBeds.titan
      const {bearing,axis,length,breadth}=titanCap(far,mod.id,cap)
      yaw.position.set(ring*L,.293*H,0)
      pitch.position.set(cap*W,axis*W,0)
      const stroke=.128*W
      raisedRace(bearing,stroke/W+.032,.142,far)
      t.lift={rest:yaw.position.y,stroke,start:.994,end:.86}
      // These shorter tubes can dip below the XL stops. Hold the
      // outer bores of the Avenger over the folded crane at the rear.
      t.depression=c=>.918+.164*T.MathUtils.smoothstep(c,-.105,.331)
      for(const p of outriggers)if(p&&!p.down)bearing.add(titanWing(far,p,L/W,1))
      bake('bearing'+index,bearing,yaw,W,W,W)
      const gun=buildGun(mod.id,seed,far,ch.id,1,length/breadth)
      fitGun(t,index,gun,bake,length*W,breadth*W,ch.id)
      t.r=breadth*W*.34
      t.tris=tris-start
      continue
    }
    const outrigger=outriggers[i];
    const corner=ch.id==='colossus'&&weapons.length>1?monarchSeats[i]:undefined;
    const main=!!convoy||!!corner||i===0||i===1&&twin;
    const ship=ch.id==='carrier'||ch.id==='dreadnought';
    const paired=ship||weaver||convoy||corner?false:main?twin:auxiliary===2&&arms.at(-1)?.id===arms.at(-2)?.id;
    const sister=paired&&(main?i===1:i===arms.length-1);
    const type=t.shot;
    const rack=type==='rocket'||mod.requires==='air';
    const long=/massdriver|railgun|sniper|howitzer|siege240|doomsday/.test(mod.id);
    const giant=mod.mount==='XL'||mod.mount==='L';
    const shoulders=main&&profile==='torso'&&paired&&ch.id!=='raider';
    const artillery=mod.category==='artillery';
    const compact=/stungun|tesla|storm|gravity|mortar|flamer|shotgun/.test(mod.id);
    const rackScale=!rack?1:ch.id==='carrier'?.83:!main&&ch.id==='leviathan'?.78:1;
    const store=racks[i];
    const battery=i<2?.314:.189;
    const rotaryKeep=ch.id==='goliath' && primary?.id==='avenger' && !twin;
    const lanceFlak=ch.id==='lance'&&!main&&mod.id==='heavyflak';
    const scale=lanceFlak?W*lanceBed.flakSize:outrigger?outrigger.scale*W:rotaryKeep && main ? W*trackedBeds.goliath.rotary : ch.id==='titan'&&!main?W*.164:corner?W*battery:convoy?W*(mod.id==='mlrs'?.554:.59):Math.min(L*.84,W*beam)*rackScale*(store?store.scale:main?(frame==='scout'?.86:1):paired?.61:auxiliary===1?.63:.53);
    const tool=main&&profile==='manipulator';
    const siegePair=ch.id==='bastion'&&paired&&main&&mod.id==='railgun';
    const warlord=ch.id==='warlord' && main;
    // The optical head occupies the centerline. A single Strider gun
    // uses the port pin of the same shoulder system as a pair.
    const strider=ch.id==='strider'&&main;
    const wingPod=strider&&mod.id==='atgm';
    const lowScope=ch.id==='hunter'&&mod.id==='sniper'&&main;
    // Wing seats already reserve space on both sides of the fuselage.
    // Applying the twin-turret reduction again made the tubes too thin.
    const aircraftPod=store&&type==='rocket'
    // Raider weapons share a bore spacing set by the two wrist forks,
    // independent of whether the opposite station is occupied.
    const raiderWidth=mod.id==='atgm'?.789:mod.id==='ac20'?.724:.685;
    const breadth=scale*(ch.id==='raider'?raiderWidth:aircraftPod?(mod.id==='aamissile'?1.09:.867):wingPod?.756:lowScope?.645:siegePair?.42:warlord?(mod.id==='cannon'?.433:.496):tool?.68:shoulders?.69:paired?.551:rack?.824:giant?.831:.725);
    const hoverPin=ch.id==='saucer'&&main?peregrineSeat(mod.id):undefined;
    const spacing=hoverPin?scale*hoverPin.spacing:sharedBattery&&main?W*.137:strider?W*.352:siegePair?W*.151:shoulders?scale*.408:breadth*(rack?.292:.267);
    const axis=hoverPin?hoverPin.pin:ch.id==='warden'?.314:ch.id==='aegis'?.32:ch.id==='carriage'?.298:profile==='torso'?.259:profile==='recon'?.254:rack?.314:artillery?.335:giant?.312:.276;
    const mouth=paired||strider?spacing/scale:0;
    const gap=mouth+(breadth/scale)*(rack?.249:.201);
    const primaryLength=wingPod?.19:lowScope?.708:ch.id==='warden'&&mod.id==='hmg'?.446:ch.id==='goliath'&&mod.id==='avenger'?.769:siegePair?.664:warlord?(mod.id==='cannon'?.658:mod.id==='twin30'?.557:.613):ch.id==='titan'&&mod.id==='massdriver'?.609:ch.id==='titan'&&mod.id==='annihilator'?.589:ch.id==='crab'?(rack?.386:.474):ch.id==='strider'&&rack?.327:ch.id==='siegeplat'&&long?.51:
      ch.id==='lance'&&!giant?.221:(gunLengths[ch.id]??1)*(rack?.477*rackScale:long?.968:compact?.528:shoulders?.661:type==='tracer'?.643:.761);
    const chinLength=matriarch?(rack?.89:1.062):weaver?(compact?.794:.921):ch.id==='monolith'?(lumbar?1.18:1.01):ch.id==='titan'&&drive==='megatracks'?(mod.projectile==='melee'?.876:mod.id==='cannon'?.914:.693):long?1.61:rack?.93:compact?.87:1.22;
    const length=hoverPin&&paired&&mod.id==='prism'?L*.429:
      weaver&&mod.mount==='XL'?W*(mod.id==='annihilator'?.516:.483):
      matriarch&&!main&&!outrigger?scale*.947:outrigger?scale*chinLength:corner?scale*(rack?.87:long?1.72:ch.id==='colossus'?1.64:1.33):convoy?W*(mod.id==='mortar'?.74:rack?.53:.69):tool?breadth:store?L*store.length:main?L*primaryLength:scale*(rack?.822:long?1.31:1.111);
    t.r=scale*.3;
    if(tool && ch.id==='crab'){
      breachTool(mod.id,t,index,far,L,W,bake)
      t.tris=tris-start
      continue
    }
    if(ch.id==='scout' && tool && mod.id==='ram'){
      // Nose cassette, pointing with the car. It never yaws over the cab.
      const kit=impactCar(far)
      t.fixed=true
      t.thrust=kit.stroke*L
      bake(index+'chassis',kit.chassis,body,L,L,W)
      bake(index+'slide',kit.ram,recoil,L,L,W)
      const tip=new T.Object3D()
      tip.position.set(kit.length*L,.025*L,0)
      recoil.add(tip)
      t.muzzles.push(tip)
      t.tris=tris-start
      continue
    }
    if(matriarch && !(siegeWalker && main) && mod.id!=='stormtower'){
      if(main){
        yaw.position.y=raceHeight*k
        pitch.position.set(.377*k,1.629*k,0)
        castMetric('bearing'+index,matriarchMantle(far,rack,arms.length>1&&!outriggers[1]),yaw)
        t.depression=()=>rack?.522:.46
      }else{
        const chin=!!outrigger
        if(chin){
          yaw.position.set(4.06*k,2.09*k,0)
          t.elevation=c=>.138+.531*T.MathUtils.smoothstep(c,-.431,.153)
          t.depression=()=>.697
        }else{
          // Keep a full 360 degree traverse on the shoulder, clear of
          // the main recoil path even when tracking a separate aircraft.
          t.host=leader
          t.roofRing=true
          turrets[leader].yaw.add(yaw)
          yaw.position.set(...matriarchRoof).multiplyScalar(k)
          t.depression=c=>.089+.46*T.MathUtils.smoothstep(c,.816,.988)
        }
        pitch.position.set(.151*k,(chin?-.681:.741)*k,0)
        castMetric('bearing'+index,matriarchFork(far,chin,rack),yaw)
      }
      const gun=buildGun(mod.id,seed,far,ch.id,1,length/breadth)
      fitGun(t,index,gun,bake,length,breadth,ch.id)
      t.tris=tris-start
      continue
    }
    if(siegeWalker && main){
      const {deck,receiver,barrel}=matriarchTurret(far,arms.length>1&&!outriggers[1])
      yaw.position.y=raceHeight*k
      pitch.position.set(.79*k,1.29*k,0)
      // The raised race clears a knee at the apex of a stride. The
      // extra depression preserves the close engagement envelope.
      t.lift={rest:yaw.position.y,stroke:1.64*k,start:12,end:6,byRange:true,travelStop:.244}
      t.depression=()=>.497
      castMetric('bearing'+index,deck,yaw)
      castMetric(index+'receiver',receiver,pitch)
      castMetric(index+'slide',barrel,recoil)
      const tip=new T.Object3D()
      tip.position.x=8.02*k
      recoil.add(tip)
      t.muzzles.push(tip)
      t.r=1.29*k
      t.boreDiameter=2*linerRadius*k
      t.tris=tris-start
      continue
    }
    if(ch.id==='saucer'&&mod.id==='tesla'&&arms.length===1){
      const {deck,yoke,projector,trunnion,reach}=peregrine(far)
      const coil=W*.679
      yaw.position.set(.178*L,.284*H,0)
      // Ease the gun above the observation cell as it turns aft.
      const stroke=.356*H
      t.lift={rest:yaw.position.y,stroke,start:.44,end:-.27}
      const shaft=new T.Mesh(new T.CylinderGeometry(.09,.092,stroke/coil+.036,far?10:24))
      shaft.name='steel'
      shaft.position.y=-stroke/(2*coil)
      deck.add(shaft)
      pitch.position.copy(trunnion).multiplyScalar(coil)
      intakeStops(t,foundryScale(S),body.position.y,true)
      bake('bearing'+index,deck,yaw,coil,coil,coil)
      bake(index+'receiver',yoke,pitch,coil,coil,coil)
      bake(index+'slide',projector,recoil,coil,coil,coil)
      const tip=new T.Object3D()
      tip.position.x=reach*coil
      recoil.add(tip);t.muzzles.push(tip)
      t.tris=tris-start
      continue
    }
    if(ch.id==='broodmother' && main && mod.id==='stormtower' && arms.length===1){
      // The induction crown is flush with the hangar roof. The arc starts
      // from its live centre, independent of the animation's pitch target.
      const crown=new T.Group()
      function ring(name:string,y:number,r:number,h:number,top:number){
        const part=new T.Mesh(new T.CylinderGeometry(top,r,h,far?12:32))
        part.name=name;part.position.y=y;crown.add(part)
      }
      ring('steel',.031,.376,.062,.379)
      ring('armor',.091,.369,.066,.305)
      ring('trim',.131,.273,.015,.271)
      ring('recess',.145,.242,.016,.239)
      ring('glass',.184,.219,.067,.123)
      ring('light',.228,.103,.034,.058)
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6
        const contact=new T.Mesh(new T.BoxGeometry(.036,.061,.103))
        contact.name=j%3?'steel':'brass'
        contact.rotation.y=a
        contact.position.set(.285*Math.sin(a),.142,.285*Math.cos(a))
        crown.add(contact)
      }
      if(!far)inductionShield(crown,false)
      yaw.position.y=matriarch?raceHeight*k:.369*H
      bake('bearing'+index,crown,yaw,scale,scale,scale)
      const tip=new T.Object3D();tip.position.y=.245*scale;yaw.add(tip);t.muzzles.push(tip)
      t.tris=tris-start
      continue
    }
    if(outrigger){
      const [x,y,z]=outrigger.seat;
      if(lumbar){
        // The point-defense gun slews inside the moving forearm. Keep
        // its rearward sweep outside the elbow and the opposite knee.
        t.host=leader;
        t.roofRing=true;
        t.shoulderArc=1.31;
        turrets[leader].yaw.add(yaw);
        yaw.position.fromArray(lumbar.wrist).multiplyScalar(W);
        t.depression=()=>1.46;
      }else if(titanRace&&!outrigger.down){
        t.host=leader;
        t.roofRing=true;
        turrets[leader].yaw.add(yaw);
        yaw.position.set((x-trackedBeds.titan.ring)*L,trackedBeds.titan.wing*W,z*W);
      }else yaw.position.set(x*L,y*H,z*W);
      if(weaver){
        const second=!!outriggers[i-1]
        t.depression=()=>1.207
        const pair=second||!!outriggers[i+1]
        if(pair)t.shoulderArc=.56
        if(second){
          t.host=weapons[i-1]
          t.roofRing=true
          turrets[t.host].yaw.add(yaw)
          yaw.position.copy(turrets[t.host].pitch.position)
          yaw.position.z*=-1
        }else{
          pitch.position.set(weaverPin.arm*W,weaverPin.rise*W,pair?weaverPin.span*W:0)
          bake('bearing'+index,weaverShoulder(far,mod.id,arms[i+1]?.id),yaw,W,W,W)
        }
      }else if(titanRace){
        const height=rack?.337:.25;
        const lead=outrigger.down?trackedBeds.titan.chin:trackedBeds.titan.fork;
        const fork=titanFork(far,rack,height,lead);
        if(outrigger.down)fork.rotation.x=Math.PI;
        bake('bearing'+index,fork,yaw,scale,scale,scale);
        pitch.position.set(lead*scale,(outrigger.down?-height:height)*scale,0);
        if(outrigger.down){
          t.elevation=()=>.12;
          t.depression=()=>mod.id==='cannon'?.565:.412;
        }else{
          t.depression=c=>.118+.912*T.MathUtils.smoothstep(c,-.34,.19);
        }
      }else if(ch.id==='goliath'&&mod.id==='tesla'){
        const drop=.389;
        const fork=station('yoke',.30,false,far,0,mod.id,mod.category,drop,giant,0,false,ch.id);
        fork.rotation.x=Math.PI;
        bake('bearing'+index,fork,yaw,scale,scale,scale);
        pitch.position.set(.082*scale,-drop*scale,0);
        t.elevation=c=>.921-.321*T.MathUtils.smoothstep(-c,.52,.827);
      }else if(!fixed){
        const underRack=ch.id==='titan'&&outrigger.down&&mod.id==='missilebattery';
        // A suspended battery needs clearance above the top row of
        // cells. The carrier's four-row pack has the deepest yoke.
        const offset=underRack?.345:ship?(mod.id==='missilebattery'?.361:rack?.311:.252):.198;
        if(ship){
          const stop=navalStop(ch.id,mod.id,!!outrigger.down);
          if(outrigger.down)t.elevation=stop;
          else t.depression=stop;
        }
        const mount=ship?navalCradle(far,offset,rack):station('yoke',.30,false,far,0,mod.id,mod.category,offset,giant,0,false,underRack?'titan':'');
        if(ch.id==='monolith'&&outrigger.down){
          mount.add(monolithSling(far));
          t.depression=()=>1.46;
        }
        if(outrigger.down)mount.rotation.x=Math.PI;
        bake('bearing'+index,mount,yaw,scale,scale,scale);
        pitch.position.set(.082*scale,(outrigger.down?-offset:offset)*scale,0);
      }
    }else if(weaver&&main){
      yaw.position.set(weaverPin.pivot*W,weaverPin.race*W,0)
      pitch.position.set(weaverPin.throw*W,weaverPin.height*W,0)
      // Protect the ground and the underside of the arch at point blank.
      t.depression=()=>.327
      t.elevation=c=>.151+.132*T.MathUtils.smoothstep(Math.abs(c-.48),.19,.37)
      bake('bearing'+index,weaverYoke(far,mod.id),yaw,W,W,W)
    }else if(ch.id==='monolith' && main){
      yaw.position.y=keep.race*W;
      pitch.position.set((mod.id==='stormtower'?keep.crown:keep.lead)*W,keep.axis*W,keep.side*W);
      if(mod.id!=='stormtower')t.depression=()=>1.345;
      bake('bearing'+index,monolithTurret(mod.id,raised>0,far,!!lumbar&&!!outriggers[1]),yaw,W,W,W);
    }else if(ch.id==='lance' && main){
      yaw.position.y=lanceBed.race*W;
      pitch.position.set(lanceBed.lead*W,lanceBed.axis*W,lanceBed.side*W);
      t.depression=()=>1.284;
      bake('bearing'+index,lanceCradle(far,mod.id,raised>0,!!lumbar&&!!outriggers[1]),yaw,W,W,W);
    }else if(warlord){
      // Train the waist on the target and let both arms toe in. The
      // stops leave space between the two brakes and the raised knee.
      t.shoulderArc=mod.id==='twin30'?.53:.48;
      t.depression=()=>.872;
      if(sister){
        t.host=leader;
        t.roofRing=true;
        turrets[leader].yaw.add(yaw);
        yaw.position.set(W*warlordPin.lead,W*warlordPin.height,W*warlordPin.span);
      }else{
        yaw.add(body.getObjectByName('hull')!);
        pitch.position.set(W*warlordPin.lead,W*warlordPin.height,-W*warlordPin.span);
        bake('bearing'+index,warlordYoke(far,mod.id,paired),yaw,W,W,W);
      }
    }else if(light && ch.id==='raider'){
      // Train the waist on the target and toe both wrists in. Sharing
      // convergence keeps the point-blank lane open without letting
      // either barrel swing through the chest on a split command.
      if(paired)t.shoulderArc=.525;
      if(sister){
        t.host=leader;
        t.roofRing=true;
        turrets[leader].yaw.add(yaw);
        yaw.position.copy(turrets[leader].pitch.position);
        yaw.position.z*=-1;
      }else{
        const {group,pin}=raiderCradle(L,W,H,paired,far);
        yaw.add(body.getObjectByName('hull')!);
        pitch.position.copy(pin);
        bake('bearing'+index,group,yaw);
      }
    }else if(corner){
      // Separate corner towers have no common turntable. Preserve each gun's
      // own pitch and recoil when the opposite station traverses.
      const [x,y,z]=corner;
      const race=station(profile,gap*2,false,far,0,mod.id,mod.category,axis,giant,0,false,ch.id);
      yaw.position.set(x*L,y*H-.09*scale,z*W);
      bake('bearing'+index,race,yaw,scale,scale,scale);
      pitch.position.set(.082*scale,axis*scale,0);
    }else if(convoy){
      convoy.mount(sockets[index],index,mod.id,yaw,pitch)
    }else if(store){
      yaw.position.set(store.x*L,store.y*H,store.z*W);
      if(!store.fixed){
        const stop=flightPitchLimit(ch.id,store);
        if(store.top&&mod.id==='aamissile'&&(ch.id==='interceptor'||ch.id==='strikejet'))t.exitPitch=.245;
        if(store.top)t.depression=stop;
        else t.elevation=stop;
        // The two-row cassettes need room for the top cells under the
        // wing. Leave the yaw bearing at the spar, drop only the pins.
        const drop=store.top?0:breadth*(mod.id==='rockets'?.391:mod.id==='swarm'?.287:0);
        pitch.position.y=-drop;
        bake('bearing'+index,flightBearing(store,H,breadth,far,drop),yaw);
      }
    }else{
      if(sister){
        t.host=main?leader:weapons[i-1];
        turrets[t.host].yaw.add(yaw);
      }else{
        if(main){
          const bed=ch.id==='titan'?(drive==='megatracks'?[trackedBeds.titan.ring,.335]:[.221,.308]):strider?[-.057,.264]:lowScope?[0,.213]:light&&tool?[0,.126]:ch.id==='aegis'?[aegisDeck.x,aegisDeck.y]:ch.id==='carriage'?[gunDeck.x,gunDeck.y]:ch.id==='broodmother'?[0,.37]:ch.id==='crab'?[trackedBeds.crab.ring,.252]:turretBeds[ch.id];
          if(offsetBreacher)yaw.position.z=trackedBeds.crab.gunSide*W;
          yaw.position.y=(bed?.[1]??(tool&&ch.id==='mantis'?-.119:.257))*H-(profile==='torso'?.103:tool?.058:.09)*scale;
          yaw.position.x=(bed?.[0]??(artillery?-.062:long?-.035:rack?-.061:0))*L;
        }
        else {
          // Independent anti-air yokes sit in a common transverse fairing.
          const host=turrets[leader];
          t.host=leader;t.roofRing=true;
          host.yaw.add(yaw);
          const slot=i-(twin?2:1)-outriggers.slice(twin?2:1,i).filter(Boolean).length;
          const [x,y,z]=roofPivot(ch.id,slot,paired,rotaryKeep||primary?.id==='skyfortress');
          const cradle=host.r/.3;
          if(ch.id==='lance')yaw.position.set(...lanceBed.flak).multiplyScalar(W)
          else yaw.position.set(x*cradle,y*cradle,z*cradle);
        }
        if(main && light){
          // Carry the armored shoulders, their magazines and the rear
          // exchangers on the waist bearing. Feet and hip shafts stay put.
          const torso=body.getObjectByName('hull')!;
          torso.position.copy(yaw.position).negate();
          yaw.add(torso);
        }
        const bearing=main&&alternateWalker?longarmFork(far,mod.id,axis)
          :station(main?profile:'yoke',main?gap*2:paired?.51:.30,paired,far,raised,mod.id,mod.category,axis,giant,mouth,auxiliary===2&&arms.at(-1)?.id===arms.at(-2)?.id,ch.id);
        if(main && offsetBreacher)t.depression=c=>.308-.065*Math.max(0,-c);
        if(main && ch.id==='warden')t.depression=c=>.287-.110*Math.max(0,-c)-.074*Math.max(0,c);
        if(main && alternateWalker){
          yaw.position.y+=scale*.213;
          t.lift={rest:yaw.position.y,stroke:scale*.155,start:8.2,end:4.2,byRange:true};
          // The open nose permits more depression between the front
          // knees. Rise over the hips before crossing either shoulder.
          t.depression=c=>.339-.141*T.MathUtils.smoothstep(c,.50,.80)
            +.147*T.MathUtils.smoothstep(c,.938,1)+.063*T.MathUtils.smoothstep(-c,.64,1);
          if(mod.id==='cruise')t.exitPitch=.171;
        }
        if(main && ch.id==='juggernaut'){
          // A short throw over the nose also needs to clear the pressure
          // tanks when the target circles behind. Raise only at close range.
          const stroke=scale*.313;
          raisedRace(bearing,stroke/scale+.031,.295,far);
          t.lift={rest:yaw.position.y,stroke,start:11.9,end:3.53,byRange:true,travelStop:.074};
          t.depression=c=>.415+.018*Math.max(0,-c);
        }
        if(main && ch.id==='scout')t.depression=()=>.26;
        if(main && ch.id==='aegis'){
          // Elevate over the turning antenna when covering the tail.
          t.depression=aegisDepression;
          const stroke=H*.361;
          raisedRace(bearing,stroke/scale+.052,.219,far);
          t.lift={rest:yaw.position.y,stroke,start:-.24,end:-.69};
        }
        if(main && ch.id==='titan' && drive==='megatracks'){
          // A forward throw frees the XL sleeve above the glacis. Raise
          // only enough to clear the folded booms through a broadside.
          const stroke=H*.139;
          raisedRace(bearing,stroke/scale+.068,.302,far);
          t.lift={rest:yaw.position.y,stroke,start:.994,end:.86};
          t.depression=titanDepression;
          for(const p of outriggers)if(p&&!p.down)bearing.add(titanWing(far,p,L/W));
        }
        if(main && ch.id==='titan' && drive==='legs'){
          // The standing hull shoots down over the folded mantle. The
          // tracked hull keeps its recessed turntable.
          yaw.position.y+=(.103+raisedRace(bearing,.037,.265,far))*scale;
        }
        if(ch.id==='goliath'&&raised&&(rotaryKeep||primary?.id==='skyfortress')){
          // Neither barrel can intrude on the other while the director
          // traverses independently above the rising breech.
          if(main)t.elevation=rotaryKeep?()=>.225:()=>.357;
          else t.depression=rotaryKeep?()=>.27:()=>.204;
        }
        if(main && ch.id==='leviathan'){
          // Depress over the two magazine shoulders while withdrawing.
          // The sleeve nests inside the transfer well when firing forward.
          const stroke=H*.246;
          raisedRace(bearing,.203+stroke/scale,.304,far);
          yaw.position.y+=.293*scale;
          t.lift={rest:yaw.position.y,stroke,start:-.42,end:-.81};
        }
        if(main && (ch.id==='bastion'||ch.id==='goliath'||offsetBreacher)){
          // Begin the Crab's lift before crossing the inboard filter pack.
          // Full extension clears the fan when the nose is pointed away.
          const [travel,start,end]=offsetBreacher ? [.24,.83,-.25]
            : ch.id==='bastion' ? [.257,.28,-.32]
            // The Avenger's spinning outer tubes sweep the forward
            // arm before the centerline reaches a broadside.
            : rotaryKeep ? [.354,1,.71]
            : [.247,.14,-.41];
          if(rotaryKeep){
            yaw.position.y+=.03*H;
            t.depression=avengerDepression;
          }
          const stroke=H*travel;
          t.lift={rest:yaw.position.y,stroke,start,end};
          // Nested piston sleeve retracts into the well below the deck.
          const shrouded=offsetBreacher || ch.id==='goliath';
          if(shrouded){
            raisedRace(bearing,stroke/scale,offsetBreacher?.244:.26,far);
          }
          const neck=shrouded ? .042 : stroke/scale;
          const sleeve=new T.Mesh(new T.CylinderGeometry(.21,.223,neck+.05,far?12:32));
          sleeve.position.y=.048-neck/2;
          sleeve.name='steel';
          bearing.add(sleeve);
        }
        bake('bearing'+index,bearing,yaw,scale,scale,scale);
      }
      if(tool)pitch.position.set((ch.id==='mantis'?1.104:.414)*scale,.146*scale,paired?(sister?.405:-.405)*scale:0);
      else pitch.position.set((main?axleLead(ch.id):.082)*scale,(main?axis:.198)*scale,paired||strider?(sister?spacing:-spacing):0);
      if(ch.id==='titan'&&drive==='megatracks'&&main)pitch.position.x=trackedBeds.titan.lead*scale;
      if(hoverPin){
        intakeStops(t,foundryScale(S),body.position.y);
        if(sister){
          t.shoulderArc=hoverPin.stop;
          t.table=turrets[leader].yaw;
        }
      }
      if(ch.id==='leviathan'&&main){
        if(sister){
          // Limit toe-in at the outer edge of the other tube. The wider
          // missile pack also needs clearance from the outboard journal.
          t.shoulderArc=mod.id==='siege240'?.186:mod.id==='missilebattery'?.211:.327;
          t.table=turrets[leader].yaw;
        }
        if(mod.id==='siege240')t.depression=siegeDepression;
        if(mod.id==='missilebattery')t.depression=()=>.512;
      }
      if(lanceFlak){
        pitch.position.x=lanceBed.flakLead*scale;
        // Keep the two low tubes above the cantilever when swivelling
        // inboard. The muzzle is free to lower over the leading edge.
        t.depression=c=>.33+.89*T.MathUtils.smoothstep(c,.18,.53);
      }
      if(sister){
        // The common saddle turns with the lead weapon. Traverse the
        // second gun about its own trunnion, without orbiting the saddle.
        if(mod.projectile==='melee'||fixed)t.coupled=true;
        else{
          t.roofRing=true;
          yaw.position.copy(pitch.position);
          pitch.position.set(0,0,0);
        }
      }
    }
    // Park the mortar on its arc. Live aim takes over this same pitch joint.
    if(!plane&&mod.id==='mortar')pitch.rotation.z=convoy?1.03:.56;
    if(ch.id==='siegeplat'&&mod.id==='howitzer')pitch.rotation.z=.46;
    if(main && !paired && ch.id==='monolith' && mod.id==='stormtower'){
      // A vertical discharge column conducts through its crown. Its locator
      // remains on the turntable even as the targeting system changes pitch.
      const {tower,electrodes,height}=stormCrown(far,scale)
      t.electrodes=electrodes
      tower.position.set(keep.crown*W/scale,.169*W/scale,keep.side*W/scale)
      bake(index+'receiver',tower,yaw,scale,scale,scale)
      const tip=new T.Object3D()
      tip.position.set(keep.crown*W,.169*W+height,keep.side*W)
      yaw.add(tip);t.muzzles.push(tip)
      t.tris=tris-start
      continue
    }
    const gun=buildGun(mod.id,seed,far,ch.id,paired&&!sister?-1:1,length/breadth);
    if(lumbar&&outrigger?.down)wristGrip(gun,far,breadth/length);
    if(convoy&&mod.id==='mlrs')trainLatch(gun,far)
    // The slipper midpoint sits under both fixed ejector heads. Keep
    // the casing clear of the pylon even when swapping payload sizes.
    if(store?.fixed) pitch.position.set(-.17*length,-gun.userData.shoeHeight*breadth-.013*H,0);
    if(ch.id==='siegeplat' && !paired && main){
      // Bake the rack into the elevating receiver without another draw call.
      const rack=siegeMount(far,gap,axis,true);
      rack.scale.set(scale/length,scale/breadth,scale/breadth);
      rack.updateMatrixWorld(true);
      for(const part of [...rack.children]){
        const mesh=part as T.Mesh;
        mesh.geometry.applyMatrix4(mesh.matrixWorld);
        mesh.position.setScalar(0);
        mesh.quaternion.identity();
        gun.add(mesh);
      }
    }
    fitGun(t,index,gun,bake,length,breadth,ch.id,tool);
    // Turn the complete Mantis drive, including the axle, onto its edge.
    if(ch.id==='mantis'&&tool&&t.spin)recoil.rotation.x=Math.PI/2;
    if(ch.id==='mantis'&&tool){
      // The spike has the shortest throw. The electrodes work just
      // above the plate, the saw teeth bite down onto it.
      pitch.rotation.z=mod.id==='shockprod'?-.245:-.31;
      t.thrust=(mod.id==='ram'?.472:mod.id==='shockprod'?.585:.68)*breadth;
      // The stock throw is the idle drill. Two nested stages can follow
      // an actual target to its leading surface before the common stop.
      if(t.second){t.cutterDip=pitch.rotation.z;t.ramLimit=1.84*length}
    }
    t.tris=tris-start;
  }
  // Match the distance clock from units-adapter.phaseFor. Shorter spider
  // cycles keep the outstretched end legs within reach while strafing.
  const giant=drive==='legs'&&['titan','lance','monolith','warlord'].includes(ch.id)
  const pace=(ch.id==='broodmother'?1.8:1.3)
  const cycle=3.2*(giant?.2+.2*S:(.14+.17*S)/pace)/foundryScale(S)
  // A rolling toe can land before the flat sole. Include raised lugs
  // on the giants, and skip all upper-leg vertices in the frame loop.
  const soles=giant?moving.map(joint=>{
    const mesh=joint.children[0] as T.Mesh
    const pos=mesh.geometry.attributes.position
    mesh.geometry.computeBoundingBox()
    const floor=mesh.geometry.boundingBox!.min.y
    const points=new Map<string,T.Vector3>()
    for(let i=0;i<pos.count;i++){
      if(pos.getY(i)>floor+(giant?.076:.00001))continue
      const v=new T.Vector3().fromBufferAttribute(pos,i)
      points.set(v.x+','+v.z+','+v.y,v)
    }
    return [...points.values()]
  }):undefined
  const restHeights=moving.map(joint=>joint.position.y);
  root.name='foundry';
  return {root,body,design,team,turrets,turbines,L,W,S,flying,radius:Math.max(L,W)*.65,tris,
    animate(time,dt,speed,dir=0,brace=0,fanTime=time){
      convoy?.steer(dir)
      if(walk)walk(time,dt,speed,dir)
      if(columns)columns(time,speed,dir)
      for(const step of presses)step(time,speed,dir,cycle/suspension)
      if(blade)blade.rotation.z=.112*speed
      if(array)array.rotation.y=time*1.2
      if(fans)fans(fanTime)
      gait?.pose(time,speed,dir,brace)
      moving.forEach((joint,i)=>{
        if(joint.name==='rotor'){
          // Four blades at 30 rad/s nearly repeat the same silhouette
          // every 20 Hz simulation tick. Slow the high-inertia rotors.
          const rate=ch.id==='heavyheli'?20:ch.id==='gunship'?24:30
          joint.rotation.y=fanTime*(i%2?-rate:rate)
          return
        }
        const offset=i+(joint.position.z>0&&moving.length%4===0?1:0)
        let lift:number
        if(strides.length||giant){
          const phase=time*(giant?1:pace)+.5*offset
          const distance=contactPhase(phase)*speed*cycle
          const x=distance*Math.cos(dir)/(alternateWalker?suspension:L),z=distance*Math.sin(dir)/base.scale.z
          lift=.059*speed*Math.max(0,-Math.sin(phase*Math.PI*2))**2
          if(strides.length){strides[i](x,lift,z);return}
          joint.rotation.z=Math.atan2(x,clearance/suspension)
          joint.rotation.x=-Math.atan2(z,clearance/suspension)
        }else{
          const stride=time*6.28+Math.PI*offset
          const swing=Math.sin(stride)*speed
          joint.rotation.z=(soles?.21:.29)*swing*Math.cos(dir)
          joint.rotation.x=(soles?-.114:-.19)*swing*Math.sin(dir)
          lift=.045*speed*Math.max(0,Math.cos(stride))
        }
        let y=restHeights[i]
        if(soles && speed>0){
          joint.updateMatrix()
          const m=joint.matrix.elements
          let bottom=Infinity
          for(const v of soles[i])bottom=Math.min(bottom,m[1]*v.x+m[5]*v.y+m[9]*v.z)
          y=-clearance/suspension-bottom
        }
        joint.position.y=y+lift;
      });
    }};
}

// Scale the complete assembly around its ground origin on the battlefield.
export function foundryScale(size: number) {
  return size >= 5 ? .96 : size === 4 ? .89 : size === 3 ? .83 : bodyScale(size);
}
