// node scripts/riot-check.ts [--shields] [starter-id ...]       e.g. quake dynamo
// Rotate every formation across the field and spend exactly the same
// supply. No mixed kits, spare change, replacement units or upgrades.
import assert from 'node:assert/strict';
import { frameDrive, frameErrors } from '../src/shared/frames.ts';
import { blockDims, blockInZone, blocksOverlap, DEPLOY_W, DEPLOY_D } from '../src/shared/grid.ts';
import { MAX_BLOCKS, MAX_SIM_UNITS, START_SUPPLY } from '../src/shared/match.ts';
import { runBattle } from '../src/shared/sim/battle.ts';
import { smartDeploy } from '../src/shared/smartdeploy.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { computeStats } from '../src/shared/stats.ts';
import type { Design, Placement } from '../src/shared/types.ts';

function starter(key: string) {
  const d=STARTER_DESIGNS.find(d=>d.id==='starter-'+key);
  assert.ok(d,'Unknown starter '+key);
  return d;
}

function fit(name: string, chassis: string, ...mounts: (string|null)[]): Design {
  return {name, id:chassis+'-'+mounts[0], chassis, mobility:frameDrive(chassis), mounts};
}

const args=process.argv.slice(2);
const ids=args.filter(arg=>arg!=='--shields');
const kits=(ids.length ? ids : ['riot','rotary','darts','barrage','dynamo','quake']).map(starter);
const opponents=args.includes('--shields') ? [
  fit('HMG shield','warden','hmg','shieldL'), fit('AC40 shield','warden','ac40','shieldL'),
  starter('aegiswall'), fit('Bastion','bastion','autocannon','autocannon','shieldH'),
] : [
  starter('buzzsaw'), fit('HMG','scout','hmg'), fit('Twin MG','scout','twinmg'),
  fit('Scatter','raider','shotgun','shotgun'), starter('ripper'), fit('Ram','mantis','ram',null),
  fit('Shock','mantis','shockprod','shockprod'), starter('torchbug'), starter('ironclad'),
  starter('tankbuster'), starter('specter'),
];

function gcd(a:number,b:number):number { return b===0 ? a : gcd(b,a%b); }

function side(d: Design, spend: number, layout: string) {
  const stats=computeStats(d), n=spend/stats.cost;
  assert.ok(Number.isInteger(n) && n<=MAX_BLOCKS && n*stats.squad<=MAX_SIM_UNITS,d.name+' block count');
  const units:Placement[]=[];
  if (layout==='auto') units.push(...smartDeploy([{d,n}]));
  else {
    const wide=layout==='wide', spacing=wide?1:0, gap=wide?2:0;
    const {w,h}=blockDims(stats,spacing);
    const cols=Math.min(n,Math.floor((DEPLOY_W+gap)/(w+gap)));
    const back=wide?DEPLOY_D-Math.ceil(n/cols)*(h+gap)+gap:0;
    for(let i=0;i<n;i++) {
      const row=Math.floor(i/cols), width=Math.min(cols,n-row*cols)*(w+gap)-gap;
      const x=Math.floor((DEPLOY_W-width)/2)+(i%cols)*(w+gap);
      units.push({uid:i+1, designId:d.id, level:1, round:1, x, y:back+row*(h+gap), spacing});
    }
  }
  assert.equal(units.length,n);
  for(const [i,u] of units.entries()) {
    assert.ok(blockInZone(u.x,u.y,stats,u.spacing,u.rot),d.name+' outside deployment zone');
    for(let j=0;j<i;j++) assert.ok(!blocksOverlap(u,stats,units[j],stats),d.name+' overlap');
  }
  return {designs:[d],units};
}

for(const d of [...kits,...opponents]) assert.deepEqual(frameErrors(d),[],d.name);
console.log('Wins for the row over 12 battles per column. Equal spend shown below each row.');
const columns=(xs:string[])=>xs.map(s=>s.padStart(11)).join(' ');
console.log(''.padEnd(14)+columns(opponents.map(d=>d.name)));
for(const kit of kits) {
  const costs:number[]=[], wins:number[]=[];
  for(const foe of opponents) {
    const a=computeStats(kit).cost, b=computeStats(foe).cost;
    const lcm=a*b/gcd(a,b);
    const cost=lcm*Math.max(1,Math.round(START_SUPPLY/lcm));
    costs.push(cost);
    let score=0;
    for(const layout of ['auto','wide','packed']) {
      const left=side(kit,cost,layout), right=side(foe,cost,layout);
      for(const seed of [9127,9200]) for(const player of [0,1]) {
        const result=runBattle({seed,sides:player?[right,left]:[left,right]});
        if(result.winner===player) score++;
      }
    }
    wins.push(score);
  }
  console.log(kit.name.padEnd(14)+columns(wins.map(String)));
  console.log('  supply'.padEnd(14)+columns(costs.map(String)));
}
