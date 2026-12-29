import type {Tooling} from './platforms.ts'
import type {Frame,Point,Surface} from './hulls.ts'

// The three large crawler beds have very different wheelbase/track ratios.
// Drawing stations are thousandths of each envelope. Turned parts and their
// fastener circles are cut in physical space to keep round pins round.
export type Rake = [x:number,inside:number,outside:number,innerY:number,outerY:number]
export function crawler(h:Tooling, far:boolean, side:number, length:number, width:number, bevelFar=false) {
  const scale:Point = [length,1,width]
  function normalized([x,y,z]:Point):Point { return [x*.001,y*.001,z*.001] }
  function cast(tag:Surface,...cuts:Frame[]) {
    h.loft(tag,cuts.map(([x,y,t,r,z=0])=>[x*.001,y*.001,t*.001,r*.001,z*.001]),side,far&&!bevelFar?0:.21)
  }
  // A fitted glacis has different inner and outer elevations. Roll the
  // cut edge only where it could catch light. The face can change taper
  // and section as it wraps down over the idler.
  function sheet(tag:Surface,depth:number,...rows:Rake[]){
    const edge=far&&!bevelFar?0:Math.min(depth*.31,far?8:4)
    h.shell(tag,rows.map(([x,i,o,y,z]):Point[]=>{
      const f=(u:number,d:number):Point=>normalized([x,y+(z-y)*(u-i)/(o-i)-d,u])
      const c=Math.min(edge,(o-i)*.15)
      return c ? [f(i,depth),f(i,c),f(i+c,0),f(o-c,0),f(o,c),f(o,depth)]
               : [f(i,depth),f(i,0),f(o,0),f(o,depth)]
    }),side)
  }
  function pad(tag:Surface,x:number,y:number,z:number,dx:number,dy:number,dz:number) {
    h.block(tag,x*.001,y*.001,z*.001,dx*.001,dy*.001,dz*.001,side)
  }
  // A revolved profile along an arbitrary axis. The station coordinate
  // is a fraction of the span and the radius is in height units.
  function turn(tag:Surface,a:Point,b:Point,r:number,t=r,n=12) {
    const dx=(b[0]-a[0])*length,dy=b[1]-a[1],dz=(b[2]-a[2])*width
    const m=Math.hypot(dx,dy,dz), l=Math.hypot(dx,dy)
    const u:Point=l?[dy/l,-dx/l,0]:[1,0,0]
    const v:Point=[-dz*u[1]/m,dz*u[0]/m,(dx*u[1]-dy*u[0])/m]
    n=far?Math.min(n,bevelFar&&Math.max(r,t)>=76?12:8):n
    const circles:Point[][]=[[],[]]
    for(let j=0;j<n;j++){
      const angle=(j+.5)*Math.PI*2/n,c=Math.cos(angle),s=Math.sin(angle)
      const unit=u.map((p,k)=>(p*c+v[k]*s)/scale[k])
      circles[0].push(normalized([a[0]+unit[0]*r,a[1]+unit[1]*r,a[2]+unit[2]*r]))
      circles[1].push(normalized([b[0]+unit[0]*t,b[1]+unit[1]*t,b[2]+unit[2]*t]))
    }
    h.shell(tag,circles,side)
  }
  // Socket heads, including captive bolts on the outer face. Flat hex
  // heads and separate washers remain visible even from a grazing angle.
  function bolt(x:number,y:number,z:number,r=5,lateral=false) {
    if(far)return
    const axis=(d:number):Point=>lateral?[x,y,z+d/width]:[x,y+d,z]
    turn('steel',axis(-r*.8),axis(r*.36),r*1.29,r*1.22,8)
    turn('trim',axis(r*.34),axis(r),r,r*.92,6)
  }
  function pipe(r:number,...points:Point[]){
    if(far)return
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i]
      const at=(t:number)=>a.map((v,k)=>v+t*(b[k]-v)) as Point
      turn('steel',at(-.03),at(1.03),r,r,9)
      if(i===1)turn('trim',at(-.047),at(.178),r*1.45,r*1.45,8)
      if(i===points.length-1)turn('trim',at(.815),at(1.046),r*1.45,r*1.45,8)
    }
  }
  return {cast,sheet,pad,turn,bolt,pipe}
}
