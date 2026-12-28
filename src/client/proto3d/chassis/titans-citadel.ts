// Mobile command ship. Two forward XL pits, a stepped bridge with a
// superfiring L seat, two radar galleries and a bow defence gun.
import { bogieBridges, mantle } from './capital.ts';
import { weldedPlate } from './vehicle-fittings.ts';
import type { P2, V3 } from '../geo.ts';
import type { Lift } from '../mobility/air.ts';
import { registerChassis, type ChassisCtx, type ChassisOut, type Hip, type MountSpec } from './registry.ts';
import { beam, both, collar, glow } from './shapes.ts';
import { arrayMast, director, intercooler } from './field-kit.ts';
import { armorPlate, crewHatch, fineFor, frame, handrail, ladder, piston, recessPanel, rectP, trapP } from './hs-kit.ts';
import { railLoop, armourWalls, latticeMast, ngonT, octBarbette, planLoftT } from './hs-kit-titan.ts';
import { inside, mirror, pipeRun, sensorDome } from './titan-greebles.ts';

function citadel(c: ChassisCtx): ChassisOut {
  const { b, kit, L, W, stance } = c;
  bogieBridges(c, 1.44);
  // plan unit: cells of the 9.2 x 10 art box (the hardpoint fractions in mountgeo.ts are laid out on it)
  const kx = L / 9.2, kz = W / 10, k = Math.min(kx, kz);
  const fine = fineFor(c.S);
  const legged = stance.legs !== null;
  const biped = stance.legs === 'biped', flown = c.mob.kind === 'air';
  // titan legs: thick legs set wide under the bailey's waist, the hull riding just ABOVE the hip axis so the hip
  // joints hang under it in armoured hip housings (the hull visibly sits on its legs, no flat slab over two sticks)
  const tL = stance.thick * 1.5, hzL = 2.3 * kz, hxL = -0.3 * kx, hY = stance.hipY * 1.12;
  // flown: the fortress rides higher so the grav emitters under its towers clear the ground
  const y0 = biped ? hY + 0.55 * tL : flown ? stance.y0 + 0.9 * k : stance.y0;
  const yt = legged ? y0 + 0.5 * k : Math.max(stance.yt, y0 + 0.4);
  const deckY = yt + 1.7 * k;
  const u = 0.12 * k; // plate unit
  // A low cutwater runs underneath both guns. The lower shelf spreads
  // into each leg socket or the upper bogie turntables on a crawler.
  const BX = .22 * L, BZ = .26 * W, BR = 1.692 * k, KX = -.27 * L;
  const bastions: [number, number][] = [[BX, -BZ], [BX, BZ]];
  const TW: [number, number][] = [[-3.25 * kx, -3.6 * kz], [-3.25 * kx, 3.6 * kz]];
  const towers: V3[] = [];
  const GX = .45 * L - .3 * k, gTop = deckY + .031 * k, yB = deckY + .37 * k;
  const hull = mirror([[4.6, 0], [4.42, -1.81], [3.019, -3.881], [1.893, -4.04],
  [.731,-3.122],[-.87,-3.122],[-2.91, -4.04], [-4.345, -2.855], [-4.493, 0]]).map(([x, z]): P2 => [x * kx, z * kz]);
  const waist = yt + .527 * k;
  planLoftT(b, kit.mech, hull, [[y0 - .211 * k, .696], [yt + .061 * k, .867], [waist, .979]]);
  planLoftT(b, kit.armor2, hull, [[waist - .126 * k, .947], [waist + .096 * k, 1], [deckY - .129 * k, .966], [deckY, .917]]);
  armourWalls(b, kit, hull, [waist + .124 * k, .997], [deckY - .142 * k, .966], { u, pitch: 1.233 * k, fill: .862, front: .673, rear: -.729 });
  // Central bow between the two XL emplacements and the forward sensor.
  weldedPlate(b, kit.armor, [0, deckY, 0], [kx, k, kz], [
    [.247, -.184, .047, .975], [2.381, -.24, .178, .847], [3.221, -.338, .156, .765],
    [4.278, -.686, .043, .562], [4.881, -.764, -.343, .441],
  ]);
  director(b, kit, 4.629 * kx, deckY - .581 * k, 0, .252 * k);
  // The exposed service walkway is low enough to clear the gun sweep.
  const path = hull.map(([x, z]): P2 => [x * .921, z * .918]);
  if (fine) railLoop(b, kit, path, deckY, .54 * k, (x, z) => x > -.53 * k || Math.abs(z) < 2.391 * k, .018 * k, .244 * k);
  const occupied = (x: number, z: number, r: number) => c.mounts.some(m => Math.hypot(m.x - x, m.z - z) < r);
  const isTower = (m: MountSpec) => towers.find(([x, , z]) => Math.hypot(m.x - x, m.z - z) < 1.344 * k);
  // Recessing the front gun pits into the deck leaves an open firing
  // arc. An unoccupied pit is closed by a segmented armoured hatch.
  for (const [x, z] of bastions) {
    const s = Math.sign(z);
    const scale: V3 = [kx, k, s * kz], root: V3 = [0, deckY, 0];
    weldedPlate(b, kit.mech, root, scale, [
      [-.713, -.627, .049, .89, 2.137], [.573, -.949, .282, 1.849, 2.408],
      [2.87, -1.267, .286, 1.709, 2.428], [4.346, -1.131, -.333, 1.113, 1.897],
    ]);
    weldedPlate(b, kit.armor, root, scale, [
      [-.418, -.273, .142, .626, 2.327], [.461, -.44, .311, 1.473, 2.545],
      [2.799, -.802, .317, 1.766, 2.483], [3.793, -.981, .027, 1.368, 2.161],
      [4.538, -.919, -.636, .781, 1.639],
    ]);
    const gun = c.mounts.find(m => Math.hypot(m.x - x, m.z - z) < 1.266 * k);
    if (gun) {
      const tr = Math.min(BR, gun.r * .912);
      b.cylb(kit.mech, tr, .197 * k, .036 * k, [x, yB - .201 * k, z], 'y', 24);
      b.cylb(kit.joint, tr * .942, .079 * k, .011 * k, [x, yB - .074 * k, z], 'y', 24);
      if (tr < 1.22 * k) {
        for (const d of [-1, 1]) {
          intercooler(b, kit, x - .034 * kx, deckY + .226 * k, z + d * .924 * kz, 1.646 * k, .445 * k, .156 * k);
        }
      }
    } else {
      weldedPlate(b, kit.hull2, root, scale, [
        [.628, .174, .434, .978, 2.568], [1.095, .177, .592, 1.324, 2.549],
        [2.651, .033, .592, 1.307, 2.457], [3.865, -.54, .153, .924, 1.958],
      ]);
      intercooler(b, kit, 1.566 * kx, deckY + .554 * k, s * 2.7 * kz, 1.679 * k, 1.122 * k, .256 * k);
      crewHatch(b, kit, frame([2.37 * kx, deckY + .594 * k, s * 2.003 * kz], [0, 1, 0]), .302 * k, fine);
    }
    // Sloped deflectors along the foredeck turn down to a dark cooling
    // slot and a lower bumper. The tow cylinders run inside this break.
    weldedPlate(b, kit.armor2, root, scale, [
      [2.977, -.487, .14, .628, 1.412], [3.562, -.707, .056, .761, 1.48],
      [4.344, -.693, -.113, .643, 1.337], [4.733, -.818, -.512, .532, 1.147],
    ]);
    weldedPlate(b, kit.shell, root, scale, [
      [3.615, -.162, .071, .446, 1.207], [3.873, -.319, .09, .618, 1.247],
      [4.535, -.448, -.106, .571, 1.156], [4.706, -.486, -.328, .497, 1.099],
    ]);
    recessPanel(b, kit, frame([4.674 * kx, deckY - .497 * k, s * 1.108 * kz], [1, .067, 0], [0, 0, s]),
      .872 * k, .236 * k, .092 * k, { slats: 4, frame: kit.mech });
    piston(b, kit, [3.555 * kx, deckY - .41 * k, s * .486 * kz], [4.701 * kx, deckY - .614 * k, s * .621 * kz], .092 * k, .58, fine);
    if (fine) {
      handrail(b, kit, [[3.866 * kx, deckY + .067 * k, s * 1.184 * kz], [4.27 * kx, deckY - .023 * k, s * 1.185 * kz]], .027 * k, .083 * k);
      crewHatch(b, kit, frame([2.562 * kx, deckY + .169 * k, s * .402 * kz], [0, 1, 0]), .238 * k, fine);
    }
    // Armour saddles for the front and rear hip joints.
    for (const f of [-1, 1]) {
      const px = f * 2.59 * kx, pz = s * 3.322 * kz;
      weldedPlate(b, kit.armor2, [px, yt, pz], [f * kx, k, s * kz], [
        [-1.26, -.088, .763, .899, -.248], [-.617, -.353, 1.263, 1.114, .014],
        [.383, -.298, 1.328, 1.015, .063], [1.098, .097, .953, .773, -.184],
      ]);
      b.cylb(kit.mech, .657 * k, .783 * k, .068 * k, [px, yt + .257 * k, s * 3.884 * kz], s > 0 ? 'z' : '-z', 16);
      b.cylb(kit.joint, .501 * k, .191 * k, .046 * k, [px, yt + .257 * k, s * 4.521 * kz], s > 0 ? 'z' : '-z', 16);
      b.cylb(kit.armor, .407 * k, .175 * k, .036 * k, [px, yt + .257 * k, s * 4.624 * kz], s > 0 ? 'z' : '-z', 12);
      piston(b, kit, [f * 1.003 * kx, yt + .54 * k, s * 3.846 * kz],
        [px - f * .237 * k, yt + .27 * k, s * 4.425 * kz], .108 * k, .62, fine);
    }
    recessPanel(b, kit, frame([0, yt + 1.045 * k, s * 3.106 * kz], [0, .095, s]),
      1.403 * k, .513 * k, .073 * k, { slats: 10, frame: kit.joint });
  }
  // The listening galleries cantilever aft off two separate spars.
  // Their wing tips carry the low-frequency receivers clear of the keep.
  both(s => {
    mantle(b,kit.mech,[[-5.989,.764,5.615,.404,.402],[-4.337,.939,5.329,.586,.572],
      [-2.439,.906,4.418,.556,.779],[-1.379,.481,3.405,.337,.423]],k,yt,s);
    mantle(b,kit.armor,[[-6.483,.718,5.558,.201,.253],[-5.097,.861,5.606,.571,.697],
      [-3.742,1.037,5.164,.754,.722],[-2.641,1.091,4.912,.759,.751],[-1.427,.788,3.776,.474,.589]],k,yt,s);
    mantle(b,kit.shell,[[-5.289,1.22,5.772,.162,.233],[-3.937,1.623,5.348,.243,.493],
      [-2.952,1.697,5.054,.227,.436],[-1.694,1.186,3.948,.137,.237]],k,yt,s);
    piston(b,kit,[-2.79*kx,yt+1.161*k,s*3.788*kz],[-5.224*kx,yt+.947*k,s*5.435*kz],.172*k,.57,fine);
    intercooler(b,kit,-3.814*kx,yt+1.774*k,s*5.223*kz,.871*k,.612*k,.145*k,true);
    director(b,kit,-5.069*kx,yt+1.264*k,s*5.512*kz,.386*k);
  });
  // Welded superstructure. An inclined bridge wraps the gun deck. The
  // dark glass band sits under the roof and is divided by armoured mullions.
  const keepX = -1.524 * kx;
  const bridge = mirror([[1.587, 0], [1.41, -1.196], [.689, -1.856],
  [-1.784, -1.856], [-2.286, -1.416], [-2.286, 0]]).map(([x, z]): P2 => [x * kx, z * kz]);
  const windowY = deckY + 1.298 * k, s3 = windowY + .782 * k;
  const keep: [number, number] = [keepX, 0];
  planLoftT(b, kit.mech, bridge, [[deckY - .183 * k, 1.219], [deckY + .355 * k, 1.192], [windowY, 1.024]], keep);
  planLoftT(b, kit.armor, bridge, [[deckY + .132 * k, 1.241], [deckY + .317 * k, 1.277],
  [windowY - .285 * k, 1.139], [windowY - .061 * k, 1.089]], keep);
  planLoftT(b, kit.armor2, bridge, [[windowY - .112 * k, 1.054], [windowY + .091 * k, 1.111]], keep);
  planLoftT(b, kit.glass, bridge, [[windowY + .064 * k, .994], [windowY + .493 * k, 1.058]], keep);
  planLoftT(b, kit.shell, bridge, [[windowY + .463 * k, 1.139], [windowY + .591 * k, 1.14], [s3, .975]], keep);
  bridge.forEach(([x, z], i) => {
    const [nx, nz] = bridge[(i + 1) % bridge.length];
    const n = Math.max(1, Math.round(Math.hypot(x - nx, z - nz) / (.565 * k)));
    for (let j = 0; j < n; j++) {
      const px = x + (nx - x) * j / n, pz = z + (nz - z) * j / n;
      beam(b, kit.joint, [keepX + px * .991, windowY + .062 * k, pz * .991],
        [keepX + px * 1.067, windowY + .497 * k, pz * 1.067], .068 * k, .084 * k);
    }
  });
  // Bridge wings carry an outboard cable trunk, a rear antenna and
  // shutters for the observation deck. The roof stays open for a gun.
  both(s => {
    const wingZ = s * 2.181 * kz;
    weldedPlate(b, kit.armor2, [keepX, deckY, wingZ], [kx, k, s * kz], [
      [-1.526, .388, .733, .177, -.065], [-.869, .17, 1.056, .292],
      [.732, .172, .988, .281], [1.143, .28, .637, .158, -.178],
    ]);
    recessPanel(b, kit, frame([keepX, deckY + .693 * k, wingZ + s * .261 * kz], [0, .149, s]),
      1.238 * k, .403 * k, .075 * k, { slats: 8 });
    if (fine) {
      pipeRun(b, kit, [[keepX - .77 * kx, deckY + .772 * k, wingZ],
      [keepX - .601 * kx, deckY + 1.123 * k, wingZ], [keepX + .391 * kx, deckY + 1.091 * k, wingZ],
      [keepX + .637 * kx, deckY + .885 * k, wingZ]], .043 * k);
      for (let j = 0; j < 3; j++) {
        const x = keepX + (.367 - .633 * j) * kx;
        b.box(kit.steel, .529 * k, .048 * k, .071 * k, x, s3 - .039 * k, s * 1.817 * kz, .013 * k);
      }
    }
  });
  if (!occupied(KX, 0, 1.119 * k)) {
    // An offset naval island leaves a passage to the forward director.
    // Both the tower and its wing decks disappear for a superfiring gun.
    const island: [number,number] = [-2.435*kx,-.241*kz];
    const rad = s3+1.391*k;
    const spine = mirror([[1.055,0],[.744,-.652],[-.646,-.735],[-.944,0]])
      .map(([x,z]):P2=>[x*kx,z*kz]);
    planLoftT(b,kit.armor2,spine,[[s3-.09*k,1.23],[s3+.253*k,1.28],
      [s3+.89*k,.843,-.14*kx]],island);
    planLoftT(b,kit.glass,spine,[[s3+.83*k,.866,-.14*kx],[rad-.132*k,1.042,-.14*kx]],island);
    planLoftT(b,kit.armor,spine,[[rad-.201*k,1.175,-.14*kx],[rad,1,-.14*kx]],island);
    arrayMast(b,kit,-2.827*kx,rad,-.281*kz,.86*k);
    director(b,kit,-2.106*kx,rad,-.19*kz,.258*k);
    both(s=>{
      const z=s*1.323*kz;
      weldedPlate(b,kit.armor2,[keepX,s3,z],[kx,k,s*kz],[
        [-1.724,-.165,.148,.216],[-1.27,-.081,.312,.402],
        [-.172,-.055,.33,.373],[.448,-.141,.129,.189],
      ]);
      if(s>0) sensorDome(b,kit,-2.594*kx,s3+.291*k,z,.413*k);
      else intercooler(b,kit,-2.234*kx,s3+.206*k,z,1.5*kx,.678*kz,.294*k,true);
      if(fine) handrail(b,kit,[[-3.122*kx,s3+.233*k,s*1.771*kz],[-1.696*kx,s3+.233*k,s*1.771*kz],
        [-.86*kx,s3+.233*k,s*1.721*kz],[-.284*kx,s3+.233*k,s*1.14*kz]],.026*k,.287*k);
    });
    crewHatch(b,kit,frame([-.983*kx,s3,.732*kz],[0,1,0]),.281*k,fine);
    director(b, kit, -.944 * kx, s3, -.598 * kz, .397 * k);
  }
  // Two low side galleries support medium weapons, radar or ventilation.
  for (const [x, z] of TW) {
    const s = Math.sign(z), roof = deckY + .723 * k;
    towers.push([x, roof, z]);
    weldedPlate(b, kit.armor2, [x, deckY, z], [kx, k, s * kz], [
      [-.897, -.682, .317, .721, -.625], [-.533, -.668, .723, 1.113, -.354],
      [.505, -.526, .723, 1.147, -.364], [1.926, -.276, .201, .821, -.424],
    ]);
    if (!occupied(x, z, 1.313 * k)) {
      if (s < 0) arrayMast(b, kit, x, roof, z, 1.341 * k);
      else sensorDome(b, kit, x, roof, z, .51 * k);
    }
    intercooler(b, kit, -1.416 * kx, deckY + .116 * k, s * 3.04 * kz, 1.43 * k, .993 * k, .47 * k);
    if (fine) {
      ladder(b, kit, [x + .322 * k, yt + .19 * k, s * 4.178 * kz], [x + .322 * k, roof, s * 4.178 * kz], .354 * k, [1, 0, 0], [0, 0, s], .051 * k);
      pipeRun(b, kit, [[-3.86 * kx, roof - .044 * k, s * 2.581 * kz], [-3.561 * kx, roof + .098 * k, s * 2.644 * kz],
      [-2.916 * kx, roof + .098 * k, s * 2.644 * kz], [-2.236 * kx, deckY + .352 * k, s * 2.315 * kz]], .054 * k);
    }
  }
  const deck = (x: number, z: number) => {
    for (const [tx, ty, tz] of towers) if (Math.hypot(x - tx, z - tz) < 1.07 * k) return ty;
    for (const [bx, bz] of bastions) if (Math.hypot(x - bx, z - bz) < BR) return yB;
    if (inside(bridge, x - keepX, z)) return s3;
    return inside(hull, x, z) ? deckY : -1;
  };
  let hips: Hip[] | undefined;
  if (stance.legs === 'spider') {
    hips = [];
    for (const side of [-1, 1] as const) for (const f of [-1, 1]) {
      hips.push({
side, p: [f * 2.59 * kx, yt + .257 * k, side * 4.111 * kz],
        foot: [f * 5.683 * kx, 0, side * 6.582 * kz], t: stance.thick * 1.275, phase: f === side ? Math.PI : 0
});
    }
  }
  if (biped) {
    hips = ([-1, 1] as const).map((s) => ({ p: [hxL, hY, s * hzL] as V3, side: s, t: tL, foot: [hxL + 0.15 * kx, 0, s * (hzL + 0.45 * kz)] as V3, phase: s > 0 ? Math.PI : 0 }));
    // pelvis keel: a faceted armoured mass hung under the bailey between the hips, its belly below the hip axis
    const PK = ngonT(8, 1.55 * tL, hzL - 0.55 * tL);
    planLoftT(b, kit.mech, PK, [[hY - 0.55 * tL, 0.62], [hY - 0.1 * tL, 0.92], [y0 + 0.15, 1.0]], [hxL, 0]);
    planLoftT(b, kit.armor2, ngonT(8, 1.62 * tL, hzL - 0.75 * tL), [[hY + 0.05 * tL, 0.9], [hY + 0.3 * tL, 1.0], [y0 + 0.02, 1.0]], [hxL, 0]);
    glow(b, kit, hxL + 1.45 * tL, hY + 0.2 * tL, 0, 0.08 * k, 0.12 * k, 1.3 * k, [0, 0, -0.5]);
    both((s) => {
      const z = s * hzL;
      // hip housing: a deep armoured socket from the hull's underside down over the hip drum (the drum's lower half
      // shows under it), wider than the leg, stepped plates on its outer face, a tasset hanging over the thigh
      const HP: P2[] = [[1.25 * tL, 1.0 * tL], [-1.25 * tL, 1.0 * tL], [-1.45 * tL, 0.55 * tL], [-1.45 * tL, -0.75 * tL], [1.45 * tL, -0.75 * tL], [1.45 * tL, 0.55 * tL]].map(([x, zz]) => [x, s * zz] as P2);
      planLoftT(b, kit.armor, HP, [[hY + 0.12 * tL, 0.86], [hY + 0.45 * tL, 1.0], [yt + 0.1, 1.04]], [hxL, z]);
      planLoftT(b, kit.mech, HP, [[hY + 0.42 * tL, 1.03], [hY + 0.56 * tL, 1.03]], [hxL, z]);
      armorPlate(b, kit, kit.armor2, frame([hxL, hY + 0.15 * tL, z + s * 1.05 * tL], [0, -0.35, s], [1, 0, 0]), trapP(2.4 * tL, 1.0 * tL, 1.6 * tL, 0.15 * tL), u * 1.3, { standoff: u * 0.5 });
      armorPlate(b, kit, kit.shell, frame([hxL + 1.48 * tL, hY + 0.5 * tL, z], [1, -0.2, 0], [0, 1, 0]), rectP(0.75 * tL, 1.4 * tL, 0.1 * tL), u, { standoff: u * 0.4 });
      // load rams from the housing's foot up into the hull, fore and aft
      for (const dx of [-1, 1]) piston(b, kit, [hxL + dx * 1.15 * tL, hY + 0.2 * tL, z - s * 0.55 * tL], [hxL + dx * 2.3 * tL, y0 + 0.05, z - s * 0.85 * tL], 0.11 * k, 0.55, fine);
    });
  }
  // flown: grav emitters under the two bastion drums and the two rear towers (jets: thruster cans under the towers)
  let lift: Lift[] | undefined;
  if (flown) {
    lift = [];
    const emit = (x: number, z: number, top: number, r: number, s: -1 | 1) => {
      const h = r * 0.75;
      planLoftT(b, kit.mech, ngonT(12, r * 1.04, r * 1.04), [[top - 0.22 * k, 0.94], [top + 0.05, 1.0]], [x, z]);
      planLoftT(b, kit.glow, ngonT(12, r * 1.06, r * 1.06), [[top - 0.16 * k, 0.96], [top - 0.1 * k, 0.97]], [x, z]);
      lift!.push({ kind: 'grav', p: [x, top - 0.22 * k - h * 0.45, z], r, len: h, dir: s });
    };
    for (const [x, z] of bastions) emit(x, z, yt - 0.08, 1.5 * k, Math.sign(z) as -1 | 1);
    for (const [tx, tz] of TW) {
      if (c.mob.id === 'jet') {
        const jr = 0.62 * k, len = jr * 2.6;
        lift.push({ kind: 'jet', p: [tx - 1.25 * k, yt + 0.35 * k, tz], r: jr, len });
      } else emit(tx, tz, Math.max(yt - 0.1, 1.0), 0.95 * k, Math.sign(tz) as -1 | 1);
    }
  }
  return {
    deckAt: deck, top: s3, custom: true, hips, lift,
    seat: (m: MountSpec) => {
      const tw = isTower(m);
      if (tw) { collar(b, kit, m.x, tw[1] + 0.04, m.z, m.r, tw[1] - 0.1, 16); return { y: tw[1] + 0.04, socket: true }; }
      if (bastions.some(([bx, bz]) => Math.hypot(m.x - bx, m.z - bz) < 0.8 * k)) { collar(b, kit, m.x, yB, m.z, Math.min(m.r, BR), yB - 0.12, 24); return { y: yB, socket: true }; }
      if (Math.hypot(m.x - KX, m.z) < 0.8 * k) { const y = s3 + 0.02; collar(b, kit, m.x, y, m.z, m.r, s3 - 0.2, 20); return { y, socket: true }; }
      if (m.x > GX - 0.6 * k && Math.abs(m.z) < 0.6 * k) {
        // the small gun on the gatehouse roof
        collar(b, kit, m.x, gTop, m.z, m.r, gTop - 0.1 * k, 16);
        return { y: gTop, socket: true };
      }
      const d = deck(m.x, m.z), base = d > 0 ? d : deckY;
      const y = octBarbette(b, kit, m.x, base - 0.02, m.z, m.r * 1.3, 0.32 * k, { mat: kit.armor, plates: false });
      collar(b, kit, m.x, y, m.z, m.r, y - 0.1 * k, 16);
      return { y, socket: true };
    },
  };
}

registerChassis('citadel', citadel);
