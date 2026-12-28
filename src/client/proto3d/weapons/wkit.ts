// Shared weapon-building kit for the stylized 3D turrets (weapons3d.ts + weapons/*.ts).
// Turret frame: +X = muzzle direction, +Y = up, origin on the deck at the turret ring centre.
// Rig groups: b = yaw (traverse, static housing), p = pitch (elevating cradle / mantlet), rc = recoil (barrels, launch
// boxes: everything that kicks back), sp = spin (gatling clusters, saw discs, drills; rotated about its local +X).
//
// Construction notes:
//   * housings are lofts of 8-point sections (wedges, casemates, hexes) or low-poly lathes (balls, drums), not boxes;
//   * small parts use cbox (32 tris) or plain boxes (12 tris), never the extruded bevel box (60+ tris);
//   * radial segments: 10-16 for drums, collars, barrels and cores (Bld caps them: 16 on S >= 2 units, 10 on S1;
//     detail() trims them and drops small extras on S3+ units, which carry many weapons); one team accent per turret;
//   * refined parts (see the "refined parts" section): smooth lofts (sloft / rbox / rcap), stacked plates with offset
//     edges, glowing cut-outs (win), scopes, cables, rings and drums; shielded emitter cores.
//   * paint plan (materials.ts PAINT_PLAN): housings are light shell (kit.panel), side boxes / shields / pods carry the
//     team colour (kit.hull), mantlets and receivers are dark (kit.trim), barrels bare metal (kit.metal: gunmetal or the
//     weapon's finish, finish3d.ts), breech rings / fume extractors kit.fitting.

import * as THREE from 'three';
import type { ModuleDef } from '../../../shared/types.ts';
import { Bld, geoDetail, sec8, mtx, type V3 } from '../geo.ts';
import type { Kit, MatLike } from '../materials.ts';
import type { Turret } from '../weapons3d.ts';
import { unitWeaponScale } from '../../../shared/mountgeo.ts';
import { calibreMm, weaponD } from '../../render/weaponsize.ts';

export interface WCtx {
  /** yaw (static housing) */ b: Bld;
  /** pitch cradle */ p: Bld;
  /** recoiling barrels */ rc: Bld;
  /** Independent second slide on alternating guns. */ second: Bld;
  /** Mechanism cycled after the shot, in pitch coordinates. */ action: Bld;
  /** Local displacement of the mechanism at full stroke. */ travel?: V3;
  /** spinning cluster (about local +X of t.spin) */ sp: Bld;
  /** visible ammunition, in the recoil frame (hidden while the weapon reloads) */ am: Bld;
  kit: Kit;
  mod: ModuleDef;
  /** housing radius (cells) = D / 2 */ r: number;
  D: number;
  /** 0..1 position inside the size class (calibre, then weight) */ c: number;
  /** absolute barrel outer radius (cells) from the real calibre */ bore: number;
  /** size tier 1..5 (S, M, M-heavy, L, XL) */ tier: number;
  nb: number;
  /** turret ring top (housings sit on this) */ y0: number;
  /** main-gun barrel length wanted from the HULL (cells; 0 = not the unit's main gun / unknown): real tank guns are
   *  ~0.85 x hull length, far longer than the housing-relative default (see mainLen in guns.ts) */
  mainL: number;
  fixed: boolean;
  /** bevel size for small parts */ bv: number;
  t: Turret;
  /** set once a team accent was placed */
  acc?: boolean;
  /** armour level of the weapon body 0..1 (chassis size vs weapon size): light / medium / heavy housing */
  arm: number;
  /** set by mechHousing: the integrated weapon body's size (finishHousing builds the yoke) */
  mh?: { l: number; w: number; h: number; lv: number };
  /** detail tier (see detail()): 0 full (units S1-S2), 1 lean (S3-S4), 2 leanest (S5) */
  dl?: number;
  muzzle(x: number, y: number, z: number): void;
  /** make the spin group (optionally re-axed: 'z' spins about the turret's lateral axis, e.g. saw discs) */
  spin(axis?: 'x' | 'z', at?: V3): void;
}

const boxG = new THREE.BoxGeometry(1, 1, 1);

/** plain box (12 tris), centred, l along x, h along y, w along z */
export function bx(B: Bld, mat: MatLike, x: number, y: number, z: number, l: number, h: number, w: number, rot?: V3): void {
  B.g(boxG, mat, mtx([x, y, z], rot, [l, h, w]));
}

/** cheap chamfered box (32 tris): top and bottom edges chamfered by e, vertical edges sharp. Centred. */
export function cbox(B: Bld, mat: MatLike, x: number, y: number, z: number, l: number, h: number, w: number, e = Math.min(l, h, w) * 0.16, rot?: V3, top = 1): void {
  e = Math.min(e, l * 0.4, w * 0.4, h * 0.45);
  const L = l / 2, W = w / 2, H = h / 2;
  const rect = (yy: number, ll: number, ww: number): V3[] => [[-ll, yy, -ww], [ll, yy, -ww], [ll, yy, ww], [-ll, yy, ww]];
  const tl = L * top, tw = W * top;
  const rings = [rect(-H, L - e, W - e), rect(-H + e, L, W), rect(H - e, tl, tw), rect(H, Math.max(0.001, tl - e), Math.max(0.001, tw - e))];
  B.loft(mat, rings, true, true, mtx([x, y, z], rot));
}

/** One housing section station: [x, half-width at the waist, half-width at the roof, height]. */
export type Station = [number, number, number, number];

