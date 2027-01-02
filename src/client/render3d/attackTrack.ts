import { MODULE_BY_ID } from '../../shared/parts.ts';
import { flyHeight } from '../../shared/sim/flightBank.ts';
import { fallTime } from '../../shared/sim/artillery.ts';
import type { Battle } from '../../shared/sim/battle.ts';
import { DT, type BattleEvent, type SimProjectile, type SimUnit } from '../../shared/sim/types.ts';
import type { Side } from '../../shared/types.ts';
import type { DirectorScene, Shot } from './director.ts';

type Point = {x:number; y:number};
type Kind = 'bomb' | 'artillery';
interface Cue {
  kind: Kind;
  source: SimUnit;
  target: SimUnit;
  mount: number;
  eta: number;
  round?: SimProjectile;
}

const mix = (a:number,b:number,t:number)=>a+(b-a)*t;
const ease = (v:number)=>{
  const t=Math.max(0,Math.min(1,v));
  return t*t*(3-2*t);
};

// Integrate a smooth velocity ramp at release and at arrival. The lens
// already travels with a bomber, while a gun is nearly stationary. In
// either case it must be decelerating before the blast, even at 4x.
function travelAt(q:number,air:boolean) {
  const ramp=.14, start=air ? 1 : .12, finish=.08;
  const speed=(1-ramp*(start+finish)*.5)/(1-ramp);
  const blend=(t:number)=>t*t*t*(1-.5*t);
  if(q<ramp)return start*q+(speed-start)*ramp*blend(q/ramp);
  if(q>1-ramp)return 1-finish*(1-q)-(speed-finish)*ramp*blend((1-q)/ramp);
  return speed*q+(start-speed)*ramp*.5;
}
const shown = (u:SimUnit|undefined, viewer:Side):u is SimUnit =>
  !!u?.alive && (!u.cloaked || u.side===viewer);
