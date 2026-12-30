import * as T from 'three'
import type {Tooling} from './platforms.ts'
import type {Point,Surface} from './hulls.ts'
import {manoeuvreVanes} from './dreadVanes.ts'

// Shared duct seats, in normalized hull coordinates. The aft pair
// carry more load than the outboard fans at the bow.
export const assaultCooler={x:-.335,z:.411,y:.094,r:.076}
export const peregrineDuct = {x:-.283,z:.382,y:.105,r:.171}
export const carrierDucts = [{x:-.258,z:.356,y:.143,r:.094},{x:.244,z:.4,y:.122,r:.078}]

// A real through duct, including the turning vanes and the spider that
// carries the motor. The surrounding deck must leave the throat clear.
// The rotating assembly uses length units for both horizontal axes.
export function liftDuct(t:Tooling,seat:typeof peregrineDuct,span:number,s:number,far:boolean,split=false){
  const {shell}=t
  const {x,y,z,r}=seat
  const pt=(a:number,k:number,h:number):Point=>[x+r*k*Math.cos(a),y+h,z+r*k*span*Math.sin(a)]
  const n=far?12:span>1?26:36,tau=Math.PI*2
  function annulus(tag:Surface,path:number[][],start=0,end=tau,steps=n){
    shell(tag,Array.from({length:steps+1},(_,i)=>
      path.map(([k,h])=>pt(start+(end-start)*i/steps,k,h))),s)
  }
  function hub(tag:Surface,sections:number[][]){
    shell(tag,sections.map(([k,h])=>Array.from({length:far?8:20},(_,i)=>
      pt(-i*tau/(far?8:20),k,h))),s)
  }
  if(far){
    // A parked impeller in tactical view reads as one dark recess.
    if(split)hub('steel',[[.92,-.095],[1.01,.014],[.997,.056]])
    else hub('armor',[[.948,-.107],[1.112,.023],[1.047,.057]])
    hub('recess',[[.89,.056],[.879,.06]])
    hub('steel',[[.239,.058],[.169,.077]])
    return
  }
  // Rolled inlet, blackened acoustic liner and tapering exhaust.
  // The throat is wider than the blade tip circle at every azimuth.
  annulus('steel',[[.817,-.066],[.845,-.113],[.937,-.111],[1.078,-.075],
    [1.073,.019],[1.009,.041],[.864,.042],[.833,.027]])
  annulus('recess',[[.816,-.077],[.83,-.082],[.864,.039],[.83,.044],[.819,.023]])
  annulus('trim',[[.826,.026],[.882,.029],[.934,.054],[.901,.062],[.853,.052],[.833,.041]])
  if(!split)annulus('armor',[[.927,-.078],[1.07,-.069],[1.088,.038],[1.024,.055],[.915,.054]])
  annulus('recess',[[.814,-.084],[.842,-.113],[.856,-.11],[.832,-.079]])
  if(split){
    // The carrier uses a shallow steel lip with a separate structural
    // jacket, keeping the circular throat clear of the tapered spar.
    annulus('steel',[[.909,.021],[1.079,.009],[1.016,.054],[.914,.054]])
    annulus('trim',[[1.072,-.051],[1.095,-.049],[1.085,-.037],[1.072,-.036]])
    for(const a of [0,Math.PI]){
      annulus('armor',[[.96,.019],[1.083,.011],[1.064,.047],[.981,.063],[.935,.061]],a-.627,a+.627,7)
    }
  }else for(let j=0;j<6;j++){
    const a=j*tau/6
    annulus('armor',[[1.013,-.075],[1.094,-.064],[1.128,-.039],[1.11,.039],
      [1.046,.058],[.976,.061],[.958,.054],[1.009,.027]],a+.018,a+1.029,7)
    annulus('steel',[[1.072,-.066],[1.129,-.047],[1.134,-.034],[1.127,-.017],
      [1.114,-.014]],a+.174,a+.87,5)
    annulus('steel',[[.949,.045],[1.106,.029],[1.09,.051],[1.031,.063],[.953,.061]],
      a+.974,a+1.115,2)
  }
  const stators=split?11:6
  for(let j=0;j<stators;j++){
    const a=j*tau/stators
    // Load paths go under the rotor disk, including the leading edge.
    const spoke=(k:number,b:number):Point[]=>[pt(b,k,-.062),pt(b-.041,k,-.027),
      pt(b+.082,k,-.014),pt(b+.136,k,-.045)]
    shell('steel',[spoke(.186,a),spoke(.578,a+.122),spoke(.879,a+.243)],s)
    if(split){
      const edge=(k:number,b:number)=>[pt(b,k,-.034),pt(b+.082,k,-.015),
        pt(b+.059,k,-.01),pt(b-.037,k,-.027)]
      shell('trim',[edge(.227,a),edge(.578,a+.122),edge(.803,a+.216)],s)
    }
  }
  // The fixed central cap covers the blade roots and contains the
  // pitch servo. Its rim stops short of the active vane surfaces.
  hub('steel',[[.136,-.104],[.199,-.077],[.226,-.025],[.228,.043],[.2,.056]])
  hub('armor',[[.212,.038],[.214,.053],[.145,.068],[.104,.071]])
  hub('trim',[[.092,.071],[.092,.075]])
  hub('steel',[[.056,.074],[.046,.077]])
}

