// Walker hulls: Strider (hard-surface humanoid skirmisher mech: dark skeleton + armour shells, pistons, hose bundles,
// three-plate pauldrons, arm gun pods; see chassis/hs-kit.ts)
// and Orbwalker / arachnid (glass orb cockpit on a neck collar ahead of an armoured abdomen, four arching legs).

import * as THREE from 'three';
import type { P2, V3 } from '../geo.ts';
import type { Kit } from '../materials.ts';
import { strutGeo, type Bld } from '../geo.ts';
import { registerChassis, type ChassisCtx, type ChassisOut, type Hip, type MountSpec } from './registry.ts';
import { beam, block, both, collar, dome, exhaust, glow, hazard, sensor } from './shapes.ts';
import { shell, tbeam, wristRing } from './creatures.ts';
import {
  antenna, armorPlate, cableBundle, crewHatch, exhaustBox, fineFor, frame, frameLimb, handrail, hexSec, hose, jointDrum, ladder, piston, plateStack, recessPanel, rectP,
  trapP,
} from './hs-kit.ts';
import { archShell, claw, eyeCluster, mandibles, shellGeo, shingles, spike } from './hs-kit-organic.ts';

const norm3 = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** point a fraction f from a to c, plus an offset */
const mid3 = (a: V3, c: V3, f: number, off: V3 = [0, 0, 0]): V3 => [a[0] + (c[0] - a[0]) * f + off[0], a[1] + (c[1] - a[1]) * f + off[1], a[2] + (c[2] - a[2]) * f + off[2]];

/** humanoid arm: shoulder drum, upper arm down to the elbow, forearm weapon pod (top face at podTop) */
export function mechArm(b: Bld, kit: Kit, side: number, sh: V3, el: V3, pod0: V3, podL: number, podW: number, podH: number, t: number): number {
  b.cylb(kit.metal, t * 1.05, t * 1.5, t * 0.18, [sh[0], sh[1], sh[2] - side * t * 0.75], side > 0 ? 'z' : '-z', 14);
  beam(b, kit.trim, sh, el, t * 1.25, t * 1.25, [1, 0, 0]);
  beam(b, kit.hull, [sh[0] + t * 0.45, sh[1] - t * 0.3, sh[2] + side * t * 0.1], [el[0] + t * 0.45, el[1] + t * 0.3, el[2] + side * t * 0.1], t * 0.7, t * 1.45, [0, 0, side]);
  b.cylb(kit.metal, t * 0.8, t * 1.4, t * 0.12, [el[0], el[1], el[2] - side * t * 0.7], side > 0 ? 'z' : '-z', 12);
  // forearm pod: chunky armoured housing, nose chamfered, glow strip along the outer face
  const [px, py, pz] = pod0;
  block(b, kit.trim, px, py, pz, podL * 0.92, podW * 0.8, podH * 0.4, { ch: podW * 0.2 });
  block(b, kit.hull, px + podL * 0.03, py + podH * 0.25, pz, podL, podW, podH * 0.75, { top: [0.86, 0.84], shift: [-podL * 0.04, 0], ch: podW * 0.24, bev: podH * 0.16, bot: podH * 0.08 });
  glow(b, kit, px + podL * 0.05, py + podH * 0.55, pz + side * podW * 0.5, podL * 0.5, podH * 0.08, podW * 0.05);
  return py + podH;
}

/** hard-surface arm: shoulder joint drum, twin-strut upper arm with an outer armour shell, elbow drum + actuator
 *  piston, forearm weapon pod (dark core, top and outer armour plates). Returns the pod top (weapon seat). */
