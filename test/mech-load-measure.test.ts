import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { solidMoments } from '../scripts/3d/mech-load.ts';

test('signed moments recover a tapered load about a translated, rotated joint',()=>{
  const pin=new T.Group();
  pin.position.set(5,2,-3);
  pin.rotation.y=.67;
  // Square frustum, height 3, cross-sectional area 2(2−t)² at fractional
  // height t. Its volume is 14 and its centroid sits 33/28 above the base.
  const mesh=new T.Mesh(new T.CylinderGeometry(1,2,3,4));
  mesh.position.x=2;
  mesh.scale.x=-2;
  pin.add(mesh);
  pin.updateMatrixWorld(true);
  const {volume,center,variance}=solidMoments([mesh],pin,2);
  assert.ok(Math.abs(volume-14*2/8)<1e-8);
  assert.ok(center.distanceTo(new T.Vector3(1,-9/56,0))<1e-8);
  // For a horizontal diamond of radius r, mean x² is r²/6. Translation
  // changes the first moment while reflection preserves the central spread.
  assert.ok(Math.abs(variance.x-31/70)<1e-8);
  assert.ok(Math.abs(variance.z-31/280)<1e-8);
});
