import { MathUtils, Vector3 } from 'three';
import type { Rig } from './units-adapter.ts';

const tip = new Vector3();
const SPLIT = .31;

/** The simulation orders a carpet laterally and assigns consecutive IDs
 * to the submunitions in each shot. Divide them among the actual slippers. */
export function dispenserCell(index: number, pellets: number, tubes: number) {
  const count = Math.max(1, Math.min(tubes, pellets));
  const tube = Math.floor(index * count / pellets);
  const start = Math.ceil(tube * pellets / count);
  return { tube, index: index-start, size: Math.ceil((tube+1)*pellets/count)-start };
}

/** One trajectory per simulated projectile. Before the casing splits,
 * only the first member of each group draws its common container. */
export class GravityRelease {
  readonly axis: Vector3;
  readonly origin: Vector3;
  readonly length: number;
  readonly diameter: number;
  readonly mount: number;
  readonly tube: number;
  readonly cluster: boolean;
  readonly leader: boolean;
  private readonly carrier = new Vector3();
  private readonly center = new Vector3();
  private readonly slot: number;
  private readonly direction = new Vector3();
  separated = false;
  opening = false;

  constructor(rig: Rig | undefined, mount: number, cell: ReturnType<typeof dispenserCell>,
              origin: Vector3, axis: Vector3, diameter: number) {
    this.mount = mount;
    this.tube = cell.tube;
    this.cluster = cell.size > 1;
    this.leader = cell.index === 0;
    this.origin = origin.clone();
    this.axis = axis.clone();
    const store = rig?.turrets?.[mount]?.store;
    this.length = store ? store.length * rig!.root.scale.x : diameter * 3;
    this.diameter = store ? store.diameter * rig!.root.scale.x : diameter;
    this.slot = ((cell.index+.5)/cell.size-.5)*this.length*.78;
  }

  advance(rig: Rig | undefined, q: number, tx: number, tz: number) {
    // While leaving the bay, inherit the carrier's motion. In particular
    // don't rotate a long bomb down through its own aft hinge on frame 2.
    if (q > 0 && q <= .24 && rig?.muzzleWorld(this.mount,tip,this.tube)) {
      this.carrier.subVectors(tip,this.origin).multiplyScalar(1/q);
      rig.muzzleDir(this.mount,this.axis,this.tube);
    }
    const {x,y,z} = this.origin;
    const free = MathUtils.smoothstep(q,this.cluster ? SPLIT : .14,.97);
    const fall = this.cluster ? q*(.54+.46*q) : q;
    this.center.set(x + (tx-x)*q*free, y+(.12-y)*fall, z+(tz-z)*q*free)
      .addScaledVector(this.carrier,q*(1-free));
    if (this.cluster) {
      this.opening = !this.separated && q >= SPLIT;
      this.separated = q >= SPLIT;
      // The first independent points lie along the length of the case.
      // All offsets decay to zero at their own simulated impact points.
      const spread = this.separated ? 1-MathUtils.smoothstep(q,.39,.94) : 0;
      this.center.addScaledVector(this.axis,spread*this.slot);
    }
    return this.center;
  }

  orient(q: number, dx: number, dy: number, dz: number) {
    return this.direction.set(dx,dy,dz).lerp(this.axis,1-MathUtils.smoothstep(q,.2,.62)).normalize();
  }
}
