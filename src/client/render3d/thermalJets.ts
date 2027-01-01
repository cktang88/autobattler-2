import * as T from 'three'
import type {Fx3D, Ramp} from './fx3d.ts'
import {uploadPrefix} from './upload.ts'
import {gasScale} from './ordnance.ts'
import {HeightBinding, surfaceGLSL, type FieldSurface} from './fieldSurface.ts'
import {surfacePlane} from './battleResidue.ts'

// Fuel packets are 100 or 150 ms apart. Connect adjacent samples of the
// same stream, then let the last parcel break free as the valve closes.
// Siege plasma uses the same batch to draw the shearing gas behind its
// much denser, magnetically confined head.
const capacity=768
// The fourth iEnds channel is free on plasma, including the spill
// projected below it. Keep each head and its wake on the same draw.
const siege=0, bolt=1, pulse=2
type Spectrum=typeof siege|typeof bolt|typeof pulse
const vertex=/* glsl */`
  ${surfaceGLSL}
  attribute vec4 iFrom, iTo, iFlow, iEnds;
  uniform float uPxK;
  varying vec4 plume;
  varying vec4 params;
  varying vec4 ends;
  varying float altitude;
  void main(){
    vec3 a=iFrom.xyz,b=iTo.xyz;
    vec3 ray=b-a;
    float len=max(.0001,length(ray));
    vec3 axis=ray/len;
    float t=position.x;
    vec3 p=mix(a,b,t);
    if(iFlow.w>1.5)p=a;
    float radius=mix(iFrom.w,iTo.w,t);
    vec3 view=cameraPosition-p;
    float w=max(radius,1.68*uPxK*length(view));
    vec3 lateral=cross(axis,view);
    lateral=iFlow.w<-.5 ? normalize(vec3(-axis.z,0.,axis.x)) :
      length(lateral)<.00001 ? vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x) : normalize(lateral);
    // Overlap only the joined ends. Never extend behind the bore.
    float offset=(t*max(0.,iEnds.y)-(1.0-t)*iEnds.x)*.078;
    p+=axis*offset*len+lateral*position.y*w;
    if(iFlow.w>1.5)p+=normalize(cross(view,lateral))*(t*2.-1.)*w;
    plume=vec4(t+offset,position.y,mix(iFlow.x,iFlow.y,t+offset),sqrt(radius/w));
    params=vec4(iFlow.zw,iEnds.zw);
    // Roll a wide front back over roughly one local diameter. Leave
    // the start of even a very short pulse seated against the lip.
    ends=vec4(iEnds.xy,clamp(1.78*iTo.w/len,.36,.84),radius);
    float terrain=groundHeight(p.xz);
    if(iFlow.w<-.5 && fieldExtent.x>0.){
      // A reflection can straddle several faces of a crest. Keep it
      // just above the interpolated surface across the whole strip.
      float cell=.25*max(len,2.*radius);
      p.y+=terrain+min(.037,cell*(.006+.004*cell));
    }
    altitude=p.y-terrain;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`
