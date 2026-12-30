import {type Group,Object3D} from 'three'
import {makeShell,type Point} from './hulls.ts'
import {projectorWorks,type Projector} from './projectorWorks.ts'
import {rifle,type Barrel} from './rifleWorks.ts'

type Artillery='howitzer'|'barrage'
type Tube={end:number,y:number,z:number,r:number}
const sides=[-1,1]
const pi=Math.PI

// Retain the exact launch planes and tube order of each installation.
// The Siege Platform uses the existing triangular cradle with a
// slightly longer upper tube. The train groups all three on one plane.
function tubes(type:Artillery,siege:boolean):Tube[]{
  if(type==='howitzer')return [{end:siege?3384:1000,y:0,z:0,r:siege?52:43.964}]
  if(siege)return [
    {end:2367,y:-62,z:-164,r:31},{end:2487,y:102,z:0,r:31},{end:2367,y:-62,z:164,r:31},
  ]
  const d=91*Math.sqrt(.75)
  return [{end:1000,y:91,z:0,r:25.772},
    {end:1000,y:-45.5,z:-d,r:25.772},{end:1000,y:-45.5,z:d,r:25.772}]
}

// Roll the upper and lower webs between the baffles. The throat is
// entirely open. Radius and angle vary independently around each port,
// so its sides have both a fillet and a machined inner return.
function bridges(slide:Group,far:boolean,{y,z}:Tube,x0:number,x1:number,r:number){
  const web=makeShell(far)
  const n=far?2:10
  // Loft each half separately. A single cap fan across a concave
  // horseshoe cuts straight through the shot path in both LODs.
  for(const side of [0,pi])for(const half of [-1,1]){
    const rows=(far?[0,1]:[0,.052,.12,.27,.5,.73,.88,.948,1]).map(u=>{
      const t=Math.abs(u-.5)*2,corner=1-Math.sqrt(1-t*t)
      const x=x0+(x1-x0)*u,a=far?1.043:.911+.397*corner+.148*(u-.5)
      const at=(angle:number,k:number):Point=>[x*.001,
        (y+Math.cos(side+angle)*r*k)*.001,(z+Math.sin(side+angle)*r*k)*.001]
      const ring:Point[]=[]
      for(let i=0;i<=n/2;i++)ring.push(at(half*2*i/n*(a-.08),1))
      if(!far)ring.push(at(half*a,.945),at(half*a,.755))
      for(let i=n/2;i>=0;i--)ring.push(at(half*2*i/n*(a-.038),.699))
      return half>0?ring:ring.reverse()
    })
    web.tools.shell('steel',rows)
  }
  slide.add(...web.finish().children.slice())
}

