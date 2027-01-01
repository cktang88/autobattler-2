import type {ModuleDef} from '../../../shared/types.ts'
import * as T from 'three'
import type {Frame} from './hulls.ts'
import type {Tooling} from './platforms.ts'

import {deltaWing} from './deltaWing.ts'
import {stratoJet} from './stratoJet.ts'
import {penetrator} from './penetrator.ts'
import {skyCrane} from './skyCrane.ts'
import {skyFort} from './skyFort.ts'
import {fighterSeat} from './aircraftSkin.ts'
import {strikeJet} from './strikeJet.ts'
import {interceptor} from './interceptor.ts'
import {wingCradle,chinFork} from './rotaryTools.ts'
import {ventralBearing,viperPod} from './flightYokes.ts'
import {dorsalFork,dorsalSaddle} from './flightRails.ts'
import {coaxial} from './coaxial.ts'
import {tiltrotor} from './tiltrotor.ts'
import {bomberDucts,ductedScout,rotorDrive} from './rotorHeads.ts'
import {scoutDrone,scoutSeat} from './scoutDrone.ts'

export type AirframeTools=Tooling

// Lift units are in beam coordinates. Keep the hubs and shrouds circular
// even on aircraft whose longitudinal scale differs from their span.
export function aviationGear(id:string,far:boolean,beam:number){
  if(id==='drone')return ductedScout(far,beam)
  if(id==='gunship'||id==='heavyheli')return rotorDrive(far,beam,id==='gunship')
  if(id==='bomberhull')return bomberDucts(far,beam)
  const root=new T.Group()
  // Fixed ventral arrestor rail below the central bay.
  for(const [x,y,w,h,d,tag] of [[-.031,.058,.127,.036,.031,'steel'],[-.073,.039,.057,.008,.018,'recess']] as const){
    const block=new T.Mesh(new T.BoxGeometry(w/beam,h,d))
    block.name=tag
    block.position.set(x/beam,y,0)
    root.add(block)
  }
  return root
}

// Length and half beam of each airframe's conformal train motor.
const slewFairings:Record<string,readonly [number,number]>={
  deltawing:[.19,.058], stratobomber:[.184,.051], strategic:[.207,.054],
  superfortress:[.217,.054], bomberhull:[.193,.06], interceptor:[.211,.063],
  strikejet:[.234,.052],
}

