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

test('director holds a take, rotates leads and never follows a cloaked subject', () => {
  const units = [0, 1].map(id => ({
    id, x: 30 + 36 * id, y: 40, stats: { size: 3 }, side: id, alive: true,
    hitFlash: 0, mounts: [{ target: 1 - id }], cloaked: false,
  }));
  const b = { units } as unknown as Battle;
  const camera = new BattleDirector();
  for (let i = 0; i < 70; i++) assert.ok(camera.shot(b, 0, .1)!.x < 48);
  for (let i = 0; i < 3; i++) camera.shot(b, 0, .1);
  const before = camera.shot(b, 0, .1)!;
  assert.ok(before.x > 48);
  const reference = new BattleDirector();
  for (let i=0; i<74; i++) reference.shot(b,0,.1);
  units[1].cloaked = true;
  for (let n=0; n<26; n++) {
    units[1].x = 1 + n;
    const coast = camera.shot(b,0,.1)!;
    units[1].x = 90 - n;
    assert.deepEqual(coast,reference.shot(b,0,.1));
    assert.equal(coast.cut,false);
    assert.ok(coast.zoom < before.zoom);
  }
  for (let n=0; n<4; n++) camera.shot(b,0,.1);
  assert.ok(camera.shot(b,0,.1)!.x < 48);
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
  const start = camera.shot(b,0,.1)!;
  for (let i=0; i<68; i++) camera.shot(b,0,.1);
  const wide = camera.shot(b,0,.1)!;
  assert.ok(wide.zoom > start.zoom*1.6);
  for (let i=0; i<3; i++) camera.shot(b,0,.1);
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

test('a low take rides a witnessed collapse through deck contact, never a lost cloak',()=>{
  const distance=(f:number)=>f/(2*Math.tan(FOV*Math.PI/360));
  for(const witnessed of [true,false]){
    const b=cast([actor(0,48,70),actor(1,43,40)]);
    const wreck={id:1,x:43,z:40,S:5,smoke:15,smoke0:15,damage:{landAt:.73,age:0}};
    const lens=new BattleDirector(false,{hull:()=>kronos,distance,wrecks:()=>[wreck]});
    const open=nextTake(lens,b);
    assert.ok(open.field>0);
    for(let i=0;i<40;i++)lens.shot(b,0,.1);
    // The subject is the second unit. A witnessed impact is eligible
    // for one final push-in. Vanishing first precludes that signal.
    const u=b.units[1];
    if(!witnessed){
      u.side=1;
      u.cloaked=true;
      lens.shot(b,0,.05);
      u.cloaked=false;
    }
    u.alive=false;
    const start=lens.shot(b,0,.05)!;
    let last=start;
    for(let frame=1;frame<=31;frame++){
      const shot=lens.shot(b,0,.05)!;
      if(witnessed) {
        assert.ok(!shot.cut && shot.field<=last.field && shot.lift<=last.lift);
        assert.ok(shot.minPitch>=last.minPitch && shot.lift>last.lift-.17);
        if(frame===18)assert.ok(shot.lift<start.lift*.7 && shot.field<start.field);
      } else if(frame<13)assert.equal(shot.lift,start.lift);
      else if(frame>18)assert.equal(shot.field,0);
      last=shot;
    }
    for(let n=0;n<4;n++)last=lens.shot(b,0,.05)!;
    assert.equal(last.field,0);
  }
});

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

test('losing each new lead on its first frame still leaves three full seconds between cuts',()=>{
  for (const fps of [10,30,60]) {
    const units=Array.from({length:5},(_,id)=>actor(id,id%2 ? 84 : 12,45));
    const camera=new BattleDirector(), b=cast(units);
    let last=-1, leads=0;
    for (let frame=0;frame<fps*14;frame++) {
      const shot=camera.shot(b,0,1/fps)!;
      if (!shot.cut) continue;
      if (last!==-1) assert.ok(frame-last>=3*fps, `${frame-last} frames at ${fps} fps`);
      last=frame;
      const lead=units[leads++];
      assert.ok(Math.abs(shot.x-lead.x)<8);
      if (leads===5) break;
      lead.alive=false;
    }
    assert.equal(leads,5);
  }
});

test('a stationary exchange gets a continuous sweep and zoom, independent of mid-shot retargeting',()=>{
  const units=[0,1].map(id=>({
    ...actor(id,42+12*id,45),side:id,stats:{size:2},mounts:[{target:1-id}],
  }));
  const b={units} as unknown as Battle;
  const camera=new BattleDirector();
  const start=camera.shot(b,0,.05)!;
  let last=start;
  for(let i=1;i<140;i++) {
    if (i===60) units[0].mounts[0].target=-1;
    const shot=camera.shot(b,0,.05)!;
    assert.equal(shot.cut,false);
    assert.ok(shot.x<=last.x && last.x-shot.x<.1);
    assert.ok(shot.zoom>=last.zoom);
    last=shot;
  }
  assert.ok(start.x-last.x>5);
  assert.ok(last.zoom>start.zoom*1.6);
});

test('a mobile firing line earns screen time ahead of a stationary titan',()=>{
  const units=[{...actor(0,12,44),mounts:[{target:2}]},
    {...actor(1,62,44),stats:{size:1,speed:2},moving:true,mounts:[{target:2,flash:.9}]},
    {...actor(2,72,44),side:1,stats:{size:2}}];
  const camera=new BattleDirector();
  const shot=camera.shot({units} as unknown as Battle,0,.05)!;
  assert.ok(shot.x>60);
});

test('a pan across tall foreground hulls gains clearance without revealing hidden blockers',()=>{
  const lead={...actor(0,48,45),stats:{size:2},mounts:[{target:1}]};
  const blockers=[-1,1].map((s,i)=>({...actor(2+i,48+s*6,62),side:1}));
  const b={units:[lead,{...actor(1,48,35),side:1},...blockers]} as unknown as Battle;
  const scene={hull:()=>kronos,distance:()=>24,wrecks:()=>[]};
  const camera=new BattleDirector(false,scene);
  const wide=camera.shot(b,0,.1)!;
  assert.ok(wide.minPitch>35*Math.PI/180);
  for (const unit of blockers) unit.cloaked=true;
  assert.equal(camera.shot(b,0,.1)!.minPitch,wide.minPitch);
  assert.equal(new BattleDirector(false,scene).shot(b,0,.1)!.minPitch,0);
});

test('the advancing line opens ahead of the rear titan and nearby subjects get a continuous handoff',()=>{
  const units=[
    {...actor(0,48,84),moving:true},
    ...[42,54].map((x,i)=>({...actor(i+1,x,54),stats:{size:2},moving:true})),
  ];
  const camera=new BattleDirector(), b={units} as unknown as Battle;
  let frame=camera.shot(b,0,.05)!;
  assert.ok(frame.y<60);
  for(let i=1;i<=180;i++) {
    const next=camera.shot(b,0,.05)!;
    assert.equal(next.cut,false);
    assert.ok(Math.hypot(next.x-frame.x,next.y-frame.y)<.65);
    frame=next;
  }
  assert.ok(frame.x>52);
  const zoom=frame.zoom;
  for(let i=0;i<90;i++) frame=camera.shot(b,0,.05)!;
  assert.ok(frame.zoom<zoom*.73);
});

test('Tug leaves an idle castle for the first wave after three seconds and returns when it fires',()=>{
  const base={...actor(0,24,109),mounts:[{target:-1,flash:0}]};
  const wave={...actor(2,24,27),side:1,alive:false,stats:{size:1}};
  const b={units:[base,{...actor(1,24,6),side:1},wave],cores:[0,1]} as unknown as Battle;
  const camera=new BattleDirector();
  assert.ok(camera.shot(b,0,.05)!.y>90);
  wave.alive=true;
  for(let n=1;n<60;n++)assert.ok(camera.shot(b,0,.05)!.y>90);
  for(let n=0;n<3;n++)camera.shot(b,0,.05);
  assert.ok(camera.shot(b,0,.05)!.y<35);
  assert.ok(new BattleDirector().shot(b,0,.05)!.y<35);
  base.mounts[0].target=2;
  assert.ok(new BattleDirector().shot(b,0,.05)!.y>90);
});
