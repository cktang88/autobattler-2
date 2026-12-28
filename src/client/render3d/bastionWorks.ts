// Sea Bastion's sea locks. Dimensions match the battered curtain and gate
// towers in gen-map-bastion.py. Coordinates are local to the imported island.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function bastionWorks(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const steel = 0x495360, zinc = 0x828984, dark = 0x202833, glass = 0x152431;
  function add(g: THREE.BufferGeometry, tint: number, x: number, y: number, z: number) {
    const c = new THREE.Color(tint), count = g.getAttribute('position').count;
    const rgb = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    for (let j = 0; j < count; j++) rgb.setXYZ(j, c.r, c.g, c.b);
    g.setAttribute('color', rgb);
    parts.push(g.translate(x, y, z));
  }
  function beam(x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
    add(new THREE.BoxGeometry(w, h, d), tint, x, y, z);
  }
  function hub(x: number, y: number, z: number, r: number, h: number, tint: number, taper = 1) {
    add(new THREE.CylinderGeometry(r * taper, r, h, 20), tint, x, y + h / 2, z);
  }
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    const x = end * 5.2, z = side * 54.35;
    // Stacked, recessed observation gallery under a projecting storm visor.
    beam(x, 8.96, z, 3.5, .22, 6.5, steel);
    beam(x, 9.38, z, 3.08, .66, 5.96, glass);
    beam(x, 9.78, z, 3.68, .18, 6.62, zinc);
    for (const a of [-1, 1]) {
      beam(x + a * 1.55, 9.4, z, .19, .74, 5.96, steel);
      beam(x + a * .85, 9.38, z - side * 3, .11, .68, .12, zinc);
      // Side access gallery and the paired hydraulic risers follow the
      // battered concrete. A thin deck bridges them below the windows.
      beam(x + a * 2.05, 7.12, z, .73, .25, 6.96, steel);
      beam(x + a * 2.37, 7.42, z, .06, .14, 6.92, zinc);
      for (const station of [-2.95, 0, 2.95]) {
        const riser = z + station;
        beam(x + a * 2.37, 7.28, riser, .08, .44, .11, steel);
        add(new THREE.BoxGeometry(.43, 6.79, .82).rotateZ(a * .122), dark, x + a * 2.32, 3.52, riser);
        for (const offset of [-.18, .18]) {
          add(new THREE.CylinderGeometry(.13, .13, 6.82, 10).rotateZ(a * .122), zinc, x + a * 2.55, 3.52, riser + offset);
        }
        for (const level of [1.2, 4.85, 6.64]) {
          beam(x + a * (2.97 - level * .122), level, riser, .44, .19, .9, steel);
        }
      }
      // Intake grilles follow the slope of the concrete.
      const slot = x + a * 1.13;
      add(new THREE.BoxGeometry(.68, 4.8, .23).rotateX(side * .122), dark, slot, 4.62, side * 50.04);
      for (let i = 0; i < 8; i++) {
        beam(slot, 2.52 + .58 * i, side * (49.66 + i * .071), .74, .12, .32, steel);
      }
    }
    const rear = z + side * 1.24;
    hub(x, 9.86, rear, 1.39, .44, dark, .89);
    hub(x, 10.3, rear, 1.18, .55, steel, .76);
    hub(x, 10.85, rear, .87, .14, zinc);
    hub(x, 10.99, rear, .66, .05, dark);
    hub(x, 11.04, rear, .6, .05, steel);
    hub(x, 9.86, z - side * 1.72, .37, .95, dark, .54);
    hub(x, 10.81, z - side * 1.72, .11, 2.85, zinc, .36);
    // Conduits and clamp saddles down both sides of the access way.
    for (const lane of [51.86, 54.64]) {
      add(new THREE.CylinderGeometry(.15, .15, 28, 10).rotateZ(Math.PI / 2), steel, end * 24, 2.73, side * lane);
      for (let i = 11; i < 39; i += 4) beam(end * i, 2.74, side * lane, .22, .4, .48, zinc);
    }
    for (const at of [16, 32]) {
      const u = end * at, v = side * 53.27;
      beam(u, 2.69, v, 4.4, .26, 2.14, dark);
      for (const a of [-1, 1]) {
        const fan = u + a * 1.05;
        hub(fan, 2.82, v, .94, .36, steel, .9);
        hub(fan, 3.18, v, .74, .03, dark);
        for (let j = -2; j <= 2; j++) beam(fan, 3.23, v + j * .25, 1.46 - j * j * .09, .06, .08, zinc);
      }
    }
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .63, metalness: .46,
  }));
  mesh.name = 'Sea lock galleries';
  mesh.receiveShadow = true;
  return mesh;
}
