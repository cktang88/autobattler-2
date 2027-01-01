import * as THREE from 'three';
import { contactPhase } from '../proto3d/foundry/giantGait.ts';
import type { Fx3D } from './fx3d.ts';
import type { FieldSurface } from './fieldSurface.ts';
import type { Ruts } from './ruts.ts';
import type { Rig } from './units-adapter.ts';

export interface ShoeContact {
  mesh: number;
  /** Ground-facing patch in the shoe's own coordinates. */
  local: THREE.Matrix4;
  lift: number;
  /** Fraction of the contact projection occupied by one half-sole. */
  rim?: number;
}

/** Find the actual sole once in the neutral pose. Ankle pivots can be a
 * long way behind the centre of a toe, particularly on the large walkers. */
export function shoeContacts(meshes: THREE.Mesh[], size: number, density: number): ShoeContact[] {
  const contacts: ShoeContact[] = [];
  const p = new THREE.Vector3(), box = new THREE.Box3();
  meshes.forEach((m, mesh) => {
    if (!/^shoe-?\d+$/.test(m.name)) return;
    const position = m.geometry.attributes.position;
    box.makeEmpty();
    for (let i = 0; i < position.count; ++i) {
      p.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld);
      if (p.y < .04 * size) box.expandByPoint(p);
    }
    if (box.isEmpty()) return;
    const { x, z } = box.getSize(p);
    const local = new THREE.Matrix4().makeScale(x * 1.76 / density, 1, z * 1.76 / density);
    box.getCenter(p).y = box.min.y;
    local.setPosition(p).premultiply(new THREE.Matrix4().copy(m.matrixWorld).invert());
    contacts.push({ mesh, local, lift: Math.min(x, z) * .61, rim: .49*density/1.76 });
  });
  return contacts;
}

const pose = new THREE.Matrix4();

interface FootRig {
  root: THREE.Object3D;
  meshMatrix(mesh: number, out: THREE.Matrix4): void;
  surface?: FieldSurface;
  S?: number;
}

// A rigid stance follows the average slope. A wide walker can bridge
// several triangles, leaving a small gap at an otherwise loaded heel.
function allowance(rig: FootRig) {
  return rig.surface ? .01 + .01375*((rig.S ?? 1)-1) : 0;
}

function airborne(rig: FootRig) {
  const p = rig.root.position;
  return p.y - (rig.surface?.height(p.x,p.z) ?? 0) > Math.max(.05,allowance(rig));
}

function clearance(rig: FootRig, sole: THREE.Matrix4) {
  const e = sole.elements;
  return e[13] - (rig.surface?.height(e[12],e[14]) ?? rig.root.position.y) - allowance(rig);
}

/** A heavy biped sets one sole down while the other overtakes the hull.
 * Advance the same gait clock as the rig, only as far as a straight
 * round travels to the near plate. Return the fraction of hull lead. */
export function shoeLead(rig:Rig|undefined, mesh:number, pin:THREE.Vector3, plate:THREE.Vector3,
    dx:number, dz:number): number {
  const soles=rig?.tpl?.soles;
  if(!rig || !soles || soles.length!==2 || rig.S<3 || airborne(rig))return 1;
  for(const shoe of soles){
    if(shoe.mesh!==mesh)continue;
    const center=rig.root.position;
    const range=Math.hypot(center.x-pin.x,center.z-pin.z);
    const fraction=Math.min(1,Math.hypot(plate.x-pin.x,plate.z-pin.z)/Math.max(.03,range));
    const step=rig.tpl.phaseK*rig.wsign*Math.hypot(dx,dz)*fraction;
    if(Math.abs(step)<.001)return 1;
    // Opposite feet share a half-cycle clock. Read the raised sole
    // from its current mesh so mirrored rigs and reverse travel work.
    rig.meshMatrix(mesh,pose);
    const raised=clearance(rig,pose.multiply(shoe.local))>1e-5;
    const clock=rig.wodo*rig.tpl.phaseK;
    const phase=clock-.5*Math.floor(2*clock)+(raised ? .5 : 0);
    const slide=contactPhase(phase+step)-contactPhase(phase);
    return Math.max(0,fraction*(1+rig.mv*slide/step));
  }
  return 1;
}

