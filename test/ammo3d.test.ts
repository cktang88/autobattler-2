// Fired ordnance leaves the launcher and shots start at their own gun: on the real render rig (units-adapter Rig),
// spent() hides a launcher's visible ammunition until it reloads, and every muzzle sits on its own turret (not at
// the unit centre), so FieldView3D can spawn each projectile at its own weapon.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/shared/sim/battle.ts';
import { DT } from '../src/shared/sim/types.ts';
import { SunShadow } from '../src/client/render3d/shadow3d.ts';

const ctx2d: unknown = new Proxy({}, {
  get(_t, k) {
    if (k === 'getImageData') return (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) });
    if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => ({ addColorStop() {} });
    if (k === 'measureText') return () => ({ width: 10 });
    return () => {};
  },
  set() { return true; },
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d }) };

const THREE = await import('three');
const { UnitLayer } = await import('../src/client/render3d/units-adapter.ts');
import type { Design } from '../src/shared/types.ts';
import type { BufferGeometry, Mesh, Vector3, InstancedBufferAttribute } from 'three';

const D = (id: string, chassis: string, mobility: string, mounts: (string | null)[]): Design => ({ id, name: id, chassis, mobility, mounts });

test('a fired launcher shows no ammunition until it reloads', () => {
  const layer = new UnitLayer();
  const rig = layer.acquire(D('nuke', 'lance', 'titanlegs', ['tactnuke', null]), 0);
  const i = rig.turrets.findIndex((t) => t?.ammo);
  assert.ok(i >= 0, 'the launcher has visible ammunition');
  const ammo = rig.turrets[i]!.ammo!;
  const meshes: number[] = [];
  ammo.traverse((o) => { const j = rig.tpl.meshes.indexOf(o as Mesh); if (j >= 0) meshes.push(j); });
  assert.ok(meshes.length > 0);
  const size = () => { rig.update(0); const m = new THREE.Matrix4(); rig.meshMatrix(meshes[0]!, m); return new THREE.Vector3().setFromMatrixScale(m).length(); };
  const full = size();
  rig.spent(i, 2);
  assert.ok(size() < full * 0.01, 'hidden after firing');
  for (let t = 0; t < 30; t++) rig.update(0.1);
  assert.ok(size() > full * 0.99, 'back after the reload');
});

test('jet doors open on approach, hold through a ripple and stay empty until the real second sortie', async ctx => {
  const mode = await import('../src/client/foundry-mode.ts');
  const previousMode = mode.foundryEnabled();
  mode.setFoundryEnabled(true);
  ctx.after(() => mode.setFoundryEnabled(previousMode));
  const jet = D('strato', 'stratobomber', 'jet', ['bombs', 'bombs', null, 'shieldL']);
  const targets = D('tank', 'warden', 'treads', ['autocannon', 'plateL']);
  const designs = [jet, targets];
  const b = new Battle({ seed: 4, sides: [
    { designs, units: [{ uid: 1, designId: jet.id, x: 40, y: 4, level: 1, round: 1 }] },
    { designs, units: Array.from({ length: 6 }, (_, i) => ({ uid: i+1, designId: targets.id, x: 20+i*8,
      y: 2, level: 1, round: 1, stance: 'holdPos' as const })) },
  ] });
  const layer = new UnitLayer(), rig = layer.acquire(jet, 0), parked = layer.acquire(jet, 0);
  const { meshes } = rig.tpl;
  const receiver = meshes.findIndex(m => m.name === '0receiver');
  const payload = meshes.findIndex(m => m.name === '0payload');
  assert.ok(receiver >= 0 && payload >= 0);
  const size = (r: typeof rig) => {
    r.update(0);
    const m = new THREE.Matrix4();
    r.meshMatrix(payload, m);
    return new THREE.Vector3().setFromMatrixScale(m).length();
  };
  const loaded = size(parked);
  let releases = 0, fed = 0, empty = 0, opened = false, armed = false;
  for (; !b.done && b.tick < 90/DT && releases < 5;) {
    b.step();
    const m = b.units[0].mounts[0], stage = b.bombRunStage(0, 0);
    const previous = rig.turrets[0]!.charge!;
    rig.gravityStore(0, stage, m.flash, !!m.reloading, DT);
    const position = rig.turrets[0]!.charge!, shown = size(rig) > loaded*.99;
    if (!releases && position > 0 && position < 1) opened = true;
    if (m.flash === 1) {
      assert.equal(previous, 1, 'opened late');
      assert.ok(!shown, 'spent round remained on the rail');
      releases++;
    }
    if (stage === 'ripple') {
      assert.equal(position, 1, 'closed during the stick');
      if (shown) fed++;
    }
    if (m.reloading && !m.flash && stage !== 'ripple') {
      assert.ok(!shown);
      if (position === 0) empty++;
    }
    if (empty && !m.reloading && shown) armed = true;
    if (m.flash === 1 || (releases === 0 && position > 0 && position < 1)) {
      layer.submit(rig, 'normal'); layer.submit(parked, 'normal'); layer.flush();
      const doors = rig.tpl.pool[0]!.meshes[receiver].geometry.attributes.cycleState;
      assert.ok(Math.abs(doors.getY(0)-position) < .004);
      assert.equal(doors.getY(1), 0, 'same-design aircraft shared door motion');
      assert.equal(size(parked), loaded);
    }
  }
  assert.ok(opened && armed && releases === 5 && fed > 1 && empty > 5/DT);
  rig.restPose();
  assert.equal(size(rig), loaded);
  assert.equal(rig.turrets[0]!.charge, 0);
  layer.dispose();
});

test('each muzzle sits on its own weapon, away from the unit centre', () => {
  const layer = new UnitLayer();
  const rig = layer.acquire(D('t', 'titan', 'titanlegs', ['annihilator', 'siegeplasma', null, 'mlrs', null]), 0);
  rig.update(0);
  const m = new THREE.Vector3(), tp = new THREE.Vector3();
  rig.turrets.forEach((t, i) => {
    if (!t || !t.muzzles.length) return;
    rig.muzzleWorld(i, m); rig.turretWorld(i, tp);
    const dc = Math.hypot(m.x, m.z), dt = Math.hypot(m.x - tp.x, m.z - tp.z);
    assert.ok(dt < dc || dc > 0.5, `mount ${i}: muzzle ${dt.toFixed(2)} from its turret, ${dc.toFixed(2)} from the centre`);
  });
  const pts = rig.turrets.map((t, i) => (t?.muzzles.length ? rig.muzzleWorld(i, new THREE.Vector3())!.clone() : null)).filter(Boolean) as Vector3[];
  for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) assert.ok(pts[a]!.distanceTo(pts[b]!) > 0.3, 'weapons fire from different places');
});

