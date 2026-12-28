// Launchers and indirect fire: rocket pods (bundled chunky tubes, MLRS boxes), missiles (ATGM tube, rail rocket,
// exposed AA pair, SAM cells, swarm honeycomb, VLS battery, cruise / nuke on an erector), mortars (stubby tube on a
// baseplate at steep elevation), howitzers (long barrel, open gun-house), bombs and charges.

import type { MatLike } from '../materials.ts';
import type { Bld } from '../geo.ts';
import { accent, band, barrel, bx, capsule, cbox, hazardRings, jacket, plinth, ring, shell, type WCtx } from './wkit.ts';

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

/** missile: body along +X from x0 (length len, radius R), ogive nose, 4 tail fins. */
function missile(B: Bld, nose: MatLike, body: MatLike, fin: MatLike, x0: number, y: number, z: number, R: number, len: number, seg = 7) {
  B.lathe(body, [[0, 0], [R * 0.8, 0], [R, R * 0.6], [R, len * 0.72], [0, len * 0.72]], [x0, y, z], 'x', seg);
  B.lathe(nose, [[0, 0], [R, 0], [R * 0.75, len * 0.16], [R * 0.25, len * 0.26], [0, len * 0.28]], [x0 + len * 0.72, y, z], 'x', seg);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; bx(B, fin, x0 + len * 0.1, y + Math.sin(a) * R * 1.22, z + Math.cos(a) * R * 1.22, len * 0.16, R * 0.15, R * 1.0, [-a, 0, 0]); }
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

/** ATGM: one fat launch tube on a side arm of a post, sight box on the other side. */
function atgm(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const tr = r * 0.24, tl = r * 1.7;
  pedestal(C, 0.5);
  b.cyl(kit.metal, r * 0.1, r * 0.1, r * 0.45, [0, y0 + r * 0.2, 0], 'y', 6);
  C.t.pitch.position.set(0, y0 + r * 0.68, 0);
  cbox(p, kit.trim, 0, 0, 0, r * 0.3, r * 0.22, r * 0.5);
  cbox(p, kit.panel, r * 0.05, r * 0.02, -r * 0.42, r * 0.4, r * 0.3, r * 0.26);
  p.cyl(kit.glass, r * 0.08, r * 0.08, r * 0.02, [r * 0.25, r * 0.04, -r * 0.42], 'x', 6);
  const z = r * 0.38;
  rc.lathe(kit.hull, [[0, 0], [tr * 0.85, 0], [tr, tr * 0.4], [tr, tl - tr * 0.5], [tr * 1.15, tl - tr * 0.3], [tr * 1.15, tl], [tr * 0.8, tl], [0, tl - tr * 0.3]], [-tl * 0.4, 0, z], 'x', 8);
  jacket(p, kit.hull2, -r * 0.33, r * 0.21, 0, -r * 0.24, r * 0.24, r * 0.43);
  for (const x of [-tl * 0.1, tl * 0.28]) ring(rc, kit.trim, x, 0, z, tr * 0.92, tr * 1.14, tr * 0.39);
  C.am.lathe(kit.steel, [[0, 0], [tr * 0.6, 0], [0, tr * 0.8]], [tl * 0.6 - tr * 0.3, 0, z], 'x', 6);
  hazardRings(rc, kit, -tl * 0.4 + tl * 0.15, 0, z, tr * 1.03, tl * 0.18, 2);
  accent(C, tl * 0.15, tr + 0.002, z, tl * 0.3, tr * 0.6, undefined, rc);
  C.muzzle(tl * 0.6 + 0.01, 0, z);
  C.t.shot = 'rocket';
  C.t.rate = 1.6;
}

