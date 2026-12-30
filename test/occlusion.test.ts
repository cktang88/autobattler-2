import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { excludeFromAO } from '../src/client/render3d/occlusion.ts';
import { RepulsorWake } from '../src/client/render3d/repulsorWake.ts';

test('hover spill and decals stay out of the normal pass and retain their colour visibility', () => {
  const wake = new RepulsorWake();
  const decals = new Group();
  const pass = {
    draws: 0,
    render() {
      this.draws++;
      assert.equal(wake.mesh.visible, false);
      assert.equal(decals.visible, false);
      if (this.draws === 3) throw new Error('lost context');
    },
  };
  excludeFromAO(pass, wake.mesh, decals);
  pass.render();
  assert.equal(wake.mesh.visible, false);
  assert.equal(decals.visible, true);
  wake.mesh.visible = true;
  decals.visible = false;
  pass.render();
  assert.equal(wake.mesh.visible, true);
  assert.equal(decals.visible, false);
  decals.visible = true;
  assert.throws(() => pass.render(), /lost context/);
  assert.equal(wake.mesh.visible, true);
  assert.equal(decals.visible, true);
  wake.dispose();
});
