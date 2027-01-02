import { MODULE_BY_ID } from '../parts.ts';
import { slewStep } from '../mechLoad.ts';
import type { FlightBank } from './flightBank.ts';
import type { SimUnit } from './types.ts';
import type { Design } from '../types.ts';
import { lanes, profiles } from './lanes.generated.ts';
import { distances, laneKey, laneHeights, sectors, type BoreOrbit, type Elevation, type Saddle, type Sweep } from './lanes.ts';
import { airContacts, slopes } from './stops.generated.ts';

// Scan data is shared across both teams and all copies of a fitted vehicle.
// The server needs neither geometry nor WebGL to enforce the firing stops.
const masks = profiles.map(row => {
  const bits = new Uint16Array(sectors);
  for(let i=0; i<sectors; i++) bits[i] = parseInt(row.slice(i*4,i*4+4),16);
  return bits;
});
export type FireLanes = readonly Uint16Array[];

export function stationLanes(design:Design): (FireLanes | undefined)[] {
  const arms=design.mounts.filter((id):id is string=>!!id && MODULE_BY_ID.get(id)?.kind==='weapon');
  const row=lanes[laneKey(design.chassis,arms,design.mounts.indexOf(arms[0]))];
  if(!row) return [];
  let index=0;
  return design.mounts.map(id=>{
    if(!id || MODULE_BY_ID.get(id)?.kind!=='weapon')return;
    return laneHeights.map(()=>masks[row[index++]]);
  });
}

/** Resolve the actual table angle, not the line from the hull centre.
 * At short range a forward, outboard mount can be on the far side of
 * its stop even while the target is in front of the bumper. */
export function raceBearing(sweep:Sweep, dx:number, dy:number, heading:number) {
  const c=Math.cos(heading),s=Math.sin(heading);
  const fore=c*dx+s*dy-sweep[2], across=c*dy-s*dx-sweep[3];
  const bearing=Math.atan2(across,fore);
  if (!sweep[4]) return bearing;
  const tangent=sweep[4]/Math.max(.00001,Math.sqrt(fore*fore+across*across));
  const a=bearing-Math.asin(Math.min(1,Math.max(-1,tangent)));
  return a>Math.PI ? a-2*Math.PI : a< -Math.PI ? a+2*Math.PI : a;
}

/** The forbidden sector is solid metal. Drive through the front, even
 * when that makes for the longer arc. Hold the current side for a
 * contact crossing directly astern until the hull has caught up. */
export function slewRace(sweep:Sweep, current:number, target:number, step:number, motor?:{slew:number}) {
  const [lo,hi]=sweep;
  const from=Math.max(lo,Math.min(hi,current));
  let to=Math.max(lo,Math.min(hi,target));
  if ((target>hi || target<lo) && Math.abs(target)>Math.PI-.21 && from*target<0)
    to=from<0 ? lo : hi;
  const delta=to-from;
  if (!motor) return from+Math.max(-step,Math.min(step,delta));
  // A contact dying during a swing can put the next one at the other
  // stop. Brake the drive and keep all remaining travel inside the race.
  const before=motor.slew;
  const next=slewStep(delta,before,step,.55*step);
  const angle=Math.max(lo,Math.min(hi,from+(before*next<0 ? 0 : next)));
  motor.slew=angle-from;
  return angle;
}

const step=2*Math.PI/sectors;
export function laneOpen(lanes:FireLanes | undefined, layer:number, bearing:number, distance:number) {
  if(!lanes) return true;
  // Round down in range. A shorter target distance demands more depression.
  let k=distances.length-1;
  while (k>0 && distance<distances[k]) k--;
  const mask=lanes[layer];
  // Require clearance on both sides of a sector boundary. Otherwise a
  // turning chassis can expose a gun one half-sector before it clears.
  const sector=bearing/step;
  const a=Math.floor(sector+.04)&(sectors-1), b=Math.ceil(sector-.04)&(sectors-1);
  return !!(mask[a] & mask[b] & (1<<k));
}

/** Closest traversable lane for a blocked mount. Undefined means the
 * entire ring is masked at this distance and we need to gain separation. */
export function clearBearing(lanes:FireLanes,layer:number,bearing:number,distance:number) {
  const bin=Math.round(bearing/step);
  for(let i=0;i<=sectors/2;i++) {
    for(const sign of [-1,1]) {
      const angle=(bin+i*sign)*step;
      if(laneOpen(lanes,layer,angle,distance)) return angle;
    }
  }
  return undefined;
}

/** Lane masks sample discrete heights. An underslung
 * gun can clear that lane and still hit its own wing when the contact is
 * a high bomber. Check the actual height from the pin to the led point.
 * Reserve both cruise bobs, a little roll and one extra tenth of a cell
 * before reopening a shut lane, to prevent chatter at the edge. */
