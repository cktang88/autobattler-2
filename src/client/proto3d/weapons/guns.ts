// Kinetic guns: machine guns (pintle nests, ball mounts), autocannons (low wedges, quad AA cradles), scatterguns,
// gatlings (fork mounts with thin clamped barrel clusters + ammo drum), tank cannons (cast domes, angular wedges, twin hexes, siege
// casemates), gauss (square coil barrels), sniper (open long rifle), rails (twin glowing prongs), flak and point defence.

import { geoDetail } from '../geo.ts';
import { calibreMm } from '../../render/weaponsize.ts';
import { accent, band, ball, barrel, bx, capsule, cbox, shell, stencil, type Station, type WCtx } from './wkit.ts';

export function buildGun(C: WCtx): void {
  const v = C.mod.visual;
  if (v === 'gatling') return gatling(C);
  if (v === 'shotgun') return scatter(C);
  if (v === 'pointdef') return pointDefence(C);
  if (v === 'flak') return flak(C);
  if (v === 'cannon') return C.tier >= 4 ? siegeCasemate(C) : C.nb >= 2 ? twinHex(C) : calibreMm(C.mod) < 100 ? castDome(C) : wedgeTank(C);
  if (v === 'gauss') return gauss(C);
  if (v === 'sniper') return sniper(C);
  if (v === 'rail') return rail(C);
  // 'gun'
  if (C.nb >= 4) return quadAA(C);
  if (C.tier === 1) return calibreMm(C.mod) < 15 ? pintle(C) : ballMount(C);
  return wedgeAC(C);
}

/** Barrel length: the family default (`base`, housing-relative), or for the unit's main gun a hull-proportioned length
 *  (C.mainL x k; tank cannons ~0.85 L, autocannons ~0.55 L), capped at `cap` x the housing so a gun never dwarfs its
 *  own turret on a huge hull. */
const mainLen = (C: WCtx, base: number, k = 1, cap = 3.0) => (C.mainL > 0 ? Math.max(base, Math.min(C.mainL * k, C.D * cap)) : base);

const zs = (n: number, gap: number) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * gap);

/** MG nest: octagonal pedestal, receiver, slanted gun shield, ammo can. */
function pintle(C: WCtx) {
  const { b, p, rc, kit, r, y0, nb } = C;
  const R = C.bore;
  b.lathe(kit.panel, [[0, 0], [r * 0.72, 0], [r * 0.72, r * 0.14], [r * 0.55, r * 0.26], [0, r * 0.26]], [0, y0, 0], 'y', 8);
  b.cyl(kit.metal, r * 0.12, r * 0.1, r * 0.3, [0, y0 + r * 0.26, 0], 'y', 6);
  C.t.pitch.position.set(r * 0.05, y0 + r * 0.62, 0);
  const w = nb > 1 ? r * 0.5 : r * 0.32;
  cbox(p, kit.trim, -r * 0.05, 0, 0, r * 0.75, r * 0.3, w);
  bx(p, kit.hull, -r * 0.05, -r * 0.05, w / 2 + r * 0.12, r * 0.38, r * 0.3, r * 0.22);
  // gun shield: leaning plate, wider than the gun
  cbox(p, kit.panel, r * 0.38, r * 0.02, 0, r * 0.1, r * 0.72, r * 1.15, r * 0.04, [0, 0, -0.28]);
  accent(C, r * 0.45, r * 0.02, -r * 0.32, r * 0.08, r * 0.2, [0, 0, -0.28 + Math.PI / 2], p);
  const len = C.D * (1.05 + 0.35 * C.c), x0 = r * 0.25;
  const heavy = calibreMm(C.mod) > 10, jk = nb > 1 ? 1.55 : 1.9;
  for (const z of zs(nb, w * 0.62)) {
    barrel(C, rc, { len, rad: R * 0.85, x0, z, seg: 6, brake: heavy ? 'cone' : 'flash', taper: 0.95 });
    if (heavy) {
      // heavy MG: short perforated barrel-support sleeve at the receiver, long bare barrel, muzzle can
      rc.lathe(kit.trim, [[0, 0], [R * 1.55, 0], [R * 1.55, len * 0.22], [R * 1.05, len * 0.26], [0, len * 0.26]], [x0, 0, z], 'x', 7);
      band(rc, kit.metal, x0 + len * 0.11, 0, z, R * 1.7, len * 0.04, 7);
    } else {
      // rifle-calibre MG: fat ribbed cooling jacket over the first half, thin barrel poking out of it
      rc.lathe(kit.trim, [[0, 0], [R * jk, 0], [R * jk, len * 0.5], [R * 1.2, len * 0.56], [0, len * 0.56]], [x0, 0, z], 'x', 7);
      for (const f of [0.14, 0.3, 0.44]) band(rc, kit.metal, x0 + len * f, 0, z, R * (jk + 0.15), len * 0.035, 7);
    }
  }
  C.t.rate = 0.12;
}

