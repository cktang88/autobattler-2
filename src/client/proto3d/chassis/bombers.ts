import { receiver, knuckle } from './flight-kit.ts';
import { intercooler } from './field-kit.ts';
import { mantle } from './capital.ts';
// Giant and titan bombers. Shared profiles, engines and control surfaces live in aero-kit.ts.
//
//   strategic      size 4 jet: long slender faceted fuselage, shoulder wings swept to the tips with a slight droop,
//                  four twin-engine pods slung ahead of the leading edge (eight exhausts), a tall swept fin, a long
//                  belly bay with its doors hanging open, glazed chin and tail gun blisters
//   superfortress  size 5 jet: a vast straight tapered wing, a fat fuselage with a framed greenhouse nose and a
//                  stepped flight deck, six pusher nacelles burning out of the trailing edge plus twin jet pods
//                  outboard, an H-tail; belly and wing-root bays, waist gun blisters on top of the wing
//   dreadnought    size 5 grav airship: split bow, open gun race, four armoured fan nacelles,
//                  stepped conning tower and a suspended keel with four ordnance stations.
//
// Bombs (resupply weapons) always hang from the belly / keel at their mount point; defensive guns sit in blisters
// (collars) where the mount table puts them. Frame and conventions as chassis/air.ts.

import { geoDetail, type V3 } from '../geo.ts';
import { registerChassis, type ChassisCtx, type MountSpec, type Seat } from './registry.ts';
import { handrail } from './hs-kit.ts';
import { block, collar, stationHull } from './shapes.ts';
import { type AirOut, type Lift } from '../mobility/air.ts';
import { at, hang, load, out, over } from './air.ts';
import {
  Fuse, louvres, wingSkin, SEC_BOX, SEC_ROUND, aeroFin, aeroWing, bladeAntenna, bx, canopy, fuselage, gearDoors, mirrorSt, nacelle, overSkin,
  panelBreak, pitot, ribbon, sides, soot, spinePanel, type Station,
} from './aero-kit.ts';

/** open bomb-bay doors hanging down both sides of a bay slot (x0..x1 along the belly at height y, half width w) */
function bayDoors(c: ChassisCtx, x0: number, x1: number, y: number, w: number, z = 0): void {
  const { b, kit } = c;
  const l = Math.abs(x1 - x0), x = (x0 + x1) / 2, d = w * 1.1;
  b.box(kit.mech, l, 0.03, w * 2, x, y + 0.012, z, 0.008); // dark bay well
  for (const s of [-1, 1]) {
    b.box(kit.shell, l * 0.96, 0.016, d, x, y - d * 0.42, z + s * (w + d * 0.12), 0.004, [s * 1.15, 0, 0]);
    // door actuator arms
    for (const f of [-0.3, 0.3]) b.strut(kit.joint, [x + f * l, y, z + s * w * 0.8], [x + f * l, y - d * 0.55, z + s * (w + d * 0.2)], 0.008, 0.008, 4);
  }
}

/** glazed gun blister: a glass dome with a framed ring and frame bows, opening up (dir 1) or down (dir -1) */
function blister(c: ChassisCtx, x: number, y: number, z: number, r: number, dir: 1 | -1): void {
  const { b, kit } = c;
  b.lathe(kit.glass, [[0, 0], [r, 0], [r * 0.92, r * 0.42 * dir], [r * 0.6, r * 0.75 * dir], [0, r * 0.85 * dir]], [x, y, z], 'y', 12);
  b.cylb(kit.mech, r * 1.08, r * 0.14, r * 0.04, [x, y - r * 0.07, z], 'y', 12);
  for (const a of [0, Math.PI / 2]) bx(b, kit.shell, r * 1.7 * Math.abs(Math.cos(a)) + r * 0.05, r * 0.05, r * 1.7 * Math.abs(Math.sin(a)) + r * 0.05, x, y + r * 0.82 * dir, z);
}

