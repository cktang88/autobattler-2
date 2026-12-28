// Battlements for giant weapons. The load path runs from the deck through a saddle
// and a pair of cheeks into the actual pitch axle, including on a rotating torso
// where units3d removes the standard turret yoke. All pieces traverse with the gun.
import type { ModuleDef } from '../../../shared/types.ts';
import { Bld, geoDetail } from '../geo.ts';
import type { Kit } from '../materials.ts';
import type { Turret } from '../weapons3d.ts';
import { bx, cbox, shell } from '../weapons/wkit.ts';

export function giantMount(t: Turret, kit: Kit, mod: ModuleDef, primary: boolean) {
  if (mod.kind !== 'weapon' || mod.projectile === 'melee' || mod.visual === 'charge') return;
  const { x, y, z } = t.pitch.position;
  const r = t.r;
  const launcher = mod.visual === 'rocketPod' || mod.visual === 'missileRack' || mod.visual === 'cruise';
  const energy = mod.visual === 'rail' || mod.visual === 'gauss' || mod.visual === 'plasma' ||
    mod.visual === 'laser' || mod.visual === 'tesla' || mod.visual === 'heatray' || mod.visual === 'emp';
  // Low and wide beneath launch cells, deep aft of a cannon for its recuperators.
  const large = r > 1, xl = r > 2;
  const width = r * (launcher ? 0.81 : large ? 0.75 : 0.62);
  const back = r * (primary ? 1.1 : 0.87), nose = r * (launcher ? 0.54 : 0.72);
  const h = r * (primary ? 0.58 : 0.48), seat = y - h;
  const b = new Bld();
  // A deep keel reaches the support even under a small replacement gun.
  shell(b, kit.mech, [
    [x - back, width * 0.66, width * 0.59, h * 0.47],
    [x - back * 0.61, width, width * 0.85, h * 0.64],
    [x + nose * 0.46, width, width * 0.83, h * 0.57],
    [x + nose, width * 0.55, width * 0.46, h * 0.38],
  ], seat - h * 0.18, z);
  // Through-pin tied directly to the trunnions, which stay fixed as the gun elevates.
  const pin = launcher ? y - h * 0.56 : y;
  b.cyl(kit.joint, r * 0.103, r * 0.103, 2 * width + r * 0.26, [x, pin, z - width - r * 0.13], 'z', 10);
  for (const s of [-1, 1]) {
    const side = z + s * width, lip = side + s * r * 0.16;
    const height = launcher ? h * 0.61 : h * 1.15;
    // Tapered shoe and bare steel slide sit below the moving barrel.
    shell(b, kit.armor2, [
      [x - back * 0.84, r * 0.1, r * 0.076, height * 0.66],
      [x - r * 0.2, r * 0.164, r * 0.119, height],
      [x + r * 0.16, r * 0.158, r * 0.112, height],
      [x + nose, r * 0.078, r * 0.05, height * 0.48],
    ], seat, side);
    cbox(b, kit.shell, x - r * 0.042, seat + height * 0.38, side + s * r * 0.12,
      r * 0.94, height * 0.45, r * 0.121, r * 0.04, [0, 0, -0.11], 0.85);
    b.cyl(kit.mech, r * 0.153, r * 0.147, r * 0.15, [x, pin, lip - s * r * 0.078], s > 0 ? 'z' : '-z', 12);
    b.cyl(kit.joint, r * 0.09, r * 0.077, r * 0.036,
      [x, pin, lip + s * r * 0.066], s > 0 ? 'z' : '-z', 8);
    const rear = x - back * 0.67, cap = seat + height * 0.75;
    if (launcher) {
      // Paired actuator housings point up toward the forward crossmember.
      b.strut(kit.steel, [x, seat, side], [x + nose * 0.88, seat + height * 0.67, side], r * 0.056, r * 0.056, 8);
      cbox(b, kit.armor, rear, cap, side, r * 0.4, r * 0.2, r * 0.23);
      bx(b, kit.hazard, rear, cap + r * 0.102, side, r * 0.104, r * 0.018, r * 0.194);
    } else if (mod.visual === 'gatling') {
      // Keep the loader and its feed path open. Twin hydraulic cylinders
      // lean into the outer bearing instead of boxing in the ammunition.
      const a: [number, number, number] = [rear - r * 0.16, cap - r * 0.13, side];
      const c: [number, number, number] = [x - r * 0.114, pin, lip];
      const mid: [number, number, number] = [a[0] * 0.32 + c[0] * 0.68, a[1] * 0.32 + c[1] * 0.68, a[2] * 0.32 + c[2] * 0.68];
      b.strut(kit.joint, a, mid, r * 0.092, r * 0.084, 12);
      b.strut(kit.steel, mid, c, r * 0.055, r * 0.055, 10);
      b.cylb(kit.hull, r * 0.109, r * 0.252, r * 0.018, [a[0], a[1], side - r * 0.126], 'z', 12);
      if (geoDetail() >= 1) {
        for (let k = 0; k < 6; k++) {
          const angle = k * Math.PI / 3;
          b.cyl(kit.steel, r * 0.014, r * 0.014, r * 0.018,
            [x + r * 0.119 * Math.cos(angle), pin + r * 0.119 * Math.sin(angle), lip + s * r * 0.065],
            s > 0 ? 'z' : '-z', 6);
        }
      }
    } else if (energy) {
      // Sloped ceramic capacitor jacket with a recessed heat exchanger.
      // Keep the charge indicator small and visible through the side port.
      shell(b, kit.armor, [
        [rear - r * 0.32, r * 0.095, r * 0.076, r * 0.28],
        [rear - r * 0.21, r * 0.16, r * 0.124, r * 0.39],
        [rear + r * 0.17, r * 0.16, r * 0.124, r * 0.39],
        [rear + r * 0.34, r * 0.115, r * 0.082, r * 0.28],
      ], cap - r * 0.2, side);
      cbox(b, kit.mech, rear, cap + r * 0.19, side, r * 0.32, r * 0.021, r * 0.17);
      if (geoDetail() >= 1) {
        for (let i = -2; i <= 2; i++) bx(b, kit.joint, rear + r * 0.054 * i,
          cap + r * 0.2, side, r * 0.021, r * 0.022, r * 0.156, [0, 0, -0.25]);
        bx(b, kit.trim, rear, cap, lip, r * 0.26, r * 0.063, r * 0.018);
        bx(b, kit.plasma, rear - r * 0.076, cap, lip + s * r * 0.011, r * 0.064, r * 0.024, r * 0.01);
      }
    } else {
      // Kinetic guns use long recuperators and an aft ammunition box.
      cbox(b, kit.armor, rear, cap, side, r * 0.51, r * 0.29, r * 0.31);
      b.cyl(kit.joint, r * 0.071, r * 0.071, r * 0.52, [rear, cap, lip], 'x', 8);
      bx(b, kit.hazard, rear, cap + r * 0.147, side, r * 0.12, r * 0.014, r * 0.23);
    }
    if (geoDetail() >= 1 && large) {
      const count = xl ? 5 : 3;
      for (let i = 0; i < count; i++) bx(b, kit.trim, x - r * 0.32 + i * r * 0.089,
        seat + height * 0.42, lip + s * r * 0.016, r * 0.045, height * 0.21, r * 0.023, [0, 0, -0.31]);
    }
  }
  b.mount(t.yaw);
  t.tris += b.tris;
}
