import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, Vector3 } from 'three';
import { Fx3D, type MuzzleKind } from '../src/client/render3d/fx3d.ts';

// Tile 6 stores the flame's direction in iVel and its fixed port in iPos.
// Inspect what the shader actually receives, including secondary brake jets.
function jets(fx: Fx3D, tip: Vector3, label: string): Vector3[] {
  const directions: Vector3[] = [];
  fx.group.traverse(o => {
    if (!(o instanceof Mesh) || !(o.geometry instanceof InstancedBufferGeometry)) return;
    const { iTex, iVel, iPos } = o.geometry.attributes;
    if (!iTex || !iVel || !iPos) return;
    for (let i = 0; i < o.geometry.instanceCount; i++) {
      if (Math.floor(iTex.getX(i)) !== 6) continue;
      const origin = new Vector3().fromBufferAttribute(iPos, i);
      assert.ok(origin.distanceTo(tip) < 1e-5, label + ' flash left the firing tube');
      const direction = new Vector3().fromBufferAttribute(iVel, i).normalize();
      assert.ok(Math.abs(direction.length() - 1) < 1e-5, label + ' invalid jet axis');
      directions.push(direction);
    }
  });
  return directions;
}

function withEffects(check: (fx: Fx3D) => void) {
  // Only the fallback sprite atlas needs a canvas for this CPU-side check.
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const globals = globalThis as { document?: unknown };
  const saved = globals.document;
  globals.document ??= { createElement: () => ({ getContext: () => ctx }) };
  const fx = new Fx3D();
  try {
    check(fx);
  } finally {
    fx.dispose();
    if (saved === undefined) delete globals.document;
    else globals.document = saved;
  }
}

test('muzzle flames follow posed barrels and opposing brake ports through elevation', () => withEffects(fx => {
  const kinds: MuzzleKind[] = ['gun', 'gatling', 'cannon', 'ordnance', 'he', 'ac', 'gauss', 'mortar', 'sniper', 'flak', 'inferno', 'siegeplasma'];
  const braked = new Set<MuzzleKind>(['cannon', 'ordnance', 'he', 'ac', 'sniper', 'flak']);
  const tip = new Vector3(1, 2, 3);
  const axes = [
    new Vector3(.54, .67, .4).normalize(), new Vector3(0, 1, 0), new Vector3(0, -1, 0),
    new Vector3(.3, -.7, .2).normalize(), new Vector3(1, 0, 0),
  ];
  for (const axis of axes) for (const kind of kinds) {
    fx.clear();
    // Deliberately disagree with the horizontal fallback firing angle.
    fx.muzzleFx(tip.x, tip.y, tip.z, 0, -1, .75, kind, 1, axis);
    fx.update(.016);
    const label = kind + ' at ' + axis.toArray();
    const all = jets(fx, tip, label);
    const ports = all.filter(v => v.dot(axis) < .9999);
    assert.equal(all.length - ports.length, 1, label + ' missing axial jet');
    if (!braked.has(kind)) continue;
    assert.equal(ports.length, 2, label);
    assert.ok(ports.every(v => v.dot(axis) < 0), label + ' brake exhaust must point back');
    const lateral = ports.map(v => v.projectOnPlane(axis).normalize());
    assert.ok(lateral[0].dot(lateral[1]) < -.9999, label + ' brake jets must oppose each other');
  }
}));

test('scatter pressure fans stay forward and centred on the posed tube', () => withEffects(fx => {
  const tip = new Vector3(1,2,3);
  for (const axis of [new Vector3(.43,-.7,.21).normalize(), new Vector3(0,1,0)]) {
    let width = 0;
    for (const kind of ['darts','blast'] as const) {
      fx.clear();
      fx.muzzleFx(1,2,3,0,-1,.54,kind,1,axis,0,.06);
      fx.update(.016);
      const fan = jets(fx, tip, kind);
      assert.equal(fan.length,3);
      assert.ok(fan.every(v => v.dot(axis) > 0));
      assert.ok(fan.reduce((v,n) => v.add(n), new Vector3()).normalize().dot(axis) > .9999);
      const aperture = Math.max(...fan.map(v => v.angleTo(axis)));
      assert.ok(aperture > width, 'shot must expand wider than darts');
      width = aperture;
    }
  }
}));

test('cannon and raised blast light pools stay under the moving tire sidewall', () => withEffects(fx => {
  fx.muzzleFx(1, .65, 3, 1, 0, .8, 'cannon');
  fx.explosion(2, 3, 1.1, 'fire', .61);
  fx.update(.016);
  const pool = fx.group.getObjectByName('ground-lights');
  assert.ok(pool instanceof InstancedMesh && pool.count >= 2);
  const m = new Matrix4();
  for (let i = 0; i < pool.count; i++) {
    pool.getMatrixAt(i, m);
    assert.ok(m.elements[13] > 0 && m.elements[13] < .005);
  }
}));
