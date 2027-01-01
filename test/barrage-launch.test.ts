import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, Vector3 } from 'three';
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { Rig } from '../src/client/render3d/units-adapter.ts';
import { barrageFlash } from '../src/client/render3d/barrage.ts';
import type { Fx3D } from '../src/client/render3d/fx3d.ts';
import { DT, type SimProjectile } from '../src/shared/sim/types.ts';
import { MODULE_BY_ID } from '../src/shared/parts.ts';

test('a live ballistic release advances on every shutter of its first tick without restarting a split or a replay', () => {
  const view = Object.assign(Object.create(FieldView3D.prototype), {
    curP: new Map(), prevP: new Map(), bu: new Map(),
  });
  for (const moduleId of ['grenade', 'mortar', 'firebomb', 'barrage', 'clusterhow', 'doomsday', 'howitzer']) {
    const travel = MODULE_BY_ID.get(moduleId)!.projectileSpeed! * DT / 10;
    const start = moduleId === 'grenade' ? 1.1 : 0;
    const p = { id: 5, kind: 'arc', moduleId, sx: 0, sy: 3, tx: 10, ty: 3, arcH: 1.4,
      x: 10 * travel, y: 3, z: (start + 5.6 * travel) * (1 - travel), progress: travel };
    view.curP.set(p.id, p);
    for (const alpha of [0, .1, .35, .7, 1]) {
      view.alpha = alpha;
      const sample = view.projPos(p), q = travel * alpha;
      assert.ok(Math.abs(sample.progress - q) < 1e-6, moduleId);
      assert.ok(Math.abs(sample.x - 10 * q) < 1e-6, moduleId);
      assert.ok(Math.abs(sample.z - (start + 5.6 * q) * (1 - q)) < 1e-6, moduleId);
    }
    view.alpha = .25;
    assert.equal(view.projPos({ ...p, bomblet: true }), p);
    p.progress = .7;
    assert.equal(view.projPos(p), p);
  }
});

test('the common recoil bed fires three jets and three tandem pairs into the six original lanes', () => {
  for (const chassis of ['centipede', 'siegeplat']) for (const far of [false, true]) {
    const mounts = chassis === 'centipede' ? ['barrage', 'barrage'] : ['barrage'];
    const model = buildFoundryUnit({ id: chassis, name: chassis, chassis, mobility: 'treads', mounts }, 0, far, () => new Mesh());
    model.root.scale.setScalar(foundryScale(model.S));
    model.root.updateMatrixWorld(true);
    const rig = { root: model.root, turrets: model.turrets,
      muzzleWorld: Rig.prototype.muzzleWorld, muzzleDir: Rig.prototype.muzzleDir } as Rig;
    for (const mount of mounts.keys()) {
      const bodies: Vector3[] = [], flashes: Vector3[] = [];
      let lights = 0;
      const noop = () => {};
      const fx = {
        lod: 1, hdr: 1, trail: noop, shadow: noop,
        proj: {
          begin: noop, end: noop, round: noop,
          shell: (_kind: string, x: number, y: number, z: number) => bodies.push(new Vector3(x, y, z)),
        },
        emitters: {
          lights: { pulse: () => lights++ }, spill: noop,
          alpha: { emit: noop }, add: { emit: noop }, windX: 0, windZ: 0,
          tongue(x: number, y: number, z: number, dx: number) {
            if (dx > .5) flashes.push(new Vector3(x, y, z));
          },
        },
      };
      const view = Object.assign(Object.create(FieldView3D.prototype), {
        fx, time: 1, _lastFrameDt: 1 / 60, bu: new Map([[1, { posed: true, rig }]]),
        curP: new Map(), prevP: new Map(), projRec: new Map(), lastBarrel: new Map(),
        shotBarrels: new Map([[10, 0]]), shotN: new Map(), clusterPts: [],
        unitHeight: () => .42, teamOf: () => 0, offscreen: () => false,
      });
      const lips = [0, 1, 2].map(i => rig.muzzleWorld(mount, new Vector3(), i) as Vector3).sort((a, b) => a.z - b.z);
      barrageFlash(fx as unknown as Fx3D, rig, mount, .025, .76);
      assert.equal(lights, 1);
      assert.deepEqual(flashes, lips);
      const rounds: SimProjectile[] = Array.from({ length: 6 }, (_, i) => ({
        id: 10 + i, shot: 10, src: 1, side: 0, mount, moduleId: 'barrage', kind: 'arc', angle: 0,
        x: .6, y: 0, z: .22, sx: 0, sy: 0, tx: 15, ty: (i - 2.5) * .65, total: 15, progress: .04,
      }));
      for (const p of rounds) view.curP.set(p.id, p);
      for (let step = 0; step <= 6; step++) {
        bodies.length = 0;
        view.alpha = step / 6;
        view.time += DT / 6;
        view.syncProjectiles(rounds, new Map());
        if (!step) assert.deepEqual(bodies, lips);
        // At 120 Hz the second shell of a larger pair is still inside
        // the tube on the first shutter. Never draw two casings in one place.
        if (step >= 3) assert.equal(bodies.length, 6);
        let index = 0;
        for (let i = 0; i < 6; i += 2) {
          const lead = bodies[index++], second = view.projRec.get(11 + i);
          assert.ok(Math.abs(lead.z - lips[i / 2].z) < .02);
          if (step) assert.ok(lead.x > lips[i / 2].x);
          if (rounds[i].progress * view.alpha < second.k0) continue;
          const rear = bodies[index++];
          assert.ok(lead.x > rear.x + second.length);
          assert.ok(Math.abs(rear.z - lips[i / 2].z) < .02);
        }
        assert.equal(index, bodies.length);
      }
      for (const progress of [.1, .2, .3]) {
        for (const p of rounds) p.progress = progress;
        bodies.length = 0;
        view.syncProjectiles(rounds, new Map());
        for (let i = 0; i < 6; i += 2) {
          const span = bodies[i].distanceTo(bodies[i + 1]);
          assert.ok(span > view.projRec.get(10 + i).length, 'one casing would clip the other');
        }
      }
      for (const p of rounds) p.progress = 1;
      bodies.length = 0;
      view.syncProjectiles(rounds, new Map());
      assert.equal(bodies.length, 6);
      for (let i = 0; i < 6; i++) assert.deepEqual(bodies[i].toArray(), [15, .15, rounds[i].ty]);
    }
  }
});
