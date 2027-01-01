// The span and both optical end points share one instanced draw. A laser is
// hitscan: the pressure front travels through an already illuminated path.
import * as T from 'three';
import { additiveLight } from './additiveLight.ts';
import { CutterSpray } from './cutterSpray.ts';
import { focusShader } from './focusPlasma.ts';
import { projectorShader } from './beamOptics.ts';
import { fieldShader, irisCatch, voidArrival } from './fieldOptics.ts';
import { chargedWidth } from './beamGauge.ts';
import { uploadPrefix } from './upload.ts';

export const BeamProfile = {
  Pulse:0, Focus:1, Thermal:2, Drain:3, Void:4, Prism:5, Field:6, Plasma:7,
  Tractor:8, Frost:9, Corrosion:10, Jammer:11,
} as const;
export function fieldOnly(profile:number|undefined) {
  return profile!==undefined && (profile===BeamProfile.Field || profile>=BeamProfile.Tractor);
}
// Hold the trunnion on its contact until the shaft itself goes dark.
export function beamDuration(life:number, interval?:number) {
  return interval ? interval + .12 : life;
}

export interface BeamOptions {
  /** A field interception emits light without cutting solid metal. */
  intercepted?:boolean;
  /** Piercing rays can finish in open air beyond the last damaged plate. */
  openEnd?:boolean;
  blocked?: () => boolean;
  occluded?: (from:T.Vector3,to:T.Vector3) => boolean;
  profile?: number;
  /** Level reported by a focusing gun on this target (zero to full lock). */
  focus?: number;
  /** Energy added by a complete lock, relative to the pilot. */
  gain?: number;
  /** Physical scale of the cutting head and the molten spray. */
  focusScale?: number;
  /** Actual clear diameter at the source, independent of the shaft
   * width, fog luminous radius and impact area on the target. */
  aperture?: number;
  /** Relative discharge energy. Independent of how a lens fits the mount. */
  output?: number;
  split?: boolean;
  /** Age at a replay seek or catch-up. Rejoining a live beam must not
   * repeat the pump flash or reset the shape of the hot core. */
  elapsed?: number;
  /** Read the live lock between damage ticks, including slow-motion and
   * paused playback. Unfocused emitters hold at zero. Undefined means
   * the target has been released. */
  heldFocus?: () => number | undefined;
  /** Low power during a cleared traverse. Shares the posed bore, not
   * the attachment or contact flare of either damage sample. */
  guide?: (from:T.Vector3) => T.Vector3 | undefined;
  twin?: (out:T.Vector3) => T.Vector3 | null;
  /** Only repeating emitters have a key. Split rays remain independent. */
  key?: number;
  target?: number;
  contact?: (from:T.Vector3,collapse?:boolean) => T.Vector3 | null;
  interval?: number;
  tail?: number;
}

interface Channel {
  a: T.Vector3;
  b: T.Vector3;
  color: T.Color;
  width: number;
  core: number;
  life: number;
  age: number;
  since: number;
  seed: number;
  focus: number;
  emitter?: () => T.Vector3 | null;
  options: BeamOptions;
  guiding?: boolean;
}

export type ProjectorLight = (path:Readonly<Channel>,other:T.Vector3,power:number,vent:boolean)=>void;

