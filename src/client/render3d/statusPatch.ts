import { Matrix4, Vector3 } from 'three';
import { MODULE_BY_ID } from '../../shared/parts.ts';
import { DT, type SimUnit, type StatusSpot } from '../../shared/sim/types.ts';
import { nearestPlate, surfaceStop } from './bore-clearance.ts';
import type { Rig } from './units-adapter.ts';

const matrix=new Matrix4(), start=new Vector3(), end=new Vector3(), probe=new Vector3();

/** Pay for the surface search once, then ride the struck plate through
 * suspension travel, leg motion, traverse, banking and recoil. */
export class ArmorSocket {
  private local=new Vector3();
  readonly point=new Vector3();
  mesh=-1;

  private transform(rig:Rig) {
    if(this.mesh>=0) rig.meshMatrix(this.mesh,matrix);
    else matrix.copy(rig.root.matrix);
    return matrix;
  }

  pose(rig:Rig) {
    return this.point.copy(this.local).applyMatrix4(this.transform(rig));
  }

  /** Copy a contact without inheriting a gun's future tracking orders. */
  attach(rig:Rig, site:{mesh:number; point:Vector3}) {
    return this.bind(rig,site.mesh,site.point);
  }

  protected bind(rig:Rig, index:number, at:Vector3) {
    this.mesh=index;
    this.local.copy(at).applyMatrix4(this.transform(rig).invert());
    return this.point.copy(at);
  }

  /** Bias toward exposed plates. A ray through a walker's open stance
   * stops at the nearest leg on this side instead of crossing the gap. */
  protected strike(rig:Rig, from:Vector3, to:Vector3, near:Vector3, hull=false) {
    const i=surfaceStop(rig.tpl.solids,rig,from,to,hull);
    return i>=0 ? this.bind(rig,i,to) : this.near(rig,near,hull ? -1 : undefined);
  }

  near(rig:Rig, at:Vector3, owner?:number) {
    const i=nearestPlate(rig.tpl.solids,rig,at,end,owner);
    return this.bind(rig,i,i>=0 ? end : at);
  }

  impact(rig:Rig, x:number, y:number, z:number, dx:number, dz:number, slope=0) {
    const span=Math.max(rig.L,rig.W);
    probe.set(x,y,z);
    start.set(dx,slope,dz).normalize();
    end.copy(probe).addScaledVector(start,.39*span);
    start.multiplyScalar(-span).add(probe);
    return this.strike(rig,start,end,probe);
  }

  ray(rig:Rig,from:Vector3,aim:Vector3,reach:number) {
    if(reach<=0)return this.bind(rig,-1,aim);
    end.subVectors(aim,from).setLength(reach).add(aim);
    return this.strike(rig,from,end,aim);
  }

  /** A deck leak vents up. A lower joint vents to its own side,
   * below the shoulder or fender. The bearing is a separate owner. */
  seam(rig:Rig, p:{x:number;y:number;z:number;mount:number;engine?:boolean}) {
    if(p.mount>=0 && rig.turretWorld(p.mount,probe)){
      probe.y+=.17;
      return this.near(rig,probe,rig.tpl.mountTurret[p.mount]);
    }
    probe.set(p.x,p.y,p.z).applyQuaternion(rig.root.quaternion).add(rig.root.position);
    if(p.engine){
      start.copy(probe); start.y+=rig.height;
      // A walking power pack can be narrower than the shoulders. Look
      // down and inward from above the stern to find its exposed roof.
      end.copy(probe).lerp(rig.root.position,.48);
      end.y=rig.root.position.y+.58*rig.height;
      probe.y=rig.root.position.y+.9*rig.height;
    } else {
      start.set(0,.09,Math.sign(p.z)*rig.W).applyQuaternion(rig.root.quaternion).add(probe);
      end.copy(probe).lerp(rig.root.position,.14);
    }
    return this.strike(rig,start,end,probe,true);
  }
}

/** Each independently expiring status has its own stable attachment.
 * Ignore the scatter of successive rounds from the same direction. */
export class StatusPatch extends ArmorSocket {
  private origin?:StatusSpot;
  private last=-1;
  private source?:StatusSpot;
  private feed?:number;
  emission=1;

  /** Give a real optical path precedence over the simulation bearing.
   * One emitter feeds the residual charge per volley. Other simultaneous
   * rays retain their individual endpoints and their own impact effects. */
  link(rig:Rig,spot:StatusSpot,socket:ArmorSocket,feed?:number) {
    if(this.source===spot || this.last>spot.tick)return false;
    // One slow ray refreshes every .2 s. A second projector firing
    // between refreshes must not make the frost hop between limbs.
    if(feed!==undefined && this.feed!==undefined && feed!==this.feed &&
       this.source && (spot.tick-this.source.tick)*DT<.35)return false;
    this.feed=feed;
    this.origin=this.source=spot;
    this.last=spot.tick;
    this.bind(rig,socket.mesh,socket.point);
    return true;
  }

  contact(rig:Rig, spot:StatusSpot, height:number, detail:boolean, jammed?:SimUnit) {
    const prev=this.origin;
    if(prev && spot.tick>=this.last && prev.top===spot.top) {
      if(prev.x*spot.x+prev.y*spot.y>.82) this.last=spot.tick;
      if((spot.tick-this.last)*DT<.35) return this.pose(rig);
    }
    this.origin=detail ? spot : undefined;
    this.source=undefined;
    this.feed=undefined;
    this.last=spot.tick;
    const span=Math.max(rig.L,rig.W);
    start.set(spot.x,0,spot.y).applyQuaternion(rig.root.quaternion);
    end.copy(rig.root.position); end.y+=height;
    probe.copy(end).addScaledVector(start,.37*span);
    if(jammed){
      // Select a real receiver facing the damaged side. Mount numbers
      // include empty bays and utilities, mesh owners count guns only.
      let at=-1, best=Infinity;
      for(let i=0;i<jammed.mounts.length;i++){
        const gun=rig.turrets[i], id=jammed.mounts[i].moduleId;
        if(!gun || rig.tpl.mountTurret[i]<0 || !id || MODULE_BY_ID.get(id)?.kind!=='weapon')continue;
        const d=this.point.setFromMatrixPosition(gun.pitch.matrixWorld).distanceToSquared(probe);
        if(d<best){best=d; at=i;}
      }
      if(at>=0){
        probe.setFromMatrixPosition(rig.turrets[at]!.pitch.matrixWorld);
        if(rig.muzzleWorld(at,end)) probe.lerp(end,.18);
        probe.y+=Math.min(.46,.085*span);
        if(!detail)return this.point.copy(probe);
        return this.near(rig,probe,rig.tpl.mountTurret[at]);
      }
    }
    if(spot.top){
      end.lerp(probe,.5);
      start.copy(end); start.y=rig.root.position.y+1.3*rig.height;
      probe.copy(start).lerp(end,.45);
    } else start.multiplyScalar(span*1.5).add(end);
    return detail ? this.strike(rig,start,end,probe) : this.point.copy(probe);
  }
}
