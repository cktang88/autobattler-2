// Kinetic guns: machine guns (pintle nests, ball mounts), autocannons (low wedges, quad AA cradles), scatterguns,
// gatlings (fork mounts with thin clamped barrel clusters + ammo drum), tank cannons (carousel feeds, angular wedges, paired slides, siege
// casemates), gauss (square coil barrels), sniper (open long rifle), rails (twin glowing prongs), flak and point defence.

import { calibreMm } from '../../render/weaponsize.ts';
import type { MatLike } from '../materials.ts';
import { geoDetail, sec8, type V3 } from '../geo.ts';
import { accent, band, ball, barrel, bx, cable, capsule, cbox, drum, ring, jacket, detail, stencil, mechHousing, plinth, shell, sloft, rbox, type Station, type WCtx } from './wkit.ts';

export function buildGun(C: WCtx): void {
  const v = C.mod.visual;
  if (v === 'gatling') return gatling(C);
  if (v === 'shotgun') return scatter(C);
  if (v === 'pointdef') return pointDefence(C);
  if (v === 'flak') return flak(C);
  if (v === 'cannon') return C.tier >= 4 ? siegeCasemate(C) : C.nb >= 2 ? paired120(C) : calibreMm(C.mod) < 100 ? carousel75(C) : tank120(C);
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
// the unit's main gun is only a little longer than the family default (barrel length follows the bore, see barrel())
const mainLen = (C: WCtx, base: number, _k = 1, _cap = 3.0) => (C.mainL > 0 ? base * 1.15 : base);

const zs = (n: number, gap: number) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * gap);

/** MG nest: octagonal pedestal, receiver, slanted gun shield, ammo can. */
function pintle(C: WCtx) {
  const { b, p, rc, kit, r, y0, nb } = C;
  const R = C.bore;
  plinth(C, 0.72, 0.26);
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
  mechHousing(C, r * 1.5, r * 0.66, r * 0.62, 0.7);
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
  mechHousing(C, r * 1.6, r * 0.72, h, 0.8);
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
  C.t.rate = 0.18 + (1 - C.c) * 0.1;
}

/** Quad AA: central drum, two side cradles with stacked barrels, search radar at the back. */
function quadAA(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const R = C.bore;
  plinth(C, 0.6, 0.58);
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
  plinth(C, 0.75, 0.26);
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
  plinth(C, 0.7, 0.58);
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
  plinth(C, 0.8, 0.3);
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
  plinth(C, 0.72, 0.24);
  for (const s of [-1, 1]) cbox(b, kit.trim, -r * 0.05, y0 + r * 0.42, s * (ro + r * 0.2), r * 0.5, r * 0.5, r * 0.12, r * 0.04);
  C.t.pitch.position.set(-r * 0.05, y0 + r * 0.5, 0);
  // receiver drum (pitches with the barrels)
  // octagonal armoured receiver (pitches with the barrels) and a shroud over the rear of the barrel cluster
  jacket(p, kit.panel, -r * 0.5, r * 0.3, 0, 0, (ro + r * 0.06) * 2, (ro + r * 0.1) * 2, 0.92);
  jacket(rc, kit.trim, r * 0.36, r * 0.36 + len * 0.38, 0, 0, (ro + r * 0.02) * 2, (ro + r * 0.02) * 2, 0.94);
  bx(rc, kit.glow, r * 0.36 + len * 0.19, ro * 0.6, ro + r * 0.02, len * 0.26, r * 0.03, r * 0.02);
  if (big) {
    // linkless ammo drum behind the receiver, with a feed/return chute arching over it
    p.cylb(kit.hull, ro * 1.05, r * 0.75, r * 0.06, [-r * 1.22, 0, 0], 'x', 10);
    band(p, kit.trim, -r * 0.85, 0, 0, ro * 1.1, r * 0.06, 10);
    cbox(p, kit.trim, -r * 0.62, ro * 1.0, 0, r * 0.5, r * 0.12, r * 0.22, r * 0.03);
    accent(C, -r * 0.85, ro * 1.07, 0, r * 0.4, r * 0.14, undefined, p);
  } else {
    p.cylb(kit.hull, r * 0.3, r * 0.26, r * 0.05, [-r * 0.2, 0, -(ro + r * 0.06)], '-z', 10);
    bx(p, kit.trim, -r * 0.02, -r * 0.12, -(ro + r * 0.01), r * 0.28, r * 0.12, r * 0.1);
    accent(C, -r * 0.25, ro + r * 0.04, 0, r * 0.45, r * 0.12, undefined, p);
  }
  // fixed front bearing collar (recoils)
  rc.lathe(kit.trim, [[0, 0], [ro, 0], [ro, r * 0.1], [0, r * 0.1]], [r * 0.25, 0, 0], 'x', 10);
  C.spin('x', [r * 0.33, 0, 0]);
  sp.cyl(kit.trim, ro * 0.95, ro * 0.95, r * 0.08, [0, 0, 0], 'x', n); // rear barrel carrier
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; sp.cyl(kit.metal, rb, rb, len, [0, Math.sin(a) * cr, Math.cos(a) * cr], 'x', 5); }
  sp.cyl(kit.trim, cr * 0.42, cr * 0.42, len * 0.84, [0, 0, 0], 'x', 6); // central spindle
  sp.cyl(kit.steel, ro * 0.92, ro * 0.92, r * 0.05, [len * 0.42, 0, 0], 'x', n); // mid clamp
  sp.cyl(kit.steel, ro, ro, r * 0.1, [len * 0.8, 0, 0], 'x', 10); // muzzle clamp; the barrels stick out past it
  C.muzzle(r * 0.33 + len + r * 0.04, 0, 0);
  C.t.rate = 0.07;
}

