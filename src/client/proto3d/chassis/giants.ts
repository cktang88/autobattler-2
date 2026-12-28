import { XBld, place } from './tanks-kit.ts';
import { leviathanGalleries } from './motorpool.ts';
import { sight, weldedPlate, applique } from './vehicle-fittings.ts';
import { bogieBridges, mantle } from './capital.ts';
import { director, intercooler } from './field-kit.ts';
// Giant hulls (size 4). Each one has a strong plan shape that is NOT the footprint box:
//   (goliath lives in chassis/heavies.ts)
//   leviathan              land battleship: long hull with a raked prow and tapered stern, two big centreline turrets
//                          either side of a tall stepped bridge tower with a mast, sponson guns, funnel.
//   broodmother            six-legged mobile battery with a separate rotating weapons deck.

import { strutGeo, type Bld, type MatLike, type V3 } from '../geo.ts';
import { registerChassis, registerTorso, type ChassisCtx, type ChassisOut, type Hip, type MountSpec } from './registry.ts';
import { beam, block, both, collar, exhaust, glow, hazard, sensor, stationHull, stationTop } from './shapes.ts';
import { glowGrille, mast, ngon, planLoft, reactor } from './giants-kit.ts';
import { armorPlate, cagedLamp, exhaustBox, fineFor, frame, frameLimb, handrail, jointDrum, ladder, piston, recessPanel, rectP, smokeLaunchers, stowBox, towHooks, trapP } from './hs-kit.ts';
import { torsoHP, torsoSlots, type TorsoSlots } from './torso-kit.ts';
import { deckFrame, quadPlate, stationQuads } from './hs-kit-organic.ts';

type St = [number, number, number, number, number, number][];

/** generic raised seat: armoured pedestal from `base` up to y + collar (for mounts that land off the designed spots) */
function pedestal(c: ChassisCtx, m: MountSpec, base: number, y: number): { y: number; socket: boolean } {
  const { b, kit } = c;
  if (y - base > 0.06) {
    // dark riser with an armour skirt band
    block(b, kit.mech, m.x, base - 0.02, m.z, m.r * 2.4, m.r * 2.4, y - base + 0.02, { top: [0.86, 0.86], ch: m.r * 0.6, bev: 0.03 });
    b.cylb(kit.armor2, m.r * 1.45, Math.min(0.12, (y - base) * 0.5), 0.015, [m.x, base + (y - base) * 0.2, m.z], 'y', 8);
  }
  collar(b, kit, m.x, y, m.z, m.r, y - 0.08, 18);
  return { y, socket: true };
}

// ---- LEVIATHAN -----------------------------------------------------------------------------------------------------
/** dark box core with armour plates on its four walls and a roof plate (bridge decks, funnels); returns the roof top */
function platedBox(c: ChassisCtx, x: number, y: number, z: number, l: number, w: number, h: number, mat: MatLike, t: number, roof: MatLike | null = mat): number {
  const { b, kit } = c;
  block(b, kit.mech, x, y, z, l, w, h, { top: [0.94, 0.94], ch: Math.min(l, w) * 0.12, bev: t * 0.3 });
  for (const s of [-1, 1]) {
    armorPlate(b, kit, mat, frame([x, y + h * 0.5, z + s * w * 0.5], [0, 0, s], [1, 0, 0]), rectP(l * 0.86, h * 0.7, t), t, { standoff: t * 0.4 });
    armorPlate(b, kit, s > 0 ? kit.armor2 : mat, frame([x + s * l * 0.5, y + h * 0.5, z], [s, 0, 0], [0, 0, 1]), rectP(w * 0.8, h * 0.7, t), t, { standoff: t * 0.4 });
  }
  return roof ? y + h + armorPlate(b, kit, roof, frame([x, y + h, z], [0, 1, 0], [1, 0, 0]), rectP(l * 0.92, w * 0.92, l * 0.1), t, { standoff: t * 0.3 }) : y + h;
}

