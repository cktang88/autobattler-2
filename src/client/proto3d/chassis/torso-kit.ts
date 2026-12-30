// Torso helpers for hulls whose whole weapon system twists on the body (registerTorso): which design slot is the hero
// and which slots ride the torso as pods (units3d order), and a slot-keyed hardpoint table -> ChassisOut.torso's hp list.

import { trackedOffsets } from '../../../shared/mountgeo.ts';
import { MODULE_BY_ID } from '../../../shared/parts.ts';
import type { V3 } from '../geo.ts';
import type { ChassisCtx } from './registry.ts';

export interface TorsoSlots {
  /** design slot of the hero weapon (-1: no torso, e.g. utilities only) */
  hero: number;
  /** design slots of the pods, in units3d pod order (hp[1..]) */
  pods: number[];
  /** slot i carries a weapon on the torso (hero or pod) */
  armed: (i: number) => boolean;
}

/** Reconstruct the chassis sockets in the same order as the unit builder.
 * The tracked Titan also passes its hull-mounted guns in c.mounts. Their
 * presence must leave the rotating upper assembly and its sockets intact. */
export function torsoSlots(c: ChassisCtx): TorsoSlots {
  const seats = c.design.chassis === 'titan' ? trackedOffsets(c.design) : undefined;
  const ws = c.mounts.filter((m) => m.mod.kind === 'weapon' && !seats?.[m.i]?.y);
  const hero = ws.length === 1 ? ws[0].i : -1;
  const pods: number[] = [];
  if (hero >= 0) c.design.mounts.forEach((id, i) => {
    const m = id ? MODULE_BY_ID.get(id) : undefined;
    if (m && m.kind === 'weapon' && i !== hero && !seats?.[i]?.y && pods.length < 6) pods.push(i);
  });
  return { hero, pods, armed: (i) => i === hero || pods.includes(i) };
}

/** hp list for ChassisOut.torso: the hero's trunnion (its pitch pivot: base + a typical pitch offset for its radius)
 *  then each pod's base, from per-slot base points */
export function torsoHP(ts: TorsoSlots, base: (i: number) => V3, heroR: number): V3[] {
  const h = base(ts.hero);
  return [[h[0] + 0.19 * heroR, h[1] + 0.46 * heroR, h[2]], ...ts.pods.map(base)];
}
