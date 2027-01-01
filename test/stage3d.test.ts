import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DEFAULT_YAW, OrbitCam, ZOOM_MAX, ZOOM_MIN, fitK, mountWorld, project, radiusPx, stagePitch, type V3 } from '../src/client/render3d/stage-math.ts';
import { STAGE_HIGH, STAGE_LOW, turntableK } from '../src/client/render3d/stage-math.ts';
import { FOV } from '../src/client/render3d/view3d.ts';

const DEG = Math.PI / 180;

test('orbit camera: pitch stays in the inspection range (12..72 deg) whatever the zoom and tilt', () => {
  const c = new OrbitCam();
  for (const z of [ZOOM_MIN, 0.8, 1, 1.75, 3, ZOOM_MAX]) {
    c.setZoom(z); c.settle();
    for (const dy of [-5000, -40, 0, 40, 5000]) {
      c.orbit(0, dy);
      const p = c.pitch();
      assert.ok(p >= STAGE_LOW - 1e-9 && p <= STAGE_HIGH + 1e-9, `zoom ${z} tilt ${dy}: ${p / DEG}`);
    }
  }
  // the zoom alone: steep zoomed out, inspection pitch zoomed in, in between at the fit view
  assert.ok(Math.abs(stagePitch(ZOOM_MIN) - 60 * DEG) < 1e-9);
  assert.ok(Math.abs(stagePitch(ZOOM_MAX) - 12 * DEG) < 1e-9);
  assert.ok(stagePitch(1) < stagePitch(ZOOM_MIN) && stagePitch(1) > stagePitch(ZOOM_MAX));
});

test('orbit camera: zoom clamps, eases to its targets and reset returns to the default view', () => {
  const c = new OrbitCam();
  c.zoomBy(100); assert.equal(c.tzoom, ZOOM_MAX);
  c.zoomBy(1e-4); assert.equal(c.tzoom, ZOOM_MIN);
  c.setZoom(2);
  c.orbit(300, 0);
  assert.ok(Math.abs(c.yaw - (DEFAULT_YAW + 300 * 0.004 - (DEFAULT_YAW + 1.2 > Math.PI ? 2 * Math.PI : 0))) < 1e-9, 'drag turns at the battle orbit speed');
  c.reset();
  let moving = true, n = 0;
  while (moving && n++ < 1000) moving = c.update(1 / 60);
  assert.ok(n < 1000, 'easing settles');
  assert.ok(Math.abs(c.yaw - DEFAULT_YAW) < 1e-3 && Math.abs(c.zoom - 1) < 1e-3 && c.tilt === 0 && c.px === 0 && c.pz === 0);
});

test('orbit camera: pan is limited and follows the drag direction', () => {
  const c = new OrbitCam();
  c.yaw = c.tyaw = 0; // camera at +z looking toward -z: screen right = +x
  c.panMax = 2;
  c.panBy(-c.k, 0); // drag left one cell -> the view moves right
  assert.ok(Math.abs(c.px - 1) < 1e-9 && Math.abs(c.pz) < 1e-9);
  c.panBy(-100 * c.k, 0);
  assert.equal(c.px, 2);
});

/** a three.js camera placed from an OrbitCam pose (what UnitStage3D does) */
function camFor(c: OrbitCam, w: number, h: number, target: V3): THREE.PerspectiveCamera {
  const pose = c.pose(h, target);
  const cam = new THREE.PerspectiveCamera(FOV, w / h, 0.3, 2000);
  cam.position.set(...pose.pos);
  cam.up.set(...pose.up);
  cam.lookAt(target[0] + c.px, target[1], target[2] + c.pz);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  return cam;
}

test('the turntable fits feet, gun tips and roof under the toolbar through a full revolution', () => {
  // Ground pads, gun and roof bounds measured from the Matriarch and Kronos.
  for (const [focus, profile] of [
    [1.35, [3.08,0, 3.64,2.73, 1.79,3.14]],
    [6.04, [4.19,0, 7.88,7.76, 5.13,12.14]],
  ] as const) for (const [w,h] of [[658,287],[372,310],[360,520]]) {
    const orbit = new OrbitCam(), target:V3 = [0,focus,0];
    for (const pitch of [stagePitch(1), 44 * DEG, STAGE_HIGH]) {
      orbit.tilt = pitch - stagePitch(1);
      orbit.fitK = turntableK(profile,focus,w,h,pitch);
      const camera = camFor(orbit,w,h,target);
      for (let i = 0; i < profile.length; i += 2) for (let a=0; a<360; a+=3) {
        const r = profile[i];
        const p = new THREE.Vector3(r*Math.cos(a*DEG),profile[i+1],r*Math.sin(a*DEG)).project(camera);
        assert.ok(Math.abs(p.x)<.891 && p.y>=-.801 && (1-p.y)*h*.5>47.9);
      }
    }
  }
  // The old 9.83-cell framing included the contact shadow and left
  // the siege walker occupying barely a third of a desktop stage.
  assert.ok(turntableK([3.08,0,3.64,2.73,1.79,3.14],1.35,658,351,stagePitch(1))>1.3*fitK(658,351,9.83));
});

