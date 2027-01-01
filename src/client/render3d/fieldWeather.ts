import * as T from 'three';
import type { MapId } from '../render/ground.ts';

// Lengths and speeds in five-metre cells. The rain streak is the distance a
// falling drop covers while the shutter is open, not a camera-space slash.
const climates = {
  //              fall    eddy  shutter   radius   count   alpha   tint
  bastion: { fall: 2.15, eddy: .014, shutter: .037, radius:.0026, count: 6400, alpha:.39, tint: 0xaccadd },
  steppe:  { fall: .26,  eddy: .122, shutter: .012, radius:.0063, count: 5100, alpha:.58, tint: 0xe3efff },
  basin:   { fall: .04,  eddy: .138, shutter: .014, radius:.0043, count: 2500, alpha:.36, tint: 0xffd897 },
  plains:  { fall: .066, eddy: .095, shutter: .009, radius:.0048, count: 1170, alpha:.44, tint: 0xffe3ae },
};

function weatherVolume() {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, -1,1,0, 1,1,0],3));
  g.setIndex([0,1,2, 2,1,3]);
  const n = Math.max(...Object.values(climates).map(c=>c.count));
  // Use a local sequence. Rendering a new field must not change the order
  // of combat samples, sound effects or the first spray of debris.
  let state=27133;
  const seeds = new Float32Array(n*4);
  for (let i=0;i<seeds.length;i++) {
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    seeds[i] = state/4294967296;
  }
  g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4));
  return g;
}

/** A repeating, world-anchored volume. Moving the camera changes which
 * copies are visible. Particles stay in the same place through a pan,
 * replay pause or jump to a different lens. One draw, no CPU simulation. */
export class FieldWeather {
  private climate=climates.bastion;
  private uniforms = {
    clock: {value:0}, strength: {value:0}, focal: {value:1},
    breeze: {value:new T.Vector3()}, sunlight: {value:new T.Vector3()},
    air: {value:new T.Vector3()}, tint: {value:new T.Color()},
  };
  readonly mesh = new T.Mesh(weatherVolume(),new T.ShaderMaterial({
    uniforms:this.uniforms, transparent:true, depthWrite:false,
    vertexShader: /* glsl */`
      attribute vec4 seed;
      uniform vec3 breeze, sunlight, air, tint;
      uniform float clock, strength, focal;
      varying vec4 light;
      varying vec2 q;
      void main(){
        vec3 span=vec3(23.,15.,23.);
        vec3 ahead=-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
        vec3 centre=cameraPosition+7.5*ahead;
        centre.y=max(4.,centre.y);
        // The faster a drop falls the less sideways wander it has.
        vec3 v=breeze*(.74+.46*seed.w);
        float beat=clock*(1.36+seed.x)+seed.y*40.;
        vec3 phase=vec3(beat,beat*.69,beat*1.2);
        vec3 p=seed.xyz*span+clock*v+air.x*sin(phase);
        vec3 r=fract((p-centre)/span+.5)-.5;
        p=centre+r*span;
        vec3 at=(viewMatrix*vec4(p,1.)).xyz;
        vec4 clip=projectionMatrix*vec4(at,1.);
        float z=clip.w;
        gl_Position=vec4(2.,2.,2.,1.);
        if(z<.82 || p.y<-.04 || any(greaterThan(abs(clip.xy),vec2(z*1.12))))return;
        float edge=max(max(abs(r.x),abs(r.z)),abs(r.y));
        float fade=smoothstep(.88,2.4,z)*(1.-smoothstep(.32,.5,edge));
        // Ground dust and seeds skim the surface. Flakes can pass above
        // a carrier. The opaque depth buffer catches raised ground and roofs.
        if(breeze.y>-.1)fade*=1.-smoothstep(1.1,3.6,p.y);
        vec3 viewV=mat3(viewMatrix)*(v+air.x*cos(phase)*(1.36+seed.x)*vec3(1.,.69,1.2));
        vec2 travel=(viewV.xy+at.xy*viewV.z/z)*(.5*air.y);
        float smear=length(travel);
        vec2 axis=smear>1.e-6 ? travel/smear : vec2(0.,1.);
        float width=air.z*(.63+.69*seed.w);
        float radius=max(width,z*.92/focal);
        vec2 across=vec2(axis.y,-axis.x);
        vec2 offset=axis*position.y*(smear+radius)+across*position.x*radius;
        clip.xy+=offset*vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        gl_Position=clip;
        float forward=max(0.,dot(normalize(p-cameraPosition),sunlight));
        float sparkle=smoothstep(.67,.96,seed.z+.14*sin(beat*1.42));
        vec3 c=tint*(.47+.53*seed.w)+vec3(1.,.84,.64)*(.15+1.2*sparkle)*forward*forward;
        light=vec4(c,strength*fade*min(1.,1.52*width/radius)*(.69+.31*sparkle));
        q=position.xy;
      }`,
    fragmentShader: /* glsl */`
      varying vec4 light;
      varying vec2 q;
      void main(){
        float core=max(0.,1.-dot(q,q));
        gl_FragColor=vec4(light.rgb,light.a*core*core);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  constructor() {
    this.mesh.name='Wind-borne precipitation';
    this.mesh.renderOrder=6;
    this.mesh.frustumCulled=false;
    this.mesh.visible=false;
  }
  setMap(id:MapId,x:number,z:number,sunX:number,sunZ:number) {
    const c=this.climate=climates[id];
    const u=this.uniforms;
    u.breeze.value.set(x,-c.fall,z);
    u.air.value.set(c.eddy,c.shutter,c.radius);
    u.sunlight.value.set(sunX,.31,sunZ).normalize();
    u.tint.value.setHex(c.tint);
  }
  update(time:number,zoom:number,quality:number,camera:T.PerspectiveCamera,height:number) {
    const u=this.uniforms, c=this.climate;
    // Nothing between the player and the tactical board. At low quality
    // the cached ground pass and the live effects keep their full budget.
    const amount=quality>=3 ? 0 : T.MathUtils.smoothstep(zoom,2.7,5.75);
    this.mesh.visible=amount>0 && camera.position.y<32;
    if(!this.mesh.visible)return;
    u.clock.value=time;
    u.strength.value=amount*c.alpha*(1-T.MathUtils.smoothstep(camera.position.y,18,32));
    u.focal.value=Math.max(1,height*.5*camera.projectionMatrix.elements[5]);
    this.mesh.geometry.instanceCount=Math.round(c.count*(quality===0?1:quality===1?.72:.4));
  }
}
