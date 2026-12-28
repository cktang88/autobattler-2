// Field-replaceable assemblies. Dimensions in hull-local cells, +x forward, a positive z on the right.
// Only static, mergeable geometry. At battle detail keep the outer shells and the recesses.
import * as THREE from 'three';
import { ellRing, geoDetail, mtx, type Bld, type V3 } from '../geo.ts';
import type { Kit, MatLike } from '../materials.ts';
import { block, both } from './shapes.ts';

/** Armoured side modules hanging off a continuous dark rail. Offset seams expose the suspension below. */
export function applique(b: Bld, kit: Kit, [x, y, z]: V3, l: number, h: number, depth: number, n: number, paint = kit.armor) {
  const side = Math.sign(z), pitch = l / n;
  block(b, kit.mech, x, y - h * 0.43, z, l, depth, h * 0.84, { ch: depth * 0.3 });
  for (let i = 0; i < n; i++) {
    const px = x - l * 0.5 + pitch * (i + 0.5);
    const nose = i === n - 1;
    const th = nose ? h * 1.14 : h;
    const pz = z + side * depth * 0.52;
    // A shingled face wraps under the rail and curls back over the
    // hinge. Open the lower corners so the running gear reads in profile.
    castShell(b, paint, [px, y - h * 0.51, pz], [pitch, th, side * depth], [
      [-0.468, 0.19, 0.81, 0.42, -0.14], [-0.377, 0.059, 0.96, 0.632],
      [-0.199, 0, 1, 0.727], [0.214, 0.007, 0.968, 0.694],
      [0.411, 0.146, nose ? 0.733 : 0.913, 0.495, -0.047],
      [0.467, 0.287, nose ? 0.558 : 0.808, 0.285, -0.131],
    ], 4.1);
    if (geoDetail() < 0.8) continue;
    // Captive hinge, welded tabs and locking pin.
    const hy = y + th - h * 0.52;
    b.cyl(kit.joint, h * 0.058, h * 0.058, pitch * 0.46, [px - pitch * 0.28, hy, pz - side * depth * 0.26], 'x', 8);
    both((s) => b.g(new THREE.BoxGeometry(pitch * 0.078, h * 0.1, depth * 0.72), kit.armor2, mtx([px + pitch * (s * 0.16 - 0.05), hy, pz - side * depth * 0.25])));
    b.cyl(kit.joint, h * 0.062, h * 0.062, depth * 0.39, [px + pitch * 0.27, y - h * 0.25, pz + side * depth * 0.44], side > 0 ? 'z' : '-z', 6);
  }
}

/** Axial radiator recessed inside its shroud with pitched vanes beneath a safety grille. */
export function radiator(b: Bld, kit: Kit, [x, y, z]: V3, r: number) {
  b.lathe(kit.joint, [[0, 0], [r, 0], [r, r * 0.17], [r * 0.93, r * 0.23], [r * 0.84, r * 0.23], [r * 0.8, r * 0.09], [0, r * 0.09]], [x, y - r * 0.02, z], 'y', 16);
  b.cyl(kit.mech, r * 0.82, r * 0.82, 0.04 * r, [x, y + r * 0.06, z], 'y', 16);
  if (geoDetail() >= 0.8) {
    const vane = new THREE.BoxGeometry(0.53 * r, 0.04 * r, 0.25 * r);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      b.g(vane, kit.joint, mtx([x + Math.cos(a) * r * 0.5, y + r * 0.13, z - Math.sin(a) * r * 0.5], [0, a + 0.3, 0]).multiply(new THREE.Matrix4().makeRotationX(0.28)));
    }
  }
  b.cyl(kit.steel, r * 0.25, r * 0.19, 0.12 * r, [x, y + r * 0.09, z], 'y', 10);
  for (let i = -2; i <= 2; i++) {
    const d = i * 0.33;
    b.g(new THREE.BoxGeometry(2 * r * Math.sqrt(0.85 - d * d), 0.065 * r, 0.069 * r), kit.mech, mtx([x, y + r * 0.23, z + r * d]));
  }
}

/** Recessed primary sight, coaxial range finder and sacrificial brow. Bottom centre at p. */
export function sight(b: Bld, kit: Kit, [x, y, z]: V3, w: number, paint: MatLike = kit.shell) {
  block(b, kit.mech, x, y, z, w * 0.74, w, w * 0.5, { ch: w * 0.12, bot: w * 0.06, top: [0.91, 0.97] });
  block(b, paint, x - w * 0.02, y + w * 0.43, z, w * 0.88, w * 1.1, w * 0.18, { ch: w * 0.13, top: [0.77, 0.87], shift: [-0.06 * w, 0], bev: w * 0.04 });
  both((s) => {
    const r = (s > 0 ? 0.172 : 0.115) * w, cy = y + w * 0.235, cz = z + s * w * 0.172;
    b.cyl(kit.joint, r, r * 0.9, w * 0.13, [x + w * 0.32, cy, cz], 'x', 10);
    b.cyl(kit.glass, r * 0.78, r * 0.7, w * 0.035, [x + w * 0.44, cy, cz], 'x', 10);
    b.cyl(s > 0 ? kit.glow : kit.lamp, r * 0.46, r * 0.42, w * 0.012, [x + w * 0.469, cy, cz], 'x', 8);
  });
}

/** Longitudinal cast armour. Each station sets x, keel, crown, half-beam and transverse offset.
 * Negative z scale mirrors a flank. Independently raked spines, bellies and centres let the shell
 * bend around a wheel, duck under the gun or turn out into a blade at the tip. */
type Station = [x: number, bottom: number, top: number, radius: number, offset?: number];
export function castShell(b: Bld, mat: MatLike, [x, y, z]: V3, [sx, sy, sz]: V3, sections: Station[], power = 3.25) {
  b.loft(mat, sections.map(([u, low, high, r, v = 0]) => ellRing(
    x + u * sx, y + (low + high) * sy * 0.5, z + v * sz,
    (high - low) * sy * 0.5, r * Math.abs(sz), 16, power,
  )));
}

/** Folded plate with a short lower lip and two breaking slopes over
 * each shoulder. Station offsets are measured outboard on either flank. */
export function weldedPlate(b: Bld, mat: MatLike, [x, y, z]: V3, [sx, sy, sz]: V3, sections: Station[]) {
  const profile = [[-.72, 0], [-.96, .14], [-1, .26], [-1, .53], [-.938, .632], [-.71, .948], [-.637, 1],
    [.637, 1], [.71, .948], [.938, .632], [1, .53], [1, .26], [.96, .14], [.72, 0]];
  b.loft(mat, sections.map(([u, low, high, r, v = 0]) =>
    profile.map(([w, f]): V3 => [x + u * sx, y + (low + f * (high - low)) * sy, z + (v + r * w) * sz])));
}
