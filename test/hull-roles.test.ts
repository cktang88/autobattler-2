import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameDrive, frameErrors, frameGuns } from '../src/shared/frames.ts';
import { hullRole } from '../src/shared/hullRoles.ts';
import { CHASSIS, CHASSIS_BY_ID, MODULE_BY_ID } from '../src/shared/parts.ts';
import { computeStats, tunedWeapon, turretTurnRate } from '../src/shared/stats.ts';
import { profile } from '../src/shared/aiprofile.ts';
import { unitDps } from '../src/client/ui/deckstats.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import type { Design } from '../src/shared/types.ts';

function fit(id:string, gun:string, slot = 0):Design {
  const d = { id, name:id, chassis:id, mobility:frameDrive(id),
    mounts:CHASSIS_BY_ID.get(id)!.mounts.map((_,i)=>i===slot ? gun : null) };
  assert.deepEqual(frameErrors(d), [], id+' '+gun);
  return d;
}

test('every hull has a different combat package even before choosing weapons',()=>{
  const packages = new Map<string,string>();
  for(const c of CHASSIS){
    const {system,kite,reverse} = hullRole(c.id);
    // Ignore labels, prices, hull HP, footprint and drive. Compare the actual behavior.
    const equipment = Object.entries(system ?? {}).filter(([k])=>!['id','name','desc'].includes(k)).sort();
    const key = JSON.stringify({equipment,kite,reverse,traits:c.traits});
    assert.ok(system || kite, c.id);
    assert.ok(!packages.has(key), c.id+' duplicates '+packages.get(key));
    packages.set(key,c.id);
    if(kite) assert.ok(kite[0]>0 && kite[1]-kite[0]>=.1 && kite[1]<1,c.id);
  }
});

test('shared weapons retain measurable differences and consistent deck, AI and battle stats',()=>{
  const fits = new Map<string,Design[]>();
  for(const c of CHASSIS) for(const slot of c.mounts.keys()) for(const gun of frameGuns(c.id,slot)){
    const d=fit(c.id,gun,slot), s=computeStats(d), p=profile(d), ui=unitDps(d);
    assert.equal(Math.round(p.weapons[0].dps),s.dps,gun);
    assert.equal(p.groundDps,ui.ground,c.id+' '+gun);
    assert.equal(p.aaDps,ui.air,c.id+' '+gun);
    const peers = fits.get(gun) ?? [];
    if(peers.some(b=>b.chassis===c.id)) continue;
    const traverse = (v:Design)=>turretTurnRate(tunedWeapon(MODULE_BY_ID.get(gun)!,computeStats(v).tune));
    for(const other of peers){
      const b=computeStats(other);
      const apart=(a:number,b:number)=>Math.abs(a-b)>=.2*Math.max(a,b,1e-6);
      // A paint swap or a nominal one-point stat change must not pass.
      assert.ok(Math.abs(s.armor-b.armor)>=3 || apart(s.hp,b.hp) || apart(s.speed,b.speed) ||
        apart(s.turn,b.turn) || apart(s.shield,b.shield) || apart(s.range,b.range) ||
        apart(s.dps,b.dps) || apart(traverse(d),traverse(other)),[gun,d.chassis,other.chassis].join(' '));
    }
    peers.push(d);
    fits.set(gun,peers);
  }
});

function encounter(){
  return new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
}

test('the same projector closes under reactive armor or behind a rechargeable shield',()=>{
  function approach(id:string){
    const b=encounter();
    b.spawnBlock(0,1,fit(id,'napalm'),1,[{x:48,y:56}]);
    b.spawnBlock(1,2,fit('goliath','sensor',3),3,[{x:48,y:36}],30);
    const [u,target]=b.units;
    let first=0;
    while(b.tick<240 && !b.done){
      b.step();
      if(!first && target.hp<target.maxHp)first=b.tick;
    }
    assert.ok(first>0);
    return {u,first};
  }
  const a=approach('crab'),b=approach('juggernaut');
  assert.equal(a.u.reactive,2);
  assert.equal(b.u.reactive,0);
  assert.equal(a.u.maxShield,0);
  assert.equal(b.u.maxShield,380);
  assert.ok(a.first+20<b.first);
});

test('a Carrier projects a dome onto its escort, a Dreadnought with the same rotary gun does not',()=>{
  for(const id of ['carrier','dreadnought']){
    const b=encounter();
    b.spawnBlock(0,1,fit(id,'avenger'),1,[{x:48,y:56}]);
    b.spawnBlock(0,2,fit('warden','cannon'),1,[{x:54,y:56}]);
    b.spawnBlock(1,3,fit('scout','mg'),1,[{x:48,y:8}]);
    b.step();
    assert.equal(b.units[0].auraShield,0);
    assert.equal(b.units[1].auraShield,id==='carrier'?220:0);
  }
});

test('a built-in support system excludes redundant equipment',()=>{
  for(const [hull,gun,slot,item] of [['carrier','avenger',2,'dome'],['arachne','annihilator',3,'sensor']] as const) {
    const d=fit(hull,gun);
    d.mounts[slot]=item;
    assert.match(frameErrors(d).join(' '),/already provides/);
  }
});

test('a Siege train charges the whole cluster without modifying the stock weapon',()=>{
  const b=encounter();
  b.spawnBlock(0,1,fit('leviathan','clusterhow'),1,[{x:48,y:56}]);
  b.spawnBlock(1,2,fit('goliath','sensor',3),3,[{x:48,y:36}],30);
  while(!b.projectiles.length && b.tick<120 && !b.done) b.step();
  const shell=b.projectiles[0] as typeof b.projectiles[number] & { dmg:number,cl?:{damage:number} };
  assert.equal(shell?.dmg,125);
  assert.equal(shell?.cl?.damage,75);
  assert.equal(MODULE_BY_ID.get('clusterhow')!.cluster!.damage,60);
});
