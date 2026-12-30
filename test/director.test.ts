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

// Kronos with the Annihilator at rest, in field cells. A moving barrel
// shouldn't change the zoom in the middle of the take.
const kronos = [-5.11,7.85,0,7.94,-4.98,4.98] as const;
const actor = (id:number, x:number, y:number) => ({
  id, side:0, x, y, alive:true, stats:{size:5}, mounts:[], hitFlash:0, cloaked:false,
});
const cast = (units:ReturnType<typeof actor>[]) => ({units}) as unknown as Battle;
const nextTake = (camera:BattleDirector,b:Battle) => {
  camera.shot(b,0,.1);
  for (let n=0; n<70; n++) camera.shot(b,0,.1);
  return camera.shot(b,0,.1)!;
};

test('director fits a tall turret once per take and cuts across long sight lines',()=>{
  const b=cast([actor(0,48,70), actor(1,43,40)]);
  let reads=0;
  const lens=new BattleDirector(false,{
    hull:()=>{reads++;return kronos;},distance:f=>f/(2*Math.tan(FOV*Math.PI/360)),wrecks:()=>[],
  });
  const wide=lens.shot(b,0,.1)!;
  assert.ok(wide.minField>kronos[3] && wide.lift>0);
  for(let n=0;n<70;n++) assert.equal(lens.shot(b,0,.1)!.cut,false);
  const low=lens.shot(b,0,.1)!;
  assert.ok(low.cut && low.field>kronos[3]);
  // Both the track and the top of a raised sight still fit when
  // the trunnion is three cells closer to the viewer.
  const height=low.field-6*Math.tan(FOV*Math.PI/360);
  assert.ok(low.lift-height*.5<0 && low.lift+height*.5>kronos[3]);
  // A depressed cannon raises its stock above the resting hull.
  assert.ok(low.lift + .5*low.field - 2*Math.tan(FOV*Math.PI/360) > 1.22*kronos[3]);
  const samples=reads;
  for(let n=0;n<40;n++) {
    const f=lens.shot(b,0,.1)!;
    assert.equal(f.field,low.field);
    assert.equal(f.lift,low.lift);
    assert.equal(f.cut,false);
  }
  assert.equal(reads,samples);
});

test('portrait orbit checks beyond the desktop lens while respecting cloak and spent smoke',()=>{
  const lead=actor(1,48,60), yaw=2.28;
  const along=(n:number)=>({x:lead.x-n*Math.sin(yaw),z:lead.y+n*Math.cos(yaw)});
  const distant=along(34), blocker={...actor(2,distant.x,distant.z),side:1};
  const b=cast([actor(0,48,89),lead,blocker]);
  const wreck={...along(10),S:4,smoke:0,smoke0:8};
  const shot=(range:number)=>nextTake(new BattleDirector(false,{
    hull:()=>kronos,distance:()=>range,wrecks:()=>[wreck],
  }),b);
  assert.ok(shot(20).yaw>2);
  assert.ok(shot(59).yaw< -2);
  blocker.cloaked=true;
  assert.ok(shot(59).yaw>2);
  wreck.smoke=7;
  assert.ok(shot(59).yaw< -2);
  wreck.smoke=0;
  assert.ok(shot(59).yaw>2);
});

test('the Matriarch opening keeps the authored lens and eased entry with rig data available',()=>{
  const hero={...actor(0,48,50),stats:{size:4},design:{chassis:'broodmother'}};
  const b=cast([hero]);
  const camera=new BattleDirector(true,{hull:()=>kronos,distance:()=>48,wrecks:()=>[]});
  const shot=camera.shot(b,0,.05)!;
  assert.equal(shot.field,4.6);
  assert.equal(shot.lift,1.3);
  assert.equal(shot.cut,false);
});

test('a low take can see over a short hull until it jumps',()=>{
  const lead=actor(1,48,60), yaw=2.28;
  const scout={...actor(2,lead.x-12*Math.sin(yaw),lead.y+12*Math.cos(yaw)),
    stats:{size:2},leap:0};
  const b=cast([actor(0,48,89),lead,scout]);
  const shot=()=>nextTake(new BattleDirector(false,{
    hull:id=>id===scout.id ? [-1,1,0,.84,-1,1] : kronos,
    distance:()=>23,wrecks:()=>[],
  }),b);
  assert.ok(shot().yaw>2);
  scout.leap=.9;
  assert.ok(shot().yaw< -2);
});

test('opposing columns need clearance for the full take, including travel from behind the lens',()=>{
  const stats={size:5,speed:.8}, yaw=2.28;
  const lead={...actor(1,48,60),stats,moving:true};
  const incoming={...actor(2,lead.x-35*Math.sin(yaw),lead.y+35*Math.cos(yaw)),stats,moving:false};
  const b=cast([{...actor(0,48,89),hitFlash:1},lead,incoming]);
  const shot=()=>nextTake(new BattleDirector(false,{
    hull:()=>kronos,distance:()=>23,wrecks:()=>[],
  }),b);
  assert.ok(shot().yaw>2);
  incoming.moving=true;
  assert.ok(shot().yaw< -2);
});
