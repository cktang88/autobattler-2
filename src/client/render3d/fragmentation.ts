import { RAMPS, type Fx3D } from './fx3d.ts';

const dispersion = (lo:number, hi:number) => lo + Math.random()*(hi-lo);
const jet = [.73,.59,.37,.46, .36,.32,.265,.35, .28,.25,.21,0];

/** A 40 mm burst throws a cone of case fragments off the struck surface.
 * On dirt the cone opens upward and the short pressure pulse carries grit
 * sideways. On armor the same pattern deflects from the impact normal. */
export function fragmentation(fx:Fx3D,x:number,y:number,z:number,radius:number,nx=0,nz=0,load=1,roof=false) {
  const {lodN,lights,add,heat,spill,debris,alpha,fire,windX,windZ}=fx.emitters;
  const density=1/(1+.56*heat.at(x,z)), h=fx.hdr*density;
  heat.add(x,z,.56);
  const length=Math.hypot(nx,nz), plate=length>.05;
  const ax=plate ? nx/length : 0, az=plate ? nz/length : 0;
  const center=y+.09, phase=dispersion(0,Math.PI*2);
  lights.pulse(fx.eye,x,center+.11,z,1.71*load,.089,0xffb971,h*.71);
  spill(x,center,z,1.94*load,.145,RAMPS.blastSpill,.29*h);
  add.emit(x,center,z,0,0,0,.063,.88*load,.22*load,0,0,0,10,RAMPS.ignition,.69*h);
  fire.emit(x,center,z,.7*ax*load,1.51*load,.7*az*load,.213,.38*load,.86*load,2.9,3.6,.25,1,RAMPS.fireball,h*.81);
  if (!roof && !plate && y-(fx.surface?.height(x,z)??0)<.2) fx.scorchMark(x,z,.34);
  const count=lodN(4+12*density);
  for(let i=0;i<count;i++){
    const angle=phase+2.39996*i;
    const c=Math.cos(angle),s=Math.sin(angle), k=dispersion(.69,1.16);
    // Hot fragments fade before the cooler dust crests. The fastest
    // reach the gameplay radius without leaving a persistent outline.
    const v=radius*dispersion(4.8,8.3);
    const vx=plate ? ax*k-az*c : c;
    const vz=plate ? az*k+ax*c : s;
    const vy=plate ? .78*s+.21 : dispersion(.08,.72);
    add.emit(x,center,z,vx*v,vy*v,vz*v,dispersion(.11,.21),dispersion(.037,.064)*load,.008,0,2.75,-12,3,
      i%3===0 ? RAMPS.cinder : RAMPS.spark,h*.79);
    if (i%3===0) {
      const up=(plate ? vy*3 : dispersion(2.9,5.3))*load;
      alpha.emit(x,center,z,vx*2.1+windX,up,vz*2.1+windZ,dispersion(.41,.88),.125*load,.71*k*load,1.9*c,3.1,-1.85,1+(i&1),plate||roof?RAMPS.powder:jet);
      if(!plate && !roof) alpha.emit(x,center,z,c*2.67,up*1.3,s*2.67,.45,.052*load,.32*load,.16,2.3,-8,7,jet);
    }
    if (i%5===0) debris.add(x,center,z,vx*v*.33,(2.3+vy*3)*load,vz*v*.33,dispersion(.026,.056)*load,.16,.75);
  }
}
