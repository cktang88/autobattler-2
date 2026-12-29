import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WreckDamage } from './wreckPose.ts';
import { uploadPrefix } from './upload.ts';

// Two shared meshes for the whole battlefield. Restrict these small parts
// to the close band, where individual pins and torn flanges are discernible.
function geometry(tread:boolean) {
  const parts:T.BufferGeometry[]=[];
  function add(g:T.BufferGeometry, tint:number, x:number,y:number,z:number, yaw=0, roll=0, pitch=0){
    const c=new T.Color(tint);
    const n=g.attributes.position.count, rgb=new Float32Array(n*3);
    for(let i=0;i<n;i++) c.toArray(rgb,i*3);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    g.rotateX(roll).rotateZ(pitch).rotateY(yaw).translate(x,y,z);
    parts.push(g);
  }
  if(tread){
    // Broken return run. Links descend onto the road then bunch and curl.
    for(let i=0;i<10;i++){
      const t=i/9;
      const x=.071*i, y=.024+.096*Math.pow(1-t,11)+.004*Math.sin(3*i), z=.23*Math.sin(t*1.86);
      const yaw=-.6*Math.cos(t*1.86), pitch=-.59*Math.pow(1-t,12)+.08*Math.sin(i*2.7);
      add(new T.BoxGeometry(.068,.019,.105),0x393631,x,y,z,yaw,0,pitch);
      add(new T.BoxGeometry(.027,.013,.099),0x685849,x,y+.014,z,yaw,0,pitch);
      add(new T.CylinderGeometry(.007,.007,.123,6),0x75665a,x+.031*Math.cos(yaw),y-.002,z-.031*Math.sin(yaw),yaw,Math.PI/2);
    }
  }else{
    // Open armoured ring with torn bearing race, black interior and exposed
    // lifting lugs. Preserve a dark hollow even on sealed single-piece decks.
    add(new T.CylinderGeometry(.945,.94,.09,32),0x0a0908,0,.101,0);
    const ring = (r:number,h:number,y:number,color:number) => add(new T.CylinderGeometry(r,r,h,36,1,true),color,0,y,0);
    ring(.975,.24,.088,0x37312a);
    ring(.84,.1,.19,0x171616);
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12, x=Math.sin(a),z=Math.cos(a);
      if(i===4 || i===6 || i===20)continue;
      add(new T.BoxGeometry(.232,.052,.16),i%3?0x514942:0x736b5e,.916*x,.24,.916*z,a);
      if (i%4===0) add(new T.BoxGeometry(.13,.18,.084),0x49362a,.91*x,.319,.91*z,a,-.32);
      if (i===3 || i===5 || i===21)
        add(new T.BoxGeometry(.21,.05,.52),0x645243,1.04*x,.37,1.04*z,a,-.63,.26);
    }
  }
  return mergeGeometries(parts);
}

const limit=80;
function batch(track:boolean) {
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.42,side:T.DoubleSide});
  const m=new T.InstancedMesh(geometry(track),mat,limit);
  m.name=track?'shed-track':'exposed-race';
  m.count=0;m.visible=false;
  m.frustumCulled=false;m.receiveShadow=true;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return m;
}

export class WreckHardware {
  readonly group = new T.Group();
  private tracks=batch(true);
  private rings=batch(false);
  constructor(){ this.group.add(this.tracks,this.rings); }
  reset(){ this.tracks.count=this.rings.count=0; this.tracks.visible=this.rings.visible=false; }
  add(damage:WreckDamage) {
    if(damage.tread && this.tracks.count<limit) this.tracks.setMatrixAt(this.tracks.count++,damage.tread);
    if(damage.opening && this.rings.count<limit) this.rings.setMatrixAt(this.rings.count++,damage.opening);
  }
  end(){
    for(const m of [this.tracks,this.rings]){
      m.visible=m.count>0;
      if(m.visible) uploadPrefix(m.instanceMatrix,m.count);
    }
  }
  dispose(){ this.tracks.dispose(); this.rings.dispose(); }
}
