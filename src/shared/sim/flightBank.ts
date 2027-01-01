import { DT } from './types.ts';

/** Flight height in cells before the airframe's .4 root offset and bob. */
export const flyHeight = (size:number, jet=false) => jet ? 1.6 + .45*size : .7 + .3*size;

// A banking aircraft can put a ventral station above its own wing even when
// the target flies lower. Track the same damped roll used by the rendered
// suspension, once per movement step. The next weapon phase sees that
// complete pose. No frame clock or camera visibility enters the simulation.
export const flightSpring={damping:7,frequency:5,rollGain:.048,rollLimit:.61,rotorGain:.021,rotorLimit:.21};
const {damping,frequency,rollGain,rollLimit}=flightSpring;
const decay=Math.exp(-damping*DT);
const c=decay*Math.cos(frequency*DT),s=decay*Math.sin(frequency*DT)/frequency;
const k=damping*damping+frequency*frequency;

export function flightBank(heading:number,level:number,jet=true) {
  return {heading,level,gain:jet?rollGain:flightSpring.rotorGain,cap:jet?rollLimit:flightSpring.rotorLimit,angle:0,velocity:0,ca:Math.cos(heading),sa:Math.sin(heading),cos:1,sin:0};
}
export type FlightBank=ReturnType<typeof flightBank>;

export function advanceBank(bank:FlightBank,heading:number,dx:number,dy:number) {
  const turn=Math.atan2(Math.sin(heading-bank.heading),Math.cos(heading-bank.heading));
  bank.heading=heading;
  bank.ca=Math.cos(heading);bank.sa=Math.sin(heading);
  const speed=Math.max(-18,Math.min(18,(dx*bank.ca+dy*bank.sa)/DT));
  const lean=Math.abs(turn)<.5 ? bank.gain*speed*turn/DT : 0;
  const demand=Math.min(bank.cap,Math.max(-bank.cap,lean));
  if(!demand&&!bank.angle&&!bank.velocity)return;
  const x=bank.angle-demand,v=bank.velocity;
  bank.angle=demand+x*c+(v+damping*x)*s;
  bank.velocity=v*c-(damping*v+k*x)*s;
  if(!demand&&Math.abs(bank.angle)<1e-5&&Math.abs(bank.velocity)<1e-4)bank.angle=bank.velocity=0;
  bank.cos=Math.cos(bank.angle);bank.sin=Math.sin(bank.angle);
}
