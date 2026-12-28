// Year-2500 weapon designs: not modern weapons scaled up but new hardware on new physics, in the Mechabellum vein
// (layered armoured receivers, glowing cores seen through cut-outs, hollow bores, team-colour warheads). Same rig
// contract as the other families (weapons/wkit.ts): b = yaw housing, p = pitch cradle, rc = recoil, sp = spin; +X = muzzle.
// Style: few big refined forms (stacked bevelled plates with offset edges, smooth drums and lofts at up to 16
// segments), and chunky emissive cores that bloom (kit.plasma / glow / rail / hot with real width, never hairlines);
// no rows of tiny boxes.
//
//   rotary      rotary cannon (minigun, avenger): separated tubes, open spider clamps and a reciprocating feed shoe
//   blades      missile blades (rocket pods, MLRS, SAM, swarm, VLS, AA pair, rail rocket, ATGM): two layered launch
//               slabs either side of a trunnion drum, round tubes with team-colour ogive warheads, glowing seams
//               and hot exhaust louvres at the back
//   arc         arc projector (tesla family): a stacked coil column with a glowing core between layered pylons, a
//               supported terminal and concentric bus rings. The arc lance uses a horizontal coil instead.
//   lens        lens projector (lasers): a smooth emitter body with cooling collars, a glowing focusing channel,
//               capacitor tubes and a deep hood round a big glowing iris
//   cradle      plasma cradle: layered jaws gripping a smooth glowing plasma core held by containment rings
//   flame       flame projector: rounded fuel cells with hot bands and hoses, a layered flared nozzle with a hot slot
//   railDriver  paired ceramic spars on a boxed accelerator with recessed conductor tracks

import { geoDetail, type V3 } from '../geo.ts';
import type { Bld } from '../geo.ts';
import type { MatLike } from '../materials.ts';
import { band, barrel, bx, cable, capsule, cbox, detail, drum, jacket, mechHousing, plinth, rbox, ring, scope, sloft, win, type WCtx } from './wkit.ts';

/** smooth radial segments (Bld caps them: 16 on units S >= 2, 10 on S1) */
const SM = 16;

/** hollow round muzzle collar along +X from x (length l, outer radius Ro): inner wall + a near-black core inside */
export function hollowMuzzle(C: WCtx, B: Bld, x: number, y: number, z: number, Ro: number, l: number, mat: MatLike = C.kit.metal, seg = 12): void {
  const Ri = Ro * 0.58;
  B.lathe(mat, [[Ri, 0], [Ro * 0.9, 0], [Ro, l * 0.22], [Ro, l * 0.86], [Ro * 0.9, l], [Ri, l], [Ri, 0]], [x, y, z], 'x', seg);
  B.lathe(C.kit.rubber, [[0, l * 0.3], [Ri * 1.01, l * 0.3], [Ri * 1.01, l * 0.36], [0, l * 0.36]], [x, y, z], 'x', 8);
}

/** rounded coil donut round +X at x (inner Ri, outer Ro, thickness t) */
function coil(B: Bld, mat: MatLike, x: number, y: number, z: number, Ri: number, Ro: number, t: number, axis: 'x' | 'y' = 'x', seg = SM): void {
  const e = Math.min(t * 0.35, (Ro - Ri) * 0.4);
  const at: V3 = axis === 'x' ? [x - t / 2, y, z] : [x, y - t / 2, z];
  B.lathe(mat, [[Ri, 0], [Ro - e, 0], [Ro, e], [Ro, t - e], [Ro - e, t], [Ri, t], [Ri, 0]], at, axis, seg);
}

// ---- rotary cannon -------------------------------------------------------------------------------------------------
/** The rotating block sits inside a stationary trunnion. Only the cartridge
 * shoe reciprocates on the pitch frame. The entire barrel cage runs back. */
function rotaryDrive(C: WCtx, big: boolean) {
  const { kit, p, r, action } = C;
  const fine = geoDetail() >= 1;
  const aft = big ? 1 : 0.78;
  const section = (x: number, y: number, ry: number, rz: number) =>
    rbox(r * (x < 0 ? aft * x : x), y * r, 0, ry * r, rz * r, 12, 3.12);
  // Gearbox, tapered rear casting, and the two removable drive covers.
  sloft(p, kit.mech, [
    section(-1.04, 0.025, 0.205, 0.226), section(-0.89, 0.028, 0.294, 0.355),
    section(-0.21, 0.01, 0.327, 0.405), section(0.29, 0, 0.305, 0.342),
  ]);
  sloft(p, kit.hull2, [
    section(-0.99, 0.064, 0.21, 0.256), section(-0.83, 0.065, 0.288, 0.372),
    section(-0.48, 0.084, 0.28, 0.423), section(-0.415, 0.06, 0.247, 0.409),
  ]);
  for (const s of [-1, 1]) {
    const plate = (x: number, y: number, z: number, h: number, w: number) =>
      rbox(x * r, y * r, s * z * r, h * r, w * r, 10, 3.4)
        .map(([a, b, c]): V3 => [a - b * 0.16, b, c - s * b * 0.19]);
    // Bearing cheeks lean in to meet the fixed race. A cut under each
    // exposes the diagonal strut that carries recoil to the pivot.
    sloft(p, kit.armor, [
      plate(-0.36, 0.02, 0.319, 0.23, 0.121), plate(-0.16, 0.068, 0.453, 0.31, 0.176),
      plate(0.13, 0.072, 0.464, 0.298, 0.153), plate(0.49, 0.106, 0.404, 0.175, 0.105),
      plate(0.79, 0.047, 0.39, 0.105, 0.059),
    ]);
    p.strut(kit.joint, [0, -0.195 * r, s * r * 0.53], [r * 0.72, -r * 0.05, s * 0.394 * r], r * 0.062, r * 0.049, 10);
    if (fine) {
      sloft(p, kit.panel, [
        plate(-0.23, 0.231, 0.465, 0.086, 0.11), plate(-0.115, 0.29, 0.47, 0.108, 0.131),
        plate(0.051, 0.29, 0.48, 0.096, 0.129), plate(0.411, 0.228, 0.437, 0.049, 0.088),
      ]);
      p.strut(kit.steel, [0.34 * r, -0.123 * r, s * 0.473 * r],
        [0.56 * r, -0.078 * r, s * 0.427 * r], 0.063 * r, 0.063 * r, 8);
    }
  }
  // Inspection flange around a sunken gearbox cover. The cover remains
  // stationary while the shaft and barrel set run inside it.
  const back = -1.04 * aft * r;
  coil(p, kit.hull2, back, 0, 0, r * 0.139, r * 0.21, r * 0.095);
  drum(p, kit.metal, back - r * 0.03, 0, 0, r * 0.128, r * 0.061, 14);
  if (fine) for (let i = 0; i < 6; i++) {
    const a = Math.PI * i / 3;
    p.cyl(kit.steel, r * 0.017, r * 0.017, r * 0.029,
      [back - r * 0.059, r * 0.174 * Math.sin(a), r * 0.174 * Math.cos(a)], 'x', 6);
  }
  // Finned crown over a recessed oil cooler.
  jacket(p, kit.hull, -r * 0.91 * aft, r * 0.26, r * 0.319, 0, r * 0.14, r * 0.48);
  cbox(p, kit.trim, -r * 0.31 * aft, r * 0.389, 0, r * 0.63 * aft, r * 0.032, r * 0.334);
  if (fine) for (let i = 0; i < 7; i++) {
    bx(p, kit.metal, r * (-0.563 + 0.083 * i) * aft, r * 0.414, 0, r * 0.032, r * 0.042, r * 0.302, [0, 0, -0.48]);
  }
  const x = -r * 0.666 * aft, z = r * 0.546;
  // Off-axis loader opposite the hydraulic drive. Connected cartridges
  // climb the sprocket and dive inward into a moving feed shoe.
  drum(p, kit.metal, x - r * 0.264, r * 0.117, z, r * 0.184, r * 0.48, 16);
  for (const end of [-0.26, 0.162]) {
    drum(p, kit.hull2, x + end * r, r * 0.117, z, r * 0.221, r * 0.083, 16);
  }
  drum(p, kit.joint, x - r * 0.323, r * 0.117, z, r * 0.114, r * 0.068, 12);
  drum(p, kit.joint, x - r * 0.34, r * 0.08, -z * 0.86, r * 0.165, r * 0.68, 12);
  jacket(p, kit.hull, x - r * 0.19, -r * 0.18, r * 0.119, -z * 0.86, r * 0.326, r * 0.33);
  cbox(p, kit.trim, x, r * 0.313, r * 0.32, r * 0.398, r * 0.125, r * 0.243);
  C.travel = [r * 0.058, 0, -r * 0.082];
  cbox(action, kit.fitting, x - r * 0.036, r * 0.37, r * 0.387, r * 0.276, r * 0.092, r * 0.16);
  if (!fine) return;
  cable(p, kit.trim, [x - r * 0.291, r * 0.18, -z * 0.86], [-r * 0.32, r * 0.21, -r * 0.334], r * 0.034, [0, r * 0.156, 0]);
  for (let j = 0; j < 8; j++) {
    const a = 0.21 + j * 0.289;
    const y = r * (0.117 + Math.sin(a) * 0.217), side = z + Math.cos(a) * r * 0.217;
    p.cyl(kit.fitting, r * 0.028, r * 0.024, r * 0.283, [x - r * 0.161, y, side], 'x', 7);
    bx(p, kit.mech, x - r * 0.068, y, side, r * 0.071, r * 0.064, r * 0.061, [-a, 0, 0]);
  }
}

