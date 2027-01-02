// Query only at discharge or while an active beam tracks. The same local-space
// triangle groups are reused by every instance, including articulated meshes.
import * as T from 'three';
import type { Unit3D } from '../proto3d/units3d.ts';
import type { Turret } from '../proto3d/weapons3d.ts';

// Six neighboring groups usually belong to the same plate or linkage.
// Build this second level in the original pass, without reordering faces.
const groupSize = 96, blockSize = 6;
const groups = new WeakMap<T.BufferGeometry,{boxes:T.Box3[]; blocks:T.Box3[]}>();
const inverse = new T.Matrix4(), ray = new T.Ray(), end = new T.Vector3();
const corner = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();

// A ray also sees armor well past the wrist, target or nearest hit.
// Cull groups beyond the current finite segment before reading triangles.
// From inside a box Three returns its exit, which can be past the end
// of a segment that still crosses triangles inside the box.
const entry = new T.Vector3();
function reaches(box:T.Box3, distance2:number) {
  if (!ray.intersectBox(box,entry)) return false;
  // Keep tangent and nearly coincident faces for the exact test below.
  if (entry.distanceToSquared(ray.origin) > distance2 + (1+distance2)*1e-8)
    return box.containsPoint(ray.origin);
  return true;
}

function triangleGroups(geo:T.BufferGeometry) {
  let cache = groups.get(geo);
  if (!cache) {
    const pos = geo.getAttribute('position'), indices = geo.index?.array;
    const count = indices?.length ?? pos.count;
    const boxes:T.Box3[] = [], blocks:T.Box3[] = [];
    for (let i=0;i<count;i+=groupSize) {
      const box = new T.Box3();
      for (let j=i;j<Math.min(count,i+groupSize);j++)
        box.expandByPoint(corner.fromBufferAttribute(pos,indices ? indices[j] : j));
      if (boxes.length%blockSize===0) blocks.push(new T.Box3());
      blocks[blocks.length-1].union(box);
      boxes.push(box);
    }
    cache = {boxes,blocks};
    groups.set(geo,cache);
  }
  return cache;
}

function intersects(geo:T.BufferGeometry, world:T.Matrix4, from:T.Vector3, to:T.Vector3, nearest?:T.Vector3) {
  if (!geo.boundingBox) geo.computeBoundingBox();
  if (!geo.boundingBox || geo.boundingBox.isEmpty()) return false;
  inverse.copy(world).invert();
  ray.origin.copy(from).applyMatrix4(inverse);
  end.copy(to).applyMatrix4(inverse);
  ray.direction.subVectors(end,ray.origin);
  let distance2 = ray.direction.lengthSq(), hit=false;
  if (distance2 < 1e-12) return false;
  ray.direction.normalize();
  if (!reaches(geo.boundingBox,distance2)) return false;
  const pos = geo.getAttribute('position'), indices = geo.index?.array;
  const count = indices?.length ?? pos.count;
  const {boxes,blocks} = triangleGroups(geo);
  for (let i=0;i<boxes.length;i++) {
    if (i%blockSize===0 && !reaches(blocks[i/blockSize],distance2)) {
      i+=blockSize-1;
      continue;
    }
    if (!reaches(boxes[i],distance2)) continue;
    const stop = Math.min(count,(i+1)*groupSize);
    for (let j=i*groupSize;j+2<stop;j+=3) {
      a.fromBufferAttribute(pos,indices ? indices[j] : j);
      b.fromBufferAttribute(pos,indices ? indices[j+1] : j+1);
      c.fromBufferAttribute(pos,indices ? indices[j+2] : j+2);
      if (!ray.intersectTriangle(a,b,c,false,corner)) continue;
      const d=corner.distanceToSquared(ray.origin);
      if(d>=distance2)continue;
      if(!nearest)return true;
      distance2=d;
      nearest.copy(corner);
      hit=true;
    }
  }
  if(hit) nearest!.applyMatrix4(world);
  return hit;
}

export interface Solids {
  meshes:T.Mesh[];
  owner:number[];
}

/** Nearest bearing ancestor wins. A pod on another turret is a separate
 * obstacle, and torso armor carried by a yaw group is still the hull. */
export function solidsFor(unit:Unit3D, meshes:T.Mesh[]):Solids {
  const bearings = new Map<T.Object3D,number>(unit.turrets.map((t,i)=>[t.yaw,i]));
  const owner = meshes.map(m=>{
    if (m.name==='hull') return -1;
    for (let p=m.parent;p;p=p.parent) {
      const index=bearings.get(p);
      if (index!==undefined) return index;
    }
    return -1;
  });
  return {meshes,owner};
}

export interface Pose {
  meshMatrix(index:number, out:T.Matrix4):void;
}
const world = new T.Matrix4();
const nearest = new T.Vector3();
/** The same local boxes serve close combat. Shorten the open segment
 * with each hit so the first solid presented by the victim always wins,
 * even when its moving fender and hull use different local scales. */
