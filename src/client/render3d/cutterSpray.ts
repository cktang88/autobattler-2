import * as T from 'three';
import { additiveLight } from './additiveLight.ts';
import { uploadPrefix } from './upload.ts';

// Steel droplets travel on separate ballistic paths. A cooler, fast jet
// shears off the collimator. The time and point of impact come from the
// beam, so there is no new burst (or new emitter) on each damage tick.
const vertex = /* glsl */ `
attribute vec4 iGun, iPlate, iTwin, iPhase;
uniform float uPxK;
varying vec2 vUv;
varying vec3 vFlux;
varying float vKind;

float hash(float id) {
  vec3 h=fract(vec3(id)*vec3(.1031,.103,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}
void main() {
  vec3 a=iGun.xyz, b=iPlate.xyz;
  float charge=iGun.w, size=iPhase.w;
  float time=iPlate.w, tail=iTwin.w, power=iPhase.y;
  vec3 delta=b-a;
  float range=length(delta);
  vec3 d=delta/max(.001,range);
  vec3 crosswind=range>.001 && abs(d.y)<.999 ? normalize(vec3(-d.z,0.,d.x)) : vec3(1.,0.,0.);
  vec3 rise=cross(crosswind,d);
  float id=position.z, seed=iPhase.x*67.+id;
  float u=position.x, v=position.y;
  vec3 from, to;
  float width;
  vec3 flux;
  vUv=position.xy;
  vKind=0.;
  if ((id>=0. && tail<0.) || (size<.7 && (id>14. || id< -1.5)) ||
      (id== -1. && length(iTwin.xyz-a)<.00003)) {
    // A shield has no molten metal. A small focus laser still has two
    // real collimators but only throws a small amount of hot material.
    gl_Position=vec4(2.,2.,2.,1.);
    vFlux=vec3(0.);
    return;
  }
  if(id< -1.5) {
    // Long, very soft reflection under the hot column. Evaluate it in
    // the ground plane with depth testing so units occlude it. Air-to-air
    // and nearly vertical shots have no illuminated footprint.
    float h=max(0.,mix(a.y,b.y,u));
    float halfSpan=(1.13+min(1.66,h*.86))*(.86+.21*charge);
    vec3 point=mix(a,b,u)+crosswind*v*halfSpan;
    point.y=.002;
    float relief=1./(1.+.82*h*h);
    float grazing=smoothstep(.23,1.16,length(delta.xz));
    float gain=(.053+.11*charge)*grazing*power*iPhase.z;
    vFlux=vec3(.012,.33,1.)*gain*relief*(1.-smoothstep(2.41,5.,h));
    vKind=2.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
    return;
  } else if(id<0.) {
    // The two pencils start parallel to the real lens axes. Interpolate
    // the offset and its tangent so they flow into the same hot column
    // without a bright elbow, cracks between segments, or a join flash.
    vec3 s=iTwin.xyz-a;
    float gap=length(s);
    float travel=min(.38*range,5.8*gap);
    float x=clamp((u-.13)/.87,0.,1.);
    vec3 p=a+d*(travel*u)+s*(1.-x*x*(3.-2.*x));
    vec3 tangent=d*travel-s*(6.*x*(1.-x)/.87);
    from=p-u*tangent;
    to=p+(1.-u)*tangent;
    // Leave the centre partition dark until the pencil clears the
    // barrel. Shorter paired housings have the closer optical centres.
    float plume=.074+.072*charge;
    width=mix(min(.14*gap,plume),plume,smoothstep(.16,1.42,travel*u))*(1.+.51*x);
    flux=vec3(.19,.65,1.72)*power*1.06*(1.-smoothstep(.63,1.,u));
    vKind=1.;
  } else {
    bool spray=id<66.;
    float r=hash(seed), q=hash(seed+78.3);
    float life = spray ? .21+.38*q : .22+.19*q;
    float phase = time/life+hash(seed+22.);
    float cycle=floor(phase);
    float t=fract(phase), age=t*life;
    float s=seed+cycle*53.;
    float angle=6.283*hash(s+9.);
    float speed=hash(s+81.);
    // Suppress unborn drops on the first frame and stop spawning as
    // soon as the channel releases. Existing hot metal stays airborne.
    float show=step(age,time)*step(tail,age)*step(.01,range);
    float falloff=1.-smoothstep(.29,1.,t);
    if(spray) {
      // Eject toward the source, with a hotter, faster fan above the lip.
      float speedK=(.64+.58*charge)*sqrt(size);
      float cone=(2.88+6.63*speed)*speedK;
      vec3 dir=crosswind*cos(angle)+rise*sin(angle);
      vec3 vel=(-d*(1.35+6.*r)+dir*(.45+1.04*q)*cone+vec3(0.,1.51+4.9*speed,0.))*speedK;
      float t0=max(0.,age-.037-.022*r);
      to=b+vel*age/(1.+.91*age);
      from=b+vel*t0/(1.+.91*t0);
      to.y-=8.1*age*age;
      from.y-=8.1*t0*t0;
      show*=smoothstep(0.,.04,to.y);
      float color=clamp(.26*speed+t,0.,1.);
      vec3 liquid=mix(vec3(6.1,2.84,.58),vec3(3.3,.21,.002),smoothstep(.05,.87,color));
      width=(.024+.037*r)*(.71+.54*charge)*(1.-.52*t);
      show*=smoothstep(.0,.09,.39+charge*.68-id/66.);
      flux=liquid*show*falloff*(1.35+.55*charge);
    } else {
      // Stripped gas leaves a brief, cold streak along the periphery.
      float radius=(.174+.356*t)*(.8+charge);
      vec3 normal=cos(angle)*crosswind+sin(angle)*rise;
      float x=fract(r+time*(.61+speed*.62))*range;
      show*=smoothstep(.04,.87,x)*(1.-smoothstep(range*.85,max(.001,range),x));
      to=a+d*x+normal*radius;
      from=to-d*min(x,.21+.74*q)+normal*.037;
      width=.017+.019*q;
      flux=vec3(.018,.54,2.57)*show*sin(t*3.14159)*power;
    }
  }
  vec3 h=(modelViewMatrix*vec4(from,1.)).xyz;
  vec3 k=(modelViewMatrix*vec4(to,1.)).xyz;
  vec3 p=mix(h,k,u);
  vec2 line=h.xy*k.z-k.xy*h.z;
  vec2 across=vec2(-line.y,line.x)*inversesqrt(max(1.e-14,dot(line,line)));
  float pixel=max(.0001,-p.z*uPxK);
  width*=size;
  float r=max(width,pixel*1.7);
  vFlux=flux*sqrt(clamp(width/r,0.,1.))*iPhase.z;
  p.xy+=across*v*r;
  gl_Position=projectionMatrix*vec4(p,1.);
}
`;