const tankCommon = (C: WCtx, roofY: number, cx: number, cz: number) => {
  const { b, kit, r } = C;
  b.lathe(kit.trim, [[0, 0], [r * 0.17, 0], [r * 0.15, r * 0.1], [0, r * 0.12]], [cx, roofY - 0.002, cz], 'y', 8);
  bx(b, kit.glass, cx + r * 0.15, roofY + r * 0.05, cz, r * 0.03, r * 0.05, r * 0.12);
};

/** A moving breech between fixed guides at the back of the trunnion.
 *  Keep the bases inside the receiver so the action remains supported
 *  throughout its stroke, including while the gun is elevated. */
function breechGate(C: WCtx) {
  const { p, action, kit } = C;
  const { l, w, h } = C.mh!;
  const rear = -0.706 * l, heavy = C.tier >= 4;
  C.travel = [0, -(heavy ? 0.448 : 0.347) * h, 0];
  cbox(action, kit.hull2, rear - h * 0.154, h * 0.061, 0, h * 0.31, h * 0.736, w * 0.663, h * 0.081);
  drum(action, kit.joint, rear - h * 0.398, h * 0.041, 0, h * 0.242, h * 0.129, 16);
  drum(action, kit.trim, rear - h * 0.412, h * 0.041, 0, h * 0.169, h * 0.042, 14);
  for (const s of [-1, 1]) {
    const z = s * w * 0.347;
    cbox(p, kit.hull, rear + l * 0.035, -h * 0.066, z, l * 0.211, h * 0.824, w * 0.154, h * 0.064);
    drum(p, kit.metal, rear - h * 0.264, -h * 0.602, z, h * 0.066, h * 0.937, 12, 'y');
    if (geoDetail() < 1) continue;
    drum(action, kit.trim, rear - h * 0.265, h * 0.028, z, h * 0.105, h * 0.242, 12, 'y');
    const lug = -l * 0.487;
    cable(p, kit.joint, [rear, h * 0.21, z], [lug, h * 0.32, s * w * 0.448],
      h * 0.039, [0, h * 0.277, s * w * 0.198], 6);
    // Offset lift eye anchored across the two rear shoulders.
    for (const x of [-0.462, -0.354]) {
      drum(p, kit.trim, l * x, h * 0.389, s * w * 0.337, h * 0.064, h * 0.208, 10, 'y');
    }
    drum(p, kit.joint, -l * 0.473, h * 0.588, s * w * 0.337, h * 0.046, l * 0.13, 12);
  }
}