export function airframe(id:string,far:boolean,racks:readonly FlightStation[],tools:AirframeTools){
  const {loft,disc,block}=tools
  switch(id){
    case 'drone':
      scoutDrone(tools,far)
      break
    case 'gunship':
      coaxial(tools,far,racks.some(r=>!r.top&&!r.z))
      break
    case 'deltawing':
      deltaWing(tools,far)
      break
    case 'interceptor':
      interceptor(tools,far,racks)
      break
    case 'strikejet':
      strikeJet(tools,far,racks)
      break
    case 'bomberhull':
      skyCrane(tools,far)
      break
    case 'stratobomber':
      stratoJet(tools,far)
      break
    case 'strategic':
      penetrator(tools,far)
      break
    case 'superfortress':
      skyFort(tools,far,racks)
      break
    case 'heavyheli':
      tiltrotor(tools,far,racks)
      break
  }
  for(const station of racks){
    const {x,y,z,rootY,top,fixed}=station
    const sign=top?1:-1
    const seat=y-sign*(station.hang??(fixed?.012:.044))
    if(id==='gunship'&&!top&&!fixed) viperPod(tools,far,x,z,rootY,seat)
    const fairing=slewFairings[id]
    if(id==='drone'&&!top&&!fixed){
      scoutSeat(tools,far,x,seat)
      continue
    }
    if(top&&!fixed&&(id==='interceptor'||id==='strikejet')){
      dorsalSaddle(tools,far,station,seat)
      continue
    }
    if(!fixed&&fairing){
      fighterSeat(tools,far,x,z,rootY,seat,top,...fairing)
      continue
    }
    if((id==='gunship'||id==='heavyheli')&&!top&&!fixed&&z!==0){
      wingCradle(tools,far,x,z,rootY,seat)
      continue
    }
    if(id==='heavyheli' && top && z!==0){
      // The fixed inner shaft passes up the hollow rotor spindle. The
      // thrust collar and locking bolts sit above the entire swept disk.
      disc('steel',x,rootY,z,.014,seat-rootY,far?10:16)
      // The fixed tube broadens only above the spinning cuff and its
      // pitch links. The braced sleeve carries the AA head in bending.
      disc('steel',x,.392,z,.021,seat-.402,far?8:16)
      disc('armor',x,seat-.026,z,.026,.023,far?10:20)
      disc('steel',x,seat-.009,z,.037,.018,far?10:20)
      if(!far){
        disc('armor',x,.394,z,.026,.009,18)
        disc('trim',x,.403,z,.023,.005,18)
        for(const side of [-1,1]){
          loft('armor',[[x-.025,seat-.021,seat-.012,.006,z+.022*side],
            [x,.406,seat-.014,.008,z+.02*side],
            [x+.023,seat-.021,seat-.012,.005,z+.022*side]],1,.17)
        }
        disc('trim',x,seat-.018,z,.028,.005,18)
        disc('recess',x,seat+.009,z,.032,.006,18)
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3
          disc('steel',x+.033*Math.cos(a),seat+.008,z+.033*Math.sin(a),.0028,.004,6)
        }
      }
      continue
    }
    // A tapered load path, buried at one end in an actual spar or
    // nacelle. The terminal rib meets a bearing or a fixed ejector rack.
    const rib=(dx:number,a:number,b:number,w:number):Frame=>
      [x+dx,Math.min(a,b),Math.max(a,b),w,z]
    const middle=(rootY+seat)*.5
    // Box spar fillets carry the overturning load on a raised mount.
    // Finish with an exposed inspection plate and two transverse pins.
    if (Math.abs(seat-rootY)>.14) {
      const shoulder=seat*.38+rootY*.62
      loft('armor',[rib(-.104,rootY,shoulder,.014),rib(-.033,rootY,middle,.033),
        rib(.033,rootY,middle,.033),rib(.098,rootY,shoulder,.012)],1,.18)
      if(!far){
        for(const side of [-1,1]){
          const rail=z+.032*side
          block('recess',x,Math.min(middle,shoulder),rail,.061,Math.abs(middle-shoulder),.006,1,.12)
          for(const direction of [-1,1])
            disc('trim',x+direction*.019,shoulder,rail,.004,.008,8)
        }
        const collar=middle*.38+seat*.62
        block('steel',x,collar-.008,z,.072,.016,.057,1,.17)
      }
    }
    loft('steel',[rib(-.072,rootY,middle,.011),rib(-.031,rootY,seat,.02),
      rib(.031,rootY,seat,.02),rib(.079,rootY,middle,.009)])
    loft('armor',[rib(-.054,rootY,middle,.016),rib(-.017,rootY,seat-sign*.004,.026),
      rib(.024,rootY,seat-sign*.005,.025),rib(.063,rootY,middle,.013)])
    if(fixed){
      // Two ejector heads under a common rail, with a short piston and a
      // fixed keeper over each lug. The mobile payload starts below both.
      block('steel',x,y+.006,z,.137,.016,.047)
      for(const d of [-1,1]){
        const at=x+d*.043
        block('armor',at,y+.002,z,.027,.025,.064,1,.15)
        disc('steel',at,y-.013,z,.011,.017,far?8:16)
        if(!far){
          disc('trim',at,y-.017,z,.009,.009,12)
          for(const side of [-1,1]) {
            block('recess',at,y-.006,z+side*.024,.017,.013,.008)
            disc('trim',at,y-.009,z+side*.024,.004,.008,8)
          }
        }
      }
    }else{
      disc('steel',x,seat-.009,z,.038,.018,far?8:16)
      if(!far){
        disc('recess',x,seat+sign*.009-.003,z,.032,.006,16)
        for(const d of [-1,1]){
          block('steel',x,Math.min(middle,seat),z+d*.023,.026,Math.abs(middle-seat),.006)
          disc('trim',x-.016,middle,z+d*.023,.004,.032,6,1,true)
        }
      }
    }
  }
}

