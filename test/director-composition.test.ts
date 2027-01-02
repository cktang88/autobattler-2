import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BattleDirector } from '../src/client/render3d/director.ts';
import { Crossfire } from '../src/client/render3d/crossfire.ts';
import type { SimUnit } from '../src/shared/sim/types.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { FOV, pitchAt } from '../src/client/render3d/view3d.ts';
import type { Battle } from '../src/shared/sim/battle.ts';

const actor = (id:number,x:number,y:number,size:number,side=0) => ({
  id,x,y,side,stats:{size,speed:0},alive:true,hitFlash:0,cloaked:false,
  flying:false,moving:false,mounts:[{target:-1}],
});
type Actor = ReturnType<typeof actor>;
const span = 60; // 96-cell battlefield fitted to the short screen edge

test('deck-height shots hide rear-rank pips unless the player requests status',()=>{
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    lowTake:0,altHeld:false,alwaysShowHealth:false,
  });
  assert.equal(view.showMarkers(),true);
  view.lowTake=.85;
  assert.equal(view.showMarkers(),false);
  view.altHeld=true;
  assert.equal(view.showMarkers(),true);
  view.lowTake=0;
  view.director={};
  view.altHeld=false;
  assert.equal(view.showMarkers(),false);
  view.alwaysShowHealth=true;
  assert.equal(view.showMarkers(),true);
});

const hulls = [
  [0,0,0,0,0,0],[-.35,.38,0,.37,-.35,.35],[-.88,.9,0,.8,-.64,.64],
  [-1.38,2.22,0,1.12,-.84,.84],[-2.48,3.49,0,2.37,-1.96,1.89],[-5.11,7.85,0,9.1,-4.98,4.98],
] as const;

function camera(units: Actor[], onDistance?:()=>void) {
  const battle = {units} as unknown as Battle;
  const lens = new BattleDirector(false,{
    span:()=>span, distance:f=>{ onDistance?.(); return f/(2*Math.tan(FOV*Math.PI/360)); },
    hull:id=>hulls[units[id].stats.size], wrecks:()=>[],
  });
  return (dt=.05) => lens.shot(battle,0,dt)!;
}

function firstTake(units: Actor[], onDistance?:()=>void) {
  const next = camera(units,onDistance);
  units[0].hitFlash = 1;
  for (let n=0;n<141;n++) next();
  units[0].hitFlash = 0;
  units[1].hitFlash = 1;
  return next;
}

test('a narrow flank pan holds the artillery and its barrel from the push-in to the wide end',()=>{
  const gun = actor(1,48,48,3);
  const next = firstTake([actor(0,12,80,1),gun,actor(2,48,28,1,1)]);
  gun.mounts[0].target = 2;
  let movement = 0, last = 0;
  for (let n=0;n<140;n++) {
    const shot = next();
    assert.equal(shot.cut,n===0);
    const half = .8*Math.max(shot.minField,span/shot.zoom);
    const right = Math.sin(shot.yaw);
    // Along the line of fire, positive local x projects toward -right.
    const centre = (gun.y-shot.y)*right;
    const hull = Math.abs(centre+1.38*right)+.84*Math.abs(Math.cos(shot.yaw));
    assert.ok(hull<half && Math.abs(centre-2.22*right)<half);
    if (n) movement += Math.abs(shot.y-last);
    last = shot.y;
  }
  assert.ok(movement>1.5);
});

test('a broad pan past a pair of walkers stays low when both are outside the sightline',()=>{
  const lead = actor(0,48,45,2);
  lead.mounts[0].target = 1;
  const next = camera([lead,actor(1,48,36,1,1),actor(2,57.6,45.1,5,1),actor(3,38.4,45.1,5,1)]);
  assert.equal(next().minPitch,0);
});

