import { grille } from './hs-kit-vehicles.ts';
import { mantle } from './capital.ts';
import { castShell, sight } from './vehicle-fittings.ts';
import { intercooler } from './field-kit.ts';
// The Strider and Warlord carry independently aimed weapons on shoulder and
// wrist bearings. Mantis and Arachnid turn their torsos with the main gun.
import { wristRing } from './creatures.ts';
import * as THREE from 'three';
import type { V3 } from '../geo.ts';
import type { Kit } from '../materials.ts';
import { mtx, type MatLike } from '../geo.ts';
import { Bld, ellRing } from '../geo.ts';
import { registerChassis, registerTorso, type ChassisCtx, type ChassisOut, type Hip, type MountSpec } from './registry.ts';
import { beam, block, both, collar, glow, sensor } from './shapes.ts';
import { antenna, armorPlate, cableBundle, fineFor, frame, frameLimb, hose, jointDrum, piston, recessPanel, rectP, trapP } from './hs-kit.ts';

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

const pbox = (b: Bld, mat: MatLike, w: number, h: number, d: number, x: number, y: number, z: number, rot?: V3) => b.g(new THREE.BoxGeometry(w, h, d), mat, mtx([x, y, z], rot));


/** Splined slewing bearing. */
function cage(b: Bld, kit: Kit, x: number, y: number, z: number, r: number, h: number, n: number): void {
  b.cyl(kit.joint, r * 0.8, r * 0.8, h, [x, y+h*0.5, z], 'y', Math.max(8, n));
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    b.g(new THREE.BoxGeometry(r * 0.34, h, ((Math.PI * 2 * r) / n) * 0.5), kit.mech, new THREE.Matrix4().makeRotationY(-a).setPosition(x + Math.cos(a) * r * 0.88, y + h / 2, z + Math.sin(a) * r * 0.88));
  }
  for (const yy of [y - r * 0.05, y + h - r * 0.08]) b.cylb(kit.mech, r * 1.04, r * 0.13, r * 0.04, [x, yy, z], 'y', Math.max(8, n));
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
  const shoulder = hip + 0.748, neck = hip + 0.878;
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
  b.cylb(kit.joint,0.143,0.233,0.016,[0.068,neck-0.131,0],'y',16);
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
  // Split vector pack. The aft pods sit behind the shoulder line so
  // the arms can swing independently of the thrust gimbals.
  both(s => {
    const clear = mounts.some(m => m.i === 0) && s < 0;
    const h = hip - (clear ? .24 : 0);
    beam(b, kit.joint, [-.24, hip+.59, s*.18], [-.56, h+.76, s*.41], .18, .23);
    mantle(b, kit.armor2, [[-.9,.65,.5,.103,.104],[-.79,.825,.46,.276,.165],
      [-.55,.87,.38,.347,.178],[-.37,.856,.312,.192,.121]],1,h,s);
    mantle(b, kit.armor, [[-.836,.98,.481,.062,.104],[-.68,1.131,.445,.12,.156],
      [-.556,1.16,.38,.097,.148],[-.37,.974,.315,.067,.103]],1,h,s);
    b.cyl(kit.joint,.123,.15,.201,[-.754,h+.554,s*.46],'y',18);
    b.cylb(kit.trim,.116,.024,.004,[-.754,h+.447,s*.46],'y',18);
    grille(b,kit,frame([-.714,h+.886,s*.61],[0,.18,s]),.214,.248,.03,6);
    cableBundle(b,kit,[-.754,h+.537,s*.345],[-.22,hip+.422,s*.202],.016,[0,0,1],2,.128);
    if (!clear) {
      mantle(b,kit.armor,[[-.401,.894,.713,.041,.094],[-.198,.963,.74,.108,.223],
        [.021,.908,.721,.108,.206],[.221,.737,.726,.054,.152]],1,hip,s);
      armorPlate(b,kit,kit.shell,frame([-.121,hip+.79,s*.918],[0,.32,s], [1,-.24,0]),
        trapP(.376,.302,.201,.054),.053,{standoff:.009});
    }
  });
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
  cage(b, kit, at[0], wb, 0, 0.159 * k, 0.1 * k, 16);
  // A compact breaching rig. A fork under each cutter takes the torque
  // back into the same transverse shaft above the hip differential.
  const build = (t: Bld, heroR: number, podR: number[]): V3[] => {
    const paired = podR.length > 0;
    const spread = paired ? Math.max(.405*k, heroR*1.04) : 0;
    const x = .39*k, y = .31*k;
    t.cylb(kit.joint,.205*k,.116*k,.014*k,[0,-.034*k,0],'y',20);
    mantle(t,kit.mech,[[-.68,.27,0,.14,.19],[-.45,.29,0,.24,.27],
      [.01,.26,0,.26,.29],[.34,.17,0,.115,.2]],k);
    mantle(t,kit.armor,[[-.59,.443,0,.103,.233],[-.24,.502,0,.151,.321],
      [.036,.46,0,.133,.25],[.287,.343,0,.045,.146]],k);
    intercooler(t,kit,-.426*k,.593*k,0,.326*k,.34*k,.075*k,true);
    sight(t,kit,[.066*k,.536*k,0],.136*k);
    both(side => {
      const z = side * (paired ? spread : .235*k);
      jointDrum(t,kit,[-.102*k,.323*k,z],.155*k,.201*k,'z');
      beam(t,kit.mech,[-.131*k,.268*k,0],[-.1*k,.328*k,z],.154*k,.16*k);
      const edge = z/k*side;
      mantle(t,kit.armor,[[-.31,.386,edge,.063,.098],[-.129,.36,edge,.145,.139],
        [.131,.205,edge,.115,.117],[.505,.102,edge,.044,.075]],k,0,side);
      piston(t,kit,[-.182*k,.12*k,z],[.428*k,.088*k,z],.046*k,.57,true);
    });
    // The cutting head reacts against a rearward pair of gas springs.
    // Separate fork cheeks leave daylight either side of the gearbox.
    both(s => {
      const edge = paired ? spread/k : .235;
      const pos = (x:number,y:number,z:number): V3 => [x*k,y*k,s*z*k];
      mantle(t,kit.armor2,[[-1.081,.607,.53,.061,.068],[-.912,.579,.479,.161,.128],
        [-.527,.454,.379,.163,.149],[-.213,.332,edge,.085,.111]],k,0,s);
      mantle(t,kit.armor,[[-1.043,.721,.532,.042,.073],[-.808,.724,.452,.091,.137],
        [-.594,.633,.363,.093,.132],[-.361,.503,.235,.05,.11]],k,0,s);
      piston(t,kit,pos(-.87,.507,.553),pos(-.096,.311,edge+.115),.049*k,.6,fineFor(c.S));
      t.cylb(kit.joint,.093*k,.151*k,.012*k,pos(-1.123,.612,.524),'x',16);
      t.cylb(kit.mech,.061*k,.018*k,.003*k,pos(-1.129,.612,.524),'x',16);
      grille(t,kit,frame(pos(-.829,.789,.454),[.31,1,.1*s],[1,0,-.33*s]),.216*k,.142*k,.034*k,4);
      if (fineFor(c.S)) {
        cableBundle(t,kit,pos(-.782,.482,.437),pos(-.357,.173,.224),.021*k,[0,0,1],2,.113*k);
      }
      armorPlate(t,kit,kit.shell,frame(pos(-.134,.389,edge+.116),[0,.21,s],[1,-.596,0]),
        trapP(.337*k,.204*k,.118*k,.045*k),.046*k);
    });
    if (paired) collar(t,kit,x,.144*k,-spread,podR[0],.052*k,20);
    return [[x,y,spread],[x,.144*k,-spread]];
  };
  return torsoOut(c, at, build, P + 0.45 * k, {
    hips,
    deckAt: (x, z) => (Math.abs(z) < 0.15 * k && x > -0.8 * k && x < 0.4 * k ? P : -1),
  });
}

