import type {AirframeTools} from './aviation.ts'
import type {Frame,Point,Surface} from './hulls.ts'
import {makeShell} from './hulls.ts'
import {hinge} from './actuator.ts'
import {rotaryTools} from './rotaryTools.ts'

export type Rib=[span:number,aft:number,front:number,axis:number,depth:number,incidence?:number]
type Flap=[fromPanel:number,toPanel:number,input:Parameters<typeof hinge>[1],stroke:number]

// Keep the control and its exposed fasteners together until the hull
// is cast. This replaces its fixed geometry, including the rim, rather
// than laying a second moving skin over a stationary surface.
export function flightHinge(t:AirframeTools,input:Parameters<typeof hinge>[1],
    plane:Parameters<typeof hinge>[2],p:number,q:number,angle:number,draw:(part:AirframeTools)=>void){
  if(!t.attach){draw(t);return}
  const part=makeShell(false)
  draw(part.tools)
  t.attach(hinge(part.finish(),input,plane,p,q,angle))
}

export function aircraftSkin(t:AirframeTools,far:boolean){
  const {loft,shell,disc}=t
  const rot=rotaryTools(t,far)
  const {shaft,pod,jacket}=rot

  // Interpolate along a spar before evaluating the section. That lets
  // spoilers, hinges and the slat tracks follow changes in washout.
  function foil(ribs:Rib[],s:number,mode:'main'|'tail'|'canard'='main',
      flash:[number,number]=[.72,.83],flap?:Flap){
    const main=mode==='main',canard=mode==='canard'
    for(let k=1;k<ribs.length;k++){
      const a=ribs[k-1],b=ribs[k]
      const rib=(q:number,i:number)=>(a[i]??0)*(1-q)+(b[i]??0)*q
      const at=(q:number,u:number,f=1,extra=0):Point=>{
        const h=rib(q,4)*(.078+.922*(4*u*(1-u))**.72)
        return [rib(q,1)*(1-u)+rib(q,2)*u,rib(q,3)+rib(q,5)*(u-.54)+h*f+extra,rib(q,0)]
      }
      function skin(tag:Surface,x:number,y:number,steps:number,offset=0,start=0,end=1,part=t){
        const path=Array.from({length:steps+1},(_,j)=>x+(y-x)*j/steps)
        part.shell(tag,[start,end].map(q=>[
          ...path.map(u=>at(q,u,-.65,-offset)),
          ...path.map(u=>at(q,u,1,offset)).reverse()
        ]),s)
      }
      if(far){
        // Keep a real strip of identification paint along the swept
        // leading edge rather than tinting the whole tactical wing.
        if(main&&k>1){
          skin('armor',0,flash[0],2)
          skin('team',flash[0],flash[1],1)
          skin('steel',flash[1],1,1)
        }else skin('armor',0,1,3)
        continue
      }
      const split=main?.219:.264
      function elevon(part:AirframeTools){
        skin('steel',0,split-.014,2,0,0,1,part)
        if(b[0]-a[0]>=.062)skin('recess',.028,split-.02,2,.0018,.025,.05,part)
      }
      if(flap&&k>=flap[0]&&k<=flap[1]){
        const [x,y]=at(.5,split,0)
        flightHinge(t,flap[2],'xy',x,y,flap[3],elevon)
      }else elevon(t)
      skin('recess',split-.014,split,1,-.002)
      if(main&&k>1){
        skin('armor',split,flash[0],3)
        skin('team',flash[0],flash[1],1)
        skin('armor',flash[1],.894,1)
      }else skin('armor',split,.894,4)
      skin('steel',.894,1,2)
      if(b[0]-a[0]<.062)continue
      // Discrete elevons run between hinge fairings. The return on the
      // lower skin carries the actuator rod back to the moving section.
      const mid=.42
      const [x,y,z]=at(mid,split,-.64)
      const w=Math.min(.012,(b[0]-a[0])*.127),l=Math.min(.051,(rib(mid,2)-rib(mid,1))*.252)
      loft('steel',[[x-l,y-.004,y+.009,w*.43,z],[x-.26*l,y-.013,y+.009,w,z],
        [x+l*.41,y-.012,y+.017,w,z],[x+l,y-.003,y+.026,w*.47,z]],s,.28)
      if(canard)continue
      shaft('trim',at(mid,.094,-.6,-.003),[x,y-.012,z],.003,s,8)
      if(!main)continue
      const [u,h,o]=at(.33,.856)
      const [v,j,p]=at(.69,.839)
      shaft('steel',[u,h,o],[v,j,p],.0028,s,6)
      for(const span of [.142,.866]){
        const [x,y,z]=at(span,.871)
        disc('trim',x,y-.002,z,.003,.004,7,s)
      }
      if(rib(.5,2)-rib(.5,1)<.187)continue
      // Exposed fasteners sit on opposite edges of the service cover.
      // The cover is a separate curved skin over the main spar.
      skin('steel',.292,.513,3,.0019,.099,.38)
      skin('armor',.304,.499,3,.0032,.126,.347)
      for(const span of [.15,.314]){
        const [x,y,z]=at(span,.38)
        disc('steel',x,y+.002,z,.003,.003,6,s)
      }
    }
  }

  // A bubble with a continuous pressure seal and electrodarkened panes.
  // Frame coordinates give the full oval. Bury the bottom in the spine.
  function blister(rows:Frame[],bows:number[],s=1){
    pod('glass',rows,s,.92,far?8:20)
    for(const i of bows){
      const [x,y,h,r,z]=rows[i]
      const rim:Frame[]=[[x-.004,y-.003,h+.003,r+.003,z],[x+.003,y-.003,h+.003,r+.003,z]]
      pod('steel',rim,s,.9,far?8:16)
      if(!far)jacket('trim',rim,-.57,.57,s,.0014,.9)
    }
    if(far)return
    for(const hand of [-1,1]){
      const edge:Frame[]=rows.map(([x,y,h,r,z=0])=>{
        const a=y+(h-y)*.58
        return [x,a-.009,a+.003,.006,z+hand*r]
      })
      loft('steel',edge,s,.27)
      jacket('steel',rows,1.55*hand-.074,1.55*hand+.074,s,.004,.92)
    }
  }

  // Canted twin surfaces. The rudder, hinge seal, fixed spar and a
  // dielectric cap meet along the same tapered section at any height.
  function rudder(rows:[y:number,aft:number,front:number,z:number,w:number][],s:number){
    function vane(tag:Surface,path:typeof rows,start:number,end:number,part=t){
      part.shell(tag,path.map(([y,l,h,z,w])=>{
        const p=(u:number,f:number):Point=>[l+u*(h-l),y,z+f*w*(.32+.68*Math.sin(Math.PI*u))]
        const m=start*.4+end*.6
        return [p(start,-1),p(start,1),p(m,1),p(end,1),p(end,-1),p(m,-1)]
      }),s)
    }
    const lower=rows.slice(0,-1)
    if(far)vane('armor',rows,0,1)
    else{
      // Deflect the rudder within the hinge fairings. Keep a low
      // angle on swept fins so the end ribs stay inside their seals.
      const centre=lower[Math.floor(lower.length/2)]
      const [,l,h,z]=centre
      const stroke=Math.min(.21,.008/(.014+Math.abs(l-lower[0][1])))
      flightHinge(t,'travel','xz',l+(h-l)*.236,z*s,-s*stroke,
        part=>vane('steel',lower,0,.236,part))
      vane('recess',lower,.236,.27)
      vane('armor',lower,.27,.908)
      vane('steel',lower,.908,1)
      vane('team',rows.slice(-2),0,1)
      for(const i of [0,1]){
        const [y,a,b,z,w]=rows[i]
        shaft('steel',[a+(b-a)*.21,y,z-w],[a+(b-a)*.31,y,z+w],.006,s,8)
      }
    }
  }

  // An iris behind a heat shield with discrete overlapping petals. Leave
  // a dark interval between the edge of the plume and the inner nozzle.
  function nozzle(x:number,y:number,z:number,r:number,h:number,s:number,flat=false,power?:'load'|'travel'){
    const n=far?10:16
    const point=(angle:number,u:number,k:number):Point=>{
      const t=(v:number)=>flat?Math.sign(v)*Math.abs(v)**.61:v
      return [x+r*u,y+h*k*t(Math.cos(angle)),z+r*k*t(Math.sin(angle))]
    }
    const ring=(tag:Surface,a:number,b:number,q:number,d:number)=>{
      shell(tag,[Array.from({length:n},(_,i)=>point(i*Math.PI*2/n,a,q)),
        Array.from({length:n},(_,i)=>point(i*Math.PI*2/n,b,d))],s)
    }
    ring('steel',.26,1.15,.96,1.04)
    ring('recess',.221,.28,.92,.926)
    ring('heat',.194,.23,.667,.72)
    ring('recess',.163,.198,.49,.483)
    if(far)return
    ring('steel',.13,.17,.21,.296)
    ring('steel',.796,1.04,1.035,1.081)
    ring('armor',1.035,1.51,1.093,1.029)
    // The upper and lower petals hug the throat at cruise and flare
    // under thrust. The side pairs slide behind the cheeks, leaving
    // room for the next engine even on the narrow Stratojet cluster.
    for(const hand of [-1,1]){
      function petals(part:AirframeTools){
        for(let i=0;i<n/2;i++){
          const a=(i-n/4)*Math.PI*2/n+(hand>0?0:Math.PI),b=a+Math.PI*1.924/n
          const strip=(q:number,front:number,k:number):Point[]=>[
            point(a,q,k),point(b,q,k),point(b,front,k-.105),point(a,front,k-.105)]
          part.shell('steel',[strip(i%2?.026:0,.043,.866),strip(.56,.597,1.025),strip(.783,.792,1.057)],s)
        }
      }
      if(power)flightHinge(t,power,'xy',x+.77*r,y+hand*h*.862,-hand*(flat?.106:.165),petals)
      else petals(t)
    }
  }

  // Sealed gear door with two recessed locks, a hinge and ventral skid.
  function wheelWell(rows:Frame[],s:number){
    pod('steel',rows,s,.6,far?6:14)
    if(far)return
    jacket('armor',rows.slice(1),2.514,3.968,s,.004,.6)
    jacket('recess',rows.slice(1,-1),3.118,3.177,s,.006,.6)
    for(const i of [1,rows.length-2]){
      const [x,y,,r,z=0]=rows[i]
      shaft('steel',[x,y-.002,z-r*.44],[x,y-.002,z+r*.44],.005,s)
      shaft('trim',[x,y-.003,z+r*.34],[x,y-.003,z+r*.65],.005,s)
    }
  }

  return {...rot,foil,blister,rudder,nozzle,wheelWell}
}

