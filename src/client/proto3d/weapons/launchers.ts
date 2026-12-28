// Launchers and indirect fire: rocket pods (bundled chunky tubes, MLRS boxes), missiles (ATGM tube, rail rocket,
// exposed AA pair, SAM cells, swarm honeycomb, VLS battery, cruise / nuke on an erector), mortars (stubby tube on a
// baseplate at steep elevation), howitzers (long barrel, open gun-house), bombs and charges.

import type { MatLike } from '../materials.ts';
import { ellRing, geoDetail, type Bld, type V3 } from '../geo.ts';
import { accent, band, barrel, bx, capsule, cbox, drum, jacket, plinth, ring, rbox, scope, shell, sloft, type WCtx } from './wkit.ts';

export function buildLauncher(C: WCtx): void {
  const v = C.mod.visual, id = C.mod.id;
  if (v === 'rocketPod') return C.nb > 4 ? mlrs(C) : rocketBundle(C);
  if (v === 'cruise') return erector(C);
  if (v === 'missileRack') {
    if (C.nb >= 16) return vls(C);
    if (C.nb >= 8) return swarm(C);
    if (C.nb >= 4) return samCells(C);
    if (C.nb >= 2) return aaPair(C);
    return id === 'atgm' ? atgm(C) : railRocket(C);
  }
  if (v === 'mortar') return mortar(C);
  if (v === 'artillery') return howitzer(C);
  return charge(C);
}

/** Tapered fin with a swept leading edge. Root and tip share an airfoil
 *  cross-section, oriented about the store centreline in the ammo group. */
function fin(B: Bld, mat: MatLike, x: number, y: number, z: number, angle: number,
  root: number, span: number, chord: number, sweep: number) {
  const s = Math.sin(angle), c = Math.cos(angle);
  const section = (d: number, dx: number, width: number, thick: number): V3[] =>
    [[0, -0.55], [0.39, -1], [1, 0], [0.39, 1], [0, 0.55]].map(([u, v]) =>
      [x + dx + u * width, y + d * s + c * thick * v, z + d * c - s * thick * v]);
  B.loft(mat, [section(root, 0, chord, root * 0.123), section(span, -sweep, chord * 0.43, root * 0.042)]);
}

/** Smooth motor casing with recessed bell, dielectric fairing and folding fins. */
function missile(C: WCtx, x: number, y: number, z: number, R: number, L: number) {
  const { am, kit, mod } = C;
  const aa = mod.id === 'aamissile';
  am.lathe(kit.hull, [[0, L * 0.049], [R * 0.57, L * 0.049], [R * 0.72, 0],
    [R * 0.84, 0], [R, L * 0.072], [R, L * 0.688], [R * 0.961, L * 0.727], [0, L * 0.727]], [x, y, z], 'x', 20);
  ring(am, kit.metal, x + L * 0.029, y, z, R * 0.78, R * 0.926, L * 0.059, 20);
  am.lathe(kit.panel, [[0, 0], [R * 0.953, 0], [R * 0.92, L * 0.071],
    [R * 0.794, L * 0.138], [R * 0.586, L * 0.198], [R * 0.348, L * 0.242],
    [R * 0.139, L * 0.268], [0, L * 0.277]], [x + L * 0.723, y, z], 'x', 20);
  if (aa) am.lathe(kit.glass, [[0, 0], [R * 0.507, 0], [R * 0.453, L * 0.038],
    [R * 0.283, L * 0.061], [0, L * 0.069]], [x + L * 0.931, y, z], 'x', 16);
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * Math.PI / 2;
    fin(am, kit.hull2, x + L * 0.058, y, z, a, R * 0.88, R * (aa ? 2.37 : 1.62), L * 0.208, L * 0.053);
    if (aa || mod.id === 'guidedrocket')
      fin(am, kit.metal, x + L * 0.712, y, z, a, R * 0.869, R * 1.491, L * 0.11, L * 0.047);
  }
  band(am, kit.hazard, x + L * 0.681, y, z, R * 1.014, L * 0.019, 20);
  if (geoDetail() >= 1) {
    for (const f of [0.236, 0.461]) ring(am, kit.joint, x + f * L, y, z, R * 0.989, R * 1.019, L * 0.013, 20);
    jacket(am, kit.hull2, x + L * 0.195, x + L * 0.644, y + R * 0.991, z, R * 0.111, R * 0.169);
  }
}

/** Guided stores slide out of the fixed rails. Only the shuttle in the
 *  channel cycles independently of the rack on release. */
function shuttle(C: WCtx, x: number, y: number, z: number, r: number) {
  const { action, kit } = C;
  C.travel = [0.242 * r, 0, 0];
  jacket(action, kit.joint, x - 0.147 * r, x + 0.148 * r, y, z, 0.108 * r, 0.196 * r);
  action.cylb(kit.metal, 0.077 * r, 0.254 * r, 0.014 * r, [x, y, z - 0.127 * r], 'z', 14);
}

const pedestal = plinth;

