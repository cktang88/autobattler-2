import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Battle} from '../src/shared/sim/battle.ts';
import {DT} from '../src/shared/sim/types.ts';
import {CHASSIS_BY_ID} from '../src/shared/parts.ts';
import {frameDrive} from '../src/shared/frames.ts';
import type {Design} from '../src/shared/types.ts';

function kit(id:string, weapon?:string, paired=false):Design {
  const mounts=CHASSIS_BY_ID.get(id)!.mounts.map((_,i,a)=>weapon ?
    i===0 || (paired && i===1) ? weapon : null : i===a.length-1 ? 'sensor' : null);
  return {id,name:id,chassis:id,mobility:frameDrive(id),mounts};
}

test('fighters bank clear of a capital bow, keep flying and attack on the pass',()=>{
  for(const jet of ['interceptor','strikejet'])for(const cap of ['carrier','dreadnought']){
    for(const weapon of ['aamissile','ac20'])for(const side of [0,1] as const){
      const b=new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
      const sign=side===0?1:-1;
      b.spawnBlock(side,1,kit(jet,weapon,!!side && weapon==='aamissile'),1,[{x:48,y:36+sign*12.5}]);
      b.spawnBlock(side===0?1:0,2,kit(cap),3,[{x:48+2*sign,y:36-sign*12.5}],90);
      const [plane,ship]=b.units;
      const label=[jet,weapon,cap,side].join('/');
      // The rendered bow reaches past the hit capsule. Include the
      // fighter's nose when testing the closest crossing.
      const clearance=(cap==='dreadnought'?4.10:3.18)+(jet==='interceptor'?.77:1.33);
      let shots=0,near=Infinity,step=Infinity;
      for(let k=0;k<300 && !b.done;k++){
        const {x,y}=plane;
        b.step();
        near=Math.min(near,Math.hypot(plane.x-ship.x,plane.y-ship.y));
        step=Math.min(step,Math.hypot(plane.x-x,plane.y-y));
        for(const e of b.events)if(e.t==='fire' && e.unit===plane.id)shots++;
      }
      assert.ok(near>clearance,label+' passed through the deck at '+near);
      assert.ok(step>plane.stats.speed*DT*.25,label+' stalled against the bow');
      assert.ok(shots>=2,label+' lost the attack');
    }
  }
});

test('a flight goes around staggered hulls without releasing from inside a neighbor',()=>{
  const b=new Battle({seed:2,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,kit('interceptor','aamissile'),1,[44,48,52].map(x=>({x,y:56})));
  b.spawnBlock(1,2,kit('dreadnought'),1,[38,47,56].map(x=>({x,y:19})));
  const ships=b.units.slice(3),fired=new Set<number>();
  for(let k=0;k<420 && !b.done;k++){
    const before=b.units.slice(0,3).map(j=>Math.min(...ships.map(s=>Math.hypot(j.x-s.x,j.y-s.y))));
    b.step();
    for(const e of b.events)if(e.t==='fire' && e.unit<3){
      assert.ok(before[e.unit]>4.87,'a crossing keel masks the launch');
      fired.add(e.unit);
    }
  }
  assert.equal(fired.size,3);
});

test('a fighter breaks away from rotorcraft while reloading and leaves room for the ejected missiles',()=>{
  for(const side of [0,1] as const)for(const jet of ['interceptor','strikejet']){
    const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    const sign=side ? -1 : 1;
    b.spawnBlock(side,1,kit(jet,'aamissile',!!side),1,[{x:48,y:43+sign*9}]);
    b.spawnBlock(side ? 0 : 1,2,kit('heavyheli'),1,[{x:48,y:43-sign*9}]);
    const [plane,heli]=b.units;
    let first=0,shots=0,hits=0;
    for(let k=0;k<300 && !b.done;k++){
      b.step();
      const distance=Math.hypot(plane.x-heli.x,plane.y-heli.y);
      assert.ok(distance>2.4,jet+' stacked with helicopter at '+distance);
      for(const e of b.events){
        if(e.t==='fire' && e.unit===plane.id){
          first ||= b.tick;
          shots++;
          assert.ok(distance>2.7,jet+' released against rotor blades');
        }else if(e.t==='hit' && e.unit===heli.id){
          assert.ok(first && b.tick-first>=3,jet+' hit without flight');
          hits++;
        }
      }
    }
    assert.ok(shots>=2 && hits>=2,jet+' lost its second rail on the break');
  }
});

test('a paired interceptor can turn out of parallel flight with a Superfortress',()=>{
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(1,1,kit('interceptor','aamissile',true),1,[{x:48,y:28.5}]);
  b.spawnBlock(0,2,kit('superfortress'),1,[{x:46,y:43.5}]);
  const [plane,bomber]=b.units;
  for(let k=0;k<200;k++){
    b.step();
    if(b.events.some(e=>e.t==='fire'&&e.unit===plane.id)){
      assert.ok(Math.hypot(plane.x-bomber.x,plane.y-bomber.y)>4);
      return;
    }
  }
  assert.fail('fighter remained inside the wingspan');
});
