import { Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import type { Rig } from './units-adapter.ts';

// Solve only the broken supports, from their last live stride. The rest
// positions are the very same hip, knee and ankle pins the gait uses.
// Distances here are in the local frame of the castings until ground contact.
interface Leg {
  height:number;
  knee:Vector3;
  bend:(travel:number,skid?:number)=>void;
}

const frame=new Matrix4();
function braceGap(rig:Rig,exact:boolean) {
  const {tpl,surface}=rig;
  const ceiling=(surface?.summit??0)+.18;
  let gap=Infinity;
  for(let j=0;j<tpl.meshes.length;j++) {
    if(tpl.isBlob[j])continue;
    let n=tpl.meshNode[j];
    while(n>=0 && tpl.nodes[n].src.name!=='limb')n=tpl.nodes[n].parent;
    if(n>=0)continue; // The pads are already planted by the knee solver.
    rig.meshMatrix(j,frame);
    const m=frame.elements, geo=tpl.meshes[j].geometry, box=geo.boundingBox;
    if(box && m[13]+m[1]*(m[1]>0?box.min.x:box.max.x)+m[5]*(m[5]>0?box.min.y:box.max.y)
      +m[9]*(m[9]>0?box.min.z:box.max.z)>ceiling)continue;
    const pos=geo.attributes.position, step=exact ? 1 : Math.max(1,Math.floor(pos.count/1000));
    for(let k=0;k<pos.count;k+=step) {
      const x=pos.getX(k), y=pos.getY(k), z=pos.getZ(k);
      const h=m[1]*x+m[5]*y+m[9]*z+m[13];
      if(h>ceiling+Math.min(0,gap))continue;
      const floor=surface?.height(m[0]*x+m[4]*y+m[8]*z+m[12],m[2]*x+m[6]*y+m[10]*z+m[14])??0;
      gap=Math.min(gap,h-floor);
    }
  }
  return gap;
}

/** Solve the first brace of an arm or gun against the deck. A tilted
 * receiver can be supported by the elbow, the ram or the fingers of an
 * empty hand. Its axis-aligned box can be well outside the casting.
 * Inspect the actual steel only at death, never in the animation loop. */
export function braceFrame(rig:Rig,grade:Quaternion,waist?:Object3D) {
  const {root,height}=rig;
  const tipped=root.quaternion.clone(), bank=waist?.rotation.x??0, low=root.position.y;
  let travel=1, previous=0, lastGap=0;
  // Back the waist off its roll stop before taking weight off the
  // knees. Estimate the lever arm from two coarse contact samples.
  rig.update(0);
  for(let pass=0;pass<2;pass++){
    const gap=braceGap(rig,false);
    if(gap===Infinity || (!pass && gap>.06))return;
    if(Math.abs(gap)<.015)break;
    const slope=pass ? Math.max(.23*height,(lastGap-gap)/(travel-previous)) : .65*height;
    const next=Math.max(.1,Math.min(1,travel+gap/slope));
    if(next===travel)break;
    previous=travel;
    lastGap=gap;
    travel=next;
    root.quaternion.slerpQuaternions(grade,tipped,travel);
    root.position.y=low+(1-travel)*height*.088;
    if(waist){waist.rotation.x=bank*travel;waist.updateMatrix();}
    rig.update(0);
  }
  // Close the last fraction of travel at the struts. Test every vertex
  // of the potential supports so a thin claw or barrel rim can catch.
  const gap=braceGap(rig,true);
  if(gap<.12)root.position.y-=gap;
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
  const cosine=new Vector3(0,1,0).applyQuaternion(level).y;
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
    const stand=heel.y*root.scale.x/cosine;
    const drop=(hip.y-heel.y)*root.scale.x;
    const offset=new Vector3(-Math.sign(pole.x)*.24,0,Math.sign(heel.z)*.57).multiplyScalar(drop).applyQuaternion(level);
    const axis=new Vector3(), knee=new Vector3(), fold=new Vector3(), line=new Vector3();
    const pivot=new Vector3(), to=new Vector3(), terrain=level.clone().invert();
    const flat=new Quaternion();
    legs.push({height:hip.y*root.scale.x,knee,bend(t,skid=1){
      flat.copy(root.quaternion).invert().multiply(level);
      pivot.copy(hip).multiplyScalar(root.scale.x).applyQuaternion(root.quaternion).add(root.position);
      to.copy(pivot).addScaledVector(offset,skid);
      to.y=stand+(rig.surface?.height(to.x,to.z)??0);
      axis.lerpVectors(from,to,t);
      if(rig.surface)axis.y=Math.max(axis.y,stand+rig.surface.height(axis.x,axis.z));
      axis.sub(pivot).applyQuaternion(terrain).divideScalar(size);
      shoe.quaternion.copy(flat);
      if(links) {
        shoe.position.copy(axis).applyQuaternion(flat).add(hip);
        upper.position.copy(axis).negate();
      } else {
        shoe.position.copy(axis).sub(ankle).applyQuaternion(flat);
      }
      const span=axis.length(), along=.5*(span+diff/span);
      axis.normalize();
      // Roll the broad ankle guards out of the floor as these knees
      // close. The Titan's narrower lower press has no projecting heel.
      fold.copy(pole);
      if(press)fold.y+=t*(pole.x<0?.42:1);
      fold.addScaledVector(axis,-fold.dot(axis)).normalize()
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