const vertex = /* glsl */ `
  attribute vec4 iA, iB, iColor, iPower, iPhase;
  attribute vec4 iDrive, iOptic;
  uniform float uPxK;
  varying vec2 vUV;
  varying vec4 vColor, vPower, vPhase;
  varying float vPart, vSigma, vHalo;
  varying vec4 vDrive;
  varying vec2 vAxis;
  varying vec4 vLens;
  void main() {
    vec3 a = (modelViewMatrix * vec4(iA.xyz,1.)).xyz;
    vec3 b = (modelViewMatrix * vec4(iB.xyz,1.)).xyz;
    float t = (position.x + 1.) * .5;
    float part = position.z;
    if (part == -2. || part == -4.) {
      if (iDrive.w<=0. || iPower.z<=0. || dot(iOptic.xyz,iOptic.xyz)<1.e-9) {
        gl_Position=vec4(2.,2.,2.,1.);
        return;
      }
      // Both pencils are parallel at the projector before they converge.
      vec3 offset=mat3(modelViewMatrix)*iOptic.xyz;
      a+=offset;
      b+=offset;
    }
    if (part != 0.) t = step(0.,part);
    vec3 p = mix(a,b,t);
    float pixel = max(.00001,-p.z * uPxK);
    float sigma = iA.w * iColor.w;
    vPart = part;
    vHalo = 1. - iB.w;
    vColor = iColor;
    vPower = iPower;
    vPhase = iPhase;
    vUV = position.xy;
    vLens = vec4(0.,0.,iOptic.w,iDrive.w);
    // Attenuate the sub-pixel details before rasterization. Keep gas
    // structures the same world size as the victim closes on the lens.
    vec2 d = a.xy*b.z - b.xy*a.z;
    vAxis = d * inversesqrt(max(1.e-14,dot(d,d)));
    float pump = exp(-max(0.,iDrive.y-.017)*34.);
    vDrive = vec4(iDrive.x, pump, length(iB.xyz-iA.xyz), iDrive.z);
    vSigma = sigma / pixel;
    if (part == 0.) {
      // Pupil width in beam radii. The shaft uses no flare coordinates.
      vLens.x=iDrive.w/max(.0001,sigma);
      // Orthogonal to the projected line, including when an end crosses
      // the camera plane. Avoid exploding quads for end-on shots.
      vec2 side = vec2(-vAxis.y,vAxis.x);
      float radius = max(4.2*pixel, 13.*sigma);
      if (iPower.y + iPower.x <= 0.) radius = 0.;
      p.xy += side * position.y * radius;
      // A continuous filter keeps a titan's core broader than an escort's
      // even while both are near the pixel limit. Close-ups stay physical.
      float filterSigma=(.49+.21*smoothstep(.016,.107,sigma))*pixel;
      // Integrate the thermal sheath into the core as it drops below a
      // pixel. Use the actual width instead of a common minimum gauge.
      if(iPhase.z==2.)filterSigma*=1.+.24*(1.-smoothstep(.28,1.36,vSigma));
      vUV = vec2(t,position.y*radius / length(vec2(filterSigma,sigma)));
    } else if (part < -2.) {
      // A short strip in the true bore plane bridges the recessed glass
      // and the emerging filament. Depth hides it from behind the bezel.
      if(iPower.z<=0. || iDrive.w<1.6*pixel) {
        gl_Position=vec4(2.,2.,2.,1.);
        return;
      }
      vec3 axis=(b-a)/max(.00001,vDrive.z);
      float limit=min(7.6,vDrive.z/iDrive.w);
      float x=mix(-.94,limit,(position.x+1.)*.5);
      vUV=vec2(x,1.86*position.y);
      vLens.xy=vec2(iDrive.w/pixel,limit);
      p+=iDrive.w*(axis*x+vec3(-vAxis.y,vAxis.x,0.)*vUV.y);
    } else if (part < 0. && iDrive.w > 0.) {
      // The compressed electric field stays inside the opening. Scale
      // with real hardware, not with the much wider gas far downrange.
      vec3 axis = (b-a)/max(.00001,length(b-a));
      float face = dot(axis,-a/max(.00001,length(a)));
      vLens.xy = vec2(iDrive.w/pixel,face);
      float diameter=max((2.+.83*iOptic.w)*pixel,iDrive.w);
      vUV=position.xy*5.4;
      if(iPower.z>0.) p.xy += vUV*diameter;
      // A small forward offset frees the hot air from the bezel without
      // drawing a camera-facing flare on top of the weapon behind it.
      p += axis*(iDrive.w*.028);
    } else {
      // Screen-facing flares live at the lens and the contact, even if
      // the shaft is viewed end-on. Depth test them against the scene.
      float power = part < 0. ? iPower.z : iPower.w;
      float radius = max(pixel*7., (.12 + 5.2*iA.w) * (part < 0. ? .88 : 1.19));
      float iris = 1. + (.12 + .24*iDrive.x) * step(.5,iPhase.z) * step(iPhase.z,2.5);
      // The channel width already includes the live power ramp. Let
      // the strike flare collapse into a tighter, persistent weld pool
      // so it cannot cover a smaller receiver's entire shoulder.
      if (part > 0. && iPhase.z == 1. && iPhase.w >= 0.)
        iris = mix(.78, 1.12, pump);
      p.xy += position.xy * radius * min(1.2,sqrt(power))*iris;
      p.z += min(.055, iA.w*.7);
    }
    gl_Position = projectionMatrix * vec4(p,1.);
  }
`;

