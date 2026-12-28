// Replaceable launch cassettes on a common powered elevation fork.
import { Path, Shape, ShapeGeometry, Vector2 } from 'three';
import { chamRect, geoDetail, type V3 } from '../geo.ts';
import { bx, cbox, detail, drum, jacket, plinth, rbox, scope, shell, sloft, type WCtx } from './wkit.ts';

export interface Rack {
  rows: number;
  pitch: number;
  depth: number;
  angle: number;
  gap: number;
}

function launchPack(C: WCtx, z: number, y: number, x: number, cols: number, rows: number, step: number, length: number) {
  const { rc, kit } = C;
  const fine = geoDetail() >= 1, quad = cols === 4;
  const nose = x + length * 0.54, aft = x - length * 0.46;
  const w = step * (cols + 0.28), h = step * (rows + 0.33);
  const seg = Math.ceil((fine ? 12 : 8) / rc.segK);
  // A setback end plate keeps the rolled lips and open throats visible.
  const shell = (f: number, ry: number, rz: number) =>
    rbox(aft + length * f, y, z, h * ry, w * rz, 12, 5.1);
  sloft(rc, kit.mech, [shell(0, 0.397, 0.435), shell(0.051, 0.476, 0.465),
    shell(0.743, 0.477, 0.461), shell(0.887, 0.439, 0.447)]);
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
  // Distinguish loaded packs in plan view. The shared face is almost
  // edge-on from the tactical camera, so keep the major roof relief at LOD.
  const id = C.mod.id;
  if (id === 'incendiary') {
    // Armored thermal blanket with a recessed heat-dissipation grille.
    const top = roof + step * 0.24;
    jacket(rc, kit.hull2, aft+length*0.15, aft+length*0.75, top-step*0.09, z, step*0.29, w*0.84);
    cbox(rc, kit.trim, x, top+step*0.062, z, length*0.39, step*0.087, w*0.62);
    if (fine) for (let i=-2;i<=2;i++) {
      bx(rc, kit.fitting, x+length*i*0.068, top+step*0.117, z,
        length*0.032, step*0.047, w*0.55, [0,0,-0.28]);
    }
  } else if (id === 'swarm') {
    // Wide triangular magazine latch on the short micro-missile pods.
    const latch = (f: number, rise: number, width: number) =>
      rbox(aft+length*f, roof+step*rise, z, step*0.127, w*width, 8, 3.5);
    sloft(rc, kit.panel, [latch(.14,.12,.37),latch(.25,.256,.424),latch(.67,.19,.116)]);
    drum(rc, kit.trim, aft+length*.32, roof+step*.31, z, step*.265, step*.12, 12, 'y');
  } else if (id === 'sam' || id === 'rocketL') {
    // Long insulated tube spine and two transverse hold-down collars.
    const radius = step * (id === 'sam' ? .207 : .172);
    drum(rc, kit.metal, aft+length*.11, roof+step*.153, z, radius, length*.707, 12);
    for (const f of [.22,.67]) cbox(rc, kit.panel, aft+length*f, roof+step*.185, z,
      step*.26, step*.407, w*.68, step*.079);
  }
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
  faceplate(C, nose, y, z, rows, cols, step);
}

export function cassettes(C: WCtx) {
  launchFrame(C, C.mod.id === 'missilebattery'
    ? { rows: 2, pitch: 0.197, depth: 1.897, angle: 0.235, gap: 0.115 }
    : { rows: 2, pitch: 0.224, depth: 2.032, angle: 0.408, gap: 0.103 });
}

