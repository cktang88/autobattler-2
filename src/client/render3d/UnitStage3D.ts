import { ServiceCycle } from './serviceCycle.ts';
import { ServiceHoist } from './serviceHoist.ts';
import { RepulsorWake } from './repulsorWake.ts';
import { foundryEnabled } from '../foundry-mode.ts';
// UnitStage3D: one unit on a service turntable, drawn exactly as the battlefield draws it, for the garage's
// designer stage (ui/garage.ts). Reuses the battle renderer's parts: the instanced unit layer (units-adapter: same
// template builder, team paint, wreck-free normal look, contact blobs), the stage lights / sky / fog,
// the post chain (AO, bloom, grade) with the unit contact outline + edge light (outline3d), the fixed-sun shadow map
// (shadow3d) and the camera constants (view3d: FOV, pitch curve, sun).
//
//  * Render on demand: frame() draws only when the camera eases / is dragged, the design or a highlight changed, the
//    unit animates (rotors) or async textures arrive; otherwise the last frame stays on the canvas. The sun never moves,
//    so the shadow map follows only physical rig motion.
//  * Sockets: every chassis mount gets a hull-local point (turret housing centre for a fitted mount, the deck under an
//    empty hardpoint, found by a ray down onto the hull) that is projected to CSS px after each render (geom()), with a
//    screen radius and an occlusion flag (ray from the camera hits the hull first), for the garage's HTML socket rings.
//  * Highlights: the hovered / targeted socket's turret meshes get an additive tint (empty sockets
//    retain a faint x-ray ring when the hull obscures the deck).
//  * One WebGL context, released by dispose().

import * as THREE from 'three';
import type { Design } from '../../shared/types.ts';
import { CHASSIS_BY_ID } from '../../shared/parts.ts';
import { approxTurretD, slotSeat } from '../../shared/mountgeo.ts';
import { Hangar } from './hangar.ts';
import { serviceDeck } from './serviceDeck.ts';
import { TEAM_PAL } from '../render/palette.ts';
import { UnitLayer, createRenderer, setSurfaceDetail, setupPost, setupStage, surfaceDetailReady, type Post, type Rig } from './units-adapter.ts';
import { UnitOutline } from './outline3d.ts';
import { excludeFromAO } from './occlusion.ts';
import { SunShadow } from './shadow3d.ts';
import { FOV, SUN } from './view3d.ts';
import { OrbitCam, fitK, project, radiusPx, serviceBearing, stagePitch, turntableK, type V3 } from './stage-math.ts';

/** a socket on screen: centre + ring radius (CSS px), hidden behind the hull from this angle */
export interface StageMount { x: number; y: number; r: number; occ: boolean }
/** Socket projections in viewport pixels for the designer. */
export interface StageGeom {
  px: number; cx: number; cy: number; mounts: StageMount[]; S: number; fw: number; fl: number; half: number;
}
export interface StageRing { r: number; min: number; color: string; label: string; mounts: number[]; melee: boolean }
export type HighlightTone = 'hover' | 'hot' | 'bad' | 'active';
const TONE: Record<HighlightTone, string> = { hover: '#35d6bf', hot: '#ffb21e', bad: '#ff4a3a', active: '#ffb21e' };

/** the unit faces up the screen at the default turn, as the side-0 player's units do */
const FACING = -Math.PI / 2;
/** auto-turn speed while the player has not touched the stage yet (rad/s) and its frame interval (ms) */
const SPIN = 0.16;
const ANIM_MS = 33;
/** unit templates kept before the layer is rebuilt (see setDesign) */
const MAX_TEMPLATES = 12;

interface MountPt {
  /** template-local point (cells, before body scale) */
  p: THREE.Vector3;
  /** ring radius, template-local */
  r: number;
  /** template mesh indices of this mount's turret (empty: no module fitted) */
  meshes: number[];
  /** template meshes that never count as occluders for this socket (its own turret) */
  own: Set<THREE.Object3D>;
}

