import {test, type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import { foundryEnabled, setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { UnitLayer } from '../src/client/render3d/units-adapter.ts';
import { ArmorSocket, StatusPatch } from '../src/client/render3d/statusPatch.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { frameDrive } from '../src/shared/frames.ts';
import { CHASSIS_BY_ID } from '../src/shared/parts.ts';
import { installation } from '../scripts/3d/arsenal.ts';

function scene(ctx:TestContext,chassis='titan') {
  const previous=foundryEnabled(), globals=globalThis as {document?:unknown}, old=globals.document;
  const canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>canvas})};
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{
    layer.dispose();
    setFoundryEnabled(previous);
    if(old===undefined)delete globals.document;
  });
  const design={id:'test',name:chassis,chassis,mobility:frameDrive(chassis),
    mounts:chassis==='titan' ? [null,null,'cannon','reactive',null] : CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>i===0?'mg':null)};
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,design,1,[{x:25,y:36}]);
  const rig=layer.acquire(design,0),u=b.units[0];
  rig.root.position.set(u.x,0,u.y);
  rig.update(.05);
  return {u,rig,layer,design,b};
}

const spot={x:1,y:0,tick:8,moduleId:'stungun',top:false};

test('small and medium hulls keep their paint through a hit, an EMP and a camera cut',ctx=>{
  const noop=()=>{};
  for(const chassis of ['scout','crab','warlord']){
    const {u,rig,b}=scene(ctx,chassis), units=new Map([[u.id,u]]);
    const arcs:Vector3[]=[];
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      battle:b,viewerSide:0,time:1,cam:{k:160},alpha:1,prevU:new Map(),curU:new Map(),bu:new Map(),
      layer:{submit:noop},hitBudget:0,ruts:{stamp:noop},afterPose:[],projRec:new Map(),shotFrom:new Map(),
      fx:{lod:1,hdr:1,paraSpark:noop,frost:noop,jam:noop,wisp:noop,damageSpark:noop,smallFire:noop,
        arcs:(x:number,y:number,z:number)=>arcs.push(new Vector3(x,y,z))},
      offscreen:()=>false,trackVis:noop,heat:noop,drawShield:noop,drawBars:noop,farRank:()=>false,
    });
    const actor={rig,posed:true};
    view.bu.set(u.id,actor);
    const pose=()=>{
      view.poseUnit(u,actor,.05,units);
      for(const update of view.afterPose.splice(0))update();
      assert.deepEqual([rig.tr,rig.tg,rig.tb],[1,1,1],chassis);
    };
    const front=new ArmorSocket();
    const p=front.impact(rig,u.x,rig.height*.62,u.y,-1,0);
    assert.ok(front.mesh>=0);
    view.directImpact=()=>({plate:front,x:p.x,y:p.y,z:p.z,nx:-1,nz:0});
    const hit={t:'hit',moduleId:'mg',unit:u.id,damage:6,energy:8,shieldHit:false,
      x:u.x,y:u.y,round:{id:2,src:1,mount:0,angle:Math.PI}};
    let taps=0;
    const rock=rig.rock.bind(rig);
    rig.rock=(a,s)=>{taps++;rock(a,s);};
    u.hitFlash=1;
    view.handleEvent(hit,units);
    view.handleEvent(hit,units);
    pose();
    assert.equal(taps,1,'one suspension impulse per burst');
    assert.ok(rig.plateLight?.code);
    const radius=()=>((rig.plateLight!.code>>12)&31)/10;
    assert.ok(radius()<=.43*rig.W+.05);
    u.localHit=true;
    u.hp=u.maxHp*.21;
    u.stun=1; u.para=u.maxHp*1.1; u.paraSpot=spot;
    u.slow=.6; u.slowSpot={...spot,x:-1,moduleId:'slowbeam'};
    u.disarm=1; u.disarmSpot={...spot,moduleId:'disarm'};
    view.farRank=()=>true;
    pose();
    const live=view.bu.get(u.id);
    assert.equal(live.shock.mesh,-1,'distant ranks should skip surface searches');
    assert.equal(arcs.length,1);
    assert.equal(rig.plateLight.code,0);
    view.farRank=()=>false;
    pose();
    assert.ok(live.shock.mesh>=0 && live.jam.mesh>=0 && live.frost.mesh>=0);
    assert.ok(rig.plateLight.code && radius()<=.43*rig.W+.05);
    assert.ok(live.dmg[0].engine && live.dmg[0].socket.mesh>=0);
  }
});

