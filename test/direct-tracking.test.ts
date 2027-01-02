import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {foundryEnabled,setFoundryEnabled} from '../src/client/foundry-mode.ts';
import {UnitLayer} from '../src/client/render3d/units-adapter.ts';
import {FieldView3D} from '../src/client/render3d/FieldView3D.ts';
import {Battle} from '../src/shared/sim/battle.ts';
import {frameDrive,frameGuns} from '../src/shared/frames.ts';
import {stationOffsets} from '../src/shared/sim/stations.ts';
import {FIELD_W} from '../src/shared/grid.ts';

function scene(ctx:TestContext) {
  const globals=globalThis as {document?:unknown}, old=globals.document, previous=foundryEnabled();
  const canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>canvas})};
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{
    layer.dispose();
    setFoundryEnabled(previous);
    if (old===undefined) delete globals.document;
  });
  return (chassis:string,mounts:string[],height:number,lead=0)=>{
    const design={id:mounts[0],name:chassis,chassis,mobility:frameDrive(chassis),mounts};
    const b=new Battle({seed:1,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(0,1,design,1,[{x:25,y:36}]);
    const [u]=b.units, rig=layer.acquire(design,0);
    u.angle=0;
    const actor={rig,posed:false,fireLines:[] as object[]}, noop=()=>{};
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      time:1,alpha:1,cam:{k:4},curU:new Map(),prevU:new Map(),bu:new Map(),layer:{submit:noop},ruts:{stamp:noop},
      fx:{lod:1,trackDust:noop},
      battle:{rotaryRate:()=>0,preaimTarget:()=>2,trackingLead:(_u:number,_m:number,_t:number,_x:number,_z:number,p:{y:number})=>p.y+=lead},
      offscreen:()=>false,baseHeight:()=>0,unitHeight:()=>height,
      trackVis:noop,heat:noop,drawShield:noop,drawBars:noop,farRank:noop
    });
    const targets=new Map<number,{x:number;y:number;alive:boolean;stats?:{fw:number;fh:number}}>();
    return {u,rig,targets,view,lines:actor.fireLines,pose:()=>view.poseUnit(u,actor,1/60,targets)};
  };
}

test('a jet holds a captive missile on its wing through a bank and resumes tracking at separation',ctx=>{
  const {u,rig,targets,pose,lines,view}=scene(ctx)('strikejet',['guidedrocket','guidedrocket'],.4);
  const point=new Vector3(u.x+8,.4,u.y+4);
  const [m]=u.mounts;
  m.angle=.45; m.target=1;
  targets.set(1,{alive:true,x:point.x,y:point.z});
  const order={point,tube:0,until:1.049,arc:false,railRound:undefined as number|undefined};
  lines[0]=order;
  const motor={deployment:0};
  view.projRec=new Map();
  // The firing pose is solved before the renderer sees the projectile.
  pose();
  order.railRound=12;
  view.projRec.set(12,{motor});
  const gun=rig.turrets[0]!;
  const initial=[gun.yaw.rotation.y,gun.pitch.rotation.z];
  u.angle=.31;
  m.angle=-.72;
  targets.set(1,{alive:true,x:u.x+4,y:u.y-4});
  view.time=1.1;
  pose();
  assert.deepEqual([gun.yaw.rotation.y,gun.pitch.rotation.z],initial);
  assert.ok(lines[0]);
  motor.deployment=.2;
  pose();
  assert.equal(lines[0],undefined);
  assert.ok(Math.abs(gun.yaw.rotation.y-initial[0])>.1);
});

