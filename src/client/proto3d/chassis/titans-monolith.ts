import { bogieBridges, mantle } from './capital.ts';
// Monolith (size 5, 7 x 7): a walking bunker built round its giant (L) gun. The bunker IS the gun's mantlet: the upper
// casemate twists on the waist with its weapons (torso mode) and the giant gun lies in a deep slot cut into the
// casemate's front, between two armoured shield horns that rise above the roof and batter forward past the muzzle
// end of the housing, on a heavy chin cradle; only the barrel and the housing's top stand out of the block. The roof
// behind carries a commander's cupola, the medium on an armoured corner tower (rear right) and twin exhaust stacks on
// the back wall. Below, static: a battered skirt whose plan flares into four horns (front shield wings, rear engine
// wings) round a pinched waist, flying buttresses down the flanks, appliqué plates on shadow gaps, ERA on the front
// arc, louvre grilles astern, a ram blade under the glacis. Very few guns, all of it armour.

import * as THREE from 'three';
import type { P2, V3 } from '../geo.ts';
import { registerChassis, registerTorso, type ChassisCtx, type ChassisOut, type Hip, type MountSpec } from './registry.ts';
import { beam, block, both, collar, glow, hazard, vent } from './shapes.ts';
import { weldedPlate, sight } from './vehicle-fittings.ts';
import { arrayMast, intercooler } from './field-kit.ts';
import { ellRing } from '../geo.ts';
import { glowGrille, mast, ngon, planLoft } from './giants-kit.ts';
import { inside, faceFrame, faceSlit, hatch, mirror, pipeRun, sensorDome, wallFace, whip, type Face } from './titan-greebles.ts';
import { smokeLaunchers, handrail, armorPlate, cagedLamp, eraGrid, fineFor, frame, ladder, piston, plateStack, recessPanel, rectP, trapP } from './hs-kit.ts';
import { octBarbette, titanLift } from './hs-kit-titan.ts';
import { torsoHP, torsoSlots } from './torso-kit.ts';
import { shiftTo } from './titans.ts';
import { castle, isCastle } from './castle.ts';
import type { Kit, MatLike } from '../materials.ts';
import type { Bld } from '../geo.ts';

/** hard-surface plate on a wall face (hs-kit armorPlate in face coordinates: thickness, bevel, shadow gap) */
const facePlateHS = (b: Bld, kit: Kit, f: Face, du: number, dv: number, w: number, d: number, t: number, mat: MatLike, so = t * 0.45) =>
  armorPlate(b, kit, mat, faceFrame(f, du, dv, 0), rectP(w, d, Math.min(w, d) * 0.08), t, { standoff: so, gap: t * 1.1 });
/** recessed louvre grille on a wall face */
const faceGrille = (b: Bld, kit: Kit, f: Face, du: number, dv: number, w: number, d: number, n: number) =>
  recessPanel(b, kit, faceFrame(f, du, dv, 0), w, d, Math.min(w, d) * 0.12, { slats: n });

