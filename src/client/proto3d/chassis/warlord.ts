import { mantle } from './capital.ts';
import { grille } from './hs-kit-vehicles.ts';
import { castShell } from './vehicle-fittings.ts';
import { director, intercooler } from './field-kit.ts';
// Heavy assault walker. Two independent shoulder races flank the helmet,
// leaving the reinforced forearms free for direct fire or melee tools.
import * as THREE from 'three';
import { ellRing, type P2, type V3 } from '../geo.ts';
import { registerChassis, type ChassisCtx, type ChassisOut, type Hip, type MountSpec } from './registry.ts';
import { beam, block, both, collar, exhaust } from './shapes.ts';
import {
  antenna, armorPlate, cableBundle, crewHatch, exhaustBox, fineFor, frame, hexSec, ladder,
  piston, plateStack, recessPanel, rectP, trapP,
} from './hs-kit.ts';
import { armSeat, mechArmHS } from './walkers.ts';

function warlord(c: ChassisCtx): ChassisOut {
  const { b, kit, W, L, stance } = c;
  const k = Math.min(W / 4, L / 3);
  const fine = fineFor(c.S);
  const biped = stance.legs === 'biped';
  const t = biped ? stance.thick * 1.16 : 0.24 * k;
  let pelvisY: number;
  if (biped) pelvisY = Math.max(stance.hipY, 2.237 * k);
  else {
    pelvisY = stance.legs === 'spider' ? stance.hipY + 0.4 * k : stance.y0 + 0.55 * k;
    // pedestal: dark turntable drum with an armour skirt ring the torso turns on
    b.cylb(kit.mech, 0.62 * k, pelvisY - stance.y0 + 0.02, 0.06 * k, [-0.1 * k, stance.y0 - 0.02, 0], 'y', 12);
    b.cylb(kit.armor2, 0.7 * k, 0.12 * k, 0.03 * k, [-0.1 * k, pelvisY - 0.3 * k, 0], 'y', 12);
  }
  // ---- pelvis: dark frame block between the hip drums, armoured codpiece, two tassets
  block(b, kit.mech, -0.12 * k, pelvisY - 0.28 * k, 0, 0.66 * k, 0.76 * k, 0.48 * k, { top: [0.86, 1.06], ch: 0.12 * k, bev: 0.025 * k });
  armorPlate(b, kit, kit.armor, frame([0.24 * k, pelvisY - 0.1 * k, 0], [1, -0.3, 0], [0, 0, 1]), trapP(0.5 * k, 0.32 * k, 0.5 * k, 0.06 * k), 0.07 * k, { standoff: 0.03 * k });
  both((s) => armorPlate(b, kit, kit.armor2, frame([0.04 * k, pelvisY - 0.18 * k, s * 0.4 * k], [0.4, -0.2, s], [0, 1, 0]), rectP(0.36 * k, 0.36 * k, 0.05 * k), 0.05 * k, { standoff: 0.02 * k }));
  b.cylb(kit.joint,0.169*k,1.25*k,0.024*k,[-0.15*k,pelvisY,-0.625*k],'z',14);
  both(s => castShell(b,kit.armor2,[0,pelvisY,0],[k,k,s*k],[
    [-0.423,-0.058,0.122,0.087,0.407],[-0.219,-0.081,0.229,0.178,0.495],
    [0.135,-0.157,0.16,0.157,0.494],[0.297,-0.234,-0.063,0.096,0.364],
  ],4.5));
  // ---- spine column (waist) + stabiliser rams
  b.cylb(kit.joint, 0.24 * k, 0.48 * k, 0.03 * k, [-0.15 * k, pelvisY + 0.02 * k, 0], 'y', 12);
  b.cyl(kit.mech, 0.3 * k, 0.3 * k, 0.06 * k, [-0.15 * k, pelvisY + 0.12 * k, 0], 'y', 12);
  both((s) => piston(b, kit, [0.08 * k, pelvisY - 0.05 * k, s * 0.26 * k], [0.06 * k, pelvisY + 0.45 * k, s * 0.24 * k], 0.045 * k, 0.55, fine));
  const ty0 = pelvisY + 0.37 * k, th = 1.02 * k, ty1 = ty0 + th;
  // ---- barrel chest: dark faceted core (hunched forward), chest stack, side shells, belly plate
  b.loft(kit.mech, [
    hexSec(-0.62 * k, ty0 + 0.04 * k, 0.5 * k, 0.62 * k, ty0 + 0.2 * k, ty1 - 0.32 * k, 0.4 * k, ty1 - 0.08 * k),
    hexSec(0.0, ty0, 0.6 * k, 0.76 * k, ty0 + 0.18 * k, ty1 - 0.26 * k, 0.5 * k, ty1),
    hexSec(0.46 * k, ty0 + 0.04 * k, 0.5 * k, 0.66 * k, ty0 + 0.2 * k, ty1 - 0.3 * k, 0.42 * k, ty1 - 0.12 * k),
  ]);
  // chest outline: x across the chest, z up it (narrower at the top)
  const chest: P2[] = [[-0.5, -0.36], [0.5, -0.36], [0.56, 0.12], [0.36, 0.4], [-0.36, 0.4], [-0.56, 0.12]].map(([x, z]) => [x * k, z * k] as P2);
  plateStack(b, kit, kit.armor, frame([0.52 * k, ty0 + th * 0.5, 0], [0.9, 0.42, 0], [0, 0, 1]), chest, [
    { inset: 0, thick: 0.08 * k, standoff: 0.04 * k },
    { inset: 0.09 * k, thick: 0.06 * k, shift: [0, 0.03 * k], mat: kit.panel },
    { inset: 0.22 * k, thick: 0.05 * k, shift: [0, 0.06 * k] },
  ], { gap: 0.05 * k });
  both((s) => {
    armorPlate(b, kit, kit.armor, frame([-0.08 * k, ty0 + th * 0.5, s * 0.78 * k], [0, 0.15, s], [1, 0, 0]), trapP(0.92 * k, th * 0.62, th * 0.78, 0.08 * k), 0.07 * k, { standoff: 0.03 * k });
    armorPlate(b, kit, kit.armor2, frame([-0.12 * k, ty0 + th * 0.48, s * 0.86 * k], [0, 0.1, s], [1, 0, 0]), rectP(0.5 * k, th * 0.36, 0.05 * k), 0.05 * k, { standoff: 0.01 * k });
  });
  armorPlate(b, kit, kit.armor2, frame([0.4 * k, ty0 + 0.04 * k, 0], [0.7, -0.6, 0], [0, 0, 1]), rectP(0.8 * k, 0.24 * k, 0.05 * k), 0.06 * k, { standoff: 0.02 * k });
  // Segmented abdomen and split breastplate. Keep a strip of the dark frame
  // visible at the sternum and between the floating ribs.
  for (let i = 0; i < 3; i++) {
    const w = (0.47 + i * 0.08) * k;
    block(b, kit.armor2, 0.18 * k, pelvisY + (0.1 + i * 0.114) * k, 0, 0.32 * k, w, 0.096 * k, { ch: 0.056 * k, top: [1.15, 1.12] });
  }
  both(s => {
    const plate = frame([0.58 * k, ty0 + 0.69 * k, s * 0.34 * k], [1, 0.24, 0.24 * s], [0, s * 0.17, 1]);
    armorPlate(b, kit, kit.armor, plate, trapP(0.58 * k, 0.42 * k, 0.37 * k, 0.074 * k), 0.118 * k, { standoff: 0.018 * k });
    recessPanel(b, kit, plate.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.136 * k, 0)),
      0.37 * k, 0.185 * k, 0.026 * k, { slats: 5, frame: kit.mech });
    beam(b, kit.armor2, [0.62 * k, ty0 + 0.19 * k, s * 0.08 * k], [0.65 * k, ty0 + 0.38 * k, s * 0.42 * k],
      0.088 * k, 0.082 * k, [1, 0, 0]);
  });

  // The breastplate carries lateral load from the shoulder bearings.
  // Its folded edges narrow to the waist and sweep up around the optics.
  both(s => {
    castShell(b,kit.armor,[0,ty0,0],[k,k,s*k],[
      [-0.256,0.461,0.824,0.159,0.658],[0.045,0.302,0.95,0.313,0.632],
      [0.4,0.206,0.907,0.322,0.537],[0.626,0.319,0.787,0.223,0.466],
      [0.764,0.387,0.697,0.086,0.379],
    ],5.05);
    castShell(b,kit.armor2,[0,ty0,0],[k,k,s*k],[
      [0.24,0.761,0.863,0.193,0.597],[0.441,0.711,0.954,0.242,0.559],
      [0.643,0.741,0.883,0.189,0.429],[0.811,0.611,0.718,0.104,0.271],
    ],4.6);
  });
  castShell(b,kit.shell,[0,ty0,0],[k,k,k],[
    [0.391,0.081,0.831,0.131],[0.59,0.061,0.941,0.278],[0.785,0.224,0.831,0.319],
    [0.902,0.512,0.687,0.186],
  ],5.0);
  recessPanel(b,kit,frame([0.883*k,ty0+0.51*k,0],[1,-0.28,0],[0,0,1]),0.32*k,0.143*k,0.041*k,{slats:4});
  // A recessed panoramic visor below an angled brow, guarded optical pods,
  // lower respirator grille and a central armoured crest.
  const hy = ty1 + 0.132 * k;
  b.cylb(kit.mech, 0.19 * k, 0.385 * k, 0.025 * k, [0.13 * k, ty1 - 0.08 * k, 0], 'y', 12);
  block(b, kit.joint, 0.18 * k, hy, 0, 0.53 * k, 0.52 * k, 0.46 * k, { ch: 0.13 * k, bot: 0.07 * k });
  b.loft(kit.armor, [[-0.208, 0.278, 0.116, 0.188], [-0.105, 0.361, 0.162, 0.312],
    [0.12, 0.439, 0.141, 0.357], [0.299, 0.418, 0.147, 0.347], [0.521, 0.368, 0.072, 0.295],
    [0.632, 0.322, 0.025, 0.213]]
    .map(([x, y, h, w]) => ellRing(x * k, hy + y * k, 0, h * k, w * k, 20, 2.81)));
  armorPlate(b, kit, kit.armor2, frame([0.092 * k, hy + 0.571 * k, 0], [0, 1, 0]),
    trapP(0.397 * k, 0.12 * k, 0.198 * k, 0.027 * k), 0.027 * k);
  block(b, kit.glass, 0.388 * k, hy + 0.177 * k, 0, 0.224 * k, 0.51 * k, 0.142 * k, { ch: 0.065 * k });
  b.box(kit.glow, 0.046 * k, 0.071 * k, 0.384 * k, 0.519 * k, hy + 0.247 * k, 0, 0.008 * k);
  block(b, kit.armor2, 0.445 * k, hy - 0.018 * k, 0, 0.246 * k, 0.275 * k, 0.2 * k, { top: [1, 0.75], bot: 0.03 * k });
  recessPanel(b, kit, frame([0.574 * k, hy + 0.08 * k, 0], [1, 0, 0], [0, 0, 1]),
    0.14 * k, 0.11 * k, 0.015 * k, { slats: 3 });
  both(s => {
    b.box(kit.armor, 0.275 * k, 0.243 * k, 0.092 * k, 0.345 * k, hy + 0.12 * k, s * 0.217 * k,
      0.027 * k, [0, s * 0.24, -0.25]);
    b.cylb(kit.metal, 0.137 * k, 0.114 * k, 0.018 * k, [0.122 * k, hy + 0.22 * k, s * 0.22 * k], s > 0 ? 'z' : '-z', 10);
    b.cylb(kit.armor2, 0.096 * k, 0.048 * k, 0.012 * k, [0.122 * k, hy + 0.22 * k, s * 0.32 * k], s > 0 ? 'z' : '-z', 10);
  });
  antenna(b, kit, -0.042 * k, hy + 0.44 * k, -0.181 * k, 0.31 * k, 0.011 * k, [-0.18, 0, 0]);
  // ---- reactor drum across the back: dark drum, glowing end caps behind cage ribs, coolant hoses into the torso
  const rx = -0.82 * k, ry = ty0 + 0.42 * k;
  b.cylb(kit.joint, 0.3 * k, 1.1 * k, 0.05 * k, [rx, ry, -0.55 * k], 'z', 12);
  for (const f of [-0.3, 0, 0.3]) b.cyl(kit.mech, 0.32 * k, 0.32 * k, 0.05 * k, [rx, ry, f * k], 'z', 12);
  both((s) => {
    b.cyl(kit.glow, 0.2 * k, 0.2 * k, 0.03 * k, [rx, ry, s * 0.56 * k], s > 0 ? 'z' : '-z', 10);
    for (const a of [Math.PI / 4, -Math.PI / 4]) b.g(new THREE.BoxGeometry(0.46 * k, 0.04 * k, 0.04 * k), kit.mech, new THREE.Matrix4().makeRotationZ(a).setPosition(rx, ry, s * 0.6 * k));
    cableBundle(b, kit, [rx + 0.12 * k, ry + 0.2 * k, s * 0.4 * k], [-0.5 * k, ty1 - 0.25 * k, s * 0.42 * k], 0.03 * k, [0, 0, 1], fine ? 2 : 1, 0.08);
  });
  exhaust(b, kit, rx - 0.04 * k, ty0 + 0.66 * k, -0.3 * k, 0.07 * k, 0.42 * k);
  exhaustBox(b, kit, frame([rx + 0.02 * k, ry + 0.3 * k, 0.32 * k], [0, 1, 0], [-1, 0, 0]), 0.09 * k, fine);
  if (fine) ladder(b, kit, [-0.7 * k, ty0 + 0.1 * k, 0.5 * k], [-0.58 * k, ty1, 0.5 * k], 0.16 * k, [0, 0, 1], [-1, 0, 0], 0.03 * k);
  crewHatch(b, kit, frame([-0.62 * k, ty1 - 0.06 * k, -0.28 * k], [-0.3, 1, 0]), 0.09 * k, fine);
  // Split turbine nacelles and a raised spine around the cockpit.
  both(s => {
    intercooler(b, kit, -0.46*k, ty1-0.14*k, s*0.43*k, 0.73*k, 0.38*k, 0.36*k, true);
    armorPlate(b, kit, kit.shell, frame([0.28*k, hy+0.47*k, s*0.255*k], [0.18, 0.7, s]),
      trapP(0.47*k, 0.104*k, 0.23*k, 0.045*k), 0.052*k);
    piston(b, kit, [-0.49*k, ty1-0.24*k, s*0.67*k], [-0.54*k, ty0+0.18*k, s*0.43*k], 0.071*k, 0.52, true);
  });
  // ---- pauldrons + arms with forearm gauntlets carrying the arm weapons
  const armM = c.mounts.filter((m) => m.i === 1 || m.i === 2);
  const podTop = new Map<MountSpec, number>();
  both((s) => {
    const m = armM.find((q) => Math.sign(q.z) === s);
    const az = m ? m.z : s * 1.34 * k, ax = m ? m.x : 0.11 * k;
    const melee = !!m && (m.mod.category === 'melee' || m.mod.projectile === 'melee');
    const shY = ty1 - 0.26 * k;
    const podW = Math.max(0.52 * k, (m?.r ?? 0.31 * k) * 1.43);
    const px = melee ? ax - 0.1 * k : ax + 0.04 * k;
    const py = ty0 - 0.47 * k;
    const el: V3 = [-0.36 * k, py + 0.195 * k, az];
    const sh: V3 = [-0.095 * k, shY, s * 1.123 * k];
    const top = mechArmHS(b, kit, s, sh, el, [px, py, az], 1.111 * k, podW, 0.49 * k, 0.298 * k, fine);
    if (m) podTop.set(m, top);
    beam(b, kit.armor2, [sh[0] + 0.082 * k, sh[1] - 0.13 * k, sh[2]], [el[0] + 0.09 * k, el[1] + 0.26 * k, el[2]],
      0.28 * k, 0.235 * k, [1, 0, 0], 0.042 * k);
    // Closed gauntlet with individually plated knuckles and tucked thumb.
    const palm = px + 0.6 * k;
    b.cylb(kit.joint, 0.167 * k, 0.16 * k, 0.022 * k, [palm - 0.14 * k, py + 0.18 * k, az], 'x', 10);
    b.box(kit.mech, 0.24 * k, 0.324 * k, 0.36 * k, palm + 0.092 * k, py + 0.149 * k, az, 0.043 * k);
    for (let i = 0; i < 4; i++) {
      const z = az + (i - 1.5) * 0.087 * k;
      const x = palm + (i === 0 || i === 3 ? 0.216 : 0.249) * k;
      b.box(kit.armor2, 0.124 * k, 0.177 * k, 0.078 * k, x, py + 0.17 * k, z, 0.016 * k, [0, 0, 0.18]);
      b.box(kit.steel, 0.128 * k, 0.1 * k, 0.072 * k, x - 0.025 * k, py + 0.033 * k, z, 0.014 * k, [0, 0, -0.37]);
    }
    b.box(kit.armor, 0.214 * k, 0.109 * k, 0.108 * k, palm + 0.118 * k, py + 0.13 * k, az - s * 0.189 * k,
      0.023 * k, [0, 0, -0.64]);

    // Load-bearing shoulder girdle with an uninterrupted race for the
    // port or starboard gun. Scale the socket to each fitted assembly.
    const mount = c.mounts.find(q => q.i === (s > 0 ? 0 : 3));
    const cx = mount?.x ?? (s > 0 ? -0.36 : -0.3) * k;
    const cz = mount?.z ?? s * 1.04 * k;
    const r = Math.max(0.39 * k, (mount?.r ?? 0) * 1.24);
    block(b, kit.mech, -0.155 * k, shY - 0.18 * k, s * 0.91 * k, 0.824 * k, 0.705 * k, 0.445 * k, { bot: 0.068 * k });
    // The shoulder shell rolls down into a leading elbow guard. A level race above
    // it carries the gun, keeping its yaw axis clear of the tapered outer skin.
    b.loft(kit.armor, [[-1.26, 0.11, -0.18, 0.112, 0.67], [-0.87, 0.203, -0.04, 0.203, 1.01],
      [-0.14, 0.187, 0, 0.231, 1.145], [0.72, 0.157, 0.06, 0.243, 1.128],
      [1.27, 0.034, 0.105, 0.229, 0.916], [1.67, -0.196, 0.25, 0.076, 0.612]]
      .map(([x, y, z, h, w]) => ellRing(cx + x * r, shY + y * k, cz + s * z * r, h * k, w * r, 20, 3.25)));
    b.cylb(kit.armor2, 0.94 * r, 0.114 * k, 0.025 * k, [cx, shY + 0.314 * k, cz], 'y', 24);
    // Outboard shoulder guard wraps over the biceps, leaving the
    // cylinder and clevis exposed beneath the forward lip.
    castShell(b,kit.armor2,[cx,shY,cz],[r,k,s*r],[
      [-1.036,-0.101,0.253,0.247,0.792],[-0.48,-0.292,0.331,0.429,0.941],
      [0.117,-0.394,0.296,0.416,1.077],[0.873,-0.238,0.142,0.337,1.126],
      [1.298,-0.149,0.016,0.173,0.931],
    ],4.6);
    piston(b,kit,[cx,shY-0.173*k,cz+s*1.267*r],[el[0],el[1]+0.04*k,az+s*0.226*k],0.063*k,0.57,fine);
    const edge = cz + s * r;
    for (let j = 0; j < 2; j++) armorPlate(b, kit, j ? kit.armor2 : kit.armor,
      frame([cx + 0.13 * k, shY + (0.17 - 0.17 * j) * k, edge + s * j * 0.09 * k], [0, 0.3, s]),
      trapP(1.72 * r, 0.306 * k, 0.232 * k, 0.042 * k), 0.074 * k, { standoff: 0.015 * k });
    const deck = shY + 0.426*k;
    if (!mount) {
      // A sight on the starboard deck, twin oil coolers on the port deck.
      if (s > 0) {
        director(b, kit, cx+0.26*r, deck, cz, 0.57*r);
        antenna(b, kit, cx-0.5*r, deck, cz-0.43*r, 1.09*r, 0.033*r, [-0.24, 0, 0]);
      } else {
        for (const dz of [-0.39, 0.39]) intercooler(b, kit, cx, deck-0.032*r, cz+dz*r, 1.87*r, 0.72*r, 0.43*r);
      }
    }
    // Mantlet on the leading face and hinge barrels across its lower lip.
    const fx = cx + 0.08*k + 1.13*r;
    const guard = frame([fx, shY+0.19*k, cz], [1, 0.29, 0], [0, 0, 1]);
    plateStack(b, kit, kit.armor2, guard, trapP(1.68*r, 0.39*k, 0.36*k, 0.064*k),
      [{ inset: 0, thick: 0.053*k }, { inset: 0.037*k, thick: 0.059*k, mat: kit.shell }]);
    for (const dz of [-0.61, 0.29]) b.cylb(kit.joint, 0.055*k, 0.32*r, 0.009*k,
      [fx+0.09*k, shY+0.057*k, cz+dz*r], 'z', 12);
    if (mount) {
      const seatY = shY + 0.468 * k;
      collar(b, kit, cx, seatY, cz, mount.r, shY + 0.34 * k, 16);
      podTop.set(mount, seatY);
    }
  });
  // Two canted heat exchangers rise behind the head like a split collar.
  // Their outer skins clear the transverse bearings on the shoulder guns.
  both(s => {
    const pos = (x:number, y:number, z:number): V3 => [x*k,ty1+y*k,s*z*k];
    mantle(b,kit.mech,[[-1.686,.33,.52,.281,.148],[-1.38,.077,.51,.663,.229],
      [-1.025,-.21,.427,.696,.233],[-.654,-.453,.37,.446,.218]],k,ty1,s);
    mantle(b,kit.armor,[[-1.721,.488,.49,.188,.197],[-1.364,.51,.477,.289,.261],
      [-1.127,.314,.432,.317,.202],[-.831,-.216,.364,.261,.173]],k,ty1,s);
    mantle(b,kit.armor2,[[-1.621,.014,.634,.207,.101],[-1.379,-.103,.632,.417,.165],
      [-1.164,-.32,.606,.414,.186],[-.991,-.638,.543,.197,.128]],k,ty1,s);
    grille(b,kit,frame(pos(-1.523,.739,.486),[-.32,1,0]),.351*k,.292*k,.06*k,5);
    grille(b,kit,frame(pos(-1.394,.088,.762),[0,.24,s],[.56,-1,0]),.648*k,.259*k,.063*k,7);
    piston(b,kit,pos(-1.561,-.026,.514),pos(-1.054,-1.04,.393),.082*k,.58,fine);
    if(fine) {
      cableBundle(b,kit,pos(-1.195,-.693,.644),pos(-.554,-.806,.528),.034*k,[0,0,1],3,.178*k);
      antenna(b,kit,-1.291*k,ty1+.637*k,s*.354*k,(s>0?.537:.81)*k,.016*k,[-.307,0,.092*s]);
    }
    // Flared pelvic faulds cover the moving hip linkages.
    mantle(b,kit.armor,[[-.74,-.134,.67,.134,.118],[-.337,-.103,.746,.317,.184],
      [.017,-.087,.716,.269,.166],[.262,.061,.536,.104,.087]],k,pelvisY,s);
    armorPlate(b,kit,kit.shell,frame([-.32*k,pelvisY-.137*k,s*.879*k],[0,.37,s],[1,.21,0]),
      trapP(.498*k,.311*k,.405*k,.068*k),.062*k,{standoff:.02*k});
  });
  const hips: Hip[] | undefined = biped ? ([-1, 1] as const).map((s) => ({
    p: [-0.15 * k, pelvisY, s * 0.574 * k] as V3, side: s, t, foot: [(-0.145 + s * 0.218) * k, 0, s * 1.135 * k] as V3, phase: s > 0 ? Math.PI : 0,
  })) : stance.legs === 'spider' ? (() => {
    const out: Hip[] = [];
    for (const [hx, fx, ph] of [[0.25, 0.95, 0], [-0.5, -1.25, Math.PI]] as [number, number, number][]) for (const s of [-1, 1] as const) {
      out.push({ p: [hx * k, stance.hipY, s * 0.5 * k], side: s, t: stance.thick, foot: [fx * k, 0, s * 1.35 * k], phase: ph + (s > 0 ? Math.PI : 0) });
    }
    return out;
  })() : undefined;
  const deck = (x: number, z: number) => (Math.abs(z) < 0.6 * k && x > -0.7 * k && x < 0.4 * k ? ty1 : -1);
  return {
    deckAt: deck, top: hy + 0.58 * k, hips, custom: true, dressed: true,
    seat: (m) => {
      const pt = podTop.get(m)!;
      const wrist = m.i === 1 || m.i === 2;
      return { y: wrist ? armSeat(b, kit, m, pt) : pt, socket: true };
    },
  };
}

registerChassis('warlord', warlord);
