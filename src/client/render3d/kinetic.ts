// Heavy kinetics use the existing batched particle atlases. All distances
// are in field cells, with the origin on the selected, already posed tube.
import type { Vector3 } from 'three';
import { RAMPS, type Fx3D } from './fx3d.ts';
import { gasScale } from './ordnance.ts';

const random = (lo:number,hi:number) => lo + Math.random()*(hi-lo);
const compression = [.69,.81,.91,.24, .59,.65,.69,.14, .55,.62,.68,0];
const oxides = [.85,.48,.24,.18, .39,.33,.29,.38, .30,.29,.26,0];

/** Heavy brakes vent sideways and roll up at their outer edges. The
 * rotary has no brake, so its gas remains a narrow stream with shear
 * from the moving cluster. Leave the middle open for the outgoing shot. */
export function ventGas(fx:Fx3D, id:string, x:number,y:number,z:number, dir:Vector3, bore:number, spin:number, load?:number) {
  const {add,alpha,tongue,lodN,windX,windZ}=fx.emitters;
  const {x:nx,y:ny,z:nz}=dir, flat=Math.hypot(nx,nz);
  const px=flat>1e-5?-nz/flat:1, pz=flat>1e-5?nx/flat:0;
  const jet=load===undefined ? 1 : gasScale(load,id==='avenger'?.92:id==='siege240'?2.24:1.57);
  if (id==='avenger') {
    const d=Math.min(.043,bore), shear=random(-1.3,1.3)*spin;
    // A short orange needle down the selected tube. The incandescent
    // particles lose speed faster than the trace in flight.
    tongue(x,y,z,nx,ny,nz,d*(8+8*spin)*jet,12,.033,RAMPS.spark,fx.hdr*.47*jet);
    if (Math.random()<fx.lod*(.44+.55*spin)) {
      alpha.emit(x+nx*d,y+ny*d,z+nz*d, nx*4.4+px*shear+windX,ny*4.4+.43,nz*4.4+pz*shear+windZ,
        random(.29,.52),d*2,d*(7+6*spin)*jet,shear*3,5.3,.31,2,oxides);
    }
    return;
  }
  const siege=id==='siege240', q=jet*(siege ? Math.min(.78,bore*4) : Math.min(.32,bore*3));
  const n=lodN(siege?6:3);
  for (let s=-1;s<=1;s+=2) {
    for (let i=0;i<n;i++) {
      // A thin sheet rolls into separate warm and cool layers as the
      // pressure falls. The up vector follows the elevation of the bore.
      const a=(i+Math.random())/n*2*Math.PI, c=Math.cos(a), u=Math.sin(a);
      const side=s*(.39+.21*c), front=.17+.19*u;
      const tx=px*side-pz*ny*u*.19, ty=flat*u*.19, tz=pz*side+px*ny*u*.19;
      const speed=random(7,12)*q;
      const vx=tx*speed+nx*front*q, vy=ty*speed+ny*front*q, vz=tz*speed+nz*front*q;
      const bx=x+(tx+nx*front)*q, by=y+(ty+ny*front)*q, bz=z+(tz+nz*front)*q;
      alpha.emit(bx,by,bz,vx+windX,vy+.45,vz+windZ,random(.35,.74),q*.36,q*1.46,
        s*(2+u),4.1,.4,1+(i&1),i%3===0?oxides:compression);
      if (!(i&1)) add.emit(bx,by,bz,vx*2.35,vy*2.35+.21,vz*2.35,
        random(.11,.22),q*.107,.01,0,3.2,-6,3,RAMPS.needle,fx.hdr*.86);
    }
  }
}

/** Cold air wraps back into the low-pressure channel. Unlike a beam the
 * driver throws out two moving curtains of condensate, and a low shot
 * skims the ground. Nothing detonates at the arbitrary end of a ray. */
export function pressureWake(fx:Fx3D, ax:number,ay:number,az:number,bx:number,by:number,bz:number) {
  const dx=bx-ax, dy=by-ay, dz=bz-az, length=Math.hypot(dx,dz);
  if (length<.45) return;
  const {alpha,add,windX,windZ,lodN}=fx.emitters;
  const px=-dz/length, pz=dx/length, path=Math.hypot(length,dy);
  const n=lodN(Math.min(22,2+length*.82));
  for (let i=0;i<n;i++) {
    for (let s=-1;s<=1;s+=2) {
      // The two shear layers entrain air independently. Stretch each
      // wisp along the shot while it moves across it with the pressure
      // front. Keep the ends inside the channel even on a short shot.
      const t=(i+Math.random())/n, x=ax+t*dx, y=ay+t*dy, z=az+t*dz;
      const v=random(.53,1.4);
      const speed=s*random(2.6,6.3)*v;
      const reach=Math.min(random(.19,.55)/path,t*.48,(1-t)*.48);
      if (Math.random()<.8) alpha.emit(x+px*s*.09,y+random(-.15,.15),z+pz*s*.09,
        px*speed+windX,random(-.8,1.5),pz*speed+windZ,
        random(.32,.61),v*.22,v*1.14,s*random(.7,2),4.1,.39,11,RAMPS.motorVapor,1,
        dx*reach,dy*reach,dz*reach);
      if (y<1.6 && (i%3===0)) {
        fx.dustPuff(x+px*s*.28,z+pz*s*.28,.35*(1.65-y));
      }
    }
  }
  // Stripped armature metal leaves in two sprays at the rail ends.
  const shards=lodN(16);
  for (let i=0;i<shards;i++) {
    const out=(i&1?1:-1)*random(1.7,5.6), fwd=random(5,12)/path;
    add.emit(ax,ay,az,fwd*dx+px*out,fwd*dy+random(-2.6,2.6),fwd*dz+pz*out,
      random(.17,.35),.092,.015,0,2.3,-8,3,RAMPS.spark,fx.hdr*.83);
  }
}

