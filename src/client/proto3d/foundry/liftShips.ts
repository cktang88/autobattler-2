import {MathUtils} from 'three'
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
export function shipRace(point:Outrigger,far:boolean,aspect:number,id:'carrier'|'dreadnought'){
  const {tools,finish}=makeShell(far)
  const {drum,ring}=shipTools(tools,far,aspect)
  const {shaft,pod,jacket}=rotaryTools(tools,far)
  const {root,seat,scale,down}=point
  const [x,y,z]=seat
  const r=scale*.312
  const at=(k:number)=>y+k*Math.min(r,Math.abs(root[1]-y)*.497)*(down?1:-1)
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
  }else{
    if(id==='carrier'){
      // The forward turret is hung from a box spar under the bridge.
      // Form it only for occupied stations, ensuring that a single
      // weapon gets its own centre keel instead of a spare socket.
      const p=root[0]
      const spine:Frame[]=[[p-.106,-.027,.068,r*.61,z*.42],[p-.048,-.063,.076,r*.88,z*.63],
        [p+.017,-.076,.064,r*1.05,z*.768],[p+.082,y*.618,.042,r*1.136,z*.87],
        [x-.051,at(.668),.052,r*1.23,z],[x-.01,at(.571),.039,r*1.26,z],
        [x+.045,at(.813),.018,r*.943,z],[x+.081,at(1.38),-.013,r*.431,z]]
      pod('steel',spine,1,.617,far?7:14)
      jacket('armor',spine.slice(1,5),-.803,.803,1,.008,.617)
      const hood:Frame[]=[[p+.066,-.016,.047,r*.463,z*.89],
        [x-.06,-.007,.081,r*.856,z],[x+.004,-.003,.087,r*1.047,z],
        [x+.047,-.024,.042,r*.827,z],[x+.093,-.031,.008,r*.521,z],
        [x+.114,-.022,-.008,r*.287,z]]
      pod('steel',hood,1,.663,far?7:14)
      jacket('armor',hood.slice(1),-1.2,1.2,1,.007,.663)
      jacket('team',hood.slice(1,3),-.621,.621,1,.009,.663)
      if(!far){
        // The service louvres follow the raked cover down to its
        // rolled lip. Sink their lower edge into the broad shoulder.
        const lid:Frame[]=[[x-.002,.058,.088,r*.628,z],[x+.009,.049,.093,r*.601,z],
          [x+.052,.013,.048,r*.556,z],[x+.075,.002,.031,r*.414,z]]
        pod('steel',lid,1,.51,10)
        jacket('recess',lid.slice(1,3),-.639,.639,1,.005,.51)
        for(let i=0;i<4;i++){
          const a=x+.012+i*.011,h=.092-i*.011
          tools.loft('armor',[[a,h-.015,h+.009,r*.473,z],[a+.008,h-.022,h-.006,r*.442,z]],1,0)
        }
        shaft('steel',[x+.068,.004,z],[x+.108,-.016,z],.017,1,12,.014)
        shaft('glass',[x+.101,-.012,z],[x+.117,-.017,z],.012,1,10,.008)
        for(const s of [-1,1]){
          const edge=z+s*r*1.056
          shaft('steel',[p,-.024,z*.731+s*r*.88],[x-.057,-.035,edge],.014)
          shaft('trim',[x-.09,-.032,edge],[x+.025,-.043,edge],.009)
          shaft('steel',[x+.016,-.042,edge],[x+.074,-.037,z+s*r*.641],.013)
          drum('steel',x-.035,z+s*r*.81,[[.031,.019],[.069,.018],[.077,.012]],1,10)
          drum('trim',x-.035,z+s*r*.81,[[.077,.009],[.081,.008]],1,8)
        }
      }
    }
    // A pair of triangular feed shoes picks up the load at the keel
    // ribs. The interrupted lower rim keeps the complete bearing free
    // to reverse, including the receiver and its extended recoil slide.
    const l=id==='carrier'?.107:Math.min(.142,.062+r)
    const h=at(.303)
    const hi=id==='carrier'?-.019:Math.max(root[1]+.041,0)
    for(const sign of [-1,1]){
      const side=z+r*sign
      const cheek:Frame[]=[[x-l,hi-.072,hi-.009,.014,z+r*.569*sign],
        [x-l*.71,at(.883),hi+.007,r*.304,z+r*.843*sign],
        [x-l*.232,h,hi,r*.334,side],[x+l*.189,h+.001,hi-.011,r*.366,side],
        [x+l*.557,at(.997),hi-.006,r*.297,z+r*.796*sign],
        [x+l*.791,hi-.061,hi+.021,.009,z+r*.527*sign]]
      pod('steel',cheek,1,.58,far?6:12)
      if(far)continue
      const center=sign*1.781
      jacket('armor',cheek.slice(1,5),center-.903,center+.903,1,.006,.58)
      jacket('recess',cheek.slice(2,4),center-.294,center+.261,1,.009,.58)
      const end=z+sign*r*1.318
      if(id==='carrier'){
        const rail=end+sign*.008
        for(const k of [-1,0,1]){
          const a=x+l*.105*k
          shaft('steel',[a,h+.023,rail],[a+.009,hi-.018,rail+sign*.006],.004,1,6)
        }
      }
      shaft('steel',[x-l*.763,hi-.016,side],[x-l*.173,h+.012,end],.011)
      shaft('trim',[x-l*.693,hi-.026,side],[x-l*.441,at(.833),end],.006)
      shaft('steel',[x+l*.214,h+.018,end],[x+l*.632,hi-.031,side],.009)
      for(const k of [-1,1]){
        const a=x+l*.136*k
        shaft('steel',[a,h+.028,end],[a+.014,hi-.038,end],.006,1,7)
      }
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

// A mechanical stop follows the train angle. The forward half of the
// ventral field of fire stays open. When training aft the tube must
// pass below the pressure hulls. Above deck the bow mount passes over
// the bridge, while each shoulder mount dips deepest fore and aft.
export function navalStop(id:string,weapon:string,down:boolean):(cosYaw:number)=>number{
  if(down){
    if(weapon==='sam'||weapon==='missilebattery')return ()=>.439
    return c=>.198+.163*Math.max(c,0)
  }
  // The rear battery must sight over the forward lift ducts and
  // flight deck. The stern opens into a much deeper depression arc.
  if(id==='carrier')return c=>.162+.066*(1-MathUtils.smoothstep(Math.abs(c),.25,.63))
    +.079*MathUtils.smoothstep(c,.987,.998)+.244*MathUtils.smoothstep(-c,.681,.89)
  if(weapon==='skyfortress')return c=>.215+.342*(1-MathUtils.smoothstep(-c,.459,.976))
  return c=>.294+.215*MathUtils.smoothstep(-c,.07,.58)+.286*MathUtils.smoothstep(c,.775,1)
}

// The cradle turns with its gun while a pair of transverse trunnions
// carries the elevating pack. Keep the fire lane open at the front;
// an extra-wide magazine only appears around the sixteen-cell rack.
export function navalCradle(far:boolean,axis:number,launcher:boolean){
  const {tools,finish}=makeShell(far)
  const {pod,jacket,shaft}=rotaryTools(tools,far)
  const {disc}=tools
  const gap=launcher?.242:.177
  disc('steel',0,-.015,0,.268,.061,far?10:22)
  disc('recess',0,.041,0,.242,.024,far?10:22)
  for(const s of [-1,1]){
    const cradle:Frame[]=[[-.288,.021,.085,.027,gap*.519],
      [-.199,.021,.159,.062,gap*.902],[-.089,.022,.184,.068,gap+.012],
      [.03,.016,axis+.068,.061,gap+.034],[.104,.059,axis+.081,.055,gap+.029],
      [.158,.113,axis+.032,.039,gap+.024],[.181,.151,axis-.016,.021,gap+.021]]
    pod('steel',cradle,s,.59,far?6:12)
    jacket('armor',cradle.slice(1,5),.668,1.836,s,.008,.59)
    const pin=(z:number):Point=>[.082,axis,z]
    shaft('steel',pin(gap-.063),pin(gap+.111),.069,s,far?8:14)
    if(far)continue
    shaft('recess',pin(gap+.108),pin(gap+.123),.054,s,14)
    shaft('trim',pin(gap+.122),pin(gap+.129),.039,s,14)
    shaft('armor',pin(gap+.126),pin(gap+.138),.026,s,8)
    shaft('steel',[-.226,.096,gap+.009],[.011,axis-.046,gap+.097],.018,s,8)
    shaft('trim',[-.167,.112,gap+.029],[-.052,axis-.048,gap+.082],.011,s,8)
    jacket('recess',cradle.slice(1,3),.921,1.329,s,.014,.59)
  }
  return finish()
}