function brake(rig:Projector,m:Barrel,tube:Tube,rapid:boolean){
  const {far,section,slide}=rig
  const {end,y,z,r}=tube
  const short=end===1000,n=far?22:rapid?26:42,R=r*(rapid?2.36:2.54)
  const length=end*(rapid?.151:.168)
  const base=end-length
  const ports=rapid?2:3
  const step=length/(ports+.39),wall=.36*step
  const steel=(p:[number,number][])=>m.turn('steel',y,z,p,n)
  steel(far?[[base-.049*end,r*1.49],[base,R*.948],[base+.008*end,r]]:
    [[base-.049*end,r*1.49],[base-.022*end,R*.735],[base-.011*end,R*.753],
     [base,R*.948],[base+.008*end,R*.956],[base+.008*end,r],[base-.049*end,r]])
  for(let j=0;j<=ports;j++){
    const lip=j===ports?end:base+j*step+wall
    const x=lip-wall
    steel(far?[[x,r],[x,R],[lip,R*.96],[lip,r],[x,r]]:
      [[x+.12*wall,r],[x,.683*R],[x-.025*wall,.914*R],[x+.133*wall,R],
       [lip-.23*wall,R],[lip-.055*wall,.952*R],[lip,.886*R],
       [lip,1.129*r],[lip-.161*wall,r],[x+.12*wall,r]])
    if(j<ports){
      const next=j===ports-1?end-wall:base+(j+1)*step
      bridges(slide,far,tube,lip-wall*.14,next+wall*.12,R*.996)
    }
    if(!far&&j===ports){
      const liner=section(slide,[2,0,0,0])
      liner.turn('brass',y,z,[[lip-wall*.61,r*1.015],[lip-wall*.38,r*.995],[lip-wall*.11,1.041*r]],n)
      m.turn('trim',y,z,[[lip-.04*wall,r*1.06],[lip-.023*wall,r*1.152],[lip,r*1.106],[lip,r*1.26]],n)
      m.band('steel',y,z,x+.21*wall,x+.39*wall,R*1.034,1,n)
    }
  }
  m.turn('recess',y,z,[[base+.008*end,r],[base-.051*end,r],[base-.051*end,0]],n)
  if(far)return
  // The sling on the crown bridges all the vents. Its shear keys are
  // recessed and the sockets stay on the thick part of each web.
  for(const sign of sides){
    const v=y+sign*R
    m.stock('steel',[[base+.05*wall,v-.119*R,v+.112*R,R*.257,z],
      [base+.47*step,v-.13*R,v+.135*R,R*.304,z],
      [end-.62*step,v-.121*R,v+.117*R,R*.27,z],
      [end-.33*wall,v-.097*R,v+.101*R,R*.19,z]],.18)
    for(const x of [base+wall*.48,end-wall*.62]){
      m.rod('recess',[x,v,z],[x,v+sign*.13*R,z],R*.107,R*.096,9)
      m.rod('trim',[x,v+sign*.093*R,z],[x,v+sign*.143*R,z],R*.071,R*.064,7)
    }
    m.rod('steel',[base-.022*end,y,z+sign*r*1.52],[base-.022*end,y,z+sign*r*2.11],r*.287,r*.249,11)
  }
  const w=short?5:13
  m.band('recess',y,z,base-.021*end-w,base-.021*end+w,R*.784,1,n)
  m.band('trim',y,z,base-.032*end-w*.7,base-.032*end+w*.7,R*.721,1,n)
}