/** Small autocannon in a squashed ball with a sight pod. */
function ballMount(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const R = C.bore;
  ball(b, kit.panel, 0, y0 + r * 0.42, 0, r * 0.82, 0.62, 10);
  bx(b, kit.hull, -r * 0.2, y0 + r * 0.4, r * 0.78, r * 0.5, r * 0.32, r * 0.18);
  C.t.pitch.position.set(r * 0.55, y0 + r * 0.42, 0);
  ball(p, kit.trim, 0, 0, 0, r * 0.3, 1, 8, 'x');
  cbox(p, kit.metal, -r * 0.1, r * 0.32, -r * 0.22, r * 0.4, r * 0.2, r * 0.2);
  bx(p, kit.glass, r * 0.11, r * 0.32, -r * 0.22, r * 0.03, r * 0.12, r * 0.14);
  barrel(C, rc, { len: mainLen(C, C.D * 1.25, 0.55, 2.4), rad: R, x0: r * 0.1, seg: 7, sleeve: true, brake: 'flash' });
  accent(C, -r * 0.35, y0 + r * 0.92, 0, r * 0.4, r * 0.12);
  C.t.rate = 0.2;
}

/** Medium autocannon: low arrow-head wedge turret, mantlet, one/two long barrels, feed chute. */
function wedgeAC(C: WCtx) {
  const { b, p, rc, kit, r, y0, nb } = C;
  const R = C.bore, h = r * 0.52;
  const st: Station[] = [[-r * 0.9, r * 0.5, r * 0.36, h * 0.85], [-r * 0.6, r * 0.88, r * 0.62, h], [r * 0.2, r * 0.88, r * 0.62, h], [r * 0.95, r * 0.28, r * 0.16, h * 0.68]];
  shell(b, kit.panel, st, y0);
  C.t.pitch.position.set(r * 0.62, y0 + h * 0.52, 0);
  const gap = R * 3.4;
  cbox(p, kit.trim, 0, 0, 0, r * 0.3, h * 0.62, nb > 1 ? gap * nb + R * 3 : R * 5.5);
  const len = mainLen(C, C.D * (1.1 + 0.35 * C.c), 0.62, 2.6), x0 = r * 0.1;
  const bofors = C.mod.id === 'ac40';
  for (const z of zs(nb, gap)) {
    if (bofors) {
      // Bofors: recoil spring sleeve over the root, bare barrel, big conical flash hider
      const lb = len * 0.85;
      barrel(C, rc, { len: lb, rad: R, x0, z, seg: 7, noMuzzle: true });
      rc.lathe(kit.trim, [[0, 0], [R * 1.5, 0], [R * 1.5, len * 0.3], [R * 1.15, len * 0.34], [0, len * 0.34]], [x0, 0, z], 'x', 7);
      rc.lathe(kit.metal, [[0, 0], [R * 0.95, 0], [R * 1.75, len * 0.15], [R * 1.3, len * 0.15], [0, len * 0.08]], [x0 + lb, 0, z], 'x', 7);
      C.muzzle(x0 + lb + len * 0.15, 0, z);
    } else barrel(C, rc, { len, rad: R, x0, z, seg: 7, sleeve: nb === 1, brake: nb > 1 ? 'flash' : 'slot' });
  }
  const mw = nb > 1 ? gap * nb + R * 3 : R * 5.5;
  if (bofors) {
    // the Bofors tell: a 4-round clip standing upright in the feed guide on top of the breech
    bx(p, kit.trim, -r * 0.06, h * 0.31 + r * 0.04, 0, r * 0.22, r * 0.08, R * 2.6);
    bx(p, kit.hull, -r * 0.06, h * 0.31 + r * 0.24, 0, r * 0.15, r * 0.36, R * 1.7);
    bx(p, kit.hazard, -r * 0.06, h * 0.31 + r * 0.44, 0, r * 0.12, r * 0.06, R * 1.4);
  } else if (nb === 1) {
    // side box magazine + feed chute
    cbox(p, kit.hull, -r * 0.05, -h * 0.05, -(mw / 2 + r * 0.1), r * 0.3, h * 0.5, r * 0.16, r * 0.03);
  }
  shoulders(C, h, 0.36, 0.75);
  cbox(b, kit.trim, -r * 0.41, y0 + h + r * 0.04, 0, r * 0.68, r * 0.2, r * 0.57);
  cbox(b, kit.hull, -r * 0.41, y0 + h + r * 0.14, 0, r * 0.72, r * 0.065, r * 0.51);
  bx(b, kit.glow, -r * 0.06, y0 + h + r * 0.053, 0, r * 0.03, r * 0.064, r * 0.24);
  stencil(b, kit.panel, calibreMm(C.mod), -r * 0.37, y0 + h + r * 0.178, 0, r * 0.26, true);
  accent(C, -r * 0.66, y0 + h + r * 0.175, 0, r * 0.066, r * 0.39);
  if (geoDetail() >= 1) for (const z of zs(nb, gap)) {
    for (let j = 0; j < 5; j++) band(rc, kit.steel, x0 + len * (0.21 + j * 0.039), 0, z, R * 1.53, R * 0.4);
    band(rc, kit.hazard, x0 + len * 0.73, 0, z, R * 1.09, R * 0.75);
  }
  C.t.rate = 0.18 + (1 - C.c) * 0.1;
}

