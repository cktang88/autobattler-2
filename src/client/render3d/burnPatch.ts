import { Matrix4, Vector3, type Object3D } from 'three';
import { MODULE_BY_ID } from '../../shared/parts.ts';
import { DT, type BurnSpot } from '../../shared/sim/types.ts';
import { nearestPlate, surfaceStop, type Pose, type Solids } from './bore-clearance.ts';

const matrix = new Matrix4(), from = new Vector3(), to = new Vector3(), contact = new Vector3();
export type Strike = { x:number; y:number; z:number; nx:number; nz:number; slope?:number; fuelKey?:number };
type BurnRig = Pose & { root:Object3D; L:number; W:number; tpl:{solids:Solids} };

/** One pool of fuel on the armor. Keep the anchor in mesh space.
 * The parent can be a shin, turning
 * turret or suspension arm whose pose moves independently of the hull. */
export class BurnPatch {
  private origin?: BurnSpot;
  private fedAt = -1;
  private local = new Vector3();
  readonly point = new Vector3();
  mesh = -1;
  fuelKey?: number;
  radius = 0;
  emission = 1;

  pose(rig:BurnRig, spot:BurnSpot, height:number, hit?:Strike, anchor?:{mesh:number; point:Vector3}) {
    const last=this.origin;
    const key=spot.src!==undefined && spot.mount!==undefined ? spot.src*16+spot.mount : hit?.fuelKey;
    // Suppress isolated outliers even late in a burst. Time the sweep
    // from the last packet that fed this patch, not its initial ignition.
    if(last && Math.hypot(spot.x-last.x,spot.y-last.y) <= Math.max(.65,.19*Math.min(rig.L,rig.W))){
      this.fedAt=spot.tick;
      if(key!==undefined)this.fuelKey=key;
    }
    if(!last || spot.moduleId!==last.moduleId || spot.ground!==last.ground ||
       spot.tick<last.tick || (spot.tick-this.fedAt)*DT>=.45){
      this.origin=spot;
      this.fedAt=spot.tick;
      this.fuelKey=key;
      const def=MODULE_BY_ID.get(spot.moduleId);
      const dps=(spot.ground ? def?.fireField : def?.burn)?.dps ?? 12;
      this.radius=Math.min(.38, .07+.006*dps, .19*Math.min(rig.L,rig.W));
      const root=rig.root, reach=Math.max(rig.L,rig.W);
      const c=Math.cos(root.rotation.y), s=Math.sin(root.rotation.y);
      // A field licks the feet or tracks. A direct strike uses the drawn
      // flight, with the simulated contact as a fallback on replay seek.
      if(hit && !spot.ground)contact.set(hit.x,hit.y,hit.z);
      else contact.set(c*spot.x+s*spot.y,spot.ground ? .12 : spot.aimHeight ?? height,c*spot.y-s*spot.x).add(root.position);
      this.mesh=-1;
      if(!spot.ground && anchor && anchor.mesh>=0){
        this.mesh=anchor.mesh;
        to.copy(anchor.point);
      }else if(!spot.ground){
        const dir=from.subVectors(root.position,contact);
        dir.y=0;
        if(hit)dir.set(hit.nx,hit.slope ?? 0,hit.nz);
        dir.normalize();
        // Fuel splashes at the entry face of the footprint. A ray that
        // narrowly misses a knee must not jump across to a distant hip.
        to.copy(contact).addScaledVector(dir,.32+this.radius);
        from.multiplyScalar(-reach).add(contact);
        this.mesh=surfaceStop(rig.tpl.solids,rig,from,to,false);
      }
      if(this.mesh<0){
        // Bias towards the face exposed to the spray at a glancing hit.
        if(hit && !spot.ground)contact.lerp(from,Math.min(.12,.45/reach));
        this.mesh=nearestPlate(rig.tpl.solids,rig,contact,to);
      }
      if(this.mesh>=0)rig.meshMatrix(this.mesh,matrix);
      else { matrix.copy(root.matrix); to.copy(contact); }
      this.local.copy(to).applyMatrix4(matrix.invert());
    }
    return this.follow(rig);
  }

  follow(rig:BurnRig) {
    if(this.mesh>=0)rig.meshMatrix(this.mesh,matrix);
    else matrix.copy(rig.root.matrix);
    return this.point.copy(this.local).applyMatrix4(matrix);
  }
}