/** The socket and rammer share the same reference on all four guns. Only
 * the traverse yoke stays on the deck. Plates, sights and feed elevate. */
function cannonFrame(C: WCtx, length: number, width: number, height: number) {
  detail(C);
  const { r, p, kit } = C;
  C.acc = true;
  C.mh = { l: length * r, w: width * r, h: height * r, lv: C.tier === 2 ? 1 : 2 };
  breechGate(C);
  // Normalised longitudinal stations: x, centre y/z, half-height, base
  // half-width. The shoulder is cut back and the roof recedes aft.
  type Section = [number, number, number, number, number];
  const plate = (material: MatLike, ...sections: Section[]) => {
    p.loft(material, sections.map(([x, y, z, h, w]) =>
      sec8(x * r, w * r * .75, w * r, w * r * .68,
        (y - h) * r, (y - h * .64) * r, (y + h * .37) * r, (y + h) * r)
        .map(([a, b, c]): V3 => [a - (b - y * r) * .32, b, c + z * r])));
  };
  // Thermal channel, shielded daylight channel and raised visor on a
  // short traverse bearing. The return cable disappears through the roof.
  const sight = (x: number, y: number, z: number, size: number) => {
    const k = size * r;
    x *= r; y *= r; z *= r;
    drum(p, kit.trim, x, y - k * .58, z, k * .96, k * .86, 14, 'y');
    ring(p, kit.fitting, x, y + .18 * k, z, .86 * k, k, k * .15, 14, 'y');
    jacket(p, kit.hull2, x - k, x + k, y + .85 * k, z, 1.24 * k, 1.91 * k);
    jacket(p, kit.panel, x - .87 * k, x + 1.19 * k, y + 1.4 * k, z, .24 * k, 1.92 * k);
    bx(p, kit.trim, x + k, y + .8 * k, z, .17 * k, .89 * k, 1.57 * k);
    bx(p, kit.glass, x + 1.09 * k, y + .8 * k, z + .303 * k, .043 * k, .61 * k, .769 * k);
    if (geoDetail() < 1) return;
    drum(p, kit.steel, x + 1.054 * k, y + .8 * k, z - .399 * k, .273 * k, .116 * k, 10);
    ring(p, kit.glass, x + 1.176 * k, y + .8 * k, z - .399 * k, 0, .207 * k, .031 * k, 10);
    cable(p, kit.trim, [x - .864 * k, y + .783 * k, z], [x - 1.32 * k, y - .6 * k, z],
      .088 * k, [-.43 * k, .173 * k, 0]);
  };
  const hatch = (x: number, y: number, z: number, l: number, w: number, stamp = false) => {
    if (geoDetail() < 1) return;
    x *= r; y *= r; z *= r; l *= r; w *= r;
    cbox(p, kit.trim, x, y - r * .023, z, l, r * .093, w, .017 * r);
    cbox(p, kit.panel, x, y + r * .023, z, l * .934, r * .034, w * .91, .011 * r);
    for (const s of [-1, 1]) {
      p.cyl(kit.fitting, r * .017, r * .017, l * .197,
        [x + (s * .274 - .099) * l, y + r * .028, z + w * .447], 'x', 8);
      p.cyl(kit.trim, r * .018, r * .018, .011 * r,
        [x + s * l * .362, y + r * .034, z - w * .326], 'y', 6);
    }
    if (stamp) stencil(p, kit.trim, calibreMm(C.mod), x, y + r * .042, z, Math.min(l * .359, w * .516), true);
    else {
      bx(p, kit.trim, x, y + .043 * r, z, l * .649, r * .008, w * .587);
      for (let i = -2; i <= 2; i++) bx(p, kit.metal, x + i * l * .125, y + .054 * r, z,
        .063 * l, r * .03, w * .553, [0, 0, -.442]);
    }
  };
  return { plate, sight, hatch };
}