test('an interrupted Slow Beam traverse releases the bore without snapping back to the old hull',ctx=>{
  const {u,rig,targets,pose,lines,view}=scene(ctx)('crab',['slowbeam'],.23);
  const [m]=u.mounts;
  const from={id:1,alive:true,x:u.x+8,y:u.y,stats:{size:1,fw:1,fh:1}};
  const next={...from,id:2,y:u.y+1.38};
  targets.set(from.id,from);
  targets.set(next.id,next);
  m.angle=0;
  m.target=from.id;
  lines[0]={point:new Vector3(from.x,.23,from.y),dx:0,dz:0,tube:0,arc:false,
    held:true,target:from.id,until:.16,live:()=>m.guide || m.target===from.id ? 0 : undefined};
  // Three presentation frames per simulation tick, as in the suppression drill.
  function frame(n:number) {
    view.rt=2+n/3;
    view.curTick=Math.floor(view.rt)+1;
    view.time=view.rt/20;
    pose();
    const axis=rig.muzzleDir(0,new Vector3())!;
    return Math.atan2(axis.z,axis.x);
  }
  const start=frame(0);
  m.target=next.id;
  m.guide={from:from.id,target:next.id,start:2,end:5,previous:{
    target:from.id,start:2,tick:2,beam:{t:'beam',moduleId:'slowbeam',target:from.id,
      unit:u.id,mount:0,side:0,x1:u.x,y1:u.y,x2:from.x,y2:from.y}}};
  const end=Math.atan2(next.y-u.y,next.x-u.x);
  let yaw=start;
  for(let n=1;n<6;n++){
    m.angle=end*n/9;
    yaw=frame(n);
  }
  assert.ok(yaw>start+.06 && yaw<end,'pilot should be partway across the gap');
  // A new shield cuts the pilot on the last tick. The drive keeps turning.
  m.guide=undefined;
  m.angle=end;
  for(let n=6;n<10;n++){
    const now=frame(n);
    assert.ok(now>=yaw-1e-4 && now-yaw<.06,'reversed or jumped at release');
    assert.equal(lines[0],undefined);
    yaw=now;
  }
});

test('an HMG starts at its current heading and leads a crossing aircraft before release',ctx=>{
  const {u,rig,targets,pose,lines}=scene(ctx)('warden',['hmg'],2.8,1.2);
  const [m]=u.mounts;
  m.angle=1.25; m.target=-1; m.cooldown=0;
  pose();
  const axis=rig.muzzleDir(0,new Vector3())!;
  assert.ok(Math.abs(Math.atan2(axis.z,axis.x)-m.angle)<.01,'started at rest');
  m.angle=0;
  for(let i=0;i<32;i++) pose();
  const target=Object.freeze({alive:true,x:u.x+7,y:u.y+2});
  targets.set(1,target);
  m.angle=.26; m.target=1;
  for(let i=0;i<3;i++) pose();
  const before=rig.muzzleDir(0,new Vector3())!;
  const point=new Vector3(target.x,2.8,target.y+1.2);
  lines[0]={point,tube:0,until:2,arc:false};
  pose();
  rig.muzzleDir(0,axis);
  assert.ok(before.angleTo(axis)<.2,'snap on firing '+before.angleTo(axis));
  assert.ok(axis.angleTo(point.clone().sub(rig.muzzleWorld(0,new Vector3())!))<1e-6);
});

test('a ready gun tracks a crossing contact on every displayed frame, including tick boundaries',ctx=>{
  const {u,rig,targets,pose,view}=scene(ctx)('warden',['hmg'],.55);
  const [m]=u.mounts;
  m.angle=0; m.target=1; m.cooldown=.07;
  const from={id:1,x:u.x+7,y:u.y,alive:true};
  targets.set(1,from);
  for(let n=0;n<36;n++)pose();
  const axis=new Vector3();
  function yaw(){
    rig.muzzleDir(0,axis);
    return Math.atan2(axis.z,axis.x);
  }
  let last=yaw();
  const to={...from,y:from.y+.46};
  m.angle=Math.atan2(.46,7);
  targets.set(1,to);
  view.prevU.set(1,from);
  view.curU.set(1,to);
  for(let n=0;n<=3;n++){
    view.alpha=n/3;
    pose();
    const turn=yaw()-last;
    if(n===0)assert.ok(Math.abs(turn)<.001,'jump to new tick '+turn);
    else assert.ok(turn>.002 && turn<.024,'uneven traverse '+turn);
    last=yaw();
  }
});

test('a free gun holds its world bearing as the driver steers underneath it',ctx=>{
  for(const [hull,gun] of [['jackal','cannon75'],['warden','hmg'],['riot','minigun']]){
    const {u,rig,targets,pose}=scene(ctx)(hull,[gun],.55);
    const m=u.mounts[0];
    const target={id:1,alive:true,x:u.x+16,y:u.y};
    targets.set(1,target);
    m.angle=0;m.target=1;m.cooldown=2;
    for(let i=0;i<12;i++)pose();
    const v=new Vector3();
    let last=0;
    for(let i=0;i<36;i++){
      u.angle=.55*Math.sin(i*.16);
      pose();
      rig.muzzleDir(0,v);
      const world=Math.atan2(v.z,v.x);
      assert.ok(Math.abs(world-last)<.012,hull+' sight followed the hull '+(world-last));
      last=world;
    }
    const mount=rig.turrets[0]!;
    if(mount.sweep)for(let i=0;i<33;i++){
      u.angle+=.09;
      pose();
      assert.ok(mount.yaw.rotation.y<=-mount.sweep[0]+1e-6 && mount.yaw.rotation.y>=-mount.sweep[1]-1e-6);
    }
  }
});

