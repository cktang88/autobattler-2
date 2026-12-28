import { receiver, knuckle, fanGuard } from './flight-kit.ts';
import { intercooler } from './field-kit.ts';
import { mantle } from './capital.ts';
// Aircraft: every flying chassis gets its own airframe built from the aero kit (chassis/aero-kit.ts) and places its
// own lift units (AirOut.lift, rendered by mobility/air.ts) according to its mobility and how heavily it is loaded
// (chassis + module weight vs. the mobility's capacity for this size): more / bigger fans, rotors, nozzles or grav
// pods for heavier frames.
//
//   drone        quad-fan strike drone with stepped canards, twin fins and a protected optical bench
//   gunship      Ka-50-style coaxial attack heli: faceted armoured tandem cockpit, shoulder turboshafts, tail boom
//                with twin endplate fins, anhedral stub wings with tip pods
//   heavyheli    tandem-rotor hauler (Chinook-like): boxy cabin, framed nose glazing, side sponsons, tall aft pylon
//                with twin turboshafts (grav: reactor hump, H-tail and outrigger pods)
//   bomberhull   chined lifting-body bomber with a hooded cockpit, four tilting ducted fans (grav: four to six pods)
//   carrier      wide manta flying fortress: keel hull, swept wing-hulls with tip nacelles, offset bridge, grav pods
//   interceptor  slender single-engine fighter: forward-swept wings, canards, twin canted fins, side intakes
//   strikejet    twin-boom fighter-bomber: bubble-canopy central pod, engines in the booms, split butterfly tail
//   deltawing    ogival tailless delta with one tall fin, shoulder intakes and twin buried engines
//   stratobomber sawtooth flying wing with a cockpit hump, dorsal engine humps and exhaust troughs, tail stinger
//   (the giant / titan bombers - strategic, superfortress, dreadnought airship - live in bombers.ts)
//
// Frame: belly reference y0 = stance.y0 (the render lifts the unit to cruise altitude). Weapons are fixed pods hung
// from pylons under wings / fuselage at the exact mount points (seat() builds the pylon, socket = true); carrier deck
// guns sit on collars.

import type { Bld, MatLike, V3 } from '../geo.ts';
import type { Kit } from '../materials.ts';
import { registerChassis, type ChassisCtx, type MountSpec, type Seat } from './registry.ts';
import { collar } from './shapes.ts';
import { type AirOut, type Lift } from '../mobility/air.ts';
import {
  Fuse, louvres, roundIntake, SEC_BOX, SEC_JET, aeroFin, bx, aeroWing, bladeAntenna, canopy, foil, fuselage, gearDoors, intake, mirrorSt, nacelle,
  overSkin, panelBreak, pitot, pylon, ribbon, sensorBall, sides, skinPanel, soot, spinePanel, stAt, wingSkin, type Station,
} from './aero-kit.ts';

export type { Station } from './aero-kit.ts';

/** wing / tailplane panel through spanwise stations (plain loft, no surface breaks) */
export function wing(b: Bld, mat: MatLike, st: Station[]): void {
  b.loft(mat, st.map(([x, y, z, c, t]) => foil([x, y, z], c, t, 'y')));
}
/** fin through stations ordered root -> tip; each station [le x, y, z, chord, thickness] with thickness along z */
export function fin(b: Bld, mat: MatLike, st: Station[]): void {
  b.loft(mat, st.map(([x, y, z, c, t]) => foil([x, y, z], c, t, 'z')));
}
/** interpolate a station table at span coordinate z (abs) -> [lex, y, chord, thick] */
export function at(st: Station[], z: number): [number, number, number, number] {
  const [x, y, , c, t] = stAt(st, z);
  return [x, y, c, t];
}
export const mirror = mirrorSt;
/** underside of a wing at span z (pylon root height) */
export const under = (st: Station[], z: number) => { const [, y, , t] = at(st, z); return y - t * 0.6; };
/** top skin of a wing at span z (40% chord: the thickest point) */
export const over = (st: Station[], z: number) => { const [, y, , t] = at(st, z); return y + t; };

/** fixed weapon pod hung below yUnder on a swept pylon at the mount point */
export function hang(c: ChassisCtx, m: MountSpec, yUnder: number, drop = 0.8): Seat {
  const { b, kit } = c;
  const d = m.r * drop;
  const y = yUnder - d;
  pylon(b, kit, m.x - m.r * 0.05, yUnder, y + d * 0.55 + 0.012, m.z, Math.max(0.09, m.r * 1.4), Math.max(0.018, m.r * 0.2));
  return { y, socket: true };
}
/** nav lights (team accent left, glow right) at a wingtip pair */
export function navLights(b: Bld, kit: Kit, x: number, y: number, z: number, s: number): void {
  bx(b, kit.accent, s * 1.6, s, s, x, y, -z);
  bx(b, kit.glow, s * 1.6, s, s, x, y, z);
}
/** load ratio: (chassis + modules weight) / mobility capacity at this size */
export function load(c: ChassisCtx): number {
  const w = c.ch.weight + c.mounts.reduce((a, m) => a + (m.mod.weight ?? 0), 0);
  const cap = c.mob.capacity?.[c.S - 1] ?? 0;
  return cap > 0 ? w / cap : 0.6;
}
export const out = (top: number, lift: Lift[], seat: (m: MountSpec) => Seat): AirOut => ({ deckAt: () => -1, top, custom: true, seat, lift });

// =====================================================================================================================
function drone(c: ChassisCtx): AirOut {
  const { b, kit } = c;
  const cy = c.stance.y0 + 0.125;
  // Uncrewed strike aircraft. The forward pair sits low on the canards,
  // leaving a clear sightline for the rangefinder and the ventral gun.
  const F = new Fuse([
    [0.388, cy - 0.021, 0.023, 0.056], [0.313, cy - 0.012, 0.05, 0.083],
    [0.207, cy, 0.084, 0.113], [0.092, cy + 0.008, 0.097, 0.125],
    [-0.098, cy + 0.012, 0.095, 0.118], [-0.236, cy + 0.024, 0.069, 0.099],
    [-0.342, cy + 0.045, 0.031, 0.081],
  ]);
  fuselage(b, kit.armor, F);
  skinPanel(b, kit.shell, F, 0.328, -0.277, 4, 7, 0.002, 0.005);
  overSkin(b, kit.joint, F, 0.389, 0.35);
  for (const x of [0.204, -0.15]) panelBreak(b, kit, F, x, 0.005);
  // Recessed optical bench in a broad brow, thermal imager beside the laser.
  for (const z of [-0.02, 0.023]) {
    const r = z < 0 ? 0.019 : 0.012;
    b.cyl(kit.steel, r, r, 0.009, [0.388, cy - 0.021, z], 'x', 16);
    b.cyl(kit.glass, r * 0.8, r * 0.72, 0.005, [0.395, cy - 0.021, z], 'x', 16);
  }
  louvres(b, kit, -0.04, F.top(-0.04) + 0.009, 0, 0.134, 0.076, 6);
  bladeAntenna(b, kit, -0.189, F.top(-0.189), 0, 0.047);
  const lift: Lift[] = [];
  sides(s => {
    // Narrow staggered fork protects the forward rotors on a belly landing.
    mantle(b,kit.armor,[[.098,-.003,.096,.016,.017],[.201,.006,.14,.037,.032],
      [.328,.019,.153,.034,.026],[.451,-.017,.181,.009,.011]],1,cy,s);
    knuckle(c,.209,cy-.005,.151*s,.022);
    // Deep airfoil shoulders transfer thrust to the centre keel. The aft
    // fans sit farther apart so the forward pair never masks their inlets.
    const canard: Station[] = [[0.312,cy,0.046,0.234,0.035],[0.27,cy,0.131,0.152,0.027],[0.25,cy-0.01,0.163,0.077,0.018]];
    const spar: Station[] = [[0.124,cy+0.036,0.082,0.367,0.046],[-0.047,cy+0.054,0.189,0.224,0.037],[-0.128,cy+0.056,0.233,0.115,0.023]];
    wing(b,kit.armor2,mirrorSt(canard,s));
    wing(b,kit.armor,mirrorSt(spar,s));
    mantle(b,kit.shell,[[-0.31,0.064,0.102,0.018,0.022],[-0.179,0.077,0.128,0.047,0.047],
      [0.013,0.073,0.126,0.045,0.052],[0.109,0.042,0.106,0.018,0.028]],1,cy,s);
    intake(b,kit,0.084,cy+0.074,s*0.131,0.056,0.039,0.065,{mat:kit.armor2});
    fin(b,kit.armor2,[[-0.134,cy+0.086,s*0.109,0.167,0.012],[-.243,cy+.169,s*.195,.104,.012],[-.397,cy+.233,s*.246,.044,.006]]);
    b.cyl(kit.trim,0.024,0.021,0.034,[-0.328,cy+0.046,s*0.041],'-x',12);
    for (const [x,h,z,r,dir] of [[0.214,-0.009,0.257,0.093,s],[-0.19,0.056,0.342,0.108,-s]]) {
      const axis = s > 0 ? 'z' : '-z';
      b.cyl(kit.mech,0.029,0.021,0.069,[x,cy+h,s*(z-r*1.67)],axis,10);
      b.cyl(kit.steel,0.023,0.023,0.015,[x,cy+h,s*(z-r*1.43)],axis,10);
      fanGuard(c,x,cy+h,s*z,r,.11,.065);
      lift.push({kind:'duct',p:[x,cy+h,s*z],r,blades:7,dir:dir as 1|-1,tilt:0.11,roll:s*0.065});
    }
  });
  return out(cy + 0.2, lift, m => hang(c, m, F.bot(m.x) + 0.02, 0.7));
}