/** Autoloader: the ammunition carousel hangs to port, balanced by the
 * panoramic head on a high narrow shoulder. A light exposed gun cradle. */
function carousel75(C: WCtx) {
  const { p, rc, kit, r } = C;
  const R = Math.min(C.bore, r * .091);
  const { plate, sight, hatch } = cannonFrame(C, 1.31, .575, .519);
  plate(kit.mech, [-.935, 0, 0, .168, .236], [-.62, .03, 0, .249, .342],
    [-.024, 0, 0, .249, .424], [.317, 0, 0, .177, .256]);
  plate(kit.hull, [-.832, .059, .078, .162, .225], [-.641, .12, .139, .247, .284],
    [-.19, .095, .185, .271, .342], [.243, .049, .234, .167, .176]);
  // Transverse feed drum and an armoured arc over the feed pawls.
  const x = -.419 * r;
  drum(p, kit.trim, x, 0, -.702 * r, .384 * r, .545 * r, 16, 'z');
  drum(p, kit.hull2, x, 0, -.735 * r, .335 * r, .344 * r, 16, 'z');
  ring(p, kit.fitting, x, 0, -.724 * r, r * .189, r * .303, .044 * r, 16, 'z');
  drum(p, kit.trim, x, 0, -.761 * r, .148 * r, .096 * r, 10, 'z');
  plate(kit.hull2, [-.812, .137, -.481, .083, .144], [-.558, .281, -.492, .149, .261],
    [-.261, .281, -.492, .149, .261], [.007, .125, -.416, .107, .154]);
  hatch(-.41, .43, -.482, .296, .25);
  sight(-.317, .346, .228, .16);
  jacket(p, kit.hull2, -.11 * r, .52 * r, 0, 0, R * 4.3, R * 4.372, .74);
  drum(p, kit.trim, .143 * r, R * 1.54, 0, R * .624, .443 * r, 12);
  drum(rc, kit.steel, .386 * r, R * 1.54, 0, R * .385, .353 * r, 10);
  ring(rc, kit.mech, .722 * r, 0, 0, R, R * 1.81, R * .617);
  barrel(C, rc, { cap: 32, len: mainLen(C, C.D * 1.363), rad: R, x0: r * .12 });
  C.t.shot = 'shell';
  C.t.rate = 1;
}

/** Low tank turret. A butterfly-shaped pair of long cheeks leaves the
 * mantlet recessed. The single bustle carries a removable magazine. */
