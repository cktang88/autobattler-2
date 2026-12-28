// Compact launchers. The blast collars, tube liners and lifted service
// covers travel together, with removable closures in the ammo group.
import { geoDetail, type P2 } from '../geo.ts';
import { launchFrame } from './cassettes.ts';
import { bx, cbox, detail, drum, jacket, plinth, rbox, ring, scope, sloft, type WCtx } from './wkit.ts';

function tube(C: WCtx, rear: number, nose: number, y: number, z: number, a: number, sam: boolean) {
  const { rc, am, kit } = C;
  const span = nose - rear, fine = geoDetail() >= 1;
  const seg = Math.ceil((fine ? 16 : 12) / rc.segK);
  // Stepped exhaust bell, insulated skin and thickened mouth. Both ends
  // are recessed, with the near-black lining kept at tactical detail.
  rc.lathe(sam ? kit.hull2 : kit.metal, [
    [a * 0.76, a * 0.32], [a * 0.83, 0], [a * 0.955, 0], [a, a * 0.27],
    [a * 0.912, a * 0.58], [a * 0.912, span - a * 0.963],
    [a * 0.995, span - a * 0.72], [a, span - a * 0.095], [a * 0.942, span],
    [a * 0.76, span], [a * 0.718, span - a * 0.15],
  ], [rear, y, z], 'x', seg);
  rc.lathe(kit.trim, [[a * 0.77, 0], [a * 0.696, -a * 0.21], [a * 0.68, -a * 1.38],
    [0, -a * 1.38]], [nose, y, z], 'x', seg);
  rc.cyl(kit.rubber, a * 0.846, a * 0.819, a * 0.12, [rear + a * 0.22, y, z], 'x', seg);
  am.cyl(kit.rubber, a * 0.715, a * 0.704, a * 0.107, [nose - a * 0.841, y, z], 'x', seg);
  for (const f of [0.226, 0.657]) {
    ring(rc, kit.joint, rear + f * span, y, z, a * 0.89, a * 1.028, a * 0.413, seg);
  }
  if (fine) {
    ring(rc, kit.steel, nose - a * 0.52, y, z, a * 0.981, a * 1.014, a * 0.098, seg);
    ring(rc, kit.trim, rear + a * 0.344, y, z, a * 0.92, a * 1.031, a * 0.119, seg);
    if (sam || y >= 0) {
      jacket(rc, kit.panel, rear + span * 0.123, nose - span * 0.18, y + a * 0.941, z, a * 0.18, a * 0.33);
      for (const f of [0.226, 0.657]) {
        cbox(rc, kit.hull, rear + span * f, y + a * 1.008, z, a * 0.587, a * 0.185, a * 0.528);
      }
    }
  }
  C.muzzle(nose, y, z);
}

/** An exposed 3-2-3 honeycomb with a single backplane. Hexagonal sleeves
 * are authored explicitly so their flats touch at either detail level. */
