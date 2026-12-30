import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Battle } from '../src/shared/sim/battle.ts';
import { TICK_RATE } from '../src/shared/sim/types.ts';

for(const [chassis,mobility,id] of [
  ['juggernaut','treads','plasmaorb'],
  ['dreadnought','gravlift','siegeplasma'],
])test(id+' reaches a moving hull promptly at close range and at the edge of its envelope',()=>{
  for(const distance of [7,14]){
    const sim=new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    const gun={id:'a',name:'a',chassis,mobility,mounts:[id,null,null,null]};
    const target={id:'b',name:'b',chassis:'warden',mobility:'treads',mounts:[null,null,null]};
    sim.spawnBlock(0,1,gun,1,[{x:48,y:66}]);
    sim.spawnBlock(1,2,target,1,[{x:48,y:66-distance}]);
    let start=-1,hit=-1,flight=false,pool=false;
    while(sim.tick<4*TICK_RATE&&!sim.done&&hit<0){
      sim.step();
      for(const e of sim.events){
        if(e.t==='fire'&&e.moduleId===id&&start<0) start=sim.tick;
        if(e.t==='hit'&&e.moduleId===id) hit=sim.tick;
        if(e.t==='fireField'&&e.moduleId===id) pool=true;
      }
      if(sim.projectiles.some(p=>p.moduleId===id&&p.kind==='orb'))flight=true;
    }
    assert.ok(start>=0&&hit>=start,'the first round must reach the target');
    assert.ok((hit-start)/TICK_RATE <= (distance===7?.2:.4),'time from release to contact');
    assert.ok(flight,'a visible projectile crosses the gap');
    assert.equal(pool,id==='siegeplasma');
  }
});
