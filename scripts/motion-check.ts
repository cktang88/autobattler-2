// node scripts/motion-check.ts [seed ...]
// Whole-match counts. Keep both the time window and the live exposure
// in the report so killing a formation faster cannot hide more jitter.
import { Battle } from '../src/shared/sim/battle.ts';
import { TICK_RATE } from '../src/shared/sim/types.ts';
import type { TargetPriority } from '../src/shared/types.ts';
import { army, stress } from './3d/battle-armies.ts';

const cases: Record<string,[string,string]> = {
  main:[stress,stress],
  rifles:['tankbuster*5,bulwark*5,skyguard*3,medic*2,hunter*4,thunderhead*2','riot*5,torchbug*6,buzzsaw*6,breacher*4,medic*2'],
  swarm:['riot*4,skywall*2,barrage*3,medic*3,torchbug*3,rotary*2','ripper*3,buzzsaw*6,breacher*2,torchbug*6,hornet*3'],
  brawl:['dynamo*3,mastiff*3,matriarch,monitor*2,juggernaut,warlord','buzzsaw*4,lancer*3,ripper*3,bulwark*4,tankbuster*3,skyguard*2'],
  air:['nightfall*2,hornet*3,thunderbird,valkyrie*2,viper*3,petrel*3','skyguard*5,skywall*2,bulwark*4,hornet*4,stormcaller*2,firestorm*2'],
  guns:['thunderhead*4,behemoth*2,firestorm*4,hunter*3,skyguard*4','skyguard*3,riot*4,torchbug*4,bulwark*3,medic*2,buzzsaw*4'],
  tactics:['darts*3,tankbuster*4,rotary*2,thunderhead*2,ironclad*2,monitor*2,medic*2','buzzsaw*3,riot*4,medic*2,barrage*3,specter*2,breacher*3'],
};

const priorities: TargetPriority[]=['highestHp','lowestHp','threat','farthest','valuable','support','swarm','armored'];
const state=()=>({target:-1,last:-1,since:-Infinity,angle:0,turn:0});
const limits=2*Math.PI/180;

// A guard can drive sideways for seconds without a single rapid reversal.
// Measure actual post-separation motion of fixed-axis ground escorts. Count
// a bout only after one continuous second and include its first second.
function watchEscorts(b: Battle) {
  const window=3*TICK_RATE;
  const guards=b['ints'].filter(i=>i.escortBlock>=0 && !i.isStatic && !i.u.flying && !i.omni && !i.hover)
    .map(i=>({i,lead:-1,last:i.u.angle,n:0,yaw:0,net:0,turns:new Float64Array(window),
      slide:0,reverse:0,peak:0}));
  const data={guards:guards.length,marchTicks:0,pairedTicks:0,slideTicks:0,reverseTicks:0,
    distance:0,lateral:0,over180:0,over360:0,worst:{id:-1,end:0,degrees:0}};
  function update() {
    for(const g of guards) {
      const i=g.i,u=i.u,lead=b['ints'][i.escUnit];
      const angle=u.angle-g.last;
      g.last=u.angle;
      const active=u.alive && lead?.u.alive && !lead.u.flying && !u.stun && !u.leap && b.tick>i.delayTicks;
      if(!active || g.lead!==i.escUnit){
        g.lead=i.escUnit;
        g.n=g.yaw=g.net=g.slide=g.reverse=0;
        if(!active)continue;
      }
      // Total rotation minus net rotation ignores one committed U-turn.
      // Include fights here, where switching between chasing and returning
      // to a slot can result in several turns in quick succession.
      const turn=Math.atan2(Math.sin(angle),Math.cos(angle)), k=g.n%window;
      const old=g.n>=window?g.turns[k]:0;
      g.turns[k]=turn;
      g.yaw+=Math.abs(turn)-Math.abs(old);
      g.net+=turn-old;
      if(++g.n>=window){
        const degrees=(g.yaw-Math.abs(g.net))*180/Math.PI;
        if(degrees>=180 && g.peak<180)data.over180++;
        if(degrees>=360 && g.peak<360)data.over360++;
        g.peak=Math.max(g.peak,degrees);
        if(degrees>data.worst.degrees)data.worst={id:u.id,end:b.tick,degrees};
      }
      // A deliberate retreat from an enemy is not reverse marching.
      if(i.retreating || i.backingFrom>=0 || u.mounts.some(m=>m.target>=0) ||
          (u.side===0?-lead.vy:lead.vy)<.4){
        g.slide=g.reverse=0;
        continue;
      }
      data.marchTicks++;
      const c=Math.cos(u.angle),s=Math.sin(u.angle),speed=Math.hypot(i.vx,i.vy);
      data.distance+=speed/TICK_RATE;
      data.lateral+=Math.abs(i.vy*c-i.vx*s)/TICK_RATE;
      const pace=Math.hypot(lead.vx,lead.vy);
      const together=speed>=.4 && i.vx*lead.vx+i.vy*lead.vy>=.65*speed*pace;
      if(together)data.pairedTicks++;
      g.slide=together && Math.abs(i.vx*c+i.vy*s)<.5*speed?g.slide+1:0;
      g.reverse=together && i.trackSpeed<-.2 && lead.vx*c+lead.vy*s<-.7*pace?g.reverse+1:0;
      if(g.slide>=TICK_RATE)data.slideTicks+=g.slide===TICK_RATE?TICK_RATE:1;
      if(g.reverse>=TICK_RATE)data.reverseTicks+=g.reverse===TICK_RATE?TICK_RATE:1;
    }
  }
  return {update,data};
}