export function mechArmHS(b: Bld, kit: Kit, side: number, sh: V3, el: V3, pod0: V3, podL: number, podW: number, podH: number, t: number, fine: boolean): number {
  jointDrum(b, kit, sh, t * 1.05, t * 1.5, 'z');
  frameLimb(b, kit, sh, el, t * 0.32, [t * 0.42, 0, 0]);
  const mid: V3 = [(sh[0] + el[0]) / 2, (sh[1] + el[1]) / 2, (sh[2] + el[2]) / 2];
  const len = Math.hypot(el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]);
  armorPlate(b, kit, kit.armor, frame([mid[0], mid[1], mid[2] + side * t * 0.42], [0, 0, side], [el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]]), rectP(len * 0.7, t * 1.7, t * 0.25), t * 0.3, { standoff: t * 0.1, gap: t * 0.2 });
  jointDrum(b, kit, el, t * 0.8, t * 1.4, 'z');
  const [px, py, pz] = pod0;
  // forearm pod: dark core, a top armour plate (the weapon seats on it), outer cheek plate, glow strip
  block(b, kit.mech, px, py, pz, podL * 0.94, podW * 0.82, podH * 0.78, { top: [0.92, 0.9], shift: [-podL * 0.02, 0], ch: podW * 0.14, bev: podH * 0.06 });
  const top = py + podH * 0.78;
  const so = podH * 0.04, th = podH * 0.13;
  armorPlate(b, kit, kit.armor, frame([px + podL * 0.02, top, pz], [0, 1, 0]), trapP(podL * 0.96, podW * 0.8, podW, podW * 0.12), th, { standoff: so, gap: podW * 0.07 });
  armorPlate(b, kit, kit.armor2, frame([px, py + podH * 0.42, pz + side * podW * 0.41], [0, 0, side]), rectP(podL * 0.82, podH * 0.5, podH * 0.08), podH * 0.1, { standoff: podH * 0.03 });
  glow(b, kit, px + podL * 0.1, py + podH * 0.22, pz + side * podW * 0.46, podL * 0.36, podH * 0.05, podW * 0.04);
  // Feed cassette inside the armored cheek. The end cap, trunnion and
  // protected cable follow the wrist width when the fitted weapon changes.
  const outerZ = pz + side * podW * 0.41;
  const pivot: V3 = [px - podL * 0.28, py + podH * 0.44, outerZ + side * podH * 0.15];
  jointDrum(b, kit, pivot, podH * 0.27, podH * 0.18);
  recessPanel(b, kit, frame([px + podL * 0.11, pivot[1], pivot[2]], [0, 0, side], [0, 1, 0]),
    podH * 0.37, podL * 0.4, podH * 0.074, { slats: 5, frame: kit.joint, slatMat: kit.panel });
  armorPlate(b, kit, kit.panel, frame([px + podL * 0.454, py + podH * 0.4, pz], [1, 0, 0], [0, 0, 1]),
    trapP(podW * 0.71, podH * 0.68, podH * 0.57, podH * 0.1), podH * 0.13);
  if (fine) hose(b, kit, [el[0], el[1], el[2] + side * t * 0.57],
    [pivot[0], pivot[1] + podH * 0.18, pivot[2]], podH * 0.056, 0.06);
  // elbow actuator: piston from the upper arm frame to the pod back
  piston(b, kit, [sh[0] - t * 0.2, sh[1] - len * 0.3, sh[2] - side * t * 0.5], [px - podL * 0.42, py + podH * 0.62, pz - side * podW * 0.3], t * 0.24, 0.55, fine);
  return top + so + th;
}

/** A standing infantry frame. Dimensions are in cells for the 2x2 chassis.
 * The hip axle is the datum so the upper body also fits the anchor and spider. */
