import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { STANDARD_FIELD } from '../src/shared/grid.ts';
import { FieldSurface } from '../src/client/render3d/fieldSurface.ts';
import { GroundScatter } from '../src/client/render3d/groundScatter.ts';
import { RepulsorWake } from '../src/client/render3d/repulsorWake.ts';
import { Ruts } from '../src/client/render3d/ruts.ts';
import { appendShoeContacts, crushSole, footfallDust, shoeLead } from '../src/client/render3d/shoe-contact.ts';
import type { Rig } from '../src/client/render3d/units-adapter.ts';

const { w, h } = STANDARD_FIELD;
const field = new FieldSurface('plains', STANDARD_FIELD);

test('both edges of a heavy track follow the grade through a turn without cutting the crest', () => {
  const tracks = new Ruts();
  tracks.surface = field;
  const g = tracks.mesh.geometry, vertices = g.getAttribute('position');
  for (const tyres of [true,false]) {
    tracks.clear();
    const a = tracks.stamp(undefined, 28, 44, -.22, 4, tyres);
    const b = tracks.stamp(a, 31.6, 44.2, .23, 4, tyres);
    tracks.stamp(b, 32.4, 44.5, .37, 4, tyres);
    assert.ok(g.drawRange.count > 24);
    const p = new T.Vector3(), q = new T.Vector3();
    for (let i=0; i<g.drawRange.count; i+=3) {
      q.set(0,0,0);
      for (let j=i; j<i+3; j++) {
        p.fromBufferAttribute(vertices,g.index!.getX(j));
        assert.ok(Math.abs(p.y-field.height(p.x,p.z)-.012)<1e-6);
        q.addScaledVector(p,1/3);
      }
      assert.ok(q.y > field.height(q.x,q.z));
    }
  }
  tracks.surface = null;
  assert.equal(g.drawRange.count,0);
  tracks.dispose();
});

test('grass roots and rock contact patches stay on the slope for both viewers', () => {
  const s = new GroundScatter(), camera = new T.PerspectiveCamera(32,16/9,.25,500);
  const [chips,contact,grass] = s.group.children;
  assert.ok(chips instanceof T.InstancedMesh && contact instanceof T.InstancedMesh && grass instanceof T.InstancedMesh);
  assert.equal(chips.instanceMatrix,contact.instanceMatrix);
  const m = new T.Matrix4(), p = new T.Vector3();
  for (const side of [0,1]) {
    const x = side ? w-19 : 19;
    camera.position.set(x,3.2,side ? h-56 : 56);
    camera.lookAt(x,.45,h/2);
    camera.updateMatrixWorld();
    s.surface = field;
    s.update('plains',w,h,camera,120,0,side,768);
    assert.ok(chips.count>100 && grass.count>5);
    for (let i=0; i<chips.count; i++) {
      chips.getMatrixAt(i,m);
      p.setFromMatrixPosition(m);
      assert.ok(Math.abs(p.y-field.height(p.x,p.z))<1e-6);
      for (const d of [-1,1]) {
        p.set(d,0,0).applyMatrix4(m);
        assert.ok(Math.abs(p.y-field.height(p.x,p.z))<.001);
      }
    }
    const blades = grass.geometry.getAttribute('position');
    for (let i=0; i<grass.count; i++) {
      grass.getMatrixAt(i,m);
      for (let j=0; j<blades.count; j++) {
        p.fromBufferAttribute(blades,j).applyMatrix4(m);
        if (blades.getY(j)<0) assert.ok(p.y<=field.height(p.x,p.z)+1e-5);
        else assert.ok(p.y>field.height(p.x,p.z));
      }
    }
    // A stationary camera should invalidate its tile cache on a surface
    // change, even when the biome and world dimensions stay the same.
    s.surface = null;
    s.update('plains',w,h,camera,120,0,side,768);
    chips.getMatrixAt(0,m);
    assert.equal(m.elements[13],0);
  }
  s.dispose();
});

