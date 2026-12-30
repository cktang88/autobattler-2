import type { Turret } from '../proto3d/weapons3d.ts';

// A melee hit arrives at the start of the ram's stroke. On a fast display
// the first pose may only be a quarter of the way to the plate. Queue one
// primary contact per physical wrist, sampled after its slide has advanced.
// Never retain the victim: a fatal hit still belongs on the killer's tip.
export class ToolContacts {
  private pending = new Map<Turret,{wait:number; emit:()=>void; approach?:(closing:boolean)=>void}>();

  push(tool:Turret, emit:()=>void, approach?:(closing:boolean)=>void) {
    this.pending.set(tool,{wait:0,emit,approach});
  }

  flush(dt:number) {
    if (!this.pending.size || dt <= 0) return;
    for (const [tool,hit] of this.pending) {
      const cycle = tool.cycle;
      hit.wait += dt;
      // The guard also drains a contact whose attacker was culled before
      // its pose could advance. A held replay never spends that allowance.
      if (cycle && cycle.stroke < 0 && tool.recoil.position.x < -cycle.stroke - 1e-6 &&
          hit.wait < .05) {
        // A long throw can cross the target before the dwell. Measure
        // the approach once, and refine at full reach on a later frame.
        if (hit.wait === dt) hit.approach?.(true);
        continue;
      }
      this.pending.delete(tool);
      hit.approach?.(false);
      hit.emit();
    }
  }

  clear() { this.pending.clear(); }
}
