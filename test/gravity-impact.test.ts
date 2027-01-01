import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { installation, rangeTarget } from '../scripts/3d/arsenal.ts';
import { BlastExposure } from '../src/client/render3d/combatTiming.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { DispenserWave } from '../src/client/render3d/gravityImpact.ts';

test('a carpet keeps its individual round IDs from release to the damaging bursts',()=>{
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  const def=MODULE_BY_ID.get('clusterbombs')!;
  b.spawnBlock(0,1,installation(def.id),1,[{x:48,y:52}]);
  b.spawnBlock(1,2,rangeTarget(false),1,[{x:48,y:47-def.range!}]);
  const rounds=new Set<number>(), bursts=new Set<number>(), wave=new DispenserWave();
  let shot:number|undefined, hits=0;
  for(let t=0;t<320 && !bursts.size;t++){
    b.step();
    for(const p of b.projectiles)if(p.moduleId===def.id){
      shot??=p.shot;
      if(p.shot===shot)rounds.add(p.id);
    }
    for(const event of b.events){
      if(event.t==='explode' && event.shot===shot){
        assert.ok(rounds.has(event.splashRound!));
        assert.equal(event.round,undefined);
        assert.equal(wave.next(event,def)==='lead',!bursts.size);
        bursts.add(event.splashRound!);
        // Nearby strikes from a second release carry a new pressure front.
        if(bursts.size===1){
          const parallel=new DispenserWave();
          parallel.next(event,def);
          assert.equal(parallel.next({...event,shot:shot!+100},def),'lead');
        }
      }else if(event.t==='hit'){
        assert.ok(bursts.has(event.splashRound!));
        hits++;
      }
    }
  }
  assert.ok(shot!==undefined && hits);
  assert.equal(rounds.size,def.pellets);
  assert.deepEqual(bursts,rounds);
});

function strike(moduleId:string, count=1, boost=1, height=3.8) {
  const def=MODULE_BY_ID.get(moduleId)!;
  const flashes:number[][]=[], rings:unknown[][]=[], shocks:number[]=[], bolts:number[][]=[];
  const wave=new DispenserWave(), noop=()=>{};
  const fx={
    hdr:1, aoeRing:(...args:unknown[])=>rings.push(args), lightning:(...args:number[])=>bolts.push(args),
    emitters:{heat:new BlastExposure(),lodN:Math.round,windX:0,windZ:0,
      lights:{pulse:noop},spill:noop,fire:{emit:noop},alpha:{emit:noop},
      add:{emit:(...p:number[])=>{ if(p[12]===4||p[12]===10)flashes.push(p); }}},
  };
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx,offscreen:()=>false,shake:{add:(_:number,__:number,s:number)=>shocks.push(s)},
    projRec:new Map(),dropPoint:(x:number)=>({x:x+.4,y:height,z:9}),
  });
  for(let i=0;i<count;i++) {
    const e={t:'explode' as const,moduleId,x:4+i*.125,y:8,radius:def.splash!,energy:def.damage!*boost};
    const cue=def.pellets?wave.next(e,def):undefined;
    view.shakeFor(e,cue);
    view.handleEvent(e,new Map(),false,cue);
  }
  return {flashes,rings,shocks,bolts};
}

test('a wide EMP field has a cooler core than a stun bomb and branches from the struck plate',()=>{
  const emp=strike('empbomb'), stun=strike('stunbomb');
  assert.deepEqual(emp.rings,[[4,0,8,2.6,true]]);
  assert.deepEqual(stun.rings,[[4,0,8,2.2,true]]);
  assert.ok(emp.bolts.length>stun.bolts.length && stun.bolts.length);
  for(const p of emp.bolts){
    assert.deepEqual(p.slice(0,3),[4.4,3.8,9]);
    assert.ok(p[4]>3);
  }
  for(const p of strike('empbomb',1,1,.4).bolts){
    assert.ok(p[4]<.1 && Math.hypot(p[3]-4,p[5]-8)<2.6);
  }
  assert.ok(emp.flashes[0][7]<stun.flashes[0][7] && emp.shocks[0]<stun.shocks[0]);
  assert.ok(strike('stunbomb',1,2).flashes[0][7]>stun.flashes[0][7]);
});

test('each dispersed charge strikes once, but the whole wave shares light, markers and one camera kick',()=>{
  for(const id of ['clusterbombs','stuncluster']){
    const {flashes,rings,shocks}=strike(id,12);
    assert.equal(shocks.length,1);
    assert.equal(flashes.length,12);
    assert.equal(rings.length,2);
    assert.ok(rings.every(r=>r[4]===(id==='stuncluster')));
    for(const [i,f] of flashes.entries())assert.deepEqual(f.slice(0,3),[4+i*.125+.4,3.8,9]);
    assert.equal(strike(id,24).shocks.length,2);
  }
});
