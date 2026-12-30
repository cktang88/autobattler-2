import type { Turret } from '../proto3d/weapons3d.ts';

type Seat = (closing:boolean, pressing:boolean)=>void;
interface Contact {
  wait:number;
  emit?:()=>void;
  approach?:Seat;
  follow:boolean;
}

// A melee hit arrives at the start of the ram's stroke. On a fast display
// the first pose may only be a quarter of the way to the plate. Queue one
// primary contact per physical wrist, sampled after its slide has advanced.
// Never retain the victim: a fatal hit still belongs on the killer's tip.
export class ToolContacts {
  private pending = new Map<Turret,Contact>();

  push(tool:Turret, emit:()=>void, approach?:Seat, follow=false) {
    this.pending.set(tool,{wait:0,emit,approach,follow});
  }

  flush(dt:number) {
    if (!this.pending.size || dt <= 0) return;
    for (const [tool,hit] of this.pending) {
      const cycle = tool.cycle;
      hit.wait += dt;
      // A running Mantis can cross another half-step while its wrists
      // dwell. Maintain the stop briefly without replaying the hit.
      if (!hit.emit) {
        if (cycle?.dwell && hit.wait < .18 && cycle.stroke < 0)
          hit.approach?.(false,true);
        else this.pending.delete(tool);
        continue;
      }
      // The guard also drains a contact whose attacker was culled before
      // its pose could advance. A held replay never spends that allowance.
      if (cycle && cycle.stroke < 0 && tool.recoil.position.x < -cycle.stroke - 1e-6 &&
          hit.wait < .05) {
        // Measure a long throw before its dwell. A moving brace needs
        // the current distance throughout approach and initial release.
        if (hit.wait === dt || hit.follow) hit.approach?.(true,false);
        continue;
      }
      const emit = hit.emit;
      if (hit.follow && hit.approach) hit.emit = undefined;
      else this.pending.delete(tool);
      hit.approach?.(false,false);
      emit();
    }
  }

  clear() { this.pending.clear(); }
}