/** Quad AA: central drum, two side cradles with stacked barrels, search radar at the back. */
function quadAA(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const R = C.bore;
  b.lathe(kit.panel, [[0, 0], [r * 0.6, 0], [r * 0.62, r * 0.4], [r * 0.45, r * 0.58], [0, r * 0.58]], [0, y0, 0], 'y', 10);
  b.cyl(kit.metal, r * 0.04, r * 0.04, r * 0.4, [-r * 0.45, y0 + r * 0.5, 0], 'y', 5);
  cbox(b, kit.hull, -r * 0.45, y0 + r * 0.95, 0, r * 0.08, r * 0.24, r * 0.6, r * 0.03, [0, 0, 0.3]);
  C.t.pitch.position.set(r * 0.05, y0 + r * 0.42, 0);
  C.t.pitch.rotation.z = 0.32;
  bx(p, kit.trim, 0, 0, 0, r * 0.3, r * 0.18, r * 1.0);
  const len = C.D * 1.2;
  for (const s of [-1, 1]) {
    cbox(p, kit.panel, r * 0.05, 0, s * r * 0.62, r * 0.75, r * 0.5, r * 0.3);
    for (const y of [-r * 0.12, r * 0.12]) barrel(C, rc, { len, rad: R, x0: r * 0.35, y, z: s * r * 0.62, seg: 6, brake: 'flash' });
  }
  accent(C, r * 0.05, r * 0.26, -r * 0.62, r * 0.5, r * 0.2, undefined, p);
  C.t.rate = 0.1;
}

/** Scattergun: pintle-mounted blunt receiver, drum magazine slung underneath, two short flared barrels side by side. */
function scatter(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  b.lathe(kit.panel, [[0, 0], [r * 0.75, 0], [r * 0.75, r * 0.14], [r * 0.55, r * 0.26], [0, r * 0.26]], [0, y0, 0], 'y', 8);
  b.cyl(kit.metal, r * 0.11, r * 0.09, r * 0.4, [-r * 0.3, y0 + r * 0.22, 0], 'y', 6);
  C.t.pitch.position.set(0, y0 + r * 0.72, 0);
  cbox(p, kit.panel, -r * 0.12, 0, 0, r * 0.95, r * 0.32, r * 0.46, r * 0.06);
  cbox(p, kit.trim, -r * 0.2, r * 0.19, 0, r * 0.55, r * 0.07, r * 0.2, r * 0.02);
  // drum magazine: the scattergun's signature lump
  p.cylb(kit.hull, r * 0.27, r * 0.24, r * 0.05, [r * 0.08, -r * 0.33, -r * 0.12], 'z', 10);
  band(p, kit.trim, r * 0.08, -r * 0.33, 0, r * 0.1, r * 0.1, 6);
  accent(C, -r * 0.35, r * 0.165, r * 0.12, r * 0.3, r * 0.08, undefined, p);
  const R = Math.max(C.bore, r * 0.12);
  const len = C.D * 0.72, x0 = r * 0.33;
  for (const z of [-R * 1.08, R * 1.08]) barrel(C, rc, { len, rad: R, x0, z, seg: 7, brake: 'flash', taper: 1 });
  cbox(rc, kit.trim, x0 + len * 0.45, 0, 0, r * 0.08, R * 2.3, R * 4.5, R * 0.2);
  C.t.rate = 0.5;
}

/** APS: sensor dome with a lens emitter on a short arm. */
function pointDefence(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  b.lathe(kit.panel, [[0, 0], [r * 0.7, 0], [r * 0.62, r * 0.25], [r * 0.38, r * 0.5], [0, r * 0.58]], [0, y0, 0], 'y', 10);
  cbox(b, kit.hull, -r * 0.1, y0 + r * 0.62, 0, r * 0.1, r * 0.3, r * 0.5, r * 0.03, [0, 0, 0.35]);
  C.t.pitch.position.set(r * 0.35, y0 + r * 0.38, r * 0.3);
  ball(p, kit.trim, 0, 0, 0, r * 0.22, 1, 8, 'x');
  rc.cyl(kit.metal, r * 0.13, r * 0.11, r * 0.45, [0, 0, 0], 'x', 7);
  rc.cyl(kit.glass, r * 0.1, r * 0.1, r * 0.03, [r * 0.45, 0, 0], 'x', 7);
  rc.cyl(kit.rail, r * 0.05, r * 0.05, r * 0.02, [r * 0.47, 0, 0], 'x', 6);
  C.muzzle(r * 0.5, 0, 0);
  C.t.shot = 'beam';
  C.t.rate = 0.3;
}

/** Flak: open AA mount: drum base, cheek plates, long steeply elevated barrels with flash hiders and clip racks. */
function flak(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const n = Math.max(1, C.nb);
  const R = C.bore;
  b.lathe(kit.panel, [[0, 0], [r * 0.8, 0], [r * 0.8, r * 0.18], [r * 0.6, r * 0.3], [0, r * 0.3]], [0, y0, 0], 'y', C.tier >= 4 ? 12 : 10);
  const cols = n >= 4 ? 2 : n, rows = n >= 4 ? 2 : 1;
  const gap = R * 4, wid = cols * gap + R * 2;
  // trunnion cheeks: thin, light plates either side of the cradle (not a solid wall)
  for (const s of [-1, 1]) shell(b, kit.hull, [[-r * 0.4, r * 0.05, r * 0.04, r * 0.62], [r * 0.2, r * 0.05, r * 0.04, r * 0.46]], y0 + r * 0.2, s * (wid / 2 + r * 0.08));
  C.t.pitch.position.set(0, y0 + r * 0.7, 0);
  C.t.pitch.rotation.z = 0.55;
  cbox(p, kit.panel, -r * 0.05, 0, 0, r * 0.7, r * (0.3 + 0.22 * (rows - 1)), wid, r * 0.06);
  const len = C.D * (1.3 + 0.2 * C.c);
  for (let j = 0; j < rows; j++) for (const z of zs(cols, gap)) {
    const y = rows > 1 ? (j - 0.5) * R * 3.6 : 0;
    barrel(C, rc, { len, rad: R, x0: r * 0.2, y, z, seg: 7, sleeve: true, brake: 'flash' });
    // ready clip on top of each breech, shell tips showing
    bx(rc, kit.hull, -r * 0.08, y + R * 1.6 + r * 0.1, z, r * 0.32, r * 0.18, R * 1.8);
    bx(rc, kit.hazard, r * 0.1, y + R * 1.6 + r * 0.1, z, r * 0.05, r * 0.14, R * 1.5);
  }
  accent(C, -r * 0.15, r * (0.15 + 0.11 * (rows - 1)), 0, r * 0.4, wid * 0.6, undefined, p);
  C.t.shot = 'shell';
  C.t.rate = 0.35;
}

