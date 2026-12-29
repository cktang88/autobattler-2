import * as T from 'three'
import type {Point, Surface} from './hulls.ts'
import type {Tooling} from './platforms.ts'

type Rib = [x:number, floor:number, roof:number, halfWidth:number, z?:number]
type Section = [x:number, radius:number]
export type Die = ReturnType<typeof bipedShell>

// Work in thousandths of a hip span for all three axes. The foundry scales
// each axis of the chest separately, which would ovalise lens barrels, pins
// and machined sockets if they were drawn in the normalised hull space.
export function millShell(h:Tooling,far:boolean,length=1,rise=1) {
  const X=.001/length, Y=.001/rise, Z=.001
  const point=(x:number,y:number,z:number):Point=>[x*X,y*Y,z*Z]
  const sides=(s=1)=>{
    function stock(tag:Surface,frames:Rib[],bevel?:number) {
      h.loft(tag,frames.map(([x,b,t,w,z=0])=>[x*X,b*Y,t*Y,w*Z,z*Z]),s,bevel)
    }
    // Pressed side panel. Cut the outline in XY, then fold the chamfer
    // into its outside face. Outline runs anticlockwise looking in.
    function panel(tag:Surface,z:number,thickness:number,shape:Section[],inset=.075){
      const x=shape.reduce((a,p)=>a+p[0],0)/shape.length
      const y=shape.reduce((a,p)=>a+p[1],0)/shape.length
      const rim=(at:number,k=0)=>shape.map(([u,v])=>point(u+(x-u)*k,v+(y-v)*k,at))
      h.shell(tag,far||!inset?[rim(z),rim(z+thickness)]:
        [rim(z),rim(z+thickness-Math.min(thickness*.36,6)),rim(z+thickness,inset)],s)
    }
    function rod(tag:Surface,a:Point,b:Point,r:number,tip=r,n=far?7:12) {
      const axis=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
      const u=Math.abs(axis.y)<.95?new T.Vector3(0,1,0):new T.Vector3(0,0,1)
      const v=new T.Vector3().crossVectors(axis,u).normalize()
      u.crossVectors(v,axis)
      const row=([x,y,z]:Point,d:number)=>Array.from({length:n},(_,i)=>{
        const angle=(i+.5)*2*Math.PI/n,c=Math.cos(angle)*d,t=Math.sin(angle)*d
        return point(x+c*u.x+t*v.x,y+c*u.y+t*v.y,z+c*u.z+t*v.z)
      })
      h.shell(tag,[row(a,r),row(b,tip)],s)
    }
    // Form the actual sleeve, shoulder, return lip and counterbore as
    // one turned section. A reversed run of stations cuts into the face.
    function lathe(tag:Surface,y:number,z:number,shape:Section[],n=far?9:20){
      h.shell(tag,shape.map(([x,r])=>Array.from({length:n},(_,i)=>{
        const a=2*Math.PI*(i+.5)/n
        return point(x,y+r*Math.cos(a),z+r*Math.sin(a))
      })),s)
    }
    function optic(x:number,y:number,z:number,r:number,active:Surface='heat'){
      const n=far?9:r>40?26:14
      lathe('steel',y,z,[[x-r*1.52,r*1.07],[x-.12*r,1.11*r],[x,r]],n)
      if(far){
        lathe('glass',y,z,[[x-.04*r,r*.82],[x+.04*r,r*.82]],n)
        lathe(active,y,z,[[x+.04*r,r*.37],[x+.08*r,r*.31]],7)
        return
      }
      lathe('recess',y,z,[[x-.04*r,.93*r],[x+.41*r,.93*r],[x+.49*r,.83*r],[x+.49*r,.76*r],[x+.08*r,.7*r]],n)
      lathe('trim',y,z,[[x+.04*r,.83*r],[x+.3*r,.93*r],[x+.37*r,.95*r],[x+.37*r,.84*r],[x+.07*r,.68*r]],n)
      lathe('glass',y,z,[[x+.06*r,.74*r],[x+.15*r,.69*r],[x+.25*r,.52*r],[x+.31*r,.27*r]],n)
      lathe(active,y,z,[[x+.28*r,.31*r],[x+.32*r,.29*r]],n)
      // Large thermal apertures have an unlit centre. Leave the hot
      // edge of the reticle visible around a deep, convex objective.
      const iris=r>=70?.27:.205
      lathe('glass',y,z,[[x+.32*r,iris*r],[x+.35*r,iris*r*.86]],n)
    }
    function vent(x:number,y:number,z:number,l:number,w:number) {
      h.grille(x*X,y*Y,z*Z,l*X,w*Z,s)
      // Keep the big louvers legible at tactical zoom. A dark unbroken
      // backing alone reads as a rectangular hole in the top surface.
      if(far&&l>=70)for(const k of [-.28,0,.28]){
        const a=x+l*k
        stock('steel',[[a-l*.072,y+2,y+7,w*.46,z],[a+l*.072,y+2,y+11,w*.46,z]],0)
      }
    }
    return {stock,panel,rod,lathe,optic,vent}
  }
  return {sides,far}
}

export function bipedShell(h:Tooling,far:boolean,length:number,rise:number) {
  const {sides}=millShell(h,far,length,rise)
  // The upper crossed-roller race turns with the torso. Its lower skirt
  // nests over the stationary gear case through the whole traverse.
  const {rod}=sides()
  rod('recess',[0,-42,0],[0,48,0],116,116,far?10:24)
  rod('steel',[0,18,0],[0,63,0],134,141,far?10:24)
  if(!far)rod('trim',[0,8,0],[0,14,0],119,119,24)
  return {sides,far}
}