/** 2 / 4 chunky tubes strapped into a bundle on a side yoke. */
function rocketBundle(C: WCtx) {
  const { b, p, rc, kit, r, y0, nb } = C;
  const cols = Math.max(2, nb), rows = 1;
  const tr = r * (cols > 2 ? 0.2 : 0.26), pl = r * 2.0, g = tr * 2.1;
  const ph = rows * g, pw = cols * g;
  pedestal(C);
  cbox(b, kit.trim, -r * 0.1, y0 + r * 0.3, 0, r * 0.45, r * 0.3, r * 0.4, r * 0.05);
  C.t.pitch.position.set(-r * 0.1, y0 + r * 0.42 + ph * 0.5, 0);
  cbox(p, kit.panel, 0, -ph * 0.5 - r * 0.02, 0, r * 0.6, r * 0.08, pw * 0.8, r * 0.02);
  C.t.pitch.rotation.z = 0.18;
  const tip = C.mod.id === 'incendiary' ? kit.hot : kit.hazard;
  const prow = cols > 2 ? 2 : 1, pcol = Math.ceil(cols / prow);
  armouredPod(C, pl * 0.12, 0, pl * 0.85, prow * g * 1.1 + r * 0.1, pcol * g * 1.05 + r * 0.1, pcol, prow, tip);
  C.t.shot = 'rocket';
  C.t.rate = 0.9;
}

/** MLRS: big launcher box (4 x 3) on a turntable, raised, with lid ribs. */
function mlrs(C: WCtx) {
  const { b, p, rc, kit, r, y0, nb } = C;
  const cols = 4, rows = Math.ceil(nb / cols), cell = r * 0.38;
  const pw = cols * cell + r * 0.12, ph = rows * cell + r * 0.12, pl = r * 1.6;
  shell(b, kit.panel, [[-r * 0.8, r * 0.6, r * 0.5, r * 0.3], [r * 0.6, r * 0.6, r * 0.5, r * 0.3]], y0);
  for (const s of [-1, 1]) cbox(b, kit.trim, -r * 0.3, y0 + r * 0.45, s * (pw / 2 + r * 0.06), r * 0.45, r * 0.4, r * 0.1);
  C.t.pitch.position.set(-r * 0.3, y0 + r * 0.55, 0);
  C.t.pitch.rotation.z = 0.28;
  const ox = pl * 0.25;
  armouredPod(C, ox, ph * 0.5, pl, ph, pw, cols, rows, kit.hazard);
  C.t.shot = 'rocket';
  C.t.rate = 0.35;
}
/** tube grid face: dark recess panel with coloured warhead cones poking out (centred at yc) */
function tipGridAt(C: WCtx, B: Bld, xFace: number, yc: number, cols: number, rows: number, cell: number, tip: MatLike) {
  bx(B, C.kit.trim, xFace, yc, 0, C.r * 0.03, rows * cell, cols * cell);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const y = yc + (i - (rows - 1) / 2) * cell, z = (j - (cols - 1) / 2) * cell;
    B.lathe(tip, [[0, 0], [cell * 0.36, 0], [0, cell * 0.42]], [xFace, y, z], 'x', 6);
    C.muzzle(xFace + cell * 0.4, y, z);
  }
}

/** Armoured launcher pod (Mechabellum-style) in the recoil group: an angular chamfered body centred at (ox, yc) of
 *  length pl / height ph / width pw, thick team-colour side cheeks framing the face, a dark hood overhanging the front
 *  like a visor, a recessed tube grid (metal tube rims, warheads set back) on the face, a rear exhaust block with vent
 *  slots, an underside rail and a glow strip. Adds a muzzle per tube. */
function armouredPod(C: WCtx, ox: number, yc: number, pl: number, ph: number, pw: number, cols: number, rows: number, tip: MatLike) {
  const { rc, kit, r } = C;
  const cell = Math.min((pw * 0.82) / cols, (ph * 0.8) / rows);
  cbox(rc, kit.panel, ox, yc, 0, pl, ph, pw, Math.min(ph, pw) * 0.14, undefined, 0.92);
  for (const s of [-1, 1]) {
    cbox(rc, kit.hull, ox + pl * 0.06, yc, s * (pw / 2 + r * 0.05), pl * 0.98, ph * 1.08, r * 0.12, r * 0.035, undefined, 0.9);
    bx(rc, kit.trim, ox - pl * 0.15, yc - ph * 0.15, s * (pw / 2 + r * 0.115), pl * 0.4, ph * 0.12, r * 0.02);
  }
  cbox(rc, kit.hull2, ox + pl * 0.1, yc + ph / 2 + r * 0.04, 0, pl * 0.94, r * 0.08, pw * 0.98, r * 0.02);
  bx(rc, kit.glow, ox - pl * 0.1, yc + ph / 2 + r * 0.085, pw * 0.3, pl * 0.4, r * 0.015, r * 0.04);
  // recessed face: dark plate, tube rims, warheads set back
  const xf = ox + pl / 2;
  bx(rc, kit.trim, xf - r * 0.02, yc, 0, r * 0.06, rows * cell + r * 0.04, cols * cell + r * 0.04);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const y = yc + (i - (rows - 1) / 2) * cell, z = (j - (cols - 1) / 2) * cell;
    rc.lathe(kit.metal, [[cell * 0.3, 0], [cell * 0.44, 0], [cell * 0.44, r * 0.05], [cell * 0.3, r * 0.05]], [xf - r * 0.01, y, z], 'x', 6);
    rc.lathe(tip, [[0, 0], [cell * 0.28, 0], [0, cell * 0.3]], [xf - r * 0.04, y, z], 'x', 6);
    C.muzzle(xf + cell * 0.3, y, z);
  }
  // rear exhaust block with vent slots, underside rail
  cbox(rc, kit.trim, ox - pl / 2 - r * 0.06, yc, 0, r * 0.14, ph * 0.8, pw * 0.8, r * 0.03);
  for (let i = 0; i < 3; i++) bx(rc, kit.metal, ox - pl / 2 - r * 0.135, yc + (i - 1) * ph * 0.22, 0, r * 0.02, ph * 0.08, pw * 0.66);
  bx(rc, kit.trim, ox, yc - ph / 2 - r * 0.04, 0, pl * 0.8, r * 0.08, pw * 0.3);
  C.acc = true;
}

