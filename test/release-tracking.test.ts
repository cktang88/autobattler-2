import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {foundryEnabled,setFoundryEnabled} from '../src/client/foundry-mode.ts';
import {FieldView3D} from '../src/client/render3d/FieldView3D.ts';
import {UnitLayer} from '../src/client/render3d/units-adapter.ts';
import {frameDrive,frameErrors} from '../src/shared/frames.ts';
import {CHASSIS_BY_ID,MODULE_BY_ID} from '../src/shared/parts.ts';
import {Battle} from '../src/shared/sim/battle.ts';
import {DT} from '../src/shared/sim/types.ts';
import {smartDeploy} from '../src/shared/smartdeploy.ts';
import {STARTER_DESIGNS as designs} from '../src/shared/starters.ts';
import {railCrossing,railRunout} from '../src/client/render3d/railCrossing.ts';
import {BeamChannels} from '../src/client/render3d/beamChannels.ts';
import {Fx3D} from '../src/client/render3d/fx3d.ts';

function renderLayer(ctx:TestContext){
  const globals=globalThis as {document?:unknown}, old=globals.document, previous=foundryEnabled();
  const canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>canvas})};
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{
    layer.dispose();
    setFoundryEnabled(previous);
    if(old===undefined)delete globals.document;
  });
  return layer;
}

test('the battery leads an approaching scout before it fires without dipping the tube at ignition',ctx=>{
  // Action Cam opening volley. The closing scout covers a third of
  // the range in flight and crosses the barrel line at the same time.
  const side=(...groups:[string,number][])=>({
    designs,units:smartDeploy(groups.map(([id,n])=>({d:designs.find(d=>d.id==='starter-'+id)!,n}))),
  });
  const battle=new Battle({seed:5,sides:[
    side(['thunderhead',3],['firestorm',3],['skyguard',2]),
    side(['hunter',4],['torchbug',3],['skyguard',2]),
  ]});
  const u=battle.units.filter(u=>u.side===0 && u.design.chassis==='longarm').at(-1)!;
  const byId=new Map(battle.units.map(u=>[u.id,u]));
  const layer=renderLayer(ctx),noop=()=>{};
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    battle,viewerSide:0,time:0,cam:{k:120},prevU:new Map(),curU:new Map(),bu:new Map(),
    layer:{acquire:layer.acquire.bind(layer),submit:noop},hitBudget:0,ruts:{stamp:noop},
    fx:{lod:0,trackDust:noop},offscreen:()=>false,
    trackVis:noop,heat:noop,drawShield:noop,drawBars:noop,farRank:noop,
    lastBarrel:new Map(),shotFrom:new Map(),shotBarrels:new Map(),afterPose:[],muzzleQueue:[],
  });
  const actor=view.acquireActor(u);
  view.bu.set(u.id,actor);
  let before:Vector3|undefined;
  for(let tick=0;tick<120;tick++){
    battle.step();
    view.curTick=battle.tick;
    view.prevU=view.curU;
    view.curU=new Map([[u.id,{x:u.x,y:u.y,angle:u.angle,mounts:u.mounts.map(m=>m.angle)}]]);
    const fire=battle.events.find(e=>e.t==='fire' && e.unit===u.id);
    if(fire)view.handleEvent(fire,byId);
    for(let sub=1;sub<=3;sub++){
      view.alpha=sub/3;
      view.poseUnit(u,actor,DT/3,byId);
      const axis=actor.rig.muzzleDir(0,new Vector3());
      if(fire?.t==='fire'){
        const t=battle.units[fire.target!];
        assert.ok(Math.hypot(fire.aimX!-t.x,fire.aimY!-t.y)>10,'expected a long lead');
        assert.ok(before && before.angleTo(axis)<.025,'barrel jumped on release');
        assert.equal(actor.rig.blocked(0),false);
        layer.release(actor.rig);
        return;
      }
      before=axis;
      view.time+=DT/3;
    }
  }
  assert.fail('battery did not fire');
});

