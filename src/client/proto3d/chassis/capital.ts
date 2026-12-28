// Folded armour. Each station controls the rail, its slope and the width of
// the two bevels. Ordered stern to bow, with mirrored flanks in hull space.
import type { Bld, MatLike, V3 } from '../geo.ts';
import { megaPods } from '../mobility/bogie-layout.ts';
import type { ChassisCtx } from './registry.ts';

type Section = [x: number, y: number, z: number, halfHeight: number, halfWidth: number];
export function mantle(b: Bld, mat: MatLike, stations: Section[], scale = 1, y0 = 0, side = 1): void {
  b.loft(mat, stations.map(([x, y, z, h, w]) => {
    const at = (dy: number, dz: number): V3 => [x * scale, y0 + (y + dy * h) * scale, (side * z + dz * w) * scale];
    return [at(-1, -0.51), at(-1, 0.51), at(-0.62, 0.91), at(-0.37, 1), at(0.16, 0.97), at(0.82, 0.57),
      at(1, 0.33), at(1, -0.33), at(0.82, -0.57), at(0.16, -0.97), at(-0.37, -1), at(-0.62, -0.91)];
  }));
}

/** Load path from a heavy traversing carriage to the four bogie turntables.
 * Two widely separated diagonal links under overlapping cast travel stops.
 * The dark joint at each wheel stays clear of the tread and ground. */
export function bogieBridges(c: ChassisCtx, rise: number): void {
  if (c.mob.id !== 'megatracks') return;
  const { b, kit, L, W, S } = c;
  for (const {x, z, w, l, side, front} of megaPods(L, W, S)) {
    const y = c.stance.yt, f = front ? 1 : -1;
    for (const d of [-1, 1]) {
      const root: V3 = [x * 0.41 + d * l * 0.22, y + rise * 0.39, z * 0.36];
      const pin: V3 = [x + d * l * 0.24, y + rise * 0.04, z];
      b.strut(kit.mech, root, pin, rise * 0.28, rise * 0.17, 8);
      b.strut(kit.joint, [root[0], root[1] - rise * 0.27, root[2]], pin, rise * 0.15, rise * 0.12, 8);
    }
    const hood = (a: number, h: number, inset: number, t: number, width: number): Section =>
      [x + a * l * f, y + h * rise, z - inset * w * side, t * rise, width * w];
    const plate = (m: MatLike, p: Section[]) => mantle(b, m, front ? p : p.reverse());
    plate(kit.armor2, [hood(-0.76, 0.26, 0.72, 0.29, 0.31), hood(-0.34, 0.34, 0.21, 0.44, 0.55),
      hood(0.13, 0.24, 0.09, 0.31, 0.51), hood(0.41, 0.07, 0.05, 0.13, 0.35)]);
    plate(kit.armor, [hood(-0.55, 0.62, 0.46, 0.14, 0.43), hood(-0.4, 0.63, 0.33, 0.23, 0.51),
      hood(-0.09, 0.52, 0.19, 0.17, 0.41), hood(0.19, 0.43, 0.1, 0.09, 0.36)]);
    plate(kit.metal, [hood(-0.02, 0.11, -0.37, 0.11, 0.07), hood(0.33, 0.03, -0.34, 0.08, 0.08),
      hood(0.46, -0.08, -0.26, 0.06, 0.05)]);
  }
}
