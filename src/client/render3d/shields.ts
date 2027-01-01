import * as T from 'three';
import { additiveLight } from './additiveLight.ts';

interface ShieldFit { L:number; W:number; height:number; midY:number; flying:boolean; S?:number }

// A long fuselage is limited by length. A low four-track vehicle needs
// the diagonal as well, including the part of the shell below its equator.
export const shieldRadius = (r:ShieldFit) =>
  Math.max(.58*Math.max(r.L,r.W)+.18,.558*Math.hypot(r.L,r.W)+.13);
export const shieldHeight = (r:ShieldFit) => Math.max(.45,r.height*.85+.12);
export const shieldCenter = (r:ShieldFit) => r.flying ? r.midY : shieldHeight(r)*.42;
export function shieldSection(r:ShieldFit, height:number) {
  const y = (height-shieldCenter(r))/shieldHeight(r);
  return shieldRadius(r)*Math.sqrt(Math.max(0,1-y*y));
}

/** Normal to the actual ellipsoid, in world space. A radial vector
 * only gives the right tangent on a spherical field. */
export function shieldNormal(r:ShieldFit,dx:number,dy:number,dz:number,out:T.Vector3){
  const stretch=shieldRadius(r)/shieldHeight(r);
  return out.set(dx,(dy-shieldCenter(r))*stretch*stretch,dz).normalize();
}

/** First entry along a unit-length firing ray, measured from the muzzle.
 * A weapon already under the dome must never snap back to the near wall
 * or throw its stream through the vehicle to the far wall. */
export function shieldEntry(r:ShieldFit, x:number, y:number, z:number, dx:number, dy:number, dz:number) {
  const invR=1/shieldRadius(r), invH=1/shieldHeight(r);
  x*=invR; y=(y-shieldCenter(r))*invH; z*=invR;
  dx*=invR; dy*=invH; dz*=invR;
  const c=x*x+y*y+z*z-1, b=x*dx+y*dy+z*dz;
  if (c<0 || b>=0) return Infinity;
  const disc=b*b-c*(dx*dx+dy*dy+dz*dz);
  return disc<0 ? Infinity : c/(Math.sqrt(disc)-b);
}

/** Stop a visible ray at the entry surface. When the emitter is already
 * under the dome the energy is absorbed at the forward contact instead.
 * This is just the flash position. The simulation still owns absorption. */
export function clipShield(r:ShieldFit, center:T.Vector3, from:T.Vector3, to:T.Vector3) {
  const span=to.distanceTo(from);
  if(span<=1e-6)return to;
  const d=shieldEntry(r,from.x-center.x,from.y-center.y,from.z-center.z,
    (to.x-from.x)/span,(to.y-from.y)/span,(to.z-from.z)/span);
  if(d<span)to.lerp(from,1-d/span);
  return to;
}

/** A muzzle under the field still flashes, without manufacturing a
 * second ripple on a distant patch of the dome. */
export function onShield(r:ShieldFit, dx:number, dy:number, dz:number) {
  const cross=(dx*dx+dz*dz)/shieldRadius(r)**2;
  return cross+((dy-shieldCenter(r))/shieldHeight(r))**2>=.97**2;
}

// Position in unit-sphere space, relative to the vehicle at impact. A
// moving vehicle carries the wave with it, even if it crosses the origin
// of the incoming shot before the ripple finishes travelling.
export function shieldStrike(hits: number[], offset:number, rig:ShieldFit, dx:number, dy:number, dz:number, time:number, jet=false, blast=1) {
  const x=dx/shieldRadius(rig), y=(dy-shieldCenter(rig))/shieldHeight(rig), z=dz/shieldRadius(rig);
  // Store the angular reach in the direction's length. Repeated fuel
  // impacts heat a small patch instead of exciting the entire dome.
  const reach=jet ? Math.min(.55,1.45/shieldRadius(rig))
    : (rig.S??0)>=4 ? Math.min(.62,(.86+Math.min(1.85,blast))/Math.max(shieldRadius(rig),shieldHeight(rig))) : 1;
  const scale=reach/(Math.hypot(x,y,z)||1);
  hits[offset]=x*scale; hits[offset+1]=y*scale; hits[offset+2]=z*scale; hits[offset+3]=time;
}

const vertexShader = /* glsl */ `
  attribute vec4 dome, field, strike0, strike1, strike2, strike3;
  varying vec4 wave[4];
  varying vec3 surface, viewRay;
  varying vec4 state;
  void main(){
    surface=position;
    vec3 p=dome.xyz+position*vec3(dome.w,field.x,dome.w);
    viewRay=cameraPosition-p;
    state=vec4(dome.w/field.x,field.yzw);
    wave[0]=strike0; wave[1]=strike1; wave[2]=strike2; wave[3]=strike3;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`;

