import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { BlastExposure } from '../src/client/render3d/combatTiming.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';

function burst(id:string, air:boolean, boost:number, angle:number, contact:'side'|'roof'|'miss'|'shield') {
  const def=MODULE_BY_ID.get(id)!;
  const hit={x:4,y:air?5:.21,z:9,unit:1,nx:.6*Math.cos(angle),nz:.6*Math.sin(angle),top:contact==='roof'};
  const sparks:number[][]=[], chips:number[][]=[], brands:number[][]=[], rings:number[][]=[];
  const emitters={
    add:{emit:(...p:number[])=>{if(p[12]===3)sparks.push(p);}},
    debris:{add:(...p:number[])=>chips.push(p)}, lights:{pulse:()=>{}},
    heat:new BlastExposure(),windX:0,windZ:0,fire:{emit:()=>{}},alpha:{emit:()=>{}},lodN:Math.round,
  };
  const blasts:Parameters<Fx3D['explosion']>[]=[], scorches:number[][]=[];
  const fx=Object.assign(Object.create(Fx3D.prototype),{
    ...emitters,emitters,biome:'basin',brands,proj:{hdr:1},trauma:0,pools:{add:()=>{}},rings:{add:()=>{}},wake:{add:()=>{}},
    spill:()=>{},puff:()=>{},tongue:()=>{},addScorch:(...p:number[])=>scorches.push(p),aoeRing:(...p:number[])=>rings.push(p),
    explosion(...p:Parameters<Fx3D['explosion']>){blasts.push(p); Fx3D.prototype.explosion.call(this,...p);},
  });
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx,offscreen:()=>false,directImpact:()=>hit,airBurstAt:()=>hit,
  });
  const direct=contact==='miss' ? {} : {unit:1,round:3,shieldHit:contact==='shield'};
  view.handleEvent({t:'explode',x:5,y:10,radius:def.splash,energy:def.damage!*boost,moduleId:id,air,...direct},new Map());
  assert.equal(blasts.length,1);
  assert.equal(scorches.length,!air && contact==='miss' ? 1 : 0,id+' '+contact);
  assert.deepEqual(rings,air ? [] : [[5,0,10,def.splash]]);
  assert.ok(sparks.length && brands.length);
  assert.equal(chips.length===0,air || contact==='shield',id+' '+contact+' debris');
  return {blast:blasts[0],hit,pieces:[...sparks,...chips,...brands]};
}

test('a direct rocket or missile vents sparks, fragments and embers away from the actual entry face',()=>{
  for (const id of ['rocketL','rockets','mlrs','incendiary','cruise','guidedrocket','sam','swarm']) {
    const air=id==='sam' || id==='swarm';
    for (const face of ['roof','side'] as const) for (const angle of [0,.8,2.7,4.1,5.8]) {
      const {pieces,hit,blast}=burst(id,air,1,angle,face);
      assert.equal(blast[0],hit.x);
      assert.equal(blast[1],hit.z);
      for (const [,y,,vx,vy,vz] of pieces) {
        assert.ok(Math.abs(y-hit.y)<.06);
        assert.ok(hit.top ? vy>0 : vx*hit.nx+vz*hit.nz<0,id+' ejecta entering '+face);
      }
      const hot=burst(id,air,1.6,angle,face);
      assert.ok(Math.abs(hot.blast[2]/blast[2]-Math.cbrt(1.6))<1e-6);
    }
  }
});

test('a free burst cannot borrow a nearby face, including on an aircraft',()=>{
  for(const id of ['rocketL','mlrs','cruise','guidedrocket','sam']){
    const {blast}=burst(id,id==='sam',1,0,'miss');
    assert.equal(blast[9],undefined);
    assert.deepEqual(blast.slice(0,2),[5,10]);
  }
});

test('intercepted motors vent away from the shield without throwing armor or pavement',()=>{
  for(const id of ['rocketL','mlrs','cruise','guidedrocket','sam'])for(const angle of [0,1.2,3.6,5.6]){
    const {blast,hit,pieces}=burst(id,id==='sam',1,angle,'shield');
    assert.deepEqual(blast.slice(0,2),[hit.x,hit.z]);
    assert.equal(blast[9]?.shield,true);
    for(const [,y,,vx,,vz] of pieces){
      assert.ok(Math.abs(y-hit.y)<.06);
      assert.ok(vx*hit.nx+vz*hit.nz<0,id+' ejecta entering shield');
    }
  }
});
