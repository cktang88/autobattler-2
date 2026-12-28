// Melee arms: an armoured shoulder drum on the deck and a chunky hydraulic arm that reaches FORWARD past the hull, with a
// big readable tool head: buzzsaw / grinder wheel (spinning), chainsaw bar, three-finger claw, siege hammer, titan fist,
// spinning drill cone, plasma blade, shock prod, spiked ram.

import { geoDetail, type V3 } from '../geo.ts';
import { band, bx, cbox, cable, drum, ring, jacket, capsule, rbox, sloft, type WCtx } from './wkit.ts';

export function buildMelee(C: WCtx): void {
  const { b, p, rc, kit, r, y0 } = C;
  const v = C.mod.visual;
  C.t.shot = 'none';
  C.t.rate = 99;
  if (v === 'ram') return ram(C);
  // Distinct load paths from the turret bearing to the wrist. Impact arms
  // run in twin guides, cutting wheels have a rear drive, lighter tools
  // use a thin insulated shaft with the batteries over the pivot.
  const id = C.mod.id;
  const impact = v === 'hammer', powered = v === 'blade' || v === 'prod';
  const cutter = v === 'saw' || v === 'chainsaw', heavy = C.tier >= 4;
  const seat = r * (impact ? 0.51 : cutter ? 0.413 : powered ? 0.318 : 0.375);
  const x0 = -r * 0.15, y = y0 + r * 0.5;
  b.lathe(kit.trim, [[0, 0], [seat, 0], [seat, r * 0.14], [seat * 0.73, r * 0.28], [0, r * 0.28]], [x0, y0, 0], 'y', 14);
  ring(b, kit.metal, x0, y0 + r * 0.135, 0, seat * 0.87, seat * 1.018, r * 0.056, 14, 'y');
  b.cylb(kit.metal, r * 0.255, seat * 1.4, r * 0.05, [x0, y, -seat * 0.7], 'z', 12);
  C.t.pitch.position.set(x0, y, 0);
  C.t.pitch.rotation.z = -0.06;
  const reach: Record<string, number> = {
    buzzsaw: 1.19, grinder: 1.47, chainsaw: 1.08, claw: 1.38, hammer: 1.46,
    titanfist: 1.24, drill: 1.14, plasmablade: 1.22, shockprod: 1.51,
  };
  const A = r * (reach[id] ?? 1.25);
  const section = (x: number, h: number, w: number, offset = 0, lift = 0) =>
    rbox(A * x, r * lift, r * offset, h * r, w * r, 12, 2.67);
  for (const s of [-1, 1]) {
    const z = seat * s;
    b.strut(kit.hull2, [x0 - seat * 0.49, y0 + r * 0.09, z * 0.54], [x0, y, z * 0.74], seat * 0.49, seat * 0.365, 8);
    b.cyl(kit.panel, seat * 0.49, seat * 0.42, seat * 0.232, [x0, y, z * 0.704], s > 0 ? 'z' : '-z', 12);
    b.cyl(kit.trim, seat * 0.282, seat * 0.226, seat * 0.116, [x0, y, z * 0.932], s > 0 ? 'z' : '-z', 8);
  }
  if (impact || v === 'claw') {
    const spread = v === 'claw' ? 0.335 : heavy ? 0.366 : 0.247;
    const neck = v === 'claw' ? 0.21 : 0.15;
    for (const s of [-1, 1]) {
      const z = s * spread;
      sloft(p, kit.hull, [
        section(-0.09, 0.16, 0.123, z * 0.44), section(0.17, 0.236, 0.136, z * 0.72),
        section(0.34, 0.214, 0.112, z), section(0.52, 0.109, 0.098, z),
      ]);
      p.strut(kit.steel, [A * 0.41, 0, z * r], [A * 0.88, 0, s * neck * r], r * 0.088, r * 0.065, 10);
      p.strut(kit.hull2, [A * 0.64, 0, z * r * 0.83], [A, 0, s * neck * r * 0.79], r * 0.089, r * 0.127, 10);
    }
    if (impact) {
      drum(p, kit.trim, -r * 0.45, 0, 0, r * 0.156, A * 0.75, 12);
      drum(p, kit.steel, A * 0.36, 0, 0, r * 0.086, A * 0.615, 12);
    }
  } else if (cutter) {
    const motor = heavy ? 0.354 : v === 'chainsaw' ? 0.224 : 0.168;
    const side = v === 'chainsaw' ? 0.198 : 0;
    sloft(p, kit.hull2, [section(-0.44, motor * 0.66, motor * 0.77, side), section(-0.31, motor, motor, side),
      section(0.24, motor, motor, side), section(0.75, 0.123, 0.144), section(0.95, 0.102, 0.17)]);
    for (const s of [-1, 1]) {
      jacket(p, kit.panel, -A * 0.31, A * 0.42, 0, r * (side + s * motor * 0.89), r * motor * 1.4, r * motor * 0.62, 0.54);
      p.strut(kit.metal, [A * 0.22, 0, r * (side + s * motor)], [A * 0.97, 0, r * s * 0.146], r * 0.058, r * 0.04, 8);
    }
    if (v === 'chainsaw') capsule(p, kit.hull, 0, 0, -r * 0.216, r * 0.157, r * 0.91, 'x', 12);
    if (heavy) ring(p, kit.metal, -A * 0.295, 0, 0, r * 0.324, r * 0.376, r * 0.103, 14);
  } else if (powered) {
    drum(p, kit.trim, -A * 0.22, 0, 0, r * 0.128, A * 1.218, 12);
    for (const s of [-1, 1]) {
      const len = v === 'blade' ? 0.79 : 0.415;
      capsule(p, kit.hull, A * 0.123, 0, s * r * 0.17, r * 0.131, A * len, 'x', 12);
      cable(p, kit.metal, [A * 0.286, 0, s * r * 0.176], [A * 0.94, 0, s * r * 0.107], r * 0.033, [0, -r * 0.055, s * r * 0.061], 6);
    }
    ring(p, kit.fitting, A * 0.635, 0, 0, r * 0.117, r * 0.161, r * 0.084, 12);
  } else {
    // The auger uses a tapered gearcase widening towards its drive collar.
    sloft(p, kit.hull, [section(-0.29, 0.112, 0.17), section(0.14, 0.22, 0.243),
      section(0.79, 0.339, 0.327), section(0.94, 0.29, 0.31)]);
    for (const f of [0.52, 0.73, 0.88]) ring(p, kit.metal, A * f, 0, 0, r * 0.253, r * (0.22 + f * 0.19), r * 0.079, 12);
  }
  drum(rc, kit.steel, A * 0.827, 0, 0, r * 0.136, A * 0.28, 10);
  ring(rc, kit.trim, A * 0.97, 0, 0, r * 0.119, r * (powered ? 0.162 : 0.232), r * 0.125, 12);
  C.acc = true;
  switch (v) {
    case 'saw': return saw(C, A);
    case 'chainsaw': return chainsaw(C, A);
    case 'claw': return claw(C, A);
    case 'hammer': return C.tier >= 5 ? fist(C, A) : hammer(C, A);
    case 'drill': return drill(C, A);
    case 'blade': return blade(C, A);
    default: return prod(C, A);
  }

}

