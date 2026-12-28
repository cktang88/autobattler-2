import { METAL_FINISH } from '../materials.ts';
import { geoDetail, type P2, type V3 } from '../geo.ts';
import { band, barrel, bx, cbox, detail, drum, jacket, mechHousing, rbox, ring, scope, sloft, type WCtx } from './wkit.ts';

// ---- pulse carbine (machine guns, autocannons, quad AA, scatterguns, flak, point defence, sniper) -----------------
// Geometry is authored in ring radii. Feed type determines the silhouette of
// the receiver. Barrel spacing is an independent minimum for the moving slide.
type Feed = 'belt' | 'drum' | 'tray' | 'hopper' | 'saddle' | 'tube' | 'optic';
interface Action {
  feed: Feed; reach: number; width: number; pitch: number;
  brake: 'slot' | 'cone' | 'flash' | 'block' | 'none';
}
const actions: Record<string, Action> = {
  shotgun:    { feed: 'tube',   reach: 1.27, width: 0.65, pitch: 0,    brake: 'none' },
  flechette:  { feed: 'tray',   reach: 1.64, width: 0.84, pitch: 0,    brake: 'cone' },
  twin30:     { feed: 'drum',   reach: 2.13, width: 0.83, pitch: 0.47, brake: 'slot' },
  quad20:     { feed: 'saddle', reach: 1.86, width: 0.86, pitch: 0.58, brake: 'flash' },
  sniper:     { feed: 'optic',  reach: 3.72, width: 0.56, pitch: 0,    brake: 'block' },
  flak:       { feed: 'drum',   reach: 1.96, width: 0.74, pitch: 0,    brake: 'cone' },
  heavyflak:  { feed: 'hopper', reach: 2.14, width: 0.94, pitch: 0.36, brake: 'slot' },
  skyfortress:{ feed: 'tray',   reach: 2.47, width: 0.91, pitch: 0.56, brake: 'block' },
};