export function rotary(C: WCtx): void {
  const { p, rc, sp, kit, r } = C;
  const big = C.mod.id === 'avenger', n = Math.max(3, C.nb), fine = geoDetail() >= 1;
  detail(C);
  // Retain the original ring and pitch axle so the new assembly fits every
  // authored socket, including a torso that replaces the traverse yoke.
  C.mh = big ? { l: r * 1.5, w: r * 0.7, h: r * 0.5, lv: 2 }
             : { l: r * 1.275, w: r * 0.56, h: r * 0.425, lv: 1 };
  C.acc = true;
  rotaryDrive(C, big);
  const cr = r * (big ? 0.254 : 0.209), br = cr * Math.sin(Math.PI / n) * 0.597;
  const len = C.D * (big ? 1.21 : 0.82), face = r * 0.42;
  const sweep = cr + br * 1.28;
  // The pitch supports clear the moving assembly. A machined sleeve
  // slides through the bearing with a bright length exposed at rest.
  drum(rc, kit.joint, 0, 0, 0, sweep, face, 18);
  coil(p, kit.hull2, r * 0.333, 0, 0, sweep * 1.012, sweep * 1.19, r * 0.159, 'x', 20);
  coil(p, kit.joint, r * 0.699, 0, 0, sweep * 1.03, r * 0.405, r * 0.124, 'x', 20);
  C.spin('x', [face, 0, 0]);
  const rotor = C.t.spin!;
  const seg = fine ? 14 : 10;
  const stations = [len * 0.43, len * 0.84];
  // An open spider ties the tubes into a torque shaft. Narrow steel
  // bridges between adjacent barrels leave daylight through the cage.
  sp.cyl(kit.joint, cr * 0.254, cr * 0.163, stations[1], [0, 0, 0], 'x', seg);
  for (const x of stations) {
    drum(sp, kit.metal, x - r * 0.07, 0, 0, cr * 0.408, r * 0.14, seg);
    ring(sp, kit.hull2, x, 0, 0, sweep * 0.913, sweep, r * 0.082, n * 3);
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, y = Math.sin(a) * cr, z = Math.cos(a) * cr;
    // Turned chamber jacket, relieved tube, flared crown and dark
    // counterbore. No solid cap across the bore at any detail level.
    const crown = len - br * 2.35;
    sp.lathe(kit.joint, [[0, 0], [br * 1.29, 0], [br * 1.29, len * 0.22], [br, len * 0.28],
      [br * 0.86, crown], [0, crown]], [0, y, z], 'x', seg);
    hollowMuzzle(C, sp, crown, y, z, br * 1.139, len - crown, kit.metal, seg);
    if (fine) {
      ring(sp, kit.fitting, crown + br * 0.56, y, z, br * 1.09, br * 1.19, br * 0.4, 12);
      // Polished liner catches a small crescent of light at the open lip.
      ring(sp, kit.steel, len - br * 0.033, y, z, br * 0.66, br * 0.846, br * 0.115, 12);
    }
    for (const x of stations) {
      bx(sp, kit.metal, x, y * 0.61, z * 0.61, r * 0.077, br * 1.05, cr * 0.73, [-a, 0, 0]);
      sp.cyl(kit.fitting, br * 1.22, br * 1.18, r * 0.104, [x - r * 0.052, y, z], 'x', 10);
      if (fine) sp.cyl(kit.steel, br * 0.215, br * 0.215, r * 0.022, [x + r * 0.038, y * 0.606, z * 0.606], 'x', 6);
    }
    // Fire from the physical lip, including after arbitrary spin and recoil.
    C.muzzle(len, y, z);
    rotor.add(C.t.muzzles[i]);
  }
  C.t.rate = big ? 0.05 : 0.07;
}

// ---- missile blades ------------------------------------------------------------------------------------------------
// Cells per bank are packed along the specified number of rows. Long and
// narrow SAM canisters and the low, wide MLRS tray share the same trunnion.
const canisters: Record<string, [number, number, number, number]> = {
  rocketL:        [1, 0.39, 1.33, 0.21],
  rockets:        [2, 0.31, 1.42, 0.29],
  incendiary:     [1, 0.32, 1.63, 0.36],
  mlrs:           [2, 0.225, 1.92, 0.47],
  sam:            [2, 0.35, 2.04, 0.54],
  swarm:          [2, 0.27, 1.24, 0.33],
  missilebattery: [2, 0.19, 1.73, 0.2],
};
export function blades(C: WCtx): void {
  const { p, rc, kit, r, y0 } = C;
  const n = Math.max(2, C.nb), per = Math.ceil(n / 2);
  // a big battery (16 cells) lays its cells out wide and low (2 rows of 4 per blade) on a low trunnion, so it stays as
  // low as the other guns of its class instead of towering in two tall stacks
  const big = per >= 8;
  const [rows, pitch, depth, angle] = canisters[C.mod.id] ?? canisters.rockets;
  const cols = Math.ceil(per / rows);
  detail(C);
  plinth(C, 0.62, 0.24);
  C.t.pitch.position.set(-r * 0.1, y0 + r * (big ? 0.42 : 0.52), 0);
  C.t.pitch.rotation.z = angle;
  const cell = r * pitch, bl = r * depth;
  const bh = rows * cell + r * 0.14, bw = cols * cell + r * 0.08, zb = r * (big ? 0.14 : 0.17) + bw / 2 + r * 0.03;
  // The central sight pivots on the same axle. Leave daylight between
  // this spine and each pack so that the two saddle mounts are legible.
  drum(p, kit.trim, 0, 0, -zb, r * 0.156, zb * 2, SM, 'z');
  sloft(p, kit.hull2, [[-0.48, 0.08, 0.11], [-0.19, 0.23, 0.17], [0.19, 0.21, 0.13], [0.47, 0.09, 0.077]]
    .map(([x, h, w]) => rbox(x * r, 0, 0, h * r, w * r, 10, 2.5)));
  scope(p, kit, -r * 0.14, r * 0.211, 0, r * 0.084, r * 0.5, kit.glass);
  const id = C.mod.id;
  const tip = id === 'incendiary' ? kit.fitting : kit.hull2;
  const tube = cell * 0.476, close = geoDetail() >= 1;
  const sites = Math.ceil((close ? 9 : 6) / rc.segK);
  for (const s of [-1, 1]) {
    const z = s * zb;
    // Each pack is a bundle of real tubes. Only the saddle wraps the full
    // section; the forward split and open tail reveal the individual liners.
    const saddle = (x: number, h: number, w: number) =>
      rbox(x * bl, 0, z, h * bh, w * bw, 12, cols === 1 ? 2.72 : 4.1);
    sloft(rc, kit.hull2, [
      saddle(-0.31, 0.44, 0.47), saddle(-0.22, 0.566, 0.584),
      saddle(0.044, 0.552, 0.591), saddle(0.21, 0.44, 0.468),
    ]);
    // Sweep the outer cheek down and in towards the mouth. The bearing
    // boss reads through the seam between the cheek and the tail shield.
    const outer = z + s * bw * 0.51;
    const shoulder = (x: number, y: number, dz: number, h: number, w: number) =>
      rbox(x * bl, y * bh, outer + s * dz * cell, h * bh, w * cell, 8, 2.64);
    sloft(rc, kit.panel, [
      shoulder(-0.16, 0.07, -0.02, 0.28, 0.15), shoulder(-0.062, 0.044, 0.05, 0.49, 0.265),
      shoulder(0.12, 0.024, 0.026, 0.432, 0.218), shoulder(id === 'sam' ? 0.414 : 0.294, -0.123, -0.14, 0.168, 0.109),
    ]);
    const pivot = Math.min(bh * 0.26, cell * 0.53);
    const shaft = s > 0 ? 'z' : '-z';
    rc.cyl(kit.trim, pivot, pivot * 0.87, cell * 0.21, [-bl * 0.048, 0, outer + s * cell * 0.146], shaft, 12);
    rc.cyl(kit.metal, pivot * 0.63, pivot * 0.47, cell * 0.081, [-bl * 0.048, 0, outer + s * cell * 0.34], shaft, 10);
    if (cols > 1) {
      // Split cover shoulders protect the outer tubes. The gap gives a
      // top-down view of the clips, thermal seals and staggered canisters.
      for (const side of [-1, 1]) {
        const roof = (x: number, y: number, dz: number, w: number, h: number) =>
          rbox(x * bl, bh * y, z + side * bw * dz, bh * h, bw * w, 12, 3.08);
        sloft(rc, kit.hull, [
          roof(-0.373, 0.33, 0.179, 0.099, 0.108), roof(-0.222, 0.47, 0.251, 0.17, 0.129),
          roof(-0.031, 0.519, 0.266, 0.197, 0.137), roof(0.191, 0.429, 0.259, 0.139, 0.112),
          roof(big ? 0.348 : 0.291, 0.378, 0.211, 0.064, 0.049),
        ]);
        if (close) {
          const dz = z + side * bw * 0.249;
          for (const f of [-0.127, 0.008]) {
            drum(rc, kit.joint, bl * f, bh * 0.612, dz - cell * 0.218, cell * 0.068, cell * 0.436, 10, 'z');
          }
          rc.strut(kit.metal, [-bl * 0.127, bh * 0.612, dz], [bl * 0.008, bh * 0.612, dz],
            cell * 0.041, cell * 0.041, 8);
        }
      }
      if (id === 'incendiary') {
        capsule(rc, kit.hull2, -bl * 0.05, bh * 0.681, z, cell * 0.32, bl * 0.748);
        band(rc, kit.hazard, bl * 0.13, bh * 0.681, z, cell * 0.33, r * 0.09);

      }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const row = i - (rows - 1) / 2, column = j - (cols - 1) / 2;
      const yy = row * cell, zz = z + s * column * cell;
      const rake = id === 'sam' ? 0.148 : cols > 1 ? 0.084 : 0.057;
      const face = bl * (0.5 - rake * (Math.abs(column) + row * 0.59));
      const tail = -bl * (0.46 - rake * Math.abs(column));
      const len = face - tail;
      rc.lathe(i ? kit.metal : kit.hull2, [
        [tube * 0.65, 0], [tube * 0.89, 0], [tube, cell * 0.146],
        [tube, len - cell * 0.13], [tube * 0.94, len], [tube * 0.77, len],
        [tube * 0.77, len - cell * 0.245], [0, len - cell * 0.245],
      ], [tail, yy, zz], 'x', sites);
      if (close || cols === 1) {
        ring(rc, kit.trim, face - cell * 0.148, yy, zz, tube * 0.83, tube * 1.059, cell * 0.164, sites);
        if (cols === 1) ring(rc, kit.fitting, tail + cell * 0.23, yy, zz, tube * 0.94, tube * 1.048, cell * 0.148, sites);
      }
      const nose = face + cell * (id === 'sam' ? 0.63 : 0.39);
      C.am.lathe(tip, [[0, 0], [cell * 0.348, 0], [cell * 0.348, cell * 0.18],
        [cell * 0.23, cell * 0.411], [0, nose - face + cell * 0.184]], [face - cell * 0.184, yy, zz], 'x', sites);
      C.muzzle(nose + cell * 0.02, yy, zz);
    }
  }
  C.acc = true;
  C.t.shot = 'rocket';
  C.t.rate = n >= 8 ? 0.4 : 0.8;
}

