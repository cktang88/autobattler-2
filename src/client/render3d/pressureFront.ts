// A concussion hit has two centres. The cut in the armor follows the
// projectile contact. Ground pressure expands about the simulation hit,
// which can be several metres lower and laterally offset from that plate.
import type { AirShimmer } from '../proto3d/airShimmer.ts';
import type { Fx3D } from './fx3d.ts';
import type { FieldSurface } from './fieldSurface.ts';
import { RAMPS } from './fx3d.ts';

const N = 64;
const stride = 5; // x, z, damage radius, start time, relative yield
const life = .31;
const dust = [.63,.54,.44,.09, .42,.4,.37,.226, .28,.27,.26,0];
const grit = [.76,.7,.55,.12, .65,.58,.48,.36, .38,.36,.32,0];
const tau = Math.PI * 2;
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

/** Rings and ejecta stay in the shared particle budgets. Only the leading
 * edge needs to be reprojected for scene refraction. One bounded pool
 * covers all batteries and shares the existing pass with engine exhaust. */
export class PressureFronts {
  surface?: FieldSurface;
  private data = new Float32Array(N * stride);
  private next = 0;
  private count = 0;

  clear() { this.next = this.count = 0; }

  strike(fx: Fx3D, x: number, z: number, radius: number, time: number,
    plate: { x:number; y:number; z:number; nx:number; nz:number } | null, load=1) {
    const i = this.next;
    this.data[i] = x;
    this.data[i+1] = z;
    this.data[i+2] = radius;
    this.data[i+3] = time;
    this.data[i+4] = load;
    this.next = (i+stride)%this.data.length;
    this.count = Math.min(N, this.count+1);
    const { heat, add, lights, spill, alpha, debris, windX, windZ, lodN } = fx.emitters;
    const density = 1/(1+.43*heat.at(x,z));
    const h = fx.hdr*density;
    heat.add(x,z,.6);
    const px = plate?.x ?? x, py = plate?.y ?? .095 + (this.surface?.height(x,z) ?? 0), pz = plate?.z ?? z;
    lights.pulse(fx.eye,px,py+.18,pz,2.38*load,.094,0xffddab,.78*h);
    spill(px, py, pz, 1.24*load, .16, RAMPS.blastSpill, .54*h);
    add.emit(px,py,pz,0,0,0,.077,.94*load,.20*load,0,0,0,10,RAMPS.ignition,.86*h);
    // A small detonation above a sheet of pulverized dirt. No lingering
    // ball of flame. Leave the centre clear as the initial flash dies.
    if (plate) fx.impact(px,py,pz,.3*load,true,plate.nx,plate.nz);
    else fx.scorchMark(x,z,radius*.24);
    alpha.emit(px,py,pz,windX,.95*load,windZ,.61,.24*load,.93*load,-1,2,.2,1,RAMPS.powder);
    const n = lodN(17*density+3), phase = tau*Math.random();
    // Neighboring rough sectors form a bank together. Bias the pattern
    // with the strike position so repeated shells break up differently.
    const ground = x*1.61-z*2.13;
    let banks = Math.ceil(n/3);
    for (let j=0; j<n; j++) {
      const a = phase + (j+Math.random()*.86)*tau/n;
      const u = Math.cos(a), v = Math.sin(a);
      // Drag slows a sheet from ~2 R / lifetime to a standstill at R.
      const velocity = rand(5.85,7.05)*radius;
      const start = radius*rand(.035,.14);
      const y = this.surface?.height(x+start*u,z+start*v) ?? 0;
      // Rough patches shed broad sheets, bare sectors just a few
      // grains. Avoid stamping a necklace of identical puffs.
      const patch = .5+.21*Math.sin(5*a+phase+ground)+.29*Math.cos(3*a-2*phase);
      const speed = velocity*(.81+.225*patch);
      if (banks && patch>.6) {
        banks--;
        // A few denser sheets hug the ground and keep pace with the
        // pressure front. Reuse the dust slots even in a rapid barrage.
        const edge=(6.24+.31*patch)*radius;
        alpha.emit(x+start*u,y+.059,z+start*v,u*edge,rand(.29,.5),v*edge,
          rand(.27,.34)+patch*.07,radius*(.08+.094*patch),radius*rand(.37,.57),
          j%2 ? 1.8 : -1.1,4.9,-1.35,1+(j&1),grit);
      } else {
        alpha.emit(x+start*u,y+.077,z+start*v, u*speed, rand(.16,.59), v*speed,
          rand(.28,.41)+patch*.28,radius*(.08+.17*patch),radius*(.21+.54*patch),
          j%2 ? 2.4 : -1.9,6.8,-.4,1+(j&1),dust);
      }
      if (j%4===0) {
        debris.add(x+u*start,y+.09,z+v*start,u*speed*.36,rand(1.55,3.92)*load,v*speed*.36,rand(.018,.034)*load,.08,.63);
      } else if (j%2===1) {
        add.emit(px,py,pz,.48*velocity*u,rand(.91,2.87)*load,.48*velocity*v,
          rand(.096,.203),.057*load,.009,0,1.6,-9,3,RAMPS.spark,.68*h);
      }
    }
  }

  submit(shimmer: Pick<AirShimmer, 'pressure'> | undefined, time: number) {
    while (this.count) {
      const oldest = (this.next + (N-this.count)*stride)%this.data.length;
      if (time-this.data[oldest+3] < life) break;
      this.count--;
    }
    if (!shimmer) return;
    for (let j=1; j<=this.count; j++) {
      const i = (this.next + (N-j)*stride)%this.data.length;
      const u = Math.max(0,(time-this.data[i+3])/life);
      const r = this.data[i+2]*(1-.92*(1-u)*(1-u));
      // Greater pressure refracts more light over the same combat radius.
      const x=this.data[i], z=this.data[i+1];
      shimmer.pressure(x,z,r,1.36*this.data[i+4]*(1-u*u),this.surface?.height(x,z) ?? 0);
    }
  }
}
