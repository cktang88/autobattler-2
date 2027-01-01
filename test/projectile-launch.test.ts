import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Matrix4, Mesh, Vector3 } from 'three';
import { rangeRig } from '../scripts/3d/arsenal.ts';
import { foundryEnabled, setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { UnitLayer } from '../src/client/render3d/units-adapter.ts';
import { Battle } from '../src/shared/sim/battle.ts';
import { FIELD_W, FIELD_H } from '../src/shared/grid.ts';
import type { SimProjectile } from '../src/shared/sim/types.ts';
import { Fx3D, SHELL_PAT, type ShellLook } from '../src/client/render3d/fx3d.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';

// Run the production projectile pass with a small recording FX sink. A shot
// may first be seen several ticks downrange, after bank, traverse and recoil.
function scene(flying = false) {
  const rounds: number[][] = [], launches: Parameters<Fx3D['launch']>[] = [];
  const noop = () => {};
  const proj = { begin: noop, end: noop, body: noop, shell: noop, streak: noop, exhaust: noop,
    round: (...args: number[]) => rounds.push(args) };
  const emitters = { alpha: {emit:noop}, lights:{pulse:noop}, windX:0, windZ:0 };
  const fx = { proj, emitters, glow: noop, arcs: noop, trail: noop, shadow: noop, lod: 1, hdr: 1, launch: (...args: Parameters<Fx3D['launch']>) => launches.push(args) };
  const rig = {
    flying, radius: 1, root: { position: new Vector3() },
    muzzleWorld: (_: number, out: Vector3, tube: number) => out.set(4, 6, 8 + tube),
    muzzleDir: (_: number, out: Vector3) => out.set(.8, -.6, 0),
    nextBarrel: () => 2,
    kick: noop, spent: noop,
  };
  const view = Object.assign(Object.create(FieldView3D.prototype), {
    fx, time: 1, _lastFrameDt: 1/60, bu: new Map([[1, { posed: true, rig }]]),
    curP: new Map(), prevP: new Map(), projRec: new Map(), lastBarrel: new Map([[16, 3]]),
    shotBarrels: new Map([[10, 0], [11, 1]]), shotN: new Map(), clusterPts: [],
    unitHeight: () => 1.5, teamOf: () => 0, offscreen: () => false, muzzleQueue: [],
  });
  const fire = (...ps: SimProjectile[]) => {
    view.syncProjectiles(ps, new Map());
    return view.projRec.get(ps[0].id);
  };
  return { rounds, launches, fire, view };
}

const projectile = (kind: SimProjectile['kind'], moduleId: string, id = 10): SimProjectile => ({
  id, kind, moduleId, side: 0, src: 1, mount: 0, shot: id, aimUnit: 2,
  x: 9, y: 6, z: 0, progress: .25, angle: 0, tx: 10, ty: 8,
});

test('concurrent fast rounds start their actual tracer at each selected muzzle and aim down to body height', () => {
  const { rounds, fire } = scene();
  const first = projectile('bullet', 'hmg'), second = projectile('bullet', 'hmg', 11);
  const r = fire(first, second);
  assert.deepEqual(rounds[0].slice(0,3), [4,6,8]);
  assert.deepEqual(rounds[2].slice(0,3), [4,6,9]);
  assert.ok(Math.abs(r.dy + .6) < 1e-7);
  assert.ok(Math.abs((rounds[0][4] - 6) / (rounds[0][3] - 4) + .75) < 1e-7);
  assert.equal(rounds[0][10],0); // even the soft cap has no room behind the liner
  first.progress = .625;
  fire(first);
  assert.deepEqual([r.px,r.lastH,r.py], [7,3.75,8]);
  for (const [x,y,z,hx,hy,hz,,,,,slack] of rounds.slice(4)) {
    assert.deepEqual([hx,hy,hz],[r.px,r.lastH,r.py]);
    assert.ok(Math.abs(Math.hypot(x-4,y-6,z-8)-slack)<1e-6);
  }
});

test('automatic weapons expose individual rounds up to contact, including after the flash has gone out', () => {
  for (const moduleId of ['mg','hmg','twinmg','minigun','ac20','ac40']) {
    const { view, rounds, fire }=scene();
    view.spin=new Map();
    const p=projectile('bullet',moduleId);
    const rec=fire(p);
    assert.ok(rec.tracer,moduleId);
    for (const progress of [.251,.45,.62,.875,.99]) {
      view.time+=.04;
      p.progress=progress;
      rounds.length=0;
      fire(p);
      assert.equal(rounds.length,2,moduleId);
      for (const [x,y,z,hx,hy,hz,,r,g,b,slack] of rounds) {
        assert.deepEqual([hx,hy,hz],[rec.px,rec.lastH,rec.py]);
        assert.ok(x>=4-1e-6 && y<=6+1e-6 && z===8 && hz===8);
        assert.ok(hx>x && hx-x<1.13 && r>g && g>b,moduleId);
        assert.ok(Math.abs(Math.hypot(x-4,y-6,z-8)-slack)<1e-6,moduleId);
      }
      assert.equal(view.fx.proj.side,undefined);
    }
  }
});

test('a lost aircraft keeps its height on the shot that left while it was alive', () => {
  const { view, fire } = scene();
  const actor = view.bu.get(1);
  actor.rig.nextBarrel = () => 0;
  actor.posed = false;
  view.offscreen = () => true;
  view.handleEvent({t:'fire', unit:1, mount:0, moduleId:'mg', x:4, y:8, angle:0,
    aimX:10, aimY:8, target:2, shot:10}, new Map());
  // The camera cuts to the shooter while another hit removes its target.
  assert.equal(view.muzzleQueue.length, 0);
  actor.posed = true;
  view.offscreen = () => false;
  delete view.unitHeight;
  const shot = fire(projectile('bullet', 'mg'));
  assert.equal(shot.hEnd, 1.5);
  assert.ok(new Vector3(shot.dx,shot.dy,shot.dz).angleTo(new Vector3(.8,-.6,0)) < 1e-7);
  const other = fire({...projectile('bullet','mg',11), ty:9});
  assert.equal(other.hEnd, .45);
});

test('joining a burst in flight keeps spacing while a current trigger still starts at its muzzle', () => {
  const { view, fire } = scene();
  const p = {...projectile('bullet','mg',12), sx:2, sy:8, x:7, y:8, progress:.625};
  const late = fire(p);
  assert.ok(late.born < view.time);
  assert.deepEqual([late.px,late.py], [7,8]);
  const early = fire({...p, id:10, shot:10});
  assert.deepEqual([early.px,early.lastH,early.py], [4,6,8]);
  assert.equal(early.born, view.time);
});

test('an elevated rocket rack vents at its visible tube when the ground below is cropped', () => {
  const { launches, fire, view } = scene();
  view.offscreen = (_x: number, _z: number, _margin: number, height = 0) => height < 5;
  fire(projectile('rocket', 'rockets'));
  assert.deepEqual(launches.map(l => l.slice(0, 3)), [[4, 6, 8]]);
});

test('a high muzzle remains in frame above a culled ground contact and keeps its trajectory on re-entry', () => {
  const { rounds, fire, view } = scene();
  const p = projectile('bullet', 'hmg');
  view.offscreen = (_x:number, _z:number, _pad:number, height=0) => height < 5;
  const r = fire(p);
  assert.deepEqual(rounds[0].slice(0,3), [4,6,8]);
  const count = rounds.length;
  p.progress = .625;
  fire(p);
  assert.equal(rounds.length, count);
  assert.deepEqual([r.px,r.lastH,r.py,r.ex,r.ey,r.ez], [7,3.75,8,7,3.75,8]);
  view.offscreen = () => false;
  p.progress = .75;
  fire(p);
  assert.ok(Math.abs(r.dx - .8) < 1e-7 && Math.abs(r.dy + .6) < 1e-7);
});

test('a posed shooter with a culled footprint still cycles the slide and fires from its high muzzle',()=>{
  const {view}=scene();
  let kicked=0;
  view.offscreen=()=>true;
  const actor=view.bu.get(1);
  actor.rig.kick=()=>kicked++;
  const e={t:'fire',unit:1,mount:0,moduleId:'cannon',x:4,y:8,angle:0,aimX:10,aimY:8,target:2,shot:10};
  view.handleEvent(e,new Map());
  assert.equal(kicked,1);
  assert.equal(view.muzzleQueue.length,1);
  assert.equal(view.muzzleQueue[0].barrel,2);
  actor.posed=false;
  view.handleEvent(e,new Map());
  assert.equal(kicked,1);
  assert.equal(view.muzzleQueue.length,1);
});

test('joining after five MLRS tubes have launched keeps the remaining seven individual ejectors',()=>{
  const {view,fire,launches}=scene();
  view.shotBarrels.clear();
  view.bu.get(1).rig.nextBarrel=()=>assert.fail('inferred a cell from visible rounds');
  for(let rackTube=5;rackTube<12;rackTube++){
    const shot=80+rackTube;
    fire({...projectile('rocket','mlrs',shot),shot,rackTube});
  }
  assert.deepEqual(launches.map(l=>l[2]),[13,14,15,16,17,18,19]);
});

test('a rocket salvo shares the first flash tube then advances the rack, including launch pitch', () => {
  const { launches, fire } = scene();
  const a = projectile('rocket','rockets'), b = projectile('rocket','rockets',12);
  a.z = .7;
  const r = fire(a,b);
  assert.deepEqual(launches.map(l => l.slice(0,3)), [[4,6,8],[4,6,10]]);
  assert.equal(launches[0].at(-1), -.6);
  assert.deepEqual([r.px,r.lastH,r.py], [4,6,8]);
  a.x += .02; a.progress += .001;
  fire(a);
  assert.ok(r.px > 4 && r.px < 4.03 && r.lastH < 6 && r.lastH > 5.97);
});

test('the fitted Strider rail vents at its forward shoe while closed AA tubes vent at the lip', async () => {
  const {buildFoundryUnit,foundryScale} = await import('../src/client/proto3d/foundry/index.ts');
  for(const far of [false,true])for(const id of ['guidedrocket','sam','aamissile']){
    const jet=id==='aamissile', chassis=jet?'interceptor':'strider';
    const design={id:chassis,name:chassis,chassis,mobility:jet?'jet':'legs',mounts:[id,null]};
    const rig=buildFoundryUnit(design,0,far,()=>new Mesh());
    const {view,fire,launches}=scene(jet);
    const source=view.bu.get(1).rig;
    source.turrets=rig.turrets;
    source.root.scale=new Vector3().setScalar(foundryScale(rig.S));
    const {motor}=fire(projectile('missile',id));
    const [x,y,z,,,,kind]=launches[0];
    assert.equal(kind,id==='guidedrocket'?'standard':'split');
    const back=new Vector3(4,6,8).sub(new Vector3(x,y,z));
    if(id==='guidedrocket'){
      assert.ok(Math.abs(back.length()/motor.length-.494/1.018)<1e-6);
      assert.ok(back.normalize().dot(new Vector3(.8,-.6,0))>.99999);
    }else assert.equal(back.length(),0);
    assert.equal(motor.plumeLimit,0);
    assert.equal(motor.visible,Number(id==='guidedrocket'));
  }
});

test('clustered pods vent around the cold rocket and MLRS keeps its unlit identification band',()=>{
  for(const id of ['mlrs','rocketL','rockets','incendiary']){
    const {view,fire,launches}=scene();
    const rounds:ShellLook[]=[];
    view.fx.proj.shell=(...args:Parameters<Fx3D['proj']['shell']>)=>rounds.push(args[10]);
    const p=projectile('rocket',id);
    fire(p);
    assert.equal(launches[0][6],'split');
    p.x+=.34;
    p.progress+=.02;
    const {motor}=fire(p);
    assert.equal(motor.plumeLimit,0);
    assert.equal(rounds.length,1);
    assert.equal(rounds[0].pat,id==='mlrs'?SHELL_PAT.mlrs:SHELL_PAT.rocket);
    assert.deepEqual(rounds[0].glow,[0,0,0]);
  }
});

test('the motor case, unfolding vanes and powered plume share the same moving nozzle', () => {
  for (const exposed of [false,true]) {
    const {view,fire,launches}=scene(true);
    const rig=view.bu.get(1).rig;
    const L=.6, D=.06, lip=new Vector3(4,6,8), axis=new Vector3(.8,-.6,0);
    rig.root.scale=new Vector3(1,1,1);
    rig.turrets=[{store:{length:L,diameter:D,exposed}}];
    const p=exposed ? projectile('missile','guidedrocket') : projectile('rocket','rockets');
    const origin=p.x;
    const bodies:number[][]=[], plumes:number[][]=[];
    view.fx.proj.shell=(shape:string,...args:number[])=>{
      assert.equal(shape,'rocket');
      bodies.push(args);
    };
    view.fx.proj.exhaust=(...args:number[])=>plumes.push(args);
    fire(p);
    assert.equal(launches.length,1);
    assert.equal(plumes.length,0);
    assert.equal(bodies.length,Number(exposed));
    for(const d of [.18,.57,L+D,L+3*D,L+8*D]){
      p.x=origin+d;
      p.progress=.25+d*.05;
      view.time+=1/60;
      const {motor,px,lastH,py}=fire(p);
      const b=bodies.at(-1)!;
      const center=new Vector3().fromArray(b);
      const direction=new Vector3().fromArray(b,3);
      assert.equal(b[6],L);
      assert.equal(b[7],D);
      assert.equal(b[11],motor.visible);
      assert.equal(b[12],motor.deployment);
      // The submitted head includes any post-ignition guidance wobble.
      assert.ok(center.clone().addScaledVector(direction,L/2).distanceTo(new Vector3(px,lastH,py))<1e-7);
      if(d<=L+D){
        assert.equal(plumes.length,0);
        assert.ok(direction.dot(axis)>.9999999);
        if (d<L) assert.equal(motor.deployment,0);
        else assert.ok(motor.deployment>0 && motor.deployment<1);
      }else{
        assert.equal(motor.deployment,1);
        const jet=plumes.at(-1)!;
        const tail=new Vector3().fromArray(jet), nozzle=new Vector3().fromArray(jet,3);
        assert.ok(nozzle.distanceTo(center.addScaledVector(direction,-L/2))<1e-7);
        assert.ok(tail.clone().sub(lip).dot(axis)>D);
        assert.ok(nozzle.sub(tail).normalize().dot(direction)>.9999999);
      }
    }
  }
});

test('airborne bombs leave at the casing center and cluster fragments stay at their split', () => {
  const { view, fire } = scene(true);
  const a = projectile('arc','bombs');
  a.z = 1.125;
  const r = fire(a);
  assert.deepEqual([r.px,r.lastH,r.py], [4,6,8]);
  a.progress = .625; a.z = .5625;
  fire(a);
  // The case accelerates after ejection. At half the fall time it is
  // above the linear midpoint and has about two thirds of the drop left.
  const halfway=r.lastH;
  assert.ok(halfway>3.8 && halfway<4.3);
  a.progress=1; a.z=0;
  fire(a);
  assert.ok(halfway-r.lastH>6-halfway);
  assert.ok(Math.abs(r.lastH-Math.max(.066,r.drop.length*.48))<1e-6);
  view.clusterPts.push({ x:9, y:6, t:1, h:2 });
  const fragment = { ...projectile('arc','clusterhow',13), sx:9, sy:6, bomblet:true, z:.4 };
  const c = fire(fragment);
  assert.deepEqual([c.px,c.lastH,c.py], [9,2.02,6]);
});

test('a ventral grenade aimed downward does not acquire a ground mortar loft', () => {
  const { view, fire } = scene(true);
  view.handleEvent({t:'fire', unit:1, mount:0, moduleId:'grenade', x:4, y:8, angle:0, aimX:10, aimY:8, target:2, shot:10}, new Map());
  assert.equal(view.bu.get(1).fireLines[0].arc, false);
  const p = projectile('arc','grenade');
  const r = fire(p);
  p.progress = .5; p.z = 4;
  fire(p);
  assert.ok(r.lastH < 6 && r.dy < 0);
});

test('twin dispensers fall from separate shoes before their contents scatter without cannon flash or recoil', () => {
  for (const moduleId of ['clusterbombs','stuncluster']) {
    const { view, fire } = scene(true);
    const rig = view.bu.get(1).rig;
    rig.kick = () => assert.fail('a gravity store cannot kick like a cannon');
    rig.nextBarrel = () => 1;
    rig.muzzleCount = () => 2;
    rig.root.scale = new Vector3(.8,.8,.8);
    rig.turrets = [{ store: { length: .6, diameter: .1, exposed: true } }];
    const bodies: number[][] = [];
    view.fx.proj.shell = (_:string,...body:number[]) => bodies.push(body);
    view.handleEvent({t:'fire', unit:1, mount:0, moduleId, x:4, y:8, angle:0, aimX:10, aimY:8, target:2, shot:10}, new Map());
    assert.equal(view.muzzleQueue.length, 0);
    const pellets = Array.from({length:12}, (_, i) => ({
      ...projectile('arc',moduleId,10+i), shot:10, z:6, ty:7+i/6, progress:0,
      sx:4,sy:i<6?8:9,drop:{height:6,time:2,vx:1,vy:0,heading:0},
    }));
    fire(...pellets);
    assert.equal(view.projRec.size, pellets.length);
    assert.equal(bodies.length, 2, 'only the two complete carriers have left the aircraft');
    assert.deepEqual(bodies.map(b=>b.slice(0,3)),[[4,6,8],[4,6,9]]);
    for (const b of bodies) {
      assert.equal(b[6], .6*.8);
      assert.equal(b[7], .1*.8);
    }
    for (const [id,r] of view.projRec) assert.deepEqual([r.px,r.lastH,r.py],[4,6,id<16?8:9]);
    for (const progress of [.2,.65,1]) {
      // The bomber has already banked away. The intact cans must keep
      // their old course and separate without following the new pose.
      rig.muzzleWorld = (_:number,p:Vector3,tube:number)=>p.set(2,7,13+tube);
      bodies.length=0;
      for (const p of pellets) p.progress=progress;
      fire(...pellets);
      if (progress===.2) {
        assert.equal(bodies.length, 2);
        assert.ok(bodies.every(b=>b[0]===4.4 && b[1]<6),'failed to inherit the carrier motion');
      } else {
        assert.equal(bodies.length, 12);
        assert.ok(bodies.every(b=>b[6]<.12 && b[7]<.04));
        if (progress===1) for (const p of pellets) {
          const r = view.projRec.get(p.id);
          assert.ok(Math.hypot(r.px-p.tx!,r.py-p.ty!)<1e-6);
        }
      }
    }
  }
});

test('a close piercing round first seen beyond the aim point still starts at the bore', () => {
  const { view, fire } = scene();
  const dart = { ...projectile('bullet','flechette'), progress:1, x:10.1 };
  const r = fire(dart);
  assert.deepEqual([r.px,r.lastH,r.py], [4,6,8]);
  view.time += 1/60;
  fire(dart);
  assert.deepEqual([r.px,r.lastH,r.py], [dart.x,1.5,dart.y]);
});

test('a point-blank dart leaves its first contact during the release tick',()=>{
  const {view,fire}=scene();
  const p={...projectile('bullet','flechette'),sx:4,sy:8,tx:5,x:5.5,y:8,progress:1};
  view.alpha=0;
  view.curP.set(p.id,{...p});
  view.unitHeight=()=>5.25;
  view.hitBudget=3;
  view.fx.dartHit=()=>{};
  view.directImpact=()=>({unit:2,x:4.8,y:5.4,z:8,nx:1,nz:0});
  view.handleEvent({t:'hit',unit:2,round:{id:p.id,src:1,mount:0,angle:0},moduleId:p.moduleId,
    x:p.x,y:p.y,damage:2,shieldHit:false},new Map());
  const r=fire(p);
  assert.ok(Math.abs(r.px-4.8)<1e-6);
  view.alpha=1/3; view.time+=1/60;
  fire(p);
  assert.ok(Math.abs(r.px-5.2)<1e-6);
});

test('piercing bodies reach both contacts this tick and continue on the fitted ray', () => {
  for(const [kind,moduleId] of [['shell','gauss'],['bullet','flechette']] as const){
    const {view,fire,rounds}=scene();
    const p={...projectile(kind,moduleId),sx:4,sy:8,x:4,y:8,progress:0};
    const p0=fire(p), ray=new Vector3(.8,-.6,0);
    const head=()=>new Vector3(p0.px,p0.lastH,p0.py);
    view.time+=.05;
    p.x=7; p.progress=.5;
    fire(p);
    const origin=head(), seen:Vector3[]=[];
    view.fx.dartHit=view.fx.apHit=(x:number,y:number,z:number)=>seen.push(new Vector3(x,y,z));
    view.hitBudget=60;
    view.alpha=0; // effects arrive while interpolation is still on the previous snapshot
    view.prevP.set(p.id,{...p});
    p.x=8.5; p.progress=.75;
    view.curP.set(p.id,{...p});
    const round={id:p.id,src:1,mount:0,shot:p.shot,angle:0};
    for(const unit of [2,3]){
      const point=origin.clone().addScaledVector(ray,unit===2 ? .34 : 1.29);
      view.directImpact=()=>({...point,unit,nx:1,nz:0});
      view.handleEvent({t:'hit',unit,round,moduleId,x:p.x,y:p.y,damage:2,shieldHit:false},new Map());
    }
    fire(p);
    assert.equal(seen.length,2);
    assert.ok(head().distanceTo(seen[1])<1e-6,moduleId+' lagged behind the second impact');
    for(const a of [0,1/3,2/3,1]){
      view.alpha=a;
      view.time+=1/60;
      fire(p);
      const expected=seen[1].clone().addScaledVector(ray,a*1.5);
      assert.ok(head().distanceTo(expected)<1e-6,moduleId+' reversed, repeated a hit or stalled');
    }
    // The last segment can still cross two hulls before the simulator
    // retires the projectile. Only the final contact owns its tracer.
    rounds.length=0;
    view.curP.clear();
    for(const unit of [4,5]){
      const point=head().addScaledVector(ray,unit===4 ? .5 : 1.2);
      view.directImpact=()=>({...point,unit,nx:1,nz:0});
      view.handleEvent({t:'hit',unit,round,moduleId,x:p.x,y:p.y,damage:2,shieldHit:false},new Map());
    }
    view.syncProjectiles([],new Map());
    assert.equal(seen.length,4);
    assert.equal(rounds.length,1);
    assert.ok(new Vector3().fromArray(rounds[0],3).distanceTo(seen[3])<1e-6);
    assert.ok(rounds[0][9]>rounds[0][7],'the blue wake changed to orange');
  }
});

test('a blocked launch never appears mid-flight when the gun turns clear', () => {
  const {view,fire,rounds} = scene();
  const rig=view.bu.get(1).rig;
  const p=projectile('bullet','hmg');
  rig.blocked=()=>true;
  assert.equal(fire(p),undefined);
  rig.blocked=()=>false;
  assert.equal(fire(p),undefined);
  assert.equal(rounds.length,0);
  const second=projectile('bullet','hmg',11);
  assert.ok(fire(second));
  assert.ok(!view.withheld.size);
});

test('land and air batteries hold their rack through the entire ripple on simulation time',()=>{
  for (const airborne of [true,false]) {
    const {view,fire}=scene(airborne);
    view.curTick=112;
    view.handleEvent({t:'fire',unit:1,mount:0,moduleId:'mlrs',x:4,y:8,angle:0,aimX:15,aimY:8,target:2,shot:10},new Map());
    const line=view.bu.get(1).fireLines[0];
    assert.equal(line.arc,!airborne);
    assert.equal(line.lastTubeTick,123);
    const first=projectile('rocket','mlrs'), second=projectile('rocket','mlrs',12);
    fire(first);
    assert.equal(line.railRound,first.id);
    fire(first,second);
    assert.equal(line.railRound,second.id);
  }
});

test('Avenger tracks each actual round to contact and does not trace behind its tube', () => {
  const {view,fire,rounds}=scene();
  view.spin=new Map([[16,{k:.74}]]);
  const p={...projectile('bullet','avenger'),sx:4,sy:8,x:5.2,y:8,progress:.2};
  view.curTick=10; view.rt=9;
  view.curP.set(p.id,{...p});
  assert.ok(fire(p).tracer);
  assert.equal(rounds.length,0);
  view.rt=9.25; view.time+=.0125;
  fire(p);
  assert.equal(rounds.length,3);
  for (const [x,y,z,hx,hy,hz] of rounds) {
    assert.ok(x>=4 && y<=6 && z===8 && hz===8);
    assert.ok(Math.abs(hx-4.3)<1e-6 && Math.abs(hy-5.775)<1e-6);
  }
  // A ballistic round is still visible after a generic gun flash ends.
  view.time+=.2; view.alpha=1;
  view.prevP.set(p.id,{...p});
  view.curP.set(p.id,{...p, progress:.84});
  fire(p);
  assert.ok(Math.abs(rounds.at(-1)![3]-9.04)<1e-6);
  const bright=rounds.at(-1)![11];
  for (let id=11;id<=14;id++) {
    view.shotBarrels.set(id,id%7);
    const next={...p,id,shot:id};
    assert.equal(fire(next).tracer,id===14);
    rounds.length=0;
    fire({...next,progress:.76});
    assert.equal(rounds.length,3);
    for(const stroke of rounds)assert.equal(stroke[11]<bright,id!==14);
  }
});

test('Avenger chips leave the entry face across the incoming flight, including a steep dive', ctx => {
  ctx.mock.method(Math,'random',()=>.38);
  function strike(energy:number,lod=1) {
    const {view}=scene(), chips:number[][]=[];
    view.fx.impact=()=>{};
    view.fx.lod=lod;
    view.fx.emitters={add:{emit:(...p:number[])=>chips.push(p)},heat:{at:()=>0}};
    view.hitBudget=1;
    view.projRec.set(10,{dy:-.8});
    view.directImpact=()=>({unit:2,x:6,y:3,z:8,nx:.6,nz:0});
    view.handleEvent({t:'hit',unit:2,round:{id:10,src:1,mount:0,angle:0},moduleId:'avenger',
      x:9,y:8,damage:1,energy,shieldHit:false},new Map());
    for(const p of chips){
      assert.deepEqual(p.slice(0,3),[6,3,8]);
      const [vx,vy,vz]=p.slice(3,6);
      const outward=(.8*vy-.6*vx)/Math.hypot(vx,vy,vz);
      assert.ok(vy>0 && outward>0 && outward<.6, 'chips skim away from the roof');
      assert.equal(p[12],3);
    }
    return chips;
  }
  const stock=strike(32), hot=strike(51.2);
  assert.equal(stock.length,2);
  assert.equal(strike(32,.3).length,1);
  assert.ok(stock[0][5]*stock[1][5]<0);
  assert.ok(stock[0][6]>.3 && stock[0][6]+.54*stock[1][6]<=.27+.54*.55);
  assert.ok(hot[0][7]>stock[0][7] && Math.abs(hot[0][5])>Math.abs(stock[0][5]));
});

test('a siege shell moves on the first display interval and clears the moving brake before the tracer lights', () => {
  for (const fps of [20,30,60,120]) {
    const {view,fire,rounds} = scene();
    const p = {...projectile('shell','siege240'), sx:4, sy:8, x:4.9,y:8,progress:.15};
    const rig=view.bu.get(1).rig;
    let muzzleY=6;
    rig.muzzleWorld=(_:number,out:Vector3)=>out.set(4,muzzleY,8);
    const bore = new Vector3(.8,-.6,0);
    rig.muzzleDir=(_:number,out:Vector3)=>out.copy(bore);
    const center = new Vector3(), dir = new Vector3();
    let length=0;
    view.fx.proj.shell=(_:string,x:number,y:number,z:number,dx:number,dy:number,dz:number,len:number)=>{
      center.set(x,y,z); dir.set(dx,dy,dz); length=len;
    };
    view.curTick=10; view.rt=9;
    view.curP.set(p.id,{...p});
    fire(p);
    assert.ok(length>0);
    assert.ok(center.distanceTo(new Vector3(4,6,8))<1e-6);
    const step = (frames:number) => {
      view.time=1+frames/fps;
      const t=20*frames/fps;
      const whole=Math.floor(t);
      view.rt=9+t; view.curTick=10+whole; view.alpha=t-whole;
      if (whole) view.prevP.set(p.id,{ ...p, progress:whole*.15 });
      view.curP.set(p.id,{ ...p, progress:(whole+1)*.15 });
      fire(p);
    };
    muzzleY+=.12;
    step(1);
    const relative=center.clone().sub(new Vector3(4,muzzleY,8));
    if (relative.dot(bore)<length/2) {
      assert.ok(relative.cross(bore).length()<1e-6);
      assert.ok(dir.dot(bore)>1-1e-6);
      assert.equal(rounds.length,0);
    }
    assert.ok(center.x>4, 'a second frame stuck at the firing point at '+fps+' Hz');
    step(Math.ceil(.075*fps));
    assert.ok(rounds.length>0);
    const tail=center.clone().addScaledVector(dir,-length/2);
    assert.ok(tail.distanceTo(new Vector3().fromArray(rounds.at(-1)!,3))<1e-6);
    // A detached shot must not inherit another change in barrel direction.
    bore.set(0,0,1); muzzleY=10;
    step(Math.ceil(.11*fps));
    assert.ok(dir.x>.7 && center.y<6 && center.z===8);
  }
});

test('field exposure distinguishes belt tracers and shells without moving the base or resizing the casing',()=>{
  function pass(moduleId:string,kind:'bullet'|'shell',dmg?:number){
    const {view,rounds,fire}=scene();
    const rig=view.bu.get(1).rig;
    rig.root.scale={x:1};
    rig.turrets=[{boreDiameter:.033}];
    view.spin=new Map();
    const p={...projectile(kind,moduleId),dmg};
    const rec=fire(p);
    rounds.length=0;
    p.progress=.69;
    view.time+=.05;
    fire(p);
    const [x,y,z,hx,hy,hz,,,,,clear,exposure]=rounds[0];
    const base=kind==='shell' ? rec.length*.5 : 0;
    assert.ok(Math.abs(Math.hypot(rec.px-hx,rec.lastH-hy,rec.py-hz)-base)<1e-6);
    assert.ok(Math.abs(Math.hypot(x-4,y-6,z-8)-clear)<1e-6);
    assert.ok(exposure>.8);
    if(kind==='shell'){
      const inFlight=rounds.length;
      view.finishFlight({round:p,record:rec,st:rec.st,x:10,y:1.5,z:8});
      assert.equal(rounds.length,inFlight+1);
      assert.equal(rounds.at(-1)![11],exposure);
    }
    return {exposure,diameter:rec.diameter,length:rec.length};
  }
  const line=[...['mg','ac20','autocannon','ac40'].map(id=>pass(id,'bullet')),
    ...['cannon75','cannon','siege240'].map(id=>pass(id,'shell'))];
  for(let i=1;i<line.length;i++)assert.ok(line[i].exposure>line[i-1].exposure);
  const light=pass('cannon','shell',95), hot=pass('cannon','shell',380);
  assert.equal(light.diameter,hot.diameter);
  assert.equal(light.length,hot.length);
  assert.ok(light.exposure<hot.exposure);
  assert.ok(pass('cannon75','shell',100).exposure<pass('cannon','shell',100).exposure);
});

test('two cutters striking the same target throw filings from their independently posed edges', () => {
  const {view}=scene(), sparks:number[][]=[];
  view.afterPose=[];
  view.hitBudget=10;
  view.fx.grind=(...args:number[])=>sparks.push(args);
  const units=new Map();
  const hit={t:'hit',moduleId:'buzzsaw',unit:2,damage:32,shieldHit:false,x:16,y:9};
  for(const mount of [0,1]){
    view.handleEvent({t:'fire',moduleId:'buzzsaw',unit:1,target:2,mount,x:9,y:7,angle:0},units);
    view.handleEvent(hit,units);
  }
  view.handleEvent({...hit,unit:3},units);
  assert.equal(sparks.length,0);
  // A common moving face reaches both wrists. The collateral event on
  // unit three has no tool contact and must not throw a third shower.
  const face=new Mesh(new BoxGeometry(1,2,3));
  view.bu.set(2,{posed:true,rig:{S:2,tpl:{solids:{meshes:[face],owner:[-1]}},
    meshMatrix:(_:number,out:Matrix4)=>out.makeTranslation(13.5,.7,6.5)}});
  view.bu.get(1).rig.muzzleDir=(_:number,p:Vector3)=>p.set(1,0,0);
  view.bu.get(1).rig.muzzleWorld=(mount:number,p:Vector3)=>p.set(13,.7,6+mount);
  for(const draw of view.afterPose)draw();
  assert.deepEqual(sparks.map(p=>p.slice(0,3)),[[13,.7,6],[13,.7,7]]);
  assert.ok(sparks[0][4] < 0 && sparks[1][4] > 0);
});


test('the first track collision flashes on the victim’s leading edge', () => {
  const battle = new Battle({seed: 5, sides: [{designs: [], units: []}, {designs: [], units: []}]});
  battle.spawnBlock(0, 1, {id:'saw',name:'Saw',chassis:'mantis',mobility:'legs',mounts:['buzzsaw',null]}, 1,
    [{x:FIELD_W/2, y:FIELD_H/2+.6}], 90);
  battle.spawnBlock(1, 2, {id:'wall',name:'Wall',chassis:'warden',mobility:'treads',mounts:[null,'sensor']}, 3,
    [{x:FIELD_W/2+.1, y:FIELD_H/2-.6}]);
  while (!battle.done && battle.tick < 400) {
    battle.step();
    for (const e of battle.events) if (e.t === 'hit' && e.moduleId === 'crush') {
      const [saw, wall] = battle.units;
      assert.equal(e.unit, saw.id);
      assert.ok(saw.hitFlash>0 && saw.localHit,'ground contact must not flash the entire saw chassis');
      const x = e.x-saw.x, y = e.y-saw.y;
      assert.ok(Math.hypot(x,y) > .3 && Math.hypot(x,y) < .9);
      assert.ok(x*(wall.x-saw.x)+y*(wall.y-saw.y) > 0);
      return;
    }
  }
  assert.fail('formation never made contact');
});

test('Leviathan shells fit their own moving liners while the base clears a firing saddle', async () => {
  const { buildFoundryUnit, foundryScale } = await import('../src/client/proto3d/foundry/index.ts');
  const { Mesh } = await import('three');
  for (const far of [false, true]) {
    const d = { id:'battery',name:'Battery',chassis:'leviathan',mobility:'megatracks',
      mounts:['siege240','clusterhow',null,null] };
    const model = buildFoundryUnit(d,0,far,()=>new Mesh());
    for (const [i,moduleId] of ['siege240','clusterhow'].entries()) {
      const { view,fire,rounds }=scene();
      const rig=view.bu.get(1).rig;
      rig.turrets=model.turrets;
      rig.root.scale=new Vector3().setScalar(foundryScale(4));
      const axis=new Vector3(.8,.6,0);
      const lip=new Vector3(4,6,8);
      rig.muzzleWorld=(_:number,v:Vector3)=>v.copy(lip);
      rig.muzzleDir=(_:number,v:Vector3)=>v.copy(axis);
      const bodies:number[][]=[];
      view.fx.proj.shell=(shape:string,...args:number[])=>{
        assert.equal(shape,'ogive');
        bodies.push(args);
      };
      view.fx.proj.streak=()=>assert.fail('no streamer through the gun');
      const p = { ...projectile(i===1?'arc':'shell',moduleId), mount:i };
      const tube = model.turrets[i].boreDiameter;
      assert.ok(tube && tube > 0);
      const bore=tube*rig.root.scale.x;
      fire(p);
      lip.z += .012;
      p.progress += .001;
      view.time+=1/120;
      fire(p);
      assert.equal(bodies.length,2);
      assert.equal(rounds.length,0);
      const body=bodies[1];
      const center=new Vector3().fromArray(body), heading=new Vector3().fromArray(body,3);
      assert.ok(center.sub(lip).cross(axis).length()<1e-6);
      assert.ok(heading.dot(axis)>.99999);
      assert.ok(body[7] < bore*.87 && body[7] > bore*.7);
      assert.ok(Math.abs(body[6]/body[7]-4.2)<1e-6);
      p.progress=.45;
      view.time+=.1;
      fire(p);
      assert.ok(rounds.length);
      assert.equal(view.fx.proj.side,undefined);
      p.progress=1; p.x=p.tx!; p.y=p.ty!;
      view.time+=.5;
      const end=fire(p);
      assert.ok(Math.abs(end.px-10)<1e-6 && Math.abs(end.py-8)<1e-6);
    }
  }
});

test('each 155 mm gun launches the shell its magazine and liner can actually hold', async () => {
  const { buildFoundryUnit, foundryScale } = await import('../src/client/proto3d/foundry/index.ts');
  const { Mesh } = await import('three');
  for (const far of [false,true]) for (const chassis of ['longarm','siegeplat']) {
    const walker = chassis === 'longarm';
    const design = { id:chassis, name:chassis, chassis, mobility:walker?'spider':'treads', mounts:['howitzer'] };
    const model = buildFoundryUnit(design,0,far,()=>new Mesh());
    const scale = foundryScale(model.S);
    const k = Math.min(model.L / 11.4, model.W / 8.15) * scale;
    const bore = walker ? .414*k : model.turrets[0].boreDiameter!*scale;
    for (const posed of [true,false]) {
      const {view,fire,rounds}=scene();
      const actor=view.bu.get(1);
      actor.posed=posed;
      const rig=actor.rig;
      rig.tpl={design};
      rig.turrets=model.turrets;
      rig.root.scale=new Vector3().setScalar(scale);
      const axis=new Vector3(.8,.6,0);
      rig.muzzleDir=(_:number,out:Vector3)=>out.copy(axis);
      const bodies:number[][]=[];
      view.fx.proj.shell=(shape:string,...body:number[])=>{
        assert.equal(shape,'ogive');
        bodies.push(body);
      };
      const p=projectile('arc','howitzer');
      const launch=fire(p);
      assert.equal(rounds.length,0);
      assert.ok(launch.diameter < .87*bore && launch.diameter > .7*bore);
      if(walker){
        assert.ok(Math.abs(launch.diameter-.322*k)<1e-7);
        assert.ok(Math.abs(launch.length-1.353*k)<1e-7);
      }else assert.ok(Math.abs(launch.length-5*launch.diameter)<1e-7);
      if(posed)assert.ok(new Vector3().fromArray(bodies[0],3).dot(axis)>.99999);
      // The target and flash can leave the frame before the casing. A
      // later camera or pose change must never change the rigid body.
      actor.posed=!posed;
      view.time+=.24;
      p.progress=.6;
      fire(p);
      assert.equal(bodies.length,2);
      for(const body of bodies)assert.deepEqual(body.slice(6,8),[launch.length,launch.diameter]);
      assert.ok(rounds.length>0);
    }
  }
});

test('each eight-round cup carries one bright marker while tracking every pellet from the same bore', () => {
  for(const id of ['shotgun','flechette']){
    const { rounds, fire, view } = scene();
    const shots=Array.from({length:8},(_,i)=>({...projectile('bullet',id,10+i),y:8+(i-3.5)*.1,shot:10}));
    fire(...shots);
    assert.equal(rounds.length,0);
    for(const p of shots) {
      const r=view.projRec.get(p.id);
      assert.deepEqual([r.sx,r.y0,r.sz],[4,6,8]);
      p.progress=.78;
      p.x+=1;
    }
    view.time+=.081;
    fire(...shots);
    assert.equal(rounds.length,8);
    const widths=rounds.map(r=>r[6]).sort((a,b)=>b-a);
    assert.ok(widths[0]>1.5*widths[1]);
    assert.equal(widths[1],widths.at(-1));
    for (const [i,s] of shots.entries()){
      const r=view.projRec.get(s.id);
      const line=rounds[i];
      assert.deepEqual(line.slice(3,6),[r.px,r.lastH,r.py]);
      const length=Math.hypot(line[3]-line[0],line[4]-line[1],line[5]-line[2]);
      assert.ok(id==='flechette'?length>.39:length<.28);
      if(id==='shotgun' && line[6]===widths[0]) assert.ok(length>.25);
      assert.ok(id==='flechette'?line[9]>line[7]:line[9]<line[7]*.36);
    }
  }
});

test('a grenade follows the local tangent until impact, with the tracer behind the base', () => {
  const {fire,rounds,view}=scene();
  const bodies:(number[])[]=[];
  view.fx.proj.shell=(_:string,...s:number[])=>bodies.push(s);
  const p=projectile('arc','grenade');
  fire(p);
  assert.equal(rounds.length,0);
  for(const q of [.32,.5,.68,.91]){
    p.progress=q;
    view.time+=.047;
    const r=fire(p);
    const [x,y,z,dx,dy,dz,length]=bodies.at(-1)!;
    const dir=new Vector3(dx,dy,dz);
    assert.ok(dir.dot(new Vector3(r.dx,r.dy,r.dz))>.9999);
    const base=new Vector3(x,y,z).addScaledVector(dir,-length/2);
    assert.ok(base.distanceTo(new Vector3().fromArray(rounds.at(-1)!,3))<1e-5);
  }
});

test('Gauss carries a fitted solid armature and the entire wake remains behind it', () => {
  const {fire,rounds,view}=scene();
  const bodies:number[][]=[];
  const rig=view.bu.get(1).rig;
  rig.root.scale=new Vector3(.86,.86,.86);
  rig.turrets=[{boreDiameter:.089}];
  view.fx.proj.shell=(_:string,...s:number[])=>bodies.push(s);
  const p=projectile('shell','gauss');
  fire(p);
  assert.equal(rounds.length,0);
  const tip=new Vector3(4,6,8);
  assert.ok(new Vector3().fromArray(bodies[0]).distanceTo(tip)<1e-5);
  assert.ok(new Vector3().fromArray(bodies[0],3).dot(new Vector3(.8,-.6,0))>.99999);
  view.time+=.074;
  p.progress=.68;
  p.x+=2;
  fire(p);
  assert.equal(rounds.length,2);
  const [x,y,z,dx,dy,dz,length,w]=bodies.at(-1)!;
  assert.ok(Math.abs(w-.089*.86*.84)<1e-6);
  const back=new Vector3(x,y,z).addScaledVector(new Vector3(dx,dy,dz),-length*.5);
  for(const r of rounds)assert.ok(back.distanceTo(new Vector3().fromArray(r,3))<1e-5);
});

test('a heavy flak fuze emerges from one liner before the base tracer ignites', async () => {
  const { buildFoundryUnit, foundryScale } = await import('../src/client/proto3d/foundry/index.ts');
  const { Mesh } = await import('three');
  for (const far of [true,false]) {
    const model=buildFoundryUnit({id:'heli',name:'Heli',chassis:'heavyheli',mobility:'rotor',
      mounts:['heavyflak',null,null]},0,far,()=>new Mesh());
    const {view,fire,rounds}=scene(true);
    const rig=view.bu.get(1).rig;
    rig.turrets=model.turrets;
    rig.root.scale=new Vector3().setScalar(foundryScale(model.S));
    const t=rig.turrets[0], bore=t.boreDiameter*rig.root.scale.x;
    const bodies:number[][]=[];
    view.fx.proj.body=()=>assert.fail('using the blunt cylinder');
    view.fx.proj.shell=(shape:string,...args:number[])=>{
      assert.equal(shape,'ogive');
      bodies.push(args);
    };
    const p={...projectile('shell','heavyflak'),z:1};
    const launch=fire(p);
    assert.equal(t.muzzles.length,3);
    assert.ok(launch.diameter>.8*bore && launch.diameter<.87*bore);
    assert.ok(Math.abs(launch.length/launch.diameter-3)<1e-6);
    assert.equal(rounds.length,0);
    assert.equal(bodies[0][11],.5);
    // The receiver recoils a quarter shell length while the round stays put.
    const tip=rig.muzzleWorld;
    rig.muzzleWorld=(n:number,out:Vector3,tube:number)=>tip(n,out,tube)
      .addScaledVector(rig.muzzleDir(n,new Vector3(),tube),-.25*launch.length);
    fire(p);
    assert.ok(Math.abs(bodies[1][11]-.75)<1e-6);
    assert.equal(rounds.length,0);
    view.time+=.02;
    p.progress=.5;
    fire(p);
    assert.equal(bodies[2][11],1);
    assert.ok(rounds.length>0);
    const at=new Vector3().fromArray(bodies[2]), end=new Vector3().fromArray(rounds[0],3);
    assert.ok(Math.abs(at.distanceTo(end)-launch.length*.5)<1e-6);
  }
});

test('joining an ongoing burn keeps old fuel downstream when the nozzle has turned',()=>{
  const {view,fire}=scene();
  view.fx.lod=0;
  const ages:number[]=[];
  view.fx.thermal={packet:(_:number,age:number)=>ages.push(age)};
  view.fx.emitters.tongue=()=>{};
  const old={...projectile('flame','flamer'),sx:1,sy:5,tx:9,ty:5,x:6,y:5,progress:5/8};
  const newer={...old,id:11,shot:11,progress:3.56/8,x:4.56};
  const r=fire(old,newer);
  assert.deepEqual([r.px,r.py],[6,5]);
  assert.ok(Math.abs(ages[0]-5/14.4)<1e-6);
  assert.ok(Math.abs(ages[0]-ages[1]-.1)<1e-6);
  // A genuinely new shot still starts at the live port on the same tick.
  const fresh={...old,id:12,shot:10,sx:4,sy:8,tx:12,ty:8,x:4.72,y:8,progress:.72/8};
  const live=fire(fresh);
  assert.deepEqual([live.px,live.lastH,live.py],[4,6,8]);
  assert.equal(live.born,view.time);
});

test('a closing projector feeds one stream when its next pulse must use a lower plate',()=>{
  // A Titan's knee clears the first lane. As the projector closes, only
  // the toe is still reachable. The preceding pulse is touching the lip.
  for(const [moduleId,period,speed] of [['inferno',.1,14.7],['flamer',.1,14.4],['napalm',.15,11.3]] as const){
    for(const mode of ['connected','released','retargeted','blocked','turned']){
      const {view,fire}=scene();
      const actor=view.bu.get(1);
      actor.rig.blocked=()=>mode==='blocked' && view.time>1;
      actor.rig.muzzleDir=(_:number,out:Vector3)=>view.shotBarrels.has(11)
        ? out.set(mode==='turned'?-1:1,0,0) : out.set(3,1,0).normalize();
      view.fx.lod=0;
      view.fx.emitters.tongue=()=>{};
      view.fx.thermal={packet:()=>{}};
      const knee={shot:10,target:2,plate:{mesh:1},dx:0,dz:0,height:8};
      const toe={shot:11,target:mode==='retargeted'?3:2,plate:{mesh:2},dx:-.6,dz:0,height:6};
      actor.fireLines=[{point:new Vector3(10,8,8),release:knee}];
      view.shotBarrels.delete(11);
      // The simulator fans a sample 1.2 cells to the side at full
      // reach. The visible core must stay on the actual nozzle axis.
      const fuel={...projectile('flame',moduleId),tx:4+Math.sqrt(36-1.2**2),ty:6.8,progress:0};
      fire(fuel);
      const age=mode==='released'?.3:period;
      view.time+=age-1/60;
      fire({...fuel,progress:speed*(age-1/60)/6});
      view.time+=1/60;
      view.shotBarrels.set(11,0);
      actor.fireLines[0]={point:new Vector3(9.4,6,8),release:toe};
      const r=fire({...fuel,progress:speed*age/6});
      const linked=mode==='connected';
      assert.equal(r.release.plate,linked?toe.plate:knee.plate,moduleId+' '+mode);
      assert.equal(r.release.shot,10);
      assert.equal(r.born,1);
      assert.equal(r.py,8);
      assert.ok(Math.abs(r.px-4-speed*age)<1e-6);
      assert.ok(linked ? r.lastH===6 && Math.abs(r.dy)<1e-6 : r.lastH>6);
    }
  }
});

test('landing fuel respects the live elevation lane and never steals a new target lock',()=>{
  const {view}=scene();
  const knee={pose:()=>new Vector3(8,3.51,8)}, toe={pose:()=>new Vector3(8,.32,8)};
  const gun={target:2,aimHeight:3.05};
  const units=new Map<number,unknown>([[1,{mounts:[gun]}],[2,{x:8,y:8}]]);
  view.bu.set(2,{posed:true,rig:{root:{position:new Vector3(8,0,8)}}});
  view.projRec.set(10,{release:{target:2,plate:knee},kind:'flame'});
  view.nearPlate=(_:unknown,slot:number,_u:unknown,_posed:boolean,ceiling:number)=>{
    assert.equal(gun.target,2);
    assert.equal(slot,0);
    assert.equal(ceiling,3.05);
    return toe;
  };
  const land=()=>view.directImpact(10,2,false,8,8,'inferno',units,projectile('flame','inferno'));
  assert.equal(land().plate,toe);
  gun.target=3;
  assert.equal(land().plate,knee);
});

test('buckshot sheds fragments off the near armor face, to either side of the incoming stream',()=>{
  for (const [dx,dz] of [[0,1],[-1,0],[.8,-.6]]) {
    const hits:number[][]=[];
    const fx=Object.assign(Object.create(Fx3D.prototype),{
      add:{emit:(...p:number[])=>hits.push(p)},lod:1,proj:{hdr:1},
    });
    fx.pelletHit(5,1,2,1,dx,dz);
    assert.equal(hits.length,3);
    const sides=hits.slice(1).map(([x,,z,vx,,vz])=>{
      assert.ok((x-5)*dx+(z-2)*dz<0);
      assert.ok(vx*dx+vz*dz<0);
      return Math.sign(vz*dx-vx*dz);
    });
    assert.deepEqual(sides,[1,-1]);
  }
});

test('energy bolts move on the first displayed interval at all frame rates and stay downrange on replay entry',()=>{
  for(const [id,speed] of [['plasmaorb',27],['empcannon',7],['siegeplasma',23]] as const){
    const step=speed/20/6
    for(const fps of [20,30,60,120]){
      const {view,fire}=scene()
      const noop=()=>{}
      view.fx.thermal={head:noop,plasma:noop}
      view.fx.emitters.add={emit:noop}
      const p={...projectile('orb',id),sx:4,sy:8,x:4+6*step,y:8,progress:step}
      view.curP.set(p.id,{...p})
      view.curTick=10
      view.rt=9
      const r=fire(p)
      assert.deepEqual([r.px,r.lastH,r.py],[4,6,8])
      const t=20/fps
      view.time+=1/fps
      view.rt+=t
      view.curTick+=Math.floor(t)
      view.alpha=t%1
      if(t>=1){
        view.prevP.set(p.id,{...p})
        view.curP.set(p.id,{...p,progress:2*step})
      }
      fire(p)
      assert.ok(Math.abs(r.px-4-speed/fps)<1e-6,id+' frozen at '+fps)
      const joined=fire({...p,id:13,shot:13,sx:1,sy:4,x:5,y:4,tx:9,ty:4,progress:.5})
      assert.deepEqual([joined.px,joined.py],[5,4])
      assert.ok(joined.born<view.time)
    }
  }
})

test('Plasma Cannon queues the actual tube flash and holds its aperture until the bolt clears',()=>{
  const {view,fire}=scene()
  const heads:number[][]=[], tails:number[][]=[]
  view.fx.thermal={
    head:(...args:number[])=>heads.push(args),
    plasma:(...args:number[])=>tails.push(args),
  }
  const rig=view.bu.get(1).rig
  rig.root.scale=new Vector3(.75,.75,.75)
  rig.turrets=[{boreDiameter:.16}]
  rig.nextBarrel=()=>0
  view.handleEvent({t:'fire',unit:1,mount:0,moduleId:'plasmaorb',x:4,y:8,angle:0,
    aimX:10,aimY:8,target:2,shot:10},new Map())
  assert.equal(view.muzzleQueue.length,1)
  assert.equal(view.muzzleQueue[0].barrel,0)
  const p=projectile('orb','plasmaorb'), rec=fire(p)
  assert.deepEqual(heads[0].slice(0,6),[4,6,8,.8,-.6,0])
  assert.equal(tails[0][7],0)
  assert.ok(Math.abs(rec.diameter-.16*.75*.84)<1e-6)
  p.progress=.625
  fire(p)
  assert.ok(tails[1][7]>0&&tails[1][7]<3.75)
  assert.deepEqual(heads[1].slice(0,3),[7,3.75,8])
})

test('gel packets leave on the first displayed interval and retain their original spacing on replay entry',()=>{
  const {view,fire}=scene();
  view.fx.lod=0;
  const ages:number[]=[];
  view.fx.thermal={packet:(_:number,age:number)=>ages.push(age)};
  view.fx.emitters.tongue=()=>{};
  const old={...projectile('flame','napalm'),sx:1,sy:5,tx:9,ty:5,x:6,y:5,progress:5/8};
  const newer={...old,id:11,shot:11,progress:3.305/8,x:4.305};
  view.curTick=12;
  view.rt=11;
  for(const p of [old,newer])view.curP.set(p.id,p);
  const r=fire(old,newer);
  assert.deepEqual([r.px,r.py],[6,5]);
  assert.ok(Math.abs(ages[0]-5/11.3)<1e-6);
  assert.ok(Math.abs(ages[0]-ages[1]-.15)<1e-6);
  const fresh={...old,id:12,shot:10,sx:4,sy:8,tx:12,ty:8,x:4.565,y:8,progress:.565/8};
  view.curP.set(fresh.id,fresh);
  const live=fire(fresh);
  assert.deepEqual([live.px,live.lastH,live.py],[4,6,8]);
  assert.equal(live.born,view.time);
  view.rt+=.5;
  view.time+=.025;
  fire(fresh);
  assert.ok(Math.abs(live.px-4-.565*.5)<1e-6);
});

test('live bullets advance on every display sample of the first tick without relaunching an older round',()=>{
  const {view}=scene();
  const p={...projectile('bullet','mg'),sx:4,sy:8,progress:.11};
  view.curP.set(p.id,p);
  view.curTick=20;
  const progress=[19,19+1/3,19+2/3,20].map(t=>{
    view.rt=t;
    return view.projPos(p).progress;
  });
  assert.ok(progress.every((q,i)=>i===0 || q>progress[i-1]));
  view.rt=19;
  p.progress=.85;
  assert.equal(view.projPos(p).progress,.85);
});

test('a fast round clipped by a large shield never penetrates it and can resume after a separate break',()=>{
  const {view,rounds}=scene();
  const p={...projectile('bullet','mg'),progress:0};
  const units=new Map([[2,{id:2,alive:true,shield:0,auraShield:100}]]);
  // Aim from (4,6,8) to (10,1.5,8), centred in the dome.
  view.bu.set(2,{posed:true,rig:{S:5,L:4,W:4,height:5,root:{position:new Vector3(10,0,8)}}});
  view.syncProjectiles([p],units);
  p.progress=.2;
  view.time+=.05;
  view.syncProjectiles([p],units);
  const last=view.projRec.get(p.id).px;
  assert.ok(last>4);
  rounds.length=0;
  p.progress=.9;
  view.time+=.05;
  view.syncProjectiles([p],units);
  assert.equal(rounds.length,0);
  assert.equal(view.projRec.get(p.id).px,last);
  units.get(2)!.auraShield=0;
  view.syncProjectiles([p],units);
  assert.ok(rounds.length>0);
  assert.ok(view.projRec.get(p.id).px>last);
});

test('a same-tick sniper contact draws through its own aperture and never makes a return tracer',()=>{
  const {view,rounds}=scene();
  const gun=view.bu.get(1).rig;
  gun.blocked=()=>false;
  const shot={round:{src:1,id:11,shot:11,mount:0},st:{fam:'sniper',rw:.05,trace:1},x:4.4,y:5.7,z:9};
  view.finishFlight(shot);
  assert.equal(rounds.length,3);
  for(const [x,y,z,x1,y1,z1] of rounds){
    assert.ok(x>=4 && x<=4.4 && y>=5.7 && y<=6);
    assert.equal(z,9);
    assert.deepEqual([x1,y1,z1],[4.4,5.7,9]);
  }
  rounds.length=0;
  view.finishFlight({...shot,x:3.2,y:6.6});
  view.finishFlight({...shot,record:{px:5,py:9,lastH:5,dx:.8,dy:-.6,dz:0}});
  gun.blocked=()=>true;
  view.finishFlight(shot);
  assert.equal(rounds.length,0);
});

test('seeking into direct and arcing shots restores the in-flight body, tangent and wake without refiring', () => {
  for (const moduleId of ['cannon','siege240','mortar','grenade','barrage','clusterhow','doomsday','firebomb']) {
    const { view, fire } = scene();
    const shell = moduleId === 'cannon' || moduleId === 'siege240';
    const gun = view.bu.get(1).rig;
    // The old shot left along +X. The current turret is blocked and
    // points straight across the old firing line on the other side.
    gun.turrets = [];
    gun.blocked = () => true;
    gun.muzzleDir = (_: number, v: Vector3) => v.set(0,0,1);
    const arcH = shell ? 0 : 2.4;
    const sample = (q: number) => ({
      ...projectile(shell ? 'shell' : 'arc', moduleId, 92), shot: 91, arcH,
      sx: 2, sy: 4, tx: 14, ty: 4, progress: q, angle: 0,
      x: 2 + 12 * q, y: 4, z: 4 * arcH * q * (1-q),
    });
    const p = sample(.67);
    view.prevP.set(p.id,p); view.curP.set(p.id,p); view.alpha = 1;
    const r = fire(p);
    assert.ok(r && r.born < view.time, moduleId);
    assert.equal(r.bore,undefined);
    assert.deepEqual([r.px,r.py,r.ez],[p.x,p.y,p.y]);
    assert.ok(Math.abs(r.ex-p.x) <= r.length, 'historical wake must start at the current casing');
    assert.ok(r.dx > 0 && r.dy < 0 && Math.abs(r.dz) < 1e-6);
    const atSeek = r.lastH;
    view.time += .05;
    const next = sample(.71);
    view.curP.set(p.id,next);
    fire(next);
    assert.ok(Math.abs(r.px-next.x)<1e-6 && r.lastH < atSeek && r.py === 4);
    assert.ok(Math.abs(r.dz)<1e-6);
  }
});

test('a replay joined mid-flight keeps the Warlord cannon on its peer’s torso with no false wake', ctx => {
  const globals=globalThis as {document?:unknown}, previous=foundryEnabled();
  const canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  if(!globals.document){
    globals.document={createElement:()=>({getContext:()=>canvas})};
    ctx.after(()=>{delete globals.document;});
  }
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{layer.dispose();setFoundryEnabled(previous);});
  const design=rangeRig('warlord',[null,'cannon','cannon']);
  const battle=new Battle({seed:13,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  battle.spawnBlock(0,1,design,1,[{x:48,y:60}]);
  battle.spawnBlock(1,2,design,1,[{x:48,y:45}]);
  const {view,rounds}=scene();
  delete view.unitHeight;
  view.shotBarrels.clear();
  view.lastBarrel.clear();
  const byId=new Map(battle.units.map(u=>[u.id,u]));
  Object.assign(view,{layer,battle,alpha:1,cam:{k:40},boxes:new Map(),prevU:new Map(),curU:new Map(),hitBudget:60});
  let id:number|undefined;
  while(!battle.done && battle.tick<90){
    battle.step();
    view.time+=.05;
    view.curTick=battle.tick;
    const p=battle.projectiles.find(r=>id===undefined ? r.src===0 && r.progress>.45 : r.id===id);
    if(!p){
      if(id===undefined)continue;
      const hit=battle.events.find(e=>e.t==='hit' && e.round?.id===id);
      assert.ok(hit?.t==='hit' && hit.unit===1);
      const impact=view.directImpact(id,1,false,hit.x,hit.y,hit.moduleId,byId,hit.round);
      assert.ok(impact?.plate && impact.y>view.bu.get(1).rig.height*.55,'impact dropped to a shin');
      return;
    }
    // No previous fire event or posed muzzle is available on a seek.
    const joining=id===undefined;
    if(joining){
      id=p.id;
      for(const u of battle.units)view.bu.set(u.id,view.acquireActor(u));
    }
    view.prevP.set(p.id,p);view.curP.set(p.id,p);
    view.syncProjectiles([p],byId);
    if(joining){
      const r=view.projRec.get(id);
      assert.ok(r.hEnd>view.bu.get(1).rig.height*.55,'restored sight dropped below the torso');
      assert.ok(r.dz<0 && rounds.length>0);
      assert.ok(Math.hypot(r.ex-r.px,r.ey-r.lastH,r.ez-r.py)<=r.length,'wake began at a stale flight position');
      for(const [x,y,z,hx,hy,hz] of rounds){
        assert.ok((hx-x)*r.dx+(hy-y)*r.dy+(hz-z)*r.dz>0,'backwards tracer');
        assert.ok(Math.hypot(hx-r.px,hy-r.lastH,hz-r.py)<=r.length,'tracer detached from casing');
      }
    }
  }
  assert.fail('no Warlord round reached its peer');
});

test('seeking into a shield approach keeps the shell facing downrange and its wake behind it', () => {
  for (const moduleId of ['mortar','howitzer','barrage']) {
    const {view}=scene();
    const units=new Map([[2,{id:2,alive:true,side:1,shield:230,x:14,y:4}]]);
    view.bu.set(2,{posed:true,rig:{S:4,L:3.72,W:3.3,height:2.372,root:{position:new Vector3(14,0,4)}}});
    view.bu.get(1).rig.turrets=[];
    view.bu.get(1).rig.muzzleWorld=()=>new Vector3(4,1.6,8);
    const wake:number[]=[];
    view.fx.trail=(x:number)=>wake.push(x);
    const sample=(q:number)=>({
      ...projectile('arc',moduleId,92),shot:91,arcH:2.4,sx:2,sy:4,tx:14,ty:4,
      progress:q,x:2+12*q,y:4,z:4*2.4*q*(1-q),
    });
    // The unadjusted sim position is already inside the dome. The first
    // visible sample must not draw a backwards sweep from there.
    const p=sample(.9);
    view.prevP.set(p.id,p); view.curP.set(p.id,p); view.alpha=1;
    view.syncProjectiles([p],units);
    const {px,lastH,dx,dy}=view.projRec.get(p.id);
    assert.ok(px<p.x && dx>0 && dy<0,moduleId);
    assert.ok(wake.every(x=>x<=px),moduleId);
    const next=sample(.91);
    view.time+=1/60;
    view.curP.set(p.id,next);
    view.syncProjectiles([next],units);
    const r=view.projRec.get(p.id);
    assert.ok(r.px>px && r.lastH<lastH && dx*r.dx+dy*r.dy>.995,moduleId);
  }
});

test('a detached motor resumes on its own course without walking the rack or firing an ejector again', () => {
  for (const moduleId of ['guidedrocket','rockets','mlrs','missilebattery','tactnuke']) {
    const { view, fire, launches } = scene();
    const rig = view.bu.get(1).rig;
    rig.nextBarrel = () => assert.fail('seek advanced the firing sequence');
    rig.muzzleDir = (_:number, v:Vector3) => v.set(0,0,1);
    rig.blocked = () => true;
    const kind = moduleId === 'mlrs' || moduleId === 'rockets' ? 'rocket' : 'missile';
    const round = {
      ...projectile(kind,moduleId,60), sx:2, sy:4, tx:22, ty:4, x:11, y:4, z:1.2,
      total:20, progress:.45, loft:1.2,
    };
    view.prevP.set(round.id,round); view.curP.set(round.id,round); view.alpha=1;
    const r=fire(round);
    assert.equal(launches.length,0);
    assert.ok(r.motor.visible===1 && r.motor.deployment===1 && r.motor.plumeLimit>0);
    assert.ok(Math.abs(r.px-11)<1e-6 && Math.abs(r.py-4)<1, moduleId);
    assert.ok(r.dx>.95 && Math.abs(r.dz)<.01, moduleId);
    const heading=[r.dx,r.dy,r.dz];
    view.time += 1/60;
    fire(round);
    assert.deepEqual([r.dx,r.dy,r.dz],heading,'flutter between equal snapshots cannot rotate a motor');
    // The carrier turns well away from the shot before the next frame.
    rig.muzzleWorld = (_:number, v:Vector3) => v.set(-4,2,-4);
    view.time += .05;
    const next = {...round,x:12,progress:.5};
    view.curP.set(round.id,next);
    fire(next);
    assert.ok(Math.abs(r.px-12)<1e-6 && Math.abs(r.py-4)<1, moduleId);
    assert.equal(launches.length,0);
  }
});

test('an aircraft seek preserves the height of each bomb and keeps an open dispenser separated', () => {
  for (const moduleId of ['bombs','stuncluster']) {
    const { view, fire } = scene(true);
    const rig = view.bu.get(1).rig;
    rig.root.position.set(4,6,8);
    rig.muzzleCount = () => 2;
    const cluster = moduleId==='stuncluster';
    const rounds=Array.from({length:cluster ? 12 : 2},(_,i)=>({
      ...projectile('arc',moduleId,60+i),shot:cluster ? 60 : 60+i,
      sx:2, sy:8, tx:5, ty:8+(i-5)*.2,
      x:3.8, y:8+(i-5)*.12, z:.6, progress:!cluster && i ? .2 : .6,
    }));
    for (const p of rounds) { view.prevP.set(p.id,p); view.curP.set(p.id,p); }
    view.alpha=1;
    const a=fire(...rounds);
    assert.ok(a.lastH<5 && a.lastH>2);
    if (!cluster) {
      assert.ok(view.projRec.get(61).lastH>a.lastH+.8);
      assert.ok(a.dx>.1 && a.dy<0, 'the released bomb retains its carrier velocity');
    }
    else for (const r of view.projRec.values()) {
      assert.ok(r.drop.separated && !r.drop.opening);
      assert.ok(r.lastH<5);
    }
    for (const p of rounds) p.progress=1;
    fire(...rounds);
    for (const p of rounds) {
      const r=view.projRec.get(p.id);
      assert.deepEqual([r.px,r.py],[p.tx,p.ty]);
    }
  }
});