const fragmentShader = /* glsl */ `
  uniform float time;
  varying vec3 surface, viewRay;
  varying vec4 state, wave[4];
  float gaussian(float x){ return exp2(-x*x); }
  void main(){
    vec3 p=normalize(surface);
    vec3 n=normalize(p*vec3(1.,state.x,1.));
    float mu=abs(dot(n,normalize(viewRay)));
    float fresnel=1.-min(mu,1.);
    float nearEdge=pow(fresnel,5.);
    float phase=p.y*7.+dot(p.xz,vec2(1.41,2.34))+state.z-time*1.3;
    // Thin silver leading edge with a low intensity blue falloff. The
    // ground termination is feathered, leaving the contact shadows visible.
    float scatter=.87+.13*cos(phase);
    float fade=state.w>0. ? smoothstep(-.42,-.23,p.y) : 1.;
    vec3 radiance=vec3(.14,.44,.88)*(.021+.64*nearEdge)*state.y*scatter;
    radiance+=vec3(.66,.82,1.)*pow(fresnel,15.)*state.y*.53;
    #ifndef DISTANT_FIELD
    float px=length(fwidth(p));
    float width=.019+min(.048,px*.67);
    radiance+=vec3(.11,.49,.9)*gaussian((mu-.168)/width)*state.y*.28*scatter;
    #endif
    // A shock front runs tangentially down the field. Its hot inner
    // reflection cools to blue before the trailing rarefaction fades out.
    for(int i=0;i<4;i++){
      vec4 hit=wave[i];
      if(hit.w>=1.) continue;
      float reach=max(.01,length(hit.xyz));
      float angle=acos(clamp(dot(p,hit.xyz)/reach,-1.,1.))/reach;
      float life=(1.-hit.w)*sqrt(reach);
      float d=angle-(.056+2.64*hit.w*(1.43-.43*hit.w));
      float flash=gaussian(angle*6.1)*gaussian(hit.w*7.);
      #ifndef DISTANT_FIELD
      // Vary the delay across the wavefront. The pulse moves over
      // the curved field, leaving a pair of narrow refracted crests.
      float shear=sin(p.y*27.+p.x*19.+phase)*sin(p.z*28.-p.y*13.-hit.w*7.);
      d+=shear*.027*smoothstep(.05,.33,angle);
      #endif
      float fan=gaussian(d*5.2);
      float front=gaussian(d*18.);
      #ifndef DISTANT_FIELD
      float ripple=gaussian((d+.099+shear*.013)*38.)+gaussian((d+.218)*37.)*.46;
      float sharp=gaussian(d/(.012+min(px,.044)));
      radiance+=vec3(.26,.67,1.24)*(ripple*.37+sharp*1.24)*life*life*(1.+shear*.29);
      #endif
      radiance+=(vec3(.065,.37,1.09)*(fan*.21+front*.76)+vec3(1.35,1.8,2.28)*flash)*life*life;
    }
    gl_FragColor=vec4(radiance*fade*(gl_FrontFacing?1.:.24),1.);
  }`;

const capacity=128, stride=24;
class ShellBatch {
  readonly stream=new T.InstancedInterleavedBuffer(new Float32Array(capacity*stride),stride);
  readonly geometry=new T.InstancedBufferGeometry();
  readonly mesh:T.Mesh;
  count=0;
  constructor(material:T.ShaderMaterial, around:number, rows:number) {
    const surface=new T.SphereGeometry(1,around,rows);
    this.geometry.setIndex(surface.index);
    this.geometry.setAttribute('position',surface.attributes.position);
    this.stream.setUsage(T.DynamicDrawUsage);
    for(const [j,key] of ['dome','field','strike0','strike1','strike2','strike3'].entries()){
      this.geometry.setAttribute(key,new T.InterleavedBufferAttribute(this.stream,4,j*4));
    }
    this.mesh=new T.Mesh(this.geometry,material);
    this.mesh.name='deflector';
    this.mesh.visible=false;
    this.mesh.renderOrder=9;
    this.mesh.frustumCulled=false;
  }
  flush(){
    this.mesh.visible=this.count>0;
    this.geometry.instanceCount=this.count;
    if(this.count){
      this.stream.clearUpdateRanges();
      this.stream.addUpdateRange(0,this.count*stride);
      this.stream.needsUpdate=true;
    }
  }
}

// Additive fields can share a transparent draw. Keep a coarse sphere for
// tiny units and a smooth contour for the hero camera. Each page owns its
// buffer, so a surge of shielded units never reallocates a live GL buffer.
export class ShieldPool {
  readonly group=new T.Group();
  private readonly batches:ShellBatch[][]=[[],[],[]];
  private readonly cursor=[0,0,0];
  private readonly time={value:0};
  private readonly materials=[true,false].map(distant=>new T.ShaderMaterial({
    vertexShader,fragmentShader,defines:distant?{DISTANT_FIELD:1}:{},
    transparent:true,depthWrite:false,...additiveLight,
    side:T.DoubleSide,forceSinglePass:true,toneMapped:false,uniforms:{time:this.time},
  }));
  constructor(){ this.group.name='shields'; }
  begin(){
    this.cursor.fill(0);
    for(const pages of this.batches)for(const page of pages)page.count=0;
  }
  add(x:number, y:number, z:number, rig:ShieldFit, pixels:number, glow:number, id:number, time:number, hits?:number[]) {
    this.time.value=time;
    const radius=shieldRadius(rig), px=radius*pixels;
    const tier=px<24?0:px<92?1:2;
    const pages=this.batches[tier], i=Math.floor(this.cursor[tier]++/capacity);
    let page=pages[i];
    if(!page){
      page=new ShellBatch(this.materials[tier?1:0],[16,32,64][tier],[10,18,36][tier]);
      pages.push(page);
      this.group.add(page.mesh);
    }
    const k=page.count++*stride, a=page.stream.array;
    a[k]=x; a[k+1]=y+shieldCenter(rig); a[k+2]=z; a[k+3]=radius;
    a[k+4]=shieldHeight(rig); a[k+5]=glow; a[k+6]=(id*2.39)%37; a[k+7]=rig.flying?0:1;
    for(let o=0;o<16;o+=4) {
      const j=k+8+o;
      const t=hits?(time-hits[o+3])/.8:1;
      if(!hits || t>=1 || t<0){a[j+3]=1; continue;}
      a[j]=hits[o]; a[j+1]=hits[o+1]; a[j+2]=hits[o+2]; a[j+3]=t;
    }
  }
  end(){
    for(const pages of this.batches)for(const page of pages)page.flush();
  }
  dispose(){
    for(const pages of this.batches)for(const page of pages)page.geometry.dispose();
    for(const material of this.materials)material.dispose();
    this.group.clear();
  }
}