function monolith(c: ChassisCtx): ChassisOut {
  if (isCastle(c.design.id)) return castle(c); // the tug of war castle rides a Monolith hull in the sim
  const { b, kit, L, W, stance } = c;
  bogieBridges(c, 1.27);
  const kx = L / 7, kz = W / 7, k = Math.min(kx, kz);
  const legged = stance.legs !== null;
  const y0 = stance.y0;
  const yt = legged ? y0 + 0.3 * k : Math.max(stance.yt, y0 + 0.4);
  const sc = (pts: P2[]): P2[] => pts.map(([x, z]) => [x * kx, z * kz] as P2);
  const u = 0.12 * k; // greeble unit
  const fine = fineFor(c.S);
  const ts = torsoSlots(c);
  const heroM = ts.hero >= 0 ? c.mounts.find((m) => m.i === ts.hero) : undefined;

  // keel between the running gear
  const wi = Math.min(stance.wi, 2.3 * kz);
  planLoft(b, kit.trim, ngon(8, 2.9 * kx, wi), [[y0, 0.9], [yt + 0.1, 1.0]]);
  // flown (grav lifters / jets): lift nacelles slung in the skirt's waist pinch, between the shield and engine horns
  const lift = c.mob.kind === 'air' ? titanLift(b, kit, c.mob.id, { cx: -0.2 * kx, rx: 3.0 * kx, rz: 2.3 * kz, y: yt + 0.35 * k, yA: yt + 0.75 * k, r: 0.8 * k, front: 1.3, rear: 1.95 }) : undefined;

  // ---- tier 1 (static): the battered skirt. Hourglass plan: front shield horns, a pinched waist, rear engine horns.
  const P1 = sc(mirror([[3.5, 0], [3.35, -1.0], [2.15, -3.48], [1.35, -3.3], [0.45, -2.3], [-0.9, -2.3], [-1.8, -3.3], [-2.55, -3.45], [-3.2, -2.35], [-3.5, -0.9], [-3.5, 0]]));
  const s1 = yt + 1.25 * k, sTop = 0.84;
  const sh1 = s1 - 0.28 * k;
  planLoft(b, kit.hull, P1, [[yt - 0.12, 0.9], [yt + 0.2 * k, 1.0], [sh1, 0.96], [s1, sTop]]);
  planLoft(b, kit.trim, P1, [[yt + 0.1 * k, 1.014], [yt + 0.26 * k, 1.014]]);
  for (let i = 0; i < P1.length; i++) {
    const f = wallFace(P1, i, [yt + 0.26 * k, 1.0], [sh1, 0.96]);
    if (f.w < 0.5 * k) continue;
    const front = f.n.x > 0.85, rear = f.n.x < -0.85;
    if (rear) {
      faceGrille(b, kit, f, 0, 0, f.w * 0.62, f.h * 0.55, 5);
      faceSlit(b, kit, f, 0, -f.h * 0.38, f.w * 0.5, u * 0.5, kit.hot);
      continue;
    }
    const n = Math.max(1, Math.round(f.w / (1.5 * k)));
    for (let j = 0; j < n; j++) {
      const du = (j + 0.5 - n / 2) * (f.w / n), pw = (f.w / n) * 0.86 - 0.05;
      if (front) {
        const top = plateStack(b, kit, kit.armor, faceFrame(f, du, -f.h * 0.04, 0), rectP(pw, f.h * 0.72, u), [
          { inset: 0, thick: u * 1.2, standoff: u * 0.5 }, { inset: u * 1.4, thick: u * 0.9, mat: kit.armor2 },
        ], { gap: u * 1.2 });
        eraGrid(b, kit, faceFrame(f, du, -f.h * 0.04, top), 3, 4, pw * 0.2, f.h * 0.16, u * 0.55, kit.armor2);
      } else facePlateHS(b, kit, f, du, -f.h * 0.04, pw, f.h * 0.66, u * 1.1, j % 2 ? kit.shell : kit.armor2);
    }
  }
  // ladders up the waist pinch onto the skirt top
  both((s) => {
    const i = P1.findIndex(([x, z]) => Math.abs(x - 0.45 * kx) < 1e-6 && Math.sign(z) === s);
    const j = P1.findIndex(([x, z]) => Math.abs(x + 0.9 * kx) < 1e-6 && Math.sign(z) === s);
    const f = wallFace(P1, s < 0 ? i : j, [yt + 0.2 * k, 1.0], [s1, sTop]);
    const a = f.c.clone().addScaledVector(f.u, f.w * 0.3).addScaledVector(f.v, -f.h * 0.5), e = a.clone().addScaledVector(f.v, f.h);
    ladder(b, kit, [a.x, a.y, a.z], [e.x, e.y + 0.1 * k, e.z], 0.3 * k, [f.u.x, f.u.y, f.u.z], [f.n.x, f.n.y, f.n.z], 0.08 * k);
  });
  // ---- waist (static): a dark recessed octagonal band the casemate turns on, with a bright race
  const wR = 2.35 * k;
  planLoft(b, kit.trim, ngon(10, wR * kx / k, wR * kz / k), [[s1 - 0.04, 1.0], [s1 + 0.4 * k, 1.0]]);
  planLoft(b, kit.metal, ngon(10, wR * kx / k, wR * kz / k), [[s1 + 0.3 * k, 1.04], [s1 + 0.38 * k, 1.04]]);

  // ---- flying buttresses down the flanks: from the waist band out beyond the skirt foot (static)
  both((s) => {
    const x = -0.22 * kx, zi = s * 1.75 * kz, zo = s * 2.95 * kz;
    const ring = (z: number, hw: number, lo: number, hi: number): V3[] => [
      [x - hw, lo, z], [x + hw, lo, z], [x + hw, hi - hw * 0.6, z], [x + hw * 0.35, hi, z], [x - hw * 0.35, hi, z], [x - hw, hi - hw * 0.6, z]];
    b.loft(kit.hull, [ring(zi, 0.42 * kx, s1 - 0.2 * k, s1 + 0.3 * k), ring(zo, 0.32 * kx, yt - 0.1, yt + 0.5 * k)]);
    b.strut(kit.trim, [x, s1 + 0.33 * k, zi], [x, yt + 0.53 * k, zo], 0.12 * k, 0.1 * k, 6);
    block(b, kit.trim, x, yt - 0.25 * k, zo - s * 0.1 * kz, 0.85 * kx, 0.5 * kz, 0.45 * k, { top: [0.8, 0.7], ch: 0.12 * k });
    const zc = s * 2.45 * kz, yc = s1 + 0.12 * k;
    pipeRun(b, kit, [[1.6 * kx, yc, zc * 0.95], [0.4 * kx, yc, zc * 0.92], [-0.6 * kx, yc + 0.05, zc * 0.92], [-1.7 * kx, yc, zc * 0.97]], 0.07 * k);
    glow(b, kit, 1.0 * kx, s1 + 0.02, s * 2.3 * kz, 1.2 * kx, 0.05, 0.05);
  });
  // ---- prow: ram blade under the glacis, hazard band, headlamps
  block(b, kit.metal, 3.25 * kx, Math.max(0.12, yt - 0.55 * k), 0, 0.9 * kx, 3.2 * kz, 0.85 * k, { top: [0.45, 0.9], shift: [-0.2 * kx, 0], ch: 0.25 * k, bev: 0.06 });
  for (let i = -3; i <= 3; i++) block(b, kit.steel, 3.62 * kx, Math.max(0.1, yt - 0.55 * k), i * 0.42 * kz, 0.3 * kx, 0.2 * kz, 0.3 * k, { top: [0.3, 0.6], shift: [0.08 * kx, 0], ch: 0.04 });
  hazard(b, kit, 3.36 * kx, yt + 0.18 * k, 0, 2.6 * kz, 0.08 * kx, 9, Math.PI / 2);
  both((s) => { for (const zz of [1.3, 0.95]) cagedLamp(b, kit, frame([3.38 * kx, yt + 0.3 * k, s * zz * kz], [0, 1, 0], [1, 0, 0]), 0.2 * k, fine); });
  // skirt-top deck furniture outside the casemate's sweep (radius ~ wR + overhang): hatches, vents, lamps
  both((s) => {
    hatch(b, kit, 2.6 * kx, s1, s * 1.65 * kz, 0.22 * k);
    vent(b, kit, -2.85 * kx, s1, s * 1.75 * kz, 0.5 * kx, 0.45 * kz, 3, 'x');
    hazard(b, kit, 2.85 * kx, s1 + 0.01, s * 0.7 * kz, 0.5 * kx, 0.1 * kz, 3, s * 0.62);
  });
  glowGrille(b, kit, -3.4 * kx, yt + 0.72 * k, 0, 1.2 * kz, 0.55 * k, 3, -1);

  // Split track shoulders leave the waist and drive wheels exposed.
  // The torso sits on a hidden slewing ring between four independent pods.
  both(s => {
    for (const fore of [-1,1]) {
      const x=fore*2.04*kx, z=s*2.63*kz;
      block(b,kit.mech,x,yt-.23*k,z,2.98*kx,1.49*kz,1.26*k,
        {ch:.21*k,top:[.91,.82],bot:.22*k});
      block(b,kit.armor,x,yt+.54*k,z,3.03*kx,1.61*kz,.82*k,
        {top:[.84,.76],shift:[-fore*.18*kx,-s*.15*kz],ch:.21*k,bev:.04*k});
      for (let j=-1;j<=1;j++) {
        const m=frame([x+j*.924*kx,yt+.403*k,z+s*.738*kz],[0,.12,s],[1,0,0]);
        armorPlate(b,kit,kit.armor2,m,rectP(.887*kx,.88*k,.078*k),.106*k,{standoff:.044*k});
        if(fine) b.box(kit.joint,.441*k,.075*k,.084*k,x+j*.924*kx,yt+.784*k,z+s*.844*kz,.018*k);
      }
    }
  });
  // A plough in two hinged halves rides ahead of the drive pods. The
  // diagonal trusses leave an open trench behind the flared deflectors.
  both(s => {
    mantle(b,kit.mech,[[1.3,.381,4.119,.225,.191],[2.261,.431,3.768,.444,.422],
      [3.556,.307,2.47,.59,.646],[4.682,.246,.834,.523,.679],[4.956,.14,.228,.344,.206]],k,yt,s);
    mantle(b,kit.armor,[[1.012,.395,4.177,.343,.135],[1.862,.387,3.975,.608,.361],
      [3.448,.398,2.934,.693,.542],[4.746,.347,.941,.752,.696],[5.067,.187,.341,.476,.291]],k,yt,s);
    mantle(b,kit.shell,[[1.613,.899,4.043,.093,.176],[2.527,.971,3.728,.157,.287],
      [3.418,.914,2.966,.174,.344],[4.283,.94,1.598,.146,.348],[4.851,.799,.631,.159,.271]],k,yt,s);
    mantle(b,kit.joint,[[1.274,-.22,4.171,.127,.157],[2.611,-.265,3.953,.136,.272],
      [3.671,-.312,2.989,.141,.28],[4.873,-.342,1.156,.149,.383],[5.174,-.258,.241,.12,.193]],k,yt,s);
    piston(b,kit,[2.677*kx,yt+.564*k,s*.848*kz],[4.389*kx,yt+.209*k,s*1.292*kz],.183*k,.62,fine);
    b.cylb(kit.mech,.218*k,1.023*k,.029*k,[1.968*kx,yt+.326*k,s*3.249*kz],s>0?'z':'-z',20);
  });
  // Recess the powerpack exhausts into the fixed rear quarter pods.
  // Even at full broadside the waist clears the top of each shroud.
  both(s => {
    const z = s*2.63*kz;
    // Vent to either side of the column astern. The ceramic lip shields
    // the actuator as the trunk turns out through the aft drive cover.
    mantle(b,kit.mech,[[-4.661,.367,3.679,.242,.285],[-4.162,.391,3.392,.414,.461],
      [-3.47,.441,3.053,.497,.538],[-2.971,.449,2.866,.419,.417]],k,yt,s);
    mantle(b,kit.armor,[[-4.392,.537,3.645,.251,.408],[-3.974,.641,3.523,.446,.653],
      [-3.272,.793,3.331,.551,.592],[-2.64,.913,3.075,.432,.397],[-1.911,.991,2.855,.214,.264]],k,yt,s);
    mantle(b,kit.shell,[[-4.35,.617,4.041,.122,.171],[-3.401,.93,3.868,.231,.241],
      [-2.359,1.032,3.436,.148,.161]],k,yt,s);
    recessPanel(b,kit,frame([-3.341*kx,yt+1.341*k,s*3.327*kz],[-.166,1,0]),.729*k,.508*k,.115*k,{slats:5,frame:kit.joint});
    b.cylb(kit.joint,.331*k,.519*k,.051*k,[-4.237*kx,yt+.378*k,s*3.736*kz],'-x',16);
    b.cylb(kit.mech,.252*k,.048*k,.018*k,[-4.743*kx,yt+.378*k,s*3.736*kz],'-x',16);
    block(b, kit.trim, -3.46*kx, yt+.16*k, z, .73*kx, 1.28*kz, .98*k,
      {top:[.8,.87], ch:.14*k, bev:.05*k});
    for (const dz of [-.27,.27]) {
      const center: V3 = [-3.84*kx,yt+.59*k,z+dz*kz];
      b.cyl(kit.metal,.235*k,.235*k,.29*k,center,'x',16);
      b.cyl(kit.joint,.189*k,.189*k,.31*k,center,'x',16);
    }
  });
  // ---- tier 2 (the torso): the casemate, its front slotted for the giant gun
  const yW = s1 + 0.4 * k; // waist top = the twist pivot
  const t2 = yW + 2.0 * k; // roof
  const gw = 1.32 * kz; // half-width of the gun slot
  // Short inductors and missile pods need a clear horizon over the horns.
  // Longer barrels can sit lower with their slides protected in the trench.
  const low = ['siege240', 'avenger', 'siegeplasma', 'clusterhow', 'inferno'].includes(heroM?.mod.id ?? '');
  const gunY = t2 + (low ? -0.35 : 0.38) * k;
  const base = (i: number): V3 => (i === 0 ? [1.54 * kx, gunY, 0] : i === 1 ? [-1.65 * kx, t2 + 0.5 * k, 1.45 * kz] : [-1.0 * kx, t2 + 0.3 * k, -1.2 * kz]);
  const casemate = (t: Bld, armed: (i: number) => boolean) => {
    const lip = yW + 0.25 * k, sh2 = t2 - 0.3 * k;
    // rear block: overhanging lip, then battered back in to the roof
    const PR = sc([[0.35, -2.3], [-1.5, -2.35], [-2.75, -1.65], [-2.75, 1.65], [-1.5, 2.35], [0.35, 2.3]]);
    const LR: [number, number][] = [[yW - 0.02, 0.86], [lip, 1.0], [lip + 0.2 * k, 1.0], [sh2, 0.95], [t2 - 0.06 * k, 0.84], [t2, 0.82]];
    planLoft(t, kit.hull, PR, LR);
    planLoft(t, kit.accent, PR, [[lip + 0.04 * k, 1.008], [lip + 0.14 * k, 1.008]]);
    // chin cradle under the gun: a heavy sloped block filling the slot floor, glacis forward
    block(t, kit.armor2, 1.65 * kx, yW - 0.02, 0, 2.7 * kx, 2 * gw - 0.06 * kz, t2 - 0.92 * k - yW, { top: [0.88, 1], shift: [-0.15 * kx, 0], ch: 0.08 * k, bev: 0.06 * k });
    armorPlate(t, kit, kit.shell, frame([2.95 * kx, (yW + t2 - 0.9 * k) / 2, 0], [1, 0.3, 0], [0, 0, 1]), rectP(2 * gw - 0.4 * kz, (t2 - yW) * 0.42, 0.1 * k), u * 1.2, { standoff: u * 0.5 });
    if (armed(0)) {
      const floor = t2 - 0.94 * k;
      const seat = gunY - 0.12 * k;
      block(t, kit.mech, 1.51 * kx, floor, 0, 2.28 * kx, 1.81 * gw, seat - floor,
        { ch: 0.35 * k, top: [0.77, 0.72], bev: 0.065 * k });
      t.cylb(kit.joint, 0.84 * k, 0.16 * k, 0.03 * k, [1.54 * kx, seat - 0.02 * k, 0], 'y', 24);
      both(s => piston(t, kit, [2.51 * kx, floor, s * gw * 0.82],
        [1.79 * kx, seat, s * gw * 0.64], 0.13 * k, 0.55, fine));
    } else block(t, kit.hull, 1.6 * kx, t2 - 0.95 * k, 0, 2.6 * kx, 2 * gw - 0.1 * kz, 0.9 * k, { top: [0.8, 0.9], ch: 0.2 * k });
    // walls of the rear block: plates proud of the walls, slits forward, grilles astern
    for (let i = 0; i < PR.length; i++) {
      const f = wallFace(PR, i, [lip + 0.25 * k, 1.0], [sh2, 0.95]);
      if (f.w < 0.6 * k) continue;
      if (f.n.x < -0.85) { faceGrille(t, kit, f, 0, 0, f.w * 0.5, f.h * 0.5, 4); continue; }
      const n = Math.max(1, Math.round(f.w / (1.4 * k)));
      for (let j = 0; j < n; j++) facePlateHS(t, kit, f, (j + 0.5 - n / 2) * (f.w / n), -f.h * 0.06, (f.w / n) * 0.84, f.h * 0.62, u * 0.95, j % 2 ? kit.armor2 : kit.shell);
    }
    // roof: commander's cupola (rear left), sensor dome, antennas and radar
    const [cx0, , cz0] = base(2);
    block(t, kit.trim, cx0, t2 - 0.02, cz0, 1.25 * kx, 1.25 * kz, 0.22 * k, { ch: 0.2 * k });
    block(t, kit.hull, cx0, t2 + 0.15 * k, cz0, 1.1 * kx, 1.1 * kz, 0.7 * k, { top: [0.72, 0.75], shift: [-0.12 * kx, 0], ch: 0.26 * k, bev: 0.06 });
    glow(t, kit, cx0 + 0.42 * kx, t2 + 0.55 * k, cz0, 0.05, 0.07 * k, 0.6 * kz, [0, 0, -0.55]);
    if (!armed(2)) sensorDome(t, kit, cx0 - 0.15 * kx, t2 + 0.83 * k, cz0, 0.3 * k);
    whip(t, kit, cx0 - 0.4 * kx, t2 + 0.8 * k, cz0 - 0.38 * kz, 1.7 * k);
    mast(t, kit, -0.2 * kx, t2 - 0.05, -1.75 * kz, 1.3 * k, 0.045 * k);
    arrayMast(t, kit, -2.04 * kx, t2 - 0.08 * k, -1.32 * kz, 0.42 * k);
    // Inclined casemate cheeks diverge at the bow. Upper slits sit in
    // the step below the brow and the gun tunnel stays open down the centre.
    both(s => {
      // Sloped shield beams hang from two transverse pins. Each upper
      // cassette can be lifted clear without dismantling the lower glacis.
      const root: V3 = [0,t2,s*2.035*kz], scale: V3 = [kx,k,s*kz];
      weldedPlate(t,kit.mech,root,scale,[
        [-1.11,-1.84,-.44,.48],[-.51,-1.96,.38,.83],[1.4,-1.97,.28,.837],
        [2.73,-1.94,-.477,.729],[3.51,-1.69,-1.04,.52,-.19],
      ]);
      weldedPlate(t,kit.armor2,root,scale,[
        [-.9,-1.62,.37,.63],[-.42,-1.77,.816,.922],[.882,-1.808,.827,.925],
        [2.243,-1.74,.319,.825],[3.336,-1.513,-.683,.729,-.109],
        [3.776,-1.21,-.987,.414,-.231],
      ]);
      weldedPlate(t,kit.armor,root,scale,[
        [.807,.279,.828,.699],[1.18,.173,.795,.847],
        [2.32,-.586,.353,.806],[3.39,-1.128,-.602,.724,-.113],[3.844,-1.187,-.963,.391,-.24],
      ]);
      for (const [x,h] of [[-.518,.506],[.253,.517],[1.024,.323]]) {
        weldedPlate(t,kit.armor,root,scale,[
          [x,-1.063,h-.195,.162,.931],[x+.119,-1.287,h,.245,.976],
          [x+.591,-1.347,h-.087,.243,.974],[x+.751,-1.217,h-.41,.139,.933],
        ]);
      }
      const wall = s*3.261*kz;
      piston(t,kit,[-1.75*kx,t2-.852*k,s*3.04*kz],[1.53*kx,t2-1*k,wall],.143*k,.57,fine);
      for (const x of [-1.76,1.54]) {
        t.cylb(kit.joint,.231*k,.439*k,.033*k,
          [x*kx,t2+(x>0?-1:-.85)*k,s*(x>0?2.935:2.79)*kz],s>0?'z':'-z',16);
      }
      intercooler(t,kit,.013*kx,t2+.79*k,s*2.181*kz,1.475*kx,1.128*kz,.31*k,true);
      sight(t,kit,[1.52*kx,t2+.493*k,s*2.111*kz],.673*k,kit.armor2);
      if(fine) {
        smokeLaunchers(t,kit,frame([2.312*kx,t2-.437*k,s*2.793*kz],[.43,.37,s]),4,.076*k);
        handrail(t,kit,[[.84*kx,t2+.944*k,s*2.653*kz],[1.73*kx,t2+.646*k,s*2.653*kz],
          [2.24*kx,t2+.436*k,s*2.653*kz]],.029*k,.192*k);
      }
      // Each aft condenser has its own raked nacelle and recessed stack.
      const z=s*2.29*kz;
      block(t,kit.mech,-2.054*kx,yW-.066*k,z,2.23*kx,1.59*kz,2.3*k,{ch:.209*k,top:[.87,.85]});
      block(t,kit.armor,-2.21*kx,yW+.25*k,z,2.36*kx,1.88*kz,2.43*k,
        {top:[.77,.76],shift:[-.062*kx,-s*.12*kz],ch:.247*k,bev:.073*k});
      intercooler(t,kit,-2.26*kx,t2+.645*k,z-s*.112*kz,1.52*kx,1.19*kz,.19*k,true);
      t.box(kit.trim,.084*k,1.42*k,1.22*kz,-3.351*kx,t2-.559*k,z,.029*k,[0,0,-.07]);
      if(fine) for(let j=0;j<12;j++) t.box(kit.joint,.075*k,.044*k,1.13*kz,
        (-3.448+j*.009)*kx,t2+(-1.16+j*.107)*k,z,.009*k,[0,0,-.23]);
      recessPanel(t,kit,frame([-2.312*kx,t2-.443*k,s*3.026*kz],[0,.113,s]),
        1.12*kx,1.179*k,.16*k,{slats:7});
      pipeRun(t,kit,[[-2.66*kx,t2+.584*k,s*2.52*kz],[-2.66*kx,t2+.796*k,s*2.793*kz],
        [-1.233*kx,t2+.796*k,s*2.793*kz],[-.422*kx,t2+.625*k,s*2.634*kz]],.074*k,kit.metal);
    });
    // corner gun tower (rear right): an armoured octagonal barbette rising out of the roof, the medium's seat
    {
      const [mx, my, mz] = base(1);
      octBarbette(t, kit, mx, t2 - 0.4 * k, mz, 0.95 * k, my - t2 + 0.7 * k, { mat: kit.hull });
    }
    // The gun cooling loop stays with the breech.
    pipeRun(t, kit, [[-2.55 * kx, t2 - 0.3 * k, -0.7 * kz], [-2.1 * kx, t2 + 0.12 * k, -0.7 * kz], [cx0 - 0.6 * kx, t2 + 0.12 * k, cz0 + 0.3 * kz]], 0.07 * k, kit.joint);
    ladder(t, kit, [-2.78 * kx, lip + 0.2 * k, 1.0 * kz], [-2.78 * kx, t2 + 0.1 * k, 1.0 * kz], 0.32 * k, [0, 0, 1], [-1, 0, 0], 0.03 * k);
    cagedLamp(t, kit, frame([0.15 * kx, t2, 1.9 * kz], [0, 1, 0], [1, 0, 0.4]), 0.2 * k, fine);
  };

  // ---- legs: hip housings slung under the skirt
  let hips: Hip[] | undefined;
  if (stance.legs === 'biped') {
    hips = ([-1, 1] as const).map((s) => ({ p: [-0.2 * kx, stance.hipY, s * 1.85 * kz] as V3, side: s, t: stance.thick * 1.25, foot: [-0.2 * kx, 0, s * 2.2 * kz] as V3, phase: s > 0 ? Math.PI : 0 }));
    both((s) => {
      block(b, kit.mech, -0.2 * kx, y0 - 0.3 * k, s * 1.85 * kz, 1.4 * kx, 0.9 * kz, 0.6 * k, { top: [0.8, 0.8], ch: 0.2 * k });
      for (const dx of [-0.5, 0.5]) piston(b, kit, [-0.2 * kx + dx * kx, y0 - 0.05 * k, s * 1.85 * kz], [-0.2 * kx + dx * 1.6 * kx, yt - 0.05, s * 1.7 * kz], 0.1 * k, 0.55, fine);
    });
  }
  const at: V3 = [0, yW, 0];
  if (!heroM) casemate(b, (i) => c.mounts.some((m) => m.i === i && m.mod.kind === 'weapon'));
  const toYaw = (p: V3): V3 => [p[0] - at[0], p[1] - at[1], p[2] - at[2]];
  const top1 = P1.map(([x, z]) => [x * sTop, z * sTop] as P2);
  return {
    deckAt: (x, z) => (Math.hypot(x / kx, z / kz) < 2.3 ? t2 : inside(top1, x, z) ? s1 : -1), top: t2 + 1.3 * k, custom: true, dressed: true, hips, lift,
    seat: (m: MountSpec) => {
      if (m === heroM) return { y: yW, socket: true };
      if (m.mod.kind === 'weapon') return { y: base(m.i)[1], socket: true };
      // a utility: on the static skirt-top ledge outside the casemate's sweep, or over the roof when it stands inside it
      const out = Math.hypot(m.x / kx, m.z / kz) > 2.9;
      const y = out ? s1 + 0.25 * k : t2 + 1.0 * k;
      if (out) block(b, kit.trim, m.x, s1 - 0.02, m.z, m.r * 1.6, m.r * 1.6, 0.27 * k, { ch: m.r * 0.3 });
      collar(b, kit, m.x, y, m.z, m.r, y - 0.05 * k, 12);
      return { y, socket: true };
    },
    torso: heroM ? (t, { heroR }) => {
      casemate(shiftTo(t, at), ts.armed);
      return { hp: torsoHP(ts, (i) => toYaw(base(i)), heroR), at };
    } : undefined,
  };
}

registerChassis('monolith', monolith);
registerTorso('monolith');
