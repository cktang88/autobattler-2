import { director, intercooler } from './field-kit.ts';
import { mantle } from './capital.ts';
// Armored carriers. Dimensions in each turret frame are tied to mountgeo.ts.
// Mechanical details on the fixed chassis sit below the rotating stations.
import * as THREE from 'three';
import { aim, Bld, strutGeo, type MatLike, type V3 } from '../geo.ts';
import type { Kit } from '../materials.ts';
import { registerChassis, registerTorso, type ChassisCtx, type ChassisOut, type Hip, type MountSpec } from './registry.ts';
import { MODULE_BY_ID } from '../../../shared/parts.ts';
import { PART_REST } from '../../../shared/mountgeo.ts';
import { beam, block, both, collar, glow } from './shapes.ts';
import {
  armorPlate, cableBundle, cagedLamp, crewHatch, exhaustBox, fineFor, frame, frameLimb, hose, jointDrum, piston, plateStack, recessPanel,
  rectP, trapP, antenna, smokeLaunchers,
} from './hs-kit.ts';
import { boneFrame, claw, limbSegs, limbShell } from './hs-kit-organic.ts';
import { grille, ringSeat } from './hs-kit-vehicles.ts';
import { torsoSlots } from './torso-kit.ts';

// A recessed driving camera under an overhanging rain shield. The lower
// band is structural, with narrow exposed optical ports behind it.
function camera(b: Bld, kit: Kit, x: number, y: number, z: number, w: number): void {
  b.box(kit.joint,.14*w,.34*w,w,x+.043*w,y,z,.031*w);
  b.box(kit.armor,.263*w,.082*w,1.08*w,x+.074*w,y+.176*w,z,.023*w);
  for (const side of [-1,1]) {
    b.cylb(kit.metal,.132*w,.062*w,.011*w,[x+.099*w,y,z+side*.211*w],'x',16);
    b.cyl(kit.glass,.094*w,.094*w,.018*w,[x+.161*w,y,z+side*.211*w],'x',16);
  }
}

// ---- shared shape helpers ---------------------------------------------------------------------------------------------

/** superellipse ring in the XZ plane at height y: front half-length rxF, rear half-length rxB, half-width rz */
export function planRing(cx: number, y: number, cz: number, rxF: number, rxB: number, rz: number, n = 12, pw = 2.4, prow = false): V3[] {
  const out: V3[] = [];
  const e = 2 / pw;
  for (let i = 0; i < n; i++) {
    // half-step offset: a flat facet faces forward (reads as a plate); prow = a vertex points forward instead
    const a = ((i + (prow ? 0 : 0.5)) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const x = Math.sign(c) * Math.pow(Math.abs(c), e) * (c > 0 ? rxF : rxB);
    out.push([cx + x, y, cz - Math.sign(s) * Math.pow(Math.abs(s), e) * rz]);
  }
  return out;
}

/** Shell: a loft of plan rings. levels = [y, scale, dx?]; scale shrinks the ring about its centre (dx shifts it). */
export function shell(b: Bld, mat: MatLike, cx: number, cz: number, rxF: number, rxB: number, rz: number, levels: [number, number, number?][], n = 12, pw = 2.4, prow = false): void {
  b.loft(mat, levels.map(([y, k, dx]) => planRing(cx + (dx ?? 0), y, cz, rxF * k, rxB * k, rz * k, n, pw, prow)));
}

/** cheap unbevelled box (12 tris) for tiny parts: glow chips, fins, strips */
export function tbox(b: Bld, mat: MatLike, w: number, h: number, d: number, x: number, y: number, z: number, rot?: V3): void {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0])));
  b.g(new THREE.BoxGeometry(w, h, d), mat, m.setPosition(x, y, z));
}
/** cheap unbevelled beam from a to c (w across, h along up) */
export function tbeam(b: Bld, mat: MatLike, a: V3, c: V3, w: number, h: number, up: V3 = [0, 1, 0]): void {
  const d: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  b.g(new THREE.BoxGeometry(w, h, len).translate(0, 0, len / 2), mat, aim(a, d, up));
}

/** slim wrist ring a turret sits in on an arm / fist housing (a full collar reads as a plate stuck on the arm) */
export function wristRing(b: Bld, kit: Kit, x: number, y: number, z: number, r: number, seg = 12): number {
  // Bearing is inside the receiver. A full-width turret race overhangs the wrist.
  b.cylb(kit.joint, r * 0.51, r * 0.18, r * 0.037, [x, y - r * 0.14, z], 'y', seg);
  b.cylb(kit.mech, r * 0.58, r * 0.087, r * 0.021, [x, y - r * 0.074, z], 'y', seg);
  return y + r * 0.04;
}

export const isMelee = (m?: MountSpec) => !!m && (m.mod.category === 'melee' || m.mod.projectile === 'melee');

export interface ArmOpts {
  /** arm thickness */
  t: number;
  /** wrist housing length / width / height */
  podL: number; podW: number; podH: number;
  /** jaw prongs ahead of the housing (melee tools read as claws) */
  jaw?: boolean;
  /** shoulder drum radius factor */
  drum?: number;
}

/**
 * Hard-surface manipulator arm (chassis/hs-kit.ts): shoulder joint drum, a dark twin-strut upper arm under an armour
 * shell, a hydraulic ram under it, elbow drum, twin-strut forearm under a second shell, and a wrist housing (dark core,
 * armour lid the weapon seats on, outer cheek plate, team glow) at wr (pod centre, bottom at wr[1]). Melee tools get an
 * open jaw (two hooked prongs); guns get a knuckle cuff. organic: chitin shells (limbShell) and sinew cables instead of
 * the flat plates and the ram. Returns the housing top height (the weapon seat).
 */
