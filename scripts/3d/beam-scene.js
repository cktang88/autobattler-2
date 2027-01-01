// Inspect a legal, fitted weapon through the same spawn, event and render
// paths as a match. Only the lens and the choice of recorded frames change.
import { Vector3 } from 'three';
import { MODULE_BY_ID } from '../../src/shared/parts.ts';
import { frameErrors } from '../../src/shared/frames.ts';
import { DT } from '../../src/shared/sim/types.ts';
import { ArmorSocket } from '../../src/client/render3d/statusPatch.ts';
import { nearestPlate, surfaceStop } from '../../src/client/render3d/bore-clearance.ts';
import { battle, subject, view } from './battle-scene.js';
import { arsenal, installation, rangeRig, rangeTarget } from './arsenal.ts';

// Width of the close-up in cells. Some optics are much smaller than the
// ordinary play camera can resolve. Keep their exit planes in the frame.
const mounts = {
  annihilator:['titan',5.7], laser:['scout',1.7], heatray:['arachnid',2.1],
  voidlance:['monitor',2.6], plasma:['warlord',2.5], twinlaser:['arachnid',2.1],
  prism:['saucer',2.1], leech:['arachnid',2.1], entropy:['scorpion',2.5],
  slowbeam:['aegis',2.1], disarm:['aegis',2.1], gravity:['saucer',2.1],
  arclance:['monitor',2.6], tesla:['warden',2.2], stungun:['petrel',1.6],
  stormtower:['monolith',5], stormcore:['titan',5.7], massdriver:['lance',5.5],
  lightrail:['hunter',2.2], railgun:['colossus',2.5],
};
window.optics=Object.keys(mounts);
window.weapons=arsenal.map(m=>m.id);
const triggered=id=>battle.events.some(e=>e.t==='fire' && e.unit===subject.id && e.moduleId===id);
const sub=3;

// Read the instance data sent to Three.js. Some projectiles have both
// solid hardware and a tracer, while the smallest rounds are light only.
// This deliberately sees all fire in the frame, including return fire.
function projectiles(proj){
  const casings=[];
  const collect=(shape,mesh)=>{
    const a=mesh.instanceMatrix.array;
    for(let i=0;i<mesh.count;i++){
      const j=i*16;
      casings.push({shape,center:[a[j+12],a[j+13],a[j+14]],
        length:Math.hypot(a[j],a[j+1],a[j+2]),diameter:Math.hypot(a[j+4],a[j+5],a[j+6])});
    }
  };
  collect('body',proj.bodies);
  for(const [shape,set] of Object.entries(proj.shells))collect(shape,set.mesh);
  const g=proj.streaks.mesh.geometry;
  const traces=Array.from({length:g.instanceCount},(_,i)=>{
    const a=new Vector3().fromBufferAttribute(g.attributes.iA,i);
    const b=new Vector3().fromBufferAttribute(g.attributes.iB,i);
    const mode=g.attributes.iB.getW(i);
    return {kind:mode< -1?'corona':mode<0?'exhaust':mode>=2?'tracer':'streak',
      length:a.distanceTo(b),halfWidth:g.attributes.iA.getW(i),core:g.attributes.iC.getW(i)};
  });
  return {casings,traces};
}
let resetTake;

// In a close duel the two hulls can hide part of a barrel in projection.
// Test both directions. Negative clearance means an actual solid crossed
// the final section of a bore before its muzzle, not a camera overlap.
function boreGaps(source,other) {
  const gaps=[],start=new Vector3(),tip=new Vector3(),axis=new Vector3(),touch=new Vector3();
  for(const [slot,g] of source.turrets.entries()){
    if(!g || g.shot==='melee')continue;
    for(let tube=0;tube<g.muzzles.length;tube++){
      if(!source.muzzleWorld(slot,tip,tube) || !source.muzzleDir(slot,axis,tube))continue;
      const length=start.setFromMatrixPosition(g.pitch.matrixWorld).distanceTo(tip);
      start.copy(tip).addScaledVector(axis,-length);
      touch.copy(tip).addScaledVector(axis,.001);
      const hit=surfaceStop(other.tpl.solids,other,start,touch,false);
      if(hit<0 && nearestPlate(other.tpl.solids,other,tip,touch)<0)continue;
      gaps.push({slot,tube,clearance:(hit<0 ? 1 : -1)*touch.distanceTo(tip)});
    }
  }
  return gaps;
}

