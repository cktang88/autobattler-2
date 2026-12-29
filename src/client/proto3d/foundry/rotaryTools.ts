import * as T from 'three'
import type {Frame, Point, Surface} from './hulls.ts'
import type {AirframeTools} from './aviation.ts'

// Closed, rolled fuselage skins. Each section carries its own depth and
// beam. The same section lines can pick out the edge of a conformal cover
// or a band of paint, even across changes in crown, taper and sweep.
export function rotaryTools(tools:AirframeTools,far:boolean){
  const {shell,disc}=tools
  function skin([x,y,t,r,z=0]:Frame,a:number,offset:number,power:number):Point{
    const f=(d:number)=>Math.sign(d)*Math.abs(d)**power
    return [x,(y+t)/2+((t-y)/2+offset)*f(Math.cos(a)),z+(r+offset)*f(Math.sin(a))]
  }
  function pod(tag:Surface,rows:Frame[],s=1,power=.74,n=far?8:24){
    shell(tag,rows.map(row=>Array.from({length:n},(_,i)=>skin(row,2*Math.PI*i/n,0,power))),s)
  }
  function jacket(tag:Surface,rows:Frame[],lo:number,hi:number,s=1,offset=.003,power=.74){
    const steps=far?1:Math.max(1,Math.ceil((hi-lo)*4))
    shell(tag,rows.map(row=>{
      const path=Array.from({length:steps+1},(_,i)=>lo+(hi-lo)*i/steps)
      return [...path.map(a=>skin(row,a,offset,power)),...path.reverse().map(a=>skin(row,a,-.004,power))]
    }),s)
  }
  // Coaxial cylinders on any link between two clevis pins. The radial
  // sections follow the shaft, so a polished ram exits its collar cleanly.
  function shaft(tag:Surface,from:Point,to:Point,r:number,s=1,n=far?5:10,rEnd=r){
    const axis=new T.Vector3(...to).sub(new T.Vector3(...from)).normalize()
    const u=new T.Vector3(...(Math.abs(axis.y)>.9?[0,0,1]:[0,1,0])).cross(axis).normalize()
    const v=axis.clone().cross(u)
    shell(tag,[from,to].map((p,k)=>Array.from({length:n},(_,i):Point=>{
      const a=i*2*Math.PI/n,d=k?rEnd:r
      return new T.Vector3(...p).addScaledVector(u,d*Math.cos(a)).addScaledVector(v,d*Math.sin(a)).toArray()
    })),s)
  }
  // Optics sit in a stepped blackened socket, behind the retaining ring.
  function lens(x:number,y:number,z:number,r:number,s=1,lit=false){
    disc('recess',x-r*.55,y,z,r*1.22,r*.67,far?8:22,s,true)
    if(far){disc('glass',x+r*.11,y,z,r,r*.32,8,s,true);return}
    disc('trim',x+r*.1,y,z,r*1.058,r*.098,20,s,true)
    disc('recess',x+r*.19,y,z,r*.96,r*.09,20,s,true)
    pod('glass',[[x+r*.27,y-r*.84,y+r*.84,r*.84,z],[x+r*.4,y-r*.67,y+r*.67,r*.67,z],
      [x+r*.46,y-r*.34,y+r*.34,r*.34,z]],s,1,20)
    if(lit)disc('light',x+r*.39,y+r*.3,z-r*.19,r*.166,r*.068,12,s,true)
  }
  // An armored sill and crown frame continuous glazing. The posts sweep
  // aft at shoulder height and converge on the narrower roof longerons.
  function greenhouse(rows:Frame[],bows:number[],split=false){
    const window=(row:Frame,gap=0):Point[]=>{
      const [x,y,h,w]=row,half=w+gap
      const corner=(u:number,v:number):Point=>[x,y+(h-y)*v+gap*v,half*u]
      return [corner(-.91,-.11),corner(-1,.2),corner(-.94,.58),corner(-.69,.935),corner(-.529,1),
        corner(.529,1),corner(.69,.935),corner(.94,.58),corner(1,.2),corner(.91,-.11)]
    }
    shell('glass',rows.map(row=>window(row)))
    for(const i of bows){
      const [x,y,h,w]=rows[i],b=far?.004:.003
      shell('steel',[window([x-b,y,h,w],.004),window([x+b,y,h,w],.004)])
      if(!far)shell('armor',[window([x-b*.49,y,h,w],.005),window([x+b*.49,y,h,w],.005)])
    }
    if(far)return
    for(const s of [-1,1]){
      const strip=(u:number,v:number,w:number,h:number):Frame[]=>rows.map(([x,y,t,r])=>[
        x,y+(t-y)*v-h,y+(t-y)*v+h,w,u*r])
      tools.loft('steel',strip(.98,.087,.006,.008),s,.32)
      tools.loft('armor',strip(.61,.963,.004,.004),s,.32)
      const [x,y,,r]=rows[1]
      shaft('steel',[x-.015,y+.002,r+.003],[x+.011,y+.003,r+.003],.004,s,8)
    }
    if(split)tools.loft('steel',rows.map(([x,,y])=>[x,y-.004,y+.005,.004]),1,.27)
  }
  // A stowed wheel still shows a little tread and its inboard oleo below
  // the sponson. Compensate fore/aft scale to keep the tire circular.
  function wheel(x:number,y:number,z:number,r:number,s:number,aspect:number){
    if(far)return
    const arc=(q:number,t:number):Point[]=>Array.from({length:20},(_,i)=>{
      const a=i*Math.PI/10
      return [x+r*aspect*t*Math.cos(a),y+r*t*Math.sin(a),z+r*q]
    })
    shell('rubber',[arc(-.41,.78),arc(-.256,.97),arc(0,1),arc(.24,.98),arc(.401,.82)],s)
    shell('steel',[arc(.379,.69),arc(.43,.65),arc(.493,.32)],s)
    shell('trim',[arc(.47,.314),arc(.511,.287)],s)
    shell('recess',[arc(.51,.211),arc(.53,.2)],s)
  }
  return {pod,jacket,shaft,lens,greenhouse,wheel}
}

