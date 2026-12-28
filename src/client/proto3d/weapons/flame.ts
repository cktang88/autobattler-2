// A burner with recessed pilot jets and a heat shield on an exposed
// manifold. The purge slide cycles independently of barrel recoil.
import { geoDetail } from '../geo.ts';
import { bx, cable, capsule, drum, jacket, mechHousing, rbox, ring, sloft, type WCtx } from './wkit.ts';

export function flame(C: WCtx): void {
  const { p, rc, kit, r } = C;
  const heavy = C.mod.id === 'inferno', gel = C.mod.id === 'napalm', fine = geoDetail() >= 1;
  mechHousing(C, r * 1.49, r * 0.681, r * 0.53, 0.47);
  const L = r * (heavy ? 2.02 : gel ? 1.62 : 1.34);
  const a = r * (heavy ? 0.259 : gel ? 0.201 : 0.156);
  const seg = Math.ceil((fine ? 16 : 10) / rc.segK);
  // Sunk lateral reservoirs with armored spill guards. Only the service
  // end and a slice of the pressure vessel show outside the receiver.
  const span = r * (heavy ? 0.51 : gel ? 0.413 : 0.302);
  const length = r * (heavy ? 1.28 : gel ? 1.009 : 0.773);
  if (heavy) {
    // Lift the heat exchanger clear of the twin pump housings.
    jacket(p, kit.trim, -length*0.49, L*0.39, a*1.31, 0, a*0.91, a*2.7);
    for (const side of [-1,1]) {
      drum(p, kit.panel, -length*0.44, a*1.72, side*a*0.87, a*0.56, L*0.49, 14);
      for (let i=0; i<5; i++) ring(p, kit.metal, L*(i*0.067-0.11), a*1.72,
        side*a*0.87, a*0.51, a*0.72, a*0.16, 12);
    }
  }
  for (const s of [-1, 1]) {
    const z = s * span, y = a * (gel ? 1.16 : 0.61);
    const front = length * 0.218;
    capsule(p, kit.metal, front - length * 0.5, y, z, a * 0.731, length, 'x', 12);
    for (const x of [-0.533, -0.052]) {
      ring(p, kit.trim, x * length, y, z, a * 0.681, a * 0.796, a * 0.365, 12);
    }
    const plate = (f: number, rise: number, h: number, w: number) =>
      rbox(f * length, a * rise, z + s * a * 0.446, h * a, w * a, 10, 3.1);
    sloft(p, kit.hull2, [plate(-0.803, 0.208, 0.433, 0.151), plate(-0.574, 0.257, 0.958, 0.481),
      plate(-0.226, 0.125, 0.831, 0.424), plate(0.258, 0, 0.414, 0.175)]);
    drum(p, kit.joint, front - a * 0.41, y, z, a * 0.367, a * 0.563, 12);
    cable(p, kit.rubber, [front, y, z], [L * 0.52, 0, s * a * 0.779],
      a * 0.156, [a * 0.279, a * 0.174, s * a * 0.29], 6);
    // Split thermal shrouds expose cooling fins and the pilot lines.
    const fin = (f: number, h: number, dz: number, w: number) =>
      rbox(f * L, 0, s * a * dz, h * a, w * a, 10, 2.91);
    sloft(rc, kit.hull, [fin(0.281, 0.421, 0.865, 0.173), fin(0.472, 0.889, 1.061, 0.418),
      fin(0.606, 0.814, 1.078, 0.332), fin(heavy ? 0.898 : 0.781, 0.323, 0.939, 0.155)]);
    drum(rc, kit.fitting, L * 0.353, -a * 0.64, s * a * 0.632, a * 0.097, L * 0.551, 8);
    if (fine) for (let i = 0; i < 3; i++) bx(rc, kit.trim, L * (0.49 + i * 0.044),
      a * 0.085, s * a * (1.469 - i * 0.016), a * 0.144, a * 0.711, a * 0.071, [0, 0, -0.39]);
  }
  drum(rc, kit.joint, 0, 0, 0, a * 0.861, L * 0.855, seg);
  for (const f of [0.626, 0.694, 0.762]) {
    ring(rc, kit.metal, L * f, 0, 0, a * 0.831, a * 1.02, L * 0.029, seg);
  }
  C.travel = [-L * 0.127, 0, 0];
  jacket(p, kit.trim, L * 0.1, L * 0.618, a * 0.896, 0, a * 0.264, a * 0.655);
  jacket(C.action, kit.panel, L * 0.315, L * 0.65, a * 1.01, 0, a * 0.395, a * 0.916, 0.63);
  // Stepped diffuser. Its opening stays dark around the individual jets.
  rc.lathe(kit.metal, [[0.79, 0.79], [1.028, 0.812], [1.061, 0.863], [0.991, 0.901],
    [gel ? 1.204 : 1.094, 0.984], [1.004, 1], [0.859, 1], [0.758, 0.855], [0.79, 0.79]]
    .map(([radius, x]): [number, number] => [radius * a, x * L]), [0, 0, 0], 'x', seg);
  drum(rc, kit.rubber, L * 0.829, 0, 0, a * 0.817, L * 0.054, seg);
  const count = heavy ? 6 : gel ? 4 : 3;
  for (let i = 0; i < count; i++) {
    const angle = i * 2 * Math.PI / count;
    const y = Math.cos(angle) * a * 0.58, z = Math.sin(angle) * a * 0.58;
    drum(rc, kit.fitting, L * 0.878, y, z, a * 0.164, L * 0.048, 8);
    drum(rc, kit.hot, L * 0.917, y, z, a * 0.105, L * 0.019, 8);
  }
  ring(rc, kit.joint, L * 0.925, 0, 0, a * 0.248, a * 0.396, L * 0.092, 12);
  drum(rc, kit.hot, L * 0.879, 0, 0, a * 0.257, L * 0.022, 12);
  C.muzzle(L, 0, 0);
  C.t.shot = 'flame';
  C.t.rate = 0.12;
}