test('Twin 120 cycles only the firing slide, then locks the breech and resets on reuse', () => {
  const layer = new UnitLayer();
  const d = D('pair', 'warden', 'treads', ['twin120', null]);
  const rig = layer.acquire(d, 0), other = layer.acquire(d, 0);
  const gun = rig.turrets[0]!;
  const tip = (i: number) => rig.muzzleWorld(0, new THREE.Vector3(), i)!.x;
  rig.update(0);
  const left = tip(0), right = tip(1);
  assert.ok(gun.second && gun.action);
  rig.kick(0, 2.1, 4, rig.nextBarrel(0));
  rig.update(0.05);
  assert.ok(tip(0) < left - 0.1);
  assert.equal(tip(1), right);
  assert.equal(gun.action.position.y, 0);
  rig.update(0.14);
  assert.ok(gun.action.position.y < 0);
  other.update(0.19);
  assert.equal(other.turrets[0]!.action!.position.y, 0, 'no shared animation state');
  rig.update(0.6);
  assert.equal(tip(0), left);
  assert.equal(gun.action.position.y, 0);
  rig.kick(0, 2.1, 4, rig.nextBarrel(0));
  rig.update(0.05);
  assert.equal(tip(0), left);
  assert.ok(tip(1) < right - 0.1);
  rig.restPose();
  rig.update(0.05);
  assert.equal(tip(1), right);
  assert.equal(rig.nextBarrel(0), 0);
});

test('heavy recoil rocks only the suspended mass and settles at the same rate on slow frames', () => {
  const layer = new UnitLayer();
  const design = D('rock', 'warden', 'treads', ['twin120', null]);
  const trace = (steps: number) => {
    const rig = layer.acquire(design, 0);
    rig.update(0);
    const rest = rig.root.matrix.clone();
    const tip = () => rig.muzzleWorld(0, new THREE.Vector3(), 0)!;
    const initial = tip();
    rig.rock(0, 0.85);
    for (let i = 0; i < steps; ++i) rig.update(0.1 / steps);
    assert.deepEqual(rig.root.matrix, rest);
    const moved = tip();
    assert.ok(moved.y > initial.y && moved.x < initial.x);
    rig.update(3);
    assert.ok(tip().distanceTo(initial) < 1e-6);
    return moved;
  };
  assert.ok(trace(1).distanceTo(trace(12)) < 1e-6);
});

test('empty prewarmed pools stay out of render lists, including across shadow tier changes', () => {
  const layer = new UnitLayer();
  const r = layer.acquire(D('test', 'scout', 'wheels', ['mg']), 0);
  r.update(0);
  const seen = () => layer.group.children.filter(m => m.visible);
  layer.submit(r, 'normal'); layer.flush();
  const n = seen().length;
  assert.ok(n > 1);
  assert.ok(layer.prewarm());
  assert.equal(seen().length, n);
  layer.setShadowTier(0);
  assert.equal(seen().length, n); // close ground view retains contact occlusion
  layer.submit(r, 'normal'); layer.setFar(true); layer.flush();
  assert.equal(seen().length, n - 1); // distant view saves the extra pass
  layer.flush();
  layer.setShadowTier(Infinity);
  assert.equal(seen().length, 0);
  layer.submit(r, 'normal'); layer.flush();
  assert.equal(seen().length, n);
  layer.dispose();
});

test('fit view gives the busiest batch first access to LOD, and restores the close mesh on zoom', () => {
  const layer = new UnitLayer();
  const design = D('swarm', 'scout', 'wheels', ['mg']);
  const a = layer.acquire(design, 0), b = layer.acquire(design, 1);
  a.update(0); b.update(0);
  layer.submit(a, 'normal'); layer.submit(b, 'normal'); layer.submit(b, 'normal');
  layer.setFar(true); layer.flush();
  assert.equal(a.tpl.lo, undefined);
  assert.ok(b.tpl.lo);
  const i = b.tpl.lo.findIndex((g, i) => g !== b.tpl.meshes[i].geometry);
  assert.ok(i >= 0);
  const im = b.tpl.pool[0]!.meshes[i];
  assert.equal(im.geometry, b.tpl.lo[i]);
  layer.submit(b, 'normal'); layer.setFar(false); layer.flush();
  assert.equal(im.geometry.attributes.position, b.tpl.meshes[i].geometry.attributes.position);
  layer.dispose();
});

test('one formation draws detailed units in front and simplified units behind at the same time', () => {
  const layer = new UnitLayer();
  const design = D('ranks', 'scout', 'wheels', ['mg']);
  const a = layer.acquire(design, 0), b = layer.acquire(design, 0);
  a.update(0); b.update(0);
  layer.submit(a, 'normal', false); layer.submit(b, 'normal', true);
  layer.flush();
  const tpl = a.tpl;
  assert.ok(tpl.lo);
  const i = tpl.lo.findIndex((g, i) => g !== tpl.meshes[i].geometry);
  assert.ok(i >= 0);
  const active = () => layer.group.children.filter(o => o.visible).map(o => (o as Mesh).geometry);
  assert.ok(active().includes(tpl.lo[i]));
  assert.ok(active().includes(tpl.meshes[i].geometry));
  layer.submit(a, 'normal', false); layer.setFar(true); layer.flush();
  assert.ok(!active().includes(tpl.lo[i]));
  assert.ok(active().includes(tpl.meshes[i].geometry));
  layer.dispose();
});

test('vehicles roll outward, aircraft bank inward and neither rotates the ground contact', () => {
  const layer = new UnitLayer();
  for (const [design, direction] of [[D('turn', 'warden', 'treads', ['twin120']), -1], [D('jet', 'strikejet', 'jet', ['guidedrocket']), 1]] as const) {
    const rig = layer.acquire(design, 0);
    rig.update(0);
    const root = rig.root.matrix.clone();
    const dir = () => rig.muzzleDir(0, new THREE.Vector3())!.y;
    const initial = dir();
    const tilt = () => new THREE.Vector3().setFromMatrixColumn(rig.turrets[0]!.yaw.matrixWorld, 1).normalize().z;
    for (let j = 0; j < 8; j++) { rig.locomote(0.2, true, j * 0.05, 0.05, 0.2, 0, 0.08); rig.update(0.05); }
    assert.ok(tilt() * direction > 0.01);
    assert.deepEqual(rig.root.matrix, root);
    rig.locomote(0, false, 0, 0.05); rig.update(0.05);
    if (direction < 0) assert.ok(dir() < initial, 'nose dips under braking');
    rig.update(3);
    assert.ok(Math.abs(tilt()) < 1e-6);
  }
});

test('a full articulated batch uploads one tint stream only when its values change', () => {
  const layer = new UnitLayer();
  const rig = layer.acquire(D('stream', 'scout', 'wheels', ['mg']), 0);
  rig.update(0);
  const draw = () => { layer.submit(rig, 'normal'); layer.flush(); };
  draw();
  const parts = rig.tpl.pool[0]!.meshes;
  const hardParts = parts.filter((_,j) => !rig.tpl.isBlob[j]);
  const contacts = parts.filter((_,j) => rig.tpl.isBlob[j]);
  const attr = hardParts[0].instanceColor!;
  assert.ok(hardParts.length > 1 && hardParts.every(p => p.instanceColor === attr));
  // A contact batch can have one instance per sole as well as the main
  // shadow. It cannot share the shorter per-hull color stream.
  assert.ok(contacts.length && contacts.every(p => p.instanceColor === null));
  const version = attr.version;
  draw();
  assert.equal(attr.version, version);
  rig.tr = 2;
  draw();
  assert.equal(attr.version, version + 1);
  assert.equal(attr.getX(0), 2);
  layer.dispose();
});

