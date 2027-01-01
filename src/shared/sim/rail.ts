import { FIELD_H, FIELD_W } from '../grid.ts';

/** Clip the visible tracer to the field apron without changing its bearing.
 * The hit test still uses the full range along this same ray. */
export function railSpan(x:number,y:number,dx:number,dy:number,range:number) {
  const w=dx>0 ? (FIELD_W+2-x)/dx : dx<0 ? (-2-x)/dx : Infinity;
  const h=dy>0 ? (FIELD_H+2-y)/dy : dy<0 ? (-2-y)/dy : Infinity;
  return Math.max(0,Math.min(range,w,h));
}
