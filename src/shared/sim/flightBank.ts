import { DT } from './types.ts';

/** Flight height in cells before the airframe's .4 root offset and bob. */
export const flyHeight = (size:number, jet=false) => jet ? 1.6 + .45*size : .7 + .3*size;

// One fixed-step attitude for the weapon stops, moving racks and rendered
// airframe. Local +X is forward and +Z is right. Positive pitch lowers
// the nose, positive bank lowers the right wing.
export const flightSpring={damping:7,frequency:5,rollGain:.048,rollLimit:.61,rotorGain:.042,rotorLimit:.21};
const {damping,frequency,rollGain,rollLimit}=flightSpring;
const decay=Math.exp(-damping*DT);
const c=decay*Math.cos(frequency*DT),s=decay*Math.sin(frequency*DT)/frequency;
const k=damping*damping+frequency*frequency;
const limit=(v:number,max:number)=>Math.min(max,Math.max(-max,v));

export function flightBank(heading:number,level:number,jet=true,size=2) {
  const lift=2/Math.max(2,size);
  return {
    heading,level,jet,turn:0,step:0,dx:0,dy:0,lift:undefined as number|undefined,
    stationX:0,stationY:0,stationTick:-100,stationSince:-100,stationTarget:-1,stationHeading:heading,
    gain:jet?rollGain:flightSpring.rotorGain*lift, cap:jet?rollLimit:flightSpring.rotorLimit*lift,
    angle:0,velocity:0,pitch:0,pitchRate:0,ca:Math.cos(heading),sa:Math.sin(heading),cos:1,sin:0,cp:1,sp:0,
  };
}
export type FlightBank=ReturnType<typeof flightBank>;

export function advanceBank(bank:FlightBank,heading:number,dx:number,dy:number,lift=0) {
  const turn=Math.atan2(Math.sin(heading-bank.heading),Math.cos(heading-bank.heading));
  const climb=bank.lift===undefined ? 0 : (lift-bank.lift)/DT;
  bank.lift=lift;
  bank.heading=heading;
  const ca=bank.ca=Math.cos(heading),sa=bank.sa=Math.sin(heading);
  const speed=limit((dx*ca+dy*sa)/DT,18);
  let demand:number, nose:number;
  if(bank.jet){
    // Lead the spring into the roll as yaw builds, then start levelling
    // as the turn rate tapers. A pull-up or descent changes pitch too.
    const rate=Math.abs(turn)<.5 ? turn : 0;
    demand=limit(bank.gain*speed*(rate+2.6*(rate-bank.turn))/DT,bank.cap);
    bank.turn=rate;
    nose=-limit(.52*Math.atan2(climb,Math.max(2,speed)),.34);
  }else{
    // A rotorcraft can change horizontal velocity without changing yaw.
    // Tilt toward thrust in its local axes and flare under braking.
    const ax=(dx-bank.dx)/(DT*DT),ay=(dy-bank.dy)/(DT*DT);
    const slip=(ca*dy-sa*dx)/DT;
    demand=limit(bank.gain*(ca*ay-sa*ax+2.4*slip),bank.cap);
    nose=limit(bank.gain*(ca*ax+sa*ay+.68*speed-.45*climb),bank.cap);
  }
  bank.dx=dx;bank.dy=dy;
  if(!demand&&!bank.angle&&!bank.velocity&&!nose&&!bank.pitch&&!bank.pitchRate)return;
  const x=bank.angle-demand,v=bank.velocity, y=bank.pitch-nose,p=bank.pitchRate;
  bank.angle=demand+x*c+(v+damping*x)*s;
  bank.velocity=v*c-(damping*v+k*x)*s;
  bank.pitch=nose+y*c+(p+damping*y)*s;
  bank.pitchRate=p*c-(damping*p+k*y)*s;
  if(!demand&&Math.abs(bank.angle)<1e-5&&Math.abs(bank.velocity)<1e-4)bank.angle=bank.velocity=0;
  if(!nose&&Math.abs(bank.pitch)<1e-5&&Math.abs(bank.pitchRate)<1e-4)bank.pitch=bank.pitchRate=0;
  bank.cos=Math.cos(bank.angle);bank.sin=Math.sin(bank.angle);
  bank.cp=Math.cos(bank.pitch);bank.sp=Math.sin(bank.pitch);
}