// =====================================================================================================================
function gunship(c: ChassisCtx): AirOut {
  const { b, kit } = c;
  const Y = c.stance.y0, cy = Y + 0.24;
  // faceted armoured fuselage: pointed chin, tandem cockpit, slim tail boom (boxy heli section)
  const F = new Fuse([
    [1.36, cy - 0.08, 0.035, 0.04], [1.24, cy - 0.04, 0.12, 0.1], [0.972, cy - 0.025, 0.18, 0.138], [0.716, cy - 0.008, 0.217, 0.163], [0.45, cy + 0.02, 0.243, 0.19],
    [-0.1, cy + 0.03, 0.26, 0.21], [-0.45, cy + 0.05, 0.17, 0.14], [-0.8, cy + 0.08, 0.085, 0.07], [-1.32, cy + 0.1, 0.06, 0.05], [-1.46, cy + 0.1, 0.04, 0.035],
  ], 0, SEC_BOX);
  fuselage(b, kit.armor, F);
  overSkin(b, kit.armor2, F, 1.36, 1.2, 0.003);
  for (const x of [1.18, 0.32, -0.38, -0.82, -1.15]) panelBreak(b, kit, F, x, 0.012);
  // stepped tandem cockpits (gunner low in front, pilot raised behind), flat armoured glass with heavy frames
  canopy(b, kit, 1.225, 0.789, F.top(1.0) - 0.034, 0.123, 0.159, { bows: 1, frame: kit.armor2, rake: 0.4 });
  canopy(b, kit, 0.864, 0.369, F.top(0.6) - 0.013, 0.137, 0.159, { bows: 1, frame: kit.armor2, rake: 0.4 });
  // chin sensor turret, nose pitot, cheek armour / ammo bays
  sensorBall(b, kit, 1.18, F.bot(1.18) + 0.03, 0, 0.08);
  pitot(b, kit, 1.3, cy - 0.02, 0.06, 0.14, 0.006);
  sides((s) => skinPanel(b, kit.armor2, F, 0.3, -0.25, s > 0 ? 2 : 8, s > 0 ? 3 : 9, 0.004, 0.008));
  // shoulder turboshafts: shell cowls, black intakes with dust filters, hot exhausts angled out, soot on the boom
  const lift: Lift[] = [];
  sides((s) => {
    const z = s * 0.19, ny = F.top(0) + 0.06;
    const N = new Fuse([[0.26, ny, 0.071, 0.072], [0.165, ny - 0.018, 0.112, 0.108],
      [-0.105, ny - 0.031, 0.122, 0.108], [-0.339, ny - 0.012, 0.097, 0.082], [-0.46, ny + 0.01, 0.065, 0.06]], z, SEC_BOX);
    fuselage(b, kit.shell, N);
    panelBreak(b, kit, N, 0.0, 0.01);
    intake(b, kit, 0.335, ny, z, 0.156, 0.144, 0.16, { side: -s });
    louvres(b, kit, -0.136, ny + 0.089, z, 0.16, 0.085);
    overSkin(b, kit.joint, N, -0.32, -0.46, 0.006);
    const cheek = new Fuse([[1.18, cy - 0.055, 0.034, 0.04], [0.88, cy - 0.01, 0.097, 0.069], [0.44, cy - 0.012, 0.104, 0.084], [0.23, cy - 0.03, 0.056, 0.055]], s * 0.162, SEC_JET);
    fuselage(b, kit.shell, cheek);
    panelBreak(b, kit, cheek, 0.73);
    skinPanel(b, kit.armor2, cheek, 0.69, 0.45, 4, 7);
    bx(b, kit.glass, 0.02, 0.045, 0.06, 1.184, cy - 0.05, s * 0.162);
    b.strut(kit.joint, [-0.36, cy + 0.1, s * 0.13], [-0.9, cy + 0.08, s * 0.065], 0.048, 0.019, 6);
    b.cyl(kit.mech, 0.055, 0.05, 0.08, [-0.44, ny + 0.01, z], '-x', 8);
    b.cyl(kit.hot, 0.04, 0.04, 0.01, [-0.52, ny + 0.01, z], '-x', 8);
    soot(b, kit, F, -0.55, -1.1, s * 0.035, 0.03);
  });
  // anhedral stub wings with tip countermeasure pods
  const sw: Station[] = [[0.413, cy - 0.028, 0.155, 0.657, 0.066], [0.305, cy - 0.077, 0.529, 0.421, 0.044], [0.212, cy - 0.112, 0.8, 0.261, 0.026]];
  sides((s) => {
    aeroWing(b, kit, mirrorSt(sw, s), { mat: kit.armor, flaps: [[0.4, 0.7]], stripe: [0.58, 0.64] });
    receiver(c,.19,cy-.111,s*.803,.961);
    knuckle(c,.12,cy-.099,s*.724,.068);
    aeroWing(b,kit,mirrorSt([[.312,cy-.094,.799,.416,.05],[.225,cy+.027,.94,.233,.031],
      [.024,cy+.117,1.037,.096,.016]],s),{mat:kit.armor2});
    mantle(b,kit.armor,[[.279,-.051,.194,.055,.047],[.64,.019,.234,.085,.065],
      [.853,.016,.23,.067,.054],[1.221,-.083,.193,.021,.024]],1,cy,s);
    intercooler(b,kit,.581,cy+.079,s*.244,.248,.086,.058);
  });
  // tail: tailplane with endplate fins, ventral fin with tail bumper
  sides((s) => {
    aeroWing(b, kit, [[-1.12, cy + 0.08, 0, 0.26, 0.035], [-1.29,cy+.126,s*.394,.24,.038]], { mat: kit.armor, flaps: [[0.06, 0.36]] });
    aeroFin(b, kit, [[-1.18,cy-.035,s*.346,.261,.03],[-1.274,cy+.122,s*.391,.257,.033],[-1.558,cy+.361,s*.576,.12,.015]], { mat: kit.armor2, rudder: [0.1, 0.9], band: [0.6, 0.78] });
  });
  aeroFin(b, kit, [[-1.3, cy + 0.06, 0, 0.16, 0.02], [-1.38, cy - 0.12, 0, 0.1, 0.015]], { mat: kit.armor2 });
  bladeAntenna(b, kit, -0.6, F.top(-0.6) - 0.005, 0, 0.07);
  bladeAntenna(b, kit, 0.2, F.bot(0.2) + 0.005, 0, 0.06, true);
  // rotor mast fairing (dark) + coax rotor
  const my = F.top(0.05) + 0.06;
  b.lathe(kit.mech, [[0, -0.08], [0.11, -0.08], [0.09, 0.04], [0.05, 0.1], [0, 0.11]], [0.05, my, 0], 'y', 8);
  const R = 1.335;
  b.cyl(kit.joint, 0.043, 0.036, 0.16, [0.05, my + 0.064, 0], 'y', 10);
  lift.push({ kind: 'coax', p: [0.05, cy + 0.57, 0], r: R, blades: load(c) > 0.7 ? 4 : 3 });
  return out(cy + 0.5, lift, (m) => hang(c, m, under(sw, m.z) + 0.01));
}

