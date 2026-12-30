import * as T from 'three'
import type {Tooling} from './platforms.ts'
import {makeShell} from './hulls.ts'
import {shipTools} from './liftShips.ts'
import {crawler} from './crawlers.ts'

// The backs of the nozzles sit above the line of fire. Each pair has
// its own thrust bearing and the after pair carries the machinery deck.
const throats=[
  {x:-.292,z:.376,y:-.102,r:.109},
  {x:.218,z:.299,y:-.099,r:.081}
]

export function thrustRing(t:Tooling,far:boolean,side:number){
  const {ring,drum}=shipTools(t,far,.6)
  for(const {x,y,z,r} of throats){
    ring('steel',x,z,[[r*.69,y+.041],[r*.68,y-.004],[r*.82,y-.021],[r*1.04,y-.003],
      [r*1.13,y+.064],[r*1.05,y+.117],[r*.84,y+.092]],side)
    drum('recess',x,z,[[y+.019,r*.71],[y+.056,r*.78]],side)
    drum('heat',x,z,[[y+.012,r*.51],[y+.024,r*.54]],side,far?8:24)
    if(far)continue
    // The exit lip shelters the hot core. Only the lower face vents.
    ring('trim',x,z,[[r*.66,y+.007],[r*.73,y-.014],[r*.79,y-.017],[r*.77,y]],side,0,Math.PI*2,29)
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4
      ring('armor',x,z,[[r*.92,y],[r*1.042,y-.004],[r*1.19,y+.079],[r*1.14,y+.097],
        [r*1.04,y+.087]],side,a+.041,a+1.196,6)
    }
  }
}

type Bake=(key:string,source:T.Group,parent:T.Group,x:number,y:number,z:number)=>void

// A common carrier tilts each slatted cascade around a transverse axle.
// The two sides make small differential corrections at idle. Bake the
// entire assembly once per nozzle so there is no per-blade update.
export function manoeuvreVanes(body:T.Group,L:number,H:number,W:number,bake:Bake){
  const nozzle:T.Group[]=[]
  for(const {x,y,z,r} of throats)for(const s of [-1,1]){
    const pivot=new T.Group()
    pivot.name='vector'
    pivot.position.set(x*L,y*H,s*z*W)
    body.add(pivot)
    const {tools,finish}=makeShell(false)
    const {turn}=crawler(tools,false,1,1,1)
    turn('steel',[0,0,-874],[0,0,874],83,83,16)
    for(let j=-2;j<=2;j++){
      const a=j*.229,w=Math.sqrt(.642*.642-a*a)
      tools.loft('steel',[[a-.101,-.071,.019,w*.82],[a-.022,-.063,.047,w],
        [a+.063,-.042,.06,w*.96],[a+.105,.023,.071,w*.88]],1,.14)
      turn('trim',[(a-.089)*1000,-62,-w*799],[(a-.089)*1000,-62,w*799],14,14,8)
    }
    for(const hand of [-1,1]){
      turn('steel',[0,0,690*hand],[0,0,927*hand],131,122,20)
      turn('brass',[0,0,868*hand],[0,0,901*hand],135,131,16)
    }
    bake('exhaust'+nozzle.length,finish(),pivot,W*r,W*r,W*r)
    nozzle.push(pivot)
  }
  return(time:number)=>{
    const fore=Math.sin(1.76*time)*.114,roll=Math.sin(2.81*time)*.062
    for(let i=0;i<nozzle.length;i++)
      nozzle[i].rotation.z=-.114+(i<2?fore:-fore)+(i%2?roll:-roll)
  }
}
