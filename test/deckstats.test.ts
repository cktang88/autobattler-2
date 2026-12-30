import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { computeStats, weaponDps } from '../src/shared/stats.ts';
import { designInfo, fireMods, mountDps, unitDps } from '../src/client/ui/deckstats.ts';
import type { Design } from '../src/shared/types.ts';

const starter = (name: string): Design => STARTER_DESIGNS.find((d) => d.name === name)!;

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
