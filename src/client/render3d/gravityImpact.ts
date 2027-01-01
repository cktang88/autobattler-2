import { Color } from 'three';
import type { BattleEvent } from '../../shared/sim/types.ts';
import type { ModuleDef } from '../../shared/types.ts';
import { RAMPS, type Fx3D } from './fx3d.ts';

type Burst = Extract<BattleEvent,{ t:'explode' }>;
type Contact = { x:number; y:number; z:number; nx:number; nz:number; top:boolean; shield?:true };
export type DropCue = 'lead' | 'edge' | 'inside';

/** The fixed fall time brings all of a dispenser's charges down together.
 * Keep every contact. Only the first one shakes the camera, and a charge
 * inside an existing marker doesn't draw a second ring on top of it. */
export class DispenserWave {
  private readonly markers:Burst[]=[];
  private count=0;
  next(e:Burst, def:ModuleDef):DropCue {
    const start=this.markers[0];
    if (!start || start.moduleId!==e.moduleId || start.shot!==e.shot || this.count>=(def.pellets??1)
        || (e.shot===undefined && Math.hypot(e.x-start.x,e.y-start.y)>3*(def.spread??e.radius))) {
      this.count=1;
      this.markers.length=0;
      this.markers.push(e);
      return 'lead';
    }
    this.count++;
    for(const m of this.markers)if((m.x-e.x)**2+(m.y-e.y)**2<m.radius**2)return 'inside';
    this.markers.push(e);
    return 'edge';
  }
}

/** The disruption radius describes the electric field. Mechanical shock
 * and the white core follow the per-charge yield, independently of reach. */
export function gravityShock(def:ModuleDef,radius:number,charge:number) {
  // Simultaneous charges share a pressure front. Its effective radius
  // grows with the cube root of yield rather than the count of pellets.
  const spread=Math.cbrt(def.pellets??1);
  return def.stun ? charge*1.78*Math.sqrt(spread) : radius*spread;
}

const streamer = new Color(0x8abfff);
const blue = [1.4,2.8,4.7,1, .22,.99,3.6,.83, .03,.14,.66,0];
const tau = Math.PI*2;

/** Electric stores and small dispersed charges. Single iron bombs use the
 * ordinary full-yield HE explosion. The field boundary is always measured
 * at the simulated centre, even on a shoulder high above the road. */
export function gravityImpact(fx:Fx3D,e:Burst,def:ModuleDef,r:number,charge:number,plate:Contact|null,cue?:DropCue) {
  const electric=!!def.stun, cluster=!!def.pellets, marked=cue!=='inside';
  const x=plate?.x??e.x, z=plate?.z??e.y;
  const floor=fx.surface?.height(x,z)??0, y=plate?.y??floor+.1;
  if(!electric && !cluster){
    // Contact, not a height threshold, separates a low roof or depleted
    // shield from soil. Keep the full blast and its gameplay footprint.
    if(plate)fx.warheadHit(x,y,z,plate.nx,plate.nz,charge,'he',true);
    fx.aoeRing(e.x,0,e.y,e.radius);
    if(plate)fx.explosion(x,z,r,'fire',Math.max(0,y-.1),!plate.shield,1,undefined,true,plate);
    else{
      fx.explosion(x,z,r);
      fx.dirtGeyser(x,z,r*.7);
    }
    return;
  }
  const {add,alpha,fire,windX,windZ,spill,lights,heat,lodN}=fx.emitters;
  const h=fx.hdr/(1+.39*heat.at(x,z));
  heat.add(x,z,cluster ? .45 : .9);
  if(marked)fx.aoeRing(e.x,0,e.y,e.radius,electric);
  const phase=Math.random()*tau;
  if(electric) {
    // A hot short stroke, then forked paths reaching out across the true
    // field. An EMP can reach further than a stun bomb with a cooler core.
    const s=Math.min(r,charge*(cluster?2.66:3.72));
    const emp=(def.shieldMult??1)>1;
    add.emit(x,y,z,0,0,0,cluster ? .087 : .13,1.9*s,.34*s,0,0,0,4,blue,h);
    add.emit(x,y,z,0,.33,0,cluster ? .18 : .28,.79*s,2.1*s,0,0,0,0,blue,h*.35);
    if(marked){
      lights.pulse(fx.eye,x,y+.19*s,z,3.9*s,.19,0x609eff,h*.78);
      spill(x,y,z,3.82*s,.31,RAMPS.ionSpill,h*.6);
    }
    // Low discharges earth inside the actual stun zone. Don't bridge
    // empty air from a Titan's shoulder to the street below.
    const grounded=y-floor<.62*e.radius && Math.hypot(x-e.x,z-e.y)<e.radius;
    const n=lodN(cluster ? 1 : emp ? 7 : 5);
    for(let i=0;i<n;i++){
      const a=phase+tau*(i+Math.random()*.32)/n;
      const d=(grounded ? e.radius : s)*(.56+.39*Math.random());
      const ex=(grounded?e.x:x)+Math.cos(a)*d, ez=(grounded?e.y:z)+Math.sin(a)*d;
      const endY=grounded ? .055+(fx.surface?.height(ex,ez)??0) : y+(.5-Math.random())*.57*s;
      fx.lightning(x,y,z,ex,endY,ez,
        streamer,.005+.004*s,.088+.071*s,.085*s);
    }
    const count=lodN(cluster?2:9+5*s);
    for(let i=0;i<count;i++){
      const a=phase+tau*i/count,v=(2+5*Math.random())*s;
      add.emit(x,y,z,Math.sin(a)*v,Math.random()*v*.77,Math.cos(a)*v,.12+.18*Math.random(),
        .067*s,.012,0,1.5,-5,3,blue,h);
    }
    return;
  }

  // Each small charge has one upward vent, hot spall and a wisp of soot.
  // No overlapping full-size fireballs, pressure fronts or dirt geysers.
  const s=Math.min(1.48,Math.sqrt(r*charge/.43));
  add.emit(x,y,z,0,0,0,.088,1.47*s,.36*s,0,0,0,10,RAMPS.ignition,h);
  if(marked){
    lights.pulse(fx.eye,x,y+.27*s,z,3.1*s,.17,0xffab64,h*.81);
    spill(x,y,z,3.38*s,.28,RAMPS.blastSpill,h*.56);
    if(!plate)fx.scorchMark(x,z,.57*s);
  }
  const dx=Math.cos(phase)*s,dz=Math.sin(phase)*s,rise=(3.2+Math.random()*3.5)*s;
  fire.emit(x,y,z,dx,rise,dz,.37+.15*Math.random(),.28*s,1.59*s,phase,3.3,.78,1,RAMPS.fireball,h);
  alpha.emit(x,y,z,.55*dx+windX,rise*.56,.55*dz+windZ,1.58,.17*s,1.89*s,.65,2.1,.74,2,RAMPS.blastSmoke);
  for(let i=0,n=lodN(4);i<n;i++){
    const v=(2.5+Math.random()*4.8)*s,a=phase+tau*i/n;
    add.emit(x,y,z,Math.cos(a)*v,rise*(.65+Math.random()),Math.sin(a)*v,.21+.33*Math.random(),
      .067*s,.014,0,1.4,-15,3,i%2?RAMPS.cinder:RAMPS.spark,h);
  }
}