const fragment=/* glsl */`
  uniform sampler2D uNoise;
  uniform float uTime, uPower;
  varying vec4 plume;
  varying vec4 params;
  varying vec4 ends;
  varying float altitude;
  void main(){
    float t=plume.x,y=plume.y,d=plume.z;
    float seed=params.x;
    vec3 rgb;
    float alpha;
    if(params.y<-1.5){
      // An expanding patch follows the low projectile. It vanishes at
      // altitude and is depth-tested against the plate and the terrain.
      vec2 uv=vec2(t*2.-1.,y);
      float dist=dot(uv,uv);
      float scatter=texture2D(uNoise,uv*.33+seed).r;
      rgb=params.w>1.5 ? vec3(.057,.29,.96) : params.w>.5 ? vec3(.59,.09,.91) : vec3(.12,.49,.88);
      alpha=params.z*max(0.,exp(-4.82*dist)-.009)*(.82+.27*scatter);
    }else if(params.y<-.5){
      // Project the *stream*, not a chain of camera-facing point flares,
      // onto the runway. Depth hides the spill under hulls and treads.
      float density=mix(params.z,params.w,t);
      float along=mix(smoothstep(0.,.7,t),smoothstep(-.078,.078,t),ends.x);
      along*=mix(1.-smoothstep(.2,1.,t),1.-smoothstep(.922,1.078,t),max(0.,ends.y));
      float flutter=texture2D(uNoise,vec2(.16*d-uTime*1.07,y*.16+seed)).r;
      alpha=density*along*(.64+.35*flutter)*max(0.,exp(-4.8*y*y)-.009);
      rgb=vec3(.74,.192,.018);
    }else if(params.y<.5){
      // Two flow speeds. A dense fast liquid core burns out inside the
      // slower, expanding turbulent sheath. Warm the mix downstream.
      float heat=1.-smoothstep(.26,5.6,d);
      float jet=smoothstep(.12,1.3,d);
      vec2 u=vec2(d*.193-uTime*1.95,y*.22+seed);
      // A fine liquid jet breaks into longer folds than sticky gel.
      // Cross the noise at a shallow angle so a long spray cannot
      // repeat the same crest at every texture wrap.
      if(params.w<.5)u=vec2(.077*d-1.54*uTime+seed*1.31,
                             .214*y+seed+.027*d-.36*uTime);
      float curl=texture2D(uNoise,u+vec2(0.,uTime*.56)).r-.5;
      float roll=texture2D(uNoise,u*1.85+vec2(uTime*.88,curl*.43)).r;
      float grain=texture2D(uNoise,vec2(d*.81-uTime*8.+2.1*seed,y*.95+roll*.55+seed)).r;
      float v=y+jet*(curl*.48+(roll-.5)*.23);
      float density=1.-abs(v)*1.21+jet*(.8*curl+.39*(grain-.5)+.32*(roll-.5));
      // The pressurised core remains attached. Air penetrates the
      // slower outer flame, leaving gaps between the hot pockets.
      float air=(1.-params.w)*smoothstep(.74,6.3,d);
      // A broad, high-mass pour resists atomisation longer. Preserve a
      // sliver of hot moving fuel along the pressure axis of a fine spray.
      float mass=(1.-params.w)*smoothstep(.42,.84,ends.w);
      density+=mass*.22*jet*(1.-abs(v));
      air*=1.-mass;
      air*=.27+.73*smoothstep(.01,.28,abs(v));
      float pocket=smoothstep(-.24,.24,curl+.45*(roll-.5));
      density-=air*(.06+.31*(1.-pocket));
      float flame=smoothstep(.16,.61,density);
      float temp=clamp(.23*heat+.72*density+.28*(grain-.55),0.,1.);
      vec3 orange=mix(vec3(.28,.014,.002),vec3(1.96,.24,.013),smoothstep(.23,.77,temp));
      vec3 body=mix(orange,vec3(3.2,1.1,.12),smoothstep(.7,1.,temp));
      float white=(1.-smoothstep(.02,.14+heat*.123,abs(v)))*heat;
      rgb=mix(body,vec3(3.8,2.47,.76),white);
      rgb=mix(vec3(.49,1.64,3.8),rgb,smoothstep(.025,.37,d));
      alpha=(.22+.66*flame+.1*white)*smoothstep(.02,.3,density);
      alpha*=1.-air*(.12+.47*(1.-pocket));
      if(params.w>.5){
        // A viscous stream keeps a bright tendon inside a torn
        // envelope. The flame folds back into the slower red edges.
        float reach=smoothstep(.11,1.47,d);
        float eddy=.68*curl+.65*(roll-.5)+.46*(grain-.5);
        float twist=abs(v+reach*(.33*eddy+.2*(grain-.5)));
        float streak=exp(-twist*twist*(22.+30.*roll));
        float pockets=smoothstep(-.26,.22,eddy+.29-.83*twist);
        float veil=smoothstep(.0,.49,.69-abs(v)+1.24*eddy);
        vec3 gel=mix(vec3(.32,.01,.002),vec3(2.34,.35,.016),pockets);
        gel+=vec3(1.02,.34,.024)*max(0.,2.8*eddy+.49-.67*twist);
        gel+=vec3(1.94,1.18,.29)*streak*(.6+.5*grain);
        rgb=mix(rgb,gel,smoothstep(.09,.76,d));
        alpha=mix(alpha,max(.85*streak,veil*(.32+.56*pockets)),reach);
        // Erode the front of the rolling head so the last cross-section
        // can't stamp the end of the strip onto the target.
        float wash=(.2+.15*grain)*abs(v)-.11*eddy;
        alpha*=mix(1.-smoothstep(.59,1.,t+wash),1.,abs(ends.y));
      }
      // Start at the bore on a live stream. A detached parcel has a
      // longer trailing taper, so the jet visibly clears after shutoff.
      float root=params.z>.5?smoothstep(-.065,.053,t):smoothstep(.0,.33,t);
      alpha*=mix(root,smoothstep(-.078,.078,t),ends.x);
      // Round only the leading free surface. The centre outruns the
      // slower turbulent skirt. Internal joins and plate contacts keep
      // their pressure, without a new taper on every packet.
      if(ends.y<0.)alpha*=1.-smoothstep(.94,1.08,t+.11*abs(v)-.04*curl);
      else if(ends.y>.5)alpha*=1.-smoothstep(.922,1.078,t);
      else if(params.w>.5)alpha*=1.-smoothstep(.64,1.,t);
      else{
        float fold=.94*v*v+.12*abs(v)+jet*(.24*(grain-.5)+.15*curl+.13*(roll-.5));
        alpha*=smoothstep(.015,.81,(1.-t)/ends.z-max(0.,fold));
      }
      alpha*=1.-smoothstep(.71,1.,abs(y));
      // Feather the skirt of a low spray before the runway slices the
      // camera-facing ribbon. Retain its independent ground reflection.
      alpha*=smoothstep(.002,.07+.06*grain,altitude);
    }else if(params.w>1.5 && params.y<1.5){
      // Moving breakdown channels. Both branches stay on the same
      // current path and converge just behind the dense core.
      vec2 path=vec2(1.13*d+seed-uTime*2.7,.8*seed);
      float curl=texture2D(uNoise,path).r-.5;
      float kink=texture2D(uNoise,path*4.82+curl*.14).r-.5;
      float fade=1.-t;
      float center=(.72*curl+.41*kink)*fade;
      float branch=(.25+.12*curl+.088*kink)*sin(t*4.31+seed-uTime*21.)*fade;
      float edge=abs(abs(y-center)-abs(branch));
      float aa=min(.115,.32*fwidth(y));
      float filament=1.-smoothstep(.0,.052+aa,edge);
      float sheath=exp(-14.*(y-center)*(y-center));
      float cloud=exp(-4.9*y*y);
      rgb=vec3(.014,.073,.71)*cloud+vec3(.024,.29,1.71)*sheath;
      rgb+=mix(vec3(.38,1.17,3.3),vec3(1.33,2.22,3.62),t)*filament;
      alpha=(.17*cloud+.34*sheath+.69*filament)*smoothstep(.0,.37,t)*(.47+.53*t);
      alpha*=1.-.78*smoothstep(.83,1.,t);
      alpha*=1.-smoothstep(.69,.98,abs(y));
    }else if(params.w>.5 && params.y<1.5){
      // The fast dart entrains a violet sheath. Two current sheets
      // separate from its neck, then fray and cool towards the tail.
      float wake=1.-t;
      vec2 uv=vec2(d*.82+seed-uTime*2.6,y*.39+seed);
      float n=texture2D(uNoise,uv).r-.5;
      float f=texture2D(uNoise,uv*2.87+n*.39).r-.5;
      float v=y+(n*.68+f*.38)*wake;
      float edge=.15+.27*wake+.11*f;
      float sheet=exp(-178.*(abs(v)-edge)*(abs(v)-edge));
      float hot=exp(-v*v*(39.+66.*wake));
      float mist=exp(-v*v*4.2);
      float flow=smoothstep(0.,.64,t)*(.43+.57*t);
      float tuft=smoothstep(-.45,.32,f+n*.43);
      rgb=vec3(.32,.037,1.67)*mist+vec3(1.37,.15,2.6)*sheet*tuft;
      rgb+=mix(vec3(.89,.29,2.72),vec3(3.32,2.01,4.59),t*t)*hot;
      alpha=flow*(.32*mist+.77*hot+.41*tuft*sheet)*(1.-smoothstep(.68,.98,abs(y)));
    }else if(params.y<1.5){
      // A pair of unstable helical current sheets wrap the compressed
      // core. Texture phase travels with the round, never the camera.
      float phase=d*8.4+uTime*17.+seed;
      vec2 uv=vec2(d*.48+uTime*1.24+seed,y*.35);
      float n=texture2D(uNoise,uv).r-.5;
      float f=texture2D(uNoise,uv*3.8+n*.5).r-.5;
      float v=y+(n*.61+.29*f)*(1.-.8*t);
      float arc=abs(abs(v)-abs(sin(phase+f+1.71*n))*(.13+.27*t));
      float corona=(1.-smoothstep(.0,.19,arc))*smoothstep(-.41,.28,f+.07);
      float center=exp(-v*v*25.);
      float rim=exp(-v*v*3.);
      rgb=vec3(.0,.11,.57)*rim+vec3(.042,.86,1.79)*corona+vec3(.24,1.08,1.98)*center;
      alpha=smoothstep(0.,.61,t)*(.24*rim+.57*center+.39*corona)*(.59+.41*t);
      alpha*=1.-smoothstep(.76,1.,abs(y));
    }else if(params.w>1.5){
      // EMP breaks down the air along a charged front. Leave openings
      // in the blue corona instead of a uniform opaque sphere.
      vec2 st=vec2(2.*t-1.,y);
      vec2 uv=st*.29+vec2(seed-uTime*.49,uTime*.37);
      float n=texture2D(uNoise,uv).r-.5;
      float k=texture2D(uNoise,uv*3.7+n*.17).r-.5;
      vec2 p=st*vec2(1.28+.29*st.x,1.62);
      float radius=length(p);
      float r=radius+.18*n+.087*k;
      float aa=min(.146,.33*fwidth(r));
      float front=1.-smoothstep(.0,.06+aa,abs(r-.73));
      float filament=1.-smoothstep(.0,.04+aa,abs(radius-.74+n*.64+k*.23));
      float channel=(front+.71*filament)*smoothstep(-.28,.27,k+n+st.x*.24);
      // Concentrate energy near the axis at inspection distances.
      // Preserve the integrated glow of a subpixel bolt overhead.
      float resolved=1.-smoothstep(.082,.25,fwidth(st.y));
      float core=exp(-mix(9.28,21.3,resolved)*dot(p,p));
      float limb=exp(-7.68*(r-.49)*(r-.49));
      float glow=exp(-3.44*dot(p,p));
      rgb=vec3(.008,.092,.92)*limb+vec3(.039,.18,1.18)*glow;
      rgb+=vec3(2.38,3.77,5.24)*core+vec3(.67,1.57,3.07)*channel;
      rgb*=mix(1.92,1.,resolved);
      alpha=(.52*glow+.19*limb+.87*channel+.39*core)*(1.-smoothstep(.71,.975,length(st)));
    }else{
      // A tight leading shock followed by an asymmetric mixing layer.
      // Leave a narrow cool-coloured limb around the white-hot centre.
      vec2 st=vec2(2.*t-1.,y);
      vec2 uv=st*.26+vec2(seed+uTime*.93,uTime*.16);
      float n=texture2D(uNoise,uv).r-.5;
      float f=texture2D(uNoise,uv*2.86+n*.2).r-.5;
      // The lighter bolt has a longer white pinch with a narrow
      // violet bow. Its tip compresses in the direction of flight.
      bool bolt=params.w>.5;
      vec2 p=st*(bolt ? vec2(1.27+.47*st.x,2.39) : vec2(1.56,2.05));
      float r=length(p)+(n*.49+f*.24)*(.57-.36*st.x);
      float front=length(p+vec2(.25,0.))+.095*f+.045*n;
      float bow=exp(-21.*abs(front-1.32))*smoothstep(.06,.44,t-.31);
      float density=1.-smoothstep(.4,1.27,r);
      float pinch=1.-smoothstep(.23,.82,r);
      float hot=exp(-r*r*6.42);
      float filaments=smoothstep(.09,.26,abs(.4*n+f));
      rgb=mix(vec3(.024,.27,1.12),vec3(.13,1.26,2.14),pinch);
      rgb+=vec3(1.74,1.53,.81)*hot+vec3(.11,.72,1.81)*bow;
      if(bolt){
        rgb=mix(vec3(.33,.028,1.52),vec3(1.32,.26,2.87),pinch);
        rgb+=vec3(2.76,3.88,2.13)*hot+vec3(1.57,.52,3.73)*bow;
      }
      rgb*=1.-.46*filaments*(1.-hot);
      alpha=max(density,.81*bow)*(1.-smoothstep(.69,.99,length(st)));
    }
    alpha*=plume.w;
    if(alpha<.005)discard;
    gl_FragColor=vec4(rgb*uPower,clamp(alpha,.0,1.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb*=alpha;
    if(params.y<-.5)gl_FragColor.a=0.;
  }`

