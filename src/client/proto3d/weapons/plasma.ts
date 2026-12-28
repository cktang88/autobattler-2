// Plasma injectors. +X points down the evacuated bore. The yoke carries
// the pump, the accelerator recoils inside it and the compression carriage
// cycles independently along the two exposed axial guides.
import { geoDetail, type V3 } from '../geo.ts';
import { bx, cable, cbox, detail, drum, ring, type WCtx } from './wkit.ts';

function pump(C: WCtx, heavy: boolean, fine: boolean) {
  const { r, kit, p } = C;
  const lv = C.arm < 0.34 ? 0 : C.arm < 0.67 ? 1 : 2;
  const w = r * (lv === 2 ? 0.69 : lv ? 0.60 : 0.48);
  const l = r * (heavy ? 1.74 : 1.49);
  C.mh = { l, w, h: r * (heavy ? 0.65 : 0.56), lv };
  C.acc = true;
  // Chamfered vacuum vessel with a removable end flange and a sloped
  // saddle supporting the heat exchanger on each side of the manifold.
  const section = (x: number, y: number, z: number, h: number, b: number, s = 1): V3[] =>
    [[-1, -.56], [-.68, -1], [.68, -1], [1, -.56], [1, .45], [.6, 1], [-.6, 1], [-1, .45]]
      .map(([a, c]) => [x * l - c * h * r * .18, (y + c * h) * r, (s * z + a * b - s * c * h * .2) * w]);
  p.loft(kit.mech, [
    section(-.69, 0, 0, .21, .43), section(-.54, 0, 0, .314, .64),
    section(-.16, 0, 0, .31, .65), section(.31, 0, 0, .243, .48),
  ]);
  drum(p, kit.mech, -.796 * l, 0, 0, .212 * r, .14 * l, 16);
  ring(p, kit.fitting, -.77 * l, 0, 0, .137 * r, .225 * r, .06 * r, 16);
  p.loft(kit.hull2, [
    section(-.645, .163, 0, .067, .371), section(-.51, .23, 0, .157, .487),
    section(-.165, .241, 0, .149, .466), section(.176, .239, 0, .038, .323),
  ]);
  if (fine) {
    bx(p, kit.trim, -.342 * l, .38 * r, 0, .31 * l, .026 * r, .579 * w);
    for (let i = 0; i < 6; ++i) bx(p, kit.metal, (-.472 + i * .051) * l, .403 * r, 0,
      .028 * l, .032 * r, .54 * w, [0, 0, -.47]);
  }
  for (const s of [-1, 1]) {
    const guard = (x: number, y: number, z: number, h: number, b: number) => section(x, y, z, h, b, s);
    p.loft(kit.hull, [
      guard(-.631, .048, .481, .115, .213), guard(-.511, .064, .638, .257, .282),
      guard(-.21, .055, .728, .263, .303), guard(-.148, .042, .701, .202, .267),
    ]);
    p.loft(kit.hull2, [
      guard(-.151, .036, .628, .165, .22), guard(-.091, .04, .69, .225, .253),
      guard(.124, .023, .652, .198, .239), guard(.386, -.034, .483, .082, .124),
    ]);
    if (!fine) continue;
    // Recessed pump controller, inboard of the return plumbing.
    const cx = -0.35 * l, cz = s * w * 0.644;
    cbox(p, kit.mech, cx, 0.31*r, cz, l*0.307, r*0.103, w*0.357, r*0.021);
    cbox(p, kit.panel, cx, 0.362*r, cz, l*0.29, r*0.058, w*0.328, r*0.012);
    for (const dx of [-0.104, 0.104]) {
      drum(p, kit.trim, cx+dx*l, 0.373*r, cz, r*0.029, r*0.026, 10, 'y');
      drum(p, kit.steel, cx+dx*l, 0.396*r, cz, r*0.016, r*0.009, 6, 'y');
    }
    // A sealed service cover bridges the slope. Keep the port heads
    // clear of the serial and sink both sockets into the same plane.
    const port = s * w * 1.097;
    cbox(p, kit.mech, cx, r*.045, s*w*.963, l*.334, r*.229, w*.177, r*.028);
    cbox(p, kit.hull, cx, r*.045, s*w*1.053, l*.314, r*.192, w*.085, r*.021);
    for (const dx of [-.117, .117]) {
      ring(p, kit.trim, cx+dx*l, r*.045, port, 0, r*.037, w*.024, 12, 'z');
      ring(p, kit.fitting, cx+dx*l, r*.045, port+s*w*.014, r*.012, r*.026, w*.015, 8, 'z');
    }
    // Jacketed return with couplers sunk through both castings.
    const z = s * w * .591;
    cable(p, kit.fitting, [-l * .432, .268 * r, z], [.122 * l, .17 * r, z * .83],
      r * .033, [0, .141 * r, 0], 6, 8);
    drum(p, kit.joint, -.435 * l, .255 * r, z, .057 * r, .093 * r, 10, 'y');
    drum(p, kit.metal, .081 * l, .167 * r, z * .83, .056 * r, .091 * r, 10, 'y');
  }
}

