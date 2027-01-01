import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, InstancedBufferGeometry, InstancedMesh, InterleavedBufferAttribute } from 'three';
import { ProjLayer, SHELL_PAT, type ShellLook } from '../src/client/render3d/fx3d.ts';

test('a shock mortar lights only its exposed moving waist, including after a camera hitch',()=>{
  const layer=new ProjLayer();
  const batch=layer.group.children.find(o=>o instanceof Mesh && o.geometry instanceof InstancedBufferGeometry);
  assert.ok(batch instanceof Mesh);
  const geo=batch.geometry as InstancedBufferGeometry;
  const band:ShellLook={body:[.13,.15,.18],band:[.3,.75,2.4],pat:SHELL_PAT.pulse,glow:[0,0,0],heat:0};
  const round=(x:number,y:number,visible=1)=>layer.shell('bomb',x,y,4,.6,.8,0,.27,.1,1,band,1,visible);
  layer.begin(0);
  round(1,1,.5);
  layer.end();
  assert.equal(geo.instanceCount,0);
  for(const step of [.016,.033,.19]){
    layer.begin(step);
    round(1+step,2+step);
    layer.end();
    assert.equal(geo.instanceCount,1);
    const tip=geo.getAttribute('iB');
    assert.ok(Math.abs(tip.getX(0)-(1+step+.27*.08*.6))<1e-6);
    assert.ok(Math.abs(tip.getY(0)-(2+step+.27*.08*.8))<1e-6);
    assert.equal(tip.getZ(0),4);
  }
  layer.begin(.191);
  layer.end();
  assert.equal(geo.instanceCount,0);
});

test('a live shell keeps its electrical phase and glow when the earlier shell lands',()=>{
  const layer=new ProjLayer();
  const band:ShellLook={body:[.13,.15,.18],band:[.3,.75,2.4],pat:SHELL_PAT.pulse,glow:[0,0,0],heat:0};
  const draw=(x:number,phase:number)=>layer.shell('bomb',x,1,4,1,0,0,.27,.1,1,band,1,1,undefined,phase);
  const ribbons=layer.group.children.find(o=>o instanceof Mesh && o.geometry instanceof InstancedBufferGeometry);
  assert.ok(ribbons instanceof Mesh);
  const halo=ribbons.geometry.getAttribute('iC');
  let last=0;
  for(const n of [2,1]){
    layer.begin(.5);
    if(n===2)draw(1,2.51);
    draw(2,.64);
    layer.end();
    const batch=layer.group.children.find(o=>o instanceof InstancedMesh && o.count);
    assert.ok(batch instanceof InstancedMesh);
    const phase=batch.geometry.getAttribute('iPhase');
    assert.ok(phase instanceof InterleavedBufferAttribute);
    assert.equal(phase.getX(n-1),Math.fround(.64));
    assert.equal(phase.data.updateRanges[0].count,n*phase.data.stride);
    if(n===2){
      last=halo.getZ(1);
      assert.notEqual(halo.getZ(0),last);
    }else assert.equal(halo.getZ(0),last);
  }
});

test('tracers and exhaust share a bounded batch and clear between volleys', () => {
  const layer = new ProjLayer();
  const ribbons = layer.group.children.filter(o => o instanceof Mesh && o.geometry instanceof InstancedBufferGeometry);
  assert.equal(ribbons.length, 1);
  const geo = (ribbons[0] as Mesh<InstancedBufferGeometry>).geometry;
  layer.begin(0);
  layer.streak(0, 0, 0, 1, 1, 1, 0.05, 1, 0.5, 0.1);
  layer.exhaust(3, 1, 2, 4, 1, 2, 0.08, 1, 0.9, 0.7);
  layer.end();
  assert.equal(geo.instanceCount, 2);
  const tips = geo.getAttribute('iB');
  assert.equal(tips.getW(0), 1);
  assert.equal(tips.getW(1), -1);
  assert.equal(tips.getX(1), 4);
  layer.begin(.01);
  layer.round(0,1,0,.1,1,0,.018,3,1,.1,0);
  layer.round(.25,1,0,.4,1,0,.018,3,1,.1,.25,1.75);
  layer.round(.5,1,0,.7,1,0,.018,3,1,.1);
  layer.end();
  // The packed mode limits both the tactical-zoom stretch and the rounded tail.
  assert.equal(tips.getW(0),2);
  assert.equal(tips.getW(1),2.25);
  const color=geo.getAttribute('iC');
  assert.equal(color.getW(0),1);
  assert.equal(color.getW(1),1.75);
  // Unbounded rounds retain their core width in the same attribute.
  assert.equal(tips.getW(2),1);
  assert.equal(color.getW(2),Math.fround(1.4));
  layer.begin(0.02);
  for (let i = 0; i < tips.count + 20; i++) layer.exhaust(i, 1, 0, i + 1, 1, 0, 0.08, 1, 1, 1);
  layer.end();
  assert.equal(geo.instanceCount, tips.count);
  layer.begin(0.04);
  layer.end();
  assert.equal(geo.instanceCount, 0);
});

test('pulse laser spans the full distance from its recoiling lens through decay', async () => {
  const { Fx3D } = await import('../src/client/render3d/fx3d.ts');
  const { Color, Vector3 } = await import('three');
  // The CPU ribbon batch needs no GPU. Stub the fallback sprite atlas.
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const globals = globalThis as { document?: unknown };
  const saved = globals.document;
  globals.document ??= { createElement: () => ({ getContext: () => ctx }) };
  const fx = new Fx3D();
  try {
    const tip = new Vector3(1, 2, 3);
    fx.beam(1, 2, 3, 40, 1, 3, new Color(1, .4, .3), .047, .2, 0, 1.8, () => tip);
    const mesh = fx.group.getObjectByName('beam-ribbons') as Mesh<InstancedBufferGeometry>;
    const geo = mesh.geometry;
    for (const dt of [.016, .033, .05, .05]) {
      tip.x -= .05;
      fx.update(dt);
      const body = geo.instanceCount - 1;
      assert.ok(body >= 0);
      assert.ok(Math.abs(geo.getAttribute('iA').getX(body) - tip.x) < 1e-5);
      assert.equal(geo.getAttribute('iB').getX(body), 40);
      assert.equal(geo.getAttribute('iB').getW(body), 0);
    }
    fx.update(.06);
    assert.equal(geo.instanceCount, 0);
  } finally {
    fx.dispose();
    if (saved === undefined) delete globals.document;
    else globals.document = saved;
  }
});
