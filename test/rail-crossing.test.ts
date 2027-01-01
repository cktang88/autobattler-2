import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Color,Matrix4,Mesh,Vector3} from 'three';
import {penetrationScale,piercePlate,railCrossing,railRunout,railSight} from '../src/client/render3d/railCrossing.ts';
import {PlateTarget} from '../src/client/render3d/plateTarget.ts';
import {BeamChannels,BeamProfile} from '../src/client/render3d/beamChannels.ts';
import type {Rig} from '../src/client/render3d/units-adapter.ts';
import {FieldView3D} from '../src/client/render3d/FieldView3D.ts';
import {ordnanceScale} from '../src/client/render3d/ordnance.ts';
import {MODULE_BY_ID} from '../src/shared/parts.ts';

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

test('the entering round, exit fragments and scars spend only the work left at each hull',()=>{
  for(const id of ['lightrail','railgun','massdriver','plasma']){
    const def=MODULE_BY_ID.get(id)!, stock=def.damage!, keep=def.pierceKeep??.6;
    const energy=stock*1.6;
    const hits=[0,1,2,3].map(i=>({moduleId:id,unit:i,damage:1,energy:energy*keep**i}));
    const entries:number[]=[], exits:number[]=[], fragments:number[]=[], shields:number[]=[];
    const bu=new Map(hits.map(({unit})=>{
      const {pose,body}=rig();
      body.root.position.x+=7*unit;
      for(const m of pose)m.elements[12]+=7*unit;
      return [unit,{rig:body,posed:unit!==1}] as const;
    }));
    // One vehicle is culled. The third still receives its own energy.
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      bu,time:1,rt:20,cam:{k:70},hitBudget:10,offscreen:()=>false,
      opticalInterception:(_i:number,_x:number,_y:number,_z:number,style:{blast:number})=>shields.push(style.blast),
      fx:{hdr:1,apHit:(...args:number[])=>entries.push(args[5]),
        plasmaPierce:(_p:Vector3,_a:Vector3,k:number,exit:boolean)=>(exit?exits:entries).push(k),
        emitters:{lodN:()=>1,heat:{at:()=>0},later:()=>{},alpha:{emit:()=>{}},
          add:{emit:(...args:number[])=>fragments.push(args[7])}},
      },
    });
    const from=new Vector3(0,2,0), to=new Vector3(30,2,0);
    const st={fam:id==='plasma'?'plasma':'rail',def,energy};
    view.crossArmor(hits,st,from,to);
    const visible=[...bu.values()].filter(v=>v.posed);
    const series=[entries,id==='plasma'?exits:fragments,
      visible.map(v=>Math.max(...v.rig.scars!.map(m=>m.radius)))];
    for(const a of series){
      assert.equal(a.length,3,id);
      assert.ok(a[0]>a[1] && a[1]>a[2] && a[2]>0,id);
      const ratio=penetrationScale(hits[2].energy,stock)/penetrationScale(energy,stock);
      assert.ok(Math.abs(a[1]/a[0]-ratio)<1e-6,id);
    }
    view.crossArmor(hits.map(h=>({...h,shieldHit:true})),st,from,to);
    assert.deepEqual(shields,[0,2,3].map(i=>ordnanceScale(def,hits[i].energy).blast));
    assert.equal(entries.length,3);
  }
});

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

test('rail sights carry through aligned decks but a steep shot strikes the first and stops at ground',()=>{
  const tanks=Array.from({length:5},(_,i)=>{
    const x=5+4.3*i, height=.96, L=3.32, W=2.22;
    const meshes=[new Mesh(new BoxGeometry(L,height,W))];
    return {height,L,W,root:{position:new Vector3(x,0,0)},
      tpl:{solids:{meshes,owner:[-1]}},
      meshMatrix:(_i:number,to:Matrix4)=>to.makeTranslation(x,height/2,0),
    } as unknown as Rig;
  });
  const views=new Map(tanks.map((rig,i)=>[i,{rig,posed:true}]));
  const hits=tanks.map((_,unit)=>({unit}));
  for(const high of [false,true]){
    const pin=high?new Vector3(-3,7.18,-1.5):new Vector3(.65,1.14,0);
    const sight=new Vector3(5,.576,0), dry=sight.clone();
    railSight(pin,dry,tanks[0]);
    railSight(pin,sight,tanks[0],hits,views);
    const end=piercePlate(pin,sight,28,new Vector3(),tanks.at(-1));
    assert.ok(end.y>0);
    assert.ok(dry.sub(pin).angleTo(end.clone().sub(pin))<.01);
    const cut=tanks.map(tank=>railCrossing(tank,pin,end,false,180));
    assert.ok(cut[0]?.front && !cut[0].graze);
    if(high){
      assert.ok(end.x<7 && end.y<.02);
      assert.ok(cut.slice(1).every(c=>!c));
    }else assert.ok(cut.every(c=>c?.front && !c.graze));
  }
});

