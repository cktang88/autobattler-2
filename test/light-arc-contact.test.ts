import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoxGeometry, Matrix4, Mesh, Vector3 } from 'three';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';

// Two walking shoes inside a single coarse collision box. The same shot
// can enter that box through open air or strike the face of either shoe.
function scene(moduleId:string,x:number,k=32) {
  const poses=[-1,1].map(x=>new Matrix4().makeTranslation(x,.5,0));
  const solids={meshes:poses.map(()=>new Mesh(new BoxGeometry(.8,1,1.5))),owner:[-1,-1]};
  const rig={S:5,L:4,W:4,height:5,hull:[-2,2,0,5,-2,2],tpl:{solids},
    root:{position:new Vector3()},meshMatrix:(i:number,out:Matrix4)=>out.copy(poses[i])};
  const victim={id:1,side:1,alive:true,flying:false,x:0,y:0,angle:0,leap:0};
  const units=new Map([[1,victim]]);
  const rec={px:x,lastH:.8,py:2,dx:0,dy:-.28,dz:-.96,kind:'arc',mod:moduleId,side:0,air:false};
  const bursts:Vector3[]=[], noop=()=>{};
  const fx={hdr:1,impact:noop,aoeRing:noop,dirtGeyser:noop,scorchMark:noop,warheadHit:noop,
    explosion:(x:number,z:number,_r:number,_kind:string,y:number)=>bursts.push(new Vector3(x,y,z)),
    emitters:{lodN:()=>0,lights:{pulse:noop},heat:{at:()=>0,add:noop},spill:noop,fire:{emit:noop},
      add:{emit:(x:number,y:number,z:number)=>bursts.push(new Vector3(x,y-.09,z))}}};
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    cam:{k},time:1,rt:20,fx,bu:new Map([[1,{rig,posed:true}]]),offscreen:()=>false,
    boxes:new Map(),prevU:new Map(),curU:new Map(),projRec:new Map([[7,rec]]),hitBudget:60,
    unitHeight:()=>2,shotFrom:new Map(),
  });
  const trigger=()=>{
    view.handleEvent({t:'explode',moduleId,x,y:0,radius:1.4,splashRound:7},units);
    view.handleEvent({t:'hit',moduleId,unit:1,x:0,y:0,damage:4,shieldHit:false,splashRound:7},units);
    assert.equal(bursts.length,1);
    return {mark:view.bu.get(1).damage?.marks[0],at:view.detonations?.get(7),burst:bursts[0]};
  };
  return {view,rec,rig,poses,units,trigger};
}

test('a neighbour inside a shock wave never takes a second direct trace or penetration',()=>{
  const {view,units}=scene('mortar',1);
  view.impactFor=()=>assert.fail('splash has no incoming round');
  view.handleEvent({t:'hit',moduleId:'concussion',unit:1,x:0,y:0,damage:4,shieldHit:false,indirect:true},units);
  const target=view.bu.get(1);
  assert.equal(target.dmgT,view.time);
  assert.equal(target.impact,undefined);
  assert.equal(target.damage,undefined);
  assert.equal(view.hitBudget,60);
});

for(const id of ['barrage','howitzer','firebomb','clusterhow','doomsday']){
  test(id+' crosses a clear stance or follows the actual armor it struck',()=>{
    for(const x of [0,1]){
      const {view,rec,units,poses}=scene(id,x);
      const fragment=id==='clusterhow';
      Object.assign(rec,{st:{},bomblet:fragment});
      assert.equal(view.stopsOnHulls({kind:'arc'},rec,.29,.8),false);
      assert.equal(view.stopsOnHulls({kind:'arc'},rec,.85,.3),true);
      view.boxHit(rec,x,.64,1,units,x,0,.85);
      poses[1].elements[12]+=.17;
      const at=view.impactFor(x,0,id,units,-1,7);
      if (!x) assert.equal(at,null);
      else {
        assert.equal(at?.plate?.mesh,1);
        assert.ok(Math.abs(at.x-1.17)<1e-6);
      }
    }
  });
}

