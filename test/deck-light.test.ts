import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { Fx3D } from '../src/client/render3d/fx3d.ts';
import { RepulsorWake } from '../src/client/render3d/repulsorWake.ts';
import { ShieldPool } from '../src/client/render3d/shields.ts';

function material(node: T.Object3D | undefined) {
  assert.ok(node instanceof T.Mesh && node.material instanceof T.Material);
  return node.material;
}

function light(node: T.Object3D | undefined) {
  const m = material(node);
  // RGB = dst + src * opacity, even for the hangar's lift pads.
  assert.equal(m.transparent, true);
  assert.equal(m.depthWrite, false);
  assert.equal(m.premultipliedAlpha, false);
  assert.equal(m.blending, T.CustomBlending);
  assert.equal(m.blendEquation, T.AddEquation);
  assert.equal(m.blendSrc, T.SrcAlphaFactor);
  assert.equal(m.blendDst, T.OneFactor);
  // Both faces of a shield can draw black at alpha 1 over the same wet pixel.
  assert.equal(m.blendEquationAlpha ?? m.blendEquation, T.AddEquation);
  assert.equal(m.blendSrcAlpha, T.ZeroFactor);
  assert.equal(m.blendDstAlpha, T.OneFactor);
}

test('near and distant shields and lift pads leave the wet road visible', ctx => {
  const shields = new ShieldPool(), lift = new RepulsorWake();
  ctx.after(() => { shields.dispose(); lift.dispose(); });
  const tank = { L: 3, W: 2, height: 1.34, midY: .67, flying: false };
  shields.begin();
  for (const px of [5, 25, 100]) shields.add(0, 0, 0, tank, px, 0, 1, 0);
  shields.end();
  assert.equal(shields.group.children.length, 3);
  shields.group.children.forEach(light);
  light(lift.mesh);
});

test('beam, spray, flash and blast lights preserve deck reflections while smoke and flame still occlude', ctx => {
  const globals = globalThis as { document?: unknown };
  const saved = globals.document;
  const proxy = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  globals.document ??= { createElement: () => ({ getContext: () => proxy }) };
  const fx = new Fx3D();
  ctx.after(() => { fx.dispose(); if (saved === undefined) delete globals.document; });
  for (const name of ['beam-ribbons', 'cutter-spray', 'arc-ribbons', 'rail-channels',
    'pressure-front', 'blast-extent', 'ground-lights']) light(fx.group.getObjectByName(name));
  light(fx.emitters.add.mesh);
  assert.equal(material(fx.emitters.alpha.mesh).blending, T.NormalBlending);
  for (const node of [fx.thermal.mesh, fx.emitters.fire.mesh, fx.group.getObjectByName('fuel-bed')]) {
    const m = material(node);
    assert.equal(m.blending, T.CustomBlending);
    assert.equal(m.blendSrc, T.OneFactor);
    assert.equal(m.blendDst, T.OneMinusSrcAlphaFactor);
    assert.equal(m.blendSrcAlpha ?? m.blendSrc, T.OneFactor);
    assert.equal(m.blendDstAlpha ?? m.blendDst, T.OneMinusSrcAlphaFactor);
  }
});