export function plasmaInjector(C: WCtx) {
  const { r, p, rc, kit, action } = C;
  const heavy = C.mod.id === 'siegeplasma', compact = C.mod.id === 'plasmaorb';
  const split = C.mod.id === 'voidlance', beam = C.mod.projectile !== 'orb';
  detail(C);
  const fine = geoDetail() >= 1;
  pump(C, heavy, fine);
  const L = r * (heavy ? 2.08 : compact ? 1.52 : split ? 2.68 : 2.38);
  const a = r * (heavy ? .264 : compact ? .206 : split ? .125 : .151);
  const seg = fine ? 24 : 10;
  const face = split ? .845 : 1;
  const d = face * L;
  const at = (x: number, y: number, z: number): V3 => [x * L, y * a, z * a];
  // Insulated injector and split breech flange. Only a narrow seam in
  // the sleeve and the deeply recessed cathode emit light.
  drum(p, kit.mech, .045 * L, 0, 0, 1.22 * a, .29 * L, seg);
  ring(p, kit.hull2, .296 * L, 0, 0, a, 1.344 * a, .061 * L, seg);
  drum(rc, kit.joint, .175 * L, 0, 0, .881 * a, d - 1.34 * a - .175 * L, seg);
  ring(rc, kit.plasma, .399 * L, 0, 0, .858 * a, .92 * a, .042 * L, seg);
  ring(rc, kit.fitting, .367 * L, 0, 0, .83 * a, 1.069 * a, .044 * L, seg);
  // Travelling armature. Opposed bus bars meet its flanges at mid-height.
  C.travel = [-(compact ? .097 : .15) * r, 0, 0];
  const end = split ? .616 : .69;
  ring(action, kit.mech, .554 * L, 0, 0, .9 * a, 1.12 * a, .17 * L, seg);
  for (const x of [.485, end]) {
    ring(action, kit.metal, x * L, 0, 0, .883 * a, 1.215 * a, .036 * L, seg);
    if (fine) ring(action, kit.fitting, (x + .019) * L, 0, 0, a, 1.18 * a, .009 * L, seg);
  }

  if (beam && !split) {
    // Heat shield along the long free span between the carriage and iris.
    ring(rc, kit.metal, .806 * L, 0, 0, .851 * a, .941 * a, .156 * L, seg);
    ring(rc, kit.joint, .854 * L, 0, 0, .87 * a, 1.045 * a, .042 * L, seg);
  }
  for (const s of [-1, 1]) {
    const offset = split ? 2.46 : heavy ? 1.63 : 1.38;
    const spar = (x: number, z: number, h: number, b: number, y = 0): V3[] =>
      [[-1, -.65], [-.49, -1], [.57, -1], [1, -.51], [1, .56], [.43, 1], [-.64, 1], [-1, .58]]
        .map(([u, v]) => at(x - v * .021, y + v * h, s * (z - v * .117) + u * b));
    // The Void Lance uses long outrigger electrodes. The short projector
    // has broad, nearly flush cheeks. Siege gets two external accumulators.
    rc.loft(kit.hull2, [
      spar(.149, 1.013, .54, .423), spar(.31, offset, .96, .459),
      spar(split ? .72 : .51, offset, .84, .418),
      spar(split ? .94 : compact ? .769 : .706, split ? 2.01 : 1.124, split ? .505 : .318, .257),
    ]);
    if (split) {
      rc.loft(kit.metal, [spar(.756, 2.34, .57, .34), spar(.954, 2, .485, .332), spar(1, 1.866, .297, .225)]);
      rc.strut(kit.mech, at(.693, 0, s), at(.774, 0, 2.32 * s), .23 * a, .278 * a, 8);
    }
    if (heavy || compact) {
      const z = s * offset * a;
      drum(rc, kit.metal, .381 * L, .12 * a, z, .54 * a, .366 * L, seg);
      ring(rc, kit.mech, .661 * L, .12 * a, z, .495 * a, .613 * a, .057 * L, seg);
      if (fine) {
        ring(rc, kit.trim, .53 * L, .12 * a, z, .502 * a, .578 * a, .024 * L, seg);
        rc.loft(kit.hull2, [
          spar(.368, offset + .374, .45, .132), spar(.403, offset + .451, .572, .194),
          spar(.505, offset + .451, .498, .194), spar(.582, offset + .39, .177, .173),
        ]);
      }
      drum(rc, kit.steel, .702 * L, .12 * a, z, .253 * a, .138 * L, 10);
      drum(rc, kit.mech, .797 * L, .12 * a, z, .365 * a, .068 * L, 12);
    }
    rc.loft(kit.hull, [
      spar(.281, offset, .137, .334, .735), spar(.352, offset, .233, .478, .83),
      spar(.487, offset, .214, .42, .776), spar(split ? .816 : .634, split ? 2.24 : offset * .89, .11, .266, .553),
    ]);
    const z = s * .816;
    rc.strut(kit.metal, at(.31, .925, z), at(face - 1.34 * a / L, .715, z), .117 * a, .106 * a, 8);
    if (fine) {
      // Layered inspection strip over the outer conductor. The strip
      // recoils with the electrode and the power slide moves underneath.
      const plateZ = s * (offset + (heavy || compact ? .64 : .425)) * a;
      const pad = (heavy || compact ? .454 : .41) * L;
      cbox(rc, kit.trim, pad, a*.17, plateZ, L*.164, a*.59, a*.145, a*.052);
      cbox(rc, kit.panel, pad, a*.17, plateZ+s*a*.069, L*.15, a*.437, a*.083, a*.032);
      cbox(rc, kit.mech, pad, a*.17, plateZ+s*a*.115, L*.116, a*.209, a*.052, a*.019);
      for (let i=0;i<3;i++) bx(rc, kit.plasma, pad+L*.032*(i-1), a*.17,
        plateZ+s*a*.146, L*.024, a*.078, a*.017);
      rc.strut(kit.fitting, at(.327, .945, z), at(.511, .914, z), .172 * a, .153 * a, 8);
      rc.strut(kit.trim, at(.286, -.96, z), at(face - 1.34 * a / L, -.715, z), .155 * a, .111 * a, 8);
    }
  }

  // Annular electrode behind a dark tungsten shield. Its recessed inner
  // wall is visible in a head-on view. A central plug masks the glow.
  const k = beam ? .86 : heavy ? 1.25 : 1.12;
  const profile = [[.64, -1.63], [1.15, -1.63], [1.287, -1.48], [1.287, -.91],
    [1.073, -.78], [1.073, -.136], [.972, 0], [.767, 0], [.674, -.194], [.64, -1.63]];
  rc.lathe(kit.mech, profile.map(([rad, x]): [number, number] => [rad * a * k, x * a]), [d, 0, 0], 'x', seg);
  ring(rc, kit.metal, d - .22 * a, 0, 0, a * k, 1.121 * a * k, .188 * a, seg);
  ring(rc, kit.steel, d - .017 * a, 0, 0, .761 * a * k, .895 * a * k, .05 * a, seg);
  ring(rc, kit.plasma, d - .72 * a, 0, 0, 0, .675 * a * k, .06 * a, seg);
  drum(rc, kit.trim, d - .834 * a, 0, 0, .338 * a * k, .452 * a, 12);
  if (fine) for (let i = 0; i < 8; i++) {
    const theta = i * Math.PI / 4, radius = 1.18 * a * k;
    rc.cyl(kit.fitting, .067 * a, .067 * a, .132 * a,
      [d - .898 * a, radius * Math.cos(theta), radius * Math.sin(theta)], 'x', 6);
  }
  C.muzzle(L + r * .05, 0, 0);
  C.t.shot = beam ? 'beam' : 'orb';
  C.t.rate = 1.6;
}