/** Exposed ammunition spool and curved linked feed. All components pitch with the receiver. */
function rotaryFeed(C: WCtx, ro: number) {
  const { p, kit, r } = C;
  const z = r * 0.67, x = -r * 0.42, y = -r * 0.035, a = r * 0.295;
  p.cylb(kit.trim, a, r * 0.57, r * 0.03, [x - r * 0.29, y, z], 'x', 16);
  for (const f of [-0.26, 0.23]) band(p, kit.panel, x + f * r, y, z, a * 1.04, r * 0.085, 16);
  p.cyl(kit.metal, a * 0.43, a * 0.37, r * 0.053, [x + r * 0.27, y, z], 'x', 10);
  cbox(p, kit.hull, x, y, z / 2, r * 0.3, a, z);
  cbox(p, kit.trim, -r * 0.14, ro * 0.85, r * 0.34, r * 0.49, r * 0.29, r * 0.34);
  if (geoDetail() < 1) return;
  // Links climb around the outside of the spool and enter the upper feed block.
  for (let i = 0; i < 10; i++) {
    const angle = i * 0.262 - 0.15;
    const cy = y + Math.sin(angle) * a * 1.06, cz = z + Math.cos(angle) * a * 1.06;
    p.cyl(i % 3 ? kit.steel : kit.hazard, r * 0.031, r * 0.029, r * 0.38, [x - r * 0.16, cy, cz], 'x', 6);
    bx(p, kit.metal, x, cy, cz, r * 0.091, r * 0.064, r * 0.096, [-angle, 0, 0]);
    const sy = y + Math.sin(angle * 2.4) * a * 0.71, sz = z + Math.cos(angle * 2.4) * a * 0.71;
    p.cyl(kit.trim, r * 0.041, r * 0.042, r * 0.018, [x + r * 0.269, sy, sz], 'x', 6);
  }
}

/** Spinning muzzle cage with open ports matching the number of tubes. */
function rotaryCage(C: WCtx, ro: number, n: number, len: number) {
  const { sp, kit, r } = C;
  const a = len * 0.78, d = len * 0.18;
  band(sp, kit.hull2, a, 0, 0, ro, r * 0.11, 16);
  band(sp, kit.metal, a + d, 0, 0, ro, r * 0.094, 16);
  if (geoDetail() < 1) return;
  band(sp, kit.hazard, a - r * 0.05, 0, 0, ro * 1.02, r * 0.042, 16);
  for (let j = 0; j < n; j++) {
    const angle = (j + 0.5) * Math.PI * 2 / n;
    bx(sp, kit.metal, a + d / 2, Math.sin(angle) * ro * 0.87, Math.cos(angle) * ro * 0.87,
      d, ro * 0.34, ro * 0.21, [-angle, 0, 0]);
  }
}

/** Gatling: fork-mounted receiver drum, a spinning cluster of thin barrels (rear carrier, spindle, mid and muzzle
 *  clamps) and an ammo drum: a side drum on the minigun, a huge drum behind the receiver on the L/XL rotary cannon. */
