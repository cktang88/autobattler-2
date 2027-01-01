import { Quaternion, Vector3, type Object3D } from 'three';
import type { Rig } from './units-adapter.ts';

// Solve only the broken supports, from their last live stride. The rest
// positions are the very same hip, knee and ankle pins the gait uses.
// Distances here are in the local frame of the castings until ground contact.
interface Leg {
  height:number;
  knee:Vector3;
  bend:(travel:number)=>void;
}

/** A Titan carries a telescopic piston between the two castings. Recover
 * both attachments in the live pose, then keep them for the whole fall. */
function cylinder(sleeve:Object3D,rod:Object3D,upper:Object3D,lower:Object3D) {
  const pin=(part:Object3D,link:Object3D)=>part.position.clone().sub(link.position)
    .applyQuaternion(link.quaternion.clone().invert());
  const top=pin(sleeve,upper), bottom=pin(rod,lower), x=new Vector3(1,0,0), dir=new Vector3();
  return ()=>{
    sleeve.position.copy(top).applyQuaternion(upper.quaternion).add(upper.position);
    rod.position.copy(bottom).applyQuaternion(lower.quaternion).add(lower.position);
    sleeve.quaternion.setFromUnitVectors(x,dir.subVectors(rod.position,sleeve.position).normalize());
    rod.quaternion.copy(sleeve.quaternion);
    sleeve.updateMatrix();rod.updateMatrix();
  };
}

export function foldLegs(rig:Rig,level:Quaternion) {
  const legs:Leg[]=[];
  const root=rig.root, nodes=rig.tpl.nodes;
  for (let i=0;i<nodes.length;i++) {
    const {src,rel}=nodes[i];
    const {links,press}=src.userData;
    if(src.name!=='limb' || !(links || press))continue;
    const child=(name:string)=>rig.poseJoint(nodes.findIndex(n=>n.parent===i &&
      (n.src.name===name || n.src.children[0]?.name.startsWith(name))));
    // The Titan's ankle is the parent, while the other walking presses
    // carry all three links relative to a fixed hip.
    const upper=child('thigh'), lower=child('shin'), shoe=links ? rig.poseJoint(i) : child('shoe');
    if(!upper || !lower || !shoe)continue;
    const sleeve=links && child('barrel'), rod=links && child('plunger');
    const ram=sleeve && rod && cylinder(sleeve,rod,upper,lower);
    const a:Vector3=links?.first ?? press.knee;
    const b:Vector3=links?.second ?? press.ankle.clone().sub(a);
    const length=a.lengthSq(), diff=length-b.lengthSq();
    const first=a.clone().normalize(), second=b.clone().normalize();
    const ankle:Vector3=press?.ankle ?? new Vector3();
    const pole=links ? new Vector3(1,0,.165*Math.sign(a.z)) :
      a.clone().addScaledVector(ankle,-a.dot(ankle)/ankle.lengthSq()).normalize();
    const scale=links ? 1 : rel.getMaxScaleOnAxis();
    const hip=links ? upper.position.clone().add(shoe.position) : new Vector3().setFromMatrixPosition(rel);
    const size=scale*root.scale.x;
    const from=shoe.position.clone().add(ankle);
    if(press)from.applyMatrix4(rel);
    from.applyMatrix4(root.matrix);
    // A foot trapped beneath a folding shin skids back and out. Mirror
    // the skid on reverse-kneed walkers. Keep the pad flat on the grade.
    const heel=links ? new Vector3().setFromMatrixPosition(rel) : ankle.clone().applyMatrix4(rel);
    const drop=(hip.y-heel.y)*root.scale.x;
    const offset=new Vector3(-Math.sign(pole.x)*.24,0,Math.sign(heel.z)*.57).multiplyScalar(drop).applyQuaternion(level);
    const axis=new Vector3(), knee=new Vector3(), fold=new Vector3(), line=new Vector3();
    const pivot=new Vector3(), to=new Vector3(), terrain=level.clone().invert();
    const flat=new Quaternion();
    legs.push({height:hip.y*root.scale.x,knee,bend(t){
      flat.copy(root.quaternion).invert().multiply(level);
      pivot.copy(hip).multiplyScalar(root.scale.x).applyQuaternion(root.quaternion).add(root.position);
      to.copy(pivot).add(offset);
      to.y=heel.y*root.scale.x+(rig.surface?.height(to.x,to.z)??0);
      axis.lerpVectors(from,to,t).sub(pivot).applyQuaternion(terrain).divideScalar(size);
      shoe.quaternion.copy(flat);
      if(links) {
        shoe.position.copy(axis).applyQuaternion(flat).add(hip);
        upper.position.copy(axis).negate();
      } else {
        shoe.position.copy(axis).sub(ankle).applyQuaternion(flat);
      }
      const span=axis.length(), along=.5*(span+diff/span);
      axis.normalize();
      fold.copy(pole).addScaledVector(axis,-pole.dot(axis)).normalize()
        .multiplyScalar(Math.sqrt(Math.max(0,length-along*along))).addScaledVector(axis,along);
      upper.quaternion.setFromUnitVectors(first,line.copy(fold).normalize());
      lower.quaternion.setFromUnitVectors(second,line.copy(axis).multiplyScalar(span).sub(fold).normalize());
      lower.position.copy(fold);
      if(links)lower.position.add(upper.position);
      else {
        lower.position.sub(line.copy(a).applyQuaternion(lower.quaternion)).applyQuaternion(flat);
        lower.quaternion.premultiply(flat);
        upper.quaternion.premultiply(flat);
      }
      ram?.();
      upper.updateMatrix();lower.updateMatrix();shoe.updateMatrix();
      knee.copy(fold).multiplyScalar(size).applyQuaternion(level).add(pivot);
    }});
  }
  return legs.length ? legs : undefined;
}
