import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Color, Fog, Frustum, Matrix4, Mesh, PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three';
import { landmarks } from '../src/client/proto3d/landmarks.ts';
import { bastionWorks } from '../src/client/render3d/bastionWorks.ts';
import { clipTerrain, prepareTerrain } from '../src/client/render3d/terrainRange.ts';
import { Horizon, skylineAsset } from '../src/client/render3d/horizon.ts';
import { STANDARD_FIELD } from '../src/shared/grid.ts';

test('a narrow, low-detail or texture-limited camera uses the compact relief survey',()=>{
  for(const map of ['plains','basin','bastion','steppe'] as const){
    const small='assets/maps/relief/'+map+'-range.webp';
    assert.equal(skylineAsset(map,390,16384,'auto'),small);
    assert.equal(skylineAsset(map,1920,4096,0),small);
    assert.equal(skylineAsset(map,1920,16384,2),small);
    for(const level of [0,1,'auto'] as const)
      assert.equal(skylineAsset(map,1024,8192,level),'assets/maps/relief/'+map+'-range-hd.webp');
  }
});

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
  const ramp=new Raycaster();
  for(const side of [-1,1]){
    let previous=0;
    for(let z=50;z<=67;z+=.25){
      // Cast below the hoist. The crest of the rock shelf is at 59.58.
      ramp.set(new Vector3(0,2.3,side*z),new Vector3(0,-1,0));
      const hit=ramp.intersectObject(works,false)[0];
      assert.ok(hit,'missing section of slipway');
      const level=hit.point.y;
      if(z>50)assert.ok(Math.abs(level-previous)<.18,'step across the tracks');
      if(z>=55 && z<=60)assert.ok(level>1.1,'rock cuts through apron');
      if(z===66.5 || z===67)assert.equal(level<-.8,z===67,'slipway misses the waterline');
      previous=level;
    }
  }
  const p=works.geometry.getAttribute('position');
  for(let i=0;i<p.count;i++) {
    const x=Math.abs(p.getX(i)),z=Math.abs(p.getZ(i));
    assert.ok(x>STANDARD_FIELD.h*.5||z>STANDARD_FIELD.w*.5);
    assert.ok(Number.isFinite(p.getY(i)));
  }
});