for(const id of ['grenade','mortar']){
  test(id+' passes between the legs and leaves no false entry mark from splash',()=>{
    const {view,rec,units,trigger}=scene(id,0);
    assert.equal(view.boxHit(rec,0,.3,0,units,0,0),null);
    const {mark,at,burst}=trigger();
    assert.equal(mark,undefined);
    assert.equal(at,undefined);
    assert.ok(burst.length()<1e-6);
  });

  test(id+' follows the struck shoe through a stride, independently of zoom',()=>{
    for(const k of [12,32,90]){
      const {view,rec,units,rig,poses,trigger}=scene(id,1,k);
      const hit=view.boxHit(rec,1,.65,1.6,units,1,0,.75);
      assert.equal(hit?.plate?.mesh,1);
      poses[1].makeTranslation(1.1,.6,.07);
      // An adjacent hull is closer to the centre by the time the
      // splash triggers. It cannot take ownership of this contact.
      units.set(2,{...units.get(1)!,id:2,x:1});
      view.bu.set(2,{rig,posed:true});
      const {mark,at,burst}=trigger();
      assert.equal(at.unit,1);
      assert.equal(at.plate.mesh,1);
      assert.ok(Math.abs(at.x-1.1)<1e-6 && Math.abs(at.z-.82)<1e-6);
      assert.ok(Math.hypot(burst.x-at.x,burst.z-at.z)<1e-6);
      if(k>20)assert.ok(mark.point.distanceTo(at)<1e-6);
    }
  });

  test(id+' resolves a point-blank entry on the final interval, excluding splash neighbours',()=>{
    const {view,rec,units,trigger}=scene(id,-1);
    Object.assign(rec,{lastH:1.3,py:0});
    const {mark,at}=trigger();
    assert.equal(mark.mesh,0);
    assert.ok(mark.point.distanceTo(at)<1e-6);
    assert.ok(Math.abs(at.y-1)<1e-6);
    const target=view.bu.get(1);
    view.bu.set(2,{rig:target.rig,posed:true});
    units.set(2,{...units.get(1)!,id:2,x:-2});
    view.handleEvent({t:'hit',moduleId:id,unit:2,x:-2,y:0,damage:1,shieldHit:false,splashRound:7},units);
    assert.equal(view.bu.get(2).damage,undefined);
  });
}

test('a culled drone still releases above ground and clears a tall walking torso',()=>{
  const {view}=scene('grenade',0), noop=()=>{};
  Object.assign(view,{
    prevP:new Map(),curP:new Map(),shotN:new Map(),lastBarrel:new Map(),shotBarrels:new Map(),
    offscreen:()=>true,teamOf:()=>0,clusterPts:[],
  });
  Object.assign(view.fx,{lod:1,proj:{begin:noop,end:noop}});
  view.bu.set(3,{rig:{S:1,flying:true},posed:false});
  view.projRec.clear();
  const gun={id:3,flying:true}, target={id:1,flying:false,design:{mobility:'titanlegs'},stats:{size:5}};
  const units=new Map<number,unknown>([[1,target],[3,gun]]);
  const p={id:7,kind:'arc',moduleId:'grenade',src:3,mount:0,aimUnit:1,side:0,
    x:0,y:7,z:0,angle:-Math.PI/2,progress:.2,tx:0,ty:0};
  view.syncProjectiles([p],units);
  const rec=view.projRec.get(7);
  assert.ok(rec.y0>1);
  assert.equal(rec.hEnd,.12);
  target.design.mobility='tracks';
  view.syncProjectiles([{...p,id:8}],units);
  assert.equal(view.projRec.get(8).hEnd,view.unitHeight(1));
  target.design.mobility='titanlegs';
  target.stats.size=3;
  view.syncProjectiles([{...p,id:9}],units);
  assert.equal(view.projRec.get(9).hEnd,view.unitHeight(1));
});
