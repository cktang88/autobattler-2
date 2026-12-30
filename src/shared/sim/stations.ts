import { bodyScale, fireOffsets } from '../mountgeo.ts';
import { MODULE_BY_ID } from '../parts.ts';
import type { Design } from '../types.ts';
import { pinKey } from './lanes.ts';
import { pins } from './pins.generated.ts';
import { stops } from './stops.generated.ts';

type Point = Readonly<{ x:number; y:number }>;
const cache = new Map<string,readonly Point[]>();

function keyFor(d:Design) {
  const guns = d.mounts.map(id=>id && MODULE_BY_ID.get(id)?.kind==='weapon' ? id : null);
  return pinKey(d.chassis,d.mobility,guns);
}

export function stationStops(d:Design) {
  return stops[keyFor(d)];
}

/** Range and traverse origins in battlefield cells at rest, +x forward, +y right.
 * The renderer tracks the moving exit of each tube separately during discharge. */
export function stationOffsets(d:Design, size:number):readonly Point[] {
  const key = [size,d.chassis,d.mobility,d.mounts.join(',')].join('/');
  const hit = cache.get(key);
  if (hit) return hit;
  const row = pins[keyFor(d)];
  let seats:ReturnType<typeof fireOffsets> | undefined;
  const scale = bodyScale(size);
  const points = d.mounts.map((id,i)=>{
    const mod = id && MODULE_BY_ID.get(id);
    if (!mod || mod.projectile==='melee' || (mod.kind!=='weapon' && !mod.heal)) return { x:0,y:0 };
    if (row && mod.kind==='weapon') return { x:row[i*2],y:row[i*2+1] };
    // Service equipment, Thunderhead and non-production fits use the authored seats.
    const seat = (seats ??= fireOffsets(d))[i];
    return { x:(seat?.x ?? 0)*scale, y:(seat?.y ?? 0)*scale };
  });
  if (cache.size>=2048) cache.clear();
  cache.set(key,points);
  return points;
}
