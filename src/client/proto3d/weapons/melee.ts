// Melee arms: an armoured shoulder drum on the deck and a chunky hydraulic arm that reaches FORWARD past the hull, with a
// big readable tool head: buzzsaw / grinder wheel (spinning), chainsaw bar, three-finger claw, siege hammer, titan fist,
// spinning drill cone, plasma blade, shock prod, spiked ram.

import { accent, band, ball, bx, cbox, hazardRings, cable, drum, ring, jacket, type WCtx } from './wkit.ts';

export function buildMelee(C: WCtx): void {
  const { b, p, rc, kit, r, y0 } = C;
  const v = C.mod.visual;
  C.t.shot = 'none';
  C.t.rate = 99;
  if (v === 'ram') return ram(C);
  // shoulder: armoured drum + pivot
  b.lathe(kit.panel, [[0, 0], [r * 0.62, 0], [r * 0.62, r * 0.2], [r * 0.48, r * 0.34], [0, r * 0.34]], [-r * 0.15, y0, 0], 'y', 10);
  b.cylb(kit.trim, r * 0.3, r * 0.5, r * 0.05, [-r * 0.15, y0 + r * 0.5, -r * 0.25], 'z', 10);
  C.t.pitch.position.set(-r * 0.15, y0 + r * 0.5, 0);
  C.t.pitch.rotation.z = -0.06;
  const reach: Record<string, number> = {
    buzzsaw: 1.19, grinder: 1.47, chainsaw: 1.08, claw: 1.38, hammer: 1.46,
    titanfist: 1.24, drill: 1.14, plasmablade: 1.22, shockprod: 1.51,
  };
  const A = r * (reach[C.mod.id] ?? 1.25);
  // arm: thick upper beam + piston underneath
  // Pin-jointed shoulder, telescoping ram and a wrist bearing. The rigid
  // forearm pitches around the shoulder. The tool slides inside its cuff.
  jacket(p, kit.trim, -A * 0.12, A * 0.95, 0, 0, r * 0.32, r * 0.39);
  jacket(p, kit.panel, -A * 0.08, A * 0.58, 0, 0, r * 0.456, r * 0.47, 0.71);
  jacket(p, kit.hull2, A * 0.62, A * 0.91, 0, 0, r * 0.356, r * 0.42);
  drum(rc, kit.steel, A * 0.78, 0, 0, r * 0.145, A * 0.36, 10);
  ring(rc, kit.trim, A * 0.97, 0, 0, r * 0.125, r * 0.223, r * 0.126, 12);
  for (const s of [-1, 1]) {
    const z = r * s;
    b.cyl(kit.hull, r * 0.23, r * 0.194, r * 0.13, [-r * 0.15, y0 + r * 0.5, z * 0.22], s > 0 ? 'z' : '-z', 12);
    b.cyl(kit.metal, r * 0.113, r * 0.091, r * 0.049, [-r * 0.15, y0 + r * 0.5, z * 0.35], s > 0 ? 'z' : '-z', 8);
    cable(p, kit.rubber, [A * 0.21, 0, z * 0.16], [A * 0.81, 0, z * 0.154], r * 0.04, [0, 0.1 * r, z * 0.14], 6);
  }
  p.strut(kit.steel, [r * 0.05, -r * 0.2, 0], [A * 0.75, -r * 0.08, 0], r * 0.05, r * 0.05, 5);
  accent(C, A * 0.45, r * 0.13 + 0.002, 0, A * 0.5, r * 0.12, undefined, p);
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
    rc.strut(kit.trim, [A, 0, z], [A + R * 0.04, R * 1.142, z], r * 0.084, r * 0.046, 7);
  }
  drum(rc, kit.steel, axle, 0, -t * 1.57 - r * 0.124, R * 0.137, t * 3.14 + r * 0.248, 10, 'z');
  jacket(rc, kit.panel, A - R * 0.31, axle + R * 0.14, R * 1.149, 0, r * 0.11, t * 3.4 + r * 0.22);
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
  const hw = r * 0.55;
  cbox(rc, kit.trim, A, 0, 0, r * 0.3, r * 0.3, r * 0.32);
  cbox(rc, kit.metal, A + r * 0.4, 0, 0, r * 0.6, hw * 1.6, hw * 1.3, r * 0.08);
  cbox(rc, kit.steel, A + r * 0.75, 0, 0, r * 0.12, hw * 1.45, hw * 1.15, r * 0.04);
  for (const s of [-1, 1]) {
    jacket(rc, kit.hull, A + r * 0.14, A + r * 0.66, 0, s * hw * 0.648, hw * 1.27, hw * 0.25);
    drum(rc, kit.trim, A + r * 0.37, 0, s * hw * 0.72 - r * 0.065, hw * 0.31, r * 0.13, 8, 'z');
    for (const j of [-1, 1]) rc.cyl(kit.metal, hw * 0.205, hw * 0.123, hw * 0.143, [A + r * 0.8, j * hw * 0.34, s * hw * 0.277], 'x', 6);
  }
  hazardRings(rc, kit, A + r * 0.2, 0, 0, hw * 0.82, r * 0.3, 3, 4);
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
  accent(C, r * 0.45, y0 + r * 0.66, 0, r * 0.1, r * 1.2, [0, 0, -0.35]);
}
