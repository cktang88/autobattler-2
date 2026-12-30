// The bench handles a fitted mechanism, including its slide, ammunition
// and drum, as one assembly. Only the live rig moves. Its template is
// shared with the other copies of the design on this page.
import * as T from 'three';
import { equipment } from '../proto3d/foundry/equipment.ts';
import { MODULE_BY_ID } from '../../shared/parts.ts';
import type { Rig } from './units-adapter.ts';

const ease=(t:number,a:number,b:number)=>T.MathUtils.smootherstep(t,a,b);
const end=1.23;
export function fittingMotion(time:number) {
  return {
    // Lower the cassette, push along the guide, then open the grabs.
    standoff:1-ease(time,.02,.39),
    extension:1-ease(time,.18,.64),
    release:ease(time,.65,.81),
    withdraw:ease(time,.78,end),
    seated:time>=.64,
    done:time>=end,
  };
}

const signs=[-1,1];
const ochre=0xd88b26, zinc=0x87949c, iron=0x2f3941, hoses=0x111b22;
const rotation=new T.Quaternion(),position=new T.Vector3(),size=new T.Vector3(),matrix=new T.Matrix4();
const color=new T.Color(),axis=new T.Vector3(0,0,1);
const forward=new T.Vector3(1,0,0);

/** Two instanced batches per moving tool, built only during a refit.
 * The bridge picks up from above. A belly station takes a floor loader. */
class Grab extends T.Group {
  private paint=new T.MeshStandardMaterial({metalness:.39,roughness:.48});
  private beams=new T.InstancedMesh(new T.BoxGeometry(),this.paint,48);
  private pins=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,16),this.paint,32);
  private put(batch:T.InstancedMesh,c:number,x:number,y:number,z:number,w:number,h:number,d:number,a=0) {
    const i=batch.count++;
    rotation.identity();
    if(a)rotation.setFromAxisAngle(axis,a);
    matrix.compose(position.set(x,y,z),rotation,size.set(w,h,d));
    batch.setMatrixAt(i,matrix);
    batch.setColorAt(i,color.setHex(c));
  }
  constructor(){
    super();
    for (const mesh of [this.beams,this.pins]) {
      mesh.frustumCulled=false;
      mesh.count=0;
      mesh.receiveShadow=true;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.add(mesh);
    }
    this.beams.castShadow=true;
  }
  pose(open:number, mast:number, floor:boolean){
    const a=this.beams,b=this.pins;
    a.count=b.count=0;
    // Telescopic cheeks slide in a dovetail under the spreader.
    this.put(a,iron,0,.46,0,1.06,.22,1.54);
    this.put(a,ochre,0,.54,0,.89,.23,1.39);
    this.put(a,zinc,0,.68,0,.73,.08,.54);
    this.put(a,open<.25?0x5dceb0:0xffb23a,.45,.55,0,.025,.065,.33);
    for(const side of signs){
      const rail=.59+open*.29;
      this.put(a,iron,0,.36,side*(rail-.18),.78,.115,.55);
      this.put(a,ochre,0,.19,side*rail,.71,.46,.13);
      this.put(a,iron,0,-.11,side*rail,.58,.22,.135);
      this.put(a,hoses,0,-.12,side*(rail-.075),.53,.19,.055);
      this.put(a,zinc,0,.186,side*(rail+.07),.43,.14,.022);
      for(const x of [-.28,.28]) {
        this.put(b,zinc,x,.34,side*(rail+.08),.039,.104,.039);
        this.put(a,iron,x,.51,side*.702,.087,.178,.025,-.46);
      }
      if(floor) {
        this.put(b,zinc,.24*side,.69+mast*.5,0,.06,mast,.06);
        this.put(b,iron,.24*side,.69+mast*.77,0,.106,mast*.5,.106);
      } else {
        this.put(b,iron,0,.732,side*.41,.133,.22,.133);
        this.put(b,zinc,0,.84,side*.41,.102,.07,.102);
        for(const x of [-.044,.044])
          this.put(b,hoses,x,.855+mast*.5,side*.41,.016,mast,.016);
      }
    }
    for(const m of [a,b]){
      m.instanceMatrix.needsUpdate=true;
      m.instanceColor!.needsUpdate=true;
    }
  }
  dispose(){
    this.removeFromParent();
    this.paint.dispose();
    for(const m of [this.beams,this.pins]) { m.dispose();m.geometry.dispose(); }
  }
}

// Pick the actual receiver, excluding long barrels and the deck below
// the pitch pin. Attached tools such as a blade can have just one slide.
function grip(rig:Rig,slot:number){
  const index=rig.tpl.mountTurret[slot];
  const pitch=rig.tpl.unit.turrets[index]?.pitch;
  const box=new T.Box3();
  if(!pitch)return box;
  const inv=pitch.matrixWorld.clone().invert();
  const whole=new T.Box3(),part=new T.Box3();
  pitch.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    part.copy(o.geometry.boundingBox!).applyMatrix4(matrix.multiplyMatrices(inv,o.matrixWorld));
    whole.union(part);
    if(o.name.includes('receiver'))box.union(part);
  });
  return box.isEmpty()?whole:box;
}

