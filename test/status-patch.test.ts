import {test, type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import { foundryEnabled, setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { UnitLayer } from '../src/client/render3d/units-adapter.ts';
import { ArmorSocket, StatusPatch } from '../src/client/render3d/statusPatch.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { frameDrive } from '../src/shared/frames.ts';

function scene(ctx:TestContext) {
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
  const design={id:'test',name:'Titan',chassis:'titan',mobility:frameDrive('titan'),mounts:[null,null,'cannon','reactive',null]};
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,design,1,[{x:25,y:36}]);
  const rig=layer.acquire(design,0),u=b.units[0];
  rig.root.position.set(u.x,0,u.y);
  rig.update(.05);
  return {u,rig,layer,design};
}

const spot={x:1,y:0,tick:8,moduleId:'stungun',top:false};

test('a bolt and its residual charge share one struck plate through movement and camera cuts',ctx=>{
  const {rig}=scene(ctx), patch=new StatusPatch();
  const origin=new Vector3(40,1,36), aim=new Vector3(28,4,36);
  assert.ok(patch.link(rig,spot,origin,aim,5));
  assert.ok(patch.mesh>=0);
  const at=patch.point.clone(), matrix=new Matrix4();
  assert.ok(!patch.link(rig,spot,new Vector3(12,13,30),aim,5),'a second shooter stole the same volley');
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