/** Housing loft from plan stations along x (8-point sections: chamfered skirt, straight waist, sloped cheeks, flat roof). */
export function shell(B: Bld, mat: MatLike, st: Station[], y: number, z = 0, m?: THREE.Matrix4): void {
  B.loft(mat, st.map(([x, w, wt, h]) => sec8(x, w * 0.86, w, wt, y, y + h * 0.16, y + h * 0.58, y + h).map((v) => [v[0], v[1], v[2] + z] as V3)), true, true, m);
}

/** octagonal (chamfered-rectangle) section in the y-z plane at x: h tall, w wide, centred (y, z) */
function oct8(x: number, y: number, z: number, h: number, w: number, c = 0.3): V3[] {
  const H = h / 2, W = w / 2, ch = Math.min(H, W) * c * 2;
  return [[x, y + H, z - W + ch], [x, y + H, z + W - ch], [x, y + H - ch, z + W], [x, y - H + ch, z + W],
    [x, y - H, z + W - ch], [x, y - H, z - W + ch], [x, y - H + ch, z - W], [x, y + H - ch, z - W]];
}
/** armoured jacket segment along +X: octagonal section, chamfered (narrower) ends */
export function jacket(B: Bld, mat: MatLike, x0: number, x1: number, y: number, z: number, h: number, w: number, taper = 0.92): void {
  const e = Math.min((x1 - x0) * 0.18, h * 0.3);
  B.loft(mat, [oct8(x0, y, z, h * 0.78, w * 0.82), oct8(x0 + e, y, z, h, w), oct8(x1 - e, y, z, h * taper, w * taper), oct8(x1, y, z, h * taper * 0.8, w * taper * 0.84)]);
}

/** Tank tubes have a continuous jacket and a bored crown. Only the siege
 *  variant carries an open blast deflector. Keep the liner axis and the end
 *  station identical at both detail levels so recoil and muzzle anchors agree. */
function smoothbore(C: WCtx, b: Bld, at: V3, L: number, R: number): void {
  const { kit } = C;
  const [x, y, z] = at;
  const siege = C.tier >= 4, twin = C.nb === 2, fine = geoDetail() >= 1;
  const seg = Math.ceil((fine ? 16 : 10) / b.segK);
  const r = R * (twin ? 0.75 : 0.85);
  const rim = L - Math.min(L * 0.17, r * (siege ? 3.6 : 1.98));
  const root = L * (twin ? 0.47 : 0.52);
  // Sliding liner, tapered thermal sleeve and eccentric gas extractor.
  b.lathe(kit.metal, [[0, 0], [r * 1.12, 0], [r * 1.03, root],
    [r * 0.86, rim + 0.12 * r], [0, rim + 0.12 * r]], at, 'x', seg);
  b.lathe(kit.hull2, [[r, 0], [r * 1.69, 0], [r * 1.59, root * 0.69],
    [r * 1.36, root * 0.95], [r * 1.25, root], [r, root]], at, 'x', seg);
  const ex = L * 0.585, exL = L * 0.13;
  b.lathe(kit.trim, [[r * 0.81, 0], [r * 1.07, 0], [r * 1.28, exL * 0.12],
    [r * 1.25, exL * 0.77], [r, exL], [r * 0.79, exL]], [x + ex, y + r * 0.12, z], 'x', seg);
  // Machined crown with a shaded recessed bore. The end of the dark
  // liner is set back from the front, even on the shortest gun.
  const d = L - rim;
  b.lathe(kit.metal, [[r * 0.65, rim], [r * 0.87, rim], [r, rim + d * 0.17],
    [r * 0.97, L - r * 0.12], [r * 0.88, L], [r * 0.68, L], [r * 0.6, L - r * 0.1]],
    at, 'x', seg);
  b.lathe(kit.rubber, [[r * 0.6, L - r * 0.1], [r * 0.61, rim + d * 0.21], [0, rim + d * 0.21]], at, 'x', seg);
  if (siege) {
    // The open sides expose the tube between the two deflector plates.
    for (const f of [0.19, 0.78]) ring(b, kit.trim, x + rim + d * f, y, z, r * 0.87, r * 1.31, r * 0.52, seg);
    for (const s of [-1, 1]) cbox(b, kit.trim, x + rim + d * 0.47, y + s * r * 1.13, z,
      d * 0.68, r * 0.33, r * 1.25, r * 0.11);
  }
  if (!fine) return;
  ring(b, kit.joint, x + root * 0.89, y, z, r * 1.23, r * 1.51, r * 0.24, seg);
  cbox(b, kit.hull, x + root * 0.68, y + r * 1.54, z, root * 0.41, r * 0.33, r * 0.53, r * 0.1);
  for (const s of [-1, 1]) {
    b.strut(kit.trim, [x + root * 0.4, y, z + s * r * 1.61],
      [x + root * 0.87, y, z + s * r * 1.41], r * 0.13, r * 0.09, 8);
  }
}

/** Barrel along +X from x0, in the armoured sci-fi style: a bare inner tube that only shows toward the muzzle, an
 *  angular octagonal shroud over the breech two-thirds in two stepped segments (light receiver jacket, darker forward
 *  jacket) on a dark gap, a top rail, dark vent slots and a team glow strip along the side, and an angular ported block
 *  muzzle brake. Adds a muzzle. (sleeve: longer shroud; evac: a third short collar segment near the muzzle.) */
