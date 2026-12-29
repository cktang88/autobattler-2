import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aiDeck, aiDeploy, generateDesign, profile } from '../src/shared/ai.ts';
import { AI_POOL, DECK_TAGS, ROLE_MIN, defaultPool, designTags, sanitizePool } from '../src/shared/aipool.ts';
import { frameErrors } from '../src/shared/frames.ts';
import { DEPLOY_W, blockDims } from '../src/shared/grid.ts';
import { newMatch, newPlayer, validateDeck, validateDeploy } from '../src/shared/match.ts';
import { makeRng } from '../src/shared/rng.ts';
import { deployRole, formationDelays, smartDeploy } from '../src/shared/smartdeploy.ts';
import { computeStats, isMeleeOnly } from '../src/shared/stats.ts';
import type { Design } from '../src/shared/types.ts';

const byId = (...ids: string[]) => ids.map(id => AI_POOL.find(d => d.id === 'pool-' + id)!);
const rush = AI_POOL.filter(isMeleeOnly);

test('the optional assault wing rotates without taking the ranged screen or anti-armour slots', () => {
  const hulls = new Set<string>();
  let absent = 0;
  for (let seed = 1; seed <= 64; seed++) {
    const deck = aiDeck(seed, 'normal');
    const melee = deck.filter(isMeleeOnly);
    if (!melee.length) absent++;
    assert.ok(melee.length <= 1);
    for (const d of melee) hulls.add(d.chassis);
    for (const tag of DECK_TAGS) assert.ok(deck.some(d => !isMeleeOnly(d) && designTags(d).has(tag)), tag);
  }
  assert.ok(absent > 0);
  assert.deepEqual(hulls, new Set(['scout', 'mantis', 'arachnid', 'crab']));
  const rng = makeRng(876023);
  for (let i = 0; i < 32; i++) {
    const d = generateDesign(rng, 'melee', 'assault-' + i);
    assert.ok(d && isMeleeOnly(d));
    assert.deepEqual(frameErrors(d), []);
    assert.equal(profile(d).role, deployRole(d));
  }
});

test('a pool with just the old saw keeps its learned scores and gains other assault options', () => {
  const old = defaultPool();
  old.entries = old.entries.filter(e => !isMeleeOnly(e.design) || e.design.chassis === 'mantis');
  old.entries[0].score = 1.8;
  const updated = sanitizePool(old);
  assert.equal(updated.entries[0].score, 1.8);
  assert.ok(updated.entries.filter(e => isMeleeOnly(e.design)).length >= ROLE_MIN.melee);
  assert.deepEqual(sanitizePool(updated), updated);
});

test('deployment skips non-production frames and keeps a repair-equipped breacher on the attack', () => {
  const [scout, crab, tank] = byId('lasertick', 'borer', 'bastion');
  const prototype = { ...scout, mobility: 'hover' };
  const breacher = { ...crab, mounts: ['claw', 'smoke', 'repair'] };
  assert.ok(frameErrors(prototype).length);
  assert.deepEqual(frameErrors(breacher), []);
  assert.equal(profile(breacher).role, 'melee');
  const game = (d: Design) => newMatch('drive', 'ai', 13, newPlayer('A', [d], true), newPlayer('B', [tank], true));
  for (const difficulty of ['easy', 'normal', 'hard'] as const) {
    assert.deepEqual(aiDeploy(game(prototype), 0, difficulty).place, []);
  }
  const chargers = aiDeploy(game(breacher), 0, 'normal').place;
  assert.ok(chargers.length && chargers.every(p => p.stance === 'charge' && !p.escort));
});

test('rushers get covering fire against armour and stay in reserve against aircraft', () => {
  const support = byId('siegebattery', 'arcwarden', 'painter', 'railstrider', 'clusterdart', 'skyspear', 'hailrunner', 'flakdisc');
  const armor = byId('bastion', 'pyrewall', 'infernohulk', 'shieldwarden');
  const air = byId('laserdrone', 'stormcopter', 'clusterdart');
  for (const d of rush) {
    const plan = (foes: Design[]) => {
      const deck = [d, ...support];
      assert.deepEqual(validateDeck(deck), []);
      const m = newMatch('charge', 'ai', 7, newPlayer('A', deck, true), newPlayer('B', foes, true));
      const action = aiDeploy(m, 0, 'normal');
      assert.equal(validateDeploy(m, 0, action), null);
      return action.place;
    };
    const ground = plan(armor);
    const wing = ground.filter(p => p.designId === d.id);
    assert.ok(wing.length > 0, d.id);
    assert.ok(wing.every(p => p.stance === 'charge' && !p.kite && !p.escort && !p.hold));
    assert.ok(ground.some(p => support.some(s => s.id === p.designId && !profile(s).flying && profile(s).groundDps > 0)));
    assert.ok(!plan(air).some(p => p.designId === d.id));
  }
});

test('assault wings flank the line in reach of support and charge immediately when alone', () => {
  const [tank] = byId('bastion');
  for (const d of rush) {
    const [alone] = smartDeploy([{ d, n: 1 }]);
    assert.equal(alone.delay ?? 0, 0);
    const board = smartDeploy([{ d: tank, n: 1 }, { d, n: 2 }]);
    const retimed = formationDelays(board.map(p => ({ d: p.designId === d.id ? d : tank, p })));
    const wings = board.filter(p => p.designId === d.id);
    assert.equal(wings.length, 2);
    const offsets = wings.map(p => p.x + blockDims(computeStats(d), p.spacing).w / 2 - DEPLOY_W / 2);
    assert.ok(offsets[0] * offsets[1] < 0 && offsets.every(x => Math.abs(x) < DEPLOY_W / 4));
    for (const p of wings) assert.equal(p.delay, retimed.get(p.uid));
  }
});
