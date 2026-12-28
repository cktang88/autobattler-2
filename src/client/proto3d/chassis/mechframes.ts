import { raiderYoke, aegisFork, hunterPack } from './motorpool.ts';
// Light and medium carriers with dedicated mount supports.
// Raider carries paired arms on a pivoting shoulder beam. Aegis mounts
// the repair rig on an aft gantry and has a split recovery blade. Hunter
// steps the main bearing above a transverse engine and suspension pods.
// Chassis id takes precedence over the generic light.ts shape builders.

import * as THREE from 'three';
import { Bld, mtx, type MatLike, type V3 } from '../geo.ts';
import type { Kit } from '../materials.ts';
import { registerChassis, registerTorso, type ChassisCtx, type ChassisOut, type Hip, type MountSpec } from './registry.ts';
import { beam, block, both, collar } from './shapes.ts';
import { frustum, ngon } from './tanks-kit.ts';
import { antenna, armorPlate, fineFor, frame, hose, jointDrum, piston, rectP, sub, trapP } from './hs-kit.ts';
import { castShell, sight, weldedPlate } from './vehicle-fittings.ts';
import { dish, grille, facePlate, frustumPlates, ringSeat } from './hs-kit-vehicles.ts';
import { claw } from './hs-kit-organic.ts';

const XA: V3 = [1, 0, 0], ZA: V3 = [0, 0, 1];
/** plain box for small parts (12 tris) */
const pbox = (b: Bld, mat: MatLike, w: number, h: number, d: number, x: number, y: number, z: number, rot?: V3) => b.g(new THREE.BoxGeometry(w, h, d), mat, mtx([x, y, z], rot));
const heroOf = (ms: MountSpec[]) => ms.filter((m) => m.mod.kind === 'weapon').reduce<MountSpec | undefined>((a, m) => (!a || m.r > a.r ? m : a), undefined) ?? ms[0];

/** glowing core seen through a ribbed dark cage (vertical): emissive drum, n dark ribs round it, dark rims */
function coreCage(b: Bld, kit: Kit, x: number, y: number, z: number, r: number, h: number, n: number, mat: MatLike = kit.plasma): void {
  b.cyl(mat, r * 0.84, r * 0.84, h, [x, y, z], 'y', Math.max(8, n));
  const tw = ((Math.PI * 2 * r) / n) * 0.5;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    b.g(new THREE.BoxGeometry(r * 0.32, h, tw), kit.mech, new THREE.Matrix4().makeRotationY(-a).setPosition(x + Math.cos(a) * r * 0.9, y + h / 2, z + Math.sin(a) * r * 0.9));
  }
  for (const yy of [y, y + h - 0.012 * r * 10]) b.cylb(kit.mech, r * 1.04, Math.max(0.01, r * 0.12), r * 0.04, [x, yy - r * 0.02, z], 'y', Math.max(8, n));
}

/** round turret plinth (light shell drum, chamfered top) from y0 to y1, radius r */
function plinth(b: Bld, mat: MatLike, x: number, y0: number, y1: number, z: number, r: number, seg = 14): void {
  const h = y1 - y0, c = Math.min(h * 0.4, r * 0.08);
  b.lathe(mat, [[0, 0], [r * 1.02, 0], [r * 1.02, c], [r, h - c], [r - c, h], [0, h]], [x, y0, z], 'y', seg);
}

