import type {Tooling} from './platforms.ts'
import type {Point} from './hulls.ts'
import {trainSeats} from '../../../shared/mountgeo.ts'

// Rolled edge plates over a recessed load-bearing channel. The die follows
// the rail width and rise, keeping the formed shoulders tangent to the top.
// Stations are in thousandths of the hull envelope, ordered aft to fore.
type Die=[x:number,floor:number,crest:number,center:number,halfWidth:number]
export function fleetFittings(h:Tooling,id:string,far:boolean){
  const {shell,disc,block,loft,grille}=h
  for(const side of [-1,1]){
    function cover(...path:Die[]){
      function row([x,b,t,z,w]:Die,under=0):Point[]{
        const bend=Math.min((t-b)*.68,w*.59)
        const pts:Point[]=[]
        for(const d of [-1,1]){
          const n=far?1:4
          for(let j=0;j<=n;j++){
            const a=(d<0?j:n-j)/n*Math.PI/2
            pts.push([x/1000,(t-bend+Math.sin(a)*bend-under)/1000,
              (z+d*(w-bend+Math.cos(a)*bend-under*.32))/1000])
          }
        }
        pts.unshift([x/1000,b/1000,(z-w+under*.32)/1000])
        pts.push([x/1000,b/1000,(z+w-under*.32)/1000])
        return pts
      }
      if(far){shell('armor',path.map(r=>row(r)),side);return}
      shell('recess',path.map(r=>row(r,5)),side)
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i],gap=Math.min(.08,1.7/(b[0]-a[0]))
        const at=(t:number)=>a.map((v,k)=>v+(b[k]-v)*t) as Die
        shell('armor',[row(at(gap),2),row(at(gap*2)),row(at(1-gap*2)),row(at(1-gap),2)],side)
      }
    }
    // Cold drawn tube with crimp collars, local bulkheads normal to +X.
    function conduit(r:number,...path:Point[]){
      if(far)return
      const section=([x,y,z]:Point,radius:number):Point[]=>Array.from({length:10},(_,i)=>{
        const a=i*Math.PI/5
        return [x/1000,(y+radius*Math.cos(a))/1000,(z+radius*Math.sin(a))/1000]
      })
      shell('steel',path.map(v=>section(v,r)),side)
      for(const [x,y,z] of [path[0],path[path.length-1]]){
        disc('trim',(x-r*.47)/1000,y/1000,z/1000,r*.00133,r*.001,10,side,true)
      }
    }
    function pin(x:number,y:number,z:number,r:number){
      if(far)return
      disc('steel',x,y-.027,z,r,.03,16,side)
      disc('recess',x,y+.003,z,r*.78,.002,12,side)
      disc('trim',x,y+.005,z,r*.41,.004,6,side)
    }
    function port(x:number,y:number,z:number,r:number){
      if(far)return
      disc('steel',x-.006,y,z,r,.036,16,side,true)
      disc('recess',x-.008,y,z,r*.79,.005,14,side,true)
      for(const t of [-1,0,1])block('steel',x-.01,y+t*r*.39,z,.005,.003,r*1.23,side)
    }
    switch(id){
      case 'scout':
        // Tapered crash rails transfer loads from the nose around the
        // windscreen. Harnesses fold back over the exposed suspension.
        cover([170,76,128,116,18],[254,64,145,149,41],[384,63,125,138,43],[492,35,93,92,29],[545,36,66,75,16])
        cover([-494,71,104,96,17],[-371,69,158,145,43],[-268,75,161,178,31],[-198,65,133,177,21])
        conduit(9,[-401,111,144],[-305,163,203],[-236,145,202],[-144,111,224])
        conduit(7,[81,137,185],[201,123,178],[295,116,169])
        pin(.295,.139,.145,.019)
        port(-.457,.11,.114,.024)
        if(!far){
          grille(.351,.132,.137,.045,.038,side)
          block('steel',.491,.064,.095,.038,.029,.061,side,.22)
          block('glass',.511,.067,.095,.006,.019,.05,side)
          block('light',.515,.071,.096,.003,.006,.028,side)
        }
        break
      case 'aegis':
        // Swept outrigger housings, with a break over the transverse
        // pivot. Expose the bellows between the transmission halves.
        cover([-497,159,225,361,43],[-416,118,286,421,67],[-278,143,254,424,69],[-165,137,223,402,46],[-121,126,194,368,27])
        cover([102,108,213,323,41],[218,133,254,383,58],[311,84,218,397,39],[408,56,148,323,21])
        conduit(12,[-297,225,403],[-183,228,446],[-98,208,401],[46,178,393],[157,198,379])
        for(const z of [.403,.447])port(-.443,.216,z,.021)
        if(!far){
          grille(-.381,.283,.427,.07,.067,side)
          for(let i=0;i<4;i++)block('steel',-.1+i*.041,.135,.39,.026,.063,.039,side,.17)
          pin(.223,.253,.383,.032)
        }
        break
      case 'carriage':
        // Floating front wheel guards tie back to two tensioners. The
        // central gap is deliberately open at steering lock.
        cover([209,67,112,327,29],[256,81,145,368,61],[337,79,157,381,69],[407,54,124,365,56],[496,39,73,286,25])
        cover([-487,66,105,335,33],[-387,83,152,385,62],[-264,98,163,401,52],[-95,93,146,378,57],[21,64,112,343,31])
        conduit(8,[190,89,256],[284,143,287],[376,124,302])
        pin(.295,.151,.397,.018)
        if(!far)for(const z of [.365,.395]){
          block('steel',-.21,.151,z,.173,.01,.016,side,.24)
          for(const x of [-.285,-.132])disc('trim',x,.159,z,.005,.004,6,side)
        }
        break
      case 'warden':
        // Open scallop between a V-shaped spring shield and the glacis.
        cover([119,95,184,389,59],[262,78,184,414,65],[347,30,144,387,43],[414,8,82,339,31],[491,-18,29,288,13])
        loft('steel',[[.214,.008,.103,.078,.328],[.391,-.012,.062,.05,.308],[.493,-.024,.017,.015,.286]],side)
        conduit(11,[190,151,315],[278,142,331],[368,103,312],[436,48,307])
        pin(.246,.182,.403,.032)
        if(!far){
          for(const x of [.265,.31])block('steel',x,.123,.312,.023,.021,.081,side,.13)
          block('team',.382,.085,.404,.025,.017,.029,side,.2)
        }
        break
      case 'longarm':
        // Scissor guards turn down over the front sprockets, wrapping
        // each exposed idler journal and diverging at the recovery beam.
        cover([137,57,164,393,49],[276,51,149,422,46],[406,24,127,401,54],[497,6,78,351,43],[547,-21,31,318,23])
        conduit(9,[112,131,389],[232,164,391],[314,137,377],[428,92,354])
        pin(.41,.125,.4,.025)
        if(!far){
          for(let i=0;i<4;i++) block('steel',.251+i*.022,.144-i*.003,.427,.013,.009,.048,side)
          disc('steel',.468,.024,.349,.036,.069,14,side,true)
          disc('trim',.535,.024,.349,.019,.006,8,side,true)
        }
        break
      case 'siegeplat':
        // Twin shock accumulators sit outboard of the open loader bed.
        cover([-392,143,284,429,47],[-294,134,306,449,67],[-161,108,261,462,58],[-69,103,207,441,39])
        cover([82,76,169,426,38],[194,106,223,434,62],[309,81,186,413,52],[475,42,107,382,24])
        for(const z of [.435,.472]){
          conduit(14,[-231,214,z],[-116,222,z],[-23,203,z],[147,182,z],[243,168,z])
          port(-.34,.224,z,.023)
        }
        if(!far){
          grille(-.273,.302,.448,.077,.075,side)
          pin(.231,.21,.428,.026)
          for(const x of [-.08,.044])block('steel',x,.142,.455,.023,.079,.076,side,.21)
        }
        break
    }
  }
}