test('rotary tips follow each turning tube through recoil while the feed shoe travels independently', () => {
  const layer = new UnitLayer();
  for (const [design, count] of [
    [D('heavy', 'goliath', 'megatracks', ['avenger', 'cannon', 'shieldH', 'plateM']), 7],
    [D('light', 'striker', 'halftrack', ['minigun', 'minigun', 'targeting']), 6],
  ] as const) {
    const rig = layer.acquire(design, 0);
    const gun = rig.turrets[0]!;
    assert.ok(gun.spin && gun.action);
    assert.equal(rig.muzzleCount(0), count);
    rig.update(0);
    const tip = (i: number) => rig.muzzleWorld(0, new THREE.Vector3(), i)!;
    const inRotor = (i: number) => tip(i).applyMatrix4(gun.spin!.matrixWorld.clone().invert());
    const local = gun.muzzles.map((_, i) => inRotor(i));
    for (let i = 0; i < count; i++) {
      assert.equal(rig.nextBarrel(0), i);
      assert.ok(local[i].distanceTo(local[(i + 1) % count]) > gun.r * 0.13);
    }
    const rest = tip(0);
    rig.kick(0, 1, 9, rig.nextBarrel(0));
    rig.update(0.031);
    assert.ok(gun.spin.rotation.x > 0 && gun.recoil.position.x < 0);
    assert.ok(gun.action.position.z < 0 && rest.distanceTo(tip(0)) > 0.05);
    for (let i = 0; i < count; i++) assert.ok(local[i].distanceTo(inRotor(i)) < 1e-6);
    rig.update(0.15);
    assert.equal(gun.action.position.z, 0);
  }
});

test('optical barrels carry each lens all the way to its sunshade at both detail levels', async () => {
  const { withDetail } = await import('../src/client/proto3d/geo.ts');
  const { buildTurret } = await import('../src/client/proto3d/weapons3d.ts');
  const { makeKit } = await import('../src/client/proto3d/materials.ts');
  const { MODULE_BY_ID } = await import('../src/shared/parts.ts');
  for (const id of ['laser', 'leech', 'twinlaser', 'prism']) for (const detail of [1, 0.45]) {
    const t = withDetail(detail, () => buildTurret(MODULE_BY_ID.get(id)!, 4, makeKit(0), false, undefined, 2));
    // Inspect only the moving optics. A stationary guide or cable can hide
    // a gap between the barrel and its end cell in a side view.
    t.recoil.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    for (const m of t.muzzles) for (let i = 60; i < 99; i++) {
      ray.set(new THREE.Vector3(m.position.x * i / 100, 3, m.position.z), new THREE.Vector3(0, -1, 0));
      assert.ok(ray.intersectObject(t.recoil, true).length, id + ' has an unsupported cell at ' + i + '%');
    }
  }
});

test('ground rings and the Dreadnought deck follow a target across both broadsides with a stationary hull', () => {
  const layer = new UnitLayer();
  for (const d of [
    D('siege','lance','titanlegs',['massdriver',null]),
    D('crawler','goliath','megatracks',['avenger','cannon']),
    D('ship','dreadnought','gravlift',['siegeplasma']),
    D('carrier','carrier','gravlift',['missilebattery']),
    D('arty','warden','treads',['howitzer',null]),
  ]) {
    const rig = layer.acquire(d, 0), gun = rig.turrets[0]!;
    assert.ok(!gun.fixed, d.id);
    const before = rig.root.quaternion.clone();
    for (const direction of [Math.PI/2, 2.9, -2.9, -Math.PI/2, 0]) {
      for (let i=0; i<18; i++) { rig.aim(0, direction, 1/60); rig.update(1/60); }
      assert.ok(Math.cos(direction + gun.yaw.rotation.y) > .9999, d.id);
      assert.ok(rig.root.quaternion.angleTo(before) < 1e-5, d.id);
    }
  }
});

test('Lance roof station counter-rotates on its moving host and Goliath fires over its flank gun', () => {
  const layer = new UnitLayer();
  const rig = layer.acquire(D('cover','lance','titanlegs',['massdriver','heavyflak']),0);
  const rail = rig.turrets[0]!, roof = rig.turrets[1]!;
  for (const bearing of [-2.9, 2.9, 1.5, 0]) {
    for (let i=0; i<32; i++) {
      rig.aim(0,bearing,1/60);
      rig.aim(1,-1.1,1/60);
      rig.update(1/60);
    }
    assert.ok(Math.cos(rail.yaw.rotation.y + roof.yaw.rotation.y - 1.1) > .9999);
  }
  const heavy = layer.acquire(D('mixed','goliath','megatracks',['avenger','cannon']),0);
  const [main, flank] = heavy.turrets;
  assert.ok(main && flank);
  const bore = (g: typeof main) => g.yaw.position.y + g.pitch.position.y * g.yaw.scale.y;
  assert.ok(bore(main) - bore(flank) > .7);
});