function saw(C: WCtx, A: number) {
  const { rc, sp, kit, r } = C;
  const big = C.tier >= 4;
  const R = r * (big ? 0.82 : 0.7), t = r * (big ? 0.12 : 0.05);
  cbox(rc, kit.trim, A, 0, 0, r * 0.3, r * 0.3, r * 0.34);
  // Forked guards carry the axle clear of the carbide rim.
  const axle = A + R * 0.75;
  for (const s of [-1, 1]) {
    const z = s * (t * 1.53 + r * 0.046);
    jacket(rc, kit.hull, A - R * 0.24, axle + R * 0.14, 0, z, R * 0.44, r * 0.12, 0.77);
    rc.strut(kit.trim, [A, 0, z], [A + R * 0.048, R * 0.958, z], r * 0.084, r * 0.046, 7);
  }
  drum(rc, kit.steel, axle, 0, -t * 1.57 - r * 0.124, R * 0.137, t * 3.14 + r * 0.248, 10, 'z');
  // Concentric deflector follows the blade, tapering off ahead of the
  // axle. Both sides stand clear of the rotating tips at every angle.
  const guard: V3[][] = [];
  for (let i = 0; i <= 10; i++) {
    const f = i / 10, a = 2.96 - (big ? 1.91 : 1.58) * f;
    const w = (t * 1.76 + r * 0.114) * (1 - 0.21 * f);
    const outer = 1.215 + 0.072 * Math.sin(f * Math.PI);
    guard.push([[1.154, -1], [1.154, 1], [outer, 0.76], [outer, -0.76]]
      .map(([d, side]) => [axle + R * d * Math.cos(a), R * d * Math.sin(a), side * w]));
  }
  rc.loft(kit.panel, guard);
  C.spin('z', [A + R * 0.75, 0, 0]);
  // Open web with a bolted drive boss. The blade, offset cutters and web
  // share the spin frame. The cheek guards and thrust bearings stay fixed.
  const web = big ? 0.72 : 0.62;
  drum(sp, kit.metal, -1.29 * t, 0, 0, R * 0.27, 2.58 * t, 16);
  ring(sp, kit.hull2, 0, 0, 0, R * web, R * 0.99, t * 1.4, 24);
  ring(sp, kit.metal, 0, 0, 0, R * 0.93, R, t * 1.68, 24);
  const blades = big ? 6 : 5;
  for (let i = 0; i < blades; i++) {
    const a = i * Math.PI * 2 / blades;
    sp.loft(kit.steel, [[0.18, 0, 0.5], [0.42, 0.19, 0.26], [web + 0.1, 0.45, 0.156]].map(([rad, rake, half]) =>
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, f]): V3 =>
        [t * x * 0.64, R * rad * Math.sin(a + rake + half * f), R * rad * Math.cos(a + rake + half * f)])));
  }
  for (const s of [-1, 1]) {
    const z = s * (t * 1.57 + r * 0.11);
    ring(rc, kit.joint, axle, 0, z, R * 0.1, R * 0.21, r * 0.067, 16, 'z');
    if (geoDetail() >= 1) for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4;
      rc.cyl(kit.steel, r * 0.017, r * 0.017, r * 0.031,
        [axle + R * Math.sin(a) * 0.157, R * Math.cos(a) * 0.157, z + s * r * 0.039], 'z', 6);
    }
  }
  const n = big ? 12 : 18;
  for (let i = 0; i < n; i++) {
    const a = i * Math.PI * 2 / n;
    // Leading carbide insert and a relieved trailing flank.
    sp.loft(kit.steel, [[0.92, -0.02, 0.42], [1.04, 0.05, 0.34], [1.119, 0.119, 0.137]].map(([rad, rake, factor]) =>
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, f]): V3 => {
        const u = a + rake + f * factor * Math.PI * 2 / n;
        return [t * x * 1.05, R * rad * Math.sin(u), R * rad * Math.cos(u)];
      })));
  }
}

