import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BattleQueue } from '../src/client/render3d/battleQueue.ts';
import { sharedBlastLosses } from '../src/client/render3d/blastLosses.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import type { BattleEvent } from '../src/shared/sim/types.ts';

function strike(count: number) {
  const b = new Battle({ seed: 5, sides: [{ designs: [], units: [] }, { designs: [], units: [] }] });
  b.spawnBlock(0, 1, { id: 'gun', name: 'gun', chassis: 'longarm', mobility: 'spider', mounts: ['howitzer'] },
    3, [{ x: 48, y: 75 }]);
  b.spawnBlock(1, 2, { id: 'target', name: 'target', chassis: 'scout', mobility: 'wheels', mounts: [null] },
    1, Array.from({ length: count }, (_, i) => ({ x: 48 + i - (count - 1) / 2, y: 44 })));
  for (let i = 0; i < 160 && !b.done; i++) {
    b.step();
    if (b.events.some(e => e.t === 'death')) return b.events;
  }
  assert.fail('The test battery never hit a scout');
}

test('one shell destroying a squad gets a full detonation, local breakups and debris for every lost vehicle', () => {
  for (const count of [1, 5]) {
    const events = strike(count);
    const grouped = sharedBlastLosses(events);
    const bursts: number[] = [];
    let shells = 0, cookoffs = 0, geysers = 0;
    const scrap: number[] = [];
    const view = Object.assign(Object.create(FieldView3D.prototype), {
      bu: new Map(), projRec: new Map(), offscreen: () => false, impactFor: () => null,
      fx: {
        trauma: 0, aoeRing() {}, dirtGeyser: () => geysers++,
        explosion: () => shells++, bigExplosion: () => cookoffs++,
        scatter(_x: number, _z: number, _y: number, n: number) { scrap.push(n); },
        pop(_x: number, y: number, _z: number, r: number, _ramp: unknown, scorch: boolean) {
          assert.ok(y > 0 && y < .4);
          assert.equal(scorch, false);
          bursts.push(r);
        },
      },
    });
    for (const e of events) if (e.t === 'explode' || e.t === 'death') view.handleEvent(e, new Map(), grouped?.has(e));
    assert.equal(shells, 1);
    assert.equal(scrap.length, count);
    assert.ok(scrap.every(n => count === 1 ? n > 5 : n > 0 && n <= 5));
    // Isolate feedback from the broken hulls. The shell already owns
    // a pressure front and camera kick when several die in one blast.
    assert.equal(geysers, count === 1 ? 2 : 1);
    assert.equal(view.fx.trauma > 0, count === 1);
    assert.equal(cookoffs, count === 1 ? 1 : 0);
    assert.equal(bursts.length, count === 1 ? 0 : count);
    assert.ok(bursts.every(r => r > .3 && r < 1));
  }
});

test('independent impacts stay independent when two simulation ticks arrive together', () => {
  const queue = new BattleQueue();
  for (let i = 0; i < 2; i++) queue.push(strike(1).filter(e => e.t !== 'end'));
  assert.equal(sharedBlastLosses(queue.drain(() => {})), undefined);
});

test('only light ground losses from the same explosive impact share its flash', () => {
  const burst = { t: 'explode', x: 10, y: 10, moduleId: 'howitzer', radius: 2 } as const;
  const hit = { t: 'hit', unit: 1, x: 10, y: 10, moduleId: 'howitzer', damage: 100, shieldHit: false } as const;
  const death = { t: 'death', unit: 1, x: 10, y: 10, moduleId: 'howitzer', hit: 4, overkill: 3,
    size: 1, flying: false, wreck: 3, kind: 'explosive' } as const;
  const rim = { ...death, unit: 2, x: 12.25 };
  const events: BattleEvent[] = [burst, hit, death, { ...hit, unit: 2 }, rim];
  for (const patch of [{ size: 3 }, { flying: true }, { x: 18 }, { wreck: 0 }, { kind: 'energy' }, { moduleId: 'mg' }] as const) {
    events.push({ ...hit, unit: events.length }, { ...death, unit: events.length, ...patch });
  }
  assert.deepEqual(sharedBlastLosses(events), new Set([death, rim]));
  assert.equal(sharedBlastLosses(events.slice(1)), undefined);
  assert.equal(sharedBlastLosses([{ ...burst, air: true }, ...events.slice(1)]), undefined);
});