// The lip and nose cone stay bolted to the flight deck. The opposing
// impellers have mirrored pitch so their outflows point the same way.
export function liftFans(id:string,body:T.Group,L:number,H:number,W:number,
  bake:(key:string,source:T.Group,parent:T.Group,x:number,y:number,z:number)=>void) {
  if(id==='dreadnought')return manoeuvreVanes(body,L,H,W,bake)
  const ducts=id==='carrier'?carrierDucts:id==='saucer'?[peregrineDuct]:id==='juggernaut'?[assaultCooler]:undefined
  if(!ducts)return
  const pivots:T.Group[]=[]
  for(const {x,y,z,r} of ducts)for(const sign of [-1,1]){
    const pivot=new T.Group(), blades=new T.Group()
    pivot.name='rotor'
    pivot.position.set(x*L,y*H,sign*z*W)
    body.add(pivot)
    // Twisted airfoil. Sweep the tips back and reduce pitch outboard.
    const verts:number[]=[]
    for(let i=0;i<9;i++){
      let prev:T.Vector3[]=[]
      for(const [radius,lag,width,drop] of [[.206,0,.423,.014],[.46,.061,.385,.012],[.71,.174,.32,.009],[.805,.272,.266,.007]]){
        const ring=[[-.5,.5],[.5,-.5],[.44,-.66],[-.48,.26]].map(([u,v])=>{
          const a=sign*(2*Math.PI*i/9+lag+u*width)
          return new T.Vector3(radius*Math.cos(a),.027+v*drop,radius*Math.sin(a))
        })
        const face=(a:T.Vector3,b:T.Vector3,c:T.Vector3)=>{
          for(const v of sign===1?[a,b,c]:[c,b,a])verts.push(v.x,v.y,v.z)
        }
        if(prev.length)for(let j=0;j<4;j++){
          const k=(j+1)%4
          face(prev[j],prev[k],ring[j]);face(ring[j],prev[k],ring[k])
        }
        prev=ring
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.computeVertexNormals()
    const mesh=new T.Mesh(g)
    mesh.name='steel'
    blades.add(mesh)
    bake('impeller'+pivots.length,blades,pivot,r*L,H,r*L)
    pivots.push(pivot)
  }
  return (time:number)=>{
    for(let i=0;i<pivots.length;i++)pivots[i].rotation.y=time*(i%2?-1:1)*(id==='juggernaut'?10.7:id==='carrier'?17:27)
  }
}
