// The span and both optical end points share one instanced draw. A laser is
// hitscan: the pressure front travels through an already illuminated path.
import * as T from 'three';
import { uploadPrefix } from './upload.ts';

export const BeamProfile = { Pulse: 0, Focus: 1, Thermal: 2, Drain: 3, Void: 4, Prism: 5, Field: 6 } as const;
// Hold the trunnion on its contact until the shaft itself goes dark.
export function beamDuration(life:number, interval?:number) {
  return interval ? interval + .12 : life;
}

export interface BeamOptions {
  blocked?: () => boolean;
  profile?: number;
  /** Only repeating emitters have a key. Split rays remain independent. */
  key?: number;
  target?: number;
  contact?: (from:T.Vector3) => T.Vector3 | null;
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
  emitter?: () => T.Vector3 | null;
  options: BeamOptions;
}

const vertex = /* glsl */ `
  attribute vec4 iA, iB, iColor, iPower, iPhase;
  uniform float uPxK;
  varying vec2 vUV;
  varying vec4 vColor, vPower, vPhase;
  varying float vPart, vSigma, vHalo;
  void main() {
    vec3 a = (modelViewMatrix * vec4(iA.xyz,1.)).xyz;
    vec3 b = (modelViewMatrix * vec4(iB.xyz,1.)).xyz;
    float t = (position.x + 1.) * .5;
    float part = position.z;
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
    vSigma = sigma / pixel;
    if (part == 0.) {
      // Orthogonal to the projected line, including when an end crosses
      // the camera plane. Avoid exploding quads for end-on shots.
      vec2 d = a.xy*b.z - b.xy*a.z;
      vec2 side = vec2(-d.y,d.x) * inversesqrt(max(1.e-14,dot(d,d)));
      float radius = max(4.2*pixel, 13.*sigma);
      if (iPower.y + iPower.x <= 0.) radius = 0.;
      p.xy += side * position.y * radius;
      vUV = vec2(t,position.y*radius / max(.60*pixel,sigma));
    } else {
      // Screen-facing flares live at the lens and the contact, even if
      // the shaft is viewed end-on. Depth test them against the scene.
      float power = part < 0. ? iPower.z : iPower.w;
      float radius = max(pixel*7., (.12 + 5.2*iA.w) * (part < 0. ? .88 : 1.19));
      p.xy += position.xy * radius * min(1.2,sqrt(power));
      p.z += min(.055, iA.w*.7);
    }
    gl_Position = projectionMatrix * vec4(p,1.);
  }
`;

