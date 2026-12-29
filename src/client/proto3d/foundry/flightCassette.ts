import * as T from 'three'
import type {Surface} from './hulls.ts'

interface CassetteTools {
  mesh:(tag:Surface,geo:T.BufferGeometry,x:number,y:number,z:number)=>T.Mesh
  plate:(tag:Surface,a:number,b:number,y:number,z:number,h:number,w:number,
    taper?:number,rake?:number,cut?:number)=>T.Mesh
  tube:(tag:Surface,a:number,b:number,y:number,z:number,r:number,front?:number,n?:number)=>T.Mesh
  loom:(tag:Surface,r:number,...points:number[][])=>void
}

// A trunnion shoe, side-by-side consumable tubes and forward tie hoops.
// Use the same cell pitch as the release points, including the narrow
// eight-cell ammunition pack. No common plate covers the exit apertures.
export function flightCassette(tools:CassetteTools,tilt:boolean,far:boolean,
    cy:number,cols:number,step:number,r:number,end:number){
  const {mesh,plate,tube,loom}=tools
  const half=step*(cols-1)/2, h=step+2*r, w=half+r
  const tip=end-.118, join=tilt?end-.394:end-.556
  // A continuous rolled band follows the outer curvature of the four
  // corner liners. Section rings leave both ends of the band open.
  function band(tag:Surface,x:number,length:number,k:number){
    const v:number[]=[],idx:number[]=[]
    const n=far?2:6, count=(n+1)*4
    const section=far?[[0,.93],[0,k],[length,k],[length,.93]]:
      [[0,.97],[0,k-.05],[.005,k],[length-.005,k],[length,k-.05],[length,.97]]
    for(const [u,scale] of section){
      for(let j=0;j<4;j++)for(let i=0;i<=n;i++){
        const a=(j+i/n)*Math.PI/2
        v.push(x+u,cy+(j===0||j===3?1:-1)*step*.5+Math.cos(a)*r*scale,
          (j<2?1:-1)*half+Math.sin(a)*r*scale)
      }
    }
    for(let j=0;j<section.length;j++)for(let i=0;i<count;i++){
      const a=j*count,b=((j+1)%section.length)*count,d=(i+1)%count
      idx.push(a+i,a+d,b+d,a+i,b+d,b+i)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
    geo.setIndex(idx);geo.computeVertexNormals()
    mesh(tag,geo,0,0,0)
  }
  // The rear saddle spans both cheeks. Its underside closes around the
  // trunnion, then steps up to reveal the individual lower-row liners.
  plate('steel',-.253,join,cy,0,h*.86,w*1.971,.8,-.243,.31)
  plate('steel',-.315,.026,cy,0,h*.81,w*1.89,.931,-.337,.34)
  band('armor',-.257,.085,1.163)
  band('steel',join-.031,.058,1.167)
  band('team',tip,.048,1.146)
  if(!far){
    band('steel',tip-.018,.015,1.177)
    band('steel',tip+.052,.017,1.123)
  }
  // Ferrules retain each tube individually. The aft row of recessed
  // plugs lies exactly behind the matching set of live forward cells.
  for(let j=0;j<cols;j++)for(const row of [-1,1]){
    const y=cy+row*step*.5,z=(j-(cols-1)/2)*step
    const n=far?6:16
    tube('steel',-.362,end-.001,y,z,r,r,n)
    if(far)continue
    tube('armor',join+.029,tip-.054,y,z,r*1.035,r*1.012,n)
    tube('recess',tip-.069,tip-.054,y,z,r*1.072,r*1.058,n)
    tube('steel',-.369,-.297,y,z,r*.93,r*1.072,n)
    tube('recess',-.374,-.367,y,z,r*.788,r*.788,n)
    tube('trim',-.373,-.361,y,z,r*.419,r*.487,n)
  }
  for(const sign of [-1,1]){
    const z=sign*(w+.027), at=(d:number)=>z+d*sign
    plate('armor',-.249,join-.023,cy,z,h*.87,.059,.683,.249,.32)
    plate('steel',-.278,.046,cy+h*.34,sign*(w-.017),h*.341,.095,.596,-.246)
    plate('steel',-.169,join-.026,cy-h*.294,sign*(w-.009),h*.27,.102,.826,.267)
    // The light coax uses two tension rails between hoops. The deeper
    // tiltrotor jacket keeps a replaceable skid under each outer tube.
    if(tilt){
      plate('armor',-.153,join+.025,cy-h*.512,sign*half,h*.174,r*1.65,.677,-.37)
      plate('steel',join-.007,tip+.035,cy-h*.129,sign*(w-.01),h*.207,.045,.87,-.281)
    }else{
      tube('steel',join-.027,tip+.036,cy,z*.904,.017,.015,far?6:12)
      tube('steel',join-.023,tip+.036,cy+h*.353,z*.857,.016,.013,far?6:12)
    }
    if(far)continue
    const a=.081,b=join-.044
    plate('recess',a,b,cy,at(.028),h*.545,.014,.855,.243)
    plate('armor',a+.012,b-.012,cy,at(.039),h*.458,.014,.841,.243)
    // Front retaining pawl with a second catch below the dorsal hinge.
    const catchX=b-.044
    tube('steel',a+.029,b-.039,cy+h*.199,at(.045),.009,.009,8)
    tube('steel',catchX-.012,catchX+.012,cy,at(.046),.023,.023,12).rotation.y=Math.PI/2
    tube('trim',catchX-.009,catchX+.009,cy,at(.054),.014,.014,6).rotation.y=Math.PI/2
    if(tilt){
      plate('recess',a+.03,catchX-.041,cy,at(.046),h*.2,.009,.911,.168)
      plate('glass',a+.039,catchX-.054,cy,at(.051),h*.093,.007,.945,.168)
      tube('steel',join+.023,tip+.028,cy+h*.306,z*.872,.017,.015,10)
    }
    loom('steel',.012,[-.201,cy-h*.264,z],[-.137,cy-h*.341,z],
      [.086,cy-h*.328,z],[join-.006,cy-h*.188,z])
    for(const x of [join,tip+.021]){
      tube('steel',x-.026,x+.026,cy,sign*w,.023,.023,10)
      tube('trim',x-.01,x+.01,cy,at(.001),.012,.012,8).rotation.y=Math.PI/2
    }
  }
}
