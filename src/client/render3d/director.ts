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
  private takes = 0;
  private flank = false;
  private low = false;
  // The title demonstration deliberately opens on the featured walker.
  // Regular matches open wide to establish both armies.
  private readonly showcase: boolean;
  constructor(showcase = false) { this.showcase = showcase; }
  // Keep enough diagonal depth to see past a broadside into the next rank.
  private readonly flankAngle = .94;

  shot(b: Battle, viewer: Side, dt: number) {
    this.age += Math.min(.1, dt);
    const visible = (u: SimUnit | undefined): u is SimUnit =>
      !!u?.alive && (!u.cloaked || u.side === viewer);
    let lead = b.units[this.subject];
    if (!visible(lead) || this.age >= 7) {
      const candidates: {unit:SimUnit; score:number}[] = [];
      for (const u of b.units) {
        if (!visible(u)) continue;
        const firing = u.mounts.some(m => m.target >= 0 && visible(b.units[m.target]));
        const score = u.stats.size + (firing ? 6 : 0) + Math.min(1, u.hitFlash)*2 +
          (u.side === viewer ? .8 : 0) + (u.moving ? .4 : 0) - (u.flying ? 4 : 0) -
          (u.id === this.subject ? 4 : 0) - Math.abs(u.x-FIELD_W/2)*.012;
        candidates.push({unit:u,score});
      }
      if (!candidates.length) return null;
      candidates.sort((a,b)=>b.score-a.score);
      this.age = 0;
      this.orbit *= -1;
      const side = viewer === 0 ? 1 : -1;
      const bearing = (u: SimUnit) => {
        const target = u.mounts.map(m => b.units[m.target]).find(visible);
        return target ? Math.atan2((target.x-u.x)*side,(u.y-target.y)*side) : 0;
      };
      // Check camera approaches once per take. Don't swing back and forth
      // as formations pass, or reveal a hidden enemy by avoiding it.
      const obstruction = (subject:SimUnit, yaw:number, close:boolean) => {
        const backX = -side * Math.sin(yaw), backY = side * Math.cos(yaw);
        let cost = 0;
        for (const other of b.units) {
          if (other === subject || !visible(other) || other.flying || other.stats.size < (close ? 2 : 3)) continue;
          const x = other.x - subject.x, y = other.y - subject.y;
          const along = x * backX + y * backY;
          if (along < 0 || along > other.stats.size * 3.5) continue;
          const across = Math.abs(x * backY - y * backX);
          cost += Math.max(0, other.stats.size - across);
        }
        return cost;
      };
      // Alternate establishing views down the line of fire with a low
      // tracking shot across it. In a crowd try more than one subject
      // before falling back to the wide view.
      lead = candidates[0].unit;
      this.flank = false;
      this.low = false;
      const opening = this.showcase && this.takes === 0;
      if (++this.takes % 2 === 0 || opening) {
        // Look back along the barrel from a clear front quarter. A low
        // camera cannot see over another giant, so score both approaches.
        const subjects = opening ? candidates.filter(c=>c.unit.side===viewer && c.unit.design?.chassis==='broodmother') : candidates.slice(0,8);
        for (const {unit} of subjects) {
          if (unit.flying || unit.id === this.subject || unit.stats.size < 4) continue;
          const aim = bearing(unit);
          if (Math.min(obstruction(unit,aim-2.41,true),obstruction(unit,aim+2.41,true)) > .2) continue;
          lead = unit;
          this.low = true;
          break;
        }
      }
      if (!this.low && this.takes % 2 === 0) {
        for (const {unit} of candidates.slice(0,12)) {
          if (unit.flying || unit.id === this.subject) continue;
          const aim = bearing(unit);
          if (obstruction(unit,aim-this.flankAngle,true) <= .65 || obstruction(unit,aim+this.flankAngle,true) <= .65) {
            lead = unit;
            this.flank = true;
            break;
          }
        }
      }
      this.subject = lead.id;
      this.aim = bearing(lead);
      if (opening) this.orbit = 1;
      const angle = this.orbit * (this.low ? 2.41 : this.flank ? this.flankAngle : .42);
      if (obstruction(lead,this.aim+angle,this.flank || this.low) > obstruction(lead,this.aim-angle,this.flank || this.low) + .5)
        this.orbit *= -1;
    }
    const yaw = this.aim + this.orbit * (this.low ? 2.41 - this.age*.036 : this.flank ? this.flankAngle + .14 - this.age*.039 : .54 - this.age * .046);
    const reach = this.low ? .17*lead.stats.size : this.flank ? .48 + .24*lead.stats.size : Math.min(4, 1.25 + lead.stats.size*.6);
    const sign = viewer === 0 ? 1 : -1;
    return {
      x: lead.x + sign * reach*Math.sin(this.aim),
      y: lead.y - sign * reach*Math.cos(this.aim),
      zoom: (lead.flying ? 4 : this.flank ? 23 - 2*lead.stats.size : 12 - lead.stats.size) * (1 + .02*this.age),
      yaw,
      // Field height and focus height in world cells, independent of screen size.
      field: this.low ? (lead.stats.size === 5 ? 8.3 : 4.6) : 0,
      lift: this.low ? (lead.stats.size === 5 ? 2.25 : 1.3) : 0,
    };
  }
}