function run(name:string,seed:number){
  const [left,right]=cases[name];
  const sides=[army(left),army(right)] as const;
  if(name==='tactics')for(const side of sides)for(const [i,block] of side.units.entries()){
    block.focus=i%2===0;
    block.target=priorities[i%priorities.length];
  }
  const b=new Battle({seed,sides:[...sides]});
  const escorts=watchEscorts(b);
  const memory=b.units.map(u=>({body:state(),guns:u.mounts.map(state)}));
  const body={samples:0,returns:0,reversals:0}, guns={...body};
  function record(s:ReturnType<typeof state>,stats:typeof body,target:number,angle:number){
    const turn=Math.atan2(Math.sin(angle-s.angle),Math.cos(angle-s.angle));
    if(Math.abs(s.turn)>limits && Math.abs(turn)>limits && turn*s.turn<0)stats.reversals++;
    if(s.target!==target){
      // A -> B -> A within one second, with both contacts still alive.
      // Loss of contact or a kill breaks the chain.
      if(target>=0 && s.last===target && s.target>=0 && b.tick-s.since<=TICK_RATE &&
          b.units[s.target].alive && b.units[target].alive)stats.returns++;
      s.last=s.target;
      s.target=target;
      s.since=b.tick;
    }
    s.turn=b.tick===1 ? 0 : turn;
    s.angle=angle;
    stats.samples++;
  }
  while(!b.done && b.tick<110*TICK_RATE){
    b.step();
    escorts.update();
    for(const u of b.units){
      if(!u.alive)continue;
      const m=memory[u.id], driver=b['ints'][u.id];
      record(m.body,body,driver.goal,u.angle);
      for(const [i,g] of u.mounts.entries()){
        if(!driver.wpns[i])continue;
        record(m.guns[i],guns,g.target<0 ? b.preaimTarget(u.id,i) : g.target,g.angle);
      }
    }
  }
  return {name,seed,units:b.units.length,ticks:b.tick,body,guns,escorts:escorts.data};
}

const seeds=process.argv.length>2 ? process.argv.slice(2).map(Number) : [5,77];
const total={unitTicks:0,hullReversals:0,courseReturns:0,mountTicks:0,gunReversals:0,gunReturns:0};
for(const seed of seeds){
  if(!Number.isSafeInteger(seed))throw Error('Expected integer seed');
  for(const name of Object.keys(cases)){
    const r=run(name,seed);
    console.log(JSON.stringify(r));
    total.unitTicks+=r.body.samples;
    total.hullReversals+=r.body.reversals;
    total.courseReturns+=r.body.returns;
    total.mountTicks+=r.guns.samples;
    total.gunReversals+=r.guns.reversals;
    total.gunReturns+=r.guns.returns;
  }
}
console.log(JSON.stringify(total));