// ---- arc projector ---------------------------------------------------------------------------------------------------
export function arc(C: WCtx): void {
  if (C.tier <= 3) return arcCannon(C);
  const { b, rc, kit, r, y0 } = C;
  const core = C.mod.id === 'stormcore', n = core ? 3 : 2;
  detail(C);
  plinth(C, 0.75, 0.28);
  const yb = y0 + r * 0.25, H = r * (core ? 1.34 : 1.74), cy = yb + H * 0.74;
  // the coil column: stacked rounded donuts shrinking upward round a glowing core rod
  b.lathe(kit.rail, [[0, 0], [r * 0.11, 0], [r * 0.11, H * 0.6], [0, H * 0.6]], [0, yb, 0], 'y', 12);
  for (let i = 0; i < 3; i++) {
    const R = r * (0.36 - i * 0.07), t = r * 0.13;
    coil(b, i % 2 ? kit.trim : kit.metal, 0, yb + r * 0.12 + i * r * 0.21, 0, r * 0.13, R, t, 'y');
  }
  // pylons: tall layered blades leaning round the core (a team core, a light outer plate, a glowing inner channel),
  // a return bridge on each
  for (let i = 0; i < n; i++) {
    const a = n === 2 ? (i ? Math.PI / 2 : -Math.PI / 2) : (i / n) * Math.PI * 2 + Math.PI;
    const ca = Math.cos(a), sa = Math.sin(a), px = ca * r * 0.5, pz = sa * r * 0.5;
    cbox(b, kit.hull, px, yb + H * 0.45, pz, r * 0.5, H * 0.9, r * 0.17, r * 0.05, [0, -a, 0], 0.62);
    cbox(b, kit.panel, px + ca * r * 0.1, yb + H * 0.32, pz + sa * r * 0.1, r * 0.4, H * 0.5, r * 0.06, r * 0.02, [0, -a, 0], 0.75);
    bx(b, kit.rail, px - ca * r * 0.09, yb + H * 0.5, pz - sa * r * 0.09, r * 0.1, H * 0.62, r * 0.02, [0, -a, 0]);
    const contact = yb + H * 0.9;
    b.cylb(kit.fitting, r * 0.115, r * 0.18, r * 0.03, [px, contact - r * 0.044, pz], 'y', 10);
    b.strut(kit.steel, [px, contact, pz], [0, cy, 0], r * 0.064, r * 0.034, 8);
    b.strut(kit.trim, [px * 1.34, yb, pz * 1.34], [px, contact - H * 0.2, pz], r * 0.13, r * 0.059, 8);
  }
  // Insulated centre post, captured by the bridges from the outboard terminals.
  C.t.pitch.position.set(0, cy, 0);
  // The corona cage closes along the fixed mast. Only its lateral
  // discharge pin kicks back with the muzzle.
  C.travel = [0, -r * 0.15, 0];
  capsule(C.p, kit.metal, 0, 0, 0, r * 0.168, r * 0.93, 'y', 14);
  for (const f of [-0.24, 0.23]) {
    coil(C.action, kit.panel, 0, r * f, 0, r * 0.163, r * 0.248, r * 0.11, 'y');
    coil(C.action, kit.fitting, 0, r * (f + 0.069), 0, r * 0.161, r * 0.208, r * 0.035, 'y');
  }
  drum(rc, kit.trim, 0, 0, 0, r * 0.128, r * 0.28, 12);
  drum(rc, kit.rail, r * 0.267, 0, 0, r * 0.092, r * 0.025, 12);
  const gR = r * 0.5;
  C.action.lathe(kit.trim, [[gR * 0.86, 0], [gR, 0], [gR, r * 0.07], [gR * 0.86, r * 0.07], [gR * 0.86, 0]], [0, -r * 0.035, 0], 'y', SM);
  C.p.lathe(kit.panel, [[gR * 0.72, 0], [gR * 0.84, 0], [gR * 0.84, r * 0.06], [gR * 0.72, r * 0.06], [gR * 0.72, 0]], [0, 0, 0], 'y', SM, [Math.PI / 2, 0, 0.5]);
  ring(C.action, kit.rail, 0, 0, 0, gR * 0.78, gR * 0.88, r * 0.03, SM, 'y');
  for (const s of [-1, 1]) {
    C.action.strut(kit.metal, [0, 0.23 * r, s * r * 0.212], [0, 0, s * r * 0.47], r * 0.036, r * 0.023, 8);
  }
  C.muzzle(r * 0.3, 0, 0);
  C.acc = true;
  C.t.rate = 0.95;
}

/** Arc cannon (tesla, arc lance): the integrated weapon body with two layered conductor rails reaching forward round
 *  a stacked coil (rounded donuts with glowing discs between them on a glowing rod), a central electrode held in a
 *  ringed halo between the rail tips, wide glowing channels on the rails' inner faces. */
function arcCannon(C: WCtx): void {
  const { rc, kit, r } = C;
  mechHousing(C, r * 1.55, r * 0.7, r * 0.55, 0.7);
  const lance = C.mod.id === 'arclance';
  const L = r * (lance ? 2.48 : 1.18), g = r * 0.36, cx = r * 0.25 + L * 0.9, x0 = r * 0.2;
  // The insulated rails retain a moving pair of shunts over a bare collector.
  C.travel = [-L * 0.19, 0, 0];
  for (const s of [-1, 1]) {
    const z = s * g;
    cbox(C.p, kit.hull2, x0 + L * 0.45, 0, z, L * 0.9, r * 0.3, r * 0.15, r * 0.04, undefined, 0.75);
    cbox(C.p, kit.hull, x0 + L * 0.4, r * 0.01, z + s * r * 0.07, L * 0.66, r * 0.24, r * 0.06, r * 0.02, undefined, 0.8);
    drum(C.p, kit.steel, x0 + L * 0.095, r * 0.174, z, r * 0.042, L * 0.674, 10);
    jacket(C.action, kit.panel, x0 + L * 0.314, x0 + L * 0.67, r * 0.177, z, r * 0.116, r * 0.194, 0.77);
    ring(C.action, kit.joint, x0 + L * 0.35, r * 0.174, z, r * 0.041, r * 0.073, r * 0.044, 12);
    win(C.p, kit, kit.glow, x0 + L * 0.55, 0, z - s * r * 0.075, L * 0.5, r * 0.1, s > 0 ? 'z-' : 'z+', 2, r * 0.035);
    drum(rc, kit.trim, x0 + L * 0.86, 0, z, r * 0.09, r * 0.08, 10);
    drum(rc, kit.fitting, x0 + L * 0.87, 0, z, r * 0.065, L * 0.13, 10);
    if (lance) jacket(C.p, kit.panel, x0, L * 0.68, 0, z, r * 0.32, r * 0.22);
    else capsule(C.p, kit.trim, L * 0.42, 0, z * 1.23, r * 0.13, L * 0.65);
  }
  // coil stack at the root between the rails
  rc.lathe(kit.glow, [[0, 0], [r * 0.07, 0], [r * 0.07, L * 0.45], [0, L * 0.45]], [x0, 0, 0], 'x', 10);
  for (let i = 0; i < 3; i++) coil(rc, i % 2 ? kit.metal : kit.trim, x0 + r * 0.1 + i * r * 0.14, 0, 0, r * 0.07, r * (0.24 - i * 0.03), r * 0.09);
  // Insulated electrode at the front, three claws from the rails holding the halo
  drum(rc, kit.metal, L * 0.43, 0, 0, r * 0.102, cx - L * 0.43, 10);
  drum(rc, kit.rail, cx, 0, 0, r * 0.076, r * 0.21, 10);
  coil(rc, kit.trim, cx, 0, 0, r * 0.25, r * 0.34, r * 0.1);
  ring(rc, kit.rail, cx, 0, 0, r * 0.22, r * 0.26, r * 0.05);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    cbox(rc, kit.hull2, cx - r * 0.06, Math.sin(a) * r * 0.36, Math.cos(a) * r * 0.36, r * 0.2, r * 0.06, r * 0.08, r * 0.015, [a, 0, 0]);
  }
  C.muzzle(cx + r * 0.22, 0, 0);
  C.t.rate = C.mod.id === 'arclance' ? 1.2 : 0.9;
}

// ---- lens projector ------------------------------------------------------------------------------------------------
export function lens(C: WCtx): void {
  const { rc, kit, r, y0 } = C;
  const id = C.mod.id, n = C.nb, h = r * 0.55;
  const L = r * (id === 'laser' ? 1.41 : id === 'leech' ? 1.04 : id === 'prism' ? 1.64 : 2.06);
  const e = r * (n === 3 ? 0.157 : n === 2 ? 0.19 : 0.25);
  mechHousing(C, r * 1.5, r * 0.68, h, 0.6);
  const dt = detail(C);
  // The telescope carriage travels over the outer barrel as the glass
  // and its hood recoil beneath it. The guide remains on the pitching frame.
  C.travel = [-L * 0.119, 0, 0];
  C.t.pitch.position.set(r * 0.35, y0 + h * 0.55, 0);
  for (let k = 0; k < n; k++) {
    const z = (k - (n - 1) / 2) * r * (n === 3 ? 0.39 : 0.58);
    if (id === 'leech') {
      const side = Math.sign(z);
      cable(rc, kit.trim, [0, 0, z], [L * 0.79, 0, z], e * 0.26, [0, -e, side * e * 1.74], 7, 8);
      coil(rc, kit.steel, L * 0.73, 0, z, e * 0.54, e * 1.22, e * 0.44);
    } else if (id === 'laser') {
      jacket(rc, kit.panel, 0, L * 0.53, 0, z, e * 1.84, e * 2.09, 0.78);
    } else if (!k) {
      jacket(rc, kit.hull2, L * 0.17, L * (n === 3 ? 0.58 : 0.46), 0, 0, e * 2.05, Math.abs(z) * 2 + e * 2.13);
      jacket(rc, kit.panel, L * 0.39, L * 0.5, 0, 0, e * 2.18, Math.abs(z) * 2 + e * 2.24);
    }
    // emitter body: smooth rounded sections tapering toward the hood
    sloft(rc, kit.hull, [[0, 0.62, 0.62], [L * 0.05, 0.75, 0.75], [L * 0.62, 0.72, 0.72], [L * 0.86, 0.6, 0.6]].map(([x, a, c]) => rbox(x, 0, z, e * a, e * c, dt ? 10 : 14, 2.6)));
    // cooling collars, a glowing focusing channel along the top, capacitor tubes on the flanks with glowing caps
    for (const f of dt ? [0.18] : [0.12, 0.27]) coil(rc, kit.trim, L * f, 0, z, e * 0.5, e * 0.98, L * 0.07);
    drum(C.p, kit.joint, L * 0.157, e * 0.992, z, e * 0.169, L * 0.44, 10);
    sloft(C.action, kit.panel, [[0.307, 0.171, 0.29], [0.34, 0.256, 0.43],
      [0.483, 0.256, 0.416], [0.555, 0.173, 0.299]].map(([x, a, w]) =>
      rbox(x * L, e * 0.992, z, e * a, e * w, 12, 3.2)));
    ring(C.action, kit.metal, L * 0.39, e * 0.992, z, e * 0.167, e * 0.287, e * 0.192, 14);
    win(rc, kit, kit.glow, L * 0.64, e * 0.7, z, L * 0.22, e * 0.36, 'y', dt ? 0 : 2, e * 0.14);
    for (const s of [-1, 1]) {
      if (n > 1 && (s !== Math.sign(z))) continue; // twin emitters: tubes and windows on the outer flanks only
      const zc = z + s * e * 0.8;
      if (!dt) {
        capsule(rc, kit.panel, L * 0.4, -e * 0.32, zc, e * 0.22, L * 0.42, 'x', 12);
        ring(rc, kit.rail, L * 0.4, -e * 0.32, zc, 0, e * 0.235, L * 0.05, 12);
      }
      win(rc, kit, kit.glow, L * 0.6, e * 0.22, z + s * e * 0.7, L * 0.3, e * 0.28, s > 0 ? 'z+' : 'z-', 2, e * 0.12);
    }
    if (geoDetail() >= 1) ring(rc, kit.hazard, L * 0.76, 0, z, e * 0.57, e * 0.78, e * 0.11, 12);
    // the emitter head: no dish. Four armoured petals (team top, dark sides, light belly) close round the barrel tip in
    // a long angular square shroud, open at the corners and the mouth; inside, a pointed focusing crystal glows deep in
    // the throat and its light leaks out through the corner slots
    const hx = L * 0.8, hl = e * 1.7;
    for (let q = 0; q < 4; q++) {
      const a = (q * Math.PI) / 2, cy = Math.cos(a), cz = Math.sin(a);
      const mat = q === 0 ? kit.hull : q === 2 ? kit.panel : kit.trim;
      cbox(rc, mat, hx + hl / 2, cy * e * 0.78, z + cz * e * 0.78, hl, e * 0.3, e * 0.95, e * 0.08, [a, 0, 0], 0.86);
      // a raked tooth at the front of each petal
      cbox(rc, kit.trim, hx + hl + e * 0.12, cy * e * 0.86, z + cz * e * 0.86, e * 0.3, e * 0.22, e * 0.55, e * 0.05, [a, 0, 0], 0.5);
    }
    rc.lathe(kit.plasma, [[0, 0], [e * 0.42, e * 0.35], [e * 0.3, hl * 0.75], [0, hl * 0.95]], [hx + e * 0.05, 0, z], 'x', 6, [Math.PI / 6, 0, 0]);
    if (!dt) rc.lathe(kit.trim, [[e * 0.45, 0], [e * 0.66, 0], [e * 0.66, e * 0.12], [e * 0.45, e * 0.12], [e * 0.45, 0]], [hx + hl * 0.45, 0, z], 'x', 8, [Math.PI / 8, 0, 0]);
    ring(rc, kit.steel, hx + hl * 0.83, 0, z, e * 0.52, e * 0.79, e * 0.18, 12);
    drum(rc, kit.glass, hx + hl * 0.71, 0, z, e * 0.56, e * 0.18, 12);
    C.muzzle(L * 0.8 + e * 2.0, 0, z);
  }
  C.t.rate = n > 1 ? 0.4 : 0.5;
}

