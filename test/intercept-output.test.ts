import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Battle } from '../src/shared/sim/battle.ts';
import { frameErrors } from '../src/shared/frames.ts';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { installation, rangeRig, rangeTarget } from '../scripts/3d/arsenal.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { ordnanceScale } from '../src/client/render3d/ordnance.ts';
import type { Fx3D } from '../src/client/render3d/fx3d.ts';

function range(id:string, level:number, defense:boolean, he=false) {
  const air=id==='aamissile';
  const fit=defense ? installation(id) :
    rangeRig(air?'strikejet':'strider',[id,null,he?'herounds':null]);
  const target=!defense ? rangeTarget(air) : air ?
    rangeRig('heavyheli',[null,null,'pointdef']) : rangeRig('titan',[null,null,null,'pointdef']);
  assert.deepEqual(frameErrors(fit),[]);
  assert.deepEqual(frameErrors(target),[]);
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,fit,level,[{x:48,y:52}]);
  b.spawnBlock(1,2,target,3,[{x:48,y:47-MODULE_BY_ID.get(id)!.range!}]);
  return b;
}

function intercept(id:string,level:number){
  const b=range(id,level,true);
  while(!b.done && b.tick<300){
    const rounds=b.projectiles.slice();
    b.step();
    const beam=b.events.find(e=>e.t==='beam'&&e.moduleId==='pointdef');
    if(beam?.t!=='beam')continue;
    const pop=b.events.find(e=>e.t==='explode'&&e.moduleId==='pointdef');
    assert.ok(pop?.t==='explode' && pop.intercept);
    assert.deepEqual(beam.intercept,pop.intercept);
    assert.equal(beam.unit,1);
    const p=pop.intercept;
    assert.equal(p.moduleId,id);
    assert.ok(!b.projectiles.some(q=>q.id===p.id));
    if(p.launch){
      assert.equal(p.launch.src,0);
      const release=b.events.find(e=>e.t==='fire'&&e.moduleId===id);
      assert.ok(release?.t==='fire');
      assert.equal(p.energy,release.energy);
    }else{
      const q=rounds.find(q=>q.id===p.id);
      assert.ok(q);
      assert.deepEqual([p.energy,p.height,beam.x2,beam.y2],[q.dmg,q.z,q.x,q.y]);
    }
    return {beam,pop,p};
  }
  assert.fail('No interception for '+id);
}

test('an interceptor flashes at the last visible body, independently of payload size and air tracking',()=>{
  const radii=new Map<string,number>();
  for(const id of ['tactnuke','mortar','aamissile','heavybomb'])for(const level of [1,3]){
    const {beam,pop,p}=intercept(id,level);
    const motor=id==='tactnuke'||id==='aamissile';
    assert.equal(p.airTarget,id==='aamissile'?1:undefined);
    assert.equal(!!p.launch,id==='heavybomb');
    const shots:Parameters<Fx3D['beam']>[]=[], sparks:Parameters<Fx3D['pop']>[]=[];
    const fx={beam:(...a:Parameters<Fx3D['beam']>)=>shots.push(a),pop:(...a:Parameters<Fx3D['pop']>)=>sparks.push(a)};
    const rec={px:12,lastH:7,py:36,dx:.8,dy:-.6,dz:0,motor:motor?{length:2,visible:1}:undefined,
      st:{s:ordnanceScale(MODULE_BY_ID.get(id)).size}};
    const mount={muzzleWorld:(_:number,out:Vector3)=>out.set(4,8,2),muzzleCount:()=>1};
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      fx,afterPose:[],bu:new Map(),spanOutside:()=>false,offscreen:()=>false,
      posedRig:(i:number)=>i===0?mount:undefined,
      projRec:p.launch?new Map():new Map([[p.id,rec]]),
    });
    view.handleEvent(beam,new Map());
    view.handleEvent(pop,new Map());
    for(const emit of view.afterPose)emit();
    const center=p.launch ? [4,8,2] : motor ? [11.2,7.6,36] : [12,7,36];
    assert.equal(shots.length,1);
    assert.deepEqual(shots[0].slice(3,6),center);
    assert.equal(sparks.length,1);
    const [x,y,z,r,,scorch]=sparks[0];
    assert.deepEqual([x,y+.1,z],center);
    assert.equal(scorch,false);
    assert.ok(r>(radii.get(id)??0) && r<.45);
    radii.set(id,r);
  }
  assert.ok(radii.get('tactnuke')!>radii.get('mortar')!);
});

test('an intercepted follow-up rocket breaks at its own rack cell even without another trigger',()=>{
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  const target=rangeRig('strider',[null,null,'pointdef']);
  assert.deepEqual(frameErrors(target),[]);
  b.spawnBlock(0,1,installation('rocketL'),1,[{x:48,y:52}]);
  b.spawnBlock(1,2,target,3,[{x:46,y:48},{x:50,y:48}]);
  const contacts:number[]=[];
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    projRec:new Map(),shotBarrels:new Map(),offscreen:()=>false,
    posedRig:()=>({muzzleWorld:(_:number,out:Vector3,tube:number)=>out.set(tube,1,0)}),
    fx:{pop:(x:number)=>contacts.push(x)},
  });
  while(!b.done && b.tick<80 && contacts.length<2){
    b.step();
    for(const event of b.events)if(event.t==='explode' && event.intercept)view.handleEvent(event,new Map());
  }
  assert.deepEqual(contacts,[0,1]);
});

test('HE filler on a direct missile produces one correctly seated burst, stock retains its shaped jet',()=>{
  for(const id of ['atgm','aamissile'])for(const he of [false,true]){
    const b=range(id,3,false,he);
    while(!b.done && b.tick<140 && !b.events.some(e=>e.t==='hit'&&e.moduleId===id))b.step();
    const hit=b.events.find(e=>e.t==='hit'&&e.moduleId===id);
    assert.ok(hit?.t==='hit'&&hit.round);
    assert.equal(hit.round.splash,he?.4:undefined);
    const blasts:Parameters<Fx3D['explosion']>[]=[], jets:Parameters<Fx3D['warheadHit']>[]=[], rings:number[][]=[];
    const fx={explosion:(...a:Parameters<Fx3D['explosion']>)=>blasts.push(a),
      warheadHit:(...a:Parameters<Fx3D['warheadHit']>)=>jets.push(a),aoeRing:(...a:number[])=>rings.push(a)};
    const point={x:17,z:30,y:2,unit:hit.unit,nx:1,nz:0,top:false};
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      fx,bu:new Map(),curP:new Map(),projRec:new Map(),hitBudget:20,offscreen:()=>false,directImpact:()=>point,
    });
    const units=new Map(b.units.map(u=>[u.id,u]));
    for(const e of b.events)if(e.t==='explode'||e.t==='hit')view.handleEvent(e,units);
    assert.equal(blasts.length,Number(he));
    assert.equal(jets.length,Number(!he));
    assert.equal(rings.length,Number(he&&id==='atgm'));
    if(he){
      assert.deepEqual(blasts[0].slice(0,2),[point.x,point.z]);
      assert.equal(blasts[0][9],point);
    }else assert.equal(jets[0][6],'heat');
  }
});