test('Raider shares traverse during acquisition, then holds the waist when the second wrist fires',ctx=>{
  const spawn=scene(ctx);
  for(const gun of frameGuns('raider',0)){
    const {u,rig,targets,pose,lines}=spawn('raider',[gun,gun],.55);
    const [a,w]=u.mounts;
    a.angle=0; w.angle=.98;
    a.cooldown=w.cooldown=0;
    a.target=1; w.target=-1;
    const point=(angle:number,d=9)=>new Vector3(u.x+Math.cos(angle)*d,.55,u.y+Math.sin(angle)*d);
    targets.set(1,{x:point(0).x,y:point(0).z,alive:true});
    targets.set(2,{x:point(w.angle).x,y:point(w.angle).z,alive:true,stats:{fw:1,fh:1}});
    for(let i=0;i<36;i++) pose();
    const waist=rig.turrets[0]!.yaw;
    const before=waist.rotation.y, axis=rig.muzzleDir(1,new Vector3())!;
    a.target=w.target=2; a.angle=.26; w.cooldown=1;
    lines[1]={point:point(w.angle),tube:0,until:2,arc:false};
    pose();
    assert.ok(Math.abs(waist.rotation.y-before)<.1,gun+' swung the waist');
    assert.ok(axis.angleTo(rig.muzzleDir(1,new Vector3())!)<.1,gun+' snapped the right wrist');
    for(const d of [9,4,2,1.5]) for(const angle of [-.86,1.3,2.4,-2.95,0]){
      const p=point(angle,d);
      rig.lay(1,p);
      rig.update(1/60);
      const tip=rig.muzzleWorld(1,new Vector3())!;
      const label=gun+' angle '+angle+' range '+d;
      assert.equal(rig.blocked(1),false,label);
      assert.ok(rig.muzzleDir(1,axis)!.angleTo(p.sub(tip))<1e-5,label);
    }
  }
});

test('offset walker mains acquire the next bore before release, including clipped rail endpoints',ctx=>{
  const spawn=scene(ctx);
  for(const [chassis,id] of [
    ['monolith','avenger'],['monolith','siegeplasma'],['lance','annihilator'],['lance','massdriver']
  ]){
    const rail=id==='massdriver', lead=id==='avenger'?1.4:0;
    const {u,rig,targets,pose,lines}=spawn(chassis,[id,'cannon'],.65,lead);
    if(rail)u.x=FIELD_W-12;
    const m=u.mounts[0];
    m.target=1;
    m.cooldown=.1;
    const pin=stationOffsets(u.design,u.stats.size)[0];
    const yaw=rail?Math.atan2(4,8):0;
    const x=u.x+pin.x*Math.cos(yaw)-pin.y*Math.sin(yaw);
    const z=u.y+pin.x*Math.sin(yaw)+pin.y*Math.cos(yaw);
    const p=new Vector3(x+(rail?8:18),.65,z+(rail?4:7));
    m.angle=Math.atan2(p.z-z,p.x-x);
    targets.set(1,Object.freeze({x:p.x,y:p.z-lead,alive:true}));
    if(rail){
      // The field edge shortens the line. It cannot change its bearing.
      p.set(FIELD_W+2,.55,z+(FIELD_W+2-x)*Math.tan(m.angle));
    }
    for(let tube=0;tube<rig.muzzleCount(0);tube++){
      lines.length=0;
      for(let i=0;i<31;i++){
        pose();
        if(!i&&!tube){
          const axis=rig.muzzleDir(0,new Vector3())!;
          const tip=rig.muzzleWorld(0,new Vector3())!;
          assert.ok(axis.angleTo(p.clone().sub(tip))<.04,id+' first visible heading');
        }
      }
      const before=rig.muzzleDir(0,new Vector3(),tube)!;
      const tip=rig.muzzleWorld(0,new Vector3(),tube)!;
      assert.equal(rig.nextBarrel(0),tube);
      lines[0]={point:p,tube,until:2,arc:false};
      pose();
      const after=rig.muzzleDir(0,new Vector3(),tube)!;
      const now=rig.muzzleWorld(0,new Vector3(),tube)!;
      assert.ok(before.angleTo(after)<.01,id+' jumped '+before.angleTo(after));
      assert.ok(tip.distanceTo(now)<.08,id+' snapped');
      assert.ok(after.angleTo(p.clone().sub(now))<1e-6,id);
    }
  }
});

