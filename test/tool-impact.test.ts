import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Matrix4, Mesh, Vector3 } from 'three';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { Fx3D, RAMPS } from '../src/client/render3d/fx3d.ts';
import { toolPlate } from '../src/client/render3d/toolReach.ts';
import type { Rig } from '../src/client/render3d/units-adapter.ts';
import { MODULE_BY_ID } from '../src/shared/parts.ts';

// Two independently moving shins. A strike through their open stance is
// still legal in the simulation, but cannot shear metal at the tool tip.
function target() {
  const meshes=[new Mesh(new BoxGeometry(.5,1,.6)),new Mesh(new BoxGeometry(.5,1,.6))];
  const pose=[new Matrix4().makeTranslation(2.25,.5,2),new Matrix4().makeTranslation(2.25,.5,-2)];
  const rig={tpl:{solids:{meshes,owner:[-1,-1]}},S:5,L:7,W:7,
    meshMatrix(i:number,out:Matrix4){out.copy(pose[i]);}} as unknown as Rig;
  return {rig,pose};
}

test('a chisel stops on the actual working edge and cannot snap to a distant plate',()=>{
  const {rig,pose}=target();
  const tip=new Vector3(2.01,.31,0), axis=new Vector3(1,0,0);
  assert.equal(toolPlate(rig,tip,axis,.72),-1);
  assert.deepEqual(tip.toArray(),[2.01,.31,0]);
  pose[1].makeTranslation(2.25,.5,0);
  assert.equal(toolPlate(rig,tip,axis,.72),1);
  assert.equal(tip.x,2);
  // The centre clears the drive wheel. Only the wider tooth can bite.
  pose[1].makeTranslation(2.2,.5,.36);
  assert.equal(toolPlate(rig,tip,axis,.28),-1);
  assert.equal(toolPlate(rig,tip,axis,.72),1);
  assert.ok(Math.abs(tip.z-.06)<1e-6);
});

test('a braking Scout can wedge the raised face of its anvil under a walker shoe',()=>{
  const {rig,pose}=target();
  rig.tpl.walks=true;
  const slide=new Matrix4().makeTranslation(1.44,0,0);
  const ram={tpl:{design:{chassis:'scout'},unit:{L:1,root:{name:'foundry'}}},turrets:[
    {recoil:{matrixWorld:slide}},
  ]} as unknown as Rig;
  const tip=new Vector3(.765,.025,0).applyMatrix4(slide),axis=new Vector3(1,0,0);
  pose[0].makeTranslation(2.25,.568,0);
  // The point clears the sole. Only the raked face behind it bites.
  assert.equal(toolPlate(rig,tip,axis,.5),-1);
  const contact=tip.clone();
  assert.equal(toolPlate(rig,contact,axis,.5,ram),0);
  assert.ok(Math.abs(contact.y-.068)<1e-6);
  assert.ok(contact.x>2.09 && contact.x<2.124);
  rig.tpl.walks=false;
  assert.equal(toolPlate(rig,tip,axis,.5,ram),-1);
  rig.tpl.walks=true;
  slide.makeTranslation(1.44,-.025,0);
  tip.y=0;
  assert.equal(toolPlate(rig,tip,axis,.5,ram),-1);
});

