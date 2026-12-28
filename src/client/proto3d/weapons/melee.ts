// Melee arms: an armoured shoulder drum on the deck and a chunky hydraulic arm that reaches FORWARD past the hull, with a
// big readable tool head: buzzsaw / grinder wheel (spinning), chainsaw bar, three-finger claw, siege hammer, titan fist,
// spinning drill cone, plasma blade, shock prod, spiked ram.

import type { V3 } from '../geo.ts';
import { band, ball, bx, cbox, hazardRings, cable, drum, ring, jacket, capsule, rbox, sloft, type WCtx } from './wkit.ts';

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
  sp.lathe(kit.metal, [[0, -t], [R * 0.86, -t], [R, 0], [R * 0.86, t], [0, t]], [0, 0, 0], 'x', 14);
  sp.lathe(kit.hazard, [[0, -t * 1.6], [R * 0.3, -t * 1.6], [R * 0.3, t * 1.6], [0, t * 1.6]], [0, 0, 0], 'x', 8);
  if (big) for (const s of [-1, 1]) {
    ring(sp, kit.trim, s * t * 0.95, 0, 0, R * 0.56, R * 0.82, t * 0.46, 16);
    for (let j = 0; j < 6; j++) {
      const a = j * Math.PI / 3;
      sp.strut(kit.steel, [s * t, R * Math.sin(a) * 0.21, R * Math.cos(a) * 0.21],
        [s * t, R * Math.sin(a + 0.27) * 0.77, R * Math.cos(a + 0.27) * 0.77], R * 0.071, R * 0.046, 5);
    }
  }
  const n = big ? 12 : 18;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; bx(sp, kit.steel, 0, Math.sin(a) * R, Math.cos(a) * R, t * 2.4, R * (big ? 0.28 : 0.138), R * 0.15, [0.37 - a, 0, 0]); }
}

function chainsaw(C: WCtx, A: number) {
  const { rc, kit, r } = C;
  const L = r * 1.5, h = r * 0.34;
  cbox(rc, kit.panel, A, 0, 0, r * 0.45, r * 0.45, r * 0.4, r * 0.06);
  drum(rc, kit.hull, A, 0, -r * 0.26, h * 0.6, r * 0.52, 12, 'z');
  drum(rc, kit.trim, A + r * 0.2 + L, 0, -r * 0.064, h * 0.38, r * 0.128, 12, 'z');
  for (const s of [-1, 1]) {
    jacket(rc, kit.hull2, A + r * 0.11, A + L, 0, s * r * 0.049, h * 0.59, r * 0.041, 0.5);
    jacket(rc, kit.trim, A + r * 0.19, A + L + r * 0.22, s * h * 0.5, 0, h * 0.164, r * 0.122);
  }
  bx(rc, kit.metal, A + r * 0.2 + L / 2, 0, 0, L, h * 1.12, r * 0.06);
  cbox(rc, kit.steel, A + r * 0.2 + L / 2, 0, 0, L * 0.98, h, r * 0.1, r * 0.02, undefined, 1);
  rc.lathe(kit.metal, [[0, -r * 0.03], [h * 0.56, -r * 0.03], [h * 0.56, r * 0.03], [0, r * 0.03]], [A + r * 0.2 + L, 0, 0], 'z', 8);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) bx(rc, kit.metal, A + r * 0.3 + (i + 0.5) * (L / 6), s * h * 0.6, 0, r * 0.06, r * 0.08, r * 0.07, [0, 0, s * 0.5]);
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
    cbox(rc, kit.steel, x0 + r * 0.25, y0 + up * r * 0.12, z, r * 0.55, r * 0.14, r * 0.15, r * 0.03, [0, 0, up * 0.45]);
    cbox(rc, kit.metal, x0 + r * 0.62, y0 + up * r * 0.12, z, r * 0.42, r * 0.12, r * 0.13, r * 0.03, [0, 0, -up * 0.55]);
  }
}