// =====================================================================================================================
function heavyheli(c: ChassisCtx): AirOut {
  const { b, kit } = c;
  const Y = c.stance.y0, cy = Y + 0.32;
  const grav = c.mob.id === 'gravlift';
  const F = new Fuse([
    [1.996, cy - 0.123, 0.068, 0.131], [1.914, cy - 0.105, 0.158, 0.261], [1.744, cy - 0.057, 0.235, 0.338], [1.484, cy - 0.029, 0.309, 0.369], [1.0, cy, 0.364, 0.39],
    [-1.15, cy + 0.02, 0.37, 0.39], [-1.6, cy + 0.07, 0.3, 0.33], [-1.9, cy + 0.13, 0.17, 0.24],
  ], 0, SEC_BOX);
  fuselage(b, kit.armor, F);
  for (const x of [1.45, 0.75, 0.05, -0.65, -1.3]) panelBreak(b, kit, F, x, 0.016);
  // framed nose glazing (chin windows below), shell nose cap
  overSkin(b, kit.shell, F, 1.98, 1.86, 0.004);
  canopy(b, kit, 1.932, 1.419, F.top(1.7) - 0.093, 0.286, 0.236, { bows: 2, frame: kit.armor2, rake: 0.45 });
  sides((s) => bx(b, kit.glass, 0.16, 0.08, 0.02, 1.78, cy - 0.12, s * 0.27, [0, -s * 0.5, 0]));
  // roof walkway between the rotor pylons
  // two-tone: grey roof (shoulders + spine) over the team-coloured cabin sides
  skinPanel(b, kit.shell, F, 1.44, -1.88, 4, 7, 0.004, 0.01);
  ribbon(b, kit.mech, [[0.9, F.top(0.9) + 0.016, 0], [-0.9, F.top(-0.9) + 0.016, 0]], 0.07, 0.07, 0.004);
  sides((s) => {
    // side sponsons (fuel / gear), stub pylons to the weapons, square windows, door outline
    const P = new Fuse([[1.285, cy - 0.179, 0.048, 0.037], [1.014, cy - 0.203, 0.111, 0.089],
      [0.354, cy - 0.191, 0.146, 0.119], [-0.728, cy - 0.164, 0.144, 0.117],
      [-1.169, cy - 0.112, 0.131, 0.104], [-1.526, cy - 0.018, 0.038, 0.043]], s * 0.4, SEC_BOX);
    fuselage(b, kit.armor2, P);
    panelBreak(b, kit, P, -0.15, 0.012);
    for (const x of [0.6, 0.15, -0.3]) bx(b, kit.glass, 0.09, 0.08, 0.012, x, cy + 0.12, s * (F.w(x) + 0.003));
    bx(b, kit.mech, 0.3, 0.38, 0.008, 1.1, cy - 0.02, s * (F.w(1.1) + 0.003));
    const dz = s * (F.w(1.1) + 0.015);
    b.box(kit.shell, 0.27, 0.35, 0.036, 1.1, cy - 0.02, dz, 0.012);
    bx(b, kit.glass, 0.185, 0.103, 0.016, 1.1, cy + 0.075, dz + s * 0.02);
    bx(b, kit.joint, 0.086, 0.02, 0.024, 1.16, cy - 0.044, dz + s * 0.022);
    for (const h of [-0.215, 0.185]) bx(b, kit.joint, 0.68, 0.028, 0.048, 0.91, cy + h, dz);
    b.strut(kit.joint, [0.9, F.top(0.9), s * 0.122], [-0.94, F.top(-0.94), s * 0.122], 0.032, 0.032, 8);
    for (const x of [0.7, 0.32, -0.06, -0.44, -0.82]) {
      bx(b, kit.armor2, 0.048, 0.062, 0.094, x, F.top(x) + 0.012, s * 0.122);
    }
    if (!grav) louvres(b, kit, 0.146, F.top(0.146) + 0.01, s * 0.2, 0.74, 0.105, 10);
    gearDoors(b, kit, -0.15, F.bot(-0.15) + 0.004, s * 0.4, 0.4, 0.14);
  });
  // Armoured radar nose and forward-facing electro-optical suite. The
  // chin projects past the windscreen and stays clear of the missile rails.
  const radome = new Fuse([[2.239,cy-0.182,0.048,0.095],[2.157,cy-0.167,0.108,0.174],
    [1.921,cy-0.121,0.145,0.269],[1.604,cy-0.126,0.17,0.328],[1.353,cy-0.176,0.115,0.311]]);
  fuselage(b,kit.armor2,radome);
  overSkin(b,kit.trim,radome,2.239,2.14);
  panelBreak(b,kit,radome,1.97);
  sensorBall(b,kit,1.936,cy-0.211,0,0.114);
  sides(s => {
    // Two sloped cheek fairings blend into the sponsons and protect the
    // cabin's forward bulkhead. Aft engine trunks straddle the ramp.
    mantle(b,kit.shell,[[0.96,-0.142,0.363,0.092,0.094],[1.378,-0.115,0.357,0.162,0.132],
      [1.671,-0.109,0.304,0.145,0.105],[1.992,-0.153,0.203,0.066,0.055]],1,cy,s);
    intake(b,kit,1.607,cy-0.063,s*0.362,0.148,0.113,0.373,{mat:kit.armor2});
    mantle(b,kit.armor,[[-1.929,0.166,0.282,0.107,0.117],[-1.373,0.17,0.392,0.244,0.177],
      [-0.827,0.137,0.409,0.219,0.186],[-0.527,0.093,0.409,0.194,0.159],
      [-0.373,0.051,0.362,0.089,0.093]],1,cy,s);
    b.cyl(kit.joint,0.11,0.084,0.119,[-1.931,cy+0.16,s*0.282],'-x',14);
    // Tandem armoured sponsons swing clear of the cargo ramp. A raised
    // tailplane bridges the engine mount and the hinge line on each side.
    aeroWing(b,kit,mirrorSt([[-.577,cy+.18,.369,1.153,.142],[-1.11,cy+.18,.689,.744,.115],
      [-1.391,cy+.21,.934,.357,.076]],s),{mat:kit.armor,flaps:[[.6,.85]]});
    mantle(b,kit.armor2,[[-2.097,.253,.981,.048,.048],[-1.716,.21,.923,.137,.132],
      [-1.202,.168,.834,.14,.138],[-.724,.079,.763,.042,.061]],1,cy,s);
    knuckle(c,-1.42,cy+.214,s*1.02,.099);
    intercooler(b,kit,-1.494,cy+.308,s*.892,.467,.174,.134);
    aeroFin(b,kit,[[-1.39,cy+.274,s*.948,.535,.071],[-1.826,cy+.589,s*1.087,.203,.029]],
      {mat:kit.shell,rudder:[.08,.8]});
    if (!grav) {
      mantle(b,kit.armor,[[.018,-.175,.744,.039,.061],[.47,-.129,.723,.124,.132],
        [.957,-.141,.648,.121,.123],[1.336,-.204,.457,.042,.046]],1,cy,s);
      b.strut(kit.joint,[.848,cy-.166,s*.42],[.697,cy-.149,s*.694],.079,.071,10);
      intake(b,kit,1.037,cy-.1,s*.649,.155,.114,.285,{mat:kit.shell});
    }
    // Swept outboard brace for the loaded rails.
    b.strut(kit.mech,[0.475,cy-0.101,s*0.425],[0.026,cy-0.169,s*0.716],0.041,0.031,8);
    wing(b,kit.armor2,mirrorSt([[0.49,cy-0.13,0.36,0.9,0.091],[0.057,cy-0.178,0.772,0.352,0.053]],s));
  });
  // rear loading ramp outline
  bx(b, kit.mech, 0.04, 0.3, 0.5, -1.93, cy + 0.08, 0, [0, 0, -0.5]);
  bx(b, kit.lamp, 0.025, 0.023, 0.08, 2.232, cy - 0.161, 0);
  bladeAntenna(b, kit, 0.4, F.bot(0.4) + 0.005, 0, 0.1, true);
  bladeAntenna(b, kit, -0.3, F.top(-0.3), 0.12, 0.1);
  const lift: Lift[] = [];
  if (!grav) {
    // forward rotor pylon and tall aft rotor tower (faceted, dark mast fairings), twin turboshafts on the tower
    const fp = new Fuse([[1.45, F.top(1.12) - 0.02, 0.04, 0.12], [1.3, F.top(1.12) + 0.08, 0.12, 0.16], [0.9, F.top(1.12) + 0.08, 0.12, 0.16], [0.75, F.top(1.12) - 0.02, 0.04, 0.12]], 0, SEC_BOX);
    fuselage(b, kit.armor, fp);
    b.lathe(kit.mech, [[0, 0], [0.12, 0], [0.08, 0.1], [0, 0.12]], [1.12, F.top(1.12) + 0.18, 0], 'y', 8);
    const ty = F.top(-1.45);
    const tp = new Fuse([[-0.641, ty - 0.014, 0.035, 0.106], [-0.964, ty + 0.063, 0.156, 0.193],
      [-1.361, ty + 0.249, 0.345, 0.232], [-1.631, ty + 0.276, 0.376, 0.212], [-1.8, ty + 0.233, 0.339, 0.184],
      [-1.978, ty + 0.084, 0.196, 0.121]], 0, SEC_BOX);
    fuselage(b, kit.armor, tp);
    panelBreak(b, kit, tp, -1.4, 0.014);
    b.lathe(kit.mech, [[0, 0], [0.13, 0], [0.09, 0.12], [0, 0.14]], [-1.6, tp.top(-1.6) - 0.02, 0], 'y', 8);
    for (const s of [-1, 1]) {
      const z = s * 0.32, ny = cy + 0.42;
      const N = new Fuse([[-0.58, ny, 0.07, 0.07], [-0.66, ny, 0.11, 0.11], [-1.25, ny, 0.11, 0.11], [-1.42, ny + 0.01, 0.075, 0.075]], z, SEC_BOX);
      fuselage(b, kit.shell, N);
      panelBreak(b, kit, N, -0.95, 0.014);
      roundIntake(b, kit, -0.54, ny, z, 0.101);
      overSkin(b, kit.joint, N, -1.23, -1.4);
      louvres(b, kit, -0.81, N.top(-0.81), z, 0.19, 0.122);
      b.cyl(kit.mech, 0.07, 0.062, 0.06, [-1.42, ny + 0.01, z], '-x', 8);
      b.cyl(kit.hot, 0.05, 0.05, 0.01, [-1.48, ny + 0.01, z], '-x', 8);
      b.strut(kit.joint, [-0.9, ny - 0.09, z * 0.9], [-0.9, F.top(-0.9), z * 0.6], 0.016, 0.016, 4);
    }
    const n = load(c) > 0.75 ? 4 : 3;
    lift.push({ kind: 'rotor', p: [1.12, cy + 0.72, 0], r: 1.575, blades: n, dir: 1 });
    lift.push({ kind: 'rotor', p: [-1.6, cy + 1.2, 0], r: 1.575, blades: n, dir: -1 });
  } else {
    // reactor hump amidships with louvred vents, H-tail on the upswept rear, outrigger grav pods
    const H = new Fuse([[0.45, cy + 0.33, 0.03, 0.2], [0.3, cy + 0.42, 0.12, 0.3], [-0.6, cy + 0.42, 0.12, 0.3], [-0.85, cy + 0.33, 0.03, 0.2]], 0, SEC_BOX);
    fuselage(b, kit.armor2, H);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) bx(b, kit.mech, 0.1, 0.012, 0.13, 0.15 - i * 0.18, H.top(0) + 0.004, s * 0.14);
      bx(b, kit.glow, 0.6, 0.012, 0.02, -0.15, H.top(0) + 0.006, s * 0.25);
      aeroWing(b, kit, mirrorSt([[-1.5, cy + 0.3, 0.0, 0.42, 0.04], [-1.6, cy + 0.32, 0.6, 0.3, 0.03]], s), { mat: kit.armor, flaps: [[0.2, 0.55]] });
      aeroFin(b, kit, [[-1.52, cy + 0.12, s * 0.6, 0.4, 0.035], [-1.72, cy + 0.6, s * 0.66, 0.24, 0.025]], { mat: kit.armor2, rudder: [0.1, 0.9], band: [0.55, 0.75], beacon: 0.025 });
    }
    const xs = load(c) > 0.7 ? [1.2, 0.5, -1.25] : [1.15, -1.25];
    for (const x of xs) for (const s of [-1, 1]) {
      bx(b, kit.mech, 0.2, 0.08, 0.36, x, cy - 0.1, s * 0.52);
      bx(b, kit.joint, 0.12, 0.05, 0.3, x, cy - 0.04, s * 0.5);
      lift.push({ kind: 'grav', p: [x, cy - 0.12, s * 0.74], r: 0.27, len: 0.24, dir: s as 1 | -1 });
    }
  }
  return out(cy + 0.6, lift, (m) => (m.x > 1.2 ? hang(c, m, F.bot(m.x) + 0.02, 0.6) : hang(c, m, cy - 0.2)));
}