function chainsaw(C: WCtx, A: number) {
  const { rc, kit, r } = C;
  const L = r * 1.5, h = r * 0.34;
  const start = A + r * 0.2, end = start + L;
  // A hollow bar between two stamped guide cheeks, with a return sprocket
  // at the nose and an oil gallery just behind the drive.
  drum(rc, kit.hull, A, 0, -r * 0.238, h * 0.721, r * 0.476, 16, 'z');
  drum(rc, kit.joint, A, 0, -r * 0.257, h * 0.46, r * 0.514, 16, 'z');
  drum(rc, kit.hull2, end, 0, -r * 0.069, h * 0.54, r * 0.138, 16, 'z');
  drum(rc, kit.joint, end, 0, -r * 0.082, h * 0.276, r * 0.164, 16, 'z');
  for (const s of [-1, 1]) {
    jacket(rc, kit.hull2, A, end, s * h * 0.312, 0, h * 0.341, r * 0.098, 0.9);
    jacket(rc, kit.metal, A + r * 0.1, end, s * h * 0.476, 0, h * 0.144, r * 0.132);
    cable(rc, kit.rubber, [A, 0, s * r * 0.188], [start + r * 0.252, s * h * 0.314, 0],
      r * 0.024, [r * 0.09, s * 0.097 * r, s * 0.049 * r], 6);
    for (let i = 0; i < 9; i++) {
      const x = start + (i + 0.5) * L / 9;
      cbox(rc, kit.steel, x, s * h * 0.606, 0, r * 0.091, r * 0.086, r * 0.119,
        r * 0.012, [0, 0, 0.47]);
      if (geoDetail() >= 1) ring(rc, kit.trim, x, s * h * 0.512, 0, 0, r * 0.024, r * 0.154, 8, 'z');
    }
  }
  for (let i = -1; i <= 1; i++) {
    const a = i * 0.81;
    bx(rc, kit.steel, end + h * 0.569 * Math.cos(a), h * 0.569 * Math.sin(a), 0, r * 0.091, r * 0.093, r * 0.112, [0, 0, a + 0.4]);
  }
}

