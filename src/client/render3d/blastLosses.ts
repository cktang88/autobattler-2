import type { BattleEvent } from '../../shared/sim/types.ts';

/** One area strike can destroy a whole squad. Keep the shell's full
 * detonation and let the individual light hulls break up inside it.
 * Battle.splash emits one burst followed by each hit and its possible
 * death. Work within that run, even when two ticks share a render frame. */
export function sharedBlastLosses(events: readonly BattleEvent[]): ReadonlySet<BattleEvent> | undefined {
  if (events.length < 5) return; // One burst and at least two hit/death pairs.
  let burst: Extract<BattleEvent, { t: 'explode' }> | undefined;
  let first: Extract<BattleEvent, { t: 'death' }> | undefined;
  let losses: Set<BattleEvent> | undefined;
  let hit = -1;
  for (const e of events) {
    if (e.t === 'explode') {
      burst = !e.air && e.radius > 0 ? e : undefined;
      first = undefined;
      hit = -1;
      continue;
    }
    if (!burst || e.t === 'smoke' || e.t === 'heal') continue;
    if ((e.t !== 'hit' && e.t !== 'death') || e.moduleId !== burst.moduleId) {
      burst = undefined;
      continue;
    }
    if (e.t === 'hit') { hit = e.unit; continue; }
    if (e.unit !== hit || e.flying || e.size > 1 || e.wreck === 0 || e.kind !== 'explosive') continue;
    // Splash reaches the rim. A light vehicle can extend nearly a cell
    // past its centre. Distant same-weapon hits must keep their own blast.
    if (Math.hypot(e.x - burst.x, e.y - burst.y) > burst.radius + 1) continue;
    if (!first) first = e;
    else (losses ??= new Set()).add(first).add(e);
  }
  return losses;
}