// ---- plasma cradle ---------------------------------------------------------------------------------------------------
// Length, containment radius, magnetic throat diameter scale and coil count.
const injectors: Record<string, [number, number, number, number]> = {
  plasmaorb:   [1.39, 0.224, 1.71, 2],
  plasma:      [2.24, 0.144, 1.24, 3],
  voidlance:   [2.68, 0.153, 1.02, 4],
  siegeplasma: [2.02, 0.257, 1.84, 3],
  annihilator:[2.93, 0.178, 1.46, 4],
};
/** A paired beam director. Split refractory jackets expose the sliding
 * compression windings. The recessed iris shares the recoil frame. */
function beamDirector(C: WCtx, L: number, z: number, a: number) {
  const { rc, kit } = C;
  const fine = geoDetail() >= 1;
  const seg = Math.ceil((fine ? 18 : 10) / rc.segK);
  drum(rc, kit.joint, 0, 0, z, a * 1.38, L * 0.38, seg);
  drum(rc, kit.mech, L * 0.35, 0, z, a * 0.96, L * 0.48, seg);
  ring(rc, kit.plasma, L * 0.52, 0, z, a * 0.93, a * 0.99, L * 0.24, 12);
  for (const s of [-1, 1]) {
    const cover = (x: number, rise: number, ry: number, rz: number) =>
      rbox(x * L, s * a * rise, z, ry * a, rz * a, 10, 3.08);
    sloft(rc, kit.hull2, [
      cover(0.04, 0.91, 0.54, 1.28), cover(0.19, 1.21, 0.69, 1.49),
      cover(0.39, 1.18, 0.58, 1.35), cover(0.53, 1.28, 0.25, 0.87),
    ]);
    // A load-bearing rib returns to the muzzle band. The intervening
    // opening reveals the motion of the focusing stack from above.
    for (const side of [-1, 1]) {
      rc.strut(kit.metal, [L * 0.34, s * a * 1.21, z + side * a * 0.92],
        [L * 0.85, s * a * 0.89, z + side * a * 0.8], a * 0.24, a * 0.12, 8);
    }
    sloft(rc, kit.hull, [
      cover(0.765, 1.34, 0.09, 0.67), cover(0.815, 1.18, 0.32, 0.95),
      cover(0.87, 1.11, 0.28, 0.81), cover(0.941, 0.924, 0.17, 0.51),
    ]);
    if (fine) {
      jacket(rc, kit.trim, L * 0.195, L * 0.365, s * a * 1.791, z, a * 0.26, a * 1.61);
      for (let i = 0; i < 5; i++) bx(rc, kit.metal, L * (0.219 + i * 0.03),
        s * a * (1.937 - i * 0.012), z, a * 0.18, a * 0.12, a * 1.27, [0, 0, -s * 0.34]);
    }
  }
  // Stepped liner, dark bore, a narrow tungsten lip and a suspended lens.
  rc.lathe(kit.joint, [[0.61, 0.8], [1.24, 0.8], [1.24, 0.852], [0.94, 0.91],
    [0.91, 0.97], [0.87, 1], [0.66, 1], [0.59, 0.939], [0.61, 0.8]]
    .map(([radius, x]): [number, number] => [radius * a, x * L]), [0, 0, z], 'x', seg);
  coil(rc, kit.metal, L * 0.95, 0, z, a * 0.89, a * 1.05, L * 0.035, 'x', seg);
  ring(rc, kit.steel, L * 0.998, 0, z, a * 0.654, a * 0.805, L * 0.006, seg);
  drum(rc, kit.glass, L * 0.86, 0, z, a * 0.65, L * 0.057, seg);
  drum(rc, kit.plasma, L * 0.911, 0, z, a * 0.39, L * 0.019, seg);
}

export function cradle(C: WCtx): void {
  const { rc, kit, r, y0 } = C;
  const big = C.tier >= 4, lance = C.mod.projectile === 'beam', n = Math.min(2, Math.max(1, C.nb));
  const h = r * (big ? 0.6 : 0.52);
  mechHousing(C, r * 1.6, r * 0.72, h, 0.7);
  const dt = detail(C);
  // Slide the compression winding as one assembly down the insulated neck.
  C.travel = [-r * (lance ? 0.19 : 0.124), 0, 0];
  C.t.pitch.position.set(r * 0.4, y0 + h * 0.55, 0);
  for (let k = 0; k < n; k++) {
    const [length, radius, bell, count] = injectors[C.mod.id] ?? injectors.plasma;
    const z = n > 1 ? (k - 0.5) * r * 0.66 : 0, L = r * length, cr = r * radius;
    // Refractory neck bridges the coil stack and flared nozzle under the armour.
    drum(C.p, kit.trim, L * 0.463, 0, z, cr * 0.975, L * 0.38, 14);
    for (let i = 0; i < count; i++) {
      coil(C.action, kit.steel, L * (0.59 + i * 0.19 / (count - 1)), 0, z, cr * 0.95, cr * 1.34, L * 0.028);
    }
    for (const s of [-1, 1]) {
      drum(C.action, kit.fitting, L * 0.572, 0, z + s * cr * 1.209, cr * 0.097, L * 0.215, 8);
    }
    if (C.mod.id === 'annihilator') {
      beamDirector(C, L, z, cr);
      C.muzzle(L + r * 0.05, 0, z);
      continue;
    }
    for (const s of [-1, 1]) jacket(rc, big ? kit.panel : kit.hull2, L * 0.08, L * (lance ? 0.71 : 0.51), 0, z + s * cr * 1.17, cr * 1.7, cr * 0.72, 0.61);
    if (C.mod.id === 'voidlance') {
      // Two swept return vanes reach past the focusing throat. The roots
      // enclose the collectors and the tapered tips ride the recoil slide.
      for (const s of [-1, 1]) {
        const offset = s * cr;
        rc.strut(kit.trim, [L * 0.08, 0, offset], [L * 0.49, 0, offset * 2.45], cr * 1.01, cr * 0.69, 8);
        rc.strut(kit.metal, [L * 0.81, 0, offset * 0.83], [L * 0.73, 0, offset * 2.35], cr * 0.43, cr * 0.51, 8);
        jacket(rc, kit.hull2, L * 0.23, L * 0.83, 0, offset * 2.26, cr * 2.83, cr * 1.49, 0.54);
        jacket(rc, kit.panel, L * 0.33, L * 1.038, cr * 0.51, offset * 2.26, cr * 1.87, cr * 1.17, 0.26);
        drum(rc, kit.fitting, L * 0.29, -cr * 0.45, offset * 2.87, cr * 0.28, L * 0.41, 10);
      }
    }
    // the core: a smooth glowing plasma body, held by three containment rings
    rc.lathe(kit.plasma, [[0, 0], [cr * 0.55, L * 0.04], [cr * 0.95, L * 0.16], [cr, L * 0.4], [cr * 0.8, L * 0.56], [0, L * 0.66]], [L * 0.1, 0, z], 'x', SM);
    for (const f of dt ? [0.3, 0.48] : [0.24, 0.38, 0.52]) coil(rc, kit.trim, L * f, 0, z, cr * 0.92, cr * 1.3, L * 0.035);
    // Swept containment jaws expose the coils in side view. The vanes
    // end before the bell, leaving an open annulus around the throat.
    for (const s of [-1, 1]) {
      const jaw = (x: number, y: number, h: number, w: number) =>
        rbox(L * x, s * cr * y, z, h * cr, w * cr, 12, 2.87);
      sloft(rc, kit.hull2, [
        jaw(0.028, 0.91, 0.385, 0.701), jaw(0.192, 1.327, 0.456, 0.979),
        jaw(0.325, 1.572, 0.322, 0.888), jaw(0.63, 1.497, 0.197, 0.671),
        jaw(lance ? 0.838 : 0.786, 1.311, 0.106, 0.423),
      ]);
      sloft(rc, kit.hull, [
        jaw(0.177, 1.646, 0.137, 0.643), jaw(0.269, 1.81, 0.21, 0.792),
        jaw(0.413, 1.803, 0.19, 0.648), jaw(0.565, 1.671, 0.091, 0.388),
      ]);
      if (geoDetail() >= 1) {
        for (const side of [-1, 1]) rc.strut(kit.joint, [L * 0.23, s * cr * 1.656, z + side * cr * 0.779],
          [L * 0.636, s * cr * 1.497, z + side * cr * 0.557], cr * 0.105, cr * 0.067, 8);
      }
    }
    // rear injector drum with a glowing band, a flared hollow emitter nozzle with a glowing throat
    drum(rc, kit.hull, 0, 0, z, cr * 1.35, r * 0.12);
    ring(rc, kit.plasma, r * 0.15, 0, z, cr * 0.5, cr * 1.28, r * 0.05);
    drum(rc, kit.trim, r * 0.17, 0, z, cr * 1.3, r * 0.1);
    rc.lathe(kit.hull2, [[cr * 0.7, 0], [cr * 1.21, 0], [cr * 1.02, L * 0.064],
      [cr * bell * 0.85, L * 0.144], [cr * bell, L * 0.184], [cr * bell * 0.946, L * 0.2],
      [cr * bell * 0.762, L * 0.2], [cr * 0.7, L * 0.06], [cr * 0.7, 0]],
      [L * 0.8, 0, z], 'x', Math.ceil(SM / rc.segK));
    rc.lathe(kit.plasma, [[0, 0], [cr * 0.72, 0], [cr * 0.72, L * 0.05], [0, L * 0.05]], [L * 0.8, 0, z], 'x', SM);
    C.muzzle(L + r * 0.05, 0, z);
  }
  C.t.shot = lance ? 'beam' : 'orb';
  C.t.rate = 1.6;
}