test('a loaded trunnion acquires the same armor and elevation it fires at',ctx=>{
  const layer=renderLayer(ctx);
  const design=(chassis:string,modules:(string|null)[])=>({
    id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),
    mounts:CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>modules[i]??null),
  });
  const noop=()=>{};
  // Advance the real weapon, recoil, event and armor code at 60 Hz.
  // The first Titan fires on tick two. In the longer approach a knee
  // swings nearer than the panel the cutter is still burning through.
  for(const [hull,id,extra,shots] of [
    ['titan','annihilator',5,1],['titan','annihilator',8,15],
    ['warlord','plasma',5,5],['bastion','plasma',5,5],['lance','massdriver',5,1],
    ['aegis','slowbeam',5,1],
  ] as const){
    const mount=hull==='warlord'?1:0;
    const shooter=design(hull,mount?[null,id]:[id]), target=design('titan',[null,null,null,'reactive']);
    assert.deepEqual(frameErrors(shooter),[]);
    const battle=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    battle.spawnBlock(0,1,shooter,1,[{x:48,y:52}]);
    battle.spawnBlock(1,2,target,1,[{x:48,y:52-MODULE_BY_ID.get(id)!.range!-extra}]);
    const byId=new Map(battle.units.map(u=>[u.id,u]));
    const channels=new BeamChannels({value:.001});
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      battle,viewerSide:0,time:0,cam:{k:50},alpha:1,prevU:new Map(),curU:new Map(),bu:new Map(),
      layer:{acquire:layer.acquire.bind(layer),submit:noop},hitBudget:0,ruts:{stamp:noop},
      fx:{channels,beam:Fx3D.prototype.beam,lod:0,primeProjector:noop,trackDust:noop},
      // The Aegis is outside the lens for the whole approach. Its target
      // is visible, including the panel to which the ray must align.
      offscreen:(_x:number,z:number)=>hull==='aegis' && z>44,
      trackVis:noop,heat:noop,drawShield:noop,drawBars:noop,farRank:noop,
      lastBarrel:new Map(),shotFrom:new Map(),shotBarrels:new Map(),afterPose:[],muzzleQueue:[],
    });
    let count=0, socket:object|undefined, before:Vector3|undefined, age=0;
    for(let frame=0;frame<300 && count<shots;frame++){
      let endpoint:Vector3|undefined;
      if(frame%3===0){
        battle.step();
        view.curTick=battle.tick;
        if(!frame)for(const u of battle.units)view.bu.set(u.id,view.acquireActor(u));
        for(const e of battle.events)if(e.t==='fire'||e.t==='beam'||(id==='plasma' && e.t==='hit')){
          view.handleEvent(e,byId);
          if(e.t==='beam')endpoint=new Vector3(e.x2,0,e.y2);
        }
      }
      for(const u of battle.units)view.poseUnit(u,view.bu.get(u.id),DT/3,byId);
      const actor=view.bu.get(0), rig=actor.rig;
      const axis:Vector3=rig.muzzleDir(mount,new Vector3());
      if(endpoint){
        const line=actor.fireLines[mount], label=id+' tick '+battle.tick;
        assert.ok(before && before.angleTo(axis)<.025,label+' jumped at release');
        assert.equal(rig.blocked(mount),false,label);
        const tip=rig.muzzleWorld(mount,new Vector3());
        assert.ok(axis.angleTo(line.point.clone().sub(tip))<1e-5,label+' missed bore');
        if(id==='slowbeam'){
          assert.ok(actor.gunOnly && actor.posed && !view.bu.get(1).gunOnly,label);
          assert.ok(line.terminal && line.target===1,label+' missed the nearest plate');
        }else if(id==='annihilator'){
          assert.ok(line.terminal,label+' no surface');
          socket??=line.terminal;
          assert.equal(line.terminal,socket,label+' changed panels');
        }else if(hull==='bastion'){
          assert.equal(line.target,1,label+' no low plate');
          assert.ok(line.terminal && line.point.y<=line.height,label+' ignored clearance');
        }else{
          assert.equal(line.target,undefined,label+' piercing line grabbed a unit');
          assert.equal(line.point.x,endpoint.x,label);
          assert.equal(line.point.z,endpoint.z,label);
          const victim=view.bu.get(1).rig;
          const end=railRunout(tip,line.point.clone(),victim);
          const holes=railCrossing(victim,tip,end,false,300);
          assert.ok(holes?.front && !holes.graze,label+' went between the legs');
          assert.ok(holes.exit && holes.back,label+' lost the exit wound');
          assert.ok(axis.angleTo(holes.entry.clone().sub(tip))<1e-5,label+' off-axis entry');
        }
        count++;
      }
      if(id==='plasma' && count){
        for(const emit of view.afterPose) emit();
        channels.update(DT/3,1);
        const g=channels.mesh.geometry;
        assert.equal(g.instanceCount,1,hull+' flickered between pulses');
        assert.ok(g.getAttribute('iPhase').getX(0)>age,'restarted ignition');
        age=g.getAttribute('iPhase').getX(0);
        assert.equal(g.getAttribute('iPower').getW(0),0,'false hit at maximum range');
        if(endpoint)assert.equal(view.bu.get(1).impact?.time,view.time,hull+' passed between legs');
      }
      before=axis;
      view.time+=DT/3;
      view.afterPose.length=view.muzzleQueue.length=0;
    }
    assert.equal(count,shots,id);
    if(id==='plasma'){
      battle.units[0].disarm=.5;
      channels.update(DT/3,1);
      assert.equal(channels.mesh.geometry.instanceCount,0,'disarmed lance still firing');
    }
    channels.dispose();
    for(const v of view.bu.values())layer.release(v.rig);
  }
});