function leviathan(c: ChassisCtx): ChassisOut {
  // Land battleship (hard-surface): a dark faceted keel and ship hull plated face by face (deck plates, sheer-strake
  // plates, a belt of wall plates with a glow line), a steel ram on the stem, two superfiring barbettes (dark drums with
  // armour bands) for the big guns, a stepped bridge tower of plated decks (vision band, bridge wings with searchlights,
  // a lattice mast with a radar yard, a dish), a plated funnel with a hot cap, sponson blisters for the medium guns.
  // Functional slots: deck-edge handrails, a ladder up the tower, smoke dischargers on the bow, stowage lockers, tow
  // hooks at the stern, a muffler box on the aft deck. Asymmetric: a deck crane aft on the left, the radar dish on the
  // right of the bridge roof, the ladder on the left of the tower.
  const { b, kit, L, W, stance } = c;
  bogieBridges(c, 0.57);
  const kx = L / 6, kz = W / 3, k = Math.min(kx, kz), v = Math.min(1.1, (kx + kz) / 2);
  const fine = fineFor(c.S);
  const legged = stance.legs !== null;
  const y0 = stance.y0, yt = legged ? y0 + 0.3 : Math.max(stance.yt, y0 + 0.3);
  // Keep the gallery trunks inside the belts. Both are rigid sections
  // of the hull, independent of the turret races and the wheel track.
  const trunks = new XBld(b, place(0,0,0).makeScale(1,1,.786));
  leviathanGalleries({...c,b:trunks}, yt, k);
  const wi = Math.min(stance.wi, 0.95 * kz);
  stationHull(b, kit.mech, [
    [-2.7 * kx, wi * 0.7, y0 + 0.1, yt - 0.05, yt + 0.05, 0.9],
    [-2.3 * kx, wi, y0, yt - 0.05, yt + 0.05, 0.95],
    [2.2 * kx, wi, y0, yt - 0.05, yt + 0.05, 0.95],
    [2.75 * kx, wi * 0.5, y0 + 0.2, yt - 0.05, yt + 0.05, 0.9],
  ], 0, 0.8);
  // Paired strakes reach ahead of the stem like a split wave cutter.
  both(s => {
    mantle(b,kit.armor, [[-1.41,0.17,1.16,0.25,0.29],[-0.17,0.24,1.39,0.43,0.37],
      [1.39,0.21,1.23,0.41,0.42],[2.5,0.32,0.84,0.38,0.34],[3.43,0.18,0.24,0.17,0.15]],k,yt,s);
    mantle(b,kit.shell, [[0.17,0.57,1.35,0.14,0.25],[1.03,0.57,1.43,0.21,0.31],
      [2.29,0.56,1.02,0.24,0.26],[3.23,0.31,0.52,0.1,0.16]],k,yt,s);
    piston(b,kit,[-1.82*k,yt+0.35*k,s*1.14*k],[0.72*k,yt+0.31*k,s*1.72*k],0.09*k,0.67,fine);
  });
  // Armoured ram. A long cutter below the forecastle clears the bow gun.
  mantle(b,kit.mech, [[1.84,0.24,0,0.36,0.86],[3.27,0.36,0,0.48,0.55],
    [4.71,0.65,0,0.18,0.06]],k,yt);
  both(s => {
    mantle(b,kit.armor, [[2.04,0.31,0.81,0.25,0.32],[2.91,0.46,0.68,0.49,0.39],
      [3.87,0.61,0.33,0.36,0.26],[4.68,0.68,0.05,0.23,0.05]],k,yt,s);
    // Folded splinter belts stand away from the hull on a pair of
    // trapezoidal outriggers, pinching in to a knife edge at the bow.
    mantle(b,kit.armor2,[[.433,.283,1.921,.147,.081],[1.113,.431,1.918,.349,.112],
      [2.417,.274,1.842,.436,.16],[3.381,.237,1.548,.359,.144],[4.072,.331,1.163,.163,.082]],k,yt,s);
    mantle(b,kit.armor,[[.733,.597,1.931,.142,.067],[1.739,.626,1.924,.293,.117],
      [2.599,.527,1.817,.247,.12],[3.405,.488,1.538,.173,.108],[3.991,.443,1.187,.058,.054]],k,yt,s);
    for (const x of [.757,2.618]) {
      beam(b,kit.mech,[x*k,yt+.261*k,s*(x>2?.581:1.395)*k],[(x+.372)*k,yt+.292*k,s*(x>2?1.619:1.945)*k],.261*k,.341*k);
      piston(b,kit,[(x-.267)*k,yt+.557*k,s*(x>2?.697:1.468)*k],[(x+.389)*k,yt+.529*k,s*(x>2?1.598:1.89)*k],.078*k,.627,fine);
    }
    sight(b,kit,[2.771*k,yt+.635*k,s*1.738*k],.224*k);
    // Two swept exhaust trunks split around the aft launcher. The outer
    // elbows are tied into the hull by diagonal compression members.
    mantle(trunks,kit.mech, [[-3.279,1.92,1.207,0.21,0.21],[-2.998,1.22,1.436,0.89,0.48],
      [-2.78,0.52,1.07,0.54,0.54],[-1.83,0.28,0.77,0.27,0.26]],k,yt,s);
    mantle(trunks,kit.armor2, [[-3.243,1.49,1.377,0.27,0.29],[-3.058,1.04,1.611,0.85,0.51],
      [-2.91,0.61,1.67,0.63,0.44],[-2.27,0.4,1.14,0.24,0.27]],k,yt,s);
    mantle(trunks,kit.shell, [[-3.19,0.46,1.439,0.19,0.27],[-2.69,0.55,1.883,0.49,0.36],
      [-1.31,0.36,1.47,0.23,0.26]],k,yt,s);
    beam(trunks,kit.metal,[-3.091*k,yt+1.41*k,s*1.637*k],[-1.41*k,yt+0.46*k,s*1.44*k],0.16*k,0.21*k);
    for (let i=0;i<4;i++) {
      const x=(-3.234+i*.07)*k, z=(1.239+i*.055)*k;
      beam(trunks,kit.metal,[x,yt+2.11*k,s*(z-0.22*k)],[x,yt+2.11*k,s*(z+0.22*k)],0.065*k,0.1*k);
    }
  });
  // ship hull: square-ish stern, widest at the sponsons, long fine bow rising (sheer) to a raked stem
  const st: St = [
    [-2.95 * kx, 0.8 * kz, yt - 0.05, yt + 0.12 * v, yt + 0.42 * v, 0.84],
    [-2.3 * kx, 1.08 * kz, yt - 0.1, yt + 0.14 * v, yt + 0.46 * v, 0.88],
    [-0.4 * kx, 1.25 * kz, yt - 0.12, yt + 0.18 * v, yt + 0.5 * v, 0.88],
    [1.0 * kx, 1.18 * kz, yt - 0.12, yt + 0.2 * v, yt + 0.56 * v, 0.86],
    [2.3 * kx, 0.8 * kz, yt - 0.08, yt + 0.3 * v, yt + 0.78 * v, 0.8],
    [3.2 * kx, 0.12 * kz, yt + 0.25, yt + 0.62 * v, yt + 1.02 * v, 0.6],
  ];
  stationHull(b, kit.mech, st, 0, 0.8);
  const deck0 = (x: number, z: number) => stationTop(st, x, z);
  const pt = 0.06 * k, so = 0.03 * k, PH = pt + so;
  const deck = (x: number, z: number) => { const d = deck0(x, z); return d > 0 ? d + PH : d; };
  // plating: deck plates in two strakes, sheer strakes on the shoulders, wall belt
  for (let i = 0; i < st.length - 1; i++) {
    const q = stationQuads(st, i);
    const bow = i === st.length - 2;
    if (!bow) {
      const [a0, a1, a2, a3] = q.top;
      const m0: V3 = [(a0[0] + a3[0]) / 2, a0[1], (a0[2] + a3[2]) / 2], m1: V3 = [(a1[0] + a2[0]) / 2, a1[1], (a1[2] + a2[2]) / 2];
      quadPlate(b, kit, kit.armor2, [a0, a1, m1, m0], pt, [0, 1, 0], { margin: 0.05 * k, standoff: so });
      quadPlate(b, kit, kit.armor2, [m0, m1, a2, a3], pt, [0, 1, 0], { margin: 0.05 * k, standoff: so });
    } else quadPlate(b, kit, kit.armor, q.top, pt, [0, 1, 0], { margin: 0.03 * k, standoff: so });
    for (const s of [0, 1]) {
      const sg = s ? 1 : -1;
      quadPlate(b, kit, kit.armor, q.sh[s], pt, [0, 1, sg], { margin: 0.05 * k, standoff: so });
      quadPlate(b, kit, i % 2 ? kit.shell : kit.armor, q.wall[s], pt * 1.2, [0, 0, sg], { margin: 0.04 * k, standoff: so });
    }
  }
  // steel ram along the stem, hazard chevrons on the foredeck, bow smoke dischargers
  beam(b, kit.steel, [2.3 * kx, yt - 0.1, 0], [3.3 * kx, yt + 0.3, 0], 0.12 * k, 0.3 * v);
  hazard(b, kit, 2.45 * kx, deck(2.45 * kx, 0) + 0.005, 0, 0.6 * kz, 0.22 * kx, 4, Math.PI / 2);
  both((s) => smokeLaunchers(b, kit, frame([2.2 * kx, deck(2.2 * kx, s * 0.5 * kz), s * 0.5 * kz], [0, 1, 0], [Math.cos(0.4), 0, s * Math.sin(0.4)]), 3, 0.045 * k));
  // armour belt glow line
  both((s) => glow(b, kit, -0.2 * kx, yt + 0.32 * v, s * 1.27 * kz, 3.6 * kx, 0.04, 0.04));
  // superfiring barbettes for the two big guns: dark drum, armour band, a dark ring at the top
  const fwdX = 1.62 * kx, aftX = -1.68 * kx;
  const bar = (x: number, h: number) => {
    const y = deck(x, 0) - 0.04;
    b.lathe(kit.mech, [[0, 0], [0.6 * k, 0], [0.56 * k, h], [0, h]], [x, y, 0], 'y', 14);
    b.lathe(kit.armor, [[0.58 * k, h * 0.12], [0.66 * k, h * 0.16], [0.64 * k, h * 0.8], [0.58 * k, h * 0.86]], [x, y, 0], 'y', 14);
    return y + h;
  };
  const fwdY = bar(fwdX, 0.3 * v), aftY = bar(aftX, 0.42 * v);
  // A second broadside needs the centreline clear all the way forward. Move
  // command into split armoured wing cabins and recess the intake between them.
  // Leviathan's long gun deck carries two external recoil spines. Each
  // follows the rising bow and ends in a clevis under the forward ring.
  both(s => {
    const z = 1.14*kz*s;
    const bow: V3 = [2.36*kx, yt+0.52*v, s*0.68*kz];
    const elbow: V3 = [0.91*kx, yt+0.29*v, z];
    const stern: V3 = [-2.23*kx, yt+0.28*v, s*1.03*kz];
    beam(b, kit.armor2, stern, elbow, 0.18*k, 0.29*v);
    beam(b, kit.armor, elbow, bow, 0.26*k, 0.32*v);
    piston(b, kit, [0.6*kx, yt+0.42*v, s*1.24*kz], bow, 0.077*k, 0.57, fine);
    jointDrum(b, kit, bow, 0.134*k, 0.235*k, 'z');
    for (const x of [-1.76, -0.81, 0.1]) {
      const at = s*(1.22+x*0.055)*kz;
      armorPlate(b, kit, kit.shell, frame([x*kx, yt+0.29*v, at], [0, 0.19, s]),
        trapP(0.82*kx, 0.366*v, 0.29*v, 0.078*k), 0.097*k);
      b.cylb(kit.joint, 0.055*k, 0.48*kx, 0.012*k, [(x-0.24)*kx, yt+0.459*v, at], 'x', 10);
    }
  });
  const aftBattery = c.mounts.some(m => m.mod.kind === 'weapon' && m.x < -kx);
  let t3: number;
  if (aftBattery) {
    t3 = deck(0, 0) + 0.22 * v;
    platedBox(c, 0, deck(0, 0) - 0.07, 0, 0.9 * kx, 1.36 * kz, 0.16 * v, kit.armor2, 0.025 * k);
    for (const dx of [-0.26, -0.13, 0, 0.13, 0.26])
      b.box(kit.mech, 0.071 * kx, 0.046 * v, 0.84 * kz, dx * kx, t3 - 0.086 * v, 0, 0);
    for (const s of [-1, 1]) {
      const z = s * 0.96 * kz;
      if (c.mounts.some(m => Math.hypot(m.x, m.z - z) < m.r + 0.35 * k)) continue;
      const y = deck(0, z);
      const roof = platedBox(c, 0, y - 0.08, z, 0.81 * kx, 0.51 * kz, 0.49 * v, kit.armor, 0.04 * k);
      b.box(kit.glass, 0.76 * kx, 0.117 * v, 0.49 * kz, 0, roof + 0.034 * v, z, 0.025 * k);
      block(b, kit.shell, -0.04 * kx, roof + 0.09 * v, z, 0.88 * kx, 0.58 * kz, 0.1 * v, { top: [0.8, 0.82] });
      glow(b, kit, 0.381 * kx, roof + 0.035 * v, z, 0.02, 0.05, 0.33 * kz);
      if (s === -1) {
        mast(b, kit, -0.1 * kx, roof + 0.16 * v, z, 1.35 * v, 0.038 * k);
        b.box(kit.joint, 0.05, 0.052, 0.67 * kz, -0.1 * kx, roof + 1.18 * v, z, 0.009);
      } else sensor(b, kit, 0, roof + 0.18 * v, z, 0.15 * k);
      t3 = Math.max(t3, roof + 0.19 * v);
    }
  } else {
    // bridge tower: stepped plated decks between the big guns, glass band, wings with searchlights, mast, radar
    const bx = -0.2 * kx, d0 = deck(bx, 0);
    const t1 = platedBox(c, bx, d0 - 0.04, 0, 1.5 * kx, 0.95 * kz, 0.75 * v, kit.armor, 0.05 * k, kit.armor2);
    const t2 = platedBox(c, bx - 0.05 * kx, t1, 0, 1.05 * kx, 0.78 * kz, 0.62 * v, kit.shell, 0.04 * k, null);
    t3 = platedBox(c, bx + 0.05 * kx, t2, 0, 0.8 * kx, 0.92 * kz, 0.46 * v, kit.armor, 0.04 * k);
    b.box(kit.glass, 0.05, 0.1 * v, 0.8 * kz, bx + 0.44 * kx, t2 + 0.22 * v, 0, 0.01, [0, 0, -0.5]);
    glow(b, kit, bx + 0.46 * kx, t2 + 0.08 * v, 0, 0.04, 0.04, 0.74 * kz, [0, 0, -0.5]);
    both((s) => {
      platedBox(c, bx + 0.25 * kx, t2 + 0.06 * v, s * 0.66 * kz, 0.4 * kx, 0.4 * kz, 0.14 * v, kit.armor2, 0.025 * k);
      cagedLamp(b, kit, frame([bx + 0.35 * kx, t2 + 0.24 * v, s * 0.74 * kz], [0, 1, 0], [1, 0, s * 0.3]), 0.12 * k, fine);
    });
    mast(b, kit, bx - 0.1 * kx, t3, 0, 1.7 * v, 0.05);
    b.box(kit.joint, 0.06, 0.06, 1.1 * kz, bx - 0.1 * kx, t3 + 1.1 * v, 0, 0.01);
    b.box(kit.joint, 0.05, 0.05, 0.7 * kz, bx - 0.1 * kx, t3 + 1.4 * v, 0, 0.01);
    b.lathe(kit.shell, [[0, 0], [0.3 * k, 0.1 * k], [0.34 * k, 0.16 * k], [0, 0.05 * k]], [bx + 0.15 * kx, t3 + 0.25 * v, 0.25 * kz], 'y', 10, [0, 0, 0.6]);
    b.cyl(kit.joint, 0.04, 0.04, 0.25 * v, [bx + 0.15 * kx, t3, 0.25 * kz], 'y', 6);
    sensor(b, kit, bx + 0.1 * kx, t3 + 0.08 * v, -0.2 * kz, 0.2 * k);
    ladder(b, kit, [bx - 0.4 * kx, d0, -0.5 * kz], [bx - 0.4 * kx, t1, -0.5 * kz], 0.24 * k, [1, 0, 0], [0, 0, -1], 0.04 * k);
    if (fine) handrail(b, kit, [[bx - 0.6 * kx, t1 + 0.12 * k, -0.42 * kz], [bx + 0.6 * kx, t1 + 0.12 * k, -0.42 * kz]], 0.012 * k, 0.12 * k);
    // plated funnel with a hot cap behind the bridge
    const fx = -0.95 * kx, fy = deck(fx, 0);
    platedBox(c, fx - 0.06 * kx, fy - 0.03, 0, 0.66 * kx, 0.6 * kz, 1.2 * v, kit.armor2, 0.035 * k, null);
    b.box(kit.mech, 0.5 * kx, 0.06, 0.46 * kz, fx - 0.06 * kx, fy + 1.2 * v, 0, 0.01);
    b.box(kit.hot, 0.38 * kx, 0.03, 0.34 * kz, fx - 0.06 * kx, fy + 1.24 * v, 0, 0.01);
    b.box(kit.accent, 0.7 * kx, 0.1 * v, 0.64 * kz, fx - 0.06 * kx, fy + 0.95 * v, 0, 0.01);
  }
  // aft deck: louvred grilles, muffler (right), deck crane (left), stowage, flag pole, tow hooks
  both((s) => recessPanel(b, kit, deckFrame(deck, -2.5 * kx, s * 0.55 * kz, [1, 0, 0]), 0.5 * kx, 0.38 * kz, 0.05 * k, { slats: 4 }));
  exhaustBox(b, kit, frame([-2.1 * kx, deck(-2.1 * kx, 0.8 * kz), 0.8 * kz], [0, 1, 0], [-1, 0, 0]), 0.09 * k, fine);
  if (!aftBattery) {
    const cb: V3 = [-2.2 * kx, deck(-2.2 * kx, -0.75 * kz), -0.75 * kz];
    b.cylb(kit.joint, 0.12 * k, 0.12 * k, 0.02 * k, cb, 'y', 8);
    const jib: V3 = [cb[0] + 0.7 * kx, cb[1] + 0.9 * v, cb[2] + 0.1 * kz];
    frameLimb(b, kit, [cb[0], cb[1] + 0.12 * k, cb[2]], jib, 0.03 * k, [0, 0, 0.06 * k]);
    piston(b, kit, [cb[0] + 0.1 * kx, cb[1] + 0.12 * k, cb[2]], [cb[0] + 0.4 * kx, cb[1] + 0.55 * v, cb[2] + 0.05 * kz], 0.03 * k, 0.55, fine);
    b.g(strutGeo(jib, [jib[0], jib[1] - 0.5 * v, jib[2]], 0.008 * k, 0.008 * k, 4), kit.steel);
    b.box(kit.hazard, 0.08 * k, 0.1 * k, 0.08 * k, jib[0], jib[1] - 0.55 * v, jib[2], 0.01);
  }
  stowBox(b, kit, frame([0.55 * kx, deck(0.55 * kx, -0.8 * kz), -0.8 * kz], [0, 1, 0], [1, 0, 0]), 0.6 * kx, 0.12 * k, 0.24 * kz);
  b.cyl(kit.steel, 0.02, 0.015, 0.6 * v, [-2.85 * kx, deck(-2.85 * kx, 0), 0], 'y', 5);
  towHooks(b, kit, frame([-2.97 * kx, yt + 0.2 * v, 0], [-1, 0, 0], [0, 0, 1]), 0.6 * kz, 0.06 * k);
  // deck-edge handrails along the waist
  if (fine) both((s) => handrail(b, kit, [-2.0, -1.2, 0.2, 1.0].map((x) => [x * kx, deck(x * kx, s * 0.95 * kz) + 0.12 * k, s * 0.95 * kz] as V3), 0.012 * k, 0.12 * k));
  let hips: Hip[] | undefined;
  if (stance.legs === 'biped') {
    hips = ([-1, 1] as const).map((s) => ({ p: [-0.1 * kx, stance.hipY, s * 0.95 * kz] as V3, side: s, t: stance.thick, foot: [-0.1 * kx, 0, s * 1.1 * kz] as V3, phase: s > 0 ? Math.PI : 0 }));
  }
  return {
    deckAt: deck, top: t3, custom: true, dressed: true, hips,
    seat: (m: MountSpec) => {
      if (Math.abs(m.z) < 0.3 * kz && Math.abs(m.x - fwdX) < 0.4 * kx) { collar(b, kit, m.x, fwdY, m.z, m.r, fwdY - 0.06, 20); return { y: fwdY, socket: true }; }
      if (Math.abs(m.z) < 0.3 * kz && Math.abs(m.x - aftX) < 0.4 * kx) { collar(b, kit, m.x, aftY, m.z, m.r, aftY - 0.06, 20); return { y: aftY, socket: true }; }
      const d = deck(m.x, m.z);
      if (Math.abs(m.z) > 0.6 * kz) {
        // sponson: a faceted blister on the flank (dark core, armour band)
        const s = Math.sign(m.z), y = Math.max(d, yt + 0.4 * v) + 0.12;
        b.lathe(kit.mech, [[0, 0], [m.r * 1.3, 0], [m.r * 1.25, y - yt - 0.15], [m.r * 1.12, y - yt], [0, y - yt]], [m.x, yt, m.z + s * 0.05], 'y', 12);
        b.lathe(kit.armor, [[m.r * 1.28, (y - yt) * 0.15], [m.r * 1.42, (y - yt) * 0.2], [m.r * 1.36, (y - yt) * 0.78], [m.r * 1.2, (y - yt) * 0.86]], [m.x, yt, m.z + s * 0.05], 'y', 12);
        collar(b, kit, m.x, y, m.z, m.r, y - 0.06, 18);
        return { y, socket: true };
      }
      return pedestal(c, m, d > 0 ? d : yt, (d > 0 ? d : yt) + 0.14);
    },
  };
}
registerChassis('leviathan', leviathan);

