// node scripts/assault-check.ts
// RUNS=6 AI=128 ONLY=mantis VS=kite node scripts/assault-check.ts
// Exercises real deployment-sized blocks. Compare dedicated tools, one and
// paired, on both sides. Keep AI purchase rates separate from duel results.
import { aiDeck, aiDeploy } from '../src/shared/ai.ts';
import { AI_POOL } from '../src/shared/aipool.ts';
import { assaultRig } from '../src/shared/assault.ts';
import { frameErrors } from '../src/shared/frames.ts';
import { blockDims, FIELD_W, DEPLOY_D } from '../src/shared/grid.ts';
import { newMatch, newPlayer, validateDeploy } from '../src/shared/match.ts';
import { CHASSIS, MODULE_BY_ID } from '../src/shared/parts.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { TICK_RATE, type SideInput } from '../src/shared/sim/types.ts';
import { computeStats, isMeleeOnly } from '../src/shared/stats.ts';
import type { Design, Side, UnitStats } from '../src/shared/types.ts';

const runs = Number(process.env.RUNS ?? 2), ai = Number(process.env.AI ?? 32);
if (![runs,ai].every(n => Number.isInteger(n) && n >= 0)) throw Error('Expected nonnegative counts');
const budget = 600;
const matchups = {
  screen:'chatterbug', kite:'hailrunner', artillery:'siegebattery', antiarmor:'gausslance',
  armor:'bastion', arc:'arcwarden', napalm:'pyrewall', flamer:'smokecrab', rockets:'rocketcart',
};
const filter = (id: string, what?:string) => !what || id.includes(what);
const rivals = Object.entries(matchups).filter(([key])=>filter(key,process.env.VS)).map(([key,name]) => {
  const design = AI_POOL.find(d => d.id === 'pool-'+name);
  if (!design || frameErrors(design).length) throw Error('Missing production opponent '+name);
  return {key,design};
});
const tools: Design[] = [];
for (const ch of CHASSIS) {
  const rig = assaultRig(ch.id);
  if (!rig) continue;
  for (const tool of rig.tools) for (let n=1;n<=rig.stations;n++) {
    const id = [ch.id,...Array(n).fill(tool)].join('/');
    if (!filter(id,process.env.ONLY)) continue;
    const design = {id,name:id.slice(0,24),chassis:ch.id,mobility:rig.drive,
      mounts:ch.mounts.map((_,i)=>i<n?tool:null)};
    if (frameErrors(design).length || !isMeleeOnly(design)) throw Error('Invalid assault fit '+id);
    tools.push(design);
  }
}
if (!tools.length || !rivals.length) throw Error('No matching loadouts or opponents');

// Prefer equal budgets near starting supply. Avoid balancing duels on a
// single cheap vehicle's price rounding or awarding an extra expensive block.
function stock(x:UnitStats, y:UnitStats) {
  let best=Infinity, pair;
  for (let a=1;a<=24;a++) for (let b=1;b<=24;b++) {
    const p=a*x.cost, q=b*y.cost, avg=(p+q)/2, delta=Math.abs(p-q)/avg;
    if (delta>.05 || avg<budget*.58 || a*x.squad>250 || b*y.squad>250) continue;
    const error=Math.abs(avg-budget)/budget + delta*8;
    if (error<best) { best=error; pair={a,b,p,q}; }
  }
  if (!pair) throw Error('No matched armies for '+x.cost+' vs '+y.cost);
  return pair;
}

function line(d:Design, n:number, team:Side, drift:number, rush:boolean, kite=false):SideInput {
  const {w,h}=blockDims(computeStats(d),0);
  const cols=Math.max(1,Math.floor(22/(w+1)));
  const units:SideInput['units'] = Array.from({length:n},(_,i)=>{
    const row=Math.floor(i/cols), count=Math.min(n-row*cols,cols);
    const mid=FIELD_W/2+drift+(i%cols-(count-1)/2)*(w+1);
    const x=Math.round(mid-w/2), y=row*(h+1);
    if (y+h>DEPLOY_D || x<0 || x+w>FIELD_W) throw Error('Formation overflow '+d.id);
    return {uid:i+1+team*100, designId:d.id,x:team?FIELD_W-x-w:x,y,level:1,round:1,spacing:0,
      stance:rush?'charge':'advance',hold:rush?false:undefined,kite};
  });
  return {designs:[d],units};
}