class Packet {
  x=0; y=0; z=0; distance=0; age=0; width=0
  sx=0; sy=0; sz=0; start=0; inlet=0; spread=1
  gel=false; caught=false; dx=0; dy=0; dz=0
  next?:Packet
}

class Contact {
  x=0; y=0; z=0; dx=0; dz=0; until=0; inset=0
  plate?:T.Vector3
}

// Droplets fan across the target, but the core of a sustained jet is
// continuous. Aim that core from the outlet, rather than steering only
// the last few centimetres sideways after a dispersed packet.
function guidePacket(p:Packet, hit:Contact) {
  const d=p.distance
  const x=hit.x-p.x+d*p.dx, y=hit.y-p.y+d*p.dy, z=hit.z-p.z+d*p.dz
  const length=Math.hypot(x,y,z)
  if(length<=d || x*p.dx+y*p.dy+z*p.dz<.91*length || x*hit.dx+z*hit.dz<.55*length)return
  // Only the advancing front can react to a new plate contact. Rotating
  // the released end about the old muzzle teleports fuel already in flight.
  const k=.86*Math.min(1,d/2)
  const dx=(x/length-p.dx)*k, dy=(y/length-p.dy)*k, dz=(z/length-p.dz)*k
  p.x+=d*dx; p.y+=d*dy; p.z+=d*dz
  p.dx+=dx; p.dy+=dy; p.dz+=dz
}

