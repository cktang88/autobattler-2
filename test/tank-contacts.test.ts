import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';

// The explosion arrives before the contact event. Only one owns the
// incandescent phase, even when the armor is too far away to raycast.
function strike(moduleId:string,kind:'armor'|'shield'|'miss'|'distant'='armor',boost=1) {
  const def=MODULE_BY_ID.get(moduleId)!;
  const plate={mesh:2,point:new Vector3(2,1,6)};
  const at={...plate.point,unit:1,nx:.6,nz:.8,plate};
  const pose=new Matrix4();
  const rig={S:moduleId==='cannon75'?2:3,L:3,W:2,height:1.1,midY:.55,flying:false,
    root:{position:new Vector3(2,0,6)},meshMatrix:(_:number,m:Matrix4)=>m.copy(pose)};
  const chips:number[][]=[], bursts:number[]=[], pulses:number[][]=[], rings:number[][]=[];
  const noop=()=>{};
  let pops=0,waves=0,shields=0;
  const miss=kind==='miss', shieldHit=kind==='shield';
  const fx={
    hdr:1,emitters:{lodN:Math.ceil,heat:{at:()=>0},later:noop,alpha:{emit:noop},
      add:{emit:(...args:number[])=>chips.push(args)}},
    piercePlate:(...args:number[])=>pulses.push(args),
    aoeRing:(...args:number[])=>rings.push(args),
    warheadHit:()=>assert.fail('duplicate warhead'),apHit:()=>assert.fail('duplicate jet'),
    explosion:(_x:number,_z:number,r:number)=>bursts.push(r),
    pop:()=>pops++,shieldHit:(_x:number,_y:number,_z:number,_blast:number,normal:Vector3)=>{
      assert.ok(Math.abs(normal.length()-1)<1e-6 && normal.y>0);
      shields++;
    },shockwave:()=>waves++,dirtGeyser:noop,dustPuff:noop,
  };
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx,cam:{k:100},time:1,rt:20,hitBudget:60,bu:new Map([[1,{rig,posed:true}]]),
    projRec:new Map([[7,{dy:-.6}]]),curP:new Map(),offscreen:()=>false,unitHeight:()=>1,
    impactFor:()=>null,directImpact:()=>kind==='distant' ? null : at,shieldWave:noop,
    drawnAt:()=>({x:2,y:6}),shotFrom:new Map(),
  });
  const units=new Map([[1,{id:1,x:2,y:6,alive:true,flying:false,angle:0,stats:{isStatic:false}}]]);
  const event={x:2.25,y:6,moduleId,energy:def.damage!*boost,shieldHit};
  view.handleEvent({...event,t:'explode',radius:def.splash,...(miss?{}:{round:7,unit:1})},units);
  assert.deepEqual(rings,[[event.x,0,event.y,def.splash]]);
  if(!miss){
    view.handleEvent({...event,t:'hit',unit:1,round:{id:7,src:0,angle:0},damage:5},units);
    assert.equal(view.lastFlights?.length,1);
  }
  const marks=view.bu.get(1).damage;
  if(kind==='armor'&&moduleId!=='twin120'){
    pose.makeTranslation(.4,0,0);
    const moved=marks.pose(rig,1.2);
    assert.equal(moved.length,1);
    assert.equal(moved[0].mesh,plate.mesh);
    assert.equal(moved[0].point.x,2.4);
    assert.ok(moved[0].heat<1);
  }else assert.equal(marks,undefined);
  return {chips,bursts,pulses,pops,waves,shields};
}

test('solid shot has one armor contact, a separate miss and no jet through a shield',()=>{
  for(const id of ['cannon75','cannon']){
    const hit=strike(id);
    assert.equal(hit.pulses.length,1);
    assert.deepEqual(hit.pulses[0].slice(0,6),[2,1,6,.6,.8,-.6]);
    assert.equal(hit.bursts.length+hit.pops,0);
    const shield=strike(id,'shield'),miss=strike(id,'miss');
    assert.equal(shield.shields,1);
    assert.equal(miss.pops,1);
    assert.equal(miss.pulses.length+shield.pulses.length+shield.pops,0);
    assert.equal(strike(id,'distant').pulses.length,1);
  }
});

test('120 mm HE and 240 mm siege shells vent once, with pressure or metal spray respectively',()=>{
  for(const id of ['twin120','siege240']){
    const hit=strike(id),shield=strike(id,'shield');
    assert.equal(hit.bursts.length,1);
    assert.equal(hit.waves,id==='twin120'?1:0);
    assert.equal(hit.chips.length>0,id==='siege240');
    assert.equal(hit.pulses.length+hit.pops,0);
    assert.equal(shield.chips.length,0);
    assert.ok(strike(id,'armor',1.5).bursts[0]>hit.bursts[0]);
  }
});

test('larger penetrators cut a hotter core and all fragments eject back out of steep plates',()=>{
  const sizes:number[]=[];
  for(const [id,boost] of [['cannon75',1],['cannon',1],['cannon',1.6]] as const){
    const args=strike(id,'armor',boost).pulses[0];
    const points:number[][]=[],noop=()=>{};
    const fx=Object.assign(Object.create(Fx3D.prototype),{
      proj:{hdr:1,lod:1},lodN:Math.ceil,heat:{at:()=>0,add:noop},spill:noop,alpha:{emit:noop},
      add:{emit:(...args:number[])=>points.push(args)},debris:{add:noop},
    });
    fx.piercePlate(...args);
    const cores=points.filter(p=>p[12]===10),chips=points.filter(p=>p[12]===3);
    assert.equal(cores.length,1);
    assert.ok(cores[0][6]<.08);
    sizes.push(cores[0][7]);
    assert.ok(chips.length>4);
    for(const p of chips)assert.ok(p[3]*.48-p[4]*.6+p[5]*.64<0);
  }
  assert.ok(sizes[0]<sizes[1]&&sizes[1]<sizes[2]);
});
