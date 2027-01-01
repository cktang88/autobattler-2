import type { Material } from 'three';
type Shader = Parameters<Material['onBeforeCompile']>[0];

// citadel() in gen-map-bastion.py exports one unwrapped box batch per
// side. The front of each lens faces the field, except the apron inlay.
export function signalLenses(sh: Shader) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec4 vLamp;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      float front = abs(position.x)<47. ? normal.y : -sign(position.x)*normal.x;
      vLamp = vec4(position, front);`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec4 vLamp;')
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 p = abs(vLamp.xyz), fw = fwidth(vLamp.xyz);
      bool keep = p.x>62. && p.x<64.;
      if(p.x<49. || keep) {
        bool apron = p.x<47., lintel = p.x>48. && !keep, corner = p.z>40.;
        float crosswise, edge, pitch, aa;
        if(apron || lintel) {
          // Cut the long marker at the door seam, latches and outboard
          // guides. Fixed broad bays stay distinct from a passing tracer.
          float lengthScale = apron ? 23. : 9.5;
          float along = p.z/lengthScale;
          float gap = min(min(along-.042,.976-along),
                          min(abs(along-.21)-.015,abs(along-.77)-.022));
          crosswise = apron ? (p.x-46.62)/.07 : (p.y-3.52)*10.;
          edge = 1.-gap*lengthScale*10.;
          pitch = vLamp.z;
          aa = apron ? fw.x/.07 : fw.y*10.;
        } else if(keep) {
          bool central = p.z<1.;
          float radius = central ? .45 : .2;
          crosswise = (p.z-(central ? 0. : 7.))/radius;
          edge = 1.-((central ? 2.1 : 1.3)-abs(p.y-(central ? 12.3 : 11.7)))/radius;
          pitch = p.y;
          aa = fw.z/radius;
        } else {
          float spacing = corner ? 1.2 : 1.1;
          float off = p.z-(corner ? 49.5 : 14.5);
          crosswise = (off-spacing*round(off/spacing))/.17;
          edge = 1.-((corner ? 1.3 : 1.6)-abs(p.y-(corner ? 3.3 : 2.5)))/.17;
          pitch = p.y;
          aa = fw.z/.17;
        }
        float width = clamp(.5*aa,.01,.24);
        float d = max(abs(crosswise),edge)+.5*max(0.,abs(crosswise)+edge-1.31);
        float lens = step(.5,vLamp.w)*(1.-smoothstep(.64-width,.64+width,d));
        float rail = max(0.,1.-abs(d-.81)*7.)*step(.5,vLamp.w);
        diffuseColor.rgb = vec3(.045,.056,.067)+rail*vec3(.32,.31,.27);
        // Recessed twin optics behind a continuous diffuser. Let them
        // resolve to the mean output before their spacing becomes subpixel.
        float density = apron || lintel ? 4. : 6.5;
        float optic = abs(fract(pitch*density)-.5)*2.;
        float channel = abs(crosswise)-.21;
        float core = max(0.,1.-25.*channel*channel-1.8*optic*optic);
        core *= 1.-smoothstep(.065,.26,density*(apron || lintel ? fw.z : fw.y));
        totalEmissiveRadiance *= lens*(.67+.46*max(0.,1.-2.4*d*d)+core*.5);
        totalEmissiveRadiance += vec3(.91,.94,1.)*core*.18*lens;
      }`);
}

// Shared by the original concrete, armoured gates and the steel
// backing plates. Confine reflected light to the nearest housing.
export function signalWash(sh: Shader) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vPier;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPier=position;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vPier;')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec3 pier = abs(vPier);
      if(pier.x>46.7 && pier.x<50. && pier.y<5.7) {
        bool lintel = pier.z<11., corner = pier.z>40.;
        vec3 centre = lintel ? vec3(48.41,3.52,0.) :
          (corner ? vec3(47.32,3.3,49.5) : vec3(47.85,2.5,14.5));
        vec3 q = pier-centre;
        float interval = corner ? 1.2 : 1.1;
        if(!lintel) q.z -= interval*clamp(round(q.z/interval),-1.,1.);
        q.yz = max(vec2(0.),abs(q.yz)-(lintel ? vec2(.08,9.29) : vec2(corner ? 1.28 : 1.58,.14)));
        float falloff = max(0.,1.-dot(q,q)*1.6);
        vec3 hue = vPier.x<0. ? vec3(.12,.38,1.) : vec3(1.,.085,.023);
        totalEmissiveRadiance += hue*(.052+.14*diffuseColor.g)*falloff*falloff;
      }`);
}
