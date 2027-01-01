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
const level=(u:SimUnit)=>u.flying ?
  .4+flyHeight(u.stats.size,u.design.mobility==='jet')+(u.flightLift??0) : 0;

/** Cover both ends of one exchange on a fixed axis. Let the foreground
 * actor draw the eye towards incoming fire. Fit a moving aircraft and
 * the ground target independently of the distance between them. */
export class Crossfire {
  private readonly aim:number;
  private readonly flank:number;
  private readonly sign:number;
  private readonly near;
  private readonly far;
  private readonly scene:DirectorScene;
  private readonly sweep:number;
  private readonly pitch:number;
  private opening=true;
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
    this.sweep=a.flying||b.flying ? .77 : Math.max(.42,1.23-.033*d);
    // Keep left and right consistent across the landing and return shot.
    this.flank=start && Math.abs(angleDiff(this.aim+this.sweep,start.yaw))<
      Math.abs(angleDiff(this.aim-this.sweep,start.yaw)) ? 1 : -1;
    this.pitch=a.flying?.5:b.flying?.22:d>18?.17:.29;
  }

  shot(a:SimUnit,b:SimUnit,age:number):Shot {
    const near=this.scene.drawn?.(a)??a,far=this.scene.drawn?.(b)??b;
    const blend=.5-.5*Math.cos(Math.PI*Math.min(1,age/5.8));
    const yaw=this.aim+this.flank*(this.sweep+.13-.23*blend);
    const pitch=this.pitch+.054*(1-blend);
    const amount=.36+.09*blend;
    const dx=far.x-near.x, dy=far.y-near.y;
    const x=near.x+dx*amount,y=near.y+dy*amount;
    const h0=level(a)+this.near.half;
    const h1=level(b)+this.far.half;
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
    const cut=this.opening;
    this.opening=false;
    return {x,y,yaw,lift,field,zoom:8,minField:field,minPitch:pitch,cut};
  }
}
