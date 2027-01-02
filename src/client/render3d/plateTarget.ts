import { Matrix4, Vector3 } from 'three';
import type { Rig } from './units-adapter.ts';
import { ArmorSocket } from './statusPatch.ts';
import { grazingPlate, nearestPlate, surfaceStop } from './bore-clearance.ts';

const closest=new Vector3(), ray=new Vector3(), stop=new Vector3(), inverse=new Matrix4();
const up=new Vector3();
const hipOffsets=[.125,-.125,.1875,-.1875,.25,-.25,1/3,-1/3];

// The mount stops are relative to the deck, not the world horizon.
// Measure the pitch of the deck in this particular firing direction.
// Across the slope the correction is zero. At full grade it is about
// four degrees, enough to lose sight of a peer over a short rise.
function deckPitch(shooter:Rig|undefined,x:number,z:number,d:number){
  if(!shooter || shooter.flying || !d || !(shooter.root.rotation.x || shooter.root.rotation.z))return 0;
  up.set(0,1,0).applyQuaternion(shooter.root.quaternion);
  return Math.atan2(-up.x*x-up.z*z,up.y*d);
}

// Simulation firing lanes are relative to the receiver's footing.
function worldCeiling(rig:Rig, ceiling?:number) {
  if (ceiling===undefined || !rig.surface) return ceiling;
  return ceiling+rig.surface.height(rig.root.position.x,rig.root.position.z);
}

/** Peers can see the fighting compartment over the running gear. Aim
 * through its thick section, a little higher at a shoulder-level bearing.
 * Stop at the first real plate, even if a moving arm covers the chest.
 * Keep to a reachable band on either side of an open cradle before
 * falling back to an exposed near face. */
function centerPlate(rig:Rig, shooter:Rig, from:Vector3, ceiling:number|undefined,
                     gun:Rig['turrets'][number]|undefined, heading:number, reach:number) {
  if (rig.flying || shooter.flying || shooter.height < .69*rig.height) return;
  const base=rig.root.position.y, h=rig.height;
  const high=(from.y-base)/h;
  const walker=rig.tpl.walks;
  const fraction=(walker ? .70 : .52) + .22*Math.min(.42,Math.max(-.38,high-.66));
  let flank=0, overCab=false;
  let low:ArmorSocket|undefined;
  for(let pass=0;pass<(flank ? hipOffsets.length+1 : 3);pass++){
    // On the Siege Platform the nominal centre can be the air gap
    // between the trunnion and the underside of the gun casing.
    let y=fraction;
    if(pass && !flank){
      if(overCab)y=pass===1 ? .90 : .98;
      else if(pass===1 || low)y=Math.min(.87,fraction+.125*pass);
      else y=fraction-.107;
    }
    closest.set(0,y*h,0).applyQuaternion(rig.root.quaternion).add(rig.root.position);
    if(flank){
      // At full elevation the line may cross a shin or pass through
      // the arch. Work outwards across the hip housings, stopping at
      // the first clear sight. Limit the change in bearing to 15°.
      if(pass>2 && flank*Math.abs(hipOffsets[pass-3])>=.268)break;
      const side=Math.max(-.268,Math.min(.268,flank*hipOffsets[pass-1]));
      const x=closest.x-from.x, z=closest.z-from.z;
      closest.x-=z*side;
      closest.z+=x*side;
    }
    if (ceiling!==undefined) {
      if(pass===1 && !flank && closest.y>ceiling)continue;
      closest.y=Math.min(closest.y,ceiling);
    }
    if (closest.y<base+(walker ? .49 : .33)*h) return low;
    ray.subVectors(closest,from);
    if (gun?.elevation || gun?.depression) {
      const c=Math.cos(Math.atan2(ray.z,ray.x)+heading), d=Math.hypot(ray.x,ray.z);
      const pitch=Math.atan2(ray.y,d);
      const level=deckPitch(shooter,ray.x,ray.z,d);
      const top=gun.elevation ? level+gun.elevation(c)-.018 : Infinity;
      const bottom=gun.depression ? level+.018-gun.depression(c,gun.clearancePitch?.rotation.z) : -Infinity;
      if (pitch>top || pitch<bottom) {
        // The low belly mount on a Weaver may reach the lower chest
        // but not its centre. Follow the same bearing up to the stop
        // before settling for a foot. Keep a little servo headroom.
        if(!d || bottom>top)continue;
        const room=Math.min(.003,(top-bottom)*.5);
        ray.y=d*Math.tan(pitch>top ? top-room : bottom+room);
        closest.y=from.y+ray.y;
        if(closest.y<base+.29*h || closest.y>(ceiling??Infinity))continue;
        if(!pass && pitch>top)flank=Math.min(rig.L,rig.W)/d;
        // At the depression stop the first ray can pass through the
        // open space between a short cab and its remote weapon station.
        if(!pass && pitch<bottom)overCab=true;
      }
    }
    // A sight through a ring can still reach its back plate.
    stop.copy(closest).addScaledVector(ray.normalize(),.48*Math.min(rig.L,rig.W));
    const hit=surfaceStop(rig.tpl.solids,rig,from,stop,false);
    if(hit<0)continue;
    if ((ceiling!==undefined && stop.y>ceiling) || (reach && stop.distanceToSquared(from)>reach*reach)) continue;
    if(rig.surface && rig.surface.sightFloor(from,stop)>stop.y)continue;
    if(low && stop.y<=low.point.y)continue;
    const site=low??new ArmorSocket();
    site.attach(rig,{mesh:hit,point:stop});
    // A sloped nose can cut across a low cannon even before the
    // elevation motor runs out of travel. Look above the track first.
    if(stop.y>=base+(walker ? .49 : .33)*h)return site;
    low=site;
  }
  return low;
}