// ---- raider: hunched assault torso ------------------------------------------------------------------------------------
function raider(c: ChassisCtx): ChassisOut {
  const { b, kit, stance, L, W } = c;
  const k = Math.min(L, W); // authored at 1 x 1
  const legs = !!stance.legs;
  const y0 = stance.y0;
  const hero = heroOf(c.mounts);
  const hx = hero?.x ?? 0.06 * k, hz = hero?.z ?? 0, R = hero?.r ?? 0.35 * k;
  // torso root: on legs the pelvis sits between the hips, otherwise the torso rides a dark drive block
  const B = legs ? stance.hipY + 0.02 * k : Math.max(stance.yt, y0 + 0.1 * k);
  // waist height: a walker's torso sits right on its pelvis; a wheeled / tracked raider stands its torso up on a taller
  // glowing waist column over the drive block (a centaur, not a turret)
  const wH = legs ? 0.137 * k : 0.2 * k;
  
  // ---- lower body
  let hips: Hip[] | undefined;
  if (legs) {
    const t = stance.thick, hy = stance.hipY;
    // pelvis: dark block between the hips, armoured crotch plate in front, hip drums the legs hang from
    block(b, kit.mech, -0.04 * k, hy - t * 0.9, 0, 0.32 * k, 0.36 * k, B + 0.04 * k - (hy - t * 0.9), { top: [0.9, 1.05], ch: 0.06 * k, bev: 0.015 * k });
    block(b, kit.armor2, 0.13 * k, hy - t * 1.15, 0, 0.12 * k, 0.17 * k, t * 1.25, { top: [0.6, 0.85], shift: [0.025 * k, 0], ch: 0.04 * k, bev: 0.012 * k, bot: 0.01 * k });
    pbox(b, kit.glow, 0.012 * k, 0.05 * k, 0.04 * k, 0.17 * k, hy - t * 0.45, 0);
    both((s) => {
      jointDrum(b, kit, [-0.04 * k, hy, s * 0.2 * k], t * 0.72, 0.07 * k, 'z');
      // hip guard: team plate hanging over the thigh, light cap on top
      block(b, kit.armor, -0.03 * k, hy - t * 0.7, s * 0.345 * k, 0.24 * k, 0.05 * k, t * 1.6, { top: [0.86, 0.9], shift: [0, -s * 0.012 * k], ch: 0.02 * k, bev: 0.01 * k });
      block(b, kit.shell, -0.03 * k, hy + t * 0.85, s * 0.33 * k, 0.2 * k, 0.08 * k, 0.03 * k, { top: [0.8, 0.8], ch: 0.02 * k, bev: 0.008 * k });
    });
    hips = ([-1, 1] as const).map((side) => ({ p: [-0.04 * k, hy, side * 0.27 * k] as V3, side, t: t * 1.12, foot: [side * 0.103 * k, 0, side * 0.385 * k] as V3, phase: side > 0 ? Math.PI : 0 }));
  } else {
    const wi = Math.min(stance.wi, 0.42 * k);
    block(b, kit.mech, -0.02 * k, y0, 0, 0.84 * k, wi * 2, B + 0.06 * k - y0, { top: [0.94, 0.96], ch: 0.08 * k, bev: 0.015 * k, bot: 0.015 * k });
    // nose ram: low team wedge, lamp slit
    block(b, kit.armor2, 0.36 * k, y0 + 0.01 * k, 0, 0.18 * k, wi * 1.7, B - y0 + 0.02 * k, { top: [0.45, 0.85], shift: [-0.04 * k, 0], ch: 0.05 * k, bev: 0.012 * k });
    pbox(b, kit.lamp, 0.012 * k, 0.018 * k, wi * 0.9, 0.45 * k, y0 + (B - y0) * 0.45, 0);
  }
  // ---- waist: a short glowing core in a ribbed cage, the swivel the whole upper body twists on
  coreCage(b, kit, -0.03 * k, B, 0, 0.12 * k, wH, 8);
  const seatY = B + wH;
  b.cylb(kit.joint, 0.13 * k, 0.02 * k, 0.006 * k, [-0.03 * k, seatY - 0.02 * k, 0], 'y', 12);
  const deck = (x: number, z: number) => (Math.abs(x) <= 0.4 * k && Math.abs(z) <= 0.4 * k ? seatY : -1);
  return {
    deckAt: deck, top: seatY + 0.4 * k, custom: true, dressed: true, hips,
    seat: (m) => (m === hero ? { y: seatY, socket: true } : { y: ringSeat(b, kit, m, seatY, 0.015 * k, 10), socket: true }),
    // The shoulders and arm trunnions turn together on the waist bearing.
    torso: (t) => {
      // the upper body outweighs the legs: broad, top-heavy, shoulders wider than the stance
      const u = k * 1.3;
      // dark core and the swivel collar
      t.cylb(kit.mech, 0.11 * u, 0.05 * u, 0.012 * u, [-0.02 * u, 0, 0], 'y', 12);
      block(t, kit.mech, -0.04 * u, 0.03 * u, 0, 0.4 * u, 0.3 * u, 0.24 * u, { top: [0.82, 0.8], ch: 0.06 * u, bev: 0.015 * u });
      // The armour wraps a separate forward optical box and cooling
      // ducts. The long cheek cuts expose the shoulder pin on each side.
      castShell(t,kit.mech,[0,0,0],[u,u,u],[
        [-0.268,0.104,0.27,0.162],[-0.153,0.008,0.354,0.197],
        [0.097,0.028,0.341,0.16],[0.244,0.087,0.261,0.11],
      ]);
      sight(t,kit,[0.241*u,0.128*u,0],0.186*u,kit.armor2);
      // Raised optical bridge set behind a replaceable brow. Split the shoulders
      // at the hinge so the arm gun and the actuator stay visually separate.
      weldedPlate(t,kit.armor,[0,0,0],[u,u,u],[
        [-.248,.198,.338,.12],[-.127,.196,.38,.167],
        [.071,.228,.379,.156],[.198,.22,.307,.126],[.306,.231,.26,.103],
      ]);
      both(sd => {
        const S: V3 = [u,u,sd*u];
        weldedPlate(t,kit.armor2,[0,0,0],S,[
          [-.257,.105,.27,.067,.17],[-.093,.032,.284,.083,.188],
          [.071,.014,.277,.082,.169],[.224,.043,.175,.062,.128],
          [.282,.087,.107,.042,.105],
        ]);
        weldedPlate(t,kit.armor,[0,0,0],S,[
          [-.294,.132,.305,.072,.303],[-.208,.118,.351,.091,.345],
          [-.126,.128,.346,.119,.351],[.012,.248,.327,.127,.354],
          [.122,.236,.272,.087,.348],
        ]);
        // Armoured faces overlap a recessed hydraulic pivot.
        weldedPlate(t,kit.armor2,[0,0,0],S,[
          [-.136,.072,.185,.048,.36],[-.072,.045,.225,.088,.364],
          [.082,.065,.231,.079,.373],[.169,.114,.187,.045,.347],
        ]);
        grille(t,kit,frame([-.148*u,.349*u,sd*.347*u],[0,1,0]),.137*u,.107*u,.018*u,5);
        grille(t,kit,frame([.136*u,.158*u,sd*.418*u],[.55,.21,sd],[0,1,0]),.065*u,.076*u,.017*u,3);
        t.cylb(kit.joint,0.077*u,0.213*u,0.011*u,[-0.025*u,0.163*u,sd*0.162*u],sd>0?'z':'-z',12);
        // Trunnion fork runs uninterrupted from the shoulder to the gun.
        castShell(t,kit.armor2,[0,0,0],S,[
          [-0.138,0.064,0.213,0.045,0.352],[-0.06,-0.039,0.236,0.067,0.37],
          [0.109,-0.082,0.146,0.057,0.404],[0.24,-0.059,0.023,0.043,0.411],
        ]);
        t.cylb(kit.joint,0.062*u,0.146*u,0.01*u,[0.113*u,0.004*u,sd*0.333*u],sd>0?'z':'-z',14);
        // upper arm: a dark strut from the shoulder drum down to the gun's trunnion, a piston beside it
        beam(t, kit.mech, [-0.02 * u, 0.15 * u, sd * 0.3 * u], [0.04 * u, 0.0, sd * 0.42 * u], 0.07 * u, 0.06 * u);
        piston(t, kit, [-0.08 * u, 0.12 * u, sd * 0.36 * u], [0.0, 0.02 * u, sd * 0.38 * u], 0.012 * u);
      });
      // Keep the shoulder roots visible around the weapons. The gun trunnions sit on separate pin joints.
      both((sd) => {
        const z = sd * 0.389 * u;
        const axis = sd > 0 ? 'z' : '-z';
        t.cylb(kit.mech, 0.064 * u, 0.066 * u, 0.008 * u, [-0.002 * u, 0.167 * u, z - sd * 0.027 * u], axis, 12);
        t.cyl(kit.joint, 0.049 * u, 0.04 * u, 0.014 * u, [-0.002 * u, 0.167 * u, z + sd * 0.036 * u], axis, 10);
        t.cyl(kit.steel, 0.018 * u, 0.016 * u, 0.011 * u, [-0.002 * u, 0.167 * u, z + sd * 0.049 * u], axis, 6);
        beam(t, kit.joint, [0.087 * u, 0.193 * u, sd * 0.29 * u], [0.089 * u, 0.053 * u, sd * 0.405 * u], 0.038 * u, 0.035 * u);
        block(t, kit.armor2, 0.088 * u, 0.099 * u, sd * 0.344 * u, 0.068 * u, 0.106 * u, 0.113 * u,
          { top: [0.84, 0.73], shift: [-0.014 * u, -sd * 0.024 * u], ch: 0.021 * u });
      });
      raiderYoke({b:t,kit},u);
      // Insulated rear heat exchanger with downturned outlets.
      block(t, kit.mech, -0.28 * u, 0.06 * u, 0, 0.12 * u, 0.256 * u, 0.21 * u, { top: [0.81, 0.95], ch: 0.034 * u, bev: 0.012 * u });
      both((sd) => {
        const z = sd * 0.082 * u;
        t.lathe(kit.joint, [[0,0],[.052*u,0],[.054*u,.086*u],[.042*u,.109*u],
          [.031*u,.109*u],[.032*u,.088*u],[0,.088*u]],[-.289*u,.244*u,z],'-x',14);
        block(t, kit.armor2, -0.3 * u, 0.084 * u, z, 0.111 * u, 0.121 * u, 0.143 * u,
          { top: [0.75, 0.87], shift: [-0.042 * u, sd * 0.011 * u], ch: 0.022 * u });
        grille(t, kit, frame([-0.364 * u, 0.151 * u, z], [-1, 0.22, 0], ZA), 0.084 * u, 0.098 * u, 0.016 * u, 3);
      });
      grille(t, kit, frame([-0.104 * u, 0.368 * u, 0], [0, 1, 0], ZA), 0.105 * u, 0.087 * u, 0.015 * u, 4);
      return { hp: [[0.113 * u, 0.004 * u, 0.462 * u], [0.113 * u, 0.004 * u, -0.462 * u], [-0.1 * u, 0.32 * u, 0.2 * u], [-0.1 * u, 0.32 * u, -0.2 * u]], at: [-0.03 * u, seatY, 0] };
    },
  };
}