// ---- flame projector -------------------------------------------------------------------------------------------------
export function flame(C: WCtx): void {
  const { p, rc, kit, r, y0 } = C;
  const big = C.tier >= 4, h = r * 0.5;
  const top = mechHousing(C, r * 1.6, r * 0.72, h, 0.5) - y0, lv = C.mh!.lv;
  C.t.pitch.position.set(r * 0.5, y0 + h * 0.5, 0);
  const napalm = C.mod.id === 'napalm';
  const L = r * (big ? 1.94 : napalm ? 1.54 : 1.29), w = r * (big ? 0.36 : napalm ? 0.25 : 0.16), hh = r * 0.13;
  if (big || napalm) for (const s of [-1, 1]) {
    const z = s * w * 0.89;
    drum(rc, kit.trim, L * 0.22, 0, z, hh * 0.56, L * 0.7, 10);
    jacket(rc, kit.panel, L * 0.29, L * 0.79, 0, z, hh * 1.66, hh * 1.22, 0.54);
    if (big) drum(rc, kit.steel, L * 0.68, -hh * 0.85, z, hh * 0.37, L * 0.31, 10);
  }
  // fuel cells riding the receiver: rounded tanks with a hot band, dark end caps, hoses running forward to the nozzle
  const tR = r * (big ? 0.208 : lv ? 0.13 : 0.1), ty = top * 0.5 + tR * 0.75;
  const tankLength = r * (big ? 1.51 : 0.62), tankX = r * (big ? -0.17 : -0.42);
  for (const s of [-1, 1]) {
    const zc = s * r * (big ? 0.465 : 0.2);
    capsule(p, kit.hull2, tankX, ty, zc, tR, tankLength, 'x', 14);
    ring(p, kit.hazard, tankX, ty, zc, tR * 0.85, tR * 1.04, r * 0.07, 14);
    ring(p, kit.trim, tankX + tankLength * 0.29, ty, zc, tR * 0.7, tR * 1.06, r * 0.05, 14);
    if (big) {
      jacket(p, kit.hull, tankX - tankLength * 0.48, tankX + tankLength * 0.47, ty - tR * 0.79, zc, tR * 1.32, tR * 2.47);
      ring(p, kit.steel, tankX - tankLength * 0.32, ty, zc, tR * 0.84, tR * 1.074, r * 0.085, 12);
      drum(p, kit.trim, tankX + tankLength * 0.43, ty, zc, tR * 0.56, tR * 0.85, 12);
      cable(p, kit.rubber, [tankX + tankLength * 0.51, ty, zc], [L * 0.49, 0, s * w], r * 0.058, [0, 0, s * r * 0.2], 6);
    } else {
      cable(p, kit.rubber, [-r * 0.12, ty, zc], [r * 0.05, hh * 0.9, s * w * 0.4], r * 0.03, [0, r * 0.05, s * r * 0.02], 4);
    }
  }
  // nozzle: smooth rounded sections flaring flat and wide toward the mouth, a team armour plate over its top with a
  // hot slot, a dark lower jaw plate, a hot mouth inside a dark lip, a pilot igniter under it
  sloft(rc, kit.hull2, [[0, 1, 0.7], [L * 0.55, 0.9, 0.75], [L * 0.85, 0.72, 1.12], [L, 0.64, 1.38]].map(([x, a, c]) => rbox(x, 0, 0, hh * a, w * c, 16, 3)));
  // A sliding purge valve exposes the preheated pilot channel.
  C.travel = [-L * 0.134, 0, 0];
  for (const s of [-1, 1]) drum(p, kit.joint, L * 0.075, hh * 1.04, s * w * 0.48, hh * 0.15, L * 0.621, 10);
  sloft(C.action, kit.hull, [[0.22, 0.158, 0.635], [0.292, 0.273, 0.783],
    [0.625, 0.244, 0.68], [0.692, 0.151, 0.572]].map(([x, a, b]) =>
    rbox(x * L, hh * 1.043, 0, hh * a, w * b, 14, 3.04)));
  cbox(p, kit.panel, L * 0.16, hh * 1.12, 0, L * 0.22, hh * 0.22, w * 1.1, hh * 0.08, undefined, 0.8);
  win(C.action, kit, kit.hot, L * 0.48, hh * 1.30, 0, L * 0.26, w * 0.6, 'y', 1, hh * 0.15);
  cbox(rc, kit.trim, L * 0.6, -hh * 0.8, 0, L * 0.5, hh * 0.32, w * 1.6, hh * 0.1);
  bx(rc, kit.rubber, L + r * 0.004, 0, 0, r * 0.02, hh * 1.25, w * 2.65);
  bx(rc, kit.hot, L + r * 0.012, 0, 0, r * 0.02, hh * 0.8, w * 2.3);
  drum(rc, kit.trim, L * 0.8, -hh * 1.15, 0, r * 0.04, L * 0.18, 10);
  rc.lathe(kit.lamp, [[0, 0], [r * 0.03, 0], [r * 0.03, r * 0.02], [0, r * 0.02]], [L * 0.98, -hh * 1.15, 0], 'x', 10);
  C.muzzle(L + r * 0.05, 0, 0);
  C.t.shot = 'flame';
  C.t.rate = 0.12;
}

// ---- pulse carbine (machine guns, autocannons, quad AA, scatterguns, flak, point defence, sniper) -----------------
// Geometry is authored in ring radii. Feed type determines the silhouette of
// the receiver. Barrel spacing is an independent minimum for the moving slide.
type Feed = 'belt' | 'drum' | 'tray' | 'hopper' | 'saddle' | 'tube' | 'optic';
interface Action {
  feed: Feed; reach: number; width: number; pitch: number;
  brake: 'slot' | 'cone' | 'flash' | 'block' | 'none';
}
const actions: Record<string, Action> = {
  mg:         { feed: 'belt',   reach: 1.84, width: 0.57, pitch: 0,    brake: 'flash' },
  twinmg:     { feed: 'saddle', reach: 1.68, width: 0.82, pitch: 0.35, brake: 'flash' },
  hmg:        { feed: 'drum',   reach: 2.19, width: 0.7,  pitch: 0,    brake: 'slot' },
  shotgun:    { feed: 'tube',   reach: 1.27, width: 0.65, pitch: 0,    brake: 'none' },
  flechette:  { feed: 'tray',   reach: 1.64, width: 0.84, pitch: 0,    brake: 'cone' },
  ac20:       { feed: 'tray',   reach: 2.31, width: 0.74, pitch: 0,    brake: 'slot' },
  autocannon: { feed: 'belt',   reach: 2.41, width: 0.68, pitch: 0,    brake: 'block' },
  twin30:     { feed: 'drum',   reach: 2.13, width: 0.83, pitch: 0.47, brake: 'slot' },
  ac40:       { feed: 'hopper', reach: 2.69, width: 0.75, pitch: 0,    brake: 'block' },
  quad20:     { feed: 'saddle', reach: 1.86, width: 0.86, pitch: 0.58, brake: 'flash' },
  sniper:     { feed: 'optic',  reach: 3.72, width: 0.56, pitch: 0,    brake: 'block' },
  flak:       { feed: 'drum',   reach: 1.96, width: 0.74, pitch: 0,    brake: 'cone' },
  heavyflak:  { feed: 'hopper', reach: 2.14, width: 0.94, pitch: 0.36, brake: 'slot' },
  skyfortress:{ feed: 'tray',   reach: 2.47, width: 0.91, pitch: 0.56, brake: 'block' },
};

