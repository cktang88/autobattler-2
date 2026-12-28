// Replaceable launch packs. The artillery carrier hoists two complete
// six-round boxes. The heavy homing battery shoulders four stepped quads.
import { geoDetail } from '../geo.ts';
import { bx, cbox, detail, drum, jacket, plinth, rbox, scope, sloft, type WCtx } from './wkit.ts';

function launchPack(C: WCtx, z: number, y: number, x: number, cols: number, step: number, length: number) {
  const { rc, am, kit } = C;
  const fine = geoDetail() >= 1, quad = cols === 2;
  const nose = x + length * 0.54, aft = x - length * 0.46;
  const w = step * (cols + 0.28), h = step * 2.3;
  const seg = Math.ceil((fine ? 12 : 8) / rc.segK);
  // A setback end plate keeps the rolled lips and open throats visible.
  const shell = (f: number, ry: number, rz: number) =>
    rbox(aft + length * f, y, z, h * ry, w * rz, 12, 5.1);
  sloft(rc, kit.mech, [shell(0, 0.397, 0.435), shell(0.051, 0.476, 0.465),
    shell(0.743, 0.477, 0.461), shell(0.928, 0.423, 0.449)]);
  // End straps of the removable cassette, with an exposed lifting channel
  // between the roof panels and a transverse hinge at the exhaust end.
  for (const f of [0.117, 0.737]) {
    sloft(rc, kit.metal, [shell(f - 0.037, 0.465, 0.464), shell(f - 0.019, 0.524, 0.52),
      shell(f + 0.022, 0.524, 0.52), shell(f + 0.038, 0.475, 0.46)]);
  }
  const roof = y + h * 0.49;
  for (const sign of [-1, 1]) {
    const rail = (f: number, rise: number, height: number, span: number) =>
      rbox(aft + length * f, roof + rise * step, z + sign * w * 0.283, height * step, span * w, 8, 3.9);
    sloft(rc, kit.hull, [rail(0.044, -0.056, 0.116, 0.136), rail(0.153, 0.012, 0.196, 0.198),
      rail(0.428, 0.037, 0.176, 0.187), rail(0.71, 0.013, 0.147, 0.17),
      rail(quad ? 0.795 : 0.934, -0.113, 0.077, 0.13)]);
    if (fine) {
      const side = z + sign * w * 0.456;
      jacket(rc, kit.hull2, aft + length * 0.162, aft + length * 0.688, y, side, h * 0.85, step * 0.375, 0.67);
      bx(rc, kit.joint, x - length * 0.061, y, side + sign * step * 0.166, length * 0.281, step * 0.23, step * 0.061);
    }
  }
  jacket(rc, kit.trim, aft + length * 0.294, aft + length * 0.61, roof, z, step * 0.159, w * 0.179);
  if (fine) {
    drum(rc, kit.joint, aft + length * 0.082, roof + step * 0.073, z - w * 0.36, step * 0.108, w * 0.72, 8, 'z');
    for (const f of [0.315, 0.565]) {
      cbox(rc, kit.fitting, aft + length * f, roof + step * 0.081, z, step * 0.33, step * 0.19, w * 0.234);
    }
    // Recessed exhaust grille. Lit from behind, the blades read through
    // the rear frame without a second array of full-length tubes.
    cbox(rc, kit.joint, aft, y, z, step * 0.104, h * 0.749, w * 0.839);
    for (let i = -1; i <= 1; i++) bx(rc, kit.metal, aft - step * 0.06, y + h * 0.204 * i, z,
      step * 0.134, step * 0.16, w * 0.766, [0, 0, -0.39]);
  }
  // Short dark liners are part of the tray. Only the recessed loaded
  // closures disappear on firing. The effects originate at each lip.
  for (const row of [-0.5, 0.5]) for (let i = 0; i < cols; i++) {
    const cy = y + row * step, cz = z + (i - (cols - 1) * 0.5) * step;
    rc.lathe(kit.metal, [[0.34, -0.84], [0.459, -0.84], [0.456, -0.147], [0.487, -0.121],
      [0.477, -0.036], [0.443, 0], [0.381, 0], [0.34, -0.16], [0.34, -0.84]]
      .map(([r, dx]): [number, number] => [r * step, dx * step]), [nose, cy, cz], 'x', seg);
    am.cyl(quad ? kit.hull2 : kit.trim, step * 0.356, step * 0.319, step * 0.09,
      [nose - step * 0.205, cy, cz], 'x', seg);
    if (fine) am.cyl(kit.fitting, step * 0.143, step * 0.115, step * 0.081,
      [nose - step * 0.118, cy, cz], 'x', 8);
    C.muzzle(nose, cy, cz);
  }
}

export function cassettes(C: WCtx) {
  const { kit, r, y0, p, rc } = C;
  const heavy = C.mod.id === 'missilebattery';
  detail(C);
  plinth(C, 0.671, 0.258);
  C.t.pitch.position.set(-r * 0.085, y0 + r * (heavy ? 0.542 : 0.594), 0);
  C.t.pitch.rotation.z = heavy ? 0.24 : 0.408;
  const span = (heavy ? 1.034 : 0.845) * r;
  drum(p, kit.joint, 0, 0, -span, r * 0.132, span * 2, 12, 'z');
  jacket(p, kit.hull2, -r * 0.776, r * 0.595, 0, 0, r * 0.564, r * 0.249, 0.51);
  scope(p, kit, -r * 0.21, r * 0.341, 0, r * 0.096, r * 0.597, kit.glass);
  for (const s of [-1, 1]) {
    if (heavy) {
      launchPack(C, s * r * 0.33, r * 0.094, r * 0.098, 2, r * 0.197, r * 1.925);
      launchPack(C, s * r * 0.823, -r * 0.067, -r * 0.188, 2, r * 0.185, r * 1.649);
    } else {
      launchPack(C, s * r * 0.451, 0, 0, 3, r * 0.224, r * 2.032);
    }
    const edge = s * span;
    const cheek = (x: number, y: number, rh: number, rw: number) =>
      rbox(x * r, y * r, edge, rh * r, rw * r, 10, 3.22);
    sloft(rc, kit.hull2, [cheek(-0.658, -0.105, 0.074, 0.033), cheek(-0.14, -0.038, 0.22, 0.092),
      cheek(0.083, -0.039, 0.204, 0.075), cheek(heavy ? 0.395 : 0.64, -0.103, 0.091, 0.034)]);
    drum(p, kit.trim, 0, 0, edge + s * r * 0.075 - r * 0.061, r * 0.146, r * 0.122, 12, 'z');
    drum(p, kit.metal, 0, 0, edge + s * r * 0.136 - r * 0.016, r * 0.093, r * 0.032, 10, 'z');
  }
  C.acc = true;
  C.t.shot = 'rocket';
  C.t.rate = 0.4;
}
