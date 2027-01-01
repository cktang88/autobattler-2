import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {arcShield,approachPhase,curveAt,type ArcPath} from '../src/client/render3d/arcShield.ts';
import {shieldRadius,shieldCenter,shieldHeight} from '../src/client/render3d/shields.ts';
import {FieldView3D} from '../src/client/render3d/FieldView3D.ts';

const c=new Vector3(59.92,.18,51.02);
const rig={height:2.372,L:3.72,W:3.3,S:4,midY:1.1,root:{position:c},flying:false};
const R=shieldRadius(rig), H=shieldHeight(rig), Y=shieldCenter(rig)+c.y;
const path={mx:58,my:1.7,mz:34,cx:59.7,cy:6.8,cz:42,tx:59.91,ty:.3,tz:50.36};
const shell=.41;
const distance=(p:{x:number,y:number,z:number})=>Math.hypot((p.x-c.x)/R,(p.y-Y)/H,(p.z-c.z)/R);
function point(b:ArcPath,t:number){
  return new Vector3(curveAt(b.mx,b.cx,b.tx,t),curveAt(b.my,b.cy,b.ty,t),curveAt(b.mz,b.cz,b.tz,t));
}

test('a curved mortar flight reaches the near face of the shield with its nose, at the burst time',()=>{
  for(const b of [path,{...path,cy:22},{...path,cy:1.2},{...path,mz:48,cz:49}]){
    const hit=arcShield(3,rig,b,shell)!;
    assert.ok(hit && Math.abs(distance(hit)-1)<.00004);
    const nose=point(b,hit.center);
    assert.ok(Math.abs(nose.distanceTo(new Vector3(hit.x,hit.y,hit.z))-shell*.5)<.009);
    let q=0;
    for(let frame=0;frame<=130;frame++){
      const k=approachPhase(frame/130,0,hit.center);
      assert.ok(k>=q);
      assert.ok(distance(point(b,k))>1);
      q=k;
    }
    assert.equal(q,hit.center);
  }
});

test('splash beyond the shield rim and a muzzle under it do not produce a fake entry',()=>{
  assert.equal(arcShield(3,rig,{...path,tz:c.z+R+.2},shell),undefined);
  assert.equal(arcShield(3,rig,{...path,mx:c.x,my:Y,mz:c.z,cx:c.x,cy:Y,cz:c.z},shell),undefined);
  const split={...path,mx:c.x,my:Y+H,mz:c.z,cx:c.x,cy:Y+H+4,cz:c.z};
  const fragment=arcShield(3,rig,split,.118);
  assert.ok(fragment && fragment.q>.5 && fragment.top);
});

function scene(){
  const record={kind:'arc',mod:'mortar',px:path.mx,lastH:path.my,py:path.mz,side:0,length:shell};
  const units=new Map([[3,{id:3,alive:true,x:c.x,y:c.z,side:1,shield:230,air:false,angle:0}]]);
  const blasts:Vector3[]=[], ripples:Vector3[]=[], noop=()=>{};
  const fx={hdr:1,aoeRing:noop,warheadHit:()=>assert.fail('shield cannot shed metal'),
    dirtGeyser:()=>assert.fail('shield cannot throw dirt'),
    explosion:(x:number,z:number,r:number,kind:string,y:number,debris:boolean,_k:number,_e:unknown,air:boolean)=>{
      assert.ok(air);
      assert.equal(debris,false);
      blasts.push(new Vector3(x,y+.1,z));
    },
    shieldHit:(x:number,y:number,z:number)=>ripples.push(new Vector3(x,y,z))};
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    cam:{k:64},time:1,rt:20,fx,bu:new Map([[3,{rig,posed:true}]]),offscreen:()=>false,
    boxes:new Map(),prevU:new Map(),curU:new Map(),projRec:new Map([[7,record]]),hitBudget:60,
    unitHeight:()=>1,shotFrom:new Map(),
  });
  const events=[
    {t:'explode',moduleId:'mortar',x:path.tx,y:path.tz,radius:1.4,splashRound:7},
    {t:'hit',moduleId:'mortar',unit:3,x:c.x,y:c.z,shieldHit:true,damage:99,splashRound:7},
  ];
  return {view,events,record,units,blasts,ripples};
}

test('a shield-breaking shell, its burst and the flare share one point even after the last shield HP',()=>{
  const {view,record,units,events,blasts,ripples}=scene();
  const target=units.get(3)!;
  for(let i=0;i<100;i++)view.shieldApproach(record,path,[target],i/100);
  target.shield=0;
  view.indexArrivals(events,units);
  for(const e of events)view.handleEvent(e,units);
  const hit=view.detonations.get(7);
  assert.equal(hit.unit,3);
  assert.ok(Math.abs(distance(hit)-1)<.00004);
  assert.equal(blasts.length,1);
  assert.equal(ripples.length,1);
  assert.ok(blasts[0].distanceTo(hit)<1e-6 && ripples[0].distanceTo(hit)<1e-6);
});

test('a fallen shield lets a following casing complete its route to the hull without a step',()=>{
  const {view,record,units,events}=scene();
  const before=view.shieldApproach(record,path,[units.get(3)],.8);
  const lost=view.shieldApproach(record,path,[],.8);
  assert.ok(before<.8);
  assert.equal(lost,before);
  assert.equal(view.shieldApproach(record,path,[units.get(3)],.8),before);
  assert.equal(view.shieldApproach(record,path,[],1),1);
  view.indexArrivals([events[0],{...events[1],shieldHit:false}],units);
  assert.equal(view.detonations?.get(7),undefined);
});

test('a seek on the last frame uses only the actual covered column and the matching projectile id',()=>{
  const {view,units,events}=scene();
  view.projRec.clear();
  view.indexArrivals([events[0],{...events[1],splashRound:8}],units);
  assert.equal(view.detonations?.get(7),undefined);
  view.indexArrivals([{...events[0],x:c.x+R+.2},events[1]],units);
  assert.equal(view.detonations?.get(7),undefined);
  view.indexArrivals(events,units);
  const hit=view.detonations.get(7);
  assert.ok(Math.abs(distance(hit)-1)<.00004 && hit.y>Y && hit.top);
});