function gatling(C: WCtx) {
  const { b, p, rc, sp, kit, r, y0 } = C;
  const n = Math.max(6, C.nb);
  const big = C.tier >= 4;
  const cr = r * (big ? 0.3 : 0.25);
  // thin barrels with clear gaps between them (a fat tube bundle reads as a revolver cylinder)
  const rb = Math.min(Math.max(C.bore * 0.75, r * 0.04), cr * Math.sin(Math.PI / n) * 0.6);
  const len = C.D * (big ? 1.3 : 1.2);
  const ro = cr + rb * 1.8; // clamp / receiver outer radius
  // yoke
  b.lathe(kit.panel, [[0, 0], [r * 0.72, 0], [r * 0.72, r * 0.16], [r * 0.6, r * 0.24], [0, r * 0.24]], [0, y0, 0], 'y', 10);
  for (const s of [-1, 1]) cbox(b, kit.trim, -r * 0.05, y0 + r * 0.42, s * (ro + r * 0.2), r * 0.5, r * 0.5, r * 0.12, r * 0.04);
  C.t.pitch.position.set(-r * 0.05, y0 + r * 0.5, 0);
  p.cylb(kit.hull, r * 0.19, 2 * ro + r * 0.64, r * 0.032, [0, 0, -ro - r * 0.32], 'z', 12);
  p.cyl(kit.steel, r * 0.105, r * 0.085, r * 0.04, [0, 0, ro + r * 0.32], 'z', 10);
  // receiver drum (pitches with the barrels)
  p.lathe(kit.panel, [[0, -r * 0.5], [ro * 0.85, -r * 0.5], [ro + r * 0.04, -r * 0.38], [ro + r * 0.04, r * 0.18], [ro * 0.9, r * 0.3], [0, r * 0.3]], [0, 0, 0], 'x', 10);
  rotaryFeed(C, ro);
  if (big) {
    // The larger rotary cannon also carries a rear reserve magazine.
    p.cylb(kit.hull, ro * 1.05, r * 0.75, r * 0.06, [-r * 1.22, 0, 0], 'x', 10);
    band(p, kit.trim, -r * 0.85, 0, 0, ro * 1.1, r * 0.06, 10);
    cbox(p, kit.trim, -r * 0.62, ro * 1.0, 0, r * 0.5, r * 0.12, r * 0.22, r * 0.03);
    accent(C, -r * 0.85, ro * 1.07, 0, r * 0.4, r * 0.14, undefined, p);
  } else {
    cbox(p, kit.hull, -r * 0.08, 0, -ro, r * 0.61, r * 0.46, r * 0.25);
    accent(C, -r * 0.08, r * 0.23, -ro, r * 0.36, r * 0.12, undefined, p);
  }
  cbox(p, kit.hull, 0, ro, 0, r * 0.67, r * 0.25, r * 0.44);
  bx(p, kit.trim, r * 0.32, ro, 0, r * 0.06, r * 0.16, r * 0.32);
  bx(p, kit.hot, r * 0.36, ro, 0, r * 0.024, r * 0.07, r * 0.15);
  stencil(p, kit.panel, n, 0, ro + r * 0.128, 0, r * 0.24, true);
  // fixed front bearing collar (recoils)
  rc.lathe(kit.trim, [[0, 0], [ro, 0], [ro, r * 0.1], [0, r * 0.1]], [r * 0.25, 0, 0], 'x', 10);
  rc.lathe(kit.hull2, [[ro * 1.07, r * 1.18], [ro * 1.07, r * 1.25], [ro * 0.94, r * 1.25], [ro * 0.94, r * 1.18]], [0, 0, 0], 'x', 14);
  C.spin('x', [r * 0.33, 0, 0]);
  sp.cyl(kit.trim, ro * 0.95, ro * 0.95, r * 0.08, [0, 0, 0], 'x', n); // rear barrel carrier
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, y = Math.sin(a) * cr, z = Math.cos(a) * cr;
    sp.cyl(kit.metal, rb, rb, len, [0, y, z], 'x', 8);
    if (geoDetail() >= 1) {
      sp.cyl(kit.rubber, rb * 0.74, rb * 0.74, r * 0.009, [len - r * 0.005, y, z], 'x', 8);
      band(sp, kit.steel, len * 0.34, y, z, rb * 1.27, r * 0.09, 8);
    }
  }
  for (const s of [-1, 1]) {
    cbox(rc, kit.panel, r * 0.78, s * ro, 0, r * 0.98, r * 0.103, ro * 1.2, r * 0.03);
    if (geoDetail() >= 1) for (let i = 0; i < 4; i++) {
      bx(rc, kit.trim, r * (0.51 + i * 0.18), s * (ro + r * 0.051), 0, r * 0.087, r * 0.019, ro * 0.72);
    }
  }
  sp.cyl(kit.trim, cr * 0.42, cr * 0.42, len * 0.84, [0, 0, 0], 'x', 6); // central spindle
  sp.cyl(kit.steel, ro * 0.92, ro * 0.92, r * 0.05, [len * 0.42, 0, 0], 'x', n); // mid clamp
  rotaryCage(C, ro, n, len);
  C.muzzle(r * 0.33 + len + r * 0.04, 0, 0);
  C.t.rate = 0.07;
}

/** Split cheek armour. A deep shadow line along the central breech separates the traversing
 * shoulders from the moving gun. Keep the trunnions and sights off the recoil group. */
function shoulders(C: WCtx, h: number, inner: number, front: number) {
  const { b, kit, r, y0 } = C;
  const span = (0.98 - inner) * r, zc = inner * r + span / 2;
  const top = y0 + h + r * 0.11;
  for (const s of [-1, 1]) {
    const z = s * zc;
    shell(b, kit.hull2, [
      [-0.78 * r, span * 0.36, span * 0.25, h * 0.87],
      [-0.54 * r, span * 0.52, span * 0.39, h * 1.08],
      [0.35 * r, span * 0.53, span * 0.4, h * 1.08],
      [front * r, span * 0.27, span * 0.17, h * 0.65],
    ], y0 + h * 0.12, z);
    shell(b, kit.hull, [
      [-0.12 * r, span * 0.5, span * 0.4, h * 0.83 + r * 0.11],
      [0.3 * r, span * 0.54, span * 0.4, h * 0.83 + r * 0.11],
      [front * r, span * 0.3, span * 0.16, h * 0.55],
    ], y0 + h * 0.17, z);
    cbox(b, kit.panel, -0.39 * r, top - r * 0.028, z, r * 0.48, r * 0.13, span * 0.8, r * 0.036);
    if (geoDetail() < 1) continue;
    // Louvres and the outboard pivot pins stay in the same material batch.
    for (let i = 0; i < 4; i++) bx(b, kit.trim, (-0.52 + i * 0.085) * r, top + r * 0.036, z, r * 0.045, r * 0.016, span * 0.54);
    b.cylb(kit.trim, r * 0.125, r * 0.1, r * 0.022, [r * 0.13, y0 + h * 0.65, s * r * 0.977 - r * 0.05], 'z', 12);
    b.cyl(kit.steel, r * 0.073, r * 0.066, r * 0.04, [r * 0.13, y0 + h * 0.65, s * r * 1.028 - r * 0.02], 'z', 8);
    bx(b, kit.hazard, r * 0.2, top, z, r * 0.055, r * 0.018, span * 0.63);
  }
}

