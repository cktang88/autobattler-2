// Service hardware built in the parent's frame. Intake profiles follow the
// duct, leaving a real shadow gap behind each louvre and an accessible filter.
import { geoDetail, sec8, type Bld } from '../geo.ts';
import type { Kit } from '../materials.ts';
import { frame, recessPanel } from './hs-kit.ts';
import { block } from './shapes.ts';

export function intercooler(b: Bld, kit: Kit, x: number, y: number, z: number,
  length: number, width: number, height: number, reverse = false) {
  const d = reverse ? -1 : 1;
  const ribs = [[-0.5, 0.67, 0.46], [-0.36, 0.94, 1], [0.17, 1, 1],
    [0.36, 0.87, 0.68], [0.5, 0.52, 0.28]];
  if (reverse) ribs.reverse();
  b.loft(kit.armor, ribs.map(([p, w, h]) => {
    const w2 = width * w / 2;
    return sec8(x + p*d*length, w2*0.8, w2, w2*0.74, y, y + h*height*0.18,
      y + h*height*0.72, y + h*height).map(([a, v, c]) => [a, v, z+c]);
  }));
  const roof = y+height;
  recessPanel(b, kit, frame([x-length*0.1*d, roof, z], [0, 1, 0]),
    length*0.43, width*0.57, height*0.115, { slats: geoDetail() >= 1 ? 6 : 3, slatMat: kit.joint });
  if (geoDetail() < 1) return;
  for (const s of [-1, 1]) {
    const sz = z + s*width*0.483;
    b.cylb(kit.joint, width*0.06, length*0.49, width*0.012, [x-length*0.3, y+height*0.45, sz], 'x', 10);
    for (const i of [-0.23, 0.09]) {
      b.cylb(kit.armor2, width*0.085, length*0.064, width*0.012, [x+length*i, y+height*0.45, sz], 'x', 8);
    }
  }
}

// Independent rangefinder with a hooded objective and two recessed apertures.
export function director(b: Bld, kit: Kit, x: number, y: number, z: number, r: number) {
  b.cylb(kit.mech, r, 0.41*r, 0.06*r, [x, y, z], 'y', 16);
  b.cylb(kit.joint, 0.84*r, 0.18*r, 0.04*r, [x, y+0.39*r, z], 'y', 16);
  block(b, kit.armor, x, y+0.52*r, z, 1.57*r, 1.63*r, 1.04*r,
    { ch: 0.32*r, top: [0.93, 0.84], shift: [-0.2*r, 0] });
  for (const side of [-1, 1]) {
    const p = z + side*0.34*r, w = (side > 0 ? 0.32 : 0.22)*r;
    b.cylb(kit.trim, w, 0.47*r, w*0.08, [x+0.53*r, y+r, p], 'x', 12);
    b.cyl(kit.glass, w*0.76, w*0.71, 0.05*r, [x+0.99*r, y+r, p], 'x', 12);
    if (geoDetail() >= 1) b.cyl(kit.glow, w*0.25, w*0.23, 0.04*r, [x+1.03*r, y+r, p], 'x', 10);
  }
  block(b, kit.shell, x+0.24*r, y+1.39*r, z, 1.76*r, 1.55*r, 0.21*r, { ch: 0.25*r });
}
