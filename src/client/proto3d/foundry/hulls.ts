import {titanWorkshop,type Workshop} from './titanWorkshop.ts'
import {fleetFittings} from './fleetFittings.ts'
import {artilleryDeck} from './artillery.ts'
import { expedition } from './expeditions.ts'
import { mech } from './mech.ts'
import { armor, turretBeds } from './armor.ts'
import { buildWalkerHull } from './fieldwalk.ts'
import { airframe, type FlightStation } from './aviation.ts'
import { platform } from './platforms.ts'
import * as THREE from 'three'

export type Surface = import('./weaponFinish.ts').Stock | 'armor' | 'steel' | 'recess' | 'trim' | 'team' | 'glass' | 'light' | 'heat' | 'rubber' | 'brass'
export type Point = [number, number, number]
// Each station is a transverse frame, ordered stern to bow.
export type Frame = [x:number, bottom:number, top:number, radius:number, center?:number]

// Manufacture an independent rigid section (a hull, travelling yoke or
// wrist) with the same plates and vent pivots. Finish once after the last
// cut to assemble one mesh per surface before instancing.
export function makeShell(far:boolean) {
  const group = new THREE.Group()
  const hinges:{first:number,end:number,x:number,y:number}[]=[]
  const buckets = new Map<Surface, number[]>()
  function buffer(tag:Surface) {
    let b = buckets.get(tag)
    if (!b) buckets.set(tag, b = [])
    return b
  }
  // Closed loft. Mirroring the actual vertices keeps all objects in hull space.
  function shell(tag:Surface, rows:Point[][], side=1) {
    const out = buffer(tag)
    function face(a:Point,b:Point,c:Point) {
      if (side < 0) out.push(a[0],a[1],-a[2],c[0],c[1],-c[2],b[0],b[1],-b[2])
      else out.push(...a,...b,...c)
    }
    const first = rows[0], last = rows[rows.length-1], n = first.length
    for (let i=1;i<n-1;i++) {
      face(first[0],first[i+1],first[i])
      face(last[0],last[i],last[i+1])
    }
    for (let k=1;k<rows.length;k++) {
      const a=rows[k-1], b=rows[k]
      for (let i=0;i<n;i++) {
        const j=(i+1)%n
        face(a[i],a[j],b[j])
        face(a[i],b[j],b[i])
      }
    }
  }
  function loft(tag:Surface, frames:Frame[], side=1, bevel=tag==='armor'?.145:.24) {
    // Roll the leading and trailing edges of substantial castings into
    // their end faces. Keep decals, small fittings and distant hulls flat.
    if(!far && bevel && (tag==='armor'||tag==='steel')){
      const rolled:Frame[]=[]
      for(let i=0;i<frames.length;i++){
        const f=frames[i], [x,y,t,r,z=0]=f
        if(i!==0&&i!==frames.length-1){rolled.push(f);continue}
        const next=frames[i===0?1:i-1]
        const run=next[0]-x
        const d=Math.min(.0055,(t-y)*.081,r*.14,Math.abs(run)*.19)
        if(d<.0017){rolled.push(f);continue}
        const k=d/Math.abs(run)
        const cap:Frame=[x,y+d,t-d,r-d,z]
        const shoulder:Frame=[x+run*k,y+(next[1]-y)*k,t+(next[2]-t)*k,r+(next[3]-r)*k,z+((next[4]??0)-z)*k]
        if(i===0) rolled.push(cap,shoulder)
        else rolled.push(shoulder,cap)
      }
      frames=rolled
    }
    shell(tag,frames.map(( [x,y,t,r,z=0] ):Point[]=>{
      const l=z-r, h=z+r
      if (!bevel) return [[x,y,l],[x,t,l],[x,t,h],[x,y,h]]
      // Constant stock thickness on large panels avoids cutting the
      // centre face down to a point when the section narrows.
      const d=Math.min((t-y)*bevel,r*.52,tag==='armor'?.028:Infinity)
      const w=Math.min(r*.62,d*1.35)
      return [[x,y,l+w],[x,y+d,l],[x,t-d,l],[x,t,l+w],[x,t,h-w],[x,t-d,h],[x,y+d,h],[x,y,h-w]]
    }),side)
  }
  function block(tag:Surface,x:number,y:number,z:number,dx:number,dy:number,dz:number,side=1,b=0) {
    loft(tag,[[x-dx/2,y,y+dy,dz/2,z],[x+dx/2,y,y+dy,dz/2,z]],side,b)
  }
  function disc(tag:Surface,x:number,y:number,z:number,r:number,h:number,n=12,side=1,axial=false) {
    shell(tag,[0,h].map(d=>Array.from({length:n},(_,i):Point=>{
      const a = (i+.5)*Math.PI*2/n, s=r*Math.sin(a), c=r*Math.cos(a)
      return axial ? [x+d,y+c,z+s] : [x+s,y+d,z+c]
    })),side)
  }
  function grille(x:number,y:number,z:number,length:number,width:number,side:number) {
    block('recess',x,y-.004,z,length,.007,width,side)
    if (far) return
    const count=Math.ceil(length/.016)
    for (let i=0;i<count;i++) {
      const l=x+length*((i+.5)/count-.5)
      const d=.43*length/count, first=buffer('steel').length/3
      loft('steel',[[l-d,y+.002,y+.005,width*.46,z],[l+d,y+.002,y+.009,width*.46,z]],side,0)
      hinges.push({first,end:buffer('steel').length/3,x:l-d,y:y+.003})
    }
    for (const s of [-1,1]) {
      block('steel',x,y,z+s*width*.49,length,.011,.007,side)
      block('steel',x+s*length*.49,y,z,.006,.011,width,side)
      if(length>.09&&width>.09)for(const t of [-1,1])
        disc('trim',x+t*(length*.5-.006),y+.01,z+s*(width*.5-.004),.0036,.003,6,side)
    }
    if(width>.124)block('steel',x,y+.009,z,length,.005,.008,side)
  }
  function jet(x:number,y:number,z:number,r:number,side:number) {
    const n=far?8:14
    disc('steel',x,y,z,r,.048,n,side,true)
    disc('recess',x-.003,y,z,r*.83,.005,n,side,true)
    disc('heat',x-.005,y,z,r*.57,.003,n,side,true)
    if (!far) {
      disc('recess',x-.006,y,z,r*.34,.003,n,side,true)
      for (let j=0;j<8;j++) {
        const a=j*Math.PI/4
        block('trim',x+.024,y+r*.95*Math.sin(a)-.005,z+r*.95*Math.cos(a),.031,.01,.01,side)
      }
    }
  }
  function finish() {
    for (const [tag, positions] of buckets) {
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
      geometry.computeVertexNormals()
      const mesh = new THREE.Mesh(geometry)
      if(tag==='steel'&&hinges.length)mesh.userData.hinges=hinges
      mesh.name = tag
      group.add(mesh)
    }
    return group
  }
  // A moving control surface keeps its own motion code until cast()
  // packs it back into the same hull mesh as the stationary structure.
  const attach=(part:THREE.Group)=>{group.add(part)}
  // Author the thermal outlet at the same station as the nozzle lip.
  // Baking the hull later removes its groups and converts to body units.
  function exhaust(x:number,y:number,z:number,w:number,h:number){
    (group.userData.turbines??=[]).push([x,y,z,w,h])
  }
  return {tools:{loft,shell,disc,block,grille,jet,attach,exhaust},finish}
}