// A tapered liner passes through two split thermal sleeves, then an
// eccentric smoke evacuator. The narrow spar above the tube terminates
// in a recessed lens where the fire computer measures barrel droop.
function longTube(rig:Projector,m:Barrel,t:Tube){
  const {far}=rig
  const k=t.end/1000,f=t.r/52,n=40
  const profile=(p:[number,number][]):[number,number][]=>p.map(([x,r])=>[x*k,r*f])
  m.turn('steel',0,0,profile(far?[[57,133],[324,113],[482,96],[731,83],[800,84]]:
    [[57,131],[178,142],[226,136],[268,126],[298,114],[355,109],[407,102],
      [462,103],[479,95],[611,94],[649,87],[731,83],[762,82],[788,85],[795,83]]),n)
  if(far){
    m.turn('armor',0,0,profile([[284,108],[315,136],[464,122],[482,92]]),26)
    m.turn('steel',19*f,0,profile([[512,83],[549,137],[597,131],[632,78]]),27)
    m.band('team',0,0,318*k,345*k,137*f,3,24)
    return
  }
  // Leave the polished contact strip clear at the split of each cover.
  for(const sign of sides){
    m.casing('armor',0,0,sign*pi/2,2.824,profile([
      [287,103],[463,91],[489,95],[476,119],[361,128],[317,136],[304,133]]),sign*k*18,19)
    m.casing('steel',0,0,sign*pi/2,2.682,profile([
      [632,82],[724,79],[739,87],[718,97],[658,102],[639,99]]),sign*k*9,18)
  }
  m.turn('steel',19*f,0,profile([[512,83],[529,116],[545,127],[594,126],[611,119],[632,78]]),34)
  m.turn('armor',19*f,0,profile([[533,114],[547,134],[597,130],[608,115]]),32)
  m.band('steel',0,0,219*k,249*k,147*f,5,36)
  m.band('team',0,0,318*k,345*k,137*f,3,34)
  m.band('steel',0,0,465*k,479*k,123*f,3,34)
  for(const [x,r] of [[244,147],[275,125],[349,135],[414,129],[484,110],
    [659,107],[714,101],[754,89]]){
    m.band('steel',0,0,k*(x-5),k*(x+5),r*f,2,n)
    m.band('recess',0,0,k*(x-6),k*(x-4),(r+1)*f,1,30)
  }
  m.band('trim',0,0,k*276,k*291,122*f,3,n)
  m.band('steel',19*f,0,k*542,k*553,138*f,4,n)
  m.band('steel',19*f,0,k*583,k*596,136*f,4,n)
  m.turn('recess',19*f,0,profile([[558,132],[575,133],[576,132]]),32)
  for(const sign of sides){
    const s=m.sides(sign)
    s.rod('steel',[299*k,42*f,108*f],[481*k,37*f,103*f],11*f,9*f,12)
    s.rod('trim',[357*k,43*f,114*f],[411*k,41*f,110*f],8*f,7*f,10)
    s.rod('steel',[536*k,59*f,116*f],[609*k,57*f,111*f],12*f,11*f)
    s.rod('steel',[652*k,33*f,89*f],[719*k,22*f,88*f],9*f,7*f)
    for(const [x,r] of [[326,138],[403,125],[462,122],[681,97]]){
      s.rod('steel',[k*x,28*f,.85*r*f],[k*x,28*f,1.058*r*f],14*f,13*f,12)
      s.rod('trim',[k*x,28*f,r*f],[k*x,28*f,1.091*r*f],8*f,8*f,7)
    }
  }
  m.stock('steel',[[703*k,69*f,103*f,22*f],[739*k,76*f,146*f,39*f],[769*k,79*f,135*f,35*f]],.17)
  m.turn('steel',126*f,0,profile([[722,16],[722,26],[745,29],[761,19]]),21)
  m.turn('glass',126*f,0,profile([[721,2],[722,19],[741,17]]),20)
  m.stock('armor',[[724*k,146*f,157*f,31*f],[754*k,124*f,156*f,38*f],[766*k,116*f,138*f,31*f]])
  m.conduit('steel',6*f,[[589*k,141*f,27*f],[617*k,119*f,61*f],
    [646*k,83*f,52*f],[716*k,83*f,51*f],[749*k,104*f,29*f]])
}

