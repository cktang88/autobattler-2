import { geoDetail, type V3 } from '../geo.ts';
import { bx, cable, cbox, detail, drum, jacket, rbox, ring, sloft, type WCtx } from './wkit.ts';
import { coil, hollowMuzzle } from './barrel-rings.ts';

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