/** A crush on an outstretched tool transfers its load to the supporting
 * foot. Find the closest planted shoe on the victim, even in a turn. */
export function crushSole(rig: FootRig, contacts: ShoeContact[],
    x:number, z:number, out:THREE.Vector3): boolean {
  if (airborne(rig)) return false;
  let nearest=Infinity;
  for(const shoe of contacts) {
    rig.meshMatrix(shoe.mesh,pose);
    const e=pose.multiply(shoe.local).elements;
    const lift=rig.root.scale.y*shoe.lift;
    if (clearance(rig,pose)>.17*lift+.012) continue;
    const dx=x-e[12], dz=z-e[14], d=dx*dx+dz*dz;
    if(d>=nearest)continue;
    nearest=d;
    const edge=Math.min(1,.73*lift/Math.sqrt(d||1));
    out.set(e[12]+dx*edge,0,e[14]+dz*edge);
  }
  if (nearest===Infinity) return false;
  out.y=rig.surface?.height(out.x,out.z) ?? 0;
  return true;
}

/** One bit per lifted shoe. Arm well above the deck, then wait for the
 * sole to touch it. This ignores recoil, stance jitter and first sight. */
export function footfallDust(rig: FootRig & Pick<Rig,'S'>, contacts: ShoeContact[],
    raised: number, fx: Pick<Fx3D,'trackDust'>, ruts?: Pick<Ruts,'sole'>): number {
  for (let i = 0; i < contacts.length; ++i) {
    const shoe = contacts[i], bit = 1 << i;
    rig.meshMatrix(shoe.mesh, pose);
    const e = pose.multiply(shoe.local).elements;
    const height = clearance(rig,pose), lift = rig.root.scale.y * shoe.lift;
    if (height > .09 * lift) raised |= bit;
    else if ((raised & bit) && height < .006 * lift) {
      raised &= ~bit;
      // Pressure escapes across the sole. A wide foot pushes dust out
      // of both edges. Leave the grit behind as the hull moves on.
      const span = Math.hypot(e[8],e[10]), rim = shoe.rim ?? .14;
      if (rig.surface) ruts?.sole(pose,rim,contacts.length===2);
      const run = contacts.length===2 ? rim*Math.hypot(e[0],e[2]) : 0;
      const wide = lift > .36 ? 1 : 0;
      const root = rig.root.position;
      const outside = (e[12]-root.x)*e[8] + (e[14]-root.z)*e[10] < 0 ? -1 : 1;
      for (let side = -wide; side <= wide; side += 2) {
        // Small feet share a single pressure pulse, directed away from
        // the body. Broad feet vent independently at either outer edge.
        const dir = (side || outside)/Math.max(.001,span);
        fx.trackDust(e[12] + side*rim*e[8], e[14] + side*rim*e[10],
          dir*e[8], dir*e[10], rig.S, .65, 'sole', wide ? 0 : rim*span, wide ? side*run : 0);
      }
    }
  }
  return raised;
}

/** Append the planted feet after the body instances. They use the same
 * soft texture, with a smaller contact area as the shoe lifts. */
export function appendShoeContacts(batch: THREE.InstancedMesh, count: number, contacts: ShoeContact[],
    rig: FootRig): number {
  if (airborne(rig)) return count;
  const scale = rig.root.scale.y;
  for (const shoe of contacts) {
    rig.meshMatrix(shoe.mesh, pose);
    pose.multiply(shoe.local);
    const e = pose.elements;
    const weight = 1 - THREE.MathUtils.smoothstep(clearance(rig,pose), 0, scale * shoe.lift);
    if (weight < .03) continue;
    e[0] *= weight; e[2] *= weight; e[8] *= weight; e[10] *= weight;
    e[1] = e[9] = e[4] = e[6] = 0;
    e[5] = 1;
    // The shared contact shader drapes the quad. Send just the bias.
    e[13] = .012 * scale;
    batch.setMatrixAt(count++, pose);
  }
  return count;
}