function fight(d:Design,e:Design,count:ReturnType<typeof stock>,kite:boolean,i:number,team:Side) {
  const dx=[0,12,-12,6,-6,18,-18,0][i%8];
  const a=line(d,count.a,team,dx/2,true);
  const b=line(e,count.b,team===1?0:1,-dx/2,false,kite);
  const battle = new Battle({seed:76747+i*179, sides:team?[b,a]:[a,b]});
  const force=battle.units.filter(u=>u.side===team);
  const health=()=>force.reduce((sum,u)=>sum+(u.alive?Math.max(0,u.hp):0),0);
  const start=health();
  const attackers=new Set<number>();
  let first=0, remaining=0;
  while (!battle.done) {
    battle.step();
    for (const event of battle.events) {
      if (event.t!=='fire' && event.t!=='hit') continue;
      if (MODULE_BY_ID.get(event.moduleId)?.projectile!=='melee') continue;
      const friendly=battle.units[event.unit].side===team;
      if (event.t==='fire' && friendly) attackers.add(event.unit);
      if (!first && event.t==='hit' && !friendly && event.damage>0) {
        first=battle.tick/TICK_RATE;
        remaining=health()/start;
      }
    }
  }
  return {win:Number(battle.winner===team), draw:Number(battle.winner===-1), hit:Number(first>0),
    first,remaining,swing:attackers.size/force.length};
}
type Result = ReturnType<typeof fight>;
function describe(rows:Result[]) {
  const sum=(key:keyof Result)=>rows.reduce((total,row)=>total+row[key],0);
  const pct=(key:keyof Result)=>Math.round(100*sum(key)/rows.length);
  const time=sum('hit')?(sum('first')/sum('hit')).toFixed(1):'-';
  return [rows.length,pct('win'),pct('draw'),pct('hit'),time,pct('remaining'),pct('swing')].join('\t');
}

if (ai) for (const mode of ['normal','easy'] as const) {
  let offered=0,bought=0,spent=0,cost=0;
  const hulls:Record<string,number>={};
  for (let i=1;i<=ai;i++) {
    const deck=aiDeck(i,mode),opp=aiDeck(i+9534,'normal');
    const m=newMatch('audit','ai',i,newPlayer('a',deck,true),newPlayer('b',opp,true),1);
    const action=aiDeploy(m,0,mode);
    const error=validateDeploy(m,0,action);
    if (error) throw Error('Invalid AI placement '+i+' '+error);
    if (deck.some(isMeleeOnly)) offered++;
    let chosen=false;
    for (const p of action.place) {
      const d=deck.find(b=>b.id===p.designId)!;
      const price=computeStats(d).cost;
      cost+=price;
      if (!isMeleeOnly(d)) continue;
      chosen=true;
      spent+=price;
      hulls[d.chassis]=(hulls[d.chassis]??0)+1;
    }
    if (chosen) bought++;
  }
  console.log(mode,JSON.stringify({decks:ai,offered,bought,share:(100*spent/cost).toFixed(1)+'%',hulls}));
}
if (runs) {
  const columns='games\twin%\tdraw%\thit%\tfirst_s\tHP%\tswung%';
  const totals:string[]=[];
  for (const d of tools) {
    const stats=computeStats(d), all:Result[]=[];
    console.log('\n'+d.id,stats.cost+' supply',stats.speed.toFixed(2)+' cells/s',stats.armor+' armor');
    console.log('opponent\tsupply\t'+columns);
    for (const {key,design} of rivals) {
      const count=stock(stats,computeStats(design));
      const rows:Result[]=[];
      for (let i=0;i<runs;i++) for (const side of [0,1] as const)
        rows.push(fight(d,design,count,key==='kite',i,side));
      console.log(key.padEnd(10),count.p+'/'+count.q,describe(rows));
      all.push(...rows);
    }
    totals.push(d.id.padEnd(34)+describe(all));
  }
  console.log('\nFirst hit time excludes misses. HP at first hit counts a miss as zero.');
  console.log('Design'.padEnd(34)+columns+'\n'+totals.join('\n'));
}