export function barrel(C: WCtx, B: Bld, o: {
  len: number; rad: number; x0?: number; y?: number; z?: number; seg?: number; mat?: MatLike;
  sleeve?: boolean; evac?: boolean; brake?: 'slot' | 'cone' | 'flash' | 'block' | 'none'; taper?: number; noMuzzle?: boolean;
  /** max length in barrel radii (default 18; precision rifles run longer) */ cap?: number;
}): number {
  const { kit } = C;
  // length follows the bore: thin guns are short and stubby, heavy guns long (never a thin rod as long as a cannon)
  const x0 = o.x0 ?? 0, y = o.y ?? 0, z = o.z ?? 0, R = o.rad, L = Math.min(o.len, R * (o.cap ?? 18)), seg = o.seg ?? 12;
  const brake = o.brake ?? 'none';
  const bl = brake === 'none' ? R * 1.6 : brake === 'flash' ? R * 2.4 : R * 3.0;
  if (C.mod.visual === 'cannon') {
    smoothbore(C, B, [x0, y, z], L, R);
    if (!o.noMuzzle) C.muzzle(x0 + L + R * 0.3, y, z);
    return L;
  }
  // inner tube (bare metal, round) all the way to the brake
  B.lathe(o.mat ?? kit.metal, [[0, 0], [R * 0.9, 0], [R * 0.82, L - bl * 0.8], [0, L - bl * 0.8]], [x0, y, z], 'x', Math.max(6, seg));
  const small = C.mod.visual === 'gun' && C.tier === 1;
  const sEnd = L * (o.sleeve ? 0.72 : 0.64), cut = sEnd * 0.42, g = R * 0.55;
  if (small) {
    // A thin stepped steel liner remains visible beyond the cast throat.
    B.lathe(kit.hull2, [[0, 0], [R * 1.69, 0], [R * 1.61, cut * 0.7],
      [R * 1.11, cut + g], [R, sEnd * 0.94], [0, sEnd]], [x0, y, z], 'x', 12);
    band(B, kit.steel, x0 + cut, y, z, R * 1.365, g, 10);
    ring(B, kit.trim, x0 + sEnd * 0.93, y, z, R * 0.82, R * 1.162, g, 12);
  } else {
    // shroud: two stepped octagonal segments, wider than tall, on a glowing coil ring that shows in the gap between them
    const h0 = R * 2.5, w0 = R * 2.9;
    jacket(B, kit.panel, x0, x0 + cut - g / 2, y, z, h0, w0, 0.96);
    // (the forward shroud is bare metal in the weapon's finish, finish3d.ts: grey / blued / silver ... by weapon group)
    jacket(B, kit.metal, x0 + cut + g / 2, x0 + sEnd, y, z, h0 * 0.86, w0 * 0.86, 0.88);
    B.lathe(kit.steel, [[0, 0], [R * 1.12, 0], [R * 1.12, g * 1.1], [0, g * 1.1]], [x0 + cut - g * 0.55, y, z], 'x', seg);
    if (!detail(C)) ring(B, kit.trim, x0 + cut, y, z, R * 0.9, R * 1.18, g * 0.3, seg);
    if (o.evac) jacket(B, kit.fitting, x0 + L * 0.74, x0 + L * 0.8, y, z, h0 * 0.7, w0 * 0.7, 0.9);
    // Machined slot cut into the dark steel sleeve.
    cbox(B, kit.hull2, x0 + cut * 0.5, y + h0 * 0.5 + R * 0.1, z, cut * 0.82, R * 0.24, R * 0.9, R * 0.08);
    for (const s of [-1, 1]) {
      if (!detail(C)) win(B, kit, kit.glow, x0 + cut * 0.5, y, z + s * w0 * 0.47, cut * 0.5, h0 * 0.26, s > 0 ? 'z+' : 'z-', 1, R * 0.16);
      bx(B, kit.trim, x0 + cut + (sEnd - cut) * 0.5, y + h0 * 0.06, z + s * w0 * 0.41, (sEnd - cut) * 0.5, R * 0.22, R * 0.1);
    }
    // Short guard and the heat-warning clamp ride with the barrel, including on twin mounts.
    if (geoDetail() >= 1 && o.evac) {
      for (let i = 0; i < 4; i++) bx(B, kit.trim, x0 + cut * (0.24 + i * 0.17), y + h0 * 0.5 + R * 0.22, z, cut * 0.09, R * 0.07, R * 0.61);
      band(B, kit.steel, x0 + sEnd, y, z, R * 1.17, R * 0.26, seg);
    } else if (geoDetail() >= 1 && C.mod.visual === 'gun' && C.tier >= 2) {
      for (let i = 0; i < 4; i++) band(B, kit.steel, x0 + L * (0.48 + i * 0.046), y, z, R * 1.31, R * 0.28, 8);
      band(B, kit.hazard, x0 + L * 0.74, y, z, R * 1.08, R * 0.58, 8);
    }
  }
  {
    // muzzle: a HOLLOW round sleeve (inner wall + a near-black core set deep inside, so the bore reads as a hole), with
    // dark side ports on ported kinds
    const m0 = L - bl, Ro = R * (brake === 'none' ? 1.15 : 1.45), Ri = R * 0.72;
    B.lathe(kit.metal, [[Ri, 0], [Ro * 0.9, 0], [Ro, bl * 0.18], [Ro, bl * 0.86], [Ro * 0.92, bl], [Ri, bl], [Ri, 0]], [x0 + m0, y, z], 'x', seg);
    B.lathe(kit.rubber, [[0, bl * 0.25], [Ri * 1.01, bl * 0.25], [Ri * 1.01, bl * 0.3], [0, bl * 0.3]], [x0 + m0, y, z], 'x', 8);
    if (brake !== 'none' && brake !== 'flash') for (const f of [0.4, 0.75]) for (const s of [-1, 1]) bx(B, kit.rubber, x0 + m0 + bl * f, y, z + s * Ro * 0.9, bl * 0.16, R * 0.9, R * 0.3);
  }
  if (!o.noMuzzle) C.muzzle(x0 + L + R * 0.3, y, z);
  return L;
}

