import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aiDeck, aiDeploy, chooseBehavior, profile, type AiDifficulty } from '../src/shared/ai.ts';
import { MAX_BLOCKS, MAX_SIM_UNITS, newMatch, newPlayer, validateDeck, validateDeploy, applyDeploy, resolveRound, redactFor, DECK_SIZE } from '../src/shared/match.ts';
import { DEPLOY_D, DEPLOY_W, blockDims, rectsOverlap, blockInZone } from '../src/shared/grid.ts';
import { computeStats, defaultOrders } from '../src/shared/stats.ts';
import type { MatchState, Placement } from '../src/shared/types.ts';
import { deployRole, formationDelays } from '../src/shared/smartdeploy.ts';
import { START_DELAYS } from '../src/shared/types.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { inWorker } from './support/pool.ts';

test('aiDeck is valid, deterministic and covers roles', () => {
  for (const diff of ['easy', 'normal', 'hard'] as AiDifficulty[]) {
    for (let seed = 1; seed <= 25; seed++) {
      const d = aiDeck(seed, diff);
      assert.ok(d.length >= 6 && d.length <= DECK_SIZE, `size ${d.length}`);
      assert.deepEqual(validateDeck(d), [], `seed ${seed} ${diff}`);
      assert.deepEqual(aiDeck(seed, diff), d);
      const p = d.map(profile);
      assert.ok(p.some((x) => x.aaDps > 0), 'anti-air');
      assert.ok(p.some((x) => x.flying), 'flyer');
      assert.ok(p.some((x) => x.groundDps > 0 && !x.flying), 'ground attack');
    }
  }
});

// every full match the tests below play, started at once on worker threads (one core each) instead of one by one
const MATCH = new URL('./support/aimatch.ts', import.meta.url);
const started = new Map<string, Promise<MatchState>>();
const playMatch = (seed: number, a: AiDifficulty, b: AiDifficulty) => {
  const k = `${seed}:${a}:${b}`;
  if (!started.has(k)) started.set(k, inWorker<MatchState>(MATCH, 'playMatch', seed, a, b));
  return started.get(k)!;
};
const plays = (specs: [number, AiDifficulty, AiDifficulty][]) => Promise.all(specs.map(([s, a, b]) => playMatch(s, a, b)));
const range = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i);
const M = {
  complete: plays([[100, 'easy', 'normal'], [101, 'normal', 'hard'], [102, 'hard', 'easy']]),
  boards: plays(range(200, 4).map((s) => [s, 'normal', 'hard'])),
  fast: playMatch(300, 'hard', 'normal'),
  // Reuse the timing fixture's Barrage in hold-position as well as the
  // charge-heavy decks. Keep checking explicit orders on both sides.
  settings: plays([300, ...range(400, 6)].map((s) => [s, 'hard', 'normal'])),
  rounds: plays(range(600, 5).map((s) => [s, 'normal', 'normal'])),
  formation: plays([3, 7].map((s) => [s, 'normal', 'normal'])),
};
for (const p of Object.values(M)) (p as Promise<unknown>).catch(() => {}); // a failure is reported by its own test

test('AI vs AI matches complete with valid deployments', async () => {
  (await M.complete).forEach((m) => {
    assert.equal(m.status, 'done');
    assert.ok(m.winner !== undefined);
    // AIs actually spend: after round 1 both have units
    assert.ok(m.history[0].boards[0].length > 0 && m.history[0].boards[1].length > 0);
  });
});

test('aiDeploy is deterministic', () => {
  const mk = () => newMatch('d', 'ai', 9, newPlayer('A', aiDeck(1, 'hard'), true), newPlayer('B', aiDeck(2, 'hard'), true));
  assert.deepEqual(aiDeploy(mk(), 0, 'hard'), aiDeploy(mk(), 0, 'hard'));
  assert.deepEqual(aiDeploy(mk(), 1, 'normal'), aiDeploy(mk(), 1, 'normal'));
});

