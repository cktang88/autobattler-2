import type { Bld, V3 } from '../geo.ts';
import type { MatLike } from '../materials.ts';
import type { WCtx } from './wkit.ts';

/** hollow round muzzle collar along +X from x (length l, outer radius Ro): inner wall + a near-black core inside */
export function hollowMuzzle(C: WCtx, B: Bld, x: number, y: number, z: number, Ro: number, l: number, mat: MatLike = C.kit.metal, seg = 12): void {
  const Ri = Ro * 0.58;
  B.lathe(mat, [[Ri, 0], [Ro * 0.9, 0], [Ro, l * 0.22], [Ro, l * 0.86], [Ro * 0.9, l], [Ri, l], [Ri, 0]], [x, y, z], 'x', seg);
  B.lathe(C.kit.rubber, [[0, l * 0.3], [Ri * 1.01, l * 0.3], [Ri * 1.01, l * 0.36], [0, l * 0.36]], [x, y, z], 'x', 8);
}

/** rounded coil donut round +X at x (inner Ri, outer Ro, thickness t) */
export function coil(B: Bld, mat: MatLike, x: number, y: number, z: number, Ri: number, Ro: number, t: number, axis: 'x' | 'y' = 'x', seg = 16): void {
  const e = Math.min(t * 0.35, (Ro - Ri) * 0.4);
  const at: V3 = axis === 'x' ? [x - t / 2, y, z] : [x, y - t / 2, z];
  B.lathe(mat, [[Ri, 0], [Ro - e, 0], [Ro, e], [Ro, t - e], [Ro - e, t], [Ri, t], [Ri, 0]], at, axis, seg);
}
