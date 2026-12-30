import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstLegalMobility, refitForClass, reqReason, reseat, planInstall } from '../src/client/ui/garage-fit.ts';
import { frameGuns, frameDrive } from '../src/shared/frames.ts';
import { meleeSlots } from '../src/shared/mountgeo.ts';
import { CHASSIS, CHASSIS_BY_ID, MODULES, MODULE_BY_ID, chassisDomain } from '../src/shared/parts.ts';
import { slotError, weaponFitError } from '../src/shared/stats.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import type { Design, Domain } from '../src/shared/types.ts';

const legal = (d: Design) => {
  const c = CHASSIS_BY_ID.get(d.chassis)!;
  assert.equal(d.mounts.length, c.mounts.length, `${d.chassis}: one entry per socket`);
  d.mounts.forEach((id, i) => {
    if (!id) return;
    const mod = MODULE_BY_ID.get(id)!;
    assert.equal(slotError(c, d.mobility, i, mod) ?? weaponFitError(d, i, mod), null, `${d.chassis} socket ${i}: ${id}`);
  });
};

test('reseat only ever produces legal sockets', () => {
  for (const s of STARTER_DESIGNS) for (const c of CHASSIS) {
    const mobility = firstLegalMobility(c.id);
    legal({ ...s, chassis: c.id, mobility, mounts: reseat(s.mounts, c, mobility) });
  }
});

test('reseat gives the edge socket to the melee part, ahead of armour of the same size', () => {
  const c = CHASSIS.find((x) => x.id === 'crab')!;
  const edge = meleeSlots(c);
  assert.deepEqual(edge, [true, false, false]);
  const out = reseat(['plateM', 'plateM', 'plateL', 'drill'], c, 'treads');
  assert.deepEqual(out, ['drill', 'plateM', 'plateL']);
  const slow = CHASSIS_BY_ID.get('colossus')!;
  assert.ok(!reseat(out, slow, 'treads').includes('drill'));
});

test('refitting a mixed battery keeps utilities and applies the new hull pairing rule', () => {
  const refit = (id: string, mods: string[]) => reseat(mods, CHASSIS_BY_ID.get(id)!, firstLegalMobility(id)).filter(Boolean).sort();
  assert.deepEqual(refit('colossus', ['cannon', 'mlrs', 'plateM', 'targeting']), ['cannon', 'plateM', 'targeting']);
  assert.deepEqual(refit('colossus', ['cannon', 'cannon', 'plateM', 'targeting']), ['cannon', 'cannon', 'plateM', 'targeting']);
  assert.deepEqual(refit('goliath', ['avenger', 'cannon', 'mlrs', 'plateM']), ['avenger', 'cannon', 'plateM']);
  assert.deepEqual(refit('titan', ['massdriver', 'avenger', 'cannon', 'mlrs', 'plateM']), ['avenger', 'cannon', 'massdriver', 'plateM']);
  assert.deepEqual(refit('citadel', ['massdriver', 'massdriver', 'cannon', 'cannon']), ['cannon', 'cannon', 'massdriver', 'massdriver']);
  assert.deepEqual(refit('superfortress', ['bombs', 'bombs', 'twinmg', 'mg']), ['bombs', 'bombs', 'twinmg']);
});

test('class switch keeps what it can and drops parts the new class cannot carry', () => {
  // crab: claw (melee, ground only) on an edge socket + a machine gun
  const crab: Design = { id: 't', name: 't', chassis: 'crab', mobility: firstLegalMobility('crab'), mounts: ['claw', null, 'mg'] };
  for (const dom of ['jet', 'heli'] as Domain[]) {
    const d = refitForClass(crab, dom)!;
    assert.equal(chassisDomain(CHASSIS_BY_ID.get(d.chassis)!), dom);
    legal(d);
    assert.ok(!d.mounts.includes('claw'), 'melee never rides an aircraft');
    assert.ok(d.mounts.includes('mg'), 'the gun comes along');
  }
  const jet = refitForClass(crab, 'jet')!;
  const bomber: Design = { ...jet, mounts: jet.mounts.map((m, i) => (i === CHASSIS_BY_ID.get(jet.chassis)!.mounts.indexOf('M') ? 'bombs' : m === 'mg' ? 'targeting' : m)) };
  legal(bomber);
  const back = refitForClass(bomber, 'ground')!;
  legal(back);
  assert.ok(!back.mounts.includes('bombs'), 'bomb bays need a flying design');
});