test('a bolt and its residual charge share one struck plate through movement and camera cuts',ctx=>{
  const {rig}=scene(ctx), patch=new StatusPatch();
  const origin=new Vector3(40,1,36), aim=new Vector3(28,4,36);
  const socket=new ArmorSocket();
  socket.ray(rig,origin,aim,5);
  assert.ok(patch.link(rig,spot,socket));
  assert.ok(patch.mesh>=0);
  const at=patch.point.clone(), matrix=new Matrix4();
  socket.ray(rig,new Vector3(12,13,30),aim,5);
  assert.ok(!patch.link(rig,spot,socket),'a second shooter stole the same volley');
  assert.ok(patch.contact(rig,spot,4,true).distanceTo(at)<1e-6);
  rig.meshMatrix(patch.mesh,matrix);
  const local=at.applyMatrix4(matrix.invert());
  rig.root.rotation.y=-1.34;
  rig.root.position.set(-1,5,20);
  rig.locomote(.22,true,.6,.05,.22);
  rig.update(.05);
  rig.meshMatrix(patch.mesh,matrix);
  const expected=local.applyMatrix4(matrix);
  for(const detail of [false,true]){
    const actual=patch.contact(rig,spot,4,detail);
    assert.ok(actual.distanceTo(expected)<1e-5);
  }
  const missed=new StatusPatch();
  missed.contact(rig,spot,4,false);
  assert.equal(missed.mesh,-1,'distant ranks should skip surface searches');
  missed.contact(rig,spot,4,true);
  assert.ok(missed.mesh>=0,'a replay seek to an active status must recover a plate');
});

test('disarm selects the live receiver in a sparse loadout, engine leaks stay on the hull',ctx=>{
  const {rig,u}=scene(ctx);
  const jam=new StatusPatch(), engine=new ArmorSocket();
  jam.contact(rig,{...spot,moduleId:'disarm'},4,true,u);
  assert.ok(jam.mesh>=0);
  assert.equal(rig.tpl.mountTurret[2],0);
  assert.equal(rig.tpl.solids.owner[jam.mesh],rig.tpl.mountTurret[2]);
  const p=engine.seam(rig,{x:-rig.L*.32,y:rig.height*.62,z:rig.W*.12,mount:-1,engine:true});
  assert.ok(engine.mesh>=0 && rig.tpl.solids.owner[engine.mesh]===-1);
  assert.ok(p.y>rig.height*.65,'the rear vent should be exposed above the waist');
  assert.ok(p.distanceTo(jam.point)>1);
});

test('staggered frost beams keep the active source and hand off when it stops',ctx=>{
  const {rig}=scene(ctx);
  const patch=new StatusPatch(), left=new ArmorSocket(), right=new ArmorSocket();
  left.near(rig,new Vector3(25,2,32));
  right.near(rig,new Vector3(25,2,40));
  const pulse=(tick:number)=>({...spot,moduleId:'slowbeam',tick});
  for(let t=8;t<24;t+=4){
    assert.ok(patch.link(rig,pulse(t),left,16));
    assert.ok(!patch.link(rig,pulse(t+1),right,32));
    assert.ok(patch.contact(rig,pulse(t+1),4,true).distanceTo(left.point)<1e-5);
  }
  assert.ok(patch.link(rig,pulse(29),right,32));
  assert.ok(patch.point.distanceTo(right.point)<1e-5);
});

test('repair beams and sparks meet on armor under the shield and passive repairs use the engine',ctx=>{
  const {rig,u}=scene(ctx);
  const sparks:Vector3[]=[];
  const actor={rig,posed:true,repairPending:true,repairAt:2,repair:undefined as ArmorSocket|undefined};
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    time:2,cam:{k:56},shotFrom:new Map(),curU:new Map(),prevU:new Map(),bu:new Map([[u.id,actor]]),
    fx:{lod:1,hdr:1,heal:(...xyz:[number,number,number])=>sparks.push(new Vector3(...xyz))},
  });
  const units=new Map([[u.id,u]]);
  u.shield=u.maxShield=1000;
  const end=view.shotEnd(40,36,u.x,u.y,units,u.id,true);
  const contact=view.armorContact(end,units,'repair');
  const p=contact(new Vector3(40,1,36)).clone();
  assert.ok(actor.repair && actor.repair.mesh>=0);
  view.localizedStatus(u,actor,true,0,.05);
  view.localizedStatus(u,actor,true,0,0);
  assert.equal(sparks.length,1,'a paused renderer must not replay the heal');
  assert.ok(sparks[0].distanceTo(p)<1e-5);
  actor.repair=undefined;
  actor.repairPending=true;
  view.localizedStatus(u,actor,true,0,.05);
  assert.ok(sparks[1].y>rig.height*.65 && sparks[1].distanceTo(p)>1);
});