/** Thin ring band around +X (coil rings, barrel clamps). */
export function band(B: Bld, mat: MatLike, x: number, y: number, z: number, R: number, w: number, seg = 8): void {
  B.lathe(mat, [[0, 0], [R, 0], [R, w], [0, w]], [x - w / 2, y, z], 'x', seg);
}

/** Low-poly ball / squashed sphere of radius R (vertical squash k), centred. */
export function ball(B: Bld, mat: MatLike, x: number, y: number, z: number, R: number, k = 1, seg = 10, axis: 'x' | 'y' = 'y'): void {
  const prof: [number, number][] = [[0, -R * k], [R * 0.62, -R * k * 0.78], [R * 0.95, -R * k * 0.3], [R * 0.95, R * k * 0.3], [R * 0.62, R * k * 0.78], [0, R * k]];
  B.lathe(mat, prof, [x, y, z], axis, seg);
}

/** Pressure tank / capsule along an axis: rounded ends. */
export function capsule(B: Bld, mat: MatLike, x: number, y: number, z: number, R: number, len: number, axis: 'x' | 'y' | 'z' = 'x', seg = 8): void {
  const e = Math.min(R * 0.7, len * 0.3);
  const prof: [number, number][] = [[0, 0], [R * 0.6, e * 0.15], [R, e], [R, len - e], [R * 0.6, len - e * 0.15], [0, len]];
  const at: V3 = axis === 'x' ? [x - len / 2, y, z] : axis === 'y' ? [x, y - len / 2, z] : [x, y, z - len / 2];
  B.lathe(mat, prof, at, axis, seg);
}

/** Turret ring (deck bearing) under non-fixed weapons. */
export function deckRing(C: WCtx, k = 0.5): void {
  // a low dark swivel well tucked under the housing, never a wide round plate (a dark disc under every gun read as
  // "a cylinder put on a box"); octagonal so it reads as machined armour, not a turned dish
  const { b, kit, r } = C;
  b.lathe(kit.trim, [[0, 0], [r * k, 0], [r * k, r * 0.06], [r * k * 0.88, r * 0.09], [0, r * 0.09]], [0, 0, 0], 'y', 8, [0, Math.PI / 8, 0]);
}

/** Team accent panel lying on a face (horizontal by default). */
export function accent(C: WCtx, x: number, y: number, z: number, l: number, w: number, rot?: V3, B: Bld = C.b): void {
  C.acc = true;
  // restrained team accent: a stripe, never a big painted panel
  const lo = C.r * 0.11, hi = C.r * 0.5;
  if (l >= w) { l = Math.min(l, hi); w = Math.min(w, lo); } else { w = Math.min(w, hi); l = Math.min(l, lo); }
  bx(B, C.kit.accent, x, y, z, l, Math.max(0.004, C.r * 0.02), w, rot);
}

/** Yellow/dark hazard bands around a cylinder along x (n alternating rings). */
export function hazardRings(B: Bld, kit: Kit, x: number, y: number, z: number, R: number, len: number, n = 3, seg = 8): void {
  const t = len / n;
  for (let i = 0; i < n; i++) band(B, i % 2 ? kit.trim : kit.hazard, x + t * (i + 0.5), y, z, R, t, seg);
}

/** Angular launcher / gun base: a faceted armoured plinth (radius k x r, height h x r) with a dark skirt and two yoke
 *  cheeks. Replaces round lathed pedestals. */
export function plinth(C: WCtx, k = 0.6, h = 0.22): void {
  const { b, kit, r, y0 } = C, R = r * k, H = r * h;
  bx(b, kit.trim, 0, y0 + H * 0.15, 0, R * 1.6, H * 0.3, R * 1.5);
  shell(b, kit.panel, [[-R, R * 0.7, R * 0.52, H], [-R * 0.5, R * 0.86, R * 0.66, H], [R * 0.6, R * 0.86, R * 0.66, H], [R, R * 0.6, R * 0.42, H * 0.8]], y0 + H * 0.1);
  for (const s of [-1, 1]) cbox(b, kit.hull, -R * 0.1, y0 + H * 1.2, s * R * 0.74, R * 0.9, H * 1.3, r * 0.1, r * 0.03, undefined, 0.8);
}


// ---- refined parts (layered receivers, glowing cut-outs, scopes, cables, smooth drums) ------------------------------

/** Smooth loft: like Bld.loft but with shared ring vertices, so rounded sections (superellipse rings) shade smooth
 *  instead of faceted. Rings must have the same count and winding; caps are flat. */
