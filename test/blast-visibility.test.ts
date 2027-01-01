import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { MODULE_BY_ID } from '../src/shared/parts.ts';

// A horizontal inspection shot framed on the top of a Titan. Use the
// production frustum test so the road really is outside the picture.
function closeup(x = 0, cameraY = 11) {
  const camera = new PerspectiveCamera(32, 1.66, .5, 900);
  camera.position.y = cameraY;
  camera.updateMatrixWorld();
  const at = { x, y: 11, z: -5, top: true, nx: 0, nz: 1 };
  const bursts: number[][] = [], rings: number[][] = [], losses: string[] = [];
  const view = Object.assign(Object.create(FieldView3D.prototype), {
    camera, cam: { k: 160 }, v3: new Vector3(), placeCamera() {},
    projRec: new Map(), time: 1, bu: new Map(),
    dropPoint: () => at, impactFor: () => at, directImpact: () => at, airBurstAt: () => at,
    startFall: () => losses.push('fall'), toWreck() {}, layer: { release() {} },
    fx: {
      trauma: 0, warheadHit() {},
      aoeRing: (...args: number[]) => rings.push(args.slice(0, 4)),
      explosion: (x: number, z: number, _size: number, _type: string, y: number) => bursts.push([x, y, z]),
      flakBurst: (x: number, y: number, z: number) => bursts.push([x, y, z]),
      bigExplosion: () => losses.push('blast'),
    },
  });
  return { view, at, bursts, rings, losses };
}

test('upgrades grow one contact per automatic round, Barrage shell or penetrator without extra fireballs',()=>{
  for(const moduleId of ['quad20','ac20','twin30','autocannon','ac40','avenger','barrage','cannon75','cannon']){
    const {view,rings}=closeup();
    const def=MODULE_BY_ID.get(moduleId)!;
    const sizes:number[]=[], charges:number[]=[];
    view.fx.pop=(_x:number,_y:number,_z:number,r:number)=>sizes.push(r);
    view.fx.explosion=(_x:number,_z:number,r:number)=>sizes.push(r);
    view.fx.piercePlate=(_x:number,_y:number,_z:number,_nx:number,_nz:number,_dy:number,s:number)=>sizes.push(s);
    view.fx.warheadHit=(_x:number,_y:number,_z:number,_nx:number,_nz:number,w:number)=>charges.push(w);
    const levels=[.72,1,1.3,1.6,2];
    for(const k of levels) {
      view.handleEvent({t:'explode',moduleId,x:0,y:-5,round:21,unit:1,
        energy:def.damage!*k,radius:def.splash!},new Map());
    }
    assert.equal(sizes.length,levels.length,moduleId);
    assert.equal(charges.length,0,moduleId);
    assert.ok(sizes.every((r,i)=>r>0 && (!i || r>sizes[i-1])),moduleId);
    assert.equal(rings.length,def.targetsAir && !def.targetsGround ? 0 : levels.length,moduleId);
    assert.ok(rings.every(r=>r[3]===def.splash),moduleId);
  }
});

test('a visible rooftop gets the full detonation while its damage ring stays at the simulation footprint', () => {
  for (const moduleId of ['bombs', 'howitzer', 'guidedrocket', 'flak']) {
    const { view, at, bursts, rings } = closeup();
    const direct = moduleId === 'guidedrocket', air = moduleId === 'flak';
    assert.ok(view.offscreen(0, -5, 5.6));
    assert.ok(!view.offscreen(0, -5, 5.6, 11));
    view.handleEvent({ t: 'explode', x: .25, y: -5, radius: 1.6, moduleId, air,
      ...(direct ? { round: 31, unit: 1 } : { splashRound: 31 }) }, new Map());
    assert.equal(bursts.length, 1, moduleId);
    assert.ok(bursts[0][0] === at.x && bursts[0][1] > 9 && bursts[0][2] === at.z, moduleId);
    assert.deepEqual(rings, air ? [] : [[.25, 0, -5, 1.6]], moduleId);
    if (!air) assert.equal(view.detonations.get(31), at, moduleId);
  }
});

