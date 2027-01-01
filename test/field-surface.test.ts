import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, Raycaster, PerspectiveCamera, Vector2, Vector3 } from 'three';
import { FieldSurface, HeightBinding } from '../src/client/render3d/fieldSurface.ts';
import { gradedField } from '../src/client/proto3d/terrain3d.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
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
        const loose=s.loose(x,z);
        assert.ok(loose>=0 && loose<=1);
        if(v<=0)assert.equal(loose,1);
        if(v>=.67)assert.equal(loose,0);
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

test('field cameras pick the drawn slope, including a low forward ray and an aircraft above it', () => {
  const surface=new FieldSurface('plains',STANDARD_FIELD);
  for (const viewerSide of [0,1]) for (const tiltOn of [true,false]) for (const yaw of [-.64,1.73]) {
    const camera=new PerspectiveCamera(32);
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      surface,map:{id:'plains'},camera,cam:{cx:34,cy:46,k:51,minK:5,yaw},camAt:[],cssW:864,cssH:486,
      tiltOn,viewerSide,battle:{},lowTake:0,minTakePitch:0,lensHeight:0,
      ndc:new Vector2(),ray:new Raycaster(),v3:new Vector3(),
    });
    const x=viewerSide ? 62 : 34;
    for (let j=-3; j<=3; j++) for (let i=-5; i<=5; i++) {
      const a=view.worldToScreen(x+i,46+j), p=view.screenToWorld(a.x,a.y);
      assert.ok(Math.hypot(p.x-x-i,p.y-46-j)<.0001);
    }
    const air=new Vector3(x,2.9,46).project(camera);
    const p=view.screenToWorld(432*(air.x+1),243*(1-air.y),2.9);
    assert.ok(Math.hypot(p.x-x,p.y-46)<.00001);
  }
  const eye=new Vector3(4,.44,46), forward=new Vector3(1,0,0);
  const t=surface.pick(eye,forward,300);
  assert.ok(t<24 && Math.abs(surface.height(t+4,46)-.44)<.0001);
  assert.equal(surface.pick(eye,new Vector3(0,1,0),300),300);
});

test('a low firing lane clears every intervening rise, including diagonal facets and a shallow crest',()=>{
  for(const map of maps) {
    const s=new FieldSurface(map,STANDARD_FIELD);
    let masked=0;
    for(let i=0;i<96;i++){
      const a=.41*i, b=.57*i;
      const from=new Vector3(48+27*Math.cos(a),0,46+14*Math.sin(b));
      const to=new Vector3(from.x+14*Math.cos(b),0,from.z+11*Math.sin(a));
      from.y=s.height(from.x,from.z)+.18;
      to.y=s.height(to.x,to.z)+.022;
      const low=s.sightFloor(from,to,.012);
      if(low>to.y)masked++;
      if(!Number.isFinite(low))continue;
      to.y=low;
      let gap=Infinity;
      const p=new Vector3();
      for(let j=0;j<=512;j++){
        p.lerpVectors(from,to,j/512);
        gap=Math.min(gap,p.y-s.height(p.x,p.z));
      }
      assert.ok(gap>=.012-1e-7 && gap<.014,map+' clearance '+gap);
    }
    assert.ok(masked>0,map);
    assert.equal(s.sightFloor(new Vector3(8,2,7),new Vector3(65,4,80)),-Infinity);
  }
});