export function sloft(B: Bld, mat: MatLike, rings: V3[][], m?: THREE.Matrix4): void {
  const n = rings[0].length, pos: number[] = [], idx: number[] = [];
  for (const r of rings) for (const v of r) pos.push(...v);
  const P = (i: number): V3 => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  const cen = rings.map((r) => r.reduce((a, v) => [a[0] + v[0] / n, a[1] + v[1] / n, a[2] + v[2] / n] as V3, [0, 0, 0] as V3));
  const tri = (a: number, b: number, c: number, out: V3) => {
    const A = P(a), Bv = P(b), Cv = P(c);
    const u = [Bv[0] - A[0], Bv[1] - A[1], Bv[2] - A[2]], v = [Cv[0] - A[0], Cv[1] - A[1], Cv[2] - A[2]];
    const nr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const d = nr[0] * out[0] + nr[1] * out[1] + nr[2] * out[2];
    if (nr[0] * nr[0] + nr[1] * nr[1] + nr[2] * nr[2] < 1e-16) return;
    if (d < 0) idx.push(a, c, b); else idx.push(a, b, c);
  };
  for (let i = 0; i < rings.length - 1; i++) {
    const ci = [(cen[i][0] + cen[i + 1][0]) / 2, (cen[i][1] + cen[i + 1][1]) / 2, (cen[i][2] + cen[i + 1][2]) / 2];
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n, a = i * n + j, b = i * n + k, c = (i + 1) * n + k, d = (i + 1) * n + j;
      const mid = [0, 1, 2].map((q) => (pos[a * 3 + q] + pos[b * 3 + q] + pos[c * 3 + q] + pos[d * 3 + q]) / 4 - ci[q]) as V3;
      tri(a, b, c, mid); tri(a, c, d, mid);
    }
  }
  // flat caps: their own vertices (so the smooth sides do not bend round the end face)
  for (const [ri, ro] of [[0, 1], [rings.length - 1, rings.length - 2]]) {
    const out: V3 = [cen[ri][0] - cen[ro][0], cen[ri][1] - cen[ro][1], cen[ri][2] - cen[ro][2]];
    const c0 = pos.length / 3;
    pos.push(...cen[ri]);
    for (const v of rings[ri]) pos.push(...v);
    for (let j = 0; j < n; j++) tri(c0, c0 + 1 + j, c0 + 1 + ((j + 1) % n), out);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  B.g(g, mat, m);
}

/** rounded-box (superellipse) ring in the y-z plane at x: half-height ry, half-width rz, n points */
export function rbox(x: number, y: number, z: number, ry: number, rz: number, n = 16, pw = 3.6): V3[] {
  const out: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / pw;
    out.push([x, y + Math.sign(s) * Math.pow(Math.abs(s), e) * ry, z + Math.sign(c) * Math.pow(Math.abs(c), e) * rz]);
  }
  return out;
}

/** D-section ring in the y-z plane at x: a superellipse arch of half-height ry / half-width rz over the base y = yb
 *  (sides drop straight to the base, slightly inset): the section of a shell plate laid over a core. */
export function rcap(x: number, yb: number, ry: number, rz: number, n = 13, pw = 3.4): V3[] {
  const out: V3[] = [], e = 2 / pw;
  for (let i = 0; i <= n - 1; i++) {
    const a = (i / (n - 1)) * Math.PI, c = Math.cos(a), s = Math.sin(a);
    out.push([x, Math.pow(s, e) * ry, Math.sign(c) * Math.pow(Math.abs(c), e) * rz]);
  }
  out.push([x, yb, -rz * 0.94], [x, yb, rz * 0.94]);
  return out;
}

/** Glowing cut-out on a face: a chunky emissive core showing through a dark framed window, split by `ribs` dark bars.
 *  face 'z+' / 'z-': a side face (l along x, h along y); 'y': a top face (l along x, h along z); 'x+' / 'x-': an end
 *  face (l along z, h along y). d: frame depth. */
export function win(B: Bld, kit: Kit, glow: MatLike, x: number, y: number, z: number, l: number, h: number, face: 'z+' | 'z-' | 'y' | 'x+' | 'x-', ribs = 1, d = h * 0.32): void {
  const sg = face.endsWith('-') ? -1 : 1;
  const put = (u: number, v: number, n: number, lu: number, lv: number, ln: number, mat: MatLike) =>
    face === 'y' ? bx(B, mat, x + u, y + n, z + v, lu, ln, lv)
      : face[0] === 'x' ? bx(B, mat, x + sg * n, y + v, z + u, ln, lv, lu)
        : bx(B, mat, x + u, y + v, z + sg * n, lu, lv, ln);
  const t = h * 0.2;
  put(0, 0, 0, l, h, d, glow);
  for (const s of [-1, 1]) {
    put(0, (s * (h + t)) / 2, d * 0.3, l + t * 2, t, d * 1.2, kit.trim);
    put((s * (l + t)) / 2, 0, d * 0.3, t, h, d * 1.2, kit.trim);
  }
  for (let i = 1; i <= ribs; i++) put(-l / 2 + (l * i) / (ribs + 1), 0, d * 0.25, t * 0.8, h, d, kit.trim);
}

/** Sensor / scope: a rounded tube along +X on a dark riser, a deep hood and a glowing iris with a dark pupil. Centred. */
export function scope(B: Bld, kit: Kit, x: number, y: number, z: number, R: number, len: number, iris: MatLike = kit.rail, seg = 10): void {
  cbox(B, kit.trim, x - len * 0.12, y - R * 1.0, z, len * 0.42, R * 1.2, R * 1.1, R * 0.2);
  B.lathe(kit.hull2, [[0, 0], [R * 0.9, len * 0.1], [R * 0.9, len * 0.72], [R * 1.12, len * 0.78], [R * 1.12, len], [R * 0.82, len], [R * 0.82, len - R * 0.4]], [x - len / 2, y, z], 'x', seg);
  B.lathe(iris, [[0, 0], [R * 0.82, 0], [R * 0.82, R * 0.1], [0, R * 0.1]], [x + len / 2 - R * 0.42, y, z], 'x', seg);
}

/** Cable / hose from a to b bowing by `bow` (an offset of the curve's middle), n strut segments. */
export function cable(B: Bld, mat: MatLike, a: V3, b: V3, rad: number, bow: V3, n = 5, seg = 6): void {
  const m: V3 = [(a[0] + b[0]) / 2 + bow[0] * 2, (a[1] + b[1]) / 2 + bow[1] * 2, (a[2] + b[2]) / 2 + bow[2] * 2];
  let prev = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const q: V3 = [0, 1, 2].map((k) => u * u * a[k] + 2 * u * t * m[k] + t * t * b[k]) as V3;
    B.strut(mat, prev, q, rad, rad, seg);
    prev = q;
  }
}