test('Foundry reloads, muzzle positions and far geometry survive instancing', async () => {
  const mode=await import('../src/client/foundry-mode.ts');
  const previous=mode.foundryEnabled();
  mode.setFoundryEnabled(true);
  const layer=new UnitLayer();
  try {
    const design=D('volley','striker','spider',['mlrs','mlrs',null]);
    const rig=layer.acquire(design,0);
    const ammo=rig.turrets[0]!.ammo!;
    assert.ok(ammo);
    const index=rig.tpl.meshes.indexOf(ammo.children[0] as Mesh);
    const size=()=>{
      rig.update(0);
      const matrix=new THREE.Matrix4();
      rig.meshMatrix(index,matrix);
      return new THREE.Vector3().setFromMatrixScale(matrix).length();
    };
    const full=size();
    const position=()=>{
      const matrix=new THREE.Matrix4();
      rig.meshMatrix(index,matrix);
      return new THREE.Vector3().setFromMatrixPosition(matrix);
    };
    const home=position();
    const first=rig.muzzleWorld(0,new THREE.Vector3())!.clone();
    rig.spent(0,1);
    assert.ok(size()<full*.01);
    assert.ok(first.distanceTo(rig.muzzleWorld(0,new THREE.Vector3())!)<.0001);
    rig.update(.87);
    assert.ok(size()>full*.99);
    const entering=position();
    assert.ok(entering.distanceTo(home)>.001,'replacement rounds come up the tube');
    rig.update(.08);
    assert.ok(position().distanceTo(home)<entering.distanceTo(home));
    rig.update(.15);
    assert.ok(position().distanceTo(home)<1e-6);
    assert.ok(size()>full*.99);
    layer.submit(rig,'normal',true);
    layer.flush();
    assert.ok(rig.tpl.lo);
    const tris=(g:BufferGeometry)=>g.index?.count??g.attributes.position.count;
    const low=rig.tpl.lo.reduce((n,g)=>n+tris(g),0);
    const high=rig.tpl.meshes.reduce((n,m)=>n+tris(m.geometry),0);
    assert.ok(low<high*.5);
    const hull=rig.tpl.lo[rig.tpl.meshes.findIndex(m=>m.name==='hull')];
    const vertices=hull.attributes.position.count;
    assert.equal(new Set(hull.index!.array).size,vertices);
    assert.ok(hull.index!.array.every(i=>i<vertices));
    assert.equal(hull.attributes.stamping.normalized,true);
    for(const attr of Object.values(hull.attributes))assert.equal(attr.count,vertices);

    // A single type can stretch from the camera into the back ranks.
    // Each distance must keep its own instance stream and vertex buffers.
    const near=layer.acquire(design,0), tiny=layer.acquire(design,0);
    near.update(0);
    tiny.update(0);
    layer.submit(near,'normal',false);
    layer.submit(rig,'normal',true);
    layer.submit(tiny,'normal','formation');
    layer.flush();
    assert.ok(rig.tpl.formation);
    assert.ok(rig.tpl.formation.reduce((n,g)=>n+tris(g),0)<low*.75);
    assert.equal(rig.tpl.lo.reduce((n,g)=>n+tris(g),0),low);
    const j=rig.tpl.meshes.findIndex(m=>m.name==='hull');
    for (const geometry of [rig.tpl.meshes[j].geometry, hull, rig.tpl.formation[j]]) {
      const batch=layer.group.children.find(o=>o instanceof THREE.InstancedMesh && o.geometry.attributes.position===geometry.attributes.position);
      assert.ok(batch instanceof THREE.InstancedMesh);
      assert.equal(batch.count,1);
      assert.ok(batch.material instanceof THREE.Material);
      assert.equal(!!batch.material.defines?.FIELD_COAT, geometry !== rig.tpl.meshes[j].geometry);
      assert.equal(geometry.attributes.stamping.normalized,true);
    }
    // Cull offscreen pivots only if all moving parts have left the view.
    const camera=new THREE.OrthographicCamera(-5,5,5,-5,.01,100);
    camera.position.z=25;
    camera.updateMatrixWorld();
    near.root.position.x=50;
    near.update(0);
    tiny.root.position.x=5.01;
    tiny.update(0);
    for(const r of [near,tiny,rig]) layer.submit(r,'normal','formation');
    layer.flush(camera);
    const formation=layer.group.children.find(o=>o instanceof THREE.InstancedMesh && o.geometry===rig.tpl.formation![j]);
    assert.ok(formation instanceof THREE.InstancedMesh);
    assert.equal(formation.count,2);
    const transform=new THREE.Matrix4();
    formation.getMatrixAt(0,transform);
    assert.ok(transform.elements[12]>4);
    layer.submit(near,'normal','formation');
    layer.flush(camera);
    assert.equal(formation.count,0);
  } finally {
    layer.dispose();
    mode.setFoundryEnabled(previous);
  }
});

test('offscreen aircraft cast onto the field without being drawn in the camera pass', async t => {
  const mode = await import('../src/client/foundry-mode.ts');
  const previous = mode.foundryEnabled();
  mode.setFoundryEnabled(true);
  const layer = new UnitLayer();
  t.after(() => { layer.dispose(); mode.setFoundryEnabled(previous); });
  const { STARTER_DESIGNS } = await import('../src/shared/starters.ts');
  const hornet = STARTER_DESIGNS.find(d => d.name === 'Hornet')!;
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, .01, 100);
  camera.position.set(0, 30, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const sun = new SunShadow(new THREE.DirectionalLight(), [1, 1, 0], [0, 0, 0]);
  sun.fit([-5, 0, -5, 5, 4, 5]);
  layer.setShadowTier(2);
  // One visible aircraft, one casting into the frame from the right,
  // one casting away from the frame, and two that cannot reach it.
  const planes = [[8, 0], [-8, 0], [15, 0], [0, 0], [8, 8]].map(([x, z]) => {
    const r = layer.acquire(hornet, 0);
    r.root.position.set(x, 4, z);
    r.update(0);
    layer.submit(r, 'normal', false);
    return r;
  });
  layer.flush(camera, sun);
  const mesh = layer.group.children.find(o => o instanceof THREE.InstancedMesh && o.castShadow);
  assert.ok(mesh instanceof THREE.InstancedMesh);
  const matrix = new THREE.Matrix4();
  assert.equal(mesh.count, 1);
  mesh.getMatrixAt(0, matrix);
  assert.ok(Math.abs(matrix.elements[12]) < 1);
  (mesh.onBeforeShadow as () => void)();
  assert.equal(mesh.count, 2);
  mesh.getMatrixAt(1, matrix);
  assert.ok(matrix.elements[12] > 7 && matrix.elements[12] < 9);
  (mesh.onAfterShadow as () => void)();
  assert.equal(mesh.count, 1);

  // A batch consisting entirely of casters must still reach the light.
  layer.submit(planes[0], 'normal', false);
  layer.flush(camera, sun);
  assert.equal(mesh.count, 0);
  assert.ok(mesh.visible);
  (mesh.onBeforeShadow as () => void)();
  assert.equal(mesh.count, 1);
  (mesh.onAfterShadow as () => void)();
  assert.equal(mesh.count, 0);

  layer.setShadowTier(Infinity);
  layer.submit(planes[0], 'normal', false);
  layer.flush(camera, sun);
  assert.equal(mesh.visible, false);
  assert.equal(mesh.castShadow, false);
});