// ---- aegis: armoured field-medic carrier ---------------------------------------------------------------------------------
// Purpose-built round its medium gun (1.5 cells, the same on every hull) and its repair gear, no tower: a low angular
// hull with a raked glacis (medic cross) and armoured fenders; the upper body twists with the gun (mech torso mode) on
// a low faceted plinth: the gun sits in a cradle between two armoured nanite shoulders (glowing cell windows down their
// flanks), a folded manipulator (boom, ram, gripper with a hot welding tip) along the left shoulder, the light gun (or
// an emitter dish) in a bay on the right shoulder. Over the rear deck a repair gantry (two armoured legs from the rear
// corners, nanite cell racks at their feet) carries the repair rig / utility on a platform high above the sweep of the
// gun's breech (or a winch and beacon): side-on, a low gun body in front of a tall rear frame.
function aegis(c: ChassisCtx): ChassisOut {
  const { b, kit, stance, L, W, S } = c;
  const u = Math.min(L, W) / 2; // authored at 2 x 2
  const fine = fineFor(S);
  const y0 = stance.y0, yt = Math.max(stance.yt, y0 + 0.12 * u);
  const legs = !!stance.legs;
  const hero = c.mounts.filter((m) => m.mod.kind === 'weapon').reduce<MountSpec | undefined>((a, m) => (!a || m.r > a.r ? m : a), undefined);
  const hx = hero?.x ?? -0.04 * u, hz = hero?.z ?? 0;
  const wi = Math.min(stance.wi, 0.6 * u);
  // ---- belly between the running gear (on legs a keel down to the hips)
  const bb = legs ? stance.hipY - stance.thick * 0.9 : y0;
  block(b, kit.mech, -0.04 * u, bb, 0, 1.76 * u, wi * 2, yt + 0.02 * u - bb, { top: [0.96, 0.96], ch: 0.12 * u, bev: 0.02 * u, bot: 0.02 * u });
  // ---- lower hull: a wide angular armour deck over the running gear, raked glacis with the medic cross, lamps
  const dY = yt + 0.08 * u; // rear deck
  block(b, kit.armor, -0.1 * u, yt - 0.05 * u, 0, 1.72 * u, 1.9 * u, dY - yt + 0.05 * u, { top: [0.96, 0.94], ch: 0.16 * u, bev: 0.02 * u, bot: 0.015 * u });
  block(b, kit.armor2, 0.78 * u, y0 + 0.02 * u, 0, 0.4 * u, 1.56 * u, dY - y0 - 0.02 * u, { top: [0.32, 0.8], shift: [-0.12 * u, 0], ch: 0.14 * u, bev: 0.02 * u, bot: 0.02 * u });
  const gF = frame([0.8 * u, y0 + (dY - y0) * 0.62, 0], [0.86, 0.5, 0], ZA);
  armorPlate(b, kit, kit.armor, gF, trapP(0.64 * u, 0.2 * u, 0.26 * u, 0.03 * u), 0.03 * u, { standoff: 0.012 * u, gap: 0.02 * u });
  b.g(new THREE.BoxGeometry(0.15 * u, 0.012 * u, 0.04 * u), kit.accent, sub(gF, 0, 0.048 * u, 0));
  b.g(new THREE.BoxGeometry(0.05 * u, 0.012 * u, 0.13 * u), kit.accent, sub(gF, 0, 0.048 * u, 0));
  both((s) => {
    pbox(b, kit.lamp, 0.02 * u, 0.035 * u, 0.12 * u, 0.93 * u, y0 + 0.12 * u, s * 0.5 * u, [0, -s * 0.4, 0]);
    // The crane loads a deep side girder above the tracks. Taper the
    // recovery shoes into the glacis and leave the front axle visible.
    const scale: V3 = [u,u,s*u];
    castShell(b,kit.mech,[0,yt,0],scale,[
      [-1.04,-0.019,0.163,0.086,0.802],[-0.769,-0.04,0.212,0.161,0.894],
      [0.176,-0.045,0.135,0.139,0.905],[0.88,-0.049,0.053,0.11,0.789],
    ]);
    for (const x of [-0.6,-0.174,0.252]) {
      castShell(b,kit.armor2,[x*u,yt,0],scale,[
        [-0.207,0.008,0.116,0.079,0.965],[-0.134,-0.062,0.189,0.131,0.964],
        [0.152,-0.079,0.148,0.109,0.947],[0.209,-0.04,0.098,0.071,0.932],
      ],4.5);
      b.cyl(kit.metal,0.026*u,0.026*u,0.257*u,[(x-0.151)*u,yt+0.127*u,s*1.063*u],'x',10);
    }
    castShell(b,kit.armor,[0,yt,0],scale,[
      [0.4,-0.047,0.085,0.074,0.888],[0.557,-0.046,0.163,0.158,0.868],
      [0.797,-0.092,0.126,0.155,0.818],[1.011,-0.177,-0.029,0.104,0.637],
    ]);
    beam(b,kit.joint,[-0.891*u,yt+0.035*u,s*0.958*u],[-0.69*u,yt+0.346*u,s*0.827*u],0.091*u,0.128*u);
    // Winch saddle, split skid shoes and chamfered recovery blade.
    weldedPlate(b,kit.armor2,[0,yt,0],scale,[
      [.356,.014,.118,.088,.518],[.585,-.036,.164,.137,.574],
      [.867,-.138,.108,.114,.484],[1.062,-.187,-.045,.063,.414],
    ]);
    const hinge: V3 = [.745*u,yt+.061*u,s*.497*u];
    const tip: V3 = [1.057*u,yt-.181*u,s*.398*u];
    beam(b,kit.joint,hinge,tip,.083*u,.075*u);
    beam(b,kit.armor,[1.038*u,yt-.137*u,0],[.952*u,yt-.098*u,s*.786*u],.099*u,.197*u);
    beam(b,kit.metal,[1.091*u,yt-.218*u,0],[.997*u,yt-.176*u,s*.786*u],.036*u,.049*u);
    b.cylb(kit.joint,.055*u,.076*u,.011*u,hinge,s>0?'z':'-z',12);
    // Replaceable hydraulic packs at the foot of the crane.
    const rx = -0.84 * u, rz = s * 0.8 * u;
    block(b, kit.mech, rx, dY - 0.01 * u, rz, 0.34 * u, 0.36 * u, 0.24 * u, { top: [0.9, 0.86], ch: 0.05 * u, bev: 0.012 * u });
    for (const f of [-0.08, 0.08]) pbox(b, kit.joint, 0.12 * u, 0.15 * u, 0.012 * u, rx + f * u, dY + 0.11 * u, rz + s * 0.18 * u);
    for (const f of [-0.155, 0, 0.155]) pbox(b, kit.armor2, 0.035 * u, 0.2 * u, 0.03 * u, rx + f * u, dY + 0.11 * u, rz + s * 0.187 * u);
    pbox(b, kit.metal, 0.012 * u, 0.15 * u, 0.2 * u, rx - 0.172 * u, dY + 0.11 * u, rz);
  });
  // ---- low faceted ring base the upper body turns on (a chamfered octagon plinth, barely above the deck)
  const P = dY + 0.1 * u;
  block(b, kit.armor2, hx, dY - 0.02 * u, hz, 1.0 * u, 1.0 * u, P - dY - 0.01 * u, { top: [0.94, 0.94], ch: 0.28 * u, bev: 0.015 * u });
  b.cylb(kit.joint, 0.42 * u, 0.03 * u, 0.006 * u, [hx, P - 0.035 * u, hz], 'y', 16);
  // ---- repair gantry over the rear deck: two armoured legs raking in from the rear corners to a cross beam high over
  // the sweep of the gun's breech, a service platform on top for the repair rig / utility (or a winch + beacon). The
  // utility mount sits under the beam (x = -0.78), so the rig stands right over it.
  const G = P + 0.8 * u, gx = -0.78 * u;
  const util = c.mounts.find((m) => m.mod.kind !== 'weapon' && m.x < -0.5 * u);
  both((s) => {
    const f: V3 = [-0.9 * u, dY - 0.01 * u, s * 0.84 * u], hd: V3 = [gx, G - 0.06 * u, s * 0.6 * u];
    block(b, kit.mech, f[0], dY - 0.02 * u, f[2], 0.24 * u, 0.2 * u, 0.1 * u, { ch: 0.05 * u, bev: 0.012 * u });
    beam(b, kit.armor, f, hd, 0.13 * u, 0.15 * u);
    beam(b, kit.shell, [f[0] - 0.08 * u, f[1] + 0.12 * u, f[2]], [hd[0] - 0.08 * u, hd[1] - 0.06 * u, hd[2]], 0.04 * u, 0.1 * u);
    pbox(b, kit.joint, 0.02 * u, 0.4 * u, 0.04 * u, lerp(f[0], hd[0], 0.5) + 0.075 * u, lerp(f[1], hd[1], 0.5), lerp(f[2], hd[2], 0.5), [s * 0.3, 0, 0]);
    piston(b, kit, [-0.62 * u, dY, s * 0.82 * u], [lerp(f[0], hd[0], 0.6) + 0.06 * u, lerp(f[1], hd[1], 0.6), lerp(f[2], hd[2], 0.6)], 0.025 * u, 0.55, fine);
  });
  block(b, kit.armor2, gx, G - 0.12 * u, 0, 0.24 * u, 1.36 * u, 0.14 * u, { top: [0.9, 0.96], ch: 0.06 * u, bev: 0.015 * u });
  pbox(b, kit.hazard, 0.012 * u, 0.04 * u, 0.9 * u, gx + 0.122 * u, G - 0.06 * u, 0);
  both((s) => pbox(b, kit.lamp, 0.02 * u, 0.03 * u, 0.08 * u, gx + 0.125 * u, G - 0.06 * u, s * 0.55 * u));
  block(b, kit.mech, gx, G + 0.01 * u, 0, 0.44 * u, 0.56 * u, 0.04 * u, { ch: 0.08 * u, bev: 0.01 * u });
  if (!util) {
    b.cylb(kit.joint, 0.09 * u, 0.4 * u, 0.012 * u, [gx, G + 0.14 * u, -0.2 * u], 'z', 12);
    for (const zz of [-0.22, 0.22]) block(b, kit.armor2, gx, G + 0.04 * u, zz * u, 0.2 * u, 0.06 * u, 0.2 * u, { ch: 0.03 * u, bev: 0.01 * u });
    b.cyl(kit.glow, 0.035 * u, 0.035 * u, 0.04 * u, [gx, G + 0.24 * u, 0], 'y', 8);
  }

  // The gantry carries two detachable hydraulic reels with the hoses running down to their pumps.
  both((s) => {
    const z = s * 0.488 * u;
    const axis = s > 0 ? 'z' : '-z';
    const p: V3 = [gx, G + 0.097 * u, z];
    block(b, kit.mech, gx, G - 0.032 * u, z, 0.25 * u, 0.226 * u, 0.088 * u, { ch: 0.027 * u });
    b.cylb(kit.joint, 0.097 * u, 0.18 * u, 0.01 * u, [gx, p[1], z - 0.09 * u], 'z', 12);
    for (let j = -2; j <= 2; j++) {
      b.cylb(kit.rubber, 0.111 * u, 0.03 * u, 0.007 * u, [gx, p[1], z + (j * 0.034 - 0.015) * u], 'z', 12);
    }
    both((side) => b.cylb(kit.shell, 0.126 * u, 0.027 * u, 0.007 * u, [gx, p[1], z + side * 0.098 * u - 0.013 * u], 'z', 12));
    b.cyl(kit.accent, 0.074 * u, 0.063 * u, 0.035 * u, [gx, p[1], z + s * 0.106 * u], axis, 8);
    const anchor: V3 = [gx - 0.13 * u, G - 0.065 * u, s * 0.6 * u];
    hose(b, kit, [gx - 0.107 * u, p[1], z], anchor, 0.016 * u, 0.032 * u);
    hose(b, kit, anchor, [-1.01 * u, dY + 0.06 * u, s * 0.86 * u], 0.023 * u, 0.086 * u);
  });
  // ---- upper body (twists with the gun): cradle, nanite shoulders, folded manipulator, right-shoulder bay
  const hp0: V3 = [0.14 * u, 0.38 * u, 0];
  const SZ = 0.78 * u, ST = 0.44 * u; // shoulder centre line / top
  const hp1: V3 = [-0.18 * u, ST - 0.12 * u, SZ];
  const upper = (t: Bld, pods: number) => {
    t.cylb(kit.mech, 0.4 * u, 0.05 * u, 0.01 * u, [0, -0.02 * u, 0], 'y', 16);
    block(t, kit.mech, 0.02 * u, 0.02 * u, 0, 1.0 * u, 1.3 * u, 0.15 * u, { top: [0.92, 0.94], ch: 0.14 * u, bev: 0.02 * u });
    block(t, kit.armor2, 0.2 * u, 0.1 * u, 0, 0.8 * u, 0.5 * u, 0.07 * u, { top: [0.9, 0.9], ch: 0.06 * u, bev: 0.012 * u });
    both((s) => {
      const z = s * SZ;
      // nanite shoulder: dark core, team armour box raked back, a recess down the outer flank with three glowing cells
      block(t, kit.mech, -0.02 * u, 0.04 * u, z - s * 0.02 * u, 0.84 * u, 0.28 * u, ST - 0.06 * u, { top: [0.9, 0.9], ch: 0.06 * u, bev: 0.012 * u });
      block(t, kit.armor, 0.02 * u, 0.06 * u, z, 0.92 * u, 0.34 * u, ST - 0.06 * u, { top: [0.66, 0.7], shift: [-0.08 * u, s * 0.02 * u], ch: 0.1 * u, bev: 0.02 * u, bot: 0.015 * u, mid: [[0.45, 1.0, 1.06]] });
      for (const f of [-0.2, 0, 0.2]) pbox(t, kit.plasma, 0.13 * u, 0.12 * u, 0.012 * u, f * u, 0.24 * u, z + s * 0.18 * u);
      for (const f of [-0.3, -0.1, 0.1, 0.3]) pbox(t, kit.mech, 0.04 * u, 0.17 * u, 0.03 * u, f * u, 0.24 * u, z + s * 0.183 * u);
      // bone cap plate and a raked prow blade at the front of the shoulder
      block(t, kit.shell, -0.08 * u, ST - 0.01 * u, z, 0.42 * u, 0.18 * u, 0.03 * u, { top: [0.8, 0.8], ch: 0.04 * u, bev: 0.01 * u });
      block(t, kit.armor2, 0.5 * u, 0.06 * u, z, 0.18 * u, 0.28 * u, 0.3 * u, { top: [0.25, 0.8], shift: [-0.07 * u, 0], ch: 0.06 * u, bev: 0.012 * u });
      // trunnion bearing + pin into the gun
      t.cylb(kit.joint, 0.1 * u, 0.1 * u, 0.012 * u, [hp0[0], hp0[1], s > 0 ? 0.52 * u : -0.62 * u], 'z', 10);
      t.cyl(kit.mech, 0.05 * u, 0.05 * u, 0.24 * u, [hp0[0], hp0[1], s > 0 ? 0.3 * u : -0.54 * u], 'z', 8);
    });
    // Angled sensor shroud at the prow keeps the working area lit without touching the gun.
    sight(t, kit, [0.439 * u, 0.34 * u, SZ], 0.201 * u);
    // medic cross on the left shoulder cap
    t.g(new THREE.BoxGeometry(0.15 * u, 0.012 * u, 0.05 * u), kit.accent, mtx([-0.08 * u, ST + 0.026 * u, -SZ]));
    t.g(new THREE.BoxGeometry(0.05 * u, 0.012 * u, 0.14 * u), kit.accent, mtx([-0.08 * u, ST + 0.026 * u, -SZ]));
    // folded manipulator along the left shoulder's outer flank: drum, bone boom, forearm, gripper + welding tip
    const z = -SZ - 0.24 * u;
    const sh: V3 = [-0.34 * u, ST - 0.04 * u, z], el: V3 = [0.06 * u, ST + 0.1 * u, z], wr: V3 = [0.44 * u, ST - 0.02 * u, z];
    hose(t, kit, [sh[0], sh[1], sh[2] - 0.046 * u], [el[0], el[1], el[2] - 0.047 * u], 0.017 * u, 0.106 * u);
    piston(t, kit, [el[0], el[1] - 0.023 * u, el[2] - 0.047 * u], [wr[0], wr[1] - 0.023 * u, wr[2] - 0.04 * u], 0.015 * u);
    jointDrum(t, kit, sh, 0.07 * u, 0.1 * u, 'z');
    beam(t, kit.shell, sh, el, 0.07 * u, 0.08 * u, [0, 0, 1]);
    jointDrum(t, kit, el, 0.055 * u, 0.09 * u, 'z');
    beam(t, kit.armor, el, wr, 0.06 * u, 0.07 * u, [0, 0, 1]);
    piston(t, kit, [sh[0] + 0.06 * u, sh[1] - 0.06 * u, z + 0.05 * u], [lerp(sh[0], el[0], 0.6), lerp(sh[1], el[1], 0.6) - 0.03 * u, z + 0.05 * u], 0.018 * u, 0.55, fine);
    for (const d of [-1, 1]) claw(t, kit.joint, wr, [wr[0] + 0.07 * u, wr[1] - 0.03 * u, wr[2] + d * 0.04 * u], [wr[0] + 0.11 * u, wr[1] - 0.11 * u, wr[2] + d * 0.015 * u], 0.022 * u);
    t.cyl(kit.hot, 0.008 * u, 0.02 * u, 0.05 * u, [wr[0] + 0.02 * u, wr[1] - 0.1 * u, wr[2]], 'y', 6);
    // right-shoulder bay: the light gun sinks in it; without one, a sensor / emitter dish stands there
    block(t, kit.armor2, hp1[0], 0.08 * u, SZ + 0.03 * u, 0.5 * u, 0.48 * u, ST - 0.06 * u, { top: [0.9, 0.9], ch: 0.1 * u, bev: 0.02 * u });
    block(t, kit.mech, hp1[0], ST + 0.015 * u, SZ + 0.03 * u, 0.38 * u, 0.36 * u, 0.025 * u, { ch: 0.06 * u, bev: 0.008 * u });
    if (!pods) dish(t, kit, [hp1[0], ST + 0.04 * u, SZ + 0.03 * u], 0.15 * u, 0.4, 0.5, 0.1 * u);
    // breech cover at the back of the cradle, aerial
    block(t, kit.armor2, -0.48 * u, 0.06 * u, 0, 0.22 * u, 0.9 * u, 0.18 * u, { top: [0.8, 0.9], shift: [-0.03 * u, 0], ch: 0.06 * u, bev: 0.012 * u });
    antenna(t, kit, -0.4 * u, ST, -SZ + 0.08 * u, 0.5 * u, 0.007 * u, [-0.12, 0, -0.05]);
  };
  if (!hero) {
    const tb = new Bld(), g = new THREE.Group();
    g.position.set(hx, P, hz);
    upper(tb, 0);
    tb.mount(g);
    c.body.add(g);
  }
  aegisFork(c,yt,u);
  const deck = (x: number, z: number) => (Math.abs(x - hx) < 0.45 * u && Math.abs(z - hz) < 0.5 * u ? P : Math.abs(x) <= u && Math.abs(z) <= u ? dY : -1);
  return {
    deckAt: deck, top: G + 0.05 * u, custom: true, dressed: true,
    seat: (m) => {
      if (m === hero) return { y: P, socket: true };
      // the repair rig / utility on the gantry's service platform (high over the sweep of the gun's breech)
      if (m === util) return { y: ringSeat(b, kit, m, G + 0.05 * u, 0.012 * u, 12), socket: true };
      return { y: ringSeat(b, kit, m, Math.max(0, deck(m.x, m.z)), 0.02 * u, 12), socket: true };
    },
    torso: hero ? (t, r) => { upper(t, r.podR.length); return { hp: [hp0, hp1], at: [hx, P, hz] }; } : undefined,
  };
}
const lerp = (a: number, e: number, f: number) => a + (e - a) * f;

