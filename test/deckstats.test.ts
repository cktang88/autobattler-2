import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { CHASSIS_BY_ID, MODULE_BY_ID } from '../src/shared/parts.ts';
import { frameDrive, frameErrors } from '../src/shared/frames.ts';
import { computeStats, weaponDps } from '../src/shared/stats.ts';
import { analyzeDeck, designInfo, fireMods, mountDps, unitDps } from '../src/client/ui/deckstats.ts';
import type { Design } from '../src/shared/types.ts';

const starter = (name: string): Design => STARTER_DESIGNS.find((d) => d.name === name)!;

function fit(chassis: string, ...weapons: string[]): Design {
  const mounts = CHASSIS_BY_ID.get(chassis)!.mounts.map((_, i) => weapons[i] ?? null);
  const d = { id: chassis, name: chassis, chassis, mobility: frameDrive(chassis), mounts };
  assert.deepEqual(frameErrors(d), []);
  return d;
}

test('mountDps matches weaponDps on a plain design and follows the sim for fire-rate / reload utilities', () => {
  const plain = fireMods({ ...starter('Commander'), mounts: [null, 'hmg', 'hmg'] });
  for (const id of ['twin30', 'hmg', 'ac20', 'mg']) {
    const m = MODULE_BY_ID.get(id)!;
    assert.ok(Math.abs(mountDps(m, plain) - weaponDps(m)) < 1e-9, id);
    assert.ok(Math.abs(mountDps(m, plain, 2) - weaponDps(m) * 1.3) < 1e-9, `${id} level 2`);
  }
  const base = unitDps({ ...starter('Commander'), mounts: [null, 'hmg', 'hmg'] });
  const oc = unitDps({ ...starter('Commander'), mounts: ['overclock', 'hmg', 'hmg'] });
  assert.ok(Math.abs(oc.ground - base.ground * 1.2) < 1e-9, 'overclock: cooldowns tick 20% faster');
  // autoloader shortens clip reloads only (ac20 has a magazine)
  const ac = MODULE_BY_ID.get('ac20')!;
  assert.ok(ac.magazine && ac.reload);
  assert.ok(mountDps(ac, { fireRate: 1, reloadMult: 0.6 }) > weaponDps(ac));
});

test('designInfo: squad totals are per-unit dps x squad; frontline is judged per unit', () => {
  const torch = starter('Torchbug');
  const st = computeStats(torch);
  assert.ok(st.squad >= 8);
  const i = designInfo(torch)!;
  assert.ok(Math.abs(i.gnd - unitDps(torch).ground * st.squad) < 1e-9);
  // 16 paper scouts add up to a lot of hp but hold no line
  for (const n of ['Buzzsaw', 'Torchbug', 'Tank Hunter', 'Lancer', 'Hornet', 'Gnasher']) assert.ok(!designInfo(starter(n))!.caps.has('front'), n);
  for (const n of ['Bulwark', 'Ironclad', 'Aegis Wall', 'Gargantua']) assert.ok(designInfo(starter(n))!.caps.has('front'), n);
});

test('card jobs reflect actual weapons on the same frame and distinguish scouts from long-range batteries', () => {
  const expected = {
    'Riot Guard': 'Riot', 'Riot Barrage': 'Riot', Skywall: 'Anti-air', Skyguard: 'Anti-air',
    Breacher: 'Assault', Specter: 'Skirmisher', Buzzsaw: 'Scout / Raider', Thunderhead: 'Artillery',
    'Field Medic': 'Support', Nightfall: 'Bomber', Valkyrie: 'Gunship',
  };
  for (const [name, role] of Object.entries(expected)) {
    const d = { ...starter(name), id: 'custom', name: 'Custom' };
    assert.equal(designInfo(d)!.job.label, role, name);
  }
  const gun = starter('Riot Guard');
  assert.equal(designInfo({ ...gun, mounts: ['quad20', null] })!.job.label, 'Anti-air');
  assert.equal(designInfo({ ...gun, mounts: ['flechette', null] })!.job.label, 'Riot');
});

test('the six ground batteries show different Riot tactics and Skywall stays dedicated AA', () => {
  const tips = new Set<string>();
  for (const name of ['Guard', 'Dynamo', 'Quake', 'Darts', 'Rotary', 'Barrage']) {
    const d = starter('Riot ' + name);
    const i = designInfo(d)!;
    assert.ok(i.caps.has('swarm'), name);
    assert.equal(i.job.label, 'Riot', name);
    tips.add(i.job.tip);
    assert.equal(d.mounts[0], d.mounts[1]);
  }
  assert.equal(tips.size, 6);
  const sky = designInfo(starter('Skywall'))!;
  assert.ok(sky.caps.has('aa') && !sky.caps.has('swarm'));
});

test('dedicated air defense cannot cover tank, ground range or frontline gaps from the air', () => {
  const air = [fit('interceptor', 'aamissile', 'aamissile'), fit('heavyheli', 'heavyflak', 'heavyflak')];
  const r = analyzeDeck(air);
  assert.equal(r.gnd, 0);
  assert.equal(r.capCount.aa, 2);
  assert.equal(r.maxRange, 90, 'the AA guns retain their actual reach');
  for (const cap of ['armor', 'swarm', 'front', 'long'] as const) assert.equal(r.capCount[cap], 0, cap);
  assert.ok(r.warnings.some(w => w.level === 'bad' && /ground/.test(w.text)));
  for (const i of r.infos) assert.match(i.job.tip, /aircraft only/i);
  for (const d of STARTER_DESIGNS) {
    const i = designInfo(d)!;
    if (i.st.flying) assert.ok(!i.caps.has('front'), d.name);
  }
});

test('a short ground gun and a long AA gun do not add up to long-range ground fire', () => {
  const mixed = designInfo(fit('goliath', 'skyfortress', 'tesla'))!;
  assert.equal(mixed.rangeM, 100);
  assert.ok(mixed.gnd > 0 && mixed.air > 0);
  assert.ok(mixed.caps.has('aa') && mixed.caps.has('armor') && !mixed.caps.has('long'));
  assert.match(mixed.job.tip, /also.*ground/i);
  assert.ok(designInfo(starter('Thunderhead'))!.caps.has('long'));
});

test('a ground deck can cover the core roles without covering every optional role', () => {
  const r = analyzeDeck(['Buzzsaw', 'Breacher', 'Riot Guard', 'Skywall', 'Thunderhead', 'Specter'].map(starter));
  assert.equal(r.capCount.air, 0);
  assert.equal(r.capCount.support, 0);
  assert.deepEqual(r.warnings, [{ level: 'good', text: 'Core roles covered.' }]);
});
