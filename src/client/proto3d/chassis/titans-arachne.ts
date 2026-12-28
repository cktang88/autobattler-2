// Four-corner walking ordnance platform. The rigid X frame carries a
// low annular bearing. The keel, pressure bottles and feeds yaw together.
import type { Bld, V3 } from '../geo.ts';
import { registerChassis, registerTorso, type ChassisCtx, type ChassisOut, type Hip, type MountSpec } from './registry.ts';
import { both, collar } from './shapes.ts';
import { fineFor, frame, hose, piston, recessPanel, handrail } from './hs-kit.ts';
import { ngonT, planLoftT, titanLift } from './hs-kit-titan.ts';
import { torsoHP, torsoSlots, type TorsoSlots } from './torso-kit.ts';
import { director, intercooler } from './field-kit.ts';
import { weldedPlate, sight } from './vehicle-fittings.ts';

function arachne(c: ChassisCtx): ChassisOut {
  const { b, kit, L, W, stance } = c;
  const u = Math.min(L, W) / 7.1;
  const fine = fineFor(c.S), ts = torsoSlots(c);
  const spider = stance.legs === 'spider', flown = c.mob.kind === 'air';
  const y = spider ? stance.hipY * 1.59 : Math.max(stance.yt, .6) + .7 * u;
  const cx = -.284 * u, top = y + .743 * u;
  if (!spider) planLoftT(b, kit.mech, ngonT(12, 1.9 * u, 1.67 * u),
    [[flown ? stance.y0 : 0, 1.07], [y - .47 * u, .86], [y, .81]], [cx, 0]);

  weldedPlate(b, kit.mech, [cx, y, 0], [u, u, u], [
    [-2.53, -.146, .193, .981], [-1.969, -.443, .432, 1.626], [1.186, -.422, .427, 1.679],
    [2.529, -.086, .357, 1.058], [2.831, .061, .194, .717],
  ]);
  const hips: Hip[] = [];
  for (const s of [-1, 1] as const) {
    const scale: V3 = [u, u, s * u], root: V3 = [cx, y, 0];
    weldedPlate(b, kit.armor2, root, scale, [
      [-2.321, -.171, .261, .464, .982], [-1.827, -.066, .511, .651, 1.15],
      [.912, -.11, .539, .652, 1.148], [2.579, .094, .348, .351, .809],
    ]);
    for (const f of [-1, 1]) {
      const pivot: V3 = [cx + f * 1.586 * u, y, s * 1.814 * u];
      if (spider) hips.push({
        p: pivot, side: s, t: stance.thick * 1.856,
        foot: [cx + f * 4.41 * u, 0, s * 4.014 * u], phase: s === f ? Math.PI : 0
      });
      b.cylb(kit.mech, .394 * u, .506 * u, .032 * u, [pivot[0], y, s * 1.403 * u], s > 0 ? 'z' : '-z', 16);
      b.cylb(kit.joint, .328 * u, .219 * u, .024 * u, [pivot[0], y, s * 1.749 * u], s > 0 ? 'z' : '-z', 16);
      weldedPlate(b, kit.armor, [pivot[0], y, pivot[2]], scale, [
        [-.626, -.14, .172, .132, -.33], [-.303, .027, .478, .354, -.114],
        [.172, .009, .487, .394, -.078], [.551, -.087, .236, .219, -.196],
      ]);
      piston(b, kit, [cx + f * .427 * u, y - .107 * u, s * 1.466 * u], [pivot[0], y - .106 * u, pivot[2]], .098 * u, .633, fine);
    }
  }
  sight(b, kit, [cx + 2.296 * u, y + .336 * u, 0], .623 * u);
  b.cylb(kit.trim, 1.581 * u, .307 * u, .046 * u, [cx, y + .356 * u, 0], 'y', 24);
  b.cylb(kit.joint, 1.454 * u, .123 * u, .019 * u, [cx, y + .629 * u, 0], 'y', 24);
  const lift = flown ? titanLift(b, kit, c.mob.id, { cx, rx: 1.7 * u, rz: 1.84 * u, y: y - .32 * u, yA: y, r: .61 * u, front: 1.05, rear: 2.2 }) : undefined;
  return {
    deckAt: (x, z) => Math.abs(z) < 1.66 * u && Math.abs(x - cx) < 2.24 * u ? top : -1,
    top: top + 2.4, custom: true, hips: spider ? hips : undefined, lift,
    seat: (m: MountSpec) => {
      if (m.i === ts.hero) return { y: top, socket: true };
      const pad = top + .17 * u;
      if (Math.abs(m.x - cx) > 2 * u || Math.abs(m.z) > 1.45 * u)
        b.strut(kit.mech, [cx, y + .16 * u, 0], [m.x, pad - .21 * u, m.z], .31 * u, .33 * u, 10);
      collar(b, kit, m.x, pad, m.z, m.r, y + .24 * u, 16);
      return { y: pad, socket: true };
    },
    torso: ts.hero >= 0 ? (t, { heroR }) => {
      buildMantle(t, c, ts, fine, heroR);
      return { hp: torsoHP(ts, slotBase, heroR), at: [cx, top, 0] };
    } : undefined,
  };
}

