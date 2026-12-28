import { geoDetail, type P2, type V3 } from '../geo.ts';
import { METAL_FINISH, type MatLike } from '../materials.ts';
import { bx, cbox, detail, drum, jacket, rbox, ring, sloft, type WCtx } from './wkit.ts';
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
  const dark = { base: kit.uber, uid: METAL_FINISH.blued };
  const brass = { base: kit.uber, uid: METAL_FINISH.brass };
  // Side-mounted plates follow the gearbox and fork into two projecting
  // bearing supports. Keep the rearmost covers short on the six-tube model.
  const scaleX = (x: number) => r * (x < 0 ? aft * x : x);
  const flank = (s: number, mat: MatLike, z: number, depth: number, bevel: number, shape: P2[]) =>
    p.slab(mat, shape.map(([x, y]) => [scaleX(x), -s * y * r]), depth * r, bevel * r, 0, 0, s * z * r, [s * Math.PI / 2, 0, 0]);
  const cap = (mat: MatLike, y: number, depth: number, bevel: number, shape: P2[]) =>
    p.slab(mat, shape.map(([x, z]) => [scaleX(x), z * r]), depth * r, bevel * r, 0, r * y, 0);
  const bolt = (s: number, x: number, y: number, z: number) => {
    const at: V3 = [scaleX(x), r * y, r * z * s];
    const axis = s > 0 ? 'z' : '-z';
    p.cyl(kit.trim, r * 0.034, r * 0.034, r * 0.006, at, axis, 10);
    p.cyl(kit.steel, r * 0.024, r * 0.022, r * 0.012, at, axis, 8);
    p.cyl(kit.rubber, r * 0.011, r * 0.011, r * 0.014, at, axis, 6);
  };
  for (const s of [-1, 1]) {
    const reach = (big ? 1.13 : 0.86) - (s > 0 ? 0 : 0.16);
    const casting: P2[] = [[-0.48, 0.15], [-0.32, 0.32], [0.17, 0.34], [0.41, 0.22],
      [0.75, 0.18], [0.83, 0.02], [0.62, -0.18], [0.04, -0.29], [-0.36, -0.19]];
    flank(s, kit.mech, 0.304, 0.223, 0.048, casting);
    // A narrow machined edge follows the stepped lip of each cover.
    const lip: P2[] = [[-0.39, 0.16], [-0.27, 0.34], [0.09, 0.34], [0.225, 0.218],
      [reach - 0.095, 0.218], [reach, 0.084], [reach - 0.043, 0.018], [0.27, 0.018],
      [0.135, -0.089], [-0.28, -0.089], [-0.39, 0.016]];
    flank(s, kit.steel, 0.412, 0.061, 0.009, lip);
    flank(s, dark, 0.47, 0.113, 0.025, lip);
    flank(s, kit.hull2, 0.489, 0.127, 0.025, [[-0.37, 0.12], [-0.204, 0.297],
      [0.052, 0.297], [0.207, 0.144], [0.128, -0.026], [-0.243, -0.026]]);
    // Dorsal guard wraps over the fixed bearing, clear of the moving cage.
    p.loft(kit.hull2, [[-0.47, 0.281, 0.349, 0.128, 0.165], [-0.214, 0.318, 0.35, 0.145, 0.205],
      [0.14, 0.313, 0.334, 0.132, 0.199], [0.33, 0.281, 0.365, 0.114, 0.147],
      [reach - 0.106, 0.239, 0.417, 0.069, 0.092], [reach - 0.064, 0.184, 0.417, 0.033, 0.068]]
      .map(([x, y, z, h, w]) => rbox(scaleX(x), r * y, s * z * r, h * r, w * r, 8, 4.3)));
    p.strut(kit.steel, [0, -0.184 * r, s * 0.535 * r], [0.729 * r, -0.058 * r, s * 0.41 * r], r * 0.043, r * 0.043, 10);
    p.strut(dark, [0, -0.184 * r, s * 0.535 * r], [0.425 * r, -0.11 * r, s * 0.46 * r], r * 0.078, r * 0.062, 10);
    if (!fine) continue;
    // The indicator sits between two proud lips on a dark gasket.
    const port: P2[] = [[0.265, 0.085], [0.314, 0.16], [reach - 0.15, 0.16],
      [reach - 0.111, 0.093], [reach - 0.135, 0.07], [0.287, 0.07]];
    flank(s, kit.trim, 0.582, 0.014, 0.005, port);
    const bar = Math.min(0.323, reach - 0.544);
    bx(p, kit.hot, (0.338 + bar * 0.5) * r, 0.114 * r, s * 0.596 * r, bar * r, 0.018 * r, 0.007 * r);
    bx(p, kit.metal, (0.337 + bar * 0.5) * r, 0.159 * r, s * 0.595 * r, (bar + 0.05) * r, 0.018 * r, 0.038 * r);
    for (const [x, y] of [[-0.255, 0.089], [0.023, 0.218], [0.087, 0.052]]) bolt(s, x, y, 0.615);
    bolt(s, reach - 0.073, 0.098, 0.582);
    for (let i = 0; i < 4; i++) {
      const x = (-0.162 + i * 0.048) * aft;
      bx(p, kit.trim, x * r, 0.138 * r, s * 0.616 * r, 0.025 * r, 0.124 * r, 0.007 * r, [0, 0, -0.39]);
    }
  }
  // The scavenge line returns along the top of the loader-side cheek.
  // The short hex unions sit proud of the dark cover at either end.
  if (fine) {
    const bends: V3[] = [[-0.317 * aft, 0.383, 0.357], [-0.317 * aft, 0.471, 0.357], [-0.241 * aft, 0.496, 0.392],
      [0.126, 0.479, 0.392], [0.28, 0.428, 0.399], [big ? 0.516 : 0.414, 0.369, 0.422],
      [big ? 0.616 : 0.514, 0.316, 0.422], [big ? 0.616 : 0.514, 0.257, 0.422]];
    for (let j = 1; j < bends.length; j++) {
      const a = bends[j - 1], b = bends[j], nut = j === 1 || j === bends.length - 1;
      const width = r * (nut ? 0.043 : 0.018);
      p.strut(nut ? kit.steel : brass, [a[0] * r, a[1] * r, a[2] * r], [b[0] * r, b[1] * r, b[2] * r], width, width, nut ? 6 : 9);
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
  // Leave daylight between the separate forward cap and the cooling pack.
  cap(kit.trim, 0.26, 0.182, 0.024, [[-0.97, -0.164], [-0.81, -0.349], [0.217, -0.339],
    [0.41, -0.21], [0.41, 0.24], [0.266, 0.341], [-0.824, 0.306], [-0.97, 0.194]]);
  const visor: P2[] = [[-0.055, -0.342], [0.227, -0.342], [0.419, -0.213], [0.735, -0.213],
    [0.822, -0.129], [0.822, 0.077], [0.609, 0.247], [0.37, 0.247], [0.24, 0.34], [-0.055, 0.34]];
  cap(kit.steel, 0.382, 0.035, 0.009, visor);
  cap(dark, 0.413, 0.096, 0.021, visor);
  cap(kit.hull2, 0.502, 0.045, 0.012, [[-0.016, -0.277], [0.122, -0.277], [0.374, -0.139],
    [0.544, -0.139], [0.46, 0.023], [0.303, 0.023], [0.176, 0.223], [-0.016, 0.223]]);
  cap(kit.metal, 0.416, 0.094, 0.018, [[-0.935, -0.193], [-0.788, -0.306], [-0.664, -0.306],
    [-0.664, 0.238], [-0.795, 0.238], [-0.935, 0.127]]);
  if (fine) {
    for (let i = 0; i < 8; i++) {
      const xx = (-0.603 + i * 0.069) * aft;
      bx(p, i % 2 ? kit.metal : dark, xx * r, 0.467 * r, -0.028 * r, 0.028 * r, 0.115 * r, 0.407 * r, [0, 0, -0.32]);
    }
    for (const [xx, zz] of [[0.087, 0.131], [0.087, -0.189], [0.678, -0.061], [-0.768, 0.143], [-0.768, -0.194]]) {
      const yy = xx === 0.087 ? 0.546 : 0.509;
      p.cyl(kit.steel, 0.029 * r, 0.022 * r, 0.014 * r, [scaleX(xx), yy * r, zz * r], 'y', 10);
      p.cyl(kit.rubber, 0.012 * r, 0.012 * r, 0.017 * r, [scaleX(xx), yy * r, zz * r], 'y', 6);
    }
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
  // Rigid oil lines step around the drive cap, with separate swaged
  // couplings at the manifolds. Both stay on the fixed side of the feed.
  for (let j = 0; j < 2; j++) {
    const h = 0.416 + j * 0.068, d = 0.649 + j * 0.056;
    const path: V3[] = [[-0.897, 0.117, -0.492], [-0.897, 0.19, -d], [-0.771, h, -d],
      [-0.475, h, -d], [-0.3, h + 0.066, -0.572], [-0.214, h + 0.074, -0.49], [-0.133, h + 0.074, -0.421],
      [0.049 + j * 0.061, h + 0.074, -0.421], [0.174 + j * 0.061, 0.355, -0.42]]
      .map(([a, b, c]) => [scaleX(a), r * b, r * c]);
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1], b = path[k], fitting = k === 1 || k === path.length - 1;
      const width = r * (fitting ? 0.044 : 0.02);
      p.strut(fitting ? kit.steel : brass, a, b, width, width, 8);
    }
  }
  // Forward inspection cap on the exposed side of the loader.
  coil(p, dark, x + 0.251 * r, 0.117 * r, z, 0.086 * r, 0.166 * r, 0.033 * r);
  drum(p, kit.steel, x + 0.24 * r, 0.117 * r, z, 0.071 * r, 0.037 * r, 8);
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
    ring(sp, kit.mech, x, 0, 0, sweep * 0.913, sweep, r * 0.108, n * 3);
    if (fine) for (const s of [-1, 1])
      ring(sp, kit.steel, x + s * r * 0.043, 0, 0, sweep * 0.986, sweep * 1.013, r * 0.018, n * 3);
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
      // Recessed clamp keys interrupt each broad outer band.
      for (const x of stations) {
        bx(sp, kit.joint, x, y * sweep / cr, z * sweep / cr, 0.067 * r, 0.103 * r, 0.021 * r, [-a, 0, 0]);
        sp.strut(kit.steel, [x, y * sweep / cr, z * sweep / cr],
          [x, y * (sweep + 0.019 * r) / cr, z * (sweep + 0.019 * r) / cr], 0.021 * r, 0.016 * r, 6);
      }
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
