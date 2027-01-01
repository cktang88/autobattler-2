// One shadow-receiving surface. Wet reflections are local to the bay lights,
// so orbiting never requires a mirrored scene, depth buffer or second camera.
import * as THREE from 'three';
import type { Hangar } from './hangar.ts';
import { bayLamp } from './hoist.ts';

function deckNoise() {
  // Independent channels for relief, oil stains, tire streaks and aggregate.
  // Hardware mip filtering also removes shimmer when zoomed out to ranges.
  const data = new Uint8Array(128 * 128 * 4);
  let seed = 59418;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const noise = new THREE.DataTexture(data, 128, 128);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = noise.needsUpdate = true;
  return noise;
}

export function serviceDeck(maps:Hangar['maps'],cranePose:Hangar['cranePose']) {
  const radius = { value: 2 }, yaw = { value: 0 }, range = { value: 0 };
  const noise = deckNoise();
  const material = new THREE.MeshStandardMaterial();
  material.onBeforeCompile = shader => {
    shader.uniforms.portal = cranePose;
    shader.uniforms.deckRear = maps.rear;
    shader.uniforms.deckWing = maps.wing;
    shader.uniforms.deckReady = maps.ready;
    shader.uniforms.deckRadius = radius;
    shader.uniforms.deckYaw = yaw;
    shader.uniforms.deckRange = range;
    shader.uniforms.deckNoise = { value: noise };
    shader.vertexShader = 'varying vec2 deckXZ;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ndeckXZ = position.xz;');
    shader.fragmentShader = /* glsl */ `
      varying vec2 deckXZ;
      uniform float deckRadius, deckYaw, deckRange;
      uniform sampler2D deckNoise,deckRear,deckWing;
      uniform vec2 deckReady,portal;
      // Follow a reflected eye ray from the apron to the first wall.
      // The door is open, so continue to the yard behind its reveals.
      // Sample a roughness mip of the same textures as the architecture.
      vec3 reflectedHall(vec2 floorXZ,float radius,vec2 slope,float mip) {
        vec3 eye = cameraPosition / radius;
        vec3 d = vec3(floorXZ.x-eye.x, eye.y, floorXZ.y-eye.z);
        vec3 q = vec3(floorXZ.x,0.,floorXZ.y);
        float dt = max(0.,2.54+q.z)/max(.0001,-d.z);
        float side = max(0.,2.26-sign(d.x)*q.x)/max(.0001,abs(d.x));
        vec3 v=q+d*min(dt,side);
        v.y+=slope.y;
        // The upper machinery is in shade. Fade out the reflection
        // instead of stretching the top row of the gallery texture.
        float wall=1.-smoothstep(1.86,2.42,v.y);
        if(dt>side){
          vec2 tc=vec2((v.z+2.54+slope.x)/4.79,.029+v.y/2.2148);
          tc.x=1.-abs(mod(tc.x,2.)-1.);
          vec3 gallery=textureLod(deckWing,tc,mip).rgb*deckReady.y*.84;
          return mix(vec3(.022,.032,.044),gallery,wall*smoothstep(0.,.104,tc.x));
        }
        vec2 tc=vec2(.5+(v.x+slope.x)/4.52,.029+v.y/2.2148);
        float returnEdge=smoothstep(0.,.061,min(tc.x,1.-tc.x));
        // A rough apron blurs the jambs as well as the sky seen
        // through them. Feather the handoff without a second lookup.
        float opening=min(min(tc.x-.3145,.681-tc.x),(.566-tc.y)*.49);
        if(opening>0.){
          vec3 yard=q+d*max(0.,5.45+q.z)/max(.0001,-d.z);
          tc=vec2(.3205,.041)+vec2(.3535,.515)*vec2(.5+(yard.x+slope.x)/6.,(yard.y+.1)/3.3);
          tc=clamp(tc,vec2(.328,.062),vec2(.666,.54));
        }
        float edge=smoothstep(0.,.023+.012*mip,abs(opening));
        vec3 rear=mix(vec3(.064,.086,.104),textureLod(deckRear,tc,mip).rgb,edge);
        return mix(vec3(.022,.032,.044),rear*deckReady.x,wall*returnEdge);
      }
      float deckBand(float d, float w, float aa) {
        return 1. - smoothstep(w - aa, w + aa, abs(d));
      }
    ` + shader.fragmentShader
      .replace('#include <map_fragment>', /* glsl */ `
        // Only the inner turntable turns. Wetness, normal detail, tracks,
        // work lights and their reflections live in the fixed room.
        vec2 m = deckXZ * 5.;
        float R = 5. * deckRadius;
        vec2 p = m / R;
        float bayRadius=max(deckRadius,.8);
        vec2 bay=deckXZ/bayRadius;
        float r = length(p);
        float a = atan(p.y, p.x + .000001) / 6.2831853;
        float aa = max(.0001, length(fwidth(m)) * .52);
        float px = aa / R;
        float turn = 1. - smoothstep(1.-px, 1.+px, r);

        // Runoff follows the length of the service lane. A wet patch
        // spans a slab, while the pores in the concrete stay centimetric.
        vec4 broad = texture2D(deckNoise, m / vec2(510., 962.));
        vec4 stain = texture2D(deckNoise, m / 56. + .231);
        vec4 grit = texture2D(deckNoise, m / 9.7 - .316);
        vec4 fleck = texture2D(deckNoise, m / 1.74);
        vec4 streak = texture2D(deckNoise, m * vec2(.27, .009));
        vec4 ripple = texture2D(deckNoise, m * vec2(.021, .179));
        vec2 slab = vec2(5.4, 6.5);
        vec2 joint = abs(fract(m / slab + .5) - .5) * slab;
        float gab = deckBand(min(joint.x, joint.y), .013, aa) * clamp(.026/aa, 0., 1.);
        float oil = smoothstep(.51,.73, dot(vec3(broad.b,stain.b,grit.g), vec3(.45,.39,.16)));
        float wetness = dot(vec4(broad.r,stain.g,grit.b,ripple.a), vec4(.68,.23,.06,.03));
        // Feather pool boundaries as the floor recedes. Thin specular edges
        // otherwise break into white speckles in the largest service bays.
        float poolBlur = min(.074, .58 * fwidth(wetness));
        float pool = smoothstep(.55-poolBlur, .675+poolBlur, wetness + .06*gab);
        float damp = smoothstep(.25, .73, wetness);
        // Keep the service pad dry beneath the machine. Leave the stronger
        // reflections out in the apron on each side of the silhouette.
        float wetZone=smoothstep(.84,1.26,r)*(1.-.65*smoothstep(1.35,3.25,bay.y));
        pool*=wetZone*.83;
        damp*=.32+.68*wetZone;
        float wear = smoothstep(.27,.61, dot(vec3(stain.a,grit.a,fleck.b),vec3(.42,.36,.22)));

        // Twin black wheel bands down the approach and a turning arc.
        float lane = abs(abs(p.x + .035*p.y*p.y) - .36);
        float tracks = deckBand(lane, .059, .025+px) * (1.-smoothstep(-.55,.06,p.y));
        float arc = abs(length(p - vec2(1.45,.06)) - 1.51);
        tracks = max(tracks, deckBand(arc, .049, .027+px) * smoothstep(.28,.94,p.y));
        tracks *= (.24 + .76*streak.r) * (.65+.35*stain.a);
        vec3 slabColor = vec3(.047,.054,.063) * (.56+.33*broad.g+.33*stain.r+.22*grit.r);
        slabColor *= (1.-.59*gab) * (1.-.4*oil) * (1.-.44*damp);

        // Annular bearing gap, burnished lip and concentric steel races.
        float race = deckBand(r-.939,.05,px);
        float gap = max(deckBand(r-1.,.013,px), deckBand(r-.883,.008,px));
        float table = a + deckYaw / 6.2831853;
        float panel = abs(fract(table*16. + .5)-.5) * r * .393;
        float seam = deckBand(panel,.0024,px)*smoothstep(.34,.35,r);
        seam = max(seam, deckBand(r-.345,.0035,px)) * (1.-smoothstep(.871,.883,r));
        float polish = sin(214.*r + .8*grit.g) * .04 * clamp(.011/px,0.,1.);
        vec3 steel = mix(vec3(.036,.043,.05), vec3(.12,.129,.132), race);
        steel *= (.91 + polish + .07*grit.b + .11*stain.a) * (1.-.48*seam);
        steel *= 1.-.34*oil-.2*damp;
        float lip = max(deckBand(r-.978,.0042,px), deckBand(r-1.022,.003,px));
        vec3 base = mix(slabColor,steel,turn) + lip * vec3(.084,.093,.1);
        // Short worn warning sectors on the stationary side of the bearing.
        float sector = abs(fract(a*8.+.5)-.5);
        float hatch = smoothstep(.4,.56,fract(a*88. + r*10.));
        float warning = deckBand(r-1.067,.039,px) * (1.-smoothstep(.18,.21,sector));
        warning *= wear * clamp(.021/px,0.,1.);
        base = mix(base, mix(vec3(.015),vec3(.43,.205,.031),hatch), warning*.82);
        base *= (1.-.64*tracks) * (1.-.87*gap) * (.81+.38*fleck.a);
        // The outward-sloped apron, threshold grooves and two brass
        // wear strips stay fixed while the inspection table rotates.
        float entry=1.-smoothstep(.73,.84,abs(bay.x));
        float threshold=abs(bay.y+2.43);
        float drain=deckBand(threshold,.039,px)*entry;
        float tread=deckBand(fract(m.x/.19)-.5,.118,aa/.19);
        float vent=drain * mix(.28,tread,1.-smoothstep(.03,.085,aa));
        float rail=deckBand(threshold-.044,.0066,px)*entry;
        float line=deckBand(abs(bay.x)-.711,.0074,px)*smoothstep(1.14,1.46,-bay.y);
        float approach=1.-smoothstep(2.38,3.15,-bay.y);
        base=mix(base,vec3(.38,.245,.097),line*wear*approach*.63);
        base=mix(base,vec3(.056,.071,.081),.83*drain);
        base=base*(1.-.83*vent)+vec3(.142,.114,.077)*rail*wear;
        // The portal rolls on a pair of long inset rail heads. Give the
        // flanges a dark channel and the trucks a soft, stationary shadow.
        vec2 truck=vec2(abs(bay.x)-1.28,bay.y-portal.x);
        float rails=(1.-smoothstep(.36,.58,bay.y))*smoothstep(-2.5,-2.4,bay.y)*(1.-deckRange);
        float groove=deckBand(truck.x,.052,px)*rails;
        float head=deckBand(truck.x,.018,px)*rails;
        float shim=deckBand(abs(truck.x)-.043,.0034,px)*rails;
        base=mix(base,vec3(.006,.009,.013),groove);
        base+=vec3(.124,.132,.149)*(head*(.61+.49*streak.a)+.48*shim);
        vec2 foot=vec2(truck.x,max(abs(truck.y)-.256,0.));
        float weight=dot(foot,foot);
        float shade=(1.-deckRange)*(.38*exp(-14.*weight)+.52*exp(-75.*weight));
        base*=1.-shade;
        // Inset pairs of tie-down sockets. Their scalloped liners
        // and counterbores follow the rotating sectors, even at rest.
        float pinArc=abs(fract(table*16.)-.5)*.3265;
        float socket=length(vec2(pinArc,r-.833));
        float nearDetail=clamp(.011/px,0.,1.);
        base+=deckBand(socket-.017,.0025,px)*vec3(.098,.113,.122)*nearDetail;
        base*=1.-.83*deckBand(socket,.015,px)*nearDetail;
        base+=vec3(.074,.08,.088)*deckBand(max(pinArc,abs(r-.833)*2.7),.008,px)*nearDetail;
        float edge=min(2.26-abs(bay.x),2.54+bay.y+entry*3.);
        float footing=smoothstep(-.013,.16,edge);
        base *= (.48+.52*footing)*(1.-.49*smoothstep(1.26,2.22,r));
        // The range display still shares this plane after the walls hide.
        // Let the material settle into a quieter background beyond the bay.
        diffuseColor.rgb = mix(base, vec3(.012,.016,.021), .8*smoothstep(2.15,3.43,r));
      `)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `
        float roughnessFactor = mix(.71-.174*damp-.066*pool-.076*turn+.067*(fleck.g-.5), .86, deckRange);
      `)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = turn * (.31+.23*race) * (1.-.72*pool);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        vec2 bump = (grit.rg-.5)*.092 + (fleck.rb-.5)*.125 + (stain.gr-.5)*.041;
        bump *= 1.-.82*pool;
        normal = normalize(normal + mat3(viewMatrix)*vec3(bump.x, 0., bump.y));
      `)
      .replace('#include <lights_fragment_end>', `
        #include <lights_fragment_end>
        // A broad doorway washes over concrete. Suppress the point-like
        // glint from modelling that source as a directional light.
        reflectedLight.directSpecular *= .126/(1.+1.92*reflectedLight.directSpecular.g);
        // Most of the sky probe is screened by the roof. Let the
        // projected workshop and doorway supply the directional sheen.
        reflectedLight.indirectSpecular *= .26/(1.+.62*wetZone+3.8*reflectedLight.indirectSpecular.g);
      `)
      .replace('#include <fog_fragment>', /* glsl */ `
        #include <fog_fragment>
        float apronHaze=smoothstep(2.51,4.84,-bay.y)*(1.-deckRange);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.225,.281,.324),apronHaze);
      `)
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        // Broken reflections stretch toward the viewer. Their broad shape
        // follows the hangar, while the wet film changes at physical scale.
        float wobble = (.045*grit.g+.079*ripple.r+.018*fleck.r-.071)*(1.-.6*pool);
        float broken = (.090+.097*damp+.095*pool) * (.66+.41*ripple.b+.11*fleck.r);
        broken *= (1.-.95*shade)*(1.-.88*groove);
        broken *= (1.-.91*gap)*(1.-.57*tracks)*(1.-.65*seam*turn)*(1.-.74*drain);
        float loss = max(smoothstep(1.03,2.04,abs(bay.x)),smoothstep(1.52,2.37,-bay.y));
        vec3 light=vec3(0.);
        if(wetZone>.001 && deckRange<.5){
          float v=stain.b*.07+grit.r*.113+ripple.g*.128-.1555;
          vec2 slope=vec2(wobble,v)*(1.07-.55*pool);
          float mip=clamp(5.2+grit.a-.7*damp-1.51*pool+px*6.,2.6,6.2);
          vec3 ref=reflectedHall(bay,bayRadius,slope,mip);
          float fresnel=.23+.62*pow(1.-clamp(cameraPosition.y/length(vViewPosition),0.,1.),3.);
          light=ref*vec3(.9,1.,1.12)*(.46+fresnel+.14*loss)*footing;
          light+=max(vec3(0.),ref-vec3(.32,.19,.11))*vec3(.38,.22,.14);
          // Sky reflection on the exterior side of the door, rising
          // into mist at the quayside. Keep the interior floor dark.
          light=mix(light,vec3(.23,.31,.385),smoothstep(2.34,2.88,-bay.y));
          totalEmissiveRadiance+=vec3(.021,.032,.053)*entry*smoothstep(1.39,2.56,-bay.y);
        }
        if(deckRange<.5){
          // Project each work lamp through the wet film. The mirrored
          // lamp moves with the eye. The lit patch stays on the apron.
          vec3 eye=cameraPosition/bayRadius;
          vec2 lampPos=vec2(${bayLamp.x},portal.x+${bayLamp.z});
          vec2 ground=vec2(abs(bay.x),bay.y);
          float h=${bayLamp.y}*portal.y;
          vec2 spot=(ground-lampPos-vec2(-.026,.37)*portal.y)*vec2(3.7,1.99);
          vec2 mirror=mix(eye.xz,lampPos,eye.y/max(.001,h+eye.y));
          vec2 glint=ground-mirror+vec2(wobble*.62,.105*(stain.a-.5));
          float blur=1.-.26*pool;
          glint*=vec2(11.,2.7)/blur;
          float v=exp(-dot(glint,glint))*(.97+.74*ripple.g);
          float falloff=exp(-dot(spot,spot))*(1.-.77*shade)*(1.-.81*groove);
          vec3 task=vec3(1.,.58,.243);
          totalEmissiveRadiance+=task*((.051+.029*stain.r)*falloff+.88*v*broken*wetZone);
        }
        vec3 amber=vec3(1.,.385,.086);
        // Short, inset guide bars in the recessed threshold rail.
        float fixture=1.-smoothstep(.021-px,.021+px,abs(abs(bay.x)-.677));
        totalEmissiveRadiance+=amber*fixture*deckBand(threshold,.009,px)*(1.-deckRange)*2.66;
        // Recessed lamp lenses and spill across the wet rim.
        float window = 1.-smoothstep(.148,.164,sector);
        float lamp = deckBand(r-.945,.009,px) * window * clamp(.014/px,0.,1.);
        float spread = exp(-abs(r-.945+wobble*.45)*19.) * (1.-smoothstep(.13,.25,sector));
        totalEmissiveRadiance += (light * broken * wetZone * .68 + amber * (.23*spread*broken + 1.44*lamp)) * (1.-deckRange);
      `);
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  return { mesh, radius, yaw, range };
}
