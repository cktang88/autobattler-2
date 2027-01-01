import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { CutScar } from '../src/client/proto3d/foundry/cutScar.ts';
import { breachData } from '../src/client/render3d/wreckMetal.ts';
import { cripple, updateWreck } from '../src/client/render3d/wreckPose.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';

const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ getContext: () => ctx }) };
const { UnitLayer } = await import('../src/client/render3d/units-adapter.ts');
setFoundryEnabled(true);
const layer = new UnitLayer();
const scout = STARTER_DESIGNS.find(d => d.id === 'starter-buzzsaw')!;

test('a row of Scouts struck from one direction has distinct wounds that survive settling and seeking', () => {
  const offsets = new Set<number>(), widths = new Set<number>(), heat = new Set<number>();
  for (let id=1; id<=12; id++) {
    const rig=layer.acquire(scout,1), cold=layer.acquire(scout,1);
    const hit=cripple(rig,id,40,51,.3,2,'energy',Math.PI/2,0,false,true);
    const seek=cripple(cold,id,40,51,.3,2,'energy',Math.PI/2,0,true);
    assert.equal(hit.kind,'energy');
    assert.ok(hit.z<51 && Math.hypot(hit.x-40,hit.z-51)<rig.W*.34);
    assert.deepEqual(hit.data,seek.data);
    updateWreck(rig,hit,2);
    updateWreck(cold,seek,0);
    assert.ok(rig.root.matrix.equals(cold.root.matrix));
    assert.equal(Math.fround(rig.tg)>>>16,64,'incoming ray must still own the impact frame');
    assert.equal(Math.fround(cold.tb)%256,0);
    offsets.add(hit.data.x%65536);
    widths.add(Math.floor(hit.data.material/65536));
    heat.add(Math.fround(rig.tb)%256);
    layer.release(rig); layer.release(cold);
  }
  assert.ok(offsets.size>=6 && widths.size>=3 && heat.size>=6);
});

test('a live cutter on a Scout retains its exact kerf and turns cold on the same plate', () => {
  const rig=layer.acquire(scout,1), cut=rig.cut=new CutScar();
  cut.penetrate(1,-.42,.31,1);
  cut.pose(1.4,43,48,.31,rig.L,rig.W);
  const hit=cripple(rig,75,43,48,.31,0,'energy',-.42,0,false);
  const channel=breachData(cut.x,cut.z,cut.radius,cut.axis,0,'energy',hit.seed);
  assert.deepEqual(hit.data,channel);
  updateWreck(rig,hit,20);
  assert.equal(rig.tb,channel.material);
  layer.release(rig);
});
