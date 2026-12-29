// The moving point in a rocket record is its nose. The motor and its plume
// must remain outside the cell even when the launcher outruns the simulation's
// low initial boost speed.
import { Vector3, MathUtils } from 'three';
import type { Rig } from './units-adapter.ts';

const tip = new Vector3(), axis = new Vector3();

export class Booster {
  readonly length: number;
  readonly diameter: number;
  readonly exposed: boolean;
  readonly nose = new Vector3();
  readonly direction = new Vector3();
  private readonly bore = new Vector3();
  private readonly mouth = new Vector3();
  private readonly drift = new Vector3();
  private readonly tube: number;
  private readonly mount: number;
  private released = false;
  visible = 0;
  plumeLimit = 0;
  lit = false;

  constructor(rig: Rig | undefined, mount: number, tube: number, origin: Vector3, launch: Vector3,
              length: number, diameter: number) {
    const store = rig?.turrets?.[mount]?.store;
    this.length = store ? store.length * rig!.root.scale.x : length;
    this.diameter = store ? store.diameter * rig!.root.scale.x : diameter;
    this.exposed = store?.exposed ?? false;
    this.mouth.copy(origin);
    this.bore.copy(launch);
    this.direction.copy(launch);
    this.mount = mount;
    this.tube = tube;
  }

  /** dx/dz are displacements from the first interpolated snapshot. y is
   * absolute and already includes target height and simulated loft. */
  advance(rig: Rig | undefined, dx: number, y: number, dz: number, progress: number) {
    const distance = Math.hypot(dx, dz);
    const L = this.length, D = this.diameter;
    const relative = distance / L;
    const muzzle = rig?.muzzleWorld(this.mount, tip, this.tube);
    if (!this.released) {
      // The case rides the moving rail while captive. Inherit its displacement
      // on release, then steer it out gradually over the flight to impact.
      if (muzzle) {
        this.drift.subVectors(muzzle, this.mouth);
        if (rig?.muzzleDir(this.mount, axis, this.tube)) this.bore.copy(axis);
      }
      this.released = relative >= 1.5 || progress >= .33;
    }
    const steer = Math.max(MathUtils.smoothstep(relative, 1, 6), MathUtils.smoothstep(progress,.16,1));
    const k = 1 - steer * progress;
    const { nose, mouth, bore, drift } = this;
    nose.set(mouth.x + dx * steer, MathUtils.lerp(mouth.y, y, steer), mouth.z + dz * steer)
      .addScaledVector(bore, distance * (1-steer))
      .addScaledVector(drift, k);
    this.visible = this.exposed ? 1 : Math.min(1, relative);
    // Limit even the translucent outer plume to the distance from the
    // moving tube. The air gap keeps the bloom off the launcher lip.
    this.plumeLimit = Math.max(0, Math.min(distance, muzzle ? nose.distanceTo(muzzle) : distance) - L - D * 1.5);
    return nose;
  }

  orient(dx: number, dy: number, dz: number) {
    // Sideways motion of a moving vehicle isn't a turn of the missile.
    const k = MathUtils.smoothstep(this.plumeLimit, 0, this.length);
    return this.direction.copy(this.bore).lerp(axis.set(dx,dy,dz), k).normalize();
  }
}