function claw(C: WCtx, A: number) {
  const { rc, kit, r } = C;
  cbox(rc, kit.trim, A + r * 0.05, 0, 0, r * 0.4, r * 0.42, r * 0.46, r * 0.06);
  // three fingers: two up-forward, one opposing below (each two chunky segments, curling inward)
  const fingers: [number, number][] = [[0.18, -0.2], [0.18, 0.2], [-0.2, 0]];
  for (const [fy, fz] of fingers) {
    const up = fy > 0 ? 1 : -1;
    const x0 = A + r * 0.25, y0 = fy * r, z = fz * r;
    for (const [x, y] of [[x0, y0], [x0 + r * 0.49, y0 + up * r * 0.225]]) {
      drum(rc, kit.hull, x, y, z - r * 0.109, r * 0.117, r * 0.218, 10, 'z');
      drum(rc, kit.trim, x, y, z - r * 0.126, r * 0.068, r * 0.252, 8, 'z');
    }
    rc.strut(kit.steel, [x0 + r * 0.74, y0 + up * r * 0.052, z], [x0 + r * 0.81, y0 - up * r * 0.132, z], r * 0.089, r * 0.012, 6);
    sloft(rc, kit.hull2, [[0.0, 0, 0.087], [0.14, 0.06, 0.108], [0.37, 0.184, 0.072], [0.5, 0.225, 0.089]]
      .map(([dx, dy, h]) => rbox(x0 + r * dx, y0 + up * r * dy, z, r * h, r * 0.09, 12, 2.45)));
    rc.strut(kit.joint, [x0, y0 - up * r * 0.068, z], [x0 + r * 0.658, y0 + up * r * 0.062, z], r * 0.037, r * 0.024, 8);
    cable(rc, kit.rubber, [x0, y0, z], [x0 + r * 0.48, y0 + up * r * 0.286, z],
      r * 0.022, [0, up * r * 0.153, 0], 6);
    cbox(rc, kit.metal, x0 + r * 0.62, y0 + up * r * 0.12, z, r * 0.42, r * 0.12, r * 0.13, r * 0.03, [0, 0, -up * 0.55]);
  }
}