// =====================================================================================================================
function strategic(c: ChassisCtx): AirOut {
  const { b, kit } = c;
  const Y = c.stance.y0, cy = Y + 0.16;
  const F = new Fuse([
    [2.42, cy + 0.0, 0.03, 0.03], [2.3, cy + 0.01, 0.13, 0.12], [2.05, cy + 0.04, 0.24, 0.21], [1.6, cy + 0.06, 0.3, 0.25], [0.5, cy + 0.08, 0.32, 0.26],
    [-0.8, cy + 0.08, 0.3, 0.25], [-1.7, cy + 0.12, 0.21, 0.17], [-2.2, cy + 0.16, 0.12, 0.1], [-2.42, cy + 0.17, 0.05, 0.05],
  ], 0, SEC_ROUND);
  fuselage(b, kit.shell, F);
  overSkin(b, kit.armor2, F, 2.42, 2.22, 0.004);
  for (const x of [2.15, 1.3, 0.6, -0.1, -0.9, -1.6, -2.1]) panelBreak(b, kit, F, x, 0.016);
  // stepped cockpit glazing, spine walkway, antennas
  canopy(b, kit, 2.06, 1.62, F.top(1.85) - 0.05, 0.19, 0.12, { bows: 2, rake: 0.42 });
  pitot(b, kit, 2.36, cy + 0.04, 0.08, 0.16, 0.006);
  ribbon(b, kit.mech, F.xs(1.3, -1.5).map((x) => [x, F.top(x) + 0.003, 0] as V3), 0.05, 0.05, 0.004);
  bladeAntenna(b, kit, 0.9, F.top(0.9), 0, 0.1);
  bladeAntenna(b, kit, -0.5, F.bot(-0.5), 0.12, 0.08, true);
  // shoulder wing, swept to the tips with a slight droop, tip pods on the end
  const ws: Station[] = [[1.36, cy + 0.191, 0.16, 2.22, 0.183], [0.68, cy + 0.22, 0.64, 1.29, 0.136], [0.12, cy + 0.2, 1.4, 0.92, 0.1], [-.412,cy+.181,2.15,.838,.1],
    [-.941,cy+.101,2.641,.716,.078],[-1.432,cy+.046,2.95,.419,.049]];
  const lift: Lift[] = [];
  for (const s of [-1, 1] as const) {
    aeroWing(b, kit, mirrorSt(ws, s), { tip: 2.6, slat: [0.45, 2.85], flaps: [[0.3, 1.2], [1.3, 2.05], [2.15, 2.8]], stripe: [2.32, 2.45], walk: 1.0 });
    // Cranked tips terminate in long radar outriggers. The inboard
    // trailing edge has a stepped, raised fairing over each engine mount.
    receiver(c,-1.448,cy+.056,s*2.923,1.554);
    aeroFin(b,kit,[[-1.308,cy+.128,s*2.934,.665,.055],[-1.895,cy+.457,s*3.195,.246,.022]],
      {mat:kit.armor,rudder:[.18,.85]});
    mantle(b,kit.armor2,[[-1.574,.166,1.979,.026,.047],[-.931,.229,1.965,.118,.14],
      [-.274,.187,1.965,.136,.171],[.057,.128,1.966,.041,.078]],1,cy,s);
    intercooler(b,kit,-.628,cy+.304,s*1.969,.564,.151,.086);
    aeroWing(b,kit,mirrorSt([[1.902,cy+.099,.156,.789,.083],[1.429,cy+.143,.642,.356,.046],
      [.926,cy+.181,1.002,.141,.019]],s),{mat:kit.armor2,tip:.853});
    // Ribbed leading-edge extensions. The long chine carries directly into
    // the cockpit brow, giving the bombing wing a continuous arrowhead.
    mantle(b,kit.armor, [[-0.86,0.19,0.82,0.065,0.33],[-0.3,0.24,0.73,0.151,0.51],
      [0.61,0.27,0.49,0.163,0.37],[1.38,0.2,0.31,0.14,0.22],[2.17,0.08,0.16,0.057,0.09]],1,cy,s);
    mantle(b,kit.armor2,[[-1.42,0.21,0.41,0.06,0.17],[-0.44,0.34,0.49,0.11,0.18],
      [0.53,0.37,0.38,0.09,0.15],[1.28,0.3,0.24,0.038,0.07]],1,cy,s);
    louvres(b,kit,-0.19,cy+0.449,s*0.49,0.36,0.126,5);
    // twin-engine pods hung on pylons ahead of the leading edge
    // ECM cheek fairings below the shoulders and a swept fairing over the wing box.
    const cheek = new Fuse([[1.87, cy + 0.035, 0.036, 0.048], [1.53, cy + 0.084, 0.116, 0.092], [0.68, cy + 0.095, 0.125, 0.114], [-0.27, cy + 0.08, 0.046, 0.072]], s * 0.216, SEC_BOX);
    fuselage(b, kit.armor, cheek);
    overSkin(b, kit.joint, cheek, 1.856, 1.566);
    panelBreak(b, kit, cheek, 1.19, 0.018);
    louvres(b, kit, 1.308, cheek.top(1.308), s * 0.246, 0.176, 0.083);
    for (const z of [1.1, 1.98]) {
      const [lex, wy] = at(ws, z);
      const ny = wy - 0.24, nx = lex - 0.06;
      skinPylon(c, nx + 0.1, wy - 0.02, ny + 0.06, s * z, 0.62, 0.04);
      // The two separate fans attach to one crossbeam under the pylon.
      b.box(kit.joint, 0.42, 0.092, 0.242, nx + 0.077, ny + 0.052, s * z, 0.032);
      const shoe = new Fuse([[lex + 0.09, wy, 0.035, 0.026], [lex - 0.163, wy + 0.068, 0.091, 0.067], [lex - 0.484, wy + 0.07, 0.077, 0.061], [lex - 0.678, wy, 0.022, 0.018]], s * z, SEC_BOX);
      fuselage(b, kit.armor, shoe);
      louvres(b, kit, lex - 0.36, shoe.top(lex - 0.36), s * z, 0.18, 0.074);
      for (const d of [-0.11, 0.11]) {
        const zz = s * z + d;
        const N = nacelle(b, kit, nx + 0.48, nx - 0.46, ny, zz, 0.09);
        soot(b, kit, N, nx - 0.3, nx - 0.46, zz, 0.03);
        lift.push({ kind: 'jet', p: [nx - 0.5, ny, zz], r: 0.07, len: 0.11 });
      }
    }
    // tailplane with elevators
    aeroWing(b, kit, mirrorSt([[-1.82, cy + 0.2, 0.08, 0.52, 0.05], [-2.22, cy + 0.2, 0.88, 0.22, 0.025]], s), { tip: 0.7, flaps: [[0.15, 0.82]] });
  }
  // tall swept fin with rudder, team band and a beacon
  aeroFin(b, kit, [[-0.87, cy + 0.324, 0, 1.53, 0.096], [-1.717, cy + 0.602, 0, 0.706, 0.065], [-2.16, cy + 1.28, 0, 0.42, 0.035]], { rudder: [0.06, 0.94], band: [0.62, 0.8], beacon: 0.04 });
  // long belly bay with its doors hanging open, glazed chin and tail blisters, nose-gear doors
  bayDoors(c, 1.42, -1.5, F.bot(0) + 0.01, 0.15);
  gearDoors(b, kit, 1.8, F.bot(1.8) + 0.004, 0, 0.3, 0.14);
  blister(c, 2.02, F.bot(2.02) + 0.04, 0, 0.12, -1);
  blister(c, -2.26, F.bot(-2.26) + 0.03, 0, 0.09, -1);
  bx(b, kit.lamp, 0.03, 0.03, 0.08, 2.4, cy + 0.02, 0);
  return out(cy + 1.3, lift, (m) => {
    if (m.mod.resupply) return hang(c, m, F.bot(m.x) + 0.02, 0.55);
    return hang(c, m, F.bot(m.x) - 0.06, 0.45); // defensive guns under their glazed blisters
  });
}