export function carbine(C: WCtx): void {
  const { p, rc, kit, r } = C;
  const v = C.mod.visual, sniper = v === 'sniper', flak = v === 'flak', pd = v === 'pointdef', scat = v === 'shotgun';
  const station = stations[C.mod.id];
  if (station) return openStation(C, station);
  const spec = actions[C.mod.id] ?? { feed: 'belt', reach: 1.84, width: 0.57, pitch: 0, brake: 'flash' };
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
    const L = barrel(C, rc, { len: r * spec.reach, rad: R, x0: r * 0.1, y, z, sleeve: sniper,
      cap: sniper ? 48 : 32, brake: spec.brake });
    if (nb > 1) {
      rc.lathe(kit.trim, [[R, 0], [R * 1.54, 0], [R * 1.42, L * 0.171],
        [R * 1.04, L * 0.29], [R, L * 0.29]], [l * 0.22, y, z], 'x', 14);
    }
    if (spec.brake === 'cone') {
      const x = L + r * 0.1;
      rc.lathe(kit.hull2, [[1.28*R,-2.7*R],[1.56*R,-2.7*R],[1.97*R,-0.26*R],[1.89*R,0],[1.18*R,0]], [x,y,z], 'x', 10);
    }
    if (spec.feed === 'tube') {
      drum(rc, kit.hull2, r * 0.05, -1.76 * R, z, R * 0.72, L * 0.8, 10);
      jacket(rc, kit.trim, L * 0.58, L * 0.73, -R * 0.72, z, R * 3.75, R * 2.64);
    }
  }
  // Feed mechanisms move in elevation, while only the breech and tube recoil.
  const rear = -l * 0.29;
  if (spec.feed === 'optic') {
    const y = R * 2.4 + r * 0.14;
    jacket(rc, kit.trim, r * 0.21, r * 0.96, y * 0.61, 0, y * 0.7, r * 0.15);
    scope(rc, kit, r * 0.4, y, 0, r * 0.075, r * 0.95, kit.glass);
    cbox(rc, kit.hull2, r * 1.32, -R * 1.13, 0, r * 1.6, R * 0.7, R * 1.9);
  } else if (spec.feed === 'drum' || spec.feed === 'belt' || spec.feed === 'saddle') {
    const rad = r * (flak ? 0.32 : 0.226);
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

// Each station has a separate yaw fork. The sensor and ammunition support
// elevate together, independent of the reciprocating bolt and barrel slide.
interface Station {
  feed: 'box' | 'pair' | 'heavy' | 'side' | 'dual' | 'clip';
  reach: number; tube: number; breech: number; track: number; lift: number;
}
const stations: Record<string, Station> = {
  mg:         { feed: 'box',   reach: 1.89, tube: 0.037, breech: 0.69, track: 0.24, lift: 0.39 },
  twinmg:     { feed: 'pair',  reach: 1.82, tube: 0.039, breech: 0.64, track: 0.441, lift: 0.365 },
  hmg:        { feed: 'heavy', reach: 2.23, tube: 0.049, breech: 0.86, track: 0.293, lift: 0.423 },
  ac20:       { feed: 'side',  reach: 2.38, tube: 0.056, breech: 0.79, track: 0.34, lift: 0.411 },
  autocannon: { feed: 'dual',  reach: 2.55, tube: 0.064, breech: 0.99, track: 0.384, lift: 0.443 },
  ac40:       { feed: 'clip',  reach: 2.92, tube: 0.078, breech: 1.04, track: 0.405, lift: 0.461 },
};

function openStation(C: WCtx, spec: Station) {
  const { p, b, kit, r, y0, rc, action } = C;
  const { feed, track, lift, breech, reach, tube } = spec;
  const pair = feed === 'pair', chain = feed === 'dual', large = feed === 'clip';
  const cannon = chain || large || feed === 'side', fine = geoDetail() >= 1;
  detail(C);
  C.acc = true;
  C.t.shot = 'tracer';
  C.t.rate = C.tier === 1 ? 0.12 : 0.2;
  const px = r * (cannon ? 0.15 : 0.11), py = y0 + r * lift;
  C.t.pitch.position.set(px, py, 0);
  // Braced ears leave the whole centre clear. Their rearward rake and
  // different axle heights are visible even with the guns at rest.
  const pin = cannon ? 0.126 : 0.093;
  b.cyl(kit.metal, 0.426 * r, 0.382 * r, 0.091 * r, [0, y0 - 0.019 * r, 0], 'y', 16);
  jacket(b, kit.mech, -0.31 * r, 0.39 * r, y0 + 0.094 * r, 0, 0.134 * r, (2 * track + 0.162) * r);
  b.cyl(kit.joint, pin * r * 0.68, pin * r * 0.68, 2 * track * r, [px, py, -track * r], 'z', 12);
  for (const s of [-1, 1]) {
    const ear: P2[] = [[-0.439, 0.049], [0.217, 0.049], [0.164, lift - 0.067], [0.075, lift + 0.083],
      [-0.085, lift + 0.083], [-0.207, lift - 0.056]];
    b.slab(kit.hull2, ear.map(([x, y]) => [x * r, -s * y * r]), 0.099 * r, 0.018 * r,
      px, y0, s * (track - 0.057) * r, [s * Math.PI / 2, 0, 0]);
    const az = (track + 0.041) * r;
    drum(b, kit.trim, px, py, s * az - (s < 0 ? 0.07 * r : 0), pin * r, 0.07 * r, 14, 'z');
    ring(b, kit.steel, px, py, s * (az + 0.069 * r), pin * 0.51 * r, pin * 0.84 * r, 0.014 * r, 12, 'z');
    // Long parallel cradle rails frame a visible gap below the gun.
    const dz = (track - 0.093) * r, length = cannon ? 0.68 : 0.4;
    jacket(p, kit.mech, -0.47 * r, length * r, -0.067 * r, s * dz, 0.109 * r, 0.085 * r);
    if (fine) {
      b.cyl(kit.metal, pin * 0.38 * r, pin * 0.33 * r, 0.025 * r, [px, py, s * (az + 0.066 * r)], s > 0 ? 'z' : '-z', 6);
      const fix: V3 = [px - 0.341 * r, y0 + 0.132 * r, s * az];
      b.strut(kit.steel, fix, [px, py, s * az], 0.026 * r, 0.026 * r, 8);
      b.strut(kit.trim, fix, [px - 0.14 * r, py - 0.104 * r, s * az], 0.052 * r, 0.049 * r, 10);
    }
  }
  jacket(p, kit.joint, 0.283 * r, 0.371 * r, -0.067 * r, 0, 0.105 * r, (2 * track - 0.144) * r);
  const slots = pair ? [-0.215, 0.215] : [0];
  for (const offset of slots) {
    const z = offset * r, R = tube * r, L = reach * r, H = (cannon ? 0.145 : feed === 'heavy' ? 0.112 : 0.086) * r;
    const front = (large ? 0.593 : cannon ? 0.51 : 0.34) * r;
    // A narrow folded receiver with a separate hinged top and open bolt
    // race. Both guns in the twin mount carry their own bolt and return.
    jacket(p, kit.trim, -breech * r, front, 0, z, H * 1.95, H * 1.72);
    jacket(p, kit.metal, -breech * r, -0.127 * r, H, z, 0.45 * H, 1.87 * H);
    jacket(p, kit.hull2, 0.125 * r, front, 0.21 * H, z, H * 1.73, H * 1.99);
    jacket(action, kit.steel, 0.01 * r, 0.16 * r, H, z, 0.43 * H, 1.07 * H);
    C.travel = [-0.119 * r, 0, 0];
    for (const s of [-1, 1]) {
      drum(p, kit.joint, -0.247 * r, H * 1.03, z + s * H * 0.756, H * 0.146, 0.471 * r, 8);
      if (fine) jacket(p, kit.metal, -breech * r * 0.91, -0.174 * r, -0.49 * H, z + s * H * 0.85, H * 0.28, H * 0.183);
    }
    // Long bare turned sections with only a short breech sleeve. Keep
    // the lip and firing transform on the same recoil slide.
    const crown = L - R * (chain ? 4.31 : large ? 2.57 : 1.84);
    rc.lathe(kit.joint, [[0, 0], [R * 1.65, 0], [R * 1.61, 0.12 * r], [R * 1.24, 0.178 * r],
      [R * 1.11, 0.391 * r], [R * 0.905, crown - front + 0.074 * r], [0, crown - front + 0.074 * r]],
      [front - 0.071 * r, 0, z], 'x', fine ? 16 : 9);
    const flare = large ? 1.69 : chain ? 1.42 : 1.18;
    rc.lathe(kit.metal, [[R * 0.61, 0], [R * 1.076, 0], [R * flare, (L - crown) * 0.31],
      [R * flare, L - crown - 0.12 * R], [R * (flare - 0.11), L - crown], [R * 0.62, L - crown], [R * 0.61, 0]],
      [crown, 0, z], 'x', fine ? 16 : 9);
    C.muzzle(L, 0, z);
    if (feed === 'heavy') {
      // Short ventilated support with open slots down to the actual tube.
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        bx(rc, kit.mech, front + 0.181 * r, 2.11 * R * Math.sin(a), z + 2.11 * R * Math.cos(a), 0.384 * r, R * 0.842, R * 0.324, [-a, 0, 0]);
      }
      for (const x of [0.026, 0.354]) ring(rc, kit.metal, front + x * r, 0, z, 1.15 * R, 2.29 * R, R * 0.72);
    } else if (cannon) {
      // Exposed recuperators above the 40, below the smaller actions.
      const sign = large ? 1 : -1;
      for (const s of [-1, 1]) {
        const side = s * (large ? 0.096 : 0.073) * r;
        drum(p, kit.trim, 0.19 * r, sign * H, side, 0.058 * r, front, 12);
        drum(rc, kit.steel, front, sign * H, side, 0.028 * r, 0.393 * r, 10);
      }
      jacket(rc, kit.joint, front + 0.3 * r, front + 0.391 * r, sign * H * 0.52, 0, H * 1.85, 0.261 * r);
    }
    if (fine) {
      ring(rc, kit.steel, front + 0.047 * r, 0, z, R * 1.48, R * 1.716, R * 0.311, 14);
      if (chain) for (let i = 0; i < 5; i++) {
        const x = crown + R * (1.67 + i * 0.483);
        for (const side of [-1, 1]) bx(rc, kit.rubber, x, 0, side * R * 1.388, R * 0.239, R * 0.97, R * 0.099);
      }
    }
  }
  stationFeed(C, spec);
}

