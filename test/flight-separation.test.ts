import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Battle } from '../src/shared/sim/battle.ts';
import { flyHeight } from '../src/shared/sim/flightBank.ts';
import { Overflight, type FlightUnit } from '../src/shared/sim/overflight.ts';
import { DT } from '../src/shared/sim/types.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { computeStats } from '../src/shared/stats.ts';

const design=(name:string)=>STARTER_DESIGNS.find(d=>d.id==='starter-'+name)!;
function vessel(name:string,x:number):FlightUnit {
  const d=design(name), stats=computeStats(d);
  return {x,y:48,side:0,design:d,stats,alive:true,flying:stats.flying};
}
const height=(u:FlightUnit)=>flyHeight(u.stats.size,u.design.mobility==='jet')+.4+(u.flightLift??0);
const battle=()=>new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});

test('opposing banked Strikejets separate before crossing even in empty air, then regain cruise',()=>{
  const path=new Overflight(), a=vessel('strafer',34), b=vessel('strafer',62);
  path.add(a); path.add(b); path.update(0);
  let last=height(b);
  for(let i=1;i<=80;i++){
    a.x=34+i*.35; b.x=62-i*.35;
    path.update();
    const now=height(b);
    assert.ok(now-last<.4 && last-now<=5*DT+1e-8);
    if(Math.abs(a.x-b.x)<2.85)assert.ok(now-height(a)>1.6,'low wing and carried rocket clear the tail');
    assert.equal(a.flightLift??0,0);
    last=now;
  }
  assert.equal(b.flightLift,0);
});

test('a drone climbing over armor stays below a passing jet and bomber in preview and at spawn',()=>{
  const path=new Overflight(), sim=battle();
  const [bomber,jet,drone,armor]=[vessel('thunderbird',48),vessel('strafer',48),vessel('hornet',48.38),vessel('warlord',48)];
  const ghost=vessel('strafer',48); ghost.alive=false;
  path.add(ghost);
  const units=[bomber,jet,drone,armor];
  for(const [i,u] of units.entries()){
    path.add(u);
    sim.spawnBlock(0,i+1,u.design,1,[u]);
  }
  path.update(0);
  assert.deepEqual(units.map(u=>u.flightLift),sim.units.map(u=>u.flightLift));
  assert.ok(height(drone)>13);
  assert.ok(height(jet)-height(drone)>.9);
  assert.ok(height(bomber)-height(jet)>2.5);
  const hold=height(bomber);
  for(let i=0;i<100;i++)path.update();
  assert.equal(height(bomber),hold);
  jet.alive=drone.alive=armor.alive=false;
  let last=hold;
  for(let i=0;i<90;i++){
    path.update();
    const now=height(bomber);
    assert.ok(now<=last && last-now<=5*DT+1e-8);
    last=now;
  }
  assert.equal(bomber.flightLift,0);
});

test('a long file of Hornets clears adjoining landing gear without an endless staircase',()=>{
  const path=new Overflight();
  path.add({...vessel('hornet',8),side:1});
  path.add({...vessel('hornet',22),alive:false});
  const line=Array.from({length:50},(_,i)=>vessel('hornet',22+i*.65));
  for(const u of line)path.add(u);
  path.update(0);
  const levels=line.map(height);
  assert.equal(line[0].flightLift??0,0,'opponent and placement ghost do not change the leading file');
  for(let i=1;i<levels.length;i++)assert.ok(Math.abs(levels[i]-levels[i-1])>.6);
  for(let i=0;i<100;i++)path.update();
  assert.deepEqual(line.map(height),levels);
  assert.ok(Math.max(...levels)<height(line[0])+1);
});

test('a mixed pass still delivers armed drones, guided rockets and both gravity bays onto a Titan',()=>{
  const sim=battle();
  for(const [i,id] of ['thunderbird','strafer','hornet'].entries())
    sim.spawnBlock(0,i+1,design(id),1,[{x:48,y:62+i*3}]);
  sim.spawnBlock(1,1,{...design('warlord'),mounts:[null,null,null,null,'reactive']},3,[{x:48,y:29}],60);
  const pending=new Set(['twinmg','guidedrocket','bombs','heavybomb']);
  for(let i=0;i<300 && pending.size && !sim.done;i++){
    sim.step();
    for(const e of sim.events)if(e.t==='hit' && e.unit===3)pending.delete(e.moduleId);
  }
  assert.deepEqual([...pending],[]);
});
