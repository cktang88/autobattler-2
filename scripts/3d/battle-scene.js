// Exercise the game simulation, its own deployment logic, event queue and
// production renderer. Isolated effect drills use fixed starting positions.
import { Vector3 } from 'three';
import { army } from './battle-armies.ts';
import { nearestPlate } from '../../src/client/render3d/bore-clearance.ts';
import { smartDeploy } from '../../src/shared/smartdeploy.ts';
import { CHASSIS_BY_ID } from '../../src/shared/parts.ts';
import { frameDrive } from '../../src/shared/frames.ts';
import { STARTER_DESIGNS as designs } from '../../src/shared/starters.ts';
import { Battle } from '../../src/shared/sim/battle.ts';
import { DT } from '../../src/shared/sim/types.ts';
import { liveWindowTicks } from '../../src/client/battleClock.ts';
import { FieldView3D } from '../../src/client/render3d/FieldView3D.ts';
import { MAPS } from '../../src/client/render/ground.ts';
import { loadSurfaceTextures, surfaceDetailReady } from '../../src/client/proto3d/surface3d.ts';
import { reliefReady } from '../../src/client/proto3d/terrain3d.ts';

const canvas = document.querySelector('canvas');
const view = new FieldView3D(canvas, 0);
view.quality = 0;
view.muted = true;
const formationNames = new Set([
  'Bulwark', 'Missile Spire', 'Strafer', 'Firestorm', 'Thunderhead', 'Ironbreaker', 'Ironclad',
  'Gargantua', 'Voltrider', 'Skyguard', 'Hornet', 'Tankbuster', 'Lancer',
]);
const formationArmy = () => ({
  designs,
  units: smartDeploy(designs.filter(d => formationNames.has(d.name)).map(d => ({
    d, n: d.name === 'Gargantua' ? 1 : d.name === 'Missile Spire' ? 18 : 12,
  }))),
});
let battle, formation, focus, playing=false, drill, status, subject, watch;
let valleyStart;
function cosmeticSeed(state) {
  // This review page has its own copy of Math.
  Math.random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
}
window.prepare = (map, seed, tick, bench, options) => {
  const {preroll, quality}=options;
  status=options.status;
  watch=options.watch;
  if(options.top)view.setTilt(false);
  playing=preroll>0 || !!status;
  focus=options.focus;
  view.quality=quality;
  if (playing) loadSurfaceTextures();
  formation = bench;
  if (formation) {
    view.fit(true);
  }
  if (formation || playing) cosmeticSeed(1823);
  const theme = MAPS.find(m => m.id === map);
  if (!theme) throw Error('Unknown battlefield ' + map);
  view.setMap(theme);
  drill = undefined;
  if (status) {
    battle=new Battle({seed,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    for(const [i,g] of status.groups.entries()) {
      const {chassis,side,x,y,count=1,spacing=2.25,level=1}=g;
      const mounts=CHASSIS_BY_ID.get(chassis).mounts.map((_,j)=>g.mounts[j]??null);
      const design={id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts};
      const points=Array.from({length:count},(_,j)=>({x:x+(j-(count-1)/2)*spacing,y}));
      const [id]=battle.spawnBlock(side,i+1,design,level,points);
      for(let j=id;j<id+count;j++){
        if(g.stance)battle.ints[j].stance=g.stance;
        if(g.angle!==undefined){
          battle.units[j].angle=g.angle;
          for(const gun of battle.units[j].mounts)gun.angle=g.angle;
        }
      }
      if(i===status.target)subject=battle.units[id];
    }
    view.fit(true);
    view.shakeScale=status.name==='collapse' ? 1 : 0;
    view.tiltOn=!status.top;
    cosmeticSeed(195);
    return battle.units.length;
  }
  if (options.torchbug) {
    const attacker=designs.find(d=>d.id==='starter-torchbug');
    const walker=designs.find(d=>d.id==='starter-warlord');
    battle=new Battle({seed,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    battle.spawnBlock(0,1,attacker,1,[{x:46,y:52}]);
    battle.spawnBlock(1,2,{...walker,mounts:walker.mounts.map(()=>null)},2,[{x:49,y:40}]);
    drill=battle.units[1];
    view.fit(true);
    view.cam.tyaw=view.cam.yaw=-.47;
    view.shakeScale=0;
    view.tiltOn=true;
    focus=[drill.x,drill.y-1.1];
    cosmeticSeed(195);
    return battle.units.length;
  }
  const sides = formation ? [formationArmy(), formationArmy()] : options.armies ? options.armies.map(army) : [army(), army()];
  battle = new Battle({ seed, sides });
  if(options.survey==='lenses') {
    window.formationAtStart=battle.units.map(({side,level,x,y,design})=>({side,level,x,y,design}));
  }
  for (let i = 0; i < tick-preroll && !battle.done; i++) battle.step();
  return battle.units.length;
};
window.ready = () => (!playing || surfaceDetailReady()) && reliefReady(view.mapTheme.id) &&
  !!view.horizon.mesh.material.uniforms.rangeMap.value?.image &&
  (!view.mapTheme.baked || view.terrain.ground.name === 'field');
function frame(zoom,sample=0) {
  if(status?.fall){
    const {fall,yaw:[a,b]}=status, tick=battle.tick-status.start+sample;
    // Carry the orbit through the second volley. Slide across the line of
    // fire to clear the five muzzles, lowering with the failed supports.
    const ease=v=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,v)));
    const t=Math.min(1,Math.max(0,tick/72)), travel=.5*(t+ease(t));
    const slide=fall.slide[0]+(fall.slide[1]-fall.slide[0])*travel;
    const yaw=view.cam.yaw=view.cam.tyaw=a+(b-a)*travel;
    const magnification=status.zoom+(fall.zoom-status.zoom)*travel;
    view.focusOn(subject.x+Math.cos(yaw)*slide,subject.y+Math.sin(yaw)*slide,magnification,true);
    const damage=view.wrecks.find(w=>w.id===subject.id)?.damage;
    const drop=damage?.landAt ? ease((damage.age-.15)/damage.landAt) : 0;
    view.lensHeight=status.height+(fall.height-status.height)*drop;
    // Separate the incoming line from the near arm, then follow the
    // visible contact as the guard skids and the hydraulics bleed down.
    view.lowTake=.996+(status.low-.996)*drop;
  }
  else if(status){
    const [a,b]=status.yaw;
    const t=Math.min(1,Math.max(0,(battle.tick-status.start+sample)/59));
    view.cam.yaw=view.cam.tyaw=a+(b-a)*(.5-.5*Math.cos(Math.PI*t));
    // Track the same interpolated pass as the rendered subject, including
    // aircraft climbing over tall obstacles. This runs before the next step.
    const prev=sample<0 && view.prevU.get(subject.id);
    const at=k=>(subject[k]??0)+ (prev ? sample*((subject[k]??0)-(prev[k]??0)) : 0);
    let [x,y]=status.center??[at('x'),at('y')-(status.range??0)*.45];
    // A fixed camera path keeps changes to the driver's pace visible
    // and lets both runs use exactly the same framing.
    if(status.panTo){
      const [tx,ty,duration,brake]=status.panTo;
      // Ease the dolly to rest through the last trigger.
      const t=Math.min(duration,Math.max(0,battle.tick-status.start+sample));
      const fraction=(t-Math.max(0,t-duration+brake)**2/(2*brake))/(duration-brake/2);
      x+=(tx-x)*fraction;
      y+=(ty-y)*fraction;
    }
    view.focusOn(x,y,status.zoom,true);
    view.lensHeight=status.center ? status.height : status.top ? 0 : status.height+at('flightLift');
    view.lowTake=status.top ? 0 : status.low??0;
  }
  else if (formation) view.focusOn(48, 46, zoom, true);
  else if (zoom === 'director') view.setDirector(true);
  else if (zoom === 'valley') {
    if(view.director)view.setDirector(false);
    view.setTilt(true);
    // Track the convoy across the sun. Keep the focus above its dust
    // and use the normal camera collision and impact response.
    const t=Math.max(0,Math.min(1,(battle.tick+sample-(valleyStart??=battle.tick))/72));
    const slide=.5*(t+.5-.5*Math.cos(t*Math.PI));
    view.cam.yaw=view.cam.tyaw=-1.03+.15*slide;
    view.focusOn(41.5-3*slide,44+2*slide,7.4+1.2*slide,true);
    view.lensHeight=2.35-.5*slide;
    view.lowTake=1;
    view.camAt[0]=NaN;
  }
  else if (zoom) {
    view.setDirector(false);
    const [x,y]=focus ?? (zoom>5 ? [43,59] : [48,46]);
    view.focusOn(x,y,zoom,true);
  }
}
// Sample the same one-tick interpolation delay as BattleClock. Switching
// from preroll to subframes must not look like a change of battle speed.
function draw(sample,sub){
  view.drawBattle(battle,DT/sub,watch ? {
    time:battle.tick+sample/sub, rate:1/DT, elapsed:DT/sub, liveTicks:liveWindowTicks(1),
  } : undefined);
}
// Run the production simulation, event queues, rigs and effects without
// rasterizing every lead-in tick. Leave capture timing free of this work.
window.roll = (zoom, ticks) => {
  if(zoom==='director') { view.fit(true); view.setTilt(true); }
  if(zoom==='valley')valleyStart=battle.tick+ticks;
  frame(zoom);
  const render = view.render;
  view.render = () => { view.syncCamera(); view.layer.flush(view.camera); };
  try {
    for (let i=0; i<ticks && !battle.done; i++) {
      if(status)frame(zoom);
      battle.step();
      view.pushEvents(battle.events,watch ? battle : undefined);
      draw(0,1);
    }
  } finally { view.render=render; }
};
window.capture = (zoom, warm = false, sample = 0, sub = 1, save = true) => {
  if (drill) {
    // The first sample advances the simulation. The others interpolate
    // within the tick it just began.
    const t=(battle.tick-4+sample/sub-(sample?1:0))*DT;
    const ease=v=>.5-.5*Math.cos(Math.min(1,Math.max(0,v))*Math.PI);
    const approach=ease((t-.48)/4.4), retreat=ease((t-6.1)/3.3);
    view.cam.tyaw=view.cam.yaw=-.47+.56*ease(t/8.9);
    focus=[drill.x-1.42*approach-.25,drill.y-1.04+.04*approach];
    frame(3.38+6.69*approach-2.22*retreat);
    view.lensHeight=2.55*approach-.55*retreat;
  } else frame(zoom,sample ? sample/sub-1 : 0);
  if (!warm && !sample) { battle.step(); view.pushEvents(battle.events,watch ? battle : undefined); }
  // End the burst. Already launched fuel, damage and both expiry clocks
  // continue through the normal simulation.
  if (drill && !sample && battle.tick===46) battle.units[0].mounts[0].cooldown=20;
  if(!save){
    const render=view.render;
    view.render=()=>{view.syncCamera();view.layer.flush(view.camera);};
    try { draw(sample,sub); }
    finally { view.render=render; }
    return null;
  }
  const gl = view.renderer.getContext();
  const start = performance.now();
  draw(sample,sub);
  // Force completion before stopping the clock. Exclude simulation, JPEG
  // encode and filesystem time. This measures serialized cost, not live FPS.
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  if (warm) return;
  const ms = performance.now() - start;
  const { calls, triangles, particles } = view.stats;
  const stats = { tick: battle.tick, alive: battle.units.filter(u => u.alive).length, zoom: formation ? zoom : view.cam.k, pxPerCell:view.cam.k, sample, ms, calls, triangles, particles };
  if(watch)stats.vehicles=watch.map(id=>{
    const {alive,x,y,angle,design}=battle.units[id], driver=battle.ints[id], v=view.bu.get(id);
    const pose=alive && v?.posed ? {x:v.lx,y:v.ly,angle:v.la,screen:view.worldToScreen(v.lx,v.ly)} : undefined;
    return {id,chassis:design.chassis,alive,x,y,angle,goal:driver.goal,speed:Math.hypot(driver.lvx,driver.lvy),pose};
  });
  if(view.director) {
    const {takes,subject,low,attack,last}=view.director;
    stats.take={takes,subject,chassis:battle.units[subject]?.design.chassis,low,minPitch:last?.minPitch,yaw:view.cam.yaw};
    // Include any extra lift applied by the perimeter and terrain guards.
    stats.take.pitchDeg=Math.asin(Math.max(-1,Math.min(1,view.camera.matrixWorld.elements[9])))*180/Math.PI;
    if(attack){
      // Inspect the centre of the actual rendered shell or bomb, including
      // the offset from the barrel, not the simulation root's projection.
      const {kind,phase,target,roundId}=attack;
      const r=view.projRec.get(roundId);
      const ndc=r && new Vector3(r.px,r.lastH,r.py).project(view.camera);
      stats.take.attack={kind,phase,target,roundId,ndc:ndc?.toArray()};
    }
  }
  if(status){
    const {hp,stun,slow,disarm,burning,shield}=subject;
    stats.subject={hp,stun,slow,disarm,burning,shield};
    if(subject.flying){
      const {x,y,angle,flightLift,flightRoll,flightPitch}=subject;
      stats.flight={x,y,angle,flightLift,flightRoll,flightPitch,shots:sample ? 0 : battle.events.filter(e=>e.t==='fire' && e.unit===subject.id).length};
    }
    if(status.range){
      const gun=subject.mounts[0];
      stats.stream={angle:gun.angle,target:gun.target,focus:gun.focus,
        live:gun.transmission?.target,
        shots:battle.events.filter(e=>e.t==='fire' && e.unit===subject.id),
        onFire:battle.units.filter(u=>u.side===1 && u.burning>0).length,
        pinned:battle.units.filter(u=>u.side===1 && u.slow>.25).length};
    }
    if(status.name==='collapse'){
      const w=view.wrecks.find(w=>w.S===5);
      stats.fall={elapsed:w?.damage?.age,landAt:w?.damage?.landAt,deck:w?.deck,
        shake:view.shake.offset(view.time),camera:view.camera.position.toArray()};
    }
    const v=view.bu.get(subject.id);
    if(v?.posed && subject.alive){
      const rig=v.rig;
      if(status.name==='tracks-pass' || status.name==='wheels-pass' || status.name==='advance-line'){
        const {x,y,angle,moving}=subject;
        const guns=subject.mounts.map((m,i)=>{
          if(!m.moduleId || !rig.turrets[i])return null;
          return {angle:m.angle,target:m.target,tip:rig.muzzleWorld(i,new Vector3())?.toArray(),
            axis:rig.muzzleDir(i,new Vector3())?.toArray()};
        });
        stats.tracking={x,y,angle,moving,guns,
          shots:sample ? [] : battle.events.filter(e=>e.t==='fire' && e.unit===subject.id)};
        if(status.name==='advance-line'){
          const {lvx,lvy,speed}=battle.ints[subject.id];
          const {ammo,reloading,cooldown}=subject.mounts[0];
          stats.drive={speed:Math.hypot(lvx,lvy),topSpeed:speed,ammo,reloading,cooldown};
        }
      }
      if(rig.tr!==1 || rig.tg!==1 || rig.tb!==1)throw Error('Full-body status tint on '+subject.design.chassis);
      stats.contacts={};
      const engine=v.dmg?.[0]?.socket;
      // Verify after timing the draw. Distant ranks only have an
      // approximate bearing and deliberately skip triangle queries.
      const closest=new Vector3();
      const sites={shock:v.shock,frost:v.frost,jam:v.jam,burn:v.burn,
        engine:hp<subject.maxHp*.75 && engine,repair:v.repairAt!==undefined && (v.repair??engine)};
      if(v.burns){
        stats.fires=[];
        for(const [id,{patch,site,size,until}] of v.burns.sites){
          const key=sites.burn ? 'burn'+id : 'burn';
          sites[key]=patch;
          stats.fires.push({key,id,source:site.src,mount:site.mount,until,emitting:size>0});
        }
      }
      for(const [i,mark] of (rig.scars??[]).entries())sites['scar'+i]=mark;
      for (const [kind,p] of Object.entries(sites)) {
        if(!p)continue;
        const solids=rig.tpl.solids;
        const hit=stats.contacts[kind]={mesh:p.mesh,part:solids.meshes[p.mesh]?.name,point:p.point.toArray()};
        if(p.mesh>=0){
          const plate=nearestPlate(solids,rig,p.point,closest,solids.owner[p.mesh]);
          hit.distance=plate<0 ? Infinity : closest.distanceTo(p.point);
          if(!(hit.distance<1e-4))throw Error(status.name+' '+kind+' off armor at tick '+battle.tick+' by '+hit.distance);
        }
      }
    }
  }
  if (drill) {
    const v=view.bu.get(drill.id);
    const burn=v?.burn??v?.burns?.feed(0,battle.tick)??v?.burns?.sites.values().next().value?.patch;
    stats.groundFires=battle.groundFires.length;
    stats.burning=drill.burning;
    stats.plate=burn?.mesh;
    stats.contact=burn?.point.toArray();
  }
  return { stats, data: canvas.toDataURL('image/jpeg', .95) };
};

// Live bindings for the muzzle inspection camera after each fresh drill.
export { view, battle, subject };
