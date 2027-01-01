import * as THREE from 'three';
import { scarredPaint } from '../proto3d/foundry/metal.ts';

/** Contacts are supplied newest first, after the moving plate is posed. */
export interface ArmorScar {
  mesh: number;
  point: THREE.Vector3;
  radius: number;
  heat: number;
  strength: number;
  burn: boolean;
  etched?: boolean;
}

const stride = 8;
const local = new THREE.Vector3(), scale = new THREE.Vector3(), inverse = new THREE.Matrix4();

// Four sites in two integer attributes. Even a rotating magazine or a
// suspended track then fits WebGL2's minimum 16 vertex attribute slots.
// XYZ uses signed offsets in 1/128 world units about the *part's* pivot.
// The first word is X13 Y13 opacity6, the second Z13 radius9 heat8 etch1 fire1.
const coord = (x:number) => Math.round(x * 128) + 4096;
function part(im: THREE.InstancedMesh, capacity: number) {
  const base = im.geometry, material = im.material as THREE.MeshStandardMaterial;
  const paint = scarredPaint(material);
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(base.index);
  // Keep the original actuator, track and suspension streams live.
  for (const [key, a] of Object.entries(base.attributes)) geometry.setAttribute(key, a);
  const data = new Uint32Array(capacity * stride);
  const stream = new THREE.InstancedInterleavedBuffer(data, stride).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('scarA', new THREE.InterleavedBufferAttribute(stream, 4, 0));
  geometry.setAttribute('scarB', new THREE.InterleavedBufferAttribute(stream, 4, 4));
  return { base, material, geometry, paint, stream, data, last: -1, count: 0 };
}

/** Allocate only for parts that have actually taken damage. Each draw
 * remains an instanced solid and shares the untouched template vertices. */
export class ScarBatch {
  private parts = new Map<number, ReturnType<typeof part>>();

  write(meshes: THREE.InstancedMesh[], capacity: number, visible: number, row: number, scars: ArmorScar[]) {
    for (const scar of scars) {
      const im = meshes[scar.mesh];
      const opacity = Math.round(Math.min(1, scar.strength) * 63);
      if (!im?.geometry.attributes.alloy || !(opacity > 0 && scar.radius > 0)) continue;
      let p = this.parts.get(scar.mesh);
      if (!p) {
        p = part(im, capacity);
        this.parts.set(scar.mesh, p);
      }
      // Rows can change after frustum culling, LOD transitions or a death.
      // Reset every submitted row, including undamaged neighbours.
      if (p.last < 0) p.data.fill(0, 0, visible * stride);
      if (p.last !== row) { p.last = row; p.count = 0; }
      if (p.count === 4) continue;
      im.getMatrixAt(row, inverse);
      scale.setFromMatrixScale(inverse);
      local.copy(scar.point).applyMatrix4(inverse.invert()).multiply(scale);
      const x = coord(local.x), y = coord(local.y), z = coord(local.z);
      if (!(x >= 0 && y >= 0 && z >= 0 && x < 8192 && y < 8192 && z < 8192)) continue;
      const radius = Math.max(1, Math.min(511, Math.round(scar.radius * 128)));
      const heat = Math.round(Math.max(0, Math.min(1, scar.heat)) * 255);
      const offset = row * stride + 2 * p.count++;
      p.data[offset] = x | (y << 13) | (opacity << 26);
      p.data[offset + 1] = z | (radius << 13) | (heat << 22) | (scar.etched ? 1<<30 : 0) | (+scar.burn << 31);
    }
  }

  flush(meshes: THREE.InstancedMesh[], visible: number) {
    for (const [j, p] of this.parts) {
      const im = meshes[j];
      if (p.last < 0) {
        if (im.geometry === p.geometry) { im.geometry = p.base; im.material = p.material; }
        continue;
      }
      im.geometry = p.geometry;
      im.material = p.paint;
      p.stream.clearUpdateRanges();
      p.stream.addUpdateRange(0, visible * stride);
      p.stream.needsUpdate = true;
      p.last = -1;
    }
  }

  clear() {
    for (const p of this.parts.values()) p.geometry.dispose();
    this.parts.clear();
  }
}