function contact(moduleId:string,steel:boolean,energy?:number,splash=false,crop?:'torso'|'all') {
  const {rig,pose}=target();
  rig.tpl.walks=true;
  const hot:number[][]=[],rings:number[][]=[],dust:number[][]=[],lights:number[][]=[];
  let braced=0;
  rig.braceImpact=()=>{braced++;};
  const noop=()=>{};
  const fx=Object.assign(Object.create(Fx3D.prototype),{
    proj:{hdr:1},heat:{at:()=>0},lights:{pulse:(_eye:unknown,...args:number[])=>lights.push(args)},debris:{add:noop},
    lod:1,time:0,lightning:noop,bolts:[],add:{emit:(...a:number[])=>hot.push(a)},
    puff:(...a:number[])=>dust.push(a),dustPuff:noop,rings:{add:(...a:number[])=>rings.push(a)},
  });
  const receiver={posed:true,rig};
  const driver={posed:true,rig:{
    tpl:{design:{chassis:'test'}},turrets:[{},{}],
    muzzleWorld:(_:number,p:Vector3)=>p.set(2.01,.31,0),
    muzzleDir:(_:number,p:Vector3)=>p.set(1,0,0),
  }};
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx,bu:new Map<number,unknown>([[0,driver],[1,receiver]]),time:1,rt:20,
    cam:{k:80},hitBudget:10,unitHeight:()=>3,afterPose:[],
    offscreen:(_x:number,_z:number,_pad:number,height:number)=>crop==='all' || (crop==='torso' && height>1),
    toolOrigin:{unit:0,target:splash?2:1,mount:0,moduleId},
  });
  const raw=energy??MODULE_BY_ID.get(moduleId)!.damage!;
  const hit={t:'hit',moduleId,unit:1,energy:raw,damage:1,x:2,y:0};
  view.handleEvent(hit,new Map());
  assert.equal(hot.length,0);
  // The receiver moves between the damage tick and the pressure stroke.
  if(steel)pose[0].makeTranslation(2.25,.5,0);
  for(const action of view.afterPose)action();
  const marks=view.bu.get(1).damage?.marks??[];
  const width=Math.max(0,...hot.map(a=>a[7]));
  function repeat(tick:number,mount=0,unit=1) {
    const start=hot.length;
    view.afterPose.length=0;
    view.rt=tick;
    view.bu.set(unit,receiver);
    view.toolOrigin={unit:0,target:unit,mount,moduleId};
    view.handleEvent({...hit,unit},new Map());
    for(const action of view.afterPose)action();
    return hot.slice(start);
  }
  return {hot,rings,dust,lights,marks,width,budget:view.hitBudget,braced,repeat};
}

test('Crab drill holds a hot cut only on consecutive bites by that wrist into that target',()=>{
  const hit=contact('drill',true);
  const core=(hot:number[][])=>hot.find(p=>p[12]===0)!;
  const first=core(hit.hot),count=hit.hot.length;
  assert.equal(first[13],RAMPS.flash);
  const next=hit.repeat(23),cut=core(next);
  assert.equal(next.length,count);
  assert.equal(cut[13],RAMPS.molten);
  assert.deepEqual(cut.slice(0,6),first.slice(0,6));
  assert.ok(cut[6]>.15 && cut[6]<.25 && cut[7]<first[7]*.6 && cut[14]<first[14]*.5);
  assert.ok(hit.lights[1][4]>.15 && hit.lights[1][6]<hit.lights[0][6]);
  assert.equal(core(hit.repeat(23,1))[13],RAMPS.flash);
  assert.equal(core(hit.repeat(26))[13],RAMPS.molten);
  assert.equal(core(hit.repeat(29,0,2))[13],RAMPS.flash);
  assert.equal(core(hit.repeat(32,0,2))[13],RAMPS.molten);
  assert.equal(core(hit.repeat(38,0,2))[13],RAMPS.flash);
  const boosted=contact('drill',true,MODULE_BY_ID.get('drill')!.damage!*1.6);
  assert.ok(core(boosted.repeat(23))[7]>cut[7]);
  for(const tool of ['buzzsaw','chainsaw','claw']){
    const strike=contact(tool,true);
    assert.deepEqual(core(strike.repeat(23)),core(strike.hot),tool);
  }
});

test('Crab drill contact stays warm through a six-frame interval and clears between battles',ctx=>{
  const globals=globalThis as {document?:unknown};
  const saved=globals.document;
  const canvas=new Proxy({}, {get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>canvas})};
  const fx=new Fx3D(), wrist={};
  ctx.after(()=>{fx.dispose(); if(saved===undefined)delete globals.document;});
  const {add}=fx.emitters;
  const bite=(t:number)=>{
    fx.grind(2,.31,0,.7,Math.PI/2,0,'drill',wrist,1,t);
    for(let i=0;i<6;i++)fx.update(1/40);
    const {iTex,iCol}=add.mesh.geometry.attributes;
    for(let i=0;i<add.n;i++)if(iTex.getX(i)<1)return iCol.getX(i)*iCol.getW(i);
    return 0;
  };
  assert.equal(bite(1),0);
  assert.ok(bite(1.15)>.1);
  fx.clear();
  assert.equal(bite(1.3),0);
});

