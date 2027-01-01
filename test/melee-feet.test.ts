import test from 'node:test';
import assert from 'node:assert/strict';
import { rangeRig } from '../scripts/3d/arsenal.ts';
import { serviceFits } from '../scripts/3d/service-fits.ts';
import { assaultRig } from '../src/shared/assault.ts';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { isMeleeOnly } from '../src/shared/stats.ts';
import { castleDesign } from '../src/shared/tug.ts';
import type { Design } from '../src/shared/types.ts';

function duel(attacker: Design, victim: Design, bearing: number, freeze = 0) {
  const b = new Battle({seed:13, sides:[{designs:[], units:[]}, {designs:[], units:[]}]});
  b.spawnBlock(0, 1, attacker, 1, [{x:48 + 6 * Math.cos(bearing), y:46 + 6 * Math.sin(bearing)}]);
  b.spawnBlock(1, 2, victim, 1, [{x:48, y:46}], freeze);
  b.units[0].angle = bearing - Math.PI;
  return b;
}

test('every legal head-on assault reaches Titan armor before its first swing', () => {
  const titan = rangeRig('titan', [null, null, null, 'reactive']);
  for (const fit of serviceFits.filter(isMeleeOnly)) {
    const b = duel(fit, titan, Math.PI / 2);
    const [u, t] = b.units;
    const label = fit.chassis + '/' + fit.mounts.join(',');
    let hits = 0;
    while (!b.done && !hits && b.tick < 100) {
      // Combat precedes locomotion, separation and hammer impulse.
      const {x, y, angle} = t, heading = u.angle;
      b.step();
      for (const e of b.events) {
        if (e.t !== 'fire' || e.unit !== u.id) continue;
        assert.equal(e.target, t.id);
        const dx = e.aimX! - x, dy = e.aimY! - y;
        const fore = dx * Math.cos(angle) + dy * Math.sin(angle);
        const side = dy * Math.cos(angle) - dx * Math.sin(angle);
        // Measured outer extents of the two planted shoes at tool level.
        assert.ok(Math.abs(side) >= 1.90 && Math.abs(side) <= 3.73, label + ' struck between the feet');
        assert.ok(side > 0 ? fore >= -1.31 && fore <= 1.52 : fore >= -1.92 && fore <= .90, label);
        assert.ok(Math.cos(e.angle - heading) >= Math.cos(assaultRig(fit.chassis)!.arc), label);
        const limit = fit.chassis === 'scout' ? .63 : fit.chassis === 'mantis' ? 1.51 :
          fit.chassis === 'arachnid' ? 1.72 : e.moduleId === 'hammer' ? 2.10 : 1.90;
        assert.ok(Math.hypot(e.aimX! - e.x, e.aimY! - e.y) <= limit, label + ' out of stroke');
        if (!MODULE_BY_ID.get(e.moduleId)!.splash)
          assert.ok(b.events.some(h => h.t === 'hit' && h.unit === t.id && h.x === e.aimX && h.y === e.aimY), label);
        hits++;
      }
    }
    assert.equal(hits, fit.mounts.filter(Boolean).length, label + ' stalled');
  }
});

test('a turning walker cannot keep an old foot in reach', () => {
  const b = duel(rangeRig('crab', ['drill', 'plateM']), rangeRig('titan', ['annihilator']), Math.PI / 2, 15);
  const [u, t] = b.units;
  while (!b.done && b.tick < 100 && !b.events.some(e => e.t === 'fire' && e.unit === u.id)) b.step();
  assert.equal(u.mounts[0].target, t.id);
  t.angle = Math.atan2(u.y - t.y, u.x - t.x);
  b.step();
  assert.equal(u.mounts[0].target, -1);
  while (!b.done && b.tick < 200 && !b.events.some(e => e.t === 'fire' && e.unit === u.id)) b.step();
  assert.ok(b.events.some(e => e.t === 'fire' && e.unit === u.id && e.target === t.id));
});

test('the fixed Scout bumper stops at the outer sole before the Titan reaches its wheels',()=>{
  const b=duel(rangeRig('scout',['ram']),rangeRig('titan',[null,null,null,'reactive']),Math.PI/2);
  const [u,t]=b.units;
  while(!b.done && b.tick<80){
    const {x,y,angle}=t,dx=u.x-x,dy=u.y-y;
    b.step();
    const shot=b.events.find(e=>e.t==='fire' && e.unit===u.id);
    if(!shot || shot.t!=='fire')continue;
    const fore=dx*Math.cos(angle)+dy*Math.sin(angle);
    const toe=(shot.aimX!-x)*Math.cos(angle)+(shot.aimY!-y)*Math.sin(angle);
    assert.ok(fore-1.45>.42,'front axle crossed the rubber toe');
    assert.ok(Math.abs(toe-1.45)<1e-5);
    return;
  }
  assert.fail('Scout did not reach the toe');
});

test('a tug castle uses its pedestal even though it borrows the Monolith chassis', () => {
  const b = duel(rangeRig('scout', ['ram']), castleDesign('hmg'), Math.PI / 2, 10);
  b.setRadius(1, 3.5);
  while (!b.done && b.tick < 60 && !b.events.some(e => e.t === 'fire' && e.unit === 0)) b.step();
  assert.ok(b.events.some(e => e.t === 'fire' && e.target === 1 && e.aimX === 48 && e.aimY === 46));
});

test('short and long tools can round the hull from a flank or the rear', () => {
  for (const id of ['titan', 'lance', 'monolith', 'warlord', 'scorpion', 'broodmother', 'citadel', 'arachne']) {
    for (const fit of [rangeRig('scout', ['ram']), rangeRig('mantis', ['shockprod', 'shockprod']),
      rangeRig('arachnid', [null, 'chainsaw']), rangeRig('crab', ['drill'])]) {
      // At 213.75° the tracked drill can point straight at a Lance
      // shoe. Forcing a tangent there made it pivot back and forth.
      for (const degrees of [0, 105, 180, 213.75, 270]) {
        const b = duel(fit, rangeRig(id, []), degrees * Math.PI / 180);
        while (!b.done && b.tick < 130 && !b.events.some(e => e.t === 'fire')) b.step();
        assert.ok(b.events.some(e => e.t === 'fire' && e.unit === 0 && e.target === 1),
          `${fit.chassis} stalled approaching ${id} at ${degrees} degrees`);
      }
    }
  }
});