export function launchFrame(C: WCtx, rack: Rack) {
  const { kit, r, y0, p, rc } = C;
  const { rows, pitch, angle, depth, gap } = rack;
  const cols = C.nb / (2 * rows), step = r * pitch;
  const w = step * (cols + 0.28), h = step * (rows + 0.33);
  detail(C);
  plinth(C, 0.64, 0.258);
  const lift = Math.max(0.51 * r, h * 0.51 + r * 0.246);
  C.t.pitch.position.set(-r * 0.085, y0 + lift, 0);
  C.t.pitch.rotation.z = angle;
  if (!C.fixed) {
    // Hydraulic access hatch across the sloped front of the traverse base.
    cbox(C.b, kit.hull2, r * 0.458, y0 + r * 0.246, 0, r * 0.484, r * 0.178, r * 0.594,
      r * 0.04, [0, 0, -0.318], 0.851);
    cbox(C.b, kit.trim, r * 0.491, y0 + r * 0.324, 0, r * 0.233, r * 0.029, r * 0.397,
      r * 0.008, [0, 0, -0.318]);
    if (geoDetail() >= 1) for (let i = -2; i <= 2; i++) {
      bx(C.b, kit.steel, r * (0.491 + i * 0.041), y0 + r * (0.338 - i * 0.0135), 0,
        r * 0.015, r * 0.021, r * 0.328, [0, 0, 0.335]);
    }
  }
  const span = w + gap * r;
  drum(p, kit.joint, 0, 0, -span, r * 0.132, span * 2, 12, 'z');
  jacket(p, kit.hull2, -r * 0.567, r * 0.501, 0, 0, r * 0.49, gap * r * 1.92, 0.51);
  scope(p, kit, -r * 0.154, r * 0.287, 0, r * 0.086, r * 0.597, kit.glass);
  for (const s of [-1, 1]) {
    launchPack(C, s * (span - w * 0.5), 0, 0, cols, rows, step, depth * r);
    const edge = s * span;
    // The pitch axle sits in a deep fork. Its upper plate is carried on
    // the moving half, the broad foot stays on the deck when elevating.
    const reach = 0.32 * depth;
    const flank = (x: number, y: number, offset: number, halfH: number, halfW: number) =>
      rbox(x * reach * r, y * h, edge + s * offset * r, halfH * h, halfW * r, 8, 4.19);
    rc.loft(kit.hull2, [flank(-1, -0.198, -0.02, 0.171, 0.047),
      flank(-0.239, -0.046, 0.012, 0.437, 0.089), flank(0.285, -0.031, 0.014, 0.442, 0.085),
      flank(1.19, -0.158, -0.012, 0.186, 0.065)]);
    rc.loft(kit.panel, [flank(-0.604, -0.191, 0.063, 0.133, 0.054),
      flank(-0.16, 0, 0.089, 0.399, 0.058), flank(0.156, 0, 0.087, 0.407, 0.062),
      flank(0.574, 0.039, 0.074, 0.23, 0.049), flank(1.222, -0.192, 0.038, 0.104, 0.036)]);
    const foot = s * Math.min(0.518 * r, span * 0.656);
    if (!C.fixed) {
      shell(C.b, kit.hull2, [[-0.499, 0.098, 0.077, 0.127], [-0.293, 0.148, 0.119, 0.28],
        [0.944, 0.133, 0.103, 0.19], [1.153, 0.071, 0.059, 0.073]].map(([x, a, b, c]) =>
        [x * r * 0.55, a * r, b * r, c * r]), y0 + r * 0.061, foot);
      if (geoDetail() >= 1) {
        cbox(C.b, kit.panel, r * 0.31, y0 + r * 0.274, foot, r * 0.407, r * 0.057,
          r * 0.167, r * 0.019, [0, 0, -0.15]);
        for (const x of [0.206, 0.415]) {
          C.b.cyl(kit.joint, r * 0.024, r * 0.024, r * 0.032, [x * r, y0 + r * (0.337 - x * 0.15), foot], 'y', 6);
        }
      }
      C.b.strut(kit.mech, [r * 0.254, y0 + r * 0.201, foot], [-r * 0.085, y0 + lift, foot],
        r * 0.126, r * 0.082, 8);
    }
    const bearing = (mat: typeof kit.metal, off: number, radius: number, len: number, n: number) =>
      drum(p, mat, 0, 0, edge + (s * off - len * 0.5) * r, radius * r, len * r, n, 'z');
    bearing(kit.trim, 0.119, 0.158, 0.121, 16);
    bearing(kit.metal, 0.179, 0.117, 0.041, 14);
    bearing(kit.joint, 0.206, 0.06, 0.035, 8);
    if (geoDetail() >= 1) {
      const side = edge + s * r * 0.18;
      for (let i = 0; i < 5; i++) {
        const angle = 2 * Math.PI * i / 5;
        p.cyl(kit.steel, r * 0.016, r * 0.016, r * 0.019,
          [Math.cos(angle) * r * 0.128, Math.sin(angle) * r * 0.128, side - r * 0.009], 'z', 6);
      }
      // Service hatch with a bank of canted louvers in a dark well.
      const px = -reach * r * 0.692;
      cbox(rc, kit.mech, px, h * 0.107, edge + s * r * 0.022, r * reach * 0.517, h * 0.35, r * 0.066);
      for (let j = -2; j <= 2; j++) bx(rc, kit.metal, px + j * reach * r * 0.087, h * 0.11,
        edge + s * r * 0.058, r * reach * 0.028, h * 0.242, r * 0.021, [0, 0, 0.23]);
    }
  }
  C.acc = true;
  C.t.shot = 'rocket';
  C.t.rate = C.nb >= 8 ? 0.4 : 0.8;
}