// Seats lie on load-bearing surfaces, separately surveyed for each rig.
// The two heights are the buried end of the pylon and its pitch axis.
// 'single' is the forward chin (or dorsal station). Paired weapons fan
// out symmetrically, alternating port and starboard in firing order.
type Seat=[x:number,z:number,rootY:number,pivotY:number]
interface Deck {single:Seat; pairs:Seat[]}
interface Rig {length:number; scale:number; lower:Deck; upper:Deck}
const stations:Record<string,Rig>={
  drone:{length:.299,scale:.616,
    lower:{single:[.157,0,.078,-.16],pairs:[]},
    upper:{single:[.12,0,.215,.339],pairs:[]}},
  gunship:{length:.242,scale:.49,
    lower:{single:[.349,0,.085,-.117],pairs:[[-.012,.301,.145,-.113]]},
    // Dorsal tail stations sit aft of the swept coaxial rotor disk.
    upper:{single:[-.464,0,.194,.381],pairs:[[-.454,.219,.179,.374]]}},
  deltawing:{length:.275,scale:.378,
    lower:{single:[.221,0,.11,-.036],pairs:[[-.034,.26,.129,-.022]]},
    upper:{single:[.079,0,.285,.439],pairs:[[-.059,.303,.154,.347]]}},
  interceptor:{length:.269,scale:.405,
    lower:{single:[.214,0,.116,-.109],pairs:[[-.071,.252,.134,-.098]]},
    upper:{single:[-.094,0,.199,.327],pairs:[[-.096,.239,.154,.312]]}},
  strikejet:{length:.295,scale:.394,
    lower:{single:[.199,0,.088,-.105],pairs:[[.035,.279,.11,-.108]]},
    // Bolt the intercept pods to the two nacelle crowns. No tall
    // outriggers across the pilot's sight lines or the intake faces.
    upper:{single:[-.04,0,.208,.478],pairs:[[-.192,.19,.366,.496]]}},
  bomberhull:{length:.288,scale:.345,
    lower:{single:[.279,0,.021,-.131],pairs:[[-.056,.119,.033,-.135]]},
    upper:{single:[.113,0,.207,.355],pairs:[[-.028,.217,.23,.351]]}},
  stratobomber:{length:.211,scale:.273,
    lower:{single:[.104,0,.082,-.071],pairs:[[.034,.147,.124,-.059],[-.055,.284,.129,-.011]]},
    upper:{single:[.006,0,.17,.341],pairs:[[-.013,.139,.166,.31],[-.064,.309,.145,.276]]}},
  strategic:{length:.233,scale:.264,
    lower:{single:[.271,0,.123,-.083],pairs:[[.021,.124,.114,-.049],[-.073,.251,.11,-.025],[-.095,.36,.126,-.009]]},
    upper:{single:[.035,0,.201,.413],pairs:[[-.051,.106,.21,.337],[-.08,.245,.14,.279],[-.091,.349,.127,.247]]}},
  superfortress:{length:.223,scale:.282,
    lower:{single:[.327,0,.084,-.119],pairs:[[.11,.173,.027,-.179],[-.067,.363,.027,-.179]]},
    upper:{single:[.115,0,.303,.525],pairs:[[.218,.173,.211,.497],[-.045,.363,.178,.357]]}},
  heavyheli:{length:.266,scale:.407,
    // The simulator numbers the tiltrotor's starboard launcher first.
    lower:{single:[.327,0,.052,-.137],pairs:[[.05,-.211,.162,-.126]]},
    // Single centreline dorsal station, or a mount atop each rotor hub.
    upper:{single:[-.093,0,.203,.557],pairs:[[.069,-.334,.213,.552]]}},
}
export interface FlightStation {
  chassis:string
  x:number; y:number; z:number; length:number; scale:number
  rootY:number; top:boolean; fixed:boolean; hang?:number; rearBay?:boolean
}
export function flightStation(id:string,i:number,count:number,top=false,fixed=false):FlightStation{
  const rig=stations[id],deck=top?rig.upper:rig.lower
  const single=count%2===1 && i===count-1
  const [x,lateral,rootY,y]=single?deck.single:deck.pairs[Math.floor(i/2)]??deck.single
  return {chassis:id,x,y,z:single?0:i%2?lateral:-lateral,rootY,top,fixed,
    length:rig.length*(top?.83:1),scale:rig.scale*(top?.85:1)}
}

