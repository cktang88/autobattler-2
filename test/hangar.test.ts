import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { OrbitCam, fitK, stagePitch, STAGE_HIGH, STAGE_LOW, ZOOM_MIN } from '../src/client/render3d/stage-math.ts';
import { FOV } from '../src/client/render3d/view3d.ts';
import { Hangar } from '../src/client/render3d/hangar.ts';

test('crew stay life-sized on the ground or the raised gallery across aircraft, scouts and Titans', () => {
  const hangar = new Hangar();
  const equipment = hangar.root.children.filter(o => o instanceof T.Mesh);
  const props = equipment.slice(0, 6);
  const lift = equipment[6];
  const bridge=hangar.root.getObjectByName('Port gallery access arm') as T.Mesh;
  const ray=new T.Raycaster();
  const height = (o: T.Object3D) => new T.Box3().setFromObject(o).getSize(new T.Vector3()).y * 5;
  const initial = props.map(p => p.geometry);
  let heights: number[] | undefined;
  for (const [radius, raised] of [[.78, .34], [7.4, 0], [.78, 0]]) {
    hangar.fit(radius, raised);
    hangar.root.updateMatrixWorld(true);
    const dimensions = props.map(height);
    heights ??= dimensions;
    for(let i=0;i<heights.length;i++)assert.ok(Math.abs(dimensions[i]-heights[i])<1e-6);
    assert.equal(bridge.visible,radius===7.4);
    assert.notEqual(props[5].visible,bridge.visible,'use the stairs or the elevated gallery');
    for (const h of dimensions.slice(0, 3)) assert.ok(Math.abs(h - 1.8) < 1e-5);
    props.forEach((p, i) => {
      assert.equal(p.geometry, initial[i]);
      const soles=new T.Box3().setFromObject(p).min.y;
      if(bridge.visible && i===1){
        const feet=p.getWorldPosition(new T.Vector3());
        ray.set(feet.add(new T.Vector3(0,.01,0)),new T.Vector3(0,-1,0));
        const support=ray.intersectObject(bridge)[0];
        assert.ok(support && soles>1 && Math.abs(soles-support.point.y)*5<.02);
      }else assert.ok(Math.abs(soles*5)<.02);
    });
    assert.equal(lift.visible, raised > 0);
    assert.ok(Math.abs(height(lift) - raised * 5) < 1e-5);
  }
});

test('only the vehicle turns under fixed lights and the range diagram still uses map axes', () => {
  const hangar = new Hangar(), cam = new OrbitCam();
  hangar.fit(7.4, 0);
  const home = cam.displayPose(500,[0,1,0]);
  for(const yaw of [0,.96,2.4,4.72,-2.6]){
    cam.yaw = yaw;
    hangar.update(false);
    const center=hangar.root.localToWorld(new T.Vector3(0,0,-1));
    assert.ok(center.normalize().distanceTo(new T.Vector3(0,0,-1))<1e-6);
    assert.ok(hangar.root.visible);
    assert.ok(new T.Vector3(...cam.displayPose(500,[0,1,0]).pos).equals(new T.Vector3(...home.pos)));
    // A panned socket and its former orbit projection are identical.
    cam.px=.24;cam.pz=-.08;
    const fixed=cam.displayPose(500,[0,1,0]);
    const orbit=cam.pose(500,[0,1,0]);
    const mat=new T.Matrix4().makeRotationY(cam.tableYaw());
    assert.ok(new T.Vector3(...orbit.pos).applyMatrix4(mat).distanceTo(new T.Vector3(...fixed.pos))<1e-6);
    assert.ok(new T.Vector3(...orbit.up).applyMatrix4(mat).distanceTo(new T.Vector3(...fixed.up))<1e-6);
    cam.ranges=true;
    hangar.update(true);
    assert.equal(hangar.root.visible,false);
    assert.equal(cam.tableYaw(),0);
    assert.deepEqual(cam.displayPose(500,[0,1,0]).pos,cam.pose(500,[0,1,0]).pos);
    cam.px=cam.pz=0;cam.ranges=false;
  }
});

test('the full aircraft bay fits its geometry budget, independent of frame size', () => {
  const hangar = new Hangar();
  for(const radius of [.78, 7.4]){
    hangar.fit(radius, .36);
    let calls = 0, triangles = 0, bytes = 0;
    hangar.root.traverseVisible(o => {
      if(!(o instanceof T.Mesh)) return;
      const geometry: T.BufferGeometry = o.geometry;
      calls++;
      triangles += (geometry.index?.count ?? geometry.attributes.position.count) / 3 * (o instanceof T.InstancedMesh ? o.count : 1);
      bytes += geometry.index?.array.byteLength ?? 0;
      for(const attribute of Object.values(geometry.attributes)) bytes += attribute.array.byteLength;
    });
    assert.ok(calls <= 11 && triangles < 30000 && bytes < 1600000, JSON.stringify({ calls, triangles, bytes }));
  }
});

