import { flightSpring } from '../../shared/sim/flightBank.ts';
import { mechLoad } from '../../shared/mechLoad.ts';
import { DT } from '../../shared/sim/types.ts';
import { indexBatch } from './unitIndices.ts';
import type { SunShadow } from './shadow3d.ts';
import { limitPitch } from '../proto3d/pitchStops.ts';
import { layGun } from './fireControl.ts';
import { plumeNoise } from './plumeNoise.ts';
import { CHAR_VERTEX, CHAR_EMBER, CHAR_FRAG_DECL, CHAR_COLOR, CHAR_VERT_DECL } from './wreckMetal.ts';
import { fieldAlloy } from './fieldAlloy.ts';
import { MechanismBatch, mechanismTravel } from './mechanism-batch.ts';
import { ScarBatch, type ArmorScar } from './scar-batch.ts';
import { appendShoeContacts, shoeContacts, type ShoeContact } from './shoe-contact.ts';
import { actuatorPaint, contactPaint, distantPaint, mechanismPaint, paintFormation, scarredPaint } from '../proto3d/foundry/metal.ts';
import {trainSteer} from '../proto3d/foundry/train.ts';
import { rollingVertex } from '../proto3d/foundry/rolling.ts';
import { buildFoundryUnit, foundryScale } from '../proto3d/foundry/index.ts';
import { foundryEnabled } from '../foundry-mode.ts';
// The ONLY module that touches src/client/proto3d/*. Turns the prototype's per-design builder into cheap, instanced units:
//
//  * One template per (design, team) built with buildUnit() (shared geometry + the shared per-team "uber" material).
//  * Every unit on the field is a Rig: a bag of transforms (no scene-graph, no meshes) that mirrors the template's
//    articulated nodes (turrets, legs, wheels, rotors). Animation is computed on the template and copied across.
//  * Rendering is instanced: one InstancedMesh per template mesh per "look" (normal / ghost / invalid / wreck / cloak), so a
//    300-unit battle costs roughly (distinct designs x ~15) draw calls instead of (units x ~15).
//  * Per-instance colour is a multiplicative tint (hit flash, burning, stun flicker).
//
// When the proto3d API changes, update this file only.

import * as THREE from 'three';
import { HeightBinding, surfaceGLSL, type FieldSurface } from './fieldSurface.ts';
import type { CutScar, PlateLight } from '../proto3d/foundry/cutScar.ts';
import { uploadPrefix } from './upload.ts';
import { obstruction, solidsFor, type Solids } from './bore-clearance.ts';
import { MODULE_BY_ID } from '../../shared/parts.ts';
import { analyticStats } from '../../shared/stats.ts';
import { bodyScale, mountOffsets } from '../../shared/mountgeo.ts';
import type { Design } from '../../shared/types.ts';
import { flyHeight } from '../render/tilt.ts';
import { aimPod, aimTurret, buildUnit, contactShadow, recoilKick, recoilRelax, withSurfaceDetail, type Turret, type Unit3D } from '../proto3d/index.ts';
import { projectionMaterial } from './deployment.ts';
import { OUTLINE_LAYER } from './outline3d.ts';

export { rockGeometry, buildTerrain, createRenderer, setupPost, setupStage, setSurfaceDetail, type Post, type Stage } from '../proto3d/index.ts';
export { surfaceDetailReady } from '../proto3d/surface3d.ts';
import { MeshoptSimplifier } from 'meshoptimizer';
import { battleGeometry } from '../proto3d/geo.ts';
import { TEAM_PAINT } from '../proto3d/materials.ts';

/** linear rgb of a team's primary hull paint (debris of a blown-up hull is painted with it) */
export function teamHullRgb(team: 0 | 1): [number, number, number] {
  const c = new THREE.Color(TEAM_PAINT[team][0]);
  return [c.r, c.g, c.b];
}

export type Look = 'normal' | 'ghost' | 'invalid' | 'wreck' | 'cloak' | 'shimmer';
const LOOKS: Look[] = ['normal', 'ghost', 'invalid', 'wreck', 'cloak', 'shimmer'];

const shimmerTime = { value: 0 };
const lookMats: Record<Exclude<Look, 'normal'>, THREE.Material> = {
  ghost: projectionMaterial(false, shimmerTime),
  invalid: projectionMaterial(true, shimmerTime),
  // burnt-out hull: same plate seams / grime as the living paint, scorched darker
  wreck: withSurfaceDetail(new THREE.MeshStandardMaterial({ color: '#3a352f', roughness: 0.95, metalness: 0.12, envMapIntensity: 0.6 }), { det: 1, grime: 1.4 }),
  cloak: new THREE.MeshStandardMaterial({ color: '#8fb8d0', transparent: true, opacity: 0.32, roughness: 0.5, metalness: 0.1, depthWrite: false }),
  shimmer: shimmerMat(),
};

/** an ENEMY cloaked unit: never fully invisible. A near-transparent glassy hull whose edges glow (fresnel rim, like
 *  air bent round it) and ripple, rendered additively so it reads as distorted air rather than a solid ghost. */