export function reachArmHS(b: Bld, kit: Kit, side: number, sh: V3, el: V3, wr: V3, o: ArmOpts & { fine?: boolean; organic?: boolean }): number {
  const { t, podL, podW, podH } = o;
  const fine = o.fine ?? true;
  const dr = t * (o.drum ?? 1.2);
  jointDrum(b, kit, sh, dr, t * 1.6, 'z');
  // upper arm: skeleton + shell (+ ram underneath)
  frameLimb(b, kit, sh, el, t * 0.26, [t * 0.36, 0, 0]);
  const ua = boneFrame(sh, el, [0, 1, 0]);
  const lu = Math.hypot(el[0] - sh[0], el[1] - sh[1], el[2] - sh[2]);
  if (o.organic) {
    limbShell(b, kit.armor, lu * 0.12, lu * 0.9, t * 0.9, t * 0.4, t * 0.3, t * 0.22, { m: ua, tp: 0.8 });
    cableBundle(b, kit, [sh[0] + t * 0.3, sh[1] - t * 0.7, sh[2]], [el[0], el[1] - t * 0.6, el[2]], t * 0.09, [1, 0, 0], 1, 0.06);
  } else {
    armorPlate(b, kit, kit.armor, ua.clone().multiply(new THREE.Matrix4().makeTranslation(0, t * 0.32, lu * 0.5)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)), trapP(lu * 0.72, t * 1.25, t * 1.5, t * 0.2), t * 0.2, { standoff: t * 0.08 });
    piston(b, kit, [sh[0] + t * 0.3, sh[1] - t * 0.75, sh[2]], [el[0] - t * 0.2, el[1] - t * 0.65, el[2]], t * 0.2, 0.55, fine);
  }
  // elbow: plain drum with a dark hub (the shoulder carries the full joint drum)
  b.cylb(kit.joint, t * 0.85, t * 1.4, t * 0.1, [el[0], el[1], el[2] - t * 0.7], 'z', 10);
  b.cyl(kit.mech, t * 0.5, t * 0.5, t * 1.6, [el[0], el[1], el[2] - t * 0.8], 'z', 6);
  // forearm down to the wrist
  const wt: V3 = [wr[0] - podL * 0.3, wr[1] + podH * 0.5, wr[2]];
  frameLimb(b, kit, el, wt, t * 0.24, [t * 0.32, 0, 0]);
  const fa = boneFrame(el, wt, [1, 0.6, 0]);
  const lf = Math.hypot(wt[0] - el[0], wt[1] - el[1], wt[2] - el[2]);
  if (o.organic) limbSegs(b, [kit.armor2, kit.armor], lf * 0.08, lf * 0.86, 2, t * 0.85, t * 0.36, t * 0.3, t * 0.2, 0.8, 3, fa);
  else armorPlate(b, kit, kit.armor2, fa.clone().multiply(new THREE.Matrix4().makeTranslation(0, t * 0.3, lf * 0.48)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)), trapP(lf * 0.74, t * 1.0, t * 1.3, t * 0.18), t * 0.18, { standoff: t * 0.08 });
  // wrist housing: dark core, armour lid, outer cheek plate, glow strip
  block(b, kit.mech, wr[0], wr[1], wr[2], podL * 0.92, podW * 0.82, podH * 0.74, { top: [0.9, 0.9], ch: podW * 0.14, bev: podH * 0.05 });
  const lid = wr[1] + podH * 0.74;
  const lt = podH * 0.14, ls = podH * 0.04;
  armorPlate(b, kit, kit.armor, frame([wr[0] - podL * 0.02, lid, wr[2]], [0, 1, 0], [1, 0, 0]), trapP(podL, podW * 0.8, podW, podW * 0.14), lt, { standoff: ls, gap: podW * 0.06 });
  armorPlate(b, kit, kit.armor2, frame([wr[0] - podL * 0.04, wr[1] + podH * 0.4, wr[2] + side * podW * 0.41], [0, 0, side], [1, 0, 0]), rectP(podL * 0.8, podH * 0.5, podH * 0.08), podH * 0.1, { standoff: podH * 0.03 });
  glow(b, kit, wr[0] + podL * 0.08, wr[1] + podH * 0.2, wr[2] + side * podW * 0.47, podL * 0.34, podH * 0.05, podW * 0.04);
  if (o.jaw) {
    // open jaw: two heavy hooked prongs ahead of the fist, upper and lower, a ram between them
    for (const dy of [-1, 1]) {
      const a: V3 = [wr[0] + podL * 0.4, wr[1] + podH * (0.45 + dy * 0.22), wr[2]];
      const k: V3 = [wr[0] + podL * 0.8, wr[1] + podH * (0.45 + dy * 0.55), wr[2] + side * podW * 0.08];
      const tip: V3 = [wr[0] + podL * 1.05, wr[1] + podH * (0.45 + dy * 0.2), wr[2] + side * podW * 0.1];
      b.g(strutGeo(a, k, podH * 0.16, podH * 0.13, 5), kit.mech);
      claw(b, kit.joint, k, [k[0] + podL * 0.12, k[1] - dy * podH * 0.05, k[2]], tip, podH * 0.12);
      armorPlate(b, kit, kit.armor2, boneFrame(a, k, [0, dy, 0]).multiply(new THREE.Matrix4().makeTranslation(0, podH * 0.1, podL * 0.2)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)), trapP(podL * 0.36, podH * 0.24, podH * 0.34, podH * 0.05), podH * 0.06, { standoff: podH * 0.02, back: null });
    }
    piston(b, kit, [wr[0] + podL * 0.3, wr[1] + podH * 0.45, wr[2] - side * podW * 0.3], [wr[0] + podL * 0.62, wr[1] + podH * 0.78, wr[2] - side * podW * 0.2], podH * 0.07, 0.55, fine);
  } else {
    // knuckle cuff: a sloped armour plate over the fist nose on a dark bracket
    block(b, kit.mech, wr[0] + podL * 0.44, wr[1] + podH * 0.08, wr[2], podL * 0.14, podW * 0.8, podH * 0.62, { ch: podW * 0.1 });
    armorPlate(b, kit, kit.armor, frame([wr[0] + podL * 0.52, wr[1] + podH * 0.4, wr[2]], [1, 0.35, 0], [0, 0, 1]), rectP(podW * 0.86, podH * 0.62, podH * 0.1), podH * 0.1, { standoff: podH * 0.02 });
  }
  return lid + ls + lt;
}

// ---- Bunker Crawler ---------------------------------------------------------------------------------------------------

