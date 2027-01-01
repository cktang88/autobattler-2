// The moving point in a rocket record is its nose. The motor and its plume
// must remain outside the cell even when the launcher outruns the simulation's
// low initial boost speed.
import { Vector3, MathUtils } from 'three';
import { cruiseLoft } from '../../shared/sim/artillery.ts';
import type { SimProjectile } from '../../shared/sim/types.ts';
import type { Rig } from './units-adapter.ts';

const tip = new Vector3(), axis = new Vector3();

export class Booster {
  readonly length: number;
  readonly diameter: number;
  readonly exposed: boolean;
  readonly nose = new Vector3();
  readonly direction = new Vector3();
  private readonly dorsal = new Vector3(0,1,0);
  private lastSpin?: number;
  private readonly bore = new Vector3();
  private readonly mouth = new Vector3();
  private readonly drift = new Vector3();
  private readonly inherited?: Vector3;
  private readonly carrier = new Vector3();
  private readonly releaseDistance: number;
  private readonly offsetX: number;
  private readonly offsetZ: number;
  private readonly tube: number;
  private readonly mount: number;
  private released = false;
  private detached = false;
  private restoredAt?: number;
  visible = 0;
  deployment = 0;
  plumeLimit = 0;
  lit = false;
  /** Flight age at the first clear ignition. Separate from the wake
   * cursor, which must follow even a barely exposed exhaust. */
  ignitionAge?: number;

  constructor(rig: Rig | undefined, mount: number, tube: number, origin: Vector3, launch: Vector3,
              length: number, diameter: number, simX = origin.x, simZ = origin.z) {
    const store = rig?.turrets?.[mount]?.store;
    this.length = store ? store.length * rig!.root.scale.x : length;
    this.diameter = store ? store.diameter * rig!.root.scale.x : diameter;
    this.exposed = store?.exposed ?? false;
    if(rig?.jet)this.inherited=new Vector3();
    // A fast aircraft can close on the case before boost builds up. Carry
    // its forward movement for a fuselage length, past the wing and nose.
    this.releaseDistance = Math.max(1.5 * this.length, rig?.jet ? rig.L : 0);
    this.offsetX = origin.x - simX;
    this.offsetZ = origin.z - simZ;
    if (rig) this.carrier.copy(rig.root.position);
    this.mouth.copy(origin);
    this.bore.copy(launch);
    this.direction.copy(launch);
    this.mount = mount;
    this.tube = tube;
    this.seat(rig);
  }

  private seat(rig: Rig | undefined) {
    const ms = rig?.turrets?.[this.mount]?.muzzles;
    const frame = ms?.[this.tube % ms.length]?.matrixWorld;
    if (frame) this.dorsal.setFromMatrixColumn(frame,1).normalize();
  }

  /** Carry the rail's roll into free flight. Transport the dorsal axis
   * through steep climbs where using world up would flip the vanes.
   * An unguided motor can start spinning only after the tube is clear. */
  bank(facing: Vector3, age: number, guided: boolean): Vector3 {
    const up = this.dorsal;
    up.addScaledVector(facing,-facing.dot(up));
    if (up.lengthSq()<1e-7) {
      up.set(0,0,1);
      if(Math.abs(facing.z)>.9) up.set(0,1,0);
      up.addScaledVector(facing,-facing.dot(up));
    }
    up.normalize();
    if (!guided && this.deployment>0) {
      if (this.lastSpin!==undefined) up.applyAxisAngle(facing,(age-this.lastSpin)*7);
      this.lastSpin=age;
    }
    return up;
  }

  /** A replay seek can land during ejection or well after separation.
   * Keep a captive case on the guide. A free one has already acquired
   * its own bearing and can no longer be steered by the rail. */
  resume(x: number, z: number, progress: number) {
    this.restoredAt = progress;
    this.ignitionAge = -1;
    const dx = x - this.mouth.x, dz = z - this.mouth.z;
    this.detached = this.released = Math.hypot(dx, dz) >= this.length * 1.5
      && Math.hypot(dx + this.offsetX, dz + this.offsetZ) >= this.releaseDistance;
    if(this.detached)this.dorsal.set(0,1,0);
  }