const attr=()=>new T.InstancedBufferAttribute(new Float32Array(4*capacity),4).setUsage(T.DynamicDrawUsage)
// Hold the real injector diameter. Heat changes the downstream cone,
// never the opening at the valve or the position of a parcel.
const width=(d:number,bore:number,expansion:number)=>
  Math.min(1.09*expansion,bore*.93+d*(.107+.014*Math.sqrt(d))*expansion)
const spill=(y:number,w:number)=>.28*Math.min(.8,w)*Math.max(0,1-y*.46)
const fuelSpread=(moduleId:string)=>moduleId==='flamer'?.36:moduleId==='napalm'?.66:1

// The gel valve pulses every three ticks. A 100 ms tail would detach
// before its next packet. Flight and ribbon assembly must agree about
// which liquid is still in contact with the moving outlet.
export const onNozzle=(age:number, distanceSq:number, gel:boolean)=>
  age<(gel?.178:.138) && distanceSq<5.3

export class ThermalJets {
  surface:FieldSurface|null=null
  private geo=new T.InstancedBufferGeometry()
  private from=attr()
  private to=attr()
  private flow=attr()
  private ends=attr()
  private pool:Packet[]=[]
  private count=0
  private size=0
  private streams=new Map<number,Packet>()
  private contacts=new Map<number,Contact>()
  private now=0
  readonly mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>

  constructor(noise:T.Texture,pixel:{value:number},heights=new HeightBinding()){
    const plane=surfacePlane(2,4).scale(.5,1,1).translate(.5,0,0)
    this.geo.setAttribute('position',plane.attributes.position)
    this.geo.index=plane.index
    this.geo.setDrawRange(0,6)
    this.geo.setAttribute('iFrom',this.from)
    this.geo.setAttribute('iTo',this.to)
    this.geo.setAttribute('iFlow',this.flow)
    this.geo.setAttribute('iEnds',this.ends)
    const material=new T.ShaderMaterial({
      uniforms:{...heights.uniforms,uNoise:{value:noise},uTime:{value:0},uPower:{value:1},uPxK:pixel},
      vertexShader:vertex,fragmentShader:fragment,
      transparent:true,depthWrite:false,side:T.DoubleSide,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    })
    material.forceSinglePass=true
    this.mesh=new T.Mesh(this.geo,material)
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=7
    this.clear()
  }

  // Capture by value. The view's muzzle scratch vector is reused for
  // every round, and swap-removal can reorder a stream from frame to frame.
  packet(key:number,age:number,d:number,bore:number,x:number,y:number,z:number,
      dx:number,dy:number,dz:number,muzzle?:T.Vector3|null,spread=1,gel=false,stop=Infinity,expansion=1){
    if(this.count>=capacity)return
    // Clip just the part of this moving ribbon that crossed the shield.
    // Its tail still advances, including after the valve shuts.
    const length=Math.min(d,gel?1.7:1.47)
    if(d-length>=stop)return
    const p=this.pool[this.count]??=new Packet()
    this.count++
    p.caught=d>=stop
    const excess=p.caught?d-stop:0
    p.x=x-excess*dx; p.y=y-excess*dy; p.z=z-excess*dz
    p.distance=d-excess; p.age=age; p.spread=spread; p.width=width(p.distance/spread,bore,expansion)*spread
    p.gel=gel; p.dx=dx; p.dy=dy; p.dz=dz
    if(muzzle && onNozzle(age,muzzle.distanceToSquared(temp.set(x,y,z)),gel)){
      p.sx=muzzle.x;p.sy=muzzle.y;p.sz=muzzle.z;p.start=0
    }else{
      p.sx=x-length*dx;p.sy=y-length*dy;p.sz=z-length*dz;p.start=d-length
    }
    p.inlet=width(p.start/spread,bore,expansion)*spread
    let prev:Packet|undefined,cur=this.streams.get(key)
    while(cur && (cur.age<age || (cur.age===age && cur.distance<d))){
      prev=cur
      cur=cur.next
    }
    p.next=cur
    if(prev)prev.next=p
    else this.streams.set(key,p)
  }

  plasma(x:number,y:number,z:number,dx:number,dy:number,dz:number,r:number,length:number,seed:number,spectrum:Spectrum=siege){
    if(this.size===capacity || length<.01)return
    const i=this.size++
    this.from.setXYZW(i,x-dx*length,y-dy*length,z-dz*length,r*1.32)
    this.to.setXYZW(i,x,y,z,r*1.97)
    this.flow.setXYZW(i,length,0,seed,1)
    this.ends.setXYZW(i,0,0,1,spectrum)
  }