// ---- BROODMOTHER ---------------------------------------------------------------------------------------------------
function broodmother(c: ChassisCtx): ChassisOut {
  const { b, kit, L, W, stance } = c;
  // authored for the 5 (long) x 7 (wide) footprint; art box ~3.75 x 4.9 holds the body, legs splay to the footprint
  const kx = L / 5 * 1.12, kz = W / 7 * 1.12, k = Math.min(kx, kz);
  const fine = fineFor(c.S);
  const spider = stance.legs === 'spider';
  const by = spider ? stance.hipY * 1.3 : stance.legs === 'biped' ? stance.hipY + 0.1 : Math.max(stance.yt, 0.5) + 0.55 * k;
  if (!spider && stance.legs !== 'biped') {
    // anchored: squat dark plinth under the body with an armour ring
    planLoft(b, kit.mech, ngon(8, 1.5 * kx, 1.5 * kz), [[0, 1.1], [by - 0.3, 1.0], [by, 0.85]], [-0.3 * kx, 0]);
    planLoft(b, kit.armor2, ngon(8, 1.5 * kx, 1.5 * kz), [[0.05, 1.16], [0.35, 1.12]], [-0.3 * kx, 0]);
  }
  // The leg drives attach to two longitudinal beams. The spanning torsion
  // box also carries the race so the gun can turn over any pair of legs.
  const cx = 0, capY = by+.827*k;
  weldedPlate(b,kit.mech,[0,by,0],[kx,k,kz],[
    [-2.53,-.069,.314,.78],[-2.074,-.368,.541,1.055],[-.976,-.41,.64,1.14],
    [.95,-.41,.61,1.14],[1.763,-.316,.505,.923],[2.606,-.04,.175,.671]]);
  weldedPlate(b,kit.armor,[0,by,0],[kx,k,kz],[
    [-2.336,.314,.574,.948],[-1.362,.271,.798,1.221],[-.791,.339,.821,1.299],
    [.786,.317,.817,1.287],[1.549,.205,.665,1.004],[2.584,.059,.284,.672]]);
  sight(b,kit,[1.924*kx,by+.437*k,0],.367*k);
  both(s => {
    const scale: V3 = [kx,k,s*kz];
    weldedPlate(b,kit.armor2,[0,by,0],scale,[
      [-2.687,.087,.448,.317,1.286],[-2.32,-.084,.74,.461,1.263],
      [-1.43,-.164,.847,.54,1.261],[-.907,-.015,.591,.439,1.223]]);
    intercooler(b,kit,-1.84*kx,by+.765*k,s*1.297*kz,1.145*kx,.692*kz,.136*k,true);
    applique(b,kit,[-1.821*kx,by+.248*k,s*1.705*kz],1.294*kx,.436*k,.076*k,3);
    weldedPlate(b,kit.armor,[0,by,0],scale,[
      [.349,.129,.701,.371,1.105],[1.117,.086,.851,.544,1.3],
      [1.856,-.091,.576,.411,1.208],[2.75,-.169,.202,.221,.83]]);
    piston(b,kit,[1.14*kx,by+.266*k,s*1.768*kz],[2.507*kx,by+.061*k,s*1.087*kz],.112*k,.519,fine);
    if (fine) towHooks(b,kit,frame([2.531*kx,by+.014*k,s*.51*kz],[1,-.14,0],[0,0,1]),.17*k,.087*k);
  });
  // Forward reaction braces splay around the pilot's field of view.
  // Slide rails and anchor heads stay on the chassis during traverse.
  both(s => {
    const pos = (x:number,y:number,z:number): V3 => [x*kx,by+y*k,s*z*kz];
    const scale: V3 = [kx,k,s*kz];
    weldedPlate(b,kit.mech,[0,by,0],scale,[
      [.546,.006,.298,.184,1.262],[1.336,-.152,.468,.326,1.644],
      [2.181,-.208,.316,.268,1.921],[3.238,-.253,.022,.153,2.219]]);
    weldedPlate(b,kit.armor2,[0,by,0],scale,[
      [1.106,.081,.496,.194,1.674],[1.694,-.063,.693,.337,1.946],
      [2.313,-.163,.547,.292,2.116],[3.005,-.194,.192,.234,2.213]]);
    weldedPlate(b,kit.armor,[0,by,0],scale,[
      [1.359,.383,.519,.189,1.832],[1.874,.405,.713,.319,2.061],
      [2.418,.261,.568,.289,2.207],[3.124,-.051,.188,.209,2.327]]);
    jointDrum(b,kit,pos(1.621,.144,2.171),.232*k,.188*k,'z');
    piston(b,kit,pos(1.722,.103,2.226),pos(3.13,-.146,2.371),.093*k,.594,fine);
    beam(b,kit.steel,pos(2.792,-.207,2.261),pos(3.501,-.329,2.374),.211*k,.191*k);
    armorPlate(b,kit,kit.shell,frame(pos(2.325,.212,2.399),[0,.28,s],[1,-.409,.173*s]),
      trapP(1.019*k,.455*k,.321*k,.096*k),.107*k);
    if(fine) {
      cagedLamp(b,kit,frame(pos(2.702,.396,2.271),[.523,1,0]),.114*k,true);
      towHooks(b,kit,frame(pos(3.114,.028,2.306),[1,0,0],[0,0,1]),.151*k,.088*k);
    }
  });
  // Six independent yokes with enough clearance for an
  // alternating tripod gait
  let hips: Hip[] | undefined;
  if (spider) {
    hips = [];
    const rows: [number, number, number][] = [[0.75, 2.15, 2.6], [0.0, 0.05, 3.25], [-0.7, -2.0, 2.65]];
    rows.forEach(([hxr, fx, fz], i) => {
      for (const s of [-1, 1] as const) {
        const p: V3 = [hxr * kx, by, s * 1.12 * kz];
        hips!.push({ p, side: s, t: stance.thick * 1.38, foot: [fx * kx, 0, s * fz * kz], phase: ((i % 2) ^ (s > 0 ? 1 : 0)) ? Math.PI : 0 });
        // Splayed hip yokes on the beams. Stagger shells clear of the leg sweep.
        const joint: V3 = [p[0]+hxr*0.21*kx, by+0.37*k, s*1.34*kz];
        jointDrum(b, kit, joint, 0.198*k, 0.46*k, 'x');
        piston(b, kit, [p[0]*0.7, by+0.61*k, s*0.84*kz], joint, 0.094*k, 0.56, true);
        armorPlate(b, kit, kit.shell, frame(joint, [hxr*0.34, 0.84, s*0.6]),
          trapP(0.67*kx, 0.44*kz, 0.72*kz, 0.102*k), 0.12*k, { standoff: 0.12*k });
        block(b, kit.mech, p[0], by - 0.3 * k, s * 1.0 * kz, 0.4 * k, 0.4 * k, 0.5 * k, { top: [0.8, 0.8], ch: 0.08 * k });
        armorPlate(b, kit, kit.armor2, frame([p[0], by + 0.2 * k, s * 1.08 * kz], [0, 1, s * 0.5], [1, 0, 0]), rectP(0.46 * k, 0.36 * k, 0.08 * k), 0.05 * k, { standoff: 0.02 * k });
      }
    });
    if (fine) ladder(b, kit, [0.0, 0.1, 1.32 * kz], [0.0, by + 0.25 * k, 1.2 * kz], 0.26 * k, [1, 0, 0], [0, 0, 1], 0.05 * k);
  } else if (stance.legs === 'biped') {
    hips = ([-1, 1] as const).map((s) => ({ p: [-0.1 * kx, stance.hipY, s * 1.1 * kz] as V3, side: s, t: stance.thick, foot: [-0.1 * kx, 0, s * 1.3 * kz] as V3, phase: s > 0 ? Math.PI : 0 }));
  }
  const ts = torsoSlots(c);
  const heroSeat = c.mounts.find(m => m.i === ts.hero);
  const yW = capY+.269*k;
  if (heroSeat) {
    b.lathe(kit.armor2,[[0,0],[1.462*k,0],[1.411*k,.155*k],[1.268*k,.272*k],[0,.272*k]],
      [cx,capY-.107*k,0],'y',32);
    b.cylb(kit.joint,1.202*k,.124*k,.017*k,[cx,yW-.131*k,0],'y',32);
  }
  return {
    deckAt: (x,z) => Math.abs(x)<2.12*kx && Math.abs(z)<1.31*kz ? capY : -1,
    top: heroSeat ? yW+2.3 : capY, custom:true, dressed:true, hips,
    seat(m) {
      if (m === heroSeat) return { y:yW, socket:true };
      const y = capY+.05*k;
      collar(b,kit,m.x,y,m.z,m.r,by+.19*k,20);
      return { y, socket:true };
    },
    torso: heroSeat ? (t, { heroR }) => { buildHowdah(t, c, ts, fine); return { hp: torsoHP(ts, broodBase, heroR), at: [cx, yW, 0] }; } : undefined,
  };
}

