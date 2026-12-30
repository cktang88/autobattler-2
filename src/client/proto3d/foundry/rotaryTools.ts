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
  const {shaft,pod,jacket}=rotaryTools(tools,far)
  const {disc}=tools
  const r=b*.42,n=far?10:24,y=seat-.018*height
  // Size the cheek chord for both the barrel diameter and the vertical
  // throw of the receiver. A light gun on a deep rack still needs the
  // same diagonal bracing into the ring as a large-calibre installation.
  const nose=.242*b+.94*seat,heel=.184*b+.568*seat
  disc('steel',0,y,0,r,.019*height,n)
  if(!far){
    disc('recess',0,seat-.008*height,0,r*1.038,.009*height,n)
    disc('trim',0,seat-.012*height,0,r*1.018,.004*height,n)
    disc('steel',0,seat-.018*height,0,r*1.014,.003*height,n)
  }
  for(const side of [-1,1]){
    // Cast torque box flared into the lower half of the azimuth ring.
    // Keep both ends open so that the breech can turn up between them.
    const web:Frame[]=[[-heel,.56*y,.701*y,.029*b,.342*b],
      [-.802*heel,.216*y,.892*y,.052*b,.358*b],[-.382*heel,-.059*b,y*1.039,.064*b,.352*b],
      [.057*nose,-.133*b,y*1.05,.072*b,.353*b],[.456*nose,-.041*b,y*.981,.063*b,.359*b],
      [.819*nose,.31*y,.817*y,.052*b,.351*b],[nose,.523*y,.624*y,.026*b,.337*b]]
    pod('steel',web,side,.52,far?6:12)
    shaft('steel',[0,0,(top?.228:.134)*b],[0,0,.444*b],.151*b,side,n,.143*b)
    if(far)continue
    // Two removable castings, separated at the trunnion centreline.
    // The forward one covers the drive. Its bottom edge follows the
    // stripping slot. The heel stays open around the locking cylinder.
    const bonnet:Frame[]=[[-.24*heel,.14*y,.986*y,.03*b,.417*b],
      [.081*nose,.041*y,1.011*y,.046*b,.416*b],[.389*nose,.014*y,.944*y,.056*b,.411*b],
      [.71*nose,.29*y,.843*y,.043*b,.403*b],[.946*nose,.513*y,.687*y,.029*b,.368*b]]
    pod('armor',bonnet,side,.54,12)
    jacket('steel',bonnet.slice(1,4),1.172,2.093,side,.006*b,.54)
    jacket('recess',bonnet.slice(1,4),1.373,1.938,side,.01*b,.54)
    shaft('trim',[.218*nose,.454*y,.473*b],[.478*nose,.517*y,.472*b],.015*b,side,7)
    shaft('steel',[.436*nose,.498*y,.471*b],[.681*nose,.551*y,.452*b],.026*b,side,10)
    pod('armor',[[-.937*heel,.622*y,.746*y,.017*b,.383*b],
      [-.741*heel,.597*y,.94*y,.056*b,.363*b],[-.458*heel,.508*y,1.032*y,.046*b,.386*b],
      [-.263*heel,.424*y,.994*y,.03*b,.398*b]],side,.51,10)
    // The lock pivots between a cast eye at the heel and a collar
    // behind the elevation motor. A short polished rod is left exposed.
    const link=(t:number):Point=>[-.727*heel+t*(.727*heel-.091*b),
      .737*y+t*(.061*b-.737*y),(.431+t*.022)*b]
    shaft('steel',link(0),link(1),.024*b,side,9)
    shaft('trim',link(.366),link(.919),.027*b,side,9)
    shaft('steel',link(.042),link(.54),.048*b,side,10)
    shaft('trim',link(.47),link(.54),.05*b,side,10)
    const [u,v]=link(0)
    shaft('steel',[u,v,.372*b],[u,v,.464*b],.068*b,side,12)
    shaft('trim',[u,v,.463*b],[u,v,.481*b],.036*b,side,8)
    shaft('steel',[0,0,.405*b],[0,0,.461*b],.151*b,side,18,.141*b)
    shaft('recess',[0,0,.46*b],[0,0,.475*b],.116*b,side,18)
    shaft('trim',[0,0,.474*b],[0,0,.486*b],.091*b,side,14,.081*b)
    shaft('steel',[0,0,.485*b],[0,0,.498*b],.062*b,side,8)
  }
  return finish()
}