test('a cropped roof keeps a visible ground ring, while a fully offscreen bomb only records its endpoint', () => {
  for (const x of [0, 90]) {
    const { view, at, rings, bursts } = closeup(x, 0);
    view.handleEvent({ t: 'explode', x, y: -5, radius: 1.6, moduleId: 'bombs', splashRound: 31 }, new Map());
    assert.deepEqual(rings, x ? [] : [[0, 0, -5, 1.6]]);
    assert.equal(bursts.length, x ? 0 : 1);
    assert.equal(view.detonations.get(31), at);
  }
});

test('a visible aircraft starts its fall and a tall walker breaks up even when their footprints are outside', () => {
  for (const flying of [false, true]) for (const x of [0, 90]) {
    const { view, losses } = closeup(x);
    const rig = { root: { position: new Vector3(x, flying ? 10 : 0, -5) }, height: flying ? 2 : 12, radius: 1 };
    view.bu.set(1, { rig, posed: true });
    view.handleEvent({ t: 'death', unit: 1, x, y: -5, flying, wreck: 1, kind: 'explosive', size: 2 }, new Map());
    assert.deepEqual(losses, x ? [] : [flying ? 'fall' : 'blast']);
  }
});

test('a falling gunship keeps its visible pose and smoke above the bottom of the frame', () => {
  const { view } = closeup();
  const rig = {
    root: { position: new Vector3(), rotation: new Vector3() },
    tpl: {}, radius: 1, midY: 1, locomote() {}, update() {},
  };
  const shell={sweep(){},intercept(){},fraction:Infinity};
  view.fallers = [{ rig, shell, t: 0, S: 2, heli: true, x: 0, y: 10, z: -5, g: 10, fire: .5,
    vx: 3, vy: -3, vz: 0, pitch: 0, roll: 0, yaw: 0, wp: 0, wy: 0, wr: 0 }];
  const smoke: number[] = [];
  view.layer.submit = () => {};
  view.fx.lod = 1;
  view.fx.crashTrail = (_x: number, y: number) => smoke.push(y);
  view.syncFallers(1 / 60);
  assert.ok(rig.root.position.y < 10 && rig.root.position.y > 9.9);
  assert.deepEqual(smoke, [rig.root.position.y + rig.midY]);
});

test('a leaking aircraft paints one swept trail on a moving puncture at 5 to 144 draws per second',()=>{
  for(const lod of [1,.6]) for(const fps of [5,20,30,60,90,144]) {
    const {view}=closeup();
    const rig={
      root:{position:new Vector3(),rotation:new Vector3()},
      tpl:{},W:2,radius:1,midY:.5,locomote(){},update(){},
    };
    const socket=new Vector3();
    const shell={sweep(){},intercept(){},fraction:Infinity};
    const f={rig,shell,t:0,S:2,heli:true,x:0,y:10,z:-5,g:0,fire:.5,
      vx:3,vy:0,vz:0,pitch:0,roll:0,yaw:0,wp:0,wy:0,wr:0,
      leak:{pose:()=>socket.set(1+f.t,11,-5+2*f.t)},
      previousLeak:new Vector3(1,11,-5)};
    view.fallers=[f];
    view.layer.submit=()=>{};
    view.fx.lod=lod;
    view.fx.hdr=1;
    view.offscreen=()=>false;
    const trace:number[][]=[];
    view.fx.crashTrail=(...values:number[])=>trace.push(values);
    for(let i=0;i<fps;i++) {
      view.syncFallers(1/fps);
      const count=trace.length;
      view.syncFallers(0);
      assert.equal(trace.length,count,'no fuel during a pause');
    }
    assert.equal(trace.length,50*lod);
    for(const [i,[x,y,z]] of trace.entries()){
      const t=i/(50*lod);
      assert.ok(Math.hypot(x-1-t,y-11,z+5-2*t)<1e-6,'wrong release on the rolling plate at '+fps+' FPS');
    }
  }
});