const pbox = tbox;
function bunkerCrawler(c: ChassisCtx): ChassisOut {
  // Independent lower carriage and traversing twin gun yoke.
  const { b, kit, stance, L, W } = c;
  const k = Math.min(L / 2, W / 3); // authored at art 3 wide x 2 long
  const fine = fineFor(c.S);
  const legged = stance.legs !== null;
  const ts = torsoSlots(c);
  // ---- static lower body: the leg hub (or a dark drive block) and the turret bearing
  const ax = -0.16 * k; // twist pivot under the light slot (that mount stays on the pivot axis)
  let P: number, hips: Hip[] | undefined;
  if (legged) {
    const hy = stance.hipY, t = stance.thick;
    block(b, kit.mech, -0.2 * k, hy - t * 1.4, 0, 1.0 * k, 1.1 * k, t * 2.4, { top: [0.86, 0.86], ch: 0.22 * k, bev: 0.02 * k, bot: 0.03 * k });
    b.cyl(kit.plasma, 0.14 * k, 0.1 * k, 0.04 * k, [-0.2 * k, hy - t * 1.4 - 0.035 * k, 0], 'y', 10);
    hips = [];
    for (const [hx, fx, fz, ph] of [[0.08, 0.45, 1.5, 0], [-0.5, -1.0, 1.4, Math.PI]] as [number, number, number, number][]) for (const s of [-1, 1] as const) {
      const p: V3 = [hx * k, hy + 0.04 * k, s * 0.5 * k];
      hips.push({ p, side: s, t, foot: [fx * k, 0, s * fz * k], phase: ph + (s > 0 ? Math.PI : 0) });
      block(b, kit.armor, hx * k, hy - t * 1.1, s * 0.48 * k, 0.26 * k, 0.2 * k, t * 2.3, { top: [0.8, 0.85], ch: 0.05 * k, bev: 0.012 * k });
      pbox(b, kit.glow, 0.14 * k, 0.02 * k, 0.012 * k, hx * k, hy + t * 0.6, s * 0.585 * k);
    }
    P = hy + t * 1.0 + 0.08 * k;
  } else {
    const wi = Math.min(stance.wi, 1.1 * k);
    P = Math.max(stance.y0 + 0.3 * k, stance.yt + 0.06 * k);
    block(b, kit.mech, -0.1 * k, stance.y0 - 0.02, 0, 1.6 * k, wi * 2, P - 0.02 * k - stance.y0 + 0.02, { top: [0.9, 0.9], ch: 0.2 * k, bev: 0.02 * k, bot: 0.02 * k });
    both((s) => pbox(b, kit.glow, 1.0 * k, 0.025 * k, 0.012 * k, -0.1 * k, P - 0.12 * k, s * (wi + 0.002)));
  }
  b.cylb(kit.joint, 0.5 * k, 0.05 * k, 0.01 * k, [ax, P - 0.06 * k, 0], 'y', 16);

  // ---- the gun cradle; frame origin on the pivot, +x forward
  const gx = 0.86 * k, gz = 1.02 * k, GY = 0.42 * k; // sponson stations (main gun trunnion height GY)
  const crest = 0.96 * k;
  const station = (i: number): V3 => (i === 2 ? [-0.1 * k, crest - 0.06 * k, 0] : [gx, GY, (i === 0 ? -1 : 1) * gz]);
  const build = (t: Bld, heroR: number, podR: number[]): V3[] => {
    const rOf = (i: number) => (i === ts.hero ? heroR : podR[ts.pods.indexOf(i)] ?? 0.75 * k / 2);
    t.cylb(kit.mech, 0.46 * k, 0.06 * k, 0.012 * k, [0, -0.02 * k, 0], 'y', 16);
    // An armored ammunition bustle projects behind the transverse gun beam.
    // Feed covers stop short of each receiver to expose its recoil slide.
    mantle(t, kit.armor2, [[-1.43,.34,0,.24,.66],[-1.16,.43,0,.39,.92],
      [-.52,.44,0,.42,.96],[.15,.39,0,.34,.8],[1.03,.23,0,.18,.39]], k);
    mantle(t, kit.armor, [[-.91,.73,0,.105,.5],[-.57,.84,0,.12,.62],
      [.18,.81,0,.135,.49],[.61,.51,0,.115,.35],[.91,.4,0,.072,.29]], k);
    // Set the screened rangefinder between the two guns under a
    // raised brow. The trunnion guards stop behind its field of view.
    block(t,kit.mech,.455*k,.586*k,0,.516*k,.79*k,.238*k,
      {ch:.09*k,top:[.77,.826],shift:[-.062*k,0],bev:.023*k});
    camera(t,kit,.711*k,.695*k,0,.488*k);
    grille(t,kit,frame([-.814*k,.89*k,0],[-.158,1,0]),.486*k,.65*k,.046*k,6);
    antenna(t,kit,-.892*k,.901*k,-.231*k,.665*k,.018*k,[-.238,0,0]);
    grille(t,kit,frame([1.03*k,.223*k,0],[1,0,0],[0,0,1]),.491*k,.194*k,.052*k,3);
    block(t,kit.mech, .28*k,.02*k,0,.76*k,2.62*k,.28*k,{ ch:.092*k,top:[.87,.91] });
    recessPanel(t,kit,frame([-1.43*k,.36*k,0],[-1,0,0],[0,0,1]),.82*k,.32*k,.029*k,{slats:6});
    if (!c.design.mounts[2]) director(t, kit, -.1*k, crest-.03*k, 0, .203*k);
    else t.cylb(kit.joint,.29*k,.103*k,.016*k,[-.1*k,crest-.105*k,0],'y',24);
    for (const i of [0,1]) {
      const s = i ? 1 : -1, z = s*gz, r = ts.armed(i) ? rOf(i) : .42*k;
      const saddle = GY - .36*r;
      mantle(t,kit.armor,[[-1.21,.36,.69,.23,.33],[-.9,.47,.85,.34,.37],
        [-.33,.46,.91,.35,.39],[.26,.23,1,.21,.38],[.52,.1,1.02,.115,.35]],k,0,s);
      smokeLaunchers(t,kit,frame([-.431*k,.766*k,1.125*s*k],[0,1,.502*s],[.817,0,s]),3,.057*k);
      block(t,kit.armor2,-1.207*k,.278*k,.657*s*k,.502*k,.451*k,.425*k,
        {ch:.084*k,top:[.89,.813],shift:[.074*k,0],bev:.025*k});
      intercooler(t,kit,-.711*k,.771*k,.864*s*k,.75*k,.439*k,.108*k,true);
      block(t,kit.mech,gx-.16*k,saddle-.2*k,z,1.35*k,1.48*r,.203*k,
        {top:[.96,.88],ch:.16*k,bot:.046*k,bev:.017*k});
      // Tapered recoil guards replace the projecting hooks.
      const out=1.02+.72*r/k;
      mantle(t,kit.armor2,[[-.38,.26,1.17,.176,.155],[.26,.255,out,.247,.119],
        [1.07,.192,out,.173,.091],[1.62,.107,out-.1,.097,.062]],k,0,s);
      piston(t,kit,[-.35*k,.53*k,s*1.215*k],[.845*k,.31*k,s*(out+.05)*k],.07*k,.62,fine);
      if (ts.armed(i)) {
        collar(t,kit,gx,saddle,z,r,saddle-.043*k,24);
        if (i === ts.hero) t.cylb(kit.mech,r*.69,.32*r,.028*k,[gx,saddle,z],'y',24);
      } else {
        block(t,kit.armor,gx,.27*k,z,.94*k,.674*k,.35*k,{top:[.71,.86],shift:[-.13*k,0],ch:.09*k});
        if (!c.design.mounts[i]) intercooler(t,kit,gx-.13*k,.61*k,z,.59*k,.4*k,.106*k);
      }
    }
    // Telescoping side bulwarks leave a protected trough for each
    // recoil carriage, with the outboard ram anchored at the feed end.
    both(s => {
      const pos = (x:number,y:number,z:number): V3 => [x*k,y*k,s*z*k];
      mantle(t,kit.mech,[[-.826,.417,1.067,.196,.211],[-.176,.39,1.324,.292,.245],
        [.324,.32,1.442,.237,.221],[1.257,.202,1.582,.136,.143]],k,0,s);
      mantle(t,kit.armor,[[-.446,.492,1.406,.14,.146],[-.094,.584,1.528,.356,.183],
        [.287,.534,1.633,.412,.211],[.748,.36,1.705,.329,.182],
        [1.402,.209,1.682,.183,.127],[1.563,.11,1.633,.084,.073]],k,0,s);
      armorPlate(t,kit,kit.shell,frame(pos(.529,.513,1.834),[0,.238,s],[1,-.4,0]),
        trapP(.945*k,.574*k,.312*k,.091*k),.079*k);
      jointDrum(t,kit,pos(.238,.358,1.812),.186*k,.171*k,'z');
      piston(t,kit,pos(.261,.288,1.815),pos(1.337,.193,1.747),.068*k,.57,fine);
      if(fine) {
        grille(t,kit,frame(pos(.082,.923,1.559),[0,1,0],[1,0,.244*s]),.346*k,.181*k,.051*k,5);
        cableBundle(t,kit,pos(-.264,.328,1.485),pos(-.915,.426,1.094),.028*k,[0,1,0],3,.13*k);
      }
    });
    const hero = ts.hero >= 0 ? station(ts.hero) : station(0);
    return [hero, ...ts.pods.map((i) => { const p = station(i); return [p[0], p[1] - rOf(i) * 0.36, p[2]] as V3; })];
  };
  const at: V3 = [ax, P, 0];
  if (ts.hero < 0) {
    const tb = new Bld(), g = new THREE.Group();
    g.position.set(...at);
    build(tb, 0.375 * k, []);
    tb.mount(g);
    c.body.add(g);
  }
  const top = P + crest;
  return {
    deckAt: (x, z) => (Math.hypot(x - ax, z) < 0.5 * k ? P : -1), top, hips, custom: true, dressed: true,
    seat: (m) => {
      if (m.i === ts.hero) return { y: P, socket: true };
      if (Math.abs(m.z) < 0.3 * k) return { y: ringSeat(b, kit, m, top + 0.01 * k, 0.012 * k, 12), socket: true };
      const y = P + GY + 0.2 * k;
      collar(b, kit, m.x, y, m.z, m.r, y - 0.06 * k, 12);
      return { y, socket: true };
    },
    torso: ts.hero >= 0 ? (t, r) => ({ hp: build(t, r.heroR, r.podR), at }) : undefined,
  };
}

