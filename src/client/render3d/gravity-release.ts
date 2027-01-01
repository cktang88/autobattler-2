import { MathUtils, Vector3 } from 'three';
import type { Rig } from './units-adapter.ts';
import { surfaceStop } from './bore-clearance.ts';
import { shieldEntry } from './shields.ts';
import { ArmorSocket } from './statusPatch.ts';
import { bombDrift, descent, DISPENSER_SPLIT as SPLIT, type BombFlight } from '../../shared/sim/artillery.ts';

const sky = new Vector3(), road = new Vector3();

/** Test the actual column of a single bomb. A walker may have a firing
 * arm over one charge, a shoulder over another, and open air between
 * them. A miss stays on the ground at the simulated splash centre. */
export function dropSurface(rig:Rig,x:number,z:number,shielded:boolean) {
  const c=rig.root.position;
  sky.set(x,c.y+rig.height*1.6+2,z);
  if(shielded){
    const distance=shieldEntry(rig,x-c.x,sky.y-c.y,z-c.z,0,-1,0);
    if(Number.isFinite(distance))return {height:sky.y-distance,mesh:-1};
  }
  road.set(x,rig.surface?.height(x,z)??0,z);
  const mesh=surfaceStop(rig.tpl.solids,rig,sky,road,false);
  return mesh<0 ? null : {height:road.y,mesh};
}

export function dropSocket(rig:Rig,mesh:number,x:number,y:number,z:number){
  if(mesh<0)return;
  const socket=new ArmorSocket();
  socket.attach(rig,{mesh,point:road.set(x,y,z)});
  return socket;
}

/** The simulation orders a carpet laterally and assigns consecutive IDs
 * to the submunitions in each shot. Divide them among the actual slippers. */
export function dispenserCell(index: number, pellets: number, tubes: number) {
  const count = Math.max(1, Math.min(tubes, pellets));
  const tube = Math.floor(index * count / pellets);
  const start = Math.ceil(tube * pellets / count);
  return { tube, index: index-start, size: Math.ceil((tube+1)*pellets/count)-start };
}

/** One trajectory per simulated projectile. Before the casing splits,
 * only the first member of each group draws its common container. */
export class GravityRelease {
  readonly axis: Vector3;
  readonly origin: Vector3;
  readonly length: number;
  readonly diameter: number;
  readonly mount: number;
  readonly tube: number;
  readonly cluster: boolean;
  readonly leader: boolean;
  private readonly carrier = new Vector3();
  private readonly flight?:BombFlight;
  private readonly center = new Vector3();
  private readonly slot: number;
  private readonly direction = new Vector3();
  separated = false;
  opening = false;
  /** Shield charge after the simulation tick can already be zero.
   * Remember exactly which falling charge was absorbed by the field. */
  intercepted?: number[];
  private roof?:number;
  private correction=0;
  private resampledAt=-1;

  needsSurface(q:number){
    // The contents of an unopened dispenser have one shared path.
    return (!this.cluster || q>=SPLIT) && (this.roof===undefined || (q>=.57 && this.resampledAt<0));
  }

  surface(q:number,height:number){
    // If the recipient has moved during the fall, converge on the new
    // plate continuously instead of teleporting between heights.
    if(this.roof!==undefined){
      this.correction=this.roof-height;
      this.resampledAt=q;
    }
    this.roof=height;
  }

  constructor(rig: Rig | undefined, mount: number, cell: ReturnType<typeof dispenserCell>,
              origin: Vector3, axis: Vector3, diameter: number,flight?:BombFlight) {
    this.mount = mount;
    this.tube = cell.tube;
    this.cluster = cell.size > 1;
    this.leader = cell.index === 0;
    this.origin = origin.clone();
    this.axis = axis.clone();
    this.flight=flight;
    if(flight){
      this.carrier.set(flight.vx*flight.time,0,flight.vy*flight.time);
      this.axis.set(Math.cos(flight.heading),0,Math.sin(flight.heading));
    }
    const store = rig?.turrets?.[mount]?.store;
    this.length = store ? store.length * rig!.root.scale.x : diameter * 3;
    this.diameter = store ? store.diameter * rig!.root.scale.x : diameter;
    this.slot = ((cell.index+.5)/cell.size-.5)*this.length*.78;
  }

  /** Restore the underwing station at release, retaining only the
   * translation inherited during the fall. An open dispenser stays open. */
  resume(rig: Rig | undefined, sx: number, sz: number, q: number) {
    this.separated = this.cluster && q >= SPLIT;
    if (this.flight || !rig || q <= 0) return;
    const at = rig.root.position;
    this.carrier.set(at.x - sx, 0, at.z - sz);
    this.origin.sub(this.carrier);
    this.carrier.divideScalar(q);
  }

  advance(q: number, tx: number, tz: number) {
    const {x,y,z} = this.origin;
    const free=bombDrift(q,this.cluster);
    // The intact container leaves the shoe on a common path. Once
    // clear, gravity steepens each descent to its own roof or the road.
    const roof=(this.roof??0)+(this.correction && q<1 ?
      this.correction*(1-MathUtils.smoothstep(q,this.resampledAt,1)) : 0);
    const toe=Math.max(.066,this.length*(this.cluster ? .061 : .48));
    const target=Math.min(y-.07,roof+toe);
    const t=this.cluster ? Math.max(0,q-SPLIT)/(1-SPLIT) : q;
    const f=this.flight;
    // Use the same gravity and initial momentum as collision samples.
    // Correct only the final deck height. Before separation all contents
    // share the intact store's path, even above different moving limbs.
    const h=f ? y-descent(q*f.time)+(target-y+descent(f.time))*t*t
      : MathUtils.lerp(y-(this.cluster ? Math.min(.68,this.length*.56+.1)*Math.min(1,q/SPLIT) : 0),target,t*(.32+.68*t));
    this.center.set(x + (tx-x)*free,h,z+(tz-z)*free)
      .addScaledVector(this.carrier,q-free);
    if (this.cluster) {
      this.opening = !this.separated && q >= SPLIT;
      this.separated = q >= SPLIT;
      // The first independent points lie along the length of the case.
      // All offsets decay to zero at their own simulated impact points.
      const spread = this.separated ? MathUtils.smoothstep(q,SPLIT,.37)*(1-MathUtils.smoothstep(q,.39,.94)) : 0;
      this.center.addScaledVector(this.axis,spread*this.slot);
    }
    return this.center;
  }

  orient(q: number, dx: number, dy: number, dz: number) {
    return this.direction.set(dx,dy,dz).lerp(this.axis,1-MathUtils.smoothstep(q,.2,.62)).normalize();
  }
}
