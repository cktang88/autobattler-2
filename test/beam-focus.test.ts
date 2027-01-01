import * as T from 'three';
import {beamSurface} from '../src/client/render3d/bore-clearance.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import type { Design } from '../src/shared/types.ts';
import { TICK_RATE } from '../src/shared/sim/types.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';

test('Annihilator reports actual lock strength through saturation and resets on the next hull', () => {
  const battle = new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  const tank:Design = {id:'tank',name:'Tank',chassis:'titan',mobility:'titanlegs',
    mounts:['annihilator','siegeplasma','cannon',null,null]};
  const target:Design = {id:'target',name:'Target',chassis:'goliath',mobility:'megatracks',
    mounts:[null,null,null,'sensor']};
  battle.spawnBlock(0, 1, tank, 1, [{x:48,y:60}]);
  battle.spawnBlock(1, 2, target, 3, [{x:50,y:32}], 90);
  battle.spawnBlock(1, 3, target, 3, [{x:45,y:26}], 90);
  let start = -1, victim, saturated = false;
  const ids = new Set();
  while (!battle.done && battle.tick < TICK_RATE * 30) {
    battle.step();
    for (const e of battle.events) {
      if (e.t !== 'beam' || e.moduleId !== 'annihilator') continue;
      assert.ok(e.target !== undefined);
      ids.add(e.target);
      if (e.target !== victim) { start = battle.tick; victim = e.target; }
      assert.equal(e.focus, Math.min(1, (battle.tick - start) / (2.5 * TICK_RATE)));
      assert.ok(Math.abs(e.energy!-60*(1+3*e.focus!))<1e-7);
      if (e.focus === 1) saturated = true;
    }
    if (ids.size === 2) break;
  }
  assert.equal(ids.size, 2);
  assert.ok(saturated);
});

test('a queued beam follows the interpolated victim through crossing traffic', () => {
  const rig = { L:2, W:1 };
  const view = Object.assign(Object.create(FieldView3D.prototype), {
    bu: new Map([[1,{rig}], [2,{rig}]]), shotFrom: new Map(), alpha:.5,
    prevU: new Map([[2,{x:5,y:2}]]), curU: new Map([[2,{x:6,y:2}]]),
  });
  const byId = new Map([[1,{id:1,x:4,y:2}], [2,{id:2,x:6,y:2}]]);
  assert.deepEqual(view.shotEnd(0,2,4,2,byId,2), {x:5.5-.42,y:2,target:2});
  assert.deepEqual([...view.shotFrom.keys()], [2]);
  // Losing a victim between queued ticks must not hand the shot to the next vehicle.
  byId.delete(2);
  assert.deepEqual(view.shotEnd(0,2,4,2,byId,2), {x:4,y:2});
  assert.equal(view.shotEnd(0,2,4,2,byId).target, 1);
});

test('a cutter hits the nearest piece of raised armor along the actual axis, clear of transparent glass',()=>{
  const box = (x:number,alpha=false) => {
    const mesh = new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({transparent:alpha}));
    mesh.position.set(x,2,4);
    mesh.updateMatrixWorld();
    return mesh;
  };
  const meshes=[box(7),box(5),box(2,true)];
  const parts={meshes,owner:[-1,0,-1]};
  const pose={meshMatrix:(j:number,m:T.Matrix4)=>{m.copy(meshes[j].matrixWorld)}};
  const source=new T.Vector3(1,2,4),aim=new T.Vector3(6,2,4);
  const strike=()=>aim.x+beamSurface(parts,pose,source,aim,2);
  assert.ok(Math.abs(strike()-4.486)<1e-6);
  meshes[1].position.z=6;
  meshes[1].updateMatrixWorld();
  assert.ok(Math.abs(strike()-6.486)<1e-6);
  meshes[0].position.z=8;
  meshes[0].updateMatrixWorld();
  assert.equal(strike(),6);
  assert.equal(beamSurface(parts,pose,source,source,2),0);
  assert.deepEqual(source.toArray(),[1,2,4]);
  assert.deepEqual(aim.toArray(),[6,2,4]);
});