// ---- Tailgun Crawler ----------------------------------------------------------------------------------------------------

// ---- Tailgun Crawler
function tailgunCrawler(c: ChassisCtx): ChassisOut {
  const { b, kit, stance, L, W } = c;
  const u = Math.min(W / 3, L / 5); // authored for 3 x 5 (art 3 x 4)
  const fine = fineFor(c.S);
  const legged = stance.legs !== null;
  const by = legged ? stance.hipY + 0.04 * u : Math.max(stance.y0 + 0.22 * u, stance.yt);
  // Offset rear gun pit over a reinforced bogie. The starboard power
  // pack fills out the other half of the hull and balances the gun.
  const tail = c.mounts.find(m => m.x < -.8*u);
  const tx = tail?.x ?? -1.54*u, tz = tail?.z ?? -.8*u, tr = tail?.r ?? .48*u;
  const cradleY = by + 1.06*u;
  mantle(b,kit.mech,[[-2.19,.14,0,.32,1.02],[-1.43,.17,0,.46,1.32],
    [.75,.13,0,.41,1.17],[1.334,.073,0,.247,.543],[1.687,.027,0,.141,.287]],u,by);
  mantle(b,kit.armor,[[-1.4,.44,0,.21,.68],[-.34,.58,0,.31,.81],
    [.67,.55,0,.299,.76],[1.17,.415,0,.227,.71],[1.724,.138,0,.119,.284]],u,by);
  mantle(b,kit.armor2,[[-2.18,.347,.65,.29,.59],[-1.79,.451,.74,.391,.611],
    [-.78,.472,.74,.405,.605],[-.285,.301,.81,.225,.485]],u,by);
  intercooler(b,kit,-1.331*u,by+.81*u,.769*u,1.43*u,.806*u,.169*u,true);
  for (const z of [.511,.905]) {
    b.cylb(kit.metal,.141*u,.39*u,.021*u,[-2.349*u,by+.42*u,z*u],'x',18);
    b.cyl(kit.joint,.111*u,.111*u,.415*u,[-2.363*u,by+.42*u,z*u],'x',18);
  }
  block(b,kit.armor2,tx+.19*u,by+.13*u,tz,2.12*u,1.54*u,.83*u,
    {top:[.73,.79],shift:[-.164*u,0],ch:.23*u,bot:.13*u,bev:.045*u});
  b.cylb(kit.mech,tr*.91,.171*u,.03*u,[tx,cradleY-.2*u,tz],'y',32);
  if (!tail) director(b,kit,tx,cradleY-.031*u,tz,.216*u);
  const arms = c.mounts.filter(m => m.x > u);
  const podTop = new Map<MountSpec, number>();
  both(s => {
    const m = arms.find(q => Math.sign(q.z) === s);
    const mx=m?.x ?? 1.83*u, mz=m?.z ?? s*.99*u, r=m?.r ?? .39*u;
    // Box spars carry the forward remote stations outboard of the glacis.
    mantle(b,kit.armor2,[[-.86,.21,.963,.19,.36],[-.19,.373,.963,.31,.43],
      [.75,.357,1.041,.34,.441],[1.27,.161,1.066,.261,.292],
      [1.94,.092,1.01,.223,.428],[2.354,.013,.939,.139,.307]],u,by,s);
    piston(b,kit,[-.79*u,by+.291*u,s*1.27*u],[1.72*u,by+.138*u,s*1.391*u],.097*u,.59,fine);
    for (const x of [-.35,.169,.688]) {
      armorPlate(b,kit,kit.armor,frame([x*u,by+.41*u,1.36*s*u],[0,.42,s],[1,0,0]),
        trapP(.49*u,.29*u,.38*u,.055*u),.086*u);
    }
    const top=by+.323*u;
    b.cylb(kit.mech,r*.846,.159*u,.026*u,[mx,top-.157*u,mz],'y',20);
    if(m) podTop.set(m,top);
    else block(b,kit.armor,mx,top,mz,.82*u,.645*u,.217*u,{top:[.6,.7],shift:[-.11*u,0],ch:.123*u});
  });
  // A deep cutout between the driving compartment and the remote
  // stations exposes the steering links below the nose. Forward field
  // batteries ride on the two descending ribs beside the driver's hatch.
  both(s => {
    const pos = (x:number,y:number,z:number): V3 => [x*u,by+y*u,s*z*u];
    mantle(b,kit.armor,[[-.884,.588,.701,.094,.161],[-.462,.679,.763,.253,.238],
      [.114,.726,.882,.216,.212],[.658,.637,.944,.174,.211],[1.332,.321,.956,.089,.119]],u,by,s);
    grille(b,kit,frame(pos(-.146,.918,.826),[0,1,0],[1,0,.206*s]),.581*u,.261*u,.062*u,6);
    mantle(b,kit.armor2,[[.887,.233,1.317,.152,.156],[1.362,.117,1.46,.232,.189],
      [2.129,.062,1.593,.191,.161],[2.846,-.029,1.758,.082,.102]],u,by,s);
    mantle(b,kit.shell,[[1.634,.216,1.511,.084,.139],[2.019,.223,1.615,.122,.153],
      [2.531,.149,1.707,.085,.141],[2.922,.018,1.761,.049,.112]],u,by,s);
    piston(b,kit,pos(1.168,.081,1.572),pos(2.494,.032,1.778),.067*u,.526,fine);
    jointDrum(b,kit,pos(1.304,.093,1.631),.152*u,.148*u,'z');
    if(fine) cagedLamp(b,kit,frame(pos(2.538,.205,1.731),[.314,1,0]),.075*u,true);
  });
  // A raised electronics fairing and twin plenum intakes break the
  // long slope in front of the rear barbette.
  block(b,kit.armor2,-.283*u,by+.749*u,0,1.086*u,.831*u,.3*u,
    {ch:.132*u,top:[.841,.788],shift:[-.071*u,0],bev:.031*u});
  grille(b,kit,frame([-.392*u,by+1.047*u,0],[0,1,0]),.57*u,.452*u,.056*u,6);
  director(b,kit,.617*u,by+.822*u,0,.237*u);
  antenna(b,kit,-.648*u,by+1.016*u,.244*u,.62*u,.021*u,[-.29,0,0]);
  both(s => {
    smokeLaunchers(b,kit,frame([.206*u,by+.678*u,1.047*s*u],[0,1,.23*s],[1,0,s*.6]),4,.066*u);
    intercooler(b,kit,.811*u,by+.59*u,1.022*s*u,.61*u,.589*u,.184*u);
    cagedLamp(b,kit,frame([2.048*u,by+.252*u,.977*s*u],[0,1,0]),.095*u,fine);
  });
  camera(b,kit,1.687*u,by+.034*u,0,.449*u);
  both(s => {
    // Replaceable wedge panels follow the slope of the driver enclosure.
    armorPlate(b,kit,kit.armor2,frame([1.302*u,by+.517*u,.283*s*u],[.674,1,.213*s]),
      trapP(.649*u,.268*u,.396*u,.049*u),.064*u);
    grille(b,kit,frame([2.354*u,by+.013*u,s*.939*u],[1,0,0],[0,0,1]),
      .381*u,.162*u,.038*u,3);
  });
  let hips: Hip[] | undefined;
  if (legged) {
    hips = [];
    const rows: [number, number, number][] = [[0.55, 1.0, 0], [-0.2, -0.15, Math.PI], [-0.95, -1.7, 0]];
    for (const [hx, fx, ph] of rows) for (const s of [-1, 1] as const) {
      const p: V3 = [hx * u, by - 0.02 * u, s * 0.6 * u];
      hips.push({ p, side: s, t: stance.thick, foot: [fx * u, 0, s * 1.95 * u], phase: ph + (s > 0 ? Math.PI : 0) });
    }
  }
  const deckTop = by + 0.6 * u;
  const deck = (x: number, z: number) => (x > -2 * u && x < 1.6 * u && Math.abs(z) < 0.7 * u ? deckTop : -1);
  return {
    deckAt: deck, top: cradleY, hips, custom: true, dressed: true,
    seat: (m) => {
      const pt = podTop.get(m);
      if (pt !== undefined) return { y: wristRing(b, kit, m.x, pt, m.z, m.r), socket: true };
      if (m === tail) { collar(b, kit, m.x, cradleY, m.z, m.r, cradleY - 0.08 * u, 16); return { y: cradleY, socket: true }; }
      collar(b, kit, m.x, deckTop, m.z, m.r, deckTop - 0.2 * u, 16);
      return { y: deckTop, socket: true };
    },
  };
}

