// One bounded strip batch. Each axle stamps two ribbons, joined at the previous
// axle position so tracks follow a turn instead of skating with the vehicle.
import * as THREE from 'three';
import type { FieldSurface } from './fieldSurface.ts';

const LIMIT = 3072;
export interface Axle { x: number; z: number; dx: number; dz: number; distance: number }

export class Ruts {
  private field: FieldSurface | null = null;
  get surface() { return this.field; }
  set surface(surface: FieldSurface | null) {
    if (surface !== this.field) this.clear();
    this.field = surface;
  }
  private geometry = new THREE.BufferGeometry();
  private points = new THREE.BufferAttribute(new Float32Array(LIMIT * 12), 3).setUsage(THREE.DynamicDrawUsage);
  private marks = new THREE.BufferAttribute(new Float32Array(LIMIT * 12), 3).setUsage(THREE.DynamicDrawUsage);
  private material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    fog:true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), snow:{value:0}, now: { value: 0 }, strength: { value: 0.22 }, soil:{value:new THREE.Color(0x231d19)} },
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec3 mark;
      varying vec3 vMark;
      varying vec2 road;
      varying float softness;
      void main() {
        vMark = mark;
        road = position.xz * 17.;
        softness = 1.-smoothstep(.012,.682,position.y);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying vec3 vMark;
      varying vec2 road;
      varying float softness;
      #include <fog_pars_fragment>
      uniform float now, strength, snow; uniform vec3 soil;
      // Break impressions on fixed clods so successive passes line up.
      float grain(vec2 cell) {
        vec3 p = fract(cell.xyx * .1031);
        p += dot(p, p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      void main() {
        // Offset tyre coordinates carry the wheel type in the same stream.
        float sole = step(6.,vMark.x);
        float tyre = step(2.,vMark.x)-sole;
        float paired = step(10.,vMark.x);
        float across = abs(vMark.x-tyre*4.-sole*8.-paired*4.);
        float phase = vMark.y * (1.+3.*sole) + across * mix(.14,.49,tyre);
        float sharp = 1.-smoothstep(.21,.72,fwidth(phase));
        float tread = smoothstep(.21,.39,abs(fract(phase)-.5)) * sharp;
        float groove = (1.-smoothstep(.045,.16,abs(across-.34)))*sharp;
        vec2 cell=floor(road), f=smoothstep(vec2(0.),vec2(1.),fract(road));
        float grit = mix(mix(grain(cell),grain(cell+vec2(1,0)),f.x),
                         mix(grain(cell+vec2(0,1)),grain(cell+vec2(1,1)),f.x),f.y);
        grit = mix(.5,grit,1.-smoothstep(.6,1.6,length(fwidth(road))));
        float edge = 1.-smoothstep(.54+.28*grit,1.,across);
        float berm = (1.-smoothstep(.04,.22,abs(across-.82)))*snow*sharp;
        float load = (.49+.62*tread+.24*groove+.53*berm);
        if (sole > .5) {
          // The broad split toe and narrower heel carry the load on a
          // walking gun. A spider has a single compact foot pad.
          vec2 toe=abs(vec2(across-.42,vMark.y-.37)) - vec2(.30,.38);
          vec2 heel=abs(vec2(across,vMark.y+.55)) - vec2(.54,.20);
          float front=max(max(toe.x,toe.y),toe.x+toe.y+.09);
          float rear=max(max(heel.x,heel.y),heel.x+heel.y+.12);
          float sd=mix(length(vec2(across,vMark.y))-.73,min(front,rear),paired);
          sd+=.16*(.5-grit);
          // Broken banks on the outside of the compression. Retain
          // darker compacted snow under the pads, even in shadow.
          float lip=(1.-smoothstep(.018,.118,abs(sd-.072)))*smoothstep(.16,.72,grit);
          edge=1.-smoothstep(.025,.168,sd);
          berm=snow*lip*.88;
          load=(.49+.38*tread+.27*lip)*(.19+.93*softness);
        }
        vec3 tint = mix(soil,vec3(.48,.62,.81),berm*.78);
        float fade = 1.-smoothstep(6.,17.,now-vMark.z);
        gl_FragColor = vec4(tint,clamp(strength*fade*edge*load*(.49+.88*grit),0.,.92));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  readonly mesh = new THREE.Mesh(this.geometry, this.material);
  private cursor = 0;
  constructor() {
    const ids = new Uint16Array(LIMIT * 6);
    for (let i = 0; i < LIMIT; i++) {
      const j = 4 * i;
      ids.set([j, j+1, j+2, j+2, j+1, j+3], 6 * i);
    }
    this.geometry.setIndex(new THREE.BufferAttribute(ids, 1));
    this.geometry.setAttribute('position', this.points);
    this.geometry.setAttribute('mark', this.marks);
    this.material.side = THREE.DoubleSide;
    this.material.forceSinglePass = true;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -2;
    this.clear();
  }

  clear(): void { this.cursor = 0; this.geometry.setDrawRange(0, 0); }
  update(time: number, paved: boolean, biome=''): void {
    this.material.uniforms.now!.value = time;
    this.material.uniforms.snow.value = biome==='steppe'?1:0;
    this.material.uniforms.strength!.value = paved ? .43 : biome==='steppe'?.69:.44;
    this.material.uniforms.soil.value.set(paved?0x10161d:biome==='steppe'?0x1b324c:biome==='plains'?0x332616:0x4e2714);
  }

  stamp(prev: Axle | undefined, x: number, z: number, angle: number, width: number, tyres = false): Axle {
    const d = prev ? Math.hypot(x - prev.x, z - prev.z) : 0;
    if (prev && d < width * .15) return prev;
    const dx = -Math.sin(angle) * width, dz = Math.cos(angle) * width;
    const next = { x, z, dx, dz, distance: 0 };
    if (!prev || d > width || prev.dx * dx + prev.dz * dz < .72 * width * width) return next;
    next.distance = prev.distance + d / (width * .067);
    // Bound the travel of the *outer* tread through a tight turn. Long
    // chords across a crest would cut through it even with both ends seated.
    const steps = this.field ? Math.ceil((d + .5 * Math.hypot(dx-prev.dx,dz-prev.dz)) / .9) : 1;
    let from = prev;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const to = {
        x: prev.x + (x-prev.x)*t, z: prev.z + (z-prev.z)*t,
        dx: prev.dx + (dx-prev.dx)*t, dz: prev.dz + (dz-prev.dz)*t,
        distance: prev.distance + (next.distance-prev.distance)*t,
      };
      this.strip(from,to,tyres);
      from = to;
    }
    this.strip(from,next,tyres);
    return next;
  }

  /** Stamp only on touchdown. The soft projection supplied by the rig
   * is wider than the actual steel, so fit it back to the loaded sole.
   * Split large heels across the same field triangles as the tracks. */
  sole(pose: THREE.Matrix4, rim: number, paired = true): void {
    if (!this.field) return;
    const e=pose.elements, scale=rim*1.27;
    const ax=e[0]*scale, az=e[2]*scale, bx=e[8]*scale, bz=e[10]*scale;
    // Use pairs even on the small feet so the next axle never straddles
    // the end of the shared ring buffer.
    const nx=2*Math.max(1,Math.ceil(Math.hypot(ax,az)/.82));
    const nz=Math.max(1,Math.ceil(2*Math.hypot(bx,bz)/.82));
    let start=this.cursor*12;
    for(let i=0;i<nx;i++) for(let j=0;j<nz;j++) {
      let vertex=this.cursor++*4;
      for(let k=0;k<4;k++) {
        const u=2*(i+(k>>1))/nx-1, v=2*(j+(k&1))/nz-1;
        const x=e[12]+u*ax+v*bx, z=e[14]+u*az+v*bz;
        this.points.setXYZ(vertex,x,.012+this.field.height(x,z),z);
        this.marks.setXYZ(vertex++,(paired?12:8)+v,u,this.material.uniforms.now!.value);
      }
      if(this.cursor===LIMIT) { this.upload(start); start=0; }
    }
    if(this.cursor) this.upload(start);
  }

  private strip(prev: Axle, next: Axle, tyres: boolean) {
    const start = this.cursor * 12;
    for (const side of [-1,1]) {
      let vertex = this.cursor++ * 4;
      for (const p of [prev,next]) for (const edge of [-1,1]) {
        const lateral = tyres ? side * .43 + edge * .065 : side * .39 + edge * .105;
        const x = p.x + lateral * p.dx, z = p.z + lateral * p.dz;
        this.points.setXYZ(vertex, x, .012 + (this.field?.height(x,z) ?? 0), z);
        this.marks.setXYZ(vertex++, edge + (tyres ? 4 : 0), p.distance, this.material.uniforms.now!.value);
      }
    }
    this.upload(start);
  }
  private upload(start:number) {
    this.geometry.drawRange.count = Math.max(this.geometry.drawRange.count, this.cursor * 6);
    const count=this.cursor*12-start;
    this.cursor %= LIMIT;
    for (const a of [this.points,this.marks]) { a.addUpdateRange(start, count); a.needsUpdate = true; }
  }
  dispose(): void { this.geometry.dispose(); this.material.dispose(); }
}