test('Foundry actuators share geometry but charge, vent, heat and reload per gun and vehicle', async t => {
  const mode = await import('../src/client/foundry-mode.ts');
  const previous = mode.foundryEnabled();
  mode.setFoundryEnabled(true);
  t.after(() => mode.setFoundryEnabled(previous));
  const { prepareWeapon } = await import('../src/client/proto3d/weapons3d.ts');
  const layer = new UnitLayer();
  const design = D('beam', 'warden', 'treads', ['twinlaser', null]);
  const a = layer.acquire(design, 0), b = layer.acquire(design, 0);
  const gun = a.turrets[0]!;
  function draw() {
    layer.submit(a, 'normal');
    layer.submit(b, 'normal');
    layer.flush();
  }
  const part = (kind: number) => {
    const j = a.tpl.meshes.findIndex(mesh => {
      const machine = mesh.geometry.attributes.machine;
      if (machine) for (let i = 0; i < machine.count; i++) if (machine.getX(i) === kind) return true;
      return false;
    });
    assert.ok(j >= 0, 'missing mechanism ' + kind);
    return a.tpl.pool[0]!.meshes[j];
  };
  a.update(0); b.update(0); draw();
  const vents = part(3), barrel = part(1), lens = part(2), shutter = part(5);
  const state = barrel.geometry.attributes.cycleState as InstancedBufferAttribute;
  assert.equal(state, shutter.geometry.attributes.cycleState);
  assert.equal(state, lens.geometry.attributes.cycleState);
  assert.equal(state.getY(0), 0);
  const version = state.version;
  draw();
  assert.equal(state.version, version, 'stationary batches skip updates');
  prepareWeapon(gun, .02, true, false, .18);
  a.update(.18); draw();
  assert.ok(state.getY(0) > .85 && state.getY(1) === 0, 'only targeting gun opens');
  a.kick(0); a.update(.05); draw();
  assert.ok(state.getX(0) > .1 && state.getX(1) === 0);
  assert.ok(vents.geometry.attributes.cycleState.getX(0) > .1);
  prepareWeapon(gun, 0, false, false, 1);
  a.update(1); draw();
  assert.equal(state.getY(0), 0, 'shutters closed after losing lock');
  layer.setFar(true); draw();
  assert.equal(barrel.geometry.attributes.cycleState, undefined);
  layer.setFar(false); draw();
  assert.equal(barrel.geometry.attributes.cycleState, state);
  a.restPose(); draw();
  assert.equal(state.getX(0), 0, 'pooled rig loses residual heat');
  const cannon = layer.acquire(D('shell', 'warden', 'treads', ['twin120', null]), 0);
  const heavy = cannon.turrets[0]!;
  cannon.kick(0);
  cannon.update(.05);
  assert.equal(heavy.feed, 0, 'safety interlock during slide recoil');
  cannon.update(.32);
  assert.ok((heavy.feed ?? 0) > .99 && heavy.action!.position.y < 0);
  cannon.update(.6);
  assert.equal(heavy.feed, 0);
  assert.equal(heavy.action!.position.y, 0);
  layer.dispose();
});

test('Hornet retains both intake lips and swept blades from above across all distant bands', async ctx => {
  const mode = await import('../src/client/foundry-mode.ts');
  const previous = mode.foundryEnabled();
  mode.setFoundryEnabled(true);
  const layer = new UnitLayer();
  ctx.after(() => { layer.dispose(); mode.setFoundryEnabled(previous); });
  const { STARTER_DESIGNS } = await import('../src/shared/starters.ts');
  const rig = layer.acquire(STARTER_DESIGNS.find(d => d.name === 'Hornet')!, 1);
  rig.update(0);
  for (const band of ['formation', 'miniature'] as const) {
    layer.submit(rig, 'normal', band);
    layer.flush();
  }
  // Bounds can survive while all but a few slivers between the pins vanish.
  // Compare upward-facing area in the common local XZ plane of each part.
  function upward(g: BufferGeometry, side=0) {
    const p = g.attributes.position, idx = g.index!.array;
    let sum = 0;
    for (let j=0; j<idx.length; j+=3) {
      const a=idx[j], b=idx[j+1], c=idx[j+2];
      if (side*p.getZ(a)<0) continue;
      sum += Math.max(0, (p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))
        - (p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a)));
    }
    return sum/2;
  }
  const { meshes, lo, formation, miniature } = rig.tpl;
  const rotors = meshes.filter(m => m.parent?.name === 'rotor');
  assert.equal(rotors.length, 2);
  const gear = meshes.findIndex(m => m.name === 'gear');
  const hull = meshes.findIndex(m => m.name === 'hull');
  assert.ok(gear>=0 && hull>=0 && lo && formation && miniature);
  // Keep the painted fuselage, but pay for the fan silhouette by removing
  // subpixel body details. The miniature must fit half the field budget.
  const indices = (band: BufferGeometry[]) => band.reduce((n,g) => n+g.index!.count, 0);
  assert.ok(indices(miniature) < indices(lo)*.5);
  assert.ok(upward(miniature[hull]) > upward(lo[hull])*.5);
  for (const band of [lo, formation, miniature]) {
    for (const side of [-1, 1])
      assert.ok(upward(band[gear], side) > .2*upward(meshes[gear].geometry, side), 'intake lip');
    for (const rotor of rotors)
      assert.ok(upward(band[meshes.indexOf(rotor)]) > .55*upward(rotor.geometry), rotor.name);
  }
});

test('small formations keep wings, rotors, outboard rails and separate aiming pivots', async () => {
  const mode=await import('../src/client/foundry-mode.ts');
  const previous=mode.foundryEnabled();
  mode.setFoundryEnabled(true);
  const layer=new UnitLayer();
  try {
    const {STARTER_DESIGNS} = await import('../src/shared/starters.ts');
    for(const name of ['Hornet','Strafer','Buzzsaw','Lancer']) {
      const rig=layer.acquire(STARTER_DESIGNS.find(d=>d.name===name)!,0);
      rig.update(0);
      layer.submit(rig,'normal','formation');
      layer.flush();
      const {lo,formation}=rig.tpl;
      assert.ok(lo && formation && formation.length === lo.length);
      let before=0, after=0;
      for(const [i,g] of lo.entries()){
        const tiny=formation[i];
        before+=g.index?.count??0;
        after+=tiny.index?.count??0;
        if(tiny===g) continue;
        g.computeBoundingBox();
        tiny.computeBoundingBox();
        const size=g.boundingBox!.getSize(new THREE.Vector3());
        const margin=.08*Math.max(size.x,size.y,size.z);
        assert.ok(tiny.boundingBox!.clone().expandByScalar(margin).containsBox(g.boundingBox!),name);
      }
      assert.ok(after<before,name);
      layer.submit(rig,'normal','miniature');
      layer.flush();
      const tiny=rig.tpl.miniature;
      assert.ok(tiny && tiny.length === lo.length);
      const counts=tiny.reduce((sum,g)=>sum+(g.index?.count??0),0);
      assert.ok(counts < after, name);
      if (name === 'Buzzsaw' || name === 'Lancer') assert.ok(counts < before * .36, name);
      for (const [i,g] of tiny.entries()) {
        if (g===lo[i]) continue;
        const full=lo[i].boundingBox!;
        const size=full.getSize(new THREE.Vector3());
        const margin=.08*Math.max(size.x,size.y,size.z);
        assert.ok(g.boundingBox!.clone().expandByScalar(margin).containsBox(full),name);
      }
    }
  } finally {layer.dispose(); mode.setFoundryEnabled(previous);}
});

