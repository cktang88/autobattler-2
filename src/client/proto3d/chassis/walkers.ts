import { castShell, sight } from './vehicle-fittings.ts';
import { director, intercooler } from './field-kit.ts';
// The Strider and Warlord carry independently aimed weapons on shoulder and
// wrist bearings. Mantis and Arachnid turn their torsos with the main gun.
import { wristRing } from './creatures.ts';
import * as THREE from 'three';
import type { P2, V3 } from '../geo.ts';
import type { Kit } from '../materials.ts';
import { lathe as latheGeo, mtx, slabGeo, strutGeo, type MatLike } from '../geo.ts';
import { Bld, ellRing } from '../geo.ts';
import { registerChassis, registerTorso, type ChassisCtx, type ChassisOut, type Hip, type MountSpec } from './registry.ts';
import { beam, block, both, collar, exhaust, glow, hazard, sensor } from './shapes.ts';
import {
  antenna, armorPlate, cableBundle, crewHatch, exhaustBox, fineFor, frame, frameLimb, hexSec, hose, jointDrum, ladder, piston, plateStack, recessPanel, rectP, trapP,
} from './hs-kit.ts';
import { archShell, claw, eyeCluster, shellGeo } from './hs-kit-organic.ts';
import { torsoSlots } from './torso-kit.ts';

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
  // A forearm narrows from elbow to wrist. Keep the back of the hand
  // underneath the bearing and leave a cutout for the ram on the inside.
  const span = (x: number, y: number, z: number): V3 =>
    [px + x * podL, py + y * podH, pz + side * z * podW];
  const station = ([x, y, z, h, w]: number[]) => ellRing(...span(x, y, z), h * podH, w * podW, 16, 2.75);
  b.loft(kit.mech, [
    [-0.53, 0.5, 0, 0.24, 0.2], [-0.38, 0.51, 0, 0.42, 0.38],
    [0.07, 0.435, 0, 0.42, 0.355], [0.32, 0.387, 0, 0.365, 0.3],
    [0.445, 0.214, 0, 0.243, 0.245], [0.49, 0.195, 0, 0.165, 0.191],
  ].map(station));
  // The shell rides outside the trunnion. The tapered lip stops above the
  // knuckles, leaving the wrist roll joint exposed beneath it.
  b.loft(kit.armor, [
    [-0.53, 0.71, 0.245, 0.163, 0.14], [-0.38, 0.61, 0.316, 0.39, 0.223],
    [-0.1, 0.51, 0.33, 0.448, 0.192], [0.18, 0.486, 0.307, 0.363, 0.143],
    [0.426, 0.59, 0.231, 0.132, 0.11], [0.469, 0.631, 0.212, 0.061, 0.081],
  ].map(station));
  const pivot = span(-0.302, 0.52, 0.497);
  jointDrum(b, kit, pivot, podH * 0.295, podH * 0.19);
  piston(b, kit, span(-0.411, 0.421, -0.324), span(0.388, 0.242, -0.267), podH * 0.117, 0.61, fine);
  b.cylb(kit.joint, podH * 0.323, podL * 0.135, podH * 0.021, span(0.368, 0.274, 0), 'x', 18);
  b.cylb(kit.armor2, podH * 0.347, podL * 0.059, podH * 0.023, span(0.419, 0.274, 0), 'x', 18);
  armorPlate(b, kit, kit.armor2, frame(span(0.034, 0.743, 0), [0, 1, 0]),
    trapP(podL * 0.658, podW * 0.646, podW * 0.825, podW * 0.133), podH * 0.207);
  if (fine) {
    recessPanel(b, kit, frame(span(0.014, 0.578, 0.481), [0.19, 0.11, side], [0, 1, 0]),
      podH * 0.333, podL * 0.319, podH * 0.054, { slats: 4, frame: kit.armor2, slatMat: kit.joint });
    hose(b, kit, [el[0], el[1], el[2] + side * t * 0.57],
      [pivot[0], pivot[1] + podH * 0.18, pivot[2]], podH * 0.056, 0.06);
  }
  // elbow actuator: piston from the upper arm frame to the pod back
  piston(b, kit, [sh[0] - t * 0.2, sh[1] - len * 0.3, sh[2] - side * t * 0.5], [px - podL * 0.42, py + podH * 0.62, pz - side * podW * 0.3], t * 0.24, 0.55, fine);
  return py + podH * 0.95;
}

/** Recess the traverse bearing of a direct-fire wrist gun inside its
 * gauntlet. Forward stays run beside the receiver, clear of the barrel.
 * Blade pivots and launcher pods need the full flat mounting surface. */
export function armSeat(b: Bld, kit: Kit, m: MountSpec, top: number): number {
  const { x, z, r, mod } = m;
  if (mod.visual !== 'gun' && mod.visual !== 'gatling') return wristRing(b, kit, x, top, z, r);
  const side = Math.sign(z) || 1;
  castShell(b, kit.armor2, [x, top, z], [r, r, side * r], [
    [-0.62,-0.152,0.054,0.132,0.334],[-0.331,-0.273,0.141,0.222,0.39],
    [0.252,-0.256,0.088,0.178,0.453],[0.611,-0.176,0.015,0.111,0.342],
  ],4.3);
  b.strut(kit.metal,[x-0.47*r,top-0.196*r,z+side*0.493*r],
    [x+0.557*r,top-0.074*r,z+side*0.426*r],0.057*r,0.057*r,10);
  return top - r * (mod.visual === 'gun' ? 0.261 : 0.151);
}

// ---- shared mech-torso plumbing ------------------------------------------------------------------------------------------
// Mantis and Arachnid build their upper body in mech torso mode (ChassisOut.torso, see `raider` in chassis/mechframes.ts):
// the torso twists with its weapons, and the builder places the fixed-size weapons (units3d DRAW_D: S 0.75, M 1.5) at
// hardpoints it designed round them. The static body under the pivot is the pelvis / leg hub only.