const tankCommon = (C: WCtx, roofY: number, cx: number, cz: number) => {
  const { b, kit, r } = C;
  const h = roofY - C.y0;
  shoulders(C, h, C.nb > 1 ? 0.47 : 0.35, C.tier >= 4 ? 0.78 : 0.92);
  // Autoloader spine, a low-profile armoured optic and its separate protective brow.
  cbox(b, kit.hull2, -r * 0.3, roofY, 0, r * 1.06, r * 0.18, r * 0.55);
  cbox(b, kit.panel, -r * 0.44, roofY + r * 0.087, 0, r * 0.63, r * 0.079, r * 0.44);
  cbox(b, kit.trim, cx, roofY + r * 0.13, cz, r * 0.38, r * 0.23, r * 0.3, r * 0.05);
  cbox(b, kit.hull, cx, roofY + r * 0.235, cz, r * 0.47, r * 0.09, r * 0.35);
  bx(b, kit.glass, cx + r * 0.19, roofY + r * 0.15, cz, r * 0.035, r * 0.11, r * 0.23);
  bx(b, kit.glow, cx + r * 0.21, roofY + r * 0.16, cz, r * 0.015, r * 0.046, r * 0.14);
  accent(C, -r * 0.68, roofY + r * 0.13, 0, r * 0.065, r * 0.36);
  stencil(b, kit.trim, calibreMm(C.mod), -r * 0.376, roofY + r * 0.133, 0, r * 0.19, true);
};

/** 75 mm class: low, wide cast turret (flattened dome) with a rear bustle, cast mantlet and a long gun with a fume
 *  extractor and a double-baffle brake. */
function castDome(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const R = C.bore, h = r * 0.48;
  b.lathe(kit.hull, [[0, 0], [r * 0.9, 0], [r * 0.94, h * 0.3], [r * 0.78, h * 0.78], [r * 0.42, h], [0, h]], [-r * 0.08, y0, 0], 'y', 12);
  // rear bustle overhanging the engine deck
  cbox(b, kit.hull2, -r * 0.98, y0 + h * 0.5, 0, r * 0.5, h * 0.62, r * 1.05, r * 0.05);
  cbox(b, kit.trim, -r * 1.2, y0 + h * 0.5, 0, r * 0.08, h * 0.5, r * 0.9, r * 0.02);
  tankCommon(C, y0 + h, -r * 0.3, -r * 0.3);
  accent(C, -r * 0.95, y0 + h * 0.82, 0, r * 0.3, r * 0.6);
  C.t.pitch.position.set(r * 0.72, y0 + h * 0.48, 0);
  cbox(p, kit.hull2, 0, 0, 0, r * 0.34, h * 0.78, Math.max(R * 5.5, r * 0.62), r * 0.07, undefined, 0.78);
  barrel(C, rc, { len: mainLen(C, C.D * 1.45, 0.72), rad: R, x0: r * 0.12, seg: 8, evac: true, brake: 'slot' });
  C.t.shot = 'shell';
  C.t.rate = 1.0;
}

/** 120 mm class: angular wedge turret with a long bustle, chunky mantlet and a long clean smoothbore (thermal
 *  sleeve + fume extractor, no brake). */
function wedgeTank(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const R = C.bore, h = r * 0.42;
  // wide, flat wedge: sharp cheeks forward, long bustle behind the ring
  shell(b, kit.hull, [[-r * 1.25, r * 0.5, r * 0.4, h * 0.85], [-r * 0.75, r * 0.92, r * 0.72, h], [r * 0.3, r * 0.96, r * 0.74, h], [r * 0.75, r * 0.7, r * 0.5, h * 0.85], [r * 1.0, r * 0.34, r * 0.22, h * 0.6]], y0);
  // bustle stowage rack (dark frame) across the rear
  cbox(b, kit.trim, -r * 1.32, y0 + h * 0.55, 0, r * 0.14, h * 0.55, r * 0.9, r * 0.02);
  tankCommon(C, y0 + h, -r * 0.45, -r * 0.32);
  C.t.pitch.position.set(r * 0.86, y0 + h * 0.52, 0);
  cbox(p, kit.hull2, 0, 0, 0, r * 0.36, h * 0.8, Math.max(R * 6, r * 0.66), r * 0.06, undefined, 0.8);
  const len = mainLen(C, C.D * 1.6, 0.76);
  barrel(C, rc, { len, rad: R, x0: r * 0.12, seg: 8, sleeve: true, evac: true, taper: 0.88 });
  // muzzle reference sensor: a small box on top of the muzzle
  cbox(rc, kit.trim, r * 0.12 + len * 0.97, R * 1.05, 0, R * 1.4, R * 0.5, R * 0.7, R * 0.1);
  C.t.shot = 'shell';
  C.t.rate = 1.2;
}

