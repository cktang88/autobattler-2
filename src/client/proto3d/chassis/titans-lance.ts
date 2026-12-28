import { bogieBridges, mantle } from './capital.ts';
// Lance Dreadnought / lance (6 wide x 10 long): a titan weapon on legs and little else. The XL gun lies
// in a long faceted gun keel that twists on the hip ring with it
// (torso mode), held between two tall trunnion cheeks with glowing axle bearings, like a field railgun on its own
// carriage (weapon_cool "Reaper", hull_b). Under the keel: capacitor banks with glow slots and coolant runs, a
// counterweight tail with radiator fins and two thrusters astern. Behind the breech stands a slim command tower whose
// roof carries the medium so it fires over the titan gun. From above: one long gun with a tower at its heel, nothing
// else, lean and long. The static body is only a compact hip block (on legs) or a low armoured carriage deck.

import type { P2, V3 } from '../geo.ts';
import { registerChassis, registerTorso, type ChassisCtx, type ChassisOut, type Hip, type MountSpec } from './registry.ts';
import { beam, block, both, collar, glow, hazard } from './shapes.ts';
import { weldedPlate, sight } from './vehicle-fittings.ts';
import { director, intercooler } from './field-kit.ts';
import { ellRing } from '../geo.ts';
import { glowGrille } from './giants-kit.ts';
import { handrail, armorPlate, cableBundle, eraGrid, fineFor, frame, hexSec, piston, plateStack, recessPanel, rectP, stowBox, trapP } from './hs-kit.ts';
import { armourWalls, latticeMast, ngonT, octStack, planLoftT, searchlight, titanLift, xPrism } from './hs-kit-titan.ts';
import type { Lift } from '../mobility/air.ts';
import { pipeRun, sensorDome } from './titan-greebles.ts';
import { torsoHP, torsoSlots } from './torso-kit.ts';
import { shiftTo } from './titans.ts';
import type { Bld } from '../geo.ts';

