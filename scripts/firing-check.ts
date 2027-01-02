// node scripts/firing-check.ts [--roster]
// Sweep range and bearing against one stationary, disabled target. Use
// the real driver, visibility, weapon stops and release logic. A long
// turn or climb is distinct from a driver that never opens a lane.
import {readFileSync} from 'node:fs';
import {Battle} from '../src/shared/sim/battle.ts';
import {TICK_RATE} from '../src/shared/sim/types.ts';
import {STARTER_DESIGNS} from '../src/shared/starters.ts';
import type {Design} from '../src/shared/types.ts';
import {rangeRig} from './3d/arsenal.ts';

const roster=process.argv.includes('--roster');
const starter=(name:string)=>STARTER_DESIGNS.find(d=>d.id==='starter-'+name)!;
const pairs=[
  ['matriarch','buzzsaw'],['hornet','buzzsaw'],['hornet','hornet'],['hornet','warlord'],
  ['hornet','juggernaut'],['hornet','thunderbird'],['hornet','petrel'],['hornet','skyguard'],
  ['mastiff','buzzsaw'],['monitor','buzzsaw'],['medic','buzzsaw'],['juggernaut','buzzsaw'],
];
const lineups=roster
  ? readFileSync(new URL('../docs/wip/roster.txt',import.meta.url),'utf8').trim().split(/\s+/).map(line=>{
      const [id,slots]=line.split(':');
      return {id,design:rangeRig(id,slots.split(',').map(s=>s||null)),foe:id==='interceptor'?'hornet':'buzzsaw'};
    })
  : pairs.map(([id,foe])=>({id,design:starter(id),foe}));

function duel(design:Design,foe:string,distance:number,bearing:number) {
  const b=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,design,1,[{x:48,y:46}]);
  b.spawnBlock(1,2,starter(foe),1,[{x:48+distance,y:46}]);
  const [driver,target]=b['ints'];
  target.stance='holdPos';
  target.u.hp=target.u.maxHp=1e6;
  target.u.para=target.u.maxHp*100;
  for(const m of target.u.mounts)m.cooldown=1e4;
  const u=driver.u;
  u.angle=-bearing*Math.PI/180;
  for(const m of u.mounts)m.angle=u.angle;
  const main=driver.wpns.findIndex(w=>w && !w.heal);
  if(main<0)throw Error('Missing weapon on '+design.chassis);
  const w=driver.wpns[main]!, m=u.mounts[main];
  let previous:boolean|undefined, switches=0, flips=0, lastTurn=0, first=0;
  const observe=4*TICK_RATE;
  while(!b.done && b.tick<20*TICK_RATE && (!first || b.tick<observe)){
    const before=u.angle;
    b.step();
    if(!first && b.events.some(e=>e.t==='fire' && e.unit===u.id))first=b.tick;
    if(b.tick>observe)continue;
    const turn=Math.atan2(Math.sin(u.angle-before),Math.cos(u.angle-before));
    if(Math.abs(turn)>Math.PI/360){
      if(lastTurn*turn<0)flips++;
      lastTurn=turn;
    }
    if(b.tick>=TICK_RATE && m.target>=0 && previous!==undefined && previous!==w.masked)switches++;
    previous=m.target>=0 ? w.masked : undefined;
  }
  return {distance,bearing,switches,flips,first};
}

const totals={cases:0,unstable:0,hunting:0,late:0,silent:0};
for(const {id,design,foe} of lineups){
  const ranges=roster ? [3,7,13] : id==='hornet' ? [.5,1.2,2,3,4,5,6,7,8] : [3,4,5,6,7,7.5,8,9,10];
  const runs=[];
  for(const d of ranges)for(let a=-180;a<180;a+=15)runs.push(duel(design,foe,d,a));
  const row={
    cases:runs.length, unstable:runs.filter(r=>r.switches>=4).length,
    hunting:runs.filter(r=>r.flips>=5).length, late:runs.filter(r=>!r.first || r.first>4*TICK_RATE).length,
    silent:runs.filter(r=>!r.first).length,
  };
  for(const key of Object.keys(totals) as (keyof typeof totals)[])totals[key]+=row[key];
  const worst=runs.find(r=>!r.first) ?? runs.reduce((a,b)=>a.first>=b.first?a:b);
  console.log(JSON.stringify({id,foe,...row,worst}));
}
console.log(JSON.stringify(totals));