/** Guided rocket: an open rail beam with a missile riding on top. */
function railRocket(C: WCtx) {
  const { b, p, kit, r, y0 } = C;
  const R = r * 0.15, L = r * 1.75;
  pedestal(C, 0.5);
  cbox(b, kit.trim, 0, y0 + r * 0.38, 0, r * 0.3, r * 0.34, r * 0.32);
  C.t.pitch.position.set(0, y0 + r * 0.6, 0);
  C.t.pitch.rotation.z = 0.12;
  cbox(p, kit.panel, r * 0.05, 0, 0, L * 0.9, r * 0.14, r * 0.22, r * 0.03);
  for (const s of [-1, 1]) jacket(p, kit.hull2, -L * 0.34, L * 0.31, r * 0.087, s * R * 0.91, R * 1.16, R * 0.5);
  missile(C.am, kit.hazard, kit.hull, kit.trim, -L * 0.4, R + r * 0.08, 0, R, L);
  C.muzzle(L * 0.6, R + r * 0.08, 0);
  accent(C, -r * 0.1, r * 0.075, 0, L * 0.4, r * 0.1, undefined, p);
  C.t.shot = 'rocket';
  C.t.rate = 1.4;
}

/** AA pod: central seeker head with two exposed missiles on side rails. */
function aaPair(C: WCtx) {
  const { b, p, kit, r, y0 } = C;
  const R = r * 0.13, L = r * 1.5;
  pedestal(C, 0.55);
  b.cyl(kit.metal, r * 0.1, r * 0.1, r * 0.35, [0, y0 + r * 0.2, 0], 'y', 6);
  C.t.pitch.position.set(0, y0 + r * 0.62, 0);
  C.t.pitch.rotation.z = 0.15;
  capsule(p, kit.panel, r * 0.05, 0, 0, r * 0.22, r * 0.75, 'x', 8);
  p.cyl(kit.glass, r * 0.14, r * 0.14, r * 0.03, [r * 0.42, 0, 0], 'x', 7);
  for (const s of [-1, 1]) {
    bx(p, kit.trim, 0, 0, s * r * 0.3, L * 0.6, r * 0.06, r * 0.2);
    jacket(p, kit.hull2, -L * 0.36, L * 0.33, 0, s * r * 0.258, r * 0.179, r * 0.192);
    missile(C.am, kit.steel, kit.hull, kit.trim, -L * 0.45, 0, s * r * 0.44, R, L, 7);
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

/** Cruise missile / tactical nuke: one huge missile lying almost flat in a low armoured cradle (raised only when it
 *  fires), so the launcher stays as low as the other guns of its class: the cradle's team cheeks climb to the
 *  missile's waist with glowing seams, two clamp bulkheads hold it, a hinge block at the back is the erector pivot. */
function erector(C: WCtx) {
  const { b, p, kit, r, y0 } = C;
  const nuke = C.mod.id === 'tactnuke';
  const R = r * (nuke ? 0.26 : 0.22), L = r * 2.0;
  shell(b, kit.panel, [[-r * 0.85, r * 0.62, r * 0.52, r * 0.24], [r * 0.6, r * 0.62, r * 0.52, r * 0.24]], y0);
  for (const s of [-1, 1]) cbox(b, kit.trim, -r * 0.4, y0 + r * 0.3, s * (R * 1.25 + r * 0.12), r * 0.42, r * 0.26, r * 0.1, r * 0.03);
  C.t.pitch.position.set(-r * 0.4, y0 + r * 0.34, 0);
  C.t.pitch.rotation.z = 0.06;
  // hinge drum at the back, cradle rails, low armoured cheeks along the missile's flanks with a glowing seam each
  p.cyl(kit.trim, r * 0.12, r * 0.12, R * 2.5 + r * 0.2, [0, 0, -(R * 1.25 + r * 0.1)], 'z', 12);
  for (const s of [-1, 1]) {
    cbox(p, kit.trim, r * 0.35, 0, s * R * 0.9, L * 0.75, r * 0.1, r * 0.08);
    cbox(p, kit.hull, r * 0.55, R * 0.45, s * (R * 1.12 + r * 0.04), L * 0.55, R * 1.2, r * 0.09, r * 0.03, undefined, 0.85);
    cbox(p, kit.panel, r * 0.4, R * 0.3, s * (R * 1.12 + r * 0.1), L * 0.28, R * 0.8, r * 0.04, r * 0.015, undefined, 0.85);
    bx(p, kit.glow, r * 0.95, R * 0.55, s * (R * 1.12 + r * 0.09), L * 0.16, R * 0.32, r * 0.03);
  }
  for (const f of [0.15, 0.6]) bx(p, kit.metal, f * L, R * 0.4, 0, r * 0.08, R * 1.4, R * 2.4);
  // the missile itself is ammunition: it leaves the erector when fired (C.am) and a fresh one is raised on reload
  missile(C.am, nuke ? kit.hazard : kit.steel, kit.hull, kit.trim, -L * 0.15, R + r * 0.06, 0, R, L, 10);
  for (const s of [-1, 1]) {
    if (nuke) {
      // Sliding blast shields frame the exposed nose and remain after firing.
      jacket(p, kit.hull2, -r * 0.27, r * 1.14, R * 0.9, s * R * 1.29, R * 1.98, R * 0.64, 0.54);
      jacket(p, kit.panel, -r * 0.21, r * 0.67, R * 1.31, s * R * 1.52, R * 0.97, R * 0.31);
    } else {
      C.am.strut(kit.panel, [L * 0.42, R + r * 0.06, s * R * 0.7], [L * 0.21, R + r * 0.06, s * R * 2.8], R * 0.49, R * 0.14, 5);
    }
  }
  if (nuke) { hazardRings(C.am, kit, -L * 0.15 + L * 0.5, R + r * 0.06, 0, R * 1.04, L * 0.2, 3, 10); band(C.am, kit.hot, -L * 0.15 + L * 0.66, R + r * 0.06, 0, R * 1.02, r * 0.04, 10); } // glowing ring round the body behind the nose cone (on the cone it stood out as a flat disc)
  else accent(C, L * 0.3, R * 2 + r * 0.065, 0, L * 0.25, R * 0.5, undefined, C.am);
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
    bombs:        [3, 1.46, 0.166, 0.46],
    heavybomb:    [1, 2.12, 0.322, 0],
    clusterbombs: [2, 1.76, 0.244, 0.62],
    stunbomb:     [2, 1.36, 0.215, 0.61],
    stuncluster:  [2, 1.52, 0.27, 0.67],
    empbomb:      [1, 1.71, 0.346, 0],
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
    for (const f of [-0.22, 0.17]) jacket(b, kit.steel, L * f, L * (f + 0.075), rail - r * 0.092, z, r * 0.17, R * 0.89);
    if (count > 1) jacket(b, cluster ? kit.hull : kit.metal, -L * 0.27, L * 0.31, rail - r * 0.045, z, r * 0.084, R * 0.65);
    if (cluster) {
      capsule(C.am, kit.hull, 0, yb, z, R, L, 'x', 12);
      for (let j = -2; j <= 2; j++) {
        C.am.cyl(kit.trim, R * 0.32, R * 0.32, R * 0.23, [j * L * 0.123, yb - R * 1.083, z], 'y', 8);
      }
    } else {
      missile(C.am, kit.panel, kit.canvas, kit.trim, -L * 0.5, yb, z, R, L, 12);
      if (id === 'heavybomb') ring(C.am, kit.hull2, -L * 0.39, yb, z, R * 1.25, R * 1.43, L * 0.136, 12);
    }
    const electric = id === 'empbomb' || id === 'stunbomb' || id === 'stuncluster';
    for (const f of electric ? [-0.21, -0.09, 0.17] : [0.13]) band(C.am, electric ? kit.rail : kit.hazard, f * L, yb, z, R * 1.04, L * 0.042, 12);
  }
  C.acc = true;
  C.t.shot = 'none';
  C.t.rate = 99;
}