function honeycomb(C: WCtx) {
  const { rc, kit, r, am } = C;
  const d = r * 0.283, a = d / Math.sqrt(3);
  const fine = geoDetail() >= 1;
  const seg = Math.ceil((fine ? 12 : 10) / rc.segK);
  jacket(rc, kit.hull2, -r * 0.594, r * 0.318, 0, 0, r * 0.85, r * 0.92);
  for (const row of [-1, 0, 1]) {
    const y = row * d * Math.sqrt(3) / 2;
    for (const col of row ? [-1, 0, 1] : [-0.5, 0.5]) {
      const z = col * d, nose = r * (0.689 - 0.085 * Math.abs(col));
      const hex = (x: number, k: number) => Array.from({ length: 6 }, (_, i): [number, number, number] =>
        [x, y + a * k * Math.cos(i * Math.PI / 3), z + a * k * Math.sin(i * Math.PI / 3)]);
      rc.loft(kit.hull, [hex(0, 0.991), hex(nose - a * 0.28, 0.991), hex(nose, 0.889)]);
      // Raised retaining rims leave a deep dark channel on spent cells.
      rc.lathe(kit.trim, [[a * 0.764, 0], [a * 0.735, a * 0.452], [a * 0.62, a * 0.452],
        [a * 0.59, a * 0.033], [0, a * 0.033]], [nose - a * 0.017, y, z], 'x', seg);
      am.cyl(kit.rubber, a * 0.605, a * 0.595, a * 0.084, [nose + a * 0.056, y, z], 'x', seg);
      C.muzzle(nose + a * 0.435, y, z);
    }
  }
  // A swept release lug on the hood spans all eight rounds.
  sloft(C.p, kit.panel, [[-0.628, 0.311, 0.062, 0.218], [-0.302, 0.422, 0.114, 0.326],
    [0.089, 0.429, 0.071, 0.254], [0.399, 0.396, 0.035, 0.112]]
    .map(([x, y, h, w]) => rbox(x * r, y * r, 0, h * r, w * r, 10, 3.46)));
  drum(C.p, kit.trim, -r * 0.248, r * 0.492, 0, r * 0.121, r * 0.078, 12, 'y');
  if (fine) {
    ring(C.p, kit.steel, -r * 0.248, r * 0.573, 0, r * 0.071, r * 0.104, r * 0.015, 12, 'y');
    bx(C.p, kit.metal, -r * 0.248, r * 0.578, 0, r * 0.041, r * 0.029, r * 0.173);
    for (const s of [-1, 1]) {
      cbox(C.p, kit.trim, -r * 0.166, r * 0.506, s * r * 0.183, r * 0.324, r * 0.027, r * 0.078);
      for (let i = -2; i <= 2; i++) bx(C.p, kit.metal, r * (-0.166 + i * 0.057), r * 0.518, s * r * 0.183,
        r * 0.022, r * 0.027, r * 0.061, [0, 0, -0.36]);
    }
  }
  if (fine) for (let i = -2; i <= 2; i++) bx(rc, kit.metal, -r * 0.59, i * r * 0.095, 0,
    r * 0.085, r * 0.049, r * 0.572, [0, 0, 0.262]);
}

