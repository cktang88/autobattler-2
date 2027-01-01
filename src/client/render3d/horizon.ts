import * as T from 'three';
import { plumeNoise } from './plumeNoise.ts';
import type { MapId } from '../render/ground.ts';

// Cover the top ray of a 32° lens pitched up under an aircraft, with
// margin for recoil. Keep the panorama's angular scale fixed.
const skyRise=.78;

// Light scattered just above the ground, high cloud, window through
// the overcast, density of the high cloud, and wind in the cloud layer.
const climates={
  bastion: { mist:0xfdd2a6, sky:0x718aa3, key:0xffdfb7, cover:.88, wind:.0024, phase:.43 },
  steppe:  { mist:0xffedcf, sky:0x9faebf, key:0xffedd8, cover:.64, wind:-.0038,phase:.72 },
  plains:  { mist:0xffdfa0, sky:0x89aac2, key:0xffdfa8, cover:.53, wind:-.0023,phase:.17 },
  basin:   { mist:0xffcd88, sky:0xacc1ca, key:0xffdeb0, cover:.25, wind:.0031, phase:.89 },
};

// Traced once from each drainage basin. The light and the corresponding
// mountain faces both turn a half revolution for the opposite player.
const outcrops = {
  bastion: [0x3c4754,0x9b9391], basin: [0x98553c,0xe1b075],
  steppe: [0x536271,0xe4eefc], plains: [0x344332,0x918565],
};
export function skylineAsset(map:MapId,width:number,textureLimit:number,quality:'auto'|number){
  const hd=width>=900 && textureLimit>=8192 && (quality==='auto' || quality<2);
  return 'assets/maps/relief/'+map+(hd?'-range-hd.webp':'-range.webp');
}

