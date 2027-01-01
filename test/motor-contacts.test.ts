import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installation, rangeRig } from '../scripts/3d/arsenal.ts';
import { frameErrors } from '../src/shared/frames.ts';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { Battle } from '../src/shared/sim/battle.ts';

function range(id: string, chassis: string, air: boolean) {
  const b = new Battle({seed:13, sides:[{units:[], designs:[]}, {units:[], designs:[]}]});
  const target = air ? rangeRig('heavyheli', [null,null,'sensor']) : rangeRig('crab', [null,'sensor']);
  assert.deepEqual(frameErrors(target), []);
  const [src] = b.spawnBlock(0,1,installation(id,chassis),3,[{x:48,y:52}]);
  const [unit] = b.spawnBlock(1,2,target,1,[{x:48,y:52-MODULE_BY_ID.get(id)!.range!-5}]);
  assert.ok(b.units[unit].stats.size < 4);
  // Keep the battle live while the trailing missiles pass a destroyed aircraft.
  b.spawnBlock(1,3,rangeRig('warden',['hmg']),1,[{x:5,y:5}]);
  return {b,src,unit};
}

for (const [id,chassis,air] of [['missilebattery','leviathan',true],['rocketL','drone',false]] as const) {
  test(id+' pairs each direct burst on a small hull with its own round, including the lethal hit',()=>{
    const {b,src,unit} = range(id,chassis,air);
    const seen = new Set<number>();
    let misses = 0;
    for (let i=0;i<150 && !b.done;i++) {
      b.step();
      const hits = b.events.filter(e=>e.t==='hit').filter(e=>e.moduleId===id && e.unit===unit);
      const bursts = b.events.filter(e=>e.t==='explode').filter(e=>e.moduleId===id);
      for (const hit of hits) {
        assert.ok(!hit.shieldHit && hit.round);
        assert.equal(hit.round.src,src);
        assert.ok(!seen.has(hit.round.id));
        seen.add(hit.round.id);
        const burst = bursts.find(e=>e.round===hit.round?.id);
        assert.equal(burst?.unit,unit);
        assert.equal(!!burst?.air,air);
      }
      for (const burst of bursts) {
        if (burst.round===undefined) {
          assert.equal(burst.unit,undefined);
          misses++;
        } else assert.ok(hits.some(e=>e.round?.id===burst.round));
      }
    }
    assert.ok(seen.size>=2);
    if (air) assert.ok(!b.units[unit].alive && misses>0);
  });
}

for (const [id,chassis,air] of [['aamissile','interceptor',true],['hmg','scout',false]] as const) {
  test(id+' only carries a direct trajectory on light armor when the renderer tracks the motor',()=>{
    const {b,src,unit} = range(id,chassis,air);
    for (let i=0;i<140 && !b.done;i++) {
      b.step();
      const hit = b.events.find(e=>e.t==='hit' && e.moduleId===id && e.unit===unit);
      if (hit?.t!=='hit') continue;
      assert.equal(hit.shieldHit,false);
      assert.equal(hit.round?.src,id==='aamissile' ? src : undefined);
      return;
    }
    assert.fail('No direct hit');
  });
}