// Fixed base coordinates in the traverse frame match the weapon seats.
const XL: V3 = [.1, .55, 0], rear: V3 = [-3.75, 2.45, 0];
const slotBase = (i: number): V3 => i === 0 ? XL : i === 1 || i === 2 ? [.3, 1.2, i === 1 ? -3.3 : 3.3] : rear;

function buildMantle(t: Bld, c: ChassisCtx, ts: TorsoSlots, fine: boolean, heroR: number) {
  const { kit } = c;
  weldedPlate(t, kit.mech, [0, 0, 0], [1, 1, 1], [
    [-3.934, .16, .515, 1.614], [-2.891, .051, .68, 2.153], [.895, .016, .61, 1.898],
    [2.729, .157, .689, 1.257], [3.484, .321, .573, .767],
  ]);
  const axle = XL[0] + heroR * .19, axisY = XL[1] + heroR * .46;
  both(s => {
    const scale: V3 = [1, 1, s];
    // Long raked cheek terminates in a narrow chin below the main slide.
    weldedPlate(t, kit.armor2, [0, 0, 0], scale, [
      [-3.668, .253, .834, .462, 1.503], [-2.4, .141, 1.238, .779, 1.764],
      [.819, .102, 1.338, .752, 1.812], [2.467, .164, 1.137, .499, 1.361],
      [3.639, .227, .711, .225, .81],
    ]);
    weldedPlate(t, kit.armor, [0, 0, 0], scale, [
      [-2.719, .451, 1.193, .382, 1.914], [-1.873, .367, 1.41, .641, 1.996],
      [.653, .28, 1.504, .611, 2.066], [1.928, .297, 1.273, .473, 1.697],
      [3.013, .36, .958, .273, 1.049], [3.684, .363, .7, .124, .763],
    ]);
    // Forked mandibles below the recoil track house paired independent
    // range finders with protected lines running back to the accumulator.
    weldedPlate(t,kit.mech,[0,0,0],scale,[
      [1.24,.398,.906,.291,2.139],[2.412,.243,.973,.399,1.851],
      [3.741,.241,.791,.327,1.366],[4.18,.317,.567,.204,1.269],
    ]);
    weldedPlate(t,kit.armor,[0,0,0],scale,[
      [1.521,.767,1.433,.339,2.084],[2.338,.716,1.388,.409,1.873],
      [3.268,.67,1.056,.374,1.582],[4.294,.506,.68,.22,1.264],
    ]);
    sight(t,kit,[3.793,.673,1.416*s],.492,kit.shell);
    piston(t,kit,[1.664,.715,s*2.391],[3.811,.439,s*1.703],.116,.57,fine);
    if (fine) hose(t,kit,[1.768,1.146,s*2.277],[3.777,.679,s*1.568],.049,.061,7,kit.metal);
    if (ts.armed(0)) {
      t.cylb(kit.mech, .308, 1.747, .041, [axle, axisY, s * .642], s > 0 ? 'z' : '-z', 16);
      t.cylb(kit.joint, .242, .144, .029, [axle, axisY, s * 2.366], s > 0 ? 'z' : '-z', 16);
    }
    // The two axial pressure vessels close the stern. Their hardlines
    // turn inward to the feed manifold behind the gun, clear of recoil.
    const z = s * 1.103;
    t.cylb(kit.mech, .624, 1.962, .107, [-4.43, .891, z], 'x', 20);
    t.cylb(kit.armor2, .672, 1.284, .079, [-4.216, .891, z], 'x', 20);
    for (const x of [-4.219, -3.92, -3.126, -2.867])
      t.cylb(kit.joint, .693, .091, .016, [x, .891, z], 'x', 16);
    t.cylb(kit.joint, .513, .096, .019, [-4.506, .891, z], 'x', 16);
    t.cylb(kit.trim, .377, .071, .02, [-4.56, .891, z], 'x', 16);
    hose(t, kit, [-3.826, 1.39, z], [-1.333, 1.067, s * 1.664], .131, -.225, 9, kit.metal);
    if (fine) {
      hose(t, kit, [-3.84, 1.386, z - s * .217], [-1.462, 1.202, s * 1.379], .051, -.193, 9, kit.joint);
      handrail(t, kit, [[1.148, 1.423, s * 1.92], [1.718, 1.301, s * 1.761]], .03, .084);
    }
    if (ts.armed(s < 0 ? 1 : 2)) {
      weldedPlate(t, kit.armor2, [0, 0, s * 3.3], scale, [
        [-2.597, .304, .881, .479, -.736], [-1.54, .09, 1.141, .961, -.317],
        [.716, .019, 1.196, 1.083, -.125], [1.548, .209, .982, .842, -.326], [2.112, .263, .647, .41, -.887],
      ]);
      t.cylb(kit.mech, .889, .167, .029, [.3, 1.033, 3.3 * s], 'y', 16);
      piston(t, kit, [-1.93, .873, 2.751 * s], [-.244, .619, 4.237 * s], .083, .56, fine);
    } else {
      // Swept heat exchangers occupy the unused stub wings.
      weldedPlate(t,kit.armor2,[0,0,0],scale,[
        [-3.847,.593,.881,.197,1.814],[-2.839,.432,1.489,.578,2.282],
        [-1.777,.422,1.84,.69,2.531],[-.927,.733,1.638,.573,2.452],
        [-.232,.751,1.204,.184,2.377],
      ]);
      intercooler(t,kit,-1.792,1.59,s*2.563,1.806,.986,.407,true);
      recessPanel(t,kit,frame([-1.944,1.094,s*3.13],[0,.19,s]),1.164,.616,.105,{slats:7});
      hose(t,kit,[-3.934,1.144,s*1.54],[-2.03,1.368,s*2.827],.106,-.154,8,kit.metal);
      if(fine) handrail(t,kit,[[-2.558,1.846,s*2.739],[-1.811,1.958,s*2.981],
        [-1.002,1.797,s*2.806]],.025,.243);
      piston(t, kit, [-1.728, .676, s * 2.535], [.464, .762, s * 2.653], .091, .539, fine);
    }
  });
  if (ts.armed(3)) {
    weldedPlate(t, kit.armor2, [0, 0, 0], [1, 1, 1], [
      [-4.464, .314, 2.027, .541], [-4.21, .29, 2.45, .713], [-3.375, .311, 2.45, .572], [-2.726, .54, 1.141, .437],
    ]);
  } else director(t, kit, -3.465, .672, 0, .334);
}

registerChassis('arachne', arachne);
registerTorso('arachne');
