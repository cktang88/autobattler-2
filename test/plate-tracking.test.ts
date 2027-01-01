import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BoxGeometry, Group, Matrix4, Mesh, Vector3} from 'three';
import {installation,rangeRig,rangeTarget} from '../scripts/3d/arsenal.ts';
import {foundryEnabled,setFoundryEnabled} from '../src/client/foundry-mode.ts';
import {FieldView3D} from '../src/client/render3d/FieldView3D.ts';
import {PlateTarget,withinStops} from '../src/client/render3d/plateTarget.ts';
import {UnitLayer,type Rig} from '../src/client/render3d/units-adapter.ts';
import {MODULE_BY_ID} from '../src/shared/parts.ts';
import {Battle} from '../src/shared/sim/battle.ts';
import {DT,RANGE_KEEP} from '../src/shared/sim/types.ts';

function withLayer(ctx:import('node:test').TestContext){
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

test('the first shot from a cropped Scout aims at the same near armor at both zooms',ctx=>{
  const layer=withLayer(ctx);
  for(const hull of ['warden','colossus','titan']){
    const battle=new Battle({seed:11,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    battle.spawnBlock(0,1,rangeRig('scout',['mg']),1,[{x:49.8,y:54}]);
    battle.spawnBlock(1,2,rangeRig(hull,[]),1,[{x:48,y:44}]);
    const byId=new Map(battle.units.map(u=>[u.id,u]));
    const views=[6,72].map(k=>{
      const view=Object.assign(Object.create(FieldView3D.prototype),{
        battle,viewerSide:0,time:0,cam:{k},alpha:1,bu:new Map(),layer,
        lastBarrel:new Map(),shotFrom:new Map(),shotBarrels:new Map(),
        offscreen:(_x:number,z:number)=>z>50,
      });
      for(const u of battle.units)view.bu.set(u.id,view.acquireActor(u));
      const source=view.bu.get(0);
      source.posed=false;
      source.gunOnly=true;
      view.bu.get(1).rig.inFormation=k<10;
      return view;
    });
    for(let t=0;t<8&&!battle.events.some(e=>e.t==='fire');t++)battle.step();
    const fire=battle.events.find(e=>e.t==='fire'&&e.unit===0);
    assert.ok(fire,hull);
    const [top,close]=views.map(view=>{
      view.curTick=battle.tick;
      view.handleEvent(fire,byId);
      const contact=view.bu.get(0).fireLines?.[0]?.release?.plate;
      assert.ok(contact?.mesh>=0,hull);
      assert.ok(contact.point.z>44,hull+' far-side hit');
      for(const v of view.bu.values())layer.release(v.rig);
      return contact.point;
    });
    assert.ok(top.distanceTo(close)<1e-6,hull+' changed aim with the camera');
  }
});

function trackingView(layer:UnitLayer,battle:Battle) {
  const noop=()=>{};
  const byId=new Map(battle.units.map(u=>[u.id,u]));
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    battle,viewerSide:0,time:0,cam:{k:50},alpha:1,prevU:new Map(),curU:new Map(),bu:new Map(),
    layer:{acquire:layer.acquire.bind(layer),submit:noop},ruts:{stamp:noop,sole:noop},spin:new Map(),
    fx:{lod:0,burning:noop,primeProjector:noop,trackDust:noop},offscreen:()=>false,
    trackVis:noop,heat:noop,drawShield:noop,drawBars:noop,farRank:noop,
    lastBarrel:new Map(),shotFrom:new Map(),shotBarrels:new Map(),afterPose:[],muzzleQueue:[],closeJets:[],
  });
  for(const u of battle.units)view.bu.set(u.id,view.acquireActor(u));
  return {byId,view};
}

for(const [hull,gun,slots] of [
  ['warlord','cannon',[1,2]],
  ['raider','ac20',[0,1]],
] as const)test('both '+hull+' cannons approach at chest height and release without a last-frame jump',ctx=>{
  const layer=withLayer(ctx), design=rangeRig(hull,slots[0]===0 ? [gun,gun] : [null,gun,gun]);
  const battle=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  battle.spawnBlock(0,1,design,1,[{x:48,y:60}]);
  battle.spawnBlock(1,2,design,1,[{x:48,y:45}]);
  const {byId,view}=trackingView(layer,battle);
  const actor=view.bu.get(0),rig=actor.rig as Rig, target=view.bu.get(1).rig as Rig;
  const sequence=[...battle.units].reverse(), prior:Vector3[]=[];
  const fired=new Set<number>();
  for(let frame=0;frame<240 && fired.size<2;frame++){
    view.alpha=frame%3/3;
    if(frame%3===0){
      battle.step();
      view.prevTick=battle.tick-1;
      view.curTick=battle.tick;
      view.prevU=view.curU;
      view.curU=new Map(battle.units.map(u=>[u.id,{x:u.x,y:u.y,angle:u.angle,mounts:u.mounts.map(m=>m.angle)}]));
      for(const e of battle.events)if(e.t==='fire' && e.unit===0){
        view.handleEvent(e,byId);
        fired.add(e.mount);
      }
    }
    for(const u of sequence)view.poseUnit(u,view.bu.get(u.id),DT/3,byId);
    for(const slot of slots){
      const tube=view.lastBarrel.get(slot)??0;
      const axis=rig.muzzleDir(slot,new Vector3(),tube)!;
      if(prior[slot])assert.ok(prior[slot].angleTo(axis)<.025,'jump on frame '+frame);
      prior[slot]=axis;
      if(!fired.has(slot))continue;
      const order=actor.fireLines[slot], tip=rig.muzzleWorld(slot,new Vector3(),tube)!;
      const plate=order.release.plate;
      assert.ok(plate.point.y>target.height*.55 && plate.point.y<target.height*.92);
      assert.ok(tip.distanceTo(plate.point)<=MODULE_BY_ID.get(gun)!.range!*RANGE_KEEP);
      assert.equal(rig.blocked(slot),false);
      assert.ok(axis.angleTo(order.point.clone().sub(tip))<1e-5);
    }
    view.time+=DT/3;
    view.muzzleQueue.length=0;
  }
  assert.deepEqual(fired,new Set(slots));
  for(const v of view.bu.values())layer.release(v.rig);
});

test('a short burst stays on the near leg while a Titan shifts its weight',ctx=>{
  const layer=withLayer(ctx);
  for(const id of ['inferno','napalm','twin30','minigun','ac40']){
    const design=installation(id), slot=design.mounts.indexOf(id);
    const battle=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    battle.spawnBlock(0,1,design,1,[{x:48,y:52}]);
    battle.spawnBlock(1,2,rangeTarget(false),1,[{x:48,y:47-MODULE_BY_ID.get(id)!.range!}]);
    const {byId,view}=trackingView(layer,battle);
    const actor=view.bu.get(0),rig=actor.rig as Rig;
    // Present the walking receiver first, as the renderer does for
    // large targets. Follow every 60 Hz pose up to first contact.
    const sequence=[...battle.units].reverse();
    let first=-1, prior:Vector3|undefined, count=0, peak=0;
    for(let frame=0;frame<200 && (first<0||frame-first<=28);frame++){
      if(frame%3===0){
        battle.step();
        view.curTick=battle.tick;
        for(const e of battle.events)if(e.t==='fire' && e.unit===0){
          view.handleEvent(e,byId);
          if(first<0)first=frame;
          count++;
        }
      }
      for(const u of sequence)view.poseUnit(u,view.bu.get(u.id),DT/3,byId);
      if(first>=0){
        const tube=view.lastBarrel.get(slot)??0;
        const axis=rig.muzzleDir(slot,new Vector3(),tube)!;
        if(prior)peak=Math.max(peak,prior.angleTo(axis));
        prior=axis;
        const order=actor.fireLines?.[slot];
        if(frame%3===0 && battle.events.some(e=>e.t==='fire')){
          const tip=rig.muzzleWorld(slot,new Vector3(),tube)!;
          assert.ok(order?.release,id+' lost plate on tick '+battle.tick);
          assert.equal(rig.blocked(slot),false,id);
          assert.ok(axis.angleTo(order.point.clone().sub(tip))<1e-5,id+' pointed away from the chosen plate');
        }
      }
      view.time+=DT/3;
      view.muzzleQueue.length=0;
    }
    assert.ok(peak<.06,id+' aperture jumped '+peak*180/Math.PI+' degrees');
    assert.ok(count>=2,id);
    for(const v of view.bu.values())layer.release(v.rig);
  }
});

test('a sight rechecks the nearest visible armor after a flank, obstruction or loss of reach',()=>{
  const root=new Group();
  const limb=(x:number,y:number,z:number)=>{
    const m=new Mesh(new BoxGeometry(.5,2,.5));
    m.position.set(x,y,z);
    root.add(m);
    return m;
  };
  const meshes=[limb(0,1,2),limb(0,1,-2),limb(2,3.2,1.6)];
  const body={root,tpl:{solids:{meshes,owner:[-1,-1,0]}},
    meshMatrix(i:number,m:Matrix4){return m.copy(meshes[i].matrixWorld);}
  } as unknown as Rig;
  // Two knees and a gun that can swing in front of the first one.
  // The second knee comes forward under its own power. The old hit
  // must stay attached to its original mesh even when the sight moves.
  const first=new Vector3(10,1,.2);
  for(const mode of ['burst','feed','flank','turn','crossing','range','ceiling','nearer']){
    meshes[1].position.x=0;
    meshes[2].position.y=3.2;
    root.rotation.y=0;
    root.updateMatrixWorld(true);
    const lock=new PlateTarget();
    const start=lock.track(7,body,first,1,undefined,11)!;
    assert.equal(start.mesh,0);
    meshes[1].position.x=mode==='nearer'?2:mode==='feed'?1.65:.8;
    if(mode==='crossing')meshes[2].position.y=1;
    if(mode==='turn')root.rotation.y=-.55;
    root.updateMatrixWorld(true);
    const from=mode==='flank'?new Vector3(10,1,-2):first;
    const next=lock.track(7,body,from,mode==='flank'||mode==='turn'?2:7,
      mode==='ceiling'?.7:undefined,mode==='range'?9.6:11,mode==='feed'?1.8:0);
    if(mode==='burst'||mode==='feed')assert.equal(next,start);
    else if(mode==='ceiling')assert.ok(!next||next.point.y<=.7);
    else assert.equal(next?.mesh,1,mode);
    assert.equal(start.mesh,0);
  }
});

test('equal-height walkers hold the upper fighting compartment from every side',ctx=>{
  const layer=withLayer(ctx);
  for(const [hull,gun] of [['warlord','plasma'],['lance','annihilator'],['arachnid','heatray'],['monolith','avenger']]){
    const design=installation(gun,hull), slot=design.mounts.indexOf(gun);
    const source=layer.acquire(design,0), target=layer.acquire(design,1);
    source.update(0);
    target.update(0);
    const drive=source.turrets[slot];
    assert.ok(drive);
    const pin=new Vector3().setFromMatrixPosition(drive.pitch.matrixWorld);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      pin.x=22*Math.cos(a);
      pin.z=22*Math.sin(a);
      const site=new PlateTarget().track(1,target,pin,1,undefined,0,0,drive,Math.PI-a,source);
      assert.ok(site && site.mesh>=0,hull);
      assert.ok(site.point.y>target.height*.55 && site.point.y<target.height*.92,hull+' '+i);
    }
    layer.release(source);
    layer.release(target);
  }
});