function hammer(C: WCtx, A: number) {
  const { rc, kit, r } = C;
  // Drop-forged impact bell with a flared striking face, short central
  // pile and two exposed return pistons. The neck is narrower than the die.
  const bell = (x: number, ry: number, rz: number) =>
    rbox(A + r * x, 0, 0, r * ry, r * rz, 14, 2.42);
  sloft(rc, kit.hull2, [bell(-0.112, 0.206, 0.207), bell(0.064, 0.345, 0.337),
    bell(0.179, 0.38, 0.401), bell(0.356, 0.262, 0.248), bell(0.556, 0.221, 0.23)]);
  drum(rc, kit.steel, A + r * 0.311, 0, 0, r * 0.231, r * 0.364, 12);
  sloft(rc, kit.metal, [bell(0.494, 0.252, 0.242), bell(0.653, 0.452, 0.409),
    bell(0.759, 0.471, 0.438), bell(0.836, 0.414, 0.384)]);
  sloft(rc, kit.steel, [bell(0.814, 0.378, 0.349), bell(0.864, 0.362, 0.337)]);
  for (const s of [-1, 1]) {
    const z = s * r * 0.334;
    drum(rc, kit.trim, A + r * 0.123, 0, z, r * 0.094, r * 0.356, 10);
    drum(rc, kit.fitting, A + r * 0.368, 0, z, r * 0.058, r * 0.337, 10);
    for (const j of [-1, 1]) rc.cyl(kit.trim, r * 0.103, r * 0.056, r * 0.086, [A + r * 0.85, j * r * 0.179, s * r * 0.145], 'x', 6);
  }
}

function fist(C: WCtx, A: number) {
  const { rc, kit, r } = C;
  cbox(rc, kit.trim, A, 0, 0, r * 0.3, r * 0.4, r * 0.4);
  hazardRings(rc, kit, A - r * 0.05, 0, 0, r * 0.24, r * 0.15, 1, 8);
  cbox(rc, kit.panel, A + r * 0.38, 0, 0, r * 0.55, r * 0.6, r * 0.62, r * 0.1);
  for (let i = 0; i < 4; i++) {
    const y = r * (0.22 - i * 0.145), x = A + r * (i === 3 ? 0.61 : 0.68);
    drum(rc, kit.trim, x, y, -r * 0.317, r * 0.089, r * 0.634, 10, 'z');
    jacket(rc, kit.metal, x, x + r * 0.186, y, 0, r * 0.141, r * 0.56);
    jacket(rc, kit.hull, x - r * 0.37, x, y, r * 0.32, r * 0.132, r * 0.14, 0.86);
  }
  cbox(rc, kit.metal, A + r * 0.45, -r * 0.05, -r * 0.36, r * 0.4, r * 0.18, r * 0.14, r * 0.04, [0, 0.4, 0]);
}

function drill(C: WCtx, A: number) {
  const { rc, sp, kit, r } = C;
  const R = r * 0.42, L = r * 1.4;
  rc.lathe(kit.panel, [[0, 0], [R * 0.9, 0], [R * 1.1, r * 0.15], [R * 1.1, r * 0.3], [0, r * 0.3]], [A - r * 0.1, 0, 0], 'x', 10);
  C.spin('x', [A + r * 0.2, 0, 0]);
  // Two continuous helical flutes follow the shrinking radius of the bit.
  sp.lathe(kit.trim, [[0, 0], [R * 0.91, 0], [R * 0.78, L * 0.21], [0, L]], [0, 0, 0], 'x', 14);
  for (const phase of [0, Math.PI]) {
    const sections: [number, number, number][][] = [];
    for (let i = 0; i <= 24; i++) {
      const f = i / 25, a = phase + f * 11.3, rad = R * (1 - f);
      sections.push([[0.68, -0.23], [1.16, -0.12], [1.18, 0.13], [0.68, 0.32]].map(([q, angle]) =>
        [L * f, rad * q * Math.cos(a + angle), rad * q * Math.sin(a + angle)]));
    }
    sp.loft(kit.steel, sections);
  }
}