test('two Barrage magazines can empty and reload independently without sharing state with another vehicle',async ctx=>{
  const mode=await import('../src/client/foundry-mode.ts');
  const {FieldView3D}=await import('../src/client/render3d/FieldView3D.ts');
  const prev=mode.foundryEnabled();
  mode.setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{layer.dispose();mode.setFoundryEnabled(prev);});
  const design=D('barrage','riot','treads',['grenade','grenade']);
  const b=new Battle({seed:7,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
  b.spawnBlock(0,1,design,1,[{x:20,y:40}]);
  const u=b.units[0],rig=layer.acquire(design,0), parked=layer.acquire(design,0);
  const actor={rig,posed:false,fireLines:[]};
  const noop=()=>{};
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    time:0,alpha:1,curU:new Map(),prevU:new Map(),bu:new Map(),ruts:{stamp:noop},
    cam:{k:48},fx:{lod:1,trackDust:noop},
    layer:{submit:noop},offscreen:()=>false,baseHeight:()=>0,unitHeight:()=>.6,
    trackVis:noop,heat:noop,drawShield:noop,drawBars:noop,farRank:noop
  });
  const cells=[0,1].map(i=>{
    const index=rig.tpl.meshes.findIndex(m=>m.name===i+'receiver');
    const tags=rig.tpl.meshes[index].geometry.getAttribute('machine');
    const thresholds=new Set<number>();
    for(let j=0;j<tags.count;j++) if(tags.getX(j)===40)thresholds.add(tags.getY(j)/8192);
    assert.deepEqual([...thresholds].sort(),[.125,.375,.625,.875]);
    return {index,thresholds};
  });
  parked.update(0);
  for(const ammo of [[4,4],[3,2],[1,4],[0,3],[0,0],[4,1],[4,4]]){
    for(let i=0;i<2;i++){
      u.mounts[i].ammo=ammo[i];
      u.mounts[i].reloading=ammo[i]===0;
    }
    view.poseUnit(u,actor,DT,new Map());
    layer.submit(rig,'normal');
    layer.submit(parked,'normal');
    layer.flush();
    for(const [i,{index,thresholds}] of cells.entries()){
      const state=rig.tpl.pool[0]!.meshes[index].geometry.attributes.driveState;
      assert.equal([...thresholds].filter(x=>state.getW(0)<=x).length,ammo[i]);
      assert.equal(state.getW(1),0,'parked vehicle lost a round');
    }
  }
  rig.turrets[0]!.spent=1;
  rig.restPose();
  assert.equal(rig.turrets[0]!.spent,0,'pooled rig retained a spent magazine');
});

test('single close hull culls articulated parts independently, keeping extended actuators and later instances', async t => {
  const mode = await import('../src/client/foundry-mode.ts');
  const { STARTER_DESIGNS } = await import('../src/shared/starters.ts');
  const { deploy } = await import('./helpers/actuators.ts');
  const previous = mode.foundryEnabled();
  mode.setFoundryEnabled(true);
  const layer = new UnitLayer();
  t.after(() => { layer.dispose(); mode.setFoundryEnabled(previous); });
  const design = STARTER_DESIGNS.find(d => d.id === 'starter-juggernaut')!;
  const first = layer.acquire(design, 0), second = layer.acquire(design, 0);
  first.root.position.set(12, 0, -3);
  first.root.rotation.y = .9;
  first.aim(0, .5, .1);
  first.update(.1);
  second.update(.1);
  layer.submit(first, 'normal', false);
  layer.flush();
  const commands = new Set<string>(), point = new THREE.Vector3(), matrix = new THREE.Matrix4();
  let tested = 0;
  for (const mesh of layer.group.children) {
    if (!(mesh instanceof THREE.InstancedMesh) || !mesh.frustumCulled) continue;
    assert.ok(!mesh.geometry.attributes.drive);
    const source = first.tpl.meshes.find(m => m.geometry.attributes.position === mesh.geometry.attributes.position)!;
    assert.ok(mesh.boundingSphere);
    mesh.getMatrixAt(0, matrix);
    for (const stroke of [.5, 1]) {
      const g = source.geometry.clone();
      deploy(g, commands, stroke);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        point.fromBufferAttribute(p, i).applyMatrix4(matrix);
        assert.ok(mesh.boundingSphere.distanceToPoint(point) < 1e-5, source.name);
      }
      g.dispose();
    }
    tested++;
  }
  assert.ok(tested > 3 && commands.size > 1);
  layer.submit(first, 'normal', false);
  layer.submit(second, 'normal', false);
  layer.flush();
  for (const m of layer.group.children) assert.equal(m.frustumCulled, false);
});

test('Mantis wrists yield against a closing plate through the dwell and release once', async t => {
  const mode = await import('../src/client/foundry-mode.ts');
  const { ToolContacts } = await import('../src/client/render3d/toolContact.ts');
  const { fitToolStroke, seatTool } = await import('../src/client/render3d/toolReach.ts');
  const { toolStop } = await import('../src/client/render3d/bore-clearance.ts');
  const previous = mode.foundryEnabled();
  mode.setFoundryEnabled(true);
  const layer = new UnitLayer();
  t.after(() => { layer.dispose(); mode.setFoundryEnabled(previous); });
  const plate = layer.acquire(D('front','warden','treads',['cannon']),1);
  plate.root.position.x = 2.29;
  const d = D('rush','mantis','legs',['shockprod','shockprod']);
  const profile = [[1,0],[1,.021],[1,-.021],[.94,.058],[.94,-.058]];
  for (const [hz,yaw] of [[20,0],[30,0],[60,0],[120,0],[20,.24],[60,-.24]]) {
    plate.root.rotation.y = Math.PI+yaw;
    plate.update(0);
    const rig = layer.acquire(d,0), dt = 1/hz;
    const q = new ToolContacts(), hits = [0,0];
    rig.update(0);
    for (const i of [0,1]) {
      rig.kick(i);
      fitToolStroke(rig,i,{x:0,y:0},plate,{x:plate.root.position.x,y:0});
      q.push(rig.turrets[i]!,()=>hits[i]++, (closing,pressing)=>seatTool(rig,i,plate,closing,pressing),true);
    }
    for (let f=1; f<=hz*.5; f++) {
      rig.root.position.x = Math.min(.29,f*dt*2.6);
      rig.update(dt);
      q.flush(dt);
      for (const i of [0,1]) {
        const tip = rig.muzzleWorld(i,new THREE.Vector3())!;
        const dir = rig.muzzleDir(i,new THREE.Vector3())!;
        const from = tip.clone().addScaledVector(dir,-.55), to = tip.clone().addScaledVector(dir,.8);
        assert.ok(toolStop(plate.tpl.solids,plate,from,to));
        // The marker runs between the copper shoes. At an oblique
        // approach the nearer stud or its collar takes the load first.
        const wrist = rig.turrets[i]!;
        let clearance = to.sub(tip).dot(dir);
        for (const side of [-1,1]) for (const [x,y] of profile) {
          const stud = new THREE.Vector3(x,y,side*.105).multiplyScalar(wrist.muzzles[0].position.x)
            .applyMatrix4(wrist.recoil.matrixWorld);
          from.copy(stud).addScaledVector(dir,-.55);
          to.copy(stud).addScaledVector(dir,.8);
          if (toolStop(plate.tpl.solids,plate,from,to)) clearance = Math.min(clearance,to.sub(stud).dot(dir));
        }
        assert.ok(clearance > -.011, `${hz} Hz wrist ${i} crossed by ${-clearance}`);
        if (hits[i] && f/hz < .118) assert.ok(clearance < .002, 'lost pressure during dwell');
        assert.ok(Math.abs(wrist.recoil.position.x - wrist.second!.position.x*2) < 1e-6);
      }
    }
    assert.deepEqual(hits,[1,1]);
    assert.ok(rig.turrets.every(w=>w?.recoil.position.x === 0));
    layer.release(rig);
  }
});