const fragment = /* glsl */ `
  varying vec2 vUV;
  varying vec4 vColor, vPower, vPhase;
  varying float vPart, vSigma, vHalo;
  varying vec4 vDrive;
  varying vec2 vAxis;
  varying vec4 vLens;
  // Keep the tail finite on half-float render targets. Below this
  // threshold the contribution is already far below one display step.
  float gauss(float x) { return max(0.,exp(-min(18.,x*x))-.000001); }
  ${focusShader}
  ${projectorShader}
  ${fieldShader}
  void main() {
    vec3 dye = vColor.rgb;
    // A perspective-interpolated profile ID can drift by an ulp. Round
    // before branching so adjacent fragments use the same envelope.
    float age = vPhase.x, phase = vPhase.y, family = floor(vPhase.z+.5);
    float thermal = float(family == 2.);
    vec3 white = mix(vec3(1.,.98,.94),vec3(1.,.78,.48),thermal);
    float lock = vDrive.x, pump = vDrive.y;
    // Arc emission and the surrounding gas have different spectra.
    // Keep the outer fringe saturated even when the centre clips white.
    vec3 blue = mix(vec3(.013,.072,1.),vec3(.014,.54,1.),lock*.72);
    vec3 fringe = family==1. ? blue : dye;
    vec3 light;
    if (vPart == 0.) {
      float x = vUV.x, y = vUV.y;
      float coverage = smoothstep(.08,1.3,vSigma);
      float macro = smoothstep(.73,3.2,vSigma);
      // A beam seen through a loupe should start as a thread inside the
      // glass. The surrounding atmosphere takes several bores to heat up.
      // Do not shrink an already unresolved line at tactical distance.
      if(vLens.x>0. && !(family==1. && vDrive.w>.7)){
        float birth=smoothstep(.28,5.2,x*vDrive.z/vLens.w);
        y/=mix(1.,clamp(.081*vLens.x,.18,.74),macro*(1.-birth));
      }
      float px = max(.0001, fwidth(x));
      float aa = 1. - smoothstep(.01,.08,px);
      float neck = smoothstep(.0,min(.12,px*4.),min(x,1.-x));
      // A single fast ionization front and a much slower, less luminous
      // current in the gas. Never oscillate the position of the hot core.
      float front = gauss((x - age*24.) * 6.);
      float reverse = family == 3. ? -1. : 1.;
      float flow = x*14. - reverse*age*24. + phase;
      float eddy = sin(flow)*sin(2.31*flow + age*7.);
      float scatter = 1. + aa * (.13 + .18*thermal) * eddy;
      float power = vPower.x * (.87 + .13*x + .32*front);
      // Keep a narrow focus at the aperture even on large emitters.
      float focus = family == 1. ? .75 : family == 4. ? .54 : 1.;
      float pencil = gauss(y / ((.66 + .34*min(1.,power)) * mix(1.,focus,coverage)*(1.-.39*macro)));
      float sheath = gauss(y*.53);
      float veil = gauss(y*.19) * (1.-smoothstep(6.,12.9,abs(y)));
      float attenuation = mix(.54,1.,coverage);
      vec3 hot = mix(white,dye,.14 + .31*(1.-coverage));
      light = hot * pencil * power * (family == 4. ? 1.37 : 2.1);
      light += vHalo * dye * (power*sheath*.52 + veil*vPower.y*.115*scatter)*(1.-.61*macro);
      light *= 1.-.34*macro;
      if (family == 1. && vDrive.w > .7) {
        light=cuttingArc(x,y,age,phase,lock,vDrive.z,power,vPower.y*vHalo,coverage,px);
      }
      if (family == 7.) {
        // A magnetically pinched plasma column. Narrow the core just
        // outside the nozzle, then let two ion-rich layers slip apart.
        // The wave travels through the gas without moving the aim line.
        // Keep the white spine broad enough to read alongside a pulse
        // laser. The vertex filter already integrated the pixel footprint.
        // Advect compression cells at a world speed, not a fraction of
        // the range. Only the vapor slips sideways from the bore axis.
        float s=x*vDrive.z;
        float pinch=smoothstep(.02,.74,s);
        float train=sin(6.8*s-31.*age+phase+eddy*.84);
        float shock=gauss((train+.83)*4.1)*aa;
        float width=mix(.81,1.12,pinch)-(.17*shock+.09*eddy)*aa;
        float arc=gauss(y/width);
        float crosswind=sin(s*11.-age*47.+eddy*2.)*.21+eddy*.39;
        float r=abs(y-aa*crosswind*pinch);
        float gas=gauss(r*.49)*(.73+.17*eddy*aa+.35*shock);
        float rim=gauss((r-2.31-.54*train*aa)*2.2)*aa;
        vec3 vapor=vec3(.32,.031,1.);
        light=vec3(1.,.92,1.)*arc*power*(1.98+.47*shock);
        light+=vapor*gas*power*.94+mix(vapor,dye,.81)*rim*macro*(.19+.17*train)*power;
        light+=vHalo*mix(vapor,dye,.62)*vPower.y*(sheath*.29+veil*.122*scatter);
        if(vPower.w<=0.)light*=1.-smoothstep(.85,1.,x);
      }
      // A prism throws a colour fringe on either side of a white pulse.
      // Merge the two orders into a violet afterimage at tactical zoom.
      if (family == 5.) {
        float spread=(.87+1.54*smoothstep(.0,.36,x))*(1.-.71*smoothstep(.8,1.,x));
        vec3 band=mix(vec3(.012,.54,1.),vec3(.92,.024,.61),step(0.,y));
        light*=mix(vec3(.34,.2,1.),vec3(.93,.87,1.),macro);
        light+=band*gauss((abs(y)-spread)*.94)*power*.43*coverage;
        light+=dye*veil*power*.37*(1.-macro)*vHalo;
      }
      if (family == 3. || family == 6.) {
        float wave = pow(.5+.5*sin(flow),4.);
        light += dye * (wave * .41 * aa * gauss((abs(y)-2.6)*(1.+macro))) * vPower.y;
      }
      // A separate, thinner second layer in the hot vapour around the
      // thermal cutter. No phase change in the line that defines aim.
      if (family == 2.) {
        float exhaust = gauss((y-eddy*2.52)*.93);
        light += vec3(1.,.108,.003)*exhaust*scatter*.32*aa*vPower.y;
        light+=vec3(1.,.43,.14)*power*sheath*.34*(1.-macro)*vHalo;
      }
      // Pulsed projectors dump charge into a short travelling packet.
      // The tail leaves the aperture before the contact cools. Continuous
      // cutters retain a thin, steady optical path and local hot knots.
      if(family>=8.) {
        light=fieldPath(family,dye,x,y,age,phase,power,coverage,macro,aa,vHalo);
      } else if(family==4.) {
        light=voidWake(x,y,age,phase,aa,macro,dye,power,vPower.y*vHalo);
      } else if (family==0. || family==5.) {
        float t = age / .078;
        // The dispersive path retains a faint violet afterimage. Keep
        // it through the second 20 Hz sample without firing a new pulse.
        bool prism=family==5.;
        if (t-x>.72 && (!prism || age>.154)) discard;
        float tip = gauss((x-t)*13.);
        float wake = smoothstep(-.015,.064,t-x)*(1.-smoothstep(.17,.66,t-x));
        float pilot = .39*(1.-smoothstep(.015,.093,age));
        if(prism)pilot+=.24*smoothstep(.024,.072,age)*(1.-smoothstep(.081,.154,age));
        light *= pilot + wake*.71 + tip*1.24;
        vec3 spike=family==5. ? mix(dye,white,.53) : hot;
        light += spike*tip*gauss(y*(.48+.75*macro))*power*(1.63-.76*macro);
      } else {
        if (family!=1.) light *= mix(1.,.70,coverage);
      }
      if(family==3. || family==8.){
        light*=family==3. ? .56+.32*macro : 1.;
        light+=extraction(dye,x,y,age,power,macro,px,vHalo,family==8.);
      }
      light *= attenuation*neck;
    } else if (vPart< -2.) {
      light=throat(vUV,dye,family,age,phase,lock,pump,vLens)*vPower.z;
    } else if (vLens.x>0.) {
      vec2 axis = dot(vAxis,vAxis)>.5 ? vAxis : vec2(1.,0.);
      light=projector(vUV,axis,dye,family,phase,lock,pump,vLens)*vPower.z;
    } else {
      bool hit = vPart > 0.;
      vec2 uv = vUV;
      float r = length(uv);
      float power = hit ? vPower.w : vPower.z;
      // A compact arc-weld at contact with a warmer, slower cooling bead.
      bool shield=vPhase.w<0.;
      bool field=shield || family==6. || family>=8.;
      float cool = hit ? (shield ? -vPhase.w-1. : vPhase.w) : 0.;
      vec3 tint = field ? dye : mix(dye, vec3(1.,.18,.025),cool);
      if (hit && family==1. && !field) tint = mix(vec3(1.,.33,.037),vec3(1.,.061,.006),cool);
      float edge = 1.-smoothstep(.67,1.,r);
      float point = gauss(r*10.);
      float halo = gauss(r*4.25) + .13*gauss(r*1.87);
      float iris = gauss(uv.y*38.) * gauss(uv.x*2.7);
      vec3 metal = mix(white,field?dye:vec3(1.,.33,.07),cool);
      light = tint * halo * .73 * vHalo + metal * point * 2.9 * sqrt(vHalo);
      if(hit && field){
        // Light scatters along the field or the armor surface. No hot
        // fragment fan and no cooling to red after the ray switches off.
        float a=dot(uv,vAxis);
        float b=dot(uv,vec2(-vAxis.y,vAxis.x));
        float line=gauss(a*31.)*gauss(b*3.7);
        light*=.71;
        light+=tint*(.41+.64*pump)*line*(1.-cool);
        if(family==9. || family==10.){
          // Several bright fissures at the edge of the attacked coating.
          // Confine them to the receiver; they never span the whole hull.
          float u=(age*8.+phase);
          float flare=sin(u+29.*b)*sin(u*2.35-19.*b);
          float strip=gauss((a+.029*flare)*59.)*gauss(b*4.5);
          light+=dye*(.21+.62*abs(flare))*strip*(1.-cool);
        }
      } else if(hit && family==5.){
        // The reflected orders walk outwards as the pulse lands.
        float a=dot(uv,vAxis), b=dot(uv,vec2(-vAxis.y,vAxis.x));
        float wave=gauss((age-.083)*32.);
        float orders=gauss((abs(b)-.12-.15*wave)*7.7)*gauss(a*42.);
        vec3 spectral=mix(vec3(.014,.56,1.),vec3(1.,.04,.57),step(0.,b));
        light+=spectral*orders*(.31+1.16*wave)*(1.-cool)*vHalo;
      } else if(hit && family==4.){
        vec2 axis=dot(vAxis,vAxis)>.5 ? vAxis : vec2(1.,0.);
        light+=voidContact(uv,axis,age,phase,vHalo);
      } else if (hit) {
        // Brief anisotropic ejecta flash. Its direction is fixed per shot.
        vec2 axis = vec2(cos(phase),sin(phase));
        float jet = gauss(dot(uv,axis)*32.) * gauss((r-.11)*5.8)
                  * smoothstep(-.04,.10,dot(uv,vec2(axis.y,-axis.x)));
        light += jet * metal * exp(-age*16.) * .87;
      } else light += iris * mix(dye,white,.33) * .47;
      if (!field && (family==1. || family==2.)) {
        // A collimator throws a short tongue of light downrange while
        // the cutting spot throws luminous metal back towards the gun.
        float forward = dot(uv,vAxis)*(hit ? -1. : 1.);
        float side = dot(uv,vec2(-vAxis.y,vAxis.x));
        float lobe = gauss((forward-.17)*3.14)*gauss(side*15.)*smoothstep(-.024,.105,forward);
        vec3 vapor = hit ? vec3(1.,.31,.046) : fringe;
        float heat = (hit ? .53+.47*lock : .59+.41*lock) * (1.-cool);
        light += (vapor*.92+metal*.23) * lobe * heat * (.78+.56*pump);
        vec3 skirt = family==1. && hit ? tint : fringe;
        light += skirt * (halo*.65+.29*gauss(r*2.84))*heat*vHalo;
        if (hit) {
          float fan = gauss((side-.59*forward)*31.) + .83*gauss((side+.34*forward)*47.);
          float grit = gauss((forward-.17)*5.4)*smoothstep(.04,.17,forward);
          light += (fan*grit*pump*1.88 + gauss(r*6.6)*1.09)*vapor*heat;
        }
      }
      if (!hit && family==1. && vDrive.w>.7) light *= .56;
      light *= edge*power;
    }
    // Four rays share one projector. The emitter would otherwise clip
    // to white and the overlapping paths would mask smaller targets.
    if (family == 5. && vLens.x==0.) light *= vPart < 0. ? .30 : vPart > 0. ? .84 : .68;
    if (max(light.r,max(light.g,light.b))<.0005) discard;
    gl_FragColor = vec4(max(light,vec3(0.)),1.);
  }
`;

