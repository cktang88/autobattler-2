import { weldedPlate, applique, radiator, sight } from './vehicle-fittings.ts';
// Tracked / heavy ground hulls, all in the hard-surface style (chassis/hs-kit.ts + hs-kit-vehicles.ts): a dark
// structural belly, faceted armour lofts / frustums (flat decks, sharp shoulders), separate thick plates on shadow gaps,
// functional parts in named slots and 2-3 one-sided features per hull. Each class keeps its own plan shape:
//   warden     'hex'        battle-tank carrier (Sabertooth-like): the hero weapon body is the upper body on a squat
//                            pedestal; four separate armoured track pods stand out at the corners (light front pods with
//                            team prows, team rear pods), low glacis wedge and dark engine block between them.
//   (bastion 'fortress' lives in chassis/carriers.ts)
//   longarm    'long'       long-gun carrier: the gun on a raised shoulder yoke far back, twin engine-nacelle
//                            counterweight with splayed radiator fins and recoil spades at the tail, long low segmented
//                            prow out to a castor pair.
//   colossus   'titan'      multi-turret heavy tank: long central hull, two armoured side casemates over the outer tracks,
//                            nose barbette, rear MG cupola, handrails and a ladder.
//   (siegeplat lives in chassis/heavies.ts)
//   juggernaut 'juggernaut' breaching gun-citadel, wider than long: chevron hull, frontal plate stacks + ERA, set-back
//                            casemate, a twisting citadel with two tall gun walls round the main gun, mine plough.
// Running gear looks per shape live in mobility/tracks.ts (trackStyle). Shape helpers: chassis/tanks-kit.ts.

import * as THREE from 'three';
import { atlasUV, type MatLike } from '../materials.ts';
import { bevBox, type P2, type V3 } from '../geo.ts';
import { HS_NARROW } from '../mobility/tracks.ts';
import { registerChassis, registerTorso, type ChassisCtx, type ChassisOut, type MountSpec } from './registry.ts';
import { both, collar, beam, block } from './shapes.ts';
import { frustum, inPlan, mirrorPlan, ngon, scalePlan } from './tanks-kit.ts';
import {
  antenna, armorPlate, cagedLamp, crewHatch, cupola, eraGrid, exhaustBox, fineFor, frame, handrail, hexSec, hose, jerryCans, ladder,
  piston, recessPanel, rectP, smokeLaunchers, spareTrack, stowBox, sub, towHooks, trapP,
} from './hs-kit.ts';
import { facePlate, facetHull, frustumPlates, outrigger, periscopes, ringSeat, sensorMast, spade, trussRun } from './hs-kit-vehicles.ts';
import { Bld, mtx, strutGeo } from '../geo.ts';

const sc = (p: P2[], kx: number, kz: number): P2[] => p.map(([x, z]) => [x * kx, z * kz]);
const biggest = (ms: MountSpec[]) => ms.reduce<MountSpec | undefined>((a, m) => (!a || m.r > a.r ? m : a), undefined);
/** plain (unbevelled) box for small repeated parts: 12 triangles */
const pbox = (b: ChassisCtx['b'], mat: MatLike, w: number, h: number, d: number, x: number, y: number, z: number, rot?: V3) => b.g(new THREE.BoxGeometry(w, h, d), mat, mtx([x, y, z], rot));
const grounded = (c: ChassisCtx) => !c.stance.legs && c.mob.kind !== 'air';