/** The anti-tank tube extends ahead of the wrist bearing. The sight rides
 * above the tube so its offset won't clip the chest when mirrored. */
function atgm(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const fine = geoDetail() >= 1;
  const a = r * 0.264, rear = -r * 0.767, front = r * 1.931;
  const seg = fine ? 16 : 10;
  pedestal(C, 0.498);
  C.t.pitch.position.set(0, y0 + r * 0.543, 0);
  drum(p, kit.joint, 0, 0, -r * 0.392, r * 0.117, r * 0.784, 12, 'z');
  for (const sign of [-1, 1]) {
    const side = sign * r * 0.311;
    b.strut(kit.mech, [-r * 0.191, y0 + r * 0.148, side], [0, y0 + r * 0.516, side],
      r * 0.138, r * 0.091, 8);
    drum(p, kit.metal, 0, 0, side - r * 0.069, r * 0.146, r * 0.138, 12, 'z');
    const flank = (x: number, rise: number, half: number, thickness: number) =>
      rbox(x * r, rise * a, sign * a * 0.916, half * a, thickness * a, 10, 3.32);
    sloft(rc, kit.hull, [
      flank(-0.564, 0.195, 0.396, 0.257), flank(-0.189, 0.039, 0.857, 0.414),
      flank(0.482, -0.046, 0.799, 0.331), flank(1.325, -0.263, 0.177, 0.117),
    ]);
    if (fine) {
      const z = sign * a * 1.262;
      jacket(rc, kit.trim, r * 0.149, r * 0.542, 0, z, a * 0.914, a * 0.101);
      for (let i = 0; i < 4; i++) bx(rc, kit.metal, r * (0.214 + i * 0.076), 0,
        z + sign * a * 0.054, r * 0.027, a * 0.57, a * 0.071, [0, 0, -0.293]);
    }
  }
  // Retaining hoops sit over the composite sleeve. The heat-stained liner
  // and ammunition ride with the tube when the release catch cycles.
  drum(rc, kit.trim, rear, 0, 0, a * 0.93, front - rear - a * 1.254, seg);
  jacket(rc, kit.hull2, rear + a * 0.209, front - a * 1.927, 0, 0, a * 2.023, a * 2.025, 0.963);
  ring(rc, kit.steel, rear + a * 0.181, 0, 0, a * 0.762, a * 1.076, a * 0.267, seg);
  for (const x of [0.709, 1.349]) {
    ring(rc, kit.joint, r * x, 0, 0, a * 0.888, a * 1.071, a * 0.293, seg);
  }
  rc.lathe(kit.joint, [[0.621, -1.356], [0.969, -1.356], [1.086, -1.169],
    [1.067, -0.524], [1.135, -0.422], [1.135, -0.126], [1.002, 0], [0.798, 0],
    [0.715, -0.116], [0.684, -1.356]].map(([rad, x]): [number, number] => [rad * a, x * a]),
    [front, 0, 0], 'x', seg);
  ring(rc, kit.steel, front - a * 0.128, 0, 0, a * 0.791, a * 1.101, a * 0.088, seg);
  C.am.cyl(kit.rubber, a * 0.709, a * 0.703, a * 0.341, [front - a * 1.227, 0, 0], 'x', seg);
  jacket(rc, kit.metal, rear + a, front - a * 1.147, a * 0.964, 0, a * 0.195, a * 0.356);
  jacket(p, kit.hull2, -r * 0.313, r * 0.568, a * 1.146, 0, a * 0.412, a * 0.853);
  scope(p, kit, r * 0.297, a * 1.564, 0, r * 0.113, r * 0.907, kit.glass);
  drum(p, kit.hot, r * 0.562, a * 1.141, 0, a * 0.073, a * 0.051, 8);
  C.acc = true;
  C.muzzle(front, 0, 0);
  C.t.shot = 'rocket';
  C.t.rate = 1.6;
}

