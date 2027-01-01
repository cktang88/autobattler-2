import * as THREE from 'three';
import type { Fx3D } from './fx3d.ts';
import type { Rig } from './units-adapter.ts';

export interface ShoeContact {
  mesh: number;
  /** Ground-facing patch in the shoe's own coordinates. */
  local: THREE.Matrix4;
  lift: number;
}

/** Find the actual sole once in the neutral pose. Ankle pivots can be a
 * long way behind the centre of a toe, particularly on the large walkers. */
export function shoeContacts(meshes: THREE.Mesh[], size: number, density: number): ShoeContact[] {
  const contacts: ShoeContact[] = [];
  const p = new THREE.Vector3(), box = new THREE.Box3();
  meshes.forEach((m, mesh) => {
    if (!/^shoe-?\d+$/.test(m.name)) return;
    const position = m.geometry.attributes.position;
    box.makeEmpty();
    for (let i = 0; i < position.count; ++i) {
      p.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld);
      if (p.y < .04 * size) box.expandByPoint(p);
    }
    if (box.isEmpty()) return;
    const { x, z } = box.getSize(p);
    const local = new THREE.Matrix4().makeScale(x * 1.76 / density, 1, z * 1.76 / density);
    box.getCenter(p).y = box.min.y;
    local.setPosition(p).premultiply(new THREE.Matrix4().copy(m.matrixWorld).invert());
    contacts.push({ mesh, local, lift: Math.min(x, z) * .61 });
  });
  return contacts;
}

const pose = new THREE.Matrix4();

/** A crush on an outstretched tool transfers its load to the supporting
 * foot. Find the closest planted shoe on the victim, even in a turn. */
export function crushSole(rig: Pick<Rig,'root'|'meshMatrix'>, contacts: ShoeContact[],
    x:number, z:number, out:THREE.Vector3): boolean {
  let nearest=Infinity;
  for(const shoe of contacts) {
    rig.meshMatrix(shoe.mesh,pose);
    const e=pose.multiply(shoe.local).elements;
    const lift=rig.root.scale.y*shoe.lift;
    if (e[13]>.17*lift+.012) continue;
    const dx=x-e[12], dz=z-e[14], d=dx*dx+dz*dz;
    if(d>=nearest)continue;
    nearest=d;
    const edge=Math.min(1,.73*lift/Math.sqrt(d||1));
    out.set(e[12]+dx*edge,0,e[14]+dz*edge);
  }
  return nearest<Infinity;
}

/** One bit per lifted shoe. Arm well above the deck, then wait for the
 * sole to touch it. This ignores recoil, stance jitter and first sight. */
export function footfallDust(rig: Pick<Rig,'root'|'meshMatrix'|'S'>, contacts: ShoeContact[],
    raised: number, fx: Pick<Fx3D,'trackDust'>): number {
  for (let i = 0; i < contacts.length; ++i) {
    const shoe = contacts[i], bit = 1 << i;
    rig.meshMatrix(shoe.mesh, pose);
    const e = pose.multiply(shoe.local).elements;
    const height = e[13] - rig.root.position.y, lift = rig.root.scale.y * shoe.lift;
    if (height > .09 * lift) raised |= bit;
    else if ((raised & bit) && height < .006 * lift) {
      raised &= ~bit;
      // Pressure escapes across the sole. A wide foot pushes dust out
      // of both edges. Leave the grit behind as the hull moves on.
      const wide = lift > .36 ? 1 : 0;
      for (let side = -wide; side <= wide; side += 2) {
        fx.trackDust(e[12] + side * .14 * e[8], e[14] + side * .14 * e[10],
          side * .08 * e[8], side * .08 * e[10], rig.S, .65);
      }
    }
  }
  return raised;
}

/** Append the planted feet after the body instances. They use the same
 * soft texture, with a smaller contact area as the shoe lifts. */
export function appendShoeContacts(batch: THREE.InstancedMesh, count: number, contacts: ShoeContact[],
    rig: { root: THREE.Object3D; meshMatrix(mesh: number, out: THREE.Matrix4): void }): number {
  if (rig.root.position.y > .05) return count;
  const scale = rig.root.scale.y;
  for (const shoe of contacts) {
    rig.meshMatrix(shoe.mesh, pose);
    pose.multiply(shoe.local);
    const e = pose.elements;
    const weight = 1 - THREE.MathUtils.smoothstep(e[13] - rig.root.position.y, 0, scale * shoe.lift);
    if (weight < .03) continue;
    e[0] *= weight; e[2] *= weight; e[8] *= weight; e[10] *= weight;
    e[1] = e[9] = e[4] = e[6] = 0;
    e[5] = 1;
    e[13] = rig.root.position.y + .012 * scale;
    batch.setMatrixAt(count++, pose);
  }
  return count;
}
