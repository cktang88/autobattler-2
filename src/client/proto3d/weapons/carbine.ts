import { geoDetail, type V3 } from '../geo.ts';
import { band, barrel, cbox, drum, jacket, mechHousing, rbox, ring, scope, sloft, type WCtx } from './wkit.ts';

// ---- pulse carbine (machine guns, autocannons, quad AA, scatterguns, flak, point defence, sniper) -----------------
// Geometry is authored in ring radii. Feed type determines the silhouette of
// the receiver. Barrel spacing is an independent minimum for the moving slide.
type Feed = 'belt' | 'drum' | 'tray' | 'hopper' | 'saddle' | 'tube' | 'optic';
interface Action {
  feed: Feed; reach: number; width: number; pitch: number;
  brake: 'slot' | 'cone' | 'flash' | 'block' | 'none';
}
const actions: Record<string, Action> = {
  mg:         { feed: 'belt',   reach: 1.84, width: 0.57, pitch: 0,    brake: 'flash' },
  twinmg:     { feed: 'saddle', reach: 1.68, width: 0.82, pitch: 0.35, brake: 'flash' },
  hmg:        { feed: 'drum',   reach: 2.19, width: 0.7,  pitch: 0,    brake: 'slot' },
  shotgun:    { feed: 'tube',   reach: 1.27, width: 0.65, pitch: 0,    brake: 'none' },
  flechette:  { feed: 'tray',   reach: 1.64, width: 0.84, pitch: 0,    brake: 'cone' },
  ac20:       { feed: 'tray',   reach: 2.31, width: 0.74, pitch: 0,    brake: 'slot' },
  autocannon: { feed: 'belt',   reach: 2.41, width: 0.68, pitch: 0,    brake: 'block' },
  twin30:     { feed: 'drum',   reach: 2.13, width: 0.83, pitch: 0.47, brake: 'slot' },
  ac40:       { feed: 'hopper', reach: 2.69, width: 0.75, pitch: 0,    brake: 'block' },
  quad20:     { feed: 'saddle', reach: 1.86, width: 0.86, pitch: 0.58, brake: 'flash' },
  sniper:     { feed: 'optic',  reach: 3.72, width: 0.56, pitch: 0,    brake: 'block' },
  flak:       { feed: 'drum',   reach: 1.96, width: 0.74, pitch: 0,    brake: 'cone' },
  heavyflak:  { feed: 'hopper', reach: 2.14, width: 0.94, pitch: 0.36, brake: 'slot' },
  skyfortress:{ feed: 'tray',   reach: 2.47, width: 0.91, pitch: 0.56, brake: 'block' },
};

