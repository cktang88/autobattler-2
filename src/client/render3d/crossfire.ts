import { flyHeight } from '../../shared/sim/flightBank.ts';
import type { Battle } from '../../shared/sim/battle.ts';
import type { SimUnit } from '../../shared/sim/types.ts';
import type { Side } from '../../shared/types.ts';
import { angleDiff } from '../render/camera.ts';
import type { DirectorScene, Shot } from './director.ts';

type Visible = (u:SimUnit|undefined)=>u is SimUnit;
type Exchange = {defender:SimUnit; shooter:SimUnit};
const range=(u:SimUnit,v:SimUnit)=>Math.hypot(u.x-v.x,u.y-v.y);

/** A final defender needn't have a lock of its own. Attackers can
 * outrange it, or a jet may have emptied its last bay and turned away.
 * Treat a castle under fire the same way in the lane game. */
export function lastDefence(b:Battle,visible:Visible):Exchange|undefined {
  const n=[0,0];
  for(const u of b.units)if(visible(u))n[u.side]++;
  const core=b.cores;
  if(!n[0] || !n[1] || (n[0]>2 && n[1]>2 && !(core?.[0]>=0 || core?.[1]>=0)))return;
  let best:Exchange|undefined, high=0;
  const pair=(u:SimUnit,v:SimUnit,action:number)=>{
    const base=core?.[u.side]===u.id;
    if(n[u.side]>2 && !base)return;
    const danger=base?6:n[u.side]===1?5:1;
    const score=danger+action+2*u.hitFlash+(1-u.hp/u.maxHp)-.024*range(u,v);
    if(score>high) {high=score;best={defender:u,shooter:v};}
  };
  for(const u of b.units){
    if(!visible(u))continue;
    for(const m of u.mounts){
      const t=b.units[m.target];
      if(!visible(t) || t.side===u.side)continue;
      pair(t,u,2+(m.focus!==undefined?2:m.flash));
      if(n[u.side]===1 && (u.flying || u.hitFlash))pair(u,t,1);
    }
    // A returning aircraft can be the only target still in the air.
    if(n[u.side]===1 && u.flying && !best){
      for(const t of b.units)if(visible(t) && t.side!==u.side && range(u,t)<23)pair(u,t,.2);
    }
  }
  for(const p of b.projectiles){
    if(p.aimUnit===undefined || p.src===undefined)continue;
    const u=b.units[p.aimUnit], v=b.units[p.src];
    if(visible(u) && visible(v) && u.side!==v.side)pair(u,v,3+p.progress);
  }
  return best;
}

function body(u:SimUnit, scene:DirectorScene){
  const h=scene.hull(u.id),size=u.stats.size;
  return {
    half:(h?.[3]??.48*size)*.5,
    radius:h ? Math.max(-h[0],Math.min(h[1],size*1.1),-h[4],h[5]) : .7*size,
  };
}
const level=(u:SimUnit,lift=u.flightLift??0)=>u.flying ?
  .4+flyHeight(u.stats.size,u.design.mobility==='jet')+lift : 0;

/** Cover both ends of one exchange on a fixed axis. Let the foreground
 * actor draw the eye towards incoming fire. Fit a moving aircraft and
 * the ground target independently of the distance between them. */
export class Crossfire {
  private readonly aim:number;
  private readonly sign:number;
  private readonly near;
  private readonly far;
  private readonly scene:DirectorScene;
  private readonly sweep:number;
  private readonly pitch:number;
  private opening=true;
  private from?:Shot;
  lost=false;
  readonly other:number;
  constructor(pair:Exchange,scene:DirectorScene,viewer:Side,start?:Shot){
    const {defender:a,shooter:b}=pair;
    this.scene=scene;
    this.other=b.id;
    this.near=body(a,scene);
    this.far=body(b,scene);
    this.sign=viewer===0 ? 1 : -1;
    const dx=b.x-a.x,dy=b.y-a.y;
    const d=Math.hypot(dx,dy);
    this.aim=Math.atan2(this.sign*dx,-this.sign*dy);
    this.pitch=a.flying ? .215 : b.flying ? .14 : d>18 ? .125 : .187;
    const offset=a.flying||b.flying ? .88 : Math.max(.42,1.23-.033*d);
    // Keep the screen direction from the preceding shot. If the same
    // engagement continues, move between a profile and an over-shoulder.
    const turn=start ? angleDiff(start.yaw,this.aim) : -1;
    const flank=turn>0 ? 1 : -1;
    const repeat=!!start?.field && Math.abs(Math.abs(turn)-offset)<.28;
    const sweep=repeat ? (offset>.81 ? .49 : 1.18) : offset;
    this.sweep=flank*sweep;
    // A castle or cliff behind the defender can force a near-vertical
    // view. Stage the exchange along the wall, or from the other end.
    const perimeter=scene.perimeter;
    if(perimeter){
      const climb=(arc:number)=>{
        let rise=0;
        for(const blend of [0,.5,1]){
          const shot=this.compose(a,b,blend,arc), r=scene.distance(shot.field);
          const edge=perimeter(shot.x,shot.y,-this.sign*Math.sin(shot.yaw),this.sign*Math.cos(shot.yaw),r,shot.lift);
          rise=Math.max(rise,edge-shot.minPitch);
        }
        return rise;
      };
      let cost=climb(this.sweep);
      if(cost>.075){
        for(const arc of [flank*.48,flank*1.35,flank*2.13,-flank*sweep,-flank*1.35,-flank*2.13]){
          const score=climb(arc)+.05*Math.abs(sweep-Math.abs(arc))+(arc*flank<0 ? .105 : 0);
          if(score<cost){this.sweep=arc;cost=score;}
        }
      }
    }
  }