function tank120(C: WCtx) {
  const { p, rc, kit, r } = C;
  const R = Math.min(C.bore, r * .113);
  const { plate, sight, hatch } = cannonFrame(C, 1.959, .829, .53);
  plate(kit.mech, [-1.39, .011, 0, .167, .41], [-1.16, .012, 0, .222, .641],
    [-.31, .017, 0, .266, .763], [.315, 0, 0, .215, .527], [.617, 0, 0, .174, .297]);
  plate(kit.hull2, [-1.333, .079, .048, .152, .449], [-1.246, .081, .064, .206, .62],
    [-.872, .081, .064, .206, .62], [-.753, .039, 0, .184, .447]);
  hatch(-1.041, .287, .071, .349, .716);
  plate(kit.hull, [-.84, .144, 0, .132, .47], [-.558, .175, 0, .191, .564],
    [.039, .175, 0, .191, .513], [.52, .109, 0, .087, .317]);
  for (const s of [-1, 1]) {
    plate(kit.hull2, [-.804, .028, s * .531, .154, .15], [-.48, .023, s * .619, .244, .257],
      [-.027, .018, s * .631, .239, .28], [.701, .019, s * .327, .126, .116]);
    plate(kit.hull, [-.598, .159, s * .588, .113, .211], [-.281, .173, s * .62, .164, .274],
      [.081, .16, s * .589, .121, .247], [.638, .072, s * .318, .065, .147]);
    plate(kit.hull2, [-.39, .241, s * .583, .061, .145], [-.22, .292, s * .589, .079, .191],
      [.055, .241, s * .565, .059, .159], [.429, .145, s * .401, .033, .087]);
    p.strut(kit.joint, [-.109 * r, .222 * r, s * .78 * r], [.469 * r, .116 * r, s * .521 * r], .028 * r, .016 * r, 8);
    if (geoDetail() >= 1) {
      // Outboard smoke dischargers sit in the seam between bustle and cheek.
      for (const dx of [-.732, -.644, -.556]) {
        p.strut(kit.trim, [dx * r, .124 * r, s * .569 * r],
          [(dx + .034) * r, .27 * r, s * .765 * r], .049 * r, .047 * r, 9);
      }
    }
  }
  hatch(-.235, .366, .074, .441, .408, true);
  sight(-.61, .323, -.397, .139);
  drum(p, kit.trim, -.54 * r, .314 * r, .362 * r, .171 * r, .072 * r, 16, 'y');
  drum(p, kit.hull2, -.54 * r, .368 * r, .362 * r, .148 * r, .057 * r, 16, 'y');
  jacket(p, kit.mech, -.591 * r, -.462 * r, .43 * r, .382 * r, .048 * r, .043 * r);
  if (geoDetail() >= 1) {
    for (const s of [-1, 1]) {
      cable(p, kit.fitting, [-.38 * r, .289 * r, s * .302 * r], [.24 * r, .219 * r, s * .265 * r],
        .014 * r, [0, .154 * r, s * .054 * r], 7);
    }
  }
  const len = mainLen(C, C.D * 1.776);
  jacket(rc, kit.hull2, .212 * r, .961 * r, 0, 0, R * 3.697, R * 4.06, .719);
  const tube = barrel(C, rc, { cap: 34, len, rad: R, x0: r * .12 });
  cbox(rc, kit.trim, r * .12 + tube * .93, R * .945, 0, R * 1.24, R * .37, R * .58, R * .1);
  C.t.shot = 'shell';
  C.t.rate = 1.2;
}

/** Independent parallel gun modules coupled only at the rear crosshead.
 * The deep open centre channel exposes the elevation spindle. */
function paired120(C: WCtx) {
  const { p, rc, kit, r } = C;
  const R = Math.min(C.bore, r * .119), gap = r * .814;
  const { plate, sight, hatch } = cannonFrame(C, 1.572, .869, .566);
  plate(kit.mech, [-1.144, 0, 0, .191, .35], [-.871, 0, 0, .269, .674], [-.34, 0, 0, .166, .622]);
  plate(kit.hull, [-1.06, .159, 0, .119, .387], [-.887, .168, 0, .17, .628], [-.47, .105, 0, .117, .533]);
  sight(-.72, .281, 0, .154);
  for (const s of [-1, 1]) {
    const z = s * .407;
    plate(kit.hull2, [-.958, .014, z, .152, .256], [-.688, .047, z, .246, .343],
      [.004, .047, z, .246, .321], [.358, .018, z, .163, .237]);
    plate(kit.hull, [-.829, .196, z, .109, .22], [-.601, .217, z, .143, .288],
      [-.153, .217, z, .143, .26], [.253, .112, z, .084, .186]);
    hatch(-.384, .36, z, .403, .298, s === 1);
    drum(p, kit.trim, -.77*r, .073*r, s*.691*r, .134*r, .571*r, 12);
    drum(p, kit.steel, -.295*r, .073*r, s*.691*r, .061*r, .443*r, 10);
  }
  // Two separate oval slides leave an open groove between the barrels.
  for (const z of zs(2, gap)) {
    sloft(p, kit.hull2, [[-0.11, 1.68, 1.74], [0.26, 1.91, 1.96], [0.47, 1.82, 1.65],
      [0.63, 1.54, 1.42], [0.75, 1.34, 1.37]].map(([x, ry, rz]) =>
      rbox(r * x, 0, z, R * ry, R * rz, 12, 2.67)));
    const slide = z > 0 ? C.second : rc;
    band(slide, kit.metal, r * 0.761, 0, z, R * 1.298, r * 0.132, 16);
    // Telescoping recuperators on the outside shoulders, below the sight.
    const side = z + Math.sign(z) * R * 1.163;
    drum(p, kit.trim, r * 0.153, R * 0.952, side, R * 0.447, r * 0.393, 12);
    drum(slide, kit.joint, r * 0.42, R * 0.952, side, R * 0.217, r * 0.421, 12);
    slide.strut(kit.hull2, [r * 0.82, R * 0.952, side], [r * 0.82, R * 0.413, z + Math.sign(z) * R * 0.888],
      R * 0.293, R * 0.387, 12);
    barrel(C, slide, { cap: 24, len: mainLen(C, C.D * 1.4, 0.68), rad: R, x0: r * 0.1, z });
  }
  C.t.shot = 'shell';
  C.t.rate = 0.9;
}

