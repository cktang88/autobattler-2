// Walkers walk like walkers: planted feet stay put on the ground while the body walks over them (the render rig's gait
// clock against the distance travelled, any direction).
import { test } from 'node:test';
import assert from 'node:assert/strict';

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
import type { Matrix4, Vector3 } from 'three';

const D = (id: string, chassis: string, mobility: string, mounts: (string | null)[]): Design => ({ id, name: id, chassis, mobility, mounts });

/** mean planted-foot ground speed over body speed (0 = feet stay put) walking `way` (rad, hull frame) */
function slip(d: Design, way: number): number {
  const rig = new UnitLayer().acquire(d, 0);
  const root = rig.tpl.unit.root;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), H = box.max.y - box.min.y, v = new THREE.Vector3();
  const feet = rig.tpl.animated.filter((k) => v.setFromMatrixPosition(rig.tpl.nodes[k]!.src.matrixWorld).y < H * 0.12);
  assert.ok(feet.length >= 2, `${d.id}: found its feet`);
  const objs = (rig as unknown as { objs: { matrixWorld: Matrix4 }[] }).objs;
  const tr = new Map<number, Vector3[]>();
  const dt = 1 / 60, step = 1.3 * dt;
  for (let f = 0; f < 480; f++) {
    rig.root.position.set(Math.cos(way) * step * f, 0, Math.sin(way) * step * f);
    rig.locomote(step, true, f * dt, dt, Math.cos(way) * step, Math.sin(way) * step, 0);
    rig.update(dt);
    if (f >= 60) for (const k of feet) { const l = tr.get(k) ?? []; l.push(new THREE.Vector3().setFromMatrixPosition(objs[k]!.matrixWorld)); tr.set(k, l); }
  }
  let sum = 0, n = 0;
  for (const l of tr.values()) {
    const lo = Math.min(...l.map((p) => p.y));
    for (let i = 1; i < l.length; i++) if (l[i]!.y < lo + H * 0.01 && l[i - 1]!.y < lo + H * 0.01) { sum += Math.hypot(l[i]!.x - l[i - 1]!.x, l[i]!.z - l[i - 1]!.z) / step; n++; }
  }
  assert.ok(n > 50, `${d.id}: feet touch the ground`);
  return sum / n;
}

test('planted feet stay put while the body walks over them (forward, sideways, backwards)', () => {
  for (const d of [D('biped', 'raider', 'legs', ['mg', 'mg']), D('spider', 'striker', 'spider', ['mortar', 'mortar']), D('jump', 'raider', 'jumpjets', ['mg', 'mg']), D('titan', 'titan', 'titanlegs', ['annihilator', null, null, null, null]), D('arachne', 'arachne', 'spider', ['annihilator', null, null, null])]) {
    for (const way of [0, Math.PI / 2, Math.PI]) {
      const s = slip(d, way);
      assert.ok(s < 0.2, `${d.id} walking ${way.toFixed(2)} rad: planted feet skate at ${s.toFixed(2)}x walking speed`);
    }
  }
});

/** largest per-frame jump of any foot (model units) over a scripted motion: (dx, dz, sim-moving) per frame */
function footJumps(d: Design, motion: (f: number) => [number, number, boolean], frames: number): number {
  const rig = new UnitLayer().acquire(d, 0);
  const root = rig.tpl.unit.root;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), H = box.max.y - box.min.y, v = new THREE.Vector3();
  const feet = rig.tpl.animated.filter((k) => v.setFromMatrixPosition(rig.tpl.nodes[k]!.src.matrixWorld).y < H * 0.12);
  const objs = (rig as unknown as { objs: { matrixWorld: Matrix4 }[] }).objs;
  const dt = 1 / 60, prev = new Map<number, Vector3>();
  let x = 0, z = 0, worst = 0;
  for (let f = 0; f < frames; f++) {
    const [dx, dz, mv] = motion(f);
    x += dx; z += dz;
    rig.root.position.set(x, 0, z);
    rig.locomote(Math.hypot(dx, dz), mv, f * dt, dt, dx, dz, 0);
    rig.update(dt);
    for (const k of feet) {
      const p = new THREE.Vector3().setFromMatrixPosition(objs[k]!.matrixWorld).sub(new THREE.Vector3(x, 0, z));
      const q = prev.get(k);
      if (q && f > 30) worst = Math.max(worst, p.distanceTo(q));
      prev.set(k, p);
    }
  }
  return worst;
}

test('legs do not twitch: jitter leaves the feet still, reversing does not whip them round', () => {
  const spider = D('spider', 'striker', 'spider', ['mortar', 'mortar']);
  // a standing unit nudged back and forth by a hair every frame (separation / interpolation noise)
  const jitter = footJumps(spider, (f) => [Math.sin(f * 2.3) * 0.002, Math.cos(f * 1.7) * 0.002, false], 240);
  assert.ok(jitter < 0.01, `feet twitch ${jitter.toFixed(3)} per frame on a jittering standing unit`);
  // walking sideways, reversing every 0.7 s (a spider strafing back and forth): no foot jumps much more than a walking step
  const step = 1.2 / 60;
  const rev = footJumps(spider, (f) => [0, (Math.floor(f / 42) % 2 ? -1 : 1) * step, true], 400);
  assert.ok(rev < step * 6, `a foot jumps ${rev.toFixed(3)} per frame when the walk reverses (step ${step.toFixed(3)})`);
});