/** Guided rocket: an open rail beam with a missile riding on top. */
function railRocket(C: WCtx) {
  const { b, p, kit, r, y0 } = C;
  const R = r * 0.15, L = r * 1.75;
  pedestal(C, 0.5);
  // Paired clevis forks with an exposed cross-pin underneath the rail.
  for (const s of [-1, 1]) {
    b.loft(kit.hull2, [[-0.341, 0.33, 0.114], [-0.132, 0.412, 0.221], [0, 0.43, 0.259],
      [0.155, 0.382, 0.189], [0.331, 0.27, 0.052]]
      .map(([x, y, h]) => ellRing(x * r, y0 + y * r, s * 0.183 * r, h * r, 0.069 * r, 14, 2.87)));
    b.cylb(kit.metal, 0.112 * r, 0.094 * r, 0.014 * r, [0, y0 + 0.594 * r, s * 0.202 * r], s > 0 ? 'z' : '-z', 14);
  }
  b.cylb(kit.joint, 0.084 * r, 0.619 * r, 0.017 * r, [0, y0 + 0.594 * r, -0.3095 * r], 'z', 14);
  C.t.pitch.position.set(0, y0 + r * 0.6, 0);
  C.t.pitch.rotation.z = 0.12;
  cbox(p, kit.panel, r * 0.05, 0, 0, L * 0.9, r * 0.14, r * 0.22, r * 0.03);
  for (const s of [-1, 1]) jacket(p, kit.hull2, -L * 0.34, L * 0.31, r * 0.087, s * R * 0.91, R * 1.16, R * 0.5);
  shuttle(C, -L * 0.19, 0.046 * r, 0, r);
  missile(C, -L * 0.4, R + r * 0.08, 0, R, L);
  C.muzzle(L * 0.6, R + r * 0.08, 0);
  accent(C, -r * 0.1, r * 0.075, 0, L * 0.4, r * 0.1, undefined, p);
  C.t.shot = 'rocket';
  C.t.rate = 1.4;
}

/** AA pod: central seeker head with two exposed missiles on side rails. */
function aaPair(C: WCtx) {
  const { b, p, kit, r, y0 } = C;
  const R = r * 0.11, L = r * 1.5;
  pedestal(C, 0.55);
  b.cyl(kit.metal, r * 0.1, r * 0.1, r * 0.35, [0, y0 + r * 0.2, 0], 'y', 6);
  C.t.pitch.position.set(0, y0 + r * 0.62, 0);
  C.t.pitch.rotation.z = 0.15;
  p.loft(kit.panel, [[-0.521, 0.121, 0.127], [-0.303, 0.211, 0.175], [0.187, 0.239, 0.206],
    [0.384, 0.171, 0.171], [0.432, 0.158, 0.151]]
    .map(([x, h, w]) => ellRing(x * r, 0, 0, h * r, w * r, 16, 2.81)));
  ring(p, kit.metal, 0.436 * r, 0, 0, 0.129 * r, 0.156 * r, 0.057 * r, 16);
  p.cyl(kit.glass, r * 0.14, r * 0.14, r * 0.03, [r * 0.42, 0, 0], 'x', 7);
  for (const s of [-1, 1]) {
    bx(p, kit.trim, 0, 0, s * r * 0.3, L * 0.6, r * 0.06, r * 0.2);
    jacket(p, kit.hull2, -L * 0.36, L * 0.33, 0, s * r * 0.258, r * 0.179, r * 0.192);
    shuttle(C, -L * 0.189, 0, s * r * 0.265, r);
    missile(C, -L * 0.45, 0, s * r * 0.44, R, L);
    C.muzzle(L * 0.55, 0, s * r * 0.44);
  }
  accent(C, -r * 0.1, r * 0.22, 0, r * 0.3, r * 0.12, undefined, p);
  C.t.shot = 'rocket';
  C.t.rate = 1.0;
}

/** SAM: 2 x 2 square cells in a raised box with hazard caps. */
function samCells(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const cell = r * 0.48, pl = r * 1.5, pw = cell * 2 + r * 0.1;
  pedestal(C, 0.62, 0.28);
  for (const s of [-1, 1]) cbox(b, kit.trim, -r * 0.2, y0 + r * 0.45, s * (pw / 2 + r * 0.07), r * 0.5, r * 0.45, r * 0.1);
  C.t.pitch.position.set(-r * 0.2, y0 + r * 0.55, 0);
  C.t.pitch.rotation.z = 0.32;
  const ox = pl * 0.25;
  armouredPod(C, ox, pw * 0.5, pl, pw, pw, 2, 2, kit.hazard);
  void cell;
  C.t.shot = 'rocket';
  C.t.rate = 0.8;
}

/** Swarm: rounded pod with a honeycomb face of small warheads. */
function swarm(C: WCtx) {
  const { b, p, rc, kit, r, y0, nb } = C;
  const cols = 4, rows = Math.ceil(nb / cols), cell = r * 0.3;
  const pw = cols * cell + r * 0.16, ph = rows * cell + r * 0.16, pl = r * 1.25;
  pedestal(C, 0.6);
  cbox(b, kit.trim, -r * 0.15, y0 + r * 0.4, 0, r * 0.4, r * 0.4, r * 0.4);
  C.t.pitch.position.set(-r * 0.1, y0 + r * 0.55 + ph * 0.5, 0);
  C.t.pitch.rotation.z = 0.2;
  const ox = pl * 0.2;
  armouredPod(C, ox, 0, pl, ph, pw, cols, rows, kit.hazard);
  C.t.shot = 'rocket';
  C.t.rate = 0.6;
}