export function carbine(C: WCtx): void {
  const { p, rc, kit, r } = C;
  const v = C.mod.visual, sniper = v === 'sniper', flak = v === 'flak', pd = v === 'pointdef', scat = v === 'shotgun';
  const spec = actions[C.mod.id] ?? actions.mg;
  const h = r * (flak ? 0.55 : 0.5);
  mechHousing(C, r * (sniper ? 1.8 : 1.5), r * spec.width, h, sniper ? 1.1 : 0.7);
  const { l, w, h: body } = C.mh!;
  const nb = Math.max(1, C.nb), cols = nb >= 4 ? 2 : Math.min(nb, 3), rows = nb >= 4 ? 2 : 1;
  const R = C.bore * (scat ? 1.48 : flak ? 0.87 : 0.916), gap = Math.max(R * 3.25, r * spec.pitch);
  if (nb > 1) {
    jacket(p, kit.hull2, -l * 0.12, l * 0.4, 0, 0, (rows - 1) * gap + 3.3 * R, (cols - 1) * gap + R * 4.5);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const y = (i - (rows - 1) / 2) * gap, z = (j - (cols - 1) / 2) * gap;
    const L = barrel(C, rc, { len: r * spec.reach, rad: R, x0: r * 0.1, y, z, sleeve: sniper || spec.feed === 'belt',
      cap: sniper ? 48 : 32, brake: spec.brake });
    if (nb > 1) {
      rc.lathe(kit.trim, [[R, 0], [R * 1.54, 0], [R * 1.42, L * 0.171],
        [R * 1.04, L * 0.29], [R, L * 0.29]], [l * 0.22, y, z], 'x', 14);
    }
    if (spec.brake === 'cone') {
      const x = L + r * 0.1;
      rc.lathe(kit.hull2, [[1.28*R,-2.7*R],[1.56*R,-2.7*R],[1.97*R,-0.26*R],[1.89*R,0],[1.18*R,0]], [x,y,z], 'x', 10);
    }
    if (C.mod.id === 'hmg') {
      // A heavy round water jacket with a bracketed return line.
      drum(rc, kit.trim, L * 0.1, 0, 0, R * 2.04, L * 0.59, 14);
      drum(rc, kit.hull2, L * 0.13, 0, 0, R * 2.16, L * 0.46, 14);
      band(rc, kit.steel, L * 0.63, 0, 0, R * 2.17, R * 0.69, 12);
      drum(rc, kit.metal, L * 0.1, 0, R * 2.14, R * 0.49, L * 0.53, 8);
    } else if (C.mod.id === 'ac20') {
      // Rounded recuperator with a separate sprung guide rod.
      sloft(rc, kit.hull2, [[0.082, 0.404, 2.04, 1.621], [0.339, 0.591, 1.997, 1.61],
        [0.57, 0.289, 1.546, 1.272], [0.714, 0.152, 1.126, 1.041]]
        .map(([x, y, h, w]) => rbox(x * L, y * R, 0, h * R, w * R, 12, 2.61)));
      drum(rc, kit.panel, L * 0.113, R * 2.179, 0, R * 0.744, L * 0.374, 14);
      drum(rc, kit.metal, L * 0.46, R * 1.953, 0, R * 0.421, L * 0.188, 12);
      band(rc, kit.trim, L * 0.641, R * 1.213, 0, R * 1.192, R * 0.333, 12);
      jacket(p, kit.trim, -l * 0.48, l * 0.26, 0, w, h * 0.41, w * 1.36);
      sloft(p, kit.hull, [[-0.579, 0.042, 1.15, 0.247, 0.247], [-0.416, 0.113, 1.437, 0.39, 0.381],
        [-0.056, 0.103, 1.414, 0.347, 0.348], [0.166, -0.044, 1.18, 0.225, 0.237]]
        .map(([x, y, z, rh, rw]) => rbox(x * l, y * h, z * w, h * rh, w * rw, 12, 3.14)));
    }
    if (spec.feed === 'tube') {
      drum(rc, kit.hull2, r * 0.05, -1.76 * R, z, R * 0.72, L * 0.8, 10);
      jacket(rc, kit.trim, L * 0.58, L * 0.73, -R * 0.72, z, R * 3.75, R * 2.64);
    }
  }
  // Feed mechanisms move in elevation, while only the breech and tube recoil.
  const rear = -l * 0.29;
  if (spec.feed === 'optic') {
    const y = R * 2.4 + r * 0.14;
    jacket(rc, kit.trim, r * 0.21, r * 0.96, y * 0.61, 0, y * 0.7, r * 0.15);
    scope(rc, kit, r * 0.4, y, 0, r * 0.075, r * 0.95, kit.glass);
    cbox(rc, kit.hull2, r * 1.32, -R * 1.13, 0, r * 1.6, R * 0.7, R * 1.9);
  } else if (spec.feed === 'drum' || spec.feed === 'belt' || spec.feed === 'saddle') {
    const rad = r * (flak ? 0.32 : C.mod.id === 'hmg' ? 0.31 : 0.226);
    for (const s of nb > 1 ? [-1, 1] : [1]) {
      const z = s * (w * 0.82 + rad * 0.35);
      jacket(p, kit.trim, rear - l * 0.21, rear + l * 0.26, 0, z * 0.55, rad * 1.4, Math.abs(z));
      if (spec.feed === 'drum') {
        drum(p, kit.hull, rear, 0, z - rad * 0.47, rad, rad * 0.94, 14, 'z');
        for (const [rr, off] of [[0.82, 0.47], [0.34, 0.57]]) {
          p.cyl(rr > 0.5 ? kit.trim : kit.steel, rad * rr, rad * rr * 0.91, rad * 0.13,
            [rear, 0, z + s * rad * off], s > 0 ? 'z' : '-z', 12);
        }
      } else {
        const bin = (x: number, y: number, offset: number, height: number, width: number) =>
          rbox(l * x, rad * y, z + s * rad * offset, rad * height, rad * width, 10, 2.66);
        sloft(p, kit.hull2, [
          bin(-0.66, -0.17, -0.39, 0.49, 0.42), bin(-0.488, 0.04, -0.03, 0.99, 0.71),
          bin(-0.277, 0, 0.088, 0.982, 0.79), bin(0.084, -0.19, -0.26, 0.387, 0.425),
        ]);
        sloft(p, kit.panel, [
          bin(-0.565, 0.43, -0.144, 0.28, 0.497), bin(-0.45, 0.765, 0.033, 0.396, 0.586),
          bin(-0.286, 0.73, 0.08, 0.34, 0.628), bin(-0.208, 0.51, 0.025, 0.238, 0.52),
        ]);
        if (geoDetail() >= 1) for (let i = 0; i < 6; i++) {
          const f = i / 5;
          p.cyl(kit.fitting, r * 0.037, r * 0.027, r * 0.25, [-r * 0.13, rad * (0.56 + 0.73 * Math.sin(f * Math.PI)), z * (1 - f * 0.68)], 'x', 6);
        }
      }
    }
  } else if (spec.feed !== 'tube') {
    const tall = spec.feed === 'hopper', rise = body * (tall ? 0.9 : 0.46);
    const width = w * (tall ? 0.58 : 1.28);
    jacket(p, kit.trim, rear - l * 0.18, rear + l * 0.22, body * 0.39, 0, rise + body * 0.21, width);
    jacket(p, kit.panel, rear - l * 0.21, rear + l * 0.17, body * 0.42 + rise * 0.4, 0, rise * 0.64, width * 1.08);
    if (geoDetail() >= 1) for (const u of [-0.3, 0, 0.3]) {
      p.cyl(kit.fitting, R * 0.4, R * 0.32, l * 0.33, [rear - l * 0.19, body * 0.42 + rise * 0.69, width * u], 'x', 7);
    }
  }
  // Reciprocating feed slide exposed on the crown. Belt-fed actions
  // shuttle across the receiver. On magazine-fed weapons the locking
  // lug travels aft instead. The rails remain fixed on the trunnion.
  const lateral = spec.feed === 'belt' || spec.feed === 'saddle' || spec.feed === 'drum';
  const slideX = l * (lateral ? -0.045 : 0.044);
  const slideY = Math.max(body * 0.718, (rows - 1) * gap / 2 + R * 1.67);
  const sx = l * 0.16, sw = w * 0.311;
  C.travel = lateral ? [0, 0, -w * 0.338] : [-l * 0.153, 0, 0];
  cbox(p, kit.trim, slideX - (lateral ? 0 : sx * 0.5), slideY - body * 0.123, 0,
    sx * (lateral ? 1.36 : 2.44), body * 0.252, sw * (lateral ? 3.1 : 1.34), body * 0.051);
  for (const s of [-1, 1]) {
    if (lateral) drum(p, kit.metal, slideX + s * sx * 0.551, slideY, -sw * 1.47,
      body * 0.045, 2.94 * sw, 10, 'z');
    else drum(p, kit.metal, slideX - sx * 1.59, slideY, s * sw * 0.599, body * 0.043, 2.21 * sx, 10);
  }
  const offset = lateral ? sw * 0.51 : 0;
  cbox(C.action, kit.hull2, slideX, slideY + body * 0.044, offset, sx, body * 0.154, sw, body * 0.042);
  drum(C.action, kit.joint, slideX - sx * 0.357, slideY + body * 0.115, offset, body * 0.069, sx * 0.714, 10);
  if (geoDetail() >= 1) {
    // Exposed cartridge shoulders disappear into the feed gate. Flanking
    // tie bars carry the load across the split in the barrel jacket.
    if (lateral) for (const q of [-0.81, -0.42]) {
      C.action.cyl(kit.fitting, body * 0.081, body * 0.053, sx * 0.84,
        [slideX - sx * 0.43, slideY + body * 0.072, offset + sw * q], 'x', 9);
    }
    for (const s of [-1, 1]) {
      const z = s * w * 0.397;
      drum(p, kit.joint, -l * 0.32, body * 0.396, z, body * 0.078, l * 0.466, 12);
      ring(p, kit.trim, -l * 0.204, body * 0.396, z, body * 0.063, body * 0.105, l * 0.039, 10);
    }
  }
  if (flak) C.t.pitch.rotation.z = 0.5;
  C.t.shot = flak ? 'shell' : pd ? 'beam' : 'tracer';
  C.t.rate = flak ? 0.35 : pd ? 0.3 : sniper ? 2.0 : scat ? 0.5 : nb >= 4 ? 0.1 : C.tier === 1 ? 0.12 : 0.2;
}