/** The hot liner breaks at the entry plate. Sheets of cooler fragments
 * curl away to either side after the initially axial penetration jet. */
export function spall(fx:Fx3D, x:number,y:number,z:number, dx:number,dz:number, driver:boolean,scale=1) {
  const flat=Math.hypot(dx,dz);
  if (flat<.01 || !(scale>0)) return;
  const {add, alpha, later, lodN, heat,windX,windZ}=fx.emitters;
  const px=-dz/flat, pz=dx/flat, k=(driver?1.45:1)*scale;
  const h=fx.hdr/(1+.26*heat.at(x,z)), n=lodN(10*k);
  for (let i=0;i<n;i++) {
    const side=(i&1?1:-1)*random(2.7,6.8)*k, peel=random(-5,-1.1);
    const vx=px*side+pz*peel, vz=pz*side-px*peel, vy=random(-.7,4.8);
    add.emit(x,y,z,vx,vy,vz,random(.2,.52),.12*k,.014,0,2.4,-11,3,i%3?RAMPS.molten:RAMPS.needle,h);
    if (i%3===0) alpha.emit(x,y,z,vx*.64+windX,vy*.49,vz*.64+windZ,
      random(.49,.84),.11,.81*k,side*.61,3.2,.53,1+(i&1),RAMPS.blastSmoke);
  }
  later(.088,()=>fx.scatter(x,z,Math.max(.03,y-.22),lodN(4*k),1.86*k,.095*k,.48));
}

/** The Avenger tears a hot shaving off the entry face. Spend the old
 * smoke puff on a shorter, cooler chip from the other edge of the pit. */
export function graze(fx:Fx3D, x:number,y:number,z:number, dx:number,dz:number,dy=0,load=.27) {
  const {add,heat}=fx.emitters;
  const flat=Math.sqrt(dx*dx+dz*dz), length=Math.sqrt(flat*flat+dy*dy);
  if(length<1e-5)return;
  const nx=flat>0?dx/flat:1, nz=flat>0?dz/flat:0;
  const h=fx.hdr/(1+.31*heat.at(x,z)), k=gasScale(load,.27);
  const sign=Math.random()<.5?1:-1, count=Math.random()<fx.lod*.54?2:1;
  for(let i=0;i<count;i++){
    // Tilt the spray plane with the actual flight. Keep a small outward
    // component so even a descending shot sheds both chips above a deck.
    const side=sign*(i?-random(3.8,6):random(6,9));
    const lift=i?random(1.2,3.2):random(3,5)*(y>1 && dy>-.24*length && Math.random()<.5?-1:1);
    const peel=i?2.1:3.2, along=-(peel*flat+lift*dy)/length;
    const vy=(lift*flat-peel*dy)/length;
    add.emit(x,y,z,(nx*along-nz*side)*k,vy*k,(nz*along+nx*side)*k,
      i?.22:.27+.14*fx.lod,(i?.086:.143)*k,i?.018:.045,0,2.6,-10,3,i?RAMPS.needle:RAMPS.spark,h);
  }
}

/** Fragments follow the casing's equatorial band out of the black
 * flak ball, then lose energy and fall away. No ground effect. */
export function flakCurtain(fx:Fx3D,x:number,y:number,z:number,r:number) {
  const {add,alpha,lodN,heat,windX,windZ}=fx.emitters;
  const h=fx.hdr/(1+.47*heat.at(x,z));
  fx.flakBurst(x,y,z,r*.73,true);
  const n=lodN(11), d=Math.min(2.7,r)*.28;
  const phase=Math.random()*Math.PI;
  for(let i=0;i<n;i++) {
    const a=phase+2*Math.PI*(i+Math.random()*.6)/n, c=Math.cos(a), s=Math.sin(a);
    const speed=d*random(5,9), up=d*(random(-1.2,1.8)+.8*Math.sin(a+phase));
    add.emit(x,y,z,c*speed,up,s*speed,random(.56,.91),.105,.017,0,1.15,-8,3,RAMPS.molten,h);
    if (i%2===0) alpha.emit(x,y,z,c*speed+windX,up,s*speed+windZ,
      random(.59,.93),.24*d,.79*d,up,3.3,-2,1+(i%3?1:0),RAMPS.flakSmoke);
  }
}

/** A proximity shell can burst inside the displayed nose of a long
 * aircraft because its combat footprint is shorter than the airframe.
 * Preserve the bearing and any existing miss distance. If the event is
 * inside, move it to the nearest exposed skin along that bearing, by
 * no more than the fragment radius. */
export function flakStandoff(hull:readonly number[], ca:number,sa:number, dx:number,dz:number,radius:number) {
  const d=Math.hypot(dx,dz);
  if (d<1e-5) return 1;
  const x=dx*ca+dz*sa, z=dz*ca-dx*sa;
  const along=Math.abs(x)<1e-5 ? Infinity : (x>0?hull[1]:hull[0])/x;
  const across=Math.abs(z)<1e-5 ? Infinity : (z>0?hull[5]:hull[4])/z;
  return Math.max(1,Math.min(1+radius/d,Math.min(along,across)+.12/d));
}