// Three modular quick-change barrels: each one has a forward gas port,
// a hood over the locking wedge and its own alignment keys. Narrow air
// gaps separate the three jackets all the way to the manifold.
function rapidTube(rig:Projector,m:Barrel,t:Tube){
  const {far}=rig,{end,y,z,r}=t
  const k=end/1000,f=r/31
  const profile=(p:[number,number][]):[number,number][]=>p.map(([x,r])=>[x*k,r*f])
  m.turn('steel',y,z,profile(far?[[106,79],[342,78],[554,62],[806,52],[829,52]]:
    [[106,79],[237,83],[283,81],[312,72],[379,70],[428,64],[667,59],[691,54],[804,48],[836,51]]),30)
  if(far){
    m.turn('armor',y,z,profile([[256,67],[309,89],[592,76],[639,56]]),23)
    return
  }
  m.turn('steel',y,z,profile([[254,76],[277,89],[331,87],[351,69]]),28)
  for(const a of [0,pi])m.casing('armor',y,z,a,2.654,profile([
    [346,68],[583,57],[628,63],[608,74],[496,81],[397,86],[371,83]]),a?12*k:-12*k,13)
  m.band('steel',y,z,436*k,466*k,87*f,3,27)
  m.band('steel',y,z,615*k,636*k,73*f,3,26)
  m.band('trim',y,z,333*k,352*k,75*f,2,26)
  m.band('recess',y,z,582*k,598*k,77*f,3,26)
  m.band('steel',y,z,689*k,703*k,61*f,2,26)
  m.band('steel',y,z,732*k,746*k,62*f,2,26)
  m.turn('steel',y,z,profile([[707,52],[714,66],[726,67],[735,51]]),27)
  const sign=t.y>0?1:-1
  const c=y+sign*75*f
  m.stock('steel',[[357*k,c-10*f,c+10*f,18*f,z],[422*k,c-16*f,c+16*f,24*f,z],
    [595*k,c-11*f,c+11*f,17*f,z]],.12)
  m.rod('steel',[402*k,c,z],[535*k,c,z],17*f,14*f)
  for(const side of sides){
    m.rod('steel',[367*k,y,z+side*69*f],[612*k,y,z+side*62*f],8*f,7*f,10)
    m.rod('trim',[457*k,y,z+side*73*f],[598*k,y,z+side*65*f],6*f,5*f,9)
    for(const x of [372,473]){
      m.rod('steel',[x*k,y,z+side*66*f],[x*k,y,z+side*84*f],15*f,11*f,11)
      m.rod('trim',[x*k,y,z+side*78*f],[x*k,y,z+side*87*f],7*f,7*f,7)
    }
  }
}

// Three locking saddles tied to one crosshead. The open space between
// the forward barrels is intentional. The programmer and return hose
// stay behind the muzzle blast and travel with the entire cluster.
function crosshead(rig:Projector,m:Barrel,full:boolean){
  const k=full?2.41:1
  const y=full?102:91,w=full?164:91*Math.sqrt(.75)
  const h=full?-62:-45.5
  const top=y+(full?83:67),z=full?106:72
  for(const sign of sides){
    const s=m.sides(sign)
    s.rod('steel',[389*k,y+12,28],[387*k,h+8,w],full?43:27,full?36:24,rig.far?6:15)
    if(rig.far)continue
    s.rod('steel',[403*k,y+35,z*.46],[407*k,h+37,w*1.27],full?21:13,full?17:12,12)
    s.rod('steel',[382*k,y+41,z*.56],[437*k,y+37,z*.56],full?27:21,full?27:19,14)
    s.stock('steel',[[298*k,y+19,y+49,20,z*.49],[351*k,y+24,top-9,24,z*.52],
      [432*k,y+21,top-21,23,z*.49],[458*k,y+27,top-43,13,z*.37]],.13)
    s.rod('trim',[338*k,y+54,z*.48],[416*k,y+46,z*.48],6,5,8)
    const p=full?324:297
    m.conduit('steel',full?11:7,[[p*k,h+43,w*sign],[401*k,h+74,w*sign],
      [427*k,y+7,sign*z*.94],[443*k,y+45,sign*z*.39]])
  }
  if(rig.far)return
  m.stock('steel',[[354*k,top-23,top+9,23],[428*k,top-19,top+24,32],
    [493*k,top-22,top+16,29],[553*k,top-23,top-4,17]],.12)
  m.stock('armor',[[412*k,top+3,top+17,19],[448*k,top+5,top+28,23],
    [501*k,top+2,top+19,21]],.12)
  for(const x of [398,517]){
    m.rod('steel',[x*k,top+8,-27],[x*k,top+8,27],7)
    m.rod('trim',[x*k,top+8,27],[x*k,top+8,33],5,5,8)
  }
}

