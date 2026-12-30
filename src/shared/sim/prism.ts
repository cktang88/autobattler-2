/** Distance along the primary beam before a pulse can split. Both sim
 * and renderer keep the junction in open space before the first hull. */
export const prismFraction = (length:number) => Math.min(.25,1.12/Math.max(.001,length));

/** The two directions leave the junction. A 60-degree half angle is a
 * cosine of one half. Reject rear contacts even on a steep climb. */
export function prismFan(x:number,y:number,z:number,tx:number,ty:number,tz:number):boolean {
  const ahead=x*tx+y*ty;
  const dot=ahead+z*tz;
  return ahead>0 && dot>0 && 4*dot*dot>=(x*x+y*y+z*z)*(tx*tx+ty*ty+tz*tz);
}
