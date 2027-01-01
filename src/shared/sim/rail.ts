import { FIELD_H, FIELD_W } from '../grid.ts';

/** Clip the visible tracer to the field apron without changing its bearing.
 * The hit test still uses the full range along this same ray. */
export function railSpan(x:number,y:number,dx:number,dy:number,range:number) {
  const w=dx>0 ? (FIELD_W+2-x)/dx : dx<0 ? (-2-x)/dx : Infinity;
  const h=dy>0 ? (FIELD_H+2-y)/dy : dy<0 ? (-2-y)/dy : Infinity;
  return Math.max(0,Math.min(range,w,h));
}

/** Slopes from the pitch bearing that still pass through armor. A primary
 * can be struck on the near or far half of its deck. Later crossings must
 * reach the central section, so a ray skimming the ground by a tread
 * cannot also drill the tank behind it. Shared with the visual sight. */
export function railWindow(bore:number,at:number,floor:number,height:number,walker:boolean,depth=0) {
  const d=Math.max(.01,at), half=walker?0:Math.min(depth,.45*d);
  const bottom=floor+(walker?.48:.1)*height-bore;
  const top=floor+(depth?.96:.88)*height-bore;
  return {
    low:bottom/(bottom<0?d-half:d+half),
    high:top/(top<0?d+half:d-half),
  };
}
