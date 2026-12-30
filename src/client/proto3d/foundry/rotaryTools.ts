import * as T from 'three'
import {makeShell,type Frame,type Point,type Surface} from './hulls.ts'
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
    // Sweep longitudinal strips around the circumference. Capping a
    // concave cross-section with a fan fills the intake with spurious
    // triangles at the ends of a wrapped lip.
    const steps=Math.max(1,Math.ceil((hi-lo)*(far?.92:4)))
    const aft=rows.slice().reverse()
    shell(tag,Array.from({length:steps+1},(_,i)=>{
      const a=lo+(hi-lo)*i/steps
      return [...aft.map(row=>skin(row,a,offset,power)),...rows.map(row=>skin(row,a,-.004,power))]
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
  const {shaft,pod}=rotaryTools(tools,far)
  const y=(u:number)=>seat+u*(root-seat)
  const strut=(u:number,centre:number,chord:number,half:number):Point[]=>{
    const n=far?6:14
    return Array.from({length:n},(_,i)=>{
      const a=i*Math.PI*2/n
      return [x+centre+chord*Math.sin(a),y(u),z+half*Math.cos(a)]
    })
  }
  // A swept fork between two spar lugs. The large opening between the
  // webs makes the two load paths visible through the side of the pylon.
  shell('steel',[strut(0,0,.048,.037),strut(.18,0,.049,.031),
    strut(.31,-.003,.046,.027)])
  shell('steel',[strut(.19,-.016,.03,.03),strut(.52,-.04,.024,.029),
    strut(.81,-.056,.03,.036),strut(1,-.048,.046,.036)])
  shell('armor',[strut(.18,.019,.022,.025),strut(.72,.05,.023,.027),
    strut(1,.048,.042,.032)])
  shell('armor',[strut(.76,-.003,.077,.031),strut(.9,-.003,.1,.038),
    strut(1,-.002,.097,.033)])
  disc('steel',x,seat-.009,z,.053,.023,far?8:20)
  if(far)return
  // The two race halves meet below a chamfered retaining cap.
  disc('recess',x,seat-.012,z,.046,.006,18)
  disc('trim',x,seat+.011,z,.048,.004,18)
  disc('armor',x,seat+.016,z,.043,.012,18)
  for(const s of [-1,1]){
    const side=z+.03*s
    const cheek:Frame[]=[[x-.084,y(.77),y(.928),.006,side],[x-.045,y(.447),y(.92),.011,side],
      [x-.025,y(.269),y(.75),.009,side],[x-.008,y(.238),y(.439),.006,side]]
    pod('armor',cheek,1,.5,8)
    // Service pin and grease cap on the aft lug. A smaller tension
    // link on the front spar braces the face against side thrust.
    shaft('steel',[x-.052,y(.697),z+.031*s],[x-.052,y(.697),z+.043*s],.016,1,14)
    shaft('recess',[x-.052,y(.697),z+.042*s],[x-.052,y(.697),z+.046*s],.011,1,12)
    shaft('trim',[x-.052,y(.697),z+.045*s],[x-.052,y(.697),z+.048*s],.006,1,6)
    shaft('steel',[x+.023,y(.192),side],[x+.055,y(.843),side],.007,1,9)
    shaft('armor',[x+.04,y(.552),side],[x+.057,y(.886),side],.01,1,9)
    shaft('trim',[x+.02,y(.178),side],[x+.036,y(.48),side],.005,1,8)
    shaft('steel',[x+.035,y(.34),z+.018*s],[x+.035,y(.34),z+.039*s],.009,1,10)
  }
}

// A deep twin-cheek yoke retains the receiver at two independent stub
// axles. Its hollow centre is the swept volume of the recoiling breech.
// The plug, cheek and elevation motor turn with the azimuth drive.
export function chinFork(seat:number,height:number,b:number,far:boolean,top=false){
  const {tools,finish}=makeShell(far)
  const {shaft,pod}=rotaryTools(tools,far)
  const {disc}=tools
  const r=b*.347,n=far?10:24
  const y=seat-.018*height
  disc('steel',0,y,0,r,.019*height,n)
  if(!far){
    disc('recess',0,seat-.008*height,0,r*1.017,.009*height,n)
    disc('trim',0,seat-.012*height,0,r*1.012,.004*height,n)
  }
  for(const side of [-1,1]){
    const web:Frame[]=[[-.206*b,y*.66,y*.89,.026*b,.279*b],
      [-.143*b,y*.074,y*1.057,.044*b,.304*b],[-.083*b,-.063*b,y*1.117,.042*b,.32*b],
      [.037*b,-.089*b,y*1.112,.049*b,.326*b],[.114*b,-.016*b,y*.978,.039*b,.316*b],
      [.167*b,.56*y,.837*y,.022*b,.296*b]]
    pod('steel',web,side,.45,far?6:10)
    shaft('steel',[0,0,(top?.228:.134)*b],[0,0,.394*b],.129*b,side,n,.106*b)
    if(far)continue
    const elbow:Frame[]=[[-.179*b,.59*y,.863*y,.012*b,.334*b],
      [-.106*b,.029*y,1.004*y,.021*b,.349*b],[-.051*b,-.062*b,1.081*y,.024*b,.354*b],
      [.021*b,-.074*b,.884*y,.026*b,.366*b],[.115*b,.104*y,.612*y,.018*b,.347*b]]
    pod('armor',elbow,side,.55,10)
    shaft('steel',[0,0,.373*b],[0,0,.402*b],.111*b,side,18)
    shaft('recess',[0,0,.401*b],[0,0,.411*b],.087*b,side,18)
    shaft('trim',[0,0,.41*b],[0,0,.429*b],.062*b,side,14,.05*b)
    shaft('steel',[0,0,.428*b],[0,0,.438*b],.035*b,side,8)
    shaft('steel',[-.087*b,.17*y,.371*b],[-.124*b,.781*y,.369*b],.017*b,side)
    shaft('trim',[-.115*b,.577*y,.369*b],[-.128*b,.798*y,.369*b],.021*b,side)
    shaft('steel',[.096*b,.181*y,.348*b],[.142*b,.776*y,.34*b],.017*b,side)
    shaft('steel',[.036*b,.62*y,.368*b],[.036*b,.62*y,.393*b],.039*b,side,12)
    shaft('trim',[.036*b,.62*y,.392*b],[.036*b,.62*y,.407*b],.022*b,side,6)
  }
  return finish()
}