// Tilt loads and gun recoil enter the leading spar and the rear carry-
// through independently. Leave the space below the race free on traverse.
export function wingCradle(tools:AirframeTools,far:boolean,x:number,z:number,root:number,seat:number){
  const {shell,disc}=tools
  const {shaft}=rotaryTools(tools,far)
  const y=(u:number)=>seat+u*(root-seat)
  const strut=(u:number,centre:number,chord:number,half:number):Point[]=>{
    const n=far?6:14
    return Array.from({length:n},(_,i)=>{
      const a=i*Math.PI*2/n
      return [x+centre+chord*Math.sin(a),y(u),z+half*Math.cos(a)]
    })
  }
  shell('steel',[strut(0,0,.03,.024),strut(.21,-.007,.03,.021),
    strut(.51,-.022,.04,.023),strut(.84,-.028,.068,.033),strut(1,0,.089,.034)])
  disc('steel',x,seat-.009,z,.038,.023,far?8:20)
  if(far)return
  shell('armor',[strut(.31,-.011,.032,.023),strut(.56,-.026,.046,.027),
    strut(.79,-.031,.064,.035),strut(.91,-.017,.077,.036)])
  disc('recess',x,seat-.012,z,.033,.006,18)
  disc('trim',x,seat+.012,z,.035,.005,18)
  disc('armor',x,seat+.016,z,.031,.014,18)
  for(const s of [-1,1]){
    const side=z+.018*s
    shaft('steel',[x+.021,y(.14),side],[x+.065,y(.76),side],.008,1,8)
    shaft('trim',[x+.019,y(.1),side],[x+.042,y(.436),side],.004,1,8)
    shaft('steel',[x-.027,y(.17),side],[x-.077,y(.704),side],.006,1,8)
    shaft('steel',[x-.031,y(.52),z+.021*s],[x-.031,y(.52),z+.03*s],.01,1,10)
    shaft('trim',[x-.031,y(.52),z+.03*s],[x-.031,y(.52),z+.033*s],.006,1,8)
  }
}
