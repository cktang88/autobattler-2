import assert from 'node:assert/strict';
import { test } from 'node:test';
import { frameDrive, frameErrors } from '../src/shared/frames.ts';
import { CHASSIS_BY_ID } from '../src/shared/parts.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { DT } from '../src/shared/sim/types.ts';

function battle() {
  return new Battle({seed:13, sides:[{designs:[],units:[]},{designs:[],units:[]}]});
}

function add(b: Battle, side: 0|1, chassis: string, slots: (string|null)[], x: number, y: number, n=1, gap=1) {
  const design = {id:chassis, name:chassis, chassis, mobility:frameDrive(chassis),
    mounts:CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>slots[i]??null)};
  assert.deepEqual(frameErrors(design), []);
  const ids = b.spawnBlock(side, b.units.length+1, design, 1,
    Array.from({length:n}, (_,i)=>({x:x+(i-(n-1)/2)*gap,y})));
  return b.units[ids[0]];
}

function titan(b: Battle, defense='reactive') {
  return add(b,1,'titan',[null,null,null,defense],49,40);
}

test('opposite jets keep distinct moving contacts and coalesce repeated parcels and their spills',()=>{
  const b=battle();
  add(b,0,'scout',['flamer'],49,51,2,10);
  const t=titan(b);
  const anchors=new Map<number,number[]>();
  let simultaneous=0;
  while (b.tick<36) {
    b.step();
    const latest=new Map<number,number>();
    for (const e of b.events) if (e.t==='hit' && e.unit===t.id && !e.burnTick) {
      assert.ok(e.round);
      assert.equal(e.round.id,e.fuelParcel);
      latest.set(e.round.src,e.round.id);
    }
    if (latest.size===2) simultaneous++;
    for (const [src,parcel] of latest) {
      const s=t.burnSpots?.find(s=>s.src===src);
      assert.ok(s && !s.ground);
      assert.equal(s.mount,0);
      assert.equal(s.parcel,parcel);
      assert.equal(s.tick,b.tick-1);
      const anchor=[s.id,s.x,s.y];
      if (anchors.has(src)) assert.deepEqual(anchor,anchors.get(src));
      else anchors.set(src,anchor);
    }
    assert.equal(t.burnSpots?.length??0,anchors.size);
  }
  assert.ok(simultaneous>=2 && b.groundFires.length>0);
  assert.ok(anchors.get(0)![2]*anchors.get(1)![2]<0);
});

test('a weak jet expires independently while one damage clock credits only the hottest fuel',()=>{
  const b=battle();
  const weak=add(b,0,'scout',['flamer'],44,51);
  const hot=add(b,0,'goliath',['inferno'],54,51);
  const t=titan(b);
  while (b.tick<24) b.step();
  weak.para=weak.maxHp*100;
  hot.para=hot.maxHp*100;
  while (b.tick<40) b.step();
  const a=t.burnSpots?.find(s=>s.src===weak.id), z=t.burnSpots?.find(s=>s.src===hot.id);
  assert.ok(a && z && a.until<z.until);
  assert.equal(t.burnSpot?.src,hot.id);
  const weakCredit=b.unitTally(weak.id).dealt, hotCredit=b.unitTally(hot.id).dealt;
  const before=t.hp;
  let previous=0;
  while (b.tick<z.until && !b.done) {
    b.step();
    assert.equal(t.burnSpots?.length??0,Number(b.tick<a.until)+Number(b.tick<z.until));
    for (const h of b.events) if (h.t==='hit' && h.unit===t.id) {
      assert.ok(h.burnTick && !h.round && h.fuelParcel===undefined);
      assert.equal(h.moduleId,'inferno');
      if (previous) {
        const expected=40*10/(10+t.stats.armor)*(b.tick-previous)*DT;
        assert.ok(Math.abs(expected-h.damage)<1e-6);
      }
      previous=b.tick;
    }
  }
  assert.ok(previous>0 && before>t.hp);
  assert.equal(t.burning,0);
  assert.equal(t.burnSpots,undefined);
  assert.equal(b.unitTally(weak.id).dealt,weakCredit);
  assert.ok(Math.abs(b.unitTally(hot.id).dealt-hotCredit-(before-t.hp))<1e-6);
});

test('a brief turn cannot move a fire, a sustained sweep leaves the first plate burning',()=>{
  const b=battle();
  add(b,0,'scout',['flamer'],46,52);
  const t=titan(b);
  while (b.tick<30) b.step();
  const first=t.burnSpots?.[0];
  assert.ok(first);
  const anchor=[first.id,first.x,first.y];
  while (b.tick<50) {
    t.angle=-Math.PI/2;
    b.step();
    if (b.tick<35) assert.equal(t.burnSpots?.length,1);
    assert.deepEqual([first.id,first.x,first.y],anchor);
  }
  assert.equal(t.burnSpots?.length,2);
  const second=t.burnSpots![1];
  assert.ok(second.id!==first.id && second.src===first.src && second.until>first.until);
  assert.ok(Math.hypot(second.x-first.x,second.y-first.y)>2);
});

