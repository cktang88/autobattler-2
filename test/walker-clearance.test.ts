import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { CHASSIS } from '../src/shared/parts.ts';
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts';
import { layGun } from '../src/client/render3d/fireControl.ts';

for (const [chassis, mobility, ...guns] of [
  ['arachne', 'spider', 'annihilator', 'avenger'],
  ['monolith', 'titanlegs', 'avenger', 'cannon'],
  ['lance', 'titanlegs', 'massdriver', 'cannon'],
  ['lance', 'megatracks', 'massdriver', 'cannon'],
  ['titan', 'titanlegs', 'massdriver', 'avenger'],
  ['citadel', 'megatracks', 'annihilator', 'annihilator', 'cannon', 'cannon'],
]) test(chassis + ' ' + mobility + ' main and auxiliary guns clear their chassis and one another on approach', () => {
  const mounts = CHASSIS.find(c => c.id === chassis)!.mounts.map((_, i) => guns[i] ?? null);
  for (const far of [false, true]) {
    const rig = buildFoundryUnit({ id: chassis, name: chassis, chassis, mobility, mounts }, 0, far, () => new T.Mesh());
    rig.root.scale.setScalar(foundryScale(rig.S));
    rig.root.updateMatrixWorld(true);
    assert.equal(rig.turrets.length, guns.length);
    const obstructions = rig.turrets.map(gun => {
      const self = new Set<T.Object3D>();
      gun.yaw.traverse(part => self.add(part));
      const others: T.Mesh[] = [];
      rig.root.traverse(part => {
        if (part instanceof T.Mesh && !self.has(part)) others.push(part);
      });
      return others;
    });
    // A low, moving target passing across the nose. Aim all guns first,
    // so the other barrel is in its firing pose during collision checks.
    const sweep = chassis === 'citadel' || chassis === 'titan' ? [-.6, -.45, 0, .45, .6] : [-.45, 0, .45];
    for (const range of [8, 11, 16]) for (const yaw of sweep) {
      const target = new T.Vector3(range * Math.cos(yaw), .42, range * Math.sin(yaw));
      for (const gun of rig.turrets) layGun(gun, gun.yaw.parent!.matrixWorld, target, 0);
      rig.root.updateMatrixWorld(true);
      for (const [i, gun] of rig.turrets.entries()) {
        const tip = gun.muzzles[0].matrixWorld;
        const axis = new T.Vector3().setFromMatrixColumn(tip, 0).normalize();
        const muzzle = new T.Vector3().setFromMatrixPosition(tip);
        assert.ok(target.clone().sub(muzzle).normalize().dot(axis) > .99999);
        // Trace from the trunnion plane through the actual bore. Starting
        // at the muzzle alone would miss a barrel buried in a deck plate.
        const pivot = gun.pitch.getWorldPosition(new T.Vector3());
        const start = muzzle.clone().addScaledVector(axis, pivot.sub(muzzle).dot(axis));
        const ray = new T.Raycaster(start, axis, 0, start.distanceTo(target));
        const hit = ray.intersectObjects(obstructions[i], false)[0];
        assert.ok(!hit, `${mounts[i]} through ${hit?.object.name}, range ${range}, yaw ${yaw}, far ${far}`);
      }
    }
  }
});