test('a low rifle sights the torso or flying body and never dives for an unreachable second hull',()=>{
  const pin=new Vector3(1,1,0), {body}=rig();
  const walker={...body,tpl:{...body.tpl,walks:true}} as Rig;
  const aircraft={...body,flying:true,root:{position:new Vector3(5,7,0)}} as Rig;
  const views=new Map([[2,{rig:body,posed:true}]]);
  body.root.position.x=13;
  for(const [target,y] of [[walker,body.height*.64],[aircraft,7+body.midY]] as const){
    const p=new Vector3(5,y,0);
    railSight(pin,p,target,[{unit:2}],views);
    assert.deepEqual(p.toArray(),[5,y,0]);
  }
});

test('a lethal plasma hit uses the primary sight captured before its victim became a wreck',()=>{
  const {body}=rig(), pin=new Vector3(0,7,0);
  const shooter={posed:true,rig:{blocked:()=>false,muzzleWorld:()=>pin.clone(),
    turrets:[{pitch:{matrixWorld:new Matrix4().setPosition(pin)}}]}};
  const victim={id:1,x:5,y:0,alive:true,leap:0,design:{mobility:'treads'}};
  const units=new Map([[1,victim]]);
  let end:Vector3|undefined;
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    bu:new Map<number,unknown>([[0,shooter],[1,{rig:body,posed:true}]]),
    time:1,curU:new Map(),prevU:new Map(),lastBarrel:new Map(),afterPose:[],
    fx:{beam:(_x:number,_y:number,_z:number,x:number,y:number,z:number)=>{end=new Vector3(x,y,z)}},
    crossArmor:()=>{},
  });
  const gun={unit:0,mount:0,moduleId:'plasma',side:0};
  view.handleEvent({...gun,t:'fire',target:1},units);
  view.handleEvent({t:'hit',unit:1,moduleId:'plasma'},units);
  victim.alive=false;
  view.bu.delete(1);
  view.handleEvent({...gun,t:'beam',x1:0,y1:0,x2:14,y2:3},units);
  const line=view.bu.get(0).fireLines[0];
  assert.equal(line.target,1);
  assert.equal(line.point.x,5);
  assert.equal(line.point.z,0);
  for(const callback of view.afterPose)callback();
  assert.ok(end && end.y>0 && end.y<.02 && end.x<8);
  assert.ok(end.sub(pin).angleTo(line.point.clone().sub(pin))<1e-6);
});

test('a fatal crossing keeps the high sight and puts the flash on the falling torso',()=>{
  const {body}=rig(), pin=new Vector3(0,2.56,0);
  Object.assign(body.tpl,{walks:true});
  const shooter={posed:true,rig:{blocked:()=>false,muzzleWorld:()=>pin.clone(),
    turrets:[{pitch:{matrixWorld:new Matrix4().setPosition(pin)}}]}};
  const victim={id:1,x:5,y:0,alive:false,leap:0,design:{mobility:'titanlegs'}};
  const units=new Map([[1,victim]]), poses=new WeakMap();
  const cuts:Vector3[]=[], rays:Vector3[]=[];
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    bu:new Map<number,unknown>([[0,shooter],[1,{rig:body,posed:true}]]),opticalBodies:poses,
    time:1,curU:new Map(),prevU:new Map(),lastBarrel:new Map(),shotFrom:new Map(),afterPose:[],
    cam:{k:18},hitBudget:5,offscreen:()=>false,aimHeightAt:()=>.25,
    fx:{apHit:(x:number,y:number,z:number)=>cuts.push(new Vector3(x,y,z)),
      railShot:(_x:number,_y:number,_z:number,x:number,y:number,z:number)=>rays.push(new Vector3(x,y,z))},
  });
  const gun={unit:0,mount:0,moduleId:'railgun',side:0};
  view.railOrigin={shot:{...gun,t:'fire',target:1,x:0,y:0},receiver:body,hits:[]};
  view.handleEvent({t:'hit',unit:1,x:5,y:0,moduleId:'railgun',damage:100},units);
  // The death event moves the posed Titan out of the live actor map
  // before the end of this same firing event.
  view.bu.delete(1);
  poses.set(body,1);
  view.handleEvent({...gun,t:'beam',x1:0,y1:0,x2:14,y2:0},units);
  for(const callback of view.afterPose)callback();
  assert.equal(rays.length,1);
  assert.ok(Math.abs(rays[0].y-pin.y)<1e-5,'runout dipped towards another target');
  assert.equal(cuts.length,1);
  assert.ok(cuts[0].distanceTo(new Vector3(3.75,2.56,0))<1e-5,'flash left the traced plate');
  poses.delete(body);
  for(const callback of view.afterPose)callback();
  assert.equal(cuts.length,1,'a recycled rig must never receive the old hit');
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
