// No floating turrets: every weapon / utility housing on every chassis x legal mobility must sit ON something.
// Builds each unit in node (canvas stubbed), then for each turret drops vertical columns from its base (centre + rings
// at 0.5 r and 0.9 r) through the non-turret geometry (hull, running gear, the generic barbette) and walks the surface
// crossings with a nesting depth (columnGap). A column holds the turret when it reaches a solid layer >= SOLID thick
// (or the ground) after at most max(0.04, 0.3 r) of air, or when hull passes through the housing's own column; a turret
// floats when no column holds it. Flyers may also hang a pod from above, so their columns are walked upward too.
// A negative control (a lifted / side-shifted turret) proves the check can fail.
//
//   node test/turretseat3d.test.ts                 -> runs as a test (all chassis + starter designs)
//   FLOAT_RANDOM=12 ...                             -> 12 extra seeded random fills per pairing (incl. melee / empties)
//   FLOAT_LOD=0.5 ...                               -> check the far-view low-detail build instead
//   FLOAT_ONLY=bastion,hunter FLOAT_V=1 node test/turretseat3d.test.ts   -> subset, print every turret

import { test } from 'node:test';
import * as THREE from 'three';
import assert from 'node:assert/strict';
import { CHASSIS, MOBILITY, pairingError } from '../src/shared/parts.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import type { Design } from '../src/shared/types.ts';
import { inWorker } from './support/pool.ts';
import { checkDesign, fills, type Float } from './support/turretseat.ts';

/** chassis the check skips (rebuilt separately) */
const SKIP = new Set<string>();

const only = process.env.FLOAT_ONLY?.split(',');
test('every turret on every chassis x mobility sits on something (no floating turrets)', async () => {
  const designs: Design[] = [];
  for (const ch of CHASSIS) {
    if (only ? !only.includes(ch.id) : SKIP.has(ch.id)) continue;
    for (const mob of MOBILITY) {
      if (pairingError(ch.id, mob.id)) continue;
      for (const [f, mounts] of Object.entries(fills(ch, mob.id))) {
        designs.push({ id: `float-${ch.id}-${mob.id}-${f}`, name: f, chassis: ch.id, mobility: mob.id, mounts } as Design);
      }
    }
  }
  if (!only) for (const d of STARTER_DESIGNS) if (!SKIP.has(d.chassis)) designs.push(d);
  // ~100 independent builds: deal them out in small batches to worker threads (one per core)
  const batches = Array.from({ length: Math.ceil(designs.length / 4) }, (_, i) => designs.slice(i * 4, i * 4 + 4));
  const mod = new URL('./support/turretseat.ts', import.meta.url);
  const res = await Promise.all(batches.map((b) => inWorker<{ bad: Float[]; log: string[] }>(mod, 'checkDesigns', b)));
  for (const r of res) for (const l of r.log) console.log(l);
  const bad = res.flatMap((r) => r.bad);
  assert.equal(bad.length, 0, `floating turrets:\n${bad.map((b) => `  ${b.key} turret ${b.turret} (${b.mod}, r ${b.r}) at ${b.base.join(',')}: ${b.gap} cells of air under it`).join('\n')}`);
});

test('the support check catches a lifted or side-shifted turret (negative control)', () => {
  const d = { id: 'float-ctl', name: 'ctl', chassis: 'warden', mobility: 'treads', mounts: ['autocannon', 'mg'] } as Design;
  assert.equal(checkDesign(d).length, 0);
  assert.equal(checkDesign(d, (u) => { u.turrets[0].yaw.position.y += 0.35; }).length, 1, 'lifted turret');
  assert.equal(checkDesign(d, (u) => {
    // The nominal width excludes overhanging armor. Clear the actual edge
    // with the entire sampling ring, including the inboard support probe.
    const t = u.turrets[0];
    const edge = new THREE.Box3().setFromObject(u.root, true).max.z;
    const target = t.yaw.getWorldPosition(new THREE.Vector3());
    target.z = edge + t.r;
    t.yaw.position.copy(t.yaw.parent!.worldToLocal(target));
  }).length, 1, 'turret beside the hull');
});

const { buildUnit } = await import('../src/client/proto3d/units3d.ts');
const { fireOffsets, drawnSeats } = await import('../src/shared/mountgeo.ts');