function hammer(C: WCtx, A: number) {
  const { rc, action, kit, r } = C;
  C.travel = [r * 0.172, 0, 0];
  // Drop-forged impact bell with a flared striking face, short central
  // pile and two exposed return pistons. The neck is narrower than the die.
  const bell = (x: number, ry: number, rz: number) =>
    rbox(A + r * x, 0, 0, r * ry, r * rz, 14, 2.42);
  sloft(rc, kit.hull2, [bell(-0.112, 0.206, 0.207), bell(0.064, 0.345, 0.337),
    bell(0.179, 0.38, 0.401), bell(0.356, 0.262, 0.248), bell(0.556, 0.221, 0.23)]);
  drum(action, kit.steel, A + r * 0.138, 0, 0, r * 0.222, r * 0.537, 12);
  sloft(action, kit.metal, [bell(0.494, 0.252, 0.242), bell(0.653, 0.452, 0.409),
    bell(0.759, 0.471, 0.438), bell(0.836, 0.414, 0.384)]);
  sloft(action, kit.steel, [bell(0.814, 0.378, 0.349), bell(0.864, 0.362, 0.337)]);
  for (const s of [-1, 1]) {
    const z = s * r * 0.334;
    drum(rc, kit.trim, A + r * 0.123, 0, z, r * 0.094, r * 0.356, 10);
    drum(action, kit.fitting, A + r * 0.096, 0, z, r * 0.058, r * 0.609, 10);
    ring(rc, kit.joint, A + r * 0.477, 0, z, r * 0.06, r * 0.102, r * 0.05, 14);
    cable(rc, kit.rubber, [A - r * 0.28, 0, z * 0.53], [A + r * 0.26, 0, z],
      r * 0.029, [0, r * 0.191, s * r * 0.109], 6);
    for (const j of [-1, 1]) action.cyl(kit.trim, r * 0.103, r * 0.056, r * 0.086, [A + r * 0.85, j * r * 0.179, s * r * 0.145], 'x', 6);
  }
}

function fist(C: WCtx, A: number) {
  const { rc, kit, r } = C;
  sloft(rc, kit.panel, [[-0.04, 0.177], [0.28, 0.318], [0.51, 0.334], [0.721, 0.243]]
    .map(([x, h]) => rbox(A + r * x, 0, 0, r * h, r * h * 0.91, 16, 2.8)));
  ring(rc, kit.trim, A + r * 0.046, 0, 0, r * 0.19, r * 0.277, r * 0.094, 16);
  // Each knuckle curls back into a common palm. Individual tendons
  // run over the back of the hand and terminate behind the impact pads.
  for (let i = 0; i < 4; i++) {
    const y = r * (0.22 - i * 0.145), x = A + r * (0.724 - 0.024 * (i - 1) ** 2);
    drum(rc, kit.trim, x - r * 0.04, y - r * 0.086, r * 0.229, r * 0.106, r * 0.172, 12, 'y');
    drum(rc, kit.joint, x - r * 0.04, y - r * 0.094, r * 0.229, r * 0.057, r * 0.188, 10, 'y');
    sloft(rc, kit.metal, [[-0.116, 0.19, 0.138], [0.019, 0.02, 0.312], [0.103, 0, 0.27], [0.165, 0.014, 0.172]]
      .map(([f, z, h]) => rbox(x + f * r, y, z * r, r * 0.068, r * h, 12, 3.2)));
    cable(rc, kit.trim, [A, 0.46 * y, r * 0.199], [x, y, r * 0.263],
      r * 0.042, [0, 0, r * 0.14], 8);
  }
  rc.strut(kit.hull, [A + r * 0.193, r * 0.17, -r * 0.16],
    [A + r * 0.497, r * 0.146, -r * 0.372], r * 0.146, r * 0.101, 12);
  drum(rc, kit.joint, A + r * 0.497, r * 0.146, -r * 0.476, r * 0.092, r * 0.198, 12, 'z');
  rc.strut(kit.hull2, [A + r * 0.497, r * 0.146, -r * 0.372],
    [A + r * 0.698, -r * 0.094, -r * 0.302], r * 0.096, r * 0.068, 10);
}