/** Twin 120: wide flat hex turret, two barrels on one broad mantlet. */
function twinHex(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const R = C.bore, h = r * 0.4, gap = Math.max(R * 3.6, r * 0.3);
  shell(b, kit.hull, [[-r * 0.95, r * 0.5, r * 0.4, h * 0.9], [-r * 0.5, r * 0.95, r * 0.75, h], [r * 0.45, r * 0.95, r * 0.75, h], [r * 0.95, r * 0.55, r * 0.42, h * 0.8]], y0);
  tankCommon(C, y0 + h, -r * 0.5, r * 0.4);
  C.t.pitch.position.set(r * 0.85, y0 + h * 0.5, 0);
  cbox(p, kit.trim, 0, 0, 0, r * 0.32, h * 0.7, gap + R * 6, r * 0.06, undefined, 0.85);
  for (const z of zs(2, gap)) barrel(C, rc, { len: mainLen(C, C.D * 1.4, 0.68), rad: R, x0: r * 0.1, z, seg: 8, evac: true, brake: 'slot' });
  C.t.shot = 'shell';
  C.t.rate = 0.9;
}

/** 240 mm siege gun: tall sloped casemate, monster barrel with recoil cylinders. */
function siegeCasemate(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const R = C.bore, h = r * 0.62;
  shell(b, kit.panel, [[-r * 0.95, r * 0.68, r * 0.45, h * 0.9], [r * 0.15, r * 0.78, r * 0.5, h], [r * 0.6, r * 0.78, r * 0.5, h * 0.7], [r * 0.9, r * 0.62, r * 0.42, h * 0.32]], y0);
  tankCommon(C, y0 + h, -r * 0.55, r * 0.35);
  b.lathe(kit.metal, [[0, 0], [r * 0.09, 0], [r * 0.09, r * 0.18], [0, r * 0.2]], [-r * 0.7, y0 + h, -r * 0.4], 'y', 6);
  C.t.pitch.position.set(r * 0.55, y0 + h * 0.6, 0);
  cbox(p, kit.trim, 0, 0, 0, r * 0.4, h * 0.85, R * 5, r * 0.07, undefined, 0.85);
  for (const s of [-1, 1]) {
    p.cylb(kit.hull2, R * 0.55, r * 0.58, r * 0.03, [0, R * 1.54, s * R * 1.2], 'x', 10);
    p.cyl(kit.steel, R * 0.32, R * 0.32, r * 0.45, [r * 0.56, R * 1.54, s * R * 1.2], 'x', 8);
  }
  cbox(rc, kit.hull, r * 0.98, R * 1.36, 0, r * 0.14, R * 1.29, R * 3.3);
  barrel(C, rc, { len: mainLen(C, C.D * 1.6, 0.7, 2.6), rad: R, x0: r * 0.15, seg: 10, sleeve: true, evac: true, brake: 'slot' });
  C.t.shot = 'shell';
  C.t.rate = 2.2;
}

/** Gauss: flat angular casemate, square-section barrel with glowing coil rings, rear capacitor tanks. */
function gauss(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const R = Math.max(C.bore, r * 0.14), h = r * 0.48;
  shell(b, kit.panel, [[-r * 0.9, r * 0.75, r * 0.52, h], [r * 0.4, r * 0.8, r * 0.55, h], [r * 0.85, r * 0.45, r * 0.3, h * 0.55]], y0);
  for (const s of [-1, 1]) {
    capsule(b, kit.hull, -r * 0.55, y0 + h + r * 0.1, s * r * 0.35, r * 0.15, r * 0.7, 'x', 8);
    bx(b, kit.rail, -r * 0.55, y0 + h + r * 0.255, s * r * 0.35, r * 0.4, r * 0.02, r * 0.05);
  }
  C.acc = true;
  accent(C, r * 0.25, y0 + h + 0.002, 0, r * 0.25, r * 0.6);
  C.t.pitch.position.set(r * 0.62, y0 + h * 0.55, 0);
  cbox(p, kit.trim, 0, 0, 0, r * 0.3, h * 0.7, R * 4.4, r * 0.05);
  const len = C.D * 1.3;
  cbox(rc, kit.metal, len / 2 + r * 0.05, 0, 0, len, R * 2.1, R * 2.1, R * 0.35);
  for (let i = 1; i <= 4; i++) rc.lathe(i % 2 ? kit.rail : kit.fitting, [[0, 0], [R * 1.75, 0], [R * 1.75, R * 0.7], [0, R * 0.7]], [len * (0.18 + i * 0.17), 0, 0], 'x', 4, [Math.PI / 4, 0, 0]);
  cbox(rc, kit.trim, len + r * 0.08, 0, 0, R * 1.2, R * 2.6, R * 2.6, R * 0.3);
  C.muzzle(len + r * 0.1 + R * 0.6, 0, 0);
  C.t.shot = 'shell';
  C.t.rate = 1.4;
}