test('crush damage throws cold grit across the contact at ground level even with a saw in mid-stroke',()=>{
  const fans:number[][]=[],chips:number[][]=[];
  const fx=Object.assign(Object.create(Fx3D.prototype),{
    lod:1,alpha:{emit:(...a:number[])=>fans.push(a)},debris:{add:(...a:number[])=>chips.push(a)},
    add:{emit:()=>assert.fail('ballistic flash on the attacking tool')},
  });
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx,bu:new Map([[0,{posed:true,rig:{S:1}}]]),time:1,rt:20,
    cam:{k:80},hitBudget:2,unitHeight:()=>2,drawnAt:()=>({x:3,y:5}),
    offscreen:(_x:number,_z:number,_pad:number,height:number)=>height>1,
    impactFor:()=>assert.fail('crush cannot reuse the last airborne impact'),
    toolOrigin:{unit:0,target:1,mount:0,moduleId:'buzzsaw'},
  });
  const actors=new Map([[0,{id:0,x:3,y:5.1,alive:true}]]);
  const crush=(energy:number)=>view.handleEvent({t:'hit',moduleId:'crush',unit:0,
    energy,damage:energy-2.5,shieldHit:false,x:3.6,y:5.1},actors);
  crush(28);
  const light=fans.length;
  crush(70);
  assert.equal(view.hitBudget,0);
  assert.ok(fans.length>light*2 && chips.length===fans.length);
  assert.ok(fans[light][8]>fans[0][8] && fans[light][6]>fans[0][6]);
  assert.ok(fans.every(p=>Math.hypot(p[0]-3.6,p[2]-5)<1e-7 && p[1]<.08 && p[3]<0));
  assert.ok(fans[0][5]*fans[1][5]<0);
  const drawn=fans.length;
  crush(70);
  assert.equal(fans.length,drawn);
});

const tools=['ram','hammer','drill','chainsaw','buzzsaw','claw','shockprod','plasmablade'];
test('Crab chips clear either side of the cut without moving the hot edge or splitting the saw plume',()=>{
  for(const id of ['drill','claw','buzzsaw','chainsaw']){
    const strike=contact(id,true), split=id==='drill'||id==='claw';
    const chips=strike.hot.filter(p=>p[12]===3);
    assert.ok(chips.length>=2,id);
    assert.equal(chips.some(p=>p[5]>0),split,id);
    assert.ok(chips.some(p=>p[5]<0),id);
    assert.equal(strike.lights.length,1,id);
    assert.equal(contact(id,false).lights.length,0,id);
    if(!split)continue;
    for(const [x,y,z,vx,vy] of chips){
      assert.deepEqual([x,y,z],[2,.31,0]);
      assert.ok(vx<0 && vy>0,id);
    }
    const boosted=contact(id,true,MODULE_BY_ID.get(id)!.damage!*1.6);
    assert.ok(boosted.lights[0][3]>strike.lights[0][3],id);
    assert.ok(boosted.lights[0][3]<contact('ram',true).lights[0][3],id);
  }
});

test('only steel contact sheds hot fragments or leaves a local wound',()=>{
  for(const id of tools){
    const miss=contact(id,false), hit=contact(id,true);
    assert.equal(miss.hot.length,0,id);
    assert.equal(miss.marks.length,0,id);
    assert.equal(miss.rings.length,id==='hammer'?1:0,id);
    assert.ok(hit.hot.length>0,id);
    assert.equal(hit.marks.length,1,id);
    assert.equal(hit.marks[0].mesh,0);
    assert.equal(hit.marks[0].point.x,2);
    assert.equal(contact(id,true,undefined,true).hot.length,0,id);
  }
});

test('a visible tool and foot spend one impact even when the torso is outside the lens',()=>{
  for(const id of tools){
    const cropped=contact(id,true,undefined,false,'torso');
    assert.ok(cropped.hot.length>0,id);
    assert.equal(cropped.budget,9,id);
    for(const rejected of [
      contact(id,false,undefined,false,'torso'),
      contact(id,true,undefined,false,'all'),
      contact(id,true,undefined,true,'torso'),
    ]){
      assert.equal(rejected.budget,10,id);
      assert.equal(rejected.hot.length+rejected.dust.length+rejected.rings.length,0,id);
    }
  }
});

test('one heavy blow outshines a cutter and retains its energy when damage is capped',()=>{
  const hammer=contact('hammer',true),ram=contact('ram',true);
  assert.equal(ram.braced,1);
  assert.equal(contact('buzzsaw',true).braced,0);
  assert.ok(hammer.width>ram.width);
  assert.ok(hammer.hot.length>ram.hot.length);
  for(const id of tools.slice(2))assert.ok(ram.width>contact(id,true).width,id);
  assert.ok(contact('hammer',true,130).width<hammer.width);
  assert.ok(contact('ram',true,225).width>ram.width);
  assert.ok(contact('hammer',false).dust.length>0);
});
