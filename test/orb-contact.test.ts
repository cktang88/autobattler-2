import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';
import { MODULE_BY_ID } from '../src/shared/parts.ts';

// A direct orb emits explode before hit. The two events share a plate.
function impact(moduleId:string,boost=1,miss=false) {
  const def=MODULE_BY_ID.get(moduleId)!;
  const plate={mesh:2,point:new Vector3(2,4,6)};
  const at={x:2,y:4,z:6,nx:1,nz:0,plate};
  const rig={S:5,L:6,W:5,meshMatrix:(_:number,m:Matrix4)=>m.identity()};
  const victim={posed:true,rig};
  const pulses:string[]=[], radii:number[]=[], rings:number[]=[], charges:number[]=[];
  function pulse(kind:string,x:number,y:number,z:number,charge:number){
    assert.deepEqual([x,y,z],plate.point.toArray());
    pulses.push(kind);charges.push(charge);
  }
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    time:1,rt:20,cam:{k:100},bu:new Map([[1,victim]]),projRec:new Map(),hitBudget:4,
    unitHeight:()=>4,offscreen:()=>false,directImpact:()=>at,impactFor:()=>null,
    fx:{
      warheadHit:Fx3D.prototype.warheadHit,heat:{at:()=>0,add(){}},
      spill(){},add:{emit(){}},lodN:()=>0,arcs(){},
      plasmaHit:pulse.bind(null,'plasma'),empHit:pulse.bind(null,'emp'),
      explosion:(_x:number,_z:number,r:number)=>radii.push(r),
      aoeRing:(_x:number,_y:number,_z:number,r:number)=>rings.push(r),
    },
  });
  const units=new Map([[1,{id:1,x:2,y:6,alive:true}]]);
  const contact={x:2,y:6,unit:1,moduleId,energy:def.damage!*boost};
  view.handleEvent({...contact,t:'explode',round:miss?undefined:7,radius:def.splash},units);
  assert.deepEqual(rings,[def.splash]);
  assert.equal(radii.length,1);
  if(miss){
    assert.deepEqual(pulses,[]);
    return {radius:radii[0],charge:0};
  }
  view.handleEvent({...contact,t:'hit',round:{id:7,src:0,angle:0},damage:5,shieldHit:false},units);
  assert.deepEqual(pulses,[moduleId==='empcannon'?'emp':'plasma']);
  assert.equal(view.hitBudget,4);
  assert.equal(view.bu.get(1).impact.socket.mesh,plate.mesh);
  assert.equal(view.bu.get(1).damage?.marks.length??0,moduleId==='plasmaorb'?1:0);
  return {radius:radii[0],charge:charges[0]};
}

for(const id of ['plasmaorb','empcannon'])test(id+' discharges once and preserves the impact and splash radius',()=>{
  const base=impact(id), upgraded=impact(id,1.6);
  assert.ok(base.charge>0 && upgraded.charge>base.charge);
  assert.ok(base.radius>0 && upgraded.radius>base.radius);
  const free=impact(id,1,true), boosted=impact(id,1.6,true);
  assert.ok(free.radius>base.radius);
  assert.ok(Math.abs(upgraded.radius/base.radius-boosted.radius/free.radius)<1e-8);
});