/** Sniper: open pedestal, long slender rifle, big block brake, scope with a glinting lens. */
function sniper(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const R = C.bore;
  b.lathe(kit.panel, [[0, 0], [r * 0.6, 0], [r * 0.55, r * 0.15], [r * 0.3, r * 0.24], [0, r * 0.24]], [0, y0, 0], 'y', 8);
  cbox(b, kit.trim, -r * 0.05, y0 + r * 0.4, 0, r * 0.35, r * 0.3, r * 0.3);
  C.t.pitch.position.set(0, y0 + r * 0.6, 0);
  cbox(rc, kit.panel, -r * 0.05, 0, 0, r * 1.0, r * 0.2, r * 0.16, r * 0.04);
  cbox(rc, kit.trim, -r * 0.6, -r * 0.04, 0, r * 0.3, r * 0.26, r * 0.13, r * 0.03);
  barrel(C, rc, { len: C.D * 1.75, rad: R, x0: r * 0.3, seg: 6, brake: 'block', taper: 0.9 });
  capsule(rc, kit.metal, r * 0.02, r * 0.22, 0, r * 0.075, r * 0.62, 'x', 6);
  rc.cyl(kit.glass, r * 0.07, r * 0.07, r * 0.02, [r * 0.33, r * 0.22, 0], 'x', 6);
  for (const s of [-1, 1]) rc.strut(kit.steel, [r * 0.8, -R, 0], [r * 1.0, -r * 0.4, s * r * 0.18], r * 0.022, r * 0.018, 4);
  accent(C, -r * 0.2, r * 0.11, 0, r * 0.4, r * 0.1, undefined, rc);
  C.t.rate = 2.0;
}

/** Split induction gun. The two insulated blades slide together in a fixed armoured saddle.
 * The muzzle is open all the way back to the injector, with light on the inner contacts only. */
function rail(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const xl = C.tier >= 5, light = C.mod.id === 'lightrail';
  const R = Math.min(Math.max(C.bore * 1.12, r * 0.125), r * 0.19);
  const h = r * (xl ? 0.65 : 0.52), end = r * 0.05 + C.D * (xl ? 1.6 : 1.3 + 0.2 * C.c);
  shell(b, kit.hull2, [
    [-r * 0.97, r * 0.38, r * 0.3, h * 0.72],
    [-r * 0.56, r * 0.72, r * 0.5, h],
    [r * 0.24, r * 0.73, r * 0.41, h],
    [r * 0.74, r * 0.5, r * 0.3, h * 0.35],
  ], y0);
  shoulders(C, h, xl ? 0.53 : 0.44, light ? 0.74 : 0.96);
  cbox(b, kit.trim, -r * 0.43, y0 + h, 0, r * 1.06, r * 0.35, r * 0.64);
  cbox(b, kit.hull, -r * 0.51, y0 + h + r * 0.16, 0, r * 0.7, r * 0.17, r * 0.73);
  accent(C, -r * 0.68, y0 + h + r * 0.245, 0, r * 0.1, r * 0.57);
  C.t.pitch.position.set(r * 0.35, y0 + h * 0.68, 0);
  cbox(p, kit.trim, r * 0.1, 0, 0, r * 0.83, R * 3.72, R * 5.7, R * 0.51);
  cbox(p, kit.panel, r * 0.12, R * 1.53, 0, r * 0.72, R * 1.29, R * 4.86, R * 0.46, undefined, 0.74);
  cbox(rc, kit.metal, r * 0.48, 0, 0, r * 0.35, R * 2.59, R * 4.58);
  bx(rc, kit.rail, r * 0.66, 0, 0, r * 0.04, R * 0.74, R * 1.6);
  for (const s of [-1, 1]) {
    const z = s * R * 1.52;
    cbox(rc, kit.metal, end * 0.53, 0, z, end * 0.94, R * 2.15, R * 1.41, R * 0.28);
    bx(rc, kit.rail, end * 0.58, R * 0.98, s * R * 0.57, end * 0.74, R * 0.41, R * 0.42);
    bx(rc, kit.rail, end * 0.61, -R * 0.52, s * R * 2.23, end * 0.49, R * 0.17, R * 0.12);
    // Long top guard, exposed cooling channel and a separate strike plate at the tip.
    shell(rc, xl ? kit.hull : kit.panel, [
      [end * 0.12, R * 0.79, R * 0.5, R * 1.37],
      [end * 0.29, R * 0.99, R * 0.68, R * 1.23],
      [end * 0.81, R * 0.76, R * 0.5, R * 0.87],
      [end * 0.9, R * 0.53, R * 0.39, R * 0.53],
    ], R * 0.67, z);
    cbox(rc, kit.hull, end * 0.93, 0, z, end * 0.13, R * 2.51, R * 1.7, R * 0.28);
    bx(rc, kit.steel, end, 0, z, R * 0.17, R * 1.54, R * 1.12);
    if (geoDetail() < 1) continue;
    const n = xl ? 10 : light ? 5 : 7;
    for (let i = 0; i < n; i++) bx(rc, i % 3 ? kit.steel : kit.hazard, end * (0.29 + 0.45 * i / n), 0, s * R * 2.26, end * 0.23 / n, R * 1.28, R * 0.25, [0, 0, -0.28]);
    bx(rc, kit.hull2, end * 0.5, -R * 0.84, z, end * 0.65, R * 0.69, R * 1.8);
    bx(rc, kit.trim, end + R * 0.09, 0, z, R * 0.08, R * 0.93, R * 0.61);
    for (let i = 0; i < 3; i++) bx(b, kit.steel, -r * (0.24 + i * 0.095), y0 + h + r * 0.24, s * r * 0.15, r * 0.047, r * 0.037, r * 0.2);
  }
  C.muzzle(end + r * 0.03, 0, 0);
  C.t.shot = 'beam';
  C.t.rate = 2.0;
}