test('a closer unit entering the line of fire cannot steal a live Annihilator burn',()=>{
  const tank:Design={id:'a',name:'A',chassis:'titan',mobility:'titanlegs',mounts:['annihilator',null,null,null,null]};
  const hull:Design={id:'g',name:'G',chassis:'goliath',mobility:'megatracks',mounts:[null,null,null,'sensor']};
  // No focus-fire order. This was enough for a routine nearest-target
  // scan to drop the beam before reaching even half of its output.
  const b=new Battle({seed:5,sides:[
    {designs:[tank],units:[{uid:1,designId:tank.id,x:42,y:0,level:1,round:1,focus:false}]},
    {designs:[],units:[]},
  ]});
  b.spawnBlock(1,2,hull,3,[{x:46,y:49}],90);
  const u=b.units[0], m=u.mounts[0];
  let first=-1;
  while(!b.done && b.tick<450) {
    b.step();
    if(first<0 && m.focus!==undefined)first=b.tick;
    if(first<0)continue;
    if(b.tick===first+13)b.spawnBlock(1,3,hull,1,[{x:u.x-1,y:u.y-12}],90);
    if(b.units[1].alive) {
      assert.equal(m.target,1);
      assert.equal(m.focus,Math.min(1,(b.tick-first)/(2.5*TICK_RATE)));
    }
    for(const e of b.events)if(e.t==='beam' && e.target===2) {
      assert.ok(!b.units[1].alive);
      assert.equal(e.focus,0);
      return;
    }
  }
  assert.fail('the cutter should acquire the second hull after destroying the first');
});

test('Annihilator cooling doors and lens heat follow the draw through damage intervals',async()=>{
  const {prepareWeapon}=await import('../src/client/proto3d/weapons3d.ts');
  const t={heat:0,charge:0,shot:'beam'} as import('../src/client/proto3d/weapons3d.ts').Turret;
  prepareWeapon(t,0,true,false,.42,null);
  assert.ok(t.charge!<.2 && t.heat===0);
  for(let j=0;j<180;j++){
    const f=Math.min(1,j/150),last=t.charge!;
    prepareWeapon(t,.2-(j%12)/60,true,false,1/60,f);
    assert.ok(t.charge!>=last);
  }
  assert.ok(t.charge!>.998 && t.heat!>.99);
  prepareWeapon(t,0,false,false,.62,null);
  assert.ok(t.charge!<.01);
});

test('low cameras keep crossing shots with both ends off screen and cull shots on the same side',()=>{
  const camera=new T.PerspectiveCamera(32,1.66,.5,900);
  camera.position.y=11;
  camera.updateMatrixWorld();
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    camera,cam:{k:160},v3:new T.Vector3(),placeCamera(){},
  });
  for(const x of [-18,18]) {
    assert.ok(view.offscreen(x,-12,3,11));
    assert.ok(view.spanOutside(x,11,-12,x*2,11,-14,3));
    assert.ok(!view.spanOutside(x,11,-12,-x,11,-14,3));
  }
  assert.ok(!view.spanOutside(0,22,-14,0,0,-14,3));
  assert.ok(view.spanOutside(0,0,-10,0,2,-10,3));
  assert.ok(view.spanOutside(0,11,7,0,11,11,3));
  assert.ok(!view.spanOutside(0,11,7,0,11,-11,3));
  camera.lookAt(20,11,0);
  camera.updateMatrixWorld();
  assert.ok(!view.spanOutside(11,11,-21,11,11,21,3));
  assert.ok(view.spanOutside(11,11,21,11,11,30,3));
});