// Exposed oil buffers remain on the fixed trunnion frame. A chromed
// piston and a slotted crosshead join the recoiling barrel at the front.
// Dimensions of the full-size bed are in model space. Its older lower
// guides and falling block still take the recoil and loading loads.
function buffers(rig:Projector,rapid:boolean,siege:boolean){
  const {far,gun,section}=rig
  const cradle=section(gun),sled=section(rig.slide)
  const y=siege?(rapid?-143:-81):rapid?96:24
  const z=siege?(rapid?295:213):rapid?104:119
  const k=siege?2.18:1
  const u=314*k,r=30*k
  for(const side of sides){
    const s=cradle.sides(side),p=sled.sides(side)
    if(!siege){
      p.rod('trim',[187,y,z],[368,y,z],17,17,far?7:18)
      p.stock('steel',[[334,y-33,y+27,23,z],[356,y-54,y+38,36,z-12],
        [393,y-38,y+29,39,z-25],[417,y-27,y+6,21,z-42]],.2)
      p.rod('steel',[339,y,z],[362,y,z],28,27)
      // Short trunnion above the transfer shoe, recessed from the
      // sight lines between the two convoy stations.
      if(!far){
        p.rod('steel',[365,y,z+19],[365,y,z+43],19,18,14)
        p.rod('trim',[365,y,z+39],[365,y,z+46],10,9,8)
        p.rod('recess',[365,y,z+45],[365,y,z+47],5,5,6)
      }
    }
    if(far)continue
    // The split gland captures the bright rod at maximum draw.
    cradle.turn('steel',y,side*z,[[u-37*k,r],[u-27*k,r*1.18],[u,r*1.18],
      [u+11*k,r],[u+18*k,.83*r],[u+16*k,.63*r],[u-27*k,.65*r]],25)
    cradle.band('trim',y,side*z,u+3*k,u+9*k,1.04*r,1.6*k,22)
    cradle.band('recess',y,side*z,u-13*k,u-9*k,r*1.2,1*k,22)
    cradle.turn('brass',y,side*z,[[u+12*k,.87*r],[u+20*k,.83*r],[u+20*k,.62*r]],20)
    s.rod('steel',[u-19*k,y,z+r*.82],[u-19*k,y,z+1.34*r],10*k,11*k,13)
    s.rod('trim',[u-19*k,y,z+1.33*r],[u-19*k,y,z+1.46*r],7*k,7*k,7)
    const guide=siege?u+178:u+41
    sled.band('steel',y,side*z,guide-14*k,guide+5*k,r*.876,3,24)
    sled.band('brass',y,side*z,guide+3*k,guide+9*k,r*.798,1,21)
    // Route the pressure line around the fixed face of the gland.
    const sideY=siege?88:37,sideZ=z+1.28*r
    cradle.conduit('steel',4.5*k,[[u-19*k,y,side*sideZ],[u-34*k,y+.83*r,side*sideZ],
      [u-91*k,sideY,side*sideZ],[148*k,sideY+5*k,side*(sideZ-4*k)],
      [127*k,sideY+2*k,side*(z+.86*r)]])
    for(const x of [156,217]){
      s.rod('steel',[x*k,sideY-12*k,z+.66*r],[x*k,sideY+3*k,sideZ],7*k,9*k)
      s.rod('trim',[x*k,sideY+3*k,sideZ],[x*k,sideY+3*k,sideZ+5*k],6*k,5*k,7)
    }
  }
  cradle.seal()
  sled.seal()
}

