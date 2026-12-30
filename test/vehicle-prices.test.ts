import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { actionCost, newMatch, newPlayer, START_SUPPLY, validateDeploy } from '../src/shared/match.ts';
import { computeStats, validateDesign } from '../src/shared/stats.ts';
import { smartDeploy } from '../src/shared/smartdeploy.ts';
import { Battle } from '../src/shared/sim/battle.ts';

const starter = (id: string) => STARTER_DESIGNS.find(d => d.id === 'starter-' + id)!;

test('vehicle prices account for firing on the move and utility-only screens', () => {
  function price(id: string, gun: string | null, utility: string | null = null) {
    const d = starter(id);
    const fit = { ...d, mounts: d.mounts.map((_, i) => i === 0 ? gun : i === 1 ? utility : null) };
    assert.deepEqual(validateDesign(fit), []);
    return computeStats(fit).cost;
  }
  assert.deepEqual(['laser', 'ac20', 'stungun'].map(g => price('petrel', g)), [130, 120, 110]);
  assert.equal(price('jackal', 'sniper'), 80);
  assert.deepEqual(['cannon', 'twin120', 'gauss', 'railgun'].map(g => price('mastiff', g)), [130, 140, 170, 220]);
  assert.equal(price('monitor', 'plasmaorb'), 100);
  // A shield van formerly cost 20–30 supply and could outlast an entire
  // gun line for a fraction of its budget. A repair bay still costs extra.
  for (const id of ['mastiff', 'monitor']) {
    const screen = price(id, null, 'shieldL');
    assert.ok(screen >= 50);
    assert.ok(price(id, null, 'repair') > screen);
  }
});

test('a mixed round-one patrol fits the same budget as an existing armored line and all four vehicles engage', () => {
  function force(...ids: string[]) {
    const designs = ids.map(starter);
    const units = smartDeploy(designs.map(d => ({ d, n: 1 })));
    assert.equal(units.length, designs.length);
    return { designs, units };
  }
  const patrol = ['petrel', 'jackal', 'mastiff', 'monitor'];
  const a = force(...patrol, 'tankbuster');
  const b = force('ironclad', 'lancer', 'tankbuster');
  const seed = 927;
  const match = newMatch('patrol', 'ai', seed, newPlayer('a', a.designs), newPlayer('b', b.designs, true), 0);
  for (const side of [0, 1] as const) {
    const action = { round: 1, place: [a, b][side].units, upgrade: [] };
    assert.equal(actionCost(match, side, action), START_SUPPLY);
    assert.equal(validateDeploy(match, side, action), null);
  }
  const battle = new Battle({ seed, sides: [a, b] });
  const fired = new Set<string>();
  let shielded = false;
  while (!battle.done) {
    battle.step();
    for (const e of battle.events) if (e.t === 'fire') {
      const u = battle.units[e.unit];
      if (u.side === 0) fired.add(u.design.chassis);
    }
    shielded ||= battle.units.some(u => u.side === 0 && u.design.chassis !== 'monitor' && u.auraShield > 0);
  }
  for (const id of patrol) assert.ok(fired.has(id), id);
  assert.ok(shielded, 'Monitor never projected its shield over the other vehicles');
});