// Resolve each deck independently. Pair identical stores before filling
// unequal stations, preserving the simulator's gun indices throughout.
export function flightStations(id:string,arms:readonly ModuleDef[]){
  const result:FlightStation[]=[]
  for(const top of [false,true]){
    const slots=arms.map((_,i)=>i).filter(i=>(!!arms[i].targetsAir&&!arms[i].targetsGround)===top)
    const pairs:number[]=[],singletons:number[]=[]
    for(const i of slots){
      const mate=singletons.findIndex(j=>arms[i].id===arms[j].id)
      if(mate<0)singletons.push(i)
      else pairs.push(singletons.splice(mate,1)[0],i)
    }
    // On an odd mixed load the forward centreline position goes to
    // a gun. Bombs occupy any remaining pair of wing racks first.
    singletons.sort((i,j)=>Number(!!arms[j].resupply)-Number(!!arms[i].resupply))
    const ordered=pairs.concat(singletons)
    // The heavy bombers own a separate central magazine aft of their
    // chin director. Never hang a single turret and a bomb in an
    // unmatched wing pair. When both pairs are loaded the gravity stores
    // use the outer engines, clear of the inner guns' full traverse.
    const separate=!top&&(id==='superfortress'||id==='strategic')
    const gravity=(i:number)=>arms[i].projectile==='arc'&&!!arms[i].resupply
    const bays=ordered.filter(gravity),guns=ordered.filter(i=>!gravity(i))
    ordered.forEach(slot=>{
      const mod=arms[slot],fixed=gravity(slot)
      const deck=separate?fixed?bays:guns:ordered
      const outer=id==='superfortress'&&fixed&&bays.length===2?2:0
      const rack=flightStation(id,deck.indexOf(slot)+outer,deck.length+outer,top,fixed)
      if(separate&&!fixed&&!rack.z&&bays.length===1)rack.rearBay=true
      // Fixed bays return into the keel or the thick wing root. The
      // deeper traversing gun seats would hang them in open air.
      if(rack.fixed)switch(id){
        case 'deltawing':rack.x=rack.z?-.094:.021;rack.y=rack.z?.083:.067;break
        case 'bomberhull':rack.x=rack.z?-.051:.091;rack.y=-.038;break
        case 'stratobomber':rack.x=rack.z?.021:.043;rack.y=rack.z?.066:.048;break
        case 'strategic':rack.x=rack.z?.021:guns.length?-.113:.073;rack.y=rack.z?.079:.046;break
        case 'superfortress':
          // Place paired bays along the aft nacelle keels. The leading
          // bulkhead finishes under the intake instead of ahead of it.
          rack.x=rack.z?Math.abs(rack.z)>.3?-.174:.053:guns.length?-.091:.118
          rack.y=rack.z?-.026:.039
          break
      }
      // Hold the moving breech below the yaw race through a full dive.
      // Flight deck heights are in hull units, bearing parts in metres.
      if(!fixed){
        if(id==='drone')rack.hang=.133
        else if(id==='gunship'&&mod.id!=='rockets')rack.hang=.116
        else if(id==='heavyheli'){
          if(top||mod.id==='autocannon')rack.hang=top?.086:.098
        }else if(id!=='gunship'){
          rack.hang=top?(id==='interceptor'?.081:id==='strikejet'?.079:.098):.108
          if(id==='interceptor'&&!top)rack.length=rack.z?.169:.218
          if(id==='strikejet'&&!top)rack.length=rack.z?.223:.25
          if(id==='stratobomber'&&rack.z)rack.length=.181
          if(id==='superfortress'&&rack.z&&!top)rack.length=.193
        }
      }
      // The two-row launcher has its own downward fork. Leave room for
      // the rear of the cassette at full depression without suspending
      // it a second time from a full-length cannon pylon.
      if(!top&&(mod.id==='rockets'||mod.id==='swarm')){
        if(id==='gunship'){
          rack.y=rack.z?-.075:-.064
          rack.length=rack.z?.258:.278
          rack.scale=.435
        }
        if(id==='heavyheli')rack.y=rack.z?-.06:-.068
      }
      result[slot]=rack
    })
  }
  return result
}