// ---- Saucer Disc --------------------------------------------------------------------------------------------------------

/** turret-ish launch / melee weapons carry their trunnion higher in the housing than guns (weapons3d) */
const TALL_VIS = new Set(['rocketPod', 'missileRack', 'cruise', 'mortar', 'artillery', 'charge']);
const pitchEst = (m: MountSpec) => m.r * (TALL_VIS.has(m.mod.visual ?? '') || isMelee(m) ? 0.62 : 0.38);

/** Saucer gun crown stations (cells, crown frame: origin on the swivel bearing, +x forward). The two medium guns ride
 *  armoured sponsons hung off the crown's flanks, far enough apart that two M housings (1.5 cells) stand side by side
 *  with clear space; the small slot stands on a raised dorsal pylon behind them, high enough to fire over the spine. */
const SAUCER_SP = 0.86, SAUCER_SPY = 0.33, SAUCER_DX = -0.86, SAUCER_DY = 0.7;

function saucerCrown(t: Bld, kit: Kit, fine: boolean, y0: number, heroSt: number, heroR: number, occupied: number[] = []): void {
  const Y = (y: number) => y0 + y;
  const SP = SAUCER_SP, SY = SAUCER_SPY;
  // Solo fit has its own centerline cradle. Remove both side sockets
  // and use their width for armored coolant ducts and recoil buffers.
  if (heroSt >= 0 && occupied.length === 1) {
    mantle(t,kit.mech,[[-1.029,.184,0,.141,.36],[-.64,.181,0,.18,.74],
      [.17,.165,0,.171,.807],[.63,.128,0,.091,.422]],1,y0);
    t.cylb(kit.joint,heroR*.81,.163,.025,[0,Y(.225),0],'y',24);
    both(s => {
      mantle(t,kit.armor2,[[-.908,.274,.457,.18,.234],[-.476,.342,.643,.325,.285],
        [.192,.314,.661,.276,.236],[.728,.188,.577,.123,.166]],1,y0,s);
      mantle(t,kit.armor,[[-.714,.51,.535,.107,.18],[-.431,.555,.618,.192,.233],
        [.061,.529,.689,.168,.196],[.617,.304,.603,.054,.133]],1,y0,s);
      jointDrum(t,kit,[.079,Y(.492),s*.784],.147,.189,'z');
      piston(t,kit,[-.693,Y(.294),s*.792],[.426,Y(.209),s*.823],.051,.58,fine);
      intercooler(t,kit,-.352,Y(.702),s*.625,.437,.253,.084,true);
    });
    camera(t,kit,.64,Y(.142),0,.348);
    return;
  }
  // Compact anti-aircraft carriage, sweeping the two pods on one bearing.
  // The dorsal station doubles as the fire control head when vacant.
  mantle(t,kit.mech,[[-1.124,.248,0,.21,.355],[-.691,.266,0,.259,.48],
    [.065,.22,0,.215,.431],[.875,.173,0,.097,.271]],1,y0);
  mantle(t,kit.armor,[[-1.095,.547,0,.149,.318],[-.855,.531,0,.168,.353],
    [-.419,.463,0,.164,.281],[.158,.332,0,.145,.206],[.793,.233,0,.078,.131]],1,y0);
  camera(t,kit,.875,Y(.173),0,.334);
  block(t,kit.joint,-.081,Y(.037),0,.659,1.941,.22,{ch:.083,bev:.018});
  if(!occupied.includes(2)) director(t,kit,SAUCER_DX,Y(SAUCER_DY-.025),0,.181);
  both(s => {
    const z = s*SP;
    const armed=occupied.includes(s>0 ? 1 : 0);
    mantle(t,kit.armor2,[[-.882,.214,.407,.159,.22],[-.39,.147,.792,.181,.436],
      [.217,.121,.863,.16,.449],[.723,.073,.873,.102,.255]],1,y0,s);
    piston(t,kit,[-.813,Y(.319),s*.381],[-.313,Y(.191),z],.057,.55,fine);
    if (armed) {
      t.cylb(kit.joint,.424,.11,.017,[0,Y(SY-.111),z],'y',24);
    } else {
      // A blank bay carries extra coolant. No drive parts on the moving frame.
      mantle(t,kit.armor,[[-.69,.319,.661,.114,.291],[-.274,.379,.844,.19,.41],
        [.176,.366,.848,.189,.394],[.618,.188,.866,.076,.238]],1,y0,s);
      intercooler(t,kit,-.097,Y(.523),z,.764,.465,.092);
    }
  });
  // the hero's housing base (its own yaw base is dropped in torso mode): a block shaped like a pod's base
  if (heroSt >= 0) {
    const [x, y, z] = heroSt < 2 ? [0, SY, (heroSt ? 1 : -1) * SP] : [SAUCER_DX, SAUCER_DY, 0];
    block(t, kit.mech, x - heroR * 0.06, Y(y), z, heroR * 1.2, heroR * 1.0, heroR * 0.34, { top: [0.86, 0.8], ch: heroR * 0.2, bev: heroR * 0.04 });
  }
}

