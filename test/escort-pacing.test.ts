import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import { STARTER_DESIGNS as designs } from '../src/shared/starters.ts';
import { DT } from '../src/shared/sim/types.ts';
import type { Placement } from '../src/shared/types.ts';

function place(name: string, uid: number, y: number): Placement {
  return { designId: designs.find(d => d.name === name)!.id, uid, x: 46, y, level: 1, round: 1 };
}

function convoy(name: string, hold: boolean, reversed = false) {
  const leader = place('Gargantua', 1, 0);
  const screen = { ...place(name, 2, 7), escort: 1, hold };
  const b = new Battle({ seed: 9, sides: [
    { designs, units: reversed ? [screen, leader] : [leader, screen] },
    { designs, units: [{ ...place('Ironclad', 3, 15), stance: 'holdPos' }] },
  ] });
  const squad = b.units.filter(u => u.side === 0);
  const anchor = reversed ? squad.pop()! : squad.shift()!;
  return { b, squad, anchor };
}

for (const [name, hold] of [['Buzzsaw', true], ['Buzzsaw', false], ['Lancer', true],
  ['Hornet', false], ['Tankbuster', false], ['Field Medic', false]] as const) {
  test(`${name} escorts keep rolling with a slow titan (formation ${hold})`, () => {
    const { b, squad, anchor } = convoy(name, hold);
    for (let i = 0; i < 90; i++) b.step();
    const y = anchor.y, start = squad.map(u => u.y);
    for (let i = 0; i < 90; i++) {
      b.step();
      assert.ok(anchor.moving);
      for (const u of squad) assert.ok(u.moving, `guard ${u.id} stopped at tick ${b.tick}`);
    }
    const travel = y - anchor.y;
    assert.ok(travel > 3);
    for (const [i, u] of squad.entries()) {
      assert.ok(Math.abs(start[i] - u.y - travel) < 0.7, 'guard keeps station');
    }
  });
}

for (const reversed of [false, true]) {
  test(`escort paces a stopping and restarting partner in either update order (reversed ${reversed})`, () => {
    const { b, anchor, squad: [guard] } = convoy('Field Medic', false, reversed);
    for (let i = 0; i < 100; i++) b.step();
    anchor.para = anchor.maxHp * 2;
    let previous = guard.odometer;
    let speed = 0;
    for (let i = 0; i < 75; i++) {
      if (i === 40) anchor.para = 0;
      b.step();
      const next = (guard.odometer - previous) / DT;
      if (i > 0) assert.ok(Math.abs(next - speed) < 0.45, `speed jumped from ${speed} to ${next}`);
      if (i === 36) assert.ok(next < 0.05, 'stopped when the leader stopped');
      previous = guard.odometer;
      speed = next;
    }
    assert.ok(speed > 0.7 && speed < 1, 'back at marching pace');
  });
}