test('a low Weaver sights the Citadel through the arch at point blank',ctx=>{
  const layer=withLayer(ctx);
  const source=layer.acquire(rangeRig('arachne',['annihilator','avenger']),0);
  const target=layer.acquire(rangeRig('citadel',['doomsday','massdriver']),1);
  source.update(0);
  target.update(0);
  const gun=source.turrets[0];
  assert.ok(gun);
  const pin=new Vector3().setFromMatrixPosition(gun.pitch.matrixWorld);
  const throwX=pin.x;
  source.root.rotation.set(0,Math.PI,0,'YXZ');
  for(const grade of [0,-.063])for(const d of [7.7,8.5,9.59,11,12]){
    source.root.position.set(d+throwX,d*grade,0);
    source.update(0);
    pin.setFromMatrixPosition(gun.pitch.matrixWorld);
    assert.ok(Math.abs(pin.x-d)<1e-4);
    const sight=new PlateTarget().track(1,target,pin,1,undefined,0,0,gun,Math.PI,source);
    const label='distance '+d+' grade '+grade+' y '+sight?.point.y;
    assert.ok(sight && sight.point.y>target.height*.28,label);
    assert.ok(withinStops(source,0,pin,sight.point),label);
  }
  layer.release(source);
  layer.release(target);
});