function saucerDisc(c: ChassisCtx): ChassisOut {
  const { b, kit, stance, L, W, ch } = c;
  const R = (ch.art?.[0] ?? Math.min(L, W)) / 2; // 0.875
  const u = R / 0.875;
  const fine = fineFor(c.S);
  const legged = stance.legs !== null;
  const by = legged ? stance.hipY + 0.26 * u : stance.y0 + 0.2 * u;
  const deckY = by + 0.18 * u;
  // Split armored side rails straddle the lift keel. Keep the barrel path
  // above the rail tops even at broadside, with the same ring on a tripod.
  mantle(b,kit.mech,[[-1.17,0,0,.172,.569],[-.784,.013,0,.242,.71],
    [.255,.004,0,.226,.59],[.633,-.045,0,.119,.332]],u,by);
  both(s=>{
    mantle(b,kit.armor2,[[-1.162,-.03,.661,.152,.244],[-.817,.02,.724,.26,.318],
      [.627,.007,.808,.238,.252],[1.067,.006,.815,.176,.204],[1.548,-.086,.86,.149,.243]],u,by,s);
    mantle(b,kit.armor,[[-.41,.173,.768,.086,.229],[.383,.191,.814,.103,.228],
      [1.043,.19,.808,.068,.182],[1.49,.064,.857,.071,.179]],u,by,s);
    // The lift fans are carried on swept spars behind the gun axis.
    // Their annular shrouds have a real opening around the drive hub.
    const pos = (x:number,y:number,z:number): V3 => [x*u,by+y*u,s*z*u];
    mantle(b,kit.armor,[[-1.329,.106,1.147,.074,.178],[-.914,.128,.979,.182,.274],
      [-.367,.109,.901,.146,.247],[.19,.04,.924,.073,.144]],u,by,s);
    const fx = -1.196*u, fz = 1.545*s*u;
    b.lathe(kit.armor2,[[.294*u,.161*u],[.294*u,-.087*u],[.322*u,-.143*u],[.417*u,-.097*u],
      [.438*u,.062*u],[.394*u,.191*u],[.329*u,.211*u],[.294*u,.161*u]],[fx,by,fz],'y',28);
    b.cyl(kit.joint,.116*u,.129*u,.246*u,[fx,by,fz],'y',16);
    b.cylb(kit.shell,.101*u,.063*u,.014*u,[fx,by+.111*u,fz],'y',18);
    for(let i=0;i<9;i++){
      const a = i*Math.PI*2/9;
      b.box(kit.trim,.231*u,.042*u,.089*u,fx+.208*u*Math.cos(a),by,fz-.208*u*Math.sin(a),0,[.33,a,0]);
    }
    for(const dx of [-.243,.243]) beam(b,kit.mech,[fx,by+.088*u,fz],[fx+dx*u,by+.121*u,fz+.188*s*u],.047*u,.055*u);
    beam(b,kit.mech,[fx,by+.088*u,fz],[fx,by+.145*u,fz-.329*s*u],.058*u,.072*u);
    piston(b,kit,pos(-.841,.078,1.368),pos(.351,.019,1.006),.059*u,.47,fine);
    armorPlate(b,kit,kit.shell,frame(pos(.424,.044,1.028),[0,.29,s],[1,0,-.063*s]),
      trapP(.979*u,.314*u,.22*u,.068*u),.052*u);
    grille(b,kit,frame(pos(.64,.257,.819),[.069,1,0]),.498*u,.226*u,.051*u,6);
    intercooler(b,kit,-.763*u,by+.218*u,s*.707*u,.58*u,.411*u,.089*u,true);
    b.cylb(kit.metal,.135*u,.191*u,.019*u,[-1.24*u,by,s*.655*u],'x',16);
    b.cyl(kit.joint,.112*u,.112*u,.195*u,[-1.249*u,by,s*.655*u],'x',16);
    grille(b,kit,frame([1.548*u,by-.086*u,s*.86*u],[1,0,0],[0,0,1]),.323*u,.19*u,.059*u,4);
    if (fine) cagedLamp(b,kit,frame([1.231*u,by+.191*u,s*.832*u],[0,1,0],[1,0,0]),.067*u,true);
  });
  const hero = c.mounts.filter((m) => m.mod.kind === 'weapon').reduce<MountSpec | undefined>((a, m) => (!a || m.r > a.r ? m : a), undefined);
  const crownY = deckY + Math.max(.212*u, ...c.mounts.filter(m => m.mod.kind !== 'weapon').map(m => .22*u+m.r*1.45));
  b.cylb(kit.armor2,.506*u,crownY-deckY-.034*u,.031*u,[0,deckY-.027*u,0],'y',32);
  b.cylb(kit.joint,.462*u,.076*u,.012*u,[0,crownY-.071*u,0],'y',32);
  let hips: Hip[] | undefined;
  if (legged) {
    // tripod: one leg forward, two swept back, each from an armoured hip housing under the keel
    const t = stance.thick;
    hips = [
      { p: [0.3 * u, by - 0.16 * u, 0.02], side: 1, t, foot: [1.2 * u, 0, 0.05 * u], phase: 0 },
      { p: [-0.18 * u, by - 0.16 * u, -0.28 * u], side: -1, t, foot: [-0.66 * u, 0, -1.12 * u], phase: (Math.PI * 2) / 3 },
      { p: [-0.18 * u, by - 0.16 * u, 0.28 * u], side: 1, t, foot: [-0.66 * u, 0, 1.12 * u], phase: (Math.PI * 4) / 3 },
    ];
    for (const h of hips) {
      b.cylb(kit.mech, t * 1.1, t * 0.9, t * 0.12, [h.p[0], by - 0.2 * u - t * 0.9, h.p[2]], 'y', 8);
      b.cyl(kit.armor2, t * 1.25, t * 1.15, t * 0.2, [h.p[0], by - 0.2 * u - t * 0.3, h.p[2]], 'y', 8);
    }
  }
  // the crown stations: M slots on the sponsons (slot 0 left, 1 right), the S slot on the dorsal pylon
  const st = (i: number): V3 => (i < 2 ? [0, SAUCER_SPY, (i ? 1 : -1) * SAUCER_SP] : [SAUCER_DX, SAUCER_DY, 0]);
  if (!hero) saucerCrown(b, kit, fine, crownY, -1, 0); // no weapon: the crown stands still
  const deck = (x: number, z: number) => { const r = Math.hypot(x, z); return r < 0.62 * u ? deckY + 0.02 * u : r < 0.86 * u ? by + 0.1 * u : -1; };
  return {
    deckAt: deck, top: crownY + 0.5, hips, custom: true, dressed: true,
    // utilities stand on the deck under the crown; the hero's own seat is replaced by the torso
    seat: (m) => {
      if (m === hero) return { y: crownY, socket: true };
      const y = Math.max(deck(m.x, m.z), deckY) + 0.02 * u;
      collar(b, kit, m.x, y, m.z, m.r, y - 0.06 * u, 14);
      return { y, socket: true };
    },
    torso: hero ? (t) => {
      // pods are the other weapons in slot order: each takes its slot's station
      const pods = c.design.mounts.map((id, i) => (i !== hero.i && id && MODULE_BY_ID.get(id)?.kind === 'weapon' ? i : -1)).filter((i) => i >= 0);
      saucerCrown(t, kit, fine, 0, Math.min(hero.i, 2), hero.r, [hero.i, ...pods]);
      const h0 = pods.length ? st(Math.min(hero.i, 2)) : [0, SAUCER_SPY, 0];
      return { hp: [[h0[0], h0[1] + pitchEst(hero), h0[2]], ...pods.map((i) => st(Math.min(i, 2)))], at: [0, crownY, 0] };
    } : undefined,
  };
}

// ---- Landtrain ------------------------------------------------------------------------------------------------------------