function drill(C: WCtx, A: number) {
  const { rc, sp, kit, r } = C;
  const R = r * 0.42, L = r * 1.4;
  rc.lathe(kit.panel, [[0, 0], [R * 0.9, 0], [R * 1.1, r * 0.15], [R * 1.1, r * 0.235],
    [R, r * 0.28], [0, r * 0.28]], [A - r * 0.1, 0, 0], 'x', 20);
  ring(rc, kit.joint, A + r * 0.177, 0, 0, R * 0.76, R * 1.014, r * 0.046, 20);
  drum(rc, kit.steel, A + r * 0.146, 0, 0, R * 0.737, r * 0.07, 16);
  if (geoDetail() >= 1) for (let i = 0; i < 10; i++) {
    const a = i * Math.PI * 0.2;
    drum(rc, kit.steel, A + r * 0.194, R * Math.cos(a) * 0.942, R * Math.sin(a) * 0.942,
      r * 0.024, r * 0.023, 6);
  }
  C.spin('x', [A + r * 0.2, 0, 0]);
  // Two continuous helical flutes follow the shrinking radius of the bit.
  sp.lathe(kit.trim, [[0, 0], [R * 0.91, 0], [R * 0.78, L * 0.21], [0, L]], [0, 0, 0], 'x', 14);
  for (const phase of [0, Math.PI]) {
    const sections: [number, number, number][][] = [];
    const steps = geoDetail() >= 1 ? 48 : 24;
    for (let i = 0; i <= steps; i++) {
      const f = i / (steps + 1), a = phase + f * 11.3, rad = R * (1 - f);
      sections.push([[0.68, -0.23], [1.16, -0.12], [1.18, 0.13], [0.68, 0.32]].map(([q, angle]) =>
        [L * f, rad * q * Math.cos(a + angle), rad * q * Math.sin(a + angle)]));
    }
    sp.loft(kit.steel, sections);
  }
}

function blade(C: WCtx, A: number) {
  const { rc, kit, r } = C;
  const L = r * 1.5;
  // Recessed edge emitters sandwich a tapered spine. Leave a gap
  // along the lower cutting edge so its light reads in silhouette.
  for (const side of [-1, 1]) {
    sloft(rc, kit.hull, [[-0.216, 0.044, 0.119, 0.139], [0.086, 0.031, 0.19, 0.173],
      [0.241, 0.033, 0.163, 0.28], [0.53, 0.082, 0.102, 0.083]]
      .map(([x, y, z, h]) => rbox(A + x * r, y * r, side * z * r, h * r, r * 0.061, 12, 2.52)));
    drum(rc, kit.joint, A + r * 0.219, r * 0.038, side * r * 0.217 - r * 0.043,
      r * 0.109, r * 0.086, 12, 'z');
    rc.strut(kit.fitting, [A - r * 0.114, r * 0.143, side * r * 0.091],
      [A + r * 0.482, r * 0.143, side * r * 0.091], r * 0.045, r * 0.019, 8);
  }
  sloft(rc, kit.metal, [[0, 0.01, 0.146, 0.159], [0.21, 0.04, 0.166, 0.139],
    [0.76, 0.095, 0.096, 0.06], [1.048, 0.057, 0.024, 0.011]]
    .map(([f, y, h, w]) => rbox(A + L * f, r * y, 0, r * h, r * w, 12, 2.1)));
  rc.slab(kit.plasma, [[0, -r * 0.12], [L * 0.85, -r * 0.12], [L, r * 0.05], [L * 0.8, r * 0.14], [0, r * 0.12]], r * 0.06, r * 0.015, A + r * 0.25, -r * 0.03, 0, [Math.PI / 2, 0, 0]);
}