const CAP = 600;
const fade = (x: number) => T.MathUtils.smoothstep(x, 0, 1);

export class BeamChannels {
  private active: Channel[] = [];
  private readonly spray:CutterSpray;
  private readonly other=new T.Vector3();
  private sustained = new Map<number, Channel>();
  private serial = 0;
  private heat = new Map<number, number>();
  private geometry = new T.InstancedBufferGeometry();
  private drive = new T.InstancedBufferAttribute(new Float32Array(CAP*4),4).setUsage(T.DynamicDrawUsage);
  private streams = ['iA','iB','iColor','iPower','iPhase','iOptic'].map(name => {
    const attr = new T.InstancedBufferAttribute(new Float32Array(CAP*4),4).setUsage(T.DynamicDrawUsage);
    this.geometry.setAttribute(name,attr);
    return attr;
  });
  readonly mesh: T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>;

  constructor(pixel: {value:number}) {
    const pos: number[] = [], indices: number[] = [];
    for (const part of [0,-1,1,-2,-3,-4]) {
      const a = pos.length/3;
      pos.push(-1,-1,part, 1,-1,part, 1,1,part, -1,1,part);
      indices.push(a,a+1,a+2,a,a+2,a+3);
    }
    this.geometry.setAttribute('iDrive',this.drive);
    this.geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    this.geometry.setIndex(indices);
    this.geometry.instanceCount = 0;
    this.mesh = new T.Mesh(this.geometry,new T.ShaderMaterial({
      uniforms:{ uPxK:pixel }, vertexShader:vertex, fragmentShader:fragment,
      ...additiveLight, transparent:true, depthWrite:false, toneMapped:false,
      side:T.DoubleSide, forceSinglePass:true,
    }));
    this.mesh.name = 'beam-ribbons';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.spray=new CutterSpray(pixel);
    this.mesh.add(this.spray.mesh);
  }