/** VLS battery: a big cell block erected steeply on a heavy turntable. */
function vls(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const cols = 4, rows = 4, cell = r * 0.36;
  const pw = cols * cell + r * 0.14, pl = r * 1.45;
  shell(b, kit.panel, [[-r * 0.9, r * 0.75, r * 0.6, r * 0.32], [r * 0.7, r * 0.75, r * 0.6, r * 0.32], [r * 0.9, r * 0.5, r * 0.4, r * 0.25]], y0);
  for (const s of [-1, 1]) cbox(b, kit.trim, -r * 0.45, y0 + r * 0.55, s * (pw / 2 + r * 0.07), r * 0.5, r * 0.5, r * 0.12);
  b.cyl(kit.steel, r * 0.06, r * 0.06, r * 0.7, [r * 0.3, y0 + r * 0.3, 0], 'y', 6);
  C.t.pitch.position.set(-r * 0.45, y0 + r * 0.62, 0);
  C.t.pitch.rotation.z = 0.75;
  const ox = pl * 0.3;
  armouredPod(C, ox, pw * 0.5, pl, pw, pw, cols, rows, kit.hazard);
  void cell;
  C.t.shot = 'rocket';
  C.t.rate = 0.4;
}

/** The strategic stores have different airframes. All surfaces travel
 * with the ammunition, leaving just the open launcher on discharge. */
function strategicStore(C: WCtx, x: number, y: number, R: number, L: number, heavy: boolean) {
  const { am, kit } = C;
  const at = (u: number) => x + u * L;
  if (heavy) {
    // Long straight casing, stepped boat tail and a sharply broken nose.
    am.lathe(kit.hull, [[0, L * 0.042], [R * 0.59, L * 0.042], [R * 0.67, 0], [R * 0.81, 0],
      [R, L * 0.068], [R, L * 0.672], [R * 0.94, L * 0.718], [0, L * 0.718]], [x, y, 0], 'x', 20);
    am.lathe(kit.panel, [[0, 0], [R * 0.94, 0], [R * 0.87, L * 0.049], [R * 0.34, L * 0.232],
      [R * 0.11, L * 0.276], [0, L * 0.282]], [at(0.718), y, 0], 'x', 20);
    ring(am, kit.steel, at(0.013), y, 0, R * 0.67, R * 0.88, L * 0.028);
    band(am, kit.hazard, at(0.667), y, 0, R * 1.012, L * 0.016, 20);
    for (const f of [0.18, 0.61]) ring(am, kit.joint, at(f), y, 0, R * 0.98, R * 1.027, L * 0.012);
    for (const s of [-1, 1]) {
      jacket(am, kit.armor2, at(0.095), at(0.645), y + R * 0.82, s * R * 0.5, R * 0.18, R * 0.19);
      fin(am, kit.hull2, at(0.038), y, 0, Math.PI * (0.5 + s * 0.24), R * 0.81, R * 1.72, L * 0.135, L * 0.041);
    }
  } else {
    // Chined fuselage with a high shoulder, underslung keel and trailing
    // folded wings. Keep the tips above the sides of the launch channel.
    const station = (f: number, dy: number, h: number, w: number): V3[] =>
      [[0.96, -0.38], [1, 0], [0.96, 0.38], [0.79, 0.59], [0.16, 1], [0.06, 1],
        [-0.88, 0.54], [-1, 0], [-0.88, -0.54], [0.06, -1], [0.16, -1], [0.79, -0.59]]
        .map(([a, b]) => [at(f), y + R * (dy + a * h), R * w * b]);
    am.loft(kit.hull, [station(0, 0.1, 0.49, 0.73), station(0.14, 0, 0.96, 1.02),
      station(0.34, 0, 1, 1.05), station(0.74, 0, 0.98, 1), station(0.865, -0.06, 0.76, 0.82)]);
    am.loft(kit.armor2, [station(0.865, -0.06, 0.76, 0.82), station(0.951, -0.1, 0.34, 0.48),
      station(1, -0.08, 0.048, 0.09)]);
    jacket(am, kit.joint, at(-0.008), at(0.029), y + R * 0.1, 0, R * 0.62, R * 1.11);
    fin(am, kit.hull2, at(0.069), y, 0, Math.PI / 2, R * 0.52, R * 2.58, L * 0.183, L * 0.066);
    for (const s of [-1, 1]) {
      fin(am, kit.panel, at(0.43), y + R * 0.49, 0, s > 0 ? 0.16 : Math.PI - 0.16,
        R * 0.57, R * 2.24, L * 0.18, L * 0.244);
      jacket(am, kit.metal, at(0.412), at(0.591), y + R * 0.65, s * R * 0.71, R * 0.17, R * 0.29);
    }
  }
}

