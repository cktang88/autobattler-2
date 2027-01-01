// Long-lived effects only upload spawn records. Time, wind drift, ballistic
// deceleration, fading and expiry are evaluated in the vertex shaders.
import * as THREE from 'three';
import { HeightBinding, surfaceGLSL } from './fieldSurface.ts';

// Keep the two-triangle path on a level deck. On a grade the same UVs
// span a grid, so a wide decal doesn't bridge the top of a valley.
export function surfacePlane(width: number, n: number) {
  const g = new THREE.PlaneGeometry(width,width,n,n);
  const bottom = n*(n+1);
  g.setIndex([0,bottom,n, bottom,bottom+n,n, ...g.index!.array]);
  g.setDrawRange(0,6);
  return g;
}

const common = /* glsl */ `
  uniform float clockS;
  uniform vec2 wind;
  uniform vec3 soil;
  uniform vec3 sun;
  uniform sampler2D noiseMap;
  uniform float longevity;
  varying vec2 p;
  varying vec3 tint;
  varying float seed;
  varying float age;
  varying float opacity;
`;

const scarVertex = /* glsl */ `
  attribute vec4 origin;
  attribute vec4 params;
  varying float quench;
  void main() {
    p = position.xy * 2.0;
    age = max(0.0, clockS - origin.w);
    opacity = 1.0 - smoothstep(longevity * 0.74, longevity, age);
    seed = params.w;
    tint = soil;
    quench = params.z;
    vec3 center = origin.xyz;
    center.xz += p * params.xy * step(0.001, opacity);
    if (fieldExtent.x > 0.) {
      center.y += groundHeight(center.xz);
      // For the widest burns the half-width exceeds the six sample
      // intervals. Bridge only the sub-grid curvature on a crest.
      center.y += clamp(.00061*params.x*params.x-.014,0.,.055);
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(center, 1.0);
  }
`;