// =====================================================================================================================
function bomberhull(c: ChassisCtx): AirOut {
  const { b, kit } = c;
  const Y = c.stance.y0, cy = Y + 0.3;
  const grav = c.mob.id === 'gravlift';
  // chined lifting body: narrow keel, wide chine, sloped shoulders, a flat ridge; the belly sweeps up into a blunt tail
  const LB = { kw: 0.45, lw: 0.8, ly: -0.75, chy: -0.36, sh: 0.74, shy: 0.56, tw: 0.32 };
  const body: [number, number, number, number][] = [ // [x, y bottom, height, half width]
    [2.43, cy - 0.096, 0.053, 0.051], [2.212, cy - 0.127, 0.158, 0.183], [2.012, cy - 0.153, 0.211, 0.283], [1.793, cy - 0.212, 0.347, 0.346], [1.312, cy - 0.299, 0.556, 0.533], [0.979, cy - 0.312, 0.598, 0.649], [0.2, cy - 0.32, 0.64, 0.742],
    [-0.8, cy - 0.28, 0.6, 0.66], [-1.5, cy - 0.12, 0.5, 0.46], [-1.96, cy + 0.02, 0.4, 0.34],
  ];
  const F = new Fuse(body.map(([x, y, h, w]) => [x, y + h / 2, h / 2, w]), 0, LB);
  fuselage(b, kit.armor, F);
  for (const x of [1.45, 0.75, -0.1, -0.9, -1.55]) panelBreak(b, kit, F, x, 0.016);
  // chine strakes in shell grey, dorsal ridge panel in shell with a raised service spine
  sides((s) => skinPanel(b, kit.shell, F, 1.6, -1.7, s > 0 ? 2 : 8, s > 0 ? 3 : 9, 0.004, 0.01));
  // two-tone: the whole upper deck (shoulders + ridge) in shell grey over the team-coloured flanks
  skinPanel(b, kit.shell, F, 1.3, -1.85, 4, 7, 0.004, 0.012);
  ribbon(b, kit.mech, F.xs(0.9, -1.5).map((x) => [x, F.top(x) + 0.017, 0] as V3), 0.05, 0.05, 0.003);
  // The radar fairing extends along the keel, leaving the cockpit high
  // enough to see over it during a vertical landing.
  overSkin(b,kit.armor2,F,2.43,2.108);
  panelBreak(b,kit,F,2.112);
  sides(s => {
    mantle(b,kit.shell,[[0.837,0.048,0.44,0.145,0.168],[1.346,0.019,0.421,0.149,0.121],
      [1.811,-0.047,0.314,0.107,0.08],[2.144,-0.071,0.172,0.048,0.045]],1,cy,s);
  });
  // hooded cockpit: framed visor glass under an armoured brow
  canopy(b, kit, 1.933, 1.42, F.top(1.7) - 0.047, 0.285, 0.265, { bows: 2, frame: kit.joint, rake: 0.447 });
  sensorBall(b, kit, 1.768, F.bot(1.768) + 0.02, 0, 0.122);
  // Continuous dorsal torque fairing rather than exposed cargo on the roof.
  const tunnel = new Fuse([[1.38, F.top(1.38), 0.049, 0.213], [0.79, F.top(0.79), 0.098, 0.246],
    [0.35, F.top(0.35), 0.092, 0.158], [-0.722, F.top(-0.722), 0.089, 0.149],
    [-1.53, F.top(-1.53), 0.051, 0.235], [-1.904, F.top(-1.904), 0.031, 0.103]], 0, SEC_JET);
  fuselage(b, kit.armor2, tunnel);
  skinPanel(b, kit.armor, tunnel, 0.802, -1.312, 4, 7);
  louvres(b, kit, 0.046, tunnel.top(0.046) + 0.011, 0, 0.516, 0.139, 8);
  const BR = new Fuse([[1.58, F.top(1.45) + 0.0, 0.03, 0.28], [1.45, F.top(1.45) + 0.06, 0.07, 0.36], [1.1, F.top(1.1) + 0.04, 0.06, 0.34], [0.95, F.top(0.95), 0.02, 0.3]], 0, SEC_BOX);
  fuselage(b, kit.armor2, BR);
  // bomb bay: dark seams around flush shell doors along the belly
  gearDoors(b, kit, 0.1, F.bot(0.1) + 0.004, 0, 1.3, 0.5);
  bx(b, kit.lamp, 0.03, 0.035, 0.1, 2.39, cy - 0.044, 0);
  bladeAntenna(b, kit, -0.5, F.top(-0.5) + 0.01, 0.25, 0.1);
  bladeAntenna(b, kit, 0.6, F.bot(0.6), 0, 0.09, true);
  // main wings to the weapon pylons, twin canted tail fins on the upswept tail
  const mw: Station[] = [[0.42, cy - 0.08, 0.55, 0.95, 0.1], [0.3, cy - 0.11, 1.04, 0.62, 0.06]];
  sides((s) => {
    aeroWing(b, kit, mirrorSt(mw, s), { mat: kit.shell, tip: 0.94, flaps: [[0.62, 0.98]], slat: [0.6, 1.0], stripe: [0.78, 0.86] });
    aeroFin(b, kit, [[-1.084, cy + 0.28, s * 0.22, 0.728, 0.057], [-1.756, cy + 0.811, s * 0.543, 0.356, 0.023]], { rudder: [0.1, 0.9], band: [0.6, 0.8], beacon: 0.025 });
  });
  const lift: Lift[] = [];
  const front: V3 = [1.0, cy + 0.02, 1.145], rear: V3 = [-1.284, cy + 0.199, 1.492];
  sides((s) => {
    // The forward splitter fairing shields the fan bearing. The aft
    // bearing is carried by a long scissor arm under the tailplane.
    mantle(b,kit.armor,[[.708,-.016,.6,.068,.078],[1.054,.035,.654,.135,.129],
      [1.452,.074,.616,.111,.126],[1.912,.039,.538,.045,.068]],1,cy,s);
    knuckle(c,1.01,cy+.031,s*.726,.11);
    intercooler(b,kit,1.329,cy+.136,s*.623,.372,.123,.091);
    mantle(b,kit.armor,[[-2.376,.381,.926,.058,.047],[-1.867,.281,.957,.149,.127],
      [-1.238,.211,.931,.173,.176],[-.646,.144,.665,.074,.098]],1,cy,s);
    knuckle(c,-1.297,cy+.215,s*1.023,.121);
    aeroFin(b,kit,[[-1.532,cy+.308,s*.92,.62,.085],[-2.216,cy+.543,s*1.168,.296,.033]],
      {mat:kit.shell,rudder:[.1,.82]});
    // canard stub to the front fan, rear wing to the rear fan
    aeroWing(b, kit, mirrorSt([[1.448, cy, 0.433, 0.895, 0.107], [1.273, cy, 0.69, 0.544, 0.081], [1.155, front[1] - 0.015, 0.836, 0.345, 0.055]], s), { mat: kit.shell });
    aeroWing(b, kit, mirrorSt([[-0.467, cy + 0.105, 0.371, 1.192, 0.112], [-0.697, cy + 0.161, 0.798, 0.958, 0.098], [-1.007, rear[1] - 0.023, 1.061, 0.517, 0.071]], s), { mat: kit.shell, flaps: [[0.45, 0.75]] });
    // High exhausts clear both the weapon bay and the aft propulsors.
    const shaft = nacelle(b,kit,-0.382,-1.774,cy+0.232,s*0.579,0.164,{mat:kit.armor2});
    overSkin(b,kit.mech,shaft,-1.545,-1.748);
    b.cyl(kit.joint,0.115,0.092,0.151,[-1.779,cy+0.232,s*0.579],'-x',16);
    // Geared trunnions transfer thrust from the lift fans into both transverse spars.
    for (const [x, y, z] of [front, rear]) {
      const axis = s > 0 ? 'z' : '-z';
      b.cyl(kit.joint, 0.126, 0.086, 0.22, [x, y, s * (z - 0.49)], axis, 12);
      b.cyl(kit.armor2, 0.115, 0.115, 0.06, [x, y, s * (z - 0.382)], axis, 12);
      b.strut(kit.joint, [x - 0.22, y + 0.025, s * 0.51], [x, y + 0.05, s * (z - 0.419)], 0.04, 0.025, 6);
    }
    const flank = new Fuse([[0.868, cy - 0.02, 0.091, 0.09], [0.612, cy + 0.015, 0.173, 0.156], [-0.526, cy + 0.018, 0.183, 0.129], [-0.824, cy + 0.06, 0.067, 0.06]], s * 0.663, SEC_BOX);
    fuselage(b, kit.armor2, flank);
    for (const x of [0.527, -0.231]) {
      overSkin(b, kit.joint, flank, x + 0.044, x - 0.044, 0.014);
    }
    louvres(b, kit, 0.131, flank.top(0.131), s * 0.689, 0.492, 0.173, 7);
    b.strut(kit.steel, [0.944, cy + 0.331, s * 0.203], [-1.271, cy + 0.355, s * 0.194], 0.024, 0.024, 8);
    const duct = new Fuse([[0.84, cy + 0.222, 0.078, 0.096], [0.6, cy + 0.23, 0.158, 0.16], [-0.65, cy + 0.258, 0.15, 0.135], [-1.29, cy + 0.226, 0.1, 0.114]], s * 0.366, SEC_BOX);
    fuselage(b, kit.armor, duct);
    intake(b, kit, 0.95, cy + 0.24, s * 0.366, 0.215, 0.19, 0.36);
    for (const x of [0.46, -0.1, -0.66]) panelBreak(b, kit, duct, x);
    louvres(b, kit, -0.388, duct.top(-0.388), s * 0.366, 0.385, 0.15, 7);
    soot(b, kit, F, -1.3, -1.9, s * 0.2, 0.05);
    if (!grav) {
      fanGuard(c,front[0],front[1],s*front[2],.364,.14);
      fanGuard(c,rear[0],rear[1],s*rear[2],.443,.14);
      lift.push({ kind: 'duct', p: [front[0], front[1], s * front[2]], r: 0.364, blades: 7, dir: s as 1 | -1, tilt: 0.14 });
      lift.push({ kind: 'duct', p: [rear[0], rear[1], s * rear[2]], r: 0.443, blades: 8, dir: -s as 1 | -1, tilt: 0.14 });
    } else {
      lift.push({ kind: 'grav', p: [front[0], front[1] - 0.06, s * (front[2] - 0.12)], r: 0.25, len: 0.2, dir: s as 1 | -1 });
      lift.push({ kind: 'grav', p: [rear[0], rear[1] - 0.06, s * (rear[2] - 0.12)], r: 0.27, len: 0.22, dir: -s as 1 | -1 });
      if (load(c) > 0.75) lift.push({ kind: 'grav', p: [-0.4, cy - 0.32, s * 0.42], r: 0.2, len: 0.16, dir: s as 1 | -1 });
    }
  });
  return out(cy + 0.5, lift, (m) => (m.x > 1 ? hang(c, m, cy - 0.3, 0.6) : hang(c, m, cy - 0.14)));
}