// ---- artillery cradle (mortar, howitzer, barrage, cluster, doomsday) ------------------------------------------------
// Reach, tube calibre multiplier, barrel separation and elevation at rest.
const ordnance: Record<string, [number, number, number, number]> = {
  grenade:    [1.13, 1.43, 0, 0.63],
  mortar:     [1.94, 1.32, 0, 0.99],
  firebomb:   [1.45, 1.74, 0, 0.83],
  howitzer:   [3.38, 1.03, 0, 0.45],
  barrage:    [2.27, 0.92, 0.47, 0.56],
  clusterhow: [2.77, 1.1, 0.67, 0.54],
  doomsday:   [3.86, 1.21, 0.83, 0.41],
};
export function artillery(C: WCtx): void {
  const { rc, kit, r } = C;
  const mortar = C.mod.visual === 'mortar', nb = Math.max(1, C.nb), xl = C.tier >= 5;
  mechHousing(C, r * (mortar ? 1.3 : 1.9), r * (nb > 1 ? 0.85 : 0.7), r * 0.6, mortar ? 0.5 : 1.0, 1);
  const [reach, scale, separation, elevation] = ordnance[C.mod.id] ?? ordnance.howitzer;
  const R = Math.min(C.bore * scale, r * (nb > 1 ? 0.19 : 0.24));
  const gap = Math.max(R * 3.43, r * separation), len = r * reach;
  if (nb > 1) jacket(C.p, kit.hull2, -r * 0.42, r * 0.67, 0, 0, r * 0.64, gap * (nb - 1) + R * 3.7);
  if (C.mod.id === 'grenade') {
    drum(C.p, kit.hull, -r * 0.11, 0, 0.19 * r, r * 0.29, r * 0.34, 12, 'z');
    drum(C.p, kit.trim, -r * 0.11, 0, 0.51 * r, r * 0.19, r * 0.066, 10, 'z');
  } else if (C.mod.id === 'firebomb') {
    for (const s of [-1, 1]) {
      capsule(C.p, kit.hull2, -r * 0.17, 0, s * r * 0.51, r * 0.19, r * 0.95);
      band(C.p, kit.hazard, 0, 0, s * r * 0.51, r * 0.197, r * 0.11);
    }
  }
  for (let k = 0; k < nb; k++) {
    const z = (k - (nb - 1) / 2) * gap;
    const L = barrel(C, rc, { len, rad: R, x0: r * 0.1, z, cap: 32, sleeve: !mortar, evac: !mortar, brake: mortar ? 'none' : 'slot' });
    if (mortar) {
      const muzzle = r * 0.1 + L;
      ring(rc, kit.fitting, muzzle - R * 0.66, 0, z, R * 1.04, R * 1.44, R * 0.62, 12);
      if (C.mod.id === 'mortar') for (const s of [-1, 1]) {
        rc.strut(kit.steel, [0, -r * 0.09, s * r * 0.43], [L * 0.72, 0, s * R], r * 0.046, r * 0.03, 8);
      }
    } else {
      // A cradle and two exposed guide cylinders under the barrel.
      // The outer ram sleeves stay fixed as their bright stems telescope.
      const run = xl ? 0.518 : 0.424;
      sloft(C.p, kit.hull2, [[0.006, 1.81, 1.61], [0.16, 1.873, 1.626],
        [run * 0.699, 1.733, 1.488], [run, 1.312, 1.224]]
        .map(([x, h, w]) => rbox(x * L, 0, z, R * h, R * w, 16, 2.86)));
      for (const s of [-1, 1]) {
        const dz = z + s * R * 1.069;
        drum(C.p, kit.hull, L * 0.086, -R * 1.468, dz, R * 0.442, L * 0.224, 14);
        drum(rc, kit.joint, L * 0.231, -R * 1.468, dz, R * 0.229, L * (run - 0.149), 12);
        rc.strut(kit.trim, [L * (run + 0.069), -R * 1.468, dz], [L * (run + 0.069), -R * 0.791, z + s * R * 0.542],
          R * 0.367, R * 0.341, 12);
      }
      band(rc, kit.trim, L * (run + 0.069), 0, z, R * 1.346, R * 0.566, 14);
    }
  }
  // The rear loading gate drops between fixed cheek guides on discharge.
  const { l, h, w } = C.mh!;
  const rear = -l * 0.718;
  C.travel = [0, -h * (mortar ? 0.251 : 0.417), 0];
  for (const s of [-1, 1]) {
    cbox(C.p, kit.trim, rear + l * 0.06, -h * 0.118, s * w * 0.374,
      l * 0.147, h * 0.869, w * 0.133, h * 0.049);
    drum(C.p, kit.joint, rear, -h * 0.493, s * w * 0.329, h * 0.067, h * 0.826, 10, 'y');
  }
  cbox(C.action, kit.hull2, rear - h * 0.118, h * 0.136, 0, h * 0.271, h * 0.747, w * 0.675, h * 0.073);
  drum(C.action, kit.joint, rear - h * 0.292, h * 0.134, 0, h * 0.236, h * 0.156, 14);
  drum(C.action, kit.trim, rear - h * 0.339, h * 0.134, 0, h * 0.166, h * 0.074, 14);
  C.t.pitch.rotation.z = elevation;
  C.t.shot = 'shell';
  C.t.rate = mortar ? 1.4 : xl ? 3 : 2.4;
}

// ---- field emitter (heat ray, EMP / stun / disarm, slow beam, sonic, gravity) ---------------------------------------
export function emitter(C: WCtx): void {
  const { rc, kit, r } = C;
  const v = C.mod.visual, id = C.mod.id;
  const core = v === 'heatray' ? kit.hot : v === 'gravity' ? kit.plasma : v === 'slowbeam' ? kit.glow : v === 'sonic' ? kit.lamp : kit.rail;
  mechHousing(C, r * 1.5, r * 0.66, r * 0.55, 0.6);
  const topology: Record<string, [number, number, number]> = {
    heatray: [1.59, 0.25, 4], entropy: [1.85, 0.29, 3], stungun: [0.89, 0.19, 2],
    empcannon: [1.02, 0.37, 4], disarm: [1.46, 0.23, 2], slowbeam: [1.35, 0.32, 3],
    sonic: [0.87, 0.41, 3], gravity: [1.09, 0.39, 4],
  };
  const [reach, radius, poles] = topology[id] ?? topology.heatray;
  const L = r * reach, e = r * radius, x = r * 0.3 + L;
  rc.lathe(kit.hull2, [[0, 0], [e * 1.04, 0], [e * 1.291, r * 0.219],
    [e * 1.226, r * 0.333], [e * 0.945, r * 0.472], [e * 0.73, r * 0.528], [0, r * 0.528]],
    [0, 0, 0], 'x', Math.ceil(16 / rc.segK));
  if (v === 'heatray' || id === 'empcannon') {
    const count = id === 'entropy' ? 3 : 5;
    for (let i = 0; i < count; i++) coil(rc, kit.steel, r * 0.42 + L * i * 0.115, 0, 0, e * 0.57, e * 1.17, e * 0.157);
  } else if (v === 'slowbeam' || id === 'disarm') {
    coil(rc, kit.panel, x - L * 0.26, 0, 0, e * 0.63, e * 1.4, e * 0.39);
  }
  // coil drum behind the focus: dark discs with a glowing band, a glowing feed rod forward to the core
  drum(rc, kit.trim, r * 0.22, 0, 0, e * 0.62, r * 0.12);
  ring(rc, core, r * 0.37, 0, 0, e * 0.3, e * 0.6, r * 0.05);
  drum(rc, kit.hull2, r * 0.4, 0, 0, e * 0.58, r * 0.1);
  rc.lathe(core, [[0, 0], [e * 0.12, 0], [e * 0.12, L * 0.7], [0, L * 0.7]], [r * 0.5, 0, 0], 'x', 10);
  // The retracting pole shoes slide over the charged bus. Their
  // visible length varies with the type of emitter.
  C.travel = [-L * (v === 'sonic' ? 0.088 : 0.179), 0, 0];
  for (let i = 0; i < poles; i++) {
    const a = (i / poles) * Math.PI * 2 + Math.PI / poles, ca = Math.cos(a), sa = Math.sin(a), rot: V3 = [Math.PI / 2 - a, 0, 0];
    cbox(C.p, kit.hull2, r * 0.3 + L * 0.5, sa * e * 1.05, ca * e * 1.05, L * 0.95, e * 0.4, e * 0.46, e * 0.1, rot, 0.7);
    cbox(C.action, kit.hull, r * 0.3 + L * 0.536, sa * e * 1.3, ca * e * 1.3, L * 0.6, e * 0.19, e * 0.375, e * 0.06, rot, 0.8);
    drum(C.action, kit.metal, r * 0.3 + L * 0.68, sa * e * 1.32, ca * e * 1.32, e * 0.116, L * 0.164, 10);
    bx(C.p, core, r * 0.3 + L * 0.62, sa * e * 0.82, ca * e * 0.82, L * 0.5, e * 0.06, e * 0.16, rot);
  }
  drum(rc, kit.metal, r * 0.48, 0, 0, e * 0.21, x - r * 0.51, 10);
  ring(rc, kit.fitting, x - e * 0.14, 0, 0, e * 0.57, e * 1.09, e * 0.18, 12);
  // the focus: a frame (a ring, a parabolic dish on the sonic pulser, a second crossed ring on the gravity gun) round a
  // big glowing orb
  if (v === 'sonic') rc.lathe(kit.panel, [[e * 0.3, 0], [e * 1.25, e * 0.45], [e * 1.12, e * 0.5], [e * 0.25, e * 0.12], [e * 0.3, 0]], [x - e * 0.3, 0, 0], 'x', SM);
  else coil(rc, kit.trim, x, 0, 0, e * 0.72, e * 1.0, e * 0.24);
  if (v === 'gravity') rc.lathe(kit.panel, [[e * 0.82, 0], [e * 0.95, 0], [e * 0.95, e * 0.12], [e * 0.82, e * 0.12], [e * 0.82, 0]], [x, 0, 0], 'y', SM, [0, 0, 0]);
  rc.lathe(core, [[0, -e * 0.5], [e * 0.3, -e * 0.42], [e * 0.5, -e * 0.15], [e * 0.5, e * 0.15], [e * 0.3, e * 0.42], [0, e * 0.5]], [x + e * 0.05, 0, 0], 'x', SM);
  C.muzzle(x + e * 0.6, 0, 0);
  C.t.shot = v === 'sonic' || id === 'empcannon' ? 'orb' : 'beam';
  C.t.rate = v === 'heatray' ? 0.7 : id === 'stungun' ? 0.8 : id === 'empcannon' ? 1.3 : v === 'slowbeam' ? 1.0 : v === 'sonic' ? 1.1 : 1.2;
}

// ---- rail driver ---------------------------------------------------------------------------------------------------
/** Independent laminated rail pair for one Spinal Mass Driver exit.
 * Four corner ties keep the sabot path open through both restraint yokes. */