/** a swept engine pylon (wing underside down to a pod's spine), shell grey with a dark seam */
function skinPylon(c: ChassisCtx, x: number, yTop: number, yBot: number, z: number, l: number, t: number): void {
  const { b, kit } = c;
  const sec = (y: number, xs: number, cl: number): V3[] => [[xs + cl * 0.5, y, z], [xs + cl * 0.3, y, z + t / 2], [xs - cl * 0.5, y, z + t * 0.25], [xs - cl * 0.5, y, z - t * 0.25], [xs + cl * 0.3, y, z - t / 2]];
  b.loft(kit.shell, [sec(yTop, x - 0.08, l * 0.8), sec(yBot, x, l)]);
  bx(b, kit.mech, l * 0.9, 0.008, t * 1.1, x, (yTop + yBot) / 2, z);
}

// =====================================================================================================================
function superfortress(c: ChassisCtx): AirOut {
  const { b, kit } = c;
  const Y = c.stance.y0, cy = Y + 0.24;
  const F = new Fuse([
    [2.9, cy + 0.05, 0.06, 0.06], [2.78, cy + 0.05, 0.27, 0.27], [2.45, cy + 0.06, 0.42, 0.41], [1.8, cy + 0.08, 0.5, 0.46], [0.0, cy + 0.1, 0.52, 0.47],
    [-1.4, cy + 0.12, 0.44, 0.39], [-2.3, cy + 0.18, 0.26, 0.22], [-2.9, cy + 0.2, 0.1, 0.1],
  ], 0, SEC_ROUND);
  fuselage(b, kit.shell, F);
  for (const x of [2.3, 1.6, 0.9, 0.2, -0.5, -1.2, -1.9, -2.5]) panelBreak(b, kit, F, x, 0.02);
  // framed greenhouse nose (glass cone with frame bands and a spine), stepped flight-deck canopy, dorsal walkway
  overSkin(b, kit.glass, F, 2.9, 2.6, 0.004);
  for (const x of [2.83, 2.74, 2.64]) panelBreak(b, kit, F, x, 0.018, kit.shell);
  canopy(b, kit, 2.32, 1.88, F.top(2.1) - 0.07, 0.24, 0.13, { bows: 2, rake: 0.42 });
  ribbon(b, kit.mech, F.xs(1.6, -1.9).map((x) => [x, F.top(x) + 0.003, 0] as V3), 0.07, 0.07, 0.004);
  bladeAntenna(b, kit, 0.4, F.top(0.4), 0.16, 0.12);
  bladeAntenna(b, kit, -1.0, F.top(-1.0), -0.14, 0.1);
  // the great wing: straight-ish taper, mid-mounted, slight dihedral
  const ws: Station[] = [[1.1, cy + 0.0, 0.4, 2.28, 0.3], [0.6, cy + 0.06, 2.2, 1.6, 0.18], [.431,cy+.083,2.92,1.075,.122],
    [.839,cy+.174,3.647,1.076,.106],[1.235,cy+.238,4,.628,.071]];
  const lift: Lift[] = [];
  for (const s of [-1, 1] as const) {
    aeroWing(b, kit, mirrorSt(ws, s), { tip: 3.6, slat: [0.55, 3.9], flaps: [[0.55, 1.5], [1.55, 2.45], [2.6, 3.4], [3.45, 3.9]], stripe: [3.3, 3.45], walk: 2.6 });
    // Forward-swept auxiliary planes, with a separate actuator and
    // counterweight under the leading edge of each fin.
    mantle(b,kit.armor,[[-.824,.166,3.858,.058,.067],[-.35,.238,3.931,.17,.173],
      [.862,.267,3.982,.154,.192],[1.32,.223,3.989,.108,.153],[1.637,.194,3.958,.052,.065]],1,cy,s);
    mantle(b,kit.shell,[[-.387,.213,4.079,.062,.042],[.13,.196,4.127,.099,.084],
      [1.112,.212,4.126,.121,.076],[1.465,.207,4.048,.036,.038]],1,cy,s);
    knuckle(c,.834,cy+.246,s*4.204,.142);
    intercooler(b,kit,.701,cy+.379,s*3.965,.658,.207,.127);
    aeroFin(b,kit,[[.223,cy+.298,s*3.96,.898,.102],[-.337,cy+.714,s*4.08,.651,.06],
      [-.755,cy+.863,s*4.173,.297,.031]],{mat:kit.armor2,rudder:[.09,.889],beacon:.031});
    // Two stepped pressure fairings shield the high wing carry-through.
    // A spine of exposed cooling vanes follows each auxiliary air duct.
    mantle(b,kit.armor, [[-1.96,0.19,0.3,0.1,0.12],[-0.9,0.18,0.5,0.28,0.33],
      [0.4,0.19,0.62,0.29,0.38],[1.49,0.16,0.53,0.26,0.23],[2.53,0.075,0.36,0.108,0.13]],1,cy,s);
    mantle(b,kit.shell,[[-1.38,0.28,0.44,0.09,0.19],[-0.55,0.39,0.61,0.18,0.24],
      [0.92,0.38,0.56,0.17,0.2],[1.76,0.24,0.43,0.125,0.16]],1,cy,s);
    louvres(b,kit,-0.14,cy+0.572,s*0.61,0.87,0.17,8);
    mantle(b,kit.armor2, [[-1.25,0.09,1.67,0.05,0.11],[-0.48,0.15,1.57,0.14,0.24],
      [0.39,0.17,1.54,0.11,0.22],[0.86,0.14,1.5,0.04,0.12]],1,cy,s);
    // three pusher nacelles through the wing: intake lip ahead of the leading edge, exhaust burning past the trailing edge
    // Reinforced carry-through box wrapping around the main spar.
    const brace = new Fuse([[1.658, cy + 0.087, 0.068, 0.082], [1.024, cy + 0.09, 0.274, 0.196], [-0.813, cy + 0.115, 0.256, 0.216], [-1.592, cy + 0.115, 0.109, 0.079]], s * 0.425, SEC_BOX);
    fuselage(b, kit.armor, brace);
    for (const x of [0.85, 0.37, -0.245, -0.737]) panelBreak(b, kit, brace, x, 0.022);
    for (const x of [0.604, -0.49]) louvres(b, kit, x, brace.top(x), s * 0.447, 0.334, 0.174);
    for (const z of [0.96, 1.76, 2.56]) {
      const [lex, wy, ch] = at(ws, z);
      const x0 = lex + 0.32, x1 = lex - ch - 0.42, r = 0.19 - z * 0.012;
      const N = nacelle(b, kit, x0, x1, wy - 0.02, s * z, r);
      const top = wy + at(ws, z)[3];
      const duct = new Fuse([[lex + 0.139, wy + r * 0.74, 0.08, 0.09], [lex - ch * 0.26, top, 0.138, 0.166], [lex - ch * 0.607, top, 0.104, 0.145], [x1 + 0.206, wy, 0.105, 0.087]], s * z, SEC_BOX);
      fuselage(b, kit.armor, duct);
      panelBreak(b, kit, duct, lex - ch * 0.34, 0.022);
      louvres(b, kit, lex - ch * 0.445, duct.top(lex - ch * 0.445), s * z, ch * 0.148, 0.166);
      overSkin(b, kit.joint, N, x1 + 0.235, x1, 0.007);
      bx(b, kit.mech, 0.3, 0.05, 0.03, (x0 + x1) / 2 - 0.1, wy - 0.02 - r * 0.85, s * z); // cooling scoop
      soot(b, kit, N, x1 + 0.3, x1, s * z, r * 0.3);
      lift.push({ kind: 'jet', p: [x1 - 0.138, wy - 0.02, s * z], r: r * 0.74, len: 0.192 });
    }
    // outboard twin jet pod on a pylon
    {
      const z = 3.28, [lex, wy] = at(ws, z), ny = wy - 0.2, nx = lex - 0.12;
      skinPylon(c, nx, wy - 0.02, ny + 0.05, s * z, 0.5, 0.04);
      b.box(kit.joint, 0.34, 0.092, 0.234, nx, ny + 0.047, s * z, 0.024);
      wingSkin(b, kit.armor, mirrorSt(ws, s), 3.041, 3.482, 0.286, 0.682, { th: 0.024 });
      for (const d of [-0.1, 0.1]) {
        nacelle(b, kit, nx + 0.42, nx - 0.4, ny, s * z + d, 0.085);
        lift.push({ kind: 'jet', p: [nx - 0.42, ny, s * z + d], r: 0.06, len: 0.1 });
      }
    }
    // waist gun blister fairing on top of the wing, wing-root bay doors
    {
      const [, wy, , t] = at(ws, 3.2);
      const W = new Fuse([[-0.5, wy + t * 0.5, 0.02, 0.12], [-0.6, wy + t * 0.5 + 0.06, 0.08, 0.2], [-1.0, wy + t * 0.5 + 0.06, 0.08, 0.2], [-1.12, wy + t * 0.5, 0.02, 0.12]], s * 3.2, SEC_BOX);
      fuselage(b, kit.shell, W);
    }
    { const [, wy, , t] = at(ws, 1.6); bayDoors(c, 0.32, -0.32, wy - t * 0.45, 0.14, s * 1.6); }
    // H-tail: tailplane with tall endplate fins
    aeroWing(b, kit, mirrorSt([[-1.9, cy + 0.26, 0.15, 0.78, 0.07], [-2.18, cy + 0.26, 1.78, 0.42, 0.04]], s), { tip: 1.5, flaps: [[0.3, 1.6]] });
    aeroFin(b, kit, [[-1.98, cy + 0.2, s * 1.74, 0.62, 0.05], [-2.38, cy + 1.02, s * 1.78, 0.32, 0.03]], { rudder: [0.08, 0.92], band: [0.55, 0.75], beacon: 0.04 });
    aeroFin(b, kit, [[-2.0, cy + 0.26, s * 1.74, 0.55, 0.045], [-2.2, cy - 0.12, s * 1.74, 0.3, 0.03]], {});
  }
  // Follow actual fitted stations. The deep carry-through webs connect the
  // underslung launchers to their dorsal ammunition & conditioning packs.
  for (const m of c.mounts) {
    if (m.mod.kind !== 'weapon') continue;
    const { x, z } = m;
    if (Math.abs(z) > 2) {
      const [, wy, , t] = at(ws, z);
      block(b, kit.armor2, x, wy - 0.05, z, 0.92, 0.54, t * 0.5 + 0.14, { top: [0.71, 0.8], shift: [0.07, 0] });
      continue;
    }
    const wing = Math.abs(z) > 0.6;
    const top = wing ? over(ws, z) : F.top(x);
    const root = m.mod.resupply ? (wing ? at(ws, z)[1] - 0.13 : F.bot(x) + 0.02) : F.bot(x) - 0.1;
    if (wing || !m.mod.resupply) {
      block(b, kit.mech, x, root, z, 0.58, 0.2, top - root, { top: [1.4, 1.35], shift: [-0.045, 0] });
      block(b, kit.armor2, x, root + 0.035, z, 0.49, 0.25, (top - root) * 0.72, { top: [1.52, 1.21] });
    }
    const len = wing ? 1.4 : 0.78;
    block(b, kit.armor, x, top - 0.15, z, len, 0.42, 0.24, { top: [0.69, 0.76], shift: [-0.055, 0], ch: 0.1 });
    block(b, kit.shell, x + len * 0.092, top + 0.083, z, len * 0.34, 0.28, 0.038);
    bx(b, kit.mech, len * 0.25, 0.03, 0.24, x - len * 0.24, top + 0.093, z);
    for (let j = 0; j < 4; j++) bx(b, kit.steel, len * 0.026, 0.02, 0.22, x - len * (0.15 + 0.056 * j), top + 0.11, z);
  }
  // long belly bay (doors open), glazed chin and tail blisters, landing lamps, nose-gear doors
  bayDoors(c, 1.86, -1.76, F.bot(0) + 0.02, 0.2);
  blister(c, 2.55, F.bot(2.55) + 0.05, 0, 0.14, -1);
  blister(c, -2.73, F.bot(-2.73) + 0.04, 0, 0.1, -1);
  gearDoors(b, kit, 2.15, F.bot(2.15) + 0.004, 0, 0.36, 0.2);
  for (const s of [-1, 1]) bx(b, kit.lamp, 0.03, 0.03, 0.06, 2.42, cy - 0.18, s * 0.3);
  return out(cy + 1.1, lift, (m) => {
    if (m.mod.resupply) {
      if (Math.abs(m.z) > 0.6) { const [, wy, , t] = at(ws, m.z); return hang(c, m, wy - t * 0.45, 0.55); }
      return hang(c, m, F.bot(m.x) + 0.03, 0.55);
    }
    if (Math.abs(m.z) > 2) {
      // waist guns ride the blister fairing on top of the wing
      const [, wy, , t] = at(ws, m.z), y = wy + t * 0.5 + 0.1;
      collar(b, kit, m.x, y, m.z, m.r, y - 0.08, 14);
      return { y, socket: true };
    }
    return hang(c, m, F.bot(m.x) - 0.08, 0.45);
  });
}