const XA: V3 = [1, 0, 0];
const pbox = (b: Bld, mat: MatLike, w: number, h: number, d: number, x: number, y: number, z: number, rot?: V3) => b.g(new THREE.BoxGeometry(w, h, d), mat, mtx([x, y, z], rot));

/** flat plate in the x-y plane (a fin / blade / side cheek): poly in world (x, y), thickness th centred on z */
function fin(b: Bld, mat: MatLike, poly: P2[], z: number, th: number, bev = th * 0.3, yaw = 0): void {
  const g = slabGeo(poly, th, Math.min(bev, th * 0.45));
  // slab: poly in (x, z) extruded along +y; rotate so poly z -> world y and the thickness runs along -z
  b.g(g, mat, new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeTranslation(0, 0, z + th / 2)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)));
}

/** glowing core in a ribbed dark cage (vertical swivel / waist): emissive drum, n ribs, dark rims */
function cage(b: Bld, kit: Kit, x: number, y: number, z: number, r: number, h: number, n: number): void {
  b.cyl(kit.plasma, r * 0.8, r * 0.8, h, [x, y, z], 'y', Math.max(8, n));
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    b.g(new THREE.BoxGeometry(r * 0.34, h, ((Math.PI * 2 * r) / n) * 0.5), kit.mech, new THREE.Matrix4().makeRotationY(-a).setPosition(x + Math.cos(a) * r * 0.88, y + h / 2, z + Math.sin(a) * r * 0.88));
  }
  for (const yy of [y - r * 0.05, y + h - r * 0.08]) b.cylb(kit.mech, r * 1.04, r * 0.13, r * 0.04, [x, yy, z], 'y', Math.max(8, n));
}

/** closed shell band of an ellipsoid (radii rx, ry, rz) between latitudes a0..a1 (radians), thickness th, at c */
function orbBand(b: Bld, mat: MatLike, c: V3, rx: number, ry: number, rz: number, a0: number, a1: number, th: number, n = 6, seg = 18): void {
  const out: P2[] = [], inn: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([Math.cos(a), Math.sin(a)]);
  }
  for (let i = n; i >= 0; i--) inn.push([out[i][0] * (1 - th), out[i][1] * (1 - th)]);
  const prof = [...out, ...inn, out[0]].map(([r, y]) => [Math.max(0, r), y] as P2);
  b.g(latheGeo(prof, seg), mat, new THREE.Matrix4().makeTranslation(c[0], c[1], c[2]).multiply(new THREE.Matrix4().makeScale(rx, ry, rz)));
}

/** the weapon-carrying chassis output: a torso when there is a weapon to carry it, else the same upper body built static
 *  (all-utility fits) with the utilities on masts at their mounts */
function torsoOut(c: ChassisCtx, at: V3, build: (t: Bld, heroR: number, podR: number[]) => V3[], top: number, base: Omit<ChassisOut, 'torso' | 'top'>): ChassisOut {
  const { b, kit } = c;
  const hero = c.mounts.filter((m) => m.mod.kind === 'weapon').reduce<MountSpec | undefined>((a, m) => (!a || m.r > a.r ? m : a), undefined);
  if (!hero) {
    const tb = new Bld(), g = new THREE.Group();
    g.position.set(...at);
    build(tb, 0.375, []);
    tb.mount(g);
    c.body.add(g);
  }
  return {
    ...base, top, custom: true, dressed: true,
    seat: (m) => {
      if (m === hero) return { y: at[1], socket: true };
      // a utility (shield, repair rig, ...) stands on a dark mast at its own mount, over the torso
      const y = top + 0.02;
      block(b, kit.mech, m.x, at[1] - 0.05, m.z, m.r * 0.5, m.r * 0.5, y - at[1] + 0.03, { ch: m.r * 0.12, bev: m.r * 0.04 });
      collar(b, kit, m.x, y, m.z, m.r, y - 0.04, 12);
      return { y, socket: true };
    },
    torso: hero ? (t, r) => ({ hp: build(t, r.heroR, r.podR), at }) : undefined,
  };
}

/** A standing infantry frame. Dimensions are in cells for the 2x2 chassis.
 * The hip axle is the datum so the upper body also fits the anchor and spider. */