test('banking skimmers and the heavy outboard bearings hold a nearby contact through release',ctx=>{
  const spawn=scene(ctx);
  for(const [chassis,...ids] of [
    ['petrel','laser'],['petrel','ac20'],['petrel','stungun'],
    ['goliath','avenger','cannon'],['carrier','avenger','cannon'],['leviathan','siege240','siege240']
  ]){
    const {u,rig,targets,pose,lines}=spawn(chassis,ids,.85);
    const p=new Vector3(u.x+8,.85,u.y+1.4);
    targets.set(1,Object.freeze({alive:true,x:p.x,y:p.z}));
    const pins=stationOffsets(u.design,u.stats.size);
    for(const [n,m] of u.mounts.entries()){
      m.target=1;
      m.cooldown=.1;
      m.angle=Math.atan2(p.z-u.y-pins[n].y,p.x-u.x-pins[n].x);
    }
    // Joining the view partway through a pursuit must start the live
    // bearings on the contact, even at the inner edge of their traverse.
    pose();
    for(const [i,id] of ids.entries()){
      const axis=rig.muzzleDir(i,new Vector3())!,tip=rig.muzzleWorld(i,new Vector3())!;
      assert.ok(axis.angleTo(p.clone().sub(tip))<.01,chassis+' '+id+' first visible heading');
    }
    for(let frame=1;frame<=20;frame++){
      p.z+=.016;
      targets.set(1,{x:p.x,y:p.z,alive:true});
      for(const [i,m] of u.mounts.entries())m.angle=Math.atan2(p.z-u.y-pins[i].y,p.x-u.x-pins[i].x);
      pose();
    }
    const before=ids.map((_,i)=>rig.muzzleDir(i,new Vector3())!);
    for(let i=0;i<ids.length;i++)lines[i]={point:p,tube:rig.peekBarrel(i),until:2,arc:false};
    pose();
    for(const [i,id] of ids.entries()){
      const after=rig.muzzleDir(i,new Vector3())!,tip=rig.muzzleWorld(i,new Vector3())!;
      const label=chassis+' '+id+' '+i;
      assert.equal(rig.blocked(i),false,label);
      assert.ok(before[i].angleTo(after)<.01,label+' jumped '+before[i].angleTo(after));
      assert.ok(after.angleTo(p.clone().sub(tip))<1e-6,label+' missed');
    }
  }
});

test('ventral bomber guns traverse onto a new plate without snapping during an overpass',ctx=>{
  const spawn=scene(ctx);
  for(const rate of [20,40,60,120])for(const [chassis,id] of [['strategic','cannon'],['superfortress','ac40']]){
    const {rig}=spawn(chassis,[id],0);
    const dt=1/rate;
    const near=new Vector3(5,-6,3);
    rig.trackBearing(0,new Vector3(14,-3,0),1);
    rig.update(0);
    let before=rig.muzzleDir(0,new Vector3())!;
    assert.ok(before.y<-.1,'seek opens on the present sight');
    const gun=rig.turrets[0]!;
    for(let n=0;n<rate;n++){
      const yaw=gun.yaw.rotation.y, pitch=gun.pitch.rotation.z;
      rig.trackBearing(0,near,dt);
      rig.update(dt);
      const after=rig.muzzleDir(0,new Vector3())!;
      assert.ok(before.angleTo(after)<2.61*dt,rate+' Hz bore jump at '+n);
      assert.ok(Math.hypot(gun.yaw.rotation.y-yaw,gun.pitch.rotation.z-pitch)<2.61*dt,rate+' Hz joint jump at '+n);
      before=after;
    }
    rig.lay(0,near,0);
    rig.update(dt);
    const dir=rig.muzzleDir(0,new Vector3())!;
    const tip=rig.muzzleWorld(0,new Vector3())!;
    assert.ok(before.angleTo(dir)<.01);
    assert.ok(dir.angleTo(near.clone().sub(tip))<1e-5, 'exact on discharge');
    assert.ok(!rig.blocked(0));
    const yaw=gun.yaw.rotation.y;
    rig.aim(0,-1.6,dt);
    rig.update(dt);
    assert.ok(gun.yaw.rotation.y>yaw && gun.yaw.rotation.y-yaw<2.61*dt,'return to azimuth');
  }
});

