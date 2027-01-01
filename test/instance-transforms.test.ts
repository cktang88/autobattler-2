import assert from 'node:assert/strict';
import {test} from 'node:test';
import {InstancedMesh, Matrix4} from 'three';
import {UnitLayer} from '../src/client/render3d/units-adapter.ts';
import {foundryEnabled, setFoundryEnabled} from '../src/client/foundry-mode.ts';
import {STARTER_DESIGNS} from '../src/shared/starters.ts';

test('fixed bearing skins follow their own moving pivot through instance uploads and pool reuse', ctx => {
  const globals = globalThis as {document?: unknown}, old = globals.document;
  const canvas = new Proxy({}, {get: () => () => ({addColorStop(){}})});
  globals.document ??= {createElement: () => ({getContext: () => canvas})};
  const previous = foundryEnabled();
  setFoundryEnabled(true);
  const layer = new UnitLayer();
  ctx.after(() => {
    layer.dispose();
    setFoundryEnabled(previous);
    if (old === undefined) delete globals.document;
  });
  const out = new Matrix4();
  for (const id of ['starter-hornet', 'starter-lancer', 'starter-firestorm']) {
    const design = STARTER_DESIGNS.find(d => d.id === id)!;
    for (const sign of [1, -1]) {
      const rigs = [layer.acquire(design, 0), layer.acquire(design, 0)];
      const {meshes, unit} = rigs[0].tpl;
      const j = meshes.findIndex(m => m.parent === unit.turrets[0].yaw && m.matrix.equals(new Matrix4()));
      assert.ok(j >= 0, id);
      const pivots = rigs.map((rig, i) => {
        rig.root.position.set(2 + i, rig.flying ? 3 : 0, 7 - i);
        rig.animate(.19 + i, .016, 1);
        const pivot = rig.all[0].yaw;
        pivot.rotation.y = (i ? .46 : -.37) * sign;
        rig.update(.016);
        const expected = pivot.matrixWorld.clone();
        rig.meshMatrix(j, out);
        assert.ok(out.equals(expected), id);
        out.identity(); // Callers may transform their scratch copy without moving the pivot.
        layer.submit(rig, 'normal');
        return expected.elements.map(Math.fround);
      });
      layer.flush();
      const batch = layer.group.children.find(m => m instanceof InstancedMesh && m.visible &&
        m.geometry.attributes.position === meshes[j].geometry.attributes.position);
      assert.ok(batch instanceof InstancedMesh && batch.count === 2, id);
      for (const [i, rig] of rigs.entries()) {
        batch.getMatrixAt(i, out);
        assert.deepEqual(out.elements, pivots[i], id);
        layer.release(rig);
      }
    }
  }
});
