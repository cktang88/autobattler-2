// Render the same fitted design at full and battlefield detail. Use IDs so
// sorting the parts catalogue cannot silently change a reference loadout.
import {surfaceDetailReady} from "../../src/client/proto3d/surface3d.ts";
import * as T from 'three';
import { CHASSIS, MODULES } from '../../src/shared/parts.ts';
import { frameErrors, frameGuns, refitFrame } from '../../src/shared/frames.ts';
import { buildUnit, createRenderer, setupStage, loadSurfaceTextures, setSurfaceDetail, withDetail } from '../../src/client/proto3d/index.ts';
const guns = MODULES.filter(m => m.kind === 'weapon' && !m.retired);
window.ids = [...CHASSIS, ...guns].map(m => m.id);
const canvas = document.querySelector('canvas');
const renderer = createRenderer(canvas);
renderer.setSize(816, 612);
const scene = new T.Scene();
const stage = setupStage(renderer, scene, { shadowRes: 1024 });
const camera = new T.PerspectiveCamera(24, 4 / 3, 0.02, 200);
setSurfaceDetail(true);
loadSurfaceTextures();
window.ready = surfaceDetailReady;
const ground = new T.Mesh(new T.PlaneGeometry(500, 500), new T.MeshStandardMaterial({ color: 0x64686c }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

function model(key) {
  const [id,loadout]=key.split(':');
  const i = window.ids.indexOf(id), team = i % 2;
  const gun = guns[i - CHASSIS.length];
  // Review only playable designs. Fitting a single weapon to its real
  // carrier preserves scale, bearing, material and specialized mechanisms.
  const c = gun ? CHASSIS.find(c => c.mounts.some((_,k) => frameGuns(c.id,k).includes(id))) : CHASSIS[i];
  if (!c) throw Error('Missing production carrier for ' + id);
  const slot = gun ? c.mounts.findIndex((_,k) => frameGuns(c.id,k).includes(id)) : -1;
  const d = refitFrame({ id: 'review', name: c.id, chassis: c.id, mounts:c.mounts.map((_,k) => k === slot ? id : null) });
  if (loadout) {
    if(gun) throw Error('Specify a chassis before the colon');
    const modules=loadout.split(',');
    d.mounts=c.mounts.map((_,i)=>modules[i]||null);
  }
  const errors = frameErrors(d);
  if (errors.length) throw Error(id + ' ' + errors.join('/'));
  const unit = buildUnit(d, team);
  unit.animate(0.1, 0.016, 0);
  if (gun) {
    const root = unit.turrets[0].yaw;
    // A turning torso can be parented to the yaw ring.
    root.getObjectByName('hull')?.removeFromParent();
    root.removeFromParent();
    root.position.set(0,0,0);
    return { root };
  }
  return unit;
}

const profile = new T.MeshBasicMaterial({ color: 0x16212a, side: T.DoubleSide });
const paper = new T.Color(0xdbdbd2);
const background = scene.background;
const shadows = renderer.shadowMap.enabled;
window.draw = (id, far, silhouette = false, view='close') => {
  scene.overrideMaterial = silhouette ? profile : null;
  scene.background = silhouette ? paper : background;
  ground.visible = !silhouette && view!=='underside';
  renderer.shadowMap.enabled = shadows && !silhouette;
  const unit = withDetail(far ? 0.5 : 1, () => model(id));
  if (silhouette) unit.root.traverse(o => {
    if (o.isSprite || (o.isMesh && o.material.transparent)) o.visible = false;
  });
  scene.add(unit.root);
  unit.root.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(unit.root, true);
  const center = box.getCenter(new T.Vector3());
  ground.position.y = box.min.y - (unit.flying ? 0.9 : 0.01);
  const dir = view==='front' ? new T.Vector3(1,.035,.01)
    : view==='side' ? new T.Vector3(0,.04,1)
    : view==='underside' ? new T.Vector3(-.52,-.8,1).normalize()
    : new T.Vector3(far ? 0.15 : 0.64, far ? 3.5 : 0.72, 1).normalize();
  const bounds = new T.Box3(), point = new T.Vector3(), matrix = new T.Matrix4();
  const span = box.getSize(point).length();
  let distance = span * 2.1;
  // Fit real projected vertices, excluding glow sprites. Recenter after each
  // perspective adjustment so long artillery barrels stay inside the frame.
  for (let j = 0; j < 4; j++) {
    camera.position.copy(dir).multiplyScalar(distance).add(center);
    camera.lookAt(center);
    camera.updateMatrixWorld(true);
    bounds.makeEmpty();
    unit.root.traverse(o => {
      if (!o.isMesh || o.material.transparent) return;
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(o.matrixWorld);
      const p = o.geometry.attributes.position;
      for (let k = 0; k < p.count; k++) bounds.expandByPoint(point.fromBufferAttribute(p, k).applyMatrix4(matrix));
    });
    const mid = bounds.getCenter(new T.Vector3()), size = bounds.getSize(point);
    center.add(new T.Vector3(mid.x * camera.aspect, mid.y, 0)
      .multiplyScalar(distance * Math.tan(camera.fov * Math.PI / 360)).applyQuaternion(camera.quaternion));
    distance *= Math.max(size.x, size.y) / 1.6;
  }
  stage.fitShadow(center.x, center.z, Math.max(0.6, span * 0.68));
  renderer.render(scene, camera);
  scene.remove(unit.root);
  unit.root.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  return canvas.toDataURL('image/jpeg', 0.95);
};
