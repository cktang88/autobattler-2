import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Texture, Vector3 } from 'three';
import { BattleResidue } from '../src/client/render3d/battleResidue.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';

test('spilled fuel follows the live hazard through refresh and expiry without making shell craters',()=>{
  let splashes=0;
  const fx=Object.assign(Object.create(Fx3D.prototype),{
    fields:[],fuelPatches:new WeakMap(),
    addScorch(){ assert.fail('burning fuel dug a crater'); },
    fireSplash(){ splashes++; },
  });
  const film={x:46,y:43,r:.7,t:1.5,rad:false};
  const gel={...film,x:47,r:1.1,t:6};
  const radiation={...film,rad:true};
  fx.syncGroundFire([film,gel,radiation]);
  assert.equal(fx.fields.length,2);
  const [first,second]=fx.fields;
  film.t=.35;
  fx.syncGroundFire([film,gel]);
  assert.equal(first.left,.35);
  film.t=1.5;
  fx.syncGroundFire([film,gel]);
  assert.equal(fx.fields[0],first);
  assert.equal(first.left,1.5);
  fx.syncGroundFire([gel]);
  assert.equal(fx.fields[0],second);
  assert.equal(splashes,1);
  fx.syncGroundFire([]);
  assert.equal(fx.fields.length,0);
});

test('runoff falls from struck armor only to a fresh, reachable ground spill',()=>{
  const drops:number[][]=[];
  const fx=Object.assign(Object.create(Fx3D.prototype),{
    fields:[],fuelPatches:new WeakMap(),lod:1,proj:{hdr:1},
    add:{emit:(...args:number[])=>drops.push(args)},
  });
  const plate=new Vector3(1,3.5,4);
  const film={x:2,y:5,r:.7,t:1.5,rad:false};
  fx.syncGroundFire([film]);
  fx.fuelRunoff(plate,2,5);
  fx.fuelRunoff(plate,2,6); // no fuel here
  fx.fuelRunoff(new Vector3(12,2,5),2,5); // stale, distant contact
  fx.fields[0].age=.1;
  fx.syncGroundFire([film]);
  fx.fuelRunoff(plate,2,5);
  assert.equal(drops.length,1);
  const [x,y,z,vx,vy,vz,life]=drops[0], gravity=drops[0][11];
  assert.deepEqual([x,y,z],plate.toArray());
  const t=Math.sqrt(-2*y/gravity);
  assert.equal(vy,0);
  assert.ok(t<life && Math.abs(x+t*vx-film.x)<1e-6 && Math.abs(z+t*vz-film.y)<1e-6);
});

test('plumes and scars recycle only the oldest spawn and advance without streaming vertices', () => {
  for (const scar of [true, false]) {
    const batch = new BattleResidue(scar, new Texture(), new Vector3(0, 1, 0), 2);
    const { geometry, material } = batch.mesh;
    for (const t of [1, 2, 3]) batch.add(0, 0, 0, t, 1, 1, 0, 4);
    assert.equal(geometry.instanceCount, 2);
    const a = geometry.attributes.origin;
    assert.equal(a.getW(0), 3);
    assert.equal(a.getW(1), 2);
    const version = 'version' in a ? a.version : -1;
    batch.update(3.5, 8);
    assert.equal(material.uniforms.clockS.value, 3.5);
    assert.equal(material.uniforms.longevity.value, 8);
    assert.ok('version' in a && a.version === version);
    batch.clear();
    assert.equal(geometry.instanceCount, 0);
    batch.add(1, 1, 1, 5, 1, 1, 0, 4);
    assert.equal(geometry.instanceCount, 1);
    assert.equal(a.getW(0), 5);
    batch.dispose();
  }
});
