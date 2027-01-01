import { prepareTerrain } from './terrainRange.ts';
import { ejecta } from '../proto3d/ejecta.ts';
// Battlefields authored in Blender (scripts/gen-map-bastion.py): a GLB of ground, land and structures centred on the
// origin, plus a shore-distance mask driving the animated water drawn around it here. Purely visual, like every map.

import { bastionWorks, weatherBastion } from './bastionWorks.ts';
import { lockWash } from '../proto3d/seaLocks.ts';
import { landmarks } from '../proto3d/landmarks.ts';
import { applyRelief } from '../proto3d/terrain3d.ts';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface BakedTerrain { group: THREE.Group; ground: THREE.Mesh; tint: THREE.Color }

/** half the size of the world square the shore mask covers (LAND_EXT in the generator) */
const SHORE_EXT = 110;
const WATER_Y = -0.8;
const WATER_SIZE = 1400;

function waterMaterial(shore: THREE.Texture, surface: THREE.Texture, locks: boolean): THREE.MeshStandardMaterial {
  const time = { value: 0 };
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, metalness: 0, envMapIntensity: 0.05 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.shoreMap = { value: shore };
    sh.uniforms.surfaceMap = { value: surface };
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGP = position.xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGP; uniform sampler2D shoreMap; uniform sampler2D surfaceMap; uniform float uTime; float wFoam; vec2 wWave;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 suv = vec2(vGP.x, -vGP.y) / ${(SHORE_EXT * 2).toFixed(1)} + 0.5;
        float wD = texture2D(shoreMap, clamp(suv, 0.0, 1.0)).r;
        float lockShade=1.0;
        ${locks ? lockWash : ''}
        // two drifting layers of the wave texture; a third, huge one keeps the open sea from reading as a repeat
        vec4 s1 = texture2D(surfaceMap, vGP * 0.019 + uTime * vec2(0.0035, 0.0022));
        vec4 s2 = texture2D(surfaceMap, vGP * 0.051 + uTime * vec2(-0.0062, 0.0031));
        vec4 s3 = texture2D(surfaceMap, vGP * 0.0043 + 0.3 + uTime * vec2(0.0006, -0.0004));
        wWave = (s1.rg + s2.rg - 1.0) * 1.1;
        float wNear = 1.0 - smoothstep(0.0, 0.14, wD);
        // foam only where water meets rock: its bubble lace thins out with distance from the shore and drifts in layers
        vec4 f1 = texture2D(surfaceMap, vGP * 0.037 + uTime * vec2(0.004, -0.003));
        vec4 f2 = texture2D(surfaceMap, vGP * 0.088 + uTime * vec2(-0.005, 0.004));
        float wLace = f1.b * 0.6 + f2.b * 0.55;
        // A swell rides in along the real shoreline. Wind tears the
        // broken crest into narrower streaks at the feet of the rocks.
        float wDepth = wD + (s3.r - 0.5) * 0.085;
        float wCrest = sin(101.*wDepth+uTime*1.13+s2.g*2.34);
        wFoam = smoothstep(.51,.883,wLace+.097*wCrest+.138*wNear) * wNear;
        // Under cloud the shelf and deep water share the sky's slate
        // cast. Reserve the highest values for the breaking wave tops.
        vec3 wDeep = vec3(.006,.016,.025), wMid = vec3(.014,.034,.043), wShal = vec3(.032,.065,.068);
        vec3 wCol = mix(wShal, wMid, smoothstep(.0,.13,wDepth));
        wCol = mix(wCol, wDeep, smoothstep(.094,.484,wD + (s3.g-.5)*.34));
        wCol += vec3(.009,.013,.015)*(1.+wCrest)*wNear;
        wCol *= 0.66 + 0.7 * s1.g * (0.6 + 0.8 * s2.r);
        // cloud shadow drifting over the water (swell channels only: the foam channel's cells would show as blobs)
        wCol *= 0.8 + 0.3 * smoothstep(0.35, 0.65, s3.g);
        diffuseColor.rgb = mix(wCol*lockShade, vec3(.42,.51,.54), wFoam*.67);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.95, wFoam);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + (viewMatrix * vec4(wWave.x, 0.0, wWave.y, 0.0)).xyz * (1.0 - wFoam) * 0.5);`)
      // sun glitter: a tight highlight on the wave faces only, because a broad specular lobe greys out the whole sea
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #if NUM_DIR_LIGHTS > 0
          vec3 gN = normalize(normal + (viewMatrix * vec4(wWave.x, 0.0, wWave.y, 0.0)).xyz * 0.9);
          vec3 gH = normalize(directionalLights[0].direction + normalize(vViewPosition));
          totalEmissiveRadiance += directionalLights[0].color * pow(max(dot(gN, gH), 0.0), 420.0) * 0.5 * (1.0 - wFoam);
        #endif`);
  };
  m.customProgramCacheKey = () => locks ? 'bakedwater12-locks' : 'bakedwater12';
  m.onBeforeRender = (_renderer,scene) => { time.value = scene.userData.fieldTime??performance.now()*.001; };
  return m;
}