/** One gun car of the Landtrain in its own frame (centreline z = 0, gun at z = s * zg): a dark bogie frame and coupler,
 *  and a casemate built round the gun: a dark wedge across the car whose roof climbs from the far side up to the gun
 *  side and leans out over the running gear there (top-heavy, the weapon on its crest), team armour on the slope, a
 *  dark outer wall plate with a glow slit, a bone crest plate the gun's bearing ring sits on; a low armoured reactor
 *  bunker on the far side (under the neighbouring guns' housings) with a glowing window. Seen from above the cars form
 *  a saw-tooth of alternating wedges down the train. */
function trainCar(cb: Bld, kit: Kit, fine: boolean, by: number, ys: number, s: number, zg: number, r: number, big: boolean, last: boolean): void {
  const L = 0.62, zb = s * zg;
  // bogie frame + coupler to the car behind
  block(cb, kit.mech, 0, by - 0.2, 0, L * 0.9, 0.96, 0.24, { top: [1.04, 1.04], ch: 0.08, bev: 0.02, bot: 0.03 });
  if (!last) {
    cb.cylb(kit.joint, 0.09, 0.2, 0.02, [-L / 2 - 0.12, by - 0.08, 0], 'x', 8);
    if (fine) hose(cb, kit, [-L / 2, by + 0.02, -s * 0.2], [-L / 2 - 0.1, by - 0.02, -s * 0.2], 0.016, 0.2, 3);
  }
  // casemate wedge: bottom across the car, the crest over the gun side
  const y0 = by - 0.02, h = ys - 0.05 - y0, wb = 0.55;
  const zt0 = s * 0.18, zt1 = s * (zg + 0.3), tw = Math.abs(zt1 - zt0), tc = (zt0 + zt1) / 2;
  block(cb, kit.mech, 0, y0, 0, L, wb * 2, h, { top: [0.94, tw / (wb * 2)], shift: [0, tc], ch: 0.07, bev: 0.02 });
  // Slope armor climbs to the crest on the inboard face.
  const dz = Math.abs(zt0 + s * wb);
  const sm: V3 = [0, y0 + h * 0.56, (zt0 - s * wb) / 2 + s * 0.02];
  const sF = frame(sm, [0, dz, -s * h], [1, 0, 0]);
  const sl = Math.hypot(dz, h);
  plateStack(cb, kit, big ? kit.armor : kit.armor2, sF, rectP(L * 0.9, sl * 0.74, 0.05), [
    { inset: 0, thick: 0.04, standoff: 0.015 },
    { inset: 0.06, thick: 0.03, shift: [0, s * sl * 0.12], mat: big ? kit.armor2 : kit.armor },
  ], { gap: 0.025 });
  // Outboard applique over the running gear.
  const ow = Math.abs(zt1) - wb;
  const oF = frame([0, y0 + h * 0.5, s * (wb + ow * 0.5 + 0.02)], [0, -ow, s * h], [1, 0, 0]);
  const ol = Math.hypot(ow, h);
  plateStack(cb, kit, kit.armor, oF, rectP(L * 0.92, ol * 0.8, 0.06), [
    { inset: 0, thick: 0.04, standoff: 0.015 },
    { inset: 0.05, thick: 0.03, shift: [0, -ol * 0.14], mat: kit.armor2 },
  ], { gap: 0.025 });
  block(cb, kit.shell, 0, ys - 0.15, s * (Math.abs(zt1) - 0.05), L * 0.96, 0.14, 0.1, { top: [0.9, 0.7], ch: 0.04, bev: 0.015 });
  // gun deck cantilevered fore and aft off the crest (over the neighbours' low far sides), so the weapon's housing
  // stands on armour of nearly its own size: dark brackets under it, team deck slab, bone crest plate
  const dl = 1.04, dw = Math.min(tw * 1.12, 0.9), dc = s * (Math.abs(tc) + 0.02);
  for (const f of [-1, 1]) beam(cb, kit.mech, [f * L * 0.3, ys - 0.42, dc], [f * dl * 0.44, ys - 0.17, dc], 0.12, dw * 0.6);
  block(cb, kit.armor, 0, ys - 0.19, dc, dl, dw, 0.155, { top: [0.96, 0.96], ch: 0.1, bev: 0.02, bot: 0.03 });
  block(cb, kit.shell, 0, ys - 0.045, dc, dl * 0.8, dw * 0.76, 0.04, { top: [0.9, 0.9], ch: 0.08, bev: 0.012 });
  // far side: heat exchanger under the neighboring guns
  const zf = -s * 0.4;
  block(cb, kit.armor2, 0, by - 0.04, zf, L * 0.84, 0.36, 0.3, { top: [0.86, 0.6], shift: [0, -s * 0.06], ch: 0.06, bev: 0.02, bot: 0.015 });
  if (fine) recessPanel(cb, kit, frame([0, by + 0.25, zf - s * 0.08], [0, 1, -s * 0.5], [1, 0, 0]), L * 0.5, 0.12, 0.015, { slats: 3 });
  // bearing ring the weapon turns on (well inside the housing: the gun overhangs its crest)
  cb.lathe(kit.trim, [[0, -0.05], [r * 0.42, -0.05], [r * 0.44, -0.02], [r * 0.42, -0.004], [0, -0.004]], [0, ys, zb], 'y', 14);
}