export function aboveStop(up:Elevation,height:number,dx:number,dy:number,facing:number,masked:boolean,jet:boolean,
                          ray?:SimUnit,bank?:FlightBank,side=0,pin=0) {
  let rise=height-up[0];
  if(bank){
    // Undo heading, pitch and roll around the airframe centre before
    // measuring the line from the deployed trunnion. A raised nose
    // closes a dorsal gun's forward arc and opens the ventral one.
    const fore=bank.ca*dx+bank.sa*dy+pin;
    const across=bank.ca*dy-bank.sa*dx+side;
    const upWorld=height-bank.level;
    const h=upWorld*bank.cp+fore*bank.sp;
    dx=fore*bank.cp-upWorld*bank.sp-pin;
    dy=across*bank.cos-h*bank.sin-side;
    rise=h*bank.cos+across*bank.sin+bank.level-up[0];
    facing=0;
  }else if(side){
    const c=Math.cos(facing), s=Math.sin(facing), fore=dx*c+dy*s;
    dy=dy*c-dx*s;
    dx=fore;
    facing=0;
  }
  // A line across the opposite pylon must pass the traversing
  // sleeve as well as the trunnion. Diving fire can pass below it.
  if(side*dy<0 && Math.abs(dy)>2*Math.abs(side)){
    const k=2*side/dy;
    const guard=.13+.32*(up[2]??0);
    if(k*k*(dx*dx+rise*rise)<guard*guard)return true;
  }
  if(up[3])rise=-rise;
  const values=slopes[up[1]];
  let slope=values[0];
  const angle=jet || values.length>1 ? Math.abs(Math.atan2(dy,dx)-facing)%(2*Math.PI) : 0;
  if(values.length>1){
    const arc=angle>Math.PI ? 2*Math.PI-angle : angle;
    slope=values[Math.min(values.length-1,Math.floor(arc*values.length/Math.PI))];
  }
  let reach=Math.sqrt(dx*dx+dy*dy);
  // Optics and electrodes meet the near face of armor or shield.
  const contact=ray ? airContacts[ray.design.chassis]?.[ray.shield>0 || ray.auraShield>0 ? 1 : 0] ?? 0 : 0;
  const tube=up[2], cradle=up[4];
  if(tube && cradle){
    // The aiming origin is the resting pin. Translate back to the
    // turntable, then measure from the rear fulcrum.
    // A follower can toe in from either side of the saddle.
    const [pin,sweep,arm]=cradle;
    const d2=dx*dx+dy*dy+pin*(pin+2*(dy*Math.cos(facing)-dx*Math.sin(facing)));
    const along=sweep ? Math.sqrt(Math.max(0,d2-sweep*sweep)) :
      Math.max(0,Math.sqrt(Math.max(0,d2))-Math.abs(pin));
    reach=arm+Math.max(0,along-contact);
    // Allow for suspension travel at the top of the stroke, and the
    // small collar outside the release marker on a recoiling tube.
    const high=Math.max(0,rise-.032);
    if(reach*reach+high*high < (tube+arm+.024)**2)return true;
  }else{
    if(reach>contact)reach-=contact;
    if(tube && reach*reach+rise*rise<(tube+.04)*(tube+.04))return true;
  }
  const roll=jet&&!bank ? .04+.06*Math.min(1,Math.abs(Math.sin(angle))*4) : .026;
  return rise+.1>(reach-(masked ? .2 : .1))*(slope-roll);
}

/** The innermost lane is sampled at half a cell. A flyover can pass
 * through the smaller, off-centre disc where no direct solution exists. */
export function insideOrbit(orbit:BoreOrbit,dx:number,dy:number,facing:number) {
  const [x,y,radius]=orbit;
  if(x||y){
    const reach=Math.abs(x)+Math.abs(y)+radius;
    if(Math.abs(dx)>reach || Math.abs(dy)>reach)return false;
    const c=Math.cos(facing),s=Math.sin(facing);
    dx-=x*c-y*s;
    dy-=y*c+x*s;
  }
  return dx*dx+dy*dy < radius*radius;
}

type Origin={ox:number;oy:number};
/** Bearing in the moving turntable's frame, taken at the wrist swivel,
 * behind the pitch trunnion. x and y are relative to the turntable. */
export function wristBearing(pair:Saddle,sister:Origin,table:number,x:number,y:number) {
  const c=Math.cos(table),s=Math.sin(table);
  return Math.atan2(y*c-x*s-sister.oy,x*c+y*s-(sister.ox-pair[3]-(pair[5]??0)));
}
/** Solve the common table first. A walker trains its torso between the
 * shoulders. A twin battery trains the main bore, offset from the table
 * center. The second pin orbits with the table in either case. */
export function withinSaddle(pair:Saddle,u:{x:number;y:number;angle:number},host:Origin,sister:Origin,
  ax:number,ay:number,bx:number,by:number) {
  const [,,travel,pivot,centered]=pair;
  const x=u.x+pivot*Math.cos(u.angle), y=u.y+pivot*Math.sin(u.angle);
  const dx=ax-x, dy=ay-y;
  let table=Math.atan2(dy,dx);
  if(!centered){
    const range=Math.sqrt(dx*dx+dy*dy);
    if(range<=Math.abs(host.oy))return false;
    table-=Math.asin(host.oy/range);
  }
  // Allow for the active tube's offset, running gear and one pose step.
  const angle=wristBearing(pair,sister,table,bx-x,by-y), stops=pair[6];
  return stops ? angle>stops[0]+.025 && angle<stops[1]-.025 : Math.abs(angle)<travel-.025;
}
