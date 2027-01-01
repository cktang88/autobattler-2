import { Box3, Matrix4, Vector3 } from 'three';
import type { Rig } from './units-adapter.ts';
import type { FieldSurface } from './fieldSurface.ts';
import { surfaceStop } from './bore-clearance.ts';

interface Pin { mesh:number; vertex:number }
const shapes=new WeakMap<Rig['tpl'],Pin[]>();
const p=new Vector3(), end=new Vector3(), frame=new Matrix4();

/** Keep actual leading edges, spars, engine nacelles and belly metal.
 * The corners of an aircraft's overall box are usually empty sky. */
function envelope(t:Rig['tpl']) {
  const cached=shapes.get(t);
  if(cached)return cached;
  const [x0,x1,,,z0,z1]=t.hull;
  const dx=5/(x1-x0), dz=7/(z1-z0);
  const best=new Float32Array(74).fill(-Infinity);
  const pins:Pin[]=[];
  function add(n:number,score:number,mesh:number,vertex:number){
    if(score<=best[n])return;
    best[n]=score;
    const pin=pins[n]??={mesh,vertex};
    pin.mesh=mesh;
    pin.vertex=vertex;
  }
  for(const [i,mesh] of t.meshes.entries()){
    if(!Array.isArray(mesh.material) && mesh.material.transparent)continue;
    const pos=mesh.geometry.attributes.position;
    if(!pos)continue;
    const relative=t.nodes[t.meshNode[i]].rel;
    const step=Math.max(1,Math.ceil(pos.count/2000));
    for(let j=0;j<pos.count;j+=step){
      p.fromBufferAttribute(pos,j).applyMatrix4(relative);
      const bin=2*(Math.min(4,Math.max(0,Math.floor((p.x-x0)*dx)))+
        5*Math.min(6,Math.max(0,Math.floor((p.z-z0)*dz))));
      add(bin,-p.y,i,j);add(bin+1,p.y,i,j);
      add(70,-p.x,i,j);add(71,p.x,i,j);
      add(72,-p.z,i,j);add(73,p.z,i,j);
    }
  }
  const shape=pins.filter(Boolean).sort((a,b)=>a.mesh-b.mesh);
  shapes.set(t,shape);
  return shape;
}

/** The lowest metal is often a bent aerial or a disposable store.
 * Compress it into the soil until the next few points take the load.
 * Repeat only through the short roll onto the belly or the roof. */
export function supportAirframe(rig:Rig, progress:number){
  let low=Infinity, next=Infinity, third=Infinity, last=-1;
  for(const {mesh,vertex} of envelope(rig.tpl)){
    if(mesh!==last)rig.meshMatrix(last=mesh,frame);
    p.fromBufferAttribute(rig.tpl.meshes[mesh].geometry.attributes.position,vertex).applyMatrix4(frame);
    const h=p.y-(rig.surface?.height(p.x,p.z)??0);
    if(h<low){third=next;next=low;low=h;}
    else if(h<next){third=next;next=h;}
    else if(h<third)third=h;
  }
  if(!Number.isFinite(low))return;
  const sink=Math.min(.22*rig.height,third-low+.088*rig.height);
  rig.root.position.y-=low+sink*progress;
  rig.update(0);
}

/** Visual only. Sweep points on the banking wreck from their previous
 * positions. A roof strike breaks up in the air without a road crater. */
