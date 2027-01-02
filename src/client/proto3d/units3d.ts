import { foundryEnabled } from '../foundry-mode.ts';
import { buildFoundryUnit } from './foundry/index.ts';
import { geoDetail } from './geo.ts';
import type { GunLinkage } from './gunLinkage.ts';
export { GunLinkage } from './gunLinkage.ts';
// Procedural 3D unit assembly from a Design: mobility stance -> chassis builder (chassis/registry.ts) -> running gear ->
// turrets at mountOffsets(). See chassis/registry.ts for the builder architecture and conventions.
// Unit-local frame: +X = forward, +Y = up, +Z = right (sim +y). 1 unit = 1 cell (5 m).
// Static sub-geometry is merged per material, so a typical vehicle is ~10-25 draw calls plus its turrets.

import * as THREE from 'three';
import { fitBattery } from './chassis/battery.ts';
import { giantMount } from './chassis/giant-mounts.ts';
import { CHASSIS_BY_ID, MODULE_BY_ID, MOBILITY_BY_ID } from '../../shared/parts.ts';
import { artBox, drawnSeats, trackedOffsets, PART_SHAPES, independentArms, mountOffsets, podSeat, unitWeaponScale } from '../../shared/mountgeo.ts';
import type { Design } from '../../shared/types.ts';
import { makeKit, rng } from './materials.ts';
import { AUTO_DRESS, autoDress } from './chassis/hs-kit.ts';
import { buildTurret, fitOrdnance, type Turret } from './weapons3d.ts';
import { CLASS_RANK, slotD, weaponD } from '../render/weaponsize.ts';
import { fixZFight } from './zfix.ts';
import { Bld } from './geo.ts';
import './chassis/index.ts';
import { wheelAxles } from './mobility/wheels.ts';
import { chassisBuilder, mobilityBuilder, registered, type ChassisOut, type MobilityCtx, type MountSpec } from './chassis/registry.ts';
import { buildJet, buildRotor, type Air } from './air3d.ts';
import { applySkin, pickSkin } from './skins.ts';
import { pickFinish } from './finish3d.ts';

export type Turbine = readonly [x: number, y: number, z: number, halfWidth: number, halfHeight: number];

export interface Unit3D {
  root: THREE.Group;
  /** Suspended mass. Running gear and contact shadow are siblings of this node. */
  body: THREE.Group;
  /** Aft-facing outlets in the airframe's local body coordinates. */
  turbines?: readonly Turbine[];
  design: Design;
  team: 0 | 1;
  turrets: Turret[];
  /** Driven links that follow the final weapon pose, including recoil. */
  linkage?: GunLinkage;
  L: number; W: number; S: number;
  flying: boolean;
  /** per-frame idle/locomotion animation (t = seconds, moving 0..1, dir = travel direction in the hull frame, rad) */
  animate(t: number, dt: number, moving: number, dir?: number, brace?: number, fanTime?: number): void;
  /** Per-instance foot contacts for articulated bipeds. Travel is in the new hull frame, in cells. */
  footsteps?: () => (fwd:number, lat:number, turn:number, moving:number, brace:number) => void;
  radius: number;
  /** static triangle count of this unit */
  tris: number;
}

const contactMaterials = new Map<string, THREE.MeshBasicMaterial>();
/** One shared quad per vehicle. The live batch also reuses it under each
 * moving foot. Tyre and tread contact stay baked into the body texture. */
