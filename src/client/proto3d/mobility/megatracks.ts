// Boss-scale running gear: megatracks as four articulated corner track pods (crawler-transporter style) instead of
// four full-length treads. Each pod is a trapezoid track loop with chunky grousers, big bogie wheels, an armoured
// segmented cowling with end guards and a slewing ring on top that the hull rests on. Size 5 pods are twin-loop bogies.
// The hull reads as a fortress riding on four separate feet: the lower hull fits between the pods (stance.wi), the
// upper hull spans over them (from stance.yt). Chassis builders can query megaPods() to notch around them.
// Registered after mobility/tracks.ts (chassis/index.ts import order), so this builder owns 'megatracks'.

import * as THREE from 'three';
import { Bld, type P2 } from '../geo.ts';
import type { Kit } from '../materials.ts';
import { registerMobility, type Stance, type StanceIn } from '../chassis/registry.ts';
import { block } from '../chassis/shapes.ts';

import { megaPods, megaH, type MegaPod } from './bogie-layout.ts';
export { megaPods, megaH, type MegaPod };

// The Goliath has four long shallow bogies under separate fenders.
const crawlerHeight = (s: Pick<StanceIn, 'shape' | 'S' | 'L'>) =>
  s.shape === 'goliath' ? s.L * .137 : megaH(s.S);

export function megaStance(s: StanceIn): Stance {
  const h = crawlerHeight(s);
  const w = s.W * (s.S >= 5 ? 0.24 : 0.22);
  return { y0: h * 0.6, yt: h * 1.06, wi: Math.max(0.3, s.W / 2 - w - s.W * 0.02), tracked: true, legs: null, thick: 0, hipY: 0 };
}

/** trapezoid loop outline (x, y): sprockets high at both ends, short ground run */
function loopOutline(l: number, h: number): P2[] {
  const R = h * 0.42, cy = h - R, cx = l / 2 - R;
  const pts: P2[] = [];
  const arc = (x0: number, a0: number, a1: number, n: number) => { for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([x0 + Math.cos(a) * R, cy + Math.sin(a) * R]); } };
  const run = cx - h * 0.32;
  pts.push([-run, 0], [run, 0]);
  arc(cx, -Math.PI * 0.32, Math.PI / 2, 7);
  arc(-cx, Math.PI / 2, Math.PI * 1.32, 7);
  return pts;
}

function loop(b: Bld, kit: Kit, x: number, z: number, l: number, h: number, w: number, side: number) {
  const pts = loopOutline(l, h);
  const shape = new THREE.Shape(pts.map(([px, py]) => new THREE.Vector2(px, py)));
  const bv = Math.min(0.04, w * 0.1);
  const eg = new THREE.ExtrudeGeometry(shape, { depth: w - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: 1, curveSegments: 1 });
  b.g(eg, kit.rubber, new THREE.Matrix4().makeTranslation(x, 0, z - (w - 2 * bv) / 2));
  // grousers: fat cleats every ~0.45 h along the loop
  const lp = [...pts, pts[0]];
  const lens = [0];
  for (let i = 1; i < lp.length; i++) lens.push(lens[i - 1] + Math.hypot(lp[i][0] - lp[i - 1][0], lp[i][1] - lp[i - 1][1]));
  const total = lens[lens.length - 1], pitch = h * 0.245, n = Math.round(total / pitch);
  const cleat = new THREE.BoxGeometry(pitch * 0.78, h * 0.083, w * 1.06);
  let sg = 0;
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) / n) * total;
    while (sg < lens.length - 2 && lens[sg + 1] < s) sg++;
    const f = (s - lens[sg]) / (lens[sg + 1] - lens[sg] || 1);
    const [ax, ay] = lp[sg], [cx, cy] = lp[sg + 1];
    const ang = Math.atan2(cy - ay, cx - ax);
    const shoe = new THREE.Matrix4().makeRotationZ(ang).setPosition(x + ax + (cx - ax) * f + Math.sin(ang) * h * 0.02, ay + (cy - ay) * f - Math.cos(ang) * h * 0.02, z);
    b.g(cleat, kit.joint, shoe);
    // Replaceable transverse grouser and shoulders of the chain pin.
    if (Math.cos(ang) > -.3) {
      b.g(new THREE.BoxGeometry(pitch * .24, h * .035, w * .84), kit.metal,
        shoe.clone().multiply(new THREE.Matrix4().makeTranslation(0, -h * .05, 0)));
    }
  }
  // sprockets at both ends + bogie wheels on the outer face
  const R = h * 0.42, zo = z + side * (w / 2 + 0.005), ax: 'z' | '-z' = side > 0 ? 'z' : '-z';
  const disc = (dx: number, y: number, r: number) => {
    b.lathe(kit.metal, [[0, 0], [r, 0], [r, w * 0.1], [r * 0.8, w * 0.17], [0, w * 0.17]], [x + dx, y, zo], ax, 20);
    // Dished drive face with a painted retaining ring around the recessed hub.
    b.lathe(kit.armor2, [[r * 0.4, w * 0.16], [r * 0.48, w * 0.2], [r * 0.72, w * 0.2], [r * 0.81, w * 0.16]], [x + dx, y, zo], ax, 20);
    if (r > h * .3) {
      // A recessed final drive, not a flat disk catching the whole sky.
      b.cylb(kit.trim, r * .54, w * .09, .008, [x + dx, y, zo + side * w * .193], ax, 20);
      for (let i = 0; i < 6; i++) {
        const phi = i * Math.PI / 3;
        b.cyl(kit.metal, r * .071, r * .067, w * .052,
          [x + dx + Math.cos(phi) * r * .63, y + Math.sin(phi) * r * .63, zo + side * w * .21], ax, 6);
      }
    }
    b.lathe(kit.metal, [[0, w * 0.15], [r * 0.34, w * 0.15], [r * 0.26, w * 0.24], [0, w * 0.24]], [x + dx, y, zo], ax, 6);
  };
  disc(l / 2 - R, h - R, R * 0.86);
  disc(-(l / 2 - R), h - R, R * 0.86);
  if (l > h * 3.2) {
    // Four independent road wheels between elevated drive sprockets.
    for (const i of [-1.5, -.5, .5, 1.5]) disc(i * h * .43, h * .24, h * .2);
    return;
  }
  const run = l / 2 - R - h * 0.32, wr = h * 0.24;
  for (let i = 0; i < 3; i++) disc(-run * 0.72 + (run * 1.44 * i) / 2, wr + h * 0.02, wr);
}

