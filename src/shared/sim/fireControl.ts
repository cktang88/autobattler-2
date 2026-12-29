import { MODULE_BY_ID } from '../parts.ts';
import type { Design } from '../types.ts';
import { lanes, profiles } from './lanes.generated.ts';
import { distances, laneKey, sectors } from './lanes.ts';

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