test('two parked Skyguards exchanging fire hold both flanks between the walking titans',()=>{
  // The close exchange in the 546-unit Bastion fight at tick 642.
  const lead=actor(1,46.04,41.46,2), target=actor(2,50.09,50.89,2,1);
  const giants=[actor(3,48.94,32.97,5,1),actor(4,47.79,57.93,5),
    actor(5,37.39,40.37,4,1),actor(6,61.1,50.34,4)];
  let calls=0;
  const next=firstTake([actor(0,12,80,1),lead,target,...giants],()=>calls++);
  lead.mounts[0].target=2;
  target.mounts[0].target=1;
  const start=next(), checked=calls;
  assert.ok(start.cut && span/start.zoom<9 && start.minPitch<.48);
  const right = (s:typeof start, u:Actor) => (u.x-s.x)*Math.cos(s.yaw)+(u.y-s.y)*Math.sin(s.yaw);
  let shot=start;
  for(let i=0;i<135;i++) {
    const f=span/shot.zoom, d=f/(2*Math.tan(FOV*Math.PI/360));
    const p=shot.pitch??shot.minPitch;
    for(const tank of [lead,target]) {
      const depth=-(tank.x-shot.x)*Math.sin(shot.yaw)+(tank.y-shot.y)*Math.cos(shot.yaw);
      const half=.8*f*(1-(depth*Math.cos(p)+(.8-shot.lift)*Math.sin(p))/d);
      assert.ok(Math.abs(right(shot,tank))+.9<half,'one hull left the frame');
    }
    for (const titan of giants.slice(0,2))
      assert.ok(Math.abs(right(shot,titan))>.8*f+3,'the camera framed a leg');
    assert.equal(shot.minPitch,start.minPitch);
    if (i>0) assert.equal(shot.cut,false);
    shot=next();
  }
  assert.equal(calls,checked,'clearance should be planned at the cut');
  assert.ok(shot.zoom>start.zoom*1.1 && Math.abs(shot.yaw-start.yaw)>.3);
});

test('a tracking move can show the horizon even while opening wide, then close at wheel height',()=>{
  const lead=actor(0,48,57,2), enemy=actor(1,48,43,2,1);
  lead.moving=true;
  const next=camera([lead,enemy]);
  const start=next();
  assert.ok(start.pitch!<FOV*Math.PI/360 && start.pitch!<pitchAt(start.zoom,true));
  assert.ok(start.lift>0);
  let last=start;
  for(let i=0;i<138;i++){
    const shot=next();
    assert.ok(!shot.cut && Math.abs(shot.pitch!-last.pitch!)<.004);
    last=shot;
  }
  assert.ok(last.pitch!<.14 && last.zoom>1.6*start.zoom);
});

test('a wall behind the opening or the last defender changes the camera side before it forces a climb',()=>{
  const lead=actor(0,48,56,2), other=actor(1,48,46,2,1);
  const scene={
    hull:()=>hulls[2], span:()=>span, distance:(f:number)=>f*1.74, wrecks:()=>[],
    perimeter:(_x:number,_y:number,dx:number)=>dx>0?.91:0,
  };
  const director=new BattleDirector(false,scene);
  const start=director.shot({units:[lead,other]} as unknown as Battle,0,.05)!;
  assert.ok(Math.sin(start.yaw)>0 && start.pitch!<.3);
  const defender=lead as unknown as SimUnit, shooter=other as unknown as SimUnit;
  const exchange=new Crossfire({defender,shooter},scene,0);
  for(const age of [0,1,3,5.9]){
    const s=exchange.shot(defender,shooter,age);
    assert.ok(Math.sin(s.yaw)>0 && s.minPitch<.3);
    assert.equal(s.cut,age===0);
  }
});

test('a return volley between the last two vehicles continues the same camera move',()=>{
  const fighters=[actor(0,42,45,2),actor(1,54,45,2,1)].map(u=>({
    ...u,hp:100,maxHp:100,design:{chassis:'bulwark'},mounts:[{target:-1,flash:0}],
  }));
  const b={units:fighters,projectiles:[]} as unknown as Battle;
  const d=new BattleDirector(false,{span:()=>span,distance:f=>f*1.8,hull:()=>hulls[2],wrecks:()=>[]});
  fighters[0].mounts[0].target=1;
  let last=d.shot(b,0,.05)!;
  assert.ok(last.cut);
  for(let i=1;i<=260;i++){
    if(i===114){
      fighters[0].mounts[0].target=-1;
      fighters[1].mounts[0].target=0;
    }
    const s=d.shot(b,0,.05)!;
    assert.ok(!s.cut && Math.abs(s.yaw-last.yaw)<.01 && Math.abs(s.field-last.field)<.25);
    if(i===165)assert.ok(s.yaw!==last.yaw,'the extended shot still moves');
    last=s;
  }
  fighters[1].cloaked=true;
  fighters[1].x=91;
  assert.ok(d.shot(b,0,.05)!.x<60,'a hidden participant cannot pull the lens');
});