function spinalRails(C: WCtx, start: number, end: number, z: number, a: number) {
  const { rc, kit } = C;
  const span = end - start, fine = geoDetail() >= 1;
  const x = (f: number) => start + span * f;
  for (const s of [-1, 1]) {
    const spar = (f: number, rise: number, height: number, width: number) =>
      rbox(x(f), s * a * rise, z, height * a, width * a, 10, 3.45);
    // The steel rail sits on a tapered insulator that loses depth toward
    // the tip. The projectile rides on a narrow, replaceable wear strip.
    sloft(rc, kit.joint, [
      spar(0, 1.16, 0.63, 1.06), spar(0.295, 1.14, 0.61, 0.97),
      spar(0.534, 0.937, 0.408, 0.68), spar(0.913, 0.863, 0.34, 0.63),
      spar(1, 0.821, 0.3, 0.6),
    ]);
    bx(rc, kit.steel, x(0.5), s * a * 0.471, z, span, a * 0.22, a * 1.14);
    sloft(rc, kit.hull2, [
      spar(0.043, 1.19, 0.52, 1.12), spar(0.112, 1.36, 0.823, 1.292),
      spar(0.218, 1.32, 0.77, 1.236), spar(0.293, 1.335, 0.546, 1.064),
      spar(0.419, 1.24, 0.329, 0.73),
    ]);
    sloft(rc, kit.hull, [
      spar(0.732, 1.13, 0.198, 0.598), spar(0.806, 1.145, 0.405, 0.865),
      spar(0.853, 1.128, 0.454, 0.893), spar(0.927, 1.018, 0.299, 0.674),
    ]);
    jacket(rc, kit.metal, x(0.939), end, s * a * 0.926, z, a * 0.883, a * 1.51, 0.74);
    for (const side of [-1, 1]) {
      const off = side * a;
      rc.strut(kit.fitting, [x(0.228), s * a * 1.29, z + off], [x(0.83), s * a * 0.9, z + off * 0.67],
        a * 0.153, a * 0.091, 8);
      if (fine) bx(rc, kit.metal, x(0.969), s * a * 0.91, z + off * 0.694,
        span * 0.023, a * 0.173, a * 0.121);
    }
    if (fine) {
      jacket(rc, kit.trim, x(0.105), x(0.222), s * a * 2.074, z, a * 0.279, a * 1.67);
      for (let i = 0; i < 5; i++) bx(rc, kit.metal, x(0.119 + i * 0.021),
        s * a * (2.242 - i * 0.008), z, a * 0.23, a * 0.16, a * 1.31, [0, 0, s * 0.4]);
    }
  }
  for (const f of [0.304, 0.795]) {
    const w = f < 0.5 ? 1.085 : 0.844;
    for (const s of [-1, 1]) {
      // Crossheads above and below the bore attach to inclined side ties.
      jacket(rc, kit.metal, x(f) - a * 0.61, x(f) + a * 0.53,
        s * a * 1.64 * w, z, a * 0.541, a * 2.45 * w);
      const side = z + s * a * w;
      rc.strut(kit.trim, [x(f) - a * 0.25, a * 1.68 * w, side],
        [x(f) + a * 0.25, -a * 1.68 * w, side], a * 0.26, a * 0.26, 8);
      if (fine) for (const top of [-1, 1]) {
        drum(rc, kit.steel, x(f) - top * a * 0.25, top * a * 1.64 * w,
          side + s * a * 0.242 - a * 0.057, a * 0.159, a * 0.114, 6, 'z');
      }
    }
  }
}

/** The armoured breech elevates on the standard yoke. The silver recoil
 *  slide, insulated spars, compression collars and muzzle travel together. */
export function railDriver(C: WCtx): void {
  const { p, rc, kit, r } = C;
  const xl = C.tier >= 5, twin = C.nb >= 2;
  const lv = C.arm < 0.34 ? 0 : C.arm < 0.67 ? 1 : 2;
  const l = r * 1.8 * (lv === 2 ? 1 : lv ? 0.85 : 0.62);
  const w = r * 0.78 * (lv === 2 ? 1 : lv ? 0.8 : 0.55);
  const h = r * 0.5 * (lv === 2 ? 1 : lv ? 0.85 : 0.65);
  C.mh = { l, w, h, lv };
  C.acc = true;
  // Keep the two separate recoil axes of the spinal gun. Constrain the
  // envelope of the insulators independently of the projectile calibre.
  const bore = Math.max(C.bore * 1.2, r * 0.11) * (twin ? 0.85 : 1);
  const axis = twin ? bore * 1.95 : 0;
  const a = Math.min(bore, r * (twin ? 0.114 : 0.135));
  const rifle = C.mod.id === 'lightrail';
  const end = r * (xl ? 4.14 : rifle ? 2.74 : 3.49);
  const base = l * 0.34;
  const pack = Math.max(w * 0.54, axis + a * 1.24);
  // A narrow stepped mantlet telescopes out of a broader faceted receiver.
  jacket(p, kit.trim, -l * 0.68, base, 0, 0, h * 1.02, pack * 2.1);
  // A removable breech cover with a recessed locking spindle for each bore.
  // The lid stays with the receiver as the two slides run forward.
  const rear = -l * 0.68;
  jacket(p, kit.hull2, rear - h * 0.135, rear + h * 0.045, 0, 0, h * 0.89, pack * 1.82);
  jacket(p, kit.hull, rear - h * 0.17, rear - h * 0.11, 0, 0, h * 0.72, pack * 1.62);
  for (const z of twin ? [-axis, axis] : [0]) {
    const x = rear - h * 0.22;
    ring(p, kit.armor2, x, 0, z, h * 0.14, h * 0.21, h * 0.075, 16);
    drum(p, kit.trim, x + h * 0.012, 0, z, h * 0.14, h * 0.068, 12);
    drum(p, kit.fitting, x - h * 0.02, 0, z, h * 0.087, h * 0.045, 6);
    if (geoDetail() >= 1) for (const side of [-1, 1]) {
      drum(p, kit.steel, x + h * 0.025, h * 0.23 * side, z, h * 0.026, h * 0.04, 6);
    }
  }
  // Split breech, with a longitudinal channel between the two removable
  // insulating shells. The cheeks taper out to the guide rods instead of
  // spanning the full width of the yoke from end to end.
  const fine = geoDetail() >= 1;
  for (const s of [-1, 1]) {
    const shell = (x: number, y: number, z: number, rh: number, rw: number) =>
      rbox(l * x, y * h, s * z * pack, rh * h, rw * pack, fine ? 16 : 10, 2.84);
    sloft(p, kit.hull2, [
      shell(-0.68, 0, 0.49, 0.43, 0.46), shell(-0.59, 0.04, 0.59, 0.56, 0.574),
      shell(-0.39, 0.09, 0.64, 0.59, 0.544), shell(-0.33, 0.077, 0.64, 0.558, 0.51),
    ]);
    sloft(p, kit.hull, [
      shell(-0.315, 0.065, 0.604, 0.548, 0.524), shell(-0.266, 0.091, 0.62, 0.59, 0.55),
      shell(0.053, 0.041, 0.612, 0.556, 0.55), shell(0.298, 0.018, 0.53, 0.53, 0.497),
      shell(0.407, 0.018, 0.53, 0.409, 0.398),
    ]);
    // Outer shock strut descends into a tapered heel under the accelerator.
    const side = s * (pack + w * 0.145);
    p.strut(kit.joint, [-l * 0.51, -h * 0.17, side], [l * 0.37, -h * 0.22, side], h * 0.147, h * 0.087, 12);
    sloft(p, kit.panel, [
      shell(-0.381, -0.06, 1.075, 0.26, 0.108), shell(-0.119, -0.041, 1.241, 0.474, 0.241),
      shell(0.119, -0.079, 1.232, 0.42, 0.242), shell(0.32, -0.198, 1.176, 0.279, 0.194),
      shell(xl ? 0.574 : 0.443, -0.234, 0.85, 0.109, 0.134),
    ]);
    if (!fine) continue;
    // Angled heat rejection vanes between the two insulator groups.
    for (let i = 0; i < 5; i++) {
      bx(p, kit.trim, l * (-0.495 + 0.027 * i), h * (0.655 + 0.005 * i), s * pack * 0.639,
        l * 0.014, h * 0.065, pack * 0.471, [0, 0, 0.42]);
    }
    cable(p, kit.joint, [rear, 0, s * pack * 0.821], [-l * 0.17, h * 0.171, side],
      h * 0.046, [0, h * 0.215, s * w * 0.166], 8);
  }
  jacket(p, kit.trim, base - l * 0.065, base + a * 1.3, 0, 0, h * 0.99, pack * 2.06);
  if (rifle) {
    jacket(p, kit.trim, -l * 0.34, l * 0.24, h * 0.56, 0, r * 0.12, r * 0.23);
    scope(p, kit, -l * 0.27, h * 0.76, 0, r * 0.097, r * 1.06, kit.glass);
  } else if (!xl) {
    for (const s of [-1, 1]) {
      jacket(rc, kit.hull, base * 0.44, end * 0.44, 0, s * a * 1.44, a * 2.56, a * 1.25, 0.53);
      drum(rc, kit.steel, base, 0, s * a * 1.48, a * 0.28, end * 0.38, 10);
    }
  } else {
    jacket(rc, kit.trim, base + a * 0.31, base + a * 1.52, 0, 0, a * 2.59, 2 * axis + a);
  }
  for (const z of twin ? [-axis, axis] : [0]) {
    jacket(rc, kit.steel, base - a, base + a * 2.7, 0, z, a * 3.36, a * 2.24);
    jacket(rc, kit.hull2, base + a * 1.9, base + a * 4.4, 0, z, a * 3.55, a * 2.38, 0.88);
    // Two exposed conductors bridge the acceleration gap. Short shoes
    // carry the load across the opening, leaving daylight down the barrel.
    const start = base + a * 2;
    if (C.mod.id === 'massdriver') {
      spinalRails(C, start, end, z, a);
      C.muzzle(end + a * 0.04, 0, z);
      continue;
    }
    const span = end - start, mid = start + span / 2;
    for (const s of [-1, 1]) {
      const spar = (f: number, rise: number, height: number, width: number) =>
        rbox(start + span * f, s * a * rise, z, height * a, width * a, 10, 3.42);
      sloft(rc, kit.panel, [
        spar(0, 1.11, 0.536, 0.951), spar(0.15, 1.13, 0.559, 0.97),
        spar(0.374, 1.046, 0.446, 0.768), spar(0.652, 0.962, 0.364, 0.681),
        spar(0.898, 0.985, 0.402, 0.749), spar(0.975, 1, 0.371, 0.719),
      ]);
      bx(rc, kit.metal, mid - a * 0.38, s * a * 0.502, z, span - a * 0.76, a * 0.238, a * 1.21);
      if (fine) {
        for (const side of [-1, 1]) {
          bx(rc, kit.fitting, mid - a * 0.55, s * a * 0.593, z + side * a * 0.591,
            span - a * 1.1, a * 0.103, a * 0.093);
        }
      }
    }
    for (const f of [0.28, 0.76]) {
      const x = start + span * f;
      const wh = f < 0.5 ? 1.02 : 0.877;
      sloft(rc, kit.hull2, [[-0.761, 1.433, 0.88], [-0.467, 1.68, 1.04],
        [0.354, 1.64, 1.02], [0.745, 1.455, 0.91]]
        .map(([dx, ry, rz]) => rbox(x + dx * a, 0, z, a * wh * ry, a * wh * rz, 12, 3.57)));
    }
    for (const s of [-1, 1]) {
      cbox(rc, kit.steel, end - a * 0.98, s * a * 0.996, z, a * 1.96, a * 0.98, a * 1.83, a * 0.21);
      cbox(rc, kit.trim, end - a * 1.07, 0, z + s * a * 0.739, a * 1.96, a * 1.36, a * 0.31, a * 0.08);
    }
    C.muzzle(end + a * 0.04, 0, z);
  }
  C.t.shot = 'beam';
  C.t.rate = xl ? 3 : 2.0;
}