function strider(c: ChassisCtx): ChassisOut {
  const { b, kit, stance, mounts } = c;
  const hip = stance.legs === 'biped' ? stance.hipY : Math.max(stance.yt, stance.hipY) + 0.16;
  const shoulder = hip + 0.71, neck = hip + 0.82;
  const hips: Hip[] | undefined = stance.legs === 'biped' ? ([-1, 1] as const).map(side => ({
    p: [0, hip, side * 0.235], side, t: 0.19,
    foot: [side * 0.12, 0, side * 0.345], phase: side > 0 ? Math.PI : 0,
  })) : undefined;
  if (!hips) block(b, kit.mech, 0, stance.y0 - 0.02, 0, 0.64, 0.7, hip - stance.y0, { ch: 0.1 });
  // Pelvis and exposed flexible abdomen. The ribs widen into an inverted V.
  block(b, kit.mech, 0, hip - 0.12, 0, 0.38, 0.57, 0.23, { ch: 0.075, top: [0.91, 0.84] });
  armorPlate(b, kit, kit.panel, frame([0.19, hip, 0], [1, -0.24, 0], [0, 0, 1]), trapP(0.31, 0.23, 0.15, 0.04), 0.045);
  b.cylb(kit.joint, 0.165, 0.29, 0.02, [0, hip + 0.07, 0], 'y', 16);
  for (let j = 0; j < 3; j++) {
    const y = hip + 0.1 + 0.076 * j;
    b.cyl(kit.mech, 0.192, 0.183, 0.052, [0, y, 0], 'y', 12);
    b.box(kit.armor2, 0.11, 0.063, 0.25 + 0.035 * j, 0.15, y + 0.027, 0, 0.012, [0, 0, -0.2]);
  }
  block(b, kit.mech, 0, hip + 0.29, 0, 0.4, 0.48, 0.49, { top: [1.23, 1.63], ch: 0.064, bev: 0.033 });
  both(s => {
    piston(b, kit, [-0.08, hip + 0.035, s * 0.21], [0.09, hip + 0.43, s * 0.28], 0.038, 0.52, true);
    const pec = frame([0.207, hip + 0.57, s * 0.193], [1, 0.32, s * 0.29], [0, 0, 1]);
    plateStack(b, kit, kit.armor, pec, trapP(0.375, 0.39, 0.27, 0.062), [
      { inset: 0, thick: 0.06, standoff: 0.014 },
      { inset: 0.028, thick: 0.032, shift: [0, -0.012], mat: kit.shell },
    ]);
    recessPanel(b, kit, frame([0.29, hip + 0.418, s * 0.178], [0.92, -0.37, s * 0.24], [0, 0, 1]), 0.182, 0.112, 0.028, { slats: 3 });
    // Backpack canisters sit behind the shoulder pivots, clear of the neck.
    block(b, kit.armor2, -0.3, hip + 0.32, s * 0.19, 0.255, 0.29, 0.55, { ch: 0.048, bev: 0.024 });
    recessPanel(b, kit, frame([-0.425, hip + 0.64, s * 0.19], [-1, 0, 0], [0, 0, 1]), 0.22, 0.32, 0.033, { slats: 7 });
    b.cylb(kit.joint, 0.078, 0.065, 0.01, [-0.3, hip + 0.862, s * 0.19], 'y', 12);
    b.cyl(kit.trim, 0.055, 0.055, 0.01, [-0.3, hip + 0.923, s * 0.19], 'y', 12);
  });
  b.box(kit.mech, 0.105, 0.23, 0.09, 0.317, hip + 0.56, 0, 0.022, [0, 0, 0.28]);
  b.box(kit.hot, 0.026, 0.075, 0.036, 0.375, hip + 0.55, 0, 0.006, [0, 0, 0.28]);

  // Helmet: exposed neck bearing, cheek guards, black recessed visor and brow.
  b.cylb(kit.joint, 0.127, 0.175, 0.014, [0.04, neck - 0.066, 0], 'y', 14);
  block(b, kit.mech, 0.098, neck + 0.052, 0, 0.31, 0.29, 0.258, { top: [0.98, 1.1], ch: 0.06, bev: 0.032 });
  block(b, kit.armor, 0.074, neck + 0.24, 0, 0.402, 0.368, 0.137, { top: [0.68, 0.73], shift: [-0.047, 0], ch: 0.064, bev: 0.021 });
  b.box(kit.glass, 0.061, 0.098, 0.274, 0.238, neck + 0.188, 0, 0.019);
  b.box(kit.panel, 0.143, 0.112, 0.136, 0.215, neck + 0.093, 0, 0.023, [0, 0, -0.18]);
  for (const y of [0.08, 0.106]) b.box(kit.mech, 0.014, 0.013, 0.08, 0.287, neck + y, 0, 0);
  both(s => {
    b.box(kit.hot, 0.015, 0.028, 0.103, 0.272, neck + 0.191, s * 0.061, 0.004, [-s * 0.11, 0, 0]);
    b.box(kit.armor2, 0.172, 0.12, 0.068, 0.161, neck + 0.115, s * 0.128, 0.018, [0, 0, -0.32]);
    jointDrum(b, kit, [0.035, neck + 0.182, s * 0.151], 0.08, 0.065);
  });
  antenna(b, kit, -0.075, neck + 0.206, 0.16, 0.273, 0.006, [-0.17, 0, 0.05]);

  // Spread the shoulder axle. Upper arms slope back to an elbow, then gauntlets
  // come forward to the wrist hardpoints. Fingers curl under each receiver.
  const wrists = new Map<number, number>();
  both(s => {
    const i = s < 0 ? 1 : 2;
    const m = mounts.find(q => q.i === i);
    const ax = m?.x ?? 0.26, az = m?.z ?? s * 0.68;
    const sh: V3 = [-0.055, shoulder, s * 0.514], el: V3 = [-0.126, hip + 0.208, az];
    b.strut(kit.joint, [-0.04, shoulder, s * 0.285], sh, 0.127, 0.147, 12);
    const w = Math.max(0.272, (m?.r ?? 0.15) * 1.74);
    const top = mechArmHS(b, kit, s, sh, el, [ax - 0.11, hip + 0.065, az], 0.566, w, 0.252, 0.15, true);
    wrists.set(i, top);
    block(b, kit.armor, -0.047, shoulder - 0.092, s * 0.539, 0.465, 0.4, 0.273, { top: [0.78, 0.88], ch: 0.085, bev: 0.033 });
    armorPlate(b, kit, kit.armor2, frame([-0.05, shoulder, s * 0.724], [0, 0.38, s]),
      trapP(0.428, 0.27, 0.338, 0.036), 0.045);
    b.box(kit.hazard, 0.25, 0.038, 0.018, -0.05, shoulder + 0.014, s * 0.798, 0.004);
    b.strut(kit.joint, [-0.095, hip + 0.25, az], [0.1, hip + 0.195, az], 0.123, 0.112, 10);
    b.box(kit.joint, 0.17, 0.174, 0.205, ax + 0.067, hip + 0.015, az, 0.024);
    for (let j = -1; j <= 1; j++) {
      const z = az + j * 0.065;
      b.box(kit.mech, 0.094, 0.139, 0.055, ax + 0.153, hip - 0.005, z, 0.012, [0, 0, -0.19]);
      b.box(kit.armor2, 0.118, 0.065, 0.056, ax + 0.117, hip - 0.08, z, 0.012, [0, 0, 0.22]);
    }
    b.box(kit.joint, 0.119, 0.075, 0.074, ax + 0.153, hip + 0.019, az - s * 0.105, 0.013, [0, 0, -0.5]);
  });
  // The left shoulder carries the heavy weapon on a braced offset bearing.
  const gun = mounts.find(m => m.i === 0);
  const x = gun?.x ?? -0.21, z = gun?.z ?? -0.58;
  const y = shoulder + (gun ? 0.357 : 0.22);
  block(b, kit.joint, x, shoulder + 0.082, z, 0.34, 0.29, y - shoulder - 0.082, { top: [0.78, 0.9], ch: 0.046 });
  if (gun) {
    piston(b, kit, [-0.31, hip + 0.66, -0.25], [x, y - 0.057, z], 0.046, 0.57, true);
    collar(b, kit, x, y, z, gun.r, y - 0.102, 18);
  }
  return {
    hips, top: neck + 0.377, custom: true, dressed: true,
    deckAt: (dx, dz) => Math.hypot(dx - x, dz - z) < 0.19 ? y : -1,
    seat: m => ({ y: m.i === 0 ? y : wristRing(b, kit, m.x, wrists.get(m.i)!, m.z, m.r), socket: true }),
  };
}

