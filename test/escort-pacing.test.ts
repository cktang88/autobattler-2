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
    assert.ok(Math.abs(speed - anchor.stats.speed) < 0.02, 'back at marching pace');
  });
}

test('a short-range guard settles at its leash instead of reversing every tick', () => {
  const { b, squad: [guard], anchor } = convoy('Gnasher', false);
  const foe = b.units.find(u => u.side === 1)!;
  anchor.para = anchor.maxHp * 2;
  foe.para = foe.maxHp * 2;
  foe.x = guard.x = anchor.x;
  foe.y = anchor.y - 11.8;
  guard.y = anchor.y - 5;
  const { x, y } = anchor;
  const distances = [];
  for (let i = 0; i < 120; i++) {
    b.step();
    assert.ok(Math.hypot(anchor.x - x, anchor.y - y) < 0.02, 'rear guards clear the parked leader');
    if (i > 80) distances.push(Math.hypot(guard.x - anchor.x, guard.y - anchor.y));
  }
  assert.ok(Math.min(...distances) > 6, 'the guard advanced');
  assert.ok(Math.max(...distances) - Math.min(...distances) < 0.02, 'no oscillation at the leash');
});

test('a wide escort screen marches on its wheels and its outer files can still engage', () => {
  // Two 8-by-2 ranks, a forward file and the same flank deployment as
  // the stress battle. They physically cannot share one small circle.
  const wing = (name: string, uid: number, x: number, y: number) =>
    ({ ...place(name,uid,y), x, spacing: 1, escort: 1, hold: true });
  const b = new Battle({ seed: 5, sides: [
    { designs, units: [
      { ...place('Bulwark',1,5), x: 86 }, wing('Torchbug',2,73,0),
      wing('Buzzsaw',3,88,0), wing('Torchbug',4,81,7),
    ] },
    { designs, units: [{ ...place('Gargantua',5,2), x: 8 }] },
  ] });
  const [lead,...guards] = b.units.filter(u=>u.side===0);
  const left = guards.reduce((a,u)=>a.x<u.x?a:u);
  const initial = lead.y;
  let travel=0, slide=0, reverse=0, yaw=0;
  for (let k=0;k<155;k++) {
    const previous = guards.map(({x,y,angle})=>({x,y,angle}));
    b.step();
    if (k<65) continue;
    for (const [i,u] of guards.entries()) {
      const p=previous[i], dx=u.x-p.x, dy=u.y-p.y;
      travel+=Math.hypot(dx,dy);
      slide+=Math.abs(dx*Math.sin(u.angle)-dy*Math.cos(u.angle));
      reverse+=Math.max(0,-dx*Math.cos(u.angle)-dy*Math.sin(u.angle));
      yaw+=Math.abs(Math.atan2(Math.sin(u.angle-p.angle),Math.cos(u.angle-p.angle)));
    }
  }
  assert.ok(initial-lead.y>7 && travel>4*guards.length, 'the screen advances');
  assert.ok(slide/travel<.08, `sideways travel ${slide/travel}`);
  assert.ok(reverse/travel<.02, `backwards travel ${reverse/travel}`);
  assert.ok(yaw/guards.length<.4, `heading corrections ${yaw/guards.length}`);
  assert.ok(lead.x-left.x>10, 'outer guard retained its deployed wing');
  let responded=false;
  while(!b.done && b.tick<620 && left.alive) {
    b.step();
    if (left.mounts.some(m=>m.target>=0) || Math.hypot(lead.x-left.x,lead.y-left.y)<8) {
      responded=true;
      break;
    }
  }
  assert.ok(responded,'outer guard stayed out of the fight');
});

test('a reversing guard waits for a sustained forward march before making a half turn', () => {
  const {b,anchor,squad:[u]}=convoy('Lancer',true);
  const driver=b['ints'][u.id], lead=b['ints'][anchor.id];
  driver.escUnit=anchor.id;
  u.x=40; u.y=40; u.angle=Math.PI/2;
  lead.px=45; lead.py=40; lead.pa=-Math.PI/2;
  lead.paceY=-1;
  driver.trackSpeed=-1;
  // Replay the same local command while the leader briefly changes
  // direction. The translation is correct in either gear.
  for(let k=0;k<38;k++){
    b.tick++;
    u.x=40; u.y=40;
    b['follow'](driver,lead,-5,0,.42);
    if(k<10){
      assert.ok(u.y<40,'kept pace in reverse');
      assert.equal(u.angle,Math.PI/2);
    }
  }
  assert.ok(Math.sin(u.angle)<-.99,'turned to drive forward on a long march');
});

test('a guard can back into its rear station after an intercept without showing its back',()=>{
  const {b,anchor,squad:[u]}=convoy('Lancer',true);
  const driver=b['ints'][u.id],lead=b['ints'][anchor.id];
  driver.escUnit=anchor.id;
  lead.px=45; lead.py=40;
  u.x=40; u.y=37; u.angle=-Math.PI/2;
  b.tick=40; driver.lastIntercept=30;
  b['follow'](driver,lead,-5,3,.42);
  assert.equal(u.angle,-Math.PI/2);
  assert.ok(u.y>37);
});

test('a slow or parked escort keeps its wheels planted until another guard crowds its hull', () => {
  const {b,squad:[a,c]}=convoy('Torchbug',true);
  const A=b['ints'][a.id], B=b['ints'][c.id];
  A.sepMin=B.sepMin=2;
  a.odometer=c.odometer=10;
  function separate(d:number,speed:number) {
    a.x=40; c.x=40+d;
    a.y=c.y=40;
    A.lvy=-speed; B.lvy=-1.5;
    b['rebuildHash']();
    b['separate']();
    return c.x-a.x;
  }
  for(const speed of [0,.3,.65]) {
    separate(1.84,speed);
    assert.equal(a.x,40,'a small station error should not push a slow guard sideways');
    assert.ok(separate(.5,speed)>1,'restore clearance at actual contact');
  }
  assert.ok(separate(1.84,1.5)>1.84,'keep the wider interval when marching');
});