export class UnitStage3D {
  private lift = new RepulsorWake();
  readonly canvas: HTMLCanvasElement;
  readonly cam = new OrbitCam();
  /** extra view extent (cells) the stage must fit, e.g. weapon ranges */
  minExtent = 1.55;
  private hangar = new Hangar(()=>{ this.dirty=true; });
  private deck = serviceDeck(this.hangar.maps,this.hangar.cranePose);
  /** pause the idle auto-turn (pointer over the stage, a part being dragged) */
  hold = false;
  /** set when the WebGL context is lost: the garage offers a retry */
  onLost: (() => void) | null = null;
  lost = false;
  private reduced = typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  private auto = !this.reduced;
  private forcedSpin=false;
  private moveTo?:{from:number; turn:number; time:number; tilt:number; angle:number};
  private tools:ServiceHoist[]=[];
  private fittingTime=0;
  private autoAt = 0;
  private slowMs = 33;
  private slowN = 0;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 2000);
  private post: Post;
  private outline = new UnitOutline();
  private sunShadow: SunShadow;
  private sun: THREE.DirectionalLight;
  private layer = new UnitLayer();
  private shadowsOn: boolean;
  private textures: boolean;
  private rig: Rig | null = null;
  private sig = '';
  private design: Design | null = null;
  private pts: MountPt[] = [];
  private occluders: THREE.Mesh[] = [];
  private pos = new THREE.Vector3();
  private bs = 1;
  private target: V3 = [0, 0, 0];
  private unitExt = 3;
  private unitR = 1;
  private profile: number[] = [];
  private fitPitch = -1;
  private orbitK = 0;
  private cssW = 0;
  private cssH = 0;
  private dirty = true;
  private shadowDirty = true;
  private lastNow = 0;
  private lastDraw = 0;
  private time = 0;
  private cycle = new ServiceCycle();
  /** keep redrawing now and then until this time (async surface / skin textures) */
  private refreshUntil = 0;
  private texReady = false;
  private occ: boolean[] = [];
  private occAt = -1e9;
  private occStale = true;
  private out: StageGeom | null = null;
  private hlKey = '';
  private hlMount: number | null = null;
  private hl = new THREE.Group();
  private hlMats = new Map<string, THREE.MeshBasicMaterial>();
  private ringGeo = new THREE.TorusGeometry(1, 0.07, 8, 48).rotateX(Math.PI / 2);
  private rings = new THREE.Group();
  private ringKey = '';
  private ringDefs: { c: V3; r: number; label: string; color: string }[] = [];
  private deco = new THREE.Group();
  private decoKey = '';
  private ray = new THREE.Raycaster();
  private v = new THREE.Vector3();
  private m4 = new THREE.Matrix4();
  private onLostEv: (e: Event) => void;

  constructor(canvas: HTMLCanvasElement, opts: { shadows?: boolean; textures?: boolean } = {}) {
    this.canvas = canvas;
    this.shadowsOn = opts.shadows !== false;
    this.textures = opts.textures !== false;
    this.renderer = createRenderer(canvas);
    const d = typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1;
    this.renderer.setPixelRatio(Math.min(1.5, d));
    const toSun: V3 = [-SUN[0], SUN[1], SUN[2]];
    const stage = setupStage(this.renderer, this.scene, { studio: true, hangar: true, fog: true, shadowRes: 2048, sun: toSun });
    this.sun = stage.sun;
    this.sun.color.set(0xffdbb2);
    this.sun.intensity = 3.48;
    this.scene.environmentIntensity = .38;
    // Warm low light from the bank of lamps in the right workshop.
    // The sky opening behind the vehicle supplies the cool backlight.
    stage.back.position.set(1,.224,.263);
    stage.back.color.set(0xffb472);
    stage.back.intensity=1.91;
    stage.hemi.color.set(0xb4cee6);
    // The broad sky opening rakes the back edges. The overhead key
    // remains the only shadow caster, locked to the room.
    const yard = new THREE.DirectionalLight(0xb3daff, 1.76);
    yard.position.set(-.21,.41,-1);
    this.scene.add(yard);
    this.outline.sun = this.sun;
    this.sunShadow = new SunShadow(this.sun, toSun, [0, 0, 0]);
    this.renderer.shadowMap.autoUpdate = false;
    this.post = setupPost(this.renderer, this.scene, this.camera, 512, 512, { ao: true, bloom: true, grade: true, shimmer: true });
    this.outline.install(this.post.composer.passes, (p, i) => this.post.composer.insertPass(p, i));
    if (this.post.bloom) this.post.bloom.strength = 0.34;
    excludeFromAO(this.post.gtao, this.lift.mesh, this.hangar.shade, this.hangar.scatter, this.hl, this.rings);
    this.scene.add(this.deck.mesh,this.hangar.root,this.lift.mesh);
    this.scene.background = new THREE.Color('#101923');
    this.scene.fog = new THREE.Fog('#576c82', 28, 158);
    this.layer.setShadowTier(this.shadowsOn ? 0 : Infinity);
    this.scene.add(this.deco, this.layer.group, this.rings, this.hl);
    this.onLostEv = (e: Event) => { e.preventDefault(); this.lost = true; this.onLost?.(); };
    canvas.addEventListener('webglcontextlost', this.onLostEv);
  }

  /* ------------------------------------------------------------------------------------------------ design */

  /** Show `d` (rebuilds only when the hull / drive / fitted parts change). */
  setDesign(d: Design): void {
    const sig = `${+foundryEnabled()}|${d.id}|${d.chassis}|${d.mobility}|${d.mounts.join(',')}`;
    if (sig === this.sig && this.rig) { this.design = d; return; }
    this.endService();
    this.sig = sig;
    this.cycle.reset();
    this.design = d;
    if (this.rig) this.layer.release(this.rig);
    // every edit is a new template (geometry for the whole hull): start a fresh layer now and then, so a long design
    // session does not pile up dozens of unit models on the GPU
    if (this.layer.stats.templates >= MAX_TEMPLATES) this.newLayer();
    const rig = this.layer.acquire(d, 0);
    this.rig = rig;
    this.bs = rig.root.scale.x;
    // Park aircraft at working height. The airborne combat offset would
    // leave the entire crew out of frame when inspecting a small drone.
    const box = new THREE.Box3().setFromObject(rig.tpl.unit.root);
    // A light recon rotorcraft can be serviced from the deck. Keep
    // working room for the belly magazines under the larger airframes.
    const clearance=d.chassis==='drone'?.132:.24;
    this.pos.set(0, rig.flying ? clearance - rig.hull[2] : 0, 0);
    rig.root.position.copy(this.pos);
    rig.root.rotation.set(0, this.cam.tableYaw() - FACING, 0);
    rig.carryWeapons();
    rig.update(0);
    this.buildMounts(d, rig);
    // framing: the hull's horizontal reach and height at battle scale
    const R = Math.max(Math.abs(box.min.x), box.max.x, Math.abs(box.min.z), box.max.z) * this.bs;
    const H = Math.max(0.3, box.max.y) * this.bs;
    this.unitR = Math.max(R, H * 0.6, 0.3);
    const ch = CHASSIS_BY_ID.get(d.chassis)!;
    const [width, length] = ch.footprint ?? [ch.size, ch.size];
    this.deck.radius.value = Math.max(.68, Math.hypot(width, length) * .55);
    // Include the ground crew in the first fit even for narrow aircraft.
    this.unitExt = Math.max((rig.flying ? 1.92 : 2.2) * R, 1.53 * H, 1.2, rig.flying ? 1.84 * this.deck.radius.value : 0);
    this.hangar.fit(this.deck.radius.value, rig.flying ? this.pos.y + (rig.hull[2] + rig.hull[3]) * .47 : 0, H+this.pos.y,rig);
    this.target = [0, rig.flying ? (this.pos.y + H) * .55 : H * .43, 0];
    this.profile.length = 0;
    this.fitPitch = -1;
    if (foundryEnabled() && d.chassis !== 'longarm') {
      // A taller walker needs headroom under the controls. Keep the
      // sight line lower on tanks so the foreground tracks stay in view.
      if (!rig.flying) this.target[1] = H * THREE.MathUtils.clamp(.32 + .12 * H / R, .43, .5);
      this.measureFrame(rig);
    }
    // Contact shade follows the scale of the machinery. A fixed world
    // radius missed the space under large gun cradles on the titan bench.
    if (this.post.gtao) {
      this.post.gtao.blendIntensity = 0.94;
      this.post.gtao.updateGtaoMaterial({ radius: Math.min(1.15, Math.max(0.22, H * 0.18)), scale: 1.32 });
    }
    this.fitShadow(R, H);
    this.decoKey = '';
    // highlights and rings belong to the old hull: drop them (the garage re-applies its current ones)
    this.setHighlight(null);
    const rings = this.ringKey;
    this.ringKey = rings ? 'stale' : '';
    this.occStale = true;
    this.dirty = this.shadowDirty = true;
    this.refreshUntil = performance.now() + 2500;
  }

  /** Rotate the bounds of the installed components, excluding shadows and
   * transparent effects. Eight points per mesh on refit, no vertex scans
   * or repeated scene traversal as the table turns. */
  private measureFrame(rig: Rig): void {
    rig.tpl.meshes.forEach((mesh, i) => {
      if (rig.tpl.isBlob[i] || (mesh.material as THREE.Material).transparent) return;
      const g = mesh.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const box = g.boundingBox!;
      if (box.isEmpty()) return;
      rig.meshMatrix(i, this.m4);
      for (let j = 0; j < 8; j++) {
        const p = this.v.set(j & 1 ? box.min.x : box.max.x, j & 2 ? box.min.y : box.max.y,
          j & 4 ? box.min.z : box.max.z).applyMatrix4(this.m4);
        this.profile.push(Math.hypot(p.x,p.z), p.y);
      }
    });
  }

  private newLayer(): void {
    const old = this.layer;
    const geos = new Set<THREE.BufferGeometry>();
    old.group.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) geos.add(m.geometry); });
    this.scene.remove(old.group);
    old.dispose();
    for (const g of geos) g.dispose();
    this.layer = new UnitLayer();
    this.layer.setShadowTier(this.shadowsOn ? 0 : Infinity);
    this.scene.add(this.layer.group);
    this.rig = null;
  }

  private buildMounts(d: Design, rig: Rig): void {
    const tpl = rig.tpl, u = tpl.unit;
    const ch = CHASSIS_BY_ID.get(d.chassis)!;
    u.root.updateMatrixWorld(true);
    this.occluders = tpl.meshes.filter((m, j) => {
      const mat = m.material as THREE.Material;
      return !tpl.isBlob[j] && !mat.transparent && !(mat.alphaTest > 0);
    });
    const top = new THREE.Box3().setFromObject(u.root).max.y + 2;
    this.pts = ch.mounts.map((cls, i) => {
      const ti = tpl.mountTurret[i] ?? -1;
      const tu = ti >= 0 ? u.turrets[ti] : undefined;
      // Foundry utilities are built into the hull. Mark their deck position
      // instead of stacking every marker at the common bearing.
      if (tu && (u.root.name !== 'foundry' || tu.muzzles.length)) {
        // this weapon's own parts only: not the pods riding it (their own sockets) nor a mech torso built into its yaw
        const others = new Set<THREE.Object3D>(u.turrets.filter((t) => t !== tu).map((t) => t.yaw));
        const b = new THREE.Box3();
        const own = new Set<THREE.Object3D>();
        const meshes: number[] = [];
        const walk = (o: THREE.Object3D): void => {
          if (others.has(o) || o.userData.torso) return;
          own.add(o);
          const j = tpl.meshes.indexOf(o as THREE.Mesh);
          if (j >= 0) { b.expandByObject(o, false); if (!tpl.isBlob[j]) meshes.push(j); }
          for (const c of o.children) walk(c);
        };
        walk(tu.yaw);
        const p = b.isEmpty() ? new THREE.Vector3().setFromMatrixPosition(tu.yaw.matrixWorld) : b.getCenter(new THREE.Vector3());
        // the ring sits on the housing (the barrel's length does not count): over the yaw pivot, or over the weapon's
        // trunnion when the weapon hangs off a torso away from the pivot
        const torso = tu.yaw.children.some((c) => c.userData.torso);
        const p2 = new THREE.Vector3().setFromMatrixPosition((torso || u.root.name === 'foundry' ? tu.pitch : tu.yaw).matrixWorld);
        p.x = p2.x; p.z = p2.z;
        return { p, r: Math.max(0.12, u.root.name === 'foundry' && tu.pitch.position.z ? tu.r * 0.42 : tu.r), meshes, own };
      }
      // where a gun put in this slot would be drawn (a torso hull hangs it on the torso, a small hull on its main turret)
      const o = slotSeat(d, i) ?? { x: 0, y: 0 };
      // the deck under the hardpoint: first hull surface straight down
      this.ray.set(this.v.set(o.x, top, o.y), new THREE.Vector3(0, -1, 0));
      this.ray.far = top + 5;
      const hit = this.ray.intersectObjects(this.occluders, false)[0];
      const y = hit ? hit.point.y + 0.03 : top * 0.4;
      return { p: new THREE.Vector3(o.x, y, o.y), r: Math.max(0.12, approxTurretD(cls, rig.S) * 0.5), meshes: [], own: new Set() };
    });
    this.occ = this.pts.map(() => false);
  }

  private fitShadow(R: number, H: number): void {
    const e = R + 2.5, pts: number[] = [];
    for (const [x, z] of [[-e, -e], [e, -e], [e, e], [-e, e]]) for (const y of [0, H + this.pos.y]) pts.push(x, y, z);
    this.sunShadow.fit(pts);
  }

  /* ---------------------------------------------------------------------------------------------- overlays */

  /** Light up one socket's turret (or deck ring when empty); null clears. */
  setHighlight(mount: number | null, tone: HighlightTone = 'hover'): void {
    const key = mount === null ? '' : `${this.sig}|${mount}|${tone}`;
    if (key === this.hlKey) return;
    this.hlKey = key;
    this.hlMount = mount;
    for (const c of [...this.hl.children]) { this.hl.remove(c); }
    this.dirty = true;
    const rig = this.rig, pt = mount === null ? undefined : this.pts[mount];
    if (!rig || !pt) return;
    const col = TONE[tone];
    // The HTML tag marks the selected gun. X-ray blending every plate
    // of a dense assembly would turn the entire receiver solid yellow.
    if (tone === 'active' && pt.meshes.length) return;
    if (pt.meshes.length) {
      for (const j of pt.meshes) {
        const src = rig.tpl.meshes[j];
        const m = new THREE.Mesh(src.geometry, this.hlMat(col, false));
        m.matrixAutoUpdate = false;
        m.matrixWorldAutoUpdate = false;
        m.frustumCulled = false;
        m.renderOrder = 5;
        m.userData.j = j;
        this.hl.add(m);
      }
    } else {
      for (const xray of [false, true]) {
        const ring = new THREE.Mesh(this.ringGeo, this.hlMat(col, xray));
        ring.userData.ring = true;
        ring.renderOrder = xray ? 6 : 5;
        this.hl.add(ring);
      }
    }
  }

  private hlMat(col: string, xray: boolean): THREE.MeshBasicMaterial {
    const k = col + (xray ? 'x' : '');
    let m = this.hlMats.get(k);
    if (!m) {
      m = new THREE.MeshBasicMaterial({
        color: col, transparent: true, opacity: xray ? .12 : .22, blending: THREE.AdditiveBlending, depthWrite: false,
        depthTest: !xray, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      });
      this.hlMats.set(k, m);
    }
    return m;
  }

  /** Weapon reach rings on the ground (null = off): measured from each weapon's mount, as on the battlefield. */
  setRings(rings: StageRing[] | null): void {
    const key = rings ? `${this.sig}|` + rings.map((o) => `${o.r},${o.min},${o.color},${o.label},${o.mounts.join(':')},${o.melee}`).join(';') : '';
    if (key === this.ringKey) return;
    if (this.cam.ranges !== !!key) {
      this.shadowDirty = true;
      this.cam.ranges = !!key;
      // The range chart uses map axes and a true orbit. Update the pin
      // transform before reading a single ground point for a new ring.
      if(this.rig){
        this.rig.root.rotation.y=this.cam.tableYaw()-FACING;
        this.rig.root.updateMatrix();
        this.rig.dirty=true;
      }
      this.cam.tilt = this.cam.ttilt = 0;
    }
    this.ringKey = key;
    this.dirty = true;
    for (const c of [...this.rings.children]) {
      this.rings.remove(c);
      // each child is a Group of ring meshes: free their geometry and material, not just the (absent) group geometry
      c.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); (m.material as THREE.Material).dispose(); });
    }
    this.ringDefs = [];
    if (!rings || !this.rig) return;
    const flat = (inner: number, outer: number, color: string, opacity: number) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(Math.max(0, inner), outer, 128, 1).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.renderOrder = 2;
      return m;
    };
    rings.forEach((o) => {
      const ps = o.melee ? [] : o.mounts.map((i) => this.mountGround(i)).filter((p): p is V3 => !!p);
      const c: V3 = ps.length ? [ps.reduce((a, p) => a + p[0], 0) / ps.length, 0, ps.reduce((a, p) => a + p[2], 0) / ps.length] : [this.pos.x, 0, this.pos.z];
      const w = Math.max(0.035, o.r * 0.006);
      const g = new THREE.Group();
      g.position.set(c[0], 0.045, c[2]);
      g.add(flat(o.min, o.r, o.color, 0.1), flat(o.r - w, o.r + w, o.color, 0.9));
      if (o.min) g.add(flat(o.min - w * 0.6, o.min + w * 0.6, o.color, 0.6));
      this.rings.add(g);
      this.ringDefs.push({ c, r: o.r, label: o.label, color: o.color });
    });
  }

  /** ring label anchors (CSS px), staggered along the far side of each ring as seen now */
  ringLabels(): { x: number; y: number; label: string; color: string }[] {
    if (!this.ringDefs.length) return [];
    this.placeCamera();
    const vp = this.m4.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse).elements;
    const up = Math.atan2(-Math.cos(this.cam.yaw), Math.sin(this.cam.yaw)); // ground direction of screen-up
    return this.ringDefs.map((o, i) => {
      const a = up + (i % 2 ? 0.42 : -0.42) * Math.ceil(i / 2);
      const s = project(vp, [o.c[0] + Math.cos(a) * o.r, 0.05, o.c[2] + Math.sin(a) * o.r], this.cssW, this.cssH);
      return { x: s.x, y: s.y, label: o.label, color: o.color };
    });
  }

  /** battle-scale ground point under mount i */
  private mountGround(i: number): V3 | null {
    const pt = this.pts[i], rig = this.rig;
    if (!pt || !rig) return null;
    this.v.copy(pt.p).applyMatrix4(rig.root.matrix);
    return [this.v.x, 0, this.v.z];
  }

  /** footprint outline and a faint cell grid around it (the deploy grid's look), rebuilt per hull */
  private buildDeco(): void {
    const d = this.design, rig = this.rig;
    if (!d || !rig) return;
    const key = `${d.chassis}|${Math.ceil(this.unitExt)}`;
    if (key === this.decoKey) return;
    this.decoKey = key;
    for (const c of [...this.deco.children]) { this.deco.remove(c); const l = c as THREE.Line; l.geometry.dispose(); (l.material as THREE.Material).dispose(); }
    const ch = CHASSIS_BY_ID.get(d.chassis)!;
    const fw = ch.footprint?.[0] ?? ch.size, fl = ch.footprint?.[1] ?? ch.size;
    // nose up-screen (-z): the footprint's width runs along x
    const x0 = -fw / 2, z0 = -fl / 2, n = Math.ceil(this.unitExt / 2) + 3;
    const pts: number[] = [];
    for (let i = -n; i <= fw + n; i++) pts.push(x0 + i, 0.03, z0 - n, x0 + i, 0.03, z0 + fl + n);
    for (let j = -n; j <= fl + n; j++) pts.push(x0 - n, 0.03, z0 + j, x0 + fw + n, 0.03, z0 + j);
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const grid = new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: TEAM_PAL[0].accent, transparent: true, opacity: 0.045, depthWrite: false }));
    const fg = new THREE.BufferGeometry().setFromPoints([[0, 0], [fw, 0], [fw, fl], [0, fl]].map(([a, b]) => new THREE.Vector3(x0 + a, 0.04, z0 + b)));
    const foot = new THREE.LineLoop(fg, new THREE.LineDashedMaterial({ color: '#ffb000', dashSize: 0.22, gapSize: 0.14, transparent: true, opacity: 0.46, depthWrite: false }));
    foot.computeLineDistances();
    // FRONT: a chevron arrow on the ground just ahead of the footprint, pointing the way the hull faces (-z)
    const s = Math.max(0.095, Math.min(0.4, Math.min(fw, fl) * 0.1)), az = z0 - 0.12 - s;
    const arrow = new THREE.Shape([
      [0, -s], [s * 0.9, 0], [s * 0.42, 0], [s * 0.42, s * 0.75], [-s * 0.42, s * 0.75], [-s * 0.42, 0], [-s * 0.9, 0],
    ].map(([x, y]) => new THREE.Vector2(x, y)));
    const ag = new THREE.ShapeGeometry(arrow);
    ag.rotateX(Math.PI / 2); // shape y -> world z (tip at -z)
    const am = new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ color: '#ffb000', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
    am.position.set(0, 0.045, az);
    am.renderOrder = 2;
    this.deco.add(grid, foot, am);
  }

  /* ------------------------------------------------------------------------------------------------ input */

  get rotating() { return this.auto; }
  get manualSpin() { return this.forcedSpin; }
  get installing() { return !!this.tools.length; }

  toggleTurntable() {
    this.forcedSpin=this.auto=!this.auto;
    this.autoAt=performance.now()-1500;
    this.slowN=0;
    this.moveTo=undefined;
    this.dirty=true;
  }

  present(slots:number[],fit=false) {
    const rig=this.rig;
    if (!rig || !slots.length || this.reduced || this.cam.ranges) return;
    const points=slots.map(i=>this.pts[i]).filter(Boolean);
    if (points.length!==slots.length) return;
    if (fit) {
      this.endService();
      this.fittingTime=0;
      this.tools=points.map((pt,i)=>new ServiceHoist(this.scene,rig,slots[i],pt.p,pt.r*.86,i*.095));
      this.shadowDirty=this.dirty=true;
    }
    // A manual close-up is composed by the player. Preserve it right
    // through the refit. At normal framing show the service side.
    if(this.cam.tzoom>1.45 || Math.abs(this.cam.tpx)+Math.abs(this.cam.tpz)>.02)return;
    const across=points.reduce((sum,pt)=>sum+pt.p.z,0)*this.bs/points.length;
    const turn=serviceBearing(this.cam.yaw,across,rig.W);
    const angle=rig.flying && (this.tools.some(t=>t.underwing) || slots.some(i=>rig.turrets[i]?.muzzles.length))
      ? -.15 : .074;
    this.moveTo={from:this.cam.yaw,turn,time:0,tilt:this.cam.tilt,angle};
    this.autoAt=performance.now();
  }

  private endService() {
    for (const tool of this.tools)tool.dispose();
    this.tools.length=0;
    this.moveTo=undefined;
  }

  /** Slow-motion dry cycle for inspecting the fitted mechanism from any
   *  angle. A selected weapon fires alone, otherwise cycle the battery. */
  cycleWeapons(selected: number | null): void {
    this.endService();
    if (!this.rig) return;
    this.cycle.start(this.rig, selected);
    if (this.cycle.active) this.touched();
  }

  /** the player took the camera: the idle auto-turn stops for good */
  touched(): void { this.moveTo=undefined; this.forcedSpin=this.auto=false; }
  orbit(dx: number, dy: number): void { this.touched(); this.cam.orbit(dx, dy); this.dirty = true; }
  pan(dx: number, dy: number): void { this.touched(); this.cam.panBy(dx, dy); this.dirty = true; }
  zoomBy(f: number): void { this.touched(); this.cam.zoomBy(f); }
  reset(): void { this.touched(); this.cam.reset(); }

  /* ----------------------------------------------------------------------------------------------- render */

  private checkSize(): boolean {
    const cw = this.canvas.clientWidth, ch = this.canvas.clientHeight;
    if (cw < 2 || ch < 2) return false;
    if (cw !== this.cssW || ch !== this.cssH) {
      this.cssW = cw; this.cssH = ch;
      this.fitPitch = -1;
      this.renderer.setSize(cw, ch, false);
      this.post.setSize(cw, ch);
      this.dirty = true;
      this.occStale = true;
    }
    return true;
  }

  private placeCamera(): void {
    const c = this.camera, pose = this.cam.displayPose(this.cssH, this.target);
    c.aspect = this.cssW / Math.max(1, this.cssH);
    c.near = Math.max(0.3, pose.D * 0.05);
    c.far = pose.D * 4 + 300;
    c.position.set(...pose.pos);
    c.up.set(...pose.up);
    c.lookAt(...pose.focus);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }

  /** Advance the camera and draw if anything changed. Returns true when a new frame was drawn (sockets moved). */
  frame(now: number): boolean {
    if (this.lost || !this.rig || !this.checkSize()) { this.lastNow = now; return false; }
    const dt = this.lastNow ? Math.min(0.1, (now - this.lastNow) / 1000) : 0.016;
    this.lastNow = now;
    this.time += dt;
    // fit: physical scale (small units stay small next to the grid), eased when the hull or ranges change
    this.cam.tfitK = fitK(this.cssW, this.cssH, Math.max(this.minExtent, this.unitExt));
    if (this.profile.length && !this.cam.ranges) {
      // Size against the fitted view. Zoom remains under player control,
      // while tilting overhead makes space for the full footprint.
      const pitch = stagePitch(1) + Math.max(0, this.cam.tilt);
      if (pitch !== this.fitPitch) {
        this.fitPitch = pitch;
        this.orbitK = turntableK(this.profile, this.target[1], this.cssW, this.cssH, pitch);
      }
      // Preserve enough of the deck to give the crew and hoists context.
      this.cam.tfitK = Math.min(this.orbitK, fitK(this.cssW, this.cssH, Math.max(this.minExtent, .72 * this.unitExt)));
    }
    if (!this.out) this.cam.fitK = this.cam.tfitK;
    this.cam.panMax = Math.max(1.5, Math.max(this.minExtent, this.unitExt) / 2);
    let moving = this.cam.update(dt);
    if (this.moveTo && !this.cam.ranges) {
      const move=this.moveTo;
      move.time=Math.min(1,move.time+dt/(.48+.21*Math.abs(move.turn)));
      const s=THREE.MathUtils.smootherstep(move.time,0,1);
      this.cam.yaw=this.cam.tyaw=move.from+move.turn*s;
      this.cam.tilt=this.cam.ttilt=move.tilt*(1-s)+move.angle*s;
      moving=true;
      if(move.time===1)this.moveTo=undefined;
    } else if (this.auto && !this.hold && !this.installing) {
      if (!this.autoAt) this.autoAt = now;
      // start turning after a short look at the default view
      if (now - this.autoAt > 1500) { this.cam.yaw = this.cam.tyaw = this.cam.yaw + SPIN * dt; moving = true; }
    }
    if(this.installing) {
      this.fittingTime+=dt;
      let finished=true;
      for (const tool of this.tools) if(!tool.advance(this.rig,this.fittingTime))finished=false;
      if(finished)this.endService();
      this.occStale=true;
      this.shadowDirty=this.dirty=true;
    }
    if (this.cycle.active) this.shadowDirty = this.dirty = true;
    const animates = this.rig.tpl.hasActuators || this.rig.tpl.animates && (
      this.rig.flying || this.rig.tpl.design.mobility === 'hover' ||
      ['aegis','jackal','juggernaut'].includes(this.rig.tpl.design.chassis));
    const due = now - this.lastDraw >= ANIM_MS;
    if (!this.texReady && surfaceDetailReady()) { this.texReady = true; this.dirty = true; }
    const refresh = now < this.refreshUntil && now - this.lastDraw > 350;
    const idleMove = moving && !this.moveTo && this.auto && !this.hold && this.cam.zoom === this.cam.tzoom;
    if (!(this.dirty || (moving && (!idleMove || due)) || (animates && due) || refresh)) {
      // settled: one occlusion pass at rest (cheap enough once; throttled while moving)
      if (this.occStale) { this.occStale = false; this.updateOcclusion(); this.computeGeom(); return true; }
      return false;
    }
    // a machine that can't keep the idle turn smooth (software GL, weak GPU) stops it: the stage then only draws on input
    if (idleMove && this.lastDraw) {
      this.slowMs += (now - this.lastDraw - this.slowMs) * 0.2;
      if (!this.forcedSpin && this.slowMs > 70 && ++this.slowN > 8) this.auto = false;
    }
    this.draw(dt, animates);
    if (moving) this.occStale = true;
    if (this.occStale && now - this.occAt > 140) { this.occAt = now; this.updateOcclusion(); this.occStale = moving; }
    this.computeGeom();
    this.lastDraw = now;
    this.dirty = false;
    return true;
  }

  private draw(dt: number, animates: boolean): void {
    const rig = this.rig!;
    setSurfaceDetail(this.textures);
    this.buildDeco();
    this.placeCamera();
    // Rotate only the load on the bearing. The room, concrete, key light
    // and inspection camera keep a common fixed world frame.
    const yaw=this.cam.tableYaw();
    this.hangar.update(!!this.ringKey,yaw-FACING,this.camera.position.y);
    if(rig.root.rotation.y!==yaw-FACING){
      rig.root.rotation.y=yaw-FACING;
      rig.dirty=this.shadowDirty=true;
    }
    this.deck.yaw.value = yaw;
    this.deck.range.value = this.ringKey ? 1 : 0;
    this.deco.visible = !!this.ringKey;
    const D = this.cam.distance(this.cssH);
    const fog = this.scene.fog as THREE.Fog | null;
    if (fog) {
      fog.near = D + this.deck.radius.value * .55;
      fog.far = D + this.deck.radius.value * (this.ringKey ? 35 : 6);
    }
    if (animates) {
      rig.locomote(0, false, this.time, dt);
      // Sub-panel movements run in the paint shader and never change
      // the depth-only silhouette of the parked chassis.
      if (rig.flying || rig.tpl.design.mobility==='hover') this.shadowDirty = true;
    }
    rig.update(this.cycle.advance(rig,dt));
    for(const tool of this.tools)tool.place(rig,this.fittingTime);
    this.lift.begin(this.time,this.cam.k,this.post.shimmer);
    if (rig.tpl.design.mobility==='hover') this.lift.submit(rig,0);
    this.layer.submit(rig, 'normal');
    this.layer.flush();
    for (const o of this.hl.children) {
      const m = o as THREE.Mesh;
      if (m.userData.ring) {
        const pt = this.hlMount === null ? undefined : this.pts[this.hlMount];
        if (pt) {
          this.v.copy(pt.p).applyMatrix4(rig.root.matrix);
          m.position.copy(this.v);
          m.scale.setScalar(pt.r * this.bs * 1.05);
        }
      } else {
        rig.meshMatrix(m.userData.j as number, m.matrix);
        m.matrixWorld.copy(m.matrix);
      }
    }
    const shadow = this.shadowsOn;
    this.sun.castShadow = shadow;
    this.renderer.shadowMap.enabled = shadow;
    this.renderer.shadowMap.needsUpdate = shadow && this.shadowDirty;
    this.shadowDirty = false;
    this.outline.renderMask(this.renderer, this.scene, this.camera);
    this.post.render();
  }

  /** ray from the camera to each socket: does the hull (not the socket's own turret) get in the way? */
  private updateOcclusion(): void {
    const rig = this.rig;
    if (!rig || !this.cssW) return;
    this.placeCamera();
    const inv = this.m4.copy(rig.root.matrix).invert();
    const eye = new THREE.Vector3().copy(this.camera.position).applyMatrix4(inv);
    const dir = new THREE.Vector3();
    this.pts.forEach((pt, i) => {
      dir.copy(pt.p).sub(eye);
      const dist = dir.length();
      dir.divideScalar(dist || 1);
      this.ray.set(eye, dir);
      this.ray.far = Math.max(0, dist - Math.max(0.08, pt.r * 0.5));
      const hits = this.ray.intersectObjects(this.occluders, false);
      this.occ[i] = hits.some((h) => !pt.own.has(h.object));
    });
  }

  private computeGeom(): void {
    const rig = this.rig, d = this.design;
    if (!rig || !d) { this.out = null; return; }
    this.placeCamera();
    const vp = this.m4.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse).elements;
    const W = this.cssW, H = this.cssH;
    const mounts = this.pts.map((pt, i) => {
      this.v.copy(pt.p).applyMatrix4(rig.root.matrix);
      const s = project(vp, [this.v.x, this.v.y, this.v.z], W, H);
      return { x: s.x, y: s.y, r: radiusPx(pt.r * this.bs, s.w, H), occ: !!this.occ[i] };
    });
    const c = project(vp, [this.target[0], this.target[1], this.target[2]], W, H);
    const ch = CHASSIS_BY_ID.get(d.chassis)!;
    this.out = {
      px: this.cam.k, cx: c.x, cy: c.y, mounts, S: rig.S, fw: ch.footprint?.[0] ?? ch.size, fl: ch.footprint?.[1] ?? ch.size,
      half: radiusPx(this.unitR, c.w, H),
    };
  }

  /** socket geometry of the last drawn frame (after setDesign: computed now, without drawing) */
  geom(): StageGeom | null {
    if (!this.rig || !this.checkSize()) return null;
    if (!this.out || this.dirty) this.computeGeom();
    return this.out;
  }

  /** current zoom relative to the fit view (for the zoom readout) */
  get zoom(): number { return this.cam.tzoom; }

  dispose(): void {
    this.endService();
    this.canvas.removeEventListener('webglcontextlost', this.onLostEv);
    this.outline.dispose();
    // free this renderer's GPU copies of everything it drew (shared caches keep their CPU data; see FieldView3D.destroy)
    const done = new Set<object>();
    const free = (o: { dispose(): void } | null | undefined) => { if (o && !done.has(o)) { done.add(o); o.dispose(); } };
    try {
      for (const c of [...this.hl.children]) this.hl.remove(c);
      this.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (o instanceof THREE.InstancedMesh) free(o);
        if (m.geometry) free(m.geometry);
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const mat of mats) {
          for (const v of Object.values(mat)) if ((v as THREE.Texture)?.isTexture) free(v as THREE.Texture);
          const ru = (this.renderer.properties.get(mat) as { uniforms?: Record<string, THREE.IUniform> }).uniforms;
          for (const un of [(mat as THREE.ShaderMaterial).uniforms, ru]) {
            if (un) for (const u of Object.values(un)) if ((u?.value as THREE.Texture)?.isTexture) free(u.value as THREE.Texture);
          }
          free(mat);
        }
      });
      if (this.scene.environment) free(this.scene.environment);
      for (const m of this.hlMats.values()) free(m);
      free(this.ringGeo);
    } catch { /* best effort */ }
    this.layer.dispose();
    this.lift.dispose();
    this.post.shimmer?.dispose();
    this.post.composer.dispose();
    this.renderer.dispose();
    try { this.renderer.forceContextLoss(); } catch { /* */ }
    this.rig = null;
  }
}
