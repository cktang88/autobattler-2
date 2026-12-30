// Compare the editor's unscaled fireOffsets against each resting pitch pivot,
// including legacy fits and starter equipment. Some torso seats use medians
// (scripts/3d/torso-seats.ts). The Titan test below compares articulated
// pivots against the simulation's exact stationOffsets at battlefield scale.
//   node test/firepoints.test.ts          (scripts/3d/mount-drift.ts prints the per-weapon table)

import { test } from 'node:test';
import assert from 'node:assert/strict';

const ctx2d: unknown = new Proxy({}, {
  get(_t, k) {
    if (k === 'getImageData') return (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) });
    if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => ({ addColorStop() {} });
    if (k === 'measureText') return () => ({ width: 10 });
    return () => {};
  },
  set() { return true; },
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d }) };

const THREE = await import('three');
const { buildUnit } = await import('../src/client/proto3d/units3d.ts');
const { fireOffsets, drawnSeats } = await import('../src/shared/mountgeo.ts');
const { CHASSIS, MODULES, MODULE_BY_ID } = await import('../src/shared/parts.ts');
const { stationOffsets } = await import('../src/shared/sim/stations.ts');
const { serviceFits } = await import('../scripts/3d/service-fits.ts');
const { foundryScale } = await import('../src/client/proto3d/foundry/index.ts');
const { withDetail } = await import('../src/client/proto3d/geo.ts');
const { STARTER_DESIGNS } = await import('../src/shared/starters.ts');
import type { Design, MountClass } from '../src/shared/types.ts';

/** cells a weapon's sim firing point may sit from its drawn trunnion (torso seats are medians over many fits) */
const MAX = 1.0;
const RK: Record<MountClass, number> = { S: 1, M: 2, L: 3, XL: 4 };

function designs(): Design[] {
  const out: Design[] = [...STARTER_DESIGNS];
  const weapons = MODULES.filter((m) => m.kind === 'weapon');
  for (const c of CHASSIS) {
    for (const mob of c.mobility ?? ['wheels']) for (let s = 0; s < 3; s++) {
      out.push({ id: `${c.id}-${mob}-${s}`, name: '', chassis: c.id, mobility: mob, mounts: c.mounts.map((cls, i) => {
        const fit = MODULES.filter((m) => RK[m.mount] <= RK[cls]), wf = weapons.filter((m) => RK[m.mount] <= RK[cls]);
        const r = (i * 7 + s * 13 + s * s * 3) % 11;
        return r === 10 ? null : r < 7 ? wf[(i * 5 + s * 17) % wf.length]!.id : fit[(i * 7 + s * 13) % fit.length]!.id;
      }) });
    }
  }
  return out;
}

test('weapons fire from where the 3D model draws them', () => {
  const v = new THREE.Vector3(), bad: string[] = [];
  let n = 0;
  for (const d of designs()) {
    if (drawnSeats(d).flying) continue;
    const u = buildUnit(d, 0);
    u.root.updateMatrixWorld(true);
    const offs = fireOffsets(d);
    let k = 0;
    d.mounts.forEach((id, i) => {
      if (!id || !offs[i]) return;
      const t = u.turrets[k++];
      if (!t || MODULE_BY_ID.get(id)?.kind !== 'weapon') return;
      v.setFromMatrixPosition(t.pitch.matrixWorld);
      const dist = Math.hypot(v.x - offs[i]!.x, v.z - offs[i]!.y);
      n++;
      if (dist > MAX) bad.push(`${d.chassis}/${d.mobility} [${d.mounts.join(',')}] mount ${i} ${id}: ${dist.toFixed(2)} cells off`);
    });
  }
  assert.ok(n > 300, `checked ${n} weapons`);
  assert.deepEqual(bad, []);
});

test('all Titan wrist, jaw and flak fits keep their field pivots in comparison mode', () => {
  // The comparison renderer used to put the capital gun on the other
  // shoulder and carry the jaw cannon on a pauldron, several cells off its pin.
  const v = new THREE.Vector3();
  let n = 0;
  for (const d of serviceFits) {
    if (d.chassis !== 'titan') continue;
    const u = withDetail(.5, () => buildUnit(d, 0));
    u.root.scale.setScalar(foundryScale(u.S));
    u.root.updateMatrixWorld(true);
    const offsets = stationOffsets(d, u.S);
    let k = 0;
    d.mounts.forEach((id, slot) => {
      if (!id) return;
      const t = u.turrets[k++], label = d.mounts.join(',')+' at '+slot;
      assert.ok(t?.muzzles.length, label);
      const p = offsets[slot];
      v.setFromMatrixPosition(t.pitch.matrixWorld);
      assert.ok(Math.hypot(v.x-p.x, v.z-p.y)<1e-6, label);
      n++;
    });
    assert.equal(k, u.turrets.length);
  }
  assert.ok(n >= 100, `checked ${n} Titan weapons`);
});
