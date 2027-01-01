import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { FieldWeather } from '../src/client/render3d/fieldWeather.ts';
import type { MapId } from '../src/client/render/ground.ts';

test('wind, gravity and shutter length distinguish precipitation from grit',()=>{
  const f=new FieldWeather(), camera=new PerspectiveCamera(30,1.6);
  const {geometry:g,material:m}=f.mesh;
  const u=m.uniforms;
  const seed=g.getAttribute('seed');
  const snapshot=seed.array.slice();
  for(const id of ['steppe','basin','plains','bastion'] as MapId[]){
    f.setMap(id,-.31,.16,22,-34);
    f.update(6.25,7,0,camera,800);
    const full=g.instanceCount;
    assert.equal(u.breeze.value.x,-.31);
    assert.equal(u.breeze.value.z,.16);
    const streak=-u.breeze.value.y*u.air.value.y;
    assert.equal(streak>.05,id==='bastion');
    assert.ok(full>0 && full<=seed.count && f.mesh.visible);
    assert.ok(m.depthTest && !m.depthWrite && !f.mesh.castShadow);
    camera.position.set(46,2,62);
    f.update(15,9,1,camera,800);
    assert.ok(g.instanceCount<full);
    f.update(6.25,7,0,camera,800);
    assert.equal(u.clock.value,6.25);
    assert.equal(g.instanceCount,full);
    assert.deepEqual(seed.array,snapshot);
    for(const [k,q,y] of [[2.7,0,1],[10,3,2],[8,0,40],[0,0,0]]){
      camera.position.y=y;
      f.update(4,k,q,camera,800);
      assert.ok(!f.mesh.visible);
    }
  }
});
