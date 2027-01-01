import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { foundryEnabled, setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { UnitLayer } from '../src/client/render3d/units-adapter.ts';
import { withinStops } from '../src/client/render3d/plateTarget.ts';
import { frameErrors } from '../src/shared/frames.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { stationOffsets } from '../src/shared/sim/stations.ts';

test('a tracking wrist leads its approaching target without changing any simulation events', () => {
  const fight=()=>{
    const b=new Battle({seed:1,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(0,1,{id:'t',name:'Titan',chassis:'titan',mobility:'titanlegs',mounts:[null,'avenger',null,null,null]},1,[{x:47,y:61}]);
    b.spawnBlock(1,2,{id:'s',name:'Scout',chassis:'scout',mobility:'wheels',mounts:['mg']},1,[{x:53,y:35}]);
    return b;
  };
  const b=fight(), control=fight(), [u,v]=b.units;
  const pin=stationOffsets(u.design,u.stats.size)[1];
  let fired=false;
  for (let i=0;i<120 && !b.done;i++) {
    const c=Math.cos(u.angle), s=Math.sin(u.angle);
    const x=u.x+c*pin.x-s*pin.y, z=u.y+s*pin.x+c*pin.y;
    const point={x:v.x,y:v.y}, shifted={x:v.x-.2,y:v.y+.1};
    b.trackingLead(0,1,1,x,z,point);
    b.trackingLead(0,1,1,x,z,shifted);
    assert.ok(Math.abs(point.x-shifted.x-.2)<1e-8 && Math.abs(point.y-shifted.y+.1)<1e-8);
    const lead=Math.hypot(point.x-v.x,point.y-v.y);
    b.step();
    control.step();
    assert.deepEqual(b.events,control.events);
    for (const e of b.events) if (!fired && e.t==='fire' && e.unit===0) {
      fired=true;
      assert.ok(lead>1,'a moving scout needs lead');
      assert.ok(Math.hypot(point.x-e.aimX!,point.y-e.aimY!)<.6,'within the rotary gun dispersion');
    }
  }
  assert.ok(fired);
  assert.deepEqual(b.units,control.units);
});

test('Titan hands off tracking to each live bore without swinging the waist or consuming a tube', ctx => {
  const globals=globalThis as {document?:unknown};
  const old=globals.document, previous=foundryEnabled();
  const canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>canvas})};
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{
    layer.dispose();
    setFoundryEnabled(previous);
    if (old===undefined) delete globals.document;
    else globals.document=old;
  });
  for (const id of ['stormcore','annihilator','massdriver']) {
    const design={id,name:id,chassis:'titan',mobility:'titanlegs',mounts:[id,'siegeplasma','cannon',null,null]};
    assert.deepEqual(frameErrors(design),[]);
    const battle=new Battle({seed:1,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    battle.spawnBlock(0,1,design,1,[{x:25,y:36}]);
    const u=battle.units[0], rig=layer.acquire(design,0);
    u.angle=-1.48;
    u.mounts[0].cooldown=0;
    const bearing=u.mounts[0].angle=-1.19;
    const c=Math.cos(bearing),s=Math.sin(bearing);
    const center=new Vector3(u.x+13*c,.55,u.y+13*s);
    // The optical preheat pass now reads the target footprint before
    // first fire. Use a live Scout while retaining a calibrated contact.
    battle.spawnBlock(1,2,{id:'s',name:'Scout',chassis:'scout',mobility:'wheels',mounts:['mg']},1,[{x:center.x,y:center.z}]);
    const target=battle.units[1];
    let glow=0;
    const actor={rig,posed:false,fireLines:[] as object[]};
    const noop=()=>{};
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      time:1, alpha:1, cam:{k:36}, fx:{primeProjector:()=>{++glow}}, curU:new Map(), prevU:new Map(),
      bu:new Map([[1,{rig:{W:2,L:2,height:1,root:{position:new Vector3(center.x,0,center.z)},tpl:{walks:false}}}]]),
      layer:{submit:noop},
      battle:{preaimTarget:(_:number,i:number)=>i ? -1 : 1},
      offscreen:()=>false, baseHeight:()=>0, unitHeight:()=>.55,
      trackVis:noop, heat:noop, drawShield:noop, drawBars:noop, farRank:noop
    });
    const pose=()=>view.poseUnit(u,actor,1/60,new Map([[1,target]]));
    for (let tube=0;tube<rig.muzzleCount(0);tube++) {
      actor.fireLines.length=0;
      for (let i=0;i<40;i++) pose();
      const before=rig.muzzleDir(0,new Vector3(),tube)!;
      const tip=rig.muzzleWorld(0,new Vector3(),tube)!;
      assert.equal(rig.nextBarrel(0),tube);
      // The driver has to depress through the near hull. Using a
      // ground point at maximum range here would shoot over its roof.
      const point=center.clone();
      if (id!=='massdriver') point.lerp(tip,.84/Math.hypot(tip.x-point.x,tip.z-point.z)).y=.55;
      actor.fireLines[0]={point,tube,until:2,arc:false};
      pose();
      const after=rig.muzzleDir(0,new Vector3(),tube)!;
      const axis=point.clone().sub(rig.muzzleWorld(0,new Vector3(),tube)!).normalize();
      assert.ok(after.angleTo(axis)<1e-6,id+' live tube '+tube);
      assert.ok(before.angleTo(after)<.003,id+' turned '+before.angleTo(after)+' on release');
    }
    assert.equal(glow>0,id!=='massdriver',id+' prefire optic');
    // The supporting arm can split fire inside its own toe-in arc.
    // A stale order beyond that arc must never wrench the waist around.
    const waist=rig.turrets[0]!.yaw;
    const heading=waist.rotation.y;
    const wrist=new Vector3().setFromMatrixPosition(rig.turrets[1]!.yaw.matrixWorld);
    const point=wrist.clone().add(new Vector3(16*Math.cos(bearing+.25),-2,16*Math.sin(bearing+.25)));
    actor.fireLines.length=0;
    actor.fireLines[1]={point,tube:0,until:2,arc:false};
    pose();
    const axis=point.clone().sub(rig.muzzleWorld(1,new Vector3())!).normalize();
    assert.ok(axis.dot(rig.muzzleDir(1,new Vector3())!)>.99999999,'wrist lays its own bore');
    assert.equal(rig.blocked(1),false);
    assert.ok(Math.abs(heading-waist.rotation.y)<1e-8);
    actor.fireLines[1]={point:wrist.clone().add(new Vector3(-8*c,0,-8*s)),tube:0,until:2,arc:false};
    pose();
    assert.equal(rig.blocked(1),true);
    assert.ok(Math.abs(heading-waist.rotation.y)<1e-8);
    // A near Goliath's fender can be outside the chin traverse even
    // when the shot onto its centre is legal on the moving waist.
    for(const [slot,center,outer] of [[2,.30,.38],[1,.54,.24]]){
      const gun=rig.turrets[slot]!,pivot=new Vector3().setFromMatrixPosition(gun.pitch.matrixWorld);
      const at=(yaw:number)=>{
        const a=gun.yaw.rotation.y-yaw;
        return new Vector3(11*Math.cos(a),-6,11*Math.sin(a)).applyMatrix4(gun.yaw.matrixWorld);
      };
      for(const sign of [-1,1]){
        const aim=at(sign*center);
        assert.ok(withinStops(rig,slot,pivot,aim,aim));
        assert.ok(withinStops(rig,slot,pivot,at(sign*(center-.035)),aim));
        assert.equal(withinStops(rig,slot,pivot,at(sign*outer),aim),false);
      }
    }
    layer.release(rig);
  }
});

test('a mixed Titan brings every gun to bear after a target moves under the wrist',()=>{
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,{id:'t',name:'Titan',chassis:'titan',mobility:'titanlegs',
    mounts:['annihilator','siegeplasma','cannon',null,null]},1,[{x:48,y:46}]);
  b.spawnBlock(1,2,{id:'w',name:'Warden',chassis:'warden',mobility:'treads',mounts:[null,'sensor']},
    3,[{x:51.52,y:42.83}],90);
  const fired=new Set<number>();
  for(let i=0;i<180&&!b.done;i++){
    b.step();
    for(const e of b.events)if(e.t==='fire'&&e.unit===0)fired.add(e.mount);
  }
  assert.deepEqual(fired,new Set([0,1,2]));
});