/** one corner pod: loop(s), cowling, slewing ring */
export function megaPod(b: Bld, kit: Kit, p: MegaPod, S: number) {
  const { x, z, l, h, w, side, front } = p;
  if (S >= 5) {
    // twin-loop bogie: two narrower loops side by side, a dark frame between them
    const lw = w * 0.44;
    loop(b, kit, x, z - side * w * 0.26, l, h, lw, -side);
    loop(b, kit, x, z + side * w * 0.26, l, h, lw, side);
    block(b, kit.trim, x, h * 0.18, z, l * 0.7, w * 0.2, h * 0.6, { ch: w * 0.05 });
  } else loop(b, kit, x, z, l, h, w * 0.9, side);
  // armoured cowling over the upper loop: sloped ends, panel cap, outer glow strip
  const cw = w * 1.08, ch0 = h * 0.62;
  block(b, kit.trim, x, ch0, z, l * 0.9, cw, h * 1.04 - ch0, { top: [0.82, 0.86], ch: cw * 0.14, bev: h * 0.06, bot: h * 0.04 });
  block(b, kit.panel, x, h * 1.0, z, l * 0.56, cw * 0.62, h * 0.08, { top: [0.9, 0.86], ch: cw * 0.1, bev: h * 0.03 });
  // Overlapping skirt cassettes protect the return run while leaving the
  // lower rollers visible. The leading plate sweeps back into the fender.
  const dir = front ? 1 : -1;
  const outer = z + side * cw * .55;
  for (const i of [-1, 0, 1]) {
    const px = x + i * l * .285;
    block(b, i ? kit.armor2 : kit.armor, px, h * (i ? .53 : .44), outer,
      l * .277, cw * .17, h * (i ? .4 : .49),
      { ch: cw * .038, bev: h * .024, bot: h * .032, shift: [-i * l * .035, -side * cw * .042], top: [.93,.82] });
    b.box(kit.trim, l * .15, h * .05, cw * .06, px, h * .7, outer + side * cw * .063, .008);
    b.box(kit.metal, l * .08, h * .045, cw * .07, px, h * .715, outer + side * cw * .077, .007);
  }
  const end = x + dir * l * .425;
  block(b, kit.armor, end, h * .72, z, l * .14, w * .95, h * .31,
    { top: [.62, .83], shift: [-dir * l * .047, 0], ch: w * .08, bev: h * .022 });
  b.box(kit.rubber, .095, h * .12, w * .35, end + dir * l * .051, h * .81, z + side * w * .21, .014);
  b.box(front ? kit.lamp : kit.metal, .036, h * .04, w * .22, end + dir * (l * .051 + .045), h * .81, z + side * w * .21, .006);
  // slewing ring / kingpin drum (the hull sits on it)
  b.cylb(kit.metal, Math.min(l, w) * 0.34, h * 0.06, h * 0.02, [x, h * 1.0, z], 'y', 14);
}

registerMobility('megatracks', {
  stance: megaStance,
  build(c) {
    const b = new Bld();
    // Continuous load path from hull to bogies, even on a narrow gun spine.
    const pods = megaPods(c.L, c.W, c.S);
    for (const p of pods) {
      if (c.shape === 'goliath') {
        p.h = crawlerHeight(c);
        p.l = c.L * .446;
        p.x = (p.front ? 1 : -1) * c.L * .29;
        p.w = c.W * .196;
        p.z = p.side * c.W * .408;
      }
      megaPod(b, c.kit, p, c.S);
      const { x, z, h, w, l, side } = p;
      const rail = z - side * w * .4;
      if (p.front) block(b, c.kit.trim, 0, h * .48, rail, Math.abs(x) * 2 + l * .42, w * .53, h * .48,
        { ch: w * .09, top: [.96, .8], bev: h * .06 });
      const joint = x * .78;
      block(b, c.kit.metal, joint, h * .51, z * .48, l * .62, Math.abs(z) * 1.06, h * .54,
        { top: [.81, .94], shift: [-x * .06, 0], ch: w * .16, bev: h * .045 });
      b.strut(c.kit.metal, [x * .32,h * .87,rail], [x * .68,h * .64,z], h * .106, h * .106, 12);
      b.strut(c.kit.steel, [x * .56,h * .72,z - side * w * .133], [x * .79,h * .57,z + side * w * .122], h * .076, h * .076, 12);
    }
    // dark belly frame between the pods so generic hulls never float
    const h = crawlerHeight(c);
    block(b, c.kit.trim, 0, h * 0.3, 0, c.L * 0.5, c.stance.wi * 1.7, h * 0.4, { ch: h * 0.2 });
    b.mount(c.root);
  },
});