test('the wheel channels, contact shadows and reflected floodlights stay under the actual rolling crane', () => {
  const hall = new Hangar();
  const portal = hall.root.getObjectByName('Double girder service crane') as T.Mesh;
  const state = hall.cranePose;
  for(const height of [1.2,3.6,2.18,0]){
    hall.fit(2,0,height);
    hall.root.updateMatrixWorld(true);
    assert.equal(hall.cranePose,state);
    assert.equal(state.value.x,portal.position.z);
    assert.equal(state.value.y,portal.scale.y);
    assert.ok(Math.abs(new T.Box3().setFromObject(portal).min.y) < .001);
    assert.equal(portal.castShadow,false,'keep the rolling frame out of the single unit shadow map');
  }
});

test('the hangar ceiling opens above the workpiece and returns when the camera comes back inside', () => {
  const hangar = new Hangar();
  const hall = hangar.root.getObjectByName('Maintenance galleries') as T.Mesh<T.BufferGeometry>;
  const up = new T.Raycaster(new T.Vector3(), new T.Vector3(0,1,0));
  const cam = new OrbitCam();
  for (const radius of [.68, 2.4, 7.4, .9]) {
    hangar.fit(radius, 0);
    hangar.root.updateMatrixWorld(true);
    hangar.update(false, 0, 0);
    const ceiling = up.intersectObject(hall)[0].distance;
    const inside = hall.geometry.drawRange.count;
    // A camera looking almost straight down used to hit the two roof
    // triangles across the entire viewport, including the centre ray.
    cam.fitK = 500/(2*radius);
    cam.orbit(0, 500);
    for (const zoom of [.5, 1]) {
      cam.zoom = zoom;
      const {pos,focus} = cam.displayPose(500,[0,radius*.3,0]);
      assert.ok(pos[1] > ceiling);
      hangar.update(false, cam.tableYaw(), pos[1]);
      const eye = new T.Vector3(...pos);
      const through = new T.Raycaster(eye, new T.Vector3(...focus).sub(eye).normalize(), 0, cam.distance(500));
      assert.equal(through.intersectObject(hall).length, 0);
      assert.equal(hall.geometry.drawRange.count, inside - 6);
      assert.ok(hangar.root.visible && hall.visible);
    }
    hangar.update(false, cam.tableYaw(), ceiling*.95);
    assert.equal(up.intersectObject(hall)[0].distance, ceiling);
    assert.equal(hall.geometry.drawRange.count, inside);
  }
});

test('the Monolith inspection bay encloses the full frame even when viewed from outside the crane aisle', () => {
  const hangar = new Hangar(), cam = new OrbitCam(), ray = new T.Raycaster();
  const hall = hangar.root.getObjectByName('Maintenance galleries')!;
  // Seven by seven pad and a 65 m walker. Its head used to stick through
  // the roof while the shipyard sky card showed over both side walls.
  const radius = Math.hypot(7, 7) * .55, height = 13;
  hangar.fit(radius, 0, height);
  hangar.root.updateMatrixWorld(true);
  hangar.update(false, 0, 0);
  ray.set(new T.Vector3(), new T.Vector3(0, 1, 0));
  assert.ok(ray.intersectObject(hall)[0].distance > height);
  for (const aspect of [9/16, 16/9]) {
    const camera = new T.PerspectiveCamera(FOV, aspect);
    cam.fitK = fitK(600 * aspect, 600, 1.53 * height);
    for (const zoom of [ZOOM_MIN, 1]) for (const pitch of [STAGE_LOW, stagePitch(1), STAGE_HIGH]) {
      cam.zoom = zoom;
      cam.tilt = pitch - stagePitch(zoom);
      const { pos, focus, up, D } = cam.displayPose(600, [0, .43 * height, 0]);
      hangar.update(false, cam.tableYaw(), pos[1]);
      camera.position.set(...pos);
      camera.up.set(...up);
      camera.lookAt(...focus);
      camera.updateMatrixWorld();
      ray.setFromCamera(new T.Vector2(), camera);
      assert.ok((ray.intersectObject(hall)[0]?.distance ?? Infinity) > D, 'clear sight line to the walker');
      if (pitch === STAGE_HIGH) continue;
      for (const x of [-1, -.5, 0, .5, 1]) {
        ray.setFromCamera(new T.Vector2(x, .99), camera);
        const hit = ray.intersectObject(hall)[0];
        assert.ok(hit && hit.point.z > -3 * radius, 'upper frame must meet the hall before the yard');
      }
    }
  }
});
