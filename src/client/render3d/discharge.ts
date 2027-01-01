// Lightning needs a different time envelope from a continuous beam. The
// leader breaks down one path, a return stroke reuses it, and only the
// last hot channel persists. Displacements live in the local chord frame
// so an emitter and its target can both move without swimming or popping.
import type { Object3D, Vector3 } from 'three';
import type { ArcLoad } from './arcLens.ts';

export type ArcContact = (origin:Vector3) => Vector3 | null;
export interface ArcTracking {
  load?: ArcLoad;
  tube?: number;
  emitter?: () => Vector3 | null;
  electrodes?: (into:Vector3[], direction:Vector3) => number;
  /** Neighbouring links share one moving surface contact. Release the
   * optical stroke a few frames after its parent breaks down. */
  link?: { source?: Vector3; target: Vector3; delay: number };
  contact?: ArcContact;
  blocked?: () => boolean;
}

// The Tempest fires from one of three separately indexed barrels.
// A forked Tesla gun, by contrast, has one sight line between the pins.
// Read the contacts from the same recoil transforms in either case.
export interface TerminalPlate {muzzles:Object3D[];electrodes?:Vector3[]}
export function readElectrodes(gun:TerminalPlate|null|undefined,out:Vector3[],direction?:Vector3) {
  if (!gun?.muzzles.length) return 0;
  const m=gun.muzzles, offsets=gun.electrodes;
  // Most terminal plates are perpendicular to the local X axis.
  // Monolith's upright crown is mounted horizontally on the turntable.
  if (direction) {
    const upright=offsets?.some(p=>Math.abs(p.x)>1e-5);
    direction.set(upright ? 0 : 1,upright ? 1 : 0,0).transformDirection(m[0].matrixWorld);
  }
  const n=Math.min(out.length,offsets?.length??m.length);
  for(let i=0;i<n;i++) {
    if (offsets) out[i].copy(offsets[i]).applyMatrix4(m[0].matrixWorld);
    else out[i].setFromMatrixPosition(m[i].matrixWorld);
  }
  return n;
}

// Recharging batteries approach breakdown by time. The first shot often
// has no timer left, so let the same effect rise during final approach.
export function teslaCharge(cooldown:number, outsideRange:number) {
  const t=Math.max(0,Math.min(1,1-cooldown/.31,1-outsideRange/.46));
  return t*t*(3-2*t);
}

/** Width in field cells. The line shader supplies optical falloff and
 * pixel coverage. A minor jump gets less current than the first hit. */
export function discharge(size:number, damage:number, jump:number) {
  // Keep the light guns linear. Give a charged Tempest room to grow
  // past its first two strokes without flooding the rest of the chain.
  const load = Math.max(0, size * .23 + damage / 480);
  const knee = .72, excess = load - knee;
  const power = excess <= 0 ? load : knee + excess / (1 + excess);
  const carry = 1 / (1 + .26 * Math.max(0, jump));
  // Resolve the first few hops explicitly at 30 Hz. A longer chain
  // accelerates toward the end so an old contact never trails far behind.
  const delay = .034 * Math.min(3,jump) + .012*Math.max(0,jump-3);
  return {
    width: (.0021 + .028 * power) * carry,
    flash: (.046 + .43 * power) * carry,
    life: (.173 + .062*Math.sqrt(power)) * (.67+.33*carry),
    delay,
  };
}

export function arcEnergy(t:number) {
  if (t >= 1 || t < 0) return 0;
  const main = Math.exp(-t * 5.7);
  const back = (t - .38) / .092;
  return (main + .54 * Math.exp(-back*back) + .19 * (1-t)) * Math.min(1,(1-t)*4);
}

function noise(seed:number) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class ArcPath {
  // Each point stores a longitudinal fraction and two transverse offsets.
  // The 4th lane links to its parent, including a fork back to the spine.
  private readonly shape = new Float32Array(4 * (25 + 3*4));
  readonly xyz = new Float32Array(3 * (25 + 3*4));
  private epoch = -1;
  spine = 0;
  count = 0;
  constructor(seed:number) { this.seed=seed; }
  private readonly seed:number;

  private build(span:number,epoch:number) {
    this.epoch = epoch;
    const random = noise(this.seed + epoch * 7919);
    const n = Math.max(4, Math.min(24, Math.ceil(span * 2.4)));
    const amp = Math.min(.41, span*.081);
    const s = this.shape;
    this.spine = n + 1;
    this.count = this.spine;
    let a=0, b=0;
    for(let i=0;i<=n;i++) {
      const t=i===0 || i===n ? i/n : (i + (random()-.5)*.67)/n;
      const cut = i<2 || i===n ? 0 : amp * Math.sin(t * Math.PI);
      // The short straight leader exits along the bore before breaking up.
      a = .54*a + random()-.5;
      b = .54*b + random()-.5;
      s[i*4]=t; s[i*4+1]=a*cut; s[i*4+2]=b*cut; s[i*4+3]=i-1;
    }
    const branches = span < .55 ? 0 : Math.min(3,Math.ceil(span*.19));
    for(let j=0;j<branches;j++) {
      const root = 2 + Math.floor(random() * (n-3));
      const angle = random()*Math.PI*2;
      const reach = (.52+random())*amp;
      const length = Math.min(.15 + random()*.1, (1-s[root*4])*.82);
      for(let k=1;k<=4;k++) {
        const i=this.count++;
        s[i*4] = s[root*4]+length*k*.25;
        s[i*4+1] = s[root*4+1] + (Math.cos(angle)*k + random()-.5)*reach*.4;
        s[i*4+2] = s[root*4+2] + (Math.sin(angle)*k + random()-.5)*reach*.4;
        s[i*4+3] = k===1 ? root : i-1;
      }
    }
  }

  parent(i:number) { return this.shape[i*4+3]; }

  project(a:Vector3,b:Vector3,age:number):boolean {
    const dx=b.x-a.x, dy=b.y-a.y, dz=b.z-a.z;
    const span=Math.hypot(dx,dy,dz);
    if (!(span > .0001)) return false;
    // Keep part of the original channel for the second stroke.
    const epoch = age<.48 ? 0 : 1;
    if(epoch!==this.epoch) this.build(span,epoch);
    const flat=Math.hypot(dx,dz);
    const px=flat>1e-8 ? -dz/flat : 1, pz=flat>1e-8 ? dx/flat : 0;
    const qx=dy*pz/span, qy=(dz*px-dx*pz)/span, qz=-dy*px/span;
    const s=this.shape, xyz=this.xyz;
    // The hot path bows in the transverse plane as the current falls,
    // then snaps back through the same air on the .38 return stroke.
    // Streamers are less confined. The pin and impact never drift.
    const twist=.126*Math.sin(age*(Math.PI/.38));
    for(let i=0;i<this.count;i++) {
      const t=s[4*i], du=s[4*i+1], dv=s[4*i+2];
      const bend=i<this.spine ? twist : twist*(1+.31*(1+(i-this.spine)%4));
      const u=du+dv*bend, v=dv-du*bend;
      xyz[3*i]=a.x+dx*t+px*u+qx*v;
      xyz[3*i+1]=Math.max(.005,a.y+dy*t+qy*v);
      xyz[3*i+2]=a.z+dz*t+pz*u+qz*v;
    }
    return true;
  }
}