// ---------------------------------------------------------------------------------------------------------------------
function warden(c: ChassisCtx): ChassisOut {
  // Battle-tank CARRIER (Sabertooth-like): the hero turret is the whole upper body, so the hull is what holds it up and
  // what sticks out round it. From above: one big turret disc between FOUR separate armoured track pods standing out at
  // the corners (long light front pods with team prows and lamps, shorter team rear pods), a low team glacis wedge
  // between the front pods and a dark engine block between the rear pods. Each pod is a chunky stack (dark track guard,
  // dark seam, hood, cap) and the front / rear pods are split by a deep gap with a joint drum and a ram in it. The
  // turret stands on a squat octagonal pedestal (narrower than the turret) on a dark core visible in every gap.
  const { b, kit, L, W, stance, S } = c;
  const kx = L / 2, kz = (W / 2) * (HS_NARROW.hex ?? 1), k = Math.min(L / 2, W / 2);
  const fine = fineFor(S);
  const y0 = stance.y0, yt = Math.max(stance.yt, y0 + 0.12 * k);
  const wi = Math.min(stance.wi, 0.66 * kz);
  const main = biggest(c.mounts);
  const mx = main?.x ?? 0.08 * kx;
  const R = main?.r ?? 0.7 * k;
  const G = 0.035 * k; // gap between blocks
  const podB = yt - 0.11 * k, podM = yt + 0.07 * k, podT = yt + 0.17 * k; // pod: guard bottom, seam, hood top
  const seatY = podT + 0.06 * k;
  // pods sit over the tracks and stand a little outside them
  const pz = 0.8 * kz, pw = 0.64 * kz;
  const fX0 = 0.13 * kx, fX1 = 1.14 * kx, rX0 = -0.13 * kx, rX1 = -1.08 * kx;
  // ---- core: dark belly between the tracks + the inner frame every gap shows
  const belly: [number, number, number][] = [[1.0, yt - 0.05 * k, 0.55], [0.84, y0 + 0.04 * k, 1], [-0.9, y0, 1], [-1.0, y0 + 0.07 * k, 0.9]];
  b.loft(kit.mech, belly.map(([x, yb, f]) => hexSec(x * kx, yb, wi * f * 0.9, wi * f, yb + 0.03 * k, yt - 0.01, wi * f, yt + 0.01)));
  block(b, kit.mech, -0.02 * kx, yt - 0.04 * k, 0, 1.8 * kx, 2 * (pz - pw / 2) + 0.04 * kz, 0.14 * k, { ch: 0.1 * k, bev: 0.02 * k });
  // ---- four track pods
  const pod = (x0: number, x1: number, s: -1 | 1, front: boolean) => {
    const x = (x0 + x1) / 2, l = Math.abs(x1 - x0), z = s * pz;
    // A split clamshell hugs the upper run, with a separate hooked blade projecting beyond each idler.
    const root: V3 = [0, yt, z], scale: V3 = [kx, k, s * kz];
    if (front) {
      weldedPlate(b, kit.armor2, root, scale, [
        [0.072, -0.132, 0.072, 0.216, -0.072], [0.217, -0.172, 0.114, 0.349], [0.61, -0.155, 0.116, 0.358, 0.022],
        [0.92, -0.138, 0.068, 0.331, 0.045], [1.126, -0.149, 0.017, 0.314, 0.009], [1.31, -0.086, -0.014, 0.182, -0.059],
      ]);
      weldedPlate(b, kit.shell, root, scale, [
        [0.17, 0.035, 0.076, 0.131, -0.07], [0.302, 0.068, 0.162, 0.243], [0.48, 0.066, 0.192, 0.316],
        [0.62, 0.067, 0.166, 0.332, 0.023], [0.946, 0.014, 0.103, 0.283, 0.034], [1.17, -0.009, 0.041, 0.209, -0.016],
        [1.33, -0.028, 0.003, 0.086, -0.096],
      ]);
    } else {
      weldedPlate(b, kit.armor2, root, scale, [
        [-1.109, -0.076, 0.12, 0.258, 0.034], [-1.024, -0.158, 0.14, 0.329, 0.022],
        [-0.76, -0.145, 0.109, 0.34], [-0.39, -0.125, 0.062, 0.31], [-0.132, -0.05, 0.026, 0.146, -0.034],
      ]);
      weldedPlate(b, kit.armor, root, scale, [
        [-1.087, 0.08, 0.162, 0.206, 0.028], [-1.014, 0.072, 0.204, 0.311, 0.019],
        [-0.76, 0.072, 0.187, 0.32], [-0.499, 0.054, 0.163, 0.302], [-0.171, -0.018, 0.054, 0.134, -0.042],
      ]);
    }
    // Replaceable skirt cassettes wrap the upper track run. Leave the central suspension visible.
    applique(b, kit, [x, podB + 0.045 * k, s * (pz + pw * 0.5)], l * 0.94, (front ? 0.24 : 0.19) * k, 0.076 * k, front ? 3 : 2, front ? kit.armor : kit.armor2);
    if (front) {
      // The sloping bonnet sits on a black gasket. The crew can lift it by its steel grab.
      const cap = x - 0.16 * kx, zc = s * (pz + pw * 0.035);
      block(b, kit.mech, cap, podT - 0.006 * k, zc, 0.36 * kx, pw * 0.54, 0.024 * k);
      block(b, kit.armor2, cap, podT + 0.015 * k, zc, 0.335 * kx, pw * 0.49, 0.045 * k, { top: [0.84, 0.88], shift: [-0.014 * k, 0], ch: 0.044 * k });
      handrail(b, kit, [[cap - 0.09 * kx, podT + 0.058 * k, zc], [cap + 0.06 * kx, podT + 0.058 * k, zc]], 0.009 * k, 0.035 * k);
    } else radiator(b, kit, [-0.661 * kx, podT, s * (pz + pw * 0.085)], 0.123 * k);
  };
  both((s) => {
    pod(fX0, fX1, s, true);
    pod(rX0, rX1, s, false);
    // Inward swept pair of glazed headlight housings above the sacrificial blades.
    weldedPlate(b, kit.armor, [0, yt, s * pz], [kx, k, s * kz], [
      [0.626, 0.112, 0.178, 0.151, 0.043], [0.721, 0.096, 0.235, 0.258, 0.055],
      [0.927, 0.045, 0.202, 0.249, 0.05], [1.122, 0.011, 0.117, 0.179, 0.018],
      [1.281, -0.008, 0.047, 0.132, -0.072],
    ]);
    const lamp = frame([1.274 * kx, yt + 0.019 * k, s * (pz - 0.071 * kz)], [1, 0.13, -s * 0.22], [0, 0, 1]);
    b.g(bevBox(0.238 * kz, 0.052 * k, 0.082 * k, 0.013 * k), kit.mech, lamp);
    b.g(new THREE.BoxGeometry(0.162 * kz, 0.014 * k, 0.033 * k), kit.lamp, sub(lamp, 0, 0.028 * k, 0));
    beam(b, kit.joint, [0.704 * kx, yt + 0.188 * k, s * (pz + 0.197 * kz)], [1.13 * kx, yt + 0.067 * k, s * (pz + 0.173 * kz)], 0.046 * k, 0.051 * k);
    // A dropped sill runs between the two idler housings, leaving the
    // cross shaft and suspension above the upper run visible from the side.
    weldedPlate(b, kit.armor2, [0, yt, s * pz], [kx, k, s * kz], [
      [-.536, -.13, .01, .152, .18], [-.297, -.165, .041, .23, .126],
      [.19, -.166, .033, .221, .139], [.441, -.105, -.012, .149, .175],
    ]);
    beam(b, kit.joint, [-.366*kx, yt-.082*k, s*(pz+.353*kz)],
      [.377*kx, yt-.083*k, s*(pz+.353*kz)], .053*k, .056*k);
    // rear pod: tail cap (light) and a smoke-grenade bank
    block(b, kit.shell, -0.92 * kx, podT - 0.005, s * pz, 0.2 * kx, pw * 0.8, 0.05 * k, { top: [0.8, 0.85], ch: 0.04 * k, bev: 0.015 * k });
    smokeLaunchers(b, kit, frame([-0.45 * kx, podT, s * (pz + pw * 0.2)], [0, 1, 0], [-Math.cos(0.6), 0, s * Math.sin(0.6)]), 3, 0.028 * k);
    // the gap between front and rear pod: a big joint drum on the frame and a ram bridging the pods
    b.cylb(kit.joint, 0.085 * k, pw * 0.7, 0.012 * k, [0, yt + 0.02 * k, s * (pz - pw * 0.35)], 'z', 12);
    b.cylb(kit.mech, 0.05 * k, pw * 0.74, 0.008 * k, [0, yt + 0.02 * k, s * (pz - pw * 0.37)], 'z', 10);
    piston(b, kit, [rX0 - 0.12 * kx, podM - 0.02 * k, s * (pz + pw * 0.18)], [fX0 + 0.14 * kx, podM - 0.02 * k, s * (pz + pw * 0.18)], 0.026 * k, 0.55, fine);
  });
  // ---- glacis: low team wedge between the front pods (under the turret's front edge), light plate + dark lower plate
  const gw = 2 * (pz - pw / 2) - 2 * G, gX0 = 0.42 * kx, gX1 = 1.122 * kx, gl = gX1 - gX0;
  // Scissor nose protects the differential while leaving a central
  // notch for a towing shackle and the recessed driver's slit.
  weldedPlate(b, kit.armor2, [gX0, yt, 0], [gl, k, gw], [
    [-0.151, -0.148, 0.078, 0.412], [0.15, -0.211, 0.12, 0.499],
    [0.561, -0.177, 0.106, 0.467], [0.972, -0.116, 0.01, 0.359],
  ]);
  both(s => {
    weldedPlate(b, kit.armor, [gX0, yt, 0], [gl, k, s * gw], [
      [0.026, 0.025, 0.112, 0.143, 0.298], [0.289, 0.026, 0.161, 0.21, 0.291],
      [0.78, -0.081, 0.089, 0.223, 0.247], [1.071, -0.089, -0.021, 0.138, 0.161],
    ]);
    b.cylb(kit.joint, 0.029 * k, 0.119 * k, 0.006 * k,
      [gX1 + 0.012 * k, yt - 0.071 * k, s * 0.203 * gw], s > 0 ? 'z' : '-z', 12);
  });
  pbox(b, kit.glass, 0.047 * k, 0.034 * k, gw * 0.287, gX1 - 0.026 * kx, yt - 0.028 * k, 0);
  // ---- engine: dark block between the rear pods, louvred grille, twin exhausts out the back, jerry cans left
  const eX0 = -1.04 * kx, eX1 = -0.42 * kx, el = eX1 - eX0, eh = yt + 0.12 * k;
  block(b, kit.armor2, (eX0 + eX1) / 2, yt - 0.04 * k, 0, el, gw, eh - yt + 0.04 * k, { top: [0.9, 0.88], ch: 0.07 * k, bev: 0.02 * k });
  recessPanel(b, kit, frame([(eX0 + eX1) / 2 - 0.04 * kx, eh, 0], [0, 1, 0]), el * 0.5, gw * 0.62, 0.02 * k, { slats: 4, frame: kit.armor2 });
  both((s) => exhaustBox(b, kit, frame([eX0 + 0.02 * kx, yt + 0.02 * k, s * gw * 0.26], [-1, 0, 0], [0, 0, 1]), 0.045 * k, fine));
  towHooks(b, kit, frame([eX0 - 0.004, y0 + 0.12 * k, 0], [-1, 0, 0], [0, 0, 1]), gw * 0.7, 0.035 * k);
  antenna(b, kit, -0.98 * kx, podT + 0.04 * k, -pz, 0.7 * k, 0.008 * k, [-0.15, 0, 0]);
  // ---- turret pedestal: squat octagon (dark base, light ring) narrower than the turret it carries
  b.lathe(kit.armor2, [[0, 0], [R * 0.76, 0], [R * 0.74, 0.08 * k], [R * 0.7, 0.1 * k], [0, 0.1 * k]], [mx, yt + 0.06 * k, 0], 'y', 8);
  b.lathe(kit.shell, [[0, 0], [R * 0.68, 0], [R * 0.66, seatY - yt - 0.18 * k], [R * 0.62, seatY - yt - 0.16 * k], [0, seatY - yt - 0.16 * k]], [mx, yt + 0.16 * k, 0], 'y', 8);
  // Optical head biased toward the driver side, under a reinforced lip.
  sight(b, kit, [0.823 * kx, yt + 0.031 * k, -0.21 * kz], 0.18 * k);
  b.decal(0.09 * k, 0.09 * k, -0.925 * kx, podT + 0.047 * k, pz, atlasUV(1), 0);
  const deckFn = (x: number, z: number) => {
    const az = Math.abs(z);
    if (Math.hypot(x - mx, z) < R * 0.66) return seatY;
    if (az > pz - pw / 2 && az < pz + pw / 2 && ((x > fX0 && x < fX1) || (x < rX0 && x > rX1))) return podT;
    if (az < gw / 2 && x > gX0 && x < gX1) return yt + 0.1 * k;
    if (az < gw / 2 && x > eX0 && x < eX1) return eh;
    return Math.abs(x) <= kx && az <= kz ? yt + 0.1 * k : -1;
  };
  return {
    deckAt: deckFn, top: seatY + 0.1 * k, custom: true,
    seat: (m) => {
      if (m === main) {
        collar(b, kit, m.x, seatY, m.z, m.r, seatY - 0.03 * k, 16);
        return { y: seatY, socket: true };
      }
      // a utility rides the engine deck behind the turret
      return { y: ringSeat(b, kit, m, Math.max(eh, deckFn(m.x, m.z)), 0.02 * k, 12), socket: true };
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
function longarm(c: ChassisCtx): ChassisOut {
  // Long-gun CARRIER: one huge gun set far back on a raised shoulder yoke, balanced by a heavy engine COUNTERWEIGHT
  // behind it with radiator fins splayed out like a tail, recoil spades on rams at the very back, and a long, low,
  // segmented prow running out ahead under the barrel to a castor pair. From above: a long thin spine, the gun disc
  // two thirds back, a wide finned block at the tail. Assembly: dark keel and spine beam show in the gaps between the
  // three prow segments (team / light / team), light yoke cheeks either side of the dark pedestal with rams in the gap.
  const { b, kit, L, W, S, stance } = c;
  const kx = L / 3, kz = W, k = Math.min(kx, kz);
  const fine = fineFor(S);
  const X = (f: number) => f * kx, Z = (f: number) => f * kz;
  const y0 = stance.y0, yt = Math.max(stance.yt, y0 + 0.12 * k);
  const main = biggest(c.mounts);
  const mx = main?.x ?? X(-0.51), R = main?.r ?? 0.4 * k;
  const seatY = yt + 0.17 * k;
  const G = 0.04 * k;
  // ---- keel: dark structure from the tail to the castor fork, a steel spine beam along the top of it
  block(b, kit.mech, X(-0.4), y0, 0, X(2.2), Z(0.44), yt - y0 + 0.02 * k, { ch: 0.06 * k, bev: 0.02 * k, top: [0.98, 0.9] });
  b.cylb(kit.joint, 0.035 * k, X(1.9), 0.008 * k, [X(-0.4), yt - 0.02 * k, 0], 'x', 8);
  // ---- long low prow: three segments (team / light / team) on shadow gaps, stepping down to the nose
  const pro: [number, number, number, number, number, MatLike, MatLike][] = [
    // x0, x1, y bottom, y top, width, body, cap
    [X(-0.06), X(0.5), y0 + 0.02 * k, yt + 0.07 * k, Z(0.5), kit.armor, kit.shell],
    [X(0.5) + G, X(1.0), yt - 0.14 * k, yt + 0.04 * k, Z(0.44), kit.shell, kit.armor2],
    [X(1.0) + G, X(1.52), yt - 0.12 * k, yt + 0.0 * k, Z(0.38), kit.armor, kit.shell],
  ];
  pro.forEach(([x0, x1, yb, ytp, w, mat, cap], i) => {
    const l = x1 - x0, nose = i === 2;
    block(b, mat, (x0 + x1) / 2, yb, 0, l, w, ytp - yb, { top: nose ? [0.55, 0.78] : [0.92, 0.84], shift: [nose ? -l * 0.2 : 0, 0], ch: 0.06 * k, bev: 0.02 * k });
    block(b, cap, (x0 + x1) / 2 - (nose ? l * 0.18 : 0), ytp - 0.004, 0, l * (nose ? 0.4 : 0.66), w * 0.56, 0.03 * k, { top: [0.86, 0.8], ch: 0.03 * k, bev: 0.01 * k });
  });
  // castor fork over the nose wheels, lamps and a glow bar in the nose
  block(b, kit.mech, X(1.14), yt - 0.18 * k, 0, X(0.22), Z(0.34), 0.08 * k, { ch: 0.03 * k, bev: 0.01 * k });
  both((s) => b.box(kit.lamp, 0.02 * k, 0.035 * k, 0.07 * k, X(1.53), yt - 0.07 * k, s * Z(0.11), 0.008 * k));
  pbox(b, kit.glow, 0.24 * kx, 0.014 * k, 0.018 * k, X(0.76), yt + 0.045 * k, 0);
  // driver's pod on the left of the first segment: dark box with a visor
  const cx = X(0.3), cz = -Z(0.17);
  b.g(bevBox(0.2 * k, 0.07 * k, Z(0.13), 0.012 * k), kit.armor2, mtx([cx, yt + 0.105 * k, cz]));
  b.g(bevBox(0.02 * k, 0.03 * k, Z(0.1), 0.004 * k), kit.glass, mtx([cx + 0.1 * k, yt + 0.11 * k, cz]));
  // Longitudinal recoil rails connect the pedestal to the nose fork. Each has a short exposed chrome slide.
  both((s) => {
    const z = s * Z(0.264);
    beam(b, kit.mech, [X(-0.12), yt - 0.07 * k, z], [X(1.32), yt - 0.08 * k, z * 0.82], 0.095 * k, 0.09 * k);
    piston(b, kit, [X(0.04), yt, z], [X(1.26), yt - 0.01 * k, z * 0.84], 0.035 * k, 0.62, fine);
    for (const j of [0.1, 0.58, 1.12]) {
      const l = j > 1 ? 0.23 : 0.115;
      block(b, kit.armor2, X(j), yt - 0.13 * k, z * (1 - j * 0.126), X(l), Z(0.15), 0.197 * k, { top: [0.67, 0.8], shift: [-0.02 * kx, 0], ch: 0.032 * k });
    }
  });
  // barrel rest: A-frame on the middle segment with a hazard cradle
  const tx = X(0.86), tb = yt + 0.04 * k, th = 0.16 * k;
  both((s) => b.g(strutGeo([tx - 0.07 * k, tb, s * Z(0.12)], [tx, tb + th, s * Z(0.05)], 0.014 * k, 0.012 * k, 5), kit.joint));
  b.g(new THREE.BoxGeometry(0.05 * k, 0.025 * k, Z(0.15)), kit.hazard, mtx([tx, tb + th, 0]));
  // ---- gun shoulder: dark pedestal, light yoke cheeks over the tracks, rams in the gaps between them
  const shL = 2 * R * 0.95;
  block(b, kit.armor2, mx, yt - 0.06 * k, 0, shL * 0.9, Z(0.42), seatY - yt + 0.03 * k, { top: [0.8, 0.84], ch: 0.1 * k, bev: 0.02 * k });
  both((s) => {
    block(b, kit.shell, mx, yt - 0.1 * k, s * Z(0.37), shL, Z(0.2), seatY - yt + 0.07 * k, { top: [0.8, 0.7], shift: [0, -s * Z(0.02)], ch: 0.06 * k, bev: 0.025 * k });
    // Exposed transverse recoil lock and outer keeper.
    b.cylb(kit.mech, 0.107 * k, 0.12 * k, 0.01 * k, [mx, yt + 0.033 * k, s * Z(0.4)], s > 0 ? 'z' : '-z', 14);
    b.cyl(kit.joint, 0.081 * k, 0.066 * k, 0.029 * k, [mx, yt + 0.033 * k, s * Z(0.515)], s > 0 ? 'z' : '-z', 12);
    b.cyl(kit.steel, 0.032 * k, 0.032 * k, 0.013 * k, [mx, yt + 0.033 * k, s * Z(0.542)], s > 0 ? 'z' : '-z', 6);
    // team plate hung on each cheek over the track
    armorPlate(b, kit, kit.armor, frame([mx, yt - 0.04 * k, s * Z(0.47)], [0, 0.15, s], [1, 0, 0]), rectP(shL * 0.8, 0.12 * k, 0.03 * k), 0.03 * k, { standoff: 0.006 * k, gap: 0.012 * k });
    piston(b, kit, [mx + shL * 0.42, yt - 0.02 * k, s * Z(0.25)], [mx - shL * 0.25, seatY - 0.04 * k, s * Z(0.25)], 0.024 * k, 0.55, false);
  });
  // ---- counterweight: twin engine nacelles flanking a low dark engine deck behind the gun (the weapon body's own rear
  // swings down between them when the gun elevates), light caps, dark radiator fins splayed out like a tail
  const cwX0 = mx - R - 0.06 * k, cwX1 = X(-1.5), cwL = cwX0 - cwX1, cwC = (cwX0 + cwX1) / 2, cwT = seatY - 0.01 * k;
  const nz = Z(0.4), nw = Z(0.26);
  block(b, kit.armor2, cwC, yt - 0.08 * k, 0, cwL, Z(0.5), 0.13 * k, { top: [0.96, 0.9], ch: 0.06 * k, bev: 0.02 * k });
  recessPanel(b, kit, frame([cwC + 0.02 * kx, yt + 0.05 * k, 0], [0, 1, 0]), cwL * 0.6, Z(0.2), 0.015 * k, { slats: 3, frame: kit.armor2 });
  b.cylb(kit.joint, 0.05 * k, 2 * nz - nw * 0.6, 0.008 * k, [cwX0 - cwL * 0.2, yt + 0.02 * k, -(nz - nw * 0.3)], 'z', 10);
  both((s) => {
    block(b, kit.armor, cwC - 0.02 * kx, yt - 0.14 * k, s * nz, cwL, nw, cwT - yt + 0.14 * k, { top: [0.84, 0.78], shift: [-0.04 * kx, s * Z(0.01)], ch: 0.07 * k, bev: 0.025 * k, bot: 0.03 * k });
    block(b, kit.shell, cwC - 0.06 * kx, cwT - 0.005, s * nz, cwL * 0.5, nw * 0.6, 0.04 * k, { top: [0.82, 0.8], ch: 0.03 * k, bev: 0.012 * k });
    const nF = 3;
    for (let i = 0; i < nF; i++) {
      const fx = cwX0 - cwL * (0.18 + (0.62 * i) / (nF - 1)), fl = Z(0.16) + i * 0.035 * k, z0 = nz + nw * 0.42;
      pbox(b, kit.mech, 0.03 * k, 0.2 * k, fl, fx, yt + 0.06 * k, s * (z0 + fl / 2), [0, s * 0.14, 0]);
      pbox(b, kit.glow, 0.032 * k, 0.012 * k, fl * 0.6, fx, yt + 0.165 * k, s * (z0 + fl * 0.55), [0, s * 0.14, 0]);
    }
    b.cylb(kit.joint, 0.018 * k, cwL * 0.75, 0.004 * k, [cwX0 - cwL * 0.1, yt + 0.1 * k, s * (nz + nw * 0.45)], '-x', 6);
    exhaustBox(b, kit, frame([cwX1 + 0.05 * kx, cwT - 0.03 * k, s * nz], [0, 1, 0], [-1, 0, 0]), 0.035 * k, false);
  });
  antenna(b, kit, cwX0 - 0.1 * kx, cwT, -nz, 0.7 * k, 0.008 * k, [-0.15, 0, 0]);
  // ---- recoil spades at the tail on hydraulic arms (dug in when grounded, raised otherwise)
  const g = grounded(c);
  both((s) => {
    const a: V3 = [X(-1.42), y0 + 0.12 * k, s * Z(0.2)];
    const e: V3 = g ? [X(-1.78), 0.12 * k, s * Z(0.36)] : [X(-1.66), y0 + 0.24 * k, s * Z(0.34)];
    beam(b, kit.armor2, a, e, 0.06 * k, 0.07 * k);
    piston(b, kit, [X(-1.36), yt + 0.02 * k, s * Z(0.14)], [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2 + 0.04 * k, s * Z(0.28)], 0.02 * k, 0.55, fine);
    spade(b, kit, new THREE.Matrix4().makeRotationY(-Math.PI / 2).multiply(new THREE.Matrix4().makeRotationX(g ? -0.4 : 0.6)).setPosition(e[0] - 0.02 * k, e[1] + 0.02 * k, e[2]), 0.2 * k, g ? 0.16 * k : 0.12 * k, 0.02 * k, kit.shell);
  });
  const deck = (x: number, z: number) => {
    const az = Math.abs(z);
    if (x > cwX1 && x < cwX0 && Math.abs(az - nz) < nw / 2) return cwT;
    if (x > cwX1 && x < cwX0 && az < Z(0.25)) return yt + 0.05 * k;
    if (Math.abs(x - mx) < shL / 2 && az < Z(0.47)) return seatY;
    for (const [x0, x1, , ytp, w] of pro) if (x >= x0 && x <= x1 && az < w / 2) return ytp;
    return Math.abs(x) <= X(1.5) && az < Z(0.25) ? yt : -1;
  };
  return {
    deckAt: deck, top: cwT + 0.1 * k, custom: true, dressed: true,
    seat: (m) => {
      if (m === main) { collar(b, kit, m.x, seatY, m.z, m.r, seatY - 0.03 * k, 16); return { y: seatY, socket: true }; }
      return { y: ringSeat(b, kit, m, Math.max(yt, deck(m.x, m.z)), 0.02 * k, 12), socket: true };
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
function colossus(c: ChassisCtx): ChassisOut {
  // Multi-turret heavy (walks or rolls) as a MODULAR assembly (Mechabellum / modular-mech style): a dark structural
  // frame carrying separate modules with deep gaps between them, each in its own role colour:
  //   centre    team-colour main module (the centre guns), framed panel grid on its flanks
  //   nose      light wedge module with a dark lower plate; rear: dark engine module with grilles + exhaust stacks
  //   casemates light container-like side modules over the flanks carrying the side guns: team roof cap, framed
  //             recessed panels, vertical ribs, a dark band, joined to the centre by dark beams and hydraulic rams
  // Asymmetric: driver's hatch + periscopes front-left, ladder on the left casemate, antennas + cans left rear.
  const { b, kit, L, W, S, stance } = c;
  const kx = L / 4, kz = W / 3, k = Math.min(kx, kz);
  const fine = fineFor(S);
  const y0 = stance.y0;
  const X = (f: number) => f * kx, Z = (f: number) => f * kz;
  const G = 0.05 * k, deckY = y0 + 0.62, pTop = y0 + 0.74;
  // ---- frame: dark keel the modules sit on (shows in every gap)
  block(b, kit.mech, X(-0.1), y0, 0, X(3.7), Z(1.3), 0.3, { ch: 0.1 * k, bev: 0.03 * k, bot: 0.04 * k });
  // ---- centre module (team colour)
  const cX0 = X(-1.45), cX1 = X(1.15), cW = Z(1.04);
  block(b, kit.armor, (cX0 + cX1) / 2, y0 + 0.08, 0, cX1 - cX0, cW, deckY - y0 - 0.08, { top: [0.97, 0.9], ch: 0.12 * k, bev: 0.035 * k });
  both((s) => {
    for (const gx of [-0.9, -0.15, 0.6]) recessPanel(b, kit, frame([X(gx), y0 + 0.36, s * cW / 2], [0, 0, s], [1, 0, 0]), X(0.6), 0.2, 0.02 * k, { frame: kit.armor });
  });
  // Load-bearing outriggers continue into the front and rear track
  // guards. Low cut-outs between them expose the ram and final drive.
  both((s) => {
    const origin: V3 = [0, y0, 0], scale: V3 = [kx, 1, s * kz];
    weldedPlate(b, kit.mech, origin, scale, [
      [-1.863, .028, .246, .237, .895], [-1.433, -.022, .313, .498, .93],
      [.998, -.015, .287, .469, .976], [1.692, .06, .188, .317, .877],
    ]);
    weldedPlate(b, kit.armor2, origin, scale, [
      [.699, .132, .251, .376, .778], [1.074, .063, .43, .436, .704],
      [1.566, .086, .348, .363, .688], [1.897, .098, .187, .184, .474],
    ]);
    weldedPlate(b, kit.armor, origin, scale, [
      [-1.938, .174, .302, .217, .869], [-1.723, .124, .464, .365, .897],
      [-1.421, .13, .503, .371, .933], [-1.117, .082, .347, .227, .998],
    ]);
    piston(b, kit, [X(1.016), y0+.39, s*Z(.637)], [X(1.711), y0+.222, s*Z(.816)], .047*k, .58, fine);
    recessPanel(b, kit, frame([X(-1.589), y0+.489, s*Z(.903)], [-.132,1,0]),
      .319*kx, .416*kz, .049*k, { slats: 5, frame: kit.armor2 });
  });
  // ---- nose module: light wedge, dark lower plate, caged lamps
  const nX0 = cX1 + G, nX1 = X(2.02), nl = nX1 - nX0;
  weldedPlate(b, kit.shell, [0, y0, 0], [kx, 1, kz], [
    [1.143, 0.133, 0.514, 0.34], [1.264, 0.088, 0.594, 0.503], [1.551, 0.068, 0.55, 0.468],
    [1.842, 0.073, 0.304, 0.379], [2.037, 0.096, 0.191, 0.309],
  ]);
  block(b, kit.armor2, X(1.86), y0 + 0.02, 0, X(0.36), Z(0.8), 0.14, { top: [0.6, 0.9], shift: [-X(0.05), 0], ch: 0.05 * k, bev: 0.015 * k });
  both((s) => cagedLamp(b, kit, frame([X(1.72), y0 + 0.36, s * Z(0.36)], [0, 1, 0], [1, 0, 0]), 0.07 * k, fine));
  // ---- rear engine module (dark), grilles on top, twin exhaust stacks out the back
  const rX0 = X(-2.02), rX1 = cX0 - G, rl = rX1 - rX0, rh = 0.46;
  block(b, kit.armor2, (rX0 + rX1) / 2, y0 + 0.08, 0, rl, Z(1.1), rh, { top: [0.9, 0.88], ch: 0.1 * k, bev: 0.03 * k });
  recessPanel(b, kit, frame([(rX0 + rX1) / 2, y0 + 0.08 + rh, 0], [0, 1, 0]), rl * 0.6, Z(0.7), 0.03 * k, { slats: 5, frame: kit.armor2 });
  both((s) => exhaustBox(b, kit, frame([rX0 + X(0.06), y0 + 0.3, s * Z(0.36)], [-1, 0, 0], [0, 0, 1]), 0.06 * k, fine));
  towHooks(b, kit, frame([rX0 - 0.005, y0 + 0.2, 0], [-1, 0, 0], [0, 0, 1]), Z(0.7), 0.05 * k);
  // The single- and twin-gun variants share the same powertrain. A rear weapon or utility replaces
  // the top inspection hatch, never the lateral intake ducts.
  const clear = (x: number, z: number, r: number) => !c.mounts.some((m) => Math.hypot(x - m.x, z - m.z) < m.r + r);
  if (clear(X(-0.992), 0, 0.33 * k)) {
    block(b, kit.mech, X(-0.99), deckY - 0.015 * k, 0, X(0.83), Z(0.78), 0.084 * k, { ch: 0.092 * k });
    block(b, kit.armor2, X(-1.036), deckY + 0.055 * k, 0, X(0.714), Z(0.722), 0.123 * k,
      { top: [0.87, 0.86], shift: [0.04 * k, 0], ch: 0.105 * k, bev: 0.033 * k });
    const lidY = deckY + 0.178 * k;
    crewHatch(b, kit, frame([X(-1.069), lidY, 0], [0, 1, 0]), 0.203 * k, fine);
    both((s) => {
      beam(b, kit.joint, [X(-1.32), deckY + 0.094 * k, s * Z(0.332)], [X(-0.74), deckY + 0.145 * k, s * Z(0.342)], 0.076 * k, 0.072 * k);
      piston(b, kit, [X(-0.737), lidY, s * Z(0.16)], [X(-0.421), deckY + 0.019 * k, s * Z(0.19)], 0.037 * k, 0.55, false);
    });
  }
  // Recessed driver compartment behind the raked nose. In a gun installation the front breech fills this volume.
  if (clear(X(1.418), 0, 0.25 * k)) {
    block(b, kit.armor2, X(1.47), y0 + 0.325, 0, X(0.533), Z(0.718), 0.327,
      { top: [0.69, 0.8], shift: [-0.104 * k, 0], ch: 0.074 * k, bev: 0.027 * k });
    sight(b, kit, [X(1.4), y0 + 0.648, 0], 0.353 * k);
    both((s) => b.box(kit.joint, X(0.295), 0.048 * k, Z(0.081), X(1.61), y0 + 0.489, s * Z(0.342), 0.012 * k, [0, 0, -0.67]));
  }
  // ---- side casemates (light container modules) over the flanks, carrying the side guns
  const side = c.mounts.filter((m) => Math.abs(m.z) > 0.4 * kz);
  const sx = side.length ? side[0].x : X(0.08), sz = side.length ? Math.abs(side[0].z) : Z(0.9);
  const hw = Z(0.4), zc = sz + Z(0.12), cl = X(1.9), cy0 = y0 + 0.1;
  both((s) => {
    // Flank gunboats: high, broad saddles and two low sweeping bows with open channels beside the centre hull.
    const root: V3 = [sx, cy0, s * zc], scale: V3 = [kx, 1, s * kz];
    weldedPlate(b, kit.armor2, root, scale, [
      [-1.236, 0.022, 0.24, 0.179, 0.063], [-0.879, -0.032, 0.401, 0.357],
      [-0.29, -0.051, 0.428, 0.428], [0.599, -0.033, 0.396, 0.422, 0.02],
      [1.055, 0.034, 0.344, 0.319, 0.107], [1.394, 0.102, 0.227, 0.178, 0.136],
    ]);
    weldedPlate(b, kit.shell, root, scale, [
      [-1.018, 0.152, 0.387, 0.246], [-0.781, 0.126, 0.544, 0.383],
      [-0.504, 0.102, 0.593, 0.417], [0.473, 0.108, 0.593, 0.446],
      [0.805, 0.137, 0.532, 0.398, 0.035], [1.046, 0.17, 0.436, 0.328, 0.094],
      [1.334, 0.216, 0.332, 0.228, 0.127], [1.455, 0.22, 0.277, 0.152, 0.142],
    ]);
    weldedPlate(b, kit.armor, root, scale, [
      [-0.869, 0.419, 0.52, 0.225], [-0.579, 0.467, 0.64, 0.335],
      [0.497, 0.468, 0.64, 0.377], [0.882, 0.411, 0.555, 0.332, 0.048],
      [1.243, 0.311, 0.388, 0.209, 0.127],
    ]);
    block(b, kit.joint, sx + X(1.371), cy0 + 0.151, s * (zc + Z(0.132)), X(0.166), Z(0.432), 0.118, { ch: 0.057 * k, bev: 0.019 * k });
    pbox(b, kit.lamp, X(0.027), 0.046, Z(0.237), sx + X(1.452), cy0 + 0.208, s * (zc + Z(0.132)));
    const ox = s * (zc + hw);
    // Raised access panels and a recoil channel on the long track decks.
    if (clear(sx, s * zc, .405 * k)) {
      weldedPlate(b, kit.armor2, root, scale, [
        [-.572, .563, .624, .219], [-.378, .591, .722, .244],
        [.423, .592, .722, .253], [.767, .483, .566, .159, .033],
      ]);
      recessPanel(b, kit, frame([sx+X(.011),cy0+.724,s*zc], [0,1,0]), X(.568), Z(.256), .039*k, { slats: 6 });
    }
    // Reinforced forward third, slotted heat exchanger aft and a dropped hydraulic sponson.
    applique(b, kit, [sx + cl * 0.185, cy0 + 0.235, ox], cl * 0.59, 0.405 * k, 0.115 * k, 2);
    recessPanel(b, kit, frame([sx - cl * 0.268, cy0 + 0.29, ox], [0, 0, s]), cl * 0.245, 0.245 * k, 0.035 * k, { frame: kit.armor2, slats: 5 });
    const pod = sx - cl * 0.52;
    block(b, kit.mech, pod, cy0 + 0.04, s * zc, 0.58 * kx, hw * 1.52, 0.4 * k, { ch: 0.07 * k });
    block(b, kit.armor2, pod - 0.08 * kx, cy0 + 0.11, s * zc, 0.54 * kx, hw * 1.67, 0.41 * k, { top: [0.79, 0.83], shift: [-0.048 * k, 0], ch: 0.077 * k });
    radiator(b, kit, [pod - 0.115 * kx, cy0 + 0.52 * k, s * zc], 0.163 * k);
    hose(b, kit, [pod - 0.16 * kx, cy0 + 0.25, s * zc], [rX1, cy0 + 0.24, s * Z(0.4)], 0.042 * k, 0.2);
    // connectors to the centre module: two dark beams and a ram in the gap
    for (const bx of [sx - cl * 0.3, sx + cl * 0.25]) beam(b, kit.mech, [bx, y0 + 0.3, s * cW * 0.45], [bx, y0 + 0.3, s * (zc - hw + 0.02)], 0.09 * k, 0.12 * k);
    piston(b, kit, [sx - cl * 0.05, y0 + 0.46, s * cW * 0.47], [sx - cl * 0.05, y0 + 0.5, s * (zc - hw * 0.9)], 0.025 * k, 0.5, fine);
    smokeLaunchers(b, kit, frame([sx + cl * 0.42, pTop, s * (zc + hw * 0.5)], [0, 1, 0], [Math.cos(0.45), 0, s * Math.sin(0.45)]), 3, 0.028 * k);
  });
  ladder(b, kit, [sx - cl * 0.36, 0.05, -(zc + hw) - 0.03 * k], [sx - cl * 0.36, pTop, -(zc + hw) - 0.03 * k], 0.13 * k, [1, 0, 0], [0, 0, -1], 0.03 * k);
  // ---- deck kit: driver's hatch front-left, antennas + jerry cans left rear
  crewHatch(b, kit, frame([X(0.9), deckY, -Z(0.26)], [0, 1, 0]), 0.08 * k, fine);
  periscopes(b, kit, X(1.02), deckY, -Z(0.26), 3, 0.04 * k);
  jerryCans(b, kit, frame([(rX0 + rX1) / 2, y0 + 0.08 + rh, -Z(0.44)], [0, 1, 0], [1, 0, 0]), 2, 0.08 * k);
  antenna(b, kit, rX0 + X(0.12), y0 + 0.08 + rh, -Z(0.46), 1.0 * k, 0.009 * k, [-0.15, 0, 0]);
  antenna(b, kit, X(-1.2), deckY, -Z(0.4), 0.7 * k, 0.008 * k, [-0.1, 0, 0]);
  b.decal(0.24 * k, 0.24 * k, X(0.4), deckY + 0.004, Z(0.3), atlasUV(1), 0);
  const deck = (x: number, z: number) => {
    const az = Math.abs(z);
    if (az > zc - hw && az < zc + hw && x > sx - cl / 2 && x < sx + cl / 2) return pTop;
    if (az < cW / 2 && x > cX0 && x < cX1) return deckY;
    if (az < cW / 2 && x >= cX1 && x < nX1) return y0 + 0.12 + (deckY - y0 - 0.16) * Math.max(0, 1 - (x - nX0) / nl);
    if (az < Z(0.55) && x <= rX1 && x > rX0) return y0 + 0.08 + rh;
    return Math.abs(x) < X(2) && az < Z(1.4) ? y0 + 0.3 : -1;
  };
  const H = { deck };
  return {
    deckAt: deck, top: pTop + 0.1 * k, custom: true, dressed: true,
    seat: (m) => {
      if (Math.abs(m.z) > 0.4 * kz) return { y: ringSeat(b, kit, m, pTop, 0.02 * k, 16), socket: true };
      const base = Math.max(y0, H.deck(m.x, m.z));
      if (m.x > X(1.2)) {
        // nose barbette rising off the glacis to deck level
        const y = deckY + 0.02 * k;
        frustum(b, kit.armor, ngon(8, m.r * 1.45, m.r * 1.45, Math.PI / 8, m.x, m.z), base - 0.1 * k, y - base + 0.1 * k, { top: [0.9, 0.9], bev: 0.01 * k });
        return { y: ringSeat(b, kit, m, y, 0.015 * k, 16), socket: true };
      }
      return { y: ringSeat(b, kit, m, base, 0.03 * k, 14), socket: true };
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
function juggernaut(c: ChassisCtx): ChassisOut {
  // Breaching gun-citadel, built round its medium main gun (1.5 cells, the same on every hull): the mass steps up into
  // the gun. A wide low chevron lower hull with a wall of frontal armour (plate stacks + ERA) and a full-width toothed
  // mine plough, a set-back casemate tier, and on it the CITADEL that twists with the gun (mech torso mode): a low
  // armoured body under the gun, a raked glacis below the barrel and two tall stepped gun walls flanking the housing so
  // the gun sits deep in an armoured slot (top-down: the light gun framed by two dark walls). The light gun rides a
  // raised bay on the right wall's back, a sensor block caps the left wall, a reactor bustle overhangs the rear.
  // Asymmetric: commander's cupola front left, exhaust right rear, jerry cans + antenna left rear, ladder right flank.
  const { b, kit, L, W, S, stance } = c;
  const kx = L / 3, kz = W / 4, k = Math.min(kx, kz);
  const fine = fineFor(S);
  const y0 = stance.y0, yt = Math.max(stance.yt, y0 + 0.15 * k);
  frustum(b, kit.mech, sc(mirrorPlan([[1.3, 0.5], [1.0, Math.min(stance.wi, 1.5)], [-1.3, Math.min(stance.wi, 1.5)], [-1.45, 1.0]]), kx, 1), y0, yt - y0 + 0.02, { bev: 0.02 });
  const t1 = sc(mirrorPlan([[1.52, 0.3], [0.45, 1.98], [-0.95, 1.98], [-1.48, 1.1]]), kx, kz);
  const h1 = 0.3 * k, y1 = yt - 0.05 * k;
  frustum(b, kit.armor, t1, y1, h1, { top: [0.9, 0.93], shift: [-0.06 * kx, 0], bot: 0.04 * k, bev: 0.012 * k });
  const d1 = y1 + h1;
  // frontal wall: plate stack + ERA on the two chevron facets (t1 points 0->1 is the right front facet, last->0 left)
  both((s) => {
    const a: P2 = [1.52 * kx, 0.3 * kz * s], e: P2 = [0.45 * kx, 1.98 * kz * s];
    const ta: P2 = [a[0] * 0.9 - 0.06 * kx, a[1] * 0.93], te: P2 = [e[0] * 0.9 - 0.06 * kx, e[1] * 0.93];
    const p0: V3 = [(a[0] + e[0]) / 2, y1 + h1 * 0.12, (a[1] + e[1]) / 2], p1: V3 = [(ta[0] + te[0]) / 2, y1 + h1 * 0.92, (ta[1] + te[1]) / 2];
    const F = facePlate(b, kit, kit.armor2, p0, p1, [e[0] - a[0], 0, e[1] - a[1]], Math.hypot(e[0] - a[0], e[1] - a[1]) * 0.86, 0.04 * k, [1, 0.3, s], { standoff: 0.014 * k, gap: 0.03 * k, fill: 1 });
    eraGrid(b, kit, sub(F, 0, 0.014 * k + 0.04 * k, 0), 2, 5, Math.hypot(e[0] - a[0], e[1] - a[1]) * 0.15, h1 * 0.4, 0.03 * k, kit.panel);
  });
  frustumPlates(b, kit, kit.armor2, t1, y1, h1, 0.91, 0.03 * k, { standoff: 0.01 * k, gap: 0.022 * k, f0: 0.15, f1: 0.85, skip: (i) => i === 0 || i === t1.length - 1 || i === 3, widthK: 0.8 });
  // tier 2: set-back casemate the citadel turns on
  const t2 = sc(mirrorPlan([[0.74, 0.26], [0.05, 1.4], [-0.85, 1.4], [-1.3, 0.8]]), kx, kz);
  const h2 = 0.22 * k;
  frustum(b, kit.mech, scalePlan(t2, 1.04, 1.03), d1 - 0.03 * k, 0.06 * k, { top: [0.99, 0.99], bev: 0.01 * k });
  frustum(b, kit.armor2, t2, d1 + 0.02 * k, h2 - 0.02 * k, { top: [0.86, 0.88], shift: [-0.06 * kx, 0], bev: 0.012 * k });
  frustumPlates(b, kit, kit.panel, t2, d1 + 0.02 * k, h2 - 0.02 * k, 0.87, 0.025 * k, { standoff: 0.008 * k, gap: 0.018 * k, f0: 0.15, f1: 0.85, skip: (i) => i > 1 && i < t2.length - 2, widthK: 0.78 });
  const d2 = d1 + h2;
  const main = c.mounts.filter((m) => m.mod.kind === 'weapon').reduce<MountSpec | undefined>((a, m) => (!a || m.r > a.r ? m : a), undefined);
  const mx = -0.28 * kx; // twist pivot (the citadel sits a little forward of the main mount, over the hull centre)
  // slewing ring: dark drum + joint band on the casemate roof
  b.cylb(kit.mech, 0.8 * k, 0.08 * k, 0.015 * k, [mx, d2 - 0.02 * k, 0], 'y', 18);
  b.cylb(kit.joint, 0.72 * k, 0.03 * k, 0.008 * k, [mx, d2 + 0.035 * k, 0], 'y', 18);
  const P = d2 + 0.07 * k;
  // Raised sponsons flank the low casemate. A pale applique nose, dark radiator
  // and removable drive cover read as separate masses even from straight above.
  both((s) => {
    // Outriggers flare around the swept volume of the casemate. Each curves in toward the plough,
    // then climbs over a gap above the suspended track drive to a high radiator fairing at the stern.
    const scale: V3 = [kx, k, s * kz], root: V3 = [0, d1, 0];
    weldedPlate(b, kit.armor2, root, scale, [
      [-1.274, -0.04, 0.237, 0.146, 1.487], [-0.911, -0.081, 0.367, 0.263, 1.667],
      [-0.487, -0.105, 0.332, 0.284, 1.699], [0.031, -0.02, 0.214, 0.25, 1.679],
      [0.393, -0.01, 0.158, 0.207, 1.584], [0.797, -0.028, 0.095, 0.143, 1.217],
      [1.061, -0.052, 0.049, 0.083, 0.861],
    ]);
    weldedPlate(b, kit.shell, root, scale, [
      [-0.211, 0.14, 0.239, 0.151, 1.686], [0.026, 0.127, 0.319, 0.223, 1.679],
      [0.362, 0.096, 0.241, 0.233, 1.552], [0.709, 0.054, 0.149, 0.172, 1.296],
      [0.979, 0.025, 0.077, 0.072, 0.949],
    ]);
    const inlet = frame([-0.667 * kx, d1 + 0.345 * k, s * 1.691 * kz], [0.087, 1, 0], [0, 0, 1]);
    recessPanel(b, kit, inlet, 0.362 * kz, 0.605 * kx, 0.074 * k, { slats: 7, frame: kit.joint, slatMat: kit.armor });
    beam(b, kit.joint, [0.294 * kx, d1 + 0.213 * k, s * 1.709 * kz], [0.854 * kx, d1 + 0.072 * k, s * 1.184 * kz], 0.057 * k, 0.063 * k);
    // Twin hydraulic cylinders tucked under the cheeks of the main bearing.
    piston(b, kit, [0.76 * kx, d1 + 0.04 * k, s * 0.48 * kz], [0.19 * kx, d2 - 0.03 * k, s * 0.56 * kz], 0.048 * k, 0.6, fine);
  });
  // Lower return guards bridge the gap from the track armour to the
  // plough cylinders. Raised rear corners protect the intake shoulders.
  both((s) => {
    const scale: V3 = [kx, k, s * kz], root: V3 = [0, yt, 0];
    weldedPlate(b, kit.armor2, root, scale, [
      [-1.342, -.173, .166, .214, 1.517], [-.858, -.23, .328, .272, 1.797],
      [.387, -.207, .303, .319, 1.796], [.913, -.097, .175, .204, 1.579],
    ]);
    weldedPlate(b, kit.armor, root, scale, [
      [-1.288, .021, .193, .227, 1.53], [-.947, .061, .386, .265, 1.761],
      [-.394, .072, .387, .16, 1.917], [.242, .028, .241, .112, 1.959],
    ]);
    applique(b, kit, [-.177*kx, yt-.005*k, s*2.039*kz], 1.426*kx, .322*k, .094*k, 3, kit.armor2);
  });
  // mine plough: two V halves of toothed blades across the front, on push arms and rams
  const pw = yt * 0.78;
  both((s) => {
    const a: P2 = [1.78 * kx, 0], e: P2 = [0.72 * kx, s * 2.0 * kz];
    const len = Math.hypot(e[0] - a[0], e[1] - a[1]), yaw = Math.atan2(s * (e[0] - a[0]), s * (e[1] - a[1]));
    const M = new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationZ(0.35)).setPosition((a[0] + e[0]) / 2, 0.04 * k + pw / 2, (a[1] + e[1]) / 2);
    b.g(bevBox(0.05 * k, pw, len, 0.01 * k), kit.armor2, M);
    b.g(new THREE.BoxGeometry(0.03 * k, 0.04 * k, len * 0.96), kit.hazard, M.clone().multiply(new THREE.Matrix4().makeTranslation(0.031 * k, pw / 2 - 0.02 * k, 0)));
    const nT = 6;
    for (let i = 0; i < nT; i++) {
      const zz = -len / 2 + (len * (i + 0.5)) / nT;
      const shoe = sub(M, 0.025 * k, -0.035 * k, zz);
      armorPlate(b, kit, kit.joint, sub(shoe, 0, 0, 0, 0, 0, -Math.PI / 2),
        rectP(pw * 0.69, len / nT * 0.93, 0.028 * k), 0.032 * k, { standoff: 0.006 * k });
      b.g(new THREE.BoxGeometry(0.16 * k, 0.04 * k, 0.085 * k), kit.steel, M.clone().multiply(new THREE.Matrix4().makeTranslation(0.08 * k, -pw / 2 + 0.005, zz)).multiply(new THREE.Matrix4().makeRotationZ(-0.6)));
    }
    beam(b, kit.mech, [1.30 * kx, 0.1 * k + pw * 0.5, s * 0.8 * kz], [0.95 * kx, y0 + 0.05 * k, s * 1.2 * kz], 0.08 * k, 0.09 * k);
    piston(b, kit, [1.15 * kx, d1 - 0.04 * k, s * 0.7 * kz], [1.39 * kx, 0.04 * k + pw * 0.9, s * 0.62 * kz], 0.03 * k, 0.55, fine);
    cagedLamp(b, kit, frame([0.8 * kx, d1, s * 1.45 * kz], [0, 1, 0], [1, 0, 0]), 0.08 * k, fine);
  });
  // commander's cupola (front left, clear of the citadel's sweep), driver's periscopes, crew hatch
  cupola(b, kit, 0.55 * kx, d1, -1.25 * kz, 0.12 * k, { fine });
  periscopes(b, kit, 0.62 * kx, d2, -0.18 * kz, 3, 0.045 * k, -0.2);
  crewHatch(b, kit, frame([0.25 * kx, d2, 0.95 * kz], [0, 1, 0]), 0.08 * k, fine);
  // rear deck: grille, exhaust (right), jerry cans + antenna (left), ladder on the right flank, tow hooks
  recessPanel(b, kit, frame([-1.28 * kx, d1, -0.15 * kz], [0, 1, 0]), 0.2 * kx, 0.7 * kz, 0.03 * k, { slats: 4, frame: kit.armor2 });
  exhaustBox(b, kit, frame([-1.25 * kx, d1, 0.9 * kz], [0, 1, 0], [0, 0, 1]), 0.06 * k, fine);
  jerryCans(b, kit, frame([-1.2 * kx, d1, -1.2 * kz], [0, 1, 0], [0, 0, 1]), 3, 0.09 * k);
  antenna(b, kit, -1.25 * kx, d1, -1.6 * kz, 1.0 * k, 0.009 * k, [-0.15, 0, 0]);
  ladder(b, kit, [-0.4 * kx, 0.05, 1.98 * kz], [-0.4 * kx, d1, 1.98 * kz * 0.95], 0.13 * k, [1, 0, 0], [0, 0, 1], 0.04 * k);
  towHooks(b, kit, frame([-1.46 * kx, y1 + 0.1 * k, 0], [-1, 0, 0], [0, 0, 1]), 0.9 * kz, 0.05 * k);
  b.decal(0.26 * k, 0.26 * k, 0.75 * kx, d1 + 0.004, 1.2 * kz, atlasUV(1), 0);

  // ---- the citadel (twists with the guns); frame origin on the slewing ring, +x forward
  const wz = 0.96 * k; // gun-wall centre line (inner face clear of the widest medium housing, 0.7)
  const WT = 1.08 * k; // wall top
  const hp0: V3 = [0.22 * k, 0.6 * k, 0], hp1: V3 = [-0.5 * k, WT - 0.13 * k, wz];
  const citadel = (t: Bld) => {
    t.cylb(kit.mech, 0.66 * k, 0.06 * k, 0.012 * k, [0, 0, 0], 'y', 16);
    // Deep elevating cradle. The two raised rails frame even a light
    // gun and lead back to the removable ammunition cassettes.
    both((s) => {
      const scale: V3 = [k,k,s*k], root: V3 = [0,0,0];
      weldedPlate(t, kit.armor2, root, scale, [
        [-.738,.282,.491,.202,.422], [-.365,.303,.562,.177,.459],
        [.388,.26,.557,.174,.439], [.863,.059,.216,.111,.319],
      ]);
      piston(t,kit,[-.389*k,.531*k,s*.53*k],[.526*k,.472*k,s*.481*k],.057*k,.558,fine);
    });
    block(t, kit.mech, -0.2 * k, 0.02 * k, 0, 1.7 * k, 1.5 * k, 0.4 * k, { top: [0.94, 0.94], ch: 0.16 * k, bev: 0.02 * k });
    block(t, kit.armor, -0.24 * k, 0.04 * k, 0, 1.62 * k, 1.86 * k, 0.34 * k, { top: [0.9, 0.86], ch: 0.2 * k, bev: 0.025 * k, bot: 0.02 * k });
    block(t, kit.armor2, 0.62 * k, 0.03 * k, 0, 0.42 * k, 1.26 * k, 0.36 * k, { top: [0.3, 0.84], shift: [-0.12 * k, 0], ch: 0.1 * k, bev: 0.02 * k, bot: 0.015 * k });
    pbox(t, kit.plasma, 0.03 * k, 0.05 * k, 0.6 * k, 0.69 * k, 0.17 * k, 0, [0, 0, -1.0]);
    both((s) => {
      const z = s * wz;
      // The outer arches follow the recoil axis. The locks key into
      // the dark inner ribs and the trailing ends support the pod seats.
      const root: V3 = [0, 0, z], scale: V3 = [k, k, s * k];
      weldedPlate(t, kit.mech, root, scale, [
        [-0.932, 0.204, 0.681, 0.115], [-0.566, 0.147, 1.014, 0.219],
        [-0.2, 0.142, 0.962, 0.245], [0.179, 0.16, 0.831, 0.228],
        [0.532, 0.126, 0.608, 0.214], [0.813, 0.108, 0.266, 0.103],
      ]);
      weldedPlate(t, kit.armor, root, scale, [
        [-1.094, 0.35, 0.636, 0.111, 0.061], [-0.79, 0.346, 0.942, 0.231, 0.059],
        [-0.442, 0.297, 1.087, 0.271, 0.022], [-0.237, 0.339, 1.073, 0.268, 0.04],
        [0.135, 0.293, 0.912, 0.286, 0.059], [0.507, 0.224, 0.685, 0.24, 0.106],
        [0.728, 0.197, 0.341, 0.137, 0.056],
      ]);
      weldedPlate(t, kit.shell, root, scale, [
        [0.02, 0.699, 0.871, 0.104, 0.198], [0.289, 0.522, 0.864, 0.128, 0.225],
        [0.512, 0.316, 0.668, 0.148, 0.24], [0.738, 0.184, 0.382, 0.091, 0.212],
        [0.842, 0.158, 0.267, 0.05, 0.171],
      ]);
      recessPanel(t, kit, frame([-0.434 * k, 0.744 * k, z + s * 0.292 * k], [0, 0.175, s], [0, 1, 0]),
        0.278 * k, 0.37 * k, 0.054 * k, { slats: 5 });
      // Deep keyed trunnion cap and the tapered forward blast shield turn with the casemate.
      const axis = s > 0 ? 'z' : '-z';
      t.cylb(kit.mech, 0.214 * k, 0.127 * k, 0.022 * k, [0.14 * k, 0.59 * k, s * 1.21 * k], axis, 16);
      t.cylb(kit.joint, 0.176 * k, 0.045 * k, 0.01 * k, [0.14 * k, 0.59 * k, s * 1.332 * k], axis, 16);
      t.cyl(kit.armor, 0.142 * k, 0.124 * k, 0.048 * k, [0.14 * k, 0.59 * k, s * 1.37 * k], axis, 8);
      t.cyl(kit.steel, 0.048 * k, 0.043 * k, 0.019 * k, [0.14 * k, 0.59 * k, s * 1.411 * k], axis, 6);
      piston(t, kit, [-0.72 * k, 0.48 * k, s * 1.28 * k], [-0.045 * k, 0.65 * k, s * 1.31 * k], 0.043 * k);
      // trunnion bearing in the wall's inner face + the pin into the gun
      t.cylb(kit.joint, 0.13 * k, 0.12 * k, 0.015 * k, [hp0[0] - 0.02 * k, hp0[1] - 0.06 * k, s > 0 ? z - 0.29 * k : z + 0.17 * k], 'z', 12);
      t.cyl(kit.mech, 0.06 * k, 0.06 * k, 0.36 * k, [hp0[0] - 0.02 * k, hp0[1] - 0.06 * k, s > 0 ? 0.36 * k : -0.72 * k], 'z', 8);
    });
    // light-gun bay on the right wall's back (the pod sinks in it), sensor block + mast on the left wall
    block(t, kit.armor2, -0.5 * k, 0.3 * k, wz, 0.62 * k, 0.6 * k, WT - 0.34 * k, { top: [0.9, 0.9], ch: 0.1 * k, bev: 0.02 * k });
    block(t, kit.mech, -0.5 * k, WT - 0.06 * k, wz, 0.46 * k, 0.46 * k, 0.04 * k, { ch: 0.08 * k, bev: 0.01 * k });
    block(t, kit.armor2, -0.42 * k, WT, -wz, 0.3 * k, 0.26 * k, 0.12 * k, { top: [0.8, 0.8], ch: 0.04 * k, bev: 0.012 * k });
    sight(t, kit, [-0.39 * k, WT + 0.116 * k, -wz], 0.21 * k);
    antenna(t, kit, -0.6 * k, WT, -wz - 0.06 * k, 0.8 * k, 0.008 * k, [-0.2, 0, 0]);
    // Armored feed cassette with split doors and inspection port under the back of the breech.
    // It rotates with the gun to keep the return lines clear of the static plough.
    block(t, kit.joint, -0.731 * k, 0.374 * k, 0, 0.639 * k, 1.19 * k, 0.123 * k, { ch: 0.084 * k, bev: 0.019 * k });
    both((s) => {
      const z = s * 0.295 * k;
      block(t, kit.armor2, -0.803 * k, 0.477 * k, z, 0.63 * k, 0.55 * k, 0.198 * k,
        { top: [0.79, 0.84], shift: [-0.045 * k, 0], ch: 0.072 * k, bev: 0.026 * k });
      block(t, kit.armor, -0.842 * k, 0.663 * k, z, 0.417 * k, 0.406 * k, 0.057 * k, { ch: 0.047 * k, bev: 0.016 * k });
      if (s < 0) crewHatch(t, kit, frame([-0.85 * k, 0.717 * k, z], [0, 1, 0]), 0.163 * k, fine);
      else recessPanel(t, kit, frame([-0.85 * k, 0.72 * k, z], [0, 1, 0]), 0.28 * k, 0.32 * k, 0.052 * k, { slats: 5, frame: kit.joint });
      const lineZ = s * 0.57 * k;
      piston(t, kit, [-1.175 * k, 0.58 * k, lineZ], [-0.41 * k, 0.842 * k, lineZ], 0.052 * k, 0.58);
      t.cylb(kit.joint, 0.116 * k, 0.203 * k, 0.014 * k, [-0.419 * k, 0.842 * k, s * 0.558 * k], s > 0 ? 'z' : '-z', 12);
      // Lifting eyes on the armoured gun walls, set forward of the sensor and shoulder socket.
      block(t, kit.shell, 0.142 * k, WT - 0.159 * k, s * wz, 0.369 * k, 0.264 * k, 0.127 * k,
        { top: [0.73, 0.86], shift: [-0.037 * k, 0], ch: 0.038 * k });
      handrail(t, kit, [[0.024 * k, WT - 0.035 * k, s * wz], [0.186 * k, WT - 0.035 * k, s * wz]], 0.018 * k, 0.061 * k);
    });
    // reactor bustle overhanging the rear: dark block, glowing vent stack, twin exhausts
    block(t, kit.mech, -1.12 * k, 0.08 * k, 0, 0.36 * k, 1.1 * k, 0.5 * k, { top: [0.8, 0.9], shift: [-0.04 * k, 0], ch: 0.08 * k, bev: 0.015 * k });
    for (const f of [0.2, 0.32, 0.44]) pbox(t, kit.plasma, 0.02 * k, 0.04 * k, 0.8 * k, -1.31 * k, f * k, 0);
    both((s) => {
      t.cylb(kit.joint, 0.134 * k, 0.102 * k, 0.016 * k, [-1.19 * k, 0.562 * k, s * 0.317 * k], 'y', 14);
      t.cyl(kit.mech, 0.103 * k, 0.103 * k, 0.012 * k, [-1.19 * k, 0.662 * k, s * 0.317 * k], 'y', 14);
      t.cyl(kit.hot, 0.061 * k, 0.061 * k, 0.013 * k, [-1.19 * k, 0.673 * k, s * 0.317 * k], 'y', 12);
    });
  };
  if (!main) {
    const tb = new Bld(), g = new THREE.Group();
    g.position.set(mx, P, 0);
    citadel(tb);
    tb.mount(g);
    c.body.add(g);
  }
  const t2top = scalePlan(t2, 0.86, 0.88, -0.05 * kx, 0);
  const deck = (x: number, z: number) => (inPlan(t2top, x, z) ? d2 : inPlan(t1, x, z) ? d1 : -1);
  return {
    deckAt: deck, top: P + WT, custom: true, dressed: true,
    seat: (m) => {
      if (m === main) return { y: P, socket: true };
      // a utility (shield, repair rig, ...) on a dark mast at its own mount, over the citadel
      const y = P + WT + 0.1 * k;
      block(b, kit.mech, m.x, d2 - 0.05, m.z, m.r * 0.5, m.r * 0.5, y - d2 + 0.08, { ch: m.r * 0.12, bev: m.r * 0.04 });
      collar(b, kit, m.x, y, m.z, m.r, y - 0.04, 12);
      return { y, socket: true };
    },
    torso: main ? (t) => { citadel(t); return { hp: [hp0, hp1], at: [mx, P, 0] }; } : undefined,
  };
}

registerChassis('hex', warden);
registerChassis(['long', 'longarm'], longarm);
registerChassis('colossus', colossus);
registerChassis('juggernaut', juggernaut);
registerTorso('juggernaut');