test('Mantis keeps its load-bearing sole fixed through a moving strike and braking', async t => {
  const mode = await import('../src/client/foundry-mode.ts');
  const previous = mode.foundryEnabled();
  mode.setFoundryEnabled(true);
  const layer = new UnitLayer();
  t.after(() => { layer.dispose(); mode.setFoundryEnabled(previous); });
  const d = D('runner','mantis','legs',['shockprod','shockprod']);
  for (const hz of [30,60,120]) {
    const rig = layer.acquire(d,0), dt = 1/hz;
    const soles = rig.tpl.soles!;
    assert.equal(soles.length,2);
    const m = new THREE.Matrix4();
    const sample = () => soles.map(s=>{
      rig.meshMatrix(s.mesh,m);
      return new THREE.Vector3().setFromMatrixPosition(m.multiply(s.local));
    });
    rig.update(0);
    let last = sample(), swinging = false, landing = false;
    for (let i=0;i<hz;i++) {
      const moving = i < hz*.6, dx = moving ? 4.07*dt : 0;
      if (i===hz*.5) { rig.kick(0); rig.kick(1); }
      rig.root.position.x+=dx;
      rig.locomote(dx,moving,i*dt,dt);
      rig.update(dt);
      const feet = sample();
      assert.ok(feet.some(p=>Math.abs(p.y)<1e-6));
      for (const [j,p] of feet.entries()) {
        const q = last[j];
        if (!moving || (p.y<1e-6 && q.y<1e-6)) {
          assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<1e-5, 'sliding sole at '+hz+' Hz on frame '+i);
        }
        if (i>hz*.5 && moving && p.y>.01) swinging=true;
        if (!moving) {
          assert.ok(p.y<=q.y+1e-6);
          if (p.y>1e-4) landing=true;
        }
      }
      last=feet;
    }
    assert.ok(swinging && landing && last.every(p=>Math.abs(p.y)<1e-6));
    layer.release(rig);
  }
});

test('lift and cooling fans turn forward across frame rates without slowing other machinery', async t => {
  const mode = await import('../src/client/foundry-mode.ts');
  const previous = mode.foundryEnabled();
  mode.setFoundryEnabled(true);
  const layer = new UnitLayer();
  t.after(() => { layer.dispose(); mode.setFoundryEnabled(previous); });
  for (const [id,drive,mounts,count,blades,rate] of [
    ['gunship','rotor',['ac40','ac40'],2,3,24],
    ['heavyheli','rotor',['rockets','rockets'],2,4,20],
    ['bomberhull','rotor',['bombs'],4,7,30],
    ['saucer','hover',['prism'],2,9,27],
    ['carrier','gravlift',['avenger','cannon'],4,9,17],
    ['juggernaut','treads',['plasmaorb'],2,9,10.7],
    ['petrel','hover',['laser'],2,11,7.86],
  ] as const) {
    const rig = layer.acquire(D(id,id,drive,[...mounts]),0);
    const hubs = rig.tpl.meshes.flatMap((m,i)=>m.parent?.name === 'rotor' ? [i] : []);
    assert.equal(hubs.length,count,id);
    let clock = .37;
    const pose = (dt:number) => {
      clock += dt;
      rig.driveDucts(clock,dt);
      rig.locomote(0,false,clock,dt);
      rig.update(dt);
      assert.equal(rig.machineTime,clock);
      return hubs.map(i=>{
        const m = new THREE.Matrix4();
        rig.meshMatrix(i,m);
        return Math.atan2(-m.elements[2],m.elements[0]);
      });
    };
    let last = pose(0);
    const hands = hubs.map(()=>0);
    for (const hz of [120,60,30,24,144,20,10,30,60]) {
      const next = pose(1/hz);
      next.forEach((v,i)=>{
        const a = Math.atan2(Math.sin(v-last[i]),Math.cos(v-last[i]));
        hands[i] ||= Math.sign(a);
        assert.ok(a*hands[i] > 0 && Math.abs(a) < Math.PI/blades, `${id} shaft ${i}: ${a} at ${hz}`);
        if (hz>=120 || (hz===60 && id!=='saucer' && id!=='bomberhull'))
          assert.ok(Math.abs(Math.abs(a)-rate/hz)<1e-6, id+' nominal speed');
      });
      last = next;
    }
    assert.equal(hands.reduce((a,b)=>a+b),0,id+' counter-rotation');
    layer.release(rig);
  }
});

test('Drone shafts counterrotate without reversing between slow frames and coast into the wreck', async t => {
  const mode = await import('../src/client/foundry-mode.ts');
  const previous = mode.foundryEnabled();
  mode.setFoundryEnabled(true);
  const layer = new UnitLayer();
  t.after(() => { layer.dispose(); mode.setFoundryEnabled(previous); });
  const d = D('ducts','drone','rotor',['twinmg']);
  const rig = layer.acquire(d,0);
  const hubs = rig.tpl.meshes.flatMap((mesh,j)=>mesh.parent?.name === 'rotor' ? [j] : []);
  assert.equal(hubs.length,2);
  const read = () => hubs.map(j=>{
    const m = new THREE.Matrix4();
    rig.meshMatrix(j,m);
    return Math.atan2(-m.elements[2],m.elements[0]);
  });
  let time = .37;
  const sample = (dt:number, fall=0) => {
    time += dt;
    rig.driveDucts(time,dt,fall);
    rig.locomote(0,false,time,dt);
    rig.update(dt);
    assert.equal(rig.machineTime,time);
    return read();
  };
  const wrap = (x:number) => Math.atan2(Math.sin(x),Math.cos(x));
  let last = sample(0), hand = 0;
  const advance = (dt:number, fall=0) => {
    const next = sample(dt,fall);
    const delta = next.map((v,i)=>wrap(v-last[i]));
    last = next;
    assert.ok(Math.abs(delta[0]+delta[1]) < 1e-6);
    if (!hand) hand = Math.sign(delta[0]);
    const a = delta[0] * hand;
    assert.ok(a >= 0 && a < Math.PI / 5);
    return a;
  };
  for (const hz of [120,60,30,24,52,144,15,10,60,30]){
    const a = advance(1/hz);
    assert.ok(Math.abs(a - 30/Math.max(hz,60)) < 1e-6);
  }
  assert.equal(advance(0),0);
  let previousStep = .51;
  for (let i=1; i<=30; ++i) {
    const step = advance(1/30,i/30);
    assert.ok(step > 0 && step < previousStep);
    previousStep = step;
  }
  // Reusing the same rig for a parked preview must restore its authored phase.
  layer.release(rig);
  assert.equal(layer.acquire(d,0),rig);
  rig.locomote(0,false,0,0);
  rig.update(0);
  const rest = read();
  rig.locomote(0,false,.05,.05);
  rig.update(.05);
  assert.ok(Math.abs(Math.abs(wrap(read()[0]-rest[0]))-1.5)<1e-6);
});