test('after the collapse, pan to the adjacent defender but cut to a distant exchange',()=>{
  for(const offset of [2,32]){
    const units=[actor(0,42,45,2),actor(1,54,45,2,1),actor(2,54+offset,45,2,1)].map(u=>({
      ...u,hp:100,maxHp:100,design:{chassis:'warden'},mounts:[{target:-1,flash:0}],
    }));
    const b={units,projectiles:[]} as unknown as Battle;
    const d=new BattleDirector(false,{distance:f=>f*1.8,hull:()=>hulls[2],wrecks:()=>[]});
    units[0].mounts[0].target=1;
    for(let i=0;i<70;i++)d.shot(b,0,.05);
    units[1].alive=false;
    units[0].mounts[0].target=2;
    const held=d.shot(b,0,.05)!;
    let last=held,cuts=0;
    for(let i=0;i<53;i++){
      const s=d.shot(b,0,.05)!;
      if(s.cut)cuts++;
      if(offset===2){
        assert.ok(Math.abs(s.yaw-last.yaw)<.06);
        assert.ok(Math.hypot(s.x-last.x,s.y-last.y)<.3);
      }
      last=s;
    }
    assert.equal(cuts,offset===2 ? 0 : 1);
    assert.ok(last.x>held.x+.5);
  }
});

test('choosing Action Cam leaves the saved overhead setting intact when returning to manual control',()=>{
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    cam:{},camAt:[],tiltOn:false,
  });
  assert.equal(view.angled,false);
  view.setDirector(true);
  assert.equal(view.angled,true);
  assert.equal(view.tilted,false);
  view.setDirector(false);
  assert.equal(view.angled,false);
});

test('a duel needs visible opponents, a clear flank and a stationary line of fire at the cut',()=>{
  function setup(blocked:boolean,moving=false) {
    const lead=actor(1,48,41,2), target=actor(2,48,51,2,1);
    const walls=[actor(3,42,46,5,1),actor(4,54,46,5,1)];
    for(const wall of walls) wall.cloaked=!blocked;
    const next=firstTake([actor(0,12,80,1),lead,target,...walls]);
    lead.mounts[0].target=2;
    target.mounts[0].target=1;
    target.moving=moving;
    return {next,target};
  }
  assert.equal(setup(true).next().lift,0);
  assert.equal(setup(false,true).next().lift,0);
  const a=setup(false), b=setup(false);
  assert.equal(a.next().lift,.4);
  assert.equal(b.next().lift,.4);
  a.target.cloaked=true;
  a.target.x=78;
  for(let i=0;i<110;i++) assert.deepEqual(a.next(),b.next());
});

test('a moving Raider firing past a dying Skyguard gets a clear shoulder shot',()=>{
  // Bastion at tick 642 after suppression. The Skyguard dies five ticks
  // later, too soon to carry even the shortest take.
  const skyguard=Object.assign(actor(1,46.57,41.45,2,1),{hp:2.77,maxHp:619});
  const raider=actor(2,79.68,44.71,1,1), target=actor(3,71.6,54.1,2);
  const next=firstTake([actor(0,12,80,1),skyguard,raider,target,actor(4,52.7,46.7,1)]);
  skyguard.mounts[0].target=4;
  raider.moving=true;
  Object.assign(raider.mounts[0],{target:target.id,flash:.4});
  const start=next();
  assert.ok(start.cut && start.x>73 && start.x<80);
  const f=span/start.zoom;
  assert.ok(f<7 && start.lift>0,'the approaching shooter should fill the foreground');
  const right=(a:Actor)=>(a.x-start.x)*Math.cos(start.yaw)+(a.y-start.y)*Math.sin(start.yaw);
  assert.ok(right(raider)*right(target)<0,'the firing line should cross the shot');
  for(let i=0;i<57;i++){
    if(i===5) skyguard.alive=false;
    raider.x-=.06;
    raider.y+=.03;
    const shot=next();
    assert.ok(!shot.cut && shot.zoom>=start.zoom);
    assert.ok(Math.hypot(shot.x-raider.x,shot.y-raider.y)<3.2);
  }
});