function blade(C: WCtx, A: number) {
  const { rc, kit, r } = C;
  const L = r * 1.5;
  cbox(rc, kit.trim, A, 0, 0, r * 0.32, r * 0.34, r * 0.34);
  cbox(rc, kit.panel, A + r * 0.2, 0, 0, r * 0.1, r * 0.6, r * 0.22, r * 0.03);
  jacket(rc, kit.hull, A - r * 0.24, A + r * 0.32, r * 0.044, 0, r * 0.38, r * 0.4, 0.48);
  jacket(rc, kit.steel, A + r * 0.15, A + L * 0.81, r * 0.086, 0, r * 0.21, r * 0.154, 0.41);
  rc.slab(kit.plasma, [[0, -r * 0.12], [L * 0.85, -r * 0.12], [L, r * 0.05], [L * 0.8, r * 0.14], [0, r * 0.12]], r * 0.06, r * 0.015, A + r * 0.25, -r * 0.03, 0, [Math.PI / 2, 0, 0]);
}

function prod(C: WCtx, A: number) {
  const { rc, kit, r } = C;
  const L = r * 0.8;
  jacket(rc, kit.hull, A, A + L * 0.49, 0, 0, r * 0.36, r * 0.35, 0.62);
  for (const f of [0.59, 0.72, 0.85]) ring(rc, kit.panel, A + L * f, 0, 0, r * 0.068, r * 0.154, r * 0.061, 10);
  rc.cyl(kit.metal, r * 0.09, r * 0.07, L, [A, 0, 0], 'x', 6);
  for (const f of [0.25, 0.55]) band(rc, kit.hazard, A + L * f, 0, 0, r * 0.12, r * 0.07, 6);
  for (const s of [-1, 1]) {
    rc.strut(kit.steel, [A + L, 0, 0], [A + L + r * 0.35, 0, s * r * 0.18], r * 0.04, r * 0.035, 4);
    ball(rc, kit.rail, A + L + r * 0.38, 0, s * r * 0.18, r * 0.08, 1, 6);
  }
}

/** Spike ram: a sloped wedge plough with three spikes, braced to a low deck block (no arm). */
function ram(C: WCtx) {
  const { b, kit, r, y0 } = C;
  cbox(b, kit.trim, -r * 0.2, y0 + r * 0.15, 0, r * 0.6, r * 0.3, r * 0.7);
  for (const s of [-1, 1]) b.strut(kit.steel, [-r * 0.2, y0 + r * 0.3, s * r * 0.25], [r * 0.45, y0 + r * 0.35, s * r * 0.4], r * 0.06, r * 0.06, 5);
  cbox(b, kit.panel, r * 0.55, y0 + r * 0.35, 0, r * 0.18, r * 0.7, r * 1.5, r * 0.05, [0, 0, -0.35]);
  for (const s of [-1, 1]) {
    jacket(b, kit.hull2, -r * 0.51, r * 0.34, y0 + r * 0.24, s * r * 0.33, r * 0.34, r * 0.26);
    b.strut(kit.hull, [r * 0.34, y0 + r * 0.24, s * r * 0.33], [r * 0.63, y0 + r * 0.6, s * r * 0.61], r * 0.14, r * 0.092, 8);
  }
  for (const z of [-r * 0.5, 0, r * 0.5]) drum(b, kit.trim, r * 0.49, y0 + r * 0.32, z, r * 0.179, r * 0.218, 10);
  for (const z of [-r * 0.5, 0, r * 0.5]) b.lathe(kit.steel, [[0, 0], [r * 0.14, 0], [0, r * 0.55]], [r * 0.62, y0 + r * 0.32, z], 'x', 6);
  cbox(b, kit.hull2, r * 0.638, y0 + r * 0.635, 0, r * 0.244, r * 0.138, r * 1.571, r * 0.044, [0, 0, -0.35]);
  C.acc = true;
}
