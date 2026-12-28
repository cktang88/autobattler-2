export interface MegaPod { x: number; z: number; l: number; w: number; h: number; side: -1 | 1; front: boolean }

/** pod height for a size class */
export const megaH = (S: number) => 0.36 + 0.19 * S;

/** the four corner pods (hull-local), front pair first */
export function megaPods(L: number, W: number, S: number): MegaPod[] {
  const h = megaH(S);
  const l = L * (S >= 5 ? 0.33 : 0.36), w = W * (S >= 5 ? 0.24 : 0.22);
  const out: MegaPod[] = [];
  for (const front of [true, false]) for (const side of [-1, 1] as const) {
    out.push({ x: (front ? 1 : -1) * (L / 2 - l / 2 - L * 0.015), z: side * (W / 2 - w / 2 - W * 0.01), l, w, h, side, front });
  }
  return out;
}