function landtrain(c: ChassisCtx): ChassisOut {
  // Stagger the four gun cars so the breeches clear one another. Each
  // car pivots on its own gun axis to keep the bearing seated in turns.
  const { b, kit, stance, L, W } = c;
  const u = Math.min(W / 2, L / 5);
  const fine = fineFor(c.S);
  const legged = stance.legs !== null;
  const by = legged ? stance.hipY + 0.06 * u : Math.max(stance.y0 + 0.14 * u, stance.yt);
  const rest = PART_REST.centipede!;
  const cars = rest.map((p, i) => {
    const m = c.mounts.find((q) => q.i === i);
    return { x: m?.x ?? p![0], z: m?.z ?? p![1], m };
  });
  // gun collar heights: a battery climbing toward the rear (superfiring: each gun's barrel clears the housing of the
  // gun two cars ahead on its side)
  const ysOf = (i: number) => by + 0.5 + 0.12 * i;
  // spine: coupler beam under the whole train (static)
  const x0 = cars[3].x - 0.75, x1 = cars[0].x + 0.7;
  b.cylb(kit.joint, 0.07, x1 - x0, 0.02, [x0, by - 0.08, 0], 'x', 8);
  // Armored lead tractor with a broad bow over the forward drawbar.
  const lx = cars[0].x + .44;
  mantle(b,kit.mech,[[lx-.35,.05,0,.24,.61],[lx+.445,.091,0,.32,.821],
    [lx+1.01,.083,0,.275,.713],[lx+1.508,.031,0,.113,.473]],1,by);
  mantle(b,kit.armor,[[lx,.266,0,.137,.49],[lx+.389,.363,0,.161,.671],
    [lx+.748,.349,0,.171,.647],[lx+1.448,.111,0,.08,.471]],1,by);
  both(s=>{
    mantle(b,kit.armor2,[[lx-.11,.207,.556,.127,.188],[lx+.425,.149,.716,.216,.217],
      [lx+1.11,.129,.669,.171,.194],[lx+1.458,.051,.591,.095,.136]],1,by,s);
    cagedLamp(b,kit,frame([lx+1.243,by+.213,s*.663],[0,1,0],[1,0,0]),.08,fine);
    b.box(kit.glass,.047,.075,.302,lx+.88,by+.438,s*.153,.013,[0,0,-.358]);
    piston(b,kit,[lx+.37,by+.011,s*.898],[lx+1.288,by+.043,s*.779],.048,.6,fine);
  });
  // Split mine plough. The central camera looks down the channel
  // between two raked blades on independently suspended shoes.
  both(s => {
    mantle(b,kit.mech,[[lx+.319,.061,.826,.125,.121],[lx+.836,.004,.899,.176,.147],
      [lx+1.616,-.096,.792,.091,.091]],1,by,s);
    mantle(b,kit.armor,[[lx+.949,-.029,1.066,.076,.098],[lx+1.142,.021,1.02,.199,.154],
      [lx+1.576,.047,.687,.24,.283],[lx+1.782,-.022,.437,.181,.229],
      [lx+1.892,-.119,.244,.09,.088]],1,by,s);
    beam(b,kit.steel,[lx+1.264,by-.156,s*1.113],[lx+1.916,by-.184,s*.186],.068,.099);
    jointDrum(b,kit,[lx+.745,by+.053,s*1.012],.119,.119,'z');
    piston(b,kit,[lx+.764,by+.126,s*.984],[lx+1.347,by+.188,s*.865],.053,.569,fine);
    if(fine) cableBundle(b,kit,[lx+.159,by+.143,s*.808],[lx+.707,by+.087,s*.98],.022,[0,1,0],2,.139);
  });
  // The front engine ventilates through the raked glacis. A separate
  // armoured cowl shields the driver's sights on long exposed approaches.
  grille(b,kit,frame([lx+1.115,by+.352,0],[.487,1,0]),.411,.563,.066,6);
  block(b,kit.armor2,lx+.469,by+.355,0,.746,.912,.262,
    {ch:.094,top:[.857,.774],shift:[-.041,0],bev:.021});
  camera(b,kit,lx+.828,by+.511,0,.432);
  both(s => {
    smokeLaunchers(b,kit,frame([lx+.523,by+.359,.668*s],[0,1,.2*s],[1,0,s*.534]),3,.049);
    block(b,kit.mech,lx+1.442,by-.119,.53*s,.33,.271,.192,{ch:.052,top:[.842,.81]});
  });
  grille(b,kit,frame([lx+1.508,by+.031,0],[1,0,0],[0,0,1]),.61,.14,.052,4);
  crewHatch(b,kit,frame([lx+.434,by+.612,0],[0,1,0]),.112,fine);
  // ---- caboose: dark wedge, team cap, tail lamps, twin stacks (kept low: the rear gun's housing swings over it)
  const tx = cars[3].x - 0.7;
  block(b, kit.mech, tx, by - 0.18, 0, 0.5, 0.96, 0.52, { top: [0.66, 0.84], shift: [-0.06, 0], ch: 0.14, bev: 0.02 });
  armorPlate(b, kit, kit.armor, frame([tx - 0.08, by + 0.26, 0], [-0.6, 1, 0], [0, 0, 1]), rectP(0.84, 0.3, 0.06), 0.04, { standoff: 0.015 });
  both((s) => b.box(kit.glow, 0.04, 0.06, 0.12, tx - 0.25, by + 0.02, s * 0.3, 0.01));
  exhaustBox(b, kit, frame([tx - 0.06, by + 0.3, 0.32], [0, 1, 0], [-1, 0, 0]), 0.07, fine);
  // ---- gun cars: each its own animated group pivoting about its gun point (the turret stays seated on its collar)
  const groups: THREE.Group[] = [];
  const seated = new Set<MountSpec>();
  cars.forEach((cr, i) => {
    const cb = new Bld();
    const s = cr.z < 0 ? -1 : 1, zg = Math.abs(cr.z);
    const deckHeight = cr.m ? ysOf(i) : by+.361;
    trainCar(cb, kit, fine, by, deckHeight, s, zg, cr.m?.r ?? 0.52, i % 2 === 0, i === cars.length - 1);
    // Individual armored arches bridge the wheels on each moving car.
    both(side => {
      const z = side===s ? .824 : .617;
      mantle(cb,kit.armor2,[[-.346,.038,z,.07,.104],[-.209,.113,z,.161,.19],
        [.154,.129,z,.167,.2],[.338,.069,z,.088,.128]],1,by,side);
      beam(cb,kit.joint,[0,by+.053,side*.325],[0,by+.077,side*z],.256,.126);
      armorPlate(cb,kit,kit.armor,frame([0,by+.121,side*(z+.171)],[0,.221,side]),
        trapP(.541,.261,.341,.064),.063);
      if(fine) grille(cb,kit,frame([0,by+.278,side*z],[0,1,0]),.337,.19,.04,4);
    });
    if (cr.m) seated.add(cr.m);
    else {
      // Low ammunition cassettes fill unused bays, dropping down behind
      // the adjacent receiver instead of stacking up like extra turrets.
      const y=deckHeight, z=cr.z;
      mantle(cb,kit.armor2,[[-.438,.041,z,.111,.29],[-.298,.072,z,.143,.387],
        [.19,.073,z,.14,.366],[.448,.009,z,.084,.273]],1,y);
      intercooler(cb,kit,-.034,y+.18,z,.626,.47,.08);
    }
    both(side => {
      const j = side*0.215;
      piston(cb, kit, [j, by+0.02, -s*0.43], [j, deckHeight-0.091, s*0.16], 0.038, 0.52, fine);
    });
    const g = new THREE.Group(), inner = new THREE.Group();
    g.position.set(cr.x, 0, cr.z);
    inner.position.set(0, 0, -cr.z);
    cb.mount(inner);
    g.add(inner);
    c.body.add(g);
    groups.push(g);
  });
  // sway: a travelling yaw wave down the train while moving (small, so turrets stay on their collars)
  c.updates.push((t, _dt, mv) => {
    groups.forEach((g, i) => { g.rotation.y = Math.sin(t * 1.6 - i * 1.1) * 0.05 * mv; g.rotation.x = Math.sin(t * 3.2 - i * 1.1) * 0.02 * mv; });
  });
  let hips: Hip[] | undefined;
  if (legged) {
    hips = [];
    // six legs spread down the whole train (under the locomotive, mid-train, under the caboose): a pair on every car
    // read as a cramped fringe. Tripod gait
    const xs = [cars[0]!.x + 0.75, (cars[1]!.x + cars[2]!.x) / 2, cars[3]!.x - 0.55];
    xs.forEach((x, j) => {
      for (const s of [-1, 1] as const) hips!.push({ p: [x, by - 0.02 * u, s * 0.42 * u], side: s, t: stance.thick * 1.15, foot: [x + (1 - j) * 0.15 * u, 0, s * 1.45 * u], phase: (j % 2) ^ (s > 0 ? 1 : 0) ? Math.PI : 0 });
    });
  }
  const deck = (x: number, z: number) => (Math.abs(z) < 0.55 && cars.some((cr) => Math.abs(x - cr.x) < 0.3) ? by + 0.38 : -1);
  return {
    deckAt: deck, top: ysOf(3) + 0.1, hips, custom: true, dressed: true,
    seat: (m) => {
      const ys = ysOf(Math.min(m.i, 3));
      if (!seated.has(m)) collar(b, kit, m.x, ys, m.z, m.r, ys - 0.1, 14);
      return { y: ys, socket: true };
    },
  };
}

registerChassis('crab', bunkerCrawler);
registerTorso('crab');
registerChassis('scorpion', tailgunCrawler);
registerChassis('saucer', saucerDisc);
registerTorso('saucer');
registerChassis('centipede', landtrain);

