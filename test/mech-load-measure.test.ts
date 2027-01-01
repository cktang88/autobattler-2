import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { measureFit, solidMoments } from '../scripts/3d/mech-load.ts';
import { serviceFits } from '../scripts/3d/service-fits.ts';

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

test('the detailed receiver balances at its pin and the distant model preserves the pin',()=>{
  for(const name of ['warlord:,plasma,plasma','warlord:,cannon,cannon','titan:massdriver,avenger,cannon',
    'monolith:,cannon','lance:,cannon','lance:annihilator,cannon','monolith:siegeplasma,cannon']){
    const d=serviceFits.find(d=>d.chassis+':'+d.mounts.join(',').replace(/,+$/,'')===name)!;
    const close=measureFit(d), far=measureFit(d,true);
    // Only the detailed mesh contains the moving internals. Applying a
    // new mass to the reduced mesh would change the handling with zoom.
    assert.ok(Math.abs(close.runtime.payload-close.payload)<.025*close.runtime.inertia,name+' waist inertia drift');
    for(const g of close.guns){
      assert.ok(Math.abs(g.cg[0])<.022,name+' center of gravity on '+g.id);
      const pin=far.guns.find(other=>other.slot===g.slot)!.pin;
      assert.ok(g.pin.every((x,i)=>Math.abs(x-pin[i])<1e-6),name+' moving pin at LOD switch');
    }
  }
});