// A narrow service cover hinges away from the radiator under pressure.
// The timing slide on the opposite guide indexes only during a reload,
// after the shoes have first taken up the backward stroke.
function transfer(rig:Projector,rapid:boolean,siege:boolean){
  const {far,gun,section}=rig
  if(far)return
  const fixed=section(gun)
  const top=siege?(rapid?285:223):rapid?203:174
  const k=siege?1.45:1,w=siege?(rapid?205:132):rapid?106:81
  const sideZ=siege?(rapid?324:235):rapid?175:119
  const lid=section(gun,[3,.104*k,(top+1)*.001,-.52])
  const transfer=section(gun,[4,.077*k,.004,0])
  for(const sign of sides){
    const a=fixed.sides(sign),cap=lid.sides(sign),dog=transfer.sides(sign)
    const p=top-44*k
    a.stock('steel',[[-149*k,p-31*k,top-18*k,27*k,w],[-48*k,p-33*k,top+4*k,28*k,w],
      [112*k,p-37*k,top+1*k,23*k,w],[159*k,p-44*k,p+4*k,15*k,w]],.14)
    a.rod('steel',[104*k,top,w-34*k],[104*k,top,w+26*k],11*k,13*k)
    a.rod('trim',[104*k,top,w+21*k],[104*k,top,w+31*k],8*k,6*k,7)
    for(let i=0;i<6;i++){
      const x=(-48+23*i)*k
      a.stock('steel',[[x,top-13*k,top+1*k,21*k,w],[x+10*k,top-7*k,top+4*k,21*k,w]])
    }
    cap.stock('steel',[[-76*k,top,top+11*k,17*k,w],[-18*k,top,top+24*k,31*k,w],
      [91*k,top,top+17*k,28*k,w],[112*k,top-8*k,top+11*k,17*k,w]],.13)
    cap.stock('armor',[[-36*k,top+14*k,top+23*k,22*k,w],
      [21*k,top+15*k,top+32*k,26*k,w],[73*k,top+14*k,top+24*k,22*k,w]])
    cap.rod('steel',[-41*k,top+17*k,w+19*k],[49*k,top+26*k,w+22*k],5*k)
    const level=siege?75:40
    a.rod('steel',[-258*k,level,sideZ],[-37*k,level,sideZ],12*k,13*k)
    a.rod('trim',[-183*k,level+24*k,sideZ],[-41*k,level+24*k,sideZ],7*k,7*k)
    a.stock('steel',[[-216*k,-41*k,level,26*k,sideZ-24*k],[-171*k,-51*k,level+35*k,24*k,sideZ-18*k],
      [-64*k,-37*k,level+51*k,23*k,sideZ-8*k]],.18)
    dog.stock('steel',[[-242*k,level-27*k,level+18*k,19*k,sideZ],
      [-217*k,level-34*k,level+41*k,22*k,sideZ],[-161*k,level-21*k,level+34*k,18*k,sideZ]])
    dog.rod('steel',[-216*k,level,sideZ+9*k],[-216*k,level,sideZ+29*k],18*k,16*k)
    dog.rod('trim',[-216*k,level,sideZ+28*k],[-216*k,level,sideZ+33*k],9*k,9*k,8)
    fixed.conduit('steel',5*k,[[-272*k,level-16*k,sign*(sideZ-48*k)],
      [-263*k,level-5*k,sign*(sideZ-9*k)],[-248*k,level+2*k,sign*sideZ],
      [-211*k,level,sign*sideZ]])
  }
  fixed.seal()
  lid.seal()
  transfer.seal()
}

function tools(rig:Projector,type:Artillery,siege:boolean){
  const {slide,gun,section}=rig
  const rapid=type==='barrage',bundle=tubes(type,siege)
  const metal=section(slide)
  for(const t of bundle){
    if(rapid)rapidTube(rig,metal,t)
    else longTube(rig,metal,t)
    brake(rig,metal,t,rapid)
    const marker=new Object3D()
    marker.name='muzzle'
    marker.position.set(t.end*.001,t.y*.001,t.z*.001)
    slide.add(marker)
  }
  if(rapid)crosshead(rig,metal,siege)
  metal.seal()
  buffers(rig,rapid,siege)
  transfer(rig,rapid,siege)
  gun.userData.boreDiameter=.002*bundle[0].r
  return gun
}

export function fieldArtillery(type:Artillery,far:boolean){
  return tools(rifle(type,far),type,false)
}

export function siegeArtillery(type:Artillery,far:boolean,gun:Group,slide:Group){
  return tools({...projectorWorks(far),gun,slide},type,true)
}