// ---- hunter: raptor carrier ---------------------------------------------------------------------------------------------
function hunter(c: ChassisCtx): ChassisOut {
  const { b, kit, stance, L, W } = c;
  // Axles span the wheel track. A walker has no wheel arches and
  // carries the narrower recoil spine on a braced hip joint.
  const kx = L / 2, kz = stance.legs ? .724 * W : W;
  const k = Math.min(kx, kz);
  const legs = !!stance.legs;
  const y0 = stance.y0, yt = Math.max(stance.yt, y0 + 0.1 * k);
  const hero = heroOf(c.mounts);
  const hx = hero?.x ?? 0.24 * kx, hz = hero?.z ?? 0, R = hero?.r ?? 0.4 * k;
  const wi = Math.min(stance.wi, 0.36 * kz);
  // ---- low dark chassis between the wheels (keel to the hips on legs)
  const bb = legs ? stance.hipY - stance.thick * 0.9 : y0;
  block(b, kit.mech, -0.08 * kx, bb, 0, 1.72 * kx, wi * 2, yt + 0.03 * k - bb, { top: [0.96, 0.92], ch: 0.08 * k, bev: 0.015 * k, bot: 0.015 * k });
  // Lower glacis
  block(b, kit.armor2, 0.74 * kx, y0 + 0.02 * k, 0, 0.5 * kx, 0.6 * kz, yt - y0 + 0.06 * k, { top: [0.55, 0.62], shift: [-0.08 * kx, 0], ch: 0.1 * k, bev: 0.02 * k, bot: 0.02 * k });
  block(b, kit.armor, 0.7 * kx, yt + 0.04 * k, 0, 0.46 * kx, 0.4 * kz, 0.08 * k, { top: [0.35, 0.55], shift: [-0.1 * kx, 0], ch: 0.06 * k, bev: 0.02 * k });
  block(b, kit.shell, 0.66 * kx, yt + 0.115 * k, 0, 0.18 * kx, 0.2 * kz, 0.03 * k, { top: [0.6, 0.7], ch: 0.03 * k, bev: 0.008 * k });
  both((s) => pbox(b, kit.lamp, 0.03 * kx, 0.016 * k, 0.07 * kz, 0.94 * kx, yt + 0.02 * k, s * 0.1 * kz, [0, -s * 0.5, 0.35]));
  // ---- chest pylon under the gun: barrel-chested team block, bone front plates, dark ribs at the sides
  const cY = yt + 0.02 * k, cT = yt + (legs ? .468 : .301) * k, seatY = cT + 0.06 * k;
  block(b, kit.armor, hx - 0.02 * kx, cY, hz, 0.56 * kx, 0.66 * kz, cT - cY, { top: [0.74, 0.76], shift: [0.02 * kx, 0], ch: 0.1 * k, bev: 0.03 * k, bot: 0.02 * k, mid: [[0.42, 1.05, 1.05]] });
  both((s) => {
    facePlate(b, kit, kit.shell, [hx + 0.28 * kx, cY + 0.03 * k, s * 0.12 * kz], [hx + 0.22 * kx, cT - 0.02 * k, s * 0.11 * kz], ZA, 0.17 * kz, 0.022 * k, XA, { standoff: 0.006 * k, gap: 0.01 * k, fill: 0.9 });
    // flank vents: glowing slot behind a dark louvre
    pbox(b, kit.joint, 0.2 * kx, 0.03 * k, 0.012 * k, hx - 0.04 * kx, cY + 0.11 * k, s * 0.345 * kz);
    for (const f of [-0.06, 0.0, 0.06]) pbox(b, kit.mech, 0.025 * kx, 0.06 * k, 0.02 * k, hx - 0.04 * kx + f * kx, cY + 0.11 * k, s * 0.35 * kz);
  });
  block(b, kit.mech, hx + 0.26 * kx, cY + 0.02 * k, 0, 0.05 * kx, 0.05 * kz, cT - cY - 0.04 * k, { ch: 0.01 * k, bev: 0.005 * k });
  const pr = Math.min(R * 0.72, 0.26 * k);
  plinth(b, kit.shell, hx, cT - 0.01 * k, seatY - 0.01 * k, hz, pr, 14);
  // A compact, transverse engine pack leaves room behind the breech
  // throughout traverse. Split intake casings lead into the side armour.
  weldedPlate(b,kit.armor,[0,yt,0],[kx,k,kz],[
    [-1.01,-.012,.186,.254],[-.875,-.027,.258,.348],
    [-.412,-.047,.254,.368],[-.154,-.038,.227,.335],[.076,-.019,.112,.29],
  ]);
  grille(b,kit,frame([-.666*kx,yt+.257*k,0],[0,1,0],ZA),.373*kz,.333*kx,.026*k,7);
  both(s => {
    const mirror: V3 = [kx,k,s*kz];
    weldedPlate(b,kit.armor2,[0,yt,0],mirror,[
      [-.975,.021,.196,.057,.271],[-.811,.008,.242,.093,.304],
      [-.377,.011,.216,.109,.327],[-.283,.067,.186,.057,.32],
    ]);
    weldedPlate(b,kit.armor,[0,yt,0],mirror,[
      [-.585,.049,.216,.093,.324],[-.316,-.026,.268,.137,.321],
      [.017,-.039,.221,.126,.349],[.414,.014,.197,.092,.381],
      [.683,.021,.163,.133,.37],[.893,-.029,.098,.112,.282],
      [1.051,-.061,.021,.061,.217],
    ]);
    grille(b,kit,frame([-.243*kx,yt+.119*k,s*.449*kz],[.12,.27,s]),
      .308*kx,.126*k,.026*k,5);
    // Chamfered cheek continues the main longitudinal member into the
    // upper glacis. A recessed aperture separates it from the skid.
    weldedPlate(b,kit.armor2,[0,yt,0],mirror,[
      [.46,.051,.142,.085,.202],[.607,.047,.221,.117,.209],
      [.792,.053,.137,.127,.204],[.964,.029,.081,.074,.169],
    ]);
    sight(b,kit,[.882*kx,yt+.056*k,s*.211*kz],.105*k);
    // Tie the protected steering knuckle to the side of the gun support.
    const sh: V3 = [hx - 0.02 * kx, cT - 0.08 * k, s * 0.36 * kz], ft: V3 = [0.7 * kx, yt + 0.06 * k, s * 0.43 * kz];
    b.cylb(kit.joint, 0.08 * k, 0.1 * kz, 0.012 * k, [sh[0], sh[1], s * 0.3 * kz], 'z', 12);
    beam(b, kit.armor, sh, ft, 0.07 * kz, 0.09 * k, [0, 0, s]);
    beam(b, kit.shell, [sh[0] + 0.03 * kx, sh[1] + 0.01 * k, sh[2] + s * 0.035 * kz], [ft[0] - 0.08 * kx, ft[1] + 0.04 * k, ft[2] + s * 0.035 * kz], 0.02 * kz, 0.06 * k, [0, 0, s]);
    block(b, kit.armor2, ft[0] + 0.02 * kx, ft[1] - 0.03 * k, ft[2], 0.3 * kx, 0.13 * kz, 0.06 * k, { top: [0.6, 0.85], shift: [0.02 * kx, 0], ch: 0.04 * k, bev: 0.012 * k });
  });
  if (legs) both(side => {
    const scale: V3 = [kx,k,side*kz];
    weldedPlate(b,kit.armor2,[0,yt,0],scale,[
      [-.91,.042,.264,.112,.306],[-.572,.156,.421,.154,.375],
      [-.213,.019,.398,.152,.342],[.291,.015,.267,.116,.351],
      [.688,.062,.138,.068,.346]]);
    weldedPlate(b,kit.armor,[0,yt,0],scale,[
      [-.853,.248,.327,.078,.378],[-.642,.284,.461,.121,.403],
      [-.326,.229,.472,.143,.391],[.049,.171,.365,.106,.364],[.31,.163,.27,.064,.351]]);
    grille(b,kit,frame([-.477*kx,yt+.469*k,side*.389*kz],[0,1,0],XA),.311*kx,.213*kz,.036*k,6);
    piston(b,kit,[-.511*kx,yt+.14*k,side*.511*kz],
      [.311*kx,yt+.089*k,side*.459*kz],.047*k,.49,true);
  });
  // Rear suspension housings
  both((s) => {
    const p: V3 = [-0.66 * kx, yt + 0.02 * k, s * 0.36 * kz];
    // A common axle visibly ties both haunches to the powerplant on a walker as well as a wheeled build.
    b.cylb(kit.joint, 0.105 * k, 0.293 * kz, 0.015 * k, [p[0], p[1], s * 0.178 * kz], s > 0 ? 'z' : '-z', 14);
    castShell(b, kit.armor, [0, yt, 0], [kx, k, s * kz], [
      [-0.96, 0.024, 0.148, 0.051, 0.319], [-0.796, -0.021, 0.226, 0.104, 0.367],
      [-0.643, -0.061, 0.203, 0.137, 0.393], [-0.492, -0.04, 0.145, 0.129, 0.383],
      [-0.347, 0.007, 0.094, 0.061, 0.318],
    ]);
    castShell(b, kit.shell, [0, yt, 0], [kx, k, s * kz], [
      [-0.877, 0.117, 0.178, 0.044, 0.349], [-0.731, 0.176, 0.259, 0.083, 0.392],
      [-0.624, 0.17, 0.228, 0.08, 0.412], [-0.456, 0.112, 0.153, 0.046, 0.405],
    ]);
    pbox(b, kit.glow, 0.111 * kx, 0.018 * k, 0.027 * k, p[0] + 0.014 * kx, yt + 0.04 * k, s * 0.52 * kz);
    // ram from the haunch up to the hump
    piston(b, kit, [p[0] + 0.14 * kx, yt + 0.02 * k, s * 0.34 * kz], [-0.3 * kx, yt + 0.24 * k, s * 0.3 * kz], 0.022 * k, 0.55, true);
  });
  hunterPack(c,yt,k);
  // Paired under-deck exhausts
  both((s) => b.cyl(kit.hot, 0.03 * k, 0.03 * k, 0.012 * k, [-1.005 * kx, yt + 0.08 * k, s * 0.08 * kz], '-x', 8));
  antenna(b, kit, -0.86 * kx, yt + 0.206 * k, -0.26 * kz, 0.24 * k, 0.006 * k, [-0.55, 0, 0]);
  const deck = (x: number, z: number) => {
    if (Math.abs(z) > 0.5 * kz || Math.abs(x) > kx) return -1;
    if (Math.hypot(x - hx, z - hz) < pr) return seatY;
    if (Math.abs(x - hx) < 0.28 * kx && Math.abs(z) < 0.3 * kz) return cT;
    return yt + 0.05 * k;
  };
  return {
    hips: stance.legs === 'biped' ? ([-1,1] as const).map(side => ({
      p: [-0.093*kx,stance.hipY,side*0.266*kz] as V3, side, t: stance.thick*1.14,
      foot: [side*0.135*kx,0,side*0.373*W] as V3, phase: side>0 ? Math.PI : 0,
    })) : undefined,
    deckAt: deck, top: seatY + 0.02 * k, custom: true, dressed: true,
    seat: (m) => {
      if (m === hero) { collar(b, kit, m.x, seatY, m.z, m.r, seatY - 0.02 * k, 16); return { y: seatY, socket: true }; }
      return { y: ringSeat(b, kit, m, deck(m.x, m.z) > 0 ? deck(m.x, m.z) : yt, 0.015 * k, 10), socket: true };
    },
  };
}

registerChassis('raider', raider);
registerTorso('raider');
registerChassis('aegis', aegis);
registerTorso('aegis');
registerChassis('hunter', hunter);
