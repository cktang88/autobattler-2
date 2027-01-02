import { FIELD_H, FIELD_W } from '../../shared/grid.ts';
import { fireOffsets } from '../../shared/mountgeo.ts';
import { MODULE_BY_ID } from '../../shared/parts.ts';
import type { Battle } from '../../shared/sim/battle.ts';
import { flyHeight } from '../../shared/sim/flightBank.ts';
import type { BattleEvent, SimProjectile, SimUnit } from '../../shared/sim/types.ts';
import type { Side } from '../../shared/types.ts';
import { angleDiff } from '../render/camera.ts';
import { FOV } from './view3d.ts';
import { AttackTrack, nextAttack } from './attackTrack.ts';
import { Crossfire, lastDefence } from './crossfire.ts';
import { ActionLens } from './actionLens.ts';

export interface DirectorScene {
  /** Same interpolated release as the visible shot. */
  flight?(p:SimProjectile):Pick<SimProjectile,'progress'|'z'>;
  drawn?(u:SimUnit):{x:number; y:number; flightLift?:number};
  ground?(x:number,y:number):number;
  /** World-space extents in the resting vehicle's local axes. */
  hull(id: number): readonly [number, number, number, number, number, number] | undefined;
  /** Distance in cells from the optical centre to the focus at this field height. */
  distance(field: number): number;
  /** Height in cells of a 16:10 composition inscribed in the fitted view. */
  span?(): number;
  /** Upward angle needed to see the subject over the near terrain. */
  perimeter?(x: number, z: number, dx: number, dz: number, distance: number, height: number): number;
  wrecks(): readonly { id?:number; x: number; z: number; S: number; smoke: number; smoke0: number;
    damage?:{landAt?:number;age:number} }[];
}

const halfAngle = Math.tan(FOV * Math.PI / 360);
const takeLength = 7;
const minTake = 3;
const sweepRange = 23;
const pullback = .42;
const ease = (t: number) => .5 - .5*Math.cos(Math.PI*Math.min(1,t));

export interface Shot {
  x: number; y: number; yaw: number; zoom: number;
  field: number; minField: number; lift: number; minPitch: number; cut: boolean;
  /** Tracking angle independent of tactical zoom. Fixed-field portraits use minPitch directly. */
  pitch?: number;
  /** Vertical tracking response per second for fast ballistic motion. */
  liftRate?: number;
}
const lowStart = 2.41;
const lowRate = .036;
const broadside = {reach:.35, pan:.08, pullback:.11, sweep:(age:number)=>1.19-age*.052};
const pursuit = {reach:.15, pan:.10, pullback:.27, sweep:(age:number)=>.6-age*.046};
const halfOrbit = lowRate*takeLength*.5;
const orbitMid = lowStart - halfOrbit;
const revealDepth = .62;
const revealPeak = .55;
const revealAt = (t:number) => t<=revealPeak ? ease(t/revealPeak) : 1-.78*ease((t-revealPeak)/(1-revealPeak));
// Bound both the retreat and the closing distance of a blocker. The
// widest framing happens well before the end of the take. Add the
// furthest eye in each interval to the longest possible travel in it.
const returnSteps = 6;
const returnPath = Array.from({length:returnSteps},(_,i)=>({
  depth:revealAt(revealPeak+(1-revealPeak)*i/returnSteps),
  travel:revealPeak+(1-revealPeak)*(i+1)/returnSteps,
}));
function pathDepth(full:number, start:number, travel:number) {
  if (!start || !travel) return full+travel;
  let max = 0;
  for(const step of returnPath)max=Math.max(max,start+(full-start)*step.depth+travel*step.travel);
  return max;
}

/** Follow engagements in long takes. Work from public, visible units only.
 * Shot duration uses presentation time so fast-forward won't cause rapid cuts. */
export class BattleDirector {
  readonly lens=new ActionLens();
  private subject = -1;
  private age = 0;
  private duration = takeLength;
  private attack?:AttackTrack;
  private cross?:Crossfire;
  private time=0;
  private nextProbe=0;
  private nextShell=0;
  private nextRun=0;
  private last?: Shot;
  private lostAt?: number;
  private fall?: {land:number; start:Shot};
  private transition?: Shot;
  private readonly recent: {id:number; chassis:string}[] = [];
  private pan = {x:0, y:0};
  private bridgeTime = 1.8;
  private bridgeRise?: number;
  private minPitch = 0;
  private orbit = 1;
  private rake = 0;
  private advancing = false;
  private crowd = 0;
  private shoulder = false;
  private aim = 0;
  private takes = 0;
  private flank = false;
  private duel?: {reach:number; zoom:number; lens:typeof broadside};
  private low = false;
  private reveal = 0;
  private framing = {field:0, minField:0, lift:0};
  // The title demonstration deliberately opens on the featured walker.
  // Regular matches open wide to establish both armies.
  private readonly showcase: boolean;
  private readonly scene?: DirectorScene;
  constructor(showcase = false, scene?: DirectorScene) {
    this.showcase = showcase;
    this.scene = scene;
  }

  // Skip → Replay can replace the battle without returning to the
  // board. Keep the chosen camera mode but never reuse projectile IDs.
  restart(){ return new BattleDirector(this.showcase,this.scene); }
  // Keep enough diagonal depth to see past a broadside into the next rank.
  private readonly flankAngle = .94;

  private sweepAngle(age: number) {
    if (this.duel) return this.duel.lens.sweep(age);
    if (this.low) return lowStart - age*lowRate;
    if (this.flank) return this.rake + this.flankAngle + .14 - age*.039;
    // Open out toward the firing arm as the camera moves closer.
    return this.rake + (this.shoulder ? .82 + age*.046 : .54 - age*.046);
  }