export class AirframeContact {
  private readonly plane:Rig;
  private readonly pins:Pin[];
  private prev:Vector3[];
  private next:Vector3[];
  private poses:Matrix4[];
  private last:Matrix4[];
  private readonly bounds=new Box3();
  readonly at=new Vector3();
  fraction=Infinity;
  armor?:Rig;
  constructor(plane:Rig) {
    this.plane=plane;
    this.pins=envelope(plane.tpl);
    this.poses=plane.tpl.meshes.map(()=>new Matrix4());
    this.last=this.poses.map(()=>new Matrix4());
    this.prev=this.pins.map(()=>new Vector3());
    this.next=this.pins.map(()=>new Vector3());
    this.sample();
  }
  private sample(){
    const rig=this.plane;
    for(let i=0;i<this.poses.length;i++)rig.meshMatrix(i,this.poses[i]);
    this.bounds.makeEmpty();
    for(let i=0;i<this.pins.length;i++){
      const {mesh,vertex}=this.pins[i];
      this.next[i].fromBufferAttribute(rig.tpl.meshes[mesh].geometry.attributes.position,vertex).applyMatrix4(this.poses[mesh]);
      this.bounds.expandByPoint(this.prev[i]).expandByPoint(this.next[i]);
    }
  }
  sweep(surface?:Pick<FieldSurface,'height'>){
    const swap=this.prev;
    this.prev=this.next;
    this.next=swap;
    const last=this.last;
    this.last=this.poses;
    this.poses=last;
    this.sample();
    this.fraction=Infinity;
    this.armor=undefined;
    // The terrain grade stays below .08. Reject each moving assembly
    // high above the highest possible point on the road under it. During
    // touchdown check every solid vertex, including a thin, swept wing.
    const meshes=this.plane.tpl.meshes;
    for(let i=0;i<meshes.length;i++){
      const mesh=meshes[i], g=mesh.geometry, pos=g.attributes.position;
      if(!pos || (!Array.isArray(mesh.material) && mesh.material.transparent))continue;
      if(!g.boundingBox)g.computeBoundingBox();
      const box=g.boundingBox!;
      if(box.isEmpty())continue;
      const current=this.poses[i], e=current.elements;
      box.getCenter(p).applyMatrix4(current);
      const high=surface ? surface.height(p.x,p.z)+.041*box.min.distanceTo(box.max)*current.getMaxScaleOnAxis() : 0;
      const low=e[13]+Math.min(e[1]*box.min.x,e[1]*box.max.x)+Math.min(e[5]*box.min.y,e[5]*box.max.y)
        +Math.min(e[9]*box.min.z,e[9]*box.max.z);
      if(low>high)continue;
      for(let j=0;j<pos.count;j++){
        if(e[1]*pos.getX(j)+e[5]*pos.getY(j)+e[9]*pos.getZ(j)+e[13]>high)continue;
        end.fromBufferAttribute(pos,j).applyMatrix4(current);
        const after=end.y-(surface?.height(end.x,end.z)??0);
        if(after>0)continue;
        p.fromBufferAttribute(pos,j).applyMatrix4(this.last[i]);
        const before=p.y-(surface?.height(p.x,p.z)??0);
        const k=before>0 ? before/(before-after) : 0;
        if(k>=this.fraction)continue;
        this.fraction=k;
        this.at.lerpVectors(p,end,k);
        this.at.y=surface?.height(this.at.x,this.at.z)??0;
      }
    }
  }
  intercept(rig:Rig){
    const c=rig.root.position, r=rig.radius+.25;
    const lo=this.bounds.min, hi=this.bounds.max;
    if(hi.x<c.x-r || lo.x>c.x+r || hi.z<c.z-r || lo.z>c.z+r ||
       lo.y>c.y+rig.height+.25 || hi.y<c.y-.25)return;
    for(let i=0;i<this.next.length;i++){
      const a=this.prev[i], b=this.next[i];
      if(Math.min(a.y,b.y)>c.y+rig.height+.25 ||
          Math.abs(b.x-c.x)>r+Math.abs(a.x-b.x) ||
          Math.abs(b.z-c.z)>r+Math.abs(a.z-b.z))continue;
      end.lerpVectors(a,b,Math.min(1,this.fraction));
      if(surfaceStop(rig.tpl.solids,rig,a,end,false)<0)continue;
      const k=Math.sqrt(a.distanceToSquared(end)/a.distanceToSquared(b));
      if(k>=this.fraction)continue;
      this.at.copy(end);
      this.fraction=k;
      this.armor=rig;
    }
  }
}