export function surfaceStop(parts:Solids,pose:Pose,from:T.Vector3,to:T.Vector3,hullOnly:boolean) {
  let hit=-1;
  for(let i=0;i<parts.meshes.length;i++){
    const mesh=parts.meshes[i];
    if((hullOnly && parts.owner[i]!==-1) || (mesh.material as T.Material).transparent || !mesh.geometry.attributes.position)continue;
    pose.meshMatrix(i,world);
    if(!intersects(mesh.geometry,world,from,to,nearest))continue;
    to.copy(nearest);
    hit=i;
  }
  return hit;
}

export function toolStop(parts:Solids,pose:Pose,from:T.Vector3,to:T.Vector3) {
  return surfaceStop(parts,pose,from,to,true)>=0;
}

// A near-miss of a moving panel can still be a hit on the simulation's
// collision hull. Look for a grazing edge along the final flight segment
// before falling back to the original point shared by a whole discharge.
const grazeRay=new T.Ray(), padded=new T.Box3(), pad=new T.Vector3();
const alongRay=new T.Vector3(), onEdge=new T.Vector3();
export function grazingPlate(parts:Solids,pose:Pose,from:T.Vector3,to:T.Vector3,radius:number,out:T.Vector3) {
  const length2=from.distanceToSquared(to);
  if(length2<1e-12 || radius<=0)return -1;
  grazeRay.origin.copy(from);
  grazeRay.direction.subVectors(to,from).normalize();
  let best=radius*radius,hit=-1;
  function edge(i:number,x:T.Vector3,y:T.Vector3) {
    const d=grazeRay.distanceSqToSegment(x,y,alongRay,onEdge);
    if(d<best && alongRay.distanceToSquared(from)<=length2){
      best=d; hit=i; nearest.copy(onEdge);
    }
  }
  for(let i=0;i<parts.meshes.length;i++){
    const mesh=parts.meshes[i],geo=mesh.geometry;
    if((mesh.material as T.Material).transparent || !geo.attributes.position)continue;
    if(!geo.boundingBox)geo.computeBoundingBox();
    pose.meshMatrix(i,world);
    inverse.copy(world).invert();
    ray.origin.copy(from).applyMatrix4(inverse);
    ray.direction.copy(to).applyMatrix4(inverse).sub(ray.origin);
    const distance2=ray.direction.lengthSq();
    if(distance2<1e-12)continue;
    ray.direction.normalize();
    // Transform a world-space clearance into per-axis local bounds.
    const e=inverse.elements;
    pad.set(Math.hypot(e[0],e[4],e[8]),Math.hypot(e[1],e[5],e[9]),Math.hypot(e[2],e[6],e[10])).multiplyScalar(Math.sqrt(best));
    if(!reaches(padded.copy(geo.boundingBox!).expandByVector(pad),distance2))continue;
    const pos=geo.getAttribute('position'), ix=geo.index?.array,{boxes,blocks}=triangleGroups(geo);
    for(let k=0;k<boxes.length;k++){
      if(k%blockSize===0 && !reaches(padded.copy(blocks[k/blockSize]).expandByVector(pad),distance2)){
        k+=blockSize-1;
        continue;
      }
      if(!reaches(padded.copy(boxes[k]).expandByVector(pad),distance2))continue;
      const last=Math.min(ix?.length??pos.count,(k+1)*groupSize);
      for(let j=k*groupSize;j+2<last;j+=3){
        a.fromBufferAttribute(pos,ix?ix[j]:j).applyMatrix4(world);
        b.fromBufferAttribute(pos,ix?ix[j+1]:j+1).applyMatrix4(world);
        c.fromBufferAttribute(pos,ix?ix[j+2]:j+2).applyMatrix4(world);
        edge(i,a,b);edge(i,b,c);edge(i,c,a);
      }
    }
  }
  if(hit>=0)out.copy(nearest);
  return hit;
}

const tri = new T.Triangle(a,b,c), slice = new T.Line3();

// A long sloping glacis can span a gun stop. If the unconstrained
// projection lies outside the band, its nearest reachable point must
// lie on the segment where the triangle crosses that height.
function clipAt(p:T.Vector3,y:number) {
  if(y<Math.min(a.y,b.y,c.y) || y>Math.max(a.y,b.y,c.y))return false;
  let n=0;
  function edge(v:T.Vector3,w:T.Vector3) {
    if(v.y===y) (n++ ? slice.end : slice.start).copy(v);
    else if(w.y!==y && (v.y<y)!==(w.y<y))
      (n++ ? slice.end : slice.start).lerpVectors(v,w,(y-v.y)/(w.y-v.y));
  }
  edge(a,b); edge(b,c); edge(c,a);
  if(!n)return false;
  if(n===1 || slice.start.equals(slice.end))corner.copy(slice.start);
  else slice.closestPointToPoint(p,true,corner);
  corner.y=y;
  return true;
}