export class ServiceHoist {
  private tool=new Grab();
  private joint?:T.Group;
  private kit?:T.Mesh;
  private kitDepth=0;
  get underwing(){ return this.floor; }
  private rest=new T.Vector3();
  private contact=new T.Vector3();
  private scale:number;
  private stroke=0;
  private floor:boolean;
  private delay:number;
  private locked=false;
  private slot:number;

  constructor(scene:T.Scene,rig:Rig,slot:number,seat:T.Vector3,width:number,delay=0){
    this.slot=slot;
    this.delay=delay;
    const gun=rig.turrets[slot];
    const box=gun?.muzzles.length ? grip(rig,slot) : new T.Box3();
    this.floor=rig.flying && !box.isEmpty() && gun!.pitch.matrixWorld.elements[13]<rig.midY+rig.root.position.y;
    if(gun && !box.isEmpty()) {
      this.joint=gun.pitch;
      this.rest.copy(gun.pitch.position);
      box.getCenter(this.contact);
      this.contact.y=this.floor?box.min.y:box.max.y;
      box.getSize(size);
      this.scale=Math.max(.075,Math.min(size.z,size.x*.82)*rig.root.scale.x);
      this.stroke=Math.min(size.x*.42,Math.max(size.z*.84,size.x*.22));
    } else {
      // Armor and support bays are machined into the deck. Engage the
      // service head at the surface found by the designer's seat probe.
      this.contact.copy(seat);
      this.scale=T.MathUtils.clamp(width*rig.root.scale.x,.13,.5);
      const id=rig.tpl.design.mounts[slot], mod=id&&MODULE_BY_ID.get(id);
      if(mod && mod.kind!=='weapon' && !mod.retired){
        const kit=this.kit=equipment(mod.id,rig.tpl.team);
        new T.Box3().setFromObject(kit,true).getSize(size);
        const k=this.scale/Math.max(size.z,size.x*.47);
        kit.scale.setScalar(k);
        this.kitDepth=size.y*k;
        kit.castShadow=kit.receiveShadow=true;
        scene.add(kit);
      }
    }
    this.tool.scale.setScalar(this.scale);
    scene.add(this.tool);
  }

  advance(rig:Rig,elapsed:number) {
    const phase=fittingMotion(elapsed-this.delay);
    if(this.joint) {
      this.joint.position.copy(this.rest);
      this.joint.position.x+=this.stroke*phase.extension;
      this.joint.position.y+=(this.floor?-.19:.35)*this.scale*phase.standoff/rig.root.scale.x;
      rig.dirty=true;
    }
    if(phase.seated && !this.locked) {
      if(this.joint && !rig.flying)rig.rock(0,.09,this.slot);
      this.locked=true;
    }
    return phase.done;
  }

  /** Follow the live trunnion after applying the suspension transform. */
  place(rig:Rig,elapsed:number) {
    const f=fittingMotion(elapsed-this.delay);
    const anchor=this.tool.position.copy(this.contact);
    const tool=this.tool;
    anchor.applyMatrix4(this.joint?.matrixWorld??rig.root.matrix);
    const direction=forward.setFromMatrixColumn(this.joint?.matrixWorld??rig.root.matrix,0);
    tool.rotation.set(0,-Math.atan2(direction.z,direction.x),this.floor?Math.PI:0,'YXZ');
    const away=this.joint?f.withdraw:Math.max(f.standoff,f.withdraw);
    const lift=Math.max(2,rig.radius*1.95,3*this.scale);
    if(this.kit){
      // Hold the actual service cartridge while it descends, seat it
      // flush, then let the game's built-in machinery take over.
      const plunge=f.extension*this.kitDepth;
      this.kit.visible=!f.seated;
      this.kit.rotation.copy(tool.rotation);
      this.kit.position.copy(anchor);
      this.kit.position.y+=plunge-.5*this.kitDepth+f.standoff*lift;
      anchor.y+=plunge;
    }
    if(this.floor) anchor.y-=away*(anchor.y+this.scale);
    else anchor.y+=away*lift;
    tool.visible=!f.done && (!this.floor || anchor.y>0);
    if(tool.visible)tool.pose(f.release, this.floor ? Math.max(.01,anchor.y/this.scale-.69) : 2*lift/this.scale,this.floor);
  }

  dispose(){
    if(this.joint)this.joint.position.copy(this.rest);
    if(this.kit){
      this.kit.removeFromParent();
      this.kit.geometry.dispose();
    }
    this.tool.dispose();
  }
}
