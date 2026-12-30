import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import { smartDeploy } from '../src/shared/smartdeploy.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import type { Design } from '../src/shared/types.ts';

const starter = (name: string) => STARTER_DESIGNS.find(d => d.id === 'starter-' + name)!;
const drone: Design = { id: 'gl', name: 'Scout drone', chassis: 'drone', mobility: 'rotor', mounts: ['grenade'] };
const side = (d: Design, n: number) => ({ designs: [d], units: smartDeploy([{ d, n }]) });

for (const shooter of [starter('barrage'), drone]) {
  test(shooter.name + ' catches braking scouts with the first grenade volley', () => {
    for (const n of [1, 3]) {
      const b = new Battle({ seed: 1, sides: [side(shooter, n), side(starter('buzzsaw'), 2 * n)] });
      let impacts = 0;
      while (!b.done && b.tick < 220 && !impacts) {
        b.step();
        for (const e of b.events) {
          if (e.t !== 'explode' || e.moduleId !== 'grenade') continue;
          const gap = Math.min(...b.units.filter(u => u.side === 1).map(u => Math.hypot(e.x - u.x, e.y - u.y)));
          assert.ok(gap <= e.radius, 'opening round led beyond the screen by ' + gap);
          impacts++;
        }
        if (impacts) assert.ok(b.events.some(e => e.t === 'hit' && e.moduleId === 'grenade'));
      }
      assert.ok(impacts > 0);
    }
  });
}

test('only direct grenade approaches to a firing stop lose their full intercept lead', () => {
  const b = new Battle({ seed: 11, sides: [{ designs: [], units: [] }, { designs: [], units: [] }] });
  const add = (side: 0 | 1, d: Design, x: number, y: number) =>
    b['ints'][b.spawnBlock(side, 1, d, 1, [{ x, y }])[0]];
  const grenade = add(0, starter('barrage'), 48, 52);
  const scout = add(1, starter('buzzsaw'), 48, 43);
  const flank = add(0, starter('barrage'), 57, 43);
  const gnash = add(1, starter('ripper'), 48, 43);
  const other = add(0, { id: 'train', name: 'Train', chassis: 'centipede',
    mobility: 'treads', mounts: ['barrage', 'barrage', null, null] }, 48, 52);
  const aim = (target: typeof scout, gun = grenade) =>
    b['aimPoint'](gun, gun.wpns[0]!, target.u, gun.u.x, gun.u.y);
  const intercept = (target: typeof scout, gun = grenade) => {
    const p = aim(target, gun);
    const dt = Math.hypot(p.x - gun.u.x, p.y - gun.u.y) / gun.wpns[0]!.def.projectileSpeed!;
    assert.ok(Math.abs(p.x - target.u.x - target.lvx * dt) < 1e-7);
    assert.ok(Math.abs(p.y - target.u.y - target.lvy * dt) < 1e-7);
  };
  scout.goal = gnash.goal = grenade.u.id;
  scout.lvy = 4.5;
  gnash.lvy = 6;
  assert.equal(aim(scout).y, scout.u.y);
  scout.u.y = 41.5;
  const finalStride = aim(scout).y - scout.u.y;
  assert.ok(finalStride > 0 && finalStride < 1);
  scout.u.y = 43;
  intercept(gnash);
  intercept(scout, other); // The Barrage Cannon is separate from Riot Barrage's grenade launchers.
  scout.stance = 'charge';
  intercept(scout);
  scout.stance = 'advance';
  scout.goal = flank.u.id;
  scout.lvx = 4.5;
  scout.lvy = 0;
  intercept(scout);
});