test('class switch lands on a hull that keeps the most parts, nearest the current size', () => {
  for (const s of STARTER_DESIGNS) for (const dom of ['ground', 'jet', 'heli'] as Domain[]) {
    const d = refitForClass(s, dom)!;
    legal(d);
    const best = Math.max(...CHASSIS.filter((c) => chassisDomain(c) === dom).map((c) => {
      const mobility = firstLegalMobility(c.id);
      return reseat(s.mounts.map((id) => (id && !reqReason(MODULE_BY_ID.get(id)!, mobility) ? id : null)), c, mobility).filter(Boolean).length;
    }));
    assert.equal(d.mounts.filter(Boolean).length, best, `${s.name} -> ${dom}`);
  }
  // a 1-socket scout with one gun becomes the smallest jet, not a bomber
  const scout: Design = { id: 's', name: 's', chassis: 'scout', mobility: firstLegalMobility('scout'), mounts: ['mg'] };
  assert.equal(CHASSIS_BY_ID.get(refitForClass(scout, 'jet')!.chassis)!.size, 1);
});

test('any fitted Riot pair can switch directly to every other compatible pair from either socket',()=>{
  const c=CHASSIS_BY_ID.get('riot')!;
  for (const d of STARTER_DESIGNS.filter(d=>d.chassis===c.id)) for (const i of [0,1]) {
    const before=d.mounts.slice();
    for (const id of frameGuns(c.id,i)) {
      const plan=planInstall(d,c,i,MODULE_BY_ID.get(id)!);
      assert.deepEqual(plan.mounts,[id,id]);
      assert.deepEqual(plan.slots,id===before[i] ? [i] : [0,1]);
      assert.deepEqual(d.mounts,before);
      legal({...d,mounts:plan.mounts!});
    }
  }
});

test('changing a full Citadel or alternating gunship pair preserves its other pair and systems',()=>{
  for(const [id,guns,a,b] of [
    ['citadel',['massdriver','massdriver','cannon','cannon'],'annihilator','heavyflak'],
    ['superfortress',['cannon','bombs','cannon','bombs'],'flak','heavybomb'],
  ] as const) {
    const c=CHASSIS_BY_ID.get(id)!;
    const mounts=c.mounts.map((_,i)=>guns[i]??(i===4?'sensor':null));
    const d={id,name:id,chassis:id,mobility:frameDrive(id),mounts};
    for (const i of [0,1,2,3]) {
      const next=guns[i]===guns[0]?a:b;
      const plan=planInstall(d,c,i,MODULE_BY_ID.get(next)!);
      assert.deepEqual(plan.mounts,mounts.map(m=>m===guns[i]?next:m));
      assert.equal(plan.slots?.length,2);
      legal({...d,mounts:plan.mounts!});
      assert.ok(planInstall(d,c,i,MODULE_BY_ID.get(next===a?b:a)!).error);
    }
  }
});

test('one fitted weapon can be replaced alone or complemented by explicitly choosing the empty side',()=>{
  const c=CHASSIS_BY_ID.get('riot')!;
  const d={...STARTER_DESIGNS.find(s=>s.chassis==='riot')!, mounts:['shotgun',null]};
  const m=MODULE_BY_ID.get('minigun')!;
  assert.deepEqual(planInstall(d,c,0,m).mounts,['minigun',null]);
  assert.deepEqual(planInstall(d,c,1,m).mounts,['minigun','minigun']);
  assert.ok(planInstall(d,c,0,MODULE_BY_ID.get('annihilator')!).error);
});