function strider(c: ChassisCtx): ChassisOut {
  const { b, kit, stance, mounts } = c;
  const hip = stance.legs === 'biped' ? stance.hipY : Math.max(stance.yt, stance.hipY) + 0.16;
  const shoulder = hip + 0.748, neck = hip + 0.795;
  const hips: Hip[] | undefined = stance.legs === 'biped' ? ([-1, 1] as const).map(side => ({
    p: [0, hip, side * 0.292], side, t: 0.205,
    foot: [side * 0.141, 0, side * 0.593], phase: side > 0 ? Math.PI : 0,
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
  block(b, kit.mech, 0, hip + 0.29, 0, 0.4, 0.48, 0.45, { top: [1.04, 1.35], ch: 0.064, bev: 0.033 });
  both(s => {
    piston(b, kit, [-0.08, hip + 0.035, s * 0.21], [0.09, hip + 0.43, s * 0.28], 0.038, 0.52, true);
    const span: V3 = [1,1,s];
    // Broad shoulder beam and an inverted wedge beneath the sensor head.
    castShell(b,kit.mech,[0,hip,0],span,[
      [-0.307,0.469,0.729,0.178,0.253],[-0.169,0.377,0.801,0.214,0.341],
      [0.185,0.495,0.733,0.196,0.336],[0.324,0.543,0.658,0.086,0.179],
    ],4.6);
    castShell(b,kit.armor,[0,hip,0],span,[
      [-0.143,0.444,0.772,0.166,0.283],[0.072,0.437,0.873,0.249,0.27],
      [0.237,0.398,0.817,0.221,0.231],[0.386,0.462,0.753,0.138,0.161],
      [0.47,0.574,0.671,0.083,0.079],
    ],4.3);
    recessPanel(b,kit,frame([0.381,hip+0.627,s*0.263],[0.719,0.05,s*0.695],[0,0,1]),
      0.183,0.114,0.029,{slats:4,frame:kit.armor2,slatMat:kit.joint});
    // Backpack canisters sit behind the shoulder pivots, clear of the neck.
    block(b, kit.armor2, -0.3, hip + 0.32, s * 0.19, 0.255, 0.29, 0.55, { ch: 0.048, bev: 0.024 });
    recessPanel(b, kit, frame([-0.425, hip + 0.64, s * 0.19], [-1, 0, 0], [0, 0, 1]), 0.22, 0.32, 0.033, { slats: 7 });
    b.cylb(kit.joint, 0.078, 0.065, 0.01, [-0.3, hip + 0.862, s * 0.19], 'y', 12);
    b.cyl(kit.trim, 0.055, 0.055, 0.01, [-0.3, hip + 0.923, s * 0.19], 'y', 12);
  });
  // Projecting keel braces the rib cage. Its outer ridge splits to route
  // the air into the two armoured intakes on either side of the collar.
  b.loft(kit.armor2, [[0.156, 0.558, 0.211, 0.295], [0.261, 0.534, 0.205, 0.272],
    [0.329, 0.512, 0.17, 0.199], [0.388, 0.473, 0.098, 0.105], [0.412, 0.437, 0.045, 0.061]]
    .map(([x, y, h, w]) => ellRing(x, hip + y, 0, h, w, 16, 3.2)));
  both(s => {
    b.loft(kit.armor, [[0.158, 0.621, 0.338, 0.115, 0.087], [0.238, 0.563, 0.301, 0.122, 0.084],
      [0.312, 0.508, 0.211, 0.129, 0.097], [0.395, 0.452, 0.115, 0.096, 0.081],
      [0.415, 0.415, 0.083, 0.057, 0.043]]
      .map(([x, y, z, h, w]) => ellRing(x, hip + y, s * z, h, w, 16, 2.65)));
  });
  b.cylb(kit.mech, 0.084, 0.084, 0.012, [0.323, hip + 0.564, 0], 'x', 18);
  b.cylb(kit.joint, 0.065, 0.018, 0.007, [0.402, hip + 0.564, 0], 'x', 18);
  b.cyl(kit.glass, 0.053, 0.053, 0.009, [0.419, hip + 0.564, 0], 'x', 18);
  b.cyl(kit.hot, 0.026, 0.026, 0.003, [0.427, hip + 0.564, 0], 'x', 16);

  // Low independent sight turret. A recessed rangefinder peers out
  // from under the brow, clear of the traversing shoulder mount.
  b.cylb(kit.joint,0.143,0.15,0.016,[0.068,neck-0.048,0],'y',16);
  castShell(b,kit.mech,[0,neck,0],[1,1,1],[
    [-0.147,0.103,0.188,0.1],[-0.046,0.063,0.248,0.173],
    [0.194,0.071,0.237,0.204],[0.264,0.104,0.191,0.137],
  ]);
  sight(b,kit,[0.205,neck+0.089,0],0.239,kit.armor2);
  castShell(b,kit.armor,[0,neck,0],[1,1,1],[
    [-0.167,0.108,0.17,0.118],[-0.061,0.193,0.292,0.185],
    [0.143,0.198,0.289,0.212],[0.325,0.188,0.217,0.139],
  ],4.2);
  antenna(b,kit,-0.075,neck+0.206,0.156,0.254,0.006,[-0.17,0,0.05]);
  // Spread the shoulder axle. Upper arms slope back to an elbow, then gauntlets
  // come forward to the wrist hardpoints. Fingers curl under each receiver.
  const wrists = new Map<number, number>();
  both(s => {
    const i = s < 0 ? 1 : 2;
    const m = mounts.find(q => q.i === i);
    const ax = m?.x ?? 0.26, az = m?.z ?? s * 0.68;
    const sh: V3 = [-0.055, shoulder, s * 0.593], el: V3 = [-0.149, hip + 0.191, az];
    b.strut(kit.joint, [-0.04, shoulder, s * 0.285], sh, 0.127, 0.147, 12);
    const w = Math.max(0.272, (m?.r ?? 0.15) * 1.29);
    const top = mechArmHS(b, kit, s, sh, el, [ax - 0.11, hip + 0.065, az], 0.604, w, 0.262, 0.189, true);
    wrists.set(i, top);
    castShell(b,kit.armor2,[0,shoulder,0],[1,1,s],[
      [-0.357,-0.089,0.146,0.095,0.531],[-0.216,-0.141,0.221,0.185,0.634],
      [0.033,-0.175,0.183,0.228,0.649],[0.197,-0.204,0.077,0.17,0.675],
      [0.276,-0.139,-0.022,0.106,0.692],
    ],4.4);
    armorPlate(b,kit,kit.armor,frame([0.066,shoulder+0.046,s*0.857],[0.37,0.34,s]),
      trapP(0.405,0.214,0.312,0.042),0.037);
    jointDrum(b,kit,[-0.081,shoulder-0.086,s*0.849],0.116,0.085,'z');
    intercooler(b,kit,-0.087,shoulder+0.155,s*0.612,0.367,0.245,0.088);
    piston(b, kit, [-0.2, shoulder - 0.048, s*0.68], [-0.23, el[1], az], 0.034, 0.65, true);
    cableBundle(b, kit, [-0.28, shoulder, s*0.505], [-0.38, hip+0.53, s*0.26], 0.018, [0, 1, 0], 2, 0.08);
    // Lower hip plates protect the waist actuators without locking the thighs.
    armorPlate(b, kit, kit.armor, frame([0, hip+0.02, s*0.296], [0.14, 0.32, s]),
      trapP(0.34, 0.235, 0.29, 0.046), 0.051);
    b.cylb(kit.joint, 0.049, 0.055, 0.008, [0.038, hip+0.056, s*0.33], s > 0 ? 'z' : '-z', 12);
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
    seat: m => ({ y: m.i === 0 ? y : armSeat(b, kit, m, wrists.get(m.i)!), socket: true }),
  };
}

// ---- Needle Frame (mantis): lean predator ------------------------------------------------------------------------------
// A praying-mantis gunship, one cell wide with both guns on its centre line: a long thorax thrust forward of the hips,
// the main gun slung low under a small wedge head (a V of hot eyes) and clasped by two raptorial forelimbs with hooked
// scythe blades; behind the shoulders the back rises into a flaring hump whose crown cradles the second gun between two
// tall swept blade fins; the segmented abdomen with its stinger (static) trails behind the hips.
function needle(c: ChassisCtx): ChassisOut {
  const { b, kit, W, L, stance } = c;
  const k = Math.min(W, L / 2); // authored for the 1 x 2 frame
  const biped = stance.legs === 'biped', spider = stance.legs === 'spider';
  let P: number, hips: Hip[] | undefined;
  if (biped) {
    const hy = stance.hipY, t = stance.thick;
    block(b, kit.mech, -0.12 * k, hy - t * 0.9, 0, 0.26 * k, 0.24 * k, t * 0.9 + 0.1 * k, { top: [0.86, 1.0], ch: 0.06 * k, bev: 0.012 * k });
    both((s) => jointDrum(b, kit, [-0.12 * k, hy, s * 0.13 * k], t * 0.75, 0.06 * k, 'z'));
    hips = ([-1, 1] as const).map((s) => ({ p: [-0.12 * k, hy, s * 0.17 * k] as V3, side: s, t: t * 1.063, foot: [(-0.074 + s*0.137)*k, 0, s*0.344*k] as V3, phase: s > 0 ? Math.PI : 0 }));
    P = hy + 0.13 * k;
  } else if (spider) {
    const hy = stance.hipY, t = stance.thick;
    block(b, kit.mech, -0.14 * k, hy - t * 1.2, 0, 0.5 * k, 0.26 * k, t * 2.2, { top: [0.86, 0.86], ch: 0.08 * k, bev: 0.012 * k });
    hips = [];
    for (const [hx, fx, fz, ph] of [[0.0, 0.4, 0.62, 0], [-0.3, -0.66, 0.56, Math.PI]] as [number, number, number, number][]) for (const s of [-1, 1] as const) {
      hips.push({ p: [hx * k, hy, s * 0.12 * k], side: s, t, foot: [fx * k, 0, s * fz * k], phase: ph + (s > 0 ? Math.PI : 0) });
    }
    P = hy + t * 1.0 + 0.08 * k;
  } else {
    // hover: a dark keel over the lift fans
    P = stance.y0 + 0.24 * k;
    block(b, kit.mech, -0.2 * k, stance.y0, 0, 0.9 * k, 0.3 * k, P - 0.04 * k - stance.y0, { top: [0.9, 0.9], ch: 0.08 * k, bev: 0.015 * k });
  }
  const at: V3 = [-0.1 * k, P, 0];
  const wb = P - 0.1 * k;
  cage(b, kit, at[0], wb, 0, 0.08 * k, 0.1 * k, 8);
  // ---- abdomen (static): three tapering armoured segments trailing back from the hips, dark gaps, glow between them
  const ay = P - 0.02 * k;
  const seg: [number, number, number, number, number][] = [[-0.3, 0.2, 0.24, ay + 0.02 * k, 0.15], [-0.52, 0.2, 0.2, ay + 0.04 * k, 0.13], [-0.74, 0.18, 0.15, ay + 0.03 * k, 0.1]];
  for (const [x, l, w, y, h] of seg) {
    block(b, kit.mech, x * k, y - h * 0.55 * k, 0, l * 1.05 * k, w * 0.8 * k, h * 0.8 * k, { ch: 0.04 * k, bev: 0.01 * k });
    block(b, kit.armor, x * k, y - h * 0.3 * k, 0, l * k, w * k, h * k, { top: [0.8, 0.62], shift: [-0.02 * k, 0], ch: 0.05 * k, bev: 0.015 * k, bot: 0.01 * k });
    pbox(b, kit.shell, l * 0.6 * k, 0.012 * k, w * 0.35 * k, x * k - 0.01 * k, y + h * 0.7 * k + 0.004 * k, 0);
  }
  for (const x of [-0.41, -0.63]) pbox(b, kit.plasma, 0.025 * k, 0.07 * k, 0.12 * k, x * k, ay + 0.02 * k, 0);
  // stinger: a dark spike out of the last segment, hot tip
  b.strut(kit.mech, [-0.82 * k, ay + 0.06 * k, 0], [-0.98 * k, ay + 0.16 * k, 0], 0.035 * k, 0.01 * k, 6);
  pbox(b, kit.hot, 0.02 * k, 0.02 * k, 0.02 * k, -0.95 * k, ay + 0.14 * k, 0);

  const build = (t: Bld, heroR: number, podR: number[]): V3[] => {
    const r1 = podR[0] ?? 0.375;
    // the main gun is slung under the head, clasped by the raptorial forelimbs; the second gun rides a raised dorsal
    // saddle over the shoulders. Both on the centre line: the frame stays one cell wide.
    const gx = 0.46 * k, gy = -0.02 * k, gz = 0;
    const dx = -0.24 * k, dy = 0.34 * k, dtop = dy + r1 * 0.4;
    // ---- thorax: a long narrow dark core leaning forward, layered team shells, glowing spine slit
    t.cylb(kit.mech, 0.1 * k, 0.04 * k, 0.008 * k, [0, 0, 0], 'y', 10);
    beam(t, kit.mech, [-0.2 * k, 0.12 * k, 0], [0.36 * k, 0.16 * k, 0], 0.22 * k, 0.2 * k);
    block(t, kit.armor, 0.02 * k, 0.06 * k, 0, 0.5 * k, 0.32 * k, 0.24 * k, { top: [0.66, 0.6], shift: [-0.04 * k, 0], ch: 0.08 * k, bev: 0.018 * k, bot: 0.012 * k, mid: [[0.4, 1.02, 1.06]] });
    block(t, kit.armor2, 0.24 * k, 0.16 * k, 0, 0.24 * k, 0.24 * k, 0.12 * k, { top: [0.6, 0.7], shift: [0.04 * k, 0], ch: 0.05 * k, bev: 0.012 * k });
    pbox(t, kit.plasma, 0.16 * k, 0.025 * k, 0.03 * k, 0.12 * k, 0.29 * k, 0, [0, 0, -0.2]);
    // ---- head: low triangular wedge over the gun, a V of hot eyes, mandible blades either side of the barrel
    const hx = 0.54 * k, hY = gy + Math.max(0.17 * k, heroR * 0.5);
    block(t, kit.mech, hx - 0.12 * k, hY - 0.02 * k, 0, 0.2 * k, 0.16 * k, 0.1 * k, { ch: 0.03 * k, bev: 0.01 * k });
    block(t, kit.armor, hx, hY, 0, 0.26 * k, 0.24 * k, 0.12 * k, { top: [0.3, 0.55], shift: [0.08 * k, 0], ch: 0.07 * k, bev: 0.012 * k, bot: 0.008 * k });
    block(t, kit.armor2, hx - 0.06 * k, hY + 0.1 * k, 0, 0.2 * k, 0.2 * k, 0.05 * k, { top: [0.4, 0.6], shift: [0.06 * k, 0], ch: 0.05 * k, bev: 0.01 * k });
    both((sd) => {
      pbox(t, kit.hot, 0.014 * k, 0.02 * k, 0.07 * k, hx + 0.11 * k, hY + 0.08 * k, sd * 0.04 * k, [0, sd * 0.55, -sd * 0.45]);
      t.strut(kit.joint, [hx + 0.06 * k, hY + 0.01 * k, sd * 0.1 * k], [hx + 0.24 * k, hY - 0.06 * k, sd * 0.06 * k], 0.016 * k, 0.004 * k, 5);
    });
    // ---- raptorial forelimbs: shoulder drums at the thorax front, the upper limb dropping to an elbow beside the gun,
    // the forearm clasping the gun's flank, a hooked scythe blade hanging forward under it
    both((sd) => {
      const cz = sd * (Math.max(0.12 * k, heroR * 0.36) + 0.06 * k);
      const sh: V3 = [0.22 * k, 0.12 * k, sd * 0.17 * k], el: V3 = [gx - 0.22 * k, gy - 0.02 * k, cz];
      jointDrum(t, kit, sh, 0.07 * k, 0.08 * k, 'z');
      beam(t, kit.mech, sh, el, 0.07 * k, 0.08 * k, [0, 0, sd]);
      armorPlate(t, kit, kit.armor, frame([(sh[0] + el[0]) / 2, (sh[1] + el[1]) / 2, (sh[2] + el[2]) / 2 + sd * 0.045 * k], [0, 0, sd], [el[0] - sh[0], el[1] - sh[1], 0]), rectP(0.2 * k, 0.1 * k, 0.02 * k), 0.02 * k, { standoff: 0.008 * k });
      jointDrum(t, kit, el, 0.055 * k, 0.1 * k, 'z');
      beam(t, kit.armor2, el, [gx + 0.12 * k, gy - 0.04 * k, cz], 0.07 * k, 0.09 * k, [0, 1, 0]);
      fin(t, kit.shell, [[gx - 0.14 * k, gy - 0.08 * k], [gx + 0.14 * k, gy - 0.08 * k], [gx + 0.3 * k, gy - 0.2 * k], [gx + 0.28 * k, gy - 0.34 * k], [gx + 0.2 * k, gy - 0.2 * k], [gx - 0.06 * k, gy - 0.14 * k]], cz + sd * 0.012 * k - 0.0125 * k, 0.025 * k);
      pbox(t, kit.glow, 0.14 * k, 0.014 * k, 0.012 * k, gx - 0.02 * k, gy - 0.04 * k, cz + sd * 0.04 * k);
    });
    // ---- hunched back: the thorax rises behind the shoulders into a flaring armoured hump (wider at the top than at
    // its root) whose crown is the cradle the second gun's ring is sunk into; dark flank plates over glowing slots
    block(t, kit.mech, dx + 0.02 * k, 0.06 * k, 0, 0.44 * k, 0.26 * k, dtop - 0.12 * k, { top: [1.1, 1.8], shift: [-0.02 * k, 0], ch: 0.06 * k, bev: 0.012 * k });
    block(t, kit.armor, dx, 0.12 * k, 0, 0.52 * k, 0.34 * k, dtop - 0.12 * k, { top: [1.16, r1 * 1.66 / (0.34 * k)], shift: [-0.06 * k, 0], ch: 0.1 * k, bev: 0.02 * k, bot: 0.012 * k, mid: [[0.4, 1.12, 1.5], [0.75, 1.2, 1.86]] });
    // bone keel plate down the hump's front slope, dark louvres either side
    armorPlate(t, kit, kit.shell, frame([dx + 0.27 * k, (0.12 * k + dtop) / 2 + 0.02 * k, 0], [0.9, 0.3, 0], [0, 1, 0]), trapP(dtop - 0.22 * k, 0.1 * k, 0.16 * k, 0.02 * k), 0.02 * k, { standoff: 0.01 * k });

    pbox(t, kit.plasma, 0.025 * k, 0.04 * k, 0.24 * k, dx + 0.34 * k, dtop - 0.08 * k, 0, [0, 0, 0.5]);
    both((sd) => {
      const F = frame([dx - 0.04 * k, 0.24 * k, sd * 0.24 * k], [0, -0.35, sd], XA);
      pbox(t, kit.plasma, 0.3 * k, 0.03 * k, 0.012 * k, dx - 0.04 * k, 0.24 * k, sd * 0.215 * k, [sd * 0.35, 0, 0]);
      armorPlate(t, kit, kit.armor2, F, trapP(0.44 * k, 0.1 * k, 0.12 * k, 0.025 * k), 0.022 * k, { standoff: 0.012 * k, gap: 0.012 * k });
    });

    // The hips preload the paired scythes through outboard return springs.
    both(sd => {
      const z = sd * (r1*0.78);
      jointDrum(t, kit, [dx, dtop-0.086*k, z], 0.098*k, 0.134*k, 'z');
      piston(t, kit, [dx-0.32*k, dtop+0.116*k, z], [dx+0.16*k, dtop-0.12*k, z], 0.029*k, 0.6, true);
      armorPlate(t, kit, kit.armor, frame([0.135*k, 0.239*k, sd*0.13*k], [0, 0.52, sd]),
        trapP(0.375*k, 0.135*k, 0.206*k, 0.029*k), 0.038*k);
      cableBundle(t, kit, [dx, 0.23*k, sd*0.21*k], [0.265*k, 0.124*k, sd*0.19*k], 0.014*k, [0, 1, 0], 2, 0.054);
    });
    if (!podR.length) intercooler(t, kit, dx, dtop-0.02*k, 0, 0.5*k, 0.44*k, 0.14*k);
    // Folded radiator packs straddle the dorsal bearing.
    both(sd => {
      const fz = sd * (r1*0.83 + 0.015*k);
      castShell(t,kit.armor2,[dx,dtop,fz],[k,k,sd*k],[
        [-0.493,-0.019,0.08,0.042],[-0.354,-0.138,0.122,0.085],
        [-0.116,-0.224,0.046,0.105],[0.156,-0.193,-0.037,0.055],
      ],4.12);
      intercooler(t,kit,dx-0.289*k,dtop+0.069*k,fz,0.274*k,0.142*k,0.075*k);
      piston(t,kit,[dx-0.232*k,dtop-0.04*k,fz],[0.21*k,0.091*k,sd*0.212*k],0.027*k,0.51,true);
    });
    return [[gx, gy, gz], [dx, dy, 0]];
  };
  return torsoOut(c, at, build, P + 0.45 * k, {
    hips,
    deckAt: (x, z) => (Math.abs(z) < 0.15 * k && x > -0.8 * k && x < 0.4 * k ? P : -1),
  });
}

// ---- Orbwalker (arachnid) ---------------------------------------------------------------------------------------------
// War Robots Raijin: an armoured orb cockpit on a four-legged hub; the orb twists with its two medium guns slung on
// armoured shoulder sockets at its flanks. Dark core sphere under a team crown and a heavy hooded cowl running front to
// back, a bone chin bowl, a glowing core seam round the equator, a dark visor slot with three hot eyes, a caged power
// node on the back.
function orbwalker(c: ChassisCtx): ChassisOut {
  const { b, kit, W, L, stance, S } = c;
  const u = Math.min(L, W) / 2;
  const fine = fineFor(S);
  const biped = stance.legs === 'biped', spider = stance.legs === 'spider';
  let P: number, hips: Hip[] | undefined;
  if (spider) {
    const hy = stance.hipY, t = stance.thick;
    // leg hub: dark octagonal drum, team hip housings at the four corners, a glowing belly core
    block(b, kit.mech, 0, hy - t * 1.6, 0, 0.82 * u, 0.82 * u, t * 3.0, { top: [0.84, 0.84], ch: 0.24 * u, bev: 0.02 * u, bot: 0.03 * u });
    b.cyl(kit.plasma, 0.16 * u, 0.12 * u, 0.04 * u, [0, hy - t * 1.6 - 0.035 * u, 0], 'y', 10);
    hips = [];
    for (const [sx, ph] of [[1, 0], [-1, Math.PI]] as [number, number][]) for (const s of [-1, 1] as const) {
      const p: V3 = [sx * 0.32 * u, hy + 0.08 * u, s * 0.32 * u];
      hips.push({ p, side: s, t: t * 1.245, foot: [sx * 1.167 * u, 0, s * 1.19 * u], phase: ph + (s > 0 ? Math.PI : 0) });

      const a = Math.atan2(s, sx);
      b.g(new THREE.BoxGeometry(0.26 * u, t * 2.4, 0.2 * u), kit.armor, new THREE.Matrix4().makeRotationY(-a).setPosition(sx * 0.28 * u, hy, s * 0.28 * u));
      pbox(b, kit.glow, 0.02 * u, t * 0.4, 0.12 * u, sx * 0.37 * u, hy + t * 0.6, s * 0.37 * u, [0, -a, 0]);
    }
    P = hy + t * 1.4 + 0.06 * u;
  } else if (biped) {
    const hy = stance.hipY, t = stance.thick;
    block(b, kit.mech, -0.04 * u, hy - t, 0, 0.42 * u, 0.5 * u, t + 0.1 * u, { top: [0.86, 1.0], ch: 0.08 * u, bev: 0.02 * u });
    both((s) => jointDrum(b, kit, [-0.04 * u, hy, s * 0.26 * u], t * 0.8, 0.1 * u, 'z'));
    hips = ([-1, 1] as const).map((s) => ({ p: [-0.04 * u, hy, s * 0.34 * u] as V3, side: s, t, foot: [-0.02 * u, 0, s * 0.4 * u] as V3, phase: s > 0 ? Math.PI : 0 }));
    P = hy + 0.16 * u;
  } else {
    P = stance.y0 + 0.3 * u;
    block(b, kit.mech, 0, stance.y0 - 0.02, 0, 0.72 * u, 0.72 * u, P - 0.1 * u - stance.y0 + 0.02, { top: [0.86, 0.86], ch: 0.2 * u, bev: 0.02 * u });
  }
  const at: V3 = [0, P, 0];
  cage(b, kit, 0, P - 0.12 * u, 0, 0.2 * u, 0.12 * u, 10);

  const build = (t: Bld, heroR: number, podR: number[]): V3[] => {
    const r2 = podR[0] ?? heroR;
    // orb: an ellipsoid, narrow across (the guns sit close at its flanks)
    const rx = 0.894 * u, ry = 0.497 * u, rz = 0.544 * u, oy = 0.562 * u;
    const O: V3 = [0, oy, 0];
    // gun trunnions on the flanks a little above the equator
    const gz = rz + Math.max(heroR, r2) * 0.66, gy = oy - 0.24 * u, gx = 0.06 * u;
    // neck swivel + dark core sphere
    t.cylb(kit.joint, 0.24 * u, 0.06 * u, 0.01 * u, [0, 0, 0], 'y', 16);
    t.cyl(kit.mech, 0.2 * u, 0.26 * u, oy - ry * 0.7, [0, 0.04 * u, 0], 'y', 12);
    orbBand(t, kit.mech, O, rx * 0.97, ry * 0.97, rz * 0.97, -Math.PI / 2, Math.PI / 2, 0.15, 10, 20);
    // bone chin bowl, team mid band (cut at the visor), the crown
    orbBand(t, kit.shell, O, rx, ry, rz, -1.25, -0.5, 0.1, 4, 20);
    orbBand(t, kit.armor2, O, rx * 1.01, ry, rz * 1.01, -0.42, -0.08, 0.1, 3, 20);
    orbBand(t, kit.armor2, O, rx * 1.02, ry * 1.01, rz * 1.02, 0.2, 1.1, 0.12, 5, 20);
    // glowing core seam round the equator (seen through the gap between the bands)
    orbBand(t, kit.glow, O, rx * 0.99, ry * 0.99, rz * 0.99, 0.0, 0.1, 0.05, 2, 20);

    // the cowl: a heavy team hood arching over the crown from brow to tail, wider than the crown, bone stripe on it
    const cowl = (w: number, lift: number, mat: MatLike, a0: number, a1: number, th: number) => {
      const rows: V3[][] = [];
      for (let i = 0; i <= 7; i++) {
        const a = a0 + ((a1 - a0) * i) / 7;
        const x = Math.cos(a) * (rx + lift), y = oy + Math.sin(a) * (ry + lift);
        rows.push([[x, y, -w], [x, y, w]]);
      }
      t.g(shellGeo(rows, th, (q) => { const d: V3 = [O[0] - q[0], O[1] - q[1], -q[2] * 0.4]; const l = Math.hypot(d[0], d[1], d[2]) || 1; return [d[0] / l, d[1] / l, d[2] / l]; }), mat);
    };
    cowl(0.38 * u, 0.04 * u, kit.armor, 0.26, 2.95, 0.08 * u);
    cowl(0.09 * u, 0.13 * u, kit.shell, 0.6, 2.6, 0.025 * u);
    // flank vents on the crown either side of the cowl: dark louvres over a glowing slot
    both((sd) => {
      const F = frame([-0.12 * u, oy + ry * 0.62, sd * rz * 0.68], [0, 0.55, sd], XA);
      t.g(new THREE.BoxGeometry(0.36 * u, 0.02 * u, 0.05 * u), kit.plasma, F);
      for (const f of [-0.12, 0, 0.12]) t.g(new THREE.BoxGeometry(0.03 * u, 0.04 * u, 0.07 * u), kit.mech, F.clone().multiply(new THREE.Matrix4().makeTranslation(f * u, 0.012 * u, 0)));
    });
    // Concentric braces tie the optical blister into the gimbal. The
    // unarmed flank takes a thermal exchange pod instead of an empty plate.
    for (const s of [-1, 1]) {
      for (const [a0, a1] of [[0.42, 1.1], [1.14, 1.82], [1.86, 2.55]]) {
        const a = (a0+a1)*0.5;
        const F = frame([Math.cos(a)*rx*0.86, oy + Math.sin(a)*ry*0.86, s*rz*0.48],
          [Math.cos(a), Math.sin(a), s*0.61], [Math.sin(a), -Math.cos(a), 0]);
        plateStack(t, kit, kit.armor, F, trapP(0.438*u, 0.29*u, 0.36*u, 0.052*u),
          [{ inset: 0, thick: 0.051*u }, { inset: 0.032*u, thick: 0.025*u, mat: kit.shell }]);
      }
    }
    director(t, kit, 0.42*u, oy + 0.545*u, 0, 0.125*u);
    if (!podR.length) {
      const deck = gy - r2*0.11;
      intercooler(t, kit, gx, deck, -gz, 1.66*r2, 1.28*r2, 0.63*r2);
      for (const s of [-1, 1]) hose(t, kit, [gx-0.48*r2, deck, -gz+s*0.6*r2],
        [-rx*0.89, oy-0.15*u, -rz*0.36], 0.037*u, 0.16);
    }
    // visor: a dark slot across the face under the brow, three hot eyes in a triangle, brow lip
    orbBand(t, kit.mech, O, rx * 1.025, ry * 1.0, rz * 1.025, 0.02, 0.17, 0.08, 2, 20);
    // Flank stiffeners and a separate optical prow bridge the
    // pressure vessel to its widely spaced hardpoints.
    both(s => castShell(t,kit.armor2,[0,oy,0],[u,u,s*u],[
      [-1.006,0.004,0.127,0.078,0.216],[-0.656,-0.093,0.238,0.142,0.454],
      [0.113,-0.046,0.271,0.186,0.471],[0.575,-0.04,0.179,0.176,0.373],
      [0.963,-0.1,0.051,0.092,0.162],
    ],4.16));
    sight(t,kit,[0.887*u,oy-0.047*u,0],0.321*u,kit.armor);
    // a V of hot slits under the cowl's brow, a lamp eye at its point
    both((sd) => pbox(t, kit.hot, 0.03 * u, 0.026 * u, 0.15 * u, rx * 1.0, oy + 0.09 * u, sd * 0.09 * u, [0, sd * 0.5, -sd * 0.38]));
    t.cyl(kit.lamp, 0.028 * u, 0.028 * u, 0.03 * u, [rx * 1.005, oy + 0.03 * u, 0], 'x', 8);

    // back armour: a stack of team plates down the orb's rear under the cowl's tail, glowing vent slots between them
    for (const [a, w, mat] of [[2.75, 0.5, kit.armor2], [3.05, 0.42, kit.armor]] as [number, number, MatLike][]) {
      const F = frame([Math.cos(a) * rx * 1.0, oy + Math.sin(a) * ry * 1.0, 0], [Math.cos(a) / rx, Math.sin(a) / ry, 0], [0, 0, 1]);
      armorPlate(t, kit, mat, F, trapP(w * u, 0.16 * u, 0.18 * u, 0.04 * u), 0.04 * u, { standoff: 0.015 * u });
    }
    both((sd) => pbox(t, kit.plasma, 0.02 * u, 0.12 * u, 0.04 * u, -rx * 0.98, oy + 0.1 * u, sd * 0.2 * u));
    // caged power node on the back of the orb, feed hoses
    const bx = -rx * 0.95;

    t.cylb(kit.mech, 0.17 * u, 0.12 * u, 0.02 * u, [bx + 0.03 * u, oy - 0.05 * u, 0], '-x', 12);
    cage(t, kit, bx - 0.12 * u, oy - 0.22 * u, 0, 0.11 * u, 0.3 * u, 8);
    if (fine) both((sd) => hose(t, kit, [bx - 0.05 * u, oy - 0.2 * u, sd * 0.1 * u], [-rx * 0.6, oy - 0.38 * u, sd * 0.25 * u], 0.016 * u, 0.1));
    // ---- shoulder sockets: a joint drum through the flank, a dark pylon out to an armoured cradle under each gun. The
    // pod's turret ring is sunk into its cradle (only the lip shows); the hero gets the same lip, so both sit alike
    both((sd) => {
      const r = sd > 0 ? heroR : r2, ct = gy - r * 0.11, cz = sd * gz;
      jointDrum(t, kit, [-0.04 * u, gy - 0.16 * u, sd * (rz * 0.9)], 0.18 * u, 0.18 * u, 'z');
      block(t, kit.mech, -0.04 * u, ct - r * 0.5, sd * (rz + 0.1 * u), 0.56 * u, 0.36 * u, r * 0.36, { top: [0.9, 0.9], ch: 0.08 * u, bev: 0.012 * u });
      // the shoulder: one solid team mass tapering up from a broad root to the cradle top (the ring sunk into it)
      block(t, kit.armor2, gx - 0.06 * u, ct - r * 0.46, cz - sd * r * 0.04, r * 1.86, r * 1.86, r * 0.46, { top: [0.92, 0.92], shift: [0.02 * u, sd * r * 0.04], ch: r * 0.5, bev: 0.02 * u, bot: 0.03 * u });
      block(t, kit.mech, gx - 0.08 * u, ct - r * 0.62, cz - sd * r * 0.1, r * 1.4, r * 1.3, r * 0.18, { ch: r * 0.4, bev: 0.008 * u });



      // outer cheek: team plate down the cradle's outer face, glow strip under its lip
      armorPlate(t, kit, kit.armor, frame([gx - 0.08 * u, ct - r * 0.24, cz + sd * r * 0.84], [0, 0.0, sd], XA), trapP(r * 1.3, r * 0.3, r * 0.36, 0.03 * u), 0.03 * u, { standoff: 0.012 * u });
      pbox(t, kit.glow, r * 0.9, 0.022 * u, 0.012 * u, gx - 0.08 * u, ct - r * 0.42, cz + sd * (r * 0.87 + 0.01 * u));
      // swept armour fin raking back off the cradle
      fin(t, kit.armor, [[gx - r * 0.5, ct - 0.02 * u], [gx - r * 0.9, ct - 0.02 * u], [gx - r * 1.4, ct + r * 0.32], [gx - r * 1.1, ct + r * 0.2]], cz + sd * r * 0.62 - 0.0125 * u, 0.025 * u);
    });
    t.lathe(kit.trim, [[0, 0], [heroR * 0.8, 0], [heroR * 0.8, heroR * 0.2], [heroR * 0.74, heroR * 0.24], [0, heroR * 0.24]], [gx, gy - heroR * 0.12, gz], 'y', 16);
    return [[gx, gy, gz], [gx, gy - r2 * 0.36, -gz]];

  };
  return torsoOut(c, at, build, P + 1.1 * u, {
    hips,
    deckAt: (x, z) => (Math.abs(x) < 0.4 * u && Math.abs(z) < 0.4 * u ? P : -1),
  });
}

registerChassis('mech', strider);
registerChassis('mantis', needle);
registerChassis('arachnid', orbwalker);
registerTorso(['mantis', 'arachnid']);