test('rail height matches the closest enemy under each endpoint in a moving formation',()=>{
  const units=new Map(Array.from({length:546},(_,id)=>[id,{
    id,x:(id%26)*3.7,y:Math.floor(id/26)*4.5,side:id%2,alive:id%17!==0,
  }]));
  const bu=new Map([...units.keys()].map(id=>[id,{rig:{radius:id%13 ? .6 : 5}}]));
  const view=Object.assign(Object.create(FieldView3D.prototype),{bu,unitHeight:(id:number)=>id+1});
  for(let tick=1;tick<=3;tick++){
    view.curTick=tick;
    for(const u of units.values())u.x+=u.side ? 1 : -1;
    for(let i=0;i<128;i++){
      const side=i%2, x=(i*23)%101-2, y=(i*59)%97-2;
      let best=Infinity, height=0;
      for(const u of units.values()){
        if(!u.alive||u.side===side)continue;
        const d=Math.hypot(u.x-x,u.y-y);
        if(d<best && d<1+bu.get(u.id)!.rig.radius){best=d; height=u.id+1;}
      }
      assert.equal(view.aimHeightAt(x,y,units,side,0),height);
    }
  }
});

test('a border shortens rail fire without turning it away from any hit',async()=>{
  const {railSpan}=await import('../src/shared/sim/rail.ts');
  const {FIELD_W,FIELD_H}=await import('../src/shared/grid.ts');
  for(const [x,y] of [[1,1],[1,FIELD_H-1],[FIELD_W-1,FIELD_H-1],[FIELD_W-1,1]]){
    for(let i=0;i<360;i++){
      const dx=Math.cos(i*Math.PI/180),dy=Math.sin(i*Math.PI/180);
      const range=railSpan(x,y,dx,dy,25), ex=x+dx*range,ey=y+dy*range;
      const clearance=Math.min(ex+2,ey+2,FIELD_W+2-ex,FIELD_H+2-ey);
      assert.ok(range>0 && range<=25);
      assert.ok(clearance>=-1e-9 && (range===25 || clearance<1e-9));
    }
  }
  for(const id of ['plasma','lightrail']){
    const battle=new Battle({seed:12,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    const chassis=id==='plasma'?'warlord':'hunter';
    const design={id,name:id,chassis,mobility:frameDrive(chassis),
      mounts:CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>i===(chassis==='hunter'?0:1)?id:null)};
    assert.deepEqual(frameErrors(design),[]);
    const dummy={id:'victim',name:'Scout',chassis:'scout',mobility:frameDrive('scout'),mounts:[null]};
    battle.spawnBlock(0,1,design,1,[{x:FIELD_W-5,y:31}]);
    battle.spawnBlock(1,2,dummy,1,[{x:FIELD_W-2,y:26}]);
    let checked=false;
    for(let tick=0;tick<100&&!battle.done&&!checked;tick++){
      battle.step();
      const fire=battle.events.find(e=>e.t==='fire' && e.moduleId===id);
      const line=battle.events.find(e=>e.t==='beam' && e.moduleId===id);
      if(line?.t!=='beam'||fire?.t!=='fire')continue;
      assert.ok(Math.abs(Math.atan2(line.y2-line.y1,line.x2-line.x1)-fire.angle)<1e-8,id);
      assert.ok(line.x2<=FIELD_W+2+1e-8);
      checked=true;
    }
    assert.ok(checked,id+' did not fire');
  }
});
