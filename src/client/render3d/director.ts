import { FIELD_W } from '../../shared/grid.ts';
import type { Battle } from '../../shared/sim/battle.ts';
import type { SimUnit } from '../../shared/sim/types.ts';
import type { Side } from '../../shared/types.ts';

/** Follow engagements in long takes. Work from public, visible units only.
 * Shot duration uses presentation time so fast-forward won't cause rapid cuts. */
export class BattleDirector {
  private subject = -1;
  private age = 0;
  private orbit = 1;
  private aim = 0;

  shot(b: Battle, viewer: Side, dt: number) {
    this.age += Math.min(.1, dt);
    const visible = (u: SimUnit | undefined): u is SimUnit =>
      !!u?.alive && (!u.cloaked || u.side === viewer);
    let lead = b.units[this.subject];
    if (!visible(lead) || this.age >= 7) {
      let best = -Infinity;
      for (const u of b.units) {
        if (!visible(u)) continue;
        const firing = u.mounts.some(m => m.target >= 0 && visible(b.units[m.target]));
        const score = u.stats.size + (firing ? 6 : 0) + Math.min(1, u.hitFlash)*2 +
          (u.side === viewer ? .8 : 0) + (u.moving ? .4 : 0) - (u.flying ? 4 : 0) -
          (u.id === this.subject ? 4 : 0) - Math.abs(u.x-FIELD_W/2)*.012;
        if (score > best) { best = score; lead = u; }
      }
      if (!visible(lead)) return null;
      this.age = 0;
      this.subject = lead.id;
      this.orbit *= -1;
      const target = lead.mounts.map(m => b.units[m.target]).find(visible);
      const side = viewer === 0 ? 1 : -1;
      const dx = target ? (target.x-lead.x)*side : 0;
      const dy = target ? (lead.y-target.y)*side : 1;
      this.aim = Math.atan2(dx,dy);
      // Check the two camera approaches once per take. Don't swing back
      // and forth as formations pass, or reveal a hidden enemy by avoiding it.
      const obstruction = (orbit: number) => {
        const yaw = this.aim + orbit * .42;
        const backX = -side * Math.sin(yaw), backY = side * Math.cos(yaw);
        let cost = 0;
        for (const other of b.units) {
          if (other === lead || !visible(other) || other.flying || other.stats.size < 3) continue;
          const x = other.x - lead.x, y = other.y - lead.y;
          const along = x * backX + y * backY;
          if (along < 0 || along > other.stats.size * 3.5) continue;
          const across = Math.abs(x * backY - y * backX);
          cost += Math.max(0, other.stats.size - across);
        }
        return cost;
      };
      if (obstruction(this.orbit) > obstruction(-this.orbit) + .5) this.orbit *= -1;
    }
    const yaw = this.aim + this.orbit * (.54 - this.age * .046);
    const reach = Math.min(4, 1.25 + lead.stats.size*.6);
    const sign = viewer === 0 ? 1 : -1;
    return {
      x: lead.x + sign * reach*Math.sin(this.aim),
      y: lead.y - sign * reach*Math.cos(this.aim),
      zoom: (lead.flying ? 4 : 12 - lead.stats.size) * (1 + .02*this.age),
      yaw,
    };
  }
}