test('Kronos keeps its moving torso and hip casting distinct at field and formation distances', async () => {
  const mode = await import('../src/client/foundry-mode.ts');
  const previous = mode.foundryEnabled();
  mode.setFoundryEnabled(true);
  const layer = new UnitLayer();
  try {
    const { STARTER_DESIGNS } = await import('../src/shared/starters.ts');
    const rig = layer.acquire(STARTER_DESIGNS.find(d => d.name === 'Kronos')!, 1);
    rig.update(0);
    layer.submit(rig, 'normal', 'formation');
    layer.flush();
    const { meshes, lo, formation } = rig.tpl;
    const chest = meshes.findIndex(m => m.name === 'hull' && m.parent?.userData.torso);
    const hips = meshes.findIndex(m => m.name === 'hull' && !m.parent?.userData.torso);
    assert.ok(chest >= 0 && hips >= 0 && lo && formation);
    for (const sections of [lo, formation]) {
      assert.notEqual(sections[chest], sections[hips]);
      for (const index of [chest, hips]) {
        const full = meshes[index].geometry, distant = sections[index];
        full.computeBoundingBox();
        distant.computeBoundingBox();
        const size = full.boundingBox!.getSize(new THREE.Vector3()), far = distant.boundingBox!.getSize(new THREE.Vector3());
        assert.ok(far.z > size.z * .85 && far.z < size.z * 1.15, 'preserve shoulder and waist widths');
        assert.ok(Math.abs(distant.boundingBox!.max.y - full.boundingBox!.max.y) < size.y * .15, 'keep upper and lower castings on their side of the waist');
      }
    }
  } finally {
    layer.dispose();
    mode.setFoundryEnabled(previous);
  }
});

test('hangar loaders move the live gun only, return it to its exact seat on interrupt and free all tools', async()=>{
  const {ServiceHoist}=await import('../src/client/render3d/serviceHoist.ts');
  const layer=new UnitLayer(), scene=new THREE.Scene();
  for(const d of [D('door','heavyheli','rotor',['rockets','rockets',null]),
                    D('bench','riot','treads',['minigun','minigun'])]) {
    const rig=layer.acquire(d,0),mate=layer.acquire(d,0);
    rig.update(0); mate.update(0);
    const joint=rig.turrets[0]!.pitch, rest=joint.position.clone();
    const other=mate.turrets[0]!.pitch, untouched=other.position.clone();
    const shared=rig.tpl.unit.turrets[rig.tpl.mountTurret[0]].pitch;
    const reference=shared.position.clone();
    for(const abort of [true,false]){
      const tool=new ServiceHoist(scene,rig,0,new THREE.Vector3(),.2);
      assert.equal(tool.underwing,rig.flying,d.id);
      assert.equal(tool.advance(rig,0),false);
      rig.update(0);tool.place(rig,0);
      assert.ok(joint.position.x>rest.x);
      assert.equal(Math.sign(joint.position.y-rest.y),rig.flying?-1:1);
      assert.ok(untouched.equals(other.position) && reference.equals(shared.position));
      assert.equal(scene.children.length,1);
      if(!abort){
        assert.equal(tool.advance(rig,.7),false);
        rig.update(.02);tool.place(rig,.7);
        assert.ok(rest.equals(joint.position));
        assert.equal(tool.advance(rig,1.5),true);
      }
      tool.dispose();
      assert.equal(scene.children.length,0);
      assert.ok(rest.equals(joint.position));
    }
  }
  const rig=layer.acquire(D('plate','mastiff','wheels',['gauss','stealth',null]),0);
  rig.update(0);
  const tool=new ServiceHoist(scene,rig,1,new THREE.Vector3(0,.3,0),.24);
  tool.place(rig,0);
  const body=scene.children.find(o=>o.name==='stealth') as Mesh;
  assert.ok(body?.isMesh && body.visible);
  tool.place(rig,.7);
  assert.equal(body.visible,false);
  tool.dispose();
  assert.equal(scene.children.length,0);
  layer.dispose();
});

test('steel heats gradually per bore bank, independently of vents and neighbouring instances', async t => {
  const mode = await import('../src/client/foundry-mode.ts');
  const previous = mode.foundryEnabled();
  mode.setFoundryEnabled(true);
  const layer = new UnitLayer();
  t.after(() => { layer.dispose(); mode.setFoundryEnabled(previous); });
  const design = D('burst', 'scout', 'wheels', ['hmg']);
  const a = layer.acquire(design, 0), b = layer.acquire(design, 0);
  const gun = a.turrets[0]!;
  function draw() {
    layer.submit(a, 'normal');
    layer.submit(b, 'normal');
    layer.flush();
  }
  function burst(rounds: number) {
    for (let j = 0; j < rounds; j++) {
      a.update(gun.rate);
      a.kick(0);
    }
    a.update(.01);
    draw();
  }
  b.update(0);
  burst(2);
  const i = a.tpl.meshes.findIndex(mesh => {
    const machine = mesh.geometry.attributes.machine;
    if (machine) for (let j = 0; j < machine.count; j++) if (machine.getX(j) === 1) return true;
    return false;
  });
  assert.ok(i >= 0);
  const state = a.tpl.pool[0]!.meshes[i].geometry.attributes.cycleState as InstancedBufferAttribute;
  assert.ok(state.getX(0) > .92, 'vents open immediately');
  assert.ok(state.getW(0) > 0 && state.getW(0) < .2, 'a short burst leaves the steel dark');
  burst(23);
  assert.ok(state.getW(0) > .8 && state.getW(0) <= 1, 'sustained fire heats the liner');
  assert.equal(state.getW(1), 0);
  a.update(10);
  draw();
  assert.ok(state.getW(0) > 0 && state.getW(0) < .11);
  a.restPose();
  draw();
  assert.equal(state.getW(0), 0);
  const rotary = layer.acquire(D('bank', 'riot', 'treads', ['minigun','minigun']), 0);
  for (let j = 0; j < 12; j++) rotary.kick(0, 1, 9, rotary.nextBarrel(0));
  assert.ok(rotary.turrets[0]!.boreHeat! < .25, 'alternating barrels share the load');
  const launcher = layer.acquire(D('pod', 'lance', 'titanlegs', ['tactnuke',null]), 0);
  launcher.kick(0);
  assert.equal(launcher.turrets[0]!.boreHeat ?? 0, 0, 'missile exhaust does not heat a steel bore');
});
