// One shadow-receiving surface. Wet reflections are local to the bay lights,
// so orbiting never requires a mirrored scene, depth buffer or second camera.
import * as THREE from 'three';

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

export function serviceDeck() {
  const radius = { value: 2 }, yaw = { value: 0 }, range = { value: 0 };
  const noise = deckNoise();
  const material = new THREE.MeshStandardMaterial();
  material.onBeforeCompile = shader => {
    shader.uniforms.deckRadius = radius;
    shader.uniforms.deckYaw = yaw;
    shader.uniforms.deckRange = range;
    shader.uniforms.deckNoise = { value: noise };
    shader.vertexShader = 'varying vec2 deckXZ;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ndeckXZ = position.xz;');
    shader.fragmentShader = /* glsl */ `
      varying vec2 deckXZ;
      uniform float deckRadius, deckYaw, deckRange;
      uniform sampler2D deckNoise;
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
        float r = length(p);
        float a = atan(p.y, p.x + .000001) / 6.2831853;
        float aa = max(.0001, length(fwidth(m)) * .52);
        float px = aa / R;
        float turn = 1. - smoothstep(1.-px, 1.+px, r);

        // A few metres per broad stain, down to centimetre-scale aggregate.
        vec4 broad = texture2D(deckNoise, m / 264.);
        vec4 stain = texture2D(deckNoise, m / 56. + .231);
        vec4 grit = texture2D(deckNoise, m / 9.7 - .316);
        vec4 fleck = texture2D(deckNoise, m / 1.74);
        vec4 streak = texture2D(deckNoise, m * vec2(.27, .009));
        vec4 ripple = texture2D(deckNoise, m * vec2(.021, .179));
        vec2 slab = vec2(5.4, 6.5);
        vec2 joint = abs(fract(m / slab + .5) - .5) * slab;
        float gab = deckBand(min(joint.x, joint.y), .013, aa) * clamp(.026/aa, 0., 1.);
        float oil = smoothstep(.51,.73, dot(vec3(broad.b,stain.b,grit.g), vec3(.45,.39,.16)));
        float wetness = dot(vec4(broad.r,stain.g,grit.b,ripple.a), vec4(.49,.31,.14,.06));
        // Feather pool boundaries as the floor recedes. Thin specular edges
        // otherwise break into white speckles in the largest service bays.
        float poolBlur = min(.074, .58 * fwidth(wetness));
        float pool = smoothstep(.54-poolBlur, .62+poolBlur, wetness + .06*gab);
        float damp = smoothstep(.26, .6, wetness);
        // Keep the service pad dry beneath the machine. Leave the stronger
        // reflections out in the apron on each side of the silhouette.
        float wetZone=smoothstep(.84,1.26,r);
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
        base *= 1.-.65*smoothstep(1.26,2.22,r);
        // The range display still shares this plane after the walls hide.
        // Let the material settle into a quieter background beyond the bay.
        diffuseColor.rgb = mix(base, vec3(.012,.016,.021), .8*smoothstep(2.15,3.43,r));
      `)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `
        float roughnessFactor = mix(clamp(.71-.265*damp-.112*pool-.076*turn+.10*(fleck.g-.5),.286,.84), .86, deckRange);
      `)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = turn * (.31+.23*race) * (1.-.72*pool);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        vec2 bump = (grit.rg-.5)*.092 + (fleck.rb-.5)*.125 + (stain.gr-.5)*.041;
        bump *= 1.-.82*pool;
        normal = normalize(normal + mat3(viewMatrix)*vec3(bump.x, 0., bump.y));
      `)
      .replace('#include <lights_fragment_end>', `
        #include <lights_fragment_end>
        reflectedLight.directSpecular *= .20 + .39 * wetZone;
        reflectedLight.indirectSpecular *= .38 + .35 * wetZone;
      `)
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        // Broken reflections stretch toward the viewer. Their broad shape
        // follows the hangar, while the wet film changes at physical scale.
        float wobble = (.045*grit.g+.079*ripple.r+.018*fleck.r-.071)*(1.-.6*pool);
        float x = abs(p.x+wobble);
        float broken = (.085+.34*damp+.60*pool) * (.38+.9*ripple.b+.27*fleck.r);
        broken *= (1.-.91*gap)*(1.-.57*tracks)*(1.-.65*seam*turn);
        float door = (1.-smoothstep(.22,.76,x)) * smoothstep(.16,1.18,-p.y);
        door *= (1.-smoothstep(1.78,2.96,-p.y)) * (.52+.48*streak.b);
        float stripe = exp(-abs(x-.37)*21.) * smoothstep(.35,1.22,-p.y) * (1.-smoothstep(1.73,2.79,-p.y));
        float side = exp(-abs(x-1.26)*6.4) * (1.-smoothstep(.13,1.91,abs(p.y)));
        side *= .47 + .94*stain.g;
        vec3 amber = vec3(1.,.385,.086);
        vec3 light = vec3(.33,.395,.47) * door + amber * (.32*stripe+.23*side);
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