test('starter gun pivots follow the shared placement including pods on a rotating host', () => {
  for (const design of STARTER_DESIGNS) {
    const seats = drawnSeats(design);
    // Torso builders supply their own trunnion transforms (firepoints.test.ts).
    if (seats.flying || seats.torso) continue;
    const u = buildUnit(design, 0);
    u.root.updateMatrixWorld(true);
    const offsets = fireOffsets(design);
    let k = 0;
    for (const [i, id] of design.mounts.entries()) {
      if (!id) continue;
      const t = u.turrets[k++];
      const p = t.yaw.getWorldPosition(new THREE.Vector3());
      if (seats.twin && i === seats.hero) p.z += t.pitch.position.z;
      assert.ok(Math.abs(p.x - offsets[i].x) < 1e-6 && Math.abs(p.z - offsets[i].y) < 1e-6, design.id);
      assert.ok(Math.abs(t.r - seats.r[i]) < 1e-6, design.id);
    }
  }
});

test('forearm weapons clear the torso in height and stay readable beside a heavy dorsal mount', () => {
  for (const chassis of ['strider', 'warlord']) {
    const u = buildUnit({ id: chassis, name: '', chassis, mobility: chassis === 'strider' ? 'legs' : 'titanlegs', mounts: chassis === 'strider' ? ['railgun', 'mg', 'mg'] : ['railgun', 'mg', 'mg', null] }, 0);
    const [top, left, right] = u.turrets;
    assert.ok(top.yaw.position.y > left.yaw.position.y);
    assert.ok(left.r > 0.2);
    assert.equal(left.r, right.r);
  }
});

test('empty decks retain their socket covers without creating ghost weapons', () => {
  for (const chassis of ['warden', 'strider', 'goliath', 'titan']) {
    const ch = CHASSIS.find(c => c.id === chassis)!;
    const u = buildUnit({ id: chassis, name: '', chassis, mobility: 'legs', mounts: ch.mounts.map(() => null) }, 0);
    assert.equal(u.turrets.length, 0);
    const bounds = new THREE.Box3().setFromObject(u.root);
    assert.ok(Number.isFinite(bounds.max.y) && bounds.max.y > 0);
  }
});

test('paired guns share a traverse bearing and retain individual recoil groups at both camera scales', async () => {
  const { withDetail } = await import('../src/client/proto3d/geo.ts');
  for (const detail of [1, 0.5]) {
    const d = { id: 'pair', name: 'pair', chassis: 'striker', mobility: 'spider', mounts: ['mlrs', 'mlrs', null] };
    const [a, b] = withDetail(detail, () => buildUnit(d, 0)).turrets;
    assert.equal(b.host, 0);
    assert.equal(b.coupled, true);
    const muzzle = (t: typeof a) => t.muzzles[0].getWorldPosition(new THREE.Vector3());
    const first = muzzle(a), second = muzzle(b);
    const off = fireOffsets(d);
    assert.ok(Math.abs(first.y - second.y) < 1e-6);
    assert.ok(Math.abs(second.z - first.z - (off[1].y - off[0].y)) < 1e-6);
    a.yaw.rotation.y = Math.PI / 2;
    assert.ok(Math.abs(muzzle(b).x - muzzle(a).x - (second.z - first.z)) < 1e-6);
    const before = muzzle(a);
    b.recoil.position.x -= 0.15;
    assert.ok(before.distanceTo(muzzle(a)) < 1e-6);
  }
});

test('a shoulder and one wrist refit as mirrored weapons with the sensor on the freed shoulder', () => {
  for (const chassis of ['strider', 'warlord']) {
    const d = { id: chassis, name: chassis, chassis, mobility: chassis === 'strider' ? 'legs' : 'titanlegs',
      mounts: chassis === 'strider' ? ['atgm', 'atgm', 'sensor'] : ['cannon', 'cannon', 'sensor', 'targeting'] };
    const [a, b, utility] = buildUnit(d, 0).turrets;
    assert.equal(a.r, b.r);
    assert.equal(a.yaw.position.y, b.yaw.position.y);
    assert.equal(a.yaw.position.z, -b.yaw.position.z);
    assert.ok(utility.yaw.position.y > a.yaw.position.y);
    assert.equal(fireOffsets(d)[0].y, a.yaw.position.z);
  }
});