// =====================================================================================================================
function carrier(c: ChassisCtx): AirOut {
  const { b, kit } = c;
  const Y = c.stance.y0, cy = Y + 0.36;
  const keel: [number, number, number, number][] = [
    [1.98, cy, 0.12, 0.22], [1.6, cy + 0.04, 0.34, 0.5], [0.8, cy + 0.06, 0.46, 0.7], [-0.6, cy + 0.08, 0.48, 0.72], [-1.5, cy + 0.08, 0.4, 0.6], [-1.98, cy + 0.06, 0.24, 0.4],
  ];
  const K = new Fuse(keel, 0, { kw: 0.5, lw: 0.86, ly: -0.62, chy: 0.0, sh: 0.9, shy: 0.6, tw: 0.62 });
  fuselage(b, kit.armor, K);
  for (const x of [1.55, 0.9, 0.2, -0.5, -1.2, -1.75]) panelBreak(b, kit, K, x, 0.02);
  const deckY = (x: number) => K.top(x);
  // flight deck: shell plating, illuminated runway and armoured sensor bow
  spinePanel(b, kit.shell, K, 1.5, -1.85, 0.004, 0.012);
  ribbon(b, kit.mech, K.xs(1.4, -1.0).map((x) => [x, deckY(x) + 0.017, 0] as V3), 0.12, 0.12, 0.003);
  for (const x of [1.2, 0.6, 0, -0.6]) bx(b, kit.lamp, 0.1, 0.008, 0.02, x, deckY(x) + 0.022, 0);
  // Carry a pair of forked flight-deck lips out over the optical bay.
  // Tie each aft chine into the wing root with a shrouded thrust link.
  sides(s => {
    mantle(b,kit.armor2,[[-1.89,0.09,0.61,0.14,0.19],[-1.1,0.13,0.81,0.31,0.28],
      [0.42,0.17,0.76,0.29,0.35],[1.47,0.08,0.62,0.26,0.22],[2.27,-0.12,0.34,0.07,0.12]],1,cy,s);
    mantle(b,kit.armor,[[-0.63,0.38,0.69,0.12,0.19],[0.15,0.44,0.74,0.16,0.27],
      [0.87,0.36,0.73,0.18,0.24],[1.69,0.18,0.56,0.15,0.19],[2.3,-0.055,0.35,0.05,0.1]],1,cy,s);
    b.strut(kit.joint,[-1.38,cy+0.28,s*0.83],[-0.78,cy+0.28,s*1.43],0.086,0.092,10);
    b.strut(kit.steel,[-0.79,cy+0.28,s*1.43],[-0.37,cy+0.16,s*1.99],0.056,0.052,10);
  });
  // hangar mouth at the bow
  overSkin(b, kit.joint, K, 1.875, 1.692, 0.016);
  bx(b, kit.mech, 0.076, 0.148, 0.366, 1.976, cy, 0);
  for (const z of [-0.112, 0, 0.112]) {
    b.cyl(kit.joint, 0.057, 0.048, 0.052, [2, cy, z], 'x', 10);
    b.cyl(kit.glass, 0.041, 0.039, 0.009, [2.052, cy, z], 'x', 10);
  }
  bx(b, kit.lamp, 0.03, 0.03, 0.36, 1.9, cy + 0.14, 0, [0, 0, 0.4]);
  // swept wing-hulls
  const ws: Station[] = [[1.1, cy - 0.06, 0.5, 2.6, 0.36], [.2,cy-.02,1.9,1.62,.24],
    [-.379,cy+.019,2.309,.512,.142],[-.161,cy+.04,2.7,1.25,.18]];
  sides((s) => {
    aeroWing(b, kit, mirrorSt(ws, s), { mat: kit.shell, tip: 2.3, slat: [0.9, 2.5], flaps: [[0.9, 1.6], [1.7, 2.45]], stripe: [2.05, 2.18], walk: 1.6 });
    // Outboard picket hulls on short necks. Individual cheek plates
    // frame a clear longitudinal channel down the launch rail.
    for (const d of [-1,1]) {
      const z=2.72+d*.164;
      mantle(b,kit.armor,[[-1.39,.086,z,.09,.082],[-.527,.142,z,.147,.13],
        [.044,.114,z,.17,.136],[.728,.042,z,.111,.105],[1.264,-.083,z,.041,.054]],1,cy,s);
      intercooler(b,kit,-.213,cy+.234,s*z,.606,.146,.109);
    }
    mantle(b,kit.joint,[[-.261,-.061,2.72,.051,.23],[.488,-.062,2.72,.051,.149],
      [1.059,-.123,2.72,.029,.156]],1,cy,s);
    knuckle(c,-.621,cy+.032,s*2.997,.157);
    // tip nacelle with intake and exhaust
    const N = nacelle(b, kit, 0.0, -1.5, cy + 0.04, s * 2.72, 0.22, { mat: kit.armor2 });
    soot(b, kit, N, -1.25, -1.5, s * 2.72, 0.06);
    b.cyl(kit.hot, 0.14, 0.12, 0.015, [-1.5, cy + 0.04, s * 2.72], '-x', 12);
    // outboard tail fins on the nacelles, canted out
    aeroFin(b, kit, [[-0.8, cy + 0.12, s * 2.72, 0.7, 0.05], [-1.2, cy + 0.62, s * 2.86, 0.32, 0.03]], { rudder: [0.1, 0.9], band: [0.55, 0.8], beacon: 0.035 });
    // armoured shoulder ridge where the wing meets the keel: faceted, with a dark seam and a hatch row
    const SR = new Fuse([[0.95, cy + 0.12, 0.02, 0.12], [0.75, cy + 0.27, 0.15, 0.17], [-1.35, cy + 0.27, 0.15, 0.17], [-1.55, cy + 0.15, 0.03, 0.12]], s * 0.72, SEC_BOX);
    fuselage(b, kit.shell, SR);
    for (const x of [0.3, -0.4, -1.0]) panelBreak(b, kit, SR, x, 0.016);
    for (const x of [0.51, -0.045, -0.68]) louvres(b, kit, x, SR.top(x), s * 0.72, 0.31, 0.18);
    // Armoured wing-root hangars. The exposed blast doors slope into stepped flight decks.
    const hz = s * 1.148;
    const hangar = new Fuse([[0.706, cy + 0.094, 0.095, 0.174], [0.416, cy + 0.142, 0.153, 0.233], [-0.746, cy + 0.164, 0.152, 0.214], [-1.464, cy + 0.07, 0.083, 0.144]], hz, SEC_BOX);
    fuselage(b, kit.armor2, hangar);
    intake(b, kit, 0.821, cy + 0.099, hz, 0.401, 0.245, 0.378, { ramp: 0.392, mat: kit.joint });
    for (const x of [0.33, -0.342, -0.851]) overSkin(b, kit.joint, hangar, x + 0.028, x - 0.028, 0.014);
    louvres(b, kit, -0.585, hangar.top(-0.585), hz, 0.338, 0.221);
    const bridge = mirrorSt(ws, s);
    for (const z of [1.48, 1.772]) {
      wingSkin(b, kit.mech, bridge, z, z + 0.273, 0.288, 0.714);
      wingSkin(b, kit.armor, bridge, z + 0.021, z + 0.252, 0.306, 0.695, { th: 0.041 });
      wingSkin(b, kit.joint, bridge, z + 0.064, z + 0.206, 0.556, 0.668, { e: 0.06, th: 0.014 });
    }
    // Deck-edge launch tracks and fold joints on each outer wing.
    for (const z of [0.195, 0.304]) ribbon(b, kit.joint, K.xs(1.1, -1.3).map(x => [x, deckY(x) + 0.018, s * z]), 0.014, 0.014, 0.012);
    for (const z of [1.29, 2.21]) {
      const [le, y, chord, thick] = at(ws, z);
      wingSkin(b, kit.armor2, mirrorSt(ws, s), z - 0.046, z + 0.046, 0.06, 0.91);
      b.strut(kit.joint, [le - chord * 0.24, y + thick * 0.76, s * z], [le - chord * 0.65, y + thick * 0.72, s * z], 0.054, 0.048, 8);
    }
    for (const [x, z, y] of [[1.2, 0.7, -0.42], [-1.45, 1.15, -0.38], [-0.75, 2.72, -0.3]]) {
      b.strut(kit.armor2, [x + 0.12, cy, s * (z - 0.24)], [x, cy + y, s * z], 0.15, 0.18, 8);
      b.cyl(kit.joint, 0.248, 0.162, 0.138, [x, cy + y, s * z], 'y', 12);
    }
    // keel rear thrusters
    b.cyl(kit.mech, 0.13, 0.11, 0.06, [-1.95, cy + 0.04, s * 0.2], '-x', 10);
    b.cyl(kit.hot, 0.11, 0.09, 0.02, [-1.99, cy + 0.04, s * 0.2], '-x', 10);
  });
  b.cyl(kit.mech, 0.15, 0.12, 0.06, [-1.95, cy + 0.04, 0], '-x', 10);
  b.cyl(kit.hot, 0.13, 0.1, 0.02, [-1.99, cy + 0.04, 0], '-x', 10);
  // Flush bridge and fixed phased arrays below the central gun's sweep.
  // Each swept fin carries its own aft-facing aperture.
  const ty = deckY(-1.29) - 0.061;
  const bridge = new Fuse([[-0.698,ty-0.123,0.073,0.221],[-0.924,ty-0.072,0.137,0.32],
    [-1.433,ty-0.016,0.188,0.331],[-1.875,ty-0.084,0.144,0.23]],0.612,SEC_BOX);
  fuselage(b,kit.armor2,bridge);
  overSkin(b,kit.glass,bridge,-1.02,-1.237,0.009);
  skinPanel(b,kit.shell,bridge,-1.045,-1.722,4,7);
  louvres(b,kit,-1.43,bridge.top(-1.43)+0.012,0.612,0.318,0.276,5);
  sides(s => {
    mantle(b,kit.armor2,[[-2.181,0.003,1.413,0.104,0.125],[-1.254,0.134,1.431,0.264,0.223],
      [-0.213,0.147,1.47,0.252,0.24],[0.466,0.071,1.421,0.161,0.213]],1,cy,s);
    intake(b,kit,0.553,cy+0.068,s*1.438,0.343,0.236,0.484,{mat:kit.armor});
    b.cyl(kit.joint,0.139,0.105,0.222,[-2.14,cy+0.007,s*1.418],'-x',16);
    aeroFin(b,kit,[[-0.863,cy+0.207,s*1.448,1.216,0.085],[-1.874,cy+0.667,s*1.726,0.577,0.038]],
      {mat:kit.armor,rudder:[0.28,0.92],beacon:0.029});
    bx(b,kit.trim,0.398,0.143,0.018,-1.852,cy+0.486,s*1.703,[s*0.55,0,0]);
  });
  // grav pods: bow pair, stern pair, wingtip pair (+ mid-wing pair when heavily loaded)
  const lift: Lift[] = [];
  for (const s of [-1, 1] as const) {
    lift.push({ kind: 'grav', p: [1.2, cy - 0.42, s * 0.7], r: 0.3, len: 0.24, dir: s });
    lift.push({ kind: 'grav', p: [-1.45, cy - 0.38, s * 1.15], r: 0.32, len: 0.26, dir: -s as 1 | -1 });
    lift.push({ kind: 'grav', p: [-0.75, cy - 0.3, s * 2.72], r: 0.36, len: 0.28, dir: s });
    if (load(c) > 0.85) lift.push({ kind: 'grav', p: [0.1, cy - 0.3, s * 1.9], r: 0.28, len: 0.22, dir: -s as 1 | -1 });
  }
  return out(cy + 1, lift, (m) => {
    // Carry wing batteries over the engine nacelles and keep the keel
    // gun high enough to slew over the bridge on its return arc.
    const keel = Math.abs(m.z) < 0.5;
    const deck = keel ? deckY(m.x) : over(ws, m.z);
    const y = Math.max(deck + 0.045, cy + (keel ? 0.647 : 0.505));
    const h = y - deck;
    b.lathe(kit.armor2, [[0,-0.15],[m.r*0.98,-0.15],[m.r*0.967,0.021],
      [m.r*0.756,h*0.71],[0,h*0.71]], [m.x,deck,m.z], 'y', 24);
    collar(b, kit, m.x, y, m.z, m.r, y - 0.35*h, 24);
    return { y, socket: true };
  });
}