// A bank of marine haze behind the playable foreground. Only the few
// degrees at the top of a low shot sample the texture. Azimuth is fixed
// in world space, so the breaks in the clouds track the sun through pans.
export class Horizon {
  readonly breakLight = new T.Vector3();
  private weather=climates.bastion;
  private scattered=new T.Color();
  private uniforms = {
    zenith: { value: new T.Color() },
    sunshine: { value: new T.Color() },
    front: { value: new T.Vector3() },
    haze: { value: new T.Color() },
    veil: { value: new T.Color() },
    windowDir: { value: new T.Vector2() },
    sun: { value: new T.Vector2() },
    bearing: { value: 0 },
    rangeMap: { value: null as T.Texture|null },
    stone: { value: new T.Color() },
    deposit: { value: new T.Color() },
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
        uniform vec3 zenith, sunshine, front;
        uniform vec2 windowDir;
        uniform float density;
        uniform float altitude;
        uniform vec2 sun;
        uniform float bearing;
        uniform sampler2D rangeMap;
        uniform vec3 stone, deposit;
        uniform sampler2D noiseMap;
        varying vec2 cloudUv;
        varying vec2 heading;
        void main() {
          // Integer repeats around the azimuth keep the cylinder seamless.
          float y = cloudUv.y * (altitude + ${skyRise}) - altitude;
          float h = 1. + y / altitude;
          float u = cloudUv.x;
          vec2 dir = normalize(heading);
          // World-space sun and the opposite opening follow the two
          // light directions on the armor, even when the camera crosses
          // the firing line. Compress the cloud base toward the horizon.
          float opening = max(dot(dir,sun),dot(dir,windowDir)-.054);
          float d = max(0.,1.-opening);
          float yCloud = sqrt(max(.004,y+.016));
          float cloud=front.x, phase=front.y, drift=front.z;
          float bank = texture2D(noiseMap,vec2(3.*u+phase+drift,.28+yCloud)).r;
          float folds = texture2D(noiseMap,vec2(8.*u+phase+1.87*drift,.41+1.72*yCloud)+bank*.23).r;
          float edge = texture2D(noiseMap,vec2(27.*u+4.11*drift,4.*yCloud)+folds*.2).r;
          float mist = texture2D(noiseMap,vec2(68.*u,10.*yCloud)+edge*.32).r;
          float opacity = dot(vec4(bank,folds,edge,mist),vec4(.41,.34,.18,.07));
          float beam = exp(-17.*d - 24.*(y-.16)*(y-.16));
          float core = exp(-47.*d - 58.*(y-.18)*(y-.18));
          float thin = smoothstep(.265,.54,.887-opacity+.168*beam-.24*cloud);
          float warmth = .24*beam+.76*core;
          float spokes = texture2D(noiseMap,vec2(19.*u+1.31*y+3.08*drift,.46+phase)).r;
          // A broken silver line at the underside of the cloud deck.
          float lining = thin*(1.-thin)*smoothstep(.36,.72,edge);
          vec3 reflected = sunshine;
          float scatter = exp(-max(0.,y)*11.);
          // Light escapes between layers, grazes their edges and fans
          // out into the lower air. Dense patches remain storm-dark on
          // the lee side. The far ridge is a stationary layer below them.
          vec3 daylight=mix(zenith,haze,.64*scatter);
          vec3 sky = daylight * (.065+.29*opacity*opacity+.52*thin+.21*scatter+.68*(1.-cloud));
          sky += reflected*(.081*scatter+warmth*(.22+2.31*thin*thin+4.34*lining)+.19*beam*spokes);
          sky += mix(daylight,vec3(1.),.54)*.41*thin*(1.-thin)*edge;
          float shafts = beam*spokes*(.27+edge);
          // Depth, irradiance and exposed strata on the first visible
          // slope. Unpremultiply filtered summit texels along the skyline.
          vec4 massif=texture2D(rangeMap,vec2(u-bearing,y/.27));
          vec3 bed=clamp(massif.rgb/max(.08,massif.a),0.,1.);
          vec3 rock=mix(stone,deposit,bed.b);
          float cover=smoothstep(.19,.72,folds*.73+.27*bank);
          float noon=(.51+.49*thin)*(1.-.69*cloud*cover);
          vec3 valley=rock*(reflected*bed.g*noon+.23*zenith)+zenith*(.046+.072*bed.g);
          float lowMist=1.-smoothstep(.04,.115,y+.024*(folds-.5));
          float air=clamp(.126+.54*bed.r+.12*mist+.085*cover+.15*lowMist,.13,.92);
          vec3 fogLight=mix(veil,zenith,.19)*(.54+.29*thin+.28*beam);
          valley=mix(valley,fogLight,air);
          valley+=reflected*(.012*spokes+.049*shafts);
          // The lip of the cliff disappears under the low moving cloud base.
          float bankEdge=.156+.18*(1.-cloud)+.082*(folds-.5);
          float visible=1.-.81*smoothstep(bankEdge,bankEdge+.052,y);
          sky=mix(sky,valley,massif.a*visible);
          // The visible foothills fade to the fog colour. Match that
          // colour below the cloud deck, then open gaps above the valley
          // floor. A brighter, uniform strip would reveal each polygon.
          vec3 rain = veil*(.88+.24*folds)+reflected*(.008+.12*shafts);
          sky+=reflected*(.062+.7*shafts)*beam*(1.-.66*cloud*opacity);
          vec3 clouds = mix(rain,sky,smoothstep(-.004,.072,y+.022*(folds-.5)));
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
  setLight(haze:T.Color,x:number,z:number,map:MapId='bastion',asset=skylineAsset(map,0,0,3)) {
    this.weather=climates[map];
    this.scattered.setHex(this.weather.mist);
    this.uniforms.zenith.value.setHex(this.weather.sky);
    this.uniforms.sunshine.value.setHex(this.weather.key);
    this.uniforms.haze.value.copy(haze);
    this.uniforms.sun.value.set(x,z).normalize();
    this.uniforms.bearing.value=Math.atan2(x,z)/(2*Math.PI);
    // Retain one belt. Switching sides changes its bearing only.
    const range=this.uniforms.rangeMap;
    if(range.value?.name!==asset && typeof document!=='undefined' && typeof document.createElementNS==='function'){
      range.value?.dispose();
      range.value=new T.TextureLoader().load(asset);
      range.value.name=asset;
      range.value.wrapS=T.RepeatWrapping;
    }
    this.uniforms.stone.value.setHex(outcrops[map][0]);
    this.uniforms.deposit.value.setHex(outcrops[map][1]);
    const dir = this.uniforms.sun.value;
    this.breakLight.set(-.766*dir.x-.643*dir.y,.32,.643*dir.x-.766*dir.y);
    this.uniforms.windowDir.value.set(this.breakLight.x,this.breakLight.z).normalize();
  }
  update(camera:T.PerspectiveCamera, fog:T.Fog, close:number, low:number, time=0) {
    const storm=T.MathUtils.smoothstep(low,.05,.66);
    this.mesh.visible = close > .45 || storm > .015;
    const depth=Math.max(storm,T.MathUtils.smoothstep(close,.14,.96));
    const air=this.weather;
    this.uniforms.front.value.set(air.cover,air.phase,time*air.wind);
    // Forward scattering warms the valley when shooting toward the
    // opening. Derive the heading from the actual camera on either team.
    const axis=camera.matrixWorld.elements, key=this.uniforms.sun.value;
    const sunward=Math.max(0,-axis[8]*key.x-axis[10]*key.y);
    const flare=sunward**6;
    fog.color.copy(this.uniforms.haze.value).multiplyScalar(1-depth*(.19+.37*air.cover));
    fog.color.lerp(this.scattered,.37*flare*depth);
    fog.far=Math.max(fog.far,depth*(121-22*air.cover),125*storm);
    if (!this.mesh.visible) return;
    this.uniforms.veil.value.copy(fog.color);
    // Let the far wall carry depth before it falls into the cloud bank.
    // A wide lens at ground level needs the whole sky even if the camera
    // is several vehicle lengths from its subject.
    const radius = fog.far * 1.01;
    this.mesh.position.set(camera.position.x,0,camera.position.z);
    const height = Math.max(1, camera.position.y);
    this.mesh.scale.set(radius, height + skyRise * radius, radius);
    this.uniforms.altitude.value = height / radius;
    this.uniforms.density.value = Math.max(storm,T.MathUtils.smoothstep(close,.45,1));
  }
}
