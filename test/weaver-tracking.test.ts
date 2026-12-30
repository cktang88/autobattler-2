import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { foundryEnabled, setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { UnitLayer } from '../src/client/render3d/units-adapter.ts';
import { frameErrors } from '../src/shared/frames.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { DT } from '../src/shared/sim/types.ts';

test('Weaver tracks the near face from the keel and both shoulders before its first shot', ctx => {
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
  const design={id:'w',name:'Weaver',chassis:'arachne',mobility:'spider',
    mounts:['annihilator','avenger','stormtower',null]};
  const victim={id:'g',name:'Warhulk',chassis:'goliath',mobility:'megatracks',
    mounts:[null,null,null,'sensor']};
  assert.deepEqual(frameErrors(design),[]);
  assert.deepEqual(frameErrors(victim),[]);
  const battle=new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  battle.spawnBlock(0,1,design,1,[{x:38,y:46.5}]);
  battle.spawnBlock(1,2,victim,3,[{x:40,y:33.5}],90);
  const [unit,target]=battle.units, rig=layer.acquire(design,0), other=layer.acquire(victim,1);
  const actor={rig,posed:false,fireLines:[] as object[]};
  const byId=new Map([[target.id,target]]);
  const noop=()=>{};
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    time:1, alpha:1, cam:{k:36}, fx:{primeProjector:noop}, curU:new Map(), prevU:new Map(),
    bu:new Map([[target.id,{rig:other}]]), layer:{submit:noop}, shotFrom:new Map(),
    battle, offscreen:()=>false, baseHeight:()=>0, unitHeight:()=>1.05,
    trackVis:noop, heat:noop, drawShield:noop, drawBars:noop, farRank:noop
  });
  battle.step();
  view.poseUnit(unit,actor,DT,byId);
  const bore=(i:number)=>rig.muzzleDir(i,new Vector3(),rig.peekBarrel(i))!;
  const first=[0,1,2].map(bore);
  const tip=rig.muzzleWorld(0,new Vector3())!;
  battle.step();
  assert.ok(battle.events.some(e=>e.t==='fire'&&e.unit===unit.id&&e.mount===0));
  const surface=view.shotEnd(tip.x,tip.z,target.x,target.y,byId,target.id);
  const point=new Vector3(surface.x,1.05,surface.y);
  actor.fireLines[0]={point,tube:0,arc:false,until:2};
  view.poseUnit(unit,actor,DT,byId);
  for(const [i,d] of first.entries()) {
    const deg=d.angleTo(bore(i))*180/Math.PI;
    assert.ok(deg<.4,design.mounts[i]+' stepped '+deg+' degrees on first fire');
  }
  const axis=point.clone().sub(rig.muzzleWorld(0,new Vector3())!).normalize();
  assert.ok(axis.angleTo(bore(0))<1e-6);
  layer.release(other);
  layer.release(rig);
});
