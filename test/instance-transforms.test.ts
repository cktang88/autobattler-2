import assert from 'node:assert/strict';
import {test, type TestContext} from 'node:test';
import {InstancedMesh, Matrix4} from 'three';
import {UnitLayer} from '../src/client/render3d/units-adapter.ts';
import {foundryEnabled, setFoundryEnabled} from '../src/client/foundry-mode.ts';
import {STARTER_DESIGNS} from '../src/shared/starters.ts';

function foundryLayer(ctx: TestContext) {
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
  return layer;
}

test('fixed bearing skins follow their own moving pivot through instance uploads and pool reuse', ctx => {
  const layer = foundryLayer(ctx);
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

test('two rigs sharing a gait template keep their sampled joints in their own hull frame', ctx => {
  const layer = foundryLayer(ctx);
  for (const id of ['starter-hornet', 'starter-lancer', 'starter-firestorm', 'starter-tankbuster']) {
    const d = STARTER_DESIGNS.find(d => d.id === id)!;
    const rigs = [layer.acquire(d, 0), layer.acquire(d, 0)];
    const {nodes, animated, meshNode, bodyNode, turretNodes} = rigs[0].tpl;
    const samples = rigs.map((rig, i) => {
      rig.root.position.set(7*i, rig.flying ? 2 : 0, 4+i);
      rig.root.rotation.y = i === 0 ? .23 : -.65;
      rig.animate(.37 + i*.51, .016, 1, .33);
      // Save each sampled local matrix before the shared model takes the other pose.
      return nodes.map(({src, manual}) => manual ? src.matrix.clone() :
        new Matrix4().compose(src.position, src.quaternion, src.scale));
    });
    for (const [i, rig] of rigs.entries()) {
      rig.update(.016);
      let checked = 0;
      for (const [j, k] of meshNode.entries()) {
        const path: number[] = [];
        let p = k;
        while (p > 0 && p !== bodyNode && nodes[p].dyn) {
          path.push(p);
          p = nodes[p].parent;
        }
        if (!path.some(idx => animated.includes(idx)) || path.some(idx => turretNodes.has(idx))) continue;
        const expected = p === bodyNode ? rig.flightMatrix.clone() : rig.root.matrix.clone();
        if (p > 0 && p !== bodyNode) expected.multiply(nodes[p].rel);
        for (const idx of path.reverse()) expected.multiply(samples[i][idx]);
        const actual = new Matrix4();
        rig.meshMatrix(j, actual);
        assert.ok(actual.equals(expected), id + '/' + nodes[k].src.name);
        checked++;
      }
      assert.ok(checked >= 2, id + ' has moving gear');
      layer.release(rig);
    }
  }
});
