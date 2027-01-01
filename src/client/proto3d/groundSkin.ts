import * as THREE from 'three';
import type { Biome } from './landmarks.ts';

// Compressed channel means, repeats per 5 m cell, slope gain and wetness.
// Exaggerate feature size slightly so aggregate survives a grazing view.
const surfaces = {
  bastion: { mean:[.506,.516,.506,.542], repeats:1.42, normal:1.84, damp:.86 },
  basin:   { mean:[.523,.334,.519,.506], repeats:1.60, normal:1.12, damp:.06 },
  plains:  { mean:[.496,.314,.493,.519], repeats:1.28, normal:1.34, damp:.68 },
  steppe:  { mean:[.679,.661,.680,.461], repeats:1.32, normal:.92, damp:.45 },
};
const maps = new Map<Biome, THREE.Uniform<THREE.Texture>>();

export function skinReady(biome:Biome) {
  const skin=maps.get(biome)?.value;
  return !!skin && !(skin instanceof THREE.DataTexture);
}

export function groundSkin(biome:Biome, invalidate:()=>void) {
  const {mean,repeats,normal,damp} = surfaces[biome];
  let map = maps.get(biome);
  if (!map) {
    const pixel = new THREE.DataTexture(Uint8Array.from(mean, x=>Math.round(255*x)),1,1);
    pixel.needsUpdate = true;
    const data = new THREE.Uniform<THREE.Texture>(pixel);
    maps.set(biome,data);
    map = data;
    new THREE.TextureLoader().load('assets/maps/relief/'+biome+'-detail.webp', t=>{
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      data.value = t;
      pixel.dispose();
      invalidate();
    });
  }
  return {
    grassland:{value:biome==='plains'}, frozen:{value:biome==='steppe'},
    skinMap:map, skinMean:{value:new THREE.Vector4().fromArray(mean)},
    skinParams:{value:new THREE.Vector3(repeats,normal,damp)},
  };
}

export const skinDeclarations = `
  uniform bool frozen, grassland;
  uniform sampler2D skinMap;
  uniform vec4 skinMean;
  uniform vec3 skinParams;
`;

// Use explicit gradients before branching. A pixel at the horizon can span
// several metres even when the bottom of the frame shows individual stones.
export const skinFragment = `
  vec2 dx = dFdx(vGP), dy = dFdy(vGP);
  vec2 footprint = abs(dx)+abs(dy);
  float nearGround = 1.-smoothstep(.026,.097,length(footprint));
  float glossPatch = 0.;
  if (nearGround > 0.) {
    // Shear the two grain passes across different stretches of the road.
    // Smooth, metre-scale offsets break up the repeated pebble patterns
    // without drifting the joints or adding another texture lookup.
    vec2 drift = abs(fract(vGP.yx * vec2(.097,.113))-.5);
    vec2 uv = vGP * skinParams.x + .34*smoothstep(vec2(0.),vec2(.5),drift);
    vec2 gx = dx * skinParams.x, gy = dy * skinParams.x;
    // Coarse height from a second orientation. The relief shift is capped
    // even with the camera just above the road. Undo the UV rotation on XY.
    mat2 turn = mat2(.6,-.8,.8,.6);
    vec4 a = textureGrad(skinMap,turn*uv*.61+.36,turn*gx*.61,turn*gy*.61)-skinMean;
    vec2 offsetUV = sight * clamp(a.a*.045, -.016, .016);
    vec4 b = textureGrad(skinMap,uv-offsetUV,gx,gy)-skinMean;
    float blend = smoothstep(-.24,.22,bed.g+.64*grit.g+.35*(a.a-b.a));
    a.rb = a.rb*turn;
    vec4 chip = mix(b,a,.12+.76*blend);
    // Broad areas with less surface variation provide contrast against
    // patches of scoured stone. The mask stays fixed as the camera orbits.
    float patchG = textureLod(detailMap,vGP*.085+.73+strata.rb*.053,4.).g-scanMean.g;
    float polish = smoothstep(-.075,.09,patchG+tone*.17);
    // Shallow water stays in hollows. Dusty gravel has diffuse shoulders,
    // glossy low points flatten the normals and pick up reflected skylight.
    float pool = smoothstep(.08,.42,.42*wet-.55*tone-chip.a)*skinParams.z;
    glossPatch = nearGround * (.43*pool - .24*chip.a);
    slope += nearGround * (chip.rb*skinParams.y*(1.-.73*pool) - slope*pool*.46);
    float value = clamp(1.+chip.g*1.14+min(0.,chip.a)*.92-.36*pool,.31,1.72);
    diffuseColor.rgb *= mix(1.,value,nearGround);
    if (frozen) {
      float crust = nearGround * (.31+.63*polish)*(1.-.7*compacted);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.35,.386,.415)*exposure*(.91+chip.g*.38),crust*.59);
      slope *= 1.-crust*.58;
      glossPatch += crust*.1;
    } else if (grassland) {
      float soil = nearGround * smoothstep(.46,.97,polish+chip.a*.45) * (1.-.43*crest);
      vec3 loam = vec3(.132,.088,.046) * exposure * value * (1.+tone);
      diffuseColor.rgb = mix(diffuseColor.rgb,loam,.76*soil);
    } else if (isDeck>.5) {
      float worn = polish * nearGround;
      slope *= 1.-.52*worn;
      diffuseColor.rgb = mix(diffuseColor.rgb, surface*exposure,.63*worn);
      glossPatch += worn*.12;
      // Fractured expansion joints, with an occluded core and opposing
      // sloped shoulders. The scatter pass uses the same slab dimensions.
      vec2 spacing = vec2(1.80,1.35);
      vec2 joint = mod(vGP-vec2(.41,-.26)+spacing*.5,spacing)-spacing*.5;
      vec2 aa = max(footprint*.58,vec2(.001));
      float spall = smoothstep(.09,.32,-chip.g-.45*grit.g-.14*polish);
      float width = clamp(.005-.02*chip.a-.009*grit.g+.008*spall,.003,.022);
      vec2 seam = 1.-smoothstep(-aa,aa,abs(joint)-width);
      vec2 lip = 1.-smoothstep(aa,aa+.019,abs(joint));
      float wear = nearGround * smoothstep(-.20,.093,.084+tone+.32*chip.g-.19*polish);
      // Pour strips run lengthwise. Cross joints disappear first where
      // heavy traffic has compacted dirt and aggregate into the cuts.
      seam.x *= .65*(1.-.86*polish);
      lip.x *= .65*(1.-.86*polish);
      vec2 shoulder = max(lip-seam,vec2(0.));
      slope -= sign(joint) * shoulder*wear*(.47+.29*spall);
      diffuseColor.rgb *= 1.-wear*(.55*max(seam.x,seam.y)+.08*max(lip.x,lip.y));
      diffuseColor.rgb += vec3(.026,.022,.016)*wear*spall*max(shoulder.x,shoulder.y);
    }
  }
`;