function orbwalker(c: ChassisCtx): ChassisOut {
  // Alien walker pod (chassis/hs-kit-organic.ts): an armoured abdomen built as a dark core under four shingled chitin
  // bands (each lifted at its rear lip) with a flat dorsal saddle for the twin mounts, a segmented tail spike ending in a
  // caged power node, a neck of stacked joint rings and sinew cables carrying a glass orb cockpit in a faceted armoured
  // bowl with three ribs over the canopy, mandibles under the orb, and armoured hip housings. Asymmetric: a sensor whip on
  // the left of the orb, a single sinew run down the right flank, one antenna fin on the left of the tail.
  const { b, kit, W, L, stance } = c;
  const u = Math.min(L, W) / 2;
  const fine = fineFor(c.S);
  const t = stance.thick || 0.13 * u;
  const by = stance.legs === 'spider' ? stance.hipY : stance.legs === 'biped' ? stance.hipY + 0.05 * u : stance.yt + 0.18 * u;
  if (stance.legs === null) {
    block(b, kit.mech, -0.15 * u, stance.y0 - 0.02, 0, 0.56 * u, 0.56 * u, by - stance.y0, { top: [0.8, 0.8], ch: 0.12 * u });
    b.cylb(kit.armor2, 0.4 * u, 0.08 * u, 0.02 * u, [-0.15 * u, stance.y0 + 0.02, 0], 'y', 8);
  }
  const ax = -0.2 * u, ay = by + 0.12 * u;
  const deckY = ay + 0.24 * u;
  // abdomen: dark core (teardrop, tapering to the rear) + chitin bands
  shell(b, kit.mech, ax, 0, 0.36 * u, 0.58 * u, 0.4 * u, [[ay - 0.16 * u, 0.6], [ay - 0.02 * u, 0.94], [ay + 0.12 * u, 0.92], [deckY - 0.04 * u, 0.62]], 8, 2.2);
  shingles(b, [kit.armor, kit.armor2], ax + 0.4 * u, ax - 0.66 * u, 4, 0.03 * u, (f) => [0.47 * u * (1 - f * f * 0.45), 0.13 * u * (1 - f * 0.3), ay + 0.03 * u - f * 0.05 * u], { cols: 5, pw: 2.6, drop: 0.13 * u, lift: 0.035 * u });
  // dorsal saddle: flat armour plate across the twin mounts on a dark riser
  block(b, kit.mech, ax - 0.08 * u, deckY - 0.08 * u, 0, 0.5 * u, 0.5 * u, 0.06 * u, { ch: 0.06 * u });
  armorPlate(b, kit, kit.shell, frame([ax - 0.08 * u, deckY - 0.03 * u, 0], [0, 1, 0], [1, 0, 0]), rectP(0.56 * u, 0.6 * u, 0.1 * u), 0.025 * u, { standoff: 0.005 * u });
  // flank glow slits between the bands
  for (const s of [-1, 1]) for (const f of [0.18, -0.08]) b.g(new THREE.BoxGeometry(0.03 * u, 0.02 * u, 0.1 * u), kit.glow, new THREE.Matrix4().makeRotationY(s * 0.3).setPosition(ax + f * u, ay + 0.04 * u, s * 0.44 * u));
  // tail spike: three tapering chitin segments up and back, a caged power node at the tip, an antenna fin (left)
  let tx = ax - 0.5 * u, tyy = ay + 0.06 * u;
  for (let i = 0; i < 3; i++) {
    const len = (0.2 - i * 0.03) * u, w = (0.09 - i * 0.02) * u;
    b.g(strutGeo([tx, tyy, 0], [tx - len, tyy + len * 0.65, 0], w * 0.7, w * 0.55, 5), kit.mech);
    archShell(b, i % 2 ? kit.panel : kit.armor, { x: tx - len * 0.5, len: len * 1.1, y0: tyy + len * 0.32, w: w * 1.05, h: w * 0.5, thick: 0.014 * u, cols: 3, pw: 1.8, drop: w * 0.4, lift: len * 0.6, rows: 2 });
    tx -= len; tyy += len * 0.65;
  }
  b.g(new THREE.OctahedronGeometry(0.045 * u, 0), kit.glow, new THREE.Matrix4().makeTranslation(tx - 0.02 * u, tyy + 0.02 * u, 0));
  for (const a of [0, Math.PI / 2]) b.g(new THREE.BoxGeometry(0.012 * u, 0.12 * u, 0.012 * u), kit.joint, new THREE.Matrix4().makeRotationX(a).setPosition(tx - 0.02 * u, tyy + 0.02 * u, 0));
  armorPlate(b, kit, kit.shell, frame([ax - 0.62 * u, ay + 0.2 * u, -0.05 * u], [0, 0.2, -1], [-1, 0.6, 0]), trapP(0.18 * u, 0.04 * u, 0.1 * u, 0.02 * u), 0.008 * u, { standoff: 0.002 * u, back: null });
  // neck: stacked joint rings (dark / gunmetal), two sinew cables from the abdomen into the orb bowl
  const hx = 0.4 * u, hy = by + 0.16 * u, hr = 0.3 * u;
  b.cylb(kit.joint, 0.16 * u, 0.3 * u, 0.025 * u, [0.04 * u, hy, 0], 'x', 10);
  for (const f of [0.08, 0.16, 0.24]) b.cyl(kit.mech, 0.19 * u, 0.19 * u, 0.03 * u, [f * u, hy, 0], 'x', 10);
  for (const s of [-1, 1]) hose(b, kit, [ax + 0.3 * u, ay + 0.16 * u, s * 0.14 * u], [hx - hr * 0.6, hy + hr * 0.35, s * hr * 0.4], 0.018 * u, 0.06, 3, s > 0 ? kit.joint : kit.rubber);
  // orb cockpit: faceted armoured bowl, glass canopy, three armour ribs arching over it, glow equator, sensor eye
  b.lathe(kit.armor, [[0, -hr * 0.85], [hr * 0.55, -hr * 0.82], [hr * 0.92, -hr * 0.45], [hr * 1.04, 0], [hr * 1.04, hr * 0.08], [0, hr * 0.08]], [hx, hy, 0], 'y', 10);
  b.lathe(kit.mech, [[hr * 0.6, -hr * 0.9], [hr * 0.78, -hr * 0.66], [hr * 0.5, -hr * 0.66], [hr * 0.3, -hr * 0.9]], [hx, hy, 0], 'y', 10);
  dome(b, kit.glass, [hx, hy + hr * 0.08, 0], hr * 0.94, hr * 0.9, 10, 3);
  // canopy spine: a thick faceted armour band front-to-back over the crown of the glass
  const oc: V3 = [hx, hy + hr * 0.08, 0];
  for (const zf of [0]) {
    const R0 = hr * 0.97, z0 = zf * R0, rr = Math.sqrt(R0 * R0 - z0 * z0), w = 0.07 * u;
    const rows: V3[][] = [];
    for (let i = 0; i <= 5; i++) {
      const th = 0.75 + (i / 5) * 2.2;
      rows.push([-1, 1].map((e) => [oc[0] + Math.cos(th) * rr, oc[1] + Math.sin(th) * rr * 0.93, z0 + e * w] as V3));
    }
    b.g(shellGeo(rows, 0.03 * u, (q) => { const d: V3 = [oc[0] - q[0], oc[1] - q[1], -q[2] * 0.3]; const l = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / l, d[1] / l, d[2] / l]; }), kit.armor);
  }
  b.lathe(kit.glow, [[hr * 0.98, -0.01], [hr * 1.07, -0.01], [hr * 1.07, 0.012 * u], [hr * 0.98, 0.012 * u]], [hx, hy + hr * 0.04, 0], 'y', 10);
  eyeCluster(b, kit, frame([hx + hr * 0.86, hy - hr * 0.3, 0], [0, 1, 0], [1, 0, 0]), [[0, 0, 0.05 * u], [0.09 * u, -0.03 * u, 0.025 * u], [-0.09 * u, -0.03 * u, 0.025 * u]]);
  b.g(strutGeo([hx - hr * 0.3, hy + hr * 0.5, -hr * 0.6], [hx - hr * 0.9, hy + hr * 1.4, -hr * 0.9], 0.006 * u, 0.003 * u, 4), kit.steel);
  // mandibles under the orb
  mandibles(b, kit, [hx + hr * 0.4, hy - hr * 0.62, 0], 0.32 * u, 0.04 * u, hr * 0.38, 0.3);
  // sinew run down the right flank (asymmetric)
  if (fine) cableBundle(b, kit, [ax + 0.3 * u, ay - 0.04 * u, 0.4 * u], [ax - 0.42 * u, ay - 0.02 * u, 0.34 * u], 0.014 * u, [0, 1, 0], 2, 0.06);
  // hips: 4 legs from armoured side housings, diagonal gait pairs
  let hips: Hip[] | undefined;
  if (stance.legs === 'spider') {
    hips = [];
    for (const [hx0, fx, fz, ph] of [[0.12, 0.78, 1.08, 0], [-0.42, -0.95, 1.02, Math.PI]] as [number, number, number, number][]) for (const s of [-1, 1] as const) {
      const p: V3 = [hx0 * u, by + 0.04 * u, s * 0.36 * u];
      hips.push({ p, side: s, t, foot: [fx * u, 0, s * fz * u], phase: ph + (s > 0 ? Math.PI : 0) });
      block(b, kit.mech, p[0], by - 0.12 * u, s * 0.3 * u, 0.24 * u, 0.18 * u, 0.28 * u, { ch: 0.05 * u });
      archShell(b, kit.armor2, { x: p[0], len: 0.3 * u, y0: by + 0.08 * u, w: 0.12 * u, h: 0.06 * u, thick: 0.022 * u, cz: s * 0.32 * u, cols: 3, drop: 0.12 * u, rows: 2 });
    }
  } else if (stance.legs === 'biped') {
    hips = ([-1, 1] as const).map((s) => ({ p: [-0.15 * u, stance.hipY, s * 0.3 * u] as V3, side: s, t, foot: [-0.12 * u, 0, s * 0.34 * u] as V3, phase: s > 0 ? Math.PI : 0 }));
  }
  const deck = (x: number, z: number) => (Math.abs(z) < 0.36 * u && x > ax - 0.36 * u && x < ax + 0.3 * u ? deckY : -1);
  return {
    deckAt: deck, top: deckY, hips, custom: true, dressed: true,
    seat: (m) => { collar(b, kit, m.x, deckY + 0.03 * u, m.z, m.r, deckY - 0.02, 12); return { y: deckY + 0.03 * u, socket: true }; },
  };
}