/** Siege casemate. A tall aft magazine shifts away from the recuperators.
 * The exposed rammer rails flank a clear inspection well on the roof. */
function siegeCasemate(C: WCtx) {
  const { p, rc, kit, r } = C;
  const R = Math.min(C.bore, r * .175);
  const { plate, sight, hatch } = cannonFrame(C, 1.924, .815, .694);
  plate(kit.mech, [-1.411, .045, 0, .241, .34], [-1.12, .075, 0, .369, .599],
    [-.346, .041, 0, .348, .547], [.216, -.023, 0, .271, .41]);
  plate(kit.hull2, [-1.315, .219, -.065, .199, .561], [-1.146, .233, -.051, .325, .792],
    [-.579, .233, -.051, .325, .792], [-.398, .175, 0, .294, .547]);
  hatch(-.891, .558, -.267, .526, .487);
  sight(-.895, .55, .284, .179);
  for (const s of [-1, 1]) {
    plate(kit.hull, [-.532, .118, .467*s, .283, .241], [-.304, .132, .489*s, .31, .219],
      [.091, .039, .403*s, .245, .168], [.472, -.061, .319*s, .131, .11]);
    drum(p, kit.trim, -.89*r, .309*r, s*.324*r, .103*r, .839*r, 12);
    drum(p, kit.steel, -.212*r, .309*r, s*.324*r, .058*r, .41*r, 10);
    if (geoDetail() >= 1) {
      for (let i = 0; i < 4; i++) {
        bx(p, kit.trim, (-1.086 + i*.119)*r, .209*r, (s*.784-.051)*r,
          .067*r, .253*r, .047*r, [0, 0, -.38]);
      }
      cable(p, kit.fitting, [-.776*r,.431*r,.494*s*r], [.011*r,.118*r,.438*s*r],
        .023*r,[.016*r,.132*r,.121*s*r],8);
    }
  }
  for (const s of [-1, 1]) {
    const z = s * R * 1.14;
    // Long concentric recoil guides with separate collar and rod.
    drum(p, kit.hull2, -r * 0.141, R * 1.48, z, R * 0.572, r * 0.848, 16);
    ring(p, kit.trim, r * 0.64, R * 1.48, z, R * 0.367, R * 0.622, R * 0.274, 16);
    drum(rc, kit.joint, r * 0.465, R * 1.48, z, R * 0.311, r * 0.591, 14);
    rc.strut(kit.hull2, [r * 1.02, R * 1.48, z], [r * 1.02, R * 0.711, z * 0.718],
      R * 0.413, R * 0.537, 12);
    sloft(p, kit.panel, [[0.075, 1.44, 0.866, 0.799], [0.431, 1.747, 1.218, 0.783],
      [0.777, 1.612, 0.973, 0.61], [1.132, 1.218, 0.518, 0.281]]
      .map(([x, dz, rh, rw]) => rbox(x * r, -R * 0.371, s * dz * R, rh * R, rw * R, 14, 2.77)));
    if (geoDetail() >= 1) cable(p, kit.trim, [r * 0.161, R * 0.394, z * 1.56],
      [r * 0.532, R * 1.581, z], R * 0.126, [0, R * 0.761, s * R * 0.53], 7);
  }
  barrel(C, rc, { cap: 25, len: mainLen(C, C.D * 1.6, 0.7, 2.6), rad: R, x0: r * 0.15, seg: 8, sleeve: true, evac: true, brake: 'slot' });
  C.t.shot = 'shell';
  C.t.rate = 2.2;
}