test('a continuous move out of a hull-constrained zoom does not kick when the cap releases',()=>{
  let probes=0;
  const next = firstTake([actor(0,44,52,5),actor(1,49,50,2)],()=>{probes++;});
  const start = next(), count=probes;
  assert.ok(!start.cut && count>0);
  for (let i=0;i<5;i++) assert.deepEqual(next(0),start);
  let last = 0;
  for (let n=0;n<52;n++) {
    const shot = next();
    assert.ok(!shot.cut);
    const zoom = Math.min(shot.zoom,span/shot.minField);
    if (n) assert.ok(Math.abs(Math.log(zoom/last))<.08);
    last = zoom;
  }
  assert.equal(probes,count);
  assert.ok(last>15);
});

test('a tall walker between the camera positions prevents a fly-through only when visible',()=>{
  const handoff = (cloaked:boolean) => firstTake([
    actor(0,30,48,2),actor(1,48,48,2),{...actor(2,36,59,5,1),cloaked},
  ])();
  assert.ok(handoff(false).cut);
  assert.ok(!handoff(true).cut);
});

test('low takes lift above a drone swarm once, leaving a lone aircraft or a hidden swarm alone',()=>{
  const angle = 2.284;
  const drones = (count:number,cloaked=false) => {
    const units = [actor(0,12,82,1),actor(1,48,48,4)];
    for (const sign of [-1,1]) for (let i=0;i<count;i++) {
      const r = 3+1.3*i;
      const flight = actor(units.length,48+sign*r*Math.sin(angle),48+r*Math.cos(angle),1,1);
      units.push({...flight,flying:true,cloaked});
    }
    const next = firstTake(units);
    const low = next();
    assert.ok(low.field>0);
    for (const u of units) if (u.flying) u.y=10;
    for (let i=0;i<90;i++) assert.equal(next().minPitch,low.minPitch);
    return low.minPitch;
  };
  assert.equal(drones(1),0);
  assert.equal(drones(4,true),0);
  const rise = drones(4);
  assert.ok(rise>=.05 && rise<.15);
});

test('a stopped firing platform can resume its advance during a low shot',()=>{
  const angle = 2.284;
  const lead = actor(1,48,60,5);
  lead.stats.speed = .85;
  const other = actor(2,48-41*Math.sin(angle),60+41*Math.cos(angle),5,1);
  other.moving = true;
  other.stats.speed = .85;
  const next = firstTake([actor(0,14,85,1),lead,other]);
  const shot = next();
  assert.ok(shot.field>0 && shot.yaw< -2);
});

test('a low exchange opens down the gun line, keeps its clear orbit and closes back on the firing mount',()=>{
  for (const viewer of [0,1] as const) for(const aspect of [1,.36]) {
    const lead=actor(1,48,58,4,viewer), opponent=actor(2,48,46,1,1-viewer);
    const units=[actor(0,12,85,1,viewer),lead,opponent];
    const battle={units} as unknown as Battle;
    const distance=(f:number)=>f/(2*aspect*Math.tan(FOV*Math.PI/360));
    const lens=new BattleDirector(false,{distance,hull:id=>hulls[units[id].stats.size],wrecks:()=>[]});
    const next=()=>lens.shot(battle,viewer,.05)!;
    units[0].hitFlash=1;
    for(let n=0;n<141;n++)next();
    units[0].hitFlash=0;
    lead.mounts[0].target=2;
    const start=next();
    assert.ok(start.cut && start.field>0);
    const s=viewer ? -1:1;
    const orbit=Math.sign(s*Math.sin(start.yaw));
    let prev=start;
    for(let i=1;i<=139;i++){
      // The take is planned once. A cloak, a move to the opposite
      // flank and an idle gun cannot drag the lens around.
      if(i===12){opponent.cloaked=true;opponent.y=74;}
      if(i===32)lead.mounts[0].target=-1;
      const shot=next(), d=distance(shot.field);
      assert.ok(!shot.cut && shot.field>0);
      assert.ok(Math.abs(shot.field-prev.field)<.018*start.field);
      assert.ok(Math.abs(shot.yaw-prev.yaw)<.006);
      const angle=start.yaw-orbit*.036*i*.05;
      assert.ok(Math.abs(shot.x-s*d*Math.sin(shot.yaw)-(start.x-s*d*Math.sin(angle)))<1e-6);
      assert.ok(Math.abs(shot.y+s*d*Math.cos(shot.yaw)-(start.y+s*d*Math.cos(angle)))<1e-6);
      if(i===77){
        assert.ok(shot.field>1.45*start.field);
        const offset=s*((lead.x-shot.x)*Math.cos(shot.yaw)+(lead.y-shot.y)*Math.sin(shot.yaw));
        assert.ok(orbit*offset>.22*shot.field && orbit*offset<.38*shot.field);
      }
      prev=shot;
    }
    assert.ok(prev.field<1.22*start.field);
  }
});

