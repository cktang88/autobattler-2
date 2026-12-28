// Procedural 3D unit assembly from a Design: mobility stance -> chassis builder (chassis/registry.ts) -> running gear ->
// turrets at mountOffsets(). See chassis/registry.ts for the builder architecture and conventions.
// Unit-local frame: +X = forward, +Y = up, +Z = right (sim +y). 1 unit = 1 cell (5 m).
// Static sub-geometry is merged per material, so a typical vehicle is ~10-25 draw calls plus its turrets.

import * as THREE from 'three';
import { CHASSIS_BY_ID, MODULE_BY_ID, MOBILITY_BY_ID } from '../../shared/parts.ts';
import { mountOffsets, weaponOrder } from '../../shared/mountgeo.ts';
import type { Design } from '../../shared/types.ts';
import { makeKit, rng } from './materials.ts';
import { AUTO_DRESS, autoDress } from './chassis/hs-kit.ts';
import { buildTurret, unitScale, type Turret } from './weapons3d.ts';
import { CLASS_RANK, slotD, weaponD } from '../render/weaponsize.ts';
import { Bld } from './geo.ts';
import './chassis/index.ts';
import { chassisBuilder, mobilityBuilder, registered, type ChassisOut, type MobilityCtx, type MountSpec } from './chassis/registry.ts';
import { buildJet, buildRotor, type Air } from './air3d.ts';
import { applySkin, pickSkin } from './skins.ts';
import { pickFinish } from './finish3d.ts';

export interface Unit3D {
  root: THREE.Group;
  design: Design;
  team: 0 | 1;
  turrets: Turret[];
  L: number; W: number; S: number;
  flying: boolean;
  /** per-frame idle/locomotion animation (t = seconds, moving 0..1, dir = travel direction in the hull frame, rad) */
  animate(t: number, dt: number, moving: number, dir?: number): void;
  radius: number;
  /** static triangle count of this unit */
  tris: number;
}

let blobTex: THREE.Texture | null = null;
let blobMat: THREE.MeshBasicMaterial | null = null;
/** soft contact shadow under a ground unit (grounds the model, cheap AO stand-in) */
export function contactShadow(L: number, W: number): THREE.Mesh {
  if (!blobMat) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(64, 64, 14, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    blobTex = new THREE.CanvasTexture(c);
    blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat);
  m.scale.set(L * 1.2, 1, W * 1.2);
  m.position.y = 0.012;
  m.renderOrder = 0;
  return m;
}

