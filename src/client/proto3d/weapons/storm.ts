import { geoDetail, type V3 } from '../geo.ts';
import { detail, drum, plinth, rbox, ring, sloft, type WCtx } from './wkit.ts';

/** The column lives in pitch space. Torso hardpoints replace the ordinary
 * yaw pedestal, and must retain the whole mast and all its outriggers. */
export function storm(C: WCtx) {
  const { p, rc, action, kit, r, y0 } = C;
  const core = C.mod.id === 'stormcore', fine = geoDetail() >= 1;
  detail(C);
  plinth(C, 0.69, 0.245);
  C.t.pitch.position.set(0, y0 + r * 0.394, 0);
  const n = core ? 3 : 2, H = r * (core ? 1.31 : 1.56), bottom = -r * 0.357;
  const at = (f: number) => bottom + H * f;
  const seg = Math.ceil((fine ? 18 : 10) / p.segK);
  // Cast transformer bell and shed insulators. Narrow emissive gaps show
  // through the ribs instead of turning the whole post into a light source.
  p.lathe(kit.hull2, [[0, 0], [r * 0.456, 0], [r * 0.536, H * 0.066],
    [r * 0.443, H * 0.186], [r * 0.289, H * 0.279], [0, H * 0.28]], [0, bottom, 0], 'y', seg);
  drum(p, kit.joint, 0, at(0.21), 0, r * 0.225, H * 0.783, seg, 'y');
  for (let i = 0; i < 4; i++) {
    const f = 0.267 + i * 0.086;
    ring(p, kit.metal, 0, at(f), 0, r * 0.21, r * (0.375 - 0.021 * i), H * 0.039, seg, 'y');
  }
  ring(p, kit.rail, 0, at(0.571), 0, r * 0.214, r * 0.246, H * 0.046, seg, 'y');
  const head = at(0.762);
  drum(p, kit.mech, 0, at(0.61), 0, r * 0.307, H * 0.291, seg, 'y');
  drum(p, kit.hull, 0, at(0.86), 0, r * 0.351, H * 0.129, seg, 'y');
  drum(p, kit.fitting, 0, at(0.974), 0, r * 0.14, H * 0.049, 10, 'y');
  ring(p, kit.rail, 0, at(0.988), 0, r * 0.204, r * 0.283, H * 0.026, seg, 'y');
  // The emitter is housed in a pair of swept steel cheeks or a heavier
  // three-legged cage. The top braces stop short of the forward electrode.
  for (let i = 0; i < n; i++) {
    const angle = core ? Math.PI + i * 2 * Math.PI / n : (i - 0.5) * Math.PI;
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const point = (f: number, reach: number, tangent = 0): V3 =>
      [r * (ca * reach - sa * tangent), at(f), r * (sa * reach + ca * tangent)];
    const section = (f: number, reach: number, depth: number, half: number) =>
      rbox(f, reach, 0, depth, half, 10, 3.01).map(([u, v, w]) => point(u, v, w));
    sloft(p, kit.hull, [section(0.01, 0.454, 0.19, 0.149), section(0.14, 0.546, 0.247, 0.243),
      section(0.369, 0.593, 0.17, 0.209), section(0.816, 0.507, 0.11, 0.153),
      section(0.896, 0.44, 0.098, 0.091)]);
    sloft(p, kit.panel, [section(0.132, 0.743, 0.069, 0.153), section(0.261, 0.751, 0.099, 0.192),
      section(0.435, 0.687, 0.09, 0.143), section(0.728, 0.592, 0.05, 0.081)]);
    p.strut(kit.trim, point(0.867, 0.469), point(0.941, 0.267), r * 0.113, r * 0.073, 10);
    if (fine) for (const sign of [-1, 1]) {
      p.strut(kit.fitting, point(0.269, 0.57, sign * 0.21), point(0.757, 0.524, sign * 0.146),
        r * 0.042, r * 0.027, 8);
    }
    // A sliding compression collar and spider are keyed to the same mast.
    action.strut(kit.steel, point(0.44, 0.338), point(0.582, 0.389), r * 0.053, r * 0.036, 8);
  }
  // Rear heat shield folds up into a split, finned back stop. Leave a
  // clear forward aperture and room for the moving compression collar.
  for (const side of [-1,1]) {
    const plate = (x:number,f:number,h:number,w:number,z:number) =>
      rbox(x*r, at(f), side*z*r, h*H, w*r, 12, 3.8);
    sloft(p,kit.mech,[plate(-.846,.216,.093,.133,.228),plate(-.632,.401,.317,.189,.26),
      plate(-.451,.482,.388,.146,.316),plate(-.322,.356,.267,.103,.357)]);
    sloft(p,kit.hull,[plate(-.837,.303,.079,.094,.341),plate(-.618,.517,.248,.127,.403),
      plate(-.435,.63,.258,.128,.431),plate(-.281,.528,.198,.075,.458)]);
    if (fine) for (let j=0; j<4; j++) {
      const z = side*(.146+.073*j)*r;
      p.strut(kit.trim,[-.81*r,at(.312),z],[-.478*r,at(.876),z],.045*r,.031*r,8);
    }
  }
  C.travel = [0, -r * 0.118, 0];
  ring(action, kit.trim, 0, at(0.441), 0, r * 0.319, r * 0.444, H * 0.065, seg, 'y');
  ring(action, kit.metal, 0, at(0.586), 0, r * 0.37, r * 0.442, H * 0.048, seg, 'y');
  drum(rc, kit.joint, 0, head, 0, r * 0.156, r * 0.479, 12);
  ring(rc, kit.metal, r * 0.397, head, 0, r * 0.137, r * 0.184, r * 0.092, 12);
  drum(rc, kit.rail, r * 0.462, head, 0, r * 0.086, r * 0.065, 12);
  C.muzzle(r * 0.527, head, 0);
  C.acc = true;
  C.t.rate = 0.95;
}