const local=new T.Vector3(), scale2=new T.Vector3();
const rowX=new T.Vector3(), rowY=new T.Vector3(), rowZ=new T.Vector3();

// Measure local box gaps in world units. On perpendicular axes these
// weights equal scale squared, including mirrors. For a sheared joint,
// bound the inverse's Gram matrix by its absolute row sums. This can
// underestimate distance but never discards a potentially closer face.
function queryFrame(point:T.Vector3) {
  const e=inverse.copy(world).invert().elements;
  if(!e[15]){ local.setScalar(0); scale2.setScalar(0); return; }
  local.copy(point).applyMatrix4(inverse);
  rowX.set(e[0],e[4],e[8]);
  rowY.set(e[1],e[5],e[9]);
  rowZ.set(e[2],e[6],e[10]);
  const xy=Math.abs(rowX.dot(rowY)),xz=Math.abs(rowX.dot(rowZ)),yz=Math.abs(rowY.dot(rowZ));
  scale2.set(1/(rowX.lengthSq()+xy+xz),1/(rowY.lengthSq()+xy+yz),1/(rowZ.lengthSq()+xz+yz));
}

// Project the extremal corner onto world Y without transforming all eight.
function height(lo:T.Vector3,hi:T.Vector3) {
  const e=world.elements;
  return e[1]*(e[1]<0?hi.x:lo.x)+e[5]*(e[5]<0?hi.y:lo.y)+e[9]*(e[9]<0?hi.z:lo.z)+e[13];
}

function gap2(box:T.Box3,ceiling:number,floor:number) {
  const {min,max}=box;
  if(ceiling<Infinity && height(min,max)>ceiling || floor>-Infinity && height(max,min)<floor)return Infinity;
  const x=Math.max(0,min.x-local.x,local.x-max.x);
  const y=Math.max(0,min.y-local.y,local.y-max.y);
  const z=Math.max(0,min.z-local.z,local.z-max.z);
  return x*x*scale2.x+y*y*scale2.y+z*z*scale2.z;
}

// Visit the nearest bound first to get a tight cutoff without sorting.
const meshGaps:number[]=[], blockGaps:number[]=[];
function swapFirst(i:number,first:number) { return i===0 ? first : i===first ? 0 : i; }

/** Ground pools and splashes can land between legs. Find the nearest
 * solid plate using the same cached triangle groups as the bore tests.
 * Compare in world units because articulated parts have different scales. */
export function nearestPlate(parts:Solids,pose:Pose,point:T.Vector3,out:T.Vector3,owner?:number,ceiling=Infinity,floor=-Infinity) {
  if(floor>ceiling)return -1;
  let firstMesh=0;
  for(let i=0;i<parts.meshes.length;i++){
    meshGaps[i]=Infinity;
    if(owner!==undefined && parts.owner[i]!==owner)continue;
    const m=parts.meshes[i], mat=m.material as T.Material, geo=m.geometry;
    if(mat.transparent || mat.alphaTest>0 || !geo.attributes.position)continue;
    pose.meshMatrix(i,world);
    queryFrame(point);
    if(!geo.boundingBox)geo.computeBoundingBox();
    meshGaps[i]=gap2(geo.boundingBox!,ceiling,floor);
    if(meshGaps[i]<meshGaps[firstMesh])firstMesh=i;
  }
  let best=Infinity, limit=Infinity, index=-1, face=-1;
  for(let n=0;n<parts.meshes.length;n++){
    const i=swapFirst(n,firstMesh);
    if(meshGaps[i]>=limit)continue;
    const geo=parts.meshes[i].geometry;
    pose.meshMatrix(i,world);
    queryFrame(point);
    const pos=geo.getAttribute('position'), ix=geo.index?.array, {boxes,blocks}=triangleGroups(geo);
    let firstBlock=0;
    for(let h=0;h<blocks.length;h++){
      blockGaps[h]=gap2(blocks[h],ceiling,floor);
      if(blockGaps[h]<blockGaps[firstBlock])firstBlock=h;
    }
    for(let h=0;h<blocks.length;h++){
      const block=swapFirst(h,firstBlock);
      if(blockGaps[block]>=limit)continue;
      const last=Math.min((block+1)*blockSize,boxes.length);
      for(let k=block*blockSize;k<last;k++){
        if(gap2(boxes[k],ceiling,floor)>=limit)continue;
        const stop=Math.min(ix?.length ?? pos.count,(k+1)*groupSize);
        for(let j=k*groupSize;j+2<stop;j+=3){
          a.fromBufferAttribute(pos,ix ? ix[j] : j).applyMatrix4(world);
          b.fromBufferAttribute(pos,ix ? ix[j+1] : j+1).applyMatrix4(world);
          c.fromBufferAttribute(pos,ix ? ix[j+2] : j+2).applyMatrix4(world);
          tri.closestPointToPoint(point,corner);
          if(corner.y>ceiling && !clipAt(point,ceiling))continue;
          if(corner.y<floor && !clipAt(point,floor))continue;
          const distance=point.distanceTo(corner);
          // Keep original mesh and face order for coincident surfaces.
          if(distance<best || (distance===best && (i<index || (i===index && j<face)))){
            best=distance; index=i; face=j; out.copy(corner);
            // Only pad the coarse cutoff for roundoff in the inverse.
            limit=best*best+(1+best*best)*1e-10;
          }
        }
      }
    }
  }
  return index;
}