// The berm and sea stacks share one scan across map changes and views.
// Leave the procedural outcrops on their vertex colours while it loads.
let stone: Promise<THREE.Texture> | undefined;
const outcropScan = new THREE.Uniform<THREE.Texture | null>(null);
function stoneTexture(dir: string) {
  if (dir === 'bastion' && stone) return stone;
  const request = new THREE.TextureLoader().loadAsync(`assets/maps/${dir}/rock.webp`).then(t => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  if (dir === 'bastion') {
    stone = request;
    // A failed background fetch must not prevent loading the actual map later.
    void request.then(t => { outcropScan.value = t; }, () => { stone = undefined; });
  }
  return request;
}

export function outcropMaterial(snow: boolean) {
  void stoneTexture('bastion');
  return terrainMaterial(null, snow);
}

/** Project along all three axes, with snow settling on upward-facing ledges. */
function terrainMaterial(rock: THREE.Texture | null, snow = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, metalness: 0, envMapIntensity: 0.6, vertexColors: !rock });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.rockMap = rock ? { value: rock } : outcropScan;
    sh.uniforms.snowpack = { value: snow };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLP; varying vec3 vLN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vLP = (instanceMatrix * vec4(position,1.)).xyz * vec3(2., 3.1, 2.);
          vLN = transformNormalByInverseViewMatrix(transformedNormal, viewMatrix);
        #else
          vLP = position; vLN = normal;
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLP; varying vec3 vLN; uniform sampler2D rockMap; uniform bool snowpack; float tHeight;
        vec3 tri(vec3 p, vec3 w) { return texture2D(rockMap, p.zy).rgb * w.x + texture2D(rockMap, p.xz).rgb * w.y + texture2D(rockMap, p.xy).rgb * w.z; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 tN = normalize(vLN);
        vec3 tW = pow(abs(tN), vec3(4.0)); tW /= tW.x + tW.y + tW.z;
        vec3 tA = tri(vLP * 0.075, tW), tB = tri(vLP * 0.021 + 0.37, tW);
        tHeight = dot(tA, vec3(0.333));
        vec3 tRock = tA * (0.55 + 0.95 * tB);
        ${rock ? `
        // Sea stacks collect snow above the spray and darken at the tide.
        float tSnow = smoothstep(0.56, 0.74, tN.y + (dot(tB, vec3(0.333)) - 0.34) * 1.2 + (tHeight - 0.3) * 0.7) * smoothstep(0.1, 1.6, vLP.y);
        float tWet = 1.0 - smoothstep(-0.8, 0.3, vLP.y);
        diffuseColor.rgb = mix(tRock * (1.0 - tWet * 0.6), vec3(0.74, 0.78, 0.84), tSnow * 0.92);` : `
        // Keep the tint of the local rock and the darker, buried heel.
        float vein = dot(tB,vec3(.333));
        float lodgement = smoothstep(.56,.83,tN.y+.68*tHeight+.47*vein);
        if (tHeight > .0) {
          diffuseColor.rgb *= clamp(.26 + 9. * tRock, vec3(.38),vec3(3.3));
          if (snowpack) diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.51,.59,.72),.81*lodgement);
        }`}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 sx = normalize(dFdx(-vViewPosition)), sy = normalize(dFdy(-vViewPosition));
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1) * faceDirection;
          vec2 dh = vec2(dFdx(tHeight), dFdy(tHeight)) * 4.0;
          normal = normalize(max(.001,abs(det)) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
        }`);
  };
  m.customProgramCacheKey = () => rock ? 'bakedterrain6' : 'berm';
  return m;
}

/** Load a baked map from public/assets/maps/<dir>/. Rejects if a file is missing or broken. */
export async function loadBakedMap(dir: string): Promise<BakedTerrain> {
  const base = `assets/maps/${dir}/`;
  const textures = new THREE.TextureLoader();
  const [gltf, shore, surface, rock] = await Promise.all([
    new GLTFLoader().loadAsync(`${base}map.glb`), textures.loadAsync(`${base}shore.png`),
    textures.loadAsync(`${base}water.webp`), stoneTexture(dir),
  ]);
  surface.wrapS = surface.wrapT = THREE.RepeatWrapping;
  surface.anisotropy = 4;
  const terrain = terrainMaterial(rock);
  const group = new THREE.Group();
  group.name = 'terrain';
  group.add(gltf.scene);
  let ground: THREE.Mesh | null = null;
  gltf.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const cloud = mesh.name.startsWith('cloud');
    if(dir==='bastion')weatherBastion(mesh);
    mesh.receiveShadow = !cloud;
    // the structures' shadows are baked softly into the field; live ones would lie across it as hard flat polygons
    mesh.castShadow = mesh.name === 'rocks';
    if (mesh.name === 'field') {
      ground = mesh;
      applyRelief(mesh.material as THREE.MeshStandardMaterial, 'bastion');
    }
    if (mesh.name === 'land' || mesh.name === 'rocks') mesh.material = terrain;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    for (const t of [mat.map, mat.normalMap, mat.emissiveMap]) if (t) t.anisotropy = 4;
  });
  if (!ground) throw new Error(`baked map ${dir} has no field mesh`);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(WATER_SIZE, WATER_SIZE).rotateX(-Math.PI / 2), waterMaterial(shore, surface, dir === 'bastion'));
  water.position.y = WATER_Y;
  water.name = 'tide';
  water.receiveShadow = false;
  group.add(water);
  if (dir === 'bastion') group.add(ejecta('bastion',92,96), bastionWorks(), landmarks('bastion', 92, 96));
  group.traverse(o => { if (o instanceof THREE.Mesh && !o.name.startsWith('cloud')) prepareTerrain(o); });
  return { group, ground, tint: new THREE.Color(1, 1, 1) };
}