/** Annulus around an axis centred at (x, y, z): inner Ri, outer Ro, thickness t. */
export function ring(B: Bld, mat: MatLike, x: number, y: number, z: number, Ri: number, Ro: number, t: number, seg = 16, axis: 'x' | 'y' | 'z' = 'x'): void {
  const at: V3 = axis === 'x' ? [x - t / 2, y, z] : axis === 'y' ? [x, y - t / 2, z] : [x, y, z - t / 2];
  B.lathe(mat, Ri > 0 ? [[Ri, 0], [Ro, 0], [Ro, t], [Ri, t], [Ri, 0]] : [[0, 0], [Ro, 0], [Ro, t], [0, t]], at, axis, seg);
}

/** Rounded drum along an axis from (x, y, z), length l, radius R, chamfered rims e. */
export function drum(B: Bld, mat: MatLike, x: number, y: number, z: number, R: number, l: number, seg = 16, axis: 'x' | 'y' | 'z' = 'x', e = Math.min(R, l) * 0.2): void {
  B.lathe(mat, [[0, 0], [R - e, 0], [R, e], [R, l - e], [R - e, l], [0, l]], [x, y, z], axis, seg);
}

/** Detail tier of this weapon from the carrying unit's size class: big units mount many weapons on dense hulls, so
 *  their weapons trade round-part segments and small extras (cables, ribs, extra cut-outs) for the triangle budget
 *  (S1 <= 10k, S2..S5 <= 30k per unit). The size class is recovered from the housing radius (r = weaponD x
 *  unitScale(S) / 2; weapons are never class-shrunk, so it is exact). Sets the builders' segK once. */
export function detail(C: WCtx): number {
  if (C.dl !== undefined) return C.dl;
  const k = (2 * C.r) / weaponD(C.mod);
  let S = 1, err = Infinity;
  for (let s = 1; s <= 5; s++) {
    const e = Math.abs(unitWeaponScale(s) - k);
    if (e < err) { err = e; S = s; }
  }
  C.dl = S >= 5 ? 2 : S >= 3 ? 1 : 0;
  const sk = C.dl === 2 ? 0.5 : C.dl ? 0.6 : 1;
  for (const B of [C.b, C.p, C.rc, C.sp, C.action, C.second]) B.segK = sk;
  return C.dl;
}

/** Cast gun housing. The receiver neck is narrow enough to see past the
 *  cheeks, which flare over the bearings and sweep in toward the mantlet.
 *  Coordinates run from the rear plug to the face of the cast breech. */
function castReceiver(C: WCtx, l: number, w: number, h: number, lv: number, fwd: number, sensorZ: number): void {
  const { p, r, kit } = C;
  const heavy = lv === 2, light = lv === 0, twin = C.nb > 1;
  const n = geoDetail() >= 1 ? 14 : 10;
  const section = (x: number, y: number, height: number, width: number) =>
    rbox(l * (x - 0.62), h * y, 0, h * height, w * width, n, light ? 2.35 : 2.88);
  // Round rear locking lug and a visible dark waist between two castings.
  sloft(p, kit.trim, [
    section(-0.066, -0.051, 0.236, 0.275), section(0.078, -0.015, 0.41, 0.54),
    section(0.42, 0, 0.48, 0.633), section(0.73, 0, 0.403, 0.509),
    section(1.04, 0, 0.318, twin ? 0.48 : 0.277),
  ]);
  sloft(p, kit.hull2, [
    section(-0.039, 0, 0.263, 0.38), section(0.038, 0.058, 0.432, 0.637),
    section(0.145, 0.093, 0.529, 0.717), section(0.241, 0.072, 0.521, 0.681),
    section(0.297, 0.009, 0.464, 0.603),
  ]);
  sloft(p, kit.hull, [
    section(0.313, 0.038, 0.473, 0.64), section(0.399, 0.113, 0.548, 0.676),
    section(0.55, 0.087, 0.556, 0.599), section(0.773, 0.041, 0.412, 0.49),
    section(0.988, 0, 0.337, twin ? 0.456 : 0.312),
  ]);
  // Broad crown curving down to a wedge over the recoil slide.
  sloft(p, kit.panel, [
    section(0.344, 0.51, 0.117, 0.305), section(0.436, 0.545, 0.176, 0.451),
    section(0.601, 0.512, 0.173, 0.439), section(0.769, 0.399, 0.084, 0.247),
  ]);
  if (C.mod.visual === 'cannon') {
    // A machined flat on the crown retains the calibre stamp.
    const x = -l * 0.127;
    cbox(p, kit.panel, x, h * 0.67, 0, l * 0.269, h * 0.122, w * 0.424, h * 0.045);
    stencil(p, kit.trim, calibreMm(C.mod), x, h * 0.735, 0, l * 0.091, true);
  }
  const rear = -l * 0.689;
  drum(p, kit.metal, rear - h * 0.12, 0, 0, h * 0.249, h * 0.331, 12);
  ring(p, kit.trim, rear - h * 0.117, 0, 0, h * 0.1, h * 0.26, h * 0.072, 12);
  const tip = (heavy ? 1.027 : light ? 0.93 : 0.97) + 0.126 * fwd;
  for (const s of [-1, 1]) {
    // The side plates lean over the bearing. The widest section is abaft
    // the axis, leaving a triangular opening between shield and tube.
    const shield = (x: number, y: number, z: number, height: number, width: number) =>
      rbox(l * (x - 0.62), h * y, s * w * z, h * height, w * width, 10, 2.91)
        .map(([a, b, c]): V3 => [a - b * 0.292, b, c - s * b * 0.245]);
    sloft(p, kit.hull2, [
      shield(0.167, -0.108, 0.542, 0.169, 0.17),
      shield(0.37, -0.074, 0.726, 0.368, 0.253),
      shield(0.65, -0.064, 0.741, 0.42, 0.243),
      shield(0.9, -0.122, 0.686, 0.234, 0.13),
      shield(tip, -0.183, 0.527, 0.097, 0.062),
    ]);
    sloft(p, kit.hull, [
      shield(0.26, 0.085, 0.653, 0.128, 0.198),
      shield(0.401, 0.13, 0.803, 0.353, 0.243),
      shield(0.583, 0.144, 0.816, 0.391, 0.232),
      shield(0.761, 0.063, 0.791, 0.294, 0.189),
      shield(tip - 0.026, -0.107, 0.552, 0.094, 0.068),
    ]);
    if (light) continue;
    const z = s * w * 0.747;
    // Heat sink seated on the plateau of the shoulder rather than decals
    // on the sides of the casting. The underside strut braces the prow.
    jacket(p, kit.trim, -l * 0.225, -l * 0.031, h * 0.459, z, h * 0.123, w * 0.257);
    if (geoDetail() >= 1) for (let i = 0; i < 4; i++) {
      bx(p, kit.metal, l * (i * 0.04 - 0.198), h * 0.52, z, l * 0.019, h * 0.062, w * 0.188, [0, 0, 0.31]);
    }
    p.strut(kit.metal, [l * 0.026, -h * 0.18, s * w * 0.322], [l * (tip - 0.67), -h * 0.159, s * w * 0.532], h * 0.084, h * 0.067, 8);
  }
  if (light) return;
  // Embedded optical head between the left shoulder and breech.
  const sx = -l * 0.367, sz = sensorZ * w * 0.39;
  jacket(p, kit.trim, sx - r * 0.104, sx + r * 0.255, h * 0.487, sz, h * 0.286, w * 0.303);
  scope(p, kit, sx, h * 0.638, sz, r * 0.077, r * 0.318, kit.glass);
}