function lance(c: ChassisCtx): ChassisOut {
  const { b, kit, L, W, stance } = c;
  bogieBridges(c, 1.12);
  const kx = L / 10, kz = W / 6, k = Math.min(kx, kz);
  const fine = fineFor(c.S);
  const pu = 0.1 * k;
  const ts = torsoSlots(c);
  const heroM = ts.hero >= 0 ? c.mounts.find((m) => m.i === ts.hero) : undefined;
  const biped = stance.legs === 'biped';

  // ---- static carriage: a compact hip block on legs, or a low armoured deck on tracks / anchor / spider legs
  let hy: number;
  let lift: Lift[] | undefined;
  const hx = -0.6 * kx;
  if (biped) {
    hy = stance.hipY + 0.35 * k;
    block(b, kit.mech, hx, stance.hipY - 0.7 * k, 0, 2.2 * kx, 2.6 * kz, 1.1 * k, { top: [0.9, 0.85], ch: 0.3 * k, bot: 0.2 * k });
    // hip armour: a front wedge and side plates over the hip joints
    armorPlate(b, kit, kit.armor, frame([hx + 1.15 * kx, stance.hipY - 0.2 * k, 0], [1, -0.3, 0], [0, 1, 0]), trapP(0.9 * k, 1.6 * kz, 2.2 * kz, 0.12 * k), pu * 1.3, { standoff: pu * 0.6 });
    both((s) => armorPlate(b, kit, kit.armor2, frame([hx, stance.hipY - 0.1 * k, s * 1.55 * kz], [0, -0.15, s], [1, 0, 0]), rectP(1.6 * kx, 0.9 * k, 0.12 * k), pu * 1.1, { standoff: pu * 0.8 }));
  } else {
    const y1 = Math.max(stance.yt, 0.4), dy = y1 + 0.8 * k;
    const P = ngonT(8, L * 0.36, W * 0.4);
    planLoftT(b, kit.mech, ngonT(8, L * 0.3, W * 0.3), [[stance.y0, 0.95], [y1, 1.0]], [hx, 0]);
    planLoftT(b, kit.armor, P, [[y1 - 0.08 * k, 0.95], [y1 + 0.05 * k, 1.0], [dy - 0.08 * k, 0.97], [dy, 0.88]], [hx, 0]);
    armourWalls(b, kit, P, [y1 + 0.06 * k, 1.0], [dy - 0.09 * k, 0.97], { at: [hx, 0], u: pu * 0.6, pitch: 1.4 * k, fill: 0.62, era: false });
    // Forward landing forks and exposed compensators carry recoil into the tracks.
    both(s => {
      mantle(b,kit.armor, [[-1.9,0.56,1.82,0.38,0.63],[0.51,0.72,1.55,0.57,0.84],
        [2.26,0.59,1.78,0.68,0.64],[3.8,0.37,1.7,0.41,0.66],[4.75,0.04,1.42,0.16,0.36]],k,y1,s);
      mantle(b,kit.armor2, [[0.77,1.16,1.71,0.15,0.45],[2.25,1.19,1.78,0.19,0.5],
        [3.75,0.77,1.89,0.13,0.33],[4.67,0.22,1.66,0.08,0.21]],k,y1,s);
      piston(b,kit,[0.73*k,y1+0.7*k,s*0.64*k],[3.81*k,y1+0.29*k,s*1.16*k],0.18*k,0.62,fine);
    });
    hy = dy + 0.3 * k;
    // Keep stowed spades below the rotating counterweight, on the rear
    // corners of the tracked carriage. Aircraft and walkers have no spades.
    if (!stance.legs && c.mob.kind !== 'air') both((s) => {
      const anchor: V3 = [-3.08*kx, dy-.37*k, s*1.33*kz];
      const pad: V3 = [-5.643*kx, y1-.18*k, s*4.186*kz];
      beam(b,kit.armor2,anchor,pad,.42*k,.56*k);
      piston(b,kit,[-2.76*kx,dy-.19*k,s*1.62*kz],[-5.554*kx,y1+.04*k,s*4.171*kz],.132*k,.59,fine);
      // Outboard recoil shoes and raked telescopic sleeves. Leave the space
      // between the spade and the counterweight open at full elevation.
      mantle(b,kit.armor,[[-5.492,-.137,4.018,.266,.258],[-4.841,.068,3.362,.424,.441],
        [-4.153,.228,2.652,.386,.382],[-3.378,.389,1.737,.24,.272]],k,y1,s);
      mantle(b,kit.shell,[[-6.085,-.231,4.047,.228,.681],[-5.923,-.167,4.128,.334,.776],
        [-5.478,-.198,4.133,.286,.461],[-5.283,-.186,3.877,.185,.258]],k,y1,s);
      mantle(b,kit.armor2,[[-6.351,-.263,4.541,.247,.338],[-5.931,-.183,4.236,.447,.624],
        [-5.061,.026,3.647,.377,.54],[-4.485,.144,3.389,.212,.224]],k,y1,s);
      mantle(b,kit.armor,[[-5.941,.198,4.375,.132,.361],[-5.463,.244,4.044,.189,.417],
        [-4.672,.306,3.462,.181,.315],[-4.132,.339,2.723,.121,.167]],k,y1,s);
      b.cylb(kit.joint,.204*k,.782*k,.062*k,[-5.68*kx,y1-.116*k,s*4.013*kz],s>0?'z':'-z',16);
      block(b,kit.mech,pad[0],pad[1]-.17*k,pad[2],.71*k,.65*k,.29*k,{top:[.7,.75],ch:.07*k});
    });
    // flown (grav lifters / jets): outrigger lift nacelles off the carriage deck's diagonals
    if (c.mob.kind === 'air') lift = titanLift(b, kit, c.mob.id, { cx: hx, rx: L * 0.33, rz: W * 0.37, y: y1 + 0.3 * k, yA: (y1 + dy) / 2, r: 0.95 * k, front: 0.6 });
  }
  // slewing ring the gun keel turns on
  planLoftT(b, kit.mech, ngonT(10, 1.15 * k, 1.15 * k), [[hy - 0.45 * k, 1.0], [hy - 0.05 * k, 1.0]], [hx, 0]);
  planLoftT(b, kit.joint, ngonT(10, 1.3 * k, 1.3 * k), [[hy - 0.14 * k, 1.0], [hy, 0.96]], [hx, 0]);
  for (const dz of [-0.7, 0.7]) piston(b, kit, [hx - 0.9 * kx, hy - 1.1 * k, dz * kz], [hx - 1.2 * kx, hy - 0.2 * k, dz * 1.2 * kz], 0.08 * k, 0.55, fine);

  // ---- weapon hardpoints (hull frame); the keel pivot is at [hx, hy, 0]
  const yK = hy + 1.0 * k; // keel deck under the gun's belly
  const tx = -3.8 * kx, tTop = yK + (c.mounts.some(m => m.i === 1) ? 2.55 : 1.97) * k; // command tower behind the breech, its roof the medium's seat
  const base = (i: number): V3 => (i === 0 ? [0.55 * kx, yK - 0.3 * k, 0] : i === 1 ? [tx, tTop - 0.3 * k, 0] : [tx, tTop - 0.3 * k, 0]);

  const keel = (t: Bld, armed: (i: number) => boolean) => {
    // the gun keel: a long hexagonal-section girder from the counterweight tail to under the gun's chase, tapering
    const k0 = -5.0 * kx, k1 = 3.4 * kx;
    t.loft(kit.armor2, [
      hexSec(k0, hy + 0.05 * k, 0.5 * kz, 0.95 * kz, hy + 0.25 * k, yK - 0.35 * k, 0.8 * kz, yK + 0.2 * k),
      hexSec(-2.6 * kx, hy - 0.1 * k, 0.75 * kz, 1.35 * kz, hy + 0.2 * k, yK - 0.3 * k, 1.2 * kz, yK),
      hexSec(1.0 * kx, hy - 0.05 * k, 0.6 * kz, 1.25 * kz, hy + 0.3 * k, yK - 0.3 * k, 1.15 * kz, yK),
      hexSec(k1, hy + 0.45 * k, 0.3 * kz, 0.8 * kz, hy + 0.65 * k, yK - 0.2 * k, 0.7 * kz, yK - 0.05 * k),
    ]);
    // flank armour: plate pairs along the keel sides, ERA on the forward pair, a glow seam under them
    both((s) => {
      for (let i = 0; i < 4; i++) {
        const x = -3.9 * kx + i * 1.75 * kx, wz = i === 3 ? 1.08 * kz : 1.3 * kz;
        const top = armorPlate(t, kit, i % 2 ? kit.armor : kit.shell, frame([x, (hy + yK) / 2 - 0.05 * k, s * wz], [0, 0, s], [1, 0, 0]), rectP(1.55 * kx, (yK - hy) * 0.75, 0.12 * k), pu * 1.2, { standoff: pu * 0.6 });
        if (i === 3) eraGrid(t, kit, frame([x, (hy + yK) / 2 - 0.05 * k, s * (wz + top)], [0, 0, s], [1, 0, 0]), 2, 3, 0.45 * kx, 0.3 * k, pu * 0.6, kit.armor2);
      }
      // Outboard recoil rails hang from two saddles with a through gap over the capacitor bank.
      for (const x of [-2.45, 1.54]) {
        beam(t, kit.joint, [x * kx, hy + 0.5 * k, s * kz],
          [(x - 0.35) * kx, hy + 0.68 * k, s * 2.06 * kz], 0.54 * k, 0.39 * k);
      }
      piston(t, kit, [-2.8 * kx, hy + 0.7 * k, s * 1.78 * kz],
        [2.3 * kx, hy + 0.6 * k, s * 1.78 * kz], 0.18 * k, 0.45, fine);
      t.loft(kit.armor, [[-3.63, 0.66, 1.66, 0.24, 0.32], [-2.96, 0.77, 1.98, 0.51, 0.55],
        [-2.38, 0.77, 2.08, 0.56, 0.54], [0.63, 0.68, 2.25, 0.35, 0.27],
        [2.26, 0.53, 2.04, 0.32, 0.39], [3.36, 0.35, 1.68, 0.12, 0.19]]
        .map(([x, y, z, h, w]) => ellRing(x * kx, hy + y * k, s * z * kz, h * k, w * kz, 16, 3)));
      intercooler(t, kit, -2.35 * kx, yK + 0.17 * k, s * 2.07 * kz, 1.62 * kx, 0.72 * kz, 0.29 * k, true);
      // capacitor bank slung under each flank: dark drums with glowing bands
      for (let i = 0; i < 3; i++) {
        const x = -1.9 * kx + i * 1.25 * kx;
        xPrism(t, kit.mech, 8, [[x - 0.5 * kx, 0.3 * k, 0.3 * k], [x + 0.5 * kx, 0.3 * k, 0.3 * k]], [hy - 0.05 * k, s * 1.0 * kz]);
        xPrism(t, kit.fitting, 8, [[x - 0.08 * kx, 0.33 * k, 0.33 * k], [x + 0.08 * kx, 0.33 * k, 0.33 * k]], [hy - 0.05 * k, s * 1.0 * kz]);
      }
      if (fine) pipeRun(t, kit, [[-4.6 * kx, yK - 0.1 * k, s * 0.75 * kz], [-3.0 * kx, yK + 0.05 * k, s * 1.0 * kz], [1.6 * kx, yK + 0.05 * k, s * 0.95 * kz]], 0.05 * k, kit.joint);
    });
    // gun bed: a dark trough with a glowing feed channel under the gun
    planLoftT(t, kit.mech, rectP(4.6 * kx, 1.7 * kz, 0.3 * k), [[yK - 0.05 * k, 1.0], [yK + 0.08 * k, 0.96]], [-0.4 * kx, 0]);

    // chin under the chase: a hazard-striped prow lip with two searchlights
    hazard(t, kit, 3.2 * kx, yK - 0.1 * k, 0, 0.18 * kx, 1.2 * kz, 5, Math.PI / 2);
    both((s) => searchlight(t, kit, 3.0 * kx, hy + 0.4 * k, s * 0.5 * kz, s * 0.3, 0.22 * k, fine));
    if (armed(0)) {
      // trunnion cheeks: two tall faceted plates either side of the gun at its pitch axis, glowing axle bearings into
      // the gun, rams from the keel up the cheeks; swept back so the breech clears them
      const [bx0] = base(0), ax = bx0 + 0.5 * kx, ayy = yK + 0.741 * k;
      both((s) => {
        const z = s * 2.184 * kz;
        block(t, kit.armor, ax - 0.25 * kx, yK - 0.6 * k, z, 2.4 * kx, 0.42 * kz, 1.943 * k, { top: [0.55, 0.8], shift: [-0.5 * kx, 0], ch: 0.1 * k, bev: 0.06 * k, mid: [[0.45, 1.05, 1.1]] });
        armorPlate(t, kit, kit.armor2, frame([ax - 0.4 * kx, yK + 0.4 * k, z + s * 0.2 * kz], [0, 0, s], [1, 0.35, 0]), trapP(1.7 * kx, 0.9 * k, 1.2 * k, 0.12 * k), pu * 1.2, { standoff: pu * 0.6 });
        // One continuous journal from the breech to the exposed end cap.
        // The cylinder origin is its inner end on both sides of the bed.
        const axis = s > 0 ? 'z' : '-z';
        t.cyl(kit.mech,.271*k,.305*k,1.34*kz,[ax,ayy,s*.853*kz],axis,16);
        t.cylb(kit.armor2,.441*k,.41*kz,.052*k,[ax,ayy,s*2.035*kz],axis,20);
        t.cylb(kit.joint,.329*k,.057*kz,.017*k,[ax,ayy,s*2.438*kz],axis,20);
        t.cylb(kit.mech,.269*k,.046*kz,.011*k,[ax,ayy,s*2.485*kz],axis,16);
        t.cyl(kit.fitting,.153*k,.132*k,.059*kz,[ax,ayy,s*2.522*kz],axis,8);
        if (fine) for(let n=0;n<8;n++) {
          const a=n*Math.PI/4;
          t.cyl(kit.steel,.028*k,.024*k,.032*kz,[ax+Math.cos(a)*.291*k,ayy+Math.sin(a)*.291*k,s*2.489*kz],axis,6);
        }
        // cheek foot onto the keel flank (a sloped buttress)
        block(t, kit.armor2, ax - 0.3 * kx, hy + 0.1 * k, s * 1.85 * kz, 2.2 * kx, 1.2 * kz, yK - hy - 0.55 * k, { top: [0.9, 0.55], shift: [0, s * 0.45 * kz], ch: 0.15 * k });
        piston(t, kit, [ax - 1.3 * kx, hy + 0.3 * k, s * 1.4 * kz], [ax - 0.9 * kx, yK + 0.4 * k, s * 1.969 * kz], 0.11 * k, 0.55, fine);
      });
    }
    // counterweight tail: stepped armour blocks, radiator fins, twin thrusters, grille
    block(t, kit.armor, -5.2 * kx, hy - 0.2 * k, 0, 1.3 * kx, 2.3 * kz, yK - hy + 0.4 * k, { top: [0.75, 0.9], shift: [0.15 * kx, 0], ch: 0.25 * k, bev: 0.05 * k, bot: 0.15 * k });
    both((s) => {
      for (let i = 0; i < 3; i++) t.box(kit.mech, 0.8 * kx, 0.7 * k, 0.07 * kz, -4.6 * kx + i * 0.15 * kx, yK + 0.15 * k, s * (0.35 + i * 0.25) * kz, 0.01, [0.4 * s, 0, 0]);
      xPrism(t, kit.mech, 8, [[-5.6 * kx, 0.36 * k, 0.36 * k], [-6.0 * kx, 0.42 * k, 0.42 * k]], [hy + 0.3 * k, s * 0.75 * kz]);
      t.cyl(kit.hot, 0.32 * k, 0.32 * k, 0.04, [-6.02 * kx, hy + 0.3 * k, s * 0.75 * kz], '-x', 10);
    });
    glowGrille(t, kit, -5.9 * kx, yK - 0.15 * k, 0, 0.9 * kz, 0.45 * k, 2, -1);

    // The traveling rail bed is open between the recoil slides. Keep
    // the power packs low and the command cabin above the breech line.
    both(s => {
      // The rear of each recoil beam runs into a clamped accumulator
      // under a split heat shield, venting above the rear road wheels.
      const root: V3 = [0,hy,s*1.892*kz], scale: V3 = [kx,k,s*kz];
      weldedPlate(t,kit.mech,root,scale,[
        [-6.01,.168,.832,.48,-.331],[-5.437,-.093,1.354,.816,-.166],
        [-3.503,-.094,1.422,.837],[-2.47,.195,1.089,.586],
      ]);
      weldedPlate(t,kit.armor,root,scale,[
        [-5.816,.621,1.363,.594,-.237],[-4.935,.73,1.877,.806,-.012],
        [-3.937,.713,1.82,.839],[-2.761,.757,1.342,.738],[-2.357,.797,1.129,.39],
      ]);
      intercooler(t,kit,-4.457*kx,hy+1.766*k,s*1.929*kz,1.897*kx,1.05*kz,.304*k,true);
      const z=s*2.689*kz;
      t.cylb(kit.joint,.337*k,2.651*kx,.083*k,[-5.594*kx,hy+.854*k,z],'x',24);
      for(const x of [-5.34,-4.782,-3.758,-3.305]) {
        t.cylb(kit.armor2,.39*k,.174*kx,.033*k,[x*kx,hy+.854*k,z],'x',16);
      }
      pipeRun(t,kit,[[-4.91*kx,hy+1.142*k,z],[-4.91*kx,hy+1.412*k,z],
        [-2.951*kx,hy+1.412*k,z],[-.674*kx,hy+.992*k,s*2.468*kz]],.087*k,kit.metal);
      if(fine) handrail(t,kit,[[-5.246*kx,hy+1.93*k,s*2.313*kz],
        [-4.293*kx,hy+2.053*k,s*2.404*kz],[-3.22*kx,hy+1.714*k,s*2.394*kz]],.029*k,.31*k);
      // Continuous longitudinal load members terminate in two sloped
      // glacis forks. Each cover panel is sized to one service bay.
      mantle(t,kit.mech,[[-3.1,.69,1.93,.46,.49],[-1.86,.81,2.09,.51,.53],
        [1.9,.69,2.01,.49,.49],[4.99,.57,2.18,.42,.44],[6.41,.21,2.522,.22,.326],[7.427,.242,2.196,.144,.164]],k,hy,s);
      for (let j=0;j<5;j++) {
        const x=-2.56+j*1.55, z0=2.08-.042*j;
        block(t,kit.armor,x*k,hy+.42*k,s*z0*k,1.514*k,1.079*k,(.96-.061*j)*k,
          {top:[.93,.73],shift:[-.043*k,-s*.083*k],ch:.106*k,bev:.048*k,bot:.11*k});
        if (fine) {
          const top=hy+(1.38-.061*j)*k;
          t.box(kit.armor2,1.01*k,.046*k,.51*k,x*k,top,s*(z0-.08)*k,.018*k);
          for(const end of [-1,1]) t.box(kit.fitting,.062*k,.051*k,.26*k,(x+.45*end)*k,top+.029*k,s*z0*k,.01*k);
        }
      }
      // The two range baselines extend along the open rail jaws.
      weldedPlate(t,kit.armor,root,scale,[
        [4.212,.149,1.16,.459],[4.767,.153,1.192,.581,.222],
        [5.842,.104,.946,.534,.572],[6.709,.081,.713,.419,.641],[7.57,.179,.354,.176,.281],
      ]);
      sight(t,kit,[5.71*kx,hy+.88*k,s*2.409*kz],.713*k,kit.armor2);
      piston(t,kit,[2.279*kx,hy+.665*k,s*2.456*kz],[5.618*kx,hy+.429*k,s*2.876*kz],.129*k,.521,fine);
      if (fine) recessPanel(t,kit,frame([4.976*kx,hy+1.135*k,s*2.104*kz],[.254,1,0]),
        .814*kx,.551*kz,.073*k,{slats:5});
      piston(t,kit,[-2.9*k,hy+1.06*k,s*1.39*k],[5.25*k,hy+.62*k,s*1.904*k],.124*k,.66,fine);
    });
    // ---- command tower behind the breech: a slim swept plated tower, visor band forward, the medium on its roof
    const TP: P2[] = [[0.8 * kx, 0], [0.45 * kx, 0.85 * kz], [-0.75 * kx, 0.95 * kz], [-0.95 * kx, 0.5 * kz], [-0.95 * kx, -0.5 * kz], [-0.75 * kx, -0.95 * kz], [0.45 * kx, -0.85 * kz]];
    planLoftT(t, kit.armor, TP, [[yK - 0.05, 1.0], [yK + 1.2 * k, 0.96, -0.1 * kx], [tTop - 0.3 * k, 0.86, -0.18 * kx], [tTop, 0.78, -0.2 * kx]], [tx, 0]);
    both((s) => {
      armorPlate(t, kit, kit.shell, frame([tx + 0.1 * kx, yK + 1.0 * k, s * 0.92 * kz], [0.2, 0, s], [1, 0, 0]), rectP(1.3 * kx, 1.4 * k, 0.12 * k), pu * 1.2, { standoff: pu * 0.6 });
      glow(t, kit, tx + 0.62 * kx, tTop - 0.75 * k, s * 0.32 * kz, 0.08 * k, 0.12 * k, 0.5 * kz, [0, s * 0.6, 0]);
    });
    t.box(kit.glass, 0.06 * k, 0.16 * k, 1.0 * kz, tx + 0.66 * kx, tTop - 0.55 * k, 0, 0.01, [0, 0, -0.5]);
    armorPlate(t, kit, kit.armor2, frame([tx + 0.35 * kx, tTop - 0.2 * k, 0], [0.5, 1, 0], [1, 0, 0]), trapP(0.7 * kx, 1.2 * kz, 1.5 * kz, 0.1 * k), pu, { standoff: pu * 0.4 });
    if (!armed(1)) {
      sensorDome(t, kit, tx - 0.2 * kx, tTop - 0.02, 0, 0.4 * k);
    }
    // The lattice braces simplify away at tactical distances. Carry the
    // radar bar on a continuous load-bearing telescopic post as well.
    t.cylb(kit.armor2,.133*k,.537*k,.023*k,[tx-.75*kx,tTop-.298*k,-.55*kz],'y',10);
    t.cylb(kit.joint,.073*k,1.54*k,.014*k,[tx-.75*kx,tTop+.094*k,-.55*kz],'y',10);
    latticeMast(t, kit, tx - 0.75 * kx, tTop - 0.2 * k, -0.55 * kz, 1.8 * k, 0.13 * k, 0.3);
    director(t, kit, tx - 0.82 * kx, tTop - 0.17 * k, 0.55 * kz, 0.39 * k);
    octStack(t, kit, tx - 1.0 * kx, yK + 0.4 * k, 0.75 * kz, 0.18 * k, 1.5 * k, [0, 0, 1]);
    for (const dy of [0, 0.4]) stowBox(t, kit, frame([tx - 0.3 * kx, yK + dy * k, -1.15 * kz], [0, 0, -1], [1, 0, 0]), 0.6 * kx, 0.25 * k, 0.4 * k, kit.shell);
    if (fine) cableBundle(t, kit, [tx + 0.6 * kx, yK + 0.5 * k, 0.6 * kz], [base(0)[0] - 2.5 * kx, yK + 0.15 * k, 0.75 * kz], 0.04 * k, [0, 1, 0], 3, 0.1);
    recessPanel(t, kit, frame([tx - 0.97 * kx, yK + 1.2 * k, 0], [-1, 0, 0], [0, 0, 1]), 1.0 * kz, 1.1 * k, 0.08 * k, { slats: 4 });
  };

  let hips: Hip[] | undefined;
  if (biped) hips = ([-1, 1] as const).map((s) => ({ p: [hx, stance.hipY, s * 1.45 * kz] as V3, side: s, t: stance.thick * 1.25, foot: [hx + 0.2 * kx, 0, s * 1.8 * kz] as V3, phase: s > 0 ? Math.PI : 0 }));
  const at: V3 = [hx, hy, 0];
  if (!heroM) keel(b, (i) => c.mounts.some((m) => m.i === i && m.mod.kind === 'weapon'));
  const toYaw = (p: V3): V3 => [p[0] - at[0], p[1] - at[1], p[2] - at[2]];
  return {
    deckAt: (x, z) => (x > -4.5 * kx && x < 2.5 * kx && Math.abs(z) < 1.0 * kz ? yK : -1), top: tTop + 1.5 * k, custom: true, dressed: true, hips, lift,
    seat: (m: MountSpec) => {
      if (m === heroM) return { y: hy, socket: true };
      if (m.mod.kind === 'weapon') return { y: base(m.i)[1], socket: true };
      // a utility rides the static carriage: a bracket off the slewing ring
      // (under the keel's sweep: slung off the back of the hip block, or on the carriage deck)
      const y = biped ? stance.hipY - 0.75 * k : hy - 0.35 * k;
      beam(b, kit.mech, [hx, y - 0.25 * k, 0], [m.x, y - 0.25 * k, m.z], 0.35 * k, 0.3 * k);
      block(b, kit.armor2, m.x, y - 0.55 * k, m.z, m.r * 1.6, m.r * 1.6, 0.55 * k, { ch: m.r * 0.3 });
      collar(b, kit, m.x, y, m.z, m.r, y - 0.05 * k, 12);
      return { y, socket: true };
    },
    torso: heroM ? (t, { heroR }) => {
      keel(shiftTo(t, at), ts.armed);
      return { hp: torsoHP(ts, (i) => toYaw(base(i)), heroR), at };
    } : undefined,
  };
}

registerChassis('lance', lance);
registerTorso('lance');