// =====================================================================================================================
function interceptor(c: ChassisCtx): AirOut {
  const { b, kit } = c;
  const Y = c.stance.y0, cy = Y + 0.1;
  const F = new Fuse([
    [1.02, cy - 0.005, 0.01, 0.01], [0.88, cy, 0.045, 0.045], [0.62, cy + 0.012, 0.075, 0.072], [0.38, cy + 0.02, 0.092, 0.09],
    [0.1, cy + 0.015, 0.098, 0.12], [-0.3, cy + 0.01, 0.096, 0.118], [-0.72, cy, 0.084, 0.098], [-0.9, cy, 0.078, 0.084],
  ], 0, SEC_JET);
  fuselage(b, kit.shell, F);
  overSkin(b, kit.armor2, F, 1.02, 0.8, 0.002);
  for (const x of [0.5, 0.05, -0.4, -0.72]) panelBreak(b, kit, F, x, 0.008);
  canopy(b, kit, 0.68, 0.3, F.top(0.5) - 0.025, 0.05, 0.07, { bows: 1 });
  pitot(b, kit, 1.0, cy - 0.005, 0, 0.13, 0.004);
  // side intakes with splitter plates, engine-bay heat panel at the tail
  sides((s) => {
    // Continuous shoulder from the canard pivot into the forward-swept main wing.
    const strake = new Fuse([[0.32, cy + 0.029, 0.016, 0.024], [0.18, cy, 0.066, 0.063], [-0.31, cy, 0.065, 0.092], [-0.71, cy, 0.027, 0.038]], s * 0.116, SEC_JET);
    fuselage(b, kit.armor, strake);
    intake(b, kit, 0.305, cy - 0.012, s * 0.148, 0.088, 0.098, 0.26, { side: -s, ramp: 0.55 });
    panelBreak(b, kit, strake, -0.096, 0.007);
    louvres(b, kit, 0.031, strake.top(0.031), s * 0.137, 0.14, 0.044);
    b.strut(kit.armor2, [0.122, cy + 0.01, s * 0.616], [-0.163, cy + 0.01, s * 0.616], 0.019, 0.014, 8);
  });
  skinPanel(b, kit.armor, F, 0.25, -0.34, 4, 7);
  louvres(b, kit, -0.495, F.top(-0.495), 0, 0.145, 0.056);
  skinPanel(b, kit.joint, F, -0.66, -0.9, 3, 8, 0.002, 0.003);
  // forward-swept main wings, canards, twin canted fins
  const ws: Station[] = [[0.304, cy, 0.078, 1.093, 0.047], [0.103, cy, 0.179, 0.836, 0.042],
    [-0.099, cy - 0.012, 0.251, 0.509, 0.036], [0.126, cy, 0.554, 0.346, 0.019],
    [0.112, cy + 0.012, 0.616, 0.231, 0.012]];
  sides((s) => {
    aeroWing(b, kit, mirrorSt(ws, s), { tip: 0.554, flaps: [[0.21, 0.392], [0.398, 0.549]], lights: 0.012, slat: [0.249, 0.589] });
    // The two long receiver rails complete the forward rake.
    receiver(c,.119,cy+.012,s*.61,.684);
    aeroWing(b,kit,mirrorSt([[.163,cy,.599,.201,.022],[.32,cy+.101,.719,.075,.011]],s),{mat:kit.armor2});
    aeroWing(b, kit, mirrorSt([[0.52, cy + 0.025, 0.07, 0.2, 0.016], [.395,cy+.043,.238,.17,.017],[.294,cy+.033,.361,.052,.008]], s), { mat: kit.shell });
    aeroFin(b, kit, [[-0.397, cy + 0.048, s * 0.074, 0.491, 0.021], [-0.682, cy + 0.229, s * 0.173, 0.227, 0.014], [-0.774, cy + 0.268, s * 0.201, 0.109, 0.008]], { rudder: [0.12, 0.88], band: [0.6, 0.8] });
  });
  bladeAntenna(b, kit, -0.15, F.top(-0.15), 0, 0.04);
  gearDoors(b, kit, 0.1, F.bot(0.1) + 0.003, 0, 0.3, 0.07);
  const lift: Lift[] = [{ kind: 'jet', p: [-0.95, cy, 0], r: 0.07, len: 0.12 }];
  return out(cy + 0.25, lift, (m) => hang(c, m, under(ws, m.z), 0.6));
}