export function setShimmerTime(t: number): void { shimmerTime.value = t; }
function shimmerMat(): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ color: '#bfe6ff', emissive: '#4f86a8', transparent: true, opacity: 0.5, roughness: 0.2, metalness: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uShimmerT = shimmerTime;
    sh.fragmentShader = 'uniform float uShimmerT;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
      {
        vec3 vd = normalize(vViewPosition);
        float fr = pow(1.0 - abs(dot(vd, normalize(normal))), 2.2);
        // ripples crawling over the hull (view space, so they slide as it moves)
        float rip = 0.5 + 0.5 * sin(uShimmerT * 5.5 + vViewPosition.y * 1.7 + vViewPosition.x * 1.3);
        gl_FragColor.rgb *= 0.35 + 1.4 * fr;
        gl_FragColor.a = opacity * (0.06 + 0.55 * fr) * (0.7 + 0.3 * rip);
      }`);
  };
  m.customProgramCacheKey = () => 'shimmer';
  return m;
}

// The entire wreck shares one damage field irrespective of the individual
// sections' materials. Filtering the breakup pattern in a mipmapped texture
// keeps spent hulks inexpensive and stable at tactical zoom.
const charNoise = plumeNoise();
const charCache = new WeakMap<THREE.Material, THREE.Material>();
function charred(src: THREE.Material): THREE.Material | null {
  const hit = charCache.get(src);
  if (hit) return hit;
  const s = src as THREE.Material & { isMeshStandardMaterial?: boolean; isMeshToonMaterial?: boolean; isMeshLambertMaterial?: boolean; isMeshPhongMaterial?: boolean };
  if (!(s.isMeshStandardMaterial || s.isMeshToonMaterial || s.isMeshLambertMaterial || s.isMeshPhongMaterial) || src.transparent) return null;
  const m = src.clone();
  const base = src.onBeforeCompile, key = src.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    base.call(src, sh, r);
    sh.uniforms.chNoise = { value:charNoise };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>' + CHAR_VERT_DECL)
      .replace('#include <begin_vertex>', CHAR_VERTEX)
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\nvChN = inverseTransformDirection(transformedNormal, viewMatrix);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + CHAR_FRAG_DECL)
      .replace('#include <color_fragment>', CHAR_COLOR)
      // after the unit program's own per-row roughness / metalness (soot is matte)
      .replace('#include <normal_fragment_begin>', '#if defined( STANDARD )\nroughnessFactor = mix(mix(roughnessFactor, 0.97, max(chSoot, chVoid)), 0.38, chSteel);\nmetalnessFactor = mix(metalnessFactor * (1.0 - max(chSoot, chVoid)), 0.86, chSteel);\n#endif\n#include <normal_fragment_begin>')
      .replace('#include <lights_fragment_begin>', CHAR_EMBER)
      .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, totalEmissiveRadiance, chVoid * 0.95);\n#include <opaque_fragment>');
  };
  // Rigid pieces have no machine stream. Their actuator travel is zero.
  Object.assign(m,{defaultAttributeValues:{machine:[0,0,0,0]}});
  m.customProgramCacheKey = () => key + '|breach3';
  charCache.set(src, m);
  return m;
}
/** wreck twin of a unit part material (the plain burnt-out look for anything the char pass can't wrap) */
function wreckMat(src: THREE.Material): THREE.Material { return charred(src) ?? charred(lookMats.wreck) ?? lookMats.wreck; }

interface TNode {
  src: THREE.Object3D;
  parent: number;
  /** needs per-unit transform updates (turret rig, animated gear, or a descendant of one) */
  dyn: boolean;
  /** local matrix changes every frame (turret / animated node), as opposed to a fixed child of a moving node */
  live: boolean;
  /** source node keeps its own .matrix (IK legs) instead of position/quaternion/scale */
  manual: boolean;
  /** Fixed mesh at its moving parent's origin. Its local transform is always the identity. */
  inherit?: boolean;
  /** Animation owns this internal joint exclusively and writes its local matrix directly. */
  sampled?: boolean;
  /** Index of a roof gun with a pitch stop driven by the gun beneath it. */
  guard?: number;
  /** Aiming orders target the yaw pivot only. */
  bearing?: number;
  /** index into template meshes, -1 = not a mesh */
  mesh: number;
  /** matrix relative to the unit root at rest (static nodes) */
  rel: THREE.Matrix4;
}

interface Template {
  solids: Solids;
  key: string;
  unit: Unit3D;
  bodyNode: number;
  nodes: TNode[];
  /** dynamic node indices, parents before children */
  dynOrder: number[];
  animated: number[];
  meshes: THREE.Mesh[];
  /** template mesh index -> node index */
  meshNode: number[];
  isBlob: boolean[];
  soles?: ShoeContact[];
  /** template mesh may cast a sun shadow: not a contact blob, not a decal (alpha-tested, flush with a plate), not a
   *  rivet-sized part (it would only add triangles to the shadow pass) */
  castOk: boolean[];
  travel: number[];
  /** shadow caster tier: size class, +1 flying (its shadow tells where it is), +1 tall (walkers, titans); the view
   *  casts tiers >= its current minimum (UnitLayer.setShadowTier) */
  shadowTier: number;
  mountTurret: number[];
  height: number;
  /** centre height of the model's bounding box above the unit root (aircraft hang their airframe above the root) */
  midY: number;
  /** bounds of the model's solid parts at rest (no contact blobs or decals), model units, unit-local: x0, x1 (x = forward),
   *  y0, y1, z0, z1 -- the view's rough hit box (FieldView3D.hullBox) */
  hull: readonly [number, number, number, number, number, number];
  /** a turret node -> template turret index */
  turretNodes: Map<number, number>;
  /** legged drive: strides the way it travels, clocked by the unsigned distance (Rig.locomote) */
  walks: boolean;
  /** how far (cells of body travel) one unit of animate()-time is, per mobility, so feet/wheels don't skate */
  phaseK: number;
  /** Maximum time the blade assembly can advance in a rendered frame. */
  fanStep: number;
  suspension: ReturnType<typeof suspensionFor>;
  animates: boolean;
  hasActuators: boolean;
  /** instanced pools by look (index into LOOKS) */
  pool: (Pool | undefined)[];
  /** Derived lazily from the assembled, painted meshes. null keeps full detail. */
  lo?: THREE.BufferGeometry[] | null;
  /** Second reduction used only when an entire vehicle fits in a few dozen pixels. */
  formation?: THREE.BufferGeometry[];
  miniature?: THREE.BufferGeometry[];
  design: Design;
  team: 0 | 1;
}

// Heavy frames use the width of their reserved cells. Leave a little
// clearance for neighbouring rigs, especially for rotating turrets.
function visualScale(u:Unit3D) {
  if (u.root.name !== 'foundry') return bodyScale(u.S);
  return foundryScale(u.S);
}

// A freshly built field mesh can be compacted in place. Other levels
// borrow their source from a live rig and must keep its streams intact.
type BorrowedSection = 'attachment' | 'formation' | 'miniature';
// A mast, barrel or wingtip may be its own connected component. Keep
// a vertex at each extreme so pruning a subpixel fitting doesn't shrink
// the whole outline and force the full assembly back into a distant batch.
function outlinePins(xyz: Float32Array, paint?: THREE.BufferGeometry) {
  const pins = new Uint8Array(xyz.length / 3);
  // Keep the painted drone tail. Without its neighbouring faces,
  // even the locked tip can collapse to an isolated point, forcing the
  // whole fuselage back to the denser field mesh. UV.y stores metalness.
  const finish = paint?.attributes.uv;
  if (finish) for (let i=0; i<pins.length; i++) {
    if (finish.getY(i) < .5) pins[i] = 1;
  }
  for (let axis = 0; axis < 3; axis++) {
    let lo = axis, hi = axis;
    for (let i = axis + 3; i < xyz.length; i += 3) {
      if (xyz[i] < xyz[lo]) lo = i;
      if (xyz[i] > xyz[hi]) hi = i;
    }
    pins[(lo - axis) / 3] = pins[(hi - axis) / 3] = 1;
  }
  return pins;
}

function reduceDistantSection(g: THREE.BufferGeometry, size: number, source?: BorrowedSection, keepPaint=false) {
  const miniature = source === 'miniature', formation = miniature || source === 'formation';
  const index = g.index;
  if (!index || index.count < (miniature ? 63 : 240) || !g.attributes.alloy) return g;
  // At formation scale, a scout can cover just 8–20 pixels. Spend
  // triangles on its outline instead of subpixel hoses and latch details.
  // Limit the relative error more tightly on wide capital decks.
  const small = size <= 2;
  // Formation draws start from the already reduced mesh. Leave small
  // sights, muzzles and cutters intact and preserve their moving nodes.
  const fraction = miniature ? .08 : formation ? .17 : small ? .096 : .213;
  const error = miniature ? .085 : formation ? .046 : small ? .025 : .014;
  const xyz = g.attributes.position.array as Float32Array;
  const input = Uint32Array.from(index.array);
  const target = 3 * Math.max(miniature ? 8 : formation ? 16 : 24, Math.floor(index.count / 3 * fraction));
  // Don't prune entire disconnected components in the pinned pass.
  // It would discard the protected tips of rotors and outboard rails.
  const [reduced] = formation
    ? MeshoptSimplifier.simplifyWithAttributes(input, xyz, 3, xyz, 3, [], outlinePins(xyz,keepPaint?g:undefined), target, error, ['Permissive'])
    : MeshoptSimplifier.simplify(input, xyz, 3, target, error, ['Permissive', 'Prune']);
  if (!reduced.length || reduced.length >= index.count) return g;
  // The other distance bands still own the source geometry.
  const attributes = g.attributes;
  if (source) g = new THREE.BufferGeometry();
  // The simplifier leaves holes in each stream. Pack the surviving
  // vertices in first-use order before Three uploads the distant rig.
  // compactMesh rewrites reduced, so all streams must share this remap.
  const [remap,count] = MeshoptSimplifier.compactMesh(reduced);
  for (const [key,attr] of Object.entries(attributes)) {
    const {array,itemSize,normalized}=attr;
    const packed=array.slice(0,count*itemSize);
    for (let i=0;i<remap.length;i++) {
      const target=remap[i];
      if (target===0xffffffff) continue;
      for (let j=0;j<itemSize;j++) packed[target*itemSize+j]=array[i*itemSize+j];
    }
    g.setAttribute(key,new THREE.BufferAttribute(packed,itemSize,normalized));
  }
  g.setIndex(new THREE.BufferAttribute(count<=65535 ? new Uint16Array(reduced) : reduced, 1));
  return g;
}

// Pruning a small disconnected fitting can take a whole outrigger with it.
// Detached moving parts have tighter bounds than subpixel formations.
function boundedSection(g: THREE.BufferGeometry, size: number, source: BorrowedSection, keepPaint=false): THREE.BufferGeometry {
  const tiny = reduceDistantSection(g, size, source, keepPaint);
  if (tiny === g) return g;
  if (!g.boundingBox) g.computeBoundingBox();
  tiny.computeBoundingBox();
  const a = g.boundingBox!, b = tiny.boundingBox!;
  const tolerance = (source === 'attachment' ? .025 : .08) * Math.max(a.max.x - a.min.x, a.max.y - a.min.y, a.max.z - a.min.z);
  for (const axis of ['x','y','z'] as const) {
    if (b.min[axis] - a.min[axis] > tolerance || a.max[axis] - b.max[axis] > tolerance)
      return source === 'miniature' ? boundedSection(g, size, 'formation', keepPaint) : g;
  }
  return tiny;
}

function buildLo(t: Template): void {
  // the tug of war castle stays at full detail: there are only two on the field and they are the thing to defend
  if (t.design.id.startsWith('tug-castle')) { t.lo = null; return; }
  try {
    if (t.unit.root.name === 'foundry') {
      // Match rigid sections by function. Some fine receiver components
      // disappear entirely at distance, so mesh order is not stable.
      const lo = buildFoundryUnit(t.design, t.team, true, (l,w) => contactShadow(l,w));
      // A moving chassis can have more than one 'hull'. Keep each
      // section in traversal order within its role, so a hip casting
      // can't replace the independently aiming torso above it.
      const sections = new Map<string, THREE.BufferGeometry[]>();
      lo.root.traverse(o => {
        if (!(o instanceof THREE.Mesh) || !o.name) return;
        const part = reduceDistantSection(o.geometry, t.unit.S);
        const parts = sections.get(o.name);
        if (parts) parts.push(part);
        else sections.set(o.name, [part]);
      });
      // A fine moving part can be missing in an authored field model.
      // Keep the joint alive with its own reduced mesh. Never compact the
      // original near buffer used for aiming and close views.
      t.lo = t.meshes.map(m => sections.get(m.name)?.shift() ??
        boundedSection(m.geometry, t.unit.S, 'attachment'));
      return;
    }
    // 0.5 to 1 pixel tolerance at the near edge of the fit-view band.
    // Large hulls can simplify further without losing the outline of a limb.
    const error = (0.019 + 0.006 * (t.unit.S - 1)) / visualScale(t.unit);
    t.lo = t.meshes.map((m, j) => battleGeometry(m.geometry, error / t.nodes[t.meshNode[j]].rel.getMaxScaleOnAxis()));
  } catch { t.lo = null; }
}

const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _view = new THREE.Frustum(), _bound = new THREE.Box3();
const _tmpV = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), _eu = new THREE.Euler();

// Derive these once per loadout. A larger vehicle uses stiffer springs but
// stores considerably more energy in its sprung mass. The result is a slower
// recovery under load and a softer response on tyres than on a short bogie.
function suspensionFor(d: Design, unit: Unit3D) {
  const mass = analyticStats(d).weight;
  const wheels = d.mobility === 'wheels', half = d.mobility === 'halftrack';
  const rolling = wheels || half || d.mobility === 'treads' || d.mobility === 'megatracks';
  const walks = WALKERS.has(d.mobility);
  const rate = THREE.MathUtils.clamp((24 / mass) ** .15, .74, 1.24);
  return {
    rolling,
    balance:mechLoad(d),
    response: THREE.MathUtils.clamp((24 / mass) ** .4, .46, 1.74),
    damping: unit.flying ? flightSpring.damping : (walks ? 7.2 : wheels ? 5.1 : 6.1) * rate,
    frequency: unit.flying ? flightSpring.frequency : (walks ? 12.8 : wheels ? 9.4 : half ? 10 : 11) * rate,
    compliance: wheels ? 1.38 : half ? 1.18 : 1,
    guns: d.mounts.map(id => {
      const m = id && MODULE_BY_ID.get(id);
      return m ? THREE.MathUtils.clamp((m.weight / 5) ** .22, .64, 1.47) : 1;
    }),
  };
}

/** One placed unit. Cheap to create (a few dozen Object3D) and recycle. */
export class Rig {
  /** Survey beneath this vehicle, including airborne rigs and wrecks. */
  surface?: FieldSurface;
  readonly tpl: Template;
  readonly root = new THREE.Group();
  readonly turrets: (Turret | null)[];
  readonly all: Turret[];
  private objs: (THREE.Object3D | null)[];
  /** Parent matrices are stable objects. Resolve them once for this rig, in hierarchy order. */
  private readonly steps: {
    joint: THREE.Object3D; parent: THREE.Matrix4; bearing?: number; guard?: number;
    linkage: boolean; compose: boolean;
  }[];
  private readonly bases: {local: THREE.Matrix4; world: THREE.Matrix4}[] = [];
  /** Read-only references into this rig's moving hierarchy, resolved once for the instance upload. */
  readonly meshWorld: readonly (THREE.Matrix4 | undefined)[];
  private blockedMask = 0;
  blocked(mount:number) { return !!(this.blockedMask & (1<<mount)); }

  /** Check the selected tube against the final world transforms. An adjacent
   * turret can be tracking a different target from the one in the bake. */
  clearShot(i:number, point:THREE.Vector3, tube:number, arc:boolean) {
    const gun=this.turrets[i];
    if (!gun?.muzzles.length) return true;
    return !obstruction(this.tpl.solids,this,this.tpl.mountTurret[i],gun,tube,point,arc);
  }
  private lays = new Map<THREE.Group,{mount:number; gun:Turret; point:THREE.Vector3; tube:number; arc:boolean; slew?:number; travel?:number; wrist?:Turret; guided?:boolean; waist?:number}>();
  private guided=false;
  private joints?:{yaw:number;toe:number;pitch:number}[];
  private elapsed=0;
  /** Follow the simulated waist and the limited arms. The AA ring has
   * its own drive. A discharge still solves through the live aperture. */
  guideWeapons(angles:number[],heading:number,elapsed:number) {
    const load=this.tpl.suspension.balance;
    if(!load)return;
    this.guided=true;
    this.elapsed=elapsed;
    for(let i=0;i<this.turrets.length;i++){
      const t=this.turrets[i];
      if(!t || (i!==load.lead&&!t.shoulderArc))continue;
      const order=this.lays.get(t.yaw);
      const d=(i===load.lead ? heading : angles[load.lead])-angles[i];
      let yaw=Math.atan2(Math.sin(d),Math.cos(d));
      if(order && t.shoulderArc && i===load.lead)order.waist=yaw;
      if(order && order.slew===undefined)continue;
      if(i!==load.lead)yaw=THREE.MathUtils.clamp(yaw,-t.shoulderArc!,t.shoulderArc!);
      t.yaw.rotation.y=yaw;
      if(order)order.guided=true;
    }
    this.dirty=true;
  }
  /** A beam can outlive the order which created it. On returning from
   * a hold, take up any difference from the motor instead of jumping
   * to the other stop. Always resolve a live sight without lag. */
  private settleJoint(index:number,t:Turret,discharge:boolean){
    const last=(this.joints??=[])[index]??={yaw:t.yaw.rotation.y,toe:t.pitch.rotation.y,pitch:t.pitch.rotation.z};
    if(!discharge && this.elapsed<.2){
      const limit=this.elapsed*(t.host===undefined ? 3.7 : 5.1);
      const turn=t.yaw.rotation.y-last.yaw;
      const delta=t.host!==undefined && t.shoulderArc ? turn : Math.atan2(Math.sin(turn),Math.cos(turn));
      t.yaw.rotation.y=last.yaw+THREE.MathUtils.clamp(delta,-limit,limit);
      t.pitch.rotation.y=last.toe+THREE.MathUtils.clamp(t.pitch.rotation.y-last.toe,-limit,limit);
      t.pitch.rotation.z=last.pitch+THREE.MathUtils.clamp(t.pitch.rotation.z-last.pitch,-limit,limit);
      if(t.depression||t.elevation)limitPitch(t,t.pitch.rotation.z);
    }
    last.yaw=t.yaw.rotation.y;
    last.toe=t.pitch.rotation.y;
    last.pitch=t.pitch.rotation.z;
  }
  private bellyTurret(gun:Turret){
    return this.jet && !!gun.elevation && !gun.ventralCeiling;
  }
  /** Follow from the live bearing even before release.
   * Peek at the next tube without advancing its feed or checking a shot. */
  trackBearing(i:number, point:THREE.Vector3, dt:number, arc=false) {
    const gun=this.turrets[i];
    if (!gun || gun.fixed || gun.coupled || !gun.muzzles.length) return;
    // A tracking order for shared traverse must never replace an actual
    // discharge, independent of which weapon is first in the loadout.
    if (arc && this.lays.has(gun.yaw)) return;
    this.dirty=true;
    // A rail keeps pace with rapid roll. A free wrist catches a crossing
    // contact faster than a waist carrying the entire upper body.
    // A belly turret can change its sight by tens of degrees in one
    // tick passing over a roof. Follow the bearing through the turn.
    // A launcher still has to keep its store aligned with the rail.
    const belly=this.bellyTurret(gun);
    const slew=belly ? -Math.expm1(-32*dt) : Math.min(1,dt*(this.jet ? 52 : gun.host===undefined ? 22 : 32));
    // A newly visible bearing gets the current solution immediately.
    // Once visible, a heavy rotary mount must traverse even when fire
    // control jumps from a ground contact to an aircraft above it.
    const rate=belly ? 2.6 : gun.spin ? 3.2 : 0;
    const travel=rate && dt<1 && gun.host===undefined ? rate*dt : undefined;
    this.lays.set(gun.yaw,{mount:-1,gun,point,tube:this.peekBarrel(i),arc,slew,travel});
  }
  /** A discharge must leave the tube on the current pose. Queue the solve
   * until the transform walk reaches this bearing, parent before child. */
  lay(i:number, point:THREE.Vector3, tube=0, arc=false) {
    const gun=this.turrets[i];
    if (!gun || gun.fixed || gun.coupled || !gun.muzzles.length) return;
    this.dirty=true;
    this.lays.set(gun.yaw,{mount:i,gun, point, tube, arc});
  }
  look: Look = 'normal';
  readonly L: number; readonly W: number; readonly S: number;
  readonly flying: boolean;
  /** a jet (fighter / bomber): flies higher than helicopters (tilt.ts flyHeight) */
  readonly jet: boolean;
  readonly height: number;
  readonly midY: number;
  readonly radius: number;
  /** Template.hull in world units (body scale applied), unit-local */
  readonly hull: readonly [number, number, number, number, number, number];
  /** locomotion state: odo = distance travelled (cells), sodo = the same signed along the hull's facing (a wheel
   *  spins backwards while backing up), way = travel direction in the hull frame (rad, 0 = forward; smoothed) */
  mv = 0;
  odo = 0;
  sodo = 0;
  /** Signed forward displacement and accumulated hull turn for independently driven sides. */
  driveDistance = 0;
  /** Distance packs material into the running gear. Keep the unquantized
   * load when the unit leaves the detail pass or the camera. */
  soil = 0;
  soilWord = 0;
  collectSoil(map:string, distance:number, moisture=.5) {
    if (!(distance>0) || this.frozen || this.flying || this.tpl.design.chassis==='longarm' ||
        !(this.tpl.walks || this.tpl.suspension.rolling)) return;
    const wet=THREE.MathUtils.clamp(moisture,0,1);
    // Loose sand clings even on the ridgelines. Paved yards can only
    // throw a thin film of road spray through standing water.
    let bed:number,pickup:number;
    switch(map) {
      case 'plains':  bed=0; pickup=.054+.154*wet; break;
      case 'basin':   bed=1; pickup=.102+.042*wet; break;
      case 'steppe':  bed=2; pickup=.122+.125*wet; break;
      case 'bastion': bed=3; pickup=.085*wet; break;
      default: return;
    }
    // Seven bits of coverage, two for the substrate. The exponential
    // response gives the same result across frame rates and replay speeds.
    this.soil+=(1-this.soil)*-Math.expm1(-distance*pickup);
    this.soilWord=this.soil>0 ? Math.round(127*this.soil)*4+bed : 0;
  }
  // Local time includes the unit's phase offset. Only close batches
  // with live actuators evaluate the motors or upload a clock.
  machineTime = 0;
  private ductPhase?: number;
  driveTurn = 0;
  steer = 0;
  way = 0;
  /** tint multiplier (hit flash etc.) */
  tr = 1; tg = 1; tb = 1;
  cut?: CutScar;
  plateLight?: PlateLight;
  scars?: ArmorScar[];
  /** true for rigs that never move again (wrecks): transforms are not recomputed */
  frozen = false;
  /** CSS pixels per field cell at this chassis, recomputed with each LOD decision. */
  screenScale = 0;
  inFormation = false;
  inMiniature = false;
  inDetail = false;
  private settle = 2;
  /** walkers: odometer signed along the stride axis (runs back while reversing), its current sign, and how long the
   *  walk is held through a stop-start */
  wodo = 0;
  wsign = 1;
  walkHold = 0;
  private footsteps?: ReturnType<NonNullable<Unit3D['footsteps']>>;
  private braceUntil = 0;
  private braceTravel = 0;
  /** set once anything moved off the template's rest pose (gear animated, a turret aimed or kicked) */
  dirty = false;
  /** per design mount: which barrel / tube fires next (multi-barrel guns and launchers take turns) */
  private barrel: number[] = [];
  /** hull rock from heavy guns: tilt vector (the top's displacement, radians, hull-local x fwd / z right) + velocity */
  // Pitch, roll, torsion and vertical compression, then their velocities.
  private rk = [0, 0, 0, 0, 0, 0, 0, 0];
  private heave = 0;
  private idle = true;
  private speed: number | null = 0;
  private lean = 0;
  private bank = 0;
  private flightPitch = 0;
  private flightRoll = 0;
  /** per template node: seconds until a fired launcher's ammunition (Turret.ammo) shows again */
  private ammoT = new Map<number, number>();
  private cassetteNodes?: number[];
  /** Per-airframe copies. A bay follows the simulation's home rearm
   * gate, independent of the cooldown on any other aircraft. */
  private bayPayload?: THREE.Object3D[];
  private readonly poseLinks?: () => void;

  constructor(tpl: Template) {
    this.tpl = tpl;
    const u = tpl.unit;
    // New rigs can be allocated just after the template solved a turn.
    if(tpl.animates && (tpl.design.chassis==='centipede' || u.footsteps))u.animate(0,0,0);
    // battlefield body scale (shared/mountgeo bodyScale): the whole rig shrinks about its origin, sizes follow
    const bs = visualScale(u);
    this.root.scale.setScalar(bs);
    this.L = u.L * bs; this.W = u.W * bs; this.S = u.S; this.flying = u.flying; this.jet = tpl.design.mobility === 'jet'; this.height = tpl.height * bs; this.midY = tpl.midY * bs; this.radius = u.radius * bs;
    this.hull = tpl.hull.map((v) => v * bs) as unknown as Rig['hull'];
    this.objs = tpl.nodes.map((n) => {
      if (!n.dyn) return null;
      const o = new THREE.Group();
      o.matrixAutoUpdate = false;
      o.matrixWorldAutoUpdate = false;
      o.position.copy(n.src.position); o.quaternion.copy(n.src.quaternion); o.scale.copy(n.src.scale);
      if (n.manual) o.matrix.copy(n.src.matrix); else o.updateMatrix();
      return o;
    });
    // Several independent legs often share a single fixed subframe. Multiply it
    // by the moving root only once, even if every leg has its own IK chain.
    const fixed = new Map<number, THREE.Matrix4>();
    this.steps = tpl.dynOrder.map(i => {
      const n = tpl.nodes[i], p = n.parent;
      let parent = p === 0 ? this.root.matrix : this.objs[p]?.matrixWorld ?? fixed.get(p);
      if (!parent) {
        const local = tpl.nodes[p].rel;
        parent = new THREE.Matrix4();
        if (parent.equals(local)) parent = this.root.matrix;
        else this.bases.push({ local, world: parent });
        fixed.set(p, parent);
      }
      return { joint: this.objs[i]!, parent, bearing: n.bearing, guard: n.guard, linkage: n.src === u.linkage,
        compose: n.live && !n.manual && !n.sampled };
    });
    this.meshWorld = tpl.meshNode.map(i => {
      const node = tpl.nodes[i];
      return this.objs[node.inherit ? node.parent : i]?.matrixWorld;
    });
    const map = new Map<THREE.Object3D, THREE.Object3D>();
    tpl.nodes.forEach((n, i) => { const o = this.objs[i]; if (o) map.set(n.src, o); });
    this.poseLinks = u.linkage?.bind(node => map.get(node)!);
    this.all = u.turrets.map((tu) => ({
      ...tu,
      yaw: map.get(tu.yaw) as THREE.Group, pitch: map.get(tu.pitch) as THREE.Group, recoil: map.get(tu.recoil) as THREE.Group,
      clearancePitch: tu.clearancePitch ? map.get(tu.clearancePitch) as THREE.Group : undefined,
      table: tu.table ? map.get(tu.table) as THREE.Group : undefined,
      second: tu.second ? map.get(tu.second) as THREE.Group : undefined,
      action: tu.action ? map.get(tu.action) as THREE.Group : undefined,
      cycle: undefined, secondCycle: undefined,
      muzzles: tu.muzzles.map((m) => map.get(m)!), spin: tu.spin ? map.get(tu.spin) : undefined,
    }));
    // The instancer flattens the hierarchy. Keep the yaw markers linked
    // so both fire control and obstruction see a vertical discharge mast
    // even when the crown is offset from the waist in two directions.
    for(const [i,tu] of u.turrets.entries())for(const [j,tip] of tu.muzzles.entries()){
      if(tip.parent===tu.yaw)this.all[i].yaw.add(this.all[i].muzzles[j]);
    }
    this.turrets = tpl.mountTurret.map((i) => (i >= 0 ? this.all[i] : null));
    if (this.flying) this.turrets.forEach((tu, i) => {
      if (tu?.fixed && tu.ammo) (this.bayPayload ??= [])[i] = map.get(tu.ammo)!;
    });
  }

  /** Advance gear animation (legs / wheels / rotors). t is the unit's own phase clock, moving 0..1. */
  animate(t: number, dt: number, moving: number, way = 0, brace = 0): void {
    this.tpl.unit.animate(t, dt, moving, way, brace, this.ductPhase);
    this.copyAnimation();
  }

  private copyAnimation(): void {
    const tpl = this.tpl;
    this.dirty = true;
    for (const k of tpl.animated) {
      const s = tpl.nodes[k], d = this.objs[k]!;
      // The offset race follows its car. Fire control owns the gun's
      // azimuth, even when the train moves through a reverse curve.
      if (tpl.design.chassis==='centipede' && tpl.turretNodes.has(k)) d.position.copy(s.src.position);
      else if (s.manual) d.matrix.copy(s.src.matrix);
      else if (s.sampled) d.matrix.compose(s.src.position, s.src.quaternion, s.src.scale);
      else { d.position.copy(s.src.position); d.quaternion.copy(s.src.quaternion); d.scale.copy(s.src.scale); }
    }
  }

  /** Keep each combat fan inside half a blade spacing per frame.
   * Never catch up a missed frame. Coast down from the last live angle
   * during a fall, independently of the rig's other machinery. */
  driveDucts(t: number, dt: number, fall = 0): void {
    const step = Math.min(dt, this.tpl.fanStep);
    this.ductPhase = this.ductPhase === undefined ? t :
      this.ductPhase + (fall > 0 ? step * Math.exp(-1.7 * fall) : step);
  }

  /** A small impulse skids the loaded pads together. Starting a fresh
   * stride for that displacement can swing a toe over the attacker. */
  braceImpact(): void {
    if(this.S<4 || !this.tpl.walks || this.mv>.14 || this.flying || this.braceUntil>this.machineTime)return;
    this.braceUntil=this.machineTime+.5;
    this.braceTravel=Math.min(.32,this.W*.065);
    this.dirty=true;
  }

  /** Velocity comes from successive simulation ticks. A frame can land
   * exactly on the interpolation limit while a vehicle is still at speed.
   * Never brake there, or on a seek with no previous observation. */
  private transfer(speed:number|null,dt:number) {
    const before=this.speed;
    this.speed=speed;
    if(before===null || speed===null)return;
    const change=speed-before;
    if(Math.abs(change)<.025)return;
    const s=this.tpl.suspension;
    // Let the pads load over part of a spring stroke. A one-tick
    // halt otherwise puts the entire impulse into the very first pose.
    const dv=-change*Math.expm1(-dt*s.frequency*1.5);
    this.speed=before+dv;
    const braking=dv*before<0;
    const hover=this.tpl.design.mobility==='hover';
    // Tyres and bogies brake below the center of mass. A lift fan
    // instead vectors thrust back, lifting the nose on a hard stop.
    // The impulse shares the firing spring so simultaneous gun recoil
    // can unload the front axle without disturbing wheel travel.
    const impulse=THREE.MathUtils.clamp(dv/4.35,-1,1)*s.frequency;
    const kick=impulse*(hover ? (braking ? .137 : .052) : -(braking ? .088 : .043)*s.compliance);
    const limit=s.frequency*.137;
    this.rk[4]=THREE.MathUtils.clamp(this.rk[4]+kick,-limit,limit);
    if(s.rolling && braking)this.rk[7]=Math.max(-.42,this.rk[7]-Math.abs(impulse)*.027);
    this.idle=false;
    this.dirty=true;
  }

  /** The flight controller has already damped these angles in simulation
   * time. Leave the local springs free for weapon kick and impact loads. */
  flightPose(pitch:number,roll:number):void {
    this.lean=this.bank=0;
    if(this.flightPitch!==pitch || this.flightRoll!==roll){
      this.flightPitch=pitch;
      this.flightRoll=roll;
      this.dirty=true;
      this.idle=false;
    }
  }

  /** locomotion: call once per frame with the distance travelled this frame, whether the sim says it's moving, and
   *  (ground units) the travel this frame in the hull frame: fwd along the facing, lat toward local +z. Walkers
   *  stride the way they travel (a spider strafing, legs backing up); wheels roll by the signed distance (backwards
   *  in reverse). `turn` (rad this frame): walkers step round while turning on the spot. */
  locomote(dist: number, moving: boolean, t: number, dt: number, fwd = dist, lat = 0, turn = 0, velocity?:number|null): void {
    this.machineTime=t;
    const tpl = this.tpl;
    if(this.braceUntil>t){
      this.braceTravel-=dist+Math.abs(turn)*this.radius*.5;
      if(this.braceTravel>0){
        moving=false;
        dist=fwd=lat=turn=0;
      }else this.braceUntil=0;
    }
    const train = tpl.design.chassis==='centipede' && !tpl.walks;
    if (train) turn=Math.atan2(Math.sin(turn),Math.cos(turn));
    // Load transfer: a short acceleration impulse compresses the rear suspension,
    // braking loads the nose. Turning loads the outside track. Walkers and
    // aircraft instead lean into the turn to keep their balance or bank.
    if (dt > 0 && this.objs[tpl.bodyNode]) {
      const limit = this.flying ? 18 : 6;
      const signed = moving ? THREE.MathUtils.clamp(fwd / dt, -limit, limit) : 0;
      const lateral = signed * turn / dt;
      const follow = this.flying ? (this.jet ? flightSpring.rollGain : flightSpring.rotorGain) : tpl.walks ? 0.009 : -0.006;
      const cap = this.flying ? (this.jet ? flightSpring.rollLimit : flightSpring.rotorLimit) : tpl.walks ? 0.063 : 0.048;
      const suspension = tpl.suspension;
      this.bank = THREE.MathUtils.clamp(lateral * follow * suspension.compliance, -cap, cap);
      this.lean = this.flying ? (this.jet ? 0 : signed * 0.012) : tpl.walks ? signed * 0.012 : 0;
      if (!tpl.walks && !this.flying) this.transfer(velocity===undefined ? signed : velocity,dt);
      if (suspension.rolling) {
        // Short, irregular compression from the running gear, driven by
        // distance so the axle stops exciting the hull when parked.
        const scale = Math.min(1, Math.abs(signed) * .86) * suspension.compliance;
        const path = (this.driveDistance + fwd) / this.L + this.root.position.z * .031;
        this.heave = scale ? scale * (.005 * Math.sin(8 * path) + .003 * Math.sin(19 * path)) : 0;
      }
      if (signed) this.dirty = true;
    }
    let sign = 1;
    if (tpl.walks) {
      const sp = dt > 0 ? dist / dt : 0;
      if (tpl.unit.footsteps && dt > 0 && Math.abs(turn) > .4 * dt) moving = true;
      else if (dist < 1e-4 && dt > 0 && Math.abs(turn) / dt > 0.4) { dist = Math.abs(turn) * this.radius * 0.5; moving = true; } // stepping round on the spot
      else if (sp > 0.3) moving = true; // shoved / knocked back / nudged at a real pace: the feet step, they don't skate
      // stop-start ticks (the sim halting and going again) keep the walk going a moment instead of snapping the stride
      if (moving) this.walkHold = 0.3;
      else if (this.walkHold > 0 && sp > 0.05) { this.walkHold -= dt; moving = true; }
      if (!moving) dist = 0; // sub-pace jitter (separation nudges, interpolation): no stride, no twitching feet
      // stride axis: reversing (backing up, a spider strafing back) runs the gait backwards along the same
      // axis instead of swinging every foot round through 180 deg; the axis itself turns slowly toward the travel
      if (moving && sp > 0.2) {
        let d = Math.atan2(lat, fwd) - this.way;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) > Math.PI / 2) { sign = -1; d = d > 0 ? d - Math.PI : d + Math.PI; }
        this.way += d * Math.min(1, dt * 4);
      } else sign = this.wsign;
      this.wsign = sign;
    }
    const target = moving ? 1 : 0;
    this.mv += (target - this.mv) * Math.min(1, dt * (tpl.walks ? 9 : 7));
    if (this.mv < 0.01) this.mv = 0;
    this.odo += dist;
    this.driveDistance += THREE.MathUtils.clamp(fwd, -dist, dist);
    this.driveTurn += turn;
    if(train){
      const before=this.steer;
      this.steer=trainSteer(before,turn,fwd,dt,this.L);
      if(tpl.animates && this.steer!==before)this.animate(0,dt,this.mv,this.steer);
      return;
    }
    if(tpl.design.mobility==='wheels'||tpl.design.mobility==='halftrack'){
      // At the front axle a positive hull turn adds rightward motion.
      // A reversing vehicle needs the opposite lock for the same turn.
      const car=tpl.design.chassis;
      const lead=car==='mastiff'?.352:car==='jackal'?.337:.31;
      // Reserve fender clearance for the tighter inboard wheel.
      const maxLock=car==='mastiff'?.354:.37;
      const lock=Math.atan2((lat+turn*this.L*lead)*(fwd<0?-1:1),Math.max(.005,Math.abs(fwd)));
      this.steer+=(THREE.MathUtils.clamp(lock,-maxLock,maxLock)-this.steer)*Math.min(1,dt*10);
      if(Math.abs(this.steer)<.0001)this.steer=0;
    }
    this.wodo += sign * dist;
    this.sodo += Math.abs(fwd) > 1e-6 ? Math.sign(fwd) * dist : 0;
    if (!tpl.walks && Math.abs(fwd) + Math.abs(lat) > 1e-4) {
      const d = Math.atan2(lat, fwd) - this.way, k = Math.min(1, dt * 8);
      this.way += Math.atan2(Math.sin(d), Math.cos(d)) * k;
    }
    if (!tpl.animates) return;
    // The recon array and cooling impellers keep running while parked.
    if (tpl.design.chassis==='aegis'||tpl.design.chassis==='juggernaut'||tpl.design.chassis==='jackal') { this.animate(t,dt,this.mv); return; }
    if (tpl.design.chassis==='petrel') { this.animate(t,dt,this.mv,this.way); return; }
    if (this.flying || tpl.design.mobility==='hover') { this.animate(t, dt, 1); return; }
    const clock = (tpl.walks ? this.wodo : this.sodo) * tpl.phaseK, way = tpl.walks ? this.way : 0;
    if (this.mv > 0 || this.settle > 0) {
      this.settle = this.mv > 0 ? 2 : this.settle - 1;
      // The Mantis can land its wrist strike a full step before braking.
      // Only lower the free foot once travel has actually stopped.
      const brace = !moving && tpl.design.chassis==='mantis' ? 1-THREE.MathUtils.smoothstep(this.mv,.28,.95) : 0;
      if (tpl.unit.footsteps && (this.footsteps || moving)) {
        const step = this.footsteps ??= tpl.unit.footsteps();
        step(dist ? fwd : 0, dist ? lat : 0, turn, this.mv, brace);
        this.copyAnimation();
      } else this.animate(clock, dt, this.mv, way, brace);
    }
  }

  /** Point turret i at a direction in the unit's local frame (angle 0 = forward, +ve toward +z/right) */
  aim(i: number, localAngle: number, dt: number, distance = 10): void {
    const tu = this.turrets[i];
    if (!tu || tu.fixed) return;
    this.dirty = true;
    if (tu.host !== undefined) {
      let host:Turret|undefined=this.all[tu.host], yaw=0;
      while (host) {
        yaw+=host.yaw.rotation.y;
        host=host.host===undefined ? undefined : this.all[host.host];
      }
      aimPod(tu, yaw, localAngle, dt, 22);
      return;
    }
    const x0 = tu.yaw.position.x, z0 = tu.yaw.position.z;
    let rate=22;
    if(dt<1 && this.bellyTurret(tu)){
      // Passing the nadir can cost a turret its sight for just one
      // sample. Keep the same motor limit when it returns to azimuth.
      const error=tu.yaw.rotation.y+localAngle;
      rate=Math.min(rate,2.6/Math.max(.001,Math.abs(Math.atan2(Math.sin(error),Math.cos(error)))));
    }
    aimTurret(tu, x0 + Math.cos(localAngle) * distance, z0 + Math.sin(localAngle) * distance, dt, rate);
  }
  /** a shot from mount i: the barrel assembly slams back by k x the base recoil and runs out again at `rate` /s */
  kick(i: number, k = 1, rate = 9, barrel = 0, energy?: number): void {
    const tu = this.turrets[i];
    if (!tu) return;
    this.dirty = true;
    recoilKick(tu, k, rate, barrel, energy, this.root.scale.x);
  }
  /** Transfer recoil through the firing trunnion. The horizontal force
   * pitches high mounts, an off-axis shot twists the cradle and an elevated
   * gun drives the near springs down through its vertical reaction. */
  rock(localAngle: number, amt: number, mount?: number): void {
    if (this.flying || !this.objs[this.tpl.bodyNode] || amt <= 0) return;
    this.dirty = true;
    this.idle = false;
    const { suspension, unit } = this.tpl, rk = this.rk;
    const ca = Math.cos(localAngle), sa = Math.sin(localAngle);
    const gun = mount === undefined ? null : this.turrets[mount];
    let x = 0, z = 0, height = 1, pitch = 0;
    if (gun && mount !== undefined) {
      // Both matrices are from the last displayed pose. Use local coordinates
      // to preserve the moment arm as a turret traverses around its host.
      _tmpV.setFromMatrixPosition(gun.pitch.matrixWorld).applyMatrix4(_m.copy(this.root.matrix).invert());
      x = _tmpV.x / unit.L;
      z = _tmpV.z / unit.W;
      height = THREE.MathUtils.clamp(_tmpV.y / this.tpl.midY, .62, 1.5);
      pitch = gun.pitch.rotation.z;
      amt *= suspension.guns[mount];
    }
    const load=suspension.balance;
    // Resolve the recoil arm about the loaded centre, including a torso
    // already looking across its hips. The centre rotates with the guns.
    if(load){
      const yaw=this.turrets[load.lead]?.yaw.rotation.y??0;
      const c=Math.cos(yaw), s=Math.sin(yaw);
      x-=(load.x*c+load.z*s)*unit.W/unit.L;
      z-=load.z*c-load.x*s;
    }
    const force = amt * suspension.response;
    const down = force * Math.sin(pitch), back = force * Math.cos(pitch);
    rk[4] += x * down * 1.45 - ca * back * height;
    rk[5] += z * down * 1.45 - sa * back * height;
    const twist=load ? (x*unit.L/unit.W*sa-z*ca) * Math.sqrt(load.bare/load.inertia) : x*sa-z*ca;
    rk[6] = THREE.MathUtils.clamp(rk[6] + twist * back * 1.45, -.7, .7);
    rk[7] = THREE.MathUtils.clamp(rk[7] - down * .26 - Math.abs(back) * .055, -.42, .18);
    const speed = Math.hypot(rk[4], rk[5]);
    const limit = suspension.frequency * .126;
    if (speed > limit) {
      rk[4] *= limit / speed;
      rk[5] *= limit / speed;
    }
  }
  /** The trunnion slides and spring seats use the same pose as the hull.
   * Packed only for close-up batches, never for static tactical geometry. */
  writeSuspension(attr: THREE.InstancedBufferAttribute, i: number, height: number): void {
    const rk = this.rk;
    const body = this.objs[this.tpl.bodyNode];
    attr.setXYZW(i,rk[0],rk[1],rk[2],body ? (body.position.y-this.tpl.unit.body.position.y) / height : 0);
  }

  /** Drive the doors independently from cooldown so a stick stays open
   * even when the flight computer switches targets mid-pass. */
  gravityStore(i: number, stage: 'idle' | 'approach' | 'ripple', flash: number, reloading: boolean, dt: number): void {
    const round = this.bayPayload?.[i];
    if (!round) return;
    const t = this.turrets[i]!;
    const opening = t.charge ?? 0;
    t.charge = flash > 0 || stage === 'ripple' ? 1
      : stage === 'approach' ? Math.min(1, opening + dt/.22) : Math.max(0, opening - dt/.34);
    if (t.charge !== opening) this.dirty = true;
    // Feed the next round from inside the keel after separation. The
    // simulation debits a complete stick at its first release.
    const empty = reloading && stage !== 'ripple';
    const scale = empty || flash > .72 ? 1e-4 : 1;
    const height = empty ? 0 : -t.pitch.position.y * THREE.MathUtils.smoothstep(flash, .1, .82);
    if (round.scale.x === scale && round.position.y === height) return;
    round.position.y = height;
    round.scale.setScalar(scale);
    round.updateMatrix();
    this.dirty = true;
  }
  /** the weapon on mount i fired its visible ammunition (warheads or a missile on its erector): it is gone
   *  from the launcher until `sec` seconds later, when the reload puts it back */
  spent(i: number, sec: number): void {
    const tu = this.turrets[i];
    // A rail launch has no barrel kick. Run the pressure doors on
    // release, even if the contact appeared on this tick and there
    // was no tracking interval. A bare tube can vent without a payload.
    if (tu?.shot === 'rocket' && tu.heat !== undefined) {
      tu.heat = Math.max(.84, tu.heat);
      tu.charge = 1;
      this.dirty = true;
    }
    if (!tu?.ammo) return;
    const k = this.tpl.nodes.findIndex((n) => n.src === tu.ammo);
    const o = k >= 0 ? this.objs[k] : null;
    if (!o) return;
    if (tu.ammo.userData.ripple && this.barrel[i]) {
      // Larger racks fire every tick. Small racks leave two ticks
      // between rounds. Allow a few more ticks before retiring an
      // unseen volley, even if no further projectiles are observed.
      const n = tu.muzzles.length;
      const spacing = n >= 8 ? 1 : 2;
      o.userData.rippleMount = i;
      o.userData.emptyAt = sec - ((n - 1) * spacing + 3) * DT;
      // A paired interceptor fires two distinct triggers. Its second
      // spent() must not reset the selector advanced by nextBarrel().
      tu.feed = this.barrel[i] / n;
    } else {
      o.scale.setScalar(1e-4); o.updateMatrix();
    }
    this.ammoT.set(k, Math.max(0.3, sec));
    this.dirty = true;
  }
  /** Restore the actual magazine even if the trigger was before a
   * replay seek, a camera cut or an off-screen interception. The rack
   * uses simulation cooldown, so pausing cannot reload an empty pod. */
  syncRack(i: number, fired: number, cooldown: number): void {
    const tu = this.turrets[i], ammo = tu?.ammo;
    if (!tu || !ammo?.userData.ripple) return;
    const k = (this.cassetteNodes ??= [])[i] ??= this.tpl.nodes.findIndex(n=>n.src===ammo);
    if (k < 0) return;
    const o = this.objs[k]!;
    this.ammoT.delete(k);
    o.userData.rippleMount = undefined;
    const n = tu.muzzles.length;
    const used = cooldown <= .24 ? 0 : Math.min(n,fired);
    this.barrel[i] = used;
    tu.feed = used/n;
    const ram = ammo.userData.ram ?? 0;
    const u = used ? 0 : Math.max(0,cooldown)/.24;
    const x = ammo.position.x - ram*u*u*(3-2*u);
    const hidden = used === n || (!used && u>0 && !ram);
    if (o.position.x === x && (o.scale.x<.001) === hidden) return;
    o.position.x = x;
    if (hidden) o.scale.setScalar(1e-4);
    else o.scale.copy(ammo.scale);
    o.updateMatrix();
    this.dirty = true;
  }
  /** number of barrel tips / tubes on mount i */
  muzzleCount(mount: number): number { return this.turrets[mount]?.muzzles.length ?? 0; }
  /** Read the next tube without spending it during tracking. */
  peekBarrel(mount: number): number {
    const gun=this.turrets[mount];
    if (!gun || gun.muzzles.length<=1 || (gun.ammo?.userData.ripple && !gun.feed)) return 0;
    return (this.barrel[mount]??0)%gun.muzzles.length;
  }
  /** the barrel that fires next on mount i (then advances to the next one) */
  nextBarrel(mount: number): number {
    const n = this.muzzleCount(mount);
    if (n <= 1) return 0;
    const tu = this.turrets[mount]!;
    const rack = tu.ammo?.userData.ripple;
    const b = this.peekBarrel(mount);
    this.barrel[mount] = b + 1;
    if (rack && tu.feed) tu.feed = (b + 1) / n;
    return b;
  }

  /** Back to the template's rest pose: turrets facing forward, barrels home and not spinning, gear at its idle stance.
   *  Rigs are pooled per design, so without this a recycled rig kept the last pose of whatever unit used it before
   *  (a turret still laid on last round's target, a leg mid-stride). The deploy board re-acquires its rigs every frame
   *  and the pool hands them out in the opposite order each time, so same-design units swapped those stale poses
   *  frame to frame: their turrets and legs flickered between two poses while standing still. */
  restPose(): void {
    this.footsteps=undefined;
    this.braceUntil=this.braceTravel=0;
    this.blockedMask=0; this.lays.clear(); this.guided=false; this.joints=undefined;
    const tpl = this.tpl;
    if (tpl.animates) tpl.unit.animate(0, 0, 0);
    tpl.nodes.forEach((n, i) => {
      const o = this.objs[i];
      if (!o) return;
      o.position.copy(n.src.position); o.quaternion.copy(n.src.quaternion); o.scale.copy(n.src.scale);
      if (n.manual) o.matrix.copy(n.src.matrix); else o.updateMatrix();
    });
    for (const tu of this.all) {
      tu.atStop=false;
      if (tu.spent!==undefined) tu.spent=0;
      if (tu.rotaryRate!==undefined) tu.rotaryRate=undefined;
      tu.spinV = tu.idleSpin;
      tu.cycle = tu.secondCycle = undefined;
      if (tu.heat !== undefined) tu.heat = tu.boreHeat = tu.charge = tu.feed = tu.feedLeft = tu.feedTime = 0;
    }
    this.machineTime = 0;
    this.ductPhase = undefined;
    this.speed = 0;
    this.lean = this.bank = this.heave = 0;
    this.flightPitch=this.flightRoll=0;
    this.idle = true;
    this.barrel.length = 0; this.rk.fill(0); this.ammoT.clear();
    this.settle = 2;
    this.dirty = false;
  }

  /** Wreck: knock turret ti off the hull onto the ground at hull-local (x, z) (template units), tipped over by `tip`
   *  radians and turned by `yaw`. restPose() puts it back when the rig is recycled. */
  dropTurret(ti: number, x: number, z: number, tip: number, yaw: number): void {
    const tpl = this.tpl, src = tpl.unit.turrets[ti]?.yaw;
    const k = tpl.nodes.findIndex((n) => n.src === src);
    const o = k >= 0 ? this.objs[k] : null;
    if (!o) return;
    this.dirty = true;
    // rest pose relative to the unit root, re-placed on the ground, then expressed in the parent's (rest) frame
    tpl.nodes[k].rel.decompose(_tmpV, _q, _s);
    _q.premultiply(_q2.setFromEuler(_eu.set(tip, yaw, tip * 0.4, 'YXZ')));
    _m.compose(_tmpV.set(x, 0.04, z), _q, _s);
    _m2.copy(tpl.nodes[tpl.nodes[k].parent].rel).invert().multiply(_m);
    _m2.decompose(o.position, o.quaternion, o.scale);
    o.updateMatrix();
  }

  /** recompute transforms of the turret rigs / animated nodes after pose changes (root must already be positioned) */
  update(dt: number): void {
    if (this.frozen) return;
    for (const [k, t] of this.ammoT) {
      const left = Math.max(0, t - dt);
      const o = this.objs[k]!, src = this.tpl.nodes[k].src;
      if (left) this.ammoT.set(k, left);
      else this.ammoT.delete(k);
      const rack = o.userData.rippleMount;
      if (rack !== undefined) {
        const tu = this.turrets[rack]!;
        if (left <= .24) {
          tu.feed = 0;
          this.barrel[rack] = 0;
          o.userData.rippleMount = undefined;
        } else if (o.scale.x > .001 && (tu.feed === 1 || left < o.userData.emptyAt)) {
          o.scale.setScalar(1e-4); o.updateMatrix();
          tu.feed = 1;
        }
      }
      // Tube-launched rounds emerge from the cassette. External stores
      // stay hidden until their rack has actually replenished them.
      const ram = src.userData.ram;
      if (left > .24 || (left && !ram)) continue;
      const u = left / .24;
      o.position.x = src.position.x - (ram ?? 0) * u * u * (3 - 2 * u);
      o.scale.copy(src.scale); o.updateMatrix();
    }
    for (const tu of this.all) recoilRelax(tu, dt);
    // Analytic damped oscillator on the sprung mass. The walk cycle, track
    // contact points, unit root and the sim transform never inherit the kick.
    const rk = this.rk;
    const load=this.tpl.suspension.balance;
    if (this.lean || this.bank || this.heave || this.flightRoll || this.flightPitch || !this.idle || load) {
      const body = this.objs[this.tpl.bodyNode]!;
      const { damping, frequency: freq } = this.tpl.suspension;
      // Counter the loaded side at the waist, not by tilting the feet.
      // The upper structure turns above the hips, so this offset has
      // to rotate too. Settle it on the same springs as recoil.
      let fore=this.lean, side=this.bank;
      if(load){
        const yaw=this.turrets[load.lead]?.yaw.rotation.y??0;
        const ca=Math.cos(yaw), sa=Math.sin(yaw);
        fore+=.21*(ca*load.x+sa*load.z);
        side+=.21*(ca*load.z-sa*load.x);
        if(this.idle){rk[0]=fore;rk[1]=side;}
        this.dirty=true;
      }
      const decay = Math.exp(-damping * dt);
      const c = decay * Math.cos(freq * dt), s = decay * Math.sin(freq * dt) / freq;
      this.idle = true;
      for (let i = 0; i < 4; i++) {
        const target = i === 0 ? fore : i === 1 ? side : i === 3 ? this.heave : 0;
        const x = rk[i] - target, v = rk[i + 4];
        rk[i] = target + x * c + (v + damping * x) * s;
        rk[i + 4] = v * c - (damping * v + (freq * freq + damping * damping) * x) * s;
        if (Math.abs(rk[i]) < 1e-5 && Math.abs(rk[i + 4]) < 1e-4 && !target) rk[i] = rk[i + 4] = 0;
        else this.idle = false;
      }
      const rest = this.tpl.nodes[this.tpl.bodyNode];
      body.quaternion.copy(rest.src.quaternion);
      // The animated pelvis may already carry a full waist-height
      // translation. Reapply the sprung body's parent-local rest pose.
      body.position.copy(rest.src.position);
      if (this.flightRoll || this.flightPitch) {
        // First roll about the fuselage, then pitch about the wing
        // centre. Inverse of the transform used for firing stops.
        _q.setFromEuler(_eu.set(this.flightRoll,0,-this.flightPitch,'ZYX'));
        body.quaternion.multiply(_q);
        const h=this.tpl.midY;
        body.position.add(_tmpV.set(0,-h,0).applyQuaternion(_q));
        body.position.y+=h;
      }
      if (!this.idle) {
        const angle = Math.hypot(rk[0], rk[1], rk[2]);
        if (angle > 1e-6) body.quaternion.multiply(_q.setFromAxisAngle(_tmpV.set(rk[1]/angle, rk[2]/angle, -rk[0]/angle), angle));
        const pivot = this.tpl.midY * (this.flying ? 1 : this.tpl.walks ? .7 : .32);
        body.position.x -= rk[0] * pivot;
        body.position.z -= rk[1] * pivot;
        if (!this.flying) body.position.y += (rk[3] - angle * .18) * this.tpl.midY;
      }
    }
    // A common saddle must carry both tubes through traverse even when
    // the paired gun has no shot. An idle tube holding a world bearing
    // sweeps straight through its partner as the shoulder turns.
    if (this.lays.size) for (const sister of this.all) {
      if (sister.host===undefined || sister.coupled) continue;
      if (this.guided && sister.shoulderArc) continue;
      const sharedAxle=sister.rocker?.rest===0 || sister.pitch.position.lengthSq()===0;
      // A limited wrist can request a waist turn even when its pitch
      // axle is ahead of its swivel. Free roof turrets slew independently.
      if (!sharedAxle&&!sister.shoulderArc) continue;
      const main=this.all[sister.host];
      const a=this.lays.get(main.yaw), b=this.lays.get(sister.yaw);
      // A mixed saddle shares traverse only. Let its idle weapon keep
      // tracking in elevation, even on the exact tick its partner fires.
      // An arc order lays the common yaw without changing the host pitch.
      const ids=this.tpl.design.mounts;
      const mixed=ids[this.turrets.indexOf(main)]!==ids[this.turrets.indexOf(sister)];
      // A firing wrist always has priority over its host's tracking order.
      const wrist=this.tpl.design.chassis==='raider' && sister.shoulderArc ? sister : undefined;
      if ((!a || a.slew!==undefined) && b && b.slew===undefined)
        this.lays.set(main.yaw,{...b,mount:-1,tube:0,gun:main,arc:mixed||b.arc,wrist});
      if (a && a.slew===undefined && !b && sharedAxle && !wrist) {
        sister.yaw.rotation.y=0;
        if (!mixed) {
          sister.pitch.rotation.z=main.pitch.rotation.z;
          if (sister.rocker) limitPitch(sister,sister.pitch.rotation.z);
        }
      }
    }
    this.root.updateMatrix();
    const rm = this.root.matrix;
    const tpl = this.tpl;
    for (const base of this.bases) base.world.multiplyMatrices(rm, base.local);
    for (const n of this.steps) {
      const o = n.joint, parent = n.parent;
      if (n.linkage) this.poseLinks!();
      const order = n.bearing !== undefined && this.lays.size && this.lays.get(o as THREE.Group);
      if (order) {
        const { gun, point, tube, arc } = order;
        // The instanced rig flattens the hierarchy. Use its template to
        // distinguish spinning tubes from a separate rotating mechanism.
        const source = tpl.unit.turrets[n.bearing!];
        const rotates = gun.spin && source.muzzles[tube % source.muzzles.length].parent === source.spin;
        const yaw=gun.yaw.rotation.y, toe=gun.pitch.rotation.y, pitch=gun.pitch.rotation.z;
        layGun(gun, parent, point, tube, arc, rotates ? gun.spin : undefined,'shot',order.waist);
        // A Raider can finish a shot on the second wrist without
        // recentering the entire chest. Reserve the worst-case parallax
        // of the outboard trunnion, then turn only beyond the wrist stop.
        if (order.wrist) {
          const follower=order.wrist;
          const pivot=follower.yaw.position;
          const local=_tmpV.copy(point).applyMatrix4(_m2.copy(parent).invert()).sub(gun.yaw.position);
          const reach=Math.hypot(pivot.x,pivot.z)+Math.abs(follower.muzzles[0].position.z);
          const distance=Math.max(.0001,Math.hypot(local.x,local.z));
          const allowance=Math.max(0,follower.shoulderArc!-Math.asin(Math.min(1,reach/distance)));
          const turn=gun.yaw.rotation.y-yaw;
          gun.yaw.rotation.y-=THREE.MathUtils.clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-allowance,allowance);
        }
        // Solve through the current suspension first. Only the approach
        // eases toward that solution, never a live beam or projectile.
        if (order.slew!==undefined) {
          const turn=gun.yaw.rotation.y-yaw;
          const delta=gun.sweep ? turn : Math.atan2(Math.sin(turn),Math.cos(turn));
          // Budget motion in both axes together. A discharge, constrained
          // linkage or hard stop still owns its exact mechanical solution.
          if(order.travel!==undefined && !order.guided && (rotates || this.bellyTurret(gun))){
            const rise=gun.pitch.rotation.z-pitch;
            const angle=Math.sqrt(delta*delta+rise*rise);
            if(angle*order.slew>order.travel)order.slew=order.travel/angle;
          }
          // Follow the offset aperture near lock. A distant order on
          // the other flank must wait for the motor to get there.
          const follow=order.guided ? 1-THREE.MathUtils.smoothstep(Math.abs(delta),.045,.17) : order.slew;
          gun.yaw.rotation.y=yaw+delta*follow;
          gun.pitch.rotation.y=toe+(gun.pitch.rotation.y-toe)*order.slew;
          gun.pitch.rotation.z=pitch+(gun.pitch.rotation.z-pitch)*order.slew;
          if (gun.rocker || gun.sweep || gun.clearancePitch || this.bellyTurret(gun)) {
            // The stop follows the intermediate bearing, including when
            // crossing the nose from one traverse limit to the other.
            limitPitch(gun,gun.pitch.rotation.z);
          }
        }
      } else if (n.guard!==undefined) {
        // The host can pitch up while the roof gun has no new order.
        const roof=this.all[n.guard];
        limitPitch(roof,roof.pitch.rotation.z);
      }
      if (this.guided && n.bearing !== undefined)
        this.settleJoint(n.bearing, this.all[n.bearing], !!order && order.slew === undefined);
      if (n.compose) o.updateMatrix();
      o.matrixWorld.multiplyMatrices(parent, o.matrix);
    }
    this.blockedMask=0;
    for (const {mount,point,tube,arc} of this.lays.values()) {
      if (mount>=0 && !this.clearShot(mount,point,tube,arc)) this.blockedMask |= 1<<mount;
    }
    this.lays.clear(); this.guided=false;
  }

  /** world position of mount i's barrel tip (barrel `b` of a multi-barrel gun / launcher) */
  /** world direction barrel b of mount i points (unit vector along the barrel, +x of its pitch frame) */
  muzzleDir(mount: number, out: THREE.Vector3, b = 0): THREE.Vector3 | null {
    const ms = this.turrets[mount]?.muzzles;
    const m = ms?.[b % Math.max(1, ms.length)];
    if (!m) return null;
    return out.setFromMatrixColumn(m.matrixWorld, 0).normalize();
  }
  /** elevate mount i's barrels toward `ang` (rad above the hull's horizon), eased (artillery lays its barrels to the
   *  arc it is about to fire, so the shell leaves along the barrel) */
  elevate(i: number, ang: number, dt: number, rate = 3): void {
    const tu = this.turrets[i];
    if (!tu || tu.fixed) return;
    this.dirty = true;
    // Write the clamped angle only once. Each Euler setter rebuilds the quaternion.
    const z = tu.pitch.rotation.z;
    const next = z + (ang - z) * Math.min(1, dt * rate);
    if (tu.depression || tu.elevation || tu.apron) limitPitch(tu, next);
    else tu.pitch.rotation.z = next;
  }
  /** Loaded arms rest below the sightline. The flak head watches the sky. */
  carryWeapons(){
    const load=this.tpl.suspension.balance;
    if(!load)return;
    for(let i=0;i<load.rest.length;i++){
      if(load.rest[i]!==undefined)this.elevate(i,load.rest[i],1);
    }
  }
  muzzleWorld(mount: number, out: THREE.Vector3, b = 0): THREE.Vector3 | null {
    const ms = this.turrets[mount]?.muzzles;
    const m = ms?.[b % Math.max(1, ms.length)];
    if (!m) return null;
    return out.setFromMatrixPosition(m.matrixWorld);
  }

  /** world position of turret i's ring centre */
  turretWorld(mount: number, out: THREE.Vector3): THREE.Vector3 | null {
    const t = this.turrets[mount];
    if (!t) return null;
    return out.setFromMatrixPosition(t.yaw.matrixWorld);
  }

  /** Per-instance joint for a failed support. A wreck must never move
   * the shared gait template or a second vehicle built from it. */
  poseJoint(i:number) { return this.objs[i]; }

  /** Complete banked airframe including suspension and hull kick. */
  get flightMatrix() {
    return this.objs[this.tpl.bodyNode]?.matrixWorld ?? this.root.matrix;
  }

  /** model matrix for template mesh j */
  meshMatrix(j: number, out: THREE.Matrix4): void {
    const world = this.meshWorld[j];
    if (world) out.copy(world);
    else out.multiplyMatrices(this.root.matrix, this.tpl.nodes[this.tpl.meshNode[j]].rel);
  }
}

// Only the near, live running-gear batch needs the belt shader. Shadow,
// deployment, cloak, wreck and distant passes keep the ordinary material.
const rollingPaint=new WeakMap<THREE.Material,THREE.Material>();
function rollingMaterial(src:THREE.Material){
  const hit=rollingPaint.get(src);
  if(hit)return hit;
  const m=src.clone() as THREE.MeshStandardMaterial;
  m.defines={...m.defines,GROUND_LOAD:1,ROLLING_GEAR:1};
  m.onBeforeCompile=(shader,renderer)=>{
    src.onBeforeCompile(shader,renderer);
    shader.vertexShader=rollingVertex(shader.vertexShader);
  };
  m.customProgramCacheKey=()=>src.customProgramCacheKey()+'|drive';
  rollingPaint.set(src,m);
  return m;
}

// The neutral sole and lower shin keep their splash line on the part as
// it lifts or pivots. Bake it once, never from the current world height.
const pickupCache=new WeakMap<THREE.Mesh,THREE.BufferAttribute>();
function pickupMask(src:THREE.Mesh,rest:THREE.Matrix4,span:number) {
  const cached=pickupCache.get(src);
  if (cached) return cached;
  const pos=src.geometry.attributes.position, e=rest.elements;
  const contact=new Uint8Array(pos.count);
  for(let i=0;i<contact.length;i++) {
    const y=pos.getX(i)*e[1]+pos.getY(i)*e[5]+pos.getZ(i)*e[9]+e[13];
    contact[i]=Math.round(255*(1-THREE.MathUtils.smoothstep(y/span,.009,.146)));
  }
  const a=new THREE.BufferAttribute(contact,1,true);
  pickupCache.set(src,a);
  return a;
}

class Pool {
  private mechanisms?: MechanismBatch;
  private scars?: ScarBatch;
  private contact?: THREE.InstancedMesh;
  meshes: THREE.InstancedMesh[] = [];
  cap = 0;
  rigs: Rig[] = [];
  private shadowOnly: Rig[] = [];
  private cameraCount = 0;
  private shadowCount = 0;
  private tint!: THREE.InstancedBufferAttribute;
  private boots?: {gear:THREE.BufferGeometry[]; load:THREE.InstancedBufferAttribute};
  private rolling?: {
    gear:THREE.BufferGeometry[];
    travel:THREE.InstancedBufferAttribute; spring:THREE.InstancedBufferAttribute; height:number;
  };
  shown = false;
  readonly tpl: Template; readonly look: Look; readonly group: THREE.Group;
  /** drawing the template's far-view geometry */
  private far = false;
  detailOverride?: boolean;
  formation = false;
  miniature = false;
  constructor(tpl: Template, look: Look, group: THREE.Group) { this.tpl = tpl; this.look = look; this.group = group; }

  private distantGeometry() {
    const t=this.tpl;
    if (!this.formation || !t.lo) return t.lo;
    const ready = this.miniature ? t.miniature : t.formation;
    if (ready) return ready;
    const reduced=t.lo.map((g,i)=>{
      // The scout's distant ducts and swept blades are already compact.
      // Pinning extrema alone leaves empty crosses between the two hubs.
      const drone = t.design.chassis === 'drone', m = t.meshes[i];
      if (drone && (m.name === 'gear' || m.parent?.name === 'rotor')) return g;
      const section=boundedSection(g,t.unit.S,this.miniature?'miniature':'formation',drone && m.name==='hull');
      // A failed simplification returns the shared, normal-distance mesh.
      // Never write to it when building a coarser batch.
      if(section!==g && t.design.chassis!=='longarm' &&
          !/bearing|receiver|slide|rotary|action|payload/.test(t.meshes[i].name))
        paintFormation(section,t.team,this.miniature,t.unit.S);
      return section;
    });
    if (this.miniature) t.miniature=reduced;
    else t.formation=reduced;
    return reduced;
  }

  private liveMaterial(src: THREE.Mesh): THREE.Material {
    if (!this.far || !src.geometry.attributes.alloy) return src.material as THREE.Material;
    return this.minTier === Infinity ? fieldAlloy : distantPaint;
  }

  /** switch between the full and the far-view geometry (only once the template's low build exists) */
  setFar(on: boolean): void {
    const lo = on ? this.distantGeometry() : undefined;
    const want = on && !!lo;
    if (want === this.far) return;
    this.far = want;
    this.applyShadow(this.minTier);
    this.meshes.forEach((im, j) => {
      if(!im)return;
      const src=this.tpl.meshes[j];
      im.geometry=want && !this.tpl.isBlob[j] ? lo![j] : src.geometry;
      if (this.look === 'normal') im.material = this.liveMaterial(src);
      if (!want) this.mechanisms?.bind(j, im);
      if (!want && this.rolling?.gear[j]) {
        im.geometry = this.rolling.gear[j];
        im.material = rollingMaterial(src.material as THREE.Material);
      }
      if (!want && this.boots?.gear[j]) {
        im.geometry = this.boots.gear[j];
        im.material = contactPaint;
      }
    });
  }

  private casts(minTier: number): boolean {
    const tier = this.tpl.shadowTier - (this.look === 'wreck' ? 1 : 0);
    // Close scouts need a directional shadow too. Keep distant swarms on
    // the cheap contact pass and respect the reduced-quality caster cutoff.
    const nearGround = !this.far && !this.tpl.unit.flying && this.look === 'normal' && minTier <= 2;
    return nearGround || ((this.look === 'normal' || this.look === 'wreck') && tier >= minTier);
  }

  private showBlob(casts: boolean): boolean {
    return (this.look === 'normal' || this.look === 'wreck')
      && (!casts || (!this.tpl.unit.flying && (!this.far || this.tpl.unit.S >= 3)));
  }

  /** per-mesh castShadow under the layer's current minimum tier (wrecks count a tier lower: squashed and burnt out).
   *  Close ground views need contact occlusion under the running gear even in
   *  sunlight. Aircraft blobs would appear as a second, displaced shadow. */
  applyShadow(minTier: number): void {
    const on = this.casts(minTier);
    this.meshes.forEach((im, j) => {
      if (!im) return;
      if (this.far && this.look === 'normal') im.material = this.liveMaterial(this.tpl.meshes[j]);
      im.castShadow = on && this.tpl.castOk[j];
      im.visible = this.shown && (!this.tpl.isBlob[j] || this.showBlob(on));
    });
  }

  private releaseGear() {
    this.boots?.gear.forEach(g=>g.dispose());
    this.boots=undefined;
    this.rolling?.gear.forEach(g=>g.dispose());
    this.rolling=undefined;
  }

  private build(cap: number): void {
    for (const m of this.meshes) if (m) { this.group.remove(m); m.dispose(); }
    this.meshes = [];
    this.mechanisms?.clear();
    this.scars?.clear();
    this.releaseGear();
    this.cap = cap;
    // Each draw in a pool uses exactly the same instance order. Send the
    // status/heat stream once, independent of wheel and gun count.
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(3 * cap), 3).setUsage(THREE.DynamicDrawUsage);
    this.tpl.meshes.forEach((src, j) => {
      if (this.look !== 'normal' && this.look !== 'wreck' && this.tpl.isBlob[j]) { this.meshes.push(null as unknown as THREE.InstancedMesh); return; }
      const mat = this.look === 'normal' || this.tpl.isBlob[j] ? this.liveMaterial(src) : this.look === 'wreck' ? wreckMat(src.material as THREE.Material) : lookMats[this.look];
      // The existing shadow quad also carries the shoe patches at close
      // range. No extra draw or per-foot mesh, even for a four-legged rig.
      const feet = this.look === 'normal' && this.detailOverride !== true && src.userData.shoeDensity
        ? this.tpl.soles?.length ?? 0 : 0;
      const im = new THREE.InstancedMesh(this.far && !this.tpl.isBlob[j] ? this.distantGeometry()![j] : src.geometry, mat, cap * (1 + feet));
      if (feet) this.contact = im;
      if(this.look==='normal' && src.geometry.attributes.machine && this.detailOverride!==true){
        this.mechanisms ??= new MechanismBatch();
        this.mechanisms.add(j, src, cap);
        if (!this.far) this.mechanisms.bind(j, im);
      }
      const boot=this.tpl.design.chassis!=='longarm' && src.geometry.attributes.alloy &&
          !src.geometry.attributes.drive && !src.geometry.attributes.machine &&
          /^(?:shoe|shin|toe)-?\d+$|^(?:roadBlade|splitter)$/.test(src.name);
      if(this.look==='normal' && (src.geometry.attributes.drive || boot) && this.detailOverride!==true){
        // A pool owns its instance stream, even when several pools draw the
        // same template. The immutable vertex data stays shared.
        const geometry=new THREE.BufferGeometry();
        geometry.setIndex(src.geometry.index);
        for(const [name,a] of Object.entries(src.geometry.attributes))geometry.setAttribute(name,a);
        if(boot) {
          this.boots??={gear:[],load:new THREE.InstancedBufferAttribute(new Uint16Array(cap),1).setUsage(THREE.DynamicDrawUsage)};
          geometry.setAttribute('soilWord',this.boots.load);
          const rel=this.tpl.nodes[this.tpl.meshNode[j]].rel;
          geometry.setAttribute('pickup',pickupMask(src,rel,Math.min(this.tpl.unit.W,this.tpl.unit.L)));
          this.boots.gear[j]=geometry;
          if (!this.far) { im.geometry=geometry; im.material=contactPaint; }
        } else {
          // Articulated trucks have independent pivots, but use the same
          // suspension scale and share a single instance stream per pool.
          this.rolling??={
            gear:[],
            travel:new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(THREE.DynamicDrawUsage),
            spring:new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(THREE.DynamicDrawUsage),
            height:new THREE.Vector3().setFromMatrixScale(this.tpl.nodes[this.tpl.meshNode[j]].rel).y,
          };
          geometry.setAttribute('odometer',this.rolling.travel);
          geometry.setAttribute('springPose',this.rolling.spring);
          this.rolling.gear[j]=geometry;
          if(!this.far){im.geometry=geometry;im.material=rollingMaterial(mat);}
        }
      }
      // All motion is in the instance attributes. Skip local matrix recomposition.
      im.matrixAutoUpdate = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // The tint can encode physical damage on a living hull or wreck.
      // Its ground shadow never consumes the packed fields.
      if (!this.tpl.isBlob[j]) im.instanceColor = this.tint;
      im.frustumCulled = false;
      // Camera instances occupy a prefix. Only the light pass needs the
      // trailing casters. Keep one upload and one batch for both passes.
      // The contact quad never casts. Keep its variable instance count
      // independent of the light-pass callbacks for solid parts.
      if (!this.tpl.isBlob[j])
        indexBatch(im, () => { im.count = this.shadowCount; }, () => { im.count = this.cameraCount; });
      im.castShadow = false; // applyShadow() below
      im.receiveShadow = !this.tpl.isBlob[j];
      im.renderOrder = this.tpl.isBlob[j] ? 1 : 0;
      // opaque parts of normal units get the dark contact edge (outline3d.ts); decals sit inside the silhouette anyway
      if (this.look === 'normal' && !this.tpl.isBlob[j] && !((mat as THREE.Material).alphaTest > 0)) im.layers.enable(OUTLINE_LAYER);
      im.count = 0;
      this.group.add(im);
      this.meshes.push(im);
    });
    this.applyShadow(this.minTier);
  }
  /** the layer's current minimum caster tier (kept here so rebuilt pools pick it up) */
  minTier = Infinity;
  /** build the (empty) instanced meshes now, so their programs can be compiled ahead of first use */
  ensureBuilt(): void { if (!this.meshes.length) this.build(16); }

  /** Use the identical pose for edge tests and instance uploads. */
  private partPose(r: Rig, j: number): THREE.Matrix4 {
    const world = r.meshWorld[j];
    if (world && !this.tpl.isBlob[j]) return world;
    // Jump jets leave the ground. Don't lift a flat shadow into the air.
    if (this.tpl.isBlob[j] && this.look === 'wreck') {
      // Ignore the wreck's pitch, roll and burial depth. A fallen
      // chassis still occludes the ground under its surviving mass.
      r.meshMatrix(j, _m2);
      const e = _m2.elements, yaw = Math.atan2(-e[2], e[0]);
      const L = Math.hypot(e[0],e[1],e[2]), W = Math.hypot(e[8],e[9],e[10]);
      _m2.makeRotationY(yaw);
      e[0] *= L; e[2] *= L; e[8] *= W; e[10] *= W;
      _m2.setPosition(r.root.position.x,.012,r.root.position.z);
    } else if (this.tpl.isBlob[j] && !r.flying &&
      r.root.position.y > (r.surface?.height(r.root.position.x,r.root.position.z) ?? 0) + .05) _m2.makeScale(0, 0, 0);
    else {
      r.meshMatrix(j, _m2);
      if (this.tpl.isBlob[j]) {
        if (r.flying) _m2.elements[13] = .065;
        else if (r.surface) _m2.elements[13] = .012 * r.root.scale.y;
      }
    }
    return _m2;
  }

  // This batch may span the whole battlefield. Only inspect individual
  // articulated parts when the pivot is outside the camera.
  private coverage(r: Rig, view: THREE.Frustum, sun: SunShadow | undefined, blob: boolean): 0 | 1 | 2 {
    if (view.containsPoint(r.root.position)) return 2;
    const lo = this.far ? this.distantGeometry() : undefined;
    let shadow = false;
    for (let j = 0; j < this.tpl.meshes.length; j++) {
      if (this.tpl.isBlob[j] && !blob) continue;
      const g = lo?.[j] ?? this.tpl.meshes[j].geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const pose = this.partPose(r, j);
      _bound.copy(g.boundingBox!).applyMatrix4(pose);
      // Suspension, steering and actuators also move in the vertex shader.
      if (g.attributes.drive || g.attributes.machine)
        _bound.expandByScalar(Math.max(.1, this.tpl.travel[j]) * pose.getMaxScaleOnAxis());
      if (view.intersectsBox(_bound)) return 2;
      if (!shadow && sun && this.tpl.castOk[j]) shadow = sun.casterInView(view, _bound);
    }
    return shadow ? 1 : 0;
  }

  flush(view?: THREE.Frustum, sun?: SunShadow): void {
    let visible = this.rigs.length;
    if (view && visible) {
      const casts = this.casts(this.minTier), blob = this.showBlob(casts);
      visible = 0;
      for (const r of this.rigs) {
        const coverage = this.coverage(r, view, casts ? sun : undefined, blob);
        if (coverage === 2) this.rigs[visible++] = r;
        else if (coverage === 1) this.shadowOnly.push(r);
      }
      this.rigs.length = visible;
      for (const r of this.shadowOnly) this.rigs.push(r);
      this.shadowOnly.length = 0;
    }
    this.cameraCount = visible;
    const n = this.shadowCount = this.rigs.length;
    if (n === 0) {
      if (this.shown) { for (const m of this.meshes) if (m) { m.count = 0; m.visible = false; } this.shown = false; }
      return;
    }
    if (n > this.cap) this.build(Math.max(16, this.cap * 2, n));
    // Prewarmed cloak/wreck pools still participate in compileAsync (traverse),
    // but should never enter any draw, outline or shadow list until populated.
    if (!this.shown) { this.shown = true; this.applyShadow(this.minTier); }
    const meshes = this.meshes;
    const c = this.tint.array as Float32Array;
    let tintChanged = false;
    const rolling=!this.far&&this.rolling;
    const boots=!this.far&&this.boots;
    let soilChanged=false;
    const detailed=!this.far && this.look==='normal' && this.tpl.unit.root.name==='foundry';
    const markable=detailed && this.tpl.unit.S>=2 && this.detailOverride!==true;
    for (let i = 0; i < n; i++) {
      const r = this.rigs[i], k = i * 3;
      if (boots && boots.load.array[i]!==r.soilWord) {
        boots.load.array[i]=r.soilWord;
        soilChanged=true;
      }
      if(rolling){
        // Scarred suspension already consumes all 16 WebGL2 inputs. Use
        // the whole part for terrain and the fraction for the hub pivot.
        rolling.travel.setXYZW(i,r.driveDistance,r.driveTurn,r.steer,r.soilWord+this.tpl.midY*.32/rolling.height);
        r.writeSuspension(rolling.spring,i,rolling.height);
      }
      const red = Math.fround(r.tr), green = Math.fround(r.tg), blue = Math.fround(r.tb);
      if (r.cut && detailed) {
        r.cut.tint(c,k,red,green,blue);
        tintChanged=true;
      } else if (r.plateLight?.code && detailed) {
        r.plateLight.tint(c,k);
        tintChanged=true;
      } else if (c[k] !== red || c[k + 1] !== green || c[k + 2] !== blue) {
        c[k] = red; c[k + 1] = green; c[k + 2] = blue;
        tintChanged = true;
      }
      for (let j = 0; j < meshes.length; j++) {
        const im = meshes[j];
        if (!im) continue;
        const pose = this.partPose(r, j);
        // A single nearby giant can fill the camera with one foot. Let
        // THREE reject hidden parts independently for the camera and sun.
        // Never shrink multi-unit, tyre or shoe batches to their first pose.
        if (!i && this.tpl.unit.S >= 3) {
          const g = this.tpl.meshes[j].geometry;
          im.frustumCulled = n === 1 && !this.far && this.tpl.castOk[j] && !g.attributes.drive;
          if (im.frustumCulled) {
            const bounds = im.boundingSphere ??= new THREE.Sphere();
            bounds.copy(g.boundingSphere!);
            bounds.radius += this.tpl.travel[j];
            bounds.applyMatrix4(pose);
          }
        }
        pose.toArray(im.instanceMatrix.array as unknown as number[], i * 16);
      }
      if (markable && i < visible && r.scars?.length)
        (this.scars ??= new ScarBatch()).write(meshes, this.cap, visible, i, r.scars);
    }
    if (markable) this.scars?.flush(meshes, visible);
    if (boots && soilChanged) uploadPrefix(boots.load,n);
    if (rolling) {
      uploadPrefix(rolling.travel,n);
      uploadPrefix(rolling.spring,n);
    }
    if (!this.far) this.mechanisms?.upload(this.rigs, n);
    if (tintChanged) uploadPrefix(this.tint, n);
    for (const im of meshes) if (im) {
      let count = visible;
      if (im === this.contact && !this.far && im.visible) {
        for (let i = 0; i < visible; i++)
          count = appendShoeContacts(im, count, this.tpl.soles!, this.rigs[i]);
      }
      im.count = count;
      uploadPrefix(im.instanceMatrix, Math.max(n, count));
    }
    this.rigs.length = 0;
  }

  dispose(): void { this.mechanisms?.clear(); this.scars?.clear(); this.releaseGear(); for (const m of this.meshes) if (m) { this.group.remove(m); m.dispose(); } this.meshes = []; }
}

const sig = (d: Design, team: number) => `${+foundryEnabled()}|${team}|${d.id}|${d.chassis}|${d.mobility}|${d.mounts.join(',')}`;
export const templateKey = sig;

/** legged drives: their feet stride the way the hull travels (Template.walks) */
const WALKERS = new Set(['legs', 'titanlegs', 'jumpjets', 'spider']);

/** rough body-travel -> animation-clock factor so legs / wheels roll with the ground instead of skating */
function phaseFor(mobility: string, S: number): number {
  switch (mobility) {
    case 'wheels': return 1 / (6 * (0.07 + 0.035 * Math.min(S, 4)));
    case 'legs': case 'titanlegs': case 'jumpjets': return 1 / (3.2 * (0.2 + 0.2 * S));
    case 'spider': return 1 / (3.2 * (0.14 + 0.17 * S));
    default: return 1;
  }
}

// Divide 2.55 radians by blade count and angular speed. This allows
// about 41% of one blade pitch per sample, with headroom for irregular
// pacing. Keep the Drone's .5 radian step at 60 Hz and below.
const fanSteps = new Map([
  ['drone', 1/60], ['gunship', 2.55/(3*24)], ['heavyheli', 2.55/(4*20)],
  ['bomberhull', 2.55/(7*30)], ['saucer', 2.55/(9*27)], ['carrier', 2.55/(9*17)],
  ['juggernaut', 2.55/(9*10.7)], ['petrel', 2.55/(11*7.86)],
]);

function buildTemplate(design: Design, team: 0 | 1): Template {
  const unit = buildUnit(design, team);
  const root = unit.root;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  // flyers: a soft contact blob on the ground right under the airframe (the rig flies at flyHeight + 0.4 above its root,
  // see FieldView3D), so an aircraft over ground of its own tone still has a dark mark that says where it is, even when
  // crowded views switch the sun shadows off. Ground units get theirs from buildUnit.
  let sprung = unit.body;
  if (unit.flying) {
    // Rotate the complete aircraft, including wing stores, fans and rotor axes.
    // The ground contact shadow stays on the unbanked root.
    sprung = new THREE.Group();
    sprung.add(...root.children);
    root.add(sprung);
    const bs = visualScale(unit);
    const blob = contactShadow(unit.L * 0.85, unit.W * 0.85);
    // (+0.065: clear of the ground through the +-0.05 cruise bob)
    blob.position.y = (0.065 - (flyHeight(unit.S, design.mobility === 'jet') + 0.4)) / bs;
    root.add(blob);
    root.updateMatrixWorld(true);
  }
  const nodes: TNode[] = [];
  const index = new Map<THREE.Object3D, number>();
  const meshes: THREE.Mesh[] = [];
  const meshNode: number[] = [];
  const walk = (o: THREE.Object3D, parent: number): void => {
    const i = nodes.length;
    index.set(o, i);
    const isMesh = (o as THREE.Mesh).isMesh;
    nodes.push({ src: o, parent, dyn: false, live: false, manual: !o.matrixAutoUpdate, mesh: isMesh ? meshes.length : -1, rel: new THREE.Matrix4() });
    if (isMesh) { meshes.push(o as THREE.Mesh); meshNode.push(i); }
    for (const c of o.children) walk(c, i);
  };
  walk(root, -1);

  // Keep the hull separate from the undercarriage on armed ground rigs.
  const bodyNode = index.get(sprung)!;
  if (unit.flying || unit.turrets.length || meshes.some(m => m.geometry.attributes.drive)) nodes[bodyNode].live = nodes[bodyNode].dyn = true;
  // turret rig nodes are live
  const turretNodes = new Map<number, number>();
  unit.turrets.forEach((tu, ti) => {
    const pivot = index.get(tu.yaw);
    if (pivot !== undefined) {
      nodes[pivot].bearing = ti;
      if (tu.clearancePitch) nodes[pivot].guard = ti;
    }
    for (const o of [tu.yaw, tu.pitch, tu.recoil, tu.second, tu.action, tu.spin, ...tu.muzzles]) {
      if (!o) continue;
      const i = index.get(o);
      if (i !== undefined) { nodes[i].dyn = nodes[i].live = true; turretNodes.set(i, ti); }
    }
  });

  // Lift links can hold still for a whole walking cycle. Their pose
  // depends on the live per-instance barrel.
  if (unit.linkage) for (const part of [unit.linkage, ...unit.linkage.children]) {
    const node = nodes[index.get(part)!];
    node.live = node.dyn = true;
  }
  // animated gear: nodes whose local matrix changes under animate()
  const snap = (): number[][] => nodes.map((n) => { if (n.src.matrixAutoUpdate) n.src.updateMatrix(); return Array.from(n.src.matrix.elements); });
  unit.animate(0, 0, 0);
  const rest = snap();
  const animated = new Set<number>();
  for (const [t, mv, way] of [[0.83, 1, 0], [1.9, 1, 0], [3.1, 0.6, 1.3]] as [number, number, number][]) {
    unit.animate(t, 0.016, mv, way);
    snap().forEach((e, i) => {
      if (i === 0) return;
      const r = rest[i];
      // body bob is a sub-0.02 vertical wobble: not worth un-merging the hull for
      let big = 0;
      for (let k = 0; k < 16; k++) big = Math.max(big, Math.abs(e[k] - r[k]));
      if (big > 0.03) animated.add(i);
    });
  }
  unit.animate(0, 0, 0);
  for (const i of animated) {
    const n = nodes[i];
    // Pure gear only needs its sampled matrix. Keep complete local transforms
    // for the hull, linkages, IK, gun controllers and mutable stores.
    n.sampled = !n.live && !n.manual && !unit.linkage && i !== bodyNode &&
      !unit.turrets.some(t => n.src === t.ammo || n.src === t.table || n.src === t.clearancePitch);
    n.dyn = n.live = true;
  }
  // descendants of dynamic nodes are dynamic (their matrices ride along)
  nodes.forEach((n, i) => { if (i > 0 && !n.dyn && nodes[n.parent].dyn) n.dyn = true; });
  root.updateMatrixWorld(true);
  nodes.forEach((n) => { n.rel.copy(n.src.matrixWorld); });
  const dynOrder: number[] = [];
  const identity = new THREE.Matrix4();
  nodes.forEach((n, i) => {
    if (!i || !n.dyn) return;
    // A merged shell or motor skin usually rides directly on its pivot. Ammunition
    // can still shrink out of sight after a shot, even when its rest matrix is identity.
    if (!n.live && !n.manual && n.mesh >= 0 && !n.src.children.length && n.parent > 0 &&
        nodes[n.parent].dyn && n.src.matrix.equals(identity) && !unit.turrets.some(t => t.ammo === n.src))
      n.inherit = true;
    else dynOrder.push(i);
  });
  // children of the root that are dynamic need parent === 0 handled; static parents resolved via rel

  // design mount i -> index into unit.turrets (mounts without a module / offset get no turret)
  const offs = mountOffsets(design);
  const mountTurret: number[] = [];
  let tn = 0;
  design.mounts.forEach((mid, i) => {
    const mod = mid ? MODULE_BY_ID.get(mid) : null;
    mountTurret.push(mod && offs[i] ? tn++ : -1);
  });
  const isBlob = meshes.map((m) => (m.material as THREE.Material & { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial === true);
  const bs0 = visualScale(unit);
  const castOk = meshes.map((m, j) => {
    if (isBlob[j] || (m.material as THREE.Material).alphaTest > 0 || (m.material as THREE.Material).transparent) return false;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    const r = (m.geometry.boundingSphere?.radius ?? 1) * nodes[meshNode[j]].rel.getMaxScaleOnAxis() * bs0;
    return r >= 0.05;
  });
  const shadowTier = unit.S + (unit.flying ? 1 : 0) + (box.max.y * bs0 >= 1.3 ? 1 : 0);
  // solid-part bounds (the full box also holds the flat contact blob, which is wider than many hulls)
  const hb = new THREE.Box3(), mb = new THREE.Box3();
  meshes.forEach((m, j) => {
    const mat = m.material as THREE.Material;
    if (isBlob[j] || mat.alphaTest > 0 || mat.transparent) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    hb.union(mb.copy(m.geometry.boundingBox!).applyMatrix4(nodes[meshNode[j]].rel));
  });
  if (hb.isEmpty()) hb.copy(box);
  const density = meshes.find(m => m.userData.shoeDensity)?.userData.shoeDensity;
  const tpl: Template = {
    travel: meshes.map((m, j) => unit.S >= 3 && castOk[j] ? mechanismTravel(m.geometry) : 0),
    solids: solidsFor(unit,meshes),
    soles: density ? shoeContacts(meshes, Math.min(unit.W, unit.L), density) : undefined,
    suspension: suspensionFor(design, unit), fanStep: fanSteps.get(design.chassis) ?? 0,
    key: sig(design, team), unit, bodyNode, nodes, dynOrder, animated: [...animated], meshes, meshNode, isBlob, castOk, shadowTier, mountTurret,
    height: Math.max(0.4, box.max.y), midY: Math.max(0.2, (box.min.y + box.max.y) / 2),
    hull: [hb.min.x, hb.max.x, hb.min.y, hb.max.y, hb.min.z, hb.max.z], turretNodes, phaseK: phaseFor(design.mobility, unit.S), walks: WALKERS.has(design.mobility), animates: animated.size > 0,
    hasActuators: meshes.some(m=>m.geometry.userData.actuators), pool: [], design, team,
  };
  return tpl;
}

/** Owns templates, free lists and instanced pools. FieldView3D adds `group` to its scene. */
export class UnitLayer {
  readonly group = new THREE.Group();
  private templates = new Map<string, Template>();
  private free = new Map<string, Rig[]>();
  private pools = new Map<string, Pool>();
  private scarPrograms?: THREE.InstancedMesh;
  /** distinct templates built / total instanced draw meshes currently shown (diagnostics) */
  stats = { templates: 0, tris: 0 };
  private shadowMin = Infinity;

  /** units of shadow tier >= `min` cast sun shadows (Infinity = none: contact blobs only) */
  setShadowTier(min: number): void {
    if (min === this.shadowMin) return;
    this.shadowMin = min;
    for (const p of this.pools.values()) { p.minTier = min; p.applyShadow(min); }
  }

  private readonly ground?: HeightBinding;
  constructor(ground?: HeightBinding) { this.group.name = 'units'; this.ground = ground; }

  /** Feet and hull contacts share a batch. Keep this shader on the
   * view's material clone so the turntable and other maps stay independent. */
  private drapeContact(mesh: THREE.Mesh, size: number, binding: HeightBinding) {
    const cuts = size <= 2 ? 2 : size === 3 ? 4 : size === 4 ? 8 : 12;
    mesh.geometry = new THREE.PlaneGeometry(1,1,cuts,cuts).rotateX(-Math.PI/2);
    const mat = mesh.material = (mesh.material as THREE.MeshBasicMaterial).clone();
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms,binding.uniforms);
      sh.vertexShader = surfaceGLSL + sh.vertexShader.replace('#include <project_vertex>', `
        vec4 pad = instanceMatrix * vec4(transformed,1.);
        pad.y = instanceMatrix[3].y + groundHeight(pad.xz);
        vec4 mvPosition = modelViewMatrix * pad;
        gl_Position = projectionMatrix * mvPosition;`);
    };
  }

  private template(design: Design, team: 0 | 1): Template {
    const key = sig(design, team);
    let t = this.templates.get(key);
    if (!t) {
      t = buildTemplate(design, team);
      if (this.ground) for (let j=0; j<t.meshes.length; j++) {
        if (t.isBlob[j]) this.drapeContact(t.meshes[j], t.unit.S, this.ground);
      }
      this.templates.set(key,t);
      this.stats.templates = this.templates.size;
      this.stats.tris += t.unit.tris;
    }
    return t;
  }

  acquire(design: Design, team: 0 | 1): Rig {
    const t = this.template(design, team);
    const r = this.free.get(t.key)?.pop() ?? new Rig(t);
    if (r.dirty) r.restPose();
    r.inFormation = false;
    r.inMiniature = false;
    r.machineTime = 0;
    r.soil = r.soilWord = 0;
    r.surface = undefined;
    r.inDetail = false;
    r.cut=undefined;
    r.plateLight=undefined;
    r.scars=undefined;
    r.look = 'normal'; r.frozen = false; r.mv = 0; r.odo = 0; r.sodo = 0; r.driveDistance = r.driveTurn = r.steer = 0; r.way = 0; r.wodo = 0; r.wsign = 1; r.walkHold = 0; r.tr = r.tg = r.tb = 1;
    r.root.position.set(0, 0, 0); r.root.rotation.set(0, 0, 0); r.root.scale.setScalar(visualScale(t.unit)); // wrecks squash it
    return r;
  }
  release(r: Rig): void {
    let l = this.free.get(r.tpl.key);
    if (!l) this.free.set(r.tpl.key, (l = []));
    l.push(r);
  }

  /** Far view (zoomed out): draw templates with their low-detail geometry. */
  private far = false;
  private hasFarRanks = false;
  setFar(on: boolean): void { this.far = on; }

  /** Keep far ranks in their own instance batch at shallow camera angles.
   *  Unspecified detail inherits setFar() at flush time, even after submission. */
  submit(r: Rig, look: Look, far?: boolean | 'formation' | 'miniature'): void {
    const miniature = far === 'miniature';
    const formation = miniature || far === 'formation';
    const li = LOOKS.indexOf(look) + (miniature ? 4 : formation ? 3 : far === undefined ? 0 : far ? 1 : 2) * LOOKS.length;
    let p = r.tpl.pool[li];
    if (!p) {
      p = new Pool(r.tpl, look, this.group);
      p.minTier = this.shadowMin;
      p.formation = formation;
      p.miniature = miniature;
      p.detailOverride = formation ? true : far;
      r.tpl.pool[li] = p;
      this.pools.set(r.tpl.key + '|' + li, p);
    }
    if (far) this.hasFarRanks = true;
    p.rigs.push(r);
  }
  /** Empty wreck and cloak pools for every template on show, so their shader programs (the charred wreck twins
   *  especially) can be compiled before the battle instead of on the first death mid-fight. True when any was added. */
  prewarm(): boolean {
    let added = false;
    for (const p of [...this.pools.values()]) {
      if (p.look !== 'normal') continue;
      // compileAsync traverses invisible objects, including material arrays.
      // A tank gun can perforate a light hull even without any giants
      // in play. Compile the four material variants before the first hit.
      if (!this.scarPrograms && p.tpl.unit.root.name === 'foundry' &&
          (p.tpl.unit.S >= 4 || p.tpl.design.mounts.some(id=>id==='cannon'||id==='cannon75'))) {
        const src = p.tpl.meshes.find(m => m.geometry.attributes.alloy);
        if (src) {
          const base = src.material as THREE.MeshStandardMaterial;
          const paints = [base, mechanismPaint, actuatorPaint, rollingMaterial(base) as THREE.MeshStandardMaterial];
          const warm = this.scarPrograms = new THREE.InstancedMesh(src.geometry, paints.map(scarredPaint), 0);
          warm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(0), 3);
          warm.visible = false;
          this.group.add(warm);
          added = true;
        }
      }
      for (const look of ['wreck', 'cloak', 'shimmer'] as const) {
        const li = LOOKS.indexOf(look);
        if (p.tpl.pool[li]) continue;
        const q = new Pool(p.tpl, look, this.group);
        q.minTier = this.shadowMin;
        p.tpl.pool[li] = q;
        this.pools.set(p.tpl.key + '|' + li, q);
        q.ensureBuilt();
        added = true;
      }
    }
    return added;
  }
  /** write all queued instances; call once per frame after every submit() */
  flush(camera?: THREE.Camera, sun?: SunShadow): void {
    const view = camera && _view.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (this.far || this.hasFarRanks) {
      this.hasFarRanks = false;
      // A single swarm can account for more vertices than every hero unit combined.
      // Build massed formations up front: otherwise the first frame uploads both
      // detail levels and draws millions of triangles. Spread smaller builds over
      // subsequent frames in descending order of impact.
      let next: Template | undefined, cost = 0;
      for (const t of this.templates.values()) if (t.lo === undefined) {
        let live = 0;
        for (const p of t.pool) if (p && (p.detailOverride ?? this.far)) live += p.rigs.length;
        const tris = t.unit.tris * live;
        if (tris >= 80000) buildLo(t);
        else if (tris > cost) { next = t; cost = tris; }
      }
      if (next) buildLo(next);
    }
    for (const p of this.pools.values()) { p.setFar(p.detailOverride ?? this.far); p.flush(view, sun); }
  }

  /** count of instanced meshes with live instances (for diagnostics) */
  get liveMeshes(): number { let n = 0; for (const p of this.pools.values()) if (p.shown) n += p.meshes.filter(Boolean).length; return n; }

  dispose(): void {
    if (this.scarPrograms) {
      this.group.remove(this.scarPrograms);
      this.scarPrograms.dispose();
      this.scarPrograms = undefined;
    }
    for (const p of this.pools.values()) p.dispose();
    this.pools.clear();
    for (const t of this.templates.values()) {
      t.miniature?.forEach((g,j)=>{ if (g !== t.lo?.[j]) g.dispose(); });
      t.formation?.forEach((g,j)=>{ if (g !== t.lo?.[j]) g.dispose(); });
      t.lo?.forEach((g,j)=>{ if (g !== t.meshes[j].geometry) g.dispose(); });
      if (this.ground) t.meshes.forEach((m,j) => {
        if (t.isBlob[j]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
      });
    }
  }
}

export { LOOKS };
void _tmpV;