function prod(C: WCtx, A: number) {
  const { rc, kit, r } = C;
  const L = r * 0.8;
  jacket(rc, kit.hull, A, A + L * 0.49, 0, 0, r * 0.36, r * 0.35, 0.62);
  for (const f of [0.59, 0.72, 0.85]) ring(rc, kit.panel, A + L * f, 0, 0, r * 0.068, r * 0.154, r * 0.061, 10);
  rc.cyl(kit.metal, r * 0.09, r * 0.07, L, [A, 0, 0], 'x', 6);
  band(rc, kit.fitting, A + L * 0.5, 0, 0, r * 0.121, r * 0.07, 12);
  for (const s of [-1, 1]) {
    sloft(rc, kit.trim, [[0.72, 0.038, 0.063], [0.98, 0.103, 0.074], [1.109, 0.158, 0.065],
      [1.26, 0.158, 0.053]].map(([f, z, h]) => rbox(A + L * f, 0, s * z * r, h * r, h * r, 12, 2.3)));
    const z = s * r * 0.158;
    drum(rc, kit.fitting, A + L * 1.183, 0, z, r * 0.071, r * 0.104, 12);
    drum(rc, kit.rail, A + L * 1.312, 0, z, r * 0.046, r * 0.099, 12);
    rc.cyl(kit.steel, r * 0.066, r * 0.015, r * 0.159, [A + L * 1.411, 0, z], 'x', 12);
  }
}

/** Spike ram: a sloped wedge plough with three spikes, braced to a low deck block (no arm). */
function ram(C: WCtx) {
  const { b, kit, r, y0 } = C;
  cbox(b, kit.trim, -r * 0.2, y0 + r * 0.15, 0, r * 0.6, r * 0.3, r * 0.7);
  for (const s of [-1, 1]) b.strut(kit.steel, [-r * 0.2, y0 + r * 0.3, s * r * 0.25], [r * 0.45, y0 + r * 0.35, s * r * 0.4], r * 0.06, r * 0.06, 5);
  // A rolled V plough with a thick leading lip and receding wings.
  const profiles = [-0.81, -0.712, -0.46, 0, 0.46, 0.712, 0.81];
  const face = (z: number) => 0.648 - Math.abs(z) ** 1.5 * 0.367;
  b.loft(kit.panel, profiles.map(z => [[-0.216, 0.648], [-0.116, 0.712], [-0.032, 0.643],
    [-0.048, 0.523], [0.038, 0.273], [0.213, 0.047], [0.036, 0.051], [-0.172, 0.269]]
    .map(([x, y]): V3 => [r * (x + face(z)), y0 + r * y * (1 - 0.192 * z * z), r * z])));
  b.loft(kit.metal, profiles.map(z => [[0.042, 0.172], [0.12, 0.191], [0.253, 0.03], [0.113, 0.019]]
    .map(([x, y]): V3 => [r * (x + face(z)), y0 + r * y, r * z])));
  for (const s of [-1, 1]) {
    jacket(b, kit.hull2, -r * 0.51, r * 0.34, y0 + r * 0.24, s * r * 0.33, r * 0.34, r * 0.26);
    b.strut(kit.hull, [r * 0.34, y0 + r * 0.24, s * r * 0.33], [r * 0.394, y0 + r * 0.563, s * r * 0.61], r * 0.14, r * 0.092, 8);
  }
  for (const z of [-0.5, 0, 0.5]) {
    const x = face(z) * r, y = y0 + r * 0.32;
    drum(b, kit.trim, x - r * 0.176, y, z * r, r * 0.161, r * 0.275, 12);
    ring(b, kit.joint, x + r * 0.084, y, z * r, r * 0.106, r * 0.168, r * 0.067, 12);
    b.lathe(kit.steel, [[0, 0], [r * 0.139, 0], [r * 0.11, r * 0.163], [0, r * (z === 0 ? 0.682 : 0.459)]],
      [x + r * 0.085, y, z * r], 'x', 8);
  }
  C.acc = true;
}
