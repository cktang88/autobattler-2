// Render the same fitted design at full and battlefield detail. Use IDs so
// sorting the parts catalogue cannot silently change a reference loadout.
import * as T from 'three';
import { CHASSIS, MODULES } from '../../src/shared/parts.ts';
import { validateDesign } from '../../src/shared/stats.ts';
import { buildUnit, createRenderer, setupStage, loadSurfaceTextures, setSurfaceDetail, withDetail } from '../../src/client/proto3d/index.ts';
import { makeKit } from '../../src/client/proto3d/materials.ts';
import { buildTurret } from '../../src/client/proto3d/weapons3d.ts';
import { surfaceDetailReady } from '../../src/client/proto3d/surface3d.ts';

import { applySkin, turretSkin } from '../../src/client/proto3d/skins.ts';
import { weaponFinish } from '../../src/client/proto3d/finish3d.ts';

const designs = {
  scout: 'wheels:mg',
  drone: 'rotor:twinmg',
  raider: 'legs:laser,laser',
  warden: 'treads:twin120',
  striker: 'spider:mlrs,mlrs',
  longarm: 'treads:howitzer',
  aegis: 'halftrack:twin30',
  gunship: 'rotor:rockets,rockets',
  bastion: 'treads:railgun,railgun',
  colossus: 'treads:cannon,cannon',
  mantis: 'legs:buzzsaw,buzzsaw',
  strider: 'legs:atgm,atgm',
  arachnid: 'spider:plasma',
  crab: 'spider:cannon,cannon',
  saucer: 'hover:tesla',
  deltawing: 'jet:aamissile',
  warlord: 'titanlegs:cannon,cannon',
  scorpion: 'spider:railgun',
  centipede: 'halftrack:mortar,mortar',
  carriage: 'wheels:mg',
  hunter: 'legs:sniper',
  riot: 'treads:flamer,flamer',
  interceptor: 'jet:laser,laser',
  siegeplat: 'treads:howitzer,howitzer',
  juggernaut: 'treads:minigun',
  bomberhull: 'rotor:bombs,bombs',
  strikejet: 'jet:guidedrocket,guidedrocket',
  stratobomber: 'jet:heavybomb',
  strategic: 'jet:bombs,heavybomb',
  superfortress: 'jet:bombs,bombs,bombs,bombs',
  heavyheli: 'rotor:atgm,atgm',
  goliath: 'megatracks:avenger,cannon',
  leviathan: 'megatracks:siege240,missilebattery',
  carrier: 'gravlift:missilebattery',
  broodmother: 'spider:stormtower',
  dreadnought: 'gravlift:siegeplasma',
  titan: 'titanlegs:annihilator,siegeplasma,cannon',
  citadel: 'megatracks:annihilator,annihilator,cannon,cannon',
  arachne: 'spider:massdriver',
  lance: 'megatracks:massdriver',
  monolith: 'megatracks:stormtower',
};
const guns = MODULES.filter(m => m.kind === 'weapon');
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

function model(id) {
  const i = window.ids.indexOf(id), team = i % 2;
  const gun = guns[i - CHASSIS.length];
  if (gun) {
    // Preview the same metal rows and shader region as the fitted weapon.
    const kit = makeKit(team, weaponFinish(gun, 'gunmetal'));
    const root = buildTurret(gun, 4, kit, gun.visual === 'charge', undefined, 2).yaw;
    applySkin(root, root, [{ obj: root, mount: 0 }], kit.uber, {
      hull: 'dullmetal', secondary: null, turret: [turretSkin(gun, 'dullmetal', false)],
      density: 0.72, giant: false, size: 4,
    }, id);
    return { root };
  }
  if (!designs[id]) throw Error('Missing review design for ' + id);
  const [mobility, weapons] = designs[id].split(':');
  const mounts = CHASSIS[i].mounts.map((_, j) => weapons.split(',')[j] ?? null);
  const d = { id: 'review', name: CHASSIS[i].name, chassis: id, mobility, mounts };
  const errors = validateDesign(d);
  if (errors.length) throw Error(id + ' ' + errors.join('/'));
  const unit = buildUnit(d, team);
  unit.animate(0.1, 0.016, 0);
  return unit;
}

const profile = new T.MeshBasicMaterial({ color: 0x16212a, side: T.DoubleSide });
const paper = new T.Color(0xdbdbd2);
const background = scene.background;
const shadows = renderer.shadowMap.enabled;
window.draw = (id, far, silhouette = false) => {
  scene.overrideMaterial = silhouette ? profile : null;
  scene.background = silhouette ? paper : background;
  ground.visible = !silhouette;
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
  const dir = new T.Vector3(far ? 0.15 : 0.64, far ? 3.5 : 0.72, 1).normalize();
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