export function buildUnit(design: Design, team: 0 | 1): Unit3D {
  const ch = CHASSIS_BY_ID.get(design.chassis)!;
  const mob = MOBILITY_BY_ID.get(design.mobility)!;
  const S = ch.size;
  const W = ch.footprint?.[0] ?? S, L = ch.footprint?.[1] ?? S;
  const rnd = rng([...design.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7));
  const root = new THREE.Group();
  const body = new THREE.Group(); // hull + turrets (bobs); running gear lives in root
  root.add(body);
  const flying = (ch.domain ?? 'ground') !== 'ground' || mob.kind === 'air';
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
  // a utility in a smaller hardpoint than its class is drawn at the slot's size (as the 2D art does)
  const slotCls = (mod: NonNullable<(typeof mods)[number]>, i: number) => { const sl = ch.mounts[i]; return sl && mod.kind !== 'weapon' && CLASS_RANK[mod.mount] > CLASS_RANK[sl] ? sl : undefined; };
  const main = flying ? -1 : weaponOrder(mods)[0] ?? -1;
  const primary = mods.map(m => !!m && m === mods[main]);
  const mainL = L * (['legs', 'spider', 'jumpjets', 'titanlegs'].includes(mob.id) ? 0.62 : 1);
  // Allocate space before modelling the deck. Give matched guns the same barrel length
  // and housing, keep auxiliary gear compact and leave clearance around the rotating ring.
  const radii = mods.map((m, i) => m ? weaponD(m, slotCls(m, i)) * unitScale(S) / 2 : 0);
  // Arms, shoulder blades and chin stations traverse on distinct vertical levels.
  // A plan-view collision between different levels must not shrink a forearm gun.
  const level = (i: number) => {
    switch (ch.id) {
      case 'strider': return i === 0 ? 1 : 0;
      case 'warlord': return i === 0 ? 1 : i === 3 ? -1 : 0;
      case 'titan': return i < 2 ? 0 : i === 4 ? 2 : 1;
      default: return 0;
    }
  };
  const fit = mods.map((m, i) => {
    if (!m || flying || m.projectile === 'melee') return 1;
    if (m.kind !== 'weapon') return main < 0 ? 0.9 : 0.7;
    if (ch.id === 'strider' || ch.id === 'warlord') {
      if (i === 0) return Math.min(1.1, W * 0.158 / radii[i]);
      if (i <= 2) return Math.min(1.48, Math.max(1, (S === 2 ? 0.24 : 0.32) / radii[i]));
    }
    if (!primary[i]) return 0.94;
    const max = S === 1 ? 1.14 : S >= 4 ? 1.2 : 1.34;
    return Math.min(max, Math.max(1, W * 0.235 / radii[i]));
  });
  if (!flying) {
    // Every collar extends to ~1.3x the housing. First surrender spare space
    // on the secondary, then reduce the pair together if still constrained.
    for (let i = 0; i < mods.length; i++) for (let j = i + 1; j < mods.length; j++) {
      const a = offs[i], b = offs[j];
      if (!radii[i] || !radii[j] || !a || !b || level(i) !== level(j)) continue;
      const room = Math.hypot(a.x - b.x, a.y - b.y) / 1.3;
      if (primary[i] !== primary[j]) {
        const [p, q] = primary[i] ? [i, j] : [j, i];
        const free = room - radii[p] * fit[p];
        fit[q] = Math.min(fit[q], Math.max(0.65, free / radii[q]));
      }
      const ratio = room / (radii[i] * fit[i] + radii[j] * fit[j]);
      if (ratio < 1) { fit[i] *= ratio; fit[j] *= ratio; }
    }
    if (main >= 0) {
      primary.forEach((p, i) => {
        if (p) fit[i] = Math.min(...fit.filter((_, j) => primary[j] && level(i) === level(j)));
      });
    }
  }
  const tur = mods.map((mod, i) => mod ? buildTurret(mod, S, makeKit(team, fin.turret[i] ?? fin.hull),
    flying, slotCls(mod, i), primary[i] ? mainL : 0, fit[i]) : null);
  // Retain structural mass at the socket even for a tiny gun in a giant mount.
  // Split only the free deck space between neighbouring mounting flanges.
  const sockets = ch.mounts.map((cls, i) => {
    const r = tur[i]?.r ?? 0;
    let seat = Math.max(r, slotD(cls) * unitScale(S) * 0.39);
    offs.forEach((q, j) => {
      if (j === i || level(i) !== level(j)) return;
      const gap = Math.hypot(q.x - offs[i].x, q.y - offs[i].y) / 1.3 - r - (tur[j]?.r ?? 0);
      seat = Math.min(seat, r + Math.max(0, gap * 0.5));
    });
    return seat;
  });
  const specs: MountSpec[] = [];
  tur.forEach((tu, i) => { if (tu && offs[i]) specs.push({ i, x: offs[i].x, z: offs[i].y, r: flying ? tu.r : sockets[i], cls: ch.mounts[i] ?? 'S', mod: mods[i]! }); });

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
    out = chassisBuilder(ch)({ b: hb, kit, design, ch, mob, L, W, S, stance, mounts: specs, rnd, body, root, updates });
    // hard-surface functional kit in the hull's named slots (chassis/hs-kit.ts) for hulls not dressed by hand
    const dress = AUTO_DRESS[ch.shape];
    if (dress && !flying && !out.dressed) autoDress({ b: hb, kit, L, W, S, mounts: specs }, out.deckAt, dress);
    const mctx: MobilityCtx & { lift?: unknown } = { root, kit, mobId: mob.id, L, W, S, shape: ch.shape, stance, hips: out.hips, lift: (out as { lift?: unknown }).lift };
    const upd = mb.build(mctx);
    if (upd) updates.push((t, _dt, mv, dir) => upd(t, mv, dir));
  }

  // Blank off vacant hardpoints on real deck surfaces. Skip gaps between
  // limbs and thin antenna tips rather than hanging a disc in space.
  if (!flying) offs.forEach(({ x, y: z }, i) => {
    if (tur[i]) return;
    const r = sockets[i], y = hb.surfaceY(x, z);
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
    turrets.push(tu);
  }
  hb.mount(body, kit.decal);
  // surface skin by role / domain / scale (skins.ts); turrets keep their own per-weapon skin
  applySkin(root, body, specs.map((m) => ({ obj: tur[m.i]!.yaw, mount: m.i })), kit.uber, skin, design.id);
  if (!flying) root.add(contactShadow(L, W));
  let tris = 0;
  root.traverse((o) => { const me = o as THREE.Mesh; if (me.isMesh && !(me.material as THREE.MeshBasicMaterial).isMeshBasicMaterial) tris += (me.geometry.index ? me.geometry.index.count : me.geometry.attributes.position.count) / 3; });

  return {
    root, design, team, turrets, L, W, S, flying, radius: Math.max(L, W) / 2, tris,
    animate(t, dt, moving, dir = 0) {
      for (const u of updates) u(t, dt, moving, dir);
      if (!flying) body.position.y = Math.sin(t * 38 + L) * 0.0035 * (0.6 + moving) * Math.min(S, 3);
    },
  };
}
