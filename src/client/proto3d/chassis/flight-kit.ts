// Airborne mission equipment. Dimensions are in local airframe units.
import { geoDetail } from '../geo.ts';
import { mantle } from './capital.ts';
import { intercooler } from './field-kit.ts';
import { jointDrum, piston } from './hs-kit.ts';
import type { ChassisCtx } from './registry.ts';
import { sight } from './vehicle-fittings.ts';

/** Split-shell electronic warfare canoe. A cheek rail runs between the two
 * service collars and the forward aperture sits below the brow. */
export function receiver({ b, kit }: ChassisCtx, x: number, y: number, z: number, l: number) {
  const s = Math.sign(z);
  const profile = (u: number, h: number, r: number): [number,number,number,number,number] =>
    [x+u*l, h*l, Math.abs(z), r*l, r*l*1.08];
  mantle(b,kit.mech,[profile(-.5,0,.034),profile(-.28,0,.078),profile(.32,0,.075),profile(.465,-.014,.048)],1,y,s);
  mantle(b,kit.armor,[profile(-.42,.025,.034),profile(-.25,.037,.076),profile(.08,.033,.078),profile(.36,.025,.048),profile(.455,.012,.025)],1,y,s);
  mantle(b,kit.shell,[profile(-.31,-.036,.028),profile(.06,-.042,.055),profile(.3,-.041,.053),profile(.405,-.028,.032)],1,y,s);
  if (geoDetail() < .8) return;
  sight(b,kit,[x+.462*l,y-.043*l,z],.106*l,kit.joint);
  for (const u of [-.24,.14]) {
    b.cylb(kit.joint,.085*l,.034*l,.005*l,[x+u*l,y,z],'x',12);
  }
  b.cylb(kit.steel,.012*l,.42*l,.002*l,[x-.25*l,y,z+s*.081*l],'x',8);
  intercooler(b,kit,x-.117*l,y+.09*l,z,.245*l,.092*l,.038*l);
}

/** Outboard tilt bearing, torque link and hydraulic actuator. */
export function knuckle({ b,kit }: ChassisCtx,x:number,y:number,z:number,r:number) {
  const s=Math.sign(z);
  jointDrum(b,kit,[x,y,z],r,r*1.18);
  piston(b,kit,[x-2.45*r,y+.18*r,z-.64*s*r],[x-.15*r,y+.66*r,z+.23*s*r],r*.155,.64,geoDetail()>=.8);
  if(geoDetail()>=.8)
    piston(b,kit,[x-2.27*r,y-.1*r,z-.59*s*r],[x-.15*r,y-.56*r,z+.2*s*r],r*.12,.57);
}

/** Outboard skid for the exposed lift fans. The rail hugs the rim but
 * leaves the full swept blade area open. A small light marks the tip. */
export function fanGuard({ b,kit }:ChassisCtx,x:number,y:number,z:number,r:number,tilt:number,roll=0) {
  const s = Math.sign(z);
  const rail = (u:number,v:number,h:number,w:number): [number,number,number,number,number] =>
    [x+u*r,-r*(u*tilt+v*roll),Math.abs(z)+r*v,r*h,r*w];
  mantle(b,kit.joint,[rail(-.78,1.091,.087,.109),rail(-.37,1.231,.184,.118),
    rail(.34,1.226,.176,.113),rail(.781,1.074,.087,.121)],1,y,s);
  mantle(b,kit.armor,[rail(-1.658,1.21,.046,.049),rail(-.72,1.339,.179,.147),
    rail(-.143,1.373,.245,.18),rail(.554,1.315,.211,.147),rail(1.12,1.061,.071,.063)],1,y,s);
  if(geoDetail()<.8) return;
  intercooler(b,kit,x-.113*r,y+r*(.194-1.37*roll),z+s*1.365*r,.619*r,.20*r,.132*r);
  b.cyl(kit.lamp,.038*r,.034*r,.063*r,[x+1.127*r,y-r*(tilt+roll),z+s*1.06*r],'x',10);
}
