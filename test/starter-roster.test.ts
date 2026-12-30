import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTER_DECK, STARTER_DESIGNS, TUG_STARTER_IDS } from '../src/shared/starters.ts';
import { setField, STANDARD_FIELD } from '../src/shared/grid.ts';
import { DECK_SIZE, MAX_SIM_UNITS, START_SUPPLY, validateDeck } from '../src/shared/match.ts';
import { TUG, TugGame, validateRoster } from '../src/shared/tug.ts';
import { airRole, combatModules, computeStats, defaultOrders, isMeleeOnly } from '../src/shared/stats.ts';
import { frameErrors } from '../src/shared/frames.ts';
import { deployRole, smartDeploy } from '../src/shared/smartdeploy.ts';
import { runBattle } from '../src/shared/sim/battle.ts';
import type { Design } from '../src/shared/types.ts';
import { analyzeDeck } from '../src/client/ui/deckstats.ts';

const starter = (name: string) => STARTER_DESIGNS.find(d => d.id === 'starter-' + name)!;
const opening = (name: string) => {
  const d = starter(name);
  assert.ok(STARTER_DECK.includes(d), name);
  return d;
};

test('the first nine purchases cover the counter cycle with actual parts and orders', () => {
  assert.equal(STARTER_DECK.length, DECK_SIZE);
  assert.deepEqual(validateDeck(STARTER_DECK), []);
  const report = analyzeDeck(STARTER_DECK);
  assert.equal(report.roundOne, DECK_SIZE);
  for (const [job, count] of Object.entries(report.capCount)) assert.ok(count > 0, job);
  const scout = opening('buzzsaw'), riot = opening('riot'), skirm = opening('specter');
  const assault = opening('breacher'), medic = opening('medic');
  assert.ok(combatModules(scout).some(m => m.detect));
  assert.ok(computeStats(scout).speed > computeStats(skirm).speed);
  assert.equal(deployRole(riot), 'riot');
  assert.equal(deployRole(starter('barrage')), 'riot');
  assert.ok(combatModules(riot).some(m => m.deflect));
  assert.ok(combatModules(skirm).some(m => m.cloak));
  assert.ok(defaultOrders(skirm).kite && computeStats(skirm).range > computeStats(riot).range);
  assert.ok(computeStats(skirm).speed > computeStats(assault).speed);
  assert.ok(isMeleeOnly(assault) && computeStats(assault).armor > computeStats(riot).armor);
  assert.ok(combatModules(assault).some(m => m.deathBlast && !m.deathBlast.friendly));
  assert.ok(combatModules(medic).some(m => m.shieldAura) && computeStats(medic).heal > 0);
  assert.equal(deployRole(opening('thunderhead')), 'artillery');
});

test('both modes start with affordable solo bombers, gunships, a ground screen and dedicated AA', () => {
  const tug = TUG_STARTER_IDS.map(id => STARTER_DESIGNS.find(d => d.id === id)!);
  assert.equal(tug.length, TUG.rosterSize);
  assert.deepEqual(validateRoster(tug), []);
  assert.ok(tug.some(d => computeStats(d).size === 5));
  for (const deck of [STARTER_DECK, tug.filter(d => computeStats(d).size <= TUG.startTier)]) {
    const planes = deck.filter(d => computeStats(d).flying);
    assert.deepEqual(planes.map(d => airRole(d)).sort(), ['bomber', 'gunship']);
    for (const d of planes) {
      assert.equal(computeStats(d).squad, 1);
      assert.equal(d.mobility, airRole(d) === 'bomber' ? 'jet' : 'rotor');
    }
    for (const d of [...planes, opening('riot'), opening('skywall')]) {
      assert.ok(deck.includes(d) && computeStats(d).cost <= Math.min(TUG.startGold, START_SUPPLY));
    }
    assert.ok(combatModules(opening('skywall')).some(m => m.targetsAir && !m.targetsGround));
  }
});

test('the default tug roster can launch both aircraft and a Riot block on starting gold', () => {
  const tug = TUG_STARTER_IDS.map(id => STARTER_DESIGNS.find(d => d.id === id)!);
  try {
    const game = new TugGame(7, [tug, tug]);
    for (const [j, key] of ['kestrel', 'viper', 'riot'].entries()) {
      assert.equal(game.apply(0, { t: 'buy', designId: starter(key).id, x: 8 + j * 14, y: 92 }), null);
    }
    assert.equal(game.spawns.length, 3);
    assert.equal(game.battle.units.filter(u => u.side === 0 && u.flying).length, 2);
    assert.ok(game.sides[0].gold >= 0);
  } finally {
    setField(STANDARD_FIELD);
  }
});

// Spend the same supply down to the last credit. Rotate the board so even
// a symmetric placement or target tie cannot decide the regression.
function beats(a: Design, b: Design, budget: number) {
  function side(d: Design) {
    const { squad, cost } = computeStats(d);
    const n = budget / cost;
    assert.deepEqual(frameErrors(d), []);
    assert.ok(Number.isInteger(n) && n * squad <= MAX_SIM_UNITS);
    const units = smartDeploy([{ d, n }]);
    assert.equal(units.length, n);
    return { designs: [d], units };
  }
  const left = side(a), right = side(b);
  for (const winner of [0, 1]) {
    const result = runBattle({ seed: 9127, sides: winner ? [right, left] : [left, right] });
    assert.equal(result.winner, winner, a.name + ' vs ' + b.name);
  }
}

test('Riot Guard breaks equal-supply machine guns, scatterguns and melee but loses to a kiting skirmisher', () => {
  const guard = opening('riot');
  beats(guard, opening('buzzsaw'), 550);
  beats(guard, { id: 'shot', name: 'Shotgun rush', chassis: 'raider', mobility: 'legs', mounts: ['shotgun', 'shotgun'] }, 1870);
  beats(guard, starter('ripper'), 1650);
  beats(opening('specter'), guard, 2200);
});

test('the dedicated anti-air battery brings down both opening aircraft at equal spend', () => {
  beats(opening('skywall'), opening('valkyrie'), 1200);
  beats(opening('skywall'), opening('nightfall'), 1040);
});

test('flechette calibration keeps the mobile Outrider price while reducing the Riot price', () => {
  for (const [chassis, mobility, one, two] of [['riot', 'treads', 100, 140], ['arachnid', 'spider', 80, 110]] as const) {
    const d = { chassis, mobility, id: 'darts', name: 'Darts' };
    for (const [second, price] of [[null, one], ['flechette', two]] as const) {
      const fit = { ...d, mounts: ['flechette', second] };
      assert.deepEqual(frameErrors(fit), []);
      const { cost, squad } = computeStats(fit);
      assert.equal(squad, 1);
      assert.equal(cost, price);
    }
  }
});

test('each Riot kit defeats a machine gun swarm on equal supply, including the five stock alternatives', () => {
  for (const [key, budget] of [
    ['rotary', 770], ['darts', 1540], ['barrage', 990], ['dynamo', 550], ['quake', 1100],
  ] as const) {
    const kit = starter(key);
    assert.equal(deployRole(kit), 'riot', key);
    beats(kit, opening('buzzsaw'), budget);
  }
});

test('paired Riot coils pay for chain stuns and stall a melee rush but cannot catch a skirmisher', () => {
  const dynamo = starter('dynamo');
  assert.equal(computeStats(dynamo).cost, 110);
  assert.equal(computeStats({ ...dynamo, mounts: ['tesla', null] }).cost, 70);
  beats(dynamo, starter('ripper'), 1650);
  beats(opening('specter'), dynamo, 2200);
});
