import test from 'node:test';
import assert from 'node:assert/strict';
import { CHASSIS, MODULES } from '../src/shared/parts.ts';
import { meleeSlots } from '../src/shared/mountgeo.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { assaultRig } from '../src/shared/assault.ts';
import { frameDrive, frameGuns, frameErrors, refitFrame } from '../src/shared/frames.ts';
import { computeStats, isMeleeOnly, meleeDrive, slotError, validateDesign } from '../src/shared/stats.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import type { Design } from '../src/shared/types.ts';

const D = (chassis: string, mobility: string, mounts: (string | null)[]): Design => ({ id: 't', name: 'T', chassis, mobility, mounts });

test('melee weapons are rejected on jets and helis', () => {
  const jet = validateDesign(D('strikejet', 'jet', ['buzzsaw', 'hmg', 'hmg']));
  assert.ok(jet.some((e) => /ground units/.test(e)), jet.join('|'));
  const heli = validateDesign(D('gunship', 'rotor', ['claw', 'hmg']));
  assert.ok(heli.some((e) => /ground units/.test(e)), heli.join('|'));
});

test('only the four pursuit drives have forward tool stations, even in raw design validation', () => {
  assert.deepEqual(CHASSIS.filter(c => meleeSlots(c).some(Boolean)).map(c => c.id), ['scout','mantis','arachnid','crab']);
  for (const c of CHASSIS) {
    const drive = frameDrive(c.id);
    for (const m of MODULES.filter(m => m.projectile === 'melee')) {
      c.mounts.forEach((_, i) => {
        const d = D(c.id, drive, c.mounts.map((_, j) => i === j ? m.id : null));
        const legal = frameGuns(c.id,i).includes(m.id);
        assert.equal(!validateDesign(d).length, legal, c.id + '/' + i + '/' + m.id);
        assert.equal(!frameErrors(d).length, legal);
        if (legal) {
          assert.equal(meleeDrive(d)?.drive, drive);
          assert.ok(computeStats(d).speed >= 2.5, c.id + ' cannot close with ' + m.id);
        }
      });
    }
  }
  const titan = D('titan','megatracks',['titanfist','drill','autocannon',null,null]);
  assert.ok(validateDesign(titan, true).length);
  assert.deepEqual(frameErrors(refitFrame(titan)), []);
  assert.ok(!isMeleeOnly(refitFrame(titan)));
  assert.ok(validateDesign(D('mantis','hover',['buzzsaw',null])).length);
  assert.ok(validateDesign(D('crab','treads',['claw','drill',null])).length);
});

test('a pure melee fit gets one drive and one armour bonus, including with support or armour fitted', () => {
  for (const [id, tool] of [['scout','ram'],['mantis','buzzsaw'],['crab','claw'],['arachnid','chainsaw']]) {
    const c = CHASSIS.find(c => c.id === id)!;
    const rig = assaultRig(id)!;
    const bare = D(id,frameDrive(id),c.mounts.map(() => null));
    const one = {...bare, mounts: bare.mounts.map((_,i) => !i ? tool : null)};
    const pair = {...one, mounts: c.mounts.map((_, i) => i < rig.stations ? tool : null)};
    const dry = computeStats(bare);
    assert.equal(isMeleeOnly(bare), false);
    for (const fit of [one,pair]) {
      const stats = computeStats(fit);
      assert.equal(meleeDrive(fit),rig);
      assert.equal(stats.armor,dry.armor + rig.armor);
      assert.ok(stats.speed > dry.speed);
    }
  }
  const crawler = D('crab','treads',['drill','plateM','repair']);
  const withGun = D('crab','treads',['napalm','plateM','repair']);
  assert.deepEqual(frameErrors(crawler),[]);
  assert.equal(computeStats(crawler).armor,computeStats(withGun).armor + 2);
  assert.equal(meleeDrive(withGun),undefined);
  assert.equal(meleeDrive(D('crab','treads',[null,'plateM','repair'])),undefined);
  assert.equal(meleeDrive(D('arachnid','spider',['plasmablade','twinlaser'])),undefined);
});

test('every melee-role chassis has a melee slot, and flyers have none', () => {
  for (const c of CHASSIS) {
    const slots = meleeSlots(c);
    assert.equal(slots.length, c.mounts.length);
    if (c.roles.includes('melee')) assert.ok(slots.some(Boolean), `${c.id} has no melee slot`);
    if ((c.domain ?? 'ground') !== 'ground') assert.ok(!slots.some(Boolean), `${c.id} flyer has melee slot`);
  }
});

test('slotError agrees with validateDesign for every module on every ground chassis slot', () => {
  for (const c of CHASSIS) {
    const mob = c.domain === 'jet' ? 'jet' : c.domain === 'heli' ? 'rotor' : 'legs';
    for (const m of MODULES) c.mounts.forEach((_, i) => {
      const mounts = c.mounts.map(() => null as string | null);
      mounts[i] = m.id;
      const why = slotError(c, mob, i, m);
      const errs = validateDesign(D(c.id, mob, mounts)).filter((e) => /fit|ground|aircraft|flying|mount/.test(e) && !/Needs at least|Overloaded|can't use|carry/.test(e));
      if (!why) assert.ok(!errs.some((e) => e.startsWith(m.name)), `${c.id}/${i}/${m.id}: ${errs.join('|')}`);
    });
  }
});

test('starter designs validate', () => {
  for (const d of STARTER_DESIGNS) assert.deepEqual(validateDesign(d), [], d.id);
});

test('every live assault tool turns into a rear or flank contact before it can strike', () => {
  for (const c of CHASSIS) {
    const rig = assaultRig(c.id);
    if (!rig) continue;
    for (const tool of rig.tools) for (const angle of [Math.PI/2, 3.1, -2]) {
      const b = new Battle({seed:7,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
      const d = D(c.id, rig.drive, c.mounts.map((_,i) => i < rig.stations ? tool : null));
      b.spawnBlock(0, 1, d, 1, [{x:48,y:39}]);
      const u = b.units[0], a = u.angle + angle;
      const r = c.id === 'scout' ? 1.2 : c.id === 'crab' ? 1.94 : 1.58;
      b.spawnBlock(1, 2, D('warden','treads',[null,'sensor']), 1, [{x:48+Math.cos(a)*r, y:39+Math.sin(a)*r}], 40);
      let hit = false;
      while (!hit && !b.done && b.tick < 160) {
        b.step();
        const t = b.units[1];
        for (const e of b.events) if (e.t === 'fire' && e.unit === 0) {
          const bearing = Math.atan2(t.y-u.y, t.x-u.x) - u.angle;
          assert.ok(b.tick > 1 && Math.cos(bearing) > Math.cos(rig.arc), c.id + '/' + tool + ' reached through its hull');
          hit = true;
        }
      }
      assert.ok(hit, c.id + '/' + tool + ' never closed');
    }
  }
});