export function carbine(C: WCtx): void {
  const { p, rc, kit, r } = C;
  const v = C.mod.visual, sniper = v === 'sniper', flak = v === 'flak', pd = v === 'pointdef', scat = v === 'shotgun';
  const spec = actions[C.mod.id] ?? actions.mg;
  const h = r * (flak ? 0.55 : 0.5);
  mechHousing(C, r * (sniper ? 1.8 : 1.5), r * spec.width, h, sniper ? 1.1 : 0.7);
  const { l, w, h: body } = C.mh!;
  const nb = Math.max(1, C.nb), cols = nb >= 4 ? 2 : Math.min(nb, 3), rows = nb >= 4 ? 2 : 1;
  const R = C.bore * (scat ? 1.48 : flak ? 0.87 : 0.916), gap = Math.max(R * 3.25, r * spec.pitch);
  if (nb > 1) {
    jacket(p, kit.hull2, -l * 0.12, l * 0.4, 0, 0, (rows - 1) * gap + 3.3 * R, (cols - 1) * gap + R * 4.5);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const y = (i - (rows - 1) / 2) * gap, z = (j - (cols - 1) / 2) * gap;
    const L = barrel(C, rc, { len: r * spec.reach, rad: R, x0: r * 0.1, y, z, sleeve: sniper || C.mod.id === 'autocannon',
      cap: sniper ? 48 : 32, brake: spec.brake });
    if (nb > 1) {
      rc.lathe(kit.trim, [[R, 0], [R * 1.54, 0], [R * 1.42, L * 0.171],
        [R * 1.04, L * 0.29], [R, L * 0.29]], [l * 0.22, y, z], 'x', 14);
    }
    if (spec.brake === 'cone') {
      const x = L + r * 0.1;
      rc.lathe(kit.hull2, [[1.28*R,-2.7*R],[1.56*R,-2.7*R],[1.97*R,-0.26*R],[1.89*R,0],[1.18*R,0]], [x,y,z], 'x', 10);
    }
    if (C.mod.id === 'hmg') {
      // A heavy round water jacket with a bracketed return line.
      drum(rc, kit.trim, L * 0.1, 0, 0, R * 2.04, L * 0.59, 14);
      drum(rc, kit.panel, L * 0.13, 0, 0, R * 2.16, L * 0.22, 14);
      band(rc, kit.steel, L * 0.63, 0, 0, R * 2.17, R * 0.69, 12);
      drum(rc, kit.metal, L * 0.1, 0, R * 2.14, R * 0.49, L * 0.53, 8);
    } else if (C.mod.id === 'ac20') {
      // Rounded recuperator with a separate sprung guide rod.
      sloft(rc, kit.hull2, [[0.082, 0.404, 2.04, 1.621], [0.339, 0.591, 1.997, 1.61],
        [0.57, 0.289, 1.546, 1.272], [0.714, 0.152, 1.126, 1.041]]
        .map(([x, y, h, w]) => rbox(x * L, y * R, 0, h * R, w * R, 12, 2.61)));
      drum(rc, kit.panel, L * 0.113, R * 2.179, 0, R * 0.744, L * 0.374, 14);
      drum(rc, kit.metal, L * 0.46, R * 1.953, 0, R * 0.421, L * 0.188, 12);
      band(rc, kit.trim, L * 0.641, R * 1.213, 0, R * 1.192, R * 0.333, 12);
      jacket(p, kit.trim, -l * 0.48, l * 0.26, 0, w, h * 0.41, w * 1.36);
      sloft(p, kit.hull, [[-0.579, 0.042, 1.15, 0.247, 0.247], [-0.416, 0.113, 1.437, 0.39, 0.381],
        [-0.056, 0.103, 1.414, 0.347, 0.348], [0.166, -0.044, 1.18, 0.225, 0.237]]
        .map(([x, y, z, rh, rw]) => rbox(x * l, y * h, z * w, h * rh, w * rw, 12, 3.14)));
    }
    if (spec.feed === 'tube') {
      drum(rc, kit.hull2, r * 0.05, -1.76 * R, z, R * 0.72, L * 0.8, 10);
      jacket(rc, kit.trim, L * 0.58, L * 0.73, -R * 0.72, z, R * 3.75, R * 2.64);
    }
  }
  // Feed mechanisms move in elevation, while only the breech and tube recoil.
  const rear = -l * 0.29;
  // Offset sight opposite the feed, on a fixed elevation bracket. Keep
  // the sight well clear of the reciprocating receiver.
  if (['mg', 'hmg', 'ac20', 'autocannon', 'twinmg'].includes(C.mod.id)) {
    const sy = body * 0.69, sz = -w * 0.81;
    jacket(p, kit.trim, -l*0.48, l*0.19, body*0.32, sz*0.74, body*0.68, w*0.67);
    sloft(p, kit.panel, [[-0.48,0.24],[-0.39,0.41],[0.06,0.39],[0.17,0.31]]
      .map(([x,a])=>rbox(x*l,sy,sz,body*a,w*a*0.84,12,4)));
    scope(p, kit, l*0.09, sy, sz, body*0.27, l*0.22, kit.glass);
    if (geoDetail() >= 1) {
      drum(p, kit.trim, -l*0.28, sy+body*0.36, sz, body*0.062, l*0.43, 8);
      ring(p, kit.steel, l*0.25, sy, sz, body*0.19, body*0.29, l*0.05, 12);
    }
  }
  if (spec.feed === 'optic') {
    const y = R * 2.4 + r * 0.14;
    jacket(rc, kit.trim, r * 0.21, r * 0.96, y * 0.61, 0, y * 0.7, r * 0.15);
    scope(rc, kit, r * 0.4, y, 0, r * 0.075, r * 0.95, kit.glass);
    cbox(rc, kit.hull2, r * 1.32, -R * 1.13, 0, r * 1.6, R * 0.7, R * 1.9);
  } else if (spec.feed === 'drum' || spec.feed === 'belt' || spec.feed === 'saddle') {
    const rad = r * (flak ? 0.32 : C.mod.id === 'hmg' ? 0.31 : 0.226);
    for (const s of nb > 1 ? [-1, 1] : [1]) {
      const z = s * (w * 0.82 + rad * 0.35);
      jacket(p, kit.trim, rear - l * 0.21, rear + l * 0.26, 0, z * 0.55, rad * 1.4, Math.abs(z));
      if (spec.feed === 'drum') {
        drum(p, kit.hull, rear, 0, z - rad * 0.47, rad, rad * 0.94, 14, 'z');
        for (const [rr, off] of [[0.82, 0.47], [0.34, 0.57]]) {
          p.cyl(rr > 0.5 ? kit.trim : kit.steel, rad * rr, rad * rr * 0.91, rad * 0.13,
            [rear, 0, z + s * rad * off], s > 0 ? 'z' : '-z', 12);
        }
      } else {
        const bin = (x: number, y: number, offset: number, height: number, width: number) =>
          rbox(l * x, rad * y, z + s * rad * offset, rad * height, rad * width, 10, 2.66);
        sloft(p, kit.hull2, [
          bin(-0.66, -0.17, -0.39, 0.49, 0.42), bin(-0.488, 0.04, -0.03, 0.99, 0.71),
          bin(-0.277, 0, 0.088, 0.982, 0.79), bin(0.084, -0.19, -0.26, 0.387, 0.425),
        ]);
        sloft(p, kit.panel, [
          bin(-0.565, 0.43, -0.144, 0.28, 0.497), bin(-0.45, 0.765, 0.033, 0.396, 0.586),
          bin(-0.286, 0.73, 0.08, 0.34, 0.628), bin(-0.208, 0.51, 0.025, 0.238, 0.52),
        ]);
        if (geoDetail() >= 1) for (let i = 0; i < 6; i++) {
          const f = i / 5;
          p.cyl(kit.fitting, r * 0.037, r * 0.027, r * 0.25, [-r * 0.13, rad * (0.56 + 0.73 * Math.sin(f * Math.PI)), z * (1 - f * 0.68)], 'x', 6);
        }
      }
    }
  } else if (spec.feed !== 'tube') {
    const tall = spec.feed === 'hopper', rise = body * (tall ? 0.9 : 0.46);
    const width = w * (tall ? 0.58 : 1.28);
    jacket(p, kit.trim, rear - l * 0.18, rear + l * 0.22, body * 0.39, 0, rise + body * 0.21, width);
    jacket(p, kit.panel, rear - l * 0.21, rear + l * 0.17, body * 0.42 + rise * 0.4, 0, rise * 0.64, width * 1.08);
    if (geoDetail() >= 1) for (const u of [-0.3, 0, 0.3]) {
      p.cyl(kit.fitting, R * 0.4, R * 0.32, l * 0.33, [rear - l * 0.19, body * 0.42 + rise * 0.69, width * u], 'x', 7);
    }
  }
  // Reciprocating feed slide exposed on the crown. Belt-fed actions
  // shuttle across the receiver. On magazine-fed weapons the locking
  // lug travels aft instead. The rails remain fixed on the trunnion.
  const lateral = spec.feed === 'belt' || spec.feed === 'saddle' || spec.feed === 'drum';
  const slideX = l * (lateral ? -0.045 : 0.044);
  const slideY = Math.max(body * 0.718, (rows - 1) * gap / 2 + R * 1.67);
  const sx = l * 0.16, sw = w * 0.311;
  C.travel = lateral ? [0, 0, -w * 0.338] : [-l * 0.153, 0, 0];
  cbox(p, kit.trim, slideX - (lateral ? 0 : sx * 0.5), slideY - body * 0.123, 0,
    sx * (lateral ? 1.36 : 2.44), body * 0.252, sw * (lateral ? 3.1 : 1.34), body * 0.051);
  for (const s of [-1, 1]) {
    if (lateral) drum(p, kit.metal, slideX + s * sx * 0.551, slideY, -sw * 1.47,
      body * 0.045, 2.94 * sw, 10, 'z');
    else drum(p, kit.metal, slideX - sx * 1.59, slideY, s * sw * 0.599, body * 0.043, 2.21 * sx, 10);
  }
  const offset = lateral ? sw * 0.51 : 0;
  cbox(C.action, kit.hull2, slideX, slideY + body * 0.044, offset, sx, body * 0.154, sw, body * 0.042);
  drum(C.action, kit.joint, slideX - sx * 0.357, slideY + body * 0.115, offset, body * 0.069, sx * 0.714, 10);
  if (geoDetail() >= 1) {
    // Exposed cartridge shoulders disappear into the feed gate. Flanking
    // tie bars carry the load across the split in the barrel jacket.
    if (lateral) for (const q of [-0.81, -0.42]) {
      C.action.cyl(kit.fitting, body * 0.081, body * 0.053, sx * 0.84,
        [slideX - sx * 0.43, slideY + body * 0.072, offset + sw * q], 'x', 9);
    }
    for (const s of [-1, 1]) {
      const z = s * w * 0.397;
      drum(p, kit.joint, -l * 0.32, body * 0.396, z, body * 0.078, l * 0.466, 12);
      ring(p, kit.trim, -l * 0.204, body * 0.396, z, body * 0.063, body * 0.105, l * 0.039, 10);
    }
  }
  if (flak) C.t.pitch.rotation.z = 0.5;
  C.t.shot = flak ? 'shell' : pd ? 'beam' : 'tracer';
  C.t.rate = flak ? 0.35 : pd ? 0.3 : sniper ? 2.0 : scat ? 0.5 : nb >= 4 ? 0.1 : C.tier === 1 ? 0.12 : 0.2;
}
