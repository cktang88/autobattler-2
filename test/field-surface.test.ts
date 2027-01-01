import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, Raycaster, Vector3 } from 'three';
import { FieldSurface, HeightBinding } from '../src/client/render3d/fieldSurface.ts';
import { gradedField } from '../src/client/proto3d/terrain3d.ts';
import { STANDARD_FIELD } from '../src/shared/grid.ts';
import { TUG } from '../src/shared/tug.ts';

const maps = ['plains','basin','steppe'] as const;

test('outdoor landforms preserve the deployment apron and do not hide a small hull in one cell', () => {
  for (const field of [STANDARD_FIELD, TUG.field]) {
    const profiles = new Set<number>();
    for (const map of maps) {
      const { w,h,deploy } = field, s = new FieldSurface(map,field);
      const y = s.height.bind(s);
      let max=0;
      for (let x=0; x<=w; x++) for (let z=0; z<=h; z++) {
        const v = y(x,z);
        if (z<=deploy || z>=h-deploy || x===0 || x===w) assert.equal(v,0);
        max = Math.max(max,v);
        assert.equal(v,y(w-x,h-z));
        assert.ok(Math.hypot(y(x+1,z)-v,y(x+1,z+1)-y(x+1,z))<.08);
        assert.ok(Math.hypot(y(x,z+1)-v,y(x+1,z+1)-y(x,z+1))<.08);
        assert.ok(Math.abs(y(x-1,z)+y(x+1,z)-2*v)<.018);
        assert.ok(Math.abs(y(x,z-1)+y(x,z+1)-2*v)<.018);
      }
      assert.ok(max>.4 && max<1);
      profiles.add(max);
    }
    assert.equal(profiles.size,3);
  }
});

test('camera-facing and opposing terrain triangles agree with continuous contact queries on either diagonal', () => {
  const ray = new Raycaster(), p = new Vector3(), down = new Vector3(0,-1,0);
  for (const f of [STANDARD_FIELD,TUG.field]) for (const map of maps) {
    const s = new FieldSurface(map,f);
    const mesh = new Mesh(gradedField(f.h,f.w,12,12,true,s));
    mesh.position.set(f.w/2,0,f.h/2);
    for (const sign of [-1,1]) {
      mesh.rotation.y = sign*Math.PI/2;
      mesh.updateMatrixWorld();
      for (let j=0; j<32; j++) {
        const x=(j*13.753+2.7)%f.w, z=f.deploy-1+(j*3.417)%(f.h-2*f.deploy+2);
        ray.set(p.set(x,3,z),down);
        const hits=ray.intersectObject(mesh,false);
        assert.ok(Math.abs(hits[0].point.y-s.height(x,z))<1e-6, map+' at '+x+','+z);
      }
    }
    mesh.geometry.dispose();
  }
});

test('switching to a level deck clears the vertex sampler without sharing state across views', () => {
  const s=new FieldSurface('plains',STANDARD_FIELD), a=new HeightBinding(), b=new HeightBinding();
  a.setSurface(s);
  assert.deepEqual(a.uniforms.fieldExtent.value.toArray(),[96,92]);
  assert.equal(a.uniforms.fieldHeights.value?.image.data?.length,97*93);
  assert.equal(b.uniforms.fieldHeights.value,null);
  a.setSurface(null);
  assert.equal(a.uniforms.fieldHeights.value,null);
  assert.equal(a.uniforms.fieldExtent.value.length(),0);
});