test('a bomber raises the ventral gun during the turn onto a receding vehicle',ctx=>{
  const spawn=scene(ctx);
  const {u,rig,view,targets,pose}=spawn('strategic',['cannon'],1);
  const tank=spawn('goliath',['avenger','cannon'],1);
  pose();
  const pivot=new Vector3().setFromMatrixPosition(rig.turrets[0]!.pitch.matrixWorld);
  rig.trackBearing(0,pivot.clone().add(new Vector3(1,-6,0)),1);
  rig.update(0);
  const gun=rig.turrets[0]!;
  const initial=gun.pitch.rotation.z;
  // The contact is astern, outside the current azimuth window.
  // While the mounting catches up it already has an elevation order.
  const target={...tank.u,id:1,x:u.x-11,y:u.y};
  tank.rig.root.position.set(target.x,0,target.y);
  tank.rig.update(0);
  view.bu.set(1,{rig:tank.rig,posed:true});
  view.cam.k=60;
  targets.set(1,target);
  u.mounts[0].target=1;
  u.mounts[0].angle=0;
  for(let n=0;n<14;n++)pose();
  assert.ok(initial< -1);
  assert.ok(gun.pitch.rotation.z>initial+.32,'starts raising before the azimuth lines up');
  assert.ok(Math.abs(gun.yaw.rotation.y)<.15,'no instant about-face');
});

test('a rotary drive shares its speed between yaw and elevation during a ground to air handoff',ctx=>{
  const spawn=scene(ctx);
  for(const rate of [20,40,60,120,240]){
    const {rig}=spawn('goliath',['avenger','cannon'],0);
    const high=new Vector3(12,3.5,3);
    rig.trackBearing(0,new Vector3(12,.5,0),1);
    rig.update(0);
    let before=rig.muzzleDir(0,new Vector3())!;
    for(let j=0;j<rate/4;j++){
      rig.trackBearing(0,high,1/rate);
      rig.update(1/rate);
      const after=rig.muzzleDir(0,new Vector3())!;
      const angle=before.angleTo(after);
      assert.ok(angle<3.22/rate,rate+' Hz step '+j+' reached '+angle);
      before=after;
    }
    const tube=rig.peekBarrel(0);
    rig.lay(0,high,tube);
    rig.update(1/rate);
    const dir=rig.muzzleDir(0,new Vector3(),tube)!;
    const tip=rig.muzzleWorld(0,new Vector3(),tube)!;
    assert.ok(before.angleTo(dir)<.01);
    assert.ok(!rig.blocked(0));
    assert.ok(dir.angleTo(high.clone().sub(tip))<1e-5);
    // The raised jacket still has a physical stop for the bridge.
    rig.lay(0,new Vector3(12,4.4,3),tube);
    rig.update(1/rate);
    assert.ok(rig.blocked(0),'would shoot through upper stop at '+rate+' Hz');
  }
});

test('the ready 240 leads the common Leviathan traverse while the howitzer is still slewing',ctx=>{
  const spawn=scene(ctx);
  for(const ids of [['siege240','clusterhow'],['clusterhow','siege240']]){
    const {u,rig,targets,pose,lines}=spawn('leviathan',ids,.8);
    const cannon=ids.indexOf('siege240'),how=1-cannon;
    const table=rig.turrets[how]!,tube=rig.turrets[cannon]!;
    const pin=stationOffsets(u.design,u.stats.size)[cannon];
    const p=new Vector3(u.x+8,.8,u.y+1.4);
    targets.set(1,{alive:true,x:p.x,y:p.z});
    u.mounts[how].target=u.mounts[cannon].target=1;
    u.mounts[how].angle=-.92;
    u.mounts[cannon].angle=Math.atan2(p.z-u.y-pin.y,p.x-u.x-pin.x);
    for(let i=0;i<20;i++)pose();
    const yaw=table.yaw.rotation.y,arc=table.pitch.rotation.z;
    const before=rig.muzzleDir(cannon,new Vector3())!;
    lines[cannon]={point:p,tube:0,until:2,arc:false};
    pose();
    assert.ok(arc>0 && tube.pitch.rotation.z<0);
    assert.ok(Math.abs(table.yaw.rotation.y-yaw)<.01);
    assert.ok(before.angleTo(rig.muzzleDir(cannon,new Vector3())!)<.01);
    assert.equal(rig.blocked(cannon),false);
    // A firing order from the artillery must win over pre-aim in
    // either slot order. Keep the wrist tracking its own target.
    const salvo=new Vector3(u.x+18,.65,u.y-6);
    lines.length=0;
    lines[how]={point:salvo,tube:0,until:2,arc:true};
    pose();
    assert.equal(rig.blocked(how),false);
    assert.ok(table.yaw.rotation.y-yaw>.32);
  }
});
