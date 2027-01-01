// Renderer / lighting / post-processing setup, independent of any scene globals so other views can reuse it.
// createRenderer -> setupStage (sun, sky hemisphere, procedural PMREM sky environment, fog) -> setupPost (GTAO, bloom, grade).

import * as THREE from 'three';
import { deckReflection } from './deckReflection.ts';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { AirShimmer } from './airShimmer.ts';

export function createRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  return renderer;
}

export interface Stage {
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  back: THREE.DirectionalLight;
  /** re-centre the sun shadow frustum on a world area (keeps texel density high) */
  fitShadow(cx: number, cz: number, radius: number): void;
}

/** Procedural sky dome rendered once into a PMREM environment: warm horizon haze, cool zenith, dark ground, hot sun disc. */
function skyEnvironment(renderer: THREE.WebGLRenderer, sunDir: THREE.Vector3, studio: boolean, battle: boolean, hangar:boolean): THREE.Texture {
  const s = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    defines: hangar ? { STUDIO: 1, HANGAR: 1 } : studio ? { STUDIO: 1 } : battle ? { BATTLE: 1 } : {},
    uniforms: { sunDir: { value: sunDir.clone().normalize() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */ `
      varying vec3 vD; uniform vec3 sunDir;
      void main(){
        vec3 d = normalize(vD);
        float h = d.y;
        vec3 zenith = vec3(0.20, 0.36, 0.62), mid = vec3(0.52, 0.66, 0.80), hor = vec3(0.95, 0.80, 0.62), gnd = vec3(0.20, 0.17, 0.13);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, h));
        c = mix(c, zenith, smoothstep(0.2, 0.9, h));
        c = mix(c, gnd, 1.0 - smoothstep(-0.18, 0.0, h));
        float sd = max(dot(d, normalize(sunDir)), 0.0);
        c += vec3(1.0, 0.82, 0.55) * (pow(sd, 6.0) * 0.35 + pow(sd, 400.0) * 40.0);
        // soft cloud-ish streaks so reflections on metal are not a perfect gradient
        c *= 0.92 + 0.12 * sin(d.x * 9.0 + sin(d.z * 7.0) * 2.0) * smoothstep(0.0, 0.5, h);
        // A broken band of bright sky above a dark horizon. Narrow reflections move
        // across machined parts with the camera, even when shadow maps are disabled.
        float cloud = smoothstep(-0.45, 0.65, sin(d.x * 6.0 + d.z * 4.0));
        float band = h - 0.23 - 0.06 * sin(d.z * 5.0);
        c += vec3(1.55, 2.1, 3.0) * exp(-band * band * 105.0) * cloud;
        c *= mix(0.33, 1.0, smoothstep(-0.05, 0.11, h));
        #ifdef BATTLE
          // Broken overcast. A bank of white cloud above the key picks
          // out the upper rims. Leave dark gaps between reflections so
          // round steel still reads as round on the shadowless path.
          float opening = smoothstep(.61,.91,sd);
          c *= mix(vec3(.61,.69,.76),vec3(1.02,.98,.95),opening);
          c += vec3(2.8,2.52,2.18) * opening * smoothstep(.23,.48,h)
            * smoothstep(-.65,.54,sin(13.*d.z + sin(7.*h)*1.6));
        #endif
        #ifdef STUDIO
          // A long overhead softbox and two high side windows, baked into
          // the PMREM once. Curved armour catches them as the stage orbits.
          c *= vec3(0.55, 0.59, 0.65);
          vec2 roof = abs(d.xz / max(h, 0.001));
          vec2 strip = 1.0 - smoothstep(vec2(0.22, 1.6), vec2(0.28, 1.72), roof);
          c += vec3(2.9, 3.3, 3.9) * strip.x * strip.y * step(0.0, h);
          float windowY = 1.0 - smoothstep(0.08, 0.13, abs(h - 0.34));
          c += vec3(3.7, 4.6, 5.5) * windowY * smoothstep(0.72, 0.8, abs(d.z));
        #endif
        #ifdef HANGAR
          // Reflect the strip of workshop windows, the open portal and
          // the paired work lamps. Baked once at stage creation.
          c *= mix(vec3(.56,.63,.71),vec3(.97),smoothstep(.04,.69,h));
          float east = smoothstep(.55,.94,d.x);
          float stripY=1.-smoothstep(.04,.078,abs(h-.224));
          c += vec3(8.1,4.03,1.43)*east*stripY;
          c += vec3(2.65,3.3,4.11)*smoothstep(.875,.96,-d.z)
            *(1.-smoothstep(.21,.32,abs(h-.125)));
          float work = dot(vec3(abs(d.x),d.y,d.z),normalize(vec3(1.199,.275,-.972)));
          c += vec3(9.4,5.31,1.75)*smoothstep(.982,.999,work);
        #endif
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), mat));
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.02, 0.1, 100).texture;
  pm.dispose();
  return tex;
}

/** o.sun: sun position relative to the view target (direction + height; default up-left-front). A sun from the side and
 *  a little behind the subject (as seen by the camera) gives form and visible glints on painted plates. */
export function setupStage(renderer: THREE.WebGLRenderer, scene: THREE.Scene, o: { studio?: boolean; hangar?: boolean; battle?: boolean; shadowRes?: number; fog?: boolean; sun?: [number, number, number] } = {}): Stage {
  const fogCol = new THREE.Color('#6f6a58');
  scene.background = fogCol;
  if (o.fog !== false) scene.fog = new THREE.Fog(fogCol, 110, 300);
  const sunPos = new THREE.Vector3(...(o.sun ?? [-30, 40, 20]));
  scene.environment = skyEnvironment(renderer, sunPos, !!o.studio, !!o.battle, !!o.hangar);
  scene.environmentIntensity = 0.52;
  // strong warm key + low sky fill (the PMREM sky environment does most of the fill and all the reflections on the
  // painted-metal unit materials) + a faint cool back light: forms get a clear lit side and shadow side
  const sun = new THREE.DirectionalLight('#ffe5c4', 3.85);
  sun.position.copy(sunPos);
  sun.castShadow = true;
  const res = o.shadowRes ?? 4096;
  sun.shadow.mapSize.set(res, res);
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#d6e2f0', '#6e624e', 0.3);
  scene.add(hemi);
  const back = new THREE.DirectionalLight(o.battle ? '#accde5' : '#a8d6ff', o.studio ? 1.85 : o.battle ? .92 : 1.12);
  // opposite the sun, low: a cool kicker on the shadow side
  back.position.set(-sunPos.x, 8, -sunPos.z);
  scene.add(back);
  const dir = sunPos.clone();
  const fitShadow = (cx: number, cz: number, radius: number) => {
    const c = sun.shadow.camera;
    c.left = -radius; c.right = radius; c.top = radius; c.bottom = -radius; c.near = 1; c.far = 160;
    c.updateProjectionMatrix();
    sun.target.position.set(cx, 0, cz);
    sun.position.set(cx + dir.x, dir.y, cz + dir.z);
    sun.target.updateMatrixWorld();
  };
  fitShadow(-3, 0, 46);
  return { sun, hemi, back, fitShadow };
}

export interface Post {
  composer: EffectComposer;
  shimmer?: AirShimmer;
  gtao: GTAOPass | null;
  bloom: UnrealBloomPass | null;
  setBattleLens?(amount:number, pixelScale:number, flashScale:number):void;
  setSize(w: number, h: number): void;
  render(): void;
}

// Keep the existing five-level bloom pyramid. The extraction and lens response
// run at half resolution, before tone mapping, without another fullscreen pass.
function fitLens(bloom: UnrealBloomPass) {
  bloom.compositeMaterial.uniforms.scatter={value:0};
  bloom.materialHighPassFilter.fragmentShader = /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform float luminosityThreshold;
    void main() {
      // A quadratic shoulder admits dimmer wisps without a hard on/off edge
      // when a tracer crosses the threshold. Preserve saturated blue arcs.
      vec3 c = clamp(texture2D(tDiffuse, vUv).rgb, 0.0, 128.0);
      float peak = max(c.r, max(c.g, c.b));
      float energy = mix(dot(c, vec3(0.2126,0.7152,0.0722)), peak, 0.38);
      float knee = 0.48 * luminosityThreshold;
      float hot = energy - luminosityThreshold;
      float ramp = clamp(hot + knee, 0.0, 2.0 * knee);
      float spill = max(hot, ramp * ramp / max(4.0 * knee, 0.001));
      // Bright cores remain in the main image. Limit their scattered
      // energy so overlapping blasts don't wash out an entire formation.
      vec3 light = c * (spill / max(energy, 0.001)) / (1.0 + peak * 0.042);
      gl_FragColor = vec4(light, 1.0);
    }`;
  bloom.compositeMaterial.fragmentShader = /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D blurTexture1, blurTexture2, blurTexture3, blurTexture4, blurTexture5;
    uniform float bloomStrength, bloomRadius, scatter;
    vec3 pairAt(sampler2D layer, float x) {
      vec2 delta = vec2(x, 0.0);
      return texture2D(layer, vUv - delta).rgb + texture2D(layer, vUv + delta).rgb;
    }
    void main() {
      vec3 core = texture2D(blurTexture1, vUv).rgb;
      vec3 spill = texture2D(blurTexture2, vUv).rgb;
      vec3 halo = texture2D(blurTexture3, vUv).rgb;
      vec3 veil = texture2D(blurTexture4, vUv).rgb * 0.65 + texture2D(blurTexture5, vUv).rgb * 0.35;
      // Short horizontal lens scatter sampled from progressively wider
      // kernels. Each tap overlaps its neighbours, including at high DPI.
      float dx = 1.0 / float(textureSize(blurTexture1, 0).x);
      vec3 streak = pairAt(blurTexture1, dx * 3.0) * 0.26
                  + pairAt(blurTexture2, dx * 9.0) * 0.16
                  + pairAt(blurTexture2, dx * 18.0) * 0.08;
      vec3 nearGlow = core * 0.61 + spill * 0.39;
      vec3 farGlow = halo * 0.7 + veil * 0.3;
      vec3 glow = mix(nearGlow, farGlow, 0.58 * bloomRadius);
      vec3 c = bloomStrength * (4.0 * glow + vec3(0.92, 1.04, 1.18) * streak);
      // A second internal reflection uses the wide, defocused mips.
      // Only visible sources appear. A wall occludes even a bright flash.
      if(scatter>0.) {
        vec2 offset=vUv-.5;
        vec2 ghost=.5-1.46*offset;
        float gate=1.-smoothstep(.36,.50,max(abs(ghost.x-.5),abs(ghost.y-.5)));
        vec3 source=texture2D(blurTexture4,ghost).rgb;
        vec3 coat=texture2D(blurTexture5,.5-.76*offset).rgb;
        float peak=max(source.r,max(source.g,source.b));
        float energy=max(coat.r,max(coat.g,coat.b));
        vec3 echo=source*gate*vec3(.54,.96,1.21)*smoothstep(.025,.24,peak)/(1.+peak);
        vec3 wash=coat*smoothstep(.017,.13,energy)/(1.+energy);
        c+=scatter*(echo*.134+wash*.057+.08*veil/(1.+veil));
      }
      gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));
    }`;
}

const GradeShader = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, vig: { value: 0.22 }, lensStrength:{ value:0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float vig,lensStrength; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec4 photo = texture2D(tDiffuse, vUv);
      vec3 c = photo.rgb;
      float defocus=lensStrength>0. ? clamp(1.-photo.a,0.,1.) : 0.;
      // Recover medium contrast etched detail lost to the MSAA resolve
      // without drawing a dark fringe around white-hot projectiles.
      vec2 px = 1.0 / vec2(textureSize(tDiffuse, 0));
      px*=1.+defocus*.42;
      vec3 east=texture2D(tDiffuse,vUv+vec2(px.x,0)).rgb;
      vec3 west=texture2D(tDiffuse,vUv-vec2(px.x,0)).rgb;
      vec3 north=texture2D(tDiffuse,vUv+vec2(0,px.y)).rgb;
      vec3 south=texture2D(tDiffuse,vUv-vec2(0,px.y)).rgb;
      vec3 mean=(east+west+north+south)*.25;
      vec3 detail = c - mean;
      float sharp = 0.32 * (1.0 - smoothstep(0.09, 0.29, length(detail)));
      sharp=mix(sharp,-.76,smoothstep(.016,.75,defocus));
      #ifdef BATTLE
        // Subpixel lateral colour only at bright edges near the rim.
        vec2 dxy=(vUv-.5)*2.;
        vec3 gradient=(east-west)*dxy.x+(north-south)*dxy.y;
        float hot=smoothstep(.32,.95,max(mean.r,max(mean.g,mean.b)));
        float radial=smoothstep(.4,1.4,dot(dxy,dxy));
        c+=gradient*vec3(.123,0.,-.091)*(hot*radial*lensStrength);
      #endif
      c = clamp(c + sharp * detail, 0.0, 1.0);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      // gentle contrast S-curve + split tone (cool shadows, warm highlights). No saturation boost: the units wear
      // muted military paint and only markings / lights carry full chroma (a boost turns the paint back into toy plastic)
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.26);
      c += vec3(-0.008, 0.009, 0.018) * (1.0 - l) + vec3(0.016, 0.008, -0.006) * l;
      #ifdef BATTLE
        // Shape contrast in luminance so dark team paint keeps its hue.
        // Keep hot tracer cores neutral and lift detail in shaded undercarriages.
        float mid = smoothstep(0.15, 0.77, l);
        float shoulder = 1.0 - smoothstep(0.68, 0.98, l);
        c += mix(vec3(-.024,-.016,-.009),vec3(.031,.022,.005),mid) * shoulder;
        c += vec3(.038,.027,.017) * (1.0 - smoothstep(.015,.205,l));
        // Desaturate neutral metal in shade without flattening markings.
        float chroma = max(c.r,max(c.g,c.b)) - min(c.r,min(c.g,c.b));
        c = mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),.20*(1.-smoothstep(.1,.36,chroma)));
      #endif
      vec2 d = (vUv - 0.5) * vec2(1.0, 0.85);
      c *= 1.0 - vig * smoothstep(0.18, 0.72, length(d));
      c += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function setupPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, w: number, h: number, o: { ao?: boolean; bloom?: boolean; grade?: boolean; battle?: boolean; shimmer?: boolean } = {}): Post {
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
  if(o.battle)rt.depthTexture=new THREE.DepthTexture(w,h);
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const shimmer = o.battle || o.shimmer ? new AirShimmer(camera) : undefined;
  if (shimmer) composer.addPass(shimmer);
  let gtao: GTAOPass | null = null, bloom: UnrealBloomPass | null = null;
  if (o.ao !== false) {
    gtao = new GTAOPass(scene, camera, w, h);
    gtao.output = GTAOPass.OUTPUT.Default;
    gtao.blendIntensity = 0.78;
    gtao.updateGtaoMaterial({ radius: 0.34, distanceExponent: 1.6, thickness: 1.2, scale: 1.0, samples: 12 });
    if (o.battle && scene.fog instanceof THREE.Fog) {
      // The main pass already faded distant machines into the atmosphere.
      // GTAO runs later. Leave the same haze in front of contact shadows
      // so a distant vehicle cannot reappear as floating black fragments.
      const mat=gtao.gtaoMaterial, fog=scene.fog;
      mat.uniforms.fogNear={ get value(){return fog.near;} };
      mat.uniforms.fogFar={ get value(){return fog.far;} };
      mat.fragmentShader='uniform float fogNear, fogFar;\n'+mat.fragmentShader
        .replace('vec3 viewNormal = getViewNormal(vUv);', `
          if (-viewPos.z>=fogFar) discard;
          vec3 viewNormal = getViewNormal(vUv);`)
        .replace('gl_FragColor = FRAGMENT_OUTPUT;', `
          ao=mix(ao,1.,smoothstep(fogNear,fogFar,-viewPos.z));
          gl_FragColor = FRAGMENT_OUTPUT;`);
    }
    composer.addPass(gtao);
  }
  if (o.bloom !== false) {
    bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.45, 1.25); // high threshold: only true emissives bloom
    fitLens(bloom);
    composer.addPass(bloom);
  }
  const output=new OutputPass();
  const reflection=o.battle && camera instanceof THREE.PerspectiveCamera ? deckReflection(output,camera) : null;
  composer.addPass(output);
  let grade:ShaderPass | undefined, inverseFocus=0, pupil=0;
  if (o.grade !== false) {
    grade = new ShaderPass(GradeShader);
    if (o.battle) grade.material.defines.BATTLE = 1;
    composer.addPass(grade);
  }
  return {
    composer, gtao, bloom, shimmer,
    setBattleLens(amount,pixelScale,flashScale) {
      if(!reflection||!grade)return;
      // 24 mm film height, f/2, five metres per cell. Keep focus on the
      // point tracked by the camera even when debris passes the lens.
      const focal=12*camera.projectionMatrix.elements[5];
      const height=composer.readBuffer.height;
      inverseFocus=24*pixelScale/focal;
      pupil=amount*height*focal*focal/(4*24*5000);
      grade.uniforms.lensStrength.value=amount;
      if(bloom)bloom.compositeMaterial.uniforms.scatter.value=amount*Math.min(1,Math.max(0,flashScale));
    },
    setSize(nw, nh) { composer.setSize(nw, nh); },
    render() {
      reflection?.(composer.readBuffer, !!scene.userData.reflectDeck,scene.userData.fieldTime,inverseFocus,pupil);
      composer.render();
    },
  };
}