test('socket projection matches three.js and k px span one cell at the look-at point', () => {
  const W = 836, H = 611, target: V3 = [0, 0.6, 0];
  const c = new OrbitCam();
  c.fitK = c.tfitK = fitK(W, H, 3.4);
  for (const yaw of [0, 1, -2.4, 3]) for (const z of [0.6, 1, 2.5]) {
    c.yaw = c.tyaw = yaw; c.zoom = c.tzoom = z;
    const cam = camFor(c, W, H, target);
    const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
    for (const p of [[0.3, 0.8, -0.4], [-1.2, 0.2, 0.9], [0, 2, 0]] as V3[]) {
      const ours = project(vp, p, W, H);
      const v = new THREE.Vector3(...p).project(cam);
      assert.ok(Math.abs(ours.x - (v.x + 1) * 0.5 * W) < 1e-6 && Math.abs(ours.y - (1 - v.y) * 0.5 * H) < 1e-6);
      // clip w = view depth
      const depth = -new THREE.Vector3(...p).applyMatrix4(cam.matrixWorldInverse).z;
      assert.ok(Math.abs(ours.w - depth) < 1e-6);
    }
    // the look-at point lands mid-screen; one cell across the view there is k px
    const t = project(vp, target, W, H);
    assert.ok(Math.abs(t.x - W / 2) < 1e-6 && Math.abs(t.y - H / 2) < 1e-6);
    const right: V3 = [target[0] + Math.cos(yaw), target[1], target[2] + Math.sin(yaw)];
    const r = project(vp, right, W, H);
    assert.ok(Math.abs(Math.hypot(r.x - t.x, r.y - t.y) - c.k) / c.k < 1e-6, `yaw ${yaw} zoom ${z}`);
    // and a ring of radius 1 there is ~k px
    assert.ok(Math.abs(radiusPx(1, t.w, H) - c.k) / c.k < 1e-6);
  }
});

test('mount points: hull-local offsets map like the battlefield rig (root.rotation.y = -angle, body scale)', () => {
  const root = new THREE.Group();
  for (const ang of [-Math.PI / 2, 0, 0.7, Math.PI]) {
    const bs = 0.78, pos: V3 = [3, 1.2, -2];
    root.position.set(...pos); root.rotation.set(0, -ang, 0); root.scale.setScalar(bs);
    root.updateMatrixWorld(true);
    for (const [x, y, h] of [[0.4, -0.3, 0.5], [-0.2, 0.25, 0.1]]) {
      const v = new THREE.Vector3(x, h, y).applyMatrix4(root.matrixWorld);
      const m = mountWorld(x, y, h, pos, ang, bs);
      assert.ok(Math.abs(m[0] - v.x) < 1e-9 && Math.abs(m[1] - v.y) < 1e-9 && Math.abs(m[2] - v.z) < 1e-9);
    }
  }
  // the side-0 facing puts the nose up-screen (-z) and the hull's right on +x
  const nose = mountWorld(1, 0, 0, [0, 0, 0], -Math.PI / 2, 1), right = mountWorld(0, 1, 0, [0, 0, 0], -Math.PI / 2, 1);
  assert.ok(Math.abs(nose[2] + 1) < 1e-9 && Math.abs(right[0] - 1) < 1e-9);
});

test('the range diagram opens above the vehicle and still supports manual orbit', () => {
  const camera = new OrbitCam();
  camera.ranges = true;
  assert.ok(camera.pitch() > 60 * DEG);
  camera.orbit(90, -100);
  assert.ok(camera.pitch() < 60 * DEG);
  camera.ranges = false;
  camera.reset();
  camera.settle();
  assert.equal(camera.pitch(), stagePitch(1));
});

import { serviceBearing } from '../src/client/render3d/stage-math.ts';
import { fittingMotion } from '../src/client/render3d/serviceHoist.ts';

test('turntable presents the near fitting and always takes the short turn across the seam',()=>{
  for (const start of [-6.25,-3.12,-1.2,0,1.5,3.14,12.6]) {
    for(const side of [-1,0,1]){
      const delta=serviceBearing(start,side,3.6);
      assert.ok(Math.abs(delta)<=Math.PI);
      if(side)assert.ok(Math.sin(start+delta)*side<-.85);
      else if(Math.abs(Math.sin(start))>.1)assert.ok(Math.sin(start+delta)*Math.sin(start)>0);
    }
  }
  assert.ok(Math.abs(serviceBearing(3.13,1,2))<1.4);
});

test('bench closes the rack before releasing the hooks, including skipped frames',()=>{
  let previous=fittingMotion(-.2);
  assert.equal(previous.standoff,1);
  assert.equal(previous.extension,1);
  assert.equal(previous.release,0);
  for(let i=0;i<=150;++i){
    const f=fittingMotion(i*.01);
    assert.ok(f.standoff<=previous.standoff && f.extension<=previous.extension);
    assert.ok(f.release>=previous.release && f.withdraw>=previous.withdraw);
    if(f.seated)assert.equal(f.extension,0);
    if(f.release>0)assert.ok(f.seated);
    if(f.withdraw>0)assert.ok(f.release>.8);
    previous=f;
  }
  assert.equal(previous.done,true);
  assert.equal(previous.withdraw,1);
});