/** Hinged launcher with split saddles below the store. */
function erector(C: WCtx) {
  const { b, p, kit, r, y0 } = C;
  const nuke = C.mod.id === 'tactnuke';
  const R = r * (nuke ? 0.195 : 0.161), L = r * (nuke ? 2.39 : 2.23);
  // A rotating saddle spans two independent pivot housings. Leave the
  // middle open below the nose so the rails remain visible when empty.
  b.cylb(kit.joint, 0.455 * r, 0.123 * r, 0.023 * r, [0, y0, 0], 'y', 20);
  b.cylb(kit.hull2, 0.397 * r, 0.119 * r, 0.021 * r, [0, y0 + 0.103 * r, 0], 'y', 20);
  for (const s of [-1, 1]) {
    b.loft(kit.panel, [[-0.861, 0.14, 0.311, 0.052, 0.101], [-0.601, 0.191, 0.363, 0.184, 0.173],
      [-0.388, 0.22, 0.375, 0.221, 0.192], [-0.141, 0.169, 0.378, 0.134, 0.16],
      [0.314, 0.133, 0.336, 0.103, 0.128], [0.681, 0.167, 0.237, 0.053, 0.07]]
      .map(([x, y, z, h, w]) => ellRing(x * r, y0 + y * r, s * z * r, h * r, w * r, 16, 2.87)));
    b.cylb(kit.hull2, r * 0.136, r * 0.157, r * 0.023, [-0.4 * r, y0 + 0.34 * r, s * 0.406 * r], s > 0 ? 'z' : '-z', 16);
    b.cylb(kit.joint, r * 0.092, r * 0.071, r * 0.012, [-0.4 * r, y0 + 0.34 * r, s * 0.531 * r], s > 0 ? 'z' : '-z', 16);
    b.strut(kit.metal, [-0.312 * r, y0 + 0.254 * r, s * 0.536 * r],
      [0.37 * r, y0 + 0.188 * r, s * 0.399 * r], r * 0.032, r * 0.032, 12);
  }
  C.t.pitch.position.set(-r * 0.4, y0 + r * 0.34, 0);
  C.t.pitch.rotation.z = 0.06;
  // hinge drum at the back, cradle rails, low armoured cheeks along the missile's flanks with a glowing seam each
  p.cyl(kit.trim, r * 0.12, r * 0.12, R * 2.5 + r * 0.2, [0, 0, -(R * 1.25 + r * 0.1)], 'z', 12);
  for (const s of [-1, 1]) {
    cbox(p, kit.trim, r * 0.35, 0, s * R * 0.9, L * 0.75, r * 0.1, r * 0.08);
    cbox(p, kit.hull, r * 0.55, R * 0.45, s * (R * 1.12 + r * 0.04), L * 0.55, R * 1.2, r * 0.09, r * 0.03, undefined, 0.85);
    cbox(p, kit.panel, r * 0.4, R * 0.3, s * (R * 1.12 + r * 0.1), L * 0.28, R * 0.8, r * 0.04, r * 0.015, undefined, 0.85);
    bx(p, kit.glow, r * 0.95, R * 0.55, s * (R * 1.12 + r * 0.09), L * 0.048, R * 0.073, r * 0.023);
  }
  for (const f of [0.15, 0.51]) {
    bx(p, kit.metal, f * L, 0, 0, r * 0.094, r * 0.116, R * 2.4);
    for (const s of [-1, 1]) jacket(p, kit.joint, f * L - r * 0.047, f * L + r * 0.047, R * 0.32, s * R * 0.95, R * 0.68, R * 0.34);
  }
  // the missile itself is ammunition: it leaves the erector when fired (C.am) and a fresh one is raised on reload
  strategicStore(C, -L * 0.15, R + r * 0.06, R, L, nuke);
  shuttle(C, L * 0.284, r * 0.041, 0, r);
  for (const s of [-1, 1]) {
    if (nuke) {
      // Blast shields frame the exposed nose and remain after firing.
      p.loft(kit.hull2, [[-0.286, 0.617, 0.329, 0.247], [-0.071, 0.885, 0.864, 0.375],
        [0.173, 0.934, 0.941, 0.394], [0.627, 0.884, 0.762, 0.323],
        [0.946, 0.61, 0.509, 0.218], [1.144, 0.447, 0.209, 0.109]]
        .map(([x, y, h, w]) => ellRing(x * r, y * R, s * R * 1.34, h * R, w * R, 16, 3.46)));
      jacket(p, kit.panel, -r * 0.21, r * 0.67, R * 1.31, s * R * 1.52, R * 0.97, R * 0.31);
    }
    p.cylb(kit.joint, 0.131 * r, 0.123 * r, r * 0.018, [0, 0, s * (R * 1.25 + 0.052 * r)], s > 0 ? 'z' : '-z', 18);
    p.strut(kit.steel, [r * 0.19, R * 0.33, s * R * 1.572], [r * 0.995, R * 0.206, s * R * 1.604], R * 0.084, R * 0.084, 12);
  }
  C.acc = true;
  C.muzzle(L * 0.85, R + r * 0.06, 0);
  C.t.shot = 'rocket';
  C.t.rate = 3.0;
}

/** Mortar: round baseplate, stubby fat tube at steep elevation, bipod, ready-round crate. */
function mortar(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const R = Math.max(C.bore, r * 0.18);
  plinth(C, 0.8, 0.2);
  cbox(b, kit.hull, -r * 0.45, y0 + r * 0.3, r * 0.42, r * 0.4, r * 0.2, r * 0.3);
  cbox(b, kit.trim, -r * 0.1, y0 + r * 0.28, 0, r * 0.4, r * 0.18, r * 0.5);
  C.t.pitch.position.set(-r * 0.15, y0 + r * 0.32, 0);
  C.t.pitch.rotation.z = 1.0;
  const len = C.D * 0.8;
  rc.lathe(kit.metal, [[0, 0], [R * 1.25, 0], [R * 1.25, R * 0.6], [R, R * 0.9], [R, len - R * 0.6], [R * 1.3, len - R * 0.4], [R * 1.3, len], [R * 0.85, len], [R * 0.85, len - R * 0.6], [0, len - R * 0.6]], [0, 0, 0], 'x', 8);
  band(rc, kit.trim, len * 0.45, 0, 0, R * 1.18, R * 0.7, 8);
  C.muzzle(len + R * 0.3, 0, 0);
  for (const s of [-1, 1]) p.strut(kit.steel, [len * 0.45, -R, s * R * 0.6], [len * 0.2, -r * 0.4, s * r * 0.5], r * 0.03, r * 0.025, 4);
  accent(C, -r * 0.45, y0 + r * 0.405, r * 0.42, r * 0.3, r * 0.2);
  C.t.shot = 'shell';
  C.t.rate = 1.4;
}