// Bury a slew motor between the two wing spars. A fore-aft fairing on
// each face continues the deck line right up to the lip of the bearing.
export function fighterSeat(t:AirframeTools,far:boolean,x:number,z:number,
    root:number,seat:number,top:boolean,length:number,width:number){
  const {disc}=t
  const {pod,jacket,shaft}=rotaryTools(t,far)
  const sign=top?1:-1
  const rise=seat-root
  const profile=(at:number,h:number,w:number):Frame=>{
    const lo=root+rise*.06, hi=root+h*rise
    return [x+length*at,Math.min(lo,hi),Math.max(lo,hi),width*w,z]
  }
  const saddle=[profile(-.57,.39,.53),profile(-.363,.731,.859),
    profile(-.118,.931,1),profile(.13,.936,.973),profile(.368,.674,.757),profile(.54,.368,.28)]
  pod('steel',saddle,1,.67,far?6:16)
  if(!far){
    const band=top?0:Math.PI
    for(const s of [-1,1]){
      const mid=band+s*.95
      jacket('armor',saddle,mid-.432,mid+.432,1,.005,.67)
      const centre=z+s*width*.893
      shaft('trim',[x-.38*length,root+.478*rise,centre],[x+.18*length,root+.568*rise,centre],.003)
      shaft('steel',[x-.14*length,root+.63*rise,centre],[x-.14*length,root+.64*rise,z+s*width*1.14],.009)
    }
  }
  const collar=(tag:Surface,a:number,b:number,r:number)=>{
    const y=seat-sign*a,v=seat-sign*b
    disc(tag,x,Math.min(y,v),z,r,Math.abs(y-v),far?10:24)
  }
  collar('steel',-.008,.041,width*.95)
  collar('armor',.009,.025,width*1.061)
  if(!far){
    collar('trim',.003,.01,width*.972)
    collar('recess',-.009,.004,width*.887)
  }
}
