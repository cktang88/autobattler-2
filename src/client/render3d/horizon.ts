import * as T from 'three';
import { plumeNoise } from './plumeNoise.ts';

// A bank of marine haze behind the playable foreground. Only the few
// degrees at the top of a low shot sample the texture. Azimuth is fixed
// in world space, so the breaks in the clouds track the sun through pans.
export class Horizon {
  private uniforms = {
    haze: { value: new T.Color() },
    sun: { value: new T.Vector2() },
    density: { value: 0 },
    altitude: { value: 0 },
    noiseMap: { value: plumeNoise() },
  };
  readonly mesh = new T.Mesh(
    new T.CylinderGeometry(1, 1, 1, 64, 1, true).translate(0,.5,0),
    new T.ShaderMaterial({
      side: T.BackSide, depthWrite:false, transparent:true, uniforms:this.uniforms,
      vertexShader: /* glsl */ `
        varying vec2 cloudUv;
        varying vec2 heading;
        void main() {
          cloudUv = uv;
          heading = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 haze;
        uniform float density;
        uniform float altitude;
        uniform vec2 sun;
        uniform sampler2D noiseMap;
        varying vec2 cloudUv;
        varying vec2 heading;
        void main() {
          // Integer repeats around the azimuth keep the cylinder seamless.
          float y = cloudUv.y * (altitude + .54) - altitude;
          float h = 1. + y / altitude;
          vec2 p = vec2(cloudUv.x*4., .68+y*1.85);
          float low = texture2D(noiseMap,p).r;
          float body = texture2D(noiseMap,3.*p + low*.15).r;
          float edge = texture2D(noiseMap,11.*p + body*.19).r;
          float billow = dot(vec3(low,body,edge), vec3(.53,.31,.16));
          vec2 dir = normalize(heading);
          float light = smoothstep(.04, 1., dot(dir,sun));
          // Merge the lower slopes into the very same fog used on
          // terrain. A narrow bright band reads as a hard sea horizon.
          vec3 clouds = haze*(.78+.36*billow+.15*light);
          clouds += vec3(1.,.71,.47)*(.024+.061*light)*body;
          // Above the horizon the low combat lens sees silver edges on
          // broken storm clouds, separated by a shaft of reflected sky.
          if (h > .15) {
            vec2 windowDir = mat2(-.91,-.415,.415,-.91)*sun;
            float opening = max(dot(dir,sun),dot(dir,windowDir));
            float shaft = exp(-max(0.,1.-opening)*42.-98.*(y-.20)*(y-.20));
            float sunlit = smoothstep(.32,.77,billow+.19*shaft-.22
              + .41*(texture2D(noiseMap,p*8.+body*.09).r-.5));
            float scatter = exp(-max(0.,y)*14.);
            vec3 storm = haze * (.025+.40*billow+.29*scatter);
            storm += vec3(1.,.91,.79) * (.27*scatter + 1.10*shaft*(.07+.93*sunlit*sunlit));
            float u = cloudUv.x;
            float beams = texture2D(noiseMap,vec2(6.*u+.42*y,.5)).r;
            storm += vec3(1.,.88,.65)*.14*shaft*beams*beams;
            float ridge = .002+.082*texture2D(noiseMap,vec2(6.*u,.21)).r
              + .024*texture2D(noiseMap,vec2(23.*u,.23)).r
              + .009*texture2D(noiseMap,vec2(98.*u,.07)).r;
            vec3 peaks = haze * (.18+.42*billow) + vec3(.08,.057,.036)*scatter;
            storm = mix(peaks,storm,smoothstep(ridge-.001,ridge+.001,y));
            clouds = mix(clouds,storm,smoothstep(.15,1.,h));
          }
          gl_FragColor = vec4(clouds,density*smoothstep(.03,.32,h));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );

  constructor() {
    this.mesh.name = 'Distant cloud bank';
    this.mesh.renderOrder = -500;
    this.mesh.visible = false;
  }
  setLight(haze:T.Color, x:number, z:number) {
    this.uniforms.haze.value.copy(haze);
    this.uniforms.sun.value.set(x,z).normalize();
  }
  update(camera:T.PerspectiveCamera, fog:T.Fog, close:number) {
    this.mesh.visible = close > .45;
    if (!this.mesh.visible) return;
    // Place behind the fog limit so even a distant titan clears the haze.
    const radius = fog.far * 1.01;
    this.mesh.position.set(camera.position.x,0,camera.position.z);
    const height = Math.max(1, camera.position.y);
    this.mesh.scale.set(radius, height + .54 * radius, radius);
    this.uniforms.altitude.value = height / radius;
    this.uniforms.density.value = .96 * T.MathUtils.smoothstep(close,.45,1);
  }
}
