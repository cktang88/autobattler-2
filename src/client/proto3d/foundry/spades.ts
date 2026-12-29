import type { Tooling } from './platforms.ts'
import type { Point } from './hulls.ts'

// Each spade has a cantilever, two return cylinders and a pivoting shoe.
// X is the fore/aft direction. Mirror a local truss out toward each corner.
export function stabilize(h:Tooling,s:number,end:number,long:boolean,far:boolean,floor:number){
  const {disc,block,shell}=h
  const x=long?.406:.314, dx=long?.224:.219
  const z=long?.341:.333, dz=long?.169:.16
  function section(u:number,y:number,r:number,w:number,d=0):Point[] {
    const row=(v:number,b:number):Point=>[end*(x+dx*u-(v+d)*dz*1.94),y+b,z+dz*u+(v+d)*dx*1.94]
    const points=[row(-w,-r),row(-w,r),row(w,r),row(w,-r)]
    return end>0?points:points.reverse()
  }
  block('steel',x*end,.026,z,.131,.186,.158,s,.29)
  disc('armor',x*end,.191,z,.083,.067,far?8:16,s)
  disc('steel',x*end,.256,z,.047,.019,far?8:16,s)
  const ankle=floor+.134,knee=long?.088:.182
  shell('steel',[section(0,.158,.071,.085),section(.47,knee,.066,.078),section(1,ankle,.041,.064)],s)
  for(const side of [-1,1]){
    const d=side*.072
    shell('armor',[section(.01,.164,.096,.025,d),section(.41,knee,.082,.024,d),section(.54,knee-.013,.051,.017,d)],s)
    shell('trim',[section(.44,knee,.023,.018,d),section(1,ankle,.023,.018,d)],s)
    shell('steel',[section(.43,knee,.046,.03,d),section(.66,knee*.642+ankle*.358,.044,.03,d)],s)
    if(!far)for(const u of [.51,.64]){
      const y=knee+(ankle-knee)*(u-.43)/.57
      shell('armor',[section(u,y,.05,.035,d),section(u+.023,y-.012,.049,.035,d)],s)
    }
  }
  shell('trim',[section(.07,.233,.019,.018),section(.469,knee+.057,.019,.018)],s)
  shell('armor',[section(.812,floor+.047,.034,.103),section(1,floor+.078,.078,.139),section(1.21,floor+.033,.026,.127)],s)
  shell('steel',[section(.792,floor+.014,.014,.133),section(1.231,floor+.014,.014,.158)],s)
  disc('steel',(x+dx)*end,ankle-.025,z+dz,.052,.058,far?8:16,s)
  if(!far)for(const d of [-.116,-.058,0,.058,.116])
    shell('steel',[section(1.02,floor+.114,.013,.008,d),section(1.249,floor+.021,.016,.009,d)],s)
}