test('both sea gates have continuous foundations, with an open channel between the arms',()=>{
  const shore=landmarks('bastion', STANDARD_FIELD.h, STANDARD_FIELD.w).children[0] as Mesh;
  assert.ok(shore.geometry.index!.count/3<8000);
  const v=shore.geometry.getAttribute('position');
  for(let i=0;i<v.count;i++){
    assert.ok(Math.abs(v.getX(i))>2.5,'blocked lock throat');
    assert.ok(Math.abs(v.getZ(i))<89,'installation detached from island');
  }
  // Survey a cross-section from each of the four fixed tower positions
  // on the imported seawall to the end of its navigation pier.
  const ray=new Raycaster(), up=new Vector3(0,1,0), down=new Vector3(0,-1,0);
  for(const side of [-1,1])for(const arm of [-1,1]){
    const reach=arm===1?84:77;
    for(let z=59;z<=reach;z+=.5){
      const x=side*arm*(5.2+Math.max(0,z-68)*.32);
      ray.set(new Vector3(x,16,side*z),down);
      const deck=ray.intersectObject(shore,false)[0];
      assert.ok(deck && deck.point.y>1.4,'gap in pier deck');
      ray.set(new Vector3(x,-4,side*z),up);
      const footing=ray.intersectObject(shore,false)[0];
      assert.ok(footing && footing.point.y<-.8,'footing above water');
    }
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

test('an upward shot of the bomb doors never sees the cut edge of the sky',()=>{
  const sky=new Horizon(), fog=new Fog(0x92a1b0,32,79);
  const camera=new PerspectiveCamera(32,16/9,.5,420);
  camera.position.set(42,2.2,40);
  camera.rotation.x=.238;
  camera.updateMatrixWorld();
  sky.update(camera,fog,.88,1);
  sky.mesh.updateMatrixWorld();
  for(const x of [-1,-.4,0,.4,1]){
    const ray=new Raycaster();
    ray.setFromCamera(new Vector2(x,1),camera);
    assert.ok(ray.intersectObject(sky.mesh).length>0,'upper sky at '+x);
  }
});

test('the rotating battle camera can trim the far lock without losing any visible triangles', () => {
  const m = bastionWorks(), g = m.geometry, index = g.index!, p = g.getAttribute('position');
  const camera = new PerspectiveCamera(32, 16/9, .1, 200);
  clipTerrain(m);
  const original = { ...g.drawRange }, box = new Box3(), vertex = new Vector3();
  for (const angle of [Math.PI/2, -Math.PI/2]) {
    m.rotation.y = angle;
    m.updateMatrixWorld();
    camera.position.set(39, 15, 8);
    camera.lookAt(54, 3, 0);
    camera.updateMatrixWorld();
    const view = new Frustum().setFromProjectionMatrix(
      new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // Settle lazy bounds, then check both ends against the world-space triangles.
    for (let frame = 0; frame < 20; frame++) {
      m.onBeforeRender(null!, null!, camera, g, null!, null!);
      if (frame < 19) m.onAfterRender(null!, null!, camera, g, null!, null!);
    }
    const { start, count } = g.drawRange;
    assert.ok(start % 3 === 0 && count % 3 === 0 && count > 0 && count < index.count);
    for (let j = 0; j < index.count; j += 3) if (j < start || j >= start + count) {
      box.makeEmpty();
      for (let t = j; t < j + 3; t++)
        box.expandByPoint(vertex.fromBufferAttribute(p, index.getX(t)).applyMatrix4(m.matrixWorld));
      assert.ok(!view.intersectsBox(box));
    }
    m.onAfterRender(null!, null!, camera, g, null!, null!);
    assert.deepEqual(g.drawRange, original);
  }
});

test('packed lock galleries preserve every visible face across cuts and shared views', () => {
  const source = bastionWorks(), g = source.geometry, index = g.index!, p = g.getAttribute('position');
  const normals = g.getAttribute('normal').array.slice();
  const ray = new Raycaster(new Vector3(16, 20, 53), new Vector3(0, -1, 0));
  const cast = () => ray.intersectObject(source).map(hit => hit.faceIndex);
  const hits = cast();
  assert.ok(hits.length);
  g.computeBoundingSphere();
  prepareTerrain(source);
  const packed = g.index!, n = index.count, a = source.clone(), b = source.clone();
  clipTerrain(a);
  clipTerrain(b);
  b.rotation.y = Math.PI / 2;
  b.updateMatrixWorld();
  const camera = new PerspectiveCamera(32, 16/9, .1, 420);
  const vertex = new Vector3(), view = new Frustum(), m = new Matrix4();
  function draw(mesh: Mesh, check = true) {
    camera.updateMatrixWorld();
    mesh.onBeforeRender(null!, null!, camera, g, null!, null!);
    const { start, count } = g.drawRange;
    if (check) {
      view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld));
      // The submitted stream must be an ordered subsequence. Every
      // omitted triangle lies entirely outside at least one view plane.
      let k = start;
      for (let i = 0; i < n; i += 3) {
        if (k < start + count && packed.getX(k) === index.getX(i) &&
            packed.getX(k+1) === index.getX(i+1) && packed.getX(k+2) === index.getX(i+2)) {
          k += 3;
          continue;
        }
        assert.ok(view.planes.some(plane => {
          for (let j = i; j < i + 3; j++)
            if (plane.distanceToPoint(vertex.fromBufferAttribute(p, index.getX(j))) >= 0) return false;
          return true;
        }));
      }
      assert.equal(k, start + count);
    }
    mesh.onAfterRender(null!, null!, camera, g, null!, null!);
    assert.deepEqual(g.drawRange, {start: 0, count: n});
    assert.equal(g.index, packed);
    return { start, count };
  }
  camera.position.set(-30, 5.35, -5);
  camera.lookAt(-13, 0, -5);
  for (let i = 0; i < 24; i++) draw(a, i === 0 || i === 8);
  const initial = draw(a), version = packed.version;
  assert.ok(initial.start === n && initial.count > 0 && initial.count < n / 3);
  camera.rotateY(.001);
  assert.deepEqual(draw(a), initial);
  assert.equal(packed.version, version);
  draw(b);
  camera.rotateY(-.6);
  draw(a);
  camera.position.set(0, 320, 1);
  camera.lookAt(0, 0, 0);
  assert.deepEqual(draw(b), {start: 0, count: n});
  camera.position.set(-30, 5.35, -5);
  camera.lookAt(-13, 0, -5);
  assert.deepEqual(draw(a), initial);
  assert.deepEqual(packed.array.subarray(0, n), index.array);
  assert.deepEqual(g.getAttribute('normal').array, normals);
  assert.deepEqual(cast(), hits);
});

test('the distant range follows the key light and turns with the opposing deployment', () => {
  const horizon=new Horizon(), haze=new Color(0x92a1b0);
  const { bearing, stone, deposit, sun }=horizon.mesh.material.uniforms;
  const palettes=new Set<string>();
  for(const biome of ['plains','steppe','basin','bastion'] as const) {
    horizon.setLight(haze,-34,-24,biome);
    const angle=bearing!.value * (2*Math.PI);
    assert.ok(sun!.value.distanceTo(new Vector2(Math.sin(angle),Math.cos(angle)))<1e-6);
    palettes.add(stone!.value.getHexString()+deposit!.value.getHexString());
    horizon.setLight(haze,34,24,biome);
    assert.ok(Math.abs(Math.abs(bearing!.value*2*Math.PI-angle)-Math.PI)<1e-6);
  }
  assert.equal(palettes.size,4);
});