  head(x:number,y:number,z:number,dx:number,dy:number,dz:number,r:number,seed:number,spectrum:Spectrum=siege){
    if(this.size===capacity)return
    const i=this.size++
    this.from.setXYZW(i,x,y,z,r*1.96)
    this.to.setXYZW(i,x+dx,y+dy,z+dz,r*1.96)
    this.flow.setXYZW(i,0,0,seed,2)
    this.ends.setXYZW(i,0,0,0,spectrum)
  }

  /** A direct strike may consume all fuel between two draws. Seat only
   * the missing interval, never a second jet or a backward stream. */
  pointBlank(key:number,tip:T.Vector3,axis:T.Vector3,plate:T.Vector3,bore:number,moduleId:string){
    if(this.streams.has(key))return
    const d=temp.subVectors(plate,tip).length()
    if(d<=.05 || d>2.7 || temp.dot(axis)<.97*d)return
    this.contact(key,plate.x,plate.y,plate.z,axis.x,axis.z,0,plate)
    this.packet(key,0,0,bore,tip.x,tip.y,tip.z,axis.x,axis.y,axis.z,tip,fuelSpread(moduleId),moduleId==='napalm')
  }

  contact(key:number,x:number,y:number,z:number,dx:number,dz:number,inset=0,plate?:T.Vector3,frameDt=0){
    let point=this.contacts.get(key)
    if(!point)this.contacts.set(key,point=new Contact())
    point.x=x;point.y=y;point.z=z;point.dx=dx;point.dz=dz
    point.inset=inset
    point.plate=plate
    // The event is reported before this frame advances the effect
    // clock. Counting from the previous flush drops a tick at 20 Hz.
    point.until=this.now+frameDt+.163
  }

  flush(time:number,hdr:number){
    this.now=time
    if(this.contacts.size)for(const [key,p] of this.contacts)if(time>p.until)this.contacts.delete(key)
    for(const [key,first] of this.streams){
      const seed=(key*.381966)%1
      const target=this.contacts.get(key)
      if(target?.plate){
        // Follow the same mesh between simulation ticks. Never keep
        // the valve open past the lifetime of the actual fuel packets.
        target.x=target.plate.x;target.y=target.plate.y;target.z=target.plate.z
        for(let p:Packet|undefined=first;p;p=p.next)if(!p.caught)guidePacket(p,target)
      }
      let prev:Packet|undefined
      let lastX=0,lastY=0,lastZ=0
      for(let p:Packet|undefined=first;p&&this.size<capacity;p=p.next){
        const next=p.next
        // Connect successive pulses only when the stream advances.
        // Swinging onto a new target can place two jets abreast. A link
        // there stretches one texture sample into a straight orange bar.
        const step=next ? next.distance-p.distance : 0
        const gap=next ? (next.x-p.x)**2+(next.y-p.y)**2+(next.z-p.z)**2 : 0
        const joined=!!(next && next.age>p.age && next.age-p.age<.164 &&
          gap<5.6 && step>0 && step*step>.26*gap)
        const x=prev?lastX:p.sx,y=prev?lastY:p.sy,z=prev?lastZ:p.sz
        // Each pair of advancing segments shares a knot, including the
        // first segment out of the nozzle. Relax it toward its neighbours'
        // chord in proportion to actual travel. A short new pulse stays on
        // axis. The nozzle, detached tail and leading surface stay put.
        lastX=p.x;lastY=p.y;lastZ=p.z
        if(next && joined && !p.caught){
          const run=Math.sqrt((p.x-x)**2+(p.y-y)**2+(p.z-z)**2)
          const t=run/Math.max(.0001,run+Math.sqrt(gap))
          const blend=.63*Math.min(1,run/.64)
          lastX+=(x+(next.x-x)*t-p.x)*blend
          lastY+=(y+(next.y-y)*t-p.y)*blend
          lastZ+=(z+(next.z-z)*t-p.z)*blend
        }
        const section=(x-lastX)**2+(y-lastY)**2+(z-lastZ)**2>.00001
        const hit=next || p.caught ? undefined : target
        if(hit || section){
          const dist=hit ? Math.hypot(hit.x-lastX,hit.y-lastY,hit.z-lastZ) : 0
          // A broad walker consumes fuel at its footprint. Bridge the
          // remaining distance to the metal only along an active jet.
          const feed=!!hit && dist>.05 && dist<(p.gel?3.14:2.74)+hit.inset &&
            (hit.x-lastX)*hit.dx+(hit.z-lastZ)*hit.dz>.55*dist &&
            (hit.x-lastX)*p.dx+(hit.y-lastY)*p.dy+(hit.z-lastZ)*p.dz>.81*dist
          if(section){
            const i=this.size++
            this.from.setXYZW(i,x,y,z,prev?.width??p.inlet)
            this.to.setXYZW(i,lastX,lastY,lastZ,p.width)
            // A fine jet leaves its pilot and breaks up over a shorter
            // distance. Keep the actual parcel positions in world space.
            this.flow.setXYZW(i,(prev?.distance??p.start)/p.spread,p.distance/p.spread,seed,0)
            this.ends.setXYZW(i,prev?1:0,p.caught?-1:joined||(feed && this.size<capacity)?1:0,p.start===0?1:0,p.gel?1:0)
          }
          // A close impact can consume the last parcel on the same tick
          // that a new one seats, at zero travel. Keep that exact contact
          // for one feed period, only while the outlet still points at it.
          if(feed && hit && this.size<capacity){
            const j=this.size++
            this.from.setXYZW(j,lastX,lastY,lastZ,p.width)
            this.to.setXYZW(j,hit.x,hit.y,hit.z,Math.min(p.width+.14*dist,1.2*p.spread))
            this.flow.setXYZW(j,p.distance/p.spread,(p.distance+dist)/p.spread,seed,0)
            this.ends.setXYZW(j,section?1:0,-1,section?0:1,p.gel?1:0)
          }
        }
        prev=section && joined?p:undefined
      }
    }
    if(this.count)this.streams.clear()
    this.count=0
    // Reserve capacity for the actual payloads first. Ground reflections
    // use any space left in the same draw and never steal a live segment.
    const submitted=this.size
    for(let i=0;i<submitted && this.size<capacity;i++){
      const x=this.from.getX(i),z=this.from.getZ(i)
      const kind=this.flow.getW(i)
      if(kind!==0 && kind!==2)continue
      const y=Math.max(0,this.from.getY(i)-(this.surface?.height(x,z)??0))
      if(kind===2 && y<3.2){
        const w=this.from.getW(i),size=.38+1.52*w+.63*y
        const strength=.38*Math.min(1,w*2.2)*(1-y/3.2)**2
        const j=this.size++
        this.from.setXYZW(j,x-size,.003,z,size)
        this.to.setXYZW(j,x+size,.003,z,size)
        this.flow.setXYZW(j,0,0,this.flow.getZ(i),-2)
        this.ends.setXYZW(j,0,0,strength,this.ends.getW(i))
      }
      if(kind!==0)continue
      const a=this.to.getX(i),c=this.to.getZ(i)
      const b=Math.max(0,this.to.getY(i)-(this.surface?.height(a,c)??0))
      const w=this.from.getW(i),r=this.to.getW(i)
      if(Math.min(y,b)>2.1 || (a-x)**2+(c-z)**2<.0004)continue
      const j=this.size++
      this.from.setXYZW(j,x,.003,z,.27+w*1.36+y*.81)
      this.to.setXYZW(j,a,.003,c,.27+r*1.36+b*.81)
      this.flow.setXYZW(j,this.flow.getX(i),this.flow.getY(i),this.flow.getZ(i),-1)
      this.ends.setXYZW(j,this.ends.getX(i),this.ends.getY(i),spill(y,w),spill(b,r))
    }
    this.geo.instanceCount=this.size
    this.mesh.visible=this.size>0
    if(!this.size)return
    this.mesh.material.uniforms.uTime.value=time
    this.mesh.material.uniforms.uPower.value=hdr
    uploadPrefix(this.from,this.size)
    uploadPrefix(this.to,this.size)
    uploadPrefix(this.flow,this.size)
    uploadPrefix(this.ends,this.size)
    this.size=0
  }
  clear(){
    this.size=this.count=this.geo.instanceCount=0
    this.streams.clear()
    this.contacts.clear()
    this.now=0
    this.mesh.visible=false
  }
  dispose(){
    this.geo.dispose()
    this.mesh.material.dispose()
  }
}
const temp=new T.Vector3()