/** Gauss: flat angular casemate, square-section barrel with glowing coil rings, rear capacitor tanks. */
function gauss(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const R = Math.max(C.bore, r * 0.14), h = r * 0.48;
  mechHousing(C, r * 1.8, r * 0.78, h, 0.9, 1);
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
  for (const s of [-1, 1]) {
    jacket(rc, kit.panel, r * 0.17, len * 0.89, s * R * 1.3, 0, R * 0.68, R * 1.95);
    jacket(rc, kit.hull, r * 0.28, len * 0.49, 0, s * R * 1.39, R * 2.3, R * 0.91);
  }
  rc.cyl(kit.rubber, R * 0.91, R * 0.91, R * 0.09, [len + r * 0.08 + R * 0.55, 0, 0], 'x', 12);
  cbox(rc, kit.trim, len + r * 0.08, 0, 0, R * 1.2, R * 2.6, R * 2.6, R * 0.3);
  C.muzzle(len + r * 0.1 + R * 0.6, 0, 0);
  C.t.shot = 'shell';
  C.t.rate = 1.4;
}

/** Sniper: open pedestal, long slender rifle, big block brake, scope with a glinting lens. */
function sniper(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const R = C.bore;
  plinth(C, 0.6, 0.24);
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

/** Rail: low wedge, twin steel prongs with a glowing channel and coil rings, rear capacitor block. */
function rail(C: WCtx) {
  const { b, p, rc, kit, r, y0 } = C;
  const R = Math.max(C.bore * 1.25, r * 0.11), h = r * 0.46;
  const xl = C.tier >= 5;
  mechHousing(C, r * 1.9, r * 0.8, h, 1.0, 1);
  cbox(b, kit.trim, -r * 0.55, y0 + h + r * 0.1, 0, r * 0.5, r * 0.2, r * 0.55);
  for (const s of [-1, 1]) bx(b, kit.rail, -r * 0.55, y0 + h + r * 0.12, s * r * 0.28, r * 0.36, r * 0.1, r * 0.02);
  accent(C, r * 0.2, y0 + h + 0.002, 0, r * 0.4, r * 0.18);
  C.t.pitch.position.set(r * 0.5, y0 + h * 0.55, 0);
  cbox(p, kit.trim, 0, 0, 0, r * 0.32, h * 0.75, R * 6);
  const len = C.D * (xl ? 1.6 : 1.3 + 0.2 * C.c);
  for (const s of [-1, 1]) cbox(rc, kit.metal, len / 2 + r * 0.05, 0, s * R * 1.25, len, R * 2.4, R * 0.9, R * 0.3);
  bx(rc, kit.rail, len / 2 + r * 0.1, 0, 0, len * 0.95, R * 1.6, R * 1.4);
  const nr = xl ? 5 : C.c > 0.6 ? 4 : 3;
  for (let i = 0; i < nr; i++) rc.lathe(kit.fitting, [[0, 0], [R * 2.1, 0], [R * 2.1, R * 0.8], [0, R * 0.8]], [len * (0.12 + (0.7 * i) / Math.max(1, nr - 1)), 0, 0], 'x', 6, [Math.PI / 6, 0, 0]);
  C.muzzle(len + r * 0.08, 0, 0);
  C.t.shot = 'beam';
  C.t.rate = 2.0;
}