// =====================================================================================================================
function strikejet(c: ChassisCtx): AirOut {
  const { b, kit } = c;
  const Y = c.stance.y0, cy = Y + 0.12;
  const F = new Fuse([
    [1.42, cy - 0.02, 0.015, 0.015], [1.22, cy, 0.1, 0.09], [0.85, cy + 0.025, 0.17, 0.15], [0.3, cy + 0.03, 0.19, 0.17],
    [-0.3, cy + 0.02, 0.16, 0.15], [-0.7, cy + 0.01, 0.08, 0.08], [-0.84, cy, 0.03, 0.03],
  ], 0, SEC_JET);
  fuselage(b, kit.shell, F);
  overSkin(b, kit.armor2, F, 1.42, 1.18, 0.003);
  for (const x of [1.1, 0.42, -0.2, -0.55]) panelBreak(b, kit, F, x, 0.01);
  canopy(b, kit, 1.0, 0.48, F.top(0.75) - 0.035, 0.085, 0.1, { bows: 1 });
  pitot(b, kit, 1.4, cy - 0.02, 0, 0.14, 0.005);
  sensorBall(b, kit, 1.0, F.bot(1.0) + 0.01, 0, 0.045);
  bladeAntenna(b, kit, 0.1, F.top(0.1), 0, 0.05);
  gearDoors(b, kit, 0.6, F.bot(0.6) + 0.004, 0, 0.3, 0.1);
  // Broad wing gloves join both intake shoulders to the central cockpit pod.
  const ws: Station[] = [[0.933, cy + 0.014, 0.098, 1.754, 0.107], [0.564, cy, 0.372, 1.292, 0.091],
    [0.503, cy, 0.486, 1.174, 0.079], [0.186, cy + 0.014, 0.804, 0.802, 0.051],
    [-0.186, cy + 0.056, 1.166, 0.419, 0.027], [-0.301, cy + 0.089, 1.229, 0.263, 0.015]];
  skinPanel(b, kit.armor, F, 0.426, -0.614, 4, 7);
  louvres(b, kit, -0.067, F.top(-0.067) + 0.012, 0, 0.213, 0.115);
  const bz = 0.45;
  sides((s) => {
    aeroWing(b, kit, mirrorSt(ws, s), { tip: 1.162, slat: [0.57, 1.158], flaps: [[0.16, 0.37], [0.575, 0.812], [0.823, 1.145]], walk: 0.38, lights: 0.018 });
    // Close-coupled foreplanes sweep outward ahead of the engine lips.
    aeroWing(b,kit,mirrorSt([[.996,cy+.024,.114,.251,.048],[.862,cy+.105,.354,.158,.021],
      [.723,cy+.133,.61,.087,.014]],s),{mat:kit.armor,tip:.525});
    mantle(b,kit.armor2,[[-.59,.061,1.185,.014,.031],[-.26,.095,1.194,.039,.056],[.094,.134,1.236,.012,.019]],1,cy,s);
    knuckle(c,-.23,cy+.1,s*1.234,.042);
    // engine boom: intake, faceted engine body, heat panel and soot at the exhaust
    const B = new Fuse([
      [0.6, cy - 0.01, 0.092, 0.102], [0.48, cy - 0.005, 0.112, 0.126],
      [0.19, cy, 0.139, 0.141], [-0.218, cy, 0.134, 0.126], [-0.612, cy + 0.01, 0.106, 0.107],
      [-1.1, cy + 0.02, 0.089, 0.084], [-1.42, cy + 0.02, 0.07, 0.065],
    ], s * bz, { kw: 0.42, lw: 0.86, ly: -0.62, chy: 0, sh: 0.86, shy: 0.58, tw: 0.42 });
    fuselage(b, kit.armor, B);
    roundIntake(b, kit, 0.638, cy - 0.01, s * bz, 0.104);
    overSkin(b, kit.shell, B, 0.573, 0.289);
    louvres(b, kit, 0.343, B.top(0.343) + 0.003, s * bz, 0.153, 0.089);
    skinPanel(b, kit.armor2, B, -0.531, -0.94, 4, 7);
    aeroWing(b, kit, mirrorSt([[-0.65, cy + 0.01, bz, 0.67, 0.045], [-1.095, cy + 0.01, 0.71, 0.235, 0.022]], s), { mat: kit.armor, flaps: [[0.535, 0.696]] });
    for (const x of [0.2, -0.45, -0.95]) panelBreak(b, kit, B, x, 0.01);
    skinPanel(b, kit.joint, B, -1.12, -1.42, 3, 8, 0.002, 0.003);
    // fins on the boom ends
    aeroFin(b, kit, [[-0.774, cy + 0.062, s * bz, 0.594, 0.03], [-1.122, cy + 0.294, s * .584, 0.331, 0.023], [-1.271, cy + 0.372, s * .663, 0.184, 0.012]], { rudder: [0.12, 0.88], band: [0.55, 0.78] });
    aeroWing(b,kit,mirrorSt([[-1.16,cy+.338,.627,.22,.029],[-1.367,cy+.399,.805,.09,.012]],s),{mat:kit.shell});
    intercooler(b,kit,-.447,cy+.106,s*bz,.469,.147,.065);
  });
  // The visible half of each wing station is a swept dorsal fairing.
  // Launchers get paired exhaust channels, guns a long recoil spine.
  for (const m of c.mounts) {
    if (m.mod.kind !== 'weapon' || Math.abs(m.z) < 0.2) continue;
    const rack = m.mod.visual === 'rocketPod' || m.mod.visual === 'missileRack';
    const top = over(ws, m.z), x = m.x + 0.07, w = rack ? 0.093 : 0.058;
    const cap = new Fuse([
      [x + 0.32, top - 0.013, w * 0.23, 0.018],
      [x + 0.17, top, w * 0.84, 0.048],
      [x - 0.06, top, w, 0.066],
      [x - 0.26, top, w * 0.65, 0.041],
    ], m.z, SEC_JET);
    fuselage(b, kit.armor, cap);
    overSkin(b, kit.armor2, cap, x + 0.016, x - 0.14, 0.004);
    panelBreak(b, kit, cap, x + 0.15, 0.014);
    for (const sign of rack ? [-1, 1] : [0]) {
      const z = m.z + sign * 0.032;
      b.cylb(kit.mech, 0.029, 0.27, 0.008, [x - 0.327, top + 0.019, z], 'x', 12);
      b.cyl(kit.hot, 0.016, 0.016, 0.01, [x - 0.331, top + 0.019, z], 'x', 10);
      for (let j = 0; j < 3; j++) bx(b, kit.steel, 0.018, 0.012, 0.043,
        x - 0.055 - j * 0.037, top + 0.063 - j * 0.004, z, [0, 0, 0.25]);
    }
  }
  const lift: Lift[] = [-1, 1].map((s) => ({ kind: 'jet', p: [-1.46, cy + 0.02, s * bz], r: 0.065, len: 0.12 } as Lift));
  return out(cy + 0.4, lift, (m) => (Math.abs(m.z) < 0.2 ? hang(c, m, F.bot(m.x) + 0.01, 0.65) : hang(c, m, under(ws, m.z), 0.6)));
}