// A single punched sheet with an open liner in each hole. Local shape X
// maps to -Z after rotation into the plane normal to the launch direction.
function faceplate(C: WCtx, nose: number, y: number, z: number, rows: number, cols: number, step: number) {
  const { rc, kit, am } = C;
  const fine = geoDetail() >= 1;
  const w = step * (cols + 0.18), h = step * (rows + 0.18);
  const contour = chamRect(w, h, step * 0.219);
  const plate = new Shape(contour.map(([u, v]) => new Vector2(u, v)));
  const frame = (dx: number, scale: number) =>
    contour.map(([u, v]): V3 => [nose + dx * step, y + v * scale, z - u * scale]);
  rc.loft(kit.hull2, [frame(-1.19, 0.966), frame(-0.35, 1.059), frame(-0.154, 1.065)], false, false);
  rc.loft(kit.metal, [frame(-0.167, 1.062), frame(-0.065, 1.061), frame(0, 1)], false, false);
  const seg = Math.ceil((fine ? 16 : 8) / rc.segK);
  for (let row = 0; row < rows; row++) for (let i = 0; i < cols; i++) {
    const dy = (row - (rows - 1) * 0.5) * step, dz = (i - (cols - 1) * 0.5) * step;
    const cy = y + dy, cz = z + dz;
    plate.holes.push(new Path().absarc(-dz, dy, step * 0.394, 0, Math.PI * 2, true));
    rc.lathe(kit.trim, [[0.445, -0.183], [0.455, -0.014], [0.435, 0.034], [0.407, 0.034],
      [0.368, -0.057], [0.347, -0.39], [0, -0.39]]
      .map(([rad, dx]): [number, number] => [step * rad, dx * step]), [nose, cy, cz], 'x', seg);
    am.cyl(kit.rubber, step * 0.34, step * 0.324, step * 0.057, [nose - 0.354 * step, cy, cz], 'x', seg);
    if (fine) rc.lathe(kit.joint, [[0.403, 0.023], [0.435, 0.023], [0.427, 0.047], [0.403, 0.047], [0.403, 0.023]]
      .map(([rad, dx]): [number, number] => [step * rad, dx * step]), [nose, cy, cz], 'x', seg);
    C.muzzle(nose + step * 0.034, cy, cz);
  }
  rc.g(new ShapeGeometry(plate, fine ? 9 : 5).rotateY(Math.PI / 2).translate(nose, y, z), kit.steel);
  // Recessed indicator strip follows the bottom lip of the face.
  const strip = y - h * 0.504 - step * 0.121;
  cbox(rc, kit.joint, nose - step * 0.298, strip, z, step * 0.388, step * 0.281, w * 0.766);
  for (const side of [-1, 1]) {
    const dz = z + side * w * 0.197;
    bx(rc, kit.hot, nose - step * 0.096, strip, dz, step * 0.031, step * 0.083, w * 0.134);
    if (fine) for (const top of [-1, 1]) {
      rc.cyl(kit.trim, step * 0.062, step * 0.061, step * 0.04,
        [nose - step * 0.012, y + top * (h * 0.5 - step * 0.206), z + side * (w * 0.5 - step * 0.212)], 'x', 6);
    }
  }
}