test('a stopped giant absorbs a small shove without launching a stride under the attacker',()=>{
  const d=D('melee','titan','titanlegs',[null,null,null,'reactive',null]);
  const layer=new UnitLayer(), rig=layer.acquire(d,0);
  try{
    const dt=1/60;
    rig.locomote(0,false,0,dt);
    rig.braceImpact();
    for(let i=1;i<=27;i++)rig.locomote(.028*.86**(i-1),true,i*dt,dt);
    assert.equal(rig.mv,0);
    assert.equal(rig.wodo,0);
    // A fresh advance after the pressure pulse still takes a full step.
    rig.locomote(.03,true,.55,dt);
    rig.locomote(.03,true,.55+dt,dt);
    const pace=rig.mv;
    rig.braceImpact();
    rig.locomote(.03,true,.55+2*dt,dt);
    assert.ok(rig.mv>pace,'a moving leg must not stop in mid-air');
    layer.release(rig);
    const next=layer.acquire(d,0);
    next.braceImpact();
    for(let i=1;i<=8;i++)next.locomote(.05,true,i*dt,dt);
    assert.ok(next.mv>0,'a sustained push needs a recovery step');
    layer.release(next);
    const parked=layer.acquire(d,0);
    parked.braceImpact();
    layer.release(parked);
    const fresh=layer.acquire(d,0);
    fresh.locomote(.04,true,dt,dt);
    assert.ok(fresh.mv>0,'a new walker must not inherit the old brace');
  }finally{layer.dispose();}
});

test('shoe contacts follow each walking instance in the existing shadow draw', async () => {
  const { foundryEnabled, setFoundryEnabled } = await import('../src/client/foundry-mode.ts');
  const previous = foundryEnabled();
  setFoundryEnabled(true);
  try {
    let stamped: unknown;
    for (const design of [D('biped', 'hunter', 'legs', ['sniper']),
      D('spider', 'arachnid', 'spider', ['flechette', 'flechette']),
      D('starter-thunderhead', 'longarm', 'spider', ['howitzer']),
      D('longarm-direct', 'longarm', 'spider', ['cannon'])]) {
      const layer = new UnitLayer();
      const a = layer.acquire(design, 0), b = layer.acquire(design, 0);
      b.root.position.set(9, 0, -3);
      b.root.rotation.y = .97;
      a.animate(.13, 1 / 60, 1);
      b.animate(.39, 1 / 60, 1, .48);
      a.update(0); b.update(0);
      const draw = () => { layer.submit(a, 'normal'); layer.submit(b, 'normal'); layer.flush(); };
      draw();
      const batch = layer.group.children[a.tpl.isBlob.indexOf(true)];
      assert.ok(batch instanceof THREE.InstancedMesh);
      const material = a.tpl.meshes[a.tpl.isBlob.indexOf(true)].material;
      if (design.id === 'starter-thunderhead') stamped = material;
      if (design.id === 'longarm-direct') assert.notEqual(material, stamped, 'fixed footprints leaked into a live shoe');
      assert.equal(layer.liveMeshes, a.tpl.meshes.length, 'unexpected extra draw');
      const feet = design.id === 'starter-thunderhead' ? 0 : design.mobility === 'legs' ? 2 : 4;
      assert.equal(batch.count, 2 + feet * 2, design.id);
      assert.equal(batch.castShadow, false);
      assert.equal(batch.onAfterShadow, THREE.Object3D.prototype.onAfterShadow,
        'the light pass must not truncate the extra contact instances');
      const mark = new THREE.Matrix4(), shoe = new THREE.Matrix4();
      const mid = new THREE.Vector3(), p = new THREE.Vector3();
      let index = 2;
      for (const rig of [a, b]) for (const [j, mesh] of rig.tpl.meshes.entries()) {
        if (!/^shoe-?\d+$/.test(mesh.name)) continue;
        rig.meshMatrix(j, shoe);
        batch.getMatrixAt(index++, mark);
        const box = new THREE.Box3();
        const pos = mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) box.expandByPoint(p.fromBufferAttribute(pos, i).applyMatrix4(shoe));
        box.getCenter(mid);
        const e = mark.elements;
        assert.ok(Math.hypot(e[12] - mid.x, e[14] - mid.z) < .09 * rig.W, 'unattached contact');
        assert.ok(e[13] > 0 && e[13] < .02 && e[1] === 0 && e[9] === 0, 'tilted or floating contact');
      }
      a.root.position.y = .7;
      a.update(0); draw();
      assert.equal(batch.count, 2 + feet, 'a jumping rig leaves no shoe marks');
      layer.setFar(true); draw();
      assert.equal(batch.count, 2, 'only the broad body projection at tactical distance');
      layer.dispose();
    }
  } finally { setFoundryEnabled(previous); }
});
