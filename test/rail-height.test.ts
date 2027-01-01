import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Battle} from '../src/shared/sim/battle.ts';
import {railWindow} from '../src/shared/sim/rail.ts';
import {stationStops} from '../src/shared/sim/stations.ts';
import {frameErrors} from '../src/shared/frames.ts';
import {installation, rangeRig} from '../scripts/3d/arsenal.ts';

function through(hull:string,gun:string,victim:string,at:number,count:number){
  const shooter=installation(gun,hull);
  const target=rangeRig(victim,victim==='titan'?[null,null,null,'reactive']:
    [null,victim==='warden'?'sensor':'reactive']);
  assert.deepEqual(frameErrors(shooter),[]);
  assert.deepEqual(frameErrors(target),[]);
  const height=stationStops(shooter).rail?.[shooter.mounts.indexOf(gun)];
  assert.ok(height && height>0);
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,shooter,1,[{x:48,y:52}]);
  let gap=0;
  for(let i=0;i<count;i++){
    b.spawnBlock(1,i+2,target,3,[{x:48,y:52-at-gap*i}]);
    gap=b.units[1].stats.fh+.3;
  }
  for(let k=0;k<100&&!b.done;k++){
    b.step();
    const victims=b.events.flatMap(e=>e.t==='hit'&&e.moduleId===gun?[e.unit]:[]);
    if(victims.length)return victims;
  }
  assert.fail(hull+' did not fire');
}

test('a descending shot through a low hull cannot keep damaging tanks below the ground',()=>{
  assert.deepEqual(through('lance','massdriver','colossus',9.75,3),[1]);
  assert.deepEqual(through('warlord','plasma','warden',3.75,2),[1]);
});

test('level rail fire still crosses a whole column and tall targets share a sight line',()=>{
  assert.deepEqual(through('colossus','railgun','colossus',6,5),[1,2,3,4,5]);
  assert.deepEqual(through('lance','massdriver','titan',9.75,3),[1,2,3]);
  assert.deepEqual(through('warlord','plasma','warden',6.75,2),[1,2]);
});

test('a low round under a raised gunship misses even inside its horizontal footprint',()=>{
  const deck=railWindow(.62,8,0,.7,false,1);
  const rotor=railWindow(.62,4,1.8,.63,false);
  assert.ok(rotor.low>deck.high);
  const near=railWindow(.62,.02,0,.7,false,1);
  assert.ok(Number.isFinite(near.low)&&Number.isFinite(near.high)&&near.low<near.high);
});