test('panning back to a warm patch of ground reuses the contact axes and grass roots', ctx => {
  const s=new GroundScatter(), camera=new T.PerspectiveCamera(32,16/9,.25,500);
  ctx.after(()=>s.dispose());
  s.surface=new FieldSurface('plains',STANDARD_FIELD);
  const probe=ctx.mock.method(s.surface,'height');
  function pan(x:number){
    camera.position.set(x,3.2,56);
    camera.lookAt(x,.45,h/2);
    camera.updateMatrixWorld();
    s.update('plains',w,h,camera,120,0,0,768);
  }
  const [chips,,grass]=s.group.children;
  assert.ok(chips instanceof T.InstancedMesh && grass instanceof T.InstancedMesh);
  pan(19);
  const before=[chips,grass].map(m=>m.instanceMatrix.array.slice(0,m.count*16));
  assert.ok(chips.count>100 && grass.count>5 && probe.mock.callCount()>=chips.count*5);
  const version=chips.instanceMatrix.version;
  pan(20);
  probe.mock.resetCalls();
  pan(19);
  assert.equal(chips.instanceMatrix.version,version+2);
  assert.equal(probe.mock.callCount(),0);
  assert.deepEqual([chips,grass].map(m=>m.instanceMatrix.array.slice(0,m.count*16)),before);
});

test('hover spill samples the ground beneath the bell while its source stays on the rig', () => {
  const wake = new RepulsorWake(), root = new T.Group();
  root.position.set(20,field.height(20,48)+.3,48);
  const rig = {root,L:2,W:2,tpl:{design:{chassis:'petrel'}}} as unknown as Rig;
  wake.setSurface(field);
  wake.begin(1,90);
  wake.submit(rig,.6);
  const { geometry,material } = wake.mesh;
  assert.equal(geometry.instanceCount,4);
  assert.equal(material.uniforms.fieldHeights.value,field.texture);
  const p = geometry.getAttribute('position');
  assert.ok(Array.from({length:p.count},(_,i)=>p.getX(i)===0 && p.getZ(i)===0).some(Boolean));
  assert.ok(Math.abs(geometry.getAttribute('pad').getX(0)-(20-.32*2))<1e-5);
  wake.setSurface(null);
  assert.equal(material.uniforms.fieldHeights.value,null);
  wake.dispose();
});

test('pressure, contact shading and projectile lead agree on the planted foot across a slope', () => {
  const root = new T.Group(), z = 45;
  root.position.set(20,field.height(20,z),z);
  const soles = [0,1].map(mesh=>({mesh,local:new T.Matrix4(),lift:.4}));
  const heights = [.035,.5];
  const rig = {
    root, surface:field, S:5, tpl:{soles,phaseK:.25}, wodo:.5, wsign:1, mv:1,
    meshMatrix(i:number,m:T.Matrix4) {
      const x = i ? 18 : 22;
      m.makeTranslation(x,field.height(x,z)+heights[i],z);
    },
  };
  const tracks = new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial(),2);
  const crease = new T.Vector3(), matrix = new T.Matrix4();
  assert.equal(appendShoeContacts(tracks,0,soles,rig),1);
  tracks.getMatrixAt(0,matrix);
  assert.equal(matrix.elements[12],22);
  assert.equal(matrix.elements[0],1);
  assert.ok(Math.abs(matrix.elements[13]-.012)<1e-6, 'only the shader adds the ground height');
  assert.ok(crushSole(rig,soles,18,z,crease));
  assert.ok(crease.x>21 && crease.y===field.height(crease.x,crease.z));
  const lead=(i:number)=>shoeLead(rig as unknown as Rig,i,new T.Vector3(30,0,z),new T.Vector3(22,0,z),0,1);
  assert.ok(lead(0)<1e-6 && lead(1)>1);
  const dust:number[] = [], fx = {trackDust(x:number){dust.push(x);}};
  const lifted=footfallDust(rig,soles,0,fx);
  assert.equal(lifted,2);
  heights[1]=.012;
  assert.equal(footfallDust(rig,soles,lifted,fx),0);
  assert.deepEqual(dust,[18,18]);
  root.position.y+=.4;
  assert.equal(appendShoeContacts(tracks,0,soles,rig),0);
  assert.equal(crushSole(rig,soles,18,z,crease),false);
  assert.equal(lead(0),1);
  tracks.dispose();
  tracks.geometry.dispose();
  tracks.material.dispose();
});
