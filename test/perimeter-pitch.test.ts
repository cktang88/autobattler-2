import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BattleDirector } from '../src/client/render3d/director.ts';
import { perimeterPitch } from '../src/client/render3d/perimeterPitch.ts';
import { ELEV, pitchAt } from '../src/client/render3d/view3d.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';

test('clear views leave the camera and its ground projection unchanged', () => {
  for (const map of ['bastion', 'plains', 'basin', 'steppe'] as const) {
    for (const pitch of [ELEV, Math.PI / 2 - .001]) {
      assert.equal(perimeterPitch(pitch, map, 48, 46, 0, 1, 178, 0), pitch);
    }
    const yaw = .1;
    assert.equal(perimeterPitch(.021, map, 34, 56, -Math.sin(yaw), Math.cos(yaw), 22.27, 1.65), .021);
    // Tracking along the open side of the same flank as the lock test.
    assert.equal(perimeterPitch(-.028, map, 6, 41, 1, 0, 14, 1.3), -.028);
  }
});

test('manual cameras clear the locks, blast doors and outcrops from both ends of the field', () => {
  for (const [map,x,z,dx,dz,zoom,distance,run,roof] of [
    // Distances in cells to actual silhouettes on the central ray.
    ['bastion', 6, 41, -1, 0, 14, 12.73, 8.8, 8.9],
    ['bastion', 44, 85, 0, 1, 12, 14.85, 12.7, 4.9],
    ['steppe', 71, 91, 0, 1, 22, 6.3, 5.9, 2.85],
  ] as const) {
    const requested = pitchAt(zoom, true);
    assert.ok(distance * Math.cos(requested) > run && run * Math.tan(requested) < roof);
    const pitch = perimeterPitch(requested, map, x, z, dx, dz, distance, 0);
    assert.ok(distance * Math.cos(pitch) < run || run * Math.tan(pitch) > roof);
    assert.equal(pitch, perimeterPitch(requested, map, 96-x, 92-z, -dx, -dz, distance, 0));
  }
});

test('an orbit clears the rim and settles back to the low lens without a pitch step', () => {
  const step = .005;
  for (const [x, z, distance] of [[11,55,22.27], [1,1,14], [30,9,56]]) {
    let min = Infinity, max = -Infinity, previous: number | undefined;
    for (let yaw = -Math.PI; yaw <= Math.PI; yaw += step) {
      const pitch = perimeterPitch(-.028, 'bastion', x, z, -Math.sin(yaw), Math.cos(yaw), distance, 1.4);
      if (previous !== undefined) assert.ok(Math.abs(previous-pitch) < step*1.3);
      previous = pitch;
      min = Math.min(min,pitch);
      max = Math.max(max,pitch);
    }
    assert.equal(min, -.028);
    assert.ok(max > .3 && max < Math.PI / 2);
  }
});

test('the director keeps the same Matriarch and low framing on the open side of the wall', () => {
  const b = new Battle({ seed:13, sides:[{ designs:[], units:[] }, { designs:[], units:[] }] });
  const tank = STARTER_DESIGNS.find(d => d.id === 'starter-matriarch')!;
  b.spawnBlock(0,1,tank,2,[{ x:91, y:70 }]);
  b.spawnBlock(1,2,tank,2,[{ x:91, y:22 }]);
  const scene = { hull: () => undefined, distance: () => 9.43, wrecks: () => [] };
  const reference = new BattleDirector(false, scene);
  let checks = 0;
  const camera = new BattleDirector(false, {
    ...scene, perimeter(x, z, dx, dz, distance, height) {
      checks++;
      return perimeterPitch(0, 'bastion', x, z, dx, dz, distance, height);
    },
  });
  let low = 0;
  for (let tick = 1; tick <= 271; tick++) {
    b.step();
    const old = reference.shot(b, 0, .05)!;
    const shot = camera.shot(b, 0, .05)!;
    if (!shot.field) continue;
    low++;
    assert.deepEqual({ ...shot, yaw: old.yaw }, old);
    assert.ok(Math.sin(old.yaw) < 0 && Math.sin(shot.yaw) > 0);
  }
  assert.ok(low > 100);
  assert.equal(checks, 2); // One comparison at the cut, no switching mid-take.
});
