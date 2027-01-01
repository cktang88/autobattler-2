import * as T from 'three';
import type { Turret } from '../weapons3d.ts';

export type GunCast = (key:string,source:T.Group,parent:T.Group,x:number,y:number,z:number)=>void;

// Bring the complete gun back over its pitch bearing. fitGun separates
// the source into rigid sections, including spinning barrels and payloads.
// Give each the same datum and move its locators by exactly that amount.
export function balancePackage(gun:T.Group,offset:number) {
  if(!offset)return;
  gun.traverse(o=>{
    if(o instanceof T.Group || o.name==='muzzle')o.position.x-=offset;
  });
}

export function fitGun(t:Turret,index:number,gun:T.Group,bake:GunCast,length:number,breadth:number,chassis:string,tool=false) {
  const {pitch,recoil}=t;
  // The assembled length and diameter are independent. Read both
  // from the installed store so the in-flight model fits its tube.
  if(gun.userData.boreDiameter)t.boreDiameter=gun.userData.boreDiameter*breadth;
  const pins:[number,number][]|undefined=gun.userData.electrodes;
  if(pins)t.electrodes=pins.map(([y,z])=>new T.Vector3(0,y*breadth,z*breadth));
  const casing=gun.userData.store;
  if(casing){
    t.store={length:casing.length*length,diameter:casing.diameter*breadth,exposed:casing.exposed};
    if(casing.ejector!==undefined)t.store.ejector=casing.ejector*length;
  }
  // Keep transforms in world units for the recoil spring. Bake only the
  // rigid meshes, leaving all muzzle locators attached to the right joint.
  function section(src:T.Group,dst:T.Group){
    // Capture the firing ends in the same uninstalled coordinates used
    // by the mesh below. These sockets can live on separate moving slides
    // or on a rotor. The assembled world-space locators leave src here.
    const crowns:T.Vector3[]=[];
    src.userData.crowns=crowns;
    src.userData.boreRadius=(gun.userData.boreDiameter??0)*.5;
    for(const obj of [...src.children]){
      if(obj.name==='muzzle'){
        crowns.push(obj.position.clone());
        obj.position.multiply(new T.Vector3(length,breadth,breadth));
        dst.add(obj);t.muzzles.push(obj);
      }else if(obj instanceof T.Group){
        src.remove(obj);
        const node=obj.name==='recoil'?recoil:new T.Group();
        if(obj.name==='payload'){
          dst.add(node);
          t.ammo=node;
          if(obj.userData.ram) node.userData.ram=length*obj.userData.ram;
          if(obj.userData.ripple) node.userData.ripple=true;
          bake(index+'payload',obj,node,length,breadth,breadth);
          continue;
        }
        if(obj.name==='cutter'){
          // The common rotary drive turns around X. Turn the bearing up
          // and express both discs in that bearing's local coordinates.
          const hub=new T.Group();
          hub.position.x=.746*length;
          hub.rotation.z=Math.PI/2;
          dst.add(hub);hub.add(node);
          const blades=new T.Group();
          obj.position.x=-.746;
          blades.rotation.z=-Math.PI/2;
          blades.add(obj);
          bake(index+'rotary',blades,node,breadth,breadth,breadth);
          // Expand the cutting plane only. The hub stays on its axle.
          if(chassis==='mantis')node.scale.set(1,1.4,1.4);
          t.spin=node;
          t.spinV=t.idleSpin=6;
          continue;
        }
        if(obj.name==='second') t.second=node;
        if(obj.name==='action'){
          t.action=node;
          t.travel=[0,-.09*breadth,0];
        }
        if(obj.name==='spin'){
          t.spin=node;
          if(tool)t.spinV=t.idleSpin=6;
        }
        dst.add(node);section(obj,node);
      }
    }
    bake(index+(dst===pitch?'receiver':dst===recoil?'slide':dst===t.second?'slide2':dst===t.action?'action':'rotary'),src,dst,length,breadth,breadth);
  }
  section(gun,pitch);
}