const discharge:Ramp=[1.1,3.4,6,.86, .21,1.1,3,.62, .06,.32,.92,0]
const vapour:Ramp=[.46,.67,.8,.35, .26,.35,.43,.25, .22,.32,.42,0]
const pilot:Ramp=[.72,1.6,3,.87, 2,.64,.19,.75, 1,.21,.037,0]
const fuel:Ramp=[3.9,1.13,.095,.73, 2.2,.35,.031,.74, .46,.026,.007,0]
const gelFire:Ramp=[3.3,.76,.042,.75, 1.9,.19,.016,.82, .42,.017,.003,0]
const flash:Ramp=[2.4,.46,.028,.52, 1.7,.24,.016,.27, 1,.03,.003,0]
const melt:Ramp=[4.3,2.3,.68,1, 3.4,.78,.039,.92, 1.46,.08,.003,0]
const smoke:Ramp=[.15,.096,.052,.34, .062,.055,.048,.36, .114,.11,.11,0]
const range=(lo:number,hi:number)=>lo+Math.random()*(hi-lo)

export function projectorFlash(fx:Fx3D,plasma:boolean,x:number,y:number,z:number,
    dx:number,dz:number,axis:T.Vector3|undefined,bore:number,load=plasma?2.12:1.23){
  const {lights,spill,tongue,add,alpha,lodN,windX,windZ}=fx.emitters
  const a=axis?.x??dx,b=axis?.y??0,c=axis?.z??dz
  const r=bore || (plasma?.149:.089)
  const px=x+a*r,py=y+b*r,pz=z+c*r
  // The pilot exits at the physical lip. Additional work appears as
  // a larger, hotter plume and a wider reflection on nearby armor.
  const jet=gasScale(load,plasma?2.12:1.23)
  const h=fx.hdr*jet
  if(!plasma){
    // Pilot lights radiate at the injector lip, not the breech.
    tongue(x,y,z,a,b,c,r*4.7*jet,4.9,.089,pilot,h*.67)
    lights.pulse(fx.eye,px,py,pz,(.76+r*8)*jet,.14,0xff772d,.43*h)
    spill(px,py,pz,(.42+r*7)*jet,.133,flash,h*.21)
    return
  }
  const size=(.48+4.7*r)*jet
  lights.pulse(fx.eye,px,py,pz,2.77*size,.176,0x70d9ff,1.26*h)
  spill(px,py,pz,2.9*size,.195,discharge,h*.14)
  tongue(x,y,z,a,b,c,r*5.6*jet,4.7,.091,discharge,h*.83)
  // The siege coil sheds a larger, longer bloom than the field gun.
  // Keep the short hot component out on the jet. The blue veil then
  // dies back to the unlit aperture as the packet moves away.
  add.emit(px,py,pz,a*r*8,b*r*8,c*r*8,.149,1.26*size,.49*size,0,6,0,9,discharge,h*.67)
  add.emit(px+a*r,py+b*r,pz+c*r,a,b,c,.083,.91*size,.13*size,-2.3,2,0,4,discharge,h*.84)
  // Radial expansion occurs in the plane normal to the actual bore.
  const flat=Math.hypot(a,c),nx=flat?-c/flat:1,nz=flat?a/flat:0
  const n=lodN(12*jet)
  for(let i=0;i<n;i++){
    const t=i*Math.PI*2/n,v=range(1.1,2.7)*jet,u=v*Math.cos(t),w=v*Math.sin(t)
    const vx=nx*u-nz*b*w,vy=flat*w,vz=nz*u+nx*b*w
    const d=range(1.2,4.7)
    add.emit(px,py,pz,a*d+vx,b*d+vy,c*d+vz,range(.088,.25),r*.52,r*.07,0,4,-.7,3,discharge,h)
    if(i%3===0)alpha.emit(px,py,pz,windX+vx*.51+a,vy*.47+.33+b,windZ+vz*.51+c,.49,
      r*1.71,size*.66,w,4,.7,1,vapour)
  }
}