  private unlink(f: Channel) {
    const key = f.options.key;
    if (key !== undefined && this.sustained.get(key) === f) this.sustained.delete(key);
  }

  ignite(ax:number,ay:number,az:number,bx:number,by:number,bz:number,color:T.Color,width:number,
         life:number,core:number,emitter:Channel['emitter'],options:BeamOptions) {
    const {key,target} = options;
    const previous = key !== undefined ? this.sustained.get(key) : undefined;
    if (previous) {
      if (target === previous.options.target && previous.since <= previous.life) {
        previous.a.set(ax,ay,az);
        previous.b.set(bx,by,bz);
        previous.since = 0;
        previous.color.copy(color);
        previous.width = width;
        previous.emitter = emitter;
        previous.options = options;
        previous.guiding = false;
        return;
      }
      // On retarget, only the old contact can keep glowing.
      previous.since = Math.max(previous.since,previous.life);
    }
    if (this.active.length >= CAP) this.unlink(this.active.shift()!);
    const f: Channel = {
      a:new T.Vector3(ax,ay,az), b:new T.Vector3(bx,by,bz), color:color.clone(), width, core,
      life:beamDuration(life,options.interval), age:options.elapsed??0, since:0,
      focus:options.focus??0, seed:(.69+this.serial++*2.399963)%6.283, emitter, options
    };
    this.active.push(f);
    if (key !== undefined) this.sustained.set(key,f);
  }