// Quadruped weapons carrier with a central bearing, two outboard
// magazines and a forward sight isolated from the moving receiver.
function outrider(c: ChassisCtx): ChassisOut {
  const { b, kit, W, L, stance, S } = c;
  const u = Math.min(L, W) / 2;
  const fine = fineFor(S);
  const biped = stance.legs === 'biped', spider = stance.legs === 'spider';
  let P: number, hips: Hip[] | undefined;
  if (spider) {
    const hy = stance.hipY, t = stance.thick;
    // Leg hub and four corner hip drives.
    block(b, kit.mech, 0, hy - t * 1.6, 0, 0.82 * u, 0.82 * u, t * 3.0, { top: [0.84, 0.84], ch: 0.24 * u, bev: 0.02 * u, bot: 0.03 * u });
    b.cyl(kit.mech, 0.16 * u, 0.12 * u, 0.04 * u, [0, hy - t * 1.6 - 0.035 * u, 0], 'y', 10);
    hips = [];
    for (const [sx, ph] of [[1, 0], [-1, Math.PI]] as [number, number][]) for (const s of [-1, 1] as const) {
      const p: V3 = [sx * 0.32 * u, hy + 0.08 * u, s * 0.32 * u];
      hips.push({ p, side: s, t: t * 1.245, foot: [sx * 1.167 * u, 0, s * 1.39 * u], phase: ph + (s > 0 ? Math.PI : 0) });

      const a = Math.atan2(s, sx);
      b.g(new THREE.BoxGeometry(0.26 * u, t * 2.4, 0.2 * u), kit.armor, new THREE.Matrix4().makeRotationY(-a).setPosition(sx * 0.28 * u, hy, s * 0.28 * u));
      pbox(b, kit.glow, 0.02 * u, t * 0.4, 0.12 * u, sx * 0.37 * u, hy + t * 0.6, s * 0.37 * u, [0, -a, 0]);
    }
    P = hy + t * 1.4 + 0.16 * u;
    b.cylb(kit.joint,.321*u,.178*u,.017*u,[0,P-.181*u,0],'y',22);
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
    const twin = podR.length !== 0;
    const spread = twin ? Math.max(heroR,r2)*1.11 : 0;
    const base = .538*u;
    t.cylb(kit.joint,.424*u,.161*u,.021*u,[0,-.037*u,0],'y',28);
    mantle(t,kit.mech,[[-1.03,.329,0,.163,.423],[-.751,.321,0,.249,.66],
      [.237,.295,0,.221,.62],[.938,.213,0,.088,.333]],u);
    mantle(t,kit.armor,[[-.915,.441,0,.119,.531],[-.46,.445,0,.135,.627],
      [.39,.397,0,.135,.59],[1.055,.26,0,.101,.321]],u);
    both(side => {
      const z = twin ? .48 : .728;
      // Gearboxes form a pair of raked cheek plates flanking the gun bed.
      mantle(t,kit.armor2,[[-1.073,.461,z,.17,.168],[-.838,.476,z,.256,.265],
        [-.274,.383,z,.263,.288],[.553,.341,z,.173,.211],[.917,.205,z-.085,.064,.104]],u,0,side);
      mantle(t,kit.armor,[[-.895,.696,z,.065,.173],[-.679,.673,z,.126,.228],
        [-.218,.569,z,.097,.201],[.425,.406,z,.066,.172],[.816,.272,z-.056,.04,.126]],u,0,side);
      intercooler(t,kit,-.686*u,.755*u,side*z*u,.426*u,.252*u,.074*u,true);
      piston(t,kit,[-.487*u,.22*u,side*(z+.177)*u],[.611*u,.228*u,side*(z+.12)*u],.058*u,.54,fine);
      if (twin) {
        block(t,kit.mech,.004*u,.166*u,side*spread,1.227*u,.911*u,.331*u,
          {ch:.183*u,top:[.889,.87],bev:.025*u});
        collar(t,kit,0,base,side*spread,r2,.409*u,24);
      }
    });
    // Split stabilisers reach past the nose. With two guns the rails
    // move outboard of the two receivers and drop below their slides.
    both(s => {
      const z = twin ? spread/u + .392 : .867;
      const pos = (x:number,y:number,dz:number): V3 => [x*u,y*u,s*(z+dz)*u];
      mantle(t,kit.mech,[[-.093,.235,z-.211,.091,.197],[.347,.258,z,.171,.201],
        [1.065,.187,z+.106,.109,.136],[1.64,.112,z+.041,.069,.09]],u,0,s);
      mantle(t,kit.armor,[[.181,.328,z-.071,.081,.182],[.548,.365,z+.071,.153,.213],
        [.967,.347,z+.123,.131,.205],[1.374,.23,z+.08,.09,.139],[1.654,.154,z+.041,.033,.101]],u,0,s);
      mantle(t,kit.shell,[[.941,.236,z+.265,.064,.077],[1.191,.179,z+.222,.108,.097],
        [1.649,.091,z+.141,.056,.064],[1.78,.054,z+.084,.031,.038]],u,0,s);
      jointDrum(t,kit,pos(.436,.231,.212),.132*u,.127*u,'z');
      piston(t,kit,pos(.503,.198,.213),pos(1.359,.139,.197),.051*u,.641,fine);
      grille(t,kit,frame(pos(.784,.487,.113),[.093,1,0]),.319*u,.227*u,.044*u,5);
      armorPlate(t,kit,kit.armor2,frame(pos(1.263,.361,.095),[.41,1,0],[1,0,-.094*s]),
        trapP(.438*u,.238*u,.162*u,.044*u),.053*u);
      if(fine) {
        cableBundle(t,kit,pos(.306,.271,.179),[-.263*u,.28*u,s*(twin?.938:.91)*u],.022*u,[0,1,0],2,.109*u);
      }
    });
    if (!twin) collar(t,kit,0,base,0,heroR,.35*u,24);
    sight(t,kit,[.765*u,.371*u,0],.219*u);
    // On the four-legged drive the first arm is the port side, as on the live outrigger.
    const first=spider?-spread:spread;
    return [[.19*heroR,base+.46*heroR,first],[0,base,-first]];
  };
  return torsoOut(c, at, build, P + 1.1 * u, {
    hips,
    deckAt: (x, z) => (Math.abs(x) < 0.4 * u && Math.abs(z) < 0.4 * u ? P : -1),
  });
}

registerChassis('mech', strider);
registerChassis('mantis', needle);
registerChassis('arachnid', outrider);
registerTorso(['mantis', 'arachnid']);