export function contactShadow(L: number, W: number, wheels?: Parameters<typeof wheelAxles>[0], footprint?: {id:string,base:THREE.Group}): THREE.Mesh {
  const key = footprint?.id ?? (wheels ? [wheels.shape, wheels.S, L, W].join('/') : 'body');
  // Outriggers extend past the hull and need a transparent border around
  // each contact, even at the outer corner of the spider stance.
  const spider = key === 'arachne/spider' || key === 'broodmother/spider';
  const walker = spider || /^(titan|citadel|lance|monolith)\/titanlegs$/.test(key);
  const extent = spider ? 1.86 : walker ? 1.5 : 1.2;
  const density = 1.2 / extent;
  // An articulated shoe gets a live contact in the same instanced draw
  // as the belly. Stamping the rest pose here leaves black footprints in
  // empty ground as soon as the feet take a step. Thunderhead uses its
  // original fixed support geometry and projection.
  const steps = !!footprint && /\/(legs|titanlegs|jumpjets|spider)$/.test(key)
    && !!footprint.base.getObjectByName('shoe1');
  // The fixed Thunderhead feet and live Longarm shoes share a chassis
  // ID. Never reuse a stamped footprint as an articulated shoe patch.
  const projection = steps ? key + '/soles' : key;
  let mat = contactMaterials.get(projection);
  if (!mat) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const spot = (x: number, y: number, radius: number, core: number, edge: number) => {
      const gr = g.createRadialGradient(x, y, radius * .22, x, y, radius);
      gr.addColorStop(0, `rgba(0,0,0,${core})`);
      gr.addColorStop(.55, `rgba(0,0,0,${edge})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    };
    spot(64, 64, 64 * density, wheels ? .72 : steps ? .57 : .5, wheels ? .4 : .22);
    if (footprint && !steps) {
      // Project the bottom slice of the actual shoes, tyres or individual
      // bogies. Stamp each small patch once, independent of mesh density.
      const grid=new Set<number>(),v=new THREE.Vector3();
      footprint.base.updateMatrixWorld(true);
      footprint.base.traverse(o=>{
        if(!(o instanceof THREE.Mesh))return;
        const points=o.geometry.attributes.position;
        for(let i=0;i<points.count;i++){
          v.fromBufferAttribute(points,i).applyMatrix4(o.matrixWorld);
          if(v.y>.043*Math.min(L,W))continue;
          const x=Math.round(16+v.x*32/(extent*L)),y=Math.round(16+v.z*32/(extent*W));
          if(x>=0&&x<=32&&y>=0&&y<=32)grid.add(x+y*33);
        }
      });
      for(const index of grid) {
        const x=4*(index%33),y=4*Math.floor(index/33);
        // Moving feet leave the resting patch during recovery. Keep that
        // broad occlusion soft and let the live sun shadow define the toes.
        if(walker)spot(x,y,Math.min(10,x,y,128-x,128-y),.16,.064);
        else spot(x,y,10,.39,.17);
      }
      spot(64,64,59*density,.46,.27);
    }
    if (wheels) {
      for (const a of wheelAxles(wheels)) for (const z of a.zs) {
        spot(64 + a.x * 128 / (L * 1.2), 64 + z * 128 / (W * 1.2), 17, .9, .38);
      }
    }
    mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    contactMaterials.set(projection, mat);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat);
  if (steps) m.userData.shoeDensity = density;
  m.scale.set(L * extent, 1, W * extent);
  m.position.y = 0.012;
  m.renderOrder = 0;
  return m;
}

export function buildUnit(design: Design, team: 0 | 1): Unit3D {
  // The biped's wrist and jaw pivots drive battle targeting. Both
  // graphics modes need this skeleton, including when an arm is empty.
  const titan = design.chassis==='titan' && design.mobility==='titanlegs';
  if(foundryEnabled() || titan) return buildFoundryUnit(design,team,geoDetail()<.9,(l,w,base)=>contactShadow(l,w,undefined,base?{id:design.chassis+'/'+design.mobility,base}:undefined));
  const ch = CHASSIS_BY_ID.get(design.chassis)!;
  const mob = MOBILITY_BY_ID.get(design.mobility)!;
  const S = ch.size;
  // the drawn hull follows the chassis art box (ChassisDef.art, else the footprint): a hull carrying a weapon wider
  // than its footprint is drawn wide enough for it (weapons have a fixed size per class; the hull follows them)
  const [W, L] = artBox(ch);
  const rnd = rng([...design.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7));
  const root = new THREE.Group();
  const body = new THREE.Group(); // hull + turrets (bobs); running gear lives in root
  root.add(body);
  const flying = (ch.domain ?? 'ground') !== 'ground' || mob.kind === 'air';
  // a titan-class GROUND hull lifted into the air (grav lifters, jets) is still that titan, not an airframe: it keeps
  // its anatomy, its weapons keep their class size (DRAW_D) and turn on their own, and a torso hull keeps torso mode
  // (the hero's XL built round, pods on its yaw, utilities riding the torso). Only real aircraft (air-domain hulls and
  // smaller lifted hulls) use the hardpoint scale: fixed forward guns sized by the hull (`airScale`).
  const liftedTitan = flying && S >= 5 && (ch.domain ?? 'ground') === 'ground';
  const airScale = flying && !liftedTitan;
  const turrets: Turret[] = [];
  const updates: ((t: number, dt: number, mv: number, dir?: number) => void)[] = [];
  const offs = mountOffsets(design);
  const hb = new Bld();
  let air: Air | null = null;
  let out: ChassisOut | null = null;

  const mods = design.mounts.map((mid) => (mid ? MODULE_BY_ID.get(mid) ?? null : null));
  // surface skin (skins.ts) and bare-metal finish of the mechanics (finish3d.ts): hull + running gear share one finish,
  // each weapon may override it for its barrels / coils (all finishes are rows of the team's one shared material)
  const skin = pickSkin(design, ch, mob, mods);
  const fin = pickFinish(design, ch, mob, mods, skin);
  const kit = makeKit(team, fin.hull);
  // a utility in a smaller hardpoint than its class is drawn at the slot's size
  const slotCls = (mod: NonNullable<(typeof mods)[number]>, i: number) => { const sl = ch.mounts[i]; return sl && mod.kind !== 'weapon' && CLASS_RANK[mod.mount] > CLASS_RANK[sl] ? sl : undefined; };
  const seats = drawnSeats(design);
  const arms = !airScale && independentArms(ch.id);
  const tur = mods.map((mod, i) => {
    if (!mod) return null;
    // The arm assemblies use the same fitted radius in the sim, editor and
    // builder. The other ground rigs use their fixed class-sized housing.
    const cls = slotCls(mod, i);
    const fit = arms ? 2 * seats.r[i] / (weaponD(mod, cls) * unitWeaponScale(S)) : 1;
    // A ship's deck station has an azimuth bearing even though its scale
    // follows the airframe. Resupplied stores remain attached to pylons.
    const deckGun = (ch.id === 'dreadnought' || ch.id === 'carrier') && mod.kind === 'weapon' && !mod.resupply;
    const t = buildTurret(mod, S, makeKit(team, fin.turret[i] ?? fin.hull), airScale && !deckGun, cls,
      airScale || arms ? 0 : 2 * seats.r[i], fit);
    fitOrdnance(t, mod, L, W, ch.id);
    return t;
  });
  const hero = seats.hero;
  if (airScale) tur.forEach((tu) => { if (tu) { tu.yaw.scale.setScalar(1.1); tu.r *= 1.1; } });
  // The comparison rig must keep the same outboard firing stations as
  // Foundry. These guns sit on fixed outriggers, never on the turret.
  const tracked = trackedOffsets(design);
  const podOf = seats.pod.map((slot,i)=>tracked?.[i]?.y ? -1 : slot);
  const torsoHull = seats.torso;
  const pos = offs.map((o, i) => tracked?.[i] ?? seats.pos[i] ?? (o ? { x: o.x, y: o.y } : o));
  // utilities, armour and shields on a torso hull ride the torso too (they turn with it): the chassis places them
  // on the torso (torso() returns `up`), they never stand on the static lower body under the torso's sweep
  const riders = torsoHull && hero >= 0 && tur[hero] && !tur[hero]!.fixed
    ? mods.map((m, i) => (m && m.kind !== 'weapon' && tur[i] && offs[i] ? i : -1)).filter((i) => i >= 0) : [];
  const sockets = ch.mounts.map((cls, i) => Math.max(tur[i]?.r ?? 0,
    slotD(ch.mounts[seats.limbs?.[i] ?? i] ?? cls) * unitWeaponScale(S) * 0.39));
  const specs: MountSpec[] = [];
  tur.forEach((tu, i) => { if (tu && pos[i] && podOf[i] < 0 && !riders.includes(i)) specs.push({ i, x: pos[i]!.x, z: pos[i]!.y, r: arms ? sockets[i] : tu.r, cls: ch.mounts[i] ?? 'S', mod: mods[i]! }); });

  // flyers with a registered airframe (chassis/air.ts) take the registry path like ground units; the airframe returns
  // its lift points (AirOut.lift) and the air mobility (mobility/air.ts) renders rotors / fans / nozzles / grav pods
  const reg = registered().chassis;
  if (flying && !reg.includes(ch.id) && !reg.includes(ch.shape)) {
    if (ch.domain === 'jet' || mob.id === 'jet') air = buildJet(hb, kit, L, W, S);
    else air = buildRotor(hb, kit, body, ch.id, L, W, S);
    updates.push((t) => air!.update(t));
  } else {
    const mb = mobilityBuilder(mob.id);
    const stance = mb.stance({ mobId: mob.id, L, W, S, shape: ch.shape });
    // Keep the design indices in specs. Only the anatomy builder sees
    // physical limb numbers, including when a support module changed limbs.
    const physical = seats.limbs ? specs.map(m => ({ ...m, i: seats.limbs![m.i] })) : specs;
    out = chassisBuilder(ch)({ b: hb, kit, design, ch, mob, L, W, S, stance, mounts: physical, rnd, body, root, updates });
    if (physical !== specs && out.seat) {
      const seat = out.seat;
      out.seat = m => seat(physical[specs.indexOf(m)]);
    }
    // hard-surface functional kit in the hull's named slots (chassis/hs-kit.ts) for hulls not dressed by hand
    const dress = AUTO_DRESS[ch.shape];
    if (dress && !flying && !out.dressed) autoDress({ b: hb, kit, L, W, S, mounts: specs }, out.deckAt, dress);
    const mctx: MobilityCtx & { lift?: unknown } = { root, kit, mobId: mob.id, L, W, S, shape: ch.shape, stance, hips: out.hips, lift: (out as { lift?: unknown }).lift };
    const upd = out.ownGround ? undefined : mb.build(mctx);
    if (upd) updates.push((t, _dt, mv, dir) => upd(t, mv, dir));
  }

  // Blank off vacant hardpoints on real deck surfaces. Skip gaps between
  // limbs and thin antenna tips rather than hanging a disc in space.
  if (!flying && !torsoHull && !arms && hero < 0) offs.forEach(({ x, y: z }, i) => {
    if (tur[i]) return;
    const r = sockets[i];
    // A turret-swapped weapon can already occupy this nominally empty slot.
    if (specs.some(m => Math.hypot(m.x - x, m.z - z) < 1.3 * (r + m.r))) return;
    const y = hb.surfaceY(x, z);
    if (!Number.isFinite(y) || r < 0.08) return;
    const support = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) =>
      Math.abs(y - hb.surfaceY(x + dx * r * 0.55, z + dz * r * 0.55)) < r * 0.28);
    if (support.length < 3) return;
    hb.cyl(kit.trim, r, r * 0.94, r * 0.25, [x, y - r * 0.18, z], 'y', 10);
    hb.cylb(kit.armor2, r * 0.84, r * 0.1, r * 0.03, [x, y + r * 0.06, z], 'y', 10);
    for (const s of [-1, 1]) hb.box(kit.joint, r * 0.48, r * 0.075, r * 0.12, x, y + r * 0.17, z + s * r * 0.4, 0);
  });

  // ---- turrets -------------------------------------------------------------------------------------
  for (const m of specs) {
    const tu = tur[m.i]!;
    let y: number;
    if (air) {
      y = air.hpY(m.x, m.z);
      // pylon from the airframe to the weapon
      if (ch.domain === 'jet' || mob.id === 'jet') hb.box(kit.trim, 0.2 * tu.r + 0.1, Math.abs(y) + 0.05, 0.05, air!.hpX ? air!.hpX(m.x, m.z) : m.x, y / 2 + 0.02, m.z, 0.008);
    } else {
      const seat = out!.seat?.(m) ?? { y: Math.max(0, out!.deckAt(m.x, m.z)), socket: false };
      y = seat.y;
      if (!seat.socket) {
        // barbette: armoured base ring bridging any slope under the turret ring
        let lo = y;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2, d = out!.deckAt(m.x + Math.cos(a) * tu.r * 0.85, m.z + Math.sin(a) * tu.r * 0.85);
          if (d >= 0) lo = Math.min(lo, d);
        }
        const r = tu.r;
        hb.lathe(kit.hull, [[0, lo - 0.01], [r * 1.22, lo - 0.01], [r * 1.22, y - 0.012], [r * 1.05, y + 0.005], [0, y + 0.005]], [m.x, 0, m.z], 'y', 20);
        if (S >= 3) hb.cylb(kit.trim, r * 1.1, 0.02, 0.004, [m.x, y, m.z], 'y', 20);
      }
    }
    if (!flying && m.r > tu.r * 1.08) {
      // A stepped reducer locks a smaller part into the full-size socket.
      const r = m.r, h = 0.24 * r;
      hb.cyl(kit.mech, 1.06 * r, 0.93 * r, h, [m.x, y, m.z], 'y', 10);
      hb.cylb(kit.armor2, r * 0.96, h * 0.48, h * 0.1, [m.x, y + h * 0.7, m.z], 'y', 10);
      for (const s of [-1, 1]) hb.box(kit.steel, r * 0.54, h * 0.27, r * 0.12, m.x, y + 1.17 * h, m.z + s * r * 0.79, 0);
      y += 1.18 * h;
    }
    tu.yaw.position.set(air?.hpX ? air.hpX(m.x, m.z) : m.x, y, m.z);
    body.add(tu.yaw);
  }
  // pods onto the hero turret (its local frame is scaled by the hero's size factor kH: positions in its unscaled units)
  const pods = podOf.map((s, i) => (s >= 0 ? i : -1)).filter((i) => i >= 0);
  const battery = !flying && S <= 3 && !torsoHull && !PART_SHAPES.has(ch.shape) && hero >= 0;
  if (battery && (seats.twin || (!pods.length && mods[hero]?.projectile !== 'melee'))) {
    fitBattery(kit, mods[hero]!, tur[hero]!, seats.twin ? tur[pods[0]]! : undefined, seats.twin, ch.id);
  } else if (pods.length) {
    const H = tur[hero]!, kH = H.yaw.scale.x, r0 = H.r / kH, py = H.pitch.position.y;
    const bk = new Bld();
    for (const i of pods) {
      const tu = tur[i]!, slot = podOf[i];
      tu.yaw.scale.multiplyScalar(1 / kH); // keeps its own drawn size inside the hero's scaled frame
      const rl = tu.r / kH, ps = podSeat(slot, r0, rl), s = Math.sign(ps.y);
      const x = ps.x, z = ps.y, y = slot < 2 ? py * ps.h : py + r0 * 0.3;
      tu.yaw.position.set(x, y, z);
      H.yaw.add(tu.yaw);
      // bracket arm from the housing to the pod's base (side pods), or a pillar (top pod)
      if (s) bk.box(kit.trim, rl * 1.3, rl * 0.32, Math.abs(z) - r0 * 0.55, x, y - rl * 0.05, s * (r0 * 0.55 + (Math.abs(z) - r0 * 0.55) / 2), rl * 0.06);
      else bk.box(kit.trim, rl * 0.9, y - py * 0.5, rl * 0.9, x, (y + py * 0.5) / 2, 0, rl * 0.06);
    }
    bk.mount(H.yaw);
  }
  // mech torso: the chassis builds the upper body into the hero's yaw group (so torso + weapons twist together) and
  // says where the hero and the pods hang; the hero's own ring / yoke and the pod brackets go
  if (out?.torso && hero >= 0 && tur[hero] && !tur[hero]!.fixed && !airScale) {
    const H = tur[hero]!, kH = H.yaw.scale.x;
    for (const o of [...H.yaw.children]) if ((o as THREE.Mesh).isMesh) H.yaw.remove(o);
    const tb = new Bld(), T = new THREE.Group();
    T.scale.setScalar(1 / kH);
    T.userData.torso = true; // not part of the hero weapon itself (the garage socket / highlight skips it)
    const res = out.torso(tb, { heroR: H.r, podR: pods.map((i) => tur[i]!.r), utilR: riders.map((i) => tur[i]!.r) });
    tb.mount(T);
    H.yaw.add(T);
    if (res.at) H.yaw.position.set(...res.at);
    const p0 = res.hp[0] ?? [0, 0, 0];
    H.pitch.position.set(p0[0] / kH, p0[1] / kH, p0[2] / kH);
    pods.forEach((i, j) => {
      const p = res.hp[j + 1], tu = tur[i]!;
      if (design.chassis === 'lance' && i === 1 && hero === 0) tu.roofRing = true;
      if (p) tu.yaw.position.set(p[0] / kH, p[1] / kH, p[2] / kH);
    });
    // riding utilities: where the chassis put them on the torso, else spread across the back of the torso's top,
    // seated on the armour actually under them (the bounding box top is a mast / fin tip: modules floated over the back)
    if (riders.length) {
      const bb = new THREE.Box3();
      const tm: THREE.Mesh[] = [];
      T.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.computeBoundingBox(); bb.union(m.geometry.boundingBox!); m.updateMatrix(); m.matrixWorld.copy(m.matrix); tm.push(m); } });
      const ray = new THREE.Raycaster();
      // the median of five columns under the module: a thin mast / banner / antenna in one column doesn't lift it
      const surfaceY = (x: number, z: number, r: number): number | null => {
        const tops: number[] = [];
        for (const [dx, dz] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
          ray.set(new THREE.Vector3(x + dx * r, bb.max.y + 1, z + dz * r), new THREE.Vector3(0, -1, 0));
          const hit = ray.intersectObjects(tm, false)[0];
          if (hit) tops.push(hit.point.y);
        }
        return tops.length >= 3 ? tops.sort((a, b) => a - b)[Math.floor(tops.length / 2)] : null;
      };
      riders.forEach((i, j) => {
        const tu = tur[i]!;
        let p = res.up?.[j];
        if (!p) {
          const n = riders.length, sz = bb.max.z - bb.min.z;
          let x = bb.min.x + (bb.max.x - bb.min.x) * 0.22;
          const z = (bb.min.z + bb.max.z) / 2 + (n > 1 ? (j / (n - 1) - 0.5) * sz * 0.5 : 0);
          // no torso under that spot (an open ring, a gap between masses): step toward the middle until there is
          let y = surfaceY(x, z, tu.r);
          for (let k = 1; y === null && k <= 6; k++) { x = bb.min.x + (bb.max.x - bb.min.x) * (0.22 + 0.05 * k); y = surfaceY(x, z, tu.r); }
          p = [x, (y ?? bb.max.y) - tu.r * 0.1, z];
        }
        tu.yaw.scale.multiplyScalar(1 / kH);
        tu.yaw.position.set(p[0] / kH, p[1] / kH, p[2] / kH);
        H.yaw.add(tu.yaw);
      });
    }
  }
  if (S >= 4 && !airScale) {
    tur.forEach((tu, i) => {
      if (tu && mods[i] && offs[i]) giantMount(tu, kit, mods[i], mods[i].id === mods[hero]?.id);
    });
  }
  // turret list in design mount order (render3d maps mount i -> the i-th present turret)
  mods.forEach((_, i) => { if (tur[i] && offs[i]) turrets.push(tur[i]!); });
  for (const i of [...pods, ...riders]) if (tur[i]!.yaw.parent === tur[hero]?.yaw) tur[i]!.host = turrets.indexOf(tur[hero]!);
  hb.mount(body, kit.decal);
  // surface skin by role / domain / scale (skins.ts); turrets keep their own per-weapon skin
  // faces of different parts sharing a plane flicker (z-fighting): lift the smaller of each pair a hair off it
  fixZFight(root);
  applySkin(root, body, [...specs.map((m) => ({ obj: tur[m.i]!.yaw, mount: m.i })), ...[...pods, ...riders].map((i) => ({ obj: tur[i]!.yaw, mount: i }))], kit.uber, skin, design.id);
  if (!flying) root.add(contactShadow(L, W, mob.id === 'wheels' ? { mobId: mob.id, L, W, S, shape: ch.shape } : undefined));
  let tris = 0;
  root.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh && !(me.material as THREE.MeshBasicMaterial).isMeshBasicMaterial) tris += (me.geometry.index ? me.geometry.index.count : me.geometry.attributes.position.count) / 3; });

  return {
    root, body, design, team, turrets, L, W, S, flying, radius: Math.max(L, W) / 2, tris,
    animate(t, dt, moving, dir = 0) {
      for (const u of updates) u(t, dt, moving, dir);
      if (!flying) body.position.y = Math.sin(t * 38 + L) * 0.0035 * (0.6 + moving) * Math.min(S, 3);
    },
  };
}

