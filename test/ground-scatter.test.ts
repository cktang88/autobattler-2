import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { GroundScatter } from '../src/client/render3d/groundScatter.ts';

function view(side=0) {
  const camera=new T.PerspectiveCamera(32,16/9,.25,500);
  camera.position.set(48,3.2,side===1?36:56);
  camera.lookAt(48,0,46);
  camera.updateMatrixWorld();
  return camera;
}

test('ground chips stay local, rooted and within bounded draws in each biome', () => {
  const s=new GroundScatter();
  const camera=view();
  const [chips,contact]=s.group.children;
  assert.ok(chips instanceof T.InstancedMesh && contact instanceof T.InstancedMesh);
  assert.equal(chips.instanceMatrix,contact.instanceMatrix);
  assert.equal(s.group.children.length,3);
  const materials=new Set();
  const m=new T.Matrix4();
  const p=new T.Vector3();
  for(const biome of ['bastion','basin','steppe','plains'] as const){
    s.update(biome,96,92,camera,128,1,0,768);
    assert.ok(s.group.visible && chips.count>0 && chips.count<=1100);
    assert.equal(chips.count,contact.count);
    materials.add(chips.material.roughness);
    let inFrame=0;
    for(let i=0;i<chips.count;i++){
      chips.getMatrixAt(i,m);
      assert.ok(m.determinant()>0);
      p.setFromMatrixPosition(m);
      assert.equal(p.y,0);
      assert.ok(p.x>0 && p.x<96 && p.z>0 && p.z<92);
      assert.ok(p.distanceTo(camera.position)<36);
      p.project(camera);
      if(Math.abs(p.x)<1 && Math.abs(p.y)<1) inFrame++;
      p.setFromMatrixScale(m);
      assert.ok(p.x<.064 && p.y<.066 && p.z<.064);
    }
    assert.ok(inFrame>100);
    s.update(biome,96,92,camera,128,3,0,768);
    assert.ok(chips.count<=430);
  }
  assert.equal(materials.size,4);
  s.dispose();
  assert.equal(s.group.children.length,0);
});

test('a low camera crosses the horizon without a change in pebble scale or an instance upload', ctx => {
  const s=new GroundScatter(), camera=view();
  ctx.after(()=>s.dispose());
  const [chips,shadows]=s.group.children;
  assert.ok(chips instanceof T.InstancedMesh && shadows instanceof T.InstancedMesh);
  assert.ok(shadows.material instanceof T.ShaderMaterial);
  const params=shadows.material.uniforms.scatter.value;
  camera.position.y=1.25;
  const update=(pitch:number, height=648)=>{
    camera.rotation.set(pitch,0,0);
    camera.updateMatrixWorld();
    s.update('steppe',96,92,camera,95.12,1,0,height);
    assert.equal(params.x,height*.5*camera.projectionMatrix.elements[5]);
    assert.ok(s.group.visible && chips.count>0);
    return chips.instanceMatrix.version;
  };
  const v=update(-.013);
  assert.equal(update(-.009),v);
  assert.equal(update(.002),v);
  assert.equal(update(.002,432),v+1);
});

test('shake reuses the instance stream, red and blue views see the same fragments', () => {
  const s=new GroundScatter(), camera=view();
  const mesh=s.group.children[0];
  assert.ok(mesh instanceof T.InstancedMesh);
  s.update('bastion',96,92,camera,8,0,0,768);
  assert.equal(s.group.visible,false);
  s.update('bastion',96,92,camera,120,0,0,768);
  const before=mesh.instanceMatrix.array.slice(0,mesh.count*16);
  const version=mesh.instanceMatrix.version;
  camera.position.x+=.03;
  camera.updateMatrixWorld();
  s.update('bastion',96,92,camera,120,0,0,768);
  assert.equal(mesh.instanceMatrix.version,version);
  s.update('bastion',96,92,view(1),120,0,1,768);
  assert.equal(mesh.count,before.length/16);
  for(let i=0;i<mesh.count*16;i+=16){
    const after=mesh.instanceMatrix.array;
    assert.ok(Math.abs(before[i+12]+after[i+12]-96)<1e-5);
    assert.ok(Math.abs(before[i+14]+after[i+14]-92)<1e-5);
  }
  s.update('bastion',96,92,view(),120,0,0,768);
  assert.deepEqual(mesh.instanceMatrix.array.slice(0,mesh.count*16),before);
  s.update('bastion',96,92,view(),25,0,0,768);
  assert.equal(s.group.visible,false);
  s.dispose();
});

test('one grounded tussock batch follows selected Plains clusters and disappears on a biome change', () => {
  const s=new GroundScatter(), camera=view();
  const [chips,,grass]=s.group.children;
  assert.ok(chips instanceof T.InstancedMesh && grass instanceof T.InstancedMesh);
  s.update('plains',96,92,camera,128,0,0,768);
  assert.ok(grass.visible && grass.count>5 && grass.count<=144);
  const locations=new Set();
  const m=new T.Matrix4();
  for(let i=0;i<chips.count;i++){
    chips.getMatrixAt(i,m);
    locations.add([m.elements[12],m.elements[14]].join('/'));
  }
  for(let i=0;i<grass.count;i++){
    grass.getMatrixAt(i,m);
    assert.equal(m.elements[13],0);
    assert.ok(locations.has([m.elements[12],m.elements[14]].join('/')));
  }
  s.update('basin',96,92,camera,128,0,0,768);
  assert.ok(!grass.visible && grass.count===0);
  s.dispose();
});