const fragment = /* glsl */ `
  varying vec2 vUV;
  varying vec4 vColor, vPower, vPhase;
  varying float vPart, vSigma, vHalo;
  // Keep the tail finite on half-float render targets. Below this
  // threshold the contribution is already far below one display step.
  float gauss(float x) { return max(0.,exp(-min(18.,x*x))-.000001); }
  void main() {
    vec3 dye = vColor.rgb;
    // A perspective-interpolated profile ID can drift by an ulp. Round
    // before branching so adjacent fragments use the same envelope.
    float age = vPhase.x, phase = vPhase.y, family = floor(vPhase.z+.5);
    float thermal = float(family == 2.);
    vec3 white = mix(vec3(1.,.98,.94),vec3(1.,.78,.48),thermal);
    vec3 light;
    if (vPart == 0.) {
      float x = vUV.x, y = vUV.y;
      float coverage = smoothstep(.08,1.3,vSigma);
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
      float pencil = gauss(y / ((.66 + .34*min(1.,power)) * mix(1.,focus,coverage)));
      float sheath = gauss(y*.53);
      float veil = gauss(y*.19) * (1.-smoothstep(6.,12.9,abs(y)));
      float attenuation = mix(.52,1.,coverage);
      vec3 hot = mix(white,dye,.14 + .31*(1.-coverage));
      light = hot * pencil * power * (family == 4. ? 1.37 : 2.1);
      light += vHalo * dye * (power*sheath*.52 + veil*vPower.y*.115*scatter);
      // A diffraction pair on prism paths. Separate the lobes only when
      // the projected beam is wide enough to resolve them.
      if (family == 5.) light += mix(vec3(.18,.5,1.),vec3(.64,.3,1.),step(0.,y))
                              * gauss(abs(y)-2.2)*power*.32*coverage;
      if (family == 4. || family == 3. || family == 6.) {
        float wave = pow(.5+.5*sin(flow),4.);
        light += dye * (wave * .64 * aa * gauss(abs(y)-2.6)) * vPower.y;
      }
      // A separate, thinner second layer in the hot vapour around the
      // thermal cutter. No phase change in the line that defines aim.
      if (family == 2.) {
        float exhaust = gauss((y-eddy*1.72)*.51);
        light += vec3(1.,.31,.037)*exhaust*scatter*.34*aa*vPower.y;
      }
      // Pulsed projectors dump charge into a short travelling packet.
      // The tail leaves the aperture before the contact cools. Continuous
      // cutters retain a thin, steady optical path and local hot knots.
      if (family==0. || family==5. || family==4.) {
        float t = age / (family==4. ? .108 : .078);
        if (t-x>.72) discard;
        float tip = gauss((x-t)*13.);
        float wake = smoothstep(-.015,.064,t-x)*(1.-smoothstep(.17,.66,t-x));
        float pilot = .12*(1.-smoothstep(.01,.11,age));
        light *= pilot + wake*.71 + tip*1.24;
        light += hot*tip*gauss(y*.48)*power*1.63;
      } else {
        light *= mix(1.,.70,coverage);
      }
      light *= attenuation*neck;
    } else {
      bool hit = vPart > 0.;
      vec2 uv = vUV;
      float r = length(uv);
      float power = hit ? vPower.w : vPower.z;
      // A compact arc-weld at contact with a warmer, slower cooling bead.
      float cool = hit ? vPhase.w : 0.;
      vec3 tint = mix(dye, vec3(1.,.18,.025),cool);
      float edge = 1.-smoothstep(.67,1.,r);
      float point = gauss(r*10.);
      float halo = gauss(r*4.25) + .13*gauss(r*1.87);
      float iris = gauss(uv.y*38.) * gauss(uv.x*2.7);
      vec3 metal = mix(white,vec3(1.,.33,.07),cool);
      light = tint * halo * .73 * vHalo + metal * point * 2.9 * sqrt(vHalo);
      if (hit) {
        // Brief anisotropic ejecta flash. Its direction is fixed per shot.
        vec2 axis = vec2(cos(phase),sin(phase));
        float jet = gauss(dot(uv,axis)*32.) * gauss((r-.11)*5.8)
                  * smoothstep(-.04,.10,dot(uv,vec2(axis.y,-axis.x)));
        light += jet * metal * exp(-age*16.) * .87;
      } else light += iris * mix(dye,white,.33) * .47;
      light *= edge*power;
    }
    // Four rays share one projector. The emitter would otherwise clip
    // to white and the overlapping paths would mask smaller targets.
    if (family == 5.) light *= vPart < 0. ? .30 : vPart > 0. ? .84 : .68;
    if (max(light.r,max(light.g,light.b))<.0005) discard;
    gl_FragColor = vec4(max(light,vec3(0.)),1.);
  }
`;

const CAP = 600;
const fade = (x: number) => T.MathUtils.smoothstep(x, 0, 1);

export class BeamChannels {
  private active: Channel[] = [];
  private sustained = new Map<number, Channel>();
  private serial = 0;
  private heat = new Map<number, number>();
  private geometry = new T.InstancedBufferGeometry();
  private streams = ['iA','iB','iColor','iPower','iPhase'].map(name => {
    const attr = new T.InstancedBufferAttribute(new Float32Array(CAP*4),4).setUsage(T.DynamicDrawUsage);
    this.geometry.setAttribute(name,attr);
    return attr;
  });
  readonly mesh: T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>;