/** Pitch-local body shared by projectors and conventional guns. Keep
 *  elevation about the same trunnions as the traverse cradle below. */
export function mechHousing(C: WCtx, l: number, w: number, h: number, fwd = 1.05, sensorZ = -1): number {
  const { p, kit, r, y0 } = C;
  detail(C);
  const lv = C.arm < 0.34 ? 0 : C.arm < 0.67 ? 1 : 2;
  if (lv < 2) { l *= lv ? 0.85 : 0.62; w *= lv ? 0.8 : 0.55; h *= lv ? 0.85 : 0.65; }
  C.mh = { l, w, h, lv };
  C.acc = true;
  if (['gun', 'shotgun', 'sniper', 'flak', 'cannon', 'gauss', 'mortar', 'artillery', 'gatling'].includes(C.mod.visual)) {
    castReceiver(C, l, w, h, lv, fwd, sensorZ);
    return y0 + h;
  }
  // Power core, rear annular coupler and coolant manifold. The exposed
  // waist breaks up the profile between the two clamshell castings.
  const fine = geoDetail() >= 1, n = fine ? 16 : 10;
  const optical = C.mod.visual === 'laser' || C.mod.visual === 'heatray';
  const twin = C.nb > 1;
  const throat = twin ? 0.661 : optical ? 0.368 : 0.503;
  const section = (x: number, y: number, rh: number, rw: number) =>
    rbox(x * l, y * h, 0, rh * h, rw * w, n, 2.56);
  sloft(p, kit.trim, [
    section(-0.672, 0, 0.27, 0.34), section(-0.452, -0.025, 0.426, 0.578),
    section(-0.077, -0.041, 0.432, 0.558), section(0.37, 0, 0.328, throat),
  ]);
  sloft(p, kit.hull2, [
    section(-0.635, 0.036, 0.36, 0.393), section(-0.576, 0.053, 0.462, 0.578),
    section(-0.414, 0.065, 0.518, 0.695), section(-0.333, 0.042, 0.449, 0.623),
  ]);
  sloft(p, kit.hull, [
    section(-0.294, 0.017, 0.419, 0.608), section(-0.238, 0.052, 0.528, 0.686),
    section(-0.096, 0.063, 0.53, 0.612), section(0.127, 0.032, 0.406, throat + 0.081),
    section(0.35, 0, 0.282, throat),
  ]);
  drum(p, kit.joint, -l * 0.738, 0, 0, h * 0.293, l * 0.144, 16);
  ring(p, kit.metal, -l * 0.663, 0, 0, h * 0.208, h * 0.346, l * 0.049, 16);
  if (!lv) return y0 + h;

  // Raised, tapered arc guards either side of the core. Across the rear
  // opening, the insulated return lead is visible from directly overhead.
  for (const s of [-1, 1]) {
    const arm = (x: number, y: number, z: number, height: number, width: number) =>
      rbox(l * x, h * y, s * w * z, h * height, w * width, fine ? 12 : 8, 2.64);
    const end = 0.32 + fwd * (optical ? 0.22 : 0.12);
    sloft(p, kit.hull2, [
      arm(-0.478, -0.088, 0.501, 0.162, 0.136), arm(-0.267, -0.036, 0.76, 0.373, 0.189),
      arm(-0.033, 0, 0.867, 0.471, 0.193), arm(0.131, 0.016, 0.829, 0.412, 0.181),
      arm(end, -0.157, twin ? 0.684 : 0.551, 0.117, 0.073),
    ]);
    sloft(p, kit.panel, [
      arm(-0.361, 0.251, 0.693, 0.069, 0.094), arm(-0.176, 0.335, 0.789, 0.186, 0.162),
      arm(-0.024, 0.274, 0.818, 0.225, 0.215), arm(0.132, 0.245, 0.761, 0.154, 0.176),
      arm(end * 0.805, 0.001, twin ? 0.689 : 0.569, 0.068, 0.073),
    ]);
    if (!fine) continue;
    cable(p, kit.joint, [-l * 0.673, h * 0.11, s * h * 0.231],
      [-l * 0.165, h * 0.094, s * w * 0.861], h * 0.063,
      [0, h * 0.125, s * w * 0.438], 8);
    const z = s * w * 0.82;
    for (let i = 0; i < 4; i++) {
      bx(p, kit.trim, (i * 0.041 - 0.152) * l, (0.519 - i * 0.007) * h,
        z, l * 0.023, 0.052 * h, 0.174 * w, [0, 0, 0.42]);
    }
  }
  // Offset rangefinder with a sloped roof and protected glass.
  const z = w * sensorZ * 0.234;
  sloft(p, kit.hull2, [[-0.513, 0.46, 0.137], [-0.354, 0.584, 0.169],
    [-0.205, 0.553, 0.112]].map(([x, y, rh]) => rbox(x * l, y * h, z, rh * h, h * 0.182, 12, 2.85)));
  scope(p, kit, -l * 0.358, h * 0.644, z, h * 0.118, l * 0.324, kit.glass);
  return y0 + h;
}

