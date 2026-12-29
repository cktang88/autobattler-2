import * as T from 'three';
import type { Outrigger } from '../../../shared/outriggers.ts';

// Bake the immobile support into the hull batch. Orient struts in physical
// space before compensating for the nonuniform longitudinal hull scale.
export function support(hull:T.Group, point:Outrigger, dims:T.Vector3, hullWidth:number, far:boolean){
  const group=new T.Group();
  group.scale.set(1/dims.x,1/dims.y,1/hullWidth);
  hull.add(group);
  const origin=new T.Vector3(...point.root).multiply(dims);
  const end=new T.Vector3(...point.seat).multiply(dims);
  const size=point.scale*dims.z;
  const up=point.down?-1:1;
  const normal=new T.Vector3(0,1,0);
  function strut(tag:string,a:T.Vector3,b:T.Vector3,r:number,t:number,n=12){
    const dir=b.clone().sub(a);
    const part=new T.Mesh(new T.CylinderGeometry(t*size,r*size,dir.length(),far?7:n));
    part.position.lerpVectors(a,b,.5);
    part.name=tag;
    part.quaternion.setFromUnitVectors(normal,dir.normalize());
    group.add(part);
  }
  function at(h:number,z=0){return end.clone().add(new T.Vector3(0,h*size*up,z*size));}
  strut('steel',origin,at(-.106),.308,.21,8);
  strut('armor',at(-.19),at(-.045),.217,.31,16);
  strut('recess',at(-.046),at(.008),.295,.273,22);
  if(far)return;
  strut('trim',at(-.068),at(-.047),.301,.302,22);
  // Long underslung arms use a stepped torque tube. A bolted collar
  // captures the shoe at the hull end, twin braces pick up the outer race.
  const wrist=at(-.106);
  if(point.braced&&point.down&&origin.distanceTo(wrist)>size*.64){
    const along=(t:number)=>origin.clone().lerp(wrist,t);
    strut('armor',along(.08),along(.52),.326,.289,8);
    strut('recess',along(.507),along(.595),.291,.276,12);
    strut('trim',along(.563),along(.588),.282,.279,12);
    for(const d of [-1,1]){
      const pin=along(.416);pin.z+=d*.281*size;
      const cap=pin.clone();cap.z+=d*.054*size;
      strut('steel',pin,cap,.09,.082);
      const nut=cap.clone();nut.z+=d*.016*size;
      strut('trim',cap,nut,.044,.044,6);
      strut('armor',cap,at(-.134,d*.237),.056,.039,8);
    }
  }
  for(const d of [-1,1]){
    const a=origin.clone();a.z+=d*.193*size;
    strut('armor',a,at(-.097,d*.186),.091,.067,8);
    strut('steel',at(-.078,d*.259),at(-.018,d*.259),.035,.035,8);
  }
}

// A rotating pedestal under the barrel trunnions. The skirt bottoms
// inside the fixed deck, above which a narrower neck leaves space for
// the depressed breech. Return the height above the deck in gun units.
export function raisedRace(bearing:T.Group,height:number,radius:number,far:boolean) {
  function tier(tag:string,low:number,high:number,bottom:number,top:number) {
    const mesh=new T.Mesh(new T.CylinderGeometry(radius*top,radius*bottom,high-low,far?10:28));
    mesh.name=tag;
    mesh.position.y=(low+high)/2-height;
    bearing.add(mesh);
  }
  tier('steel',-.024,height*.32,1.05,.98);
  tier('armor',height*.29,height*.83,.988,.80);
  tier('recess',height*.81,height+.009,.81,.83);
  if(!far&&height>.08){
    tier('trim',height*.21,height*.29,1.022,1.022);
    // Cast radial webs tie the load into the full-width lower skirt.
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const rib=new T.Mesh(new T.BoxGeometry(.11*radius,.59*height,.17*radius));
      rib.name='steel';
      rib.position.set(.917*radius*Math.sin(a),-.457*height,.917*radius*Math.cos(a));
      rib.rotation.set(-.24,a,0,'YXZ');
      bearing.add(rib);
    }
  }
  return height;
}