// Angle towards the airframe, in radians. The high bombers meet even
// other aircraft below them. Use the room over each clear shoulder
// instead of applying the tightest stop on the whole azimuth circle.
// A raised chin stops sooner when crossing the keel or facing aft.
export function flightPitchLimit(id:string,station:FlightStation):((cosYaw:number)=>number)|undefined{
  const wing=!!station.z
  const ramp=T.MathUtils.smoothstep
  if(station.top){
    switch(id){
      case 'superfortress':
        return wing?c=>.477+.268*ramp(c,.548,.836)+.161*ramp(-c,.524,.815):
          c=>.555+.16*(1-c*c)
      case 'strategic':return c=>.434+.084*Math.abs(c)
      case 'strikejet':
        return wing?c=>.346+.158*(1-ramp(Math.abs(c),.588,.902)):
          c=>.306+.236*ramp(c,.292,.784)
      case 'interceptor':return wing?()=>.318:()=>.354
      // The hub pair can dive ahead of the rotor disk. Preserve the
      // shallower stop crossing either wing and the central tail boom.
      case 'heavyheli':return wing ? c=>.53+.311*ramp(c,.813,.948) : ()=>.53
    }
  }else{
    switch(id){
      case 'drone':
        // The two aft ducts, unlike the open tail, sit below the fan
        // deck. The cam also clears both sides of the twin feed.
        return c=>.238+.156*(1-ramp(-c,.641,.781))+.078*Math.max(c,0)+.146*ramp(-c,.968,.997)
      case 'gunship':
        // A wing gun can look up beside the nose, but must dip under
        // the chin at 16–30 degrees, then clear the aft motor cradle.
        return wing?c=>.134+.356*ramp(c,.971,.992)+.068*(1-ramp(c,.811,.931))
          +.051*ramp(-c,.51,.719)+.051*ramp(-c,.838,.915):
          c=>.244+.143*ramp(c,-.925,-.36)+.164*(1-ramp(Math.abs(c),.162,.83))
      case 'heavyheli':return ()=>.239
      case 'strikejet':case 'interceptor':return ()=>.142
      // The long cruise canister must clear the swept wing when the
      // aircraft banks toward a tall ground target.
      case 'stratobomber':return ()=>.085
      // The centreline chin passes under the swept wing root when
      // looking back. The two outer chin stations sit clear of the root.
      // A single live bomb magazine is on the centerline behind the
      // chin. Bring the barrel underneath the loaded fairing on traverse.
      case 'superfortress':return wing ? ()=>.286 :
        c=>.286-.157*ramp(-c,.058,.48)-(station.rearBay?.158*ramp(-c,.918,.966):0)
      case 'strategic':return c=>.286-.096*ramp(-c,.49,.86)-(station.rearBay?.219*ramp(-c,.918,.966):0)
    }
  }
}

