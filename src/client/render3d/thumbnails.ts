import * as T from 'three';
import { CHASSIS, CHASSIS_BY_ID, MODULE_BY_ID } from '../../shared/parts.ts';
import { frameDrive } from '../../shared/frames.ts';
import type { Thumbnail } from '../render/icons.ts';
import { buildFoundryUnit } from '../proto3d/foundry/index.ts';
import { buildGun } from '../proto3d/foundry/guns.ts';
import { cast, distantPaint } from '../proto3d/foundry/metal.ts';
import { makeKit } from '../proto3d/materials.ts';
import { buildTurret } from '../proto3d/weapons3d.ts';

const edge = 192;
const scene = new T.Scene();
const camera = new T.OrthographicCamera(-1,1,1,-1,.01,100);
const key = new T.DirectionalLight(0xfff0d9,3.3), rim = new T.DirectionalLight(0xc6e6ff,4.7);
key.position.set(3,5,4);
rim.position.set(-3,2,-3);
scene.add(key,rim,new T.HemisphereLight(0xd6ebff,0xc1b6a6,2.2));
camera.position.z = 40;
let renderer: T.WebGLRenderer | undefined;

// Foundry bakes one mesh per rigid assembly. Use its tactical detail level
// for these small cards and omit the contact shadow from the framing box.
function modelFor(subject: Thumbnail): T.Object3D | undefined {
  const { team } = subject;
  if ('kind' in subject && subject.kind === 'module') {
    const mod = MODULE_BY_ID.get(subject.id);
    if (!mod) return;
    if (mod.kind !== 'weapon') {
      // Systems are integrated into Foundry hulls. The dedicated equipment
      // builder supplies standalone 3D repair arms, armour panels and optics.
      return buildTurret(mod,2,makeKit(team)).yaw;
    }
    return cast(buildGun(mod.id,0,true),team,true);
  }
  const frame = 'design' in subject ? CHASSIS_BY_ID.get(subject.design.chassis)
    : subject.kind === 'chassis' ? CHASSIS_BY_ID.get(subject.id)
    : CHASSIS.find(c => frameDrive(c.id) === subject.id);
  if (!frame) return;
  const design = 'design' in subject ? subject.design : {
    id: 'preview', name: frame.name, chassis: frame.id,
    mobility: frameDrive(frame.id), mounts: frame.mounts.map(() => null),
  };
  const shadow = new T.Mesh();
  const unit = buildFoundryUnit(design,team,true,() => shadow);
  shadow.removeFromParent();
  unit.animate(0,0,0);
  return unit.root;
}

/** Render once, blit immediately, then release the model's GPU buffers.
 * Only the light rig, shared materials and one small context survive. */
export function snapshot(subject: Thumbnail): HTMLCanvasElement | undefined {
  if (!renderer) {
    renderer = new T.WebGLRenderer({ alpha:true, antialias:true });
    renderer.setSize(edge, edge, false);
  }
  if (renderer.getContext().isContextLost()) return;
  const root = modelFor(subject);
  if (!root) return;
  root.traverse(o => {
    if (o instanceof T.Mesh && o.geometry.hasAttribute('alloy')) o.material = distantPaint;
  });
  const module = 'kind' in subject && subject.kind === 'module';
  const gun = module && MODULE_BY_ID.get(subject.id)?.kind === 'weapon';
  root.rotation.set(gun ? .29 : .52, gun ? -.48 : -.76, gun ? .65 : 0);
  scene.add(root);
  try {
    // Fit the projected vertices, not the unrotated chassis bounds. Includes
    // wingtips, spider feet and overhanging or elevated barrels.
    const box = new T.Box3().setFromObject(root,true);
    if (box.isEmpty()) return;
    const center = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3());
    const half = Math.max(size.x,size.y)*.511;
    camera.left = center.x-half;
    camera.right = center.x+half;
    camera.top = center.y+half;
    camera.bottom = center.y-half;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    const image = document.createElement('canvas');
    image.width = image.height = edge;
    image.getContext('2d')!.drawImage(renderer.domElement,0,0);
    return image;
  } finally {
    scene.remove(root);
    root.traverse(o => { if (o instanceof T.Mesh) o.geometry.dispose(); });
  }
}