// =====================================================================================================================
function dreadnought(c: ChassisCtx): AirOut {
  const { b, kit } = c;
  const cy = c.stance.y0 + .55;
  const lift: Lift[] = [];
  const fine = geoDetail() >= 1;
  const keel = cy - .45, deck = cy + .34;
  // The centre box ends beneath the bow bearing. Nothing spans the
  // opening ahead of it, even with the main gun turned broadside.
  stationHull(b,kit.armor2,[
    [-3.92,.33,cy-.16,cy,cy+.17,.81],[-3.48,.98,cy-.35,cy,cy+.28,.85],
    [-2.32,1.22,keel,cy,deck,.9],[1.22,1.17,keel,cy,deck,.88],
    [1.88,.83,keel,cy,cy+.199,.91],[2.83,.662,keel,cy,cy+.198,.91],
    [3.04,.48,cy-.29,cy,cy+.086,.95],
  ]);
  block(b,kit.mech,2.372,cy+.038,0,1.254,1.245,.257,{ ch:.26, top:[.83,.88] });
  b.cylb(kit.metal,.545,.11,.018,[2.4,cy+.274,0],'y',32);
  for (const s of [-1,1] as const) {
    const P = (x:number,y:number,z:number): V3 => [x,cy+y,s*z];
    // x, inner edge, outer chine, roof, belly. Long planar facets keep
    // the tips sharp, with a vertical inboard blast wall along the trench.
    type Section = [number,number,number,number,number];
    const profile: Section[] = [
      [-4.13,1.92,2.02,.082,-.075],[-3.57,1.31,2.168,.181,-.149],
      [-2.91,.62,2.131,.271,-.251],[-1.53,.52,1.927,.33,-.313],
      [-.87,.643,1.456,.361,-.387],[-.27,.72,1.615,.405,-.39],
      [.77,.759,1.55,.399,-.386],[1.12,.718,1.442,.361,-.359],
      [1.796,.659,1.282,.31,-.329],[2.89,.586,.994,.244,-.259],
      [3.796,.443,.732,.128,-.169],[4.442,.354,.396,.014,-.033],
    ];
    const section = ([x,i,o,t,d]:Section, e=0):V3[] => {
      const w = o-i, h = t-d;
      return [P(x,d,i+w*.09),P(x,d,o-w*.27),P(x,d+h*.43,o+e),
        P(x,d+h*.724,o+e),P(x,t+e,o-w*.236),P(x,t+e,i+w*.105),
        P(x,t-h*.12,i-e),P(x,d+h*.19,i-e)];
    };
    b.loft(kit.armor2, profile.map(a => section(a)));
    for (let i=1; i<profile.length; i++) {
      const a = profile[i-1], u = profile[i];
      const interp = (t:number) => a.map((v,j) => v+(u[j]-v)*t) as Section;
      // Narrow gaps expose the compression frame between plate sections.
      b.loft(kit.armor,[section(interp(.012),.016),section(interp(.986),.016)]);
      if (fine && i>=4 && i<=9) {
        const [x,inner,outer,top] = interp(.15);
        for (const f of [.194,.657]) b.cyl(kit.joint,.014,.013,.011,[x,cy+top+.015,s*(inner+(outer-inner)*f)],'y',6);
      }
    }
    // Recessed deck raceways leading from the magazines to the bearing.
    b.strut(kit.mech,P(1.183,.295,.723),P(2.902,.181,.547),.078,.047,8);
    b.strut(kit.joint,P(1.193,.327,.667),P(2.915,.205,.515),.034,.023,10);
    b.box(kit.lamp,.066,.023,.042,...P(.742,.083,1.553),.005);
    block(b,kit.armor2,.086,cy+.371,s*1.145,.81,.349,.084,{ch:.067,bev:.016});
    louvres(b,kit,.095,cy+.453,s*1.145,.613,.245,8);
    if (fine) {
      handrail(b,kit,[P(-1.343,.516,.797),P(-.947,.528,.814),P(-.441,.552,.882),P(.177,.552,.895)],.009,.187);
      for (const x of [-.64,.64]) block(b,kit.panel,x,deck-.034,s*.48,.87,.765,.069,{ch:.11,bev:.011});
    }
    for (const x of [-.64,.64]) {
      const z = s*.48;
      if (c.mounts.some(m => m.mod.resupply && Math.hypot(x-m.x,z-m.z)<.2)) {
        bayDoors(c,x+.548,x-.548,keel+.003,.347,z);
      } else gearDoors(b,kit,x,keel,z,1.106,.738,kit.armor2);
    }

    // Cantilevered armoured deflectors shield the lift discs. Two
    // separate kingposts leave a through-gap alongside the bomb bays.
    for (const x of [-.393,.842]) {
      b.strut(kit.joint,P(x-.122,.094,1.281),P(x,.088,2.082),.184,.121,12);
      b.strut(kit.steel,P(x+.185,-.119,1.317),P(x,.061,2.088),.079,.069,10);
      knuckle(c,x,cy+.072,s*2.109,.174);
    }
    mantle(b,kit.armor2,[[-1.006,.184,2.12,.087,.109],[-.612,.122,2.155,.208,.172],
      [.814,.078,2.115,.211,.211],[1.662,-.033,1.984,.131,.157],[2.513,-.166,1.724,.042,.066]],1,cy,s);
    mantle(b,kit.shell,[[-.93,.289,2.109,.049,.089],[-.434,.303,2.135,.115,.164],
      [.23,.274,2.128,.113,.155],[.794,.213,2.112,.073,.098]],1,cy,s);
    intercooler(b,kit,-.138,cy+.364,s*2.121,.697,.185,.132);
    mantle(b,kit.armor,[[.745,.121,2.284,.043,.073],[1.203,.095,2.214,.114,.157],
      [1.768,-.017,2.011,.084,.147],[2.254,-.106,1.842,.032,.068]],1,cy,s);
    // Large rudders rise outside the axial ducts, clear of the exhaust.
    aeroFin(b,kit,[[-2.073,cy+.127,s*2.082,1.761,.148],[-2.967,cy+.772,s*2.464,1.116,.106],
      [-3.852,cy+1.054,s*2.686,.518,.066]],{mat:kit.armor,rudder:[.14,.86],beacon:.04});
    mantle(b,kit.armor2,[[-4.316,.101,2.032,.056,.054],[-3.12,.272,2.171,.189,.146],
      [-2.203,.173,2.198,.169,.136],[-1.923,.042,2.053,.048,.084]],1,cy,s);
    // Staggered pairs of axial fans. The skin stops at the duct plane;
    // the animated impeller and aft nozzle share its exact centreline.
    for (const outer of [false,true]) {
      const x = outer ? -1.266 : -1.713, tail = outer ? -3.198 : -3.58;
      const y = cy + (outer ? .483 : .559), z = s*(outer ? 1.894 : .987);
      const r = outer ? .442 : .394;
      const engine = new Fuse([[x-.06,y,r*.957,r*.955],[x-.298,y,r,r],[tail+.515,y,r*.967,r*.978],
        [tail+.227,y,r*.855,r*.852],[tail,y,r*.748,r*.746]],z,SEC_ROUND);
      fuselage(b,kit.armor,engine);
      overSkin(b,kit.metal,engine,tail+.369,tail,.012);
      panelBreak(b,kit,engine,x-.406,.037,kit.joint);
      panelBreak(b,kit,engine,tail+.61,.031,kit.armor2);
      spinePanel(b,kit.armor2,engine,x-.404,tail+.63,.007,.018);
      if (fine) louvres(b,kit,(x+tail)/2+.135,engine.top((x+tail)/2)+.021,z,.382,.184,6);
      b.cyl(kit.mech,r*.825,r*.815,.028,[x-.036,y,z],'-x',24);
      lift.push({kind:'duct',p:[x,y,z],r:r*.749,blades:16,dir:s,tilt:Math.PI/2});
      // Recess the flame holder inside the convergent shroud. Its edge
      // masks the core at grazing angles, leaving the exhaust visible aft.
      b.lathe(kit.metal,[[r*.794,0],[r*.863,.085],[r*.723,.278],[r*.655,.278],[r*.74,.092]],
        [tail+.013,y,z],'-x',20);
      lift.push({kind:'jet',p:[tail-.137,y,z],r:r*.724,len:.189});
    }
    block(b,kit.armor2,-2.24,cy+.174,s*1.44,1.021,.554,.547,{ch:.137,top:[.67,.57]});
    // Independent ventral lift discs leave both bomb wells clear.
    for (const x of load(c)>.85 ? [-2.47,-1.49,-.23,.996,1.883] : [-2.47,-.67,.624,1.883]) {
      const z = x>1.3 ? .954 : x< -1 ? 1.265 : 1.124;
      const y = x>1.3 ? -.313 : x< -1 ? -.259 : -.364;
      const r = x>1.3 ? .177 : .261;
      b.cylb(kit.metal,r*1.118,.214,.02,P(x,y-.046,z),'y',18);
      lift.push({kind:'grav', p:P(x,y-.087,z),r,len:.21,dir:s});
    }
  }
  // Stepped bridge with raked glazing with pressure frames and a sensor mast.
  block(b,kit.armor,-1.961,cy+.269,0,1.969,1.359,.451,{ch:.231,shift:[-.057,0],top:[.919,.857]});
  block(b,kit.mech,-2.014,cy+.706,0,1.75,1.137,.168,{ch:.218,top:[.913,.918]});
  block(b,kit.armor,-2.02,cy+.867,0,1.718,1.122,.175,{ch:.204,top:[.779,.733]});
  block(b,kit.mech,-2.272,cy+1.03,0,.564,.486,.104,{ch:.092,bev:.017});
  for (const s of [-1,1] as const) {
    for (const z of [.082,.245]) {
      b.box(kit.glass,.021,.119,.137,-1.167,cy+.788,s*z,.006,[0,0,.46]);
      if (fine) b.box(kit.joint,.027,.174,.011,-1.167,cy+.788,s*(z+.078),.003,[0,0,.46]);
    }
    b.strut(kit.joint,[-2.196,cy+1.1,s*.163],[-2.227,cy+1.49,s*.163],.023,.007,8);
    if (fine) for (const x of [-2.594,-2.363,-2.132,-1.901,-1.67,-1.439]) {
      b.strut(kit.joint,[x,cy+.719,s*.568],[x-.012,cy+.875,s*.524],.016,.016,5);
    }
  }
  b.cylb(kit.joint,.142,.086,.015,[-1.731,cy+1.029,0],'y',16);
  block(b,kit.armor2,-3.196,cy+.226,0,.661,.751,.098,{ch:.058});
  louvres(b,kit,-3.196,cy+.324,0,.58,.682,7);
  return out(cy+1.49,lift,(m:MountSpec):Seat => {
    if (m.mod.resupply) {
      const bottom = Math.abs(m.z)>1 ? cy-.245 : keel;
      return hang(c,m,bottom+.02,.55);
    }
    // Superfire amidships batteries over the bow rather than aiming
    // their tubes through the main receiver when the ship fires ahead.
    const battery = m.mod.kind==='weapon' && Math.abs(m.z)<1 && m.x<1.3;
    const y = cy + (Math.abs(m.z)>1 ? .97 : m.x>1.3 ? .413 : battery ? (m.x>0 ? .817 : 1.079) : .47);
    if (battery) {
      block(b,kit.armor,m.x,deck-.01,m.z,1.016,.916,y-deck-.046,
        {ch:.176,bev:.038,top:[.738,.816]});
      b.cylb(kit.joint,Math.min(.354,m.r),.075,.009,[m.x,y-.077,m.z],'y',20);
    }
    collar(b,kit,m.x,y,m.z,m.r,cy+(Math.abs(m.z)>1 ? .692 : .287),20);
    return {y,socket:true};
  });
}

registerChassis('strategic', strategic);
registerChassis('superfortress', superfortress);
registerChassis('dreadnought', dreadnought);
