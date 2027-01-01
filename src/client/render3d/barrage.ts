import { Vector3 } from 'three';
import { RAMPS, type Fx3D } from './fx3d.ts';
import { gasScale } from './ordnance.ts';
import type { Rig } from './units-adapter.ts';

// The simulator orders a scatter pattern from left to right. Each of
// the three liners launches a tandem pair. On the Centipede the high,
// central marker is first, on the Siege Platform it is second.
export function barrageTube(rig: Rig, mount: number, lane: number): number {
  const tubes = rig.turrets[mount]?.muzzles;
  if (tubes?.length !== 3) return 0;
  return lane === 2 || tubes[0].position.z < tubes[1].position.z ? lane : 1 - lane;
}

const tip = new Vector3(), axis = new Vector3();

/** One pressure pulse and recoil bed, three independent gas jets. A
 * full howitzer cloud at each muzzle would hide both the brake and shot. */
export function barrageFlash(fx: Fx3D, rig: Rig, mount: number, bore: number, load: number) {
  const { tongue, lights, spill, alpha, add, windX, windZ } = fx.emitters;
  const expansion = gasScale(load, .76);
  const reach = Math.min(.48, .135 + 6.4 * bore) * expansion;
  const gain = fx.hdr * expansion;
  for (let lane = 0; lane < 3; lane++) {
    const tube = barrageTube(rig, mount, lane);
    if (!rig.muzzleWorld(mount, tip, tube) || !rig.muzzleDir(mount, axis, tube)) continue;
    const { x, y, z } = tip, { x: dx, y: dy, z: dz } = axis;
    tongue(x, y, z, dx, dy, dz, reach, 5.2, .057, RAMPS.ignition, .94 * gain);
    const sign = lane - 1;
    if (!sign) {
      spill(x, y, z, 2.2 * expansion, .143, RAMPS.blastSpill, .36 * gain, 0);
      lights.pulse(fx.eye, x, y, z, 3.4 * expansion, .123, 0xffb066, .73 * gain);
    }
    // Vented powder flows out of the bank. No inward plumes across
    // an adjacent crown or overlapping light pools inside the cluster.
    const flat = Math.hypot(dx, dz) || 1;
    const vx = sign ? -dz * sign / flat : -dx * dy / flat;
    const vy = sign ? 0 : flat;
    const vz = sign ? dx * sign / flat : -dz * dy / flat;
    tongue(x, y, z, vx, vy, vz, reach * .55, 3.1, .046, RAMPS.exhaust, .53 * gain);
    const speed = reach * 8;
    alpha.emit(x, y, z, vx * speed + windX, vy * speed + .23, vz * speed + windZ,
      .66, reach * .36, reach * 1.9, sign * 2.4, 4.7, .65, 1, RAMPS.powder);
    add.emit(x, y, z, vx * speed + dx * 5, vy * speed + dy * 5, vz * speed + dz * 5,
      .124, bore, .008, 0, 3.8, -5, 3, RAMPS.spark, gain);
  }
}