function stationFeed(C: WCtx, { feed, track, breech }: Station) {
  const { p, kit, r } = C;
  const fine = geoDetail() >= 1, pair = feed === 'pair', chain = feed === 'dual';
  if (feed === 'clip' || feed === 'side') {
    // A raked vertical clip with two open guides on the Bofors. The 20's
    // low side magazine sweeps outboard instead of blocking the sight.
    const up = feed === 'clip';
    const sections = up
      ? [[-0.396, 0.1, 0, 0.23, 0.104], [-0.421, 0.258, 0, 0.238, 0.133], [-0.633, 0.628, 0, 0.219, 0.122]]
      : [[-0.377, 0.04, 0, 0.202, 0.086], [-0.429, 0.139, 0.367, 0.211, 0.105], [-0.561, 0.307, 0.683, 0.173, 0.093]];
    const path = (scale: number, shift: number) => sections.map(([x, y, z, h, w]) =>
      rbox(0, 0, 0, h * r * scale, w * r, 8, 4).map(([, a, b]):V3 =>
        [x * r + a + shift * r, y * r + (up ? 0 : b), z * r + (up ? b : 0)]));
    p.loft(kit.trim, path(1, 0));
    for (const s of [-1, 1]) {
      p.loft(kit.hull2, path(0.211, 0.192 * s));
      if (fine) for (const d of [-1, 1]) {
        const [, a, b] = sections;
        p.strut(kit.metal, [a[0] * r, a[1] * r + (up ? 0 : s * a[4] * r), a[2] * r + (up ? s * a[4] * r : 0)],
          [(b[0] + d * 0.11) * r, b[1] * r + (up ? 0 : s * b[4] * r), b[2] * r + (up ? s * b[4] * r : 0)], 0.017 * r, 0.017 * r, 7);
      }
    }
    if (fine && up) for (const s of [-1, 1])
      p.cyl(kit.fitting, 0.047 * r, 0.032 * r, 0.336 * r, [-0.794 * r, 0.638 * r, s * 0.055 * r], 'x', 9);
  } else {
    for (const s of pair || chain ? [-1, 1] : [1]) {
      const z = s * (track + (chain ? 0.136 : 0.123)), depth = chain ? 0.63 : feed === 'heavy' ? 0.529 : 0.412;
      const x = -breech + depth * 0.35, h = chain ? 0.398 : feed === 'heavy' ? 0.456 : 0.329;
      // Side-loading ammunition boxes hang behind the axle. A transverse
      // tray holds the belt on the exposed return arc.
      jacket(p, kit.mech, (x - 0.17) * r, (x + 0.12) * r, -0.058 * r, z * 0.49 * r, 0.129 * r, Math.abs(z) * r);
      cbox(p, kit.hull2, x * r, -0.021 * r, z * r, depth * r, h * r, 0.26 * r, 0.036 * r);
      cbox(p, kit.joint, x * r, (h * 0.5 - 0.011) * r, z * r, (depth + 0.023) * r, 0.057 * r, 0.29 * r, 0.012 * r);
      const beltStart = pair ? 0.242 : 0.062;
      p.strut(kit.trim, [x * r, 0.104 * r, s * beltStart * r], [x * r, h * 0.48 * r, z * r], 0.047 * r, 0.037 * r, 8);
      if (fine) {
        const brass = { base: kit.uber, uid: METAL_FINISH.brass };
        for (const f of [-0.31, 0.31]) {
          const dx = (x + f * depth) * r;
          bx(p, kit.trim, dx, 0, z * r, 0.037 * r, (h + 0.061) * r, 0.279 * r);
          bx(p, kit.steel, dx, h * 0.22 * r, (z + s * 0.142) * r, 0.046 * r, 0.065 * r, 0.024 * r);
        }
        for (let i = 0; i < 7; i++) {
          const u = i / 6, y = (0.115 + 0.09 * u + 0.085 * Math.sin(Math.PI * u)) * r;
          const dz = (beltStart * (1 - u) * s + z * u) * r;
          p.cyl(brass, 0.031 * r, 0.022 * r, 0.217 * r, [(x - 0.093) * r, y, dz], 'x', 7);
          bx(p, kit.trim, (x - 0.021) * r, y, dz, 0.043 * r, 0.065 * r, 0.059 * r);
        }
      }
    }
  }
  // Independent sight head with recessed day and thermal apertures.
  // The twin's central optic fits between the two feed paths.
  const z = pair ? 0 : -(track + 0.115) * r, y = (pair ? 0.212 : feed === 'heavy' ? 0.316 : 0.251) * r;
  if (feed === 'heavy' || chain) {
    jacket(p, kit.joint, -0.118 * r, 0.139 * r, y * 0.56, z, y, 0.137 * r);
    jacket(p, kit.hull2, -0.256 * r, 0.251 * r, y - 0.148 * r, z, 0.139 * r, 0.268 * r);
    scope(p, kit, 0.193 * r, y - 0.146 * r, z, 0.071 * r, 0.21 * r, kit.glass);
    for (const a of [-1, 1]) p.strut(kit.metal, [-breech * r, 0, a * 0.067 * r], [-breech * r * 0.91, 0.174 * r, a * 0.09 * r], 0.023 * r, 0.023 * r, 8);
    p.strut(kit.metal, [-breech * r * 0.91, 0.174 * r, -0.09 * r], [-breech * r * 0.91, 0.174 * r, 0.09 * r], 0.026 * r, 0.026 * r, 8);
  }
  jacket(p, kit.mech, -0.087 * r, 0.143 * r, 0.109 * r, z * 0.539, 0.171 * r, Math.abs(z) + 0.116 * r);
  jacket(p, kit.hull2, -0.287 * r, 0.197 * r, y, z, 0.243 * r, 0.229 * r);
  jacket(p, kit.trim, 0.186 * r, 0.218 * r, y, z, 0.22 * r, 0.197 * r);
  for (const [dy, radius] of [[0.033, 0.062], [-0.058, 0.028]]) {
    drum(p, kit.glass, 0.21 * r, y + dy * r, z, radius * r, 0.04 * r, 12);
    if (fine) ring(p, kit.joint, 0.249 * r, y + dy * r, z, radius * 0.83 * r, radius * 1.125 * r, 0.032 * r, 12);
  }
}