/** A bullet keeps its heading when a knee lifts or a turret swings.
 * Check the remaining lane against the impact pose. Keep the original
 * contact at glancing angles if the precise ray now misses the moving
 * surface that the simulator counted as hit. */
export function arrivingPlate(rig:Rig, lock:ArmorSocket,
  flight:{px:number;lastH:number;py:number;dx:number;dy:number;dz:number}) {
  const point=lock.pose(rig);
  closest.set(flight.px,flight.lastH,flight.py);
  ray.set(flight.dx,flight.dy,flight.dz);
  stop.subVectors(point,closest);
  const along=stop.dot(ray);
  // Most guns are nearly stationary. Avoid retracing an exact lock.
  if(stop.lengthSq()-along*along<.0036)return lock;
  stop.copy(closest).addScaledVector(ray,Math.max(.15,along)+.36*Math.max(rig.L,rig.W));
  let mesh=surfaceStop(rig.tpl.solids,rig,closest,stop,false);
  if(mesh<0)mesh=grazingPlate(rig.tpl.solids,rig,closest,stop,.12,stop);
  if(mesh<0)return lock;
  const site=new ArmorSocket();
  site.attach(rig,{mesh,point:stop});
  return site;
}

/** Aim from each individual bearing. When the fighting compartment is
 * out of reach, search nearby armor and running gear. A protruding gun
 * should only catch a round if it crosses the chosen line. */
export function exposedPlate(rig:Rig, from:Vector3,ceiling?:number,gun?:Rig['turrets'][number],heading=0,shooter?:Rig,reach=0) {
  const top=worldCeiling(rig,ceiling);
  const center=shooter && centerPlate(rig,shooter,from,top,gun,heading,reach);
  return center??nearFace(rig,from,top,gun,heading,shooter);
}

function nearFace(rig:Rig,from:Vector3,ceiling:number|undefined,gun:Rig['turrets'][number]|undefined,heading:number,shooter?:Rig) {
  const parts=rig.tpl.solids;
  let body=nearestPlate(parts,rig,from,closest,-1,ceiling);
  // A gunship abreast of a shoulder may only be able to reach the hip.
  // A high turret approaching a low skirt has the opposite problem.
  // Slice at the stop for this bearing, then refine if a new face is
  // nearer in plan. The final check still uses the actual posed gun.
  if(rig.surface || gun?.elevation || gun?.depression){
    let lo=-Infinity, hi=ceiling??Infinity;
    for(let i=0;body>=0 && i<2;i++){
      const x=closest.x-from.x,z=closest.z-from.z,d=Math.hypot(x,z);
      const c=Math.cos(Math.atan2(z,x)+heading);
      const pitch=Math.atan2(closest.y-from.y,d);
      const level=deckPitch(shooter,x,z,d);
      const top=gun?.elevation ? level+gun.elevation(c)-.018 : Infinity;
      const bottom=gun?.depression ? level+.018-gun.depression(c,gun.clearancePitch?.rotation.z) : -Infinity;
      const rise=rig.surface?.sightFloor(from,closest) ?? -Infinity;
      if(pitch>top)hi=Math.min(hi,from.y+d*Math.tan(top-.01));
      else if(pitch<bottom || rise>closest.y+.0001)
        lo=Math.max(lo,rise+.024,pitch<bottom ? from.y+d*Math.tan(bottom+.01) : -Infinity);
      else break;
      body=nearestPlate(parts,rig,from,closest,-1,hi,lo);
    }
  }
  if(body<0)return;
  const socket=new ArmorSocket();
  stop.copy(closest).addScaledVector(ray.subVectors(closest,from).normalize(),.035);
  const hit=surfaceStop(parts,rig,from,stop,false);
  socket.attach(rig,hit>=0 ? {mesh:hit,point:stop} : {mesh:body,point:closest});
  return socket;
}

/** One lock per bearing. Retain the same point on a walking limb between
 * surveys. A projectile already in the air keeps its own release solution
 * when the gun crosses to another plate or a different target. */
export class PlateTarget {
  target=-1;
  socket?:ArmorSocket;
  private next=-1;
  private side=new Vector3();
  private last=-1;
  private heading=0;
  private bearing=0;
  private ceiling?:number;
  private centered=false;

