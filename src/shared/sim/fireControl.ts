import { MODULE_BY_ID } from '../parts.ts';
import type { SimUnit } from './types.ts';
import type { Design } from '../types.ts';
import { lanes, profiles } from './lanes.generated.ts';
import { distances, laneKey, sectors, type Elevation, type Saddle } from './lanes.ts';
import { airContacts, slopes } from './stops.generated.ts';

// Scan data is shared across both teams and all copies of a fitted vehicle.
// The server needs neither geometry nor WebGL to enforce the firing stops.
const masks = profiles.map(row => {
  const bits = new Uint16Array(sectors);
  for(let i=0; i<sectors; i++) bits[i] = parseInt(row.slice(i*4,i*4+4),16);
  return bits;
});
export type FireLanes = readonly [Uint16Array,Uint16Array];

export function stationLanes(design:Design): (FireLanes | undefined)[] {
  const arms=design.mounts.filter((id):id is string=>!!id && MODULE_BY_ID.get(id)?.kind==='weapon');
  const row=lanes[laneKey(design.chassis,arms,design.mounts.indexOf(arms[0]))];
  if(!row) return [];
  let index=0;
  return design.mounts.map(id=>{
    if(!id || MODULE_BY_ID.get(id)?.kind!=='weapon')return;
    return [masks[row[index++]],masks[row[index++]]];
  });
}

const step=2*Math.PI/sectors;
export function laneOpen(lanes:FireLanes | undefined, high:boolean, bearing:number, distance:number) {
  if(!lanes) return true;
  // Round down in range. A shorter target distance demands more depression.
  let k=distances.length-1;
  while (k>0 && distance<distances[k]) k--;
  const mask=lanes[high?1:0];
  // Require clearance on both sides of a sector boundary. Otherwise a
  // turning chassis can expose a gun one half-sector before it clears.
  const sector=bearing/step;
  const a=Math.floor(sector+.04)&(sectors-1), b=Math.ceil(sector-.04)&(sectors-1);
  return !!(mask[a] & mask[b] & (1<<k));
}

/** Closest traversable lane for a blocked mount. Undefined means the
 * entire ring is masked at this distance and we need to gain separation. */
export function clearBearing(lanes:FireLanes,high:boolean,bearing:number,distance:number) {
  const bin=Math.round(bearing/step);
  for(let i=0;i<=sectors/2;i++) {
    for(const sign of [-1,1]) {
      const angle=(bin+i*sign)*step;
      if(laneOpen(lanes,high,angle,distance)) return angle;
    }
  }
  return undefined;
}

/** The high lane is sampled at a common reference height. An underslung
 * gun can clear that lane and still hit its own wing when the contact is
 * a high bomber. Check the actual height from the pin to the led point.
 * Reserve both cruise bobs, a little roll and one extra tenth of a cell
 * before reopening a shut lane, to prevent chatter at the edge. */
export function aboveStop(up:Elevation,height:number,dx:number,dy:number,facing:number,masked:boolean,jet:boolean,ray?:SimUnit) {
  const rise=height-up[0]+.1;
  if(rise<=0)return false;
  const values=slopes[up[1]];
  let slope=values[0];
  const angle=jet || values.length>1 ? Math.abs(Math.atan2(dy,dx)-facing)%(2*Math.PI) : 0;
  if(values.length>1){
    const arc=angle>Math.PI ? 2*Math.PI-angle : angle;
    slope=values[Math.min(values.length-1,Math.floor(arc*values.length/Math.PI))];
  }
  let reach=Math.sqrt(dx*dx+dy*dy);
  if(ray) {
    // Optics and electrodes meet the near face of armor or shield.
    const contact=airContacts[ray.design.chassis]?.[ray.shield>0 || ray.auraShield>0 ? 1 : 0] ?? 0;
    if(reach>contact)reach-=contact;
  }
  const roll=jet ? .04+.06*Math.min(1,Math.abs(Math.sin(angle))*4) : .026;
  return rise>(reach-(masked ? .2 : .1))*(slope-roll);
}

type Origin={ox:number;oy:number};
/** Solve the common table first. A walker trains its torso between the
 * shoulders. A twin battery trains the main bore, offset from the table
 * center. The second pin orbits with the table in either case. */
export function withinSaddle(pair:Saddle,u:{x:number;y:number;angle:number},host:Origin,sister:Origin,
  ax:number,ay:number,bx:number,by:number) {
  const [,,travel,pivot,centered,lead=0]=pair;
  const x=u.x+pivot*Math.cos(u.angle), y=u.y+pivot*Math.sin(u.angle);
  const dx=ax-x, dy=ay-y;
  let table=Math.atan2(dy,dx);
  if(!centered){
    const range=Math.sqrt(dx*dx+dy*dy);
    if(range<=Math.abs(host.oy))return false;
    table-=Math.asin(host.oy/range);
  }
  const c=Math.cos(table),s=Math.sin(table);
  const forward=(bx-x)*c+(by-y)*s-(sister.ox-pivot-lead);
  const across=(by-y)*c-(bx-x)*s-sister.oy;
  // Allow for the active tube's offset, running gear and one pose step.
  return Math.abs(Math.atan2(across,forward))<travel-.025;
}