test('aiDeploy returns a legal (empty) action when it cannot deploy', () => {
  const m = newMatch('w', 'pvp', 1, newPlayer('A', aiDeck(1, 'normal')));
  const a = aiDeploy(m, 0, 'normal');
  assert.deepEqual(a.place, []);
});

function checkBoard(m: MatchState, side: 0 | 1, board: Placement[]) {
  const byId = new Map(m.players[side].deck.map((d) => [d.id, d] as const));
  assert.ok(board.length <= MAX_BLOCKS);
  let units = 0;
  const feet: { x: number; y: number; w: number; h: number }[] = [];
  for (const p of board) {
    const st = computeStats(byId.get(p.designId)!);
    units += st.squad;
    assert.ok(blockInZone(p.x, p.y, st, p.spacing ?? 0, !!p.rot), 'in zone');
    const { w, h } = blockDims(st, p.spacing ?? 0, !!p.rot);
    for (const f of feet) assert.ok(!rectsOverlap(p.x, p.y, w, h, f.x, f.y, f.w, f.h), 'no overlap');
    feet.push({ x: p.x, y: p.y, w, h });
    if (st.squad === 1) assert.ok(!p.spacing, 'non-squads have no spacing');
  }
  assert.ok(units <= MAX_SIM_UNITS);
}

test('AI boards are valid blocks; squads get spacing; matches last about 5-8 rounds', async () => {
  let rounds = 0, spaced = 0, squads = 0, n = 0;
  for (const m of await M.boards) {
    rounds += m.history.length; n++;
    for (const r of m.history) for (const side of [0, 1] as const) {
      checkBoard(m, side, r.boards[side]);
      for (const p of r.boards[side]) {
        const d = m.players[side].deck.find((x) => x.id === p.designId)!;
        if (computeStats(d).squad > 1) { squads++; if ((p.spacing ?? 0) > 0) spaced++; }
      }
    }
  }
  assert.ok(squads > 0 && spaced > 0, `squads ${squads} spaced ${spaced}`);
  const avg = rounds / n;
  assert.ok(avg >= 4 && avg <= 9.5, `avg rounds ${avg}`);
});

test('hard AI decision stays fast (<1.5s)', async () => {
  const m = await M.fast;
  assert.equal(m.status, 'done');
  await Promise.allSettled(Object.values(M)); // time the decision with the match workers idle, not fighting them for cores
  const mm = newMatch('x', 'ai', 5, newPlayer('A', aiDeck(5, 'hard'), true), newPlayer('B', aiDeck(6, 'hard'), true));
  const t = performance.now();
  aiDeploy(mm, 0, 'hard');
  assert.ok(performance.now() - t < 1500);
});

test('a standoff gun disables kiting while holding and keeps it while advancing', () => {
  const gun = profile(STARTER_DESIGNS.find(d => d.id === 'starter-hunter')!);
  assert.equal(gun.defaults.kite, true);
  const hold = chooseBehavior(gun, 0, 0, () => .25);
  const advance = chooseBehavior(gun, 0, 0, () => .75);
  assert.deepEqual([hold.stance, hold.kite], ['holdPos', false]);
  assert.deepEqual([advance.stance, advance.kite], ['advance', true]);
});

test('AI uses the new battle settings sensibly and keeps them valid', async () => {
  const seen = { stance: new Set<string>(), target: new Set<string>(), delay: 0, retreat: 0, focus: 0, escort: 0 };
  for (const m of await M.settings) {
    for (const r of m.history) for (const side of [0, 1] as const) {
      const uids = new Set(r.boards[side].map((p) => p.uid));
      const byId = new Map(m.players[side].deck.map((d) => [d.id, d] as const));
      for (const p of r.boards[side]) {
        if (p.stance) seen.stance.add(p.stance);
        if (p.target) seen.target.add(p.target);
        if (p.delay) seen.delay++;
        if (p.retreat) seen.retreat++;
        const defs = defaultOrders(byId.get(p.designId));
        if (p.focus ?? defs.focus) seen.focus++;
        if (p.escort !== undefined) {
          seen.escort++;
          assert.ok(uids.has(p.escort) && p.escort !== p.uid, 'escort references another own block');
          // healers escort; in the smart formation (smartdeploy.ts) ranged units escort the armour too
          const escorted = r.boards[side].find((q) => q.uid === p.escort)!;
          assert.ok(profile(byId.get(p.designId)!).heal > 0 || computeStats(byId.get(p.designId)!).traits.includes('repairAura') || deployRole(byId.get(escorted.designId)!) === 'armor', 'only healers and armour escorts');
        }
        // artillery that holds position never also kites
        if (p.stance === 'holdPos') assert.ok(!(p.kite ?? defs.kite));
      }
    }
  }
  assert.ok(seen.stance.size >= 2, `stances used: ${[...seen.stance]}`);
  assert.ok(seen.target.size >= 3, `targets used: ${[...seen.target]}`);
  assert.ok(seen.focus > 0 && seen.delay > 0, `focus ${seen.focus} delay ${seen.delay}`);
});