const probe = new T.Vector3();
/** Range correction along the optical axis to the first opaque triangle,
 * including moving magazines, mantlets and weapons. A gap between the
 * tracks or an unposed target leaves the original aim length intact. */
export function beamSurface(parts:Solids, pose:Pose, from:T.Vector3, aim:T.Vector3, reach:number) {
  const length=from.distanceTo(aim);
  if(length<.01)return 0;
  probe.subVectors(aim,from).multiplyScalar(reach/length).add(aim);
  if(surfaceStop(parts,pose,from,probe,false)<0)return 0;
  // Let the incandescent surface bead just clear its own depth sample.
  return Math.max(.005,probe.distanceTo(from)-.014)-length;
}

/** Pass no bearing for a free segment that must clear every assembly. */
export function obstacle(parts:Solids, pose:Pose | undefined, gun:number|undefined, from:T.Vector3, to:T.Vector3, saddle?:string) {
  for (let j=0;j<parts.meshes.length;j++) {
    const m=parts.meshes[j];
    if (parts.owner[j]===gun || m.name===saddle || (m.material as T.Material).transparent || !m.geometry.attributes.position) continue;
    if (pose) pose.meshMatrix(j,world);
    if (intersects(m.geometry,pose ? world : m.matrixWorld,from,to)) return m;
  }
  return null;
}

const tip=new T.Vector3(), axis=new T.Vector3(), start=new T.Vector3(), stop=new T.Vector3();
const toward=new T.Vector3();
/** Test the occupied bore back to the trunnion plane, then the outgoing
 * path. A target behind the crown cannot be hit by reversing a projectile. */
export function obstruction(parts:Solids, pose:Pose | undefined, index:number, gun:Turret,
    tube:number, point:T.Vector3, ballistic=false) {
  const loc=gun.muzzles[tube%gun.muzzles.length];
  if (gun.atStop) return gun.elevation && gun.pitch.rotation.z > 0 ? 'above elevation stop' : 'below depression stop';
  if (!loc) return 'no aperture';
  tip.setFromMatrixPosition(loc.matrixWorld);
  toward.subVectors(point,tip);
  if (gun.fixed) {
    start.copy(tip);
    stop.copy(tip); stop.y-=Math.max(1,tip.y);
  } else if (loc.parent===gun.yaw || !gun.pitch.parent && gun.shot==='beam' && !loc.position.x) {
    // Omnidirectional discharge crowns have no tube or pitch joint.
    start.copy(tip); stop.copy(point);
  } else {
    axis.setFromMatrixColumn(loc.matrixWorld,0).normalize();
    start.setFromMatrixPosition(gun.pitch.matrixWorld).sub(tip);
    const back=Math.min(0,start.dot(axis));
    start.copy(tip).addScaledVector(axis,back);
    if (ballistic || gun.exitPitch!==undefined) {
      if (toward.x*axis.x+toward.z*axis.z <= 0) return 'inside elevation arc';
      stop.copy(tip).addScaledVector(axis,toward.length());
    } else {
      if (toward.dot(axis) <= .005) return 'behind muzzle';
      if (gun.ventralCeiling) {
        // A high strike can put the rail below its final bearing. Check
        // the actual departure tangent as well as the line to the target.
        if (toward.y>0 && toward.x*axis.x+toward.z*axis.z<=0) return 'behind muzzle';
        stop.copy(tip).addScaledVector(axis,toward.length());
        const blocked=obstacle(parts,pose,index,tip,stop);
        if (blocked) return blocked.name || 'armor';
      }
      stop.copy(point);
    }
  }
  // Sister tubes share the first gun's saddle, but never its barrel.
  // Ignore that saddle only inside its own trunnion, never downrange.
  const saddle=gun.host!==undefined && gun.pitch.position.lengthSq()===0 ? 'bearing'+gun.host : undefined;
  const hit=obstacle(parts,pose,index,start,tip,saddle) ?? obstacle(parts,pose,index,tip,stop);
  return hit ? hit.name || 'armor' : null;
}