  constructor(pixel: {value:number}) {
    const pos: number[] = [], indices: number[] = [];
    for (const part of [0,-1,1]) {
      const a = pos.length/3;
      pos.push(-1,-1,part, 1,-1,part, 1,1,part, -1,1,part);
      indices.push(a,a+1,a+2,a,a+2,a+3);
    }
    this.geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    this.geometry.setIndex(indices);
    this.geometry.instanceCount = 0;
    this.mesh = new T.Mesh(this.geometry,new T.ShaderMaterial({
      uniforms:{ uPxK:pixel }, vertexShader:vertex, fragmentShader:fragment,
      blending:T.AdditiveBlending, transparent:true, depthWrite:false, toneMapped:false,
      side:T.DoubleSide, forceSinglePass:true,
    }));
    this.mesh.name = 'beam-ribbons';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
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
        return;
      }
      // On retarget, only the old contact can keep glowing.
      previous.since = Math.max(previous.since,previous.life);
    }
    if (this.active.length >= CAP) this.unlink(this.active.shift()!);
    const f: Channel = {
      a:new T.Vector3(ax,ay,az), b:new T.Vector3(bx,by,bz), color:color.clone(), width, core,
      life:beamDuration(life,options.interval), age:0, since:0,
      seed:(.69+this.serial++*2.399963)%6.283, emitter, options
    };
    this.active.push(f);
    if (key !== undefined) this.sustained.set(key,f);
  }

  update(dt:number, hdr:number) {
    let n=0;
    this.heat.clear();
    const [a,b,color,power,phase] = this.streams;
    for (const f of this.active) {
      // Do not consume an entire shot in the first slow frame.
      const step = f.age === 0 ? Math.min(dt,.02) : dt;
      f.since += step;
      f.age += step;
      const {tail=0,interval,contact,profile=0} = f.options;
      const left = f.life-f.since;
      if (left <= -tail || f.options.blocked?.()) { this.unlink(f); continue; }
      this.active[n] = f;
      const tip = left > 0 && f.emitter?.();
      if (tip) f.a.copy(tip);
      const end = contact?.(f.a);
      if (end) f.b.copy(end);
      const sustain = interval ? .085 : f.life*.62;
      const envelope = fade(left/sustain);
      const rise = .54 + .46*fade(f.age/.016);
      const peak = Math.exp(-Math.max(0,f.age-.017)*29);
      const shaft = rise * envelope * (1+.34*peak);
      const mist = fade(left/(sustain*.78)) * rise;
      const cool = tail ? fade(-left/tail) : 0;
      const source = (.72+.85*peak) * fade(left/(sustain*1.18));
      const arrival=profile===BeamProfile.Void ? .108 : profile===BeamProfile.Pulse || profile===BeamProfile.Prism ? .078 : 0;
      const strike=arrival ? .15+.85*fade((f.age-arrival+.035)/.042) : 1;
      const hit = strike*(.91+.68*Math.exp(-Math.abs(f.age-(arrival||.042))*27))*(tail ? 1-cool : envelope);
      a.setXYZW(n,f.a.x,f.a.y,f.a.z,f.width);
      b.setXYZW(n,f.b.x,f.b.y,f.b.z,0);
      const target=f.options.target;
      if (target!==undefined && target>=0)
        this.heat.set(target,(this.heat.get(target)??0)+Math.min(1,hit));
      // Extra calibre feeds the sheath and lens. Keep the optical
      // filament from turning into a solid bar on titan-scale guns.
      const sigma = .295*Math.sqrt(f.core/1.8) / Math.sqrt(Math.max(1,f.width/.059));
      color.setXYZW(n,f.color.r,f.color.g,f.color.b,sigma);
      power.setXYZW(n,shaft*hdr,mist*hdr,source*hdr,hit*hdr);
      phase.setXYZW(n,f.age,f.seed,profile,cool);
      n++;
    }
    // Share the halo budget only among beams striking the same hull.
    // Leave the narrow core and unrelated engagements at full brightness.
    for (let i=0;i<n;i++) {
      const heat=this.heat.get(this.active[i].options.target ?? -1) ?? 0;
      if (heat>1) b.setW(i,1-1/Math.sqrt(heat));
    }
    this.active.length = n;
    this.geometry.instanceCount = n;
    for (const attr of this.streams) uploadPrefix(attr,n);
  }

  clear() {
    this.active.length=0;
    this.sustained.clear();
    this.geometry.instanceCount=0;
    this.serial=0;
  }
  dispose() {
    this.clear();
    this.geometry.dispose();
    this.mesh.material.dispose();
  }
}
