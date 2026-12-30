import { FIELD_W } from '../../shared/grid.ts';
import type { Battle } from '../../shared/sim/battle.ts';
import type { SimUnit } from '../../shared/sim/types.ts';
import type { Side } from '../../shared/types.ts';
import { FOV } from './view3d.ts';

interface DirectorScene {
  /** World-space extents in the resting vehicle's local axes. */
  hull(id: number): readonly [number, number, number, number, number, number] | undefined;
  /** Distance in cells from the optical centre to the focus at this field height. */
  distance(field: number): number;
  wrecks(): readonly { x: number; z: number; S: number; smoke: number; smoke0: number }[];
}

const halfAngle = Math.tan(FOV * Math.PI / 360);
const takeLength = 7;
const lowStart = 2.41;
const lowRate = .036;
const halfOrbit = lowRate*takeLength*.5;
const orbitMid = lowStart - halfOrbit;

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
  private framing = {field:0, minField:0, lift:0};
  // The title demonstration deliberately opens on the featured walker.
  // Regular matches open wide to establish both armies.
  private readonly showcase: boolean;
  private readonly scene?: DirectorScene;
  constructor(showcase = false, scene?: DirectorScene) {
    this.showcase = showcase;
    this.scene = scene;
  }
  // Keep enough diagonal depth to see past a broadside into the next rank.
  private readonly flankAngle = .94;

  /** Size the shot once per take. Recoil and turret motion must not pump the zoom. */
  private frame(unit: SimUnit, low: boolean, opening: boolean) {
    const titan = unit.stats.size === 5;
    const shot = {
      field: low ? (titan ? 8.3 : 4.6) : 0,
      lift: low ? (titan ? 2.25 : 1.3) : 0,
      minField: 0,
    };
    const hull = opening || unit.flying || unit.stats.size < 4 ? undefined : this.scene?.hull(unit.id);
    if (!hull) return shot;
    const [x0,x1,,height,z0,z1] = hull;
    const span = Math.max(x1 - x0, z1 - z0);
    // A plate closer to the lens loses field height in proportion to depth.
    // Reserve the full depth for elevated views. In a low view, the tallest
    // stock is near the bearing and only the nose reaches the near edge.
    const loss = 2 * halfAngle * Math.max(-x0, x1, -z0, z1);
    if (low) {
      // The rear of a long gun rises as the muzzle tracks a close target.
      // Leave room for the elevated breech without chasing it with the lens.
      shot.field = Math.max(shot.field, 1.36*height + .55*loss, .75*span + .48*loss);
      shot.lift = Math.max(shot.lift, .5*height);
    } else {
      shot.minField = Math.max(.86*span, 1.26*height + loss);
      shot.lift = .47*Math.max(0, height - 3);
    }
    return shot;
  }

  /** Prefer a clear viewing lane through the burning wrecks between lens and subject. */
  private smokeCost(unit: SimUnit, angle: number, side: number) {
    if (!this.scene) return 0;
    const backX = -side*Math.sin(angle), backY = side*Math.cos(angle);
    const distance = this.scene.distance(this.framing.field);
    let haze = 0;
    for (const w of this.scene.wrecks()) {
      if (w.smoke <= 0) continue;
      const x = w.x - unit.x, y = w.z - unit.y;
      const along = x*backX + y*backY;
      if (along <= 0 || along >= distance) continue;
      const across = Math.abs(x*backY - y*backX);
      const width = 1 + w.S*.6;
      haze += Math.max(0, 1 - across/width) * w.smoke / Math.max(1, w.smoke0);
    }
    return haze;
  }

  shot(b: Battle, viewer: Side, dt: number) {
    this.age += Math.min(.1, dt);
    const visible = (u: SimUnit | undefined): u is SimUnit =>
      !!u?.alive && (!u.cloaked || u.side === viewer);
    let lead = b.units[this.subject];
    let cut = false;
    if (!visible(lead) || this.age >= takeLength) {
      const previous = lead;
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
      const obstruction = (subject:SimUnit, yaw:number, close:boolean, distance=0, lift=0) => {
        const backX = -side * Math.sin(yaw), backY = side * Math.cos(yaw);
        const travel = subject.moving ? takeLength*subject.stats.speed : 0;
        let cost = 0;
        for (const other of b.units) {
          if (other === subject || !visible(other) || other.flying || other.stats.size < (close ? 2 : 3)) continue;
          const x = other.x - subject.x, y = other.y - subject.y;
          const along = x * backX + y * backY;
          // Two advancing columns can close on a tracking camera from
          // opposite directions during a single unbroken take.
          const reach = distance ? distance + other.stats.size + travel + (other.moving ? takeLength*other.stats.speed : 0)
            : other.stats.size*3.5;
          if (along < 0 || along > reach) continue;
          const across = Math.abs(x * backY - y * backX);
          // A low camera describes an arc. Clear the full wedge as well
          // as both ends, including a giant much nearer to the lens.
          let width = other.stats.size;
          if (distance) {
            const hull = this.scene?.hull(other.id);
            // Even at maximum pitch the lens stays above half the lift.
            // Low ground vehicles can cross under it without hiding the lead.
            if (hull && !other.leap && hull[3] < .5*lift) continue;
            if (hull) width = .5*Math.max(hull[1]-hull[0],hull[5]-hull[4]);
            width += Math.tan(halfOrbit)*along;
          }
          cost += Math.max(0, width - across);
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
      // Fit the lens before testing its path. A phone in portrait may
      // need to look past three times as many ranks as a wide window.
      const lowCost = (unit: SimUnit, aim: number, direction: number) => {
        if (opening) return obstruction(unit, aim + direction*lowStart, true);
        const {field,lift} = this.frame(unit, true, false);
        const distance = this.scene?.distance(field) ?? field/(2*halfAngle);
        return obstruction(unit, aim + direction*orbitMid, true, distance, lift);
      };
      if (++this.takes % 2 === 0 || opening) {
        // Look back along the barrel from a clear front quarter. A low
        // camera cannot see over another giant, so score both approaches.
        const subjects = opening ? candidates.filter(c=>c.unit.side===viewer && c.unit.design?.chassis==='broodmother') : candidates.slice(0,8);
        for (const {unit} of subjects) {
          if (unit.flying || unit.id === this.subject || unit.stats.size < 4) continue;
          const aim = bearing(unit);
          if (Math.min(lowCost(unit,aim,-1),lowCost(unit,aim,1)) > .2) continue;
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
      this.framing = this.frame(lead, this.low, opening);
      // Keep short follow moves continuous. A dash across the board with
      // the lens at track height otherwise flies through the intervening line.
      cut = !opening && (!previous || Math.hypot(lead.x-previous.x, lead.y-previous.y) > 10);
      if (opening) this.orbit = 1;
      if (this.low && !opening) {
        const cost = (dir: number) => {
          const solid = lowCost(lead, this.aim, dir);
          if (solid > .2) return Infinity;
          return solid + this.smokeCost(lead, this.aim + dir*orbitMid, side);
        };
        if (cost(this.orbit) > cost(-this.orbit) + .2) this.orbit *= -1;
      } else {
        const angle = this.orbit * (this.low ? lowStart : this.flank ? this.flankAngle : .42);
        if (obstruction(lead,this.aim+angle,this.flank || this.low) > obstruction(lead,this.aim-angle,this.flank || this.low) + .5)
          this.orbit *= -1;
      }
    }
    const yaw = this.aim + this.orbit * (this.low ? lowStart - this.age*lowRate : this.flank ? this.flankAngle + .14 - this.age*.039 : .54 - this.age * .046);
    const reach = this.low ? .17*lead.stats.size : this.flank ? .48 + .24*lead.stats.size : Math.min(4, 1.25 + lead.stats.size*.6);
    const sign = viewer === 0 ? 1 : -1;
    return {
      x: lead.x + sign * reach*Math.sin(this.aim),
      y: lead.y - sign * reach*Math.cos(this.aim),
      zoom: (lead.flying ? 4 : this.flank ? 23 - 2*lead.stats.size : 12 - lead.stats.size) * (1 + .02*this.age),
      yaw, cut,
      // Field height and focus height in world cells, independent of screen size.
      ...this.framing,
    };
  }
}
