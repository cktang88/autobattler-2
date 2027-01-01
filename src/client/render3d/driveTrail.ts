import { Matrix4 } from 'three';
import { carriage, wheelStops } from '../proto3d/foundry/chassis.ts';
import { trackRadius } from '../proto3d/foundry/rolling.ts';
import { trucks } from '../proto3d/foundry/truckGear.ts';
import type { Rig } from './units-adapter.ts';
import type { Axle, Ruts } from './ruts.ts';
import type { Fx3D } from './fx3d.ts';

const train = carriage('centipede','treads');
const truck = new Matrix4();
const rear = { x:0, z:0, c:0, s:0, span:0, radius:0, tyre:false };
const front = { ...rear };

/** End of the loaded run. Reversing changes which sprocket lifts the
 * belt. A halftrack reversing out of a rut leads with the rubber axle. */
export function driveContact(rig: Rig, reverse: boolean, angle: number) {
  const seat = reverse ? front : rear;
  const {chassis:id, mobility} = rig.tpl.design;
  const {L,W} = rig;
  const tyre = mobility === 'wheels' || (reverse && mobility === 'halftrack');
  let along: number, span: number, radius: number;
  if (tyre) {
    if (id === 'mastiff' || id === 'jackal') {
      const t = trucks[id], axle = t.axles[reverse ? 0 : t.axles.length-1];
      along = axle[0]*L;
      span = axle[1]*W;
      radius = t.radius*W;
    } else {
      const axle = wheelStops[id] ?? wheelStops.scout;
      along = axle[reverse ? axle.length-1 : 0]*L;
      span = (mobility==='halftrack' ? .392 : .419)*W;
      radius = (id==='aegis' ? .149 : id==='carriage' ? .141 : .13)*Math.min(L,1.2*W);
    }
  } else {
    const pack = id === 'centipede' ? train : carriage(id,mobility);
    const bogie = pack[reverse ? pack.length-1 : id==='centipede' ? 3 : 0];
    radius = trackRadius*Math.min(L,1.2*W);
    along = (reverse ? bogie[1]*L-radius : bogie[0]*L+radius);
    span = bogie[2]*W;
  }
  const c = Math.cos(angle), s = Math.sin(angle);
  seat.c = c; seat.s = s;
  seat.x = rig.root.position.x + along*c;
  seat.z = rig.root.position.z + along*s;
  seat.span = span; seat.radius = radius; seat.tyre = tyre;
  // The train's last car can sweep half a track width out of line.
  // Read the actual truck pose, including both articulations.
  if (id==='centipede') {
    const name = reverse ? 'gear' : 'gear4';
    const index = rig.tpl.meshes.findIndex(m => m.name===name);
    if (index!==-1) {
      rig.meshMatrix(index,truck);
      const e = truck.elements;
      seat.x = e[12]+e[0]*along/L;
      seat.z = e[14]+e[2]*along/L;
      seat.c = e[0]/L;
      seat.s = e[2]/L;
    }
  }
  return seat;
}

interface Travel {
  rig: Rig;
  axle?: Axle;
  dustAcc?: number;
  dustSide?: boolean;
}

/** Stamp at the same axle through a direction change, and shed material
 * from the lip that actually leaves the ground. Alternate the tracks so
 * each wake follows its own rut even at low effect budgets. */
export function driveTrail(v: Travel, ruts: Pick<Ruts,'stamp'>, fx: Pick<Fx3D,'trackDust'|'lod'>,
    angle:number, dx:number, dz:number, turn:number, dt:number, screenScale:number) {
  const rig = v.rig;
  const a = driveContact(rig,false,angle);
  v.axle = ruts.stamp(v.axle,a.x,a.z,rig.tpl.design.chassis==='centipede' ? Math.atan2(a.s,a.c) : angle,
    a.span/(a.tyre ? .43 : .39),a.tyre);
  if (dt<=1e-4 || !fx.lod) return;
  // Opposed tracks can scrub the ground in a stationary pivot.
  const yaw = !a.tyre && Math.abs(turn)<.5 ? turn : 0;
  const travel = Math.hypot(dx,dz) + Math.abs(yaw)*a.span;
  if (travel<1e-4 || travel>2) return;
  const k = Math.min(1,travel/dt/(a.tyre ? 2.5 : 1.3));
  // A car in the foreground of a convoy crosses an entire tyre width
  // between puffs. Budget by the wheel on screen, independently of the
  // mesh swap. A wheel under four pixels still sheds two puffs a second.
  const resolved = Math.min(1,Math.max(0,(a.radius*screenScale-2)/4));
  const rate = a.tyre ? 2 + resolved*Math.min(22,8+3*travel/dt) : 4 + 3*rig.S;
  v.dustAcc = (v.dustAcc ?? Math.random()) + dt*rate*k*fx.lod;
  while (v.dustAcc >= 1) {
    v.dustAcc--;
    const side = (v.dustSide = !v.dustSide) ? 1 : -1;
    const reverse = dx*a.c + dz*a.s < yaw*side*a.span;
    const p = reverse ? driveContact(rig,true,angle) : a;
    const back = reverse ? 1 : -1;
    const edge = back*p.radius*(p.tyre ? .46 : .74);
    const track = side*(p.span + p.radius*Math.random()*.22);
    const x = p.x + p.c*edge - p.s*track, z = p.z + p.s*edge + p.c*track;
    const flare = side*(p.tyre ? .37 : .25);
    fx.trackDust(x,z,back*p.c-flare*p.s,back*p.s+flare*p.c,rig.S,k,p.tyre ? 'tyre' : 'belt',p.radius);
  }
}

// Linear colour. Cohesive earth breaks off in much darker flakes than
// the surrounding fines. The paved apron only sheds a thin water mist.
export const spoil = {
  plains: {
    clod:[.085,.05,.025],
    spray:[.12,.073,.036,.95, .075,.045,.021,.87, .06,.035,.012,0],
    fines:[.49,.39,.26,.31, .43,.35,.25,.17, .42,.34,.24,0],
  },
  basin: {
    clod:[.26,.114,.051],
    spray:[.49,.23,.108,.81, .52,.27,.12,.56, .63,.36,.22,0],
    fines:[.96,.64,.39,.53, .92,.57,.34,.3, .84,.49,.28,0],
  },
  steppe: {
    clod:[.62,.75,.86],
    spray:[1,1,1,.93, .86,.96,1,.76, .73,.84,.96,0],
    fines:[.93,.98,1,.58, .88,.92,1,.33, .74,.86,1,0],
  },
  bastion: {
    clod:[0,0,0],
    spray:[.66,.8,.92,.39, .67,.77,.93,.23, .72,.85,1,0],
    fines:[.82,.89,.95,.23, .65,.78,.91,.12, .6,.74,.89,0],
  },
} as const;