test('a nose over the tracks leaves a higher, reachable line for the Warhulk outrigger',ctx=>{
  const layer=withLayer(ctx);
  const design=rangeRig('goliath',['avenger','cannon']);
  const source=layer.acquire(design,0);
  source.update(0);
  const gun=source.turrets[1];
  assert.ok(gun);
  const pin=new Vector3().setFromMatrixPosition(gun.pitch.matrixWorld), height=pin.y;
  for(const opponent of [design,rangeRig('leviathan',['siege240','siege240'])]){
    const target=layer.acquire(opponent,1);
    target.update(0);
    const d=.6*(Math.max(source.L,source.W)+Math.max(target.L,target.W))+.2;
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16;
      pin.set(d*Math.cos(a),height-d*.07,d*Math.sin(a));
      const lock=new PlateTarget().track(1,target,pin,1,undefined,0,0,gun,Math.PI-a,source);
      assert.ok(lock && lock.point.y>target.height*.26,opponent.chassis+' '+i);
      const rise=lock.point.y-pin.y;
      assert.ok(Math.asin(rise/lock.point.distanceTo(pin))<gun.elevation!(1));
    }
    layer.release(target);
  }
  layer.release(source);
});

test('a Striker above a short cab can hold the remote station from either side',ctx=>{
  const layer=withLayer(ctx);
  const battle=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  battle.spawnBlock(0,1,rangeRig('striker',['minigun','minigun']),1,[{x:48,y:49}]);
  battle.spawnBlock(1,2,rangeRig('jackal',['cannon75']),1,[{x:48,y:45}]);
  const {view}=trackingView(layer,battle);
  const source=view.bu.get(0), rig=source.rig as Rig, target=view.bu.get(1).rig as Rig;
  target.root.rotation.set(0,0,0,'YXZ');
  target.update(0);
  const d=.6*(rig.L+target.L)+.2;
  for(const i of [0,1]){
    const drive=rig.turrets[i];
    assert.ok(drive);
    for(const side of [-1,1]){
      rig.root.rotation.set(0,side*Math.PI/2,0,'YXZ');
      rig.update(0);
      const pin=new Vector3().setFromMatrixPosition(drive.pitch.matrixWorld);
      const rise=pin.y-rig.root.position.y;
      rig.root.position.sub(pin).add(target.root.position).add(new Vector3(0,rise+.07*d,side*d));
      rig.update(0);
      pin.setFromMatrixPosition(drive.pitch.matrixWorld);
      for(const k of [7,64]){
        view.cam.k=k;
        source.locks=undefined;
        const lock=view.nearPlate(source,i,battle.units[1],true);
        assert.ok(lock && lock.point.y-target.root.position.y>target.height*.8);
        assert.ok(withinStops(rig,i,pin,lock.point));
      }
    }
  }
  layer.release(rig);
  layer.release(target);
});

