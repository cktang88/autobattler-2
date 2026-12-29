import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BattleDirector } from '../src/client/render3d/director.ts';
import { ELEV, FOV, pitchAt } from '../src/client/render3d/view3d.ts';
import type { Battle } from '../src/shared/sim/battle.ts';

test('close combat framing keeps the top ray below the horizon and deployment stays high', () => {
  assert.equal(pitchAt(1, true), ELEV);
  assert.ok(pitchAt(10, true) < pitchAt(10));
  for (let z = 1; z < 20; z += .1) {
    assert.ok(pitchAt(z, true) > FOV * Math.PI / 360);
    assert.ok(pitchAt(z, true) <= pitchAt(z - .1, true));
  }
});

test('director holds a take, rotates leads, and drops a subject when it cloaks', () => {
  const units = [0, 1].map(id => ({
    id, x: 30 + 36 * id, y: 40, stats: { size: 3 }, side: id, alive: true,
    hitFlash: 0, mounts: [{ target: 1 - id }], cloaked: false,
  }));
  const b = { units } as unknown as Battle;
  const camera = new BattleDirector();
  for (let i = 0; i < 70; i++) assert.ok(camera.shot(b, 0, .1)!.x < 48);
  for (let i = 0; i < 3; i++) camera.shot(b, 0, .1);
  assert.ok(camera.shot(b, 0, .1)!.x > 48);
  units[1].cloaked = true;
  assert.equal(camera.shot(b, 0, .1)!.x, 30);
  units[0].alive = false;
  assert.equal(camera.shot(b, 0, .1), null);
});

test('large foreground hulls change the approach only when visible', () => {
  const lead = { id: 0, side: 0, x: 48, y: 50, alive: true, stats: { size: 5 }, hitFlash: 0, mounts: [] };
  const blocker = { ...lead, id: 1, side: 1, x: 52, y: 59, cloaked: false };
  const b = { units: [lead, blocker] } as unknown as Battle;
  assert.ok(new BattleDirector().shot(b, 0, .05)!.yaw > 0);
  blocker.cloaked = true;
  assert.ok(new BattleDirector().shot(b, 0, .05)!.yaw < 0);
});

test('a clear second take tracks the flank and leaves lead room for the gun', () => {
  const units = [0, 1].map(id => ({
    id, x: 30 + 36 * id, y: 40, stats: { size: 3 }, side: id, alive: true,
    hitFlash: 0, mounts: [{ target: 1 - id }], cloaked: false,
  }));
  const b = { units } as unknown as Battle;
  const camera = new BattleDirector();
  const wide = camera.shot(b,0,.1)!;
  for (let i=0; i<72; i++) camera.shot(b,0,.1);
  const flank = camera.shot(b,0,.1)!;
  assert.ok(flank.zoom > wide.zoom*1.7 && flank.zoom < wide.zoom*2);
  assert.ok(flank.x > 64 && flank.x < 66);
  assert.ok(Math.abs(flank.yaw + Math.PI/2) > 1);
});

test('the cover walker gets a low front quarter only when its approach is clear',()=>{
  const lead = { id:0, side:0, x:48, y:50, alive:true, stats:{size:4}, design:{chassis:'broodmother'}, hitFlash:0, mounts:[] };
  const units=[lead];
  const battle={units} as unknown as Battle;
  const lens=()=>new BattleDirector(true).shot(battle,0,.05)!;
  assert.equal(new BattleDirector().shot(battle,0,.05)!.lift,0);
  assert.equal(lens().lift,1.3);
  assert.ok(lens().yaw>2);
  units.push({...lead,id:1,x:44,y:45,design:{chassis:'goliath'}});
  assert.ok(lens().yaw < -2);
  units.push({...lead,id:2,x:52,y:45,design:{chassis:'goliath'}});
  assert.equal(lens().field,0);
})
