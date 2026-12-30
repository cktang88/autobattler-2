import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { designInfo } from '../src/client/ui/deckstats.ts';
import { armorySearch, riotBattery } from '../src/client/ui/armory.ts';

const collection = STARTER_DESIGNS.map(d => designInfo(d)!);
const find = (query: string) => collection.filter(armorySearch(query));

test('six distinct ground batteries can be found by chassis, common weapon names and effect', () => {
  const frames = find('riot frame');
  assert.equal(frames.length, 7);
  assert.ok(frames.every(i => i.d.chassis === 'riot'));
  const riots = frames.filter(i => i.job.key === 'role-riot');
  assert.equal(riots.length, 6);
  assert.equal(new Set(riots.map(i => riotBattery(i)!.label)).size, 6);
  for (const [query, name] of Object.entries({
    'Riot shotgun': 'Guard', '  Chain   lightning ': 'Dynamo',
    'riot MG': 'Rotary', 'AOE shockwave': 'Quake', 'nades riot': 'Barrage', 'riot flechettes': 'Darts',
  })) {
    assert.deepEqual(find(query).filter(i => i.d.chassis === 'riot').map(i => i.d.name), ['Riot ' + name], query);
  }
  assert.equal(riotBattery(collection.find(i => i.d.name === 'Skywall')!), undefined);
});

test('search keeps aircraft, role and custom loadouts discoverable', () => {
  assert.deepEqual(find('  '), collection);
  assert.ok(find('Skywall anti air').length);
  assert.ok(find('helicopter gunship').some(i => i.d.name === 'Valkyrie'));
  assert.ok(find('skirmisher cloak').some(i => i.d.name === 'Specter'));
  const { d } = find('Riot Guard')[0];
  const custom = designInfo({ ...d, name: 'Sweep', mounts: ['shotgun', null] })!;
  assert.ok(armorySearch('shotgun sweep')(custom));
  assert.ok(armorySearch('riot shotgun')(custom));
  assert.equal(riotBattery(custom)?.label, 'Scattergun');
  assert.equal(armorySearch('anti-air bomber')(custom), false);
});