test('a low shot avoids merging a taller background walker into the gun carriage',()=>{
  const lead=actor(1,48,58,4);
  const yaw=2.41;
  const other=actor(2,48+12*Math.sin(yaw),58-12*Math.cos(yaw),5,1);
  const shot=()=>{
    lead.mounts[0].target=-1;
    lead.hitFlash=0;
    const next=firstTake([actor(0,12,85,1),lead,other,actor(3,48,46,1,1)]);
    lead.mounts[0].target=3;
    return next();
  };
  assert.ok(shot().yaw< -2);
  other.cloaked=true;
  assert.ok(shot().yaw>2,'never reveal a cloaked walker');
  other.cloaked=false;
  other.stats.size=4;
  assert.ok(shot().yaw>2,'retain depth behind the gun if both roofs clear');
});

test('a heavy gun keeps its firing line above overlapping smoke on both low approaches',()=>{
  // Leave a clear flank beside the shooter. Repeated wrecks on the
  // front quarters can cover the bearing for most of a deck-level take.
  const setup=(left:number,right:number,smoke=9,screen=0)=>{
    const lead=actor(1,48,58,4), units=[actor(0,12,85,1),lead,actor(2,48,46,1,1)];
    const wrecks=[left,right].flatMap((n,i)=>Array.from({length:n},(_,j)=>{
      const angle=(i?1:-1)*2.28, distance=3+2*j;
      return {x:lead.x-distance*Math.sin(angle),z:lead.y+distance*Math.cos(angle),S:1,smoke,smoke0:10};
    }));
    if(screen){
      // An extra plume obscures the barrel on one elevated flank but
      // misses the bearing itself. Mirror it to check both approaches.
      const a=screen*1.08, tip=-screen*2.5;
      wrecks.push({x:lead.x-5*Math.sin(a)+tip*Math.cos(a),z:lead.y+5*Math.cos(a)+tip*Math.sin(a),S:1,smoke,smoke0:10});
    }
    const lens=new BattleDirector(false,{span:()=>span,hull:id=>hulls[units[id].stats.size],
      distance:f=>f/(2*Math.tan(FOV*Math.PI/360)),wrecks:()=>wrecks});
    const next=()=>lens.shot({units} as unknown as Battle,0,.05)!;
    units[0].hitFlash=1;
    for(let i=0;i<141;i++)next();
    units[0].hitFlash=0;
    lead.mounts[0].target=2;
    return {start:next(),next,wrecks,lead};
  };
  assert.ok(setup(1,1).start.field>0,'a single plume on each side still allows a low angle');
  assert.ok(setup(3,3,1).start.field>0,'cooling smoke should become transparent');
  assert.ok(setup(1,3).start.yaw< -2,'use the clearer front quarter when available');
  for(const side of [-1,1]){
    const {start}=setup(3,3,9,side);
    assert.ok(start.field===0 && start.yaw*side<0,'shoot past the unmasked barrel');
  }
  const {start,next,wrecks,lead}=setup(3,3);
  assert.ok(start.cut && start.field===0 && start.minField>0);
  assert.ok(Math.abs(start.x-lead.x)<.001 && start.y<lead.y && lead.y-start.y<2);
  wrecks.length=0;
  for(let i=0;i<100;i++){
    const shot=next();
    assert.ok(!shot.cut && shot.field===0);
  }
});