/** Howitzer family: open-topped gun-house, shielded cradle, long slim elevated barrel(s): thick recoil sleeve at the
 *  breech with recuperator cylinders above and below, bare tube, double-baffle muzzle brake. */
function howitzer(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const n = Math.max(1, C.nb);
  const R = C.bore, gap = R * 4.2;
  const xl = C.tier >= 5;
  const h = r * 0.42;
  const wid = Math.max(r * 0.66, n * gap / 2 + R * 3);
  shell(b, kit.panel, [[-r * 1.0, wid * 0.82, wid * 0.7, h * 0.9], [r * 0.4, wid, wid * 0.85, h], [r * 0.85, wid * 0.7, wid * 0.55, h * 0.6]], y0);
  for (const s of [-1, 1]) cbox(b, kit.trim, -r * 0.2, y0 + h + r * 0.12, s * (wid * 0.72), r * 0.75, r * 0.3, r * 0.1, r * 0.03, undefined, 0.75);
  cbox(b, kit.hull, -r * 0.8, y0 + h + r * 0.08, 0, r * 0.3, r * 0.16, wid * 0.9);
  accent(C, -r * 0.8, y0 + h + r * 0.165, 0, r * 0.22, wid * 0.6);
  C.t.pitch.position.set(-r * 0.05, y0 + h + r * 0.12, 0);
  C.t.pitch.rotation.z = n >= 3 ? 0.55 : 0.45;
  cbox(p, kit.trim, 0, 0, 0, r * 0.4, R * 3.4, n * gap + R * 2.5, r * 0.05);
  bx(p, kit.panel, r * 0.3, R * 0.4, 0, r * 0.08, Math.min(R * 3.6, r * 0.5), n * gap + R * 3);
  const len = C.D * (n >= 3 ? 1.5 : xl ? 1.75 : 1.95);
  for (const z of Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * gap)) {
    barrel(C, rc, { len, rad: R, x0: r * 0.1, z, seg: xl ? 10 : 8, sleeve: true, brake: 'slot', taper: 0.9 });
    // recuperator / recoil buffer cylinders hugging the sleeve
    for (const y of n < 3 ? [R * 1.55, -R * 1.45] : [R * 1.5]) rc.cyl(kit.metal, R * 0.45, R * 0.45, len * 0.34, [r * 0.1, y, z], 'x', 6);
  }
  C.t.shot = 'shell';
  C.t.rate = xl ? 3 : 2.4;
}