  private reach(lead: SimUnit) {
    if (this.duel) return this.duel.reach;
    const s = lead.stats.size;
    return this.low ? .17*s : this.flank ? .48 + .24*s : Math.min(4, 1.25 + s*.6);
  }

  private zoom(lead: SimUnit) {
    if (this.duel) return this.duel.zoom;
    return lead.flying ? 5.6 : this.flank ? 23-2*lead.stats.size : 12-lead.stats.size;
  }

  /** Size the shot once per take. Recoil and turret motion must not pump the zoom. */
  private frame(unit: SimUnit, low: boolean, opening: boolean) {
    const titan = unit.stats.size === 5;
    const shot = {
      field: low ? (titan ? 8.3 : 4.6) : 0,
      lift: low ? (titan ? 2.25 : 1.3) : 0,
      minField: 0,
    };
    if (!low && unit.flying) {
      shot.lift = .7*(.4 + flyHeight(unit.stats.size,unit.design?.mobility==='jet'));
    }
    const hull = opening || unit.flying ? undefined : this.scene?.hull(unit.id);
    if (!low && !unit.flying && unit.stats.size < 4) {
      if (unit.moving) shot.lift = .48*(hull?.[3] ?? unit.stats.size*.45);
      return shot;
    }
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
      shot.lift = .43*height;
    }
    return shot;
  }

  /** Equivalent fresh plumes over the bearing or its projected barrel. */
  private smoke(unit: SimUnit, angle: number, side: number, distance: number, tip=0) {
    if (!this.scene) return 0;
    const backX = -side*Math.sin(angle), backY = side*Math.cos(angle);
    const left = Math.min(0,tip), right = Math.max(0,tip);
    let haze = 0;
    for (const w of this.scene.wrecks()) {
      if (w.smoke <= 0) continue;
      const x = w.x - unit.x, y = w.z - unit.y;
      const along = x*backX + y*backY;
      if (along <= 0 || along >= distance) continue;
      const across = x*backY - y*backX;
      const miss = Math.max(0,left-across,across-right);
      const width = 1 + w.S*.6;
      haze += Math.max(0, 1 - miss/width) * w.smoke / Math.max(1, w.smoke0);
    }
    return haze;
  }

  /** Prefer an open flank over lifting a low take above a wall or filming through smoke. */
  private approach(unit: SimUnit, angle: number, side: number, cast: readonly {unit:SimUnit}[], field: number) {
    if (!this.scene) return {cost:0, pitch:0};
    const backX = -side*Math.sin(angle), backY = side*Math.cos(angle);
    const distance = this.scene.distance(field);
    const haze = this.smoke(unit,angle,side,distance);
    // One plume can frame a gun. Two overlapping columns lose even
    // the silhouette at deck height.
    if (haze>=2) return {cost:Infinity,pitch:0};
    // A formation of drones at turret height can mask the entire volley.
    // Price the strip from the bearing to the projected gun tip, allowing
    // one aircraft to cross without surrendering the firing shoulder.
    let crowd = 0, overlap = 0;
    const hull = this.scene.hull(unit.id);
    if (hull && hull[1]>0) {
      const barrel = .9*hull[1];
      const tip = barrel*Math.sin(this.aim-angle);
      const front = -barrel*Math.cos(this.aim-angle);
      for (const {unit:flight} of cast) {
        if (!flight.flying) {
          // A clear foreground can still put another walker's legs
          // directly on the hero's roof. Compare the projected heights
          // and widths of the two silhouettes from the opening lens.
          if (flight===unit || flight.stats.size<4) continue;
          const x=flight.x-unit.x, y=flight.y-unit.y;
          const depth=-(x*backX+y*backY);
          if (depth<=0 || depth>2.5*distance) continue;
          const other=this.scene.hull(flight.id);
          if (!other) continue;
          const scale=distance/(distance+depth);
          const rise=(other[3]-this.framing.lift)*scale + this.framing.lift - hull[3];
          const width=.4*unit.stats.size+scale*.4*flight.stats.size;
          // At either end of the orbit the sight can be closer to the
          // background vehicle than at the midpoint of the arc.
          const separation=Math.max(0,Math.abs(x*backY-y*backX)-depth*Math.tan(halfOrbit))*scale;
          if (rise>0 && separation<width)
            overlap=Math.max(overlap,Math.min(1,1.5*rise/hull[3])*Math.min(1,2*(1-separation/width)));
          continue;
        }
        const x = flight.x-unit.x, y = flight.y-unit.y;
        const along = x*backX+y*backY;
        if (along<=0 || along>distance+1) continue;
        const size = flight.stats.size;
        const altitude = .4 + flyHeight(size, flight.design?.mobility==='jet') + (flight.flightLift ?? 0);
        if (Math.abs(altitude-this.framing.lift) > .35*size+.22*hull[3]) continue;
        const across = x*backY-y*backX;
        const t = Math.max(0,Math.min(1,across/tip));
        if (along < front*t) continue;
        const radius = size*.52 + .12*along;
        crowd += Math.max(0,1-Math.abs(across-tip*t)/radius);
      }
    }
    // Lifting by about twenty degrees costs the same as one fresh plume.
    const rise = this.scene.perimeter?.(unit.x, unit.y, backX, backY, distance, this.framing.lift) ?? 0;
    // In a swarm, come just above the rotor line. The horizon stays in
    // frame. One crossing in an otherwise open shot adds useful depth.
    return {cost:haze + 3*rise + .15*crowd + overlap, pitch:crowd>1 ? Math.min(.14,.05*crowd) : 0};
  }

  /** Stage a short exchange across the frame. When a light attacker
   * closes the gap, follow over its shoulder so the target can move
   * in depth. Lock the framing before either side switches targets. */
  private planDuel(lead: SimUnit, cast: readonly {unit:SimUnit}[], side:number, slot:number) {
    const scene=this.scene;
    if (!scene || this.takes<2 || lead.flying || lead.stats.size>2) return false;
    const id=lead.mounts[slot]?.target, other=cast.find(c=>c.unit.id===id)?.unit;
    if (!other || other.side===lead.side || other.moving || other.flying || other.stats.size>2) return false;
    if (lead.moving ? lead.stats.size>1 : !other.mounts.some(m=>m.target===lead.id)) return false;
    const a=scene.hull(lead.id), b=scene.hull(other.id), span=scene.span?.();
    if (!a || !b || !span) return false;
    const dx=other.x-lead.x, dy=other.y-lead.y, range=Math.hypot(dx,dy);
    const extent=Math.max(-a[0],a[1],-a[4],a[5],-b[0],b[1],-b[4],b[5]);
    if (range<3*extent || range>14) return false;
    const lens=lead.moving ? pursuit : broadside;
    const wide=lead.moving ? Math.max(5,.5*range+.45*extent) : Math.max(4,.64*range+1.35*extent);
    const lift=.5*(lead.moving ? a[3] : Math.max(a[3],b[3]));
    const approach=(dir:number) => {
      let cost=0, pitch=0;
      for (const t of [0,.5,1]) {
        const yaw=this.aim + dir*lens.sweep(t*takeLength);
        const rx=side*Math.cos(yaw), ry=side*Math.sin(yaw);
        const field=wide*(1-lens.pullback*t), distance=scene.distance(field);
        const bias=lens.reach+lens.pan*(1-t), x=lead.x+dx*bias, y=lead.y+dy*bias;
        pitch=Math.max(pitch,scene.perimeter?.(x,y,-ry,rx,distance,lift)??0);
        for (const {unit} of cast) {
          if (unit===lead || unit===other || unit.stats.size<3 || unit.flying) continue;
          const hull=scene.hull(unit.id);
          if (!hull) continue;
          const u=unit.x-x, v=unit.y-y, along=v*rx-u*ry;
          const radius=Math.max(-hull[0],-hull[4],hull[5]);
          if (along>distance+radius) continue;
          // Check the whole 16:9 frame. A titan can fill half the
          // image while leaving a clear ray to both vehicles.
          const half=(8/9)*field*Math.max(0,1-along/distance);
          const intrusion=half+radius+.45-Math.abs(u*rx+v*ry);
          if (intrusion<=0) continue;
          if (along>0 || hull[3]>field*.55) cost+=intrusion/field;
          if (along>0) pitch=Math.max(pitch,Math.atan2(hull[3]+.72-lift,Math.max(1,along-radius)));
        }
      }
      return {cost:cost+pitch, pitch};
    };
    const aSide=approach(this.orbit), bSide=approach(-this.orbit);
    const flip = bSide.pitch<=.53 && (aSide.pitch>.53 || aSide.cost>bSide.cost+.08);
    const chosen=flip?bSide:aSide;
    if (chosen.pitch>.53) return false;
    if (flip) this.orbit*=-1;
    this.duel={reach:range*lens.reach,zoom:span/(wide*(1-lens.pullback)),lens};
    this.flank=false;
    this.pan={x:dx*lens.pan,y:dy*lens.pan};
    this.framing={field:0,minField:0,lift};
    this.minPitch=chosen.pitch;
    return true;
  }

  /** Plan a single uninterrupted sweep. Prefer following the actual line
   * of fire, then look along a nearby rank. Lock the offset at the start
   * so a target switch, cloak or fast jet cannot whip the camera around. */
  private planPan(lead: SimUnit, cast: readonly {unit:SimUnit}[], side: number, slot: number) {
    const yaw = this.aim + this.orbit*this.sweepAngle(takeLength*.5);
    const rightX = side*Math.cos(yaw), rightY = side*Math.sin(yaw);
    const gun = lead.mounts[slot];
    let dx = rightX*this.orbit, dy = rightY*this.orbit, best = 0;
    for (const {unit} of cast) {
      if (unit === lead) continue;
      const x = unit.x-lead.x, y = unit.y-lead.y;
      const d = Math.hypot(x,y);
      if (d < 2 || d > sweepRange) continue;
      const exchanging = lead.mounts.some(m=>m.target===unit.id) || unit.mounts.some(m=>m.target===lead.id);
      const lateral = Math.abs(x*rightX+y*rightY);
      // An incidental lock or return fire must not pull the start
      // of the sweep away from a beam already cutting a visible target.
      const score = gun?.focus !== undefined && gun.target===unit.id ? Infinity :
        (exchanging ? 12 : unit.side!==lead.side ? 2 : 0) +
        Math.min(9,lateral) - .48*Math.abs(d-9);
      if (score > best) { best = score; dx = x; dy = y; }
    }
    const distance = Math.hypot(dx,dy);
    const limit = this.flank ? 3.6 : 6.5;
    const scale = best ? Math.min(.6,limit/distance) : limit*.45;
    return {x:dx*scale,y:dy*scale};
  }

  /** Bound the sweep in the inscribed 16:10 frame. In a narrow window the
   * artillery piece itself can be half a frame wide. Leave room for the
   * breech and a traversing barrel, then spend the rest on the pan. */
  private fitPan(lead: SimUnit, side: number) {
    const span = this.scene?.span?.();
    if (!span) return;
    const hull = this.scene?.hull(lead.id);
    const reach = this.reach(lead);
    const radius = hull ? Math.max(-hull[0], .82*hull[1], -hull[4], hull[5]) : lead.stats.size*.45;
    const end = this.flank ? takeLength : 0;
    const close = this.sweepAngle(takeLength-end);
    this.framing.minField = Math.max(this.framing.minField, 1.48*(reach*Math.sin(close) + radius));
    const field = Math.max(this.framing.minField, span/this.zoom(lead));
    const yaw = this.aim + this.orbit*this.sweepAngle(end);
    const centre = -this.orbit*reach*Math.sin(this.sweepAngle(end));
    const shift = side*(this.pan.x*Math.cos(yaw) + this.pan.y*Math.sin(yaw));
    // Even at full pull-back keep the hero inside the outer thirds.
    const limit = (.8*.55)*field/(1-pullback);
    if (Math.abs(centre+shift)>limit && shift) {
      const amount = Math.max(0, (Math.sign(shift)*limit-centre)/shift);
      this.pan.x *= amount;
      this.pan.y *= amount;
    }
  }

  /** Try both shoulders and a wider tracking arc before climbing above
   * a crowded rank. Refit the pan for each arc and lock it at the cut. */
  private planSweep(lead:SimUnit, cast:readonly {unit:SimUnit}[], side:number, target?:SimUnit) {
    const preferred=this.orbit, pan=this.pan, framing=this.framing;
    // A tall viewport backs the camera away, compressing the depth
    // between actors. Look farther along the line of fire there.
    const scene=this.scene;
    const field=(scene?.span?.()??0)/this.zoom(lead);
    const portrait=scene && field>0 && scene.distance(field)*2*halfAngle>field*1.3;
    const narrow=portrait && target && Math.hypot(target.x-lead.x,target.y-lead.y)>4;
    const shoulderOffset=this.flank ? -.53 : this.shoulder ? -.21 : -.165;
    const base=narrow ? shoulderOffset : 0;
    const trial=(orbit:number,rake:number)=>{
      this.orbit=orbit;
      this.rake=rake;
      this.pan={...pan};
      this.framing={...framing};
      this.fitPan(lead,side);
      const {pitch,edge}=this.clearPitch(lead,cast,side);
      const cost=Math.max(pitch,edge)+(orbit===preferred ? 0 : .065)+.08*Math.abs(rake);
      return {cost,orbit,rake,pan:this.pan,framing:this.framing,pitch};
    };
    let best=trial(preferred,base);
    if(best.cost>.31 && field>0) {
      const alternate=this.flank||this.shoulder ? shoulderOffset : this.advancing ? .38 : .69;
      const offset=base ? 0 : alternate;
      for(const [dir,rake] of [[-preferred,base],[preferred,offset],[-preferred,offset]]) {
        const view=trial(dir,rake);
        if(view.cost<best.cost)best=view;
      }
    }
    this.orbit=best.orbit;
    this.rake=best.rake;
    this.pan=best.pan;
    this.framing=best.framing;
    this.minPitch=best.pitch;
  }

  /** Reserve a sightline through the whole sweep once. A long pan moves
   * the lens, but the ray at the subject's feet barely shifts. Testing
   * the full pan width there sends a clear flank straight overhead. */
  private clearPitch(lead: SimUnit, cast: readonly {unit:SimUnit}[], side: number) {
    if (!this.scene) return {pitch:0,edge:0};
    const field = Math.max(this.framing.minField, (this.scene.span?.() ?? 0)/this.zoom(lead));
    const reach = side*this.reach(lead);
    let pitch = 0, edge = 0;
    for (let t=0;t<=1;t+=.5) {
      const yaw = this.aim + this.orbit*this.sweepAngle(t*takeLength);
      const rx = side*Math.cos(yaw), ry = side*Math.sin(yaw);
      const wide = this.flank ? t : 1-t;
      const px = reach*Math.sin(this.aim)+wide*this.pan.x;
      const py = -reach*Math.cos(this.aim)+wide*this.pan.y;
      const distance = this.scene.distance(field/(1-pullback*wide));
      if(field>0)edge=Math.max(edge,this.scene.perimeter?.(lead.x+px,lead.y+py,-ry,rx,distance,this.framing.lift)??0);
      const depth = Math.max(1, distance+py*rx-px*ry);
      const slope = (px*rx+py*ry)/depth;
      for (const {unit} of cast) {
        if (unit===lead || unit.flying || unit.stats.size<4) continue;
        const x = unit.x-lead.x, y = unit.y-lead.y;
        const along = y*rx - x*ry;
        if (along<=0 || along>depth+unit.stats.size) continue;
        const hull = this.scene.hull(unit.id);
        if (!hull) continue;
        // The barrel tip is not an opaque wall. Use the body behind the
        // pivot and allow for the gap between orbit samples.
        const width = Math.max(-hull[0],-hull[4],hull[5]) + .55 + .045*along;
        if (Math.abs(x*rx+y*ry-slope*along) > width) continue;
        pitch = Math.max(pitch, Math.atan2(hull[3]+.9-this.framing.lift, Math.max(1,along-width)));
      }
    }
    return {pitch:Math.min(pitch, Math.PI*.29),edge};
  }

  /** The subjects can be close together while the orbiting lens crosses
   * a walker behind them. Plan one smooth rise over its roof. A steeper
   * obstacle calls for a cut at the end of the previous take. */
  private bridgeClearance(from: Shot, to: Shot, startZoom: number, endZoom: number, span: number, side: number,
                          units: readonly SimUnit[], visible: (u: SimUnit)=>boolean) {
    if (!this.scene) return 0;
    let rise = 0;
    const turn = angleDiff(to.yaw,from.yaw);
    for (let t=.125; t<1; t+=.125) {
      const zoom = startZoom*(endZoom/startZoom)**t;
      const yaw = from.yaw + turn*t;
      const initial=from.pitch??from.minPitch;
      const pitch = initial+((to.pitch??to.minPitch)-initial)*t;
      const distance = this.scene.distance(span/zoom);
      const arm = distance*Math.cos(pitch);
      const x = from.x+(to.x-from.x)*t - side*arm*Math.sin(yaw);
      const y = from.y+(to.y-from.y)*t + side*arm*Math.cos(yaw);
      const height = from.lift+(to.lift-from.lift)*t + distance*Math.sin(pitch);
      for (const u of units) {
        if (u.stats.size<4 || u.flying || !visible(u)) continue;
        const hull = this.scene.hull(u.id);
        if (!hull || hull[3]+1.5 < height) continue;
        const radius = Math.max(-hull[0],-hull[4],hull[5])+1.5;
        if ((u.x-x)**2 + (u.y-y)**2 > radius*radius) continue;
        rise = Math.max(rise,(hull[3]+1.5-height)/(4*t*(1-t)*arm));
        if (rise>.24) return rise;
      }
    }
    return rise;
  }

  event(e:BattleEvent){ this.attack?.event(e); }

  private remember(u:SimUnit){
    this.recent.unshift({id:u.id,chassis:u.design?.chassis});
    if(this.recent.length>3)this.recent.pop();
  }

  shot(b: Battle, viewer: Side, dt: number, rate=1): Shot | null {
    const elapsed = Math.min(.25, Math.max(0, dt));
    this.time += elapsed;
    this.age += elapsed;
    const visible = (u: SimUnit | undefined): u is SimUnit =>
      !!u?.alive && (!u.cloaked || u.side === viewer);
    let returning:AttackTrack|undefined;
    if(this.attack){
      // Stay with the public round even if its shooter has disappeared.
      const s=this.attack.shot(b,this.age,minTake);
      if(s)return this.last=s;
      returning=this.attack;
      this.attack=undefined;
      this.lostAt=undefined;
      this.fall=undefined;
    }
    // A deciding hit still gets its landing and aftermath. Never start
    // a new take while the result panel is coming up.
    if(b.done)return null;
    let lead = b.units[this.subject];
    let cut = false;
    if (!returning && this.last && (!visible(lead) || this.lostAt !== undefined)) {
      // Hold the aftermath, even if the lead disappears on the first
      // frame. Coast out from the last public pose, never track a cloak.
      if(this.lostAt===undefined){
        this.lostAt=this.age;
        // Only follow a collapse witnessed on this take. A contact
        // lost to stealth must never disclose a later death or pose.
        if(lead && !lead.alive && (!lead.cloaked || lead.side===viewer) && lead.stats.size>=3){
          const d=this.scene?.wrecks().find(w=>w.id===this.subject)?.damage;
          if(d?.landAt && d.age<d.landAt)this.fall={land:d.landAt-d.age,start:this.last};
        }
      }
      const since=this.age-this.lostAt, fall=this.fall;
      if (this.age < minTake || since < (fall ? fall.land+.94 : .75)) {
        if (!b.units.some(visible)) return null;
        if(fall && this.low && this.scene){
          // Let the frame drop with the shoulders and come forward
          // through the settling smoke. Pitch down to keep the eye
          // above the foreground that was cleared for the original shot.
          const start=fall.start, drop=.38*start.lift*ease(since/(fall.land+.13));
          const field=start.field*(1-.072*ease(since/(fall.land+.94)));
          const angle=Math.atan2(drop,this.scene.distance(field));
          this.last={...start,cut:false,field,lift:start.lift-drop,minPitch:start.minPitch+angle};
          return this.last;
        }
        const back = Math.exp(.16*elapsed);
        // Drift along the pre-planned sweep, including when a scout
        // is destroyed almost immediately after the camera arrives.
        const drift = this.low ? 0 : (this.flank ? 1 : -1)*elapsed*.22;
        this.last = {...this.last, cut:false, zoom:this.last.zoom/back,
          x:this.last.x + drift*this.pan.x, y:this.last.y + drift*this.pan.y,
          minField:this.last.minField*back};
        return this.last;
      }
    }
    // Let a first pass interrupt a routine seven-second sweep, never
    // a witnessed collapse or the first three viewing seconds. Space
    // out battery coverage across all guns, even in an artillery army.
    if(this.cross && visible(lead) && this.lostAt===undefined && this.age<this.duration){
      const other=b.units[this.cross.other];
      if(!this.cross.lost && visible(other))return this.last=this.cross.shot(lead,other,this.age);
      this.cross.lost=true;
      if(this.age<minTake && this.last)return this.last={...this.last,cut:false};
      this.duration=minTake;
    }
    if(b.projectiles && rate>0 && (returning || this.time>=this.nextProbe || this.lostAt!==undefined) &&
       (!this.last && !this.showcase || this.age>=minTake)){
      this.nextProbe=this.time+Math.min(.23,.23/rate);
      const end=this.scene && lastDefence(b,visible);
      // Don't cut back to another salvo while an earlier one is
      // already descending on the last defender.
      const imminent=end && b.projectiles.some(p=>p.aimUnit===end.defender.id && p.progress>.35);
      const cue=!returning && !imminent && (this.time>=this.nextRun || this.time>=this.nextShell) &&
        nextAttack(b,viewer,this.time>=this.nextRun,this.time>=this.nextShell,rate);
      if(cue){
        this.cross=undefined;
        this.attack=new AttackTrack(cue,b,viewer,this.scene,rate);
        this.subject=cue.source.id;
        this.remember(cue.source);
        this.lostAt=this.fall=this.transition=undefined;
        this.low=true;
        this.takes++;
        this.age=0;
        if(cue.kind==='bomb')this.nextRun=this.time+16;
        else this.nextShell=this.time+24;
        return this.last=this.attack.shot(b,0,minTake)!;
      }
      if(end && this.scene){
        // The last two combatants can trade the initiative several times
        // during a volley. Stay on this side of the line while both are
        // still in the shot, even if the next round goes the other way.
        const pair=this.cross;
        if(pair && !pair.lost && this.lostAt===undefined &&
            ((this.subject===end.defender.id && pair.other===end.shooter.id) ||
             (this.subject===end.shooter.id && pair.other===end.defender.id))){
          this.duration=this.age+6;
          return this.last=pair.shot(lead,b.units[pair.other],this.age);
        }
        this.subject=end.defender.id;
        this.remember(end.defender);
        this.lostAt=this.fall=this.transition=undefined;
        this.takes++;
        this.low=true;
        this.age=0;
        this.duration=6;
        this.cross=new Crossfire(end,this.scene,viewer,this.last);
        if(pair && this.last)this.cross.join(this.last,end.defender,end.shooter);
        return this.last=this.cross.shot(end.defender,end.shooter,0);
      }
    }
    // An empty Tug lane opens on a castle. Once troops arrive, let
    // them take over after the minimum hold instead of watching an idle base.
    const leaveBase = this.age >= minTake && visible(lead) && b.cores?.[lead.side] === lead.id &&
      !lead.hitFlash && !lead.mounts.some(m => m.flash > .1 || visible(b.units[m.target])) &&
      b.units.some(u => visible(u) && b.cores[u.side] !== u.id);
    if (returning || !visible(lead) || this.lostAt !== undefined || this.age >= this.duration || leaveBase) {
      this.cross=undefined;
      const side = viewer === 0 ? 1 : -1;
      const cast: {unit:SimUnit; score:number; idleBase:boolean; aim:number; slot:number; battery:boolean}[] = [];
      for (const u of b.units) {
        if (!visible(u)) continue;
        // A second weapon can keep cutting between flashes while the
        // first is still acquiring. Keep its bearing and mount together.
        const lock = u.mounts.find(m => m.focus !== undefined && visible(b.units[m.target])) ??
          u.mounts.find(m => m.flash > .1 && visible(b.units[m.target])) ??
          u.mounts.find(m => visible(b.units[m.target]));
        const target = lock && b.units[lock.target];
        // Before contact look ahead of either column, even for the
        // opposing side marching toward the viewer.
        const aim = target ? Math.atan2((target.x-u.x)*side,(u.y-target.y)*side) :
          u.moving && u.side !== viewer ? Math.PI : 0;
        const gun = lock ?? (u.moving ? u.mounts.find(m =>
          m.moduleId && MODULE_BY_ID.get(m.moduleId)?.kind === 'weapon') : undefined);
        // Establish the advancing line before contact, then favour a
        // duel close enough to show the shooter and the impact together.
        const action = target ? (Math.hypot(target.x-u.x,target.y-u.y)<=sweepRange ? 6 : 5)
          : u.moving ? Math.max(0, 1.65 - .045*Math.abs(u.y-FIELD_H/2)) + (gun ? .4 : 0) : 0;
        const firing = lock?.focus !== undefined ? 2.5 : u.mounts.some(m => m.flash > .1) ? 1.5 : 0;
        // Activity matters more than tonnage. Remember the type as well
        // as the actor so cutting to its twin doesn't dominate the reel.
        const repeat = this.recent.reduce((cost,prev,i) => cost +
          (u.id===prev.id ? 5 : u.design && u.design.chassis===prev.chassis ? 2 : 0)/(i+1), 0);
        // One exchange is one camera cue. A tank under a continuous
        // cutter can flash on every damage tick while returning fire.
        // Counting both repeatedly steals the take from the projector.
        // Repeated chip hits on a nearly destroyed scout can otherwise
        // win the cut and leave a three-second shot of a tiny wreck.
        const hit = u.stats.size<=2 && u.hp<u.maxHp*.15 ? u.hp/(u.maxHp*.15) : 1;
        const cue=Math.max(firing,Math.min(1,u.hitFlash)*2*hit);
        // Prefer the defenders returning fire, or the survivors coming
        // through the breach. Don't watch another Howitzer reload while
        // the front line is breaking, even if it still holds a lock.
        const near=returning?.phase==='impact' ? Math.max(0,1-Math.hypot(
          u.x-returning.arrival.x,u.y-returning.arrival.y)/13) : 0;
        const response=near*(target || u.hitFlash || u.moving ? 4.2 : 1);
        const battery=u.mounts.some(m=>m.moduleId && MODULE_BY_ID.get(m.moduleId)?.category==='artillery') &&
          !u.mounts.some(m=>m.moduleId && MODULE_BY_ID.get(m.moduleId)?.kind==='weapon' &&
            MODULE_BY_ID.get(m.moduleId)?.category!=='artillery' && visible(b.units[m.target]));
        const rear=battery ? (u.hitFlash ? 1.25 : target ? 6.5 : 2.7) : 0;
        const score = .1*u.stats.size + action + cue + response - rear +
          (u.moving ? .9 : 0) + (u.side===viewer ? .35 : 0) -
          (u.flying ? .9 : 0) - repeat - Math.abs(u.x-FIELD_W/2)*.012;
        const idleBase = b.cores?.[u.side] === u.id && !target && !firing && !u.hitFlash;
        cast.push({unit:u,score,idleBase,aim,slot:gun ? u.mounts.indexOf(gun) : -1,battery});
      }
      if (!cast.length) return null;
      // Keep idle castles in the obstruction tests, even when skipped
      // as subjects. A castle exchanging fire competes normally.
      cast.sort((a,b)=>b.score-a.score);
      const active = cast.filter(c=>!c.idleBase);
      const candidates = active.length ? active : cast;
      this.age = 0;
      this.lostAt = undefined;
      this.fall = undefined;
      this.orbit *= -1;
      // Check camera approaches once per take. Don't swing back and forth
      // as formations pass, or reveal a hidden enemy by avoiding it.
      const obstruction = (subject:SimUnit, yaw:number, close:boolean, distance=0, lift=0, start=0) => {
        const backX = -side * Math.sin(yaw), backY = side * Math.cos(yaw);
        // A stationary battery can finish its volley and start advancing
        // partway through the take, carrying a low lens along with it.
        const travel = distance ? takeLength*(subject.stats.speed ?? 0) : 0;
        let cost = 0;
        for (const other of b.units) {
          if (other === subject || !visible(other) || other.flying || other.stats.size < (close ? 2 : 3)) continue;
          const x = other.x - subject.x, y = other.y - subject.y;
          const along = x * backX + y * backY;
          // Two advancing columns can close on a tracking camera from
          // opposite directions during a single unbroken take.
          const reach = distance ? other.stats.size + pathDepth(distance,start,travel + (other.moving ? takeLength*(other.stats.speed??0) : 0))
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
      let chosen = candidates[0];
      this.rake = 0;
      this.advancing = false;
      this.crowd = 0;
      this.duel = undefined;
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
      // Reserve one take in four for a low portrait, and only if a
      // heavy unit is already among the most active subjects.
      this.takes++;
      if (opening || this.takes % 4 === 2) {
        // Look back along the barrel from a clear front quarter. A low
        // camera cannot see over another giant, so score both approaches.
        const subjects = opening ? candidates.filter(c=>c.unit.side===viewer && c.unit.design?.chassis==='broodmother') : candidates.slice(0,4);
        for (const candidate of subjects) {
          const {unit,score,aim} = candidate;
          if (!opening && score < candidates[0].score - .75) break;
          if (unit.flying || unit.id === this.subject || unit.stats.size < 4) continue;
          if (Math.min(lowCost(unit,aim,-1),lowCost(unit,aim,1)) > .2) continue;
          chosen = candidate;
          this.low = true;
          break;
        }
      }
      const openFlank = (unit:SimUnit,aim:number) =>
        obstruction(unit,aim-this.flankAngle,true) <= .65 || obstruction(unit,aim+this.flankAngle,true) <= .65;
      if (!this.low && this.takes % 2 === 0) {
        for (const candidate of candidates.slice(0,12)) {
          const {unit,score,aim} = candidate;
          if (score < candidates[0].score - 1.5) break;
          if (unit.flying || unit.id === this.subject) continue;
          if (openFlank(unit,aim)) {
            chosen = candidate;
            this.flank = true;
            break;
          }
        }
      }
      lead = chosen.unit;
      this.duration=chosen.battery ? 3.65 : takeLength;
      this.subject = lead.id;
      this.aim = chosen.aim;
      // A rear sweep directly behind an outboard gun passes through
      // its own shoulder. Start on the weapon side, subject to the
      // same smoke and foreground clearance checks as any other shot.
      const offset = !opening && lead.stats.size >= 4 && !lead.flying && chosen.slot >= 0 && lead.design?.mounts
        ? fireOffsets(lead.design)[chosen.slot]?.y : 0;
      this.shoulder = !!offset;
      if (offset) this.orbit = -Math.sign(offset);
      this.framing = this.frame(lead, this.low, opening);
      this.remember(lead);
      if (opening) this.orbit = 1;
      this.minPitch = 0;
      this.reveal = 0;
      if (this.low && !opening) {
        // Plan a pull-back along the clear sightline, looking down the
        // gun's line of fire. Once rolling, a fresh lock (or a cloak)
        // must not send the camera chasing another target.
        const target = b.units[lead.mounts[chosen.slot]?.target];
        const {field,lift} = this.framing;
        const reach = visible(target) ? Math.hypot(target.x-lead.x,target.y-lead.y) : 0;
        const reveal = Math.min(1,reach/(2*field));
        const start = this.scene?.distance(field) ?? field/(2*halfAngle);
        const approach = (dir: number) => {
          const solid = lowCost(lead, this.aim, dir);
          if (solid > .2) return {cost:Infinity,pitch:0,reveal:0};
          const angle = this.aim + dir*orbitMid;
          let room = reveal;
          while (room>0) {
            const wide = field*(1+revealDepth*room);
            const d = this.scene?.distance(wide) ?? wide/(2*halfAngle);
            if (obstruction(lead,angle,true,d,lift,start)<=.2) break;
            room = Math.max(0,room-.25);
          }
          const view = this.approach(lead, angle, side, cast,field*(1+revealDepth*room));
          return {cost:view.cost+solid-.35*room,pitch:view.pitch,reveal:room};
        };
        const near = approach(this.orbit), far = approach(-this.orbit);
        if (near.cost===Infinity && far.cost===Infinity) {
          // Keep this engagement. Stage it above the wrecks from an
          // open flank or move back along the sightline in a crowd.
          this.low=false;
          this.flank=openFlank(lead,this.aim);
          this.framing=this.frame(lead,false,false);
          // Test the solids across the orbit, but price smoke where
          // the gun first appears. Even dense smoke shouldn't cost
          // more than a whole giant between the subject and the lens.
          const barrel=.9*(this.scene?.hull(lead.id)?.[1]??0);
          const field=Math.max(this.framing.minField,(this.scene?.span?.()??0)/this.zoom(lead));
          const depth=field ? this.scene!.distance(field) : start;
          const lane = (dir:number) => {
            const angle=this.aim+dir*this.sweepAngle(0);
            const tip=barrel*Math.sin(this.aim-angle);
            const solid=obstruction(lead,this.aim+dir*this.sweepAngle(takeLength*.5),this.flank);
            return solid + Math.min(4,this.smoke(lead,angle,side,depth,tip));
          };
          if(lane(this.orbit)>lane(-this.orbit)+.5)this.orbit*=-1;
        } else {
          const flip = near.cost > far.cost + .2;
          if (flip) this.orbit *= -1;
          this.minPitch = (flip ? far : near).pitch;
          this.reveal = (flip ? far : near).reveal;
        }
      } else {
        const angle = this.orbit * this.sweepAngle(this.low ? 0 : takeLength*.5);
        if (obstruction(lead,this.aim+angle,this.flank || this.low) > obstruction(lead,this.aim-angle,this.flank || this.low) + .5)
          this.orbit *= -1;
      }
      if (!this.low && !this.planDuel(lead, cast, side, chosen.slot)) {
        const target=b.units[lead.mounts[chosen.slot]?.target];
        this.advancing=lead.moving && !this.flank && !lead.flying && !visible(target);
        // Reserve a higher reveal for dense contact, when it conveys
        // spacing that would be lost behind the first line of armor.
        let nearby=0;
        for(const {unit} of cast)if((unit.x-lead.x)**2+(unit.y-lead.y)**2<100)nearby++;
        this.crowd=Math.min(1,Math.max(0,(nearby-9)/22));
        this.pan = this.planPan(lead, candidates, side, chosen.slot);
        // Begin among the friendly ranks, then let the opposite front
        // enter the shot. Don't spend the opening panning over empty ground.
        if(this.advancing)this.pan.y*=.35;
        this.planSweep(lead,cast,side,visible(target)?target:undefined);
      }
      // Bridge nearby engagements at a deliberate pan speed. Do not
      // sweep a low lens through intervening vehicles or spin it around.
      const previous = this.last;
      const startYaw = this.aim + this.orbit*this.sweepAngle(0);
      cut = !opening && (!previous || this.low || previous.field > 0 ||
        Math.hypot(lead.x-previous.x,lead.y-previous.y) > 21 ||
        Math.abs(angleDiff(startYaw,previous.yaw)) > 1.85);
      this.transition = cut ? undefined : previous;
      if (this.transition) {
        this.bridgeRise = undefined;
        const arc = Math.abs(angleDiff(startYaw,this.transition.yaw));
        const shift = Math.hypot(lead.x-this.transition.x,lead.y-this.transition.y);
        this.bridgeTime = Math.min(2.5, Math.max(1.8,1.38*arc,.13*shift));
      }
    }
    const yaw = this.aim + this.orbit*this.sweepAngle(this.age);
    const reach = this.reach(lead);
    const sign = viewer === 0 ? 1 : -1;
    // Ease out along the battle line, then push back into the action
    // on the next take. Apply the same move to the hull-fit constraint
    // so the zoom remains visible on a giant without cropping its gun.
    const progress = ease(this.age/this.duration);
    const wide = this.low ? 0 : this.flank ? progress : 1-progress;
    const scale = 1 - (this.duel?.lens.pullback ?? pullback)*wide;
    // Choose the subject from the combat state, then move with the body
    // actually on screen. Reading the latest tick here creates a fresh
    // velocity step on every 20 Hz update, even on a 120 Hz display.
    const pose=this.scene?.drawn?.(lead)??lead;
    const shot: Shot = {
      x: pose.x + sign*reach*Math.sin(this.aim) + wide*this.pan.x,
      y: pose.y - sign*reach*Math.cos(this.aim) + wide*this.pan.y,
      zoom: this.zoom(lead)*scale,
      yaw, cut, ...this.framing, minField:this.framing.minField/scale, minPitch:this.minPitch,
    };
    // Crane down the advancing column, rise from track height on the
    // reverse move. A paired broadside can live closer to the ground.
    if(!this.low){
      const pitch=this.duel ? .075+.105*wide : lead.flying ? .13+.14*wide :
        this.flank ? .087+.185*wide : .115+.127*wide;
      const rise=this.advancing ? .16*ease(this.age/3)*wide : .21*wide;
      shot.pitch=Math.max(this.minPitch,pitch+this.crowd*rise);
    }
    if (this.reveal) {
      // Let the exchange fill the left or right third, then close back
      // on the firing mount. Pan around the eye, not around the focus:
      // this preserves the checked camera path even on portrait screens.
      const amount = this.reveal*revealAt(this.age/this.duration);
      shot.field *= 1+revealDepth*amount;
      const d = this.scene?.distance(shot.field) ?? shot.field/(2*halfAngle);
      shot.yaw -= this.orbit*Math.atan2(.245*amount*shot.field,d);
      shot.x += sign*d*(Math.sin(shot.yaw)-Math.sin(yaw));
      shot.y += sign*d*(Math.cos(yaw)-Math.cos(shot.yaw));
    }
    // Follow the climbing aircraft while retaining the ground reference
    // beneath it. The X/Z sweep and held lens are unchanged.
    if (lead.flying) shot.lift += .65*(pose.flightLift??lead.flightLift??0);
    const from = this.transition;
    if (from) {
      // Interpolate what was on screen. Mixing two nominal zooms and
      // then applying the hull limits makes the lens kick as they cross.
      const span = this.scene?.span?.();
      const a = span && from.minField ? Math.min(from.zoom,span/from.minField) : from.zoom;
      const z = span && shot.minField ? Math.min(shot.zoom,span/shot.minField) : shot.zoom;
      if (this.bridgeRise===undefined) {
        this.bridgeRise = span ? this.bridgeClearance(from,shot,a,z,span,sign,b.units,visible) : 0;
        if (this.bridgeRise>.24) {
          shot.cut = true;
          this.transition = undefined;
          this.last = shot;
          return shot;
        }
      }
      const t = ease(this.age/this.bridgeTime);
      shot.x = from.x + (shot.x-from.x)*t;
      shot.y = from.y + (shot.y-from.y)*t;
      shot.yaw = from.yaw + angleDiff(shot.yaw,from.yaw)*t;
      shot.lift = from.lift + (shot.lift-from.lift)*t;
      shot.minPitch = from.minPitch + (shot.minPitch-from.minPitch)*t;
      const initial=from.pitch??from.minPitch;
      shot.pitch=initial+((shot.pitch??shot.minPitch)-initial)*t+4*t*(1-t)*this.bridgeRise;
      shot.zoom = a * (z/a)**t;
      shot.minField = span ? 0 : from.minField + (shot.minField-from.minField)*t;
      if (t===1) this.transition = undefined;
    }
    this.last = shot;
    return shot;
  }
}
