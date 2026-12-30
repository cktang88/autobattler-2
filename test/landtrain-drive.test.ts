import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import { CHASSIS_BY_ID } from '../src/shared/parts.ts';
import { frameDrive } from '../src/shared/frames.ts';

test('a broadside Landtrain backs away without masking its own ripple',()=>{
  const train={id:'train',name:'Train',chassis:'centipede',mobility:'treads',mounts:['mlrs','mlrs',null,null]};
  const mounts=CHASSIS_BY_ID.get('goliath')!.mounts.map((_,i,a)=>i===a.length-1?'sensor':null);
  const foe={id:'foe',name:'Goliath',chassis:'goliath',mobility:frameDrive('goliath'),mounts};
  for(const side of [0,1] as const)for(const x of [36,60]){
    const b=new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    b.spawnBlock(side,1,train,1,[{x:48,y:46}]);
    b.spawnBlock(side?0:1,2,foe,3,[{x,y:46}],90);
    const missiles=new Set<number>();
    while(!b.done&&b.tick<210){
      b.step();
      for(const p of b.projectiles)if(p.src===0)missiles.add(p.id);
    }
    assert.equal(missiles.size,24);
    assert.ok(Math.abs(b.units[0].x-x)>13,'drive stalled fighting the firing stop');
  }
});