// This fork turns with the train joint. Aiming and recoil share the cross
// pin's exact centre, so a full yaw cycle cannot swing a pod off its shoe.
export function flightBearing(station:FlightStation,height:number,breadth:number,far:boolean,drop=0){
  if(station.top&&(station.chassis==='interceptor'||station.chassis==='strikejet'))
    return dorsalFork(station.hang??.044,height,breadth,far)
  if(!drop){
    const suspension=!station.top && ventralBearing(station.chassis,station.hang??.044,height,breadth,far)
    if(suspension)return suspension
    const fork=chinFork(height*(station.hang??.044),height,breadth,far,station.top)
    if(station.top)fork.rotation.x=Math.PI
    return fork
  }
  const group=new T.Group()
  const sign=station.top?-1:1
  const pin=(tag:string,geo:T.BufferGeometry,y:number,z=0)=>{
    const mesh=new T.Mesh(geo)
    mesh.name=tag;mesh.position.set(0,y*sign,z);group.add(mesh)
    return mesh
  }
  const y=height*.034,r=Math.max(.031*height,breadth*.255),n=far?8:16
  // Recessed thrust race and counter-rotating bearing spacer. Gap below
  // the pylon is fixed in hull coordinates, cheek spacing follows caliber.
  if(!far){
    pin('recess',new T.CylinderGeometry(r*.94,r*.94,.005*height,n),height*.023)
    pin('trim',new T.CylinderGeometry(r*.79,r*.79,.004*height,n),height*.019)
  }
  pin('steel',new T.CylinderGeometry(r,r,.018*height,n),y)
  // A full shaft through this pivot would obstruct the bottom row.
  // Two stub axles carry the pod in a cast fork under the thrust race.
  const b=breadth, deck=height*.024
  pin('steel',new T.BoxGeometry(.36*b,.048*b,.694*b),deck)
  const web=new T.Shape()
  web.moveTo(-.276*b,deck-.016*b)
  web.lineTo(-.15*b,deck+.05*b)
  web.lineTo(.141*b,deck+.041*b)
  web.lineTo(.219*b,deck-.031*b)
  web.lineTo(.135*b,-drop-.033*b)
  web.lineTo(.053*b,-drop-.116*b)
  web.lineTo(-.063*b,-drop-.116*b)
  web.lineTo(-.139*b,-drop-.066*b)
  web.lineTo(-.255*b,-drop*.433)
  web.closePath()
  const fork=new T.ExtrudeGeometry(web,{depth:.062*b,bevelEnabled:!far,bevelSegments:1,
    bevelSize:.009*b,bevelThickness:.009*b}).translate(0,0,-.031*b)
  for(const side of [-1,1]){
    const z=side*b
    pin('armor',fork,0,.343*z)
    const axle=(tag:string,rad:number,width:number,offset:number)=>{
      pin(tag,new T.CylinderGeometry(rad*b,rad*b,width*b,n),-drop,offset*z).rotation.x=Math.PI/2
    }
    axle('steel',.122,.168,.303)
    axle('recess',.109,.024,.389)
    axle('trim',.073,.03,.397)
    if(!far){
      axle('steel',.057,.017,.411)
      axle('trim',.025,.012,.422)
      // Two embossed ribs flare out to the yaw race. The aft cheek
      // braces the retaining pin and shelters the electrical harness.
      for(const x of [-.146,.121]){
        const rib=pin('steel',new T.BoxGeometry(.053*b,drop*.84,.027*b),-.29*drop,.385*z)
        rib.rotation.z=x<0?.36:-.27
        rib.position.x=x*b
        const lock=pin('trim',new T.CylinderGeometry(.017*b,.017*b,.036*b,6),-.12*drop,.394*z)
        lock.rotation.x=Math.PI/2
        lock.position.x=x*1.13*b
      }
      const fairing=pin('steel',new T.CylinderGeometry(.081*b,.064*b,.037*b,n),-.29*drop,.383*z)
      fairing.rotation.x=Math.PI/2
      fairing.position.x=-.062*b
      const cap=pin('armor',new T.CylinderGeometry(.058*b,.041*b,.017*b,n),-.29*drop,.403*z)
      cap.rotation.x=Math.PI/2
      cap.position.x=-.062*b
    }
  }
  return group
}