test('concurrent slow and disarm beams never terminate between a Titan’s legs',ctx=>{
  const {rig,u}=scene(ctx);
  const actor={rig,posed:true,frost:undefined as StatusPatch|undefined};
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    cam:{k:56},shotFrom:new Map(),curU:new Map(),prevU:new Map(),bu:new Map([[u.id,actor]]),
  });
  const units=new Map([[u.id,u]]);
  u.slowSpot={...spot,moduleId:'slowbeam'};
  for(const [id,z] of [['slowbeam',34],['slowbeam',39],['disarm',36]] as const){
    const aim=view.shotEnd(40,z,u.x,u.y,units,u.id);
    const p=view.armorContact(aim,units,id)(new Vector3(40,.44,z));
    const socket=new ArmorSocket();
    assert.ok(socket.near(rig,p).distanceTo(p)<1e-5 && socket.mesh>=0);
    if(z===34)assert.ok(actor.frost && actor.frost.point.distanceTo(p)<1e-5);
  }
});

test('a damage tick keeps the same emitter and moving plate until the sustained ray releases',ctx=>{
  const {rig,u,layer}=scene(ctx);
  const byId=new Map([[u.id,u]]);
  for(const moduleId of ['heatray','leech','slowbeam','entropy']){
    const design=installation(moduleId), mount=design.mounts.indexOf(moduleId);
    const source=layer.acquire(design,1);
    source.root.position.set(u.x-15,0,u.y);
    source.update(0);
    const unit=u.id+1, shooter={rig:source,posed:true};
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      cam:{k:56},curTick:10,time:1,shotFrom:new Map(),curU:new Map(),prevU:new Map(),
      bu:new Map([[u.id,{rig,posed:true}],[unit,shooter]]),lastBarrel:new Map(),afterPose:[],muzzleQueue:[],
    });
    const common={unit,mount,moduleId,target:u.id};
    const fire={...common,t:'fire',x:u.x-15,y:u.y,angle:0,aimX:u.x,aimY:u.y};
    const beam={...common,t:'beam',x1:fire.x,y1:fire.y,x2:u.x,y2:u.y};
    const actor=view.bu.get(unit);
    view.handleEvent(fire,byId);
    view.handleEvent(beam,byId);
    const line=actor.fireLines[mount];
    assert.ok(line.held && line.terminal?.mesh>=0,moduleId);
    // Lose the survey cache. It must not be consulted for an active cut.
    actor.locks=undefined;
    view.time+=.2;
    view.curTick+=4;
    view.handleEvent(fire,byId);
    assert.equal(actor.fireLines[mount],line,moduleId);
    view.handleEvent(beam,byId);
    assert.equal(actor.fireLines[mount].terminal,line.terminal,moduleId);
    view.time+=1;
    view.curTick+=20;
    view.handleEvent(fire,byId);
    view.handleEvent(beam,byId);
    assert.ok(actor.fireLines[mount].terminal,moduleId);
    assert.notEqual(actor.fireLines[mount].terminal,line.terminal,moduleId);
    layer.release(source);
  }
});

test('simultaneous failures have independent particle sources and pooled rigs lose their glow',ctx=>{
  const {rig,u,layer,design}=scene(ctx);
  const arcs:number[][]=[], jam:number[][]=[], frost:number[][]=[];
  const view=Object.assign(Object.create(FieldView3D.prototype),{time:1,fx:{
    hdr:1,lod:1,paraSpark(){},arcs:(...p:number[])=>arcs.push(p),
    jam:(...p:number[])=>jam.push(p),frost:(...p:number[])=>frost.push(p),
  }});
  const actor={rig};
  u.stun=1; u.para=u.maxHp*1.1; u.paraSpot=spot;
  u.disarm=1; u.disarmSpot={...spot,moduleId:'disarm'};
  u.slow=.6; u.slowSpot={...spot,x:-1,moduleId:'slowbeam'};
  view.localizedStatus(u,actor,true,1,.05);
  assert.ok(rig.plateLight?.code);
  assert.deepEqual([arcs.length,jam.length,frost.length],[1,1,1]);
  assert.ok(arcs[0][3]<.5 && frost[0][3]<.3);
  assert.ok(arcs[0][0]>u.x && frost[0][0]<u.x);
  assert.notDeepEqual(jam[0].slice(0,3),arcs[0].slice(0,3));
  layer.release(rig);
  const next=layer.acquire(design,0);
  assert.equal(next,rig);
  assert.equal(next.plateLight,undefined);
});
