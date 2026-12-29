import { Vector3 } from 'three'
import type { Point, Surface } from './hulls.ts'
import type { Tooling } from './platforms.ts'

// Fittings in the same hull coordinates as the pressed body. Bake them
// straight into the existing material buckets so there are no extra draws.
export function coachwork(h: Tooling, far: boolean) {
  const vec = (p:Point) => new Vector3(...p)
  /** Round stock between two points. End radii can differ, e.g. a dust boot. */
  function rod(tag:Surface, a:Point, b:Point, r:number, side=1, n=far?6:10, end=r) {
    const axis=vec(b).sub(vec(a)).normalize()
    const u = new Vector3(0,0,1)
    if(Math.abs(axis.z)>.9)u.set(0,1,0)
    u.cross(axis).normalize()
    const v = new Vector3().crossVectors(axis,u)
    function ring(o:Point, radius:number) {
      return Array.from({length:n},(_,j) => {
        const angle=2*Math.PI*j/n
        return vec(o).addScaledVector(u,radius*Math.cos(angle))
          .addScaledVector(v,radius*Math.sin(angle)).toArray()
      })
    }
    h.shell(tag,[ring(a,r),ring(b,end)],side)
  }
  /** Convex cut plate with a constant rolled edge on its exposed surface.
   * Corners lie on the underside. The outward vector only chooses the face. */
  function plate(tag:Surface, corners:Point[], outward:Point, thickness:number, side=1, roll=0) {
    const pts=corners.map(vec)
    const normal=pts[1].clone().sub(pts[0]).cross(pts.at(-1)!.clone().sub(pts[0])).normalize()
    if(normal.dot(vec(outward))<0){normal.negate(); pts.reverse()}
    const face=(d:number, inset=0)=>pts.map((p,i)=>{
      const q=p.clone().addScaledVector(normal,d)
      if(inset){
        const prev=pts[(i+pts.length-1)%pts.length].clone().sub(p).normalize()
        const next=pts[(i+1)%pts.length].clone().sub(p).normalize()
        q.addScaledVector(next.clone().add(prev),inset/Math.max(.27,1-prev.dot(next)))
      }
      return q.toArray()
    })
    const bevel=far?0:Math.min(roll,thickness*.78)
    const rows=[face(0)]
    if(bevel)rows.push(face(thickness-bevel))
    rows.push(face(thickness,bevel))
    h.shell(tag,rows,side)
  }
  /** Through bolt and washer aligned to the sheet. */
  function fixing(p:Point, normal:Point, r:number, side=1) {
    if(far)return
    const d=vec(normal).normalize()
    const at=(k:number)=>vec(p).addScaledVector(d,k*r).toArray()
    rod('recess',at(-.3),at(.18),r*1.22,side,10)
    rod('steel',at(.15),at(.69),r*.88,side,6)
  }
  return {rod,plate,fixing}
}
