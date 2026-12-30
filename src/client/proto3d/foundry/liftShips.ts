import type {Tooling} from './platforms.ts'
import {makeShell,type Frame,type Point,type Surface} from './hulls.ts'
import type {Outrigger} from '../../../shared/outriggers.ts'
import {rotaryTools} from './rotaryTools.ts'

// Circular machines use beam units, even on an elongated airship.
// End caps and frames are modelled in hull space before baking; the
// tactical parts share the same envelope as their close counterparts.
export function shipTools(t:Tooling,far:boolean,aspect:number){
  const {shell}=t
  const {shaft,pod,jacket}=rotaryTools(t,far)
  const tau=Math.PI*2
  function drum(tag:Surface,x:number,z:number,rows:number[][],s=1,n=far?10:24){
    shell(tag,rows.map(([y,r])=>Array.from({length:n},(_,j):Point=>
      [x+r*Math.sin(j*tau/n)*aspect,y,z+r*Math.cos(j*tau/n)])),s)
  }
  function ring(tag:Surface,x:number,z:number,profile:number[][],s=1,a=0,b=tau,n=far?10:28){
    shell(tag,Array.from({length:n+1},(_,j)=>{
      const angle=a+(b-a)*j/n
      return profile.map(([r,y]):Point=>[x+r*Math.cos(angle)*aspect,y,z+r*Math.sin(angle)])
    }),s)
  }

  // Three separate return feeds for a phased array. Canted faces have
  // broad continuous glazing with a narrow cap above the antenna tiles.
  function array(ribs:Frame[],s:number){
    pod('steel',ribs,s,.54,far?6:14)
    jacket('armor',ribs.slice(1),-.627,.654,s,.005,.54)
    jacket('glass',ribs.slice(1,-1),.831,1.775,s,.005,.54)
    if(far)return
    jacket('trim',ribs.slice(1,-1),.697,.766,s,.009,.54)
    jacket('steel',ribs.slice(1,-1),1.749,1.984,s,.007,.54)
    for(let j=1;j<ribs.length-2;j++){
      const [x,b,h,r,z=0]=ribs[j]
      const [X,B,H,R,Z=0]=ribs[j+1]
      const steps=Math.max(1,Math.ceil((X-x)/.032))
      for(let k=0;k<steps;k++){
        const u=k/steps,p=x*(1-u)+X*u,pri=(r+z)*(1-u)+(R+Z)*u
        const low=b*(1-u)+B*u,high=h*(1-u)+H*u
        shaft('steel',[p,low*.58+high*.42,pri+.004],[p-.004,high-.005,pri-.003],.004,s,6)
      }
    }
  }
  // Shield and cooling lines share an insulated umbilical. Smooth bends
  // follow the chine without a row of disconnected tubes at its corners.
  function conduit(path:Point[],r:number,s:number,tag:Surface='steel'){
    if(far)return
    shell(tag,path.map(([x,y,z],i)=>{
      const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)]
      const angle=Math.atan2(b[2]-a[2],(b[0]-a[0])/aspect)
      return Array.from({length:8},(_,k):Point=>{
        const h=r*Math.sin(k*tau/8)
        return [x-h*aspect*Math.sin(angle),y+r*Math.cos(k*tau/8),z+h*Math.cos(angle)]
      })
    }),s)
  }
  return {drum,ring,array,conduit}
}

// The ammunition trunk enters through the hull instead of terminating
// in a strut. The larger foundation remains fixed while the gun races
// swivel on their individual top plates.
export function shipRace(point:Outrigger,far:boolean,aspect:number){
  const {tools,finish}=makeShell(far)
  const {drum,ring}=shipTools(tools,far,aspect)
  const {shaft,pod,jacket}=rotaryTools(tools,far)
  const {root,seat,scale,down}=point
  const [x,y,z]=seat
  const r=scale*.312
  const at=(k:number)=>y+k*r*(down?1:-1)
  const seatWall=(tag:Surface,rows:number[][])=>{
    const shape=rows.map(([h,k])=>[h,r*k])
    drum(tag,x,z,down?shape.reverse():shape)
  }
  seatWall('steel',[[root[1],1.01],[at(.81),1.25],[at(.27),1.04],[at(.055),.92],[y,.86]])
  seatWall('armor',[[root[1],1.033],[at(1.1),1.42],[at(.49),1.249],[at(.31),1.013]])
  if(!down){
    // A long after magazine and armoured return chute form the low
    // side of the barbette. The breech can still turn over both at
    // maximum depression. The drum and the chute meet below the race.
    const h=root[1]+.009
    const rack:Frame[]=[[x-.129,h-.022,h+.046,r*.518,z],
      [x-.093,h-.021,at(1.208),r*1.042,z],
      [x-.048,h-.024,at(.955),r*1.286,z],
      [x-.003,h-.031,at(.591),r*1.392,z],
      [x+.039,h-.027,at(1.073),r*1.203,z],
      [x+.067,h-.014,at(1.593),r*.76,z]]
    pod('steel',rack,1,.581,far?6:12)
    jacket('armor',rack.slice(1,4),-.835,.835,1,.006,.581)
    for(const hand of [-1,1]){
      const edge=z+hand*r*1.316
      const cheek:Frame[]=[[x-.112,h+.003,h+.057,r*.182,z+hand*r*.83],
        [x-.076,h+.008,at(1.33),r*.279,edge-hand*.011],
        [x-.029,h+.002,at(1.189),r*.183,edge],
        [x+.013,h+.016,at(.954),r*.228,edge],
        [x+.067,h+.005,at(1.774),r*.191,z+hand*r*.61]]
      pod('armor',cheek,1,.51,far?6:10)
      if(far)continue
      const side=hand*Math.PI/2
      jacket('recess',cheek.slice(1,4),side-.381,side+.361,1,.004,.51)
      for(let i=0;i<4;i++){
        const a=x-.059+i*.017,q=edge+hand*r*.213
        shaft('steel',[a,h+.028,q],[a+.008,at(1.633),q],.004,1,6)
      }
      shaft('trim',[x-.103,h+.052,edge-hand*.017],[x-.046,at(1.145),edge],.004)
    }
  }
  if(!far){
    const lip=[[1.02,.218],[1.114,.23],[1.064,.118],[1.034,.097]]
      .map(([q,k])=>[q*r,at(k)])
    ring('trim',x,z,down?lip.reverse():lip)
    for(const sign of [-1,1]){
      shaft('steel',[x-.083,root[1],z+r*.706*sign],[x-.013,at(.397),z+r*.911*sign],r*.158)
      shaft('trim',[x-.042,at(.811),z+r*sign],[x-.017,at(.387),z+r*1.069*sign],r*.081)
    }
  }
  return finish()
}
