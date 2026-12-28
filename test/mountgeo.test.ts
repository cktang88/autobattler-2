import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawnSeats, fireOffsets, mountOffsets, slotSeat } from '../src/shared/mountgeo.ts';
import { CHASSIS, MODULES } from '../src/shared/parts.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import type { Design, MountClass } from '../src/shared/types.ts';
// the unit art module has no DOM side effects at import (canvases are made lazily), so it runs under node
import { layoutOf } from '../src/client/render/unitart.ts';

const RANK: Record<MountClass, number> = { S: 1, M: 2, L: 3, XL: 4 };

function designs(): Design[] {
  const out: Design[] = [...STARTER_DESIGNS];
  for (const c of CHASSIS) {
    for (const mob of c.mobility ?? ['wheels']) {
      out.push({ id: `${c.id}-empty`, name: '', chassis: c.id, mobility: mob, mounts: c.mounts.map(() => null) });
      // deterministic module fills (exercise the hardpoint solver: weapons, utilities, plates, mixed classes)
      for (let s = 0; s < 6; s++) {
        out.push({
          id: `${c.id}-${s}`, name: '', chassis: c.id, mobility: mob,
          mounts: c.mounts.map((cls, i) => {
            const fit = MODULES.filter((m) => RANK[m.mount] <= RANK[cls]);
            return (i + s) % 5 === 4 ? null : fit[(i * 7 + s * 13) % fit.length].id;
          }),
        });
      }
      // identical weapons on every slot (mirrored pairs)
      const top = MODULES.find((m) => m.kind === 'weapon' && m.mount === 'S');
      if (top) out.push({ id: `${c.id}-pair`, name: '', chassis: c.id, mobility: mob, mounts: c.mounts.map(() => top.id) });
    }
  }
  return out;
}

test('mountOffsets matches the render layout (layoutOf) for every starter design and chassis', () => {
  let n = 0;
  for (const d of designs()) {
    const L = layoutOf(d);
    const off = mountOffsets(d);
    assert.equal(off.length, L.mounts.length, `${d.id}: mount count`);
    for (let i = 0; i < off.length; i++) {
      const tag = `${d.chassis}/${d.mobility} [${d.mounts.join(',')}] mount ${i}`;
      assert.ok(Math.abs(off[i].x - L.mounts[i].x) < 1e-9, `${tag}: x ${off[i].x} vs ${L.mounts[i].x}`);
      assert.ok(Math.abs(off[i].y - L.mounts[i].y) < 1e-9, `${tag}: y ${off[i].y} vs ${L.mounts[i].y}`);
      n++;
    }
  }
  assert.ok(n > 500);
});

test('a heavy weapon takes the Bastion keep and secondary guns ride the flanks', () => {
  for (const mounts of [['plateM', 'cannon', 'mg'], ['autocannon', 'plateM', 'autocannon']]) {
    const d = { id: 'b', name: '', chassis: 'bastion', mobility: 'treads', mounts };
    const seats = drawnSeats(d), origins = fireOffsets(d);
    assert.equal(seats.hero, mounts[0] === 'plateM' ? 1 : 0);
    assert.equal(origins[seats.hero].y, seats.twin ? -origins[2].y : 0);
    assert.equal(seats.pod[2], 0);
    assert.ok(origins[2].y - origins[seats.hero].y >= 0.9 * (seats.r[seats.hero] + seats.r[2]));
  }
});

test('secondary guns have their own forward firing lane on tandem decks', () => {
  for (const chassis of ['warden', 'siegeplat']) {
    const [a, b] = fireOffsets({ id: 't', name: '', chassis, mobility: 'treads', mounts: ['cannon', 'mg'] });
    assert.ok(Math.abs(a.y - b.y) > 0.5);
  }
});

test('independent walker sockets stay on their limbs after upgrading or emptying another slot', () => {
  for (const chassis of ['strider', 'warlord']) {
    const d = { id: 'w', name: '', chassis, mobility: 'legs', mounts: ['plateM', 'mg', null, null] };
    const fitted = { ...d, mounts: ['railgun', 'mg', 'mg', null] };
    const offsets = fireOffsets(fitted);
    assert.deepEqual(offsets[1], fireOffsets(d)[1]);
    assert.deepEqual(offsets[2], slotSeat(d, 2));
    assert.equal(offsets[1].y, -offsets[2].y);
    assert.ok(offsets[0].x < offsets[1].x && offsets[0].y !== 0);
  }
});

test('fortress banks preserve logical indices while pairing guns across the hull', () => {
  for (const [chassis, mobility, mounts, pairs] of [
    ['citadel', 'megatracks', ['cannon', 'minigun', 'cannon', 'minigun', 'plateM', 'sensor'], [[0, 2], [1, 3]]],
    ['superfortress', 'jet', ['bombs', 'mg', 'bombs', null, null, null, 'mg', null, null, null], [[0, 2], [1, 6]]],
  ] as const) {
    const d = { id: chassis, name: chassis, chassis, mobility, mounts: [...mounts] };
    const off = fireOffsets(d);
    for (const [a, b] of pairs) {
      assert.equal(off[a].x, off[b].x);
      assert.equal(off[a].y, -off[b].y);
      assert.ok(Math.abs(off[a].y) > 0.2);
    }
    assert.equal(new Set(off.filter((_, i) => mounts[i]).map(p => JSON.stringify(p))).size, mounts.filter(Boolean).length);
  }
});

test('light rotating carriers center single guns and split paired firing lanes across the hull', () => {
  for (const [chassis,mobility,gun] of [['mantis','legs','buzzsaw'],['arachnid','spider','plasma'],['saucer','hover','tesla']]) {
    const d = {id:chassis, name:chassis, chassis, mobility, mounts:[gun,null]};
    assert.equal(fireOffsets(d)[0].y,0);
    assert.equal(fireOffsets({...d,mounts:[null,gun]})[1].y,0);
    const [a,b] = fireOffsets({...d,mounts:[gun,gun]});
    assert.ok(Math.abs(a.y) >= .4 && Math.abs(a.y+b.y) < 1e-6, chassis);
  }
});