  update(dt:number, hdr:number,
         burn?:(a:T.Vector3,b:T.Vector3,charge:number,strength:number,vent:boolean,size:number,twin:T.Vector3)=>void,
         illuminate?:ProjectorLight,
         collapse?:(a:T.Vector3,b:T.Vector3,size:number)=>void) {
    let n=0;
    this.heat.clear();
    const [a,b,color,power,phase,optic] = this.streams;
    for (const f of this.active) {
      // Do not consume an entire shot in the first slow frame.
      const lastAge = f.age;
      const step = lastAge === 0 ? Math.min(dt,.02) : dt;
      f.since += step;
      f.age += step;
      const {tail=0,interval,contact,profile=0} = f.options;
      let level = f.options.focus??0;
      if (f.options.heldFocus && f.since-step < f.life) {
        const live=f.options.heldFocus();
        if (live!==undefined) {
          f.since=0;
          level=live;
        } else {
          // A lost channel cools once. Do not reconnect this old path to
          // a later burn on the same hull.
          f.options.heldFocus=undefined;
          f.since=Math.max(f.since,f.life-.045);
        }
      }
      const left = f.life-f.since;
      if (left <= -tail || f.options.blocked?.()) { this.unlink(f); continue; }
      this.active[n] = f;
      const tip = left > 0 && f.emitter?.();
      if (tip) f.a.copy(tip);
      const strikeVoid=profile===BeamProfile.Void && lastAge<voidArrival && f.age>=voidArrival &&
        !f.options.openEnd && !f.options.intercepted;
      const guide=left>0 ? f.options.guide?.(f.a) : undefined;
      // Never snap an old weld back from mid-sweep or light both hulls
      // when its successor takes the aperture.
      if (f.guiding && !guide) { this.unlink(f); continue; }
      if (guide) f.guiding=true;
      const end = guide ?? contact?.(f.a,strikeVoid);
      if (end) f.b.copy(end);
      if (left>0 && f.options.occluded?.(f.a,f.b)) { this.unlink(f); continue; }
      const sustain = interval ? .085 : f.life*.62;
      const envelope = fade(left/sustain);
      const rise = .54 + .46*fade(f.age/.016);
      const peak = Math.exp(-Math.max(0,f.age-.017)*29);
      const shaft = rise * envelope * (1+.34*peak) * (guide ? .59 : 1);
      const mist = fade(left/(sustain*.78)) * rise * (guide ? .44 : 1);
      const cool = tail ? fade(-left/tail) : 0;
      const arrival=profile===BeamProfile.Void ? voidArrival : profile===BeamProfile.Pulse || profile===BeamProfile.Prism ? .078 : 0;
      const strike=profile===BeamProfile.Void ? .086+.86*fade((f.age-arrival+.042)/.047) :
        arrival ? .22+.13*peak+.78*fade((f.age-arrival+.035)/.042) : 1;
      const hit = f.options.openEnd || guide ? 0 :
        strike*(.91+.68*Math.exp(-Math.abs(f.age-(arrival||.042))*27))*(tail ? 1-cool : envelope);
      f.focus += (level-f.focus)*(1-Math.exp(-step*22));
      const size=f.options.focusScale??1;
      if(strikeVoid)collapse?.(f.a,f.b,size*Math.sqrt(f.options.output??1));
      const twin=(left>0 && f.options.twin?.(this.other))||f.a;
      const paired=twin.distanceToSquared(f.a)>1e-9;
      if (profile===BeamProfile.Focus && (!f.options.intercepted || paired)) {
        if (shaft>0 && burn && !f.options.intercepted) {
          const vent=Math.floor(f.age*16+1e-7)>Math.floor(lastAge*16+1e-7);
          burn(f.a,f.b,f.focus,shaft,vent,size,twin);
        }
        this.spray.add(f.a,f.b,twin,f.focus,f.age,Math.max(0,-left),f.seed,shaft,hdr,size,!!f.options.intercepted);
      }
      const width=chargedWidth(f.width,f.options.gain??0,f.focus)*(guide ? .84 : 1);
      a.setXYZW(n,f.a.x,f.a.y,f.a.z,width);
      b.setXYZW(n,f.b.x,f.b.y,f.b.z,0);
      const target=f.options.target;
      if (target!==undefined && target>=0)
        this.heat.set(target,(this.heat.get(target)??0)+Math.min(1,hit));
      // Use one physical diameter law. Family shaders add vapour and
      // diffraction outside it, independently of emitter brightness.
      const sigma = .28*Math.sqrt(f.core/1.8);
      color.setXYZW(n,f.color.r,f.color.g,f.color.b,sigma);
      const aperture=f.options.aperture??0;
      // Fire once at acquisition. Lock and intermittent damage samples
      // must not restart the ignition peak. The hot lip of a pulse emitter
      // cools as the luminous packet leaves the barrel.
      const load=f.options.output??1;
      const hold=arrival ? .38*fade(1-f.age/arrival) : .68+.36*f.focus;
      const tractor=profile===BeamProfile.Tractor;
      const feed=tractor || profile===BeamProfile.Drain ? irisCatch(f.age,tractor) : 0;
      // Returned energy reaches the glass while the outgoing pilot
      // is already losing power. Cut both off when the lock ends.
      const source=(hold+(arrival?1.58:1.16)*peak)*fade(left/(sustain*1.18))
        +1.19*feed*fade(left/.056);
      const lens=f.options.split ? 0 : source*hdr*(aperture?Math.sqrt(load):size);
      if(illuminate && aperture && lens>.01 && step>0){
        // One pressure release after ignition, then a much slower purge
        // on continuous projectors. Use channel time, never damage ticks.
        const purge=profile===BeamProfile.Plasma ? 2.2 : 5;
        const vent=(lastAge<.042 && f.age>=.042) ||
          (!!interval && Math.floor(f.age*purge)>Math.floor(lastAge*purge));
        illuminate(f,twin,lens,vent);
      }
      optic.setXYZW(n,twin.x-f.a.x,twin.y-f.a.y,twin.z-f.a.z,load);
      power.setXYZW(n,shaft*hdr,mist*hdr,lens,hit*hdr*size);
      phase.setXYZW(n,f.age,f.seed,profile,f.options.intercepted ? -1-cool : cool);
      this.drive.setXYZW(n,f.focus,f.age,size,aperture);
      n++;
    }
    // Share the halo budget only among beams striking the same hull.
    // Leave the narrow core and unrelated engagements at full brightness.
    for (let i=0;i<n;i++) {
      const heat=this.heat.get(this.active[i].options.target ?? -1) ?? 0;
      if (heat>1) b.setW(i,1-1/Math.sqrt(heat));
    }
    this.spray.flush();
    this.active.length = n;
    this.geometry.instanceCount = n;
    uploadPrefix(this.drive,n);
    for (const attr of this.streams) uploadPrefix(attr,n);
  }

  clear() {
    this.active.length=0;
    this.spray.flush();
    this.sustained.clear();
    this.geometry.instanceCount=0;
    this.serial=0;
  }
  dispose() {
    this.clear();
    this.spray.dispose();
    this.geometry.dispose();
    this.mesh.material.dispose();
  }
}