test('a broadside view through an open cradle finds the receiver before the tracks',ctx=>{
  const layer=withLayer(ctx);
  const shooter=layer.acquire(installation('avenger','goliath'),0);
  const target=layer.acquire(installation('howitzer','siegeplat'),1);
  shooter.update(0);
  target.update(0);
  const gun=shooter.turrets.find(g=>g?.pitch)!;
  const pin=new Vector3().setFromMatrixPosition(gun.pitch.matrixWorld);
  for(const j of [7,8,9,23,24,25])for(const d of [8.1,22]){
    const yaw=j*Math.PI/16;
    pin.x=d*Math.cos(yaw);
    pin.z=d*Math.sin(yaw);
    const site=new PlateTarget().track(1,target,pin,1,undefined,0,0,gun,Math.PI-yaw,shooter);
    assert.ok(site && site.point.y>target.height*.32,'bearing '+j+' range '+d);
  }
  layer.release(target);
  layer.release(shooter);
});

test('peer sights respect foreground arms, hard stops, reach and the size of the shooter',()=>{
  const root=new Group();
  const plate=(x:number,y:number,w:number,h:number)=>{
    const m=new Mesh(new BoxGeometry(w,h,1));
    m.position.set(x,y,0);
    root.add(m);
    return m;
  };
  const meshes=[plate(0,3,2,2),plate(3,1,1,2),plate(2,4.6,.5,.9)];
  const body={root,height:4,L:6,W:4,tpl:{walks:true,solids:{meshes,owner:[-1,-1,0]}},
    meshMatrix(i:number,m:Matrix4){m.copy(meshes[i].matrixWorld);}
  } as unknown as Rig;
  const from=new Vector3(12,2.4,0);
  const sight=(shooter:Rig,cap?:number,reach?:number,gun?:Rig['turrets'][number])=>
    new PlateTarget().track(3,body,from,1,cap,reach,0,gun,Math.PI,shooter);
  root.updateMatrixWorld(true);
  assert.equal(sight(body)?.mesh,0);
  assert.equal(sight({height:1} as Rig)?.mesh,1);
  assert.equal(sight(body,1.8)?.mesh,1);
  assert.equal(sight(body,undefined,9)?.mesh,1);
  const lowGun={elevation:()=>.024} as unknown as Rig['turrets'][number];
  const chest=sight(body,undefined,0,lowGun)!;
  assert.equal(chest.mesh,0);
  assert.ok(chest.point.y>=from.y && chest.point.y<2.47);
  // A shoulder-level weapon constrained by its rear deck has the
  // opposite problem. Keep the sight on the reachable upper chest.
  from.y=3.65;
  const highGun={depression:()=>.032} as unknown as Rig['turrets'][number];
  const high=sight(body,undefined,0,highGun)!;
  assert.equal(high.mesh,0);
  assert.ok(high.point.y>3.49 && high.point.y<=from.y);
  from.y=1.65;
  assert.equal(sight(body,undefined,0,lowGun)?.mesh,1);
  from.y=2.4;
  // A pending order can sight the chest, but the release is restricted
  // to the closer knee. Leave a fed wound alone until the stream ends.
  const lock=new PlateTarget();
  const track=(tick:number,reach:number,feed=0,preaim=false)=>
    lock.track(3,body,from,tick,undefined,reach,feed,undefined,Math.PI,body,preaim)!;
  assert.equal(track(1,9,0,true).mesh,0);
  const knee=track(1,9);
  assert.equal(knee.mesh,1);
  assert.ok(knee.point.distanceTo(from)<9);
  assert.equal(track(7,12,1),knee);
  assert.equal(track(13,12).mesh,0);
  assert.equal(track(14,9).mesh,1);
  assert.equal(knee.mesh,1);
  meshes[2].position.y=2.8;
  root.updateMatrixWorld(true);
  assert.equal(sight(body)?.mesh,2);
});