  /** The restored snapshot has no previous position to differentiate.
   * Use the tangent of the simulated loft until motion takes over. */
  heading(p: SimProjectile, q: number, angle: number, rise: number, lofts: boolean) {
    if (lofts && p.loft) {
      const slope = p.kind === 'rocket' ? 4 * (1 - 2*q) : p.lofted
        ? (cruiseLoft(q+.001) - cruiseLoft(q-.001)) * 500
        : Math.PI * Math.cos(Math.PI*q);
      rise += p.loft * slope;
    }
    return this.direction.set(Math.cos(angle), rise / Math.max(.1, p.total ?? 1), Math.sin(angle)).normalize();
  }

  /** dx/dz are displacements from the first interpolated snapshot. y is
   * absolute and already includes target height and simulated loft. */
  advance(rig: Rig | undefined, dx: number, y: number, dz: number, progress: number, cruise=false) {
    if (this.restoredAt !== undefined && progress > this.restoredAt) this.restoredAt = undefined;
    const distance = Math.hypot(dx, dz);
    const L = this.length, D = this.diameter;
    const relative = distance / L;
    const muzzle = rig?.muzzleWorld(this.mount, tip, this.tube);
    this.inherited?.copy(this.drift);
    if (!this.released) {
      // The case rides the moving rail while captive. Inherit its displacement
      // on release, then steer it out gradually over the flight to impact.
      if (muzzle && rig) {
        if (relative <= 1) {
          this.drift.subVectors(muzzle, this.mouth);
          if (rig.muzzleDir(this.mount, axis, this.tube)) this.bore.copy(axis);
          this.seat(rig);
        } else {
          // A slewing turret cannot steer a detached missile sideways.
          this.drift.add(rig.root.position).sub(this.carrier);
        }
        this.carrier.copy(rig.root.position);
      }
      this.released = distance >= this.releaseDistance || progress >= .27;
    }
    // Fade the bore correction on long climbs with zero first, second
    // and third derivatives at handoff. Start only after the tail clears.
    const u=MathUtils.clamp((relative-1)/9,0,1);
    const arc=cruise ? 1-(1-u)**4*(1+4*u) : MathUtils.smoothstep(relative,1,6);
    const steer = this.detached ? 1 : Math.max(arc, MathUtils.smoothstep(progress,.16,1));
    // Match the actual hit position even when the first snapshot was away
    // from the tube. Delay convergence until the booster has built speed.
    const converge = this.detached ? 1 : MathUtils.smoothstep(progress,.27,1);
    this.inherited?.subVectors(this.drift,this.inherited).multiplyScalar(1-converge);
    const { nose, mouth, bore, drift } = this;
    nose.set(mouth.x + dx * steer, MathUtils.lerp(mouth.y, y, steer), mouth.z + dz * steer)
      .addScaledVector(bore, distance * (1-steer))
      .addScaledVector(drift, 1 - converge);
    nose.x -= this.offsetX * converge;
    nose.z -= this.offsetZ * converge;
    this.visible = this.exposed ? 1 : Math.min(1, relative);
    // The tail has to clear the lip before the first fin can come out.
    // Leave another gap behind the nozzle before lighting the main motor.
    const gap = Math.min(distance, muzzle ? nose.distanceTo(muzzle) : distance) - L;
    this.deployment = MathUtils.clamp(gap / (1.7 * D), 0, 1);
    this.plumeLimit = Math.max(0, gap - D * 1.5);
    return nose;
  }

  orient(dx: number, dy: number, dz: number, travel=0) {
    // The first two interpolation samples of a seek can be identical.
    // Hold the bearing through aim drift and corkscrew flutter.
    if (this.restoredAt !== undefined) return this.detached ? this.direction : this.direction.copy(this.bore);
    if (this.detached) return this.direction.set(dx,dy,dz).normalize();
    // Sideways motion of a moving vehicle isn't a turn of the missile.
    const k = MathUtils.smoothstep(this.plumeLimit, 0, this.length);
    axis.set(dx,dy,dz);
    if(this.inherited && travel>1e-5){
      // The case inherits the aircraft's translation. Its fins turn
      // towards the guided trajectory relative to that motion.
      axis.addScaledVector(this.inherited,-1/travel);
      if(axis.lengthSq()<1e-8)axis.copy(this.bore);
      else axis.normalize();
    }
    return this.direction.copy(this.bore).lerp(axis,k).normalize();
  }
}