test('culled emitters and hit points follow each moving hull across the visible frame',()=>{
  const camera=new T.PerspectiveCamera(32,1.66,.5,900);
  camera.updateMatrixWorld();
  const rig={L:2,W:1,height:2,S:1};
  const byId=new Map([[0,{id:0,x:-30,y:-10,leap:0,alive:true}], [1,{id:1,x:30,y:-10,leap:0,alive:true}]]);
  let lens!:()=>T.Vector3, contact!:(v:T.Vector3)=>T.Vector3|null;
  let chains=0;
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    camera,cam:{k:160},v3:new T.Vector3(),placeCamera(){},
    bu:new Map([[0,{rig}],[1,{rig}]]),shotFrom:new Map(),lastBarrel:new Map(),time:0,alpha:1,
    prevU:new Map(),curU:new Map(),afterPose:[],
    fx:{
      beam(...args:any[]){lens=args[11];contact=args[12].contact;},
      lightning(){chains++},arcStrike(){},
    },
  });
  view.handleEvent({t:'beam',moduleId:'annihilator',x1:-29,y1:-10,x2:30,y2:-10,
    target:1,side:0,unit:0,mount:0},byId);
  view.handleEvent({t:'chain',moduleId:'stormtower',points:[
    {x:-29,y:-10},{x:30,y:-10,target:1},{x:45,y:-10},
  ],side:0,unit:0,mount:0},byId);
  for(const run of view.afterPose)run();
  assert.equal(chains,1);
  assert.deepEqual(lens().toArray(),[-29,.7,-10]);
  assert.deepEqual(contact(lens())!.toArray(),[29.58,.7,-10]);
  byId.get(0)!.x-=2;
  byId.get(1)!.y+=3;
  assert.deepEqual(lens().toArray(),[-31,.7,-10]);
  assert.deepEqual(contact(lens())!.toArray(),[29.58,.7,-7]);
  byId.get(1)!.alive=false;
  assert.equal(contact(lens()),null);
});

test('pulse apertures preheat on approach and do not go dark at the instant of release',async()=>{
  const {prepareWeapon,recoilKick}=await import('../src/client/proto3d/weapons3d.ts');
  for(const shot of ['beam','orb','shell'] as const){
    const t={shot,heat:0,charge:0,rate:.8,r:.16,muzzles:[new T.Object3D()],recoil:new T.Group()} as import('../src/client/proto3d/weapons3d.ts').Turret;
    prepareWeapon(t,0,false,true,.18,undefined,1);
    assert.equal(t.charge,0);
    prepareWeapon(t,0,false,false,.18,undefined,.79);
    if(shot==='shell')assert.equal(t.charge,0);
    else assert.ok(t.charge!>.7 && t.charge!<.8);
    recoilKick(t);
    prepareWeapon(t,.8,true,false,.05,undefined,0,1);
    if(shot==='shell')assert.equal(t.charge,0);
    else assert.ok(t.charge!>.6 && t.heat!>0);
    if(shot==='beam'){
      // No pulse for an ordinary kinetic railgun or a sustained focus tick.
      recoilKick(t);
      prepareWeapon(t,.8,true,false,.05);
      assert.equal(t.charge,0);
      prepareWeapon(t,0,true,false,.05,.2,0,1);
      assert.ok(t.charge!>0 && t.charge!<.5);
    }
    prepareWeapon(t,0,false,false,1);
    assert.equal(t.charge,0);
  }
});

test('the launch shunt closes before the first slug but opens on discharge and stays clear during feed',async()=>{
  const {prepareWeapon,recoilKick}=await import('../src/client/proto3d/weapons3d.ts');
  for(const shot of ['beam','shell'] as const){
    const gun={shot,heat:0,charge:0,rate:5,r:.2,muzzles:[new T.Object3D()],recoil:new T.Group()} as import('../src/client/proto3d/weapons3d.ts').Turret;
    prepareWeapon(gun,0,false,false,.2,undefined,1,0,true);
    assert.ok(gun.charge!>.94);
    recoilKick(gun);
    prepareWeapon(gun,4.95,true,false,.05,undefined,0,0,true);
    assert.equal(gun.charge,0);
    prepareWeapon(gun,.1,false,true,.05,undefined,1,0,true);
    assert.equal(gun.charge,0);
    assert.ok(gun.heat!>0);
  }
});