const fragment = /* glsl */ `
varying vec2 vUv;
varying vec3 vFlux;
varying float vKind;
void main(){
  float t=vUv.x, r=vUv.y;
  float core=exp(-r*r*15.);
  float haze=exp(-r*r*4.);
  vec3 light;
  if(vKind>1.5) {
    float fall=smoothstep(.0,.155,t)*(1.-smoothstep(.815,1.,t));
    light=vFlux*fall*(haze*.47+core*.39)*(1.-smoothstep(.61,1.,abs(r)));
  } else if(vKind>.5) {
    light=vFlux*(haze*.49+core)+vec3(vFlux.b)*exp(-r*r*47.)*.62;
  } else {
    float tail=smoothstep(0.,.79,t)*(1.-smoothstep(.8,1.,t));
    light=vFlux*(core+.29*haze)*tail;
  }
  gl_FragColor=vec4(light,1.);
}
`;

// A shared batch, no per-beam draw loop. Capacity exceeds the number of
// active capital guns on a full board. The base shaft never depends on it.
const MAX=128;
export class CutterSpray {
  private geometry=new T.InstancedBufferGeometry();
  private streams=['iGun','iPlate','iTwin','iPhase'].map(key=>{
    const buf=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4).setUsage(T.DynamicDrawUsage);
    this.geometry.setAttribute(key,buf);
    return buf;
  });
  readonly mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>;
  private count=0;
  constructor(pixel:{value:number}) {
    const vertices:number[]=[], indices:number[]=[];
    for(let j=-2;j<0;j++) {
      // Shared edges keep the curved pencil watertight from either side.
      const steps=j===-2 ? 4 : 8;
      for(let k=0;k<=steps;k++){
        const i=vertices.length/3;
        vertices.push(k/steps,-1,j,k/steps,1,j);
        if(k>0)indices.push(i-2,i,i+1,i-2,i+1,i-1);
      }
    }
    for(let j=0;j<88;j++) {
      const i=vertices.length/3;
      vertices.push(0,-1,j,1,-1,j,1,1,j,0,1,j);
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    const g=this.geometry;
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setIndex(indices);
    g.instanceCount=0;
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({
      uniforms:{uPxK:pixel}, vertexShader:vertex,fragmentShader:fragment,
      ...additiveLight,transparent:true,depthWrite:false,toneMapped:false,
      side:T.DoubleSide,forceSinglePass:true,
    }));
    this.mesh.name='cutter-spray';
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=10;
    this.mesh.visible=false;
  }
  add(a:T.Vector3,b:T.Vector3,twin:T.Vector3,charge:number,time:number,tail:number,seed:number,shaft:number,hdr:number,size:number,shield=false) {
    if(this.count>=MAX)return;
    const i=this.count++;
    const [source,impact,other,phase]=this.streams;
    source.setXYZW(i,a.x,a.y,a.z,charge);
    impact.setXYZW(i,b.x,b.y,b.z,time);
    other.setXYZW(i,twin.x,twin.y,twin.z,shield?-1:tail);
    phase.setXYZW(i,seed,shaft,hdr,size);
  }
  flush(){
    this.geometry.instanceCount=this.count;
    this.mesh.visible=this.count>0;
    if(this.count)for(const b of this.streams)uploadPrefix(b,this.count);
    this.count=0;
  }
  dispose(){this.mesh.material.dispose();this.geometry.dispose();}
}
