// A common traverse bearing under a single gun or a matched pair. Keep the
// large shapes at battle LOD. The outer cheeks carry the weapon's services.
import { Group } from 'three';
import type { ModuleDef } from '../../../shared/types.ts';
import { Bld, geoDetail } from '../geo.ts';
import type { Kit } from '../materials.ts';
import type { Turret } from '../weapons3d.ts';
import { block } from './shapes.ts';

export function fitBattery(kit: Kit, mod: ModuleDef, main: Turret, mate?: Turret, offset = 0): void {
  const b = new Bld(), r = main.r;
  const lift = mate ? r * 0.26 : 0;
  if (mate) {
    // The motor is on the centreline. Slip both receivers sideways inside
    // that frame so traverse, elevation, recoil and ammo remain hierarchical.
    for (const part of main.yaw.children) {
      part.position.z -= offset;
      part.position.y += lift;
    }
    mate.yaw.position.set(0, lift, offset);
    mate.coupled = true;
    main.yaw.add(mate.yaw);
    block(b, kit.mech, -0.08*r, -0.034*r, 0, 1.55*r, 3.78*r, 0.25*r,
      { ch: 0.32*r, bot: 0.06*r, top: [1.06, 1.06] });
    block(b, kit.armor, -0.07*r, 0.13*r, 0, 1.61*r, 3.95*r, 0.15*r, { ch: 0.33*r });
    // Armoured spine separates the two recoil paths, with one shared sight.
    block(b, kit.armor2, -0.16*r, lift, 0, 1.52*r, 0.32*r, 0.59*r,
      { top: [0.68, 0.78], shift: [-0.18*r, 0], ch: 0.094*r });
    b.box(kit.glass, 0.12*r, 0.13*r, 0.23*r, 0.24*r, lift + 0.48*r, 0, 0.02*r);
    b.box(kit.glow, 0.04*r, 0.044*r, 0.16*r, 0.31*r, lift + 0.49*r, 0, 0);
  }
  const rack = ['rocketPod', 'missileRack', 'mortar', 'artillery'].includes(mod.visual);
  const energy = ['laser', 'rail', 'tesla', 'plasma', 'heatray', 'emp', 'sonic', 'slowbeam', 'gravity'].includes(mod.visual);
  const y = lift + 0.04*r;
  for (const side of [-1, 1]) {
    const edge = side * (offset + 0.87*r);
    // Splayed blast shields for racks, long radiator rails for energy
    // weapons, short angular recoil cheeks and feed drums for ballistics.
    const length = (rack ? 1.32 : energy ? 1.92 : 1.52) * r;
    const height = (rack ? 0.78 : energy ? 0.38 : 0.49) * r;
    const x = (energy ? -0.21 : -0.12) * r;
    block(b, kit.mech, x, y - 0.06*r, edge - side*0.15*r, length, 0.49*r, height*0.68,
      { ch: 0.11*r, bot: 0.05*r });
    block(b, kit.armor, x, y, edge, length, 0.32*r, height,
      { top: [rack ? 0.65 : 0.83, 0.82], shift: [-0.13*r, side*(rack ? 0.1 : -0.04)*r], ch: 0.096*r });
    if (energy) {
      b.box(kit.trim, 1.39*r, 0.085*r, 0.22*r, x - 0.1*r, y + height, edge, 0.02*r);
      b.box(kit.rail, 1.22*r, 0.057*r, 0.087*r, x - 0.1*r, y + height + 0.039*r, edge, 0);
      if (geoDetail() >= 1) for (let i = 0; i < 6; i++)
        b.box(kit.steel, 0.059*r, 0.092*r, 0.24*r, x + (i*0.16 - 0.6)*r, y + height + 0.058*r, edge, 0);
    } else if (rack) {
      b.box(kit.shell, 0.73*r, 0.084*r, 0.18*r, x - 0.14*r, y + height, edge + side*0.1*r, 0.024*r);
      b.box(kit.hazard, 0.15*r, 0.089*r, 0.19*r, x + 0.05*r, y + height, edge + side*0.1*r, 0);
    } else {
      b.cylb(kit.joint, 0.27*r, 0.43*r, 0.038*r, [-0.59*r, y + 0.28*r, edge - side*0.19*r], side>0?'z':'-z', 12);
      b.cylb(kit.panel, 0.205*r, 0.057*r, 0.024*r, [-0.59*r, y + 0.28*r, edge + side*0.235*r], side>0?'z':'-z', 10);
      b.box(kit.shell, 0.54*r, 0.08*r, 0.205*r, 0.034*r, y + height, edge - side*0.04*r, 0.02*r);
    }
  }
  const saddle = new Group();
  saddle.userData.torso = true; // keep hull hardware out of module picking
  b.mount(saddle);
  main.yaw.add(saddle);
}