  /** One vehicle in a line of defenders just fell. A short pan can
   * pick up the next exchange without losing the first explosion.
   * Keep only the public camera pose, never a lost unit's coordinates. */
  join(from:Shot,a:SimUnit,b:SimUnit) {
    const to=this.compose(a,b,0,this.sweep);
    const span=Math.min(from.field,to.field);
    if(span>0 && Math.hypot(to.x-from.x,to.y-from.y)<span*.55 &&
       Math.abs(to.lift-from.lift)<span*.25 && Math.abs(to.field-from.field)<span*.8 &&
       Math.abs(angleDiff(to.yaw,from.yaw))<.85){
      this.from=from;
    }
  }

  shot(a:SimUnit,b:SimUnit,age:number):Shot {
    // Ease back out on a long exchange. The director can extend this
    // shot instead of cutting to the reverse angle on the same pair.
    const blend=.5-.5*Math.cos(Math.PI*age/6);
    const shot=this.compose(a,b,blend,this.sweep);
    this.opening=false;
    const from=this.from;
    if(from){
      const t=.5-.5*Math.cos(Math.PI*Math.min(1,age/1.5));
      shot.cut=false;
      shot.x=from.x+(shot.x-from.x)*t;
      shot.y=from.y+(shot.y-from.y)*t;
      shot.yaw=from.yaw+angleDiff(shot.yaw,from.yaw)*t;
      shot.lift=from.lift+(shot.lift-from.lift)*t;
      shot.minPitch=from.minPitch+(shot.minPitch-from.minPitch)*t;
      shot.field=shot.minField=from.field*(shot.field/from.field)**t;
      if(t===1)this.from=undefined;
    }
    return shot;
  }

  private compose(a:SimUnit,b:SimUnit,blend:number,arc:number):Shot {
    const near=this.scene.drawn?.(a)??a,far=this.scene.drawn?.(b)??b;
    const yaw=this.aim+arc+Math.sign(arc)*(.16-.29*blend);
    const pitch=this.pitch+.088*(1-blend);
    const amount=.36+.09*blend;
    const dx=far.x-near.x, dy=far.y-near.y;
    const x=near.x+dx*amount,y=near.y+dy*amount;
    const h0=level(a,near.flightLift)+this.near.half;
    const h1=level(b,far.flightLift)+this.far.half;
    const lift=h0+(h1-h0)*amount;
    const r=this.sign*Math.cos(yaw),s=this.sign*Math.sin(yaw);
    const right=dx*r+dy*s;
    const along=dx*s-dy*r;
    const cp=Math.cos(pitch),sp=Math.sin(pitch);
    const up=(h1-h0)*cp+along*sp;
    const depth=along*cp-(h1-h0)*sp;
    const fit=(f:number,half:number,radius:number)=>{
      // Project both silhouettes into the central 80% of the inscribed
      // 16:10 picture, reserving extra space on the near plane.
      const w=1.56*(Math.abs(right*f)+radius);
      const h=2.5*(Math.abs(up*f)+half*cp+radius*sp);
      return Math.max(w,h)-.57*(f*depth-radius);
    };
    const field=Math.max(4.5,fit(-amount,this.near.half,this.near.radius),
      fit(1-amount,this.far.half,this.far.radius))*(1.19-.19*blend);
    return {x,y,yaw,lift,field,zoom:8,minField:field,minPitch:pitch,cut:this.opening};
  }
}