// Rotating battery. Side cradles sit below the primary, the rear sight line clears its breech.
const B_L: V3 = [0.0, 1.0, 0];
const B_ARM = (s: number): V3 => [0.95, 0.38, s * 1.8];
const B_RIDE: V3 = [-2.2, 2.3, 0];
const B_SIDE: V3 = [-2.0, 1.62, -0.95];
const broodBase = (i: number): V3 => (i === 0 ? B_L : i === 1 ? B_RIDE : i === 2 ? B_ARM(-1) : i === 3 ? B_ARM(1) : i === 4 ? B_SIDE : [-1.2, 1.2, 0]);

function buildHowdah(t: Bld, c: ChassisCtx, ts: TorsoSlots, fine: boolean): void {
  const pu = .045;
  const { kit } = c;
  // swivel race
  t.cyl(kit.mech, 0.7, 0.8, 0.16, [0, 0.08, 0], 'y', 16);
  // Raked mantlet with a deep counterweight and two cheek trunnions.
  weldedPlate(t,kit.mech,[0,0,0],[1,1,1],[
    [-2.918,.192,.573,.552],[-2.465,.135,.798,.905],
    [-.934,.092,.941,1.198],[.667,.128,.927,1.153],[1.874,.389,.602,.466]]);
  t.cylb(kit.joint,1.082,.139,.024,[0,.852,0],'y',28);
  both(s => {
    weldedPlate(t,kit.armor,[0,0,0],[1,1,s],[
      [-2.66,.328,.83,.224,.583],[-1.574,.182,1.075,.366,.922],
      [-.645,.238,1.517,.381,1.213],[.223,.355,1.731,.285,1.244],
      [.781,.409,1.186,.276,1.13],[1.83,.357,.641,.172,.662]]);
    jointDrum(t,kit,[.224,1.412,s*1.431],.285,.245,'z');
    applique(t,kit,[-.788,.764,s*1.46],1.72,.486,.107,3,kit.armor2);
    // Splayed cooling booms frame the rear gun station. The left
    // exchanger drops to allow clearance for a shoulder-mounted sidearm.
    const lift = s < 0 && ts.armed(4) ? .14 : .72;
    mantle(t,kit.mech,[[-3.273,.64+lift,2.108,.219,.238],[-2.28,.498+lift,1.818,.365,.391],
      [-1.668,.622,1.519,.413,.489],[-.615,.533,1.213,.328,.271]],1,0,s);
    mantle(t,kit.armor,[[-3.342,.886+lift,2.172,.151,.237],[-2.695,.991+lift,2.01,.319,.438],
      [-2.161,.891+lift,1.814,.324,.395],[-1.019,.824,1.427,.234,.277]],1,0,s);
    jointDrum(t,kit,[-1.547,.748,s*1.731],.263,.23,'z');
    piston(t,kit,[-1.564,.676,s*1.79],[-2.94,.681+lift,s*2.288],.108,.6,fine);
    recessPanel(t,kit,frame([-2.549,1.222+lift,s*1.953],[.146,1,0],[1,0,-.322*s]),
      .854,.474,.085,{slats:7});
    t.cylb(kit.metal,.188,.262,.034,[-3.38,.7+lift,s*2.107],'x',20);
    t.cylb(kit.trim,.137,.038,.01,[-3.397,.7+lift,s*2.107],'x',20);
    if(fine) {
      handrail(t,kit,[[-2.738,1.147+lift,s*2.297],[-2.082,1.041+lift,s*2.053]],.018,.137);
      smokeLaunchers(t,kit,frame([-1.607,.952+lift*.391,s*1.763],[0,1,s*.345]),4,.074);
    }
    const slot = s<0 ? 2 : 3;
    if (!ts.armed(slot)) return;
    const [ax,ay,az] = B_ARM(s);
    beam(t,kit.mech,[.048,.496,s*.877],[ax,ay-.146,az],.435,.371);
    block(t,kit.armor,ax-.05,ay-.36,az,1.37,1.145,.303,{top:[.9,.9],ch:.24,bev:.036});
    collar(t,kit,ax,ay,az,.69,ay-.128,20);
    piston(t,kit,[.162,.83,s*1.076],[ax-.333,ay-.079,az],.077,.564,fine);
  });
  // Elevated rear station or a rangefinder with heat exchangers.
  if (ts.armed(1)) {
    const [rx, ry] = B_RIDE;
    block(t, kit.armor, rx, 0.85, 0, 1.5, 1.6, 0.75, { top: [0.82, 0.8], shift: [-0.08, 0], ch: 0.32, bev: 0.04 });
    block(t, kit.armor2, rx - 0.08, 1.58, 0, 1.0, 1.05, ry - 1.58, { top: [0.86, 0.82], shift: [-0.04, 0], ch: 0.2, bev: 0.03 });
    armorPlate(t, kit, kit.shell, frame([rx + 0.66, 1.25, 0], [0.88, 0.48, 0], [0, 0, 1]), rectP(1.1, 0.5, 0.1), pu * 1.2, { standoff: pu * 0.5 });
    both((s) => glow(t, kit, rx - 0.1, ry - 0.3, s * 0.5, 0.6, 0.05, 0.04, undefined, kit.plasma));
    glow(t, kit, rx - 0.78, 1.2, 0, 0.05, 0.4, 0.5, undefined, kit.plasma);
  } else {

    director(t, kit, -2.11, 1.28, 0, 0.32);
    both(s => {
      intercooler(t, kit, -1.45, 0.918, s*0.67, 1.48, 0.48, 0.42);
      piston(t, kit, [-2.25, 1.09, s*0.58], [-0.81, 1.17, s*1.26], 0.088, 0.61, fine);
    });
    block(t, kit.armor, -2.1, 0.85, 0, 1.3, 1.3, 0.45, { top: [0.7, 0.7], ch: 0.25, bev: 0.04 });
  }
  // sidearm: the small gun on a bracket off the rider hump's left shoulder, its barrel clear outboard of the giant gun
  if (ts.armed(4)) {
    const [sx, sy, sz] = B_SIDE;
    block(t, kit.armor2, sx, 0.9, sz + 0.12, 0.62, 0.5, sy - 0.9, { top: [0.85, 0.85], ch: 0.1, bev: 0.02 });
    glow(t, kit, sx + 0.32, sy - 0.25, sz + 0.12, 0.04, 0.3, 0.3, undefined, kit.plasma);
  }
}
registerChassis('broodmother', broodmother);
registerTorso('broodmother');
void reactor; void glowGrille;

