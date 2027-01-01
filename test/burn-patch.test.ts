import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { BurnPatch } from '../src/client/render3d/burnPatch.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import type { BurnSpot } from '../src/shared/sim/types.ts';

function walker() {
  const root=new T.Group();
  const block=(x:number,y:number,z:number)=>{
    const m=new T.Mesh(new T.BoxGeometry(1,2,1),new T.MeshStandardMaterial());
    m.position.set(x,y,z);
    root.add(m);
    return m;
  };
  const right=block(1,1,2), left=block(1,1,-2), hip=block(-1,1,0);
  // A transparent overlay in front of the knees cannot catch fire.
  const overlay=block(2,1,2);
  overlay.material.transparent=true;
  const meshes=[right,left,hip,overlay];
  root.updateMatrixWorld(true);
  return {
    root,right,L:8,W:9,tpl:{solids:{meshes,owner:meshes.map(()=>-1)}},
    meshMatrix(i:number,out:T.Matrix4){ out.copy(meshes[i].matrixWorld); },
  };
}

const jet:BurnSpot={x:1.8,y:2,moduleId:'flamer',ground:false,tick:1};
const contact={x:1.8,y:1,z:2,nx:-1,nz:0,fuelKey:0};

test('fuel stays in knee coordinates through the stride, hull turn and an isolated stray packet',()=>{
  const rig=walker(), patch=new BurnPatch();
  const p=patch.pose(rig,jet,1,contact);
  assert.equal(patch.mesh,0);
  assert.ok(p.distanceTo(new T.Vector3(1.5,1,2))<1e-6);
  const local=rig.right.worldToLocal(p.clone());
  rig.right.position.y+=.76;
  rig.right.rotation.z=.41;
  rig.root.rotation.y=-2.18;
  rig.root.position.set(15,.3,9);
  rig.root.updateMatrixWorld(true);
  const actual=rig.right.localToWorld(local);
  patch.pose(rig,{...jet,tick:25},1);
  assert.ok(actual.distanceTo(patch.point)<1e-6);
  // Long into a burst, one dispersed packet hits the opposite leg.
  const crossing={...jet,y:-2,tick:27};
  assert.ok(patch.pose(rig,crossing,1).distanceTo(actual)<1e-6);
  assert.equal(patch.mesh,0);
  patch.pose(rig,{...crossing,tick:36},1);
  assert.equal(patch.mesh,1,'a sustained sweep can move the fire to the other leg');
});

test('a glancing jet catches the near knee across a gap, and a ground ignition finds the exposed foot',()=>{
  const rig=walker(), patch=new BurnPatch();
  const p=patch.pose(rig,{...jet,y:1.45},1,{...contact,z:1.45});
  assert.equal(patch.mesh,0);
  assert.ok(Math.abs(p.z-1.5)<1e-6);
  rig.root.rotation.y=Math.PI*.74;
  rig.root.position.set(9,0,-12);
  rig.root.updateMatrixWorld(true);
  const foot=patch.pose(rig,{...jet,ground:true,y:-2,tick:5},4);
  assert.equal(patch.mesh,1);
  assert.ok(foot.y<.2);
});

test('the fuel source bounds patch size on both giant and titan rigs',()=>{
  const rig=walker(), patch=new BurnPatch();
  patch.pose(rig,jet,1,contact);
  const size=patch.radius;
  rig.L=rig.W=16;
  const larger=new BurnPatch();
  larger.pose(rig,jet,1,contact);
  assert.equal(larger.radius,size);
  assert.ok(size>0 && size<.2);
  larger.pose(rig,{...jet,moduleId:'inferno'},1,contact);
  assert.ok(larger.radius>size && larger.radius<.4);
});

test('a late direct jet reaches the moving plate after 60 other impacts exhaust the particle budget',()=>{
  const contacts:number[][]=[];
  const point=new T.Vector3(1,2,3);
  const rig=walker(), unit={rig,burn:{point,fuelKey:0}};
  const byId=new Map([[1,{id:1,x:0,y:0,alive:true,burnSpot:jet}]]);
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    bu:new Map([[1,unit]]), hitBudget:60, afterPose:[], curU:new Map(), prevU:new Map(),
    offscreen:(x:number)=>x<0, unitHeight:()=>1,
    impactFor:(_x:number,_y:number,_id:string,_units:unknown,_victim:number,parcel?:number)=>
      parcel===undefined ? null : contact,
    fx:{impact(){},thermal:{contact:(...args:number[])=>contacts.push(args.slice(0,4))}},
  });
  const hit={t:'hit',unit:1,damage:2,x:1,y:1,moduleId:'mg',shieldHit:false};
  for(let i=0;i<80;i++){
    view.handleEvent({...hit,x:-2},byId);
    view.handleEvent({...hit,moduleId:'flamer'},byId); // splash neighbour
  }
  assert.equal(view.hitBudget,60);
  assert.equal(view.afterPose.length,0);
  for(let i=0;i<60;i++)view.handleEvent(hit,byId);
  assert.equal(view.hitBudget,0);
  view.handleEvent({...hit,moduleId:'inferno',fuelParcel:11},byId);
  point.set(4,5,6);
  for(const after of view.afterPose)after();
  assert.deepEqual(contacts,[[0,4,5,6]]);
  assert.equal(view.hitBudget,0);
});