export function buildHull(kind:string, seed:number, far:boolean, system:string='', variant:string='', services='', weapons=0, drive='', floor?:number, racks:readonly FlightStation[]=[], fit:{offsetBreacher?:boolean,sideFeed?:boolean,workshop?:Workshop}={}): THREE.Group {
  const {tools,finish}=makeShell(far)
  const {loft,disc,block,grille}=tools
  const flight=kind==='aircraft'||kind==='bomber'
  const walker=drive==='legs'||drive==='spider'||kind==='walker'
  const launcher=/rocket|missile|sam|pod|bomb|rack|mlrs|swarm/.test(system)
  const electric=/plasma|ion|beam|rail|laser|gauss|tesla|energy/.test(system)
  const tracked=!flight&&variant in turretBeds
  const articulated=!flight&&!fit.workshop&&(mech(tools,variant,far,{offsetBreacher:fit.offsetBreacher,weapons,system})||expedition(tools,variant,far,system==='tesla'))
  if(fit.workshop)titanWorkshop(tools,far,fit.workshop)
  else if(flight) airframe(variant,far,racks,tools)
  else if(tracked) armor(tools,variant,far,floor,weapons,fit.sideFeed)
  else if(!articulated&&walker) buildWalkerHull(variant,drive==='spider',system,far,tools)
  else if(!articulated) platform(variant,drive,far,tools)
  if(variant==='longarm'||variant==='siegeplat')artilleryDeck(tools,variant,far)
  if(!flight)fleetFittings(tools,variant,far)
  if(!system&&variant==='aegis'){
    // Unarmed repair tender. Keep the circular hatch flush with the
    // collar in front of the scanner, clear of its turning arc.
    disc('steel',.033,.365,0,.137,.016,24)
    block('armor',.033,.378,0,.176,.019,.17,1,.2)
    for(const s of [-1,1])block('steel',.033,.395,.077,.131,.008,.017,s)
  }else if(!flight&&!system) {
    // Unarmed support variants replace the entire bearing with a mission bay.
    const relay=/sensor|uplink|jammer|target|stealth|link/.test(services)
    const field=/shield|dome|aegis|deflector/i.test(services)
    loft('steel',[[-.24,.132,.214,.153],[-.136,.117,.318,.186],[.078,.116,.323,.183],[.221,.106,.191,.123]])
    for(const s of [-1,1]){
      loft('armor',[[-.212,.172,.237,.077,.132],[-.122,.152,.344,.076,.127],[.068,.156,.347,.078,.121],[.189,.142,.209,.047,.103]],s)
      loft('team',[[-.12,.314,.346,.026,.129],[.068,.319,.349,.026,.125],[.174,.202,.231,.018,.119]],s)
      if(!far)grille(-.115,.331,.043,.086,.047,s)
    }
    if(field||relay){
      disc('recess',0,.309,0,.106,.059,24)
      disc('steel',0,.365,0,.085,.036,24)
      if(relay){
        loft('armor',[[-.046,.39,.461,.18],[.031,.396,.448,.176],[.052,.4,.415,.162]])
        block('glass',.036,.402,0,.018,.034,.278)
      }else{
        disc('light',0,.397,0,.073,.017,24)
        disc('armor',0,.414,0,.081,.017,24)
      }
    }else{
      block('armor',.012,.307,0,.226,.059,.109,1,.31)
      for(const s of [-1,1])block('steel',s*.066,.353,0,.016,.024,.112)
    }
  } else if(!flight&&!walker&&!tracked&&!articulated) {
    // The bearing sits inside either a recoil box, insulated power saddle or launcher yoke.
    const support=launcher?.183:electric?.224:.202
    loft('armor',[[-support,.123,.204,.154],[-.14,.118,.268,.184],[.124,.112,.268,.183],[support,.111,walker?.2:.186,.136]],1,.37)
    disc('steel',0,.261,0,.157,.019,far?12:32)
    for(const s of [-1,1]) {
      if(launcher){
        loft('steel',[[-.136,.133,.199,.054,.177],[-.044,.146,.273,.043,.153],[.087,.123,.268,.045,.158],[.165,.127,.161,.039,.199]],s)
        if(!far) block('team',.017,.267,.161,.061,.008,.048,s)
      } else if(electric) {
        loft('steel',[[-.3,.126,.208,.039,.143],[-.167,.127,.257,.051,.155],[.062,.154,.257,.03,.176]],s)
        if(!far) {
          grille(-.085,.257,.17,.121,.047,s)
          block('light',.018,.256,.17,.044,.004,.012,s)
        }
      } else if(!far) {
        loft('steel',[[-.21,.162,.207,.027,.151],[-.1,.191,.254,.027,.156],[.057,.16,.25,.031,.157],[.192,.14,.204,.026,.165]],s)
        for(const x of [-.084,.067]) disc('trim',x,.247,.16,.009,.011,6,s)
      }
    }
  }
  return finish()
}
