// Prototype materials. Unit parts share one painted-metal PBR "uber" material per team (makeKit): a per-vertex row id
// picks the part role (team armour, off-white shell, dark mechanics, gunmetal, steel, emissives; see PAINT_PLAN), and
// surface3d.ts adds triplanar plate seams / wear / grime. paint() is the older standalone triplanar panel material.

import * as THREE from 'three';
import { ENAMELS } from './livery.ts';
import { TEAM_PAL } from '../render/palette.ts';
import type { UMat, MatLike } from './geo.ts';
import { surfaceUniforms, loadSurfaceTextures, SD_VERT_DECL, SD_VERT_MAIN, SD_FRAG_DECL, SD_APPLY, sdBumpGLSL } from './surface3d.ts';
export type { UMat, MatLike };

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** RGB data texture: R = albedo tint, G = height (seams, rivets, hatches), B = edge wear / chipping. Tileable. */
function makePanelTexture(): THREE.DataTexture {
  const N = 1024;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const cr = mk(), cg = mk(), cb = mk();
  const gr = cr.getContext('2d')!, gg = cg.getContext('2d')!, gb = cb.getContext('2d')!;
  const r = rng(4242);
  gr.fillStyle = 'rgb(206,206,206)'; gr.fillRect(0, 0, N, N);
  gg.fillStyle = 'rgb(150,150,150)'; gg.fillRect(0, 0, N, N);
  gb.fillStyle = '#000'; gb.fillRect(0, 0, N, N);
  // recursive panel subdivision (borders land on 0/N so the texture tiles)
  const panels: [number, number, number, number][] = [];
  const split = (x: number, y: number, w: number, h: number, d: number) => {
    const minS = 150;
    if ((w < minS * 1.6 && h < minS * 1.6) || d > 4 || (d > 1 && r() < 0.18)) { panels.push([x, y, w, h]); return; }
    const vert = w > h ? true : h > w ? false : r() < 0.5;
    const cut = 0.38 + r() * 0.24;
    if (vert && w > minS * 1.3) { split(x, y, w * cut, h, d + 1); split(x + w * cut, y, w * (1 - cut), h, d + 1); }
    else if (!vert && h > minS * 1.3) { split(x, y, w, h * cut, d + 1); split(x, y + h * cut, w, h * (1 - cut), d + 1); }
    else panels.push([x, y, w, h]);
  };
  split(0, 0, N, N, 0);
  for (const [x, y, w, h] of panels) {
    const tint = 190 + r() * 38;
    gr.fillStyle = `rgb(${tint},${tint},${tint})`; gr.fillRect(x, y, w, h);
    // slow gradient across the panel (uneven repaint)
    const lg = gr.createLinearGradient(x, y, x + w * (r() < 0.5 ? 1 : 0.2), y + h * (r() < 0.5 ? 1 : 0.2));
    lg.addColorStop(0, 'rgba(255,255,255,0.05)'); lg.addColorStop(1, 'rgba(0,0,0,0.07)');
    gr.fillStyle = lg; gr.fillRect(x, y, w, h);
    // seam groove: dark in height + albedo
    gg.strokeStyle = 'rgb(40,40,40)'; gg.lineWidth = 4; gg.strokeRect(x + 2, y + 2, w - 4, h - 4);
    gg.strokeStyle = 'rgb(190,190,190)'; gg.lineWidth = 2; gg.strokeRect(x + 6.5, y + 6.5, w - 13, h - 13);
    gr.strokeStyle = 'rgba(20,20,20,0.45)'; gr.lineWidth = 2.5; gr.strokeRect(x + 2, y + 2, w - 4, h - 4);
    // rivets
    for (let px = x + 14; px < x + w - 10; px += 36) for (const py of [y + 14, y + h - 14]) { gg.fillStyle = 'rgb(235,235,235)'; gg.beginPath(); gg.arc(px, py, 2.6, 0, 7); gg.fill(); }
    for (let py = y + 14; py < y + h - 10; py += 36) for (const px of [x + 14, x + w - 14]) { gg.fillStyle = 'rgb(235,235,235)'; gg.beginPath(); gg.arc(px, py, 2.6, 0, 7); gg.fill(); }
    // wear along the edges: chipped paint
    for (let i = 0; i < w / 6; i++) {
      const o = r() < 0.5;
      const px = x + r() * w, py = o ? y + 5 + r() * 6 : y + h - 11 + r() * 6;
      gb.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`; gb.fillRect(px, py, 2 + r() * 9, 1 + r() * 3);
    }
    for (let i = 0; i < h / 6; i++) {
      const o = r() < 0.5;
      const px = o ? x + 5 + r() * 6 : x + w - 11 + r() * 6, py = y + r() * h;
      gb.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`; gb.fillRect(px, py, 1 + r() * 3, 2 + r() * 9);
    }
    // features: hatch / vent slots / bolt plate
    const f = r();
    if (f < 0.3 && w > 90 && h > 90) {
      const hw = w * (0.35 + r() * 0.25), hh = h * (0.3 + r() * 0.25), hx = x + (w - hw) / 2, hy = y + (h - hh) / 2;
      gg.fillStyle = 'rgb(176,176,176)'; gg.fillRect(hx, hy, hw, hh);
      gg.strokeStyle = 'rgb(50,50,50)'; gg.lineWidth = 3; gg.strokeRect(hx, hy, hw, hh);
      gg.fillStyle = 'rgb(60,60,60)'; gg.fillRect(hx + hw * 0.4, hy + hh * 0.45, hw * 0.2, 7);
    } else if (f < 0.5 && w > 90 && h > 90) {
      const sx = x + w * 0.2, sw = w * 0.6;
      for (let k = 0; k < 6; k++) { gg.fillStyle = 'rgb(24,24,24)'; gg.fillRect(sx, y + h * 0.25 + k * (h * 0.5 / 6), sw, 5); gr.fillStyle = 'rgba(10,10,10,0.6)'; gr.fillRect(sx, y + h * 0.25 + k * (h * 0.5 / 6), sw, 5); }
    } else if (f < 0.62) {
      gr.fillStyle = 'rgba(255,255,255,0.06)'; gr.fillRect(x + 12, y + 12, w - 24, h - 24);
    }
  }
  // vertical grime streaks and blotches
  for (let i = 0; i < 90; i++) {
    const x = r() * N, y = r() * N, l = 40 + r() * 200;
    const g2 = gr.createLinearGradient(x, y, x, y + l);
    g2.addColorStop(0, 'rgba(30,24,16,0.0)'); g2.addColorStop(0.2, `rgba(30,24,16,${0.08 + r() * 0.1})`); g2.addColorStop(1, 'rgba(30,24,16,0)');
    gr.fillStyle = g2; gr.fillRect(x, y, 2 + r() * 5, l);
  }
  for (let i = 0; i < 160; i++) {
    const x = r() * N, y = r() * N, rad = 12 + r() * 60;
    const g2 = gr.createRadialGradient(x, y, 0, x, y, rad);
    const dark = r() < 0.7;
    g2.addColorStop(0, dark ? 'rgba(25,20,14,0.10)' : 'rgba(255,255,255,0.07)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
    gr.fillStyle = g2; gr.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // scratches
  gb.strokeStyle = 'rgba(255,255,255,0.55)'; gb.lineWidth = 1;
  for (let i = 0; i < 160; i++) { const x = r() * N, y = r() * N; gb.beginPath(); gb.moveTo(x, y); gb.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 24); gb.stroke(); }
  // pack channels
  const out = new Uint8Array(N * N * 4);
  const dr = gr.getImageData(0, 0, N, N).data, dg = gg.getImageData(0, 0, N, N).data, db = gb.getImageData(0, 0, N, N).data;
  for (let i = 0; i < N * N; i++) { out[i * 4] = dr[i * 4]; out[i * 4 + 1] = dg[i * 4]; out[i * 4 + 2] = db[i * 4]; out[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(out, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

/** Decal atlas (4x4 tiles of 128 px): hazard stripes, team chevron / bars / roundel, white digits 0-9, stencil bar. */
function makeDecalAtlas(accent: string): THREE.CanvasTexture {
  const S = 512, T = 128;
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!;
  const tile = (i: number) => [(i % 4) * T, Math.floor(i / 4) * T] as const;
  { // 0 hazard
    const [x, y] = tile(0);
    g.save(); g.beginPath(); g.rect(x + 2, y + 2, T - 4, T - 4); g.clip();
    g.fillStyle = '#86714d'; g.fillRect(x, y, T, T);
    g.fillStyle = '#343539';
    for (let k = -T; k < T * 2; k += 32) { g.beginPath(); g.moveTo(x + k, y + T); g.lineTo(x + k + 16, y + T); g.lineTo(x + k + 16 + T, y); g.lineTo(x + k + T, y); g.fill(); }
    g.restore();
  }
  { // 1 chevron
    const [x, y] = tile(1);
    g.fillStyle = accent;
    g.beginPath(); g.moveTo(x + 14, y + 20); g.lineTo(x + 70, y + 20); g.lineTo(x + 114, y + 64); g.lineTo(x + 70, y + 108); g.lineTo(x + 14, y + 108); g.lineTo(x + 58, y + 64); g.fill();
  }
  { // 2 bars
    const [x, y] = tile(2);
    g.fillStyle = accent; g.fillRect(x + 6, y + 14, T - 12, 28); g.fillRect(x + 6, y + 56, T - 12, 14); g.fillRect(x + 6, y + 84, T - 12, 14);
  }
  { // 3 roundel
    const [x, y] = tile(3);
    g.strokeStyle = accent; g.lineWidth = 10; g.beginPath(); g.arc(x + 64, y + 64, 44, 0, 7); g.stroke();
    g.fillStyle = accent; g.beginPath(); g.arc(x + 64, y + 64, 20, 0, 7); g.fill();
  }
  g.fillStyle = '#dcdfd6'; g.font = '700 104px Arial Narrow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let d = 0; d < 10; d++) { const [x, y] = tile(4 + d); g.fillText(String(d), x + 64, y + 70); }
  { const [x, y] = tile(14); g.fillStyle = '#dcdfd6'; g.fillRect(x + 8, y + 52, T - 16, 22); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
/** uv rect of atlas tile i (v measured from the bottom, three's convention) */
export const atlasUV = (i: number): [number, number, number, number] => {
  const x = (i % 4) / 4, y = 1 - (Math.floor(i / 4) + 1) / 4;
  return [x + 0.004, y + 0.004, x + 0.25 - 0.004, y + 0.25 - 0.004];
};

let panelTex: THREE.DataTexture | null = null;
const cache = new Map<string, THREE.MeshStandardMaterial>();

const GLSL_FNS = /* glsl */ `
float h31(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
vec3 triBump(vec3 sp, vec3 sn, vec2 dH, float fd){
  vec3 sx = normalize(dFdx(sp)), sy = normalize(dFdy(sp));
  vec3 r1 = cross(sy, sn), r2 = cross(sn, sx);
  float det = dot(sx, r1) * fd;
  vec3 grad = sign(det) * (dH.x * r1 + dH.y * r2);
  return normalize(abs(det) * sn - grad);
}`;

export interface PaintOpts {
  rough?: number; metal?: number; scale?: number; wear?: number; bump?: number; dirt?: number;
  camo?: [string, string, string]; camoScale?: number;
}

/** Standard material with the triplanar panel/camo/grime shader. */
export function paint(color: string, o: PaintOpts = {}): THREE.MeshStandardMaterial {
  const key = JSON.stringify([color, o]);
  let m = cache.get(key);
  if (m) return m;
  panelTex ??= makePanelTexture();
  const tex = panelTex;
  m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.7, metalness: o.metal ?? 0.2, envMapIntensity: 1 });
  const col = (s: string) => new THREE.Color(s);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.triMap = { value: tex };
    sh.uniforms.triScale = { value: o.scale ?? 0.8 };
    sh.uniforms.camoA = { value: col(o.camo?.[0] ?? '#000') };
    sh.uniforms.camoB = { value: col(o.camo?.[1] ?? '#000') };
    sh.uniforms.camoC = { value: col(o.camo?.[2] ?? '#000') };
    sh.uniforms.camoOn = { value: o.camo ? 1 : 0 };
    sh.uniforms.camoScale = { value: o.camoScale ?? 1.1 };
    sh.uniforms.wearAmt = { value: o.wear ?? 0.7 };
    sh.uniforms.bumpK = { value: o.bump ?? 2.2 };
    sh.uniforms.dirtAmt = { value: o.dirt ?? 1 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTP; varying vec3 vTN; varying float vWY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTP = position; vTN = normal; vWY = (modelMatrix * vec4(position, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTP; varying vec3 vTN; varying float vWY; uniform sampler2D triMap; uniform float triScale; uniform vec3 camoA; uniform vec3 camoB; uniform vec3 camoC; uniform float camoOn; uniform float camoScale; uniform float wearAmt; uniform float bumpK; uniform float dirtAmt;\n' + GLSL_FNS)
      .replace('#include <map_fragment>', /* glsl */ `
        vec3 tb = pow(abs(normalize(vTN)), vec3(8.0)); tb /= (tb.x + tb.y + tb.z);
        vec3 tp = vTP * triScale;
        vec3 tc = texture2D(triMap, tp.zy).rgb * tb.x + texture2D(triMap, tp.xz + vec2(.37, .11)).rgb * tb.y + texture2D(triMap, tp.xy + vec2(.71, .53)).rgb * tb.z;
        float tH = tc.g; float tWear = tc.b;
        if (camoOn > 0.5) {
          vec3 cp = vTP * camoScale;
          float n1 = vn(cp * 1.0 + 3.1) * 0.65 + vn(cp * 2.3 + 11.0) * 0.35;
          float n2 = vn(cp * 1.7 + 41.0) * 0.6 + vn(cp * 3.9 + 7.0) * 0.4;
          vec3 cc = camoA;
          cc = mix(cc, camoB, smoothstep(0.48, 0.51, n1));
          cc = mix(cc, camoC, smoothstep(0.56, 0.59, n2) * (1.0 - smoothstep(0.48, 0.51, n1) * 0.5));
          diffuseColor.rgb = cc;
        }
        diffuseColor.rgb *= clamp(tc.r * 1.22, 0.0, 1.2);
        diffuseColor.rgb *= 0.86 + 0.14 * vn(vTP * 1.7);
        float dirt = smoothstep(0.5, 0.0, vWY) * (0.3 + 0.7 * vn(vTP * 7.0)) * dirtAmt;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.17, 0.12) * (0.6 + 0.8 * tc.r), dirt * 0.62);
        float wearM = tWear * wearAmt * smoothstep(0.25, 0.7, vn(vTP * 8.0 + 5.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.43, 0.43, 0.42), wearM * 0.8);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (1.12 - wearM * 0.55) + dirt * 0.18, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.85, clamp(wearM * 1.4, 0.0, 1.0));')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = triBump(-vViewPosition, normal, vec2(dFdx(tH), dFdy(tH)) * bumpK, faceDirection);');
  };
  m.customProgramCacheKey = () => 'tri2';
  cache.set(key, m);
  return m;
}

// ---- uber material: every static part of a unit shares one program/material; the part type is a per-vertex id ----
// Painted-metal PBR (MeshStandardMaterial): each row (part role) has its own colour, roughness and metalness, so glossy
// team paint, satin off-white shells, dark gunmetal mechanics and bare steel all catch the sun / sky environment
// differently. A gentle painted top-light, bevel brightening on chamfer faces (geometry is flat-shaded), soft
// ground-contact darkening and a faint cool rim stay on top. Crisp lit edges come from the screen-space edge pass
// (render3d/outline3d.ts). Surface detail (surface3d.ts: triplanar plate seams, rivets, hatches, stencils, chipped
// edges, grime streaks) modulates each row's colour / roughness / normal by the row's det / wear / grime weights.
interface Row {
  color: string; bev?: number; rim?: number; ao?: number; em?: string; emI?: number;
  /** panel seams / rivets / stencils (cavity + bump) weight, default 1 */
  det?: number;
  /** chipped paint / scratches weight, default 1 */
  wear?: number;
  /** grime / streaks / mottling weight, default 1 */
  grime?: number;
  /** PBR roughness / metalness (defaults: satin paint) */
  rough?: number; metal?: number;
}

const N_ROWS = 22; // 16 paint roles + 6 metal finishes (METAL_FINISH)

function makeUber(rows: Row[]): THREE.MeshStandardMaterial {
  const A: THREE.Vector4[] = [], B: THREE.Vector4[] = [], E: THREE.Vector4[] = [], M: THREE.Vector4[] = [];
  for (let i = 0; i < N_ROWS; i++) {
    const r = rows[i] ?? rows[0];
    const c = new THREE.Color(r.color);
    const lit = (r.emI ?? 0) > 0 && r.color === '#000000';
    A.push(new THREE.Vector4(c.r, c.g, c.b, lit ? 0 : r.det ?? 1));
    B.push(new THREE.Vector4(r.bev ?? 1, r.rim ?? 1, lit ? 0 : r.wear ?? 1, r.ao ?? 1));
    const e = new THREE.Color(r.em ?? '#000');
    E.push(new THREE.Vector4(e.r * (r.emI ?? 0), e.g * (r.emI ?? 0), e.b * (r.emI ?? 0), lit ? 0 : r.grime ?? 1));
    M.push(new THREE.Vector4(lit ? 1 : r.rough ?? 0.5, lit ? 0 : r.metal ?? 0.1, 0, 0));
  }
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, metalness: 0.1, envMapIntensity: 1 });
  loadSurfaceTextures();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uA = { value: A }; sh.uniforms.uB = { value: B }; sh.uniforms.uE = { value: E }; sh.uniforms.uM = { value: M };
    Object.assign(sh.uniforms, surfaceUniforms);
    sh.uniforms.enamel = { value: Object.values(ENAMELS).map(hex => new THREE.Color(hex)) };
    sh.uniforms.rimCol = { value: new THREE.Color('#a9c8ff') };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float mid; attribute vec3 edgeDist; varying vec3 vEdge; varying float vMid; varying vec3 vWN; varying float vWY;' + SD_VERT_DECL)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMid = mid; vEdge = edgeDist * 4.0;${SD_VERT_MAIN}
        vec4 wpS = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpS = instanceMatrix * wpS;
        #endif
        vWY = (modelMatrix * wpS).y;`)
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\nvWN = inverseTransformDirection(transformedNormal, viewMatrix);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vMid; varying vec3 vWN; varying float vWY; varying vec3 vEdge;
uniform vec4 uA[${N_ROWS}]; uniform vec4 uB[${N_ROWS}]; uniform vec4 uE[${N_ROWS}]; uniform vec4 uM[${N_ROWS}]; uniform vec3 enamel[${Object.keys(ENAMELS).length}]; uniform vec3 rimCol;${SD_FRAG_DECL}`)
      .replace('#include <map_fragment>', /* glsl */ `
        int mi = int(floor(vMid + 0.5));
        vec4 rA = uA[mi], rB = uB[mi], rM = uM[mi];
        vec3 wn = normalize(vWN);
        vec3 base = rA.rgb;
        // Vary the satin finish only. A continuous paint coat crosses panel seams.
        float pj = clamp((vMid - float(mi)) * 5.0, -1.0, 1.0);
        // Use the authored triplanar panel lines. A second grid crossing the
        // actual armour joints used to bisect hatches and wrap over castings.
        bool painted = mi == 0 || mi == 2 || mi == 15;
        // Factory paint on the main shell and gun jacket. Keep the
        // raised armour panels in unit colours. Recognition shapes use
        // local plate coordinates so their boundaries survive animation.
        // A large colored mass helps identification at map scale. Resolve
        // it into a recognition band on neutral armor up close.
        vec3 coatDx = dFdx(vSdP) * vSdV.y, coatDy = dFdy(vSdP) * vSdV.y;
        float field = smoothstep(.012, .071, length(abs(coatDx)+abs(coatDy)));
        if (painted && vCoat > 0.5) {
          float code = floor(vCoat - 0.5);
          float scheme = floor(code / 16.0);
          vec3 coat = enamel[int(mod(code, 16.0))];
          vec2 p = vSdP.xz * vSdV.y;
          float region = floor(vSdV.w / 32.0);
          float boundary = scheme < .5 ? abs(p.y) - .155 :
            scheme < 1.5 ? .39 - abs(p.y) :
            scheme < 2.5 ? .32 - p.x :
            abs(p.x + abs(p.y) * .65 - .24) - .104;
          float mark = 1.0 - smoothstep(-.014,.014,boundary);
          float bandEdge = abs(boundary + .073) - .075;
          float stripe = 1.0 - smoothstep(-.007,.007,bandEdge);
          mark = mix(stripe, mark, field);
          coat = mix(vec3(dot(coat, vec3(.2126,.7152,.0722))), coat, .5 + .43*field);
          // Pale ceramic shields, enamel body, recessed backing plates.
          // Lift the painted surfaces without lifting the exposed mechanism.
          coat = mix(coat * 1.08, vec3(.58,.602,.61), mi == 2 ? .52 : .145);
          // A rotating weapon carries a darker jacket and shoulder caps.
          if (region > .5) mark = 0.0;
          coat *= (mi == 15 ? .34 : 1.0) * (region > .5 ? .72 : 1.0);
          vec3 teamPaint = mix(uA[0].rgb, uA[9].rgb, .72);
          base = mix(coat, teamPaint, mi == 2 ? mix(.07,.82,field) : .045 + .87 * mark);
        }
        // painted top-light (subtle: the lighting does the form) + darker undersides (fake AO for faces looking down)
        base *= mix(0.86, 1.02, smoothstep(-0.7, 0.85, wn.y));
        base *= mix(1.0, mix(0.72, 1.0, smoothstep(-0.75, -0.05, wn.y)), rB.w);
        // bevel brightening on chamfers (normals between side and up): barely there, real plates have sharp edges
        float bev = smoothstep(0.22, 0.42, wn.y) * (1.0 - smoothstep(0.8, 0.93, wn.y));
        base = mix(base, base * 1.04 + vec3(0.004), bev * rB.x);
        // grounded: dust on the running gear right at the ground (wheels, track bottoms, feet), a little ground-contact
        // darkening; a fixed band, so it must stay thin: a 0.5-cell band covered whole low hulls (wheeled / half-track
        // scouts and raiders came out sand-washed head to toe while walkers above it stayed clean)
        float dustK = (1.0 - smoothstep(0.0, 0.14, vWY)) * rB.w * 0.6;
        base *= mix(1.0, mix(0.8, 1.0, smoothstep(0.0, 0.18, vWY)), rB.w);
        base = mix(base, vec3(0.43, 0.37, 0.28) * (0.75 + 0.5 * dot(base, vec3(0.33))), dustK * (0.28 + 0.2 * (1.0 - smoothstep(-0.3, 0.3, wn.y))));
        // ---- surface detail (surface3d.ts): per-mesh skin layer, per-row weights ----
        float sdRowDet = rA.w, sdRowWear = rB.z, sdRowGrime = uE[mi].w; vec3 sdAccent = uA[9].rgb;
        ${SD_APPLY}
        // Measure the texture footprint in object space. The same worn rim
        // should merge into a solid silhouette before the camera sees sparkles.
        float footprint = sdFootprint;
        float px = footprint / max(0.3, vSdV.y);
        float closeUp = 1.0 - smoothstep(0.005, 0.046, footprint);
        // Black oxide under the jackets, satin phosphate on exposed panels.
        // Ease back to factory paint as the gun drops below recognition size.
        bool weapon = sdRegion == 1.0;
        float machined = weapon ? (1.0 - smoothstep(0.014, 0.078, footprint)) : 0.0;
        if (painted && weapon) {
          vec3 finish = mi == 2 ? vec3(0.151,0.168,0.18) :
            mi == 15 ? vec3(0.028,0.034,0.042) : vec3(0.067,0.078,0.089);
          base = mix(base, finish * (0.71 + 0.29 * sdCav + 0.1 * pj), machined * (mi == 2 ? 0.52 : 0.69));
          sdMetal = max(sdMetal, machined * (mi == 2 ? 0.43 : 0.58));
          sdRough *= 1.0 - 0.22 * machined;
        }
        float distEdge = min(vEdge.x, min(vEdge.y, vEdge.z));
        float edge = (1.0 - smoothstep(0.0, 0.007 + px * 0.4, distEdge)) * closeUp;
        float cavity = 1.0 - smoothstep(0.46, 0.99, sdCav);
        float scoured = (1.0 - smoothstep(0.05, 0.32, vWY)) * (1.0 - dustK);
        bool hardware = mi == 3 || mi == 4 || mi >= 16;
        if (closeUp > 0.0 && sdOn > 0.5 && (painted || hardware || mi == 1)) {
          // Draw along a part's milling direction. Explicit gradients avoid
          // sampling across projection changes at a corner or material boundary.
          vec3 plane = abs(sdON);
          vec3 U = plane.x > max(plane.y, plane.z) ? vec3(0,0,1) : vec3(1,0,0);
          vec3 V = plane.y > max(plane.x, plane.z) ? vec3(0,0,1) : vec3(0,1,0);
          vec2 scale = max(vSdV.y, 0.35) * vec2(0.47, hardware ? 7.8 : 3.2);
          mat3x2 projectUV = transpose(mat2x3(U, V));
          vec2 uv = (projectUV * vSdP) * scale + pj;
          vec3 grain = textureGrad(sdB, uv, projectUV * sdDx * scale, projectUV * sdDy * scale).rgb;
          float tooth = (grain.b - 0.5) * closeUp;
          float dirt = smoothstep(0.07, 0.79, sdGrime + 0.26 * sdMot);
          float pocket = cavity * closeUp;
          float deposit = clamp((0.14 + 0.52 * pocket + 0.21 * scoured) * dirt
                          * sdRowGrime * (1.0 - edge) * closeUp + 0.38 * pocket, 0.0, 0.82);
          base *= 1.0 - vec3(0.58, 0.65, 0.72) * deposit;
          sdRough += deposit * 0.42 + tooth * (hardware ? 0.65 : 0.37);
          sdGradR += (U * (grain.g - 0.5) + V * tooth) * closeUp * (hardware ? 0.16 : 0.085);
          if (painted && weapon) {
            // A narrow polished contact edge inside a wider broken primer line.
            // Actual crease distance keeps these tied to the plate boundaries.
            float lip = (1.0 - smoothstep(0.0, 0.0024 + 0.45 * px, distEdge)) * closeUp;
            float rub = lip * clamp(0.71 + tooth + sdMot - pocket * 0.34, 0.14, 0.98);
            base = mix(base, vec3(0.36,0.38,0.39), rub);
            sdRough *= 1.0 - 0.26 * rub;
            sdMetal = max(sdMetal, rub);
            // A single paired serial on the pitching receiver. Rotors, slides
            // and muzzle hardware never inherit the projection.
            if (vSdB.z < 0.0 && abs(sdON.z) > 0.72) {
              float h = -vSdB.z, dir = sign(sdON.z);
              vec2 c = vSdB.xy, d = vec2(0.4 * h * dir, 0.0);
              float ink = max(sdGlyph(floor(vSdB.w/10.0), c-d, h, dir),
                              sdGlyph(mod(vSdB.w,10.0), c+d, h, dir));
              float readable = 1.0 - smoothstep(0.09, 0.23, px / h);
              base = mix(base, vec3(0.68,0.66,0.58), 0.66 * ink * readable * (1.0 - edge));
            }
          }
          if (painted) {
            // Stagger primer and steel exposure, restricting flakes to real
            // folds in the geometry. Abrasion is heavier at the running gear.
            float abrasion = edge * (0.4 + sdWear * .82 + scoured * 0.22 + sdMot * 0.7 + tooth * 0.42);
            float primer = smoothstep(0.34, 0.52, abrasion);
            float chip = smoothstep(0.5, 0.74, abrasion);
            // Aged enamel has broad variations in reflectance. Gravity pulls
            // residue down the flanks while dust settles on upward shelves.
            float flank = 1.0 - smoothstep(0.32, 0.88, abs(wn.y));
            float runoff = closeUp * smoothstep(0.14, 0.61, sdGrime) * flank;
            float powder = closeUp * smoothstep(0.24, 0.84, wn.y);
            // Weather across adjacent panels in one sweep. Chalky deposits
            // catch on exposed shelves. The rain-washed areas between them
            // stay darker and a little more reflective.
            float film = smoothstep(0.07, 0.53, sdGrime + 0.36 * sdMot) * powder;
            base *= 1.0 + 0.34 * sdMot * closeUp - vec3(0.22, 0.25, 0.29) * runoff;
            base *= 1.0 - 0.13 * (powder - film);
            base = mix(base, vec3(0.29, 0.237, 0.17), 0.095 * film);
            sdRough += 0.23 * film;
            sdRough += (0.19 * sdMot + 0.1 * dirt) * closeUp;
            float score = smoothstep(0.09, 0.42, grain.r) * smoothstep(0.0, 0.24, sdMot) * closeUp * 0.36;
            base = mix(base, vec3(0.16, 0.123, 0.084), primer * 0.76);
            base = mix(base, vec3(0.43, 0.46, 0.49), max(chip, score));
            sdMetal = max(sdMetal, max(chip, score));
            sdRough *= 1.0 - 0.32 * max(chip, score);
          } else if (hardware) {
            sdRough *= 1.0 - 0.28 * dirt * closeUp * (1.0 - pocket);
          }
        }
        sdMetal *= 1.0 - 0.57 * cavity * closeUp;
        // Increase the apparent width of the specular lobe when fine
        // machining or normal variation is smaller than the pixel.
        // Merge the tiny chrome studs, hinges and deep shadow gaps into
        // the surrounding livery as they become smaller than a pixel.
        float calm = smoothstep(0.018, 0.1, footprint);
        if (hardware || mi == 1 || mi == 5) {
          base = mix(base, uA[0].rgb, calm * (hardware ? 0.34 : 0.2));
        }
        // At full-field zoom the slim rotors and exposed hardware on
        // scouts can cover more pixels than the painted hull. Carry the
        // identification paint across those subpixel parts as one mass.
        // Check both axes so a grazing view alone won't trigger the tint.
        if (vSdV.y > 1.0 && (painted || hardware || mi == 1 || mi == 5)) {
          float tiny = smoothstep(0.05, 0.13, min(length(sdDx), length(sdDy)));
          base = mix(base, uA[9].rgb * 0.85, tiny * (painted ? 0.48 : 0.38));
        }
        float variance = min(0.12, dot(fwidth(wn), fwidth(wn)) * 0.32);
        diffuseColor.rgb = base;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        // row roughness, scaled by the skin (grime roughens, chipped edges are bare satin metal)
        roughnessFactor = clamp(mix(rM.x * sdRough, 0.45, sdMetal * 0.5) + pj * 0.05 * rB.w + dustK * 0.15, 0.08, 1.0);
        if (painted || hardware) roughnessFactor = min(1.0, max(roughnessFactor, 0.23 + 0.42 * calm) + variance);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(rM.y, 0.8, sdMetal * 0.8);
        if (hardware) metalnessFactor *= 1.0 - 0.35 * calm;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + sdBumpGLSL('sdGradR'))
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance = uE[mi].rgb + uE[10].rgb * sdGlow * 0.5;
        float fres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        totalEmissiveRadiance += rimCol * fres * 0.035 * rB.y * (0.6 + 0.4 * smoothstep(-0.2, 0.8, wn.y));`);
  };
  m.customProgramCacheKey = () => 'uberPBR7';
  return m;
}

export interface Kit {
  /** primary hull paint: muted military TEAM tint (matte) on the big armour plates */
  hull: MatLike;
  /** near-black mechanical parts: joints, track frames, recesses, barrels, vents, hatches */
  trim: MatLike;
  /** mid-grey shell parts (faintly team-tinted): caps, skirts, cheek plates, leg covers */
  panel: MatLike;
  metal: MatLike; steel: MatLike; rubber: MatLike; glass: MatLike;
  canvas: MatLike; hazard: MatLike;
  accent: MatLike; glow: MatLike; lamp: MatLike; hot: MatLike; plasma: MatLike; rail: MatLike;
  /** darker shade of the team colour (secondary armour plates, inner faces of big plates) */
  hull2: MatLike;
  // ---- paint-plan role aliases (same materials, named by what the part is; see PAINT_PLAN) ----
  /** big armour plates (muted team tint) = hull */
  armor: MatLike;
  /** secondary team plates = hull2 */
  armor2: MatLike;
  /** light shell parts = panel */
  shell: MatLike;
  /** dark mechanics = trim */
  mech: MatLike;
  /** gunmetal joints, pistons, barrels = metal */
  joint: MatLike;
  /** small machined fittings on barrels (breech rings, fume extractors) = metal unless the finish sets one */
  fitting: MatLike;
  /** this kit's metal finish (see METAL_FINISH) */
  finish: { joint: MetalFinish; fitting: MetalFinish };
  /** textured decals (separate alpha-tested material) */
  decal: THREE.Material;
  uber: THREE.Material;
  pal: (typeof TEAM_PAL)[0];
}

/**
 * Paint plan ("stylized realistic": Phantom Brigade / Iron Harvest / BattleTech value structure). Every chassis builder
 * assigns parts by role:
 *   armor  (kit.hull)   muted military team tint, matte paint   the biggest plates (slate blue-grey / oxide red-brown)
 *   armor2 (kit.hull2)  near-black team shade                   inner / lower faces of big plates, secondary plates
 *   shell  (kit.panel)  light bone (faint team cast), matte     caps, skirts, cheek plates, leg covers, turret tops
 *   mech   (kit.trim)   near-black                              joints, track frames, recesses, vents, belly
 *   joint  (kit.metal)  bare-metal FINISH, metallic             pistons, barrels, axles, hinges (default dark gunmetal;
 *                       per unit / per weapon: dark chrome, blued steel, oiled bronze, copper, brass; see METAL_FINISH)
 *   fitting             finish of small barrel fittings          breech rings, fume extractors (= joint by default)
 *   steel / rubber / glass / hazard                             bare steel, tyres, canopies, warning stripes
 *   accent                                                      muted team colour: stripes, chevrons, roundels
 *   glow / lamp / hot / plasma / rail                           small bright emissive accents (eyes, cores, lights)
 * Neutral mid-to-dark mechanics dominate (55-70% of what is visible: trim, metal, shell, rubber), the team tint is a
 * low-chroma layer on top, and bright colour lives only on small markings and lights (<= ~15%). The bare-metal finish
 * stays low-chroma and dark-to-mid value (a satin glint, not a colour), so it varies the mechanics without competing
 * with team identity. Team identity =
 * the hue / temperature of armor (cool blue-grey vs warm red-brown) + accent markings + glow colour. Per-part roughness
 * jitter, a ground-up dust gradient and darker undersides (uber shader) keep plates from reading as moulded plastic.
 */
export const PAINT_PLAN = {
  armor: 'hull', armor2: 'hull2', shell: 'panel', mech: 'trim', joint: 'metal',
} as const;

/** Primary, shadow and raised armour share one field paint. Canvas is neutral. */
export const TEAM_PAINT: [string, string, string, string][] = [
  ['#526879', '#354653', '#687985', '#485057'],
  ['#814f44', '#593d38', '#926358', '#5c5248'],
];
/**
 * Bare-metal finishes for the joint / metal role (pistons, axles, hinges, barrels) as extra uber rows: every finish of
 * a team lives in the same shared material (only the per-vertex row id differs), so a finish costs no draw calls or
 * programs and instancing is untouched. Low-chroma so they read as machined metal, not paint:
 *   gunmetal  mid grey, semi-gloss (the default, most units; a grey that reads grey, not a black mirror)
 *   chrome    dark chrome: cool, polished, mirror-ish (precision guns, energy emitters, aircraft oleos, support)
 *   blued     blued steel: blue-black, satin (light scouts, artillery tubes)
 *   bronze    oiled bronze: warm brown, satin (heavy industrial hydraulics, titans, creatures, flamers)
 *   copper    dark copper: warm red-brown, glossy (coils on tesla / EMP / heat-ray weapons)
 *   brass     dull brass: warm yellow, satin (artillery breech rings, sonic emitters)
 *   silver    bright polished steel (precision / energy barrels, blades)
 * The finish of a unit / weapon is picked in finish3d.ts.
 */
export type MetalFinish = 'gunmetal' | 'chrome' | 'blued' | 'bronze' | 'copper' | 'brass' | 'silver';
export const METAL_FINISH: Record<MetalFinish, number> = { gunmetal: 3, chrome: 16, blued: 17, bronze: 18, copper: 19, brass: 20, silver: 21 };
const FINISH_ROWS: Row[] = [
  /* chrome */ { color: '#646b74', rough: 0.2, metal: 1, bev: 0.7, det: 0.22, wear: 0.1, grime: 0.45 },
  /* blued  */ { color: '#363b43', rough: 0.365, metal: 0.88, bev: 0.6, det: 0.35, wear: 0.3, grime: 0.6 },
  /* bronze */ { color: '#6a5234', rough: 0.36, metal: 0.9, bev: 0.6, det: 0.4, wear: 0.25, grime: 0.75 },
  /* copper */ { color: '#93553a', rough: 0.28, metal: 0.92, bev: 0.6, det: 0.3, wear: 0.15, grime: 0.6 },
  /* brass  */ { color: '#9b7f42', rough: 0.32, metal: 0.92, bev: 0.6, det: 0.3, wear: 0.2, grime: 0.6 },
  /* silver */ { color: '#c3c9cf', rough: 0.26, metal: 0.55, bev: 0.7, det: 0.2, wear: 0.05, grime: 0.4 },
];

export interface FinishSpec { joint?: MetalFinish; fitting?: MetalFinish }
const kits: (Kit | null)[] = [null, null];
const finKits = new Map<string, Kit>();

/** Team kit; `fin` swaps the bare-metal finish of the joint / metal role (and barrel fittings). Variants share the
 *  team's one uber material and decal material (cached per team + finish). */
export function makeKit(team: 0 | 1, fin: FinishSpec = {}): Kit {
  const base = baseKit(team);
  const j = fin.joint ?? 'gunmetal', f = fin.fitting ?? j;
  if (j === 'gunmetal' && f === 'gunmetal') return base;
  const key = `${team}|${j}|${f}`;
  let k = finKits.get(key);
  if (!k) {
    const rowMat = (fi: MetalFinish): UMat => ({ uid: METAL_FINISH[fi], base: base.uber });
    const jm = j === 'gunmetal' ? base.metal : rowMat(j);
    const fm = f === j ? jm : f === 'gunmetal' ? base.metal : rowMat(f);
    k = { ...base, metal: jm, joint: jm, fitting: fm, finish: { joint: j, fitting: f } };
    finKits.set(key, k);
  }
  return k;
}

function baseKit(team: 0 | 1): Kit {
  const hit = kits[team];
  if (hit) return hit;
  const p = TEAM_PAL[team];
  const marking = team ? '#b04f33' : '#397bb2';
  const names = ['hull', 'trim', 'panel', 'metal', 'steel', 'rubber', 'glass', 'canvas', 'hazard', 'accent', 'glow', 'lamp', 'hot', 'plasma', 'rail', 'hull2'] as const;
  const tp = TEAM_PAINT[team];
  const rows: Row[] = [
    /* hull   */ { color: tp[0], rough: 0.57, metal: 0.12, det: 0.85, grime: 0.8, wear: 0.85 },
    /* trim   */ { color: '#191e24', rough: 0.62, metal: 0.35, bev: 0.5, det: 0.7, grime: 0.9, wear: 0.5 },
    /* panel  */ { color: tp[2], rough: 0.54, metal: 0.15, det: 0.75, grime: 0.75, wear: 0.75 },
    /* metal  */ { color: '#515960', rough: 0.32, metal: 0.86, bev: 0.6, det: 0.45, wear: 0.4, grime: 0.7 },
    /* steel  */ { color: '#878d91', rough: 0.39, metal: 0.83, bev: 0.6, det: 0.2, wear: 0, grime: 0.4 },
    /* rubber */ { color: '#1b1c1e', rough: 0.88, metal: 0, bev: 0.3, rim: 0.4, det: 0.15, wear: 0, grime: 1.1 },
    /* glass  */ { color: '#14262f', rough: 0.08, metal: 0.3, bev: 0.4, rim: 2.2, em: p.glow, emI: 0.12, det: 0, wear: 0, grime: 0.2 },
    /* canvas */ { color: tp[3], rough: 0.85, metal: 0, det: 0.12, wear: 0.2 },
    /* hazard */ { color: '#8f7146', rough: 0.45, metal: 0.05, det: 0.5, wear: 1.2, grime: 0.6 },
    /* accent */ { color: marking, rough: 0.55, metal: 0.05, bev: 0.3, det: 0.35, wear: 0.6, grime: 0.4 },
    /* glow   */ { color: '#000000', bev: 0, rim: 0, ao: 0, em: p.glow, emI: 1.4 },
    /* lamp   */ { color: '#000000', bev: 0, rim: 0, ao: 0, em: '#ffe8c4', emI: 1.1 },
    /* hot    */ { color: '#000000', bev: 0, rim: 0, ao: 0, em: '#ff7a2a', emI: 2.6 },
    /* plasma */ { color: '#000000', bev: 0, rim: 0, ao: 0, em: '#79f0d6', emI: 0.65 },
    /* rail   */ { color: '#000000', bev: 0, rim: 0, ao: 0, em: '#86adff', emI: 0.72 },
    /* hull2  */ { color: tp[1], rough: 0.59, metal: 0.12, det: 0.85, grime: 0.85, wear: 0.75 },
    ...FINISH_ROWS, // 16..21: METAL_FINISH
  ];
  const uber = makeUber(rows);
  const decalTex = makeDecalAtlas(marking);
  const kit: Record<string, unknown> = {
    decal: new THREE.MeshStandardMaterial({ map: decalTex, roughness: 0.68, metalness: 0.02, transparent: false, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    uber, pal: p,
  };
  names.forEach((n, i) => { kit[n] = { uid: i, base: uber } as UMat; });
  for (const [role, slot] of Object.entries(PAINT_PLAN)) kit[role] = kit[slot];
  kit.fitting = kit.metal;
  kit.finish = { joint: 'gunmetal', fitting: 'gunmetal' };
  kits[team] = kit as unknown as Kit;
  return kits[team]!;
}