export const boltHue=0xd555ff, pulseHue=0x519bff
const boltFlash:Ramp=[3.95,2.34,5.2,.83, 1.68,.19,3.23,.63, .43,.06,1.21,0]
const pulseFlash:Ramp=[2.38,3.86,5.31,.8, .13,.69,3.4,.51, .06,.19,1.68,0]

/** Unload into the fitted aperture first. The brief reflection follows
 * the forward lip. Its visible afterglow lives on the recoiling optic. */
export function boltRelease(fx:Fx3D,tip:T.Vector3,axis:T.Vector3,bore:number,electrical=false,load=.62){
  const {lights,tongue,add}=fx.emitters
  const jet=gasScale(load,.62)
  // A brief ionised throat and a slower lens falloff. The centre clears
  // the glass before either spreads. Leave the high-energy packet itself
  // to the moving projectile so the crown never looks like a second orb.
  const d=bore*1.14, x=tip.x+d*axis.x,y=tip.y+d*axis.y,z=tip.z+d*axis.z
  const k=(.11+bore*2.6)*jet,h=jet*fx.hdr,ramp=electrical?pulseFlash:boltFlash
  const v=bore*(electrical?4.7:9.8)
  lights.pulse(fx.eye,x,y,z,(.47+bore*9.3)*jet,.108,electrical?pulseHue:boltHue,.87*h)
  add.emit(x,y,z,axis.x*v,axis.y*v,axis.z*v,.107,k*1.7,k*.84,0,6,0,9,ramp,.5*h)
  add.emit(x,y,z,0,0,0,.056,k*1.3,k*.32,2,0,0,4,ramp,.83*h)
  if(electrical)return
  tongue(tip.x,tip.y,tip.z,axis.x,axis.y,axis.z,4.81*bore*jet,4.6,.069,boltFlash,.61*h)
}

/** A compact, high-velocity bolt. The shock opens after the ferrule
 * clears. Its wake ends ahead of the lip, even on a steep shot. */
export function boltFlight(fx:Fx3D,x:number,y:number,z:number,dx:number,dy:number,dz:number,
    distance:number,bore:number,seed:number,age:number,expansion=1){
  const open=Math.min(1,distance/(.17+1.96*bore))
  const r=(.48*bore+open*(.045+.26*bore)*expansion)*(1+open*.029*Math.sin(seed+age*73))
  const tail=Math.min(.91*distance,(.66+8.7*bore)*expansion)
  fx.thermal.plasma(x,y,z,dx,dy,dz,r,tail,seed,bolt)
  fx.thermal.head(x,y,z,dx,dy,dz,r,seed,bolt)
}

// Slow electromagnetic pulses keep a short, wandering discharge
// attached to the moving packet. No world-space arcs survive it.
export function pulseFlight(fx:Fx3D,x:number,y:number,z:number,dx:number,dy:number,dz:number,
    distance:number,bore:number,seed:number,age:number,expansion=1){
  const open=Math.min(1,distance/(.22+1.62*bore))
  const r=(.43*bore+open*(.066+.23*bore)*expansion)*(1+open*.047*Math.sin(seed+age*46))
  fx.thermal.plasma(x,y,z,dx,dy,dz,r,Math.min(.94*distance,(.49+3.88*bore)*expansion),seed,pulse)
  fx.thermal.head(x,y,z,dx,dy,dz,r,seed,pulse)
}

export function plasmaFlight(fx:Fx3D,x:number,y:number,z:number,dx:number,dy:number,dz:number,
    distance:number,bore:number,seed:number,age:number,emit:boolean,expansion=1){
  const {hdr,thermal,emitters:{add,alpha,windX,windZ}}=fx
  // A compact packet leaves the actual aperture. Let magnetic pressure
  // fall only once the rear of the packet is clear of the front ring.
  const opening=Math.min(1,distance/(.31+2.8*bore))
  const r=(bore*.47+opening*(.132+.36*bore)*expansion)*(1+.04*Math.sin(seed+age*32))
  const tail=Math.min(distance,8.1*r)
  thermal.plasma(x,y,z,dx,dy,dz,r,tail,seed)
  thermal.head(x,y,z,dx,dy,dz,r*(.71+.29*opening),seed)
  if(!emit || distance<r)return
  const back=range(.28,.88)*tail
  const px=x-back*dx,py=y-back*dy,pz=z-back*dz
  if(Math.random()<fx.lod*.51){
    add.emit(px,py,pz,dx+range(-.7,.7),dy+range(-.72,1),dz+range(-.66,.66),.2,
      r*.23,r*.05,0,3,0,3,discharge,hdr*.79)
  }
  if(Math.random()<fx.lod*.21)alpha.emit(px,py,pz,windX+.3*dx,.38,windZ+.3*dz,.49,
    r*.83,r*2.11,range(-2,2),2,.45,1,vapour)
}