// =====================================================================================================================
function deltawing(c: ChassisCtx): AirOut {
  const { b, kit } = c;
  const Y = c.stance.y0, cy = Y + 0.1;
  // Double delta with two cut-back elevons, outboard cranked fins and overhung drive fairings.
  const ws: Station[] = [[1.0, cy, 0.0, 2.3, 0.12], [0.62, cy, 0.25, 1.9, 0.1], [0.078, cy + 0.01, 0.497, 1.198, 0.07], [-.275,cy+.02,.735,.391,.05],
    [-.409,cy+.027,.846,.506,.042],[-.519,cy+.035,.964,.618,.031],[-.456,cy+.032,1.075,.355,.019]];
  sides((s) => {
    aeroWing(b, kit, mirrorSt(ws, s), { tip: 0.86, slat: [0.3, 0.9], flaps: [[0.22, 0.52], [0.54, 0.84]], stripe: [0.66, 0.72], walk: 0.45, lights: 0.018 });
  });
  // blended spine with radome and framed canopy, chin intake, engine bay heat panels
  const F = new Fuse([
    [1.5, cy, 0.015, 0.015], [1.25, cy + 0.02, 0.08, 0.075], [0.8, cy + 0.05, 0.13, 0.12], [0.0, cy + 0.05, 0.15, 0.16], [-1.0, cy + 0.03, 0.12, 0.19], [-1.3, cy + 0.02, 0.1, 0.19],
  ], 0, SEC_JET);
  fuselage(b, kit.shell, F);
  overSkin(b, kit.armor2, F, 1.5, 1.26, 0.003);
  for (const x of [1.15, 0.5, -0.2, -0.85]) panelBreak(b, kit, F, x, 0.01);
  canopy(b, kit, 1.08, 0.64, F.top(0.86) - 0.03, 0.07, 0.09, { bows: 1 });
  pitot(b, kit, 1.48, cy, 0, 0.14, 0.005);
  sides(s => {
    const shoulder = new Fuse([[0.53, cy + 0.081, 0.04, 0.074], [0.366, cy + 0.097, 0.085, 0.105], [-0.51, cy + 0.094, 0.074, 0.113], [-1.23, cy + 0.032, 0.063, 0.082]], s * 0.218, SEC_JET);
    fuselage(b, kit.armor, shoulder);
    intake(b, kit, 0.69, cy + 0.108, s * 0.218, 0.176, 0.144, 0.415, { ramp: 0.83, side: -s });
    for (const x of [0.212, -0.58, -0.99]) panelBreak(b, kit, shoulder, x);
    louvres(b, kit, 0.044, shoulder.top(0.044), s * 0.218, 0.212, 0.094);
    overSkin(b, kit.joint, shoulder, -0.995, -1.23);
    aeroFin(b,kit,[[-.451,cy+.017,s*1.033,.526,.044],[-.63,cy+.201,s*1.115,.319,.026],
      [-.876,cy+.263,s*1.182,.098,.012]],{mat:kit.armor,rudder:[.09,.76]});
    mantle(b,kit.armor,[[-1.32,.028,.46,.021,.022],[-1.026,.039,.459,.061,.078],
      [-.481,.055,.424,.089,.085],[-.105,.023,.396,.014,.046]],1,cy,s);
    intercooler(b,kit,-.715,cy+.105,s*.447,.431,.101,.053);
    // Raised fence outboard of the engine and a split air brake over the trailing edge.
    aeroFin(b, kit, [[0.016, cy + 0.039, s * 0.484, 0.854, 0.015], [-0.17, cy + 0.124, s * 0.484, 0.43, 0.009]], { mat: kit.armor2 });
    wingSkin(b, kit.armor, mirrorSt(ws, s), 0.338, 0.457, 0.526, 0.7, { th: 0.026 });
  });
  gearDoors(b, kit, -0.25, cy - 0.11, 0, 0.4, 0.16);
  skinPanel(b, kit.joint, F, -1.05, -1.3, 3, 8, 0.002, 0.003);
  bladeAntenna(b, kit, 0.3, F.top(0.3), 0, 0.05);
  // one tall swept fin (rudder, team band, beacon)
  aeroFin(b, kit, [[-0.5, cy + 0.13, 0, 0.78, 0.04], [-1.06, cy + 0.62, 0, 0.27, 0.022]], { rudder: [0.1, 0.86], band: [0.55, 0.8], beacon: 0.02 });
  const lift: Lift[] = [-1, 1].map((s) => ({ kind: 'jet', p: [-1.33, cy + 0.02, s * 0.12], r: 0.075, len: 0.12 } as Lift));
  return out(cy + 0.6, lift, (m) => (Math.abs(m.z) < 0.2 ? hang(c, m, cy - 0.18, 0.6) : hang(c, m, under(ws, m.z), 0.6)));
}

// =====================================================================================================================
function stratobomber(c: ChassisCtx): AirOut {
  const { b, kit } = c;
  const Y = c.stance.y0, cy = Y + 0.12;
  // sawtooth flying wing: [le, y, z, chord, thick]; trailing edge zig-zags W
  const ws: Station[] = [[1.75, cy, 0.0, 3.75, 0.42], [1.17, cy, 0.5, 2.5, 0.3], [.62,cy+.01,1,2.46,.17],
    [.243,cy+.02,1.37,.879,.101],[-.364,cy+.053,1.79,1.034,.068],[-.579,cy+.071,1.98,.507,.053],
    [-.973,cy-.204,2.214,.193,.024]];
  const lift: Lift[] = [];
  sides((s) => {
    aeroWing(b, kit, mirrorSt(ws, s), { tip: 1.8, flaps: [[0.56, 0.98], [1.04, 1.46], [1.54, 1.92]], stripe: [1.62, 1.7], walk: 1.2, lights: 0.03 });
    // Folding outer bomber panels break sharply downward at the knuckle.
    mantle(b,kit.armor,[[-1.379,.069,1.963,.026,.047],[-.951,.082,1.963,.091,.106],
      [-.564,.078,1.921,.078,.087],[-.113,.039,1.885,.026,.034]],1,cy,s);
    knuckle(c,-.693,cy+.075,s*1.998,.086);
    intercooler(b,kit,-1.029,cy+.124,s*1.966,.334,.128,.083);
    // panel lines across the span
    for (const z of [0.5, 1.0, 1.5]) wingSkin(b, kit.mech, mirrorSt(ws, s), s * (z - 0.006), s * (z + 0.006), 0.03, 0.7, { th: 0.002 });
    // dorsal engine humps: faceted fairings, black intakes up front, exhaust troughs with soot behind
    for (const [x, z, k] of [[-0.15, 0.52, 1], [-0.35, 0.92, 0.82]] as [number, number, number][]) {
      const wy = over(ws, z) - 0.04;
      const H = new Fuse([[x + 0.72 * k, wy, 0.01, 0.1 * k], [x + 0.5 * k, wy + 0.1 * k, 0.1 * k, 0.17 * k], [x - 0.3 * k, wy + 0.1 * k, 0.09 * k, 0.17 * k], [x - 0.7 * k, wy + 0.02 * k, 0.03 * k, 0.12 * k]], s * z, SEC_JET);
      fuselage(b, kit.shell, H);
      intake(b, kit, x + 0.648 * k, wy + 0.15 * k, s * z, 0.263 * k, 0.125 * k, 0.43 * k, { ramp: 0.49 });
      panelBreak(b, kit, H, x, 0.016);
      overSkin(b, kit.joint, H, x - 0.395 * k, x - 0.668 * k);
      louvres(b, kit, x - 0.176 * k, H.top(x - 0.176 * k), s * z, 0.23 * k, 0.156 * k);
      ribbon(b, kit.joint, [[x - 0.66 * k, over(ws, z) + 0.002, s * z], [x - 1.05 * k, over(ws, z) - 0.03, s * z]], 0.1 * k, 0.12 * k, 0.004);
      lift.push({ kind: 'jet', p: [x - 0.72 * k, wy + 0.04 * k, s * z], r: 0.085 * k, len: 0.1 });
    }
    for (const z of [1.144, 1.317, 1.49]) {
      const half = mirrorSt(ws, s);
      wingSkin(b, kit.mech, half, z, z + 0.168, 0.525, 0.703);
      wingSkin(b, kit.armor, half, z + 0.009, z + 0.159, 0.532, 0.684, { th: 0.019 });
    }
    wingSkin(b, kit.armor2, mirrorSt(ws, s), 0.025, 0.312, 0.61, 0.96);
    if (load(c) > 0.85) lift.push({ kind: 'jet', p: [-0.9, cy + 0.07, s * 1.3], r: 0.065, len: 0.1 });
  });
  // cockpit hump with a framed slit windscreen, dorsal cooling bank, tail stinger with the gun
  const C = new Fuse([[1.75, cy + 0.02, 0.02, 0.06], [1.45, cy + 0.14, 0.13, 0.3], [1.0, cy + 0.17, 0.16, 0.36], [0.4, cy + 0.15, 0.12, 0.3], [-0.3, cy + 0.08, 0.05, 0.2]], 0, SEC_JET);
  fuselage(b, kit.shell, C);
  panelBreak(b, kit, C, 0.75, 0.014);
  canopy(b, kit, 1.52, 1.085, C.top(1.35) - 0.03, 0.215, 0.14, { bows: 2, rake: 0.55 });
  louvres(b, kit, 0.245, cy + 0.421, 0, 0.38, 0.205, 8);
  bladeAntenna(b, kit, 0.2, C.top(0.2), 0.15, 0.08);
  const T = new Fuse([[-1.56, cy - 0.03, 0.06, 0.07], [-1.72, cy - 0.03, 0.1, 0.12], [-2.02, cy - 0.04, 0.06, 0.07], [-2.12, cy - 0.04, 0.02, 0.02]], 0, SEC_JET);
  fuselage(b, kit.armor2, T);
  // bomb bays: dark seams around flush door pairs under the centreline
  for (const x of [1.12, 0.32, -0.88]) gearDoors(b, kit, x, cy - 0.255, 0, 0.55, 0.3);
  return out(cy + 0.4, lift, (m) => (m.x < -1.5 ? hang(c, m, cy - 0.1, 0.55) : hang(c, m, cy - 0.27, 0.55)));
}

registerChassis('drone', drone);
registerChassis('gunship', gunship);
registerChassis('heavyheli', heavyheli);
registerChassis('bomberhull', bomberhull);
registerChassis('carrier', carrier);
registerChassis('interceptor', interceptor);
registerChassis('strikejet', strikejet);
registerChassis('deltawing', deltawing);
registerChassis('stratobomber', stratobomber);