  track(id:number,rig:Rig,from:Vector3,tick:number,ceiling?:number,reach=0,feed=0,
        gun?:Rig['turrets'][number],heading=0,shooter?:Rig,preaim=false) {
    const same=this.target===id && tick>=this.last && (ceiling===this.ceiling || feed>0);
    const old=same ? this.socket : undefined;
    old?.pose(rig);
    const root=rig.root;
    const offset=ray.subVectors(from,root.position);
    const top=worldCeiling(rig,ceiling);
    // Check a pre-laid sight on acquisition, even on the same tick.
    const reachable=old && (top===undefined || old.point.y<=top) &&
      (!this.centered || !reach || preaim || old.point.distanceToSquared(from)<=reach*reach);
    if(reachable && (this.last===tick || (tick<this.next &&
      this.side.distanceToSquared(offset)<.64 && Math.cos(root.rotation.y-this.heading)>.997)))return old;

    this.target=id;
    this.ceiling=ceiling;
    this.side.copy(offset);
    this.heading=root.rotation.y;
    this.last=tick;
    this.next=tick+6;
    const bearing=reach ? Math.atan2(offset.z,offset.x)+this.heading : 0;
    const center=shooter && centerPlate(rig,shooter,from,top,gun,heading,preaim?0:reach);
    const fresh=center??nearFace(rig,from,top,gun,heading,shooter);
    // A knee acquired out of range will always be nearer than the chest.
    // Let the gun climb once the torso comes into reach, except while a
    // live stream is feeding the original plate.
    if(fresh && reachable && (!center || this.centered || feed)){
      // Trading knees costs a whole traverse. Let a walker transfer
      // its weight under a direct burst without dragging the muzzle
      // across the gap for a fraction of a cell of range advantage.
      const d=old.point.distanceTo(from), best=fresh.point.distanceTo(from);
      const hold=reach && d<=reach;
      const span=hold ? Math.max(feed,Math.min(1.2,.28*old.point.distanceTo(fresh.point))) : 0;
      // Preserve normal pre-aim hysteresis while closing. A reachable
      // alternative wins immediately on a flank or at the range limit.
      // Keep a continuous stream on a turning shin through a half step.
      // The spray can already be airborne before the first fuel lands.
      const moved=reach && (Math.cos(bearing-this.bearing)<(gun?.shot==='flame' ? .98 : .995) || (!hold && best<=reach));
      // Stay on this panel through small suspension movements, unless
      // another part has crossed the line of sight.
      if(!moved && d<best+Math.max(.24,span) &&
         (!rig.surface || rig.surface.sightFloor(from,old.point,.005)<=old.point.y)){
        stop.copy(old.point);
        const mesh=surfaceStop(rig.tpl.solids,rig,from,stop,false);
        if(mesh<0 || stop.distanceToSquared(old.point)<.01)return old;
      }
    }
    this.centered=!!center;
    this.bearing=bearing;
    return this.socket=fresh;
  }
}

/** A shoulder, low skirt or rear deck can mask the very nearest point.
 * Keep the lane already cleared by the simulation in that case. The final
 * traverse and barrel obstruction checks still run on the actual pose. */
export function withinStops(shooter:Rig, mount:number, pin:Vector3, target:Vector3, center?:Vector3) {
  const gun=shooter.turrets[mount];
  if(!gun || gun.fixed || gun.coupled)return false;
  if(gun.host!==undefined && gun.shoulderArc && shooter.tpl.design.chassis==='titan'){
    // The wrist travels with the waist. Its yaw axis is offset from the
    // trunnion and rolls with the suspension. Leave room for one motor
    // step and reject plates that would demand a sudden turn on release.
    ray.copy(target).applyMatrix4(inverse.copy(gun.yaw.matrixWorld).invert());
    const angle=Math.atan2(ray.z,ray.x);
    if(Math.abs(gun.yaw.rotation.y-angle)>gun.shoulderArc-.025)return false;
    if(center){
      stop.copy(center).applyMatrix4(inverse);
      const delta=Math.atan2(ray.z*stop.x-ray.x*stop.z,ray.x*stop.x+ray.z*stop.z);
      if(Math.abs(delta)>.09)return false;
    }
  }
  const dx=target.x-pin.x, dz=target.z-pin.z;
  const heading=Math.atan2(dz,dx)+shooter.root.rotation.y;
  const yaw=Math.atan2(Math.sin(heading),Math.cos(heading));
  if(gun.sweep && (yaw<gun.sweep[0]+.015 || yaw>gun.sweep[1]-.015))return false;
  const d=Math.hypot(dx,dz);
  const pitch=Math.atan2(target.y-pin.y,d)-deckPitch(shooter,dx,dz,d), c=Math.cos(yaw);
  if(gun.depression && pitch<.018-gun.depression(c,gun.clearancePitch?.rotation.z))return false;
  if(gun.elevation && pitch>gun.elevation(c)-.018)return false;
  const muzzle=gun.muzzles[0];
  if(muzzle && muzzle.parent!==gun.yaw){
    const length=ray.setFromMatrixPosition(muzzle.matrixWorld).distanceTo(pin);
    if(target.distanceTo(pin)<length+.09)return false;
  }
  return true;
}
