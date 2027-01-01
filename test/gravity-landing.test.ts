import {test} from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import type { Rig } from '../src/client/render3d/units-adapter.ts';
import { GravityRelease, dispenserCell, dropSurface, dropSocket } from '../src/client/render3d/gravity-release.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';

function bridge(){
  const foot=new Mesh(new BoxGeometry(1,1,2),new MeshBasicMaterial());
  const arm=new Mesh(new BoxGeometry(1,.8,2),new MeshBasicMaterial());
  const transforms=[new Matrix4().makeTranslation(-1.2,.5,0),new Matrix4().makeTranslation(1.2,4.6,0)];
  const rig={
    W:4,L:2,S:4,height:5,root:{position:new Vector3()},
    tpl:{solids:{meshes:[foot,arm],owner:[-1,0]}},
    meshMatrix:(j:number,world:Matrix4)=>{world.copy(transforms[j]);},
  } as unknown as Rig;
  return {rig,transforms};
}

test('adjacent stores land on the actual foot, open road, shoulder and shield independently',()=>{
  const {rig,transforms}=bridge();
  const foot=dropSurface(rig,-1.2,0,false)!, arm=dropSurface(rig,1.2,0,false)!;
  assert.equal(foot.height,1);
  assert.equal(foot.mesh,0);
  assert.equal(dropSurface(rig,0,0,false),null);
  assert.ok(Math.abs(arm.height-5)<1e-6);
  assert.equal(arm.mesh,1);
  const shield=dropSurface(rig,0,0,true)!;
  assert.ok(shield.mesh<0 && shield.height>arm.height);
  const mark=dropSocket(rig,arm.mesh,1.2,arm.height,0)!;
  transforms[1].makeTranslation(1.2,4.7,.5);
  assert.ok(mark.pose(rig).distanceTo(new Vector3(1.2,5.1,.5))<1e-6);
});

test('the same dispenser opens on one path and converges on different roofs without a position step',()=>{
  const store=(i:number)=>new GravityRelease(undefined,0,dispenserCell(i,2,1),new Vector3(0,13,0),new Vector3(1,0,0),.06);
  const a=store(0), b=store(1);
  for(const t of [.06,.24,.3])assert.ok(a.advance(undefined,t,-1,2).equals(b.advance(undefined,t,1,2)));
  a.surface(.32,0);
  b.surface(.32,9);
  const pre=b.advance(undefined,.61,1,2).clone();
  b.surface(.61,8);
  assert.ok(b.advance(undefined,.61,1,2).distanceTo(pre)<1e-6);
  for(const item of [a,b]){
    let y=13;
    for(let i=61;i<=100;i++){
      const now=item.advance(undefined,i/100,item===a ? -1 : 1,2);
      assert.ok(now.y<y);
      y=now.y;
    }
    assert.ok(Math.abs(y-(item===a ? 0 : 8)-.066)<1e-6);
  }
});

test('release interpolation starts before a second snapshot arrives',()=>{
  const p={id:14,moduleId:'bombs',kind:'arc',progress:.1};
  const view=Object.assign(Object.create(FieldView3D.prototype),{curP:new Map([[14,p]]),prevP:new Map()});
  for(const alpha of [0,.33,.68,1]){
    view.alpha=alpha;
    assert.equal(view.projPos(p).progress,p.progress*alpha);
  }
});
