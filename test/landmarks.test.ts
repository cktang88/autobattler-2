import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, Fog, Mesh, PerspectiveCamera, Vector2 } from 'three';
import { landmarks } from '../src/client/proto3d/landmarks.ts';
import { bastionWorks } from '../src/client/render3d/bastionWorks.ts';
import { Horizon } from '../src/client/render3d/horizon.ts';
import { STANDARD_FIELD } from '../src/shared/grid.ts';

test('each horizon is one unshadowed batch below the 16 degree inspection sightline', () => {
  // Terrain is authored a quarter turn from simulation space.
  const w = STANDARD_FIELD.h, h = STANDARD_FIELD.w;
  const rise = Math.tan(16 * Math.PI / 180);
  for (const biome of ['plains', 'steppe', 'basin', 'bastion'] as const) {
    const group = landmarks(biome, w, h);
    assert.equal(group.children.length, 1);
    const mesh = group.children[0];
    assert.ok(mesh instanceof Mesh);
    assert.equal(mesh.castShadow, false);
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const setback = Math.max(Math.abs(p.getX(i)) - w / 2, Math.abs(p.getZ(i)) - h / 2);
      assert.ok(setback > 0 && p.getY(i) < setback * rise, biome);
    }
  }
});

test('the working harbor stays outside the field in a single unshadowed batch', () => {
  const works=bastionWorks();
  assert.equal(works.castShadow,false);
  assert.equal(works.children.length,0);
  assert.ok(works.geometry.index!.count/3<=21000);
  const p=works.geometry.getAttribute('position');
  for(let i=0;i<p.count;i++) {
    const x=Math.abs(p.getX(i)),z=Math.abs(p.getZ(i));
    assert.ok(x>STANDARD_FIELD.h*.5||z>STANDARD_FIELD.w*.5);
    assert.ok(Number.isFinite(p.getY(i)));
  }
});

test('a low lens sees past the opposite lock even on a long shot, then overhead fog returns',()=>{
  const sky=new Horizon();
  const haze=new Color('#82929f'), fog=new Fog(haze,32,79);
  sky.setLight(haze,-34,-24);
  const camera=new PerspectiveCamera(32,16/9,.5,420);
  camera.position.set(23.74,5.16,55.88);
  // This camera looks almost horizontally across the field at 5.5x.
  sky.update(camera,fog,(5.5-2)/6,.78);
  assert.ok(sky.mesh.visible && sky.mesh.material.uniforms.density!.value>.95);
  assert.ok(fog.far>STANDARD_FIELD.w && sky.mesh.scale.x>fog.far);
  const direction=new Vector2(sky.breakLight.x,sky.breakLight.z).normalize();
  assert.ok(direction.equals(sky.mesh.material.uniforms.windowDir!.value));
  const before=fog.color.clone();
  sky.update(camera,fog,(5.5-2)/6,.78);
  assert.ok(before.equals(fog.color));
  fog.far=392;
  sky.update(camera,fog,0,0);
  assert.ok(!sky.mesh.visible && fog.color.equals(haze));
  assert.equal(fog.far,392);
});