/** After a family built a mechHousing weapon: trunnion near the ring centre, a yoke under it (a dark base narrower
 *  than the turret, two layered pylons up to the trunnion outside the side pods, round trunnion drums with steel
 *  hubs, a metal axle). */
export function finishHousing(C: WCtx): void {
  if (!C.mh) return;
  const { b, kit, r, y0 } = C, { l, w, h, lv } = C.mh;
  const py = y0 + h * 0.6 + (lv ? 0 : r * 0.12), px = l * 0.12, zp = w * 0.62 + r * (lv === 2 ? 0.33 : lv ? 0.24 : 0.12);
  C.t.pitch.position.set(px, py, 0);
  // light mounts: two thin pylons straight off the ring, no base; heavier ones a dark base under the yoke
  if (lv) shell(b, kit.trim, [[-r * 0.6, r * 0.55, r * 0.45, h * 0.3], [r * 0.5, r * 0.55, r * 0.45, h * 0.3]].map(([x, a, c, d]) => [x * (lv === 2 ? 1 : 0.8), a * (lv === 2 ? 1 : 0.8), c * (lv === 2 ? 1 : 0.8), d]) as Station[], y0);
  const pt = lv === 2 ? r * 0.1 : lv ? r * 0.08 : r * 0.05, yb = lv ? y0 + h * 0.25 : y0, TR = r * (lv === 2 ? 0.15 : lv ? 0.12 : 0.075);
  for (const s of [-1, 1]) {
    cbox(b, kit.hull2, px, (yb + py) / 2, s * zp, r * (lv ? 0.4 : 0.26), py - yb + r * 0.1, pt, r * 0.02);
    // outer layer: a light plate offset down and back, tapered
    if (lv && (C.dl ?? 0) < 2) cbox(b, kit.panel, px - r * 0.05, yb + (py - yb) * 0.4, s * (zp + pt * 0.6), r * (lv === 2 ? 0.34 : 0.28), (py - yb) * 0.7, pt * 0.4, pt * 0.15, undefined, 0.7);
    // trunnion drum with a steel hub
    const zc = s * (zp + pt * 0.5);
    if ((C.dl ?? 0) < 2) drum(b, kit.trim, px, py, zc - (s > 0 ? 0 : pt * 0.9), TR, pt * 0.9, 10, 'z');
    ring(b, kit.joint, px, py, zc + s * pt * 0.92, 0, TR * 0.55, pt * 0.12, 10, 'z');
  }
  b.cylb(kit.metal, r * 0.11, zp * 2 + r * 0.06, r * 0.02, [px, py, -zp - r * 0.03], 'z', 12);
}

// Stencil digits use flat strokes in the existing paint batch. No per-gun texture or extra
// decal draw call, and the entire stencil drops out of the distant geometry.
const strokes = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgecd', 'abc', 'abcdefg', 'abcdfg'];
const ink = new THREE.PlaneGeometry();
export function stencil(B: Bld, mat: MatLike, number: number, x: number, y: number, z: number, h: number, roof = false) {
  if (geoDetail() < 1) return;
  const label = String(Math.round(number));
  const segments = [[0, 0.43], [0.225, 0.22], [0.225, -0.22], [0, -0.43], [-0.225, -0.22], [-0.225, 0.22], [0, 0]];
  for (let i = 0; i < label.length; i++) {
    for (const stroke of strokes[Number(label[i])]) {
      const [dx, dy] = segments[stroke.charCodeAt(0) - 97];
      const sx = x + h * (dx + (i - (label.length - 1) / 2) * 0.77);
      const at: V3 = roof ? [sx, y, z - dy * h] : [sx, y + dy * h, z];
      B.g(ink, mat, mtx(at, [roof ? -Math.PI / 2 : 0, 0, 0], dx ? [h * 0.14, h * 0.28, 1] : [h * 0.58, h * 0.14, 1]));
    }
  }
}