export function fuelFlight(fx:Fx3D,key:number,age:number,d:number,bore:number,x:number,y:number,z:number,
    dx:number,dy:number,dz:number,emit:boolean,muzzle?:T.Vector3|null,moduleId='inferno',stop=Infinity,expansion=1){
  const {thermal,emitters:{add,alpha,fire,windX,windZ}}=fx
  // The reconnaissance burner feeds a narrower, denser stream. Pulse
  // the pilot along the injector axis before the first parcel moves.
  const light=moduleId==='flamer',gel=moduleId==='napalm'
  const spread=fuelSpread(moduleId)
  if((light || gel) && muzzle && age<.001)
    fx.emitters.tongue(muzzle.x,muzzle.y,muzzle.z,dx,dy,dz,.062+1.7*bore,5,.061,pilot,.42*fx.hdr)
  thermal.packet(key,age,d,bore,x,y,z,dx,dy,dz,muzzle,spread,gel,stop,expansion)
  if(!emit || d<.22 || d+1.55>=stop || Math.random()>fx.lod*(light?.26:.57))return
  // Break hot droplets off the stream, outrun them, then allow their
  // heavier combustion products to rise around the ongoing jet.
  const vx=range(-1,1),vz=range(-1,1),vy=range(-.6,1.5)
  const speed=gel?range(2.7,5.1):range(4.1,7.5),h=fx.hdr
  // The visible front tapers before the parcel ends. Shed droplets
  // inside the stream so a fast one cannot look like a second shot.
  const back=Math.min(.47*d,.23+.045*speed)
  const a=x-back*dx,b=y-back*dy,c=z-back*dz
  const w=width((d-back)/spread,bore,expansion)*spread
  fire.emit(a,b,c,dx*speed+vx,dy*speed+vy,dz*speed+vz,.265,w*.58,w*1.24,vy*2,4,
    gel?-1.7:2.3,1,gel?gelFire:fuel,h*.61)
  if(Math.random()<.34)add.emit(a,b,c,vx+dx*speed,vy+dy*speed,vz+dz*speed,.37,
    Math.min(.12,w*.26),.013,0,1.6,-9,3,melt,h*.94)
  if(d>1 && Math.random()<.67)alpha.emit(a,b,c,windX+dx*3,.86+vy,windZ+dz*3,.74,
    w*.65,w*2.74,vz*1.7,3.4,.6,2,smoke)
}

export function fuelImpact(fx:Fx3D,x:number,y:number,z:number,dx:number,dz:number,gel=false){
  const {fire,add,lodN}=fx.emitters
  if(gel){
    // Droplets rebound down the struck plate, leaving the persistent
    // flame and its wake to the burn patch at the simulated contact.
    fire.emit(x+.08*dx,y,z+.08*dz,dx*.94,.56,dz*.94,.32,.34,.87,dz*3,2.1,-3.1,2,gelFire,fx.hdr*.63)
    for(let i=0,n=lodN(3);i<n;i++){
      const v=range(-2.1,2.1)
      add.emit(x,y,z,dx+dz*v,range(.45,2.4),dz-dx*v,.36,.064,.016,0,1.3,-11,3,melt,fx.hdr*.82)
    }
    return
  }
  // The packet disappears from the simulation on contact. Roll its
  // liquid front back over the strike point for one feed interval.
  fire.emit(x+.17*dx,y,z+.17*dz,dx*3.4,.8,dz*3.4,.205,.57,1.22,dx*3,3.4,2.5,2,fuel,fx.hdr*.61)
  for(let i=0,n=lodN(3);i<n;i++){
    const vx=dx*1.3+range(-1.2,1.2),vy=range(.7,2.6),vz=dz*1.3+range(-1.2,1.2)
    if(i===0)fire.emit(x,y,z,vx,vy,vz,.36,.32,.62,vx,3.4,-2,1,fuel,fx.hdr*.69)
    add.emit(x,y,z,vx*2,vy*1.44,vz*2,.41,.091,.024,0,2.1,-12,3,melt,fx.hdr)
  }
}

export function plasmaImpact(fx:Fx3D,x:number,y:number,z:number,r:number,nx=0,nz=0,load=1){
  const {lights,spill,fire,add,alpha,lodN,later,heat,windX,windZ}=fx.emitters
  const h=fx.hdr/(1+.3*heat.at(x,z))
  // Bound the stock field first. Both the collapse and the delayed
  // molten jet must still respond to a boosted or attenuated shot.
  const k=Math.max(.5,Math.min(2.3,r))*load
  const a=x-.11*nx,c=z-.11*nz,b=y+.095
  // First the field collapses against the armour. A fan of fast blue
  // filaments heads outwards, before the slower orange metal spray.
  lights.pulse(fx.eye,a,b+.18,c,3.32*k,.18,0x5ebfff,1.21*h)
  spill(a,b,c,3.29*k,.207,discharge,.18*h)
  add.emit(a,b,c,0,.38,0,.134,.79*k,1.39*k,0,3,0,0,discharge,.81*h)
  fire.emit(a,b,c,0,1.83,0,.22,.61*k,1.62*k,1.8,2,1.1,2,discharge,.59*h)
  for(let i=0,n=lodN(23);i<n;i++){
    const t=range(0,6.283),speed=range(3.2,11.6)*load
    const vx=speed*(Math.cos(t)-.54*nx),vy=range(.78,7.8)*load,vz=speed*(Math.sin(t)-.54*nz)
    add.emit(a,b,c,vx,vy,vz,range(.14,.31),.13*load,.012,0,2.4,-6,3,discharge,.83*h)
    if(i%4===0)alpha.emit(a,b,c,vx*.64+windX,vy*.53+.4,vz*.64+windZ,.92,.22*k,1.07*k,
      Math.sin(t)*2,3,.5,1,vapour)
  }
  later(.138,()=>{
    fx.explosion(a,c,.56*k,'fire',Math.max(0,y-.12),true,.64)
    for(let i=0,n=lodN(19);i<n;i++){
      const t=range(0,6.283),speed=range(.72,4.5)*load
      const vx=speed*(Math.cos(t)-.71*nx),vy=range(1.65,5.6)*load,vz=speed*(Math.sin(t)-.71*nz)
      add.emit(a,b,c,vx,vy,vz,range(.37,.84),.145*load,.018,0,1.13,-10,3,melt,h)
      if(i%4===0)fire.emit(a,b,c,vx,vy,vz,.55,.31*load,.14*load,vy,1.25,-11,1,fuel,.74*h)
    }
  })
}