/** Bomb rack / cluster dispenser / demolition charge. */
function charge(C: WCtx) {
  const { b, kit, r, y0 } = C;
  const id = C.mod.id;
  if (id === 'selfdestruct') {
    cbox(b, kit.hazard, 0, y0 + r * 0.3, 0, r * 1.0, r * 0.6, r * 0.9, r * 0.08);
    for (const z of [-r * 0.22, r * 0.22]) bx(b, kit.trim, 0, y0 + r * 0.3, z, r * 1.02, r * 0.62, r * 0.12);
    capsule(b, kit.canvas, r * 0.0, y0 + r * 0.72, 0, r * 0.14, r * 0.8, 'x', 7);
    b.lathe(kit.hot, [[0, 0], [r * 0.1, 0], [r * 0.08, r * 0.1], [0, r * 0.14]], [-r * 0.25, y0 + r * 0.6, r * 0.3], 'y', 6);
    C.acc = true;
    C.t.shot = 'none';
    C.t.rate = 99;
    return;
  }
  // Quantity, length, radius and lateral station pitch in ring units.
  const stores: Record<string, [number, number, number, number]> = {
    bombs:        [3, 1.69, 0.107, 0.387],
    heavybomb:    [1, 2.31, 0.175, 0],
    clusterbombs: [2, 1.94, 0.164, 0.51],
    stunbomb:     [2, 1.69, 0.13, 0.439],
    stuncluster:  [2, 1.83, 0.162, 0.529],
    empbomb:      [1, 2.11, 0.174, 0],
  };
  const [count, length, radius, pitch] = stores[id] ?? stores.bombs;
  const cluster = id === 'clusterbombs' || id === 'stuncluster';
  const R = r * radius, L = r * length, rail = C.fixed ? -r * 0.06 : y0 + r * 0.79;
  const yb = rail - R - r * 0.09;
  // Open ejector rack. The crossmembers line up with the suspension lugs,
  // while the central backbone remains fixed to the pylon during release.
  const span = (count - 1) * pitch * r + R * 1.32;
  jacket(b, kit.hull2, -L * 0.36, L * 0.33, rail, 0, r * 0.162, r * 0.27);
  jacket(b, kit.panel, -L * 0.29, L * 0.13, rail + r * 0.074, 0, r * 0.092, r * 0.225);
  for (const f of [-0.22, 0.17]) {
    const x = (f + 0.0375) * L;
    jacket(b, kit.trim, x - r * 0.082, x + r * 0.082, rail, 0, r * 0.123, span);
    for (const s of [-1, 1]) {
      jacket(b, kit.steel, x - r * 0.054, x + r * 0.054, rail + r * 0.058, s * span * 0.31, r * 0.047, span * 0.31);
    }
  }
  for (let i = 0; i < count; i++) {
    const z = (i - (count - 1) / 2) * pitch * r;
    // Shoes drop away from their actuator sleeves as the rack releases
    // the stores. The sleeves and braced crossmembers remain with the plane.
    C.travel = [0, -0.082 * r, 0];
    for (const f of [-0.1825, 0.2075]) {
      const x = L * f;
      b.cylb(kit.hull2, 0.068 * r, 0.112 * r, 0.011 * r, [x, rail - 0.086 * r, z], 'y', 14);
      C.action.cylb(kit.steel, r * 0.041, r * 0.121, r * 0.006, [x, rail - 0.11 * r, z], 'y', 12);
      jacket(C.action, kit.metal, x - 0.054 * r, x + 0.054 * r, rail - 0.103 * r, z, 0.051 * r, R * 0.817);
      for (const side of [-1, 1]) {
        b.strut(kit.joint, [x, rail, z + side * R * 0.476],
          [x, rail - 0.079 * r, z + side * R * 0.637], 0.027 * r, 0.023 * r, 10);
      }
    }
    if (count > 1) jacket(b, cluster ? kit.hull : kit.metal, -L * 0.27, L * 0.31, rail - r * 0.045, z, r * 0.084, R * 0.65);
    const electric = id === 'empbomb' || id === 'stunbomb' || id === 'stuncluster';
    if (cluster) {
      C.am.lathe(kit.hull, [[0, 0], [R * 0.58, 0], [R * 0.82, L * 0.042],
        [R, L * 0.136], [R, L * 0.825], [R * 0.91, L * 0.912], [R * 0.703, L * 0.971],
        [R * 0.41, L], [0, L]], [-L * 0.5, yb, z], 'x', 20);
      for (let j = -2; j <= 2; j++) {
        C.am.cyl(kit.trim, R * 0.32, R * 0.32, R * 0.23, [j * L * 0.123, yb - R * 1.083, z], 'y', 12);
      }
      for (const side of [-1, 1]) jacket(C.am, kit.hull2, -L * 0.314, L * 0.267, yb, z + side * R * 0.989, R * 0.117, R * 0.142);
      ring(C.am, kit.joint, -L * 0.459, yb, z, R * 0.638, R * 0.948, L * 0.041, 18);
    } else {
      // A separate pale guidance tail and low strakes break up the long
      // body. A short flat tip gives the nose a hard termination.
      C.am.lathe(kit.panel, [[0, 0], [R * 0.33, 0], [R * 0.39, L * 0.123],
        [R * 0.54, L * 0.149], [R * 0.833, L * 0.291], [0, L * 0.291]], [-L * 0.5, yb, z], 'x', 16);
      C.am.lathe(kit.canvas, [[0, 0], [R * 0.836, 0], [R * 0.972, L * 0.11], [R, L * 0.217],
        [R * 0.985, L * 0.39], [R * 0.879, L * 0.507], [R * 0.648, L * 0.603],
        [R * 0.312, L * 0.685], [R * 0.139, L * 0.704], [0, L * 0.704]], [-L * 0.209, yb, z], 'x', 20);
      C.am.cylb(kit.joint, R * 0.143, L * 0.011, L * 0.002, [L * 0.491, yb, z], 'x', 12);
      ring(C.am, kit.joint, -L * 0.209, yb, z, R * 0.79, R * 0.858, L * 0.008);
      for (let j = 0; j < 4; j++) fin(C.am, kit.panel, -L * 0.483, yb, z, (j + 0.5) * Math.PI / 2,
        R * 0.316, R * 1.49, L * 0.178, L * 0.009);
      if (geoDetail() >= 1 || id === 'heavybomb') for (const s of [-1, 1]) {
        C.am.loft(kit.panel, [[-0.192, 0.31, 0.829], [-0.104, 0.52, 0.94], [0.137, 0.44, 0.962], [0.264, 0.116, 0.835]]
          .map(([f, h, w]) => ellRing(f * L, yb, z + s * w * R, h * R, R * 0.098, 8, 3)));
      }
    }
    if (electric) {
      for (const f of [-0.082, 0.135]) {
        ring(C.am, kit.joint, f * L, yb, z, R * 0.977, R * 1.082, L * 0.074, 20);
        band(C.am, kit.rail, f * L, yb, z, R * 1.088, L * 0.029, 20);
      }
    } else band(C.am, kit.hazard, L * 0.171, yb, z, R * (cluster ? 1.01 : 1.001), L * 0.013, 20);
  }
  C.acc = true;
  C.t.shot = 'none';
  C.t.rate = 99;
}
