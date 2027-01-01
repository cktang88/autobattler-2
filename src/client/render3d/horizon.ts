import * as T from 'three';
import { plumeNoise } from './plumeNoise.ts';

// A bank of marine haze behind the playable foreground. Only the few
// degrees at the top of a low shot sample the texture. Azimuth is fixed
// in world space, so the breaks in the clouds track the sun through pans.
export class Horizon {
  readonly breakLight = new T.Vector3();
  private uniforms = {
    haze: { value: new T.Color() },
    veil: { value: new T.Color() },
    windowDir: { value: new T.Vector2() },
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
        uniform vec3 veil;
        uniform vec2 windowDir;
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
          float u = cloudUv.x;
          vec2 dir = normalize(heading);
          // World-space sun and the opposite opening follow the two
          // light directions on the armor, even when the camera crosses
          // the firing line. Compress the cloud base toward the horizon.
          float opening = max(dot(dir,sun),dot(dir,windowDir));
          float d = max(0.,1.-opening);
          float yCloud = sqrt(max(.004,y+.016));
          float bank = texture2D(noiseMap,vec2(3.*u,.28+yCloud)).r;
          float folds = texture2D(noiseMap,vec2(8.*u,.41+1.72*yCloud)+bank*.23).r;
          float edge = texture2D(noiseMap,vec2(27.*u,4.*yCloud)+folds*.2).r;
          float mist = texture2D(noiseMap,vec2(68.*u,10.*yCloud)+edge*.32).r;
          float opacity = dot(vec4(bank,folds,edge,mist),vec4(.41,.34,.18,.07));
          float beam = exp(-17.*d - 24.*(y-.16)*(y-.16));
          float core = exp(-47.*d - 58.*(y-.18)*(y-.18));
          float thin = smoothstep(.412,.647,.775-opacity+.255*beam);
          float warmth = .082*beam+.412*core;
          float spokes = texture2D(noiseMap,vec2(19.*u+1.31*y,.46)).r;
          // A broken silver line at the underside of the cloud deck.
          float lining = thin*(1.-thin)*smoothstep(.36,.72,edge);
          vec3 reflected = vec3(1.,.79,.594);
          float scatter = exp(-max(0.,y)*11.);
          vec3 sky = haze * (.041+.32*opacity*opacity+.21*thin+.22*scatter);
          sky += mix(reflected,vec3(1.,.952,.85),thin) *
            (.085*scatter+warmth*(.17+2.97*thin*thin+2.31*lining)+.092*beam*spokes);
          // Two jagged ridgelines dissolve into separate layers of rain.
          // Their texture periods wrap once around the cylinder.
          float rocks = texture2D(noiseMap,vec2(23.*u,.23)).r;
          float crags = texture2D(noiseMap,vec2(98.*u,.07)).r;
          float farRidge = .012+.125*texture2D(noiseMap,vec2(4.*u,.136)).r+.046*rocks+.017*crags;
          float nearRidge = -.018+.098*texture2D(noiseMap,vec2(6.*u,.78)).r+.035*(1.-rocks)+.014*crags;
          vec3 cold = haze*(.201+.382*bank);
          float shafts = beam*spokes*(.27+edge);
          float falloff = smoothstep(.016,.114,y);
          float facets = .63*edge+.37*mist;
          vec3 ridge = mix(cold,haze*(.681+facets*.247),.37*(1.-falloff));
          ridge += reflected*(.016+.048*beam+.089*shafts);
          // Dark cloud base over the distant ridge casts the same shadow
          // across its face. Only the backlit peaks keep a strong contour.
          float shadow = .19+.63*smoothstep(.04,.24,sky.g);
          ridge = min(ridge,sky*.71+cold*.18);
          float depth = smoothstep(farRidge,farRidge+.004,y+.009*(mist-.5));
          sky = mix(sky,ridge,(1.-depth)*shadow);
          vec3 bluff = cold*(.616+.27*facets)+reflected*(.042*shafts+.014*spokes);
          bluff = min(bluff,sky*.74+cold*.108);
          sky = mix(bluff,sky,smoothstep(nearRidge-.0024,nearRidge+.0024,y));
          // The visible foothills fade to the fog colour. Match that
          // colour below the cloud deck, then open gaps above the valley
          // floor. A brighter, uniform strip would reveal each polygon.
          vec3 rain = veil*(.95+.1*folds)+reflected*(.004+.045*shafts);
          vec3 clouds = mix(rain,sky,smoothstep(.008,.101,y+.036*(folds-.5)));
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
    const dir = this.uniforms.sun.value;
    this.breakLight.set(-.766*dir.x-.643*dir.y,.32,.643*dir.x-.766*dir.y);
    this.uniforms.windowDir.value.set(this.breakLight.x,this.breakLight.z).normalize();
  }
  update(camera:T.PerspectiveCamera, fog:T.Fog, close:number, low:number) {
    const storm=T.MathUtils.smoothstep(low,.05,.66);
    this.mesh.visible = close > .45 || storm > .015;
    fog.color.copy(this.uniforms.haze.value).multiplyScalar(1-.48*storm);
    if (!this.mesh.visible) return;
    this.uniforms.veil.value.copy(fog.color);
    // Let the far wall carry depth before it falls into the cloud bank.
    // A wide lens at ground level needs the whole sky even if the camera
    // is several vehicle lengths from its subject.
    fog.far = Math.max(fog.far,117*storm);
    const radius = fog.far * 1.01;
    this.mesh.position.set(camera.position.x,0,camera.position.z);
    const height = Math.max(1, camera.position.y);
    this.mesh.scale.set(radius, height + .54 * radius, radius);
    this.uniforms.altitude.value = height / radius;
    this.uniforms.density.value = Math.max(storm,T.MathUtils.smoothstep(close,.45,1));
  }
}