const scarFragment = /* glsl */ `
  uniform vec3 bank;
  varying float quench;
  void main() {
    // Displace a radial cross section with chipped aggregate and radial
    // ejecta. The near crater wall and the outer berm face opposite ways.
    float r = length(p);
    vec2 dir = p / max(0.015, r);
    vec2 q = p + seed;
    float rough = texture2D(noiseMap, q * 1.47).r - 0.5;
    float spokes = texture2D(noiseMap, dir * 1.12 + q * 0.4).r - 0.5;
    // Fold the aggregate along the radial cracks. A straight UV repeat
    // leaves the same bright, square ember pattern all across the lip.
    vec2 fracture = mat2(.82,.57,-.57,.82) * (q * 4.47)
                  + vec2(.68*rough+.27*spokes, .21*rough-.52*spokes);
    float grit = texture2D(noiseMap, fracture).r - 0.5;
    // Displaced ground collects on a broken ridge. Keep a dark scarp on
    // the inside and scatter smaller pieces beyond it, along the rays.
    float chips = texture2D(noiseMap, fracture * 2.8 + grit).r - .5;
    float d = r + rough * .25 + grit * .14 + spokes * .47 * r + .065 * chips;
    float floorK = 1. - smoothstep(.13, .44, d);
    float lip = 1. - smoothstep(.008, .123, abs(d - .47));
    float ash = 1. - smoothstep(.24, .87, d + .4 * spokes);
    float scatter = smoothstep(.12, .48, chips + .64 * grit - .3 * spokes);
    float slope = dot(dir, sun.xz) * (2. * smoothstep(.36, .5, d) - 1.);
    float cover = (.71 * floorK + lip * .49 + ash * .38 + scatter * .45) * (1. - smoothstep(.7, 1., r));
    if (cover < 0.004) discard;
    vec3 ashTint = tint * .052 + vec3(.012,.009,.007);
    float bankMix = smoothstep(.39,.52,d) * (.63 * lip + .44 + .39 * scatter);
    vec3 albedo = mix(ashTint,bank,clamp(bankMix,0.,1.));
    albedo *= max(.1,.69 + grit + .42 * rough + chips + slope * .89);
    // The exposed pockets cool first in meltwater and damp loam.
    float pockets = smoothstep(.19,.49,grit + rough * .59 + spokes * .33 + chips * .71);
    float pulse = 0.86 + 0.14 * sin(age * 8.1 + spokes * 18.0 + seed);
    float cooling = age * (1. + 2.3 * quench);
    float hot = exp(-cooling * 1.86) * floorK + exp(-cooling * 1.04) * lip * pulse;
    albedo += vec3(1.92, .185, .014) * pockets * hot;
    gl_FragColor = vec4(albedo, min(0.81, cover) * opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const plumeVertex = /* glsl */ `
  attribute vec4 origin;
  attribute vec4 params;
  varying float soot;
  void main() {
    float sec = max(0.0, clockS - origin.w);
    soot = step(0.0, params.x);
    // The faint tail behind a moving vehicle matters when viewed
    // across the field. At tactical angles keep only the short wake.
    float overhead = abs(viewMatrix[1][2]);
    float sheet = params.w < 0. ? 1. - smoothstep(.24, .69, overhead) : 0.;
    // The snow shelf is the only blue soil. Wind keeps its powder
    // aloft just long enough to see one axle cut through the last wake.
    float snow = sheet * smoothstep(.05,.3,soil.b-soil.r);
    float size = abs(params.x) * (1. + .92 * sheet + .42 * snow);
    age = clamp(sec / (abs(params.w) * (1. + .81 * sheet)), 0., 1.);
    if (age >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    seed = fract(origin.x * 0.236 + origin.z * 0.41 + origin.w * 0.2);
    float push = 1.0 - exp(-sec * 1.85);
    vec3 center = origin.xyz;
    center.xz += params.yz * push + wind * (sec - 0.51 * push) * (0.57 + seed * 0.36 + soot * 0.32);
    float terrain = groundHeight(center.xz);
    // Dust follows the slope. Smoke rises from its absolute ignition point.
    center.y += terrain * (1.-soot) + mix((.17 - .049 * sheet + .047 * snow) * size, size * 0.57 + 0.58, soot) * (push + age * 1.5);
    vec4 view = modelViewMatrix * vec4(center, 1.0);
    p = position.xy * 2.0;
    vec2 draft = (viewMatrix * vec4(wind.x, 0.0, wind.y, 0.0)).xy;
    // A dust sheet is low and broad edge-on, almost round from above.
    // Keep a rising plume upright; shear its cap with the prevailing wind.
    float aspect = mix(.34 + .62 * overhead - .074 * sheet, .96, soot);
    vec2 span = p * vec2(1.0, aspect) + draft * p.y * (0.19 + 0.13 * soot);
    float radius = size * (0.36 + 0.5 * push + 0.79 * age);
    view.xy += span * radius;
    float height = center.y - terrain + radius * (viewMatrix[1][0] * span.x + viewMatrix[1][1] * span.y);
    float fade = smoothstep(0., .14 - .078 * sheet, age) * (1.0 - smoothstep(0.21, 1.0, age));
    // Long optical path at grazing angles, sparse enough to read units
    // through the same cloud from a tactical camera.
    opacity = fade * smoothstep(0.0, 0.22 * radius, height)
            * mix(mix(.39 + .31 * sheet, .14, overhead), mix(0.65, 0.45, overhead), soot);
    // Successive ranks share a line of sight. Let the far billows
    // disappear into the valley haze before they hide the turret line.
    opacity *= 1. - .79 * snow * smoothstep(14.,53.,-view.z);
    tint = mix(soil * 0.57 + vec3(0.19, 0.155, 0.123), vec3(0.037, 0.034, 0.032), soot);
    // Powder scatters light forwards when the convoy crosses the sun.
    float intoSun = smoothstep(.28,.96,dot(normalize(center-cameraPosition),sun));
    tint += snow * (vec3(.49,.49,.39) + vec3(.64,.57,.48) * intoSun);
    gl_Position = projectionMatrix * view;
  }
`;

const plumeFragment = /* glsl */ `
  varying float soot;
  void main() {
    vec2 q = p * 0.61 + seed * 6.2 - age * vec2(0.22, 0.43);
    float swirl = texture2D(noiseMap, q).r;
    float detail = texture2D(noiseMap, q * 2.8 + swirl * 0.52).r;
    // Erode the contour first so the cloud separates into rolling pockets.
    float mass = swirl + 0.63 * detail;
    float envelope = 1.0 - smoothstep(0.04, 0.98, dot(p, p));
    float coverage = envelope * smoothstep(0.83 - 0.53 * envelope, 1.19, mass);
    float a = coverage * opacity;
    if (a < 0.004) discard;
    vec3 sunV = mat3(viewMatrix) * sun;
    float light = clamp(dot(sunV.xy, p) + 0.31 + detail * 0.42, 0.0, 1.0);
    float rim = light * light * (1.0 - coverage);
    vec3 rgb = tint * (0.49 + light * 0.84 - coverage * 0.36);
    rgb += vec3(.52, .45, .37) * rim * (1.0 - 0.46 * soot);
    // Heat concentrates in the gaps at the base and dies before the soot.
    float backlight = (1.0 - smoothstep(0.0, 0.45, age))
                    * smoothstep(0.03, 0.95, 0.37 - p.y + detail - 0.51 * swirl);
    rgb += vec3(0.69, 0.115, 0.011) * soot * backlight;
    gl_FragColor = vec4(rgb, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Bounded circular buffer. Two vec4s per event, regardless of duration. */
export class BattleResidue {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  readonly wind = new THREE.Vector2(0.64, 0.26);
  readonly soil = new THREE.Vector3(0.46, 0.4, 0.31);
  readonly bank = new THREE.Vector3(.26,.114,.051);
  private readonly origin: THREE.InstancedBufferAttribute;
  private readonly params: THREE.InstancedBufferAttribute;
  private next = 0;
  private readonly capacity: number;
  constructor(scar: boolean, noise: THREE.Texture, sun: THREE.Vector3, capacity: number, heights = new HeightBinding()) {
    this.capacity = capacity;
    const plane = scar ? surfacePlane(1,6) : new THREE.PlaneGeometry(), geo = new THREE.InstancedBufferGeometry();
    geo.index = plane.index;
    if (scar) geo.setDrawRange(0,6);
    geo.setAttribute('position', plane.attributes.position);
    this.origin = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.params = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('origin', this.origin); geo.setAttribute('params', this.params);
    geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...heights.uniforms, clockS: { value: 0 }, longevity: { value: 1e8 }, noiseMap: { value: noise },
        soil: { value: this.soil }, bank: { value: this.bank }, sun: { value: sun }, wind: { value: this.wind } },
      vertexShader: surfaceGLSL + common + (scar ? scarVertex : plumeVertex),
      fragmentShader: common + (scar ? scarFragment : plumeFragment),
      transparent: true, depthWrite: false, polygonOffset: scar, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      side: scar ? THREE.DoubleSide : THREE.FrontSide, forceSinglePass: true,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = scar ? 2 : 5;
  }

  add(x: number, y: number, z: number, time: number, a: number, b: number, c: number, d: number): void {
    const i = this.next;
    this.next = (i + 1) % this.capacity;
    this.origin.setXYZW(i, x, y, z, time);
    this.params.setXYZW(i, a, b, c, d);
    for (const attr of [this.origin, this.params]) {
      attr.addUpdateRange(i * 4, 4);
      attr.needsUpdate = true;
    }
    this.mesh.geometry.instanceCount = Math.max(i + 1, this.mesh.geometry.instanceCount);
  }
  update(time: number, life = Infinity): void {
    this.mesh.material.uniforms.clockS.value = time;
    this.mesh.material.uniforms.longevity.value = Math.min(life, 1e8);
  }
  clear(): void { this.next = 0; this.mesh.geometry.instanceCount = 0; }
  dispose(): void { this.mesh.material.dispose(); this.mesh.geometry.dispose(); }
}