// ---- Needle Frame (mantis) ---------------------------------------------------------------------------------------------
// A slim, fast strider built like a lance: one long low armoured fuselage (dark keel under a team-painted body with a
// spine plate stack), a shoulder yoke across the front carrying two armoured sponsons the guns sit on, a blunt sensor
// prow between them (visor slit under a brow plate, cheek plates) and a compact engine pack at the back (heat-sink fins,
// exhaust glow). Every gun rides on solid hull; nothing hangs off struts.
function needle(c: ChassisCtx): ChassisOut {
  const { b, kit, W, L, stance } = c;
  const k = Math.min(W, L / 2); // authored for the 1 x 2 frame
  const biped = stance.legs === 'biped', spider = stance.legs === 'spider';
  const bp = biped ? stance.hipY - 0.04 * k : spider ? stance.hipY + 0.02 * k : stance.y0 + 0.1 * k;
  const bodyH = 0.17 * k, top = bp + bodyH;
  // fuselage: dark keel, team body tapering to the tail, spine plates, a light belly shell between the hips
  block(b, kit.mech, -0.04 * k, bp - 0.05 * k, 0, 1.2 * k, 0.24 * k, 0.07 * k, { top: [0.9, 0.9], ch: 0.06 * k, bev: 0.01 * k });
  block(b, kit.hull, -0.02 * k, bp, 0, 1.24 * k, 0.34 * k, bodyH, { top: [0.92, 0.78], shift: [0.03 * k, 0], ch: 0.1 * k, bev: 0.025 * k, bot: 0.02 * k });
  plateStack(b, kit, kit.armor2, frame([-0.06 * k, top, 0], [0, 1, 0], [1, 0, 0]), trapP(0.8 * k, 0.16 * k, 0.2 * k, 0.04 * k), [
    { inset: 0, thick: 0.02 * k, standoff: 0.006 * k },
    { inset: 0.03 * k, thick: 0.016 * k, shift: [-0.06 * k, 0], mat: kit.armor },
  ], { gap: 0.012 * k });
  for (const s of [-1, 1]) armorPlate(b, kit, kit.shell, frame([-0.12 * k, bp + bodyH * 0.45, s * 0.17 * k], [0, 0, s], [1, 0, 0]), rectP(0.6 * k, bodyH * 0.6, 0.03 * k), 0.014 * k, { standoff: 0.006 * k });
  glow(b, kit, -0.1 * k, top + 0.044 * k, 0, 0.3 * k, 0.008 * k, 0.02 * k);
  // shoulder yoke: a solid crossbeam the sponsons hang from, low on the fuselage's front third
  const yx = 0.5 * k;
  block(b, kit.mech, yx, bp + 0.01 * k, 0, 0.22 * k, 0.74 * k, 0.11 * k, { top: [0.9, 0.95], ch: 0.04 * k, bev: 0.012 * k });
  // sponsons: an armoured box under each gun with a lid plate; the gun's collar sits on the lid
  const seats = new Map<MountSpec, number>();
  both((s) => {
    const m = c.mounts.find((q) => Math.sign(q.z) === s && Math.abs(q.z) > 0.15 * k);
    const mx = m ? m.x : 0.54 * k, mz = m ? m.z : s * 0.295 * k;
    block(b, kit.hull, mx - 0.02 * k, bp - 0.02 * k, mz, 0.34 * k, 0.24 * k, bodyH + 0.02 * k, { top: [0.82, 0.84], shift: [-0.02 * k, 0], ch: 0.06 * k, bev: 0.02 * k, bot: 0.02 * k });
    armorPlate(b, kit, kit.armor2, frame([mx - 0.03 * k, bp + bodyH * 0.5, mz + s * 0.12 * k], [0, 0, s], [1, 0, 0]), trapP(0.3 * k, bodyH * 0.8, bodyH * 0.9, 0.03 * k), 0.016 * k, { standoff: 0.006 * k });
    b.box(kit.joint, 0.05 * k, 0.03 * k, 0.03 * k, mx + 0.15 * k, bp + bodyH * 0.55, mz, 0.008 * k); // nose lamp housing
    glow(b, kit, mx + 0.17 * k, bp + bodyH * 0.55, mz, 0.008 * k, 0.014 * k, 0.03 * k);
    if (m) seats.set(m, top);
  });
  // sensor prow: blunt, low and wide (reads as a head, not a barrel): dark core, brow plate over a visor slit, cheeks
  const px = 0.76 * k;
  block(b, kit.mech, px, bp, 0, 0.22 * k, 0.24 * k, 0.13 * k, { top: [0.7, 0.85], shift: [-0.03 * k, 0], ch: 0.07 * k, bev: 0.015 * k });
  plateStack(b, kit, kit.armor, frame([px - 0.03 * k, bp + 0.13 * k, 0], [0.35, 1, 0], [1, 0, 0]), trapP(0.18 * k, 0.18 * k, 0.26 * k, 0.04 * k), [
    { inset: 0, thick: 0.018 * k, standoff: 0.006 * k },
  ], { gap: 0.01 * k });
  b.box(kit.glow, 0.012 * k, 0.018 * k, 0.17 * k, px + 0.1 * k, bp + 0.075 * k, 0, 0.004 * k);
  for (const s of [-1, 1]) armorPlate(b, kit, kit.armor2, frame([px, bp + 0.065 * k, s * 0.12 * k], [0.3, 0, s], [1, 0, 0]), trapP(0.17 * k, 0.1 * k, 0.12 * k, 0.025 * k), 0.012 * k, { standoff: 0.004 * k, back: null });
  // engine pack: a squat armoured box over the tail with heat-sink fins and an exhaust glow (balances the guns up front)
  const ex = -0.62 * k;
  block(b, kit.mech, ex, bp + 0.02 * k, 0, 0.3 * k, 0.3 * k, bodyH + 0.04 * k, { top: [0.86, 0.86], ch: 0.06 * k, bev: 0.015 * k });
  armorPlate(b, kit, kit.armor, frame([ex + 0.02 * k, bp + bodyH + 0.06 * k, 0], [0, 1, 0], [1, 0, 0]), trapP(0.24 * k, 0.24 * k, 0.24 * k, 0.04 * k), 0.016 * k, { standoff: 0.006 * k, back: null });
  for (const s of [-1, 1]) for (const f of [-0.06, 0.02, 0.1]) b.box(kit.joint, 0.03 * k, 0.07 * k, 0.012 * k, ex + f * k, bp + 0.1 * k, s * 0.16 * k, 0.003 * k);
  b.box(kit.hot, 0.01 * k, 0.05 * k, 0.16 * k, ex - 0.155 * k, bp + 0.1 * k, 0, 0.004 * k);
  let hips: Hip[] | undefined;
  if (biped) {
    hips = ([-1, 1] as const).map((s) => ({ p: [-0.1 * k, stance.hipY, s * 0.13 * k] as V3, side: s, t: stance.thick, foot: [-0.08 * k, 0, s * 0.17 * k] as V3, phase: s > 0 ? Math.PI : 0 }));
  } else if (spider) {
    hips = [];
    for (const [hx2, fx, fz, ph] of [[0.06, 0.42, 0.55, 0], [-0.24, -0.66, 0.5, Math.PI]] as [number, number, number, number][]) for (const s of [-1, 1] as const) {
      hips.push({ p: [hx2 * k, stance.hipY, s * 0.1 * k], side: s, t: stance.thick, foot: [fx * k, 0, s * fz * k], phase: ph + (s > 0 ? Math.PI : 0) });
    }
  }
  return {
    deckAt: (x, z) => (Math.abs(z) < 0.15 * k && x > -0.45 * k && x < 0.4 * k ? top : -1), top: top + 0.06 * k, hips, custom: true,
    seat: (m) => {
      const y = seats.get(m) ?? top;
      collar(b, kit, m.x, y + 0.012 * k, m.z, m.r, y - 0.02 * k, 10);
      return { y: y + 0.012 * k, socket: true };
    },
  };
}

registerChassis('mech', strider);
registerChassis('mantis', needle);
registerChassis('arachnid', orbwalker);