export function blades(C: WCtx): void {
  const { r, y0, p, rc, kit } = C;
  const id = C.mod.id, sam = id === 'sam', swarm = id === 'swarm', light = id === 'rocketL';
  if (id === 'incendiary') return launchFrame(C, { rows: 1, pitch: 0.333, depth: 1.68, angle: 0.36, gap: 0.12 });
  detail(C);
  // A fixed aircraft pod hangs from the upper rail. The pylon terminates
  // above the pivot, so the ground pedestal would hang below the payload.
  if (C.fixed) {
    jacket(C.b, kit.mech, -r * 0.551, r * 0.438, r * 0.417, 0, r * 0.198, r * 0.227, 0.888);
    for (const x of [-0.314, 0.179]) {
      cbox(C.b, kit.hull2, x * r, r * 0.295, 0, r * 0.149, r * 0.292, r * 0.235);
    }
  } else plinth(C, 0.539, 0.231);
  const lift = r * (C.fixed ? 0.147 : light ? 0.426 : swarm ? 0.603 : 0.543);
  C.t.pitch.position.set(-r * 0.071, y0 + lift, 0);
  C.t.pitch.rotation.z = sam ? 0.467 : swarm ? 0.33 : light ? 0.21 : 0.29;
  const edge = r * (sam ? 0.674 : swarm ? 0.433 : light ? 0.507 : 0.554);
  drum(p, kit.joint, 0, 0, -edge, r * 0.091, edge * 2, 12, 'z');
  if (swarm) honeycomb(C);
  else {
    jacket(p, kit.hull2, -r * 0.577, r * 0.395, 0, 0, r * 0.329, r * 0.237, 0.673);
    scope(p, kit, -r * 0.171, r * 0.242, 0, r * 0.094, r * 0.66, kit.glass);
  }
  for (const s of [-1, 1]) {
    if (sam) {
      // Staggering in length and height separates the exhaust ends in
      // plan view and makes the forward tubes visible from the side.
      tube(C, -r * 0.913, r * 1.382, r * 0.126, s * r * 0.237, r * 0.151, true);
      tube(C, -r * 1.185, r * 1.084, -r * 0.075, s * r * 0.559, r * 0.151, true);
      for (const x of [-0.502, 0.327]) rc.strut(kit.mech,
        [x * r, r * 0.018, s * r * 0.147], [x * r, -r * 0.179, s * r * 0.631], r * 0.079, r * 0.067, 8);
    } else if (light) {
      tube(C, -r * 0.645, r * 0.991, 0, s * r * 0.335, r * 0.205, false);
    } else if (!swarm) {
      for (const sign of [-1, 1]) tube(C, r * (-0.666 - sign * 0.068), r * (1.067 - sign * 0.068),
        sign * r * 0.189, s * r * 0.354, r * 0.177, false);
    }
    const side = edge * s;
    const height = r * (swarm ? 0.363 : light ? 0.185 : sam ? 0.171 : 0.312);
    const length = r * (swarm ? 0.51 : sam ? 0.705 : 0.625);
    const plate: P2[] = [[-0.979, 0.196], [-0.462, 0.792], [0.041, 0.874], [0.32, 0.419],
      [0.846, 0.052], [0.992, -0.457], [0.124, -0.849], [-0.471, -0.699]];
    const outline = (k: number): P2[] => plate.map(([x, y]) => [x * length * k, -s * y * height * k]);
    p.slab(kit.mech, outline(1), r * 0.106, r * 0.026, 0, 0, side - s * r * 0.042, [s * Math.PI / 2, 0, 0]);
    p.slab(kit.hull, outline(0.925), r * 0.068, r * 0.016, 0, 0, side + s * r * 0.044, [s * Math.PI / 2, 0, 0]);
    drum(p, kit.trim, 0, 0, side + s * r * 0.097 - r * 0.041, r * 0.126, r * 0.082, 12, 'z');
    drum(p, kit.metal, 0, 0, side + s * r * 0.138 - r * 0.019, r * 0.072, r * 0.038, 10, 'z');
    if (!C.fixed) {
      const foot = s * r * 0.319;
      C.b.strut(kit.trim, [-r * 0.206, y0 + r * 0.158, foot],
        [-r * 0.071, y0 + lift, foot], r * 0.116, r * 0.073, 8);
      // The pivot brace terminates on a fork foot, not the thin deck skirt.
      jacket(C.b, kit.hull2, -r * 0.365, r * 0.541, y0 + r * 0.232, foot,
        r * 0.248, r * 0.235, 0.583);
      C.b.strut(kit.metal, [r * 0.351, y0 + r * 0.297, foot],
        [-r * 0.071, y0 + lift, foot], r * 0.056, r * 0.041, 8);
      if (geoDetail() >= 1) C.b.cyl(kit.steel, r * 0.036, r * 0.033, r * 0.045,
        [r * 0.448, y0 + r * 0.288, foot], 'y', 6);
    }
    if (geoDetail() >= 1) {
      for (const f of [-0.53, -0.427, -0.324]) bx(p, kit.trim, f * length, height * 0.116,
        side + s * r * 0.113, r * 0.024, height * 0.657, r * 0.011, [0, 0, 0.37]);
      bx(p, kit.hot, length * 0.578, -height * 0.307, side + s * r * 0.113,
        r * 0.103, r * 0.018, r * 0.012);
    }
  }
  C.acc = true;
  C.t.shot = 'rocket';
  C.t.rate = C.nb >= 8 ? 0.4 : 0.8;
}