const distance = (a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const altitude = (u:SimUnit,lift=u.flightLift??0)=>.4+flyHeight(u.stats.size,u.design.mobility==='jet')+lift;

/** Find an attack we can actually watch. Never simulate a future battle
 * or consume its random stream. The prediction only gets us onto the
 * shooter. Once the round leaves, its own path owns the camera. */
export function nextAttack(b:Battle,viewer:Side,bombs:boolean,shells:boolean,rate:number):Cue|undefined {
  let best:Cue|undefined, high=-Infinity;
  const consider = (c:Cue,score:number) => {
    const n = score + (c.source.side===viewer ? .18 : 0) + .09*c.target.stats.size;
    if (n>high) { best=c; high=n; }
  };
  for(const u of b.units){
    if(!shown(u,viewer) || u.disarm>0 || u.stun>0)continue;
    if(u.flying){
      if(!bombs || !u.mounts.some(m=>m.moduleId && MODULE_BY_ID.get(m.moduleId)?.category==='bomb'))continue;
      const run=b.incomingRun?.(u.id,Math.min(3.2,2.15*rate),viewer);
      if(!run)continue;
      const target=b.units[run.target];
      if(shown(target,viewer))consider({kind:'bomb',source:u,target,mount:run.mount,eta:run.eta},
        10+.12*u.stats.size-.55*Math.abs(1.55*rate-run.eta));
    }else if(shells){
      for(let mount=0;mount<u.mounts.length;mount++){
        const m=u.mounts[mount];
        if(!m.moduleId || m.reloading || m.cooldown>1.1*rate)continue;
        const def=MODULE_BY_ID.get(m.moduleId);
        if(def?.category!=='artillery')continue;
        const t=b.units[m.target>=0 ? m.target : b.preaimTarget?.(u.id,mount)];
        if(!shown(t,viewer))continue;
        const d=distance(u,t);
        if(d<11 || d<(def.minRange??0) || Math.cos(m.angle-Math.atan2(t.y-u.y,t.x-u.x))<.94)continue;
        // Do not start lingering on the first distant pre-aim. Estimate
        // closing speed along the current line of sight, including a
        // retreating target or a column passing across the battery.
        const forward = (v:SimUnit)=>v.moving ? v.stats.speed*
          (Math.cos(v.angle)*(t.x-u.x)+Math.sin(v.angle)*(t.y-u.y))/d : 0;
        const gap=d-(def.range??0)*u.stats.rangeMult-.47*t.stats.size;
        const eta=Math.max(0,m.cooldown,m.target>=0 ? 0 : gap/Math.max(.16,forward(u)-forward(t)));
        if(eta>Math.min(1.65,1.12*rate))continue;
        consider({kind:'artillery',source:u,target:t,mount,eta},3+.05*d-.55*eta);
      }
    }
  }
  // An arrival in the middle of the opening volley still gets the
  // recoil and outbound shot. A late flash or a split cannot start one.
  for(const p of b.projectiles??[]){
    if(p.kind!=='arc' || p.bomblet || p.progress>.14 || p.src===undefined ||
        p.mount===undefined || p.aimUnit===undefined)continue;
    const source=b.units[p.src], target=b.units[p.aimUnit];
    if(!shown(source,viewer) || !shown(target,viewer))continue;
    const kind=MODULE_BY_ID.get(p.moduleId)?.category;
    if(kind!=='bomb' && kind!=='artillery')continue;
    if(kind==='bomb' ? !bombs : !shells || (p.total??0)<11)continue;
    consider({kind,source,target,mount:p.mount,eta:0,round:p},(kind==='bomb'?8:3)-p.progress);
  }
  return best;
}

/** A continuous camera move with a fixed side of the action axis. The
 * aircraft and its bombs initially share velocity, then the eye goes
 * down with the stick instead of following the empty plane out. */
export class AttackTrack {
  readonly kind:Kind;
  readonly source:number;
  readonly target:number;
  readonly mount:number;
  readonly arrival:Point;
  private readonly viewer:Side;
  private readonly yaw:number;
  private readonly side:number;
  private readonly startField:number;
  private altitude:number;
  private readonly deck:number;
  private readonly width:number;
  private readonly begin:number;
  private readonly limit:number;
  private readonly axis:Point;
  private origin:Point;
  private readonly scene?:DirectorScene;
  private settled?:number;
  private contact?:Point;
  private end?:Shot;
  private last?:Shot;
  private progress=0;
  private release?:number;
  roundId?:number;
  phase:'approach'|'flight'|'impact'|'lost'='approach';

  constructor(c:Cue, b:Battle, viewer:Side, scene:DirectorScene|undefined, rate:number){
    this.kind=c.kind; this.source=c.source.id; this.target=c.target.id; this.mount=c.mount;
    this.viewer=viewer; this.scene=scene;
    this.begin=b.tick;
    this.limit=c.eta+1.52;
    const u=c.source, t=c.target, size=u.stats.size, air=c.kind==='bomb';
    this.origin={x:u.x,y:u.y};
    this.arrival={x:t.x,y:t.y};
    const angle=air ? u.angle : Math.atan2(t.y-u.y,t.x-u.x);
    this.axis={x:Math.cos(angle),y:Math.sin(angle)};
    const hull=scene?.hull(u.id);
    const reach=hull ? Math.max(hull[1]-hull[0],hull[5]-hull[4]) : size;
    const height=hull?.[3]??size*.52;
    this.deck=height*(air?.23:.56);
    this.altitude=air ? altitude(u)+this.deck : this.deck;
    // A wider lens keeps the attack legible in fast forward.
    this.width=Math.min(1.65,Math.max(1,Math.sqrt(rate)));
    this.startField=this.width*Math.max(air ? 5.7 : 4.5,1.17*reach,1.65*height);
    const sign=viewer===0 ? 1 : -1;
    this.yaw=Math.atan2(sign*this.axis.x,-sign*this.axis.y);
    const reachToTarget=distance(u,t);
    const boom=scene?.distance(Math.max(this.startField,6.5*this.width))??0;
    // Pick the open quarter once, never turn round when a vehicle
    // crosses the camera. Blind-side actors must not influence this.
    const cost=(dir:number)=>{
      const a=this.yaw+dir*(air ? 1.22 : .96);
      let total=0;
      const ux=Math.cos(angle)*u.stats.speed, uy=Math.sin(angle)*u.stats.speed;
      for (const v of b.units){
        if(v===u || !shown(v,viewer))continue;
        // The eye passes the next rank after the shell leaves. A titan
        // ahead of a clear muzzle can still swallow the camera. Check the
        // strip from the path of the round out to the moving lens.
        if(!air && !v.flying && v.stats.size>=4 && boom){
          const h=scene?.hull(v.id);
          const dx=v.x-u.x, dy=v.y-u.y;
          const ahead=dx*this.axis.x+dy*this.axis.y;
          const lateral=dir*(dx*this.axis.y-dy*this.axis.x);
          if(h && h[3]>this.deck+.18*boom && ahead>0 && ahead<reachToTarget){
            const radius=Math.max(-h[0],-h[4],h[5])+.7;
            const gap=Math.max(0,-lateral,lateral-.84*boom);
            total+=35*Math.max(0,1-gap/radius);
          }
        }
        const x=sign*(v.x-u.x), y=sign*(v.y-u.y);
        const back=-x*Math.sin(a)+y*Math.cos(a);
        const across=x*Math.cos(a)+y*Math.sin(a);
        if(back>0 && back<2*this.startField && (v.flying || !air || v.stats.size>=4))
          total+=Math.max(0,v.stats.size+.12*back-Math.abs(across));
        if(!air && !v.flying && back<0 && back>-22){
          // Keep an adjacent battery out of the bright muzzle plume.
          total+=Math.max(0,.75*v.stats.size+.8-Math.abs(across+dir*2));
        }
        if(!air || !v.flying || x*x+y*y>576)continue;
        // Leave sky behind the stick. Another aircraft *behind* the
        // bombs can be just as confusing as one between them and us.
        const vx=v.moving?v.stats.speed*Math.cos(v.angle):0;
        const vy=v.moving?v.stats.speed*Math.sin(v.angle):0;
        for(const q of [.42,.67,.94]){
          const t=c.eta+q*fallTime(this.altitude);
          const dx=x+sign*(vx-ux)*t, dy=y+sign*(vy-uy)*t;
          const dz=altitude(v)-this.altitude*(1-q*q);
          const b=this.yaw+dir*attackAngle(true,q,1);
          const depth=dy*Math.cos(b)-dx*Math.sin(b);
          const up=dz-depth*Math.tan(attackPitch(true,q));
          const right=dx*Math.cos(b)+dy*Math.sin(b);
          total+=2.3*Math.max(0,.8*v.stats.size+.83-Math.hypot(up,right));
        }
      }
      return total;
    };
    this.side=cost(-1)<=cost(1)?-1:1;
    if(c.round)this.bind(c.round);
  }

  private bind(p:SimProjectile){
    this.roundId=p.id;
    this.phase='flight';
    this.arrival.x=p.tx??p.x; this.arrival.y=p.ty??p.y;
  }

  /** Record the first discharge even if several releases and a point
   * defence intercept fit between draws. A shot's ID is the ID of its
   * first round. A cluster split never creates a second discharge. */
  event(e:BattleEvent){
    if(this.phase==='approach' && this.release===undefined && e.t==='fire' && e.unit===this.source &&
        (this.kind==='bomb' ? MODULE_BY_ID.get(e.moduleId)?.category==='bomb' : e.mount===this.mount))
      this.release=e.shot;
    if(e.t!=='explode')return;
    const id=this.roundId??this.release;
    if(id!==undefined && (e.intercept?.id===id || e.splashRound===id))
      this.contact={x:e.x,y:e.y};
  }

  shot(b:Battle,age:number,minTake:number):Shot|undefined {
    if(this.settled!==undefined && age>=minTake && age-this.settled>=
        (this.phase==='lost' ? .8 : this.kind==='bomb' ? 2.02 : 1.64))return;
    const air=this.kind==='bomb', u=b.units[this.source];
    const elapsed=(b.tick-this.begin)*DT;
    if(this.phase==='approach'){
      const p=b.projectiles.find(p=>p.src===this.source && p.kind==='arc' && !p.bomblet &&
        (this.release===undefined ? p.progress<.4 : p.id===this.release) &&
        (air ? !!p.drop : p.mount===this.mount));
      if(this.contact){
        this.roundId=this.release;
        this.phase='flight';
      }else if(p && (this.release!==undefined || shown(u,this.viewer)))this.bind(p);
      else if(!shown(u,this.viewer) || elapsed>this.limit){
        this.phase='lost';this.settled=age;
      }else{
        const pose=this.scene?.drawn?.(u)??u;
        this.origin={x:pose.x,y:pose.y};
        if(air)this.altitude=altitude(u,pose.flightLift)+this.deck;
      }
    }
    let height=this.altitude;
    if(this.phase==='flight'){
      const p=b.projectiles.find(p=>p.id===this.roundId);
      if(p){
        const {progress:q,z}=this.scene?.flight?.(p)??p;
        this.progress=Math.max(this.progress,q);
        height=air ? mix(this.altitude,z,ease(q/.46)) : z+this.altitude*(1-q);
      }else{
        for(const e of b.events??[])this.event(e);
        this.phase='impact';this.settled=age;
        if(this.contact) Object.assign(this.arrival,this.contact);
        else if(this.progress<.75 && this.last){
          // A seeker shot down in a skipped interval leaves no evidence
          // at its intended destination. Coast at the last public pose.
          this.phase='lost';
        }
      }
    }
    if(this.settled!==undefined){
      if(!this.last)return;
      const last=this.end??=this.last;
      const t=ease((age-this.settled)/1.75);
      const to=this.phase==='lost' ? last : this.arrival;
      const field=mix(last.field,Math.max(7.4*this.width,last.field*1.13),t);
      return this.last={...last,cut:false,field,liftRate:undefined,
        x:mix(last.x,to.x,ease((age-this.settled)*3.4))+this.axis.x*t*.74,
        y:mix(last.y,to.y,ease((age-this.settled)*3.4))+this.axis.y*t*.74,
        // Go down with the shock front and let the next rank emerge in
        // depth. Hold the elevation on an unobserved interception.
        yaw:last.yaw+this.side*.19*t, minPitch:mix(last.minPitch,this.phase==='lost'?last.minPitch:.205,t),
        lift:mix(last.lift,this.phase==='lost'?last.lift:1.17,t)};
    }
    const q=this.progress;
    const travel=travelAt(q,air);
    const turn=ease(q), close=ease(age/1.7);
    const reveal=air ? ease(q/.55) : 0;
    const lead=(air?1.47+1.72*reveal:1.19)*this.width*(1-turn);
    const reach=distance(this.origin,this.arrival);
    const opening=this.startField*(1-.1*close);
    const field=air ? mix(opening,9.2*this.width,ease(q/.55))-1.28*this.width*ease((q-.55)/.45) :
      mix(mix(opening,Math.min(6.5,5.25+.032*reach)*this.width,ease(q/.47)),7.8*this.width,ease((q-.62)/.37));
    const x=mix(this.origin.x,this.arrival.x,travel)+this.axis.x*lead;
    const y=mix(this.origin.y,this.arrival.y,travel)+this.axis.y*lead;
    const ground=air ? this.scene?.ground?.(x,y)??0 : 0;
    return this.last={
      x,y,
      yaw:this.yaw+this.side*attackAngle(air,q,close),zoom:8,field,minField:0,
      lift:Math.max(.82,height*(1-.16*turn)+.69*turn-ground-1.3*reveal*(1-turn)),
      // A shell can climb a full frame before the regular dolly catches
      // up. Follow its height promptly, easing out approaching the apex.
      liftRate:air ? undefined : mix(11,4,ease(q/.48)),
      minPitch:attackPitch(air,q),cut:!this.last,
    };
  }
}

function attackPitch(air:boolean,q:number) {
  // Look down between the wings for the release, then flatten out
  // before the flash so it separates vertically from the escaping jet.
  return air ? mix(.16,.42,ease(q/.55))-.155*ease((q-.56)/.44) : mix(.205,.375,ease((q-.17)/.78));
}

// Swing out of the jet wash for the hit. An end-on view can put a
// wingman's exhausts directly over the ground burst.
function attackAngle(air:boolean, q:number, close:number) {
  const exit=ease((q-.64)/.36);
  return (air ? mix(1.22,.79,ease(q/.77))+.16*exit : mix(.96,.83,ease(q/.64))+.21*exit)-.1*close;
}