window.lineup=(id,seed,{hull,enemy,timing='fire',level=1,map='bastion',origin=[48,52],separation}={})=>{
  const gun=MODULE_BY_ID.get(id);
  const fit=installation(id,hull??mounts[id]?.[0]);
  const [foe,slots]=enemy?.split(':')??[];
  const defender=foe?rangeRig(foe,(slots??'').split(',').map(s=>s||null)):
    rangeTarget(!gun.targetsGround && !!gun.targetsAir);
  const chassis=fit.chassis;
  const [x,y]=origin;
  const status={target:0,groups:[
    {side:0,chassis,mounts:fit.mounts,level,x,y},
    // Give the aircraft room to reach speed before crossing its drop
    // point. A strafing pass from six cells starts over the target.
    {side:1,chassis:defender.chassis,mounts:defender.mounts,x,y:y-(separation??(gun.category==='bomb'?29:gun.range+5))},
  ]};
  // The final impact must advance in real game time after the casualty.
  if(timing==='kill')status.groups.push({side:1,chassis:'warden',mounts:['hmg'],x:5,y:5});
  const prepare=()=>window.prepare(map,seed,0,false,{status,quality:1});
  resetTake=prepare;
  prepare();
  for(const u of battle.units){
    const errors=frameErrors(u.design);
    if(errors.length)throw Error(id+' '+errors.join(', '));
  }
  // Find the actual releases, including traverse and range time. Rebuild
  // for the take so every pre-ignition sample has a real simulation pose.
  let first,second,offset;
  const victim=battle.units[1];
  while(!battle.done && battle.tick<(timing==='fire'?(first?first+10:400):1200)){
    battle.step();
    if(triggered(id)){
      if(!first)first=battle.tick;
      else if(!second)second=battle.tick;
    }
    if(timing==='fire' && second)break;
    if(timing==='hit' && battle.events.some(e=>e.t==='hit'&&e.moduleId===id&&e.unit===victim.id)
       || timing==='kill' && !victim.alive){
      offset=(battle.tick-first)*sub;
      break;
    }
  }
  if(!first)throw Error(id+' never fired');
  if(timing!=='fire' && offset===undefined)throw Error(id+' no '+timing);
  prepare();
  return {first,second,chassis,level,defender,timing,offset:offset??0,map,origin,separation};
};

