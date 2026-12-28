// Edge distances in part space for chipped enamel. Non-indexed triangles carry
// three linear distance fields: zero on an edge, altitude at its opposite vertex.
// Suppress coplanar diagonals and gentle curves before sending them to the GPU.
import { BufferAttribute, type BufferGeometry, Vector3 } from 'three';

export function armorEdges(g: BufferGeometry, detailed: boolean): void {
  const { position: p, mid } = g.attributes;
  const data = new Uint16Array(p.count * 3).fill(65535);
  g.setAttribute('edgeDist', new BufferAttribute(data, 3, true));
  if (!detailed) return; // keep the same attribute layout at battle LOD

  const ids = new Map<number, number>(), edges = new Map<number, number>();
  const v = [new Vector3(), new Vector3(), new Vector3()];
  const id = [0, 0, 0];
  const a = new Vector3(), b = new Vector3();
  const normals = new Map<number, Vector3>();
  const hide = (e: number) => {
    const k = e % 3, start = (e - k) * 3 + k;
    data[start] = data[start + 3] = data[start + 6] = 65535;
  };
  for (let i = 0; i < p.count; i += 3) {
    if (mid) {
      const role = Math.round(mid.getX(i));
      if (role !== 0 && role !== 2 && role !== 15 && role !== 8) continue;
    }
    for (let k = 0; k < 3; k++) {
      const { x, y, z } = v[k].fromBufferAttribute(p, i + k);
      // Weld within a part to ~0.3 mm at game scale.
      const key = (Math.round(x * 16384) * 131072 + Math.round(y * 16384)) * 131072 + Math.round(z * 16384);
      id[k] = ids.get(key) ?? ids.size;
      ids.set(key, id[k]);
    }
    const n = a.subVectors(v[1], v[0]).cross(b.subVectors(v[2], v[0]));
    const area2 = n.length();
    n.normalize();
    normals.set(i / 3, n.clone());
    if (area2 < 1e-10) continue;
    for (let k = 0; k < 3; k++) {
      const j = (k + 1) % 3, l = (k + 2) % 3;
      const key = Math.min(id[j], id[l]) * p.count + Math.max(id[j], id[l]);
      const other = edges.get(key);
      if (other !== undefined && n.dot(normals.get(Math.floor(other / 3))!) > 0.82) {
        hide(other);
        continue;
      }
      edges.set(key, i + k);
      const h = area2 / v[j].distanceTo(v[l]);
      if (h < 0.003) continue;
      data[(i + j) * 3 + k] = data[(i + l) * 3 + k] = 0;
      data[(i + k) * 3 + k] = Math.min(65535, Math.round(h * 16384));
    }
  }
}
