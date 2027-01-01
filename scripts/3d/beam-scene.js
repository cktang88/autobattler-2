// Inspect a legal, fitted weapon through the same spawn, event and render
// paths as a match. Only the lens and the choice of recorded frames change.
import { Vector3 } from 'three';
import { MODULE_BY_ID } from '../../src/shared/parts.ts';
import { frameErrors } from '../../src/shared/frames.ts';
import { DT } from '../../src/shared/sim/types.ts';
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

window.lineup=(id,seed,{hull,enemy,timing='fire',level=1}={})=>{
  const gun=MODULE_BY_ID.get(id);
  const fit=installation(id,hull??mounts[id]?.[0]);
  const [foe,slots]=enemy?.split(':')??[];
  const defender=foe?rangeRig(foe,(slots??'').split(',').map(s=>s||null)):
    rangeTarget(!gun.targetsGround && !!gun.targetsAir);
  const chassis=fit.chassis;
  const status={target:0,groups:[
    {side:0,chassis,mounts:fit.mounts,level,x:48,y:52},
    {side:1,chassis:defender.chassis,mounts:defender.mounts,x:48,y:52-gun.range-5},
  ]};
  // The final impact must advance in real game time after the casualty.
  if(timing==='kill')status.groups.push({side:1,chassis:'warden',mounts:['hmg'],x:5,y:5});
  const prepare=()=>window.prepare('bastion',seed,0,false,{status,quality:1});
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
  return {first,second,chassis,level,defender,timing,offset:offset??0};
};

window.record=async(id,{first,second,offset},samples,yaw,scale,take='muzzle',quality=1,fixedSpan)=>{
  const mount=subject.design.mounts.indexOf(id);
  const frames=(samples??[...(first>1?[-1]:[]),0,3,second?(second-first)*sub:30]).map(f=>f+offset);
  const end=Math.max(...frames);
  if(Math.min(...frames)<(1-first)*sub)throw Error('First available sample for '+id+' is '+(1-first)*sub);
  const canvas=view.renderer.domElement, render=view.render;
  const target=battle.units[1], top=take==='overhead', impact=take==='impact';
  const piercing=MODULE_BY_ID.get(id).projectile==='rail';
  const both=top||take==='exchange', range=subject.y-target.y;
  const span=(fixedSpan??(both?range+15:impact?8:mounts[id]?.[1]??Math.max(2,subject.stats.size*1.35)))/scale;
  const k=canvas.clientWidth/span, zoom=k/view.cam.minK;
  view.reset(battle);
  view.quality=quality;
  view.setTilt(!top);
  view.time=0;
  view.cam.maxK=Math.max(k,view.cam.maxK);
  view.cam.yaw=view.cam.tyaw=yaw;
  // The previous lens may be above a Titan. Acquire the next gun in
  // a wide view before following its rendered matrix at macro scale.
  view.lensHeight=0;
  view.focusOn(subject.x,subject.y,Math.min(zoom,5),true);
  const tip=new Vector3(),center=new Vector3(),dir=new Vector3(),contact=new Vector3(),stats=[];
  let capture=false;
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
      if(piercing && receiver?.impact)contact.copy(receiver.impact.socket.pose(receiver.rig));
      else if(!piercing && column?.instanceCount)contact.fromBufferAttribute(column.getAttribute('iB'),0);
      if(contact.lengthSq())center.copy(contact);
      else center.set(target.x,4.4,target.y);
    }else{
      center.set(0,0,0);
      for(let i=0;i<n;i++)center.add(rig.muzzleWorld(mount,tip,i));
      center.divideScalar(n);
    }
    view.lensHeight=center.y;
    view.focusOn(center.x,center.z,zoom,true);
    if(capture)render.call(view,count);
    else {view.syncCamera();view.layer.flush(view.camera);}
  };
  try{
    for(let f=(1-first)*sub;f<=end;f++){
      const sample=(f%sub+sub)%sub;
      if(!sample){
        battle.step();
        if(battle.tick===first && !triggered(id))throw Error(id+' failed to repeat the shot');
        view.pushEvents(battle.events);
      }
      capture=frames.includes(f);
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
      const plate=receiver?.impact?.socket;
      const hit=plate && {mesh:plate.mesh,world:plate.pose(receiver.rig).toArray(),age:view.time-receiver.impact.time};
      const column=view.fx.group.getObjectByName('beam-ribbons')?.geometry;
      const lines=Array.from({length:column?.instanceCount??0},(_,index)=>{
        const start=new Vector3().fromBufferAttribute(column.getAttribute('iA'),index);
        const end=new Vector3().fromBufferAttribute(column.getAttribute('iB'),index);
        const width=column.getAttribute('iA').getW(index);
        const sigma=width*column.getAttribute('iColor').getW(index);
        return {start:start.toArray(),end:end.toArray(),tipDistance:start.distanceTo(tip),width,sigma,
          shaft:column.getAttribute('iPower').getX(index),charge:column.getAttribute('iDrive').getX(index),
          angle:dir.angleTo(end.sub(start))*180/Math.PI};
      });
      const trigger=sample?undefined:battle.events.find(e=>e.t==='fire'&&e.unit===subject.id&&e.mount===mount);
      stats.push({f:f-offset,tick:battle.tick,sample,fire:!!trigger,tube,muzzle,dir:dir.toArray(),
        blocked:rig.blocked(mount),aimHeight:trigger?.aimHeight,
        aperture,pupilPixels:aperture*k,focus:center.toArray(),lines,hit,
        energy:sample?undefined:battle.events.find(e=>e.t==='beam'&&e.unit===subject.id&&e.mount===mount)?.energy??trigger?.energy,
        hp:target.hp,hits:sample?[]:battle.events.filter(e=>e.t==='hit'&&e.unit===target.id)});
      await window.saveShot(id,f-offset,canvas.toDataURL('image/jpeg',.96));
    }
    return stats;
  } finally {view.render=render;}
};