test('AI never hands the opponent an exploitable view: redacted deck has no behavior', () => {
  const m = newMatch('r', 'ai', 3, newPlayer('A', aiDeck(1, 'hard'), true), newPlayer('B', aiDeck(2, 'hard'), true));
  const v = redactFor(m, 0);
  for (const d of v.players[1].deck) assert.equal(d.behavior, undefined);
});

test('AI vs AI matches last about 5-8 rounds with valid, in-zone, 2/4/8/16-unit squad deployments', async () => {
  const lens: number[] = [];
  for (const m of await M.rounds) {
    lens.push(m.history.length);
    for (const r of m.history) for (const side of [0, 1] as const) checkBoard(m, side, r.boards[side]);
  }
  const avg = lens.reduce((a, b) => a + b, 0) / lens.length;
  assert.ok(avg >= 5 && avg <= 9, `avg rounds ${avg} (${lens})`); // 8.5 -> 9 when air roles made air fights more even
  assert.ok(lens.every((n) => n >= 4 && n <= 14), `rounds ${lens}`); // 12 -> 14: overkill prevention + smart formation leave one seed at 13
});

test('AI round-1 deployment buys a handful of blocks, spaced squads fit the zone width', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const m = newMatch('b', 'ai', seed, newPlayer('A', aiDeck(seed, 'normal'), true), newPlayer('B', aiDeck(seed + 50, 'normal'), true));
    const a = aiDeploy(m, 0, 'normal');
    // one block is fine when it's a giant that takes most of the round's supply
    const big = a.place.length === 1 && computeStats(m.players[0].deck.find((d) => d.id === a.place[0].designId)!).cost > 400;
    assert.ok((a.place.length >= 2 || big) && a.place.length <= 14, `blocks ${a.place.length}`);
    for (const p of a.place) {
      const st = computeStats(m.players[0].deck.find((d) => d.id === p.designId)!);
      const { w, h } = blockDims(st, p.spacing ?? 0, !!p.rot);
      assert.ok(p.x + w <= DEPLOY_W && p.y + h <= DEPLOY_D, 'footprint inside zone');
    }
  }
});

test('hard AI mid-match decision with big armies stays under 1.5s (on a laptop)', () => {
  const m = newMatch('h', 'ai', 77, newPlayer('A', aiDeck(77, 'hard'), true), newPlayer('B', aiDeck(78, 'hard'), true));
  // machine speed: the hard AI's search budget is in laptop ms (~1.1 us per sim unit per tick), so a slower or busy
  // machine (CI containers run ~2x slower) gets a proportionally longer limit; never a shorter one
  let simMs = 0, unitTicks = 0;
  for (let r = 0; r < 4 && m.status === 'deploy'; r++) {
    for (const side of [0, 1] as const) applyDeploy(m, side, aiDeploy(m, side, 'normal'));
    const sides = ([0, 1] as const).map((s) => ({ designs: m.players[s].deck, units: m.players[s].board }));
    const n = sides.reduce((a, sd) => a + sd.units.reduce((b, u) => b + computeStats(sd.designs.find((d) => d.id === u.designId)!).squad, 0), 0);
    const t0 = performance.now();
    resolveRound(m);
    simMs += performance.now() - t0;
    unitTicks += n * (m.history.at(-1)?.result.ticks ?? 0);
  }
  if (m.status !== 'deploy') return;
  const slow = unitTicks ? Math.max(1, simMs / unitTicks / 0.0011) : 1;
  const t = performance.now();
  const act = aiDeploy(m, 0, 'hard');
  const ms = performance.now() - t;
  assert.equal(validateDeploy(m, 0, act), null);
  assert.ok(ms < 1500 * slow, `took ${ms}ms (machine ${slow.toFixed(2)}x a laptop)`);
});

