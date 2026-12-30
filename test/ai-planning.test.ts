import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiDeploy } from '../src/shared/ai.ts';
import { designCost, newMatch, newPlayer, upgradeCost, validateDeploy } from '../src/shared/match.ts';
import type { Design } from '../src/shared/types.ts';

const scout: Design = { id: 'one', name: 'Scout', chassis: 'scout', mobility: 'wheels', mounts: ['mg'] };
const gunship: Design = { id: 'one', name: 'Gunship', chassis: 'heavyheli', mobility: 'rotor', mounts: ['autocannon', 'autocannon', null] };

test('hard plans price the current fit and supply even when a deck slot is reused', () => {
  const m = newMatch('fits', 'ai', 1, newPlayer('A', [scout], true), newPlayer('B', [gunship], true));
  const p = m.players[0];
  const plan = () => {
    const prev = structuredClone(m);
    const act = aiDeploy(m, 0, 'hard');
    assert.deepEqual(m, prev);
    assert.equal(validateDeploy(m, 0, act), null);
    return act;
  };
  p.supply = designCost(scout);
  const first = plan();
  assert.equal(first.place.length, 1);
  Object.assign(p.deck[0], gunship);
  assert.ok(designCost(gunship) > p.supply);
  assert.deepEqual(plan().place, []);
  p.supply = designCost(gunship);
  assert.equal(plan().place.length, 1);
  Object.assign(p.deck[0], scout);
  p.supply = designCost(scout);
  assert.deepEqual(plan(), first);
});

test('candidate upgrades use each block’s current level and exact price', () => {
  const m = newMatch('levels', 'ai', 8, newPlayer('A', [gunship], true), newPlayer('B', [gunship], true));
  const p = m.players[0];
  p.supply = designCost(gunship);
  const [unit] = aiDeploy(m, 0, 'hard').place;
  m.round++;
  p.board = [unit];
  p.nextUid = unit.uid + 1;
  for (const level of [1, 2]) {
    unit.level = level;
    const cost = upgradeCost(gunship, level);
    for (const budget of [cost - 1, cost]) {
      p.supply = budget;
      const act = aiDeploy(m, 0, 'hard');
      assert.equal(validateDeploy(m, 0, act), null);
      assert.deepEqual(act.upgrade, budget === cost ? [unit.uid] : []);
      assert.equal(unit.level, level);
      assert.equal(p.supply, budget);
    }
  }
});