window.record=async(id,plan,samples,yaw,scale,take='muzzle',quality=1,fixedSpan,probe=false,lens={})=>{
  const {first,second,offset}=plan;
  const mount=subject.design.mounts.indexOf(id);
  const frames=(samples??[...(first>1?[-1]:[]),0,3,second?(second-first)*sub:30]).map(f=>f+offset);
  const start=Math.min(...frames),end=Math.max(...frames);
  if(Math.min(...frames)<(1-first)*sub)throw Error('First available sample for '+id+' is '+(1-first)*sub);
  // A knee and a foot can be a whole close-up apart. Scout the exact
  // first strike without drawing to GL, then lead into it on the same
  // lens. No edits to the battle, the weapon or a projectile in flight.
  let lead;
  if(!probe && take==='impact' && plan.timing==='hit'){
    // A narrow lens aimed at a Titan's hips can cull the roof before
    // the bomb arrives. Acquire the contact with the whole rig in view.
    lead=await window.record(id,plan,[0],yaw,1,take,quality,34,true);
    resetTake();
  }
  const canvas=view.renderer.domElement, render=view.render;
  const target=battle.units[1], top=take==='overhead', impact=take==='impact';
  const piercing=MODULE_BY_ID.get(id).projectile==='rail';
  const melee=MODULE_BY_ID.get(id).projectile==='melee';
  const both=top||take==='exchange', range=subject.y-target.y;
  const span=(fixedSpan??(both?range+15:impact?8:mounts[id]?.[1]??Math.max(2,subject.stats.size*1.35)))/scale;
  const k=canvas.clientWidth/span, zoom=k/view.cam.minK;
  const {orbit=0,push=1,low=0,clean=false}=lens;
  let magnification=1;
  view.reset(battle);
  view.quality=quality;
  view.setTilt(!top);
  view.time=0;
  view.ui.scene.visible=!clean;
  view.lowTake=top?0:low;
  view.cam.maxK=Math.max(k*Math.max(1,push),view.cam.maxK);
  view.cam.yaw=view.cam.tyaw=yaw;
  // The previous lens may be above a Titan. Acquire the next gun in
  // a wide view before following its rendered matrix at macro scale.
  view.lensHeight=0;
  view.focusOn(subject.x,subject.y,Math.min(zoom,5),true);
  const tip=new Vector3(),center=new Vector3(),dir=new Vector3(),contact=new Vector3(),stats=[];
  let capture=false, entry;
  // Area fire needn't leave a scar on the principal victim. Observe the
  // resolved burst before the view releases this tick's flight records.
  const handle=view.handleEvent, bursts=new Map();
  if(impact)view.handleEvent=function(e,...args){
    const result=handle.call(view,e,...args);
    if(e.t==='explode' && e.moduleId===id){
      const key=e.splashRound??e.round;
      const spot=view.detonations?.get(key);
      // A near miss can hurt both feet through splash. Keep its ground
      // contact in frame even when no plate owns the damage event.
      if(key!==undefined && spot)bursts.set(key,new Vector3(spot.x,spot.y,spot.z));
      else if(e.splashRound!==undefined && !e.air)
        bursts.set(e.splashRound,new Vector3(e.x,view.surface?.height(e.x,e.y)??0,e.y));
    }
    return result;
  };
  // Follow the moving muzzle, including recoil and any alternation
  // between tubes. The game still computes every intervening pose.
  view.render=function(count){
    const unit=view.bu.get(subject.id), rig=unit?.rig, n=rig?.muzzleCount(mount);
    if((!unit?.posed||!n)&&!impact)throw Error(id+' missing live muzzle at tick '+battle.tick);
    if(both){
      center.set((subject.x+target.x)*.5,top?0:4.4,(subject.y+target.y)*.5);
    }else if(impact){
      // Follow the receiver through a stride, then hold the last contact
      // through the flare's decay. Do not move it to a guessed ground spot.
      const column=view.fx.group.getObjectByName('beam-ribbons')?.geometry;
      const receiver=view.bu.get(target.id);
      // A burst can hit a different joint before the first flash fades.
      // Track the struck piece without cutting the camera to every hit.
      const plate=receiver?.impact?.socket??receiver?.damage?.marks[0]?.socket;
      if(!entry && plate && !melee && plan.timing==='hit' && MODULE_BY_ID.get(id).projectile!=='beam'){
        entry=new ArmorSocket();
        entry.attach(receiver.rig,{mesh:plate.mesh,point:plate.pose(receiver.rig)});
      }
      if(receiver && entry)contact.copy(entry.pose(receiver.rig));
      else if(piercing && receiver?.impact)contact.copy(receiver.impact.socket.pose(receiver.rig));
      else if(melee && rig)rig.muzzleWorld(mount,contact);
      else if(!piercing && MODULE_BY_ID.get(id).projectile==='beam' && column?.instanceCount)
        contact.fromBufferAttribute(column.getAttribute('iB'),0);
      else if(receiver?.damage?.marks.length)
        contact.copy(receiver.damage.marks[0].socket.pose(receiver.rig));
      else if(!contact.lengthSq() && receiver){
        const event=battle.events.find(e=>e.t==='hit'&&e.moduleId===id&&e.unit===target.id);
        if(event){
          const at=bursts.get(event.splashRound??event.round?.id);
          if(at)contact.copy(at);
          else if(lead)contact.copy(lead).add(receiver.rig.root.position);
          else contact.set(event.x,receiver.rig.root.position.y+receiver.rig.midY,event.y);
        }
      }
      if(lead && battle.tick<first+offset/sub)center.copy(lead).add(receiver?.rig.root.position??tip.set(target.x,0,target.y));
      else if(contact.lengthSq())center.copy(contact);
      else if(receiver)center.copy(receiver.rig.root.position).y+=receiver.rig.midY;
      else center.set(target.x,target.flying?2.3:.65,target.y);
    }else{
      center.set(0,0,0);
      for(let i=0;i<n;i++)center.add(rig.muzzleWorld(mount,tip,i));
      center.divideScalar(n);
    }
    view.lensHeight=center.y-(view.surface?.height(center.x,center.z)??0);
    view.focusOn(center.x,center.z,zoom*magnification,true);
    if(capture)render.call(view,count);
    else {view.syncCamera();view.layer.flush(view.camera);}
  };
  try{
    // A projector can ignite on tick one. Give the tracking lens its
    // deployment pose first so the first flash uses the same level of
    // detail as the rest of the shot. Do not step the simulation.
    if(first===1 && take==='muzzle')view.drawBattle(battle,0);
    for(let f=(1-first)*sub;f<=end;f++){
      const sample=(f%sub+sub)%sub;
      if(!sample){
        battle.step();
        if(battle.tick===first && !triggered(id))throw Error(id+' failed to repeat the shot');
        view.pushEvents(battle.events);
      }
      capture=!probe && frames.includes(f);
      if(orbit || push!==1){
        const u=end>start?Math.max(0,(f-start)/(end-start)):.5;
        const t=u*u*(3-2*u);
        view.cam.yaw=view.cam.tyaw=yaw+orbit*(t-.5);
        magnification=push**t;
      }
      view.drawBattle(battle,DT/sub);
      if(!capture)continue;
      // A twin or a prism may alternate apertures. Keep the lens steady
      // between them but report the exact active muzzle for each frame.
      const rig=view.bu.get(subject.id).rig;
      const tube=view.lastBarrel.get(subject.id*16+mount)??0;
      const muzzle=rig.muzzleWorld(mount,tip,tube)?.toArray();
      rig.muzzleDir(mount,dir,tube);
      const ndc=center.clone().project(view.camera);
      if(take==='muzzle'&&!(Math.abs(ndc.x)<.08 && Math.abs(ndc.y)<.08))throw Error(id+' muzzle out of frame');
      const aperture=(rig.turrets[mount].boreDiameter??0)*rig.root.scale.x;
      const receiver=view.bu.get(target.id);
      const plate=receiver?.impact?.socket??receiver?.damage?.marks[0]?.socket;
      const marks=receiver?.damage?.marks.map(m=>({
        mesh:m.mesh,local:m.socket.local.toArray(),world:m.socket.pose(receiver.rig).toArray(),radius:m.radius,
        type:m.etched?'etch':m.burn?'scorch':'entry',
      }))??[];
      const hit=plate && {mesh:plate.mesh,world:plate.pose(receiver.rig).toArray(),
        age:receiver.impact?view.time-receiver.impact.time:undefined};
      const column=view.fx.group.getObjectByName('beam-ribbons')?.geometry;
      const lines=Array.from({length:column?.instanceCount??0},(_,index)=>{
        const start=new Vector3().fromBufferAttribute(column.getAttribute('iA'),index);
        const end=new Vector3().fromBufferAttribute(column.getAttribute('iB'),index);
        const width=column.getAttribute('iA').getW(index);
        const sigma=width*column.getAttribute('iColor').getW(index);
        // Measure the rendered endpoint independently of the simulation's
        // hit event. Shield interceptions and through-shots leave the hull.
        let surface;
        if(receiver?.posed && target.alive){
          const body=receiver.rig, armor=body.tpl.solids, nearest=new Vector3();
          const mesh=nearestPlate(armor,body,end,nearest);
          const entry=end.clone().addScaledVector(end.clone().sub(start).normalize(),.05);
          const first=surfaceStop(armor,body,start,entry,false);
          if(mesh>=0)surface={mesh,gap:end.distanceTo(nearest),first,
            fraction:(end.y-body.root.position.y)/body.height,
            inside:first<0?undefined:start.distanceTo(end)-start.distanceTo(entry),
            shield:target.shield>0||target.auraShield>0};
        }
        return {start:start.toArray(),end:end.toArray(),tipDistance:start.distanceTo(tip),width,sigma,
          surface,
          shaft:column.getAttribute('iPower').getX(index),charge:column.getAttribute('iDrive').getX(index),
          angle:dir.angleTo(end.sub(start))*180/Math.PI};
      });
      const trigger=sample?undefined:battle.events.find(e=>e.t==='fire'&&e.unit===subject.id&&e.mount===mount);
      const gaps=plan.separation && receiver?.posed && target.alive && subject.alive
        ? {source:boreGaps(rig,receiver.rig),target:boreGaps(receiver.rig,rig)} : undefined;
      stats.push({f:f-offset,tick:battle.tick,sample,fire:!!trigger,tube,muzzle,dir:dir.toArray(),
        gaps,
        boreHeat:rig.turrets[mount]?.boreHeat,particles:view.fx.particleCount,
        ...projectiles(view.fx.proj),
        blocked:rig.blocked(mount),aimHeight:trigger?.aimHeight,
        aperture,pupilPixels:aperture*k*magnification,focus:center.toArray(),lines,hit,marks,
        energy:sample?undefined:battle.events.find(e=>e.t==='beam'&&e.unit===subject.id&&e.mount===mount)?.energy??trigger?.energy,
        hp:target.hp,hits:sample?[]:battle.events.filter(e=>e.t==='hit'&&e.unit===target.id)});
      await window.saveShot(id,f-offset,canvas.toDataURL('image/jpeg',.96));
    }
    if(probe)return center.sub(view.bu.get(target.id)?.rig.root.position??tip.set(target.x,0,target.y));
    return stats;
  } finally {view.render=render;view.handleEvent=handle;}
};
