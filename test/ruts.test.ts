import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ruts } from '../src/client/render3d/ruts.ts';

test('paired tracks join through steering and never draw across jumps', () => {
  const r = new Ruts(), g = r.mesh.geometry;
  const a = r.stamp(undefined, 0, 0, 0, 2);
  assert.equal(r.stamp(a, .01, 0, 0, 2), a);
  const b = r.stamp(a, .4, 0, .1, 2);
  r.stamp(b, .8, .08, .2, 2);
  assert.equal(g.drawRange.count, 24);
  const pos = g.getAttribute('position');
  for (const i of [2, 3, 6, 7]) {
    assert.equal(pos.getX(i), pos.getX(i+6));
    assert.equal(pos.getZ(i), pos.getZ(i+6));
  }
  r.stamp(b, 20, 10, 0, 2);
  assert.equal(g.drawRange.count, 24);
  r.clear();
  assert.equal(g.drawRange.count, 0);
  r.dispose();
});

test('a long drive wraps within the same GPU allocation', () => {
  const r = new Ruts(), g = r.mesh.geometry;
  let axle = r.stamp(undefined, 0, 0, 0, 2);
  const pos = g.getAttribute('position');
  for (let i = 1; i <= 4000; i++) axle = r.stamp(axle, .4 * i, 0, 0, 2);
  assert.equal(g.getAttribute('position'), pos);
  assert.equal(g.drawRange.count, g.index!.count);
  assert.ok(pos.getX(0) > 1000);
  r.dispose();
});

test('tires and treads share a batch and the snow treatment resets on map change', () => {
  const r=new Ruts();
  r.update(1,false,'steppe');
  assert.equal(r.mesh.material.uniforms.snow.value,1);
  const a=r.stamp(undefined,0,0,0,1);
  r.stamp(a,.3,0,0,1,true);
  r.stamp(a,.4,0,0,1,false);
  const marks=r.mesh.geometry.getAttribute('mark');
  for(let i=0;i<8;i++) {
    assert.ok(marks.getX(i)>2);
    assert.ok(Math.abs(marks.getX(i+8))<=1);
  }
  r.update(2,true,'bastion');
  assert.equal(r.mesh.material.uniforms.snow.value,0);
  r.dispose();
});