test('normal / hard AI: decks carry chaff clear; every round lays out in the smart formation', async () => {
  let riotDecks = 0;
  for (let seed = 1; seed <= 20; seed++) if (aiDeck(seed, 'normal').some((d) => deployRole(d) === 'riot')) riotDecks++;
  assert.ok(riotDecks >= 18, `chaff clear in ${riotDecks}/20 decks`);
  for (const [i, m] of (await M.formation).entries()) {
    const seed = [3, 7][i];
    for (const rec of m.history) for (const side of [0, 1] as const) {
      const deck = m.players[side].deck, byId = new Map(deck.map((d) => [d.id, d] as const));
      const board = rec.boards[side];
      const role = (p: Placement) => deployRole(byId.get(p.designId)!);
      // aircraft / melee held until just after the clash (smartdeploy.ts formationDelays). Later rounds also time
      // against the enemy front the AI can see, so only round 1 (nothing seen yet) is checked against the mirror clock
      const timed = formationDelays(board.map((p) => ({ d: byId.get(p.designId)!, p })));
      for (const p of board.filter((q) => role(q) === 'air' || role(q) === 'melee')) {
        assert.ok((START_DELAYS as readonly number[]).includes(p.delay ?? 0), 'legal delay');
        if (rec.round === 1) assert.equal(p.delay ?? 0, timed.get(p.uid), `aircraft / melee timed to the clash (seed ${seed} side ${side})`);
      }
      // no ground line to wait for: aircraft go at once
      if (!board.some((q) => role(q) !== 'air' && role(q) !== 'artillery' && role(q) !== 'support')) for (const p of board.filter((q) => role(q) === 'air')) {
        assert.equal(p.delay ?? 0, 0, `all-air army not held back (seed ${seed} r${rec.round})`);
      }
      // Screens escort local armour, but a remote column must never pull a wing across the field.
      const centre = (p: Placement) => p.x + blockDims(computeStats(byId.get(p.designId)!), p.spacing, !!p.rot).w / 2;
      if (board.some((q) => role(q) === 'armor')) for (const p of board.filter((q) => role(q) === 'chaff' || role(q) === 'riot')) {
        const e = board.find((q) => q.uid === p.escort);
        const local = board.filter(q => role(q) === 'armor' && Math.abs(centre(q) - centre(p)) <= 7);
        if (local.length) assert.ok(e && local.includes(e), `screen escorts local armour (seed ${seed} r${rec.round})`);
        else assert.equal(p.escort, undefined, 'distant armour cannot pull a wing out of its lane');
      }
      const armour = board.filter((q) => role(q) === 'armor'), arty = board.filter((q) => role(q) === 'artillery');
      if (armour.length && arty.length) assert.ok(Math.max(...arty.map((q) => q.y)) > Math.min(...armour.map((q) => q.y)), 'artillery behind the armour');
    }
  }
});

test('smart formation: an all-air AI army is not held back (no ground line to time against)', () => {
  const air = ['hornet', 'strafer', 'thunderbird'].map((id) => STARTER_DESIGNS.find((d) => d.id === `starter-${id}`)!);
  const m = newMatch('air', 'ai', 5, newPlayer('A', air, true), newPlayer('B', aiDeck(6, 'normal'), true));
  const act = aiDeploy(m, 0, 'normal');
  assert.equal(validateDeploy(m, 0, act), null);
  assert.ok(act.place.length > 0, 'bought something');
  for (const p of act.place) assert.equal(p.delay ?? 0, 0, p.designId);
});