test('a fire field refreshes a foot without claiming a direct projectile and expires after departure',()=>{
  const b=battle();
  const gun=add(b,0,'siegeplat',['firebomb'],46,54);
  const t=titan(b);
  while (b.tick<130 && !t.burning) b.step();
  const s=t.burnSpots?.[0];
  assert.ok(s?.ground && s.src===undefined && s.parcel===undefined);
  assert.ok(b.events.every(e=>e.t!=='hit' || !e.round));
  gun.para=gun.maxHp*100;
  const initial=s.until;
  for (let i=0;i<12;i++) b.step();
  assert.equal(t.burnSpots?.length,1);
  assert.ok(s.until>initial);
  t.y=15;
  t.para=t.maxHp*100;
  const until=s.until;
  while (b.tick<until-1) b.step();
  assert.equal(t.burnSpots?.[0].id,s.id);
  b.step();
  assert.equal(t.burnSpots,undefined);
  assert.equal(t.burning,0);
  assert.ok(b.groundFires.length);
});

test('a crowded Titan keeps a bounded, repeatable set and admits a hotter projector',()=>{
  function run() {
    const b=battle();
    add(b,0,'scout',['flamer'],49,49,14,1.1);
    const t=titan(b);
    while (b.tick<20) b.step();
    assert.equal(t.burnSpots?.length,10);
    const hot=add(b,0,'goliath',['inferno'],60,40);
    while (b.tick<100 && t.burnSpot?.src!==hot.id) {
      b.step();
      assert.equal(t.burnSpots?.length,10);
    }
    assert.ok(t.burnSpots?.some(s=>s.src===hot.id));
    assert.equal(new Set(t.burnSpots.map(s=>s.id)).size,10);
    return {tick:b.tick, hp:t.hp, sites:t.burnSpots};
  }
  assert.deepEqual(run(),run());
});

test('two identical kinetic weapons hitting together retain their individual projectile and bore',()=>{
  const b=battle();
  add(b,0,'scout',['mg'],49,51,2,9);
  const t=titan(b);
  while (b.tick<50) {
    const incoming=new Map(b.projectiles.map(p=>[p.id,p]));
    b.step();
    const hits=b.events.filter(e=>e.t==='hit').filter(h=>h.unit===t.id);
    if (hits.length!==2) continue;
    assert.equal(new Set(hits.map(h=>h.round?.src)).size,2);
    for (const hit of hits) {
      assert.ok(hit.round);
      const p=incoming.get(hit.round.id);
      assert.ok(p);
      assert.ok(p.belt && p.belt > 0);
      assert.deepEqual(hit.round,{id:p.id,src:p.src,mount:p.mount,angle:p.angle,aimUnit:t.id,shot:p.shot,belt:p.belt});
      assert.equal(hit.fuelParcel,undefined);
    }
    return;
  }
  assert.fail('no simultaneous hits');
});

test('a direct hit owns the nozzle even when the same parcel also lights a neighboring Giant',()=>{
  const b=battle();
  add(b,0,'goliath',['inferno'],49,51);
  add(b,1,'goliath',[null,null,'reactive'],49,40,2,6);
  while (b.tick<150) {
    b.step();
    const hits=b.events.filter(e=>e.t==='hit').filter(h=>h.moduleId==='inferno' && !h.burnTick);
    if (hits.length!==2 || hits[0].x!==hits[1].x || hits[0].y!==hits[1].y) continue;
    assert.equal(hits.filter(h=>h.round).length,1);
    for (const h of hits) {
      const s=b.units[h.unit].burnSpots?.find(s=>!s.ground && s.tick===b.tick-1);
      assert.ok(s);
      assert.equal(h.fuelParcel,h.round?.id);
      assert.equal(s.parcel,h.fuelParcel);
      assert.equal(s.src,h.round?.src);
      assert.equal(s.mount,h.round?.mount);
    }
    return;
  }
  assert.fail('no shared ignition');
});

test('a point-blank jet retains its launch identity and lower plate without a surviving projectile',()=>{
  const b=battle();
  add(b,0,'goliath',['inferno'],46,48);
  const t=add(b,1,'titan',[null,null,null,'reactive'],49,44);
  while (!t.burning && b.tick<20) b.step();
  const fire=b.events.find(e=>e.t==='fire');
  const hit=b.events.find(e=>e.t==='hit' && e.unit===t.id);
  const site=t.burnSpots?.[0];
  assert.ok(fire && hit?.t==='hit' && hit.round && site);
  assert.equal(b.projectiles.length,0);
  assert.equal(hit.round.shot,fire.shot);
  assert.equal(site.parcel,hit.round.id);
  assert.equal(site.aimHeight,fire.aimHeight);
  assert.equal(site.src,fire.unit);
  assert.equal(site.mount,fire.mount);
});

for (const defense of ['shieldH','hardened']) test(defense+' prevents direct and ground contacts',()=>{
  const b=battle();
  add(b,0,'scout',['flamer'],49,51,2,10);
  const t=titan(b,defense);
  let hits=0;
  while (b.tick<35) {
    b.step();
    for (const h of b.events) if (h.t==='hit' && h.unit===t.id) {
      assert.ok(h.round);
      assert.equal(h.shieldHit,defense==='shieldH');
      hits++;
    }
    assert.equal(t.burnSpots,undefined);
    assert.equal(t.burning,0);
  }
  assert.ok(hits>2 && b.groundFires.length>0);
});
