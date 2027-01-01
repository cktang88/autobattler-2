import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Color,Matrix4,Mesh,Vector3} from 'three';
import {piercePlate,railCrossing,railRunout} from '../src/client/render3d/railCrossing.ts';
import {PlateTarget} from '../src/client/render3d/plateTarget.ts';
import {BeamChannels,BeamProfile} from '../src/client/render3d/beamChannels.ts';
import type {Rig} from '../src/client/render3d/units-adapter.ts';

function rig(){
  const meshes=[new Mesh(new BoxGeometry(.5,2,1)),new Mesh(new BoxGeometry(1,1,1))];
  const pose=[new Matrix4().makeTranslation(4,2,0),new Matrix4().makeTranslation(6,2,0)];
  return {pose,body:{
    L:3,W:2,S:4,flying:false,midY:1,height:4,
    root:{position:new Vector3(5,0,0),rotation:{y:0}},
    meshMatrix:(index:number,to:Matrix4)=>to.copy(pose[index]),
    tpl:{solids:{meshes,owner:[-1,-1]}},
  } as unknown as Rig};
}

test('a penetrating shot crosses both armor faces and the scars ride separate joints',()=>{
  const {pose,body}=rig();
  const from=new Vector3(1,2,0), to=new Vector3(9,2,0);
  const a=railCrossing(body,from,to,false,160);
  assert.ok(a?.front && a.back);
  assert.equal(a.front.mesh,0);
  assert.equal(a.back.mesh,1);
  assert.deepEqual(a.entry.toArray(),[3.75,2,0]);
  assert.deepEqual(a.exit.toArray(),[6.5,2,0]);
  assert.deepEqual(from.toArray(),[1,2,0]);
  assert.deepEqual(to.toArray(),[9,2,0]);
  pose[0].setPosition(4,2.5,0);
  pose[1].setPosition(5.8,2,0);
  assert.deepEqual(a.front.pose(body).toArray(),[3.75,2.5,0]);
  assert.deepEqual(a.back.pose(body).toArray(),[6.3,2,0]);
  const reverse=railCrossing(body,to,from,false,110);
  assert.equal(reverse?.front?.mesh,1);
  assert.equal(reverse?.back?.mesh,0);
});

test('a change of elevation lane drops the old lock and carries through the exposed leg',()=>{
  const {body,pose}=rig();
  pose[0].makeTranslation(4,4.8,0);
  pose[1].makeTranslation(6,2,1.3);
  const sight=new PlateTarget(),from=new Vector3(1,3.1,0);
  assert.equal(sight.track(7,body,from,1)?.mesh,0);
  const knee=sight.track(7,body,from,1,3.05);
  assert.equal(knee?.mesh,1);
  const p=knee!.point.clone(), out=new Vector3();
  assert.equal(railCrossing(body,from,new Vector3(10,2,0),false,240),undefined);
  piercePlate(from,knee!.point,11,out,body);
  assert.ok(Math.abs(Math.hypot(out.x-from.x,out.z-from.z)-11)<1e-6);
  assert.ok(out.clone().sub(from).angleTo(p.clone().sub(from))<1e-6);
  assert.equal(railCrossing(body,from,out,false,240)?.front?.mesh,1);
  assert.deepEqual(knee!.point,p);
});

test('a partial penetration, a miss and a shield cannot emit metal from the far side',()=>{
  const {body}=rig();
  const a=new Vector3(1,2,0), b=new Vector3(9,2,0);
  const field=railCrossing(body,a,b,true,220);
  assert.ok(field && field.entry.x<3.75 && !field.front && !field.back);
  assert.equal(railCrossing(body,new Vector3(5,2,0),b,true,220),undefined);
  assert.equal(railCrossing(body,a,new Vector3(2,2,0),true,220),undefined);
  assert.equal(railCrossing(body,new Vector3(1,8,0),new Vector3(9,8,0),true,220),undefined);
  const partial=railCrossing(body,a,new Vector3(4,2,0),false,220);
  assert.ok(partial?.front && !partial.back);
  assert.equal(railCrossing(body,new Vector3(1,4,0),new Vector3(9,4,0),false,220),undefined);
  assert.equal(railCrossing(body,a,a,false,220),undefined);
});

test('piercing runout reaches armor inside a large footprint and preserves the bore axis',()=>{
  const {body}=rig();
  const from=new Vector3(1,1,0), limit=new Vector3(3.5,1.625,0);
  assert.equal(railCrossing(body,from,limit,false,280),undefined);
  assert.deepEqual(railRunout(from,limit.clone()).toArray(),limit.toArray());
  const end=railRunout(from,limit.clone(),body);
  assert.ok(end.x>6);
  assert.ok(end.clone().sub(from).angleTo(limit.clone().sub(from))<1e-6);
  const cut=railCrossing(body,from,end,false,280);
  assert.equal(cut?.front?.mesh,0);
  assert.equal(cut?.back?.mesh,1);
  const ground=railRunout(from,new Vector3(6,-1,0),body);
  assert.ok(ground.y>0 && ground.y<.02 && ground.x<3.5);
});

test('a plasma lance fades out in open air without a detached hit or a tail glow',()=>{
  const fx=new BeamChannels({value:.002});
  fx.ignite(1,1,1,7,1,2,new Color(),.153,.18,1.8,undefined,{
    aperture:.1,profile:BeamProfile.Plasma,openEnd:true,
  });
  const power=fx.mesh.geometry.getAttribute('iPower');
  fx.update(.016,1);
  assert.ok(power.getX(0)>0 && power.getZ(0)>0);
  assert.equal(power.getW(0),0);
  fx.update(.17,1);
  assert.equal(fx.mesh.geometry.instanceCount,0);
  fx.dispose();
});
