import type {ModuleDef} from '../../../shared/types.ts'
import * as T from 'three'
import type {Point, Surface, Frame} from './hulls.ts'

import {deltaWing} from './deltaWing.ts'
import {stratoJet} from './stratoJet.ts'
import {penetrator} from './penetrator.ts'
import {skyCrane} from './skyCrane.ts'
import {fighterSeat} from './aircraftSkin.ts'
import {strikeJet} from './strikeJet.ts'
import {interceptor} from './interceptor.ts'
import {wingCradle} from './rotaryTools.ts'
import {coaxial} from './coaxial.ts'
import {tiltrotor} from './tiltrotor.ts'
import {bomberDucts,ductedScout,rotorDrive} from './rotorHeads.ts'
import {scoutDrone} from './scoutDrone.ts'

export interface AirframeTools {
  loft:(tag:Surface,frames:Frame[],side?:number,bevel?:number)=>void
  shell:(tag:Surface,rows:Point[][],side?:number)=>void
  disc:(tag:Surface,x:number,y:number,z:number,r:number,h:number,n?:number,side?:number,axial?:boolean)=>void
  block:(tag:Surface,x:number,y:number,z:number,dx:number,dy:number,dz:number,side?:number,b?:number)=>void
  grille:(x:number,y:number,z:number,length:number,width:number,side:number)=>void
  jet:(x:number,y:number,z:number,r:number,side:number)=>void
}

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

type Rib=[span:number,aft:number,fore:number,height:number,depth:number]
export function airframe(id:string,far:boolean,racks:readonly FlightStation[],tools:AirframeTools){
  const {loft,shell,disc,block,grille,jet}=tools
  // A wing is built from airfoil sections, with distinct spars, ailerons
  // and leading edges. A stripe follows the foil through sweep and dihedral.
  function foil(rows:Rib[],side:number,stripe=true,finish:Surface='armor',channel=false){
    function skin([z,a,b,y,d]:Rib,q:number):Point{
      return [a+(b-a)*q,y+d*(.13+.87*Math.sin(q*Math.PI)),z]
    }
    function panel(mat:Surface,path:Rib[],lo:number,hi:number,drop=0){
      shell(mat,path.map((rib):Point[]=>{
        const lip=(q:number,top:boolean):Point=>{
          const [x,h,z]=skin(rib,q)
          return [x,top?h-drop:rib[3]-.58*(h-rib[3]),z]
        }
        const mid=(lo+hi)/2
        return [lip(lo,false),lip(mid,false),lip(hi,false),lip(hi,true),lip(mid,true),lip(lo,true)]
      }),side)
    }
    for(let i=1;i<rows.length;i++){
      const path=[rows[i-1],rows[i]],mark=stripe&&i===rows.length-2
      if(far)panel(finish,path,0,1)
      else{
        // Aft spar, inset hinge line and separate flaperons. Shoes follow
        // both sweep and twist rather than projecting flat along a world axis.
        panel('steel',path,0,.157)
        panel('recess',path,.157,.174,.003)
        const [start,end]=path
        // A spanwise transition between spars is a joint, not a continuous
        // sheet. Span the load path with a separate flush leading-edge slat
        // and break the trailing plane into two independently hinged leaves.
        if(end[0]-start[0]>.081 && start[2]-start[1]>.15){
          const slice=(f:number)=>start.map((v,i)=>v+(end[i]-v)*f) as Rib
          panel('recess',[slice(.482),slice(.508)],.012,.149,-.001)
          panel('steel',[slice(.085),slice(.914)],.815,.874,-.003)
          panel(finish,[slice(.102),slice(.896)],.825,.863,-.005)
          for(const f of [.136,.863]){
            const [x,y,z]=skin(slice(f),.843)
            disc('trim',x,y+.003,z,.0027,.003,6,side)
          }
        }
        if(end[0]-start[0]>.083&&start[2]-start[1]>.175){
          const rib=(q:number)=>start.map((v,j)=>v+(end[j]-v)*q) as Rib
          const hinge=rib(.39)
          const [x,y,z]=skin(hinge,.165)
          const w=Math.min(.021,.12*(hinge[2]-hinge[1]))
          loft('armor',[[x-w*2,y-.009,y+.002,.002,z],[x,y-.012,y+.012,.009,z],[x+w,y-.009,y+.009,.007,z]],side)
          block('steel',x,y+.01,z,w*.49,.004,.018,side)
          panel('steel',[rib(.972),rib(.994)],.033,.157,-.002)
        }
        if(channel&&i>1&&i<rows.length-1){
          // Cut a trough through each successive rib. The internal rail
          // follows both the changing chord and the airfoil curvature.
          panel(finish,path,.174,.525)
          panel('recess',path,.525,.769,.011)
          panel(finish,path,.769,.89)
          shell('steel',path.map(rib=>{
            const [x,h,z]=skin(rib,.647)
            return Array.from({length:10},(_,j):Point=>[x+.013*Math.cos(j*Math.PI/5),h+.002+.014*Math.sin(j*Math.PI/5),z])
          }),side)
          const [x,h,z]=skin(path[0],.647)
          block('brass',x,h-.011,z,.029,.029,.011,side,.35)
          for(const q of [.547,.744]){
            const w=.006
            shell('trim',path.map(rib=>{
              const [x,h,z]=skin(rib,q)
              return [[x-w,h-.009,z],[x+w,h-.009,z],[x+w,h+.003,z],[x-w,h+.003,z]]
            }),side)
          }
        }else panel(finish,path,.174,.89)
        panel(mark?'team':'steel',path,.89,1)
      }
    }
  }
  function vane(z:number,x:number,y:number,root:number,h:number,sweep:number,cant:number,s:number){
    function edge(k:number):Point[]{
      const a=x-sweep*k,b=a+root*(1-k*.69),t=.012-k*.007,u=z+cant*k
      return [[a,y+h*k,u-t],[a,y+h*k,u+t],[b,y+h*k,u+t*.18],[b,y+h*k,u-t*.18]]
    }
    shell('armor',[edge(0),edge(.87)],s)
    shell('steel',[edge(.87),edge(1)],s)
    if(!far){
      block('light',x-sweep+.008,y+h,z+cant,.014,.004,.006,s)
      // Rudder hinge fairing with separate fixed-end and moving-end shoes.
      for(const u of [.13,.62]){
        const f=x-sweep*u+root*(1-u*.69)*.22
        block('steel',f,y+h*u,z+cant*u,.026,.012,.026,s,.18)
      }
    }
  }
  function canopy(x:number,l:number,z:number,y:number,h:number,w:number,s=1){
    const arc=(k:number):Frame=>{
      const u=.12+.88*Math.sin(Math.PI*k)
      return [x+k*l,y-h*.54,y+h*u,w*u**.48,z]
    }
    loft('steel',[arc(0),arc(.39),arc(.71),arc(1)],s,.38)
    const pane=(k:number):Frame=>{
      const [a,b,t,d]=arc(k)
      return [a,b+.017,t+.005,d+.003,z]
    }
    for(const [a,b] of [[.06,.39],[.425,.69],[.724,.944]])loft('glass',[pane(a),pane((a+b)/2),pane(b)],s,.38)
    if(!far){
      for(const k of [.403,.707]){
        const bow=(f:number):Frame=>{
          const [a,b,t,d]=pane(f)
          return [a,b,t+.003,d+.002,z]
        }
        loft('steel',[bow(k-.017),bow(k+.017)],s,.38)
      }
      for(const d of [-1,1]){
        loft('armor',[[x+.031*l,y-h*.44,y,.007,z+d*w*.39],[x+.43*l,y-h*.44,y+.009,.008,z+d*w],[x+.756*l,y-h*.39,y+.007,.007,z+d*w*.91],[x+.952*l,y-h*.34,y,.005,z+d*w*.52]],s)
      }
    }
  }
  const pair=(f:(s:number)=>void)=>{f(-1);f(1)}
  // A beveled intake surrounds a setback plenum with turning vanes.
  // Width and height are independent on the flattened stealth engines.
  function intake(x:number,y:number,z:number,w:number,h:number,s:number){
    const ring=(u:number,k:number):Point[]=>[
      [u,y+h*k*.64,z-w*k],[u,y+h*k,z-w*k*.63],[u,y+h*k,z+w*k*.63],[u,y+h*k*.64,z+w*k],
      [u,y-h*k*.64,z+w*k],[u,y-h*k,z+w*k*.63],[u,y-h*k,z-w*k*.63],[u,y-h*k*.64,z-w*k],
    ]
    shell('recess',[ring(x-.008,.95),ring(x+.005,.94)],s)
    if(far)return
    // Build the lip as separate side walls to keep its throat open.
    const sections=[ring(x-.014,1),ring(x+.021,1.06),ring(x+.026,.934),ring(x+.004,.837)]
    for(let i=0;i<8;i++)shell(i===0||i===2?'trim':'steel',[i,(i+1)%8].map(j=>sections.map(row=>row[j])),s)
    for(let k=-2;k<=2;k++){
      const v=1-(k/4)**2
      block('steel',x+.008,y+k*h*.291-.002,z,.012,.004,w*1.64*v,s)
    }
    block('trim',x+.013,y-h*.89,z,.014,h*1.78,.004,s)
  }
  // Superfortress turbine face. Build the intake from an uncapped rolled
  // lip and a duct that transitions from the slab cowl to the axial fan.
  function bypass(x:number,z:number,s:number,outer:boolean){
    const y=.105,r=outer?.042:.045
    if(far){intake(x,y,z,r,.064,s);return}
    const point=(u:number,a:number,w:number,h:number,power:number):Point=>{
      const curve=(k:number)=>Math.sign(k)*Math.abs(k)**power
      return [x+u,y+h*curve(Math.cos(a)),z+w*curve(Math.sin(a))]
    }
    const section=(a:number):Point[]=>[
      point(-.016,a,r+.004,.065,.51),point(.027,a,r+.002,.069,.58),
      point(.034,a,r-.001,.066,.62),point(.034,a,r-.005,.059,.76),
      point(.005,a,r-.008,.051,1),point(-.016,a,r-.007,.055,.63),
    ]
    const count=20
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count,b=(i+1)*Math.PI*2/count
      shell(i===0||i===count-1?'trim':'steel',[section(b),section(a)],s)
    }
    const throat=(u:number)=>Array.from({length:count},(_,i)=>point(u,i*Math.PI*2/count,r-.006,.053,1))
    shell('recess',[throat(.002),throat(.007)],s)
    // A deeply set inlet guide stage, with each vane twisted toward the
    // outer ring. Keep the centrebody set back from the leading lip.
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      const vane=(k:number):Point[]=>{
        const edge=(u:number,t:number)=>point(u,a+t+k*.25,(r-.007)*k,.052*k,1)
        return [edge(.009,0),edge(.018,.123),edge(.018,.255),edge(.009,.118)]
      }
      shell('steel',[vane(.99),vane(.22)],s)
    }
    disc('steel',x+.005,y,z,.011,.017,12,s,true)
    disc('trim',x+.021,y,z,.007,.005,10,s,true)
    disc('recess',x+.025,y,z,.004,.003,8,s,true)
  }
  // A stand-off laminate on an engine's outboard wall. The backing
  // extends past the removable tile, with a folded return below and
  // paired hinge shoes above. Stations follow the taper of the casing.
  function cheek(s:number,x:number,a:number,len:number,b:number,y:number,h:number){
    const station=(q:number,lo:number,hi:number,t:number):Frame=>
      [x+q*len,y+h*lo,y+h*hi,t,a+(b-a)*q]
    loft('steel',[station(0,.29,.71,.008),station(.13,0,1,.011),
      station(.86,0,1,.011),station(1,.23,.69,.008)],s,.12)
    loft('armor',[station(.04,.32,.69,.012),station(.16,.1,.91,.017),
      station(.82,.1,.91,.017),station(.956,.28,.67,.012)],s,.15)
    if(far)return
    for(const q of [.23,.72]){
      const z=a+(b-a)*q
      block('steel',x+q*len,y+.78*h,z+.014,.017,.25*h,.011,s,.14)
      disc('trim',x+q*len-.012,y+.96*h,z+.017,.004,.024,8,s,true)
    }
    // Finger recess for the flush cam latch.
    block('recess',x+.51*len,y+.21*h,(a+b)*.5+.017,.03,.013,.004,s)
    block('steel',x+.51*len,y+.215*h,(a+b)*.5+.019,.021,.006,.003,s)
  }
  // A flush maintenance panel on the crown, just proud of the skin.
  function hatch(s:number,x:number,y:number,z:number,l:number,w:number){
    if(far)return
    block('recess',x,y-.023,z,l,.026,w,s,.16)
    block('armor',x,y+.002,z,l-.009,.007,w-.009,s,.14)
    block('steel',x+l*.31,y+.008,z,.006,.004,w*.4,s)
    for(const d of [-1,1])disc('steel',x-l*.31,y+.009,z+d*w*.27,.003,.002,8,s)
  }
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
      // Suspended command carrier. Two cross spars preserve four deep
      // windows between the independent long turbine casings.
      loft('steel',[[-.489,.121,.205,.024],[-.271,.054,.262,.058],[-.066,-.019,.292,.083],[.186,.012,.277,.062],[.382,.078,.25,.054],[.467,.124,.213,.031]])
      loft('armor',[[-.447,.173,.218,.021],[-.235,.204,.272,.051],[.013,.228,.314,.077],[.289,.213,.316,.046],[.445,.177,.26,.036],[.511,.196,.236,.022]])
      loft('steel',[[.028,.28,.315,.039],[.179,.258,.352,.046],[.37,.229,.326,.036],[.454,.214,.279,.023]])
      loft('glass',[[.299,.269,.341,.044],[.381,.249,.312,.042],[.417,.252,.297,.035]])
      loft('armor',[[.086,.301,.341,.029],[.268,.324,.367,.042],[.415,.292,.31,.036]],1,.32)
      // Dorsal conformal radar canoe and the flight crew's lower
      // navigation blister. Route the receiver back into the main spar.
      loft('steel',[[.034,.301,.331,.029],[.103,.327,.367,.042],
        [.183,.331,.376,.037],[.257,.34,.363,.024]])
      loft('armor',[[.054,.333,.341,.014],[.088,.349,.378,.026],
        [.156,.351,.386,.033],[.231,.357,.373,.017]],1,.38)
      loft('steel',[[.355,.103,.19,.041],[.452,.112,.194,.051],
        [.523,.158,.222,.025],[.553,.187,.209,.011]])
      loft('glass',[[.414,.121,.166,.042],[.473,.116,.177,.042],[.511,.147,.195,.026]])
      if(!far){
        block('steel',.476,.117,0,.011,.038,.087)
        block('steel',.497,.139,0,.019,.038,.071)
        for(const s of [-1,1]){
          block('steel',.455,.138,.042,.051,.014,.009,s)
          block('light',.471,.141,.047,.014,.005,.003,s)
          disc('steel',.099,.369,.016,.005,.026,8,s)
          disc('trim',.099,.394,.016,.002,.054,6,s)
          loft('steel',[[.298,.271,.332,.005,.046],[.348,.26,.33,.005,.044],
            [.431,.251,.312,.004,.033]],s)
          block('glass',.359,.278,.046,.058,.022,.005,s)
          for(const x of [.338,.358,.378])block('steel',x,.276,.049,.003,.028,.004,s)
        }
      }
      pair(s=>{
        // The dorsal navigation deck carries two isolated mast roots
        // and laddered cooling ducts over the aft reactor.
        loft('steel',[[-.293,.205,.264,.017,.047],[-.16,.23,.318,.035,.049],[-.063,.251,.321,.028,.056],[.035,.243,.291,.019,.067]],s,.18)
        grille(-.126,.317,.05,.083,.033,s)
        vane(.052,-.198,.301,.084,.084,.049,.019,s)
        // Outrigger flow fence divides the outer nacelle from the hot wake.
        foil([[.393,-.352,-.041,.153,.029],[.443,-.395,-.123,.183,.017],[.494,-.475,-.348,.217,.007]],s,false)
        if(!far){
          hatch(s,.264,.357,.016,.061,.026)
          disc('steel',-.041,.281,.056,.016,.046,14,s)
          disc('trim',-.041,.325,.056,.008,.037,8,s)
        }
        foil([[.05,-.21,.078,.218,.071],[.147,-.144,.006,.216,.06],[.372,-.152,-.029,.229,.047],[.451,-.176,-.083,.194,.042],[.521,-.222,-.175,.094,.022]],s)
        foil([[.041,.137,.262,.075,.038],[.347,.115,.223,.088,.031]],s,false,'steel')
        vane(.051,-.427,.189,.212,.139,.042,.082,s)
        // Outer engines trail the inner engines. Diagonal carry-through
        // pylons feed the forward pair under the high command spine.
        foil([[.043,.036,.173,.239,.035],[.124,.122,.229,.231,.022],[.184,.198,.281,.196,.016]],s,false,'steel')
        foil([[.194,.098,.191,.134,.034],[.288,.019,.136,.129,.024],[.375,-.025,.071,.123,.016]],s,false)
        vane(.364,-.49,.167,.209,.136,.091,.074,s)
        for(const z of [.173,.363]){
          const outer=z>.3
          const a=outer?-.486:-.397,b=outer?.326:.551
          if(outer){
            loft('armor',[[-.522,.082,.138,.021,z],[-.417,.111,.237,.034,z],[-.293,.138,.218,.048,z]],s)
            // Splitter lip over the forward intake. A narrow outrigger
            // carries the aft sensor clear of the engine plume.
            loft('steel',[[-.323,.046,.166,.014,.432],[-.161,.041,.197,.033,.421],[.118,.072,.181,.03,.432],[.287,.103,.158,.009,.419]],s)
            if(!far){
              grille(-.169,.194,.43,.068,.027,s)
              block('team',-.082,.171,.437,.043,.019,.024,s)
            }
          }
          loft('steel',[[a,.046,.164,.042,z],[a+.161,.014,.213,.054,z],[.152,-.02,.229,.059,z],[b-.096,.016,.203,.049,z],[b,.042,.168,.035,z]],s,.38)
          loft('armor',[[a+.058,.123,.187,.041,z],[-.158,.136,.242,.047,z],[.124,.131,.248,.052,z],[b-.081,.143,.214,.046,z],[b+.011,.136,.175,.034,z]],s,.41)
          bypass(b+.012,z,s,outer)
          if(!outer){
            // Inner pair carry the hotter core. A raised bypass fairing
            // bleeds air from the intake ramp along its inboard side.
            loft('steel',[[.12,.179,.237,.019,z-.012],[.251,.204,.268,.032,z-.01],
              [.385,.193,.257,.031,z],[.507,.148,.204,.012,z]],s)
            loft('armor',[[.172,.212,.253,.011,z-.012],[.264,.231,.277,.028,z-.009],
              [.404,.216,.262,.019,z],[.483,.17,.221,.013,z]],s)
            if(!far){
              grille(.305,.272,z-.009,.072,.032,s)
              loft('trim',[[.292,.247,.259,.004,z+.019],[.41,.222,.238,.003,z+.019]],s)
            }
          }
          // The cowl shoulders project forward of the open throat.
          for(const d of [-1,1]){
            loft('armor',[[b-.184,.087,.221,.013,z+d*.039],[b-.053,.077,.196,.016,z+d*.043],[b+.019,.114,.167,.008,z+d*.039]],s)
            if(!far)loft('steel',[[b-.098,.089,.117,.005,z+d*.058],[b+.014,.086,.123,.005,z+d*.044]],s)
          }
          jet(a-.039,.106,z,.052,s)
          // The four turbines are distinct serviceable machines.
          // Segmented side shields break up the long slab below the spar.
          cheek(s,a+.113,z+.054,-a-.227,z+.059,.038,.119)
          cheek(s,-.111,z+.059,.208,z+.059,.011,.136)
          cheek(s,.105,z+.059,b-.145,z+.054,.025,.113)
          hatch(s,-.217,.235,z,.079,.051)
          if(!far){
            // External bypass bleeds between the side armour hinges.
            // The outboard port is aft to clear the swept tip fence.
            const x=outer?-.067:.198
            block('steel',x,.049,z+.074,.114,.067,.011,s)
            block('recess',x,.058,z+.08,.099,.049,.005,s)
            for(let j=0;j<6;j++){
              const u=x-.044+j*.016
              loft('steel',[[u,.061,.104,.005,z+.081],
                [u+.008,.064,.101,.004,z+.087]],s,0)
            }
            for(const u of [x-.053,x+.053])block('armor',u,.043,z+.079,.011,.081,.017,s)
            // Insulated fuel return along the lower lip of the service bay.
            disc('steel',x-.071,.033,z+.075,.006,.141,8,s,true)
            for(const u of [x-.056,x+.046])
              disc('trim',u,.033,z+.075,.008,.01,6,s,true)
          }
          loft('steel',[[b-.157,.009,.073,.035,z],[b-.073,.003,.061,.043,z],
            [b+.02,.033,.054,.028,z]],s,.12)
          if(!far){
            for(const d of [-1,1]){
              loft('trim',[[b-.131,.058,.067,.003,z+d*.051],[b+.012,.058,.065,.003,z+d*.039]],s,0)
            }
            for(const x of [.18,.241,.302])if(x<b-.067)block('steel',x,.221,z,.013,.017,.079,s,.17)
            for(const d of [-1,1]){
              loft('steel',[[a+.067,.079,.122,.007,z+d*.052],[a+.173,.092,.153,.009,z+d*.056],[-.113,.094,.169,.008,z+d*.054]],s,.21)
              disc('trim',a+.073,.157,z+d*.047,.006,.128,8,s,true)
            }
          }
          grille(.083,.248,z,.121,.046,s)
          if(!far){
            for(let j=0;j<5;j++)block('armor',-.129+j*.057,-.046,z,.053,.062,.093,s,.36)
            for(const d of [-1,1])loft('steel',[[-.178,.092,.116,.008,z+d*.054],[.136,.063,.122,.012,z+d*.059],[b-.086,.097,.126,.007,z+d*.048]],s)
            for(let k=0;k<3;k++){
              const x=.161+k*(outer?.033:.061)
              loft('armor',[[x,.105,.238-.005*k,.054,z],[x+(outer?.028:.053),.122,.234-.005*k,.051,z]],s,.32)
            }
            block('light',b+.016,.169,z+.033,.009,.005,.009,s)
          }
        }
      })
      break
    case 'heavyheli':
      tiltrotor(tools,far,racks)
      break
  }
  for(const station of racks){
    const {x,y,z,rootY,top,fixed}=station
    const sign=top?1:-1
    const seat=y-sign*(fixed?.012:.044)
    if(id==='deltawing'&&!fixed){
      fighterSeat(tools,far,x,z,rootY,seat,top,.19,.058)
      continue
    }
    if(id==='stratobomber'&&!fixed){
      fighterSeat(tools,far,x,z,rootY,seat,top,.184,.051)
      continue
    }
    if(id==='strategic'&&!fixed){
      fighterSeat(tools,far,x,z,rootY,seat,top,.207,.054)
      continue
    }
    if(id==='bomberhull'&&!fixed){
      fighterSeat(tools,far,x,z,rootY,seat,top,.193,.06)
      continue
    }
    if(id==='strikejet'&&!fixed){
      fighterSeat(tools,far,x,z,rootY,seat,top,top?.146:.234,top?.058:.052)
      continue
    }
    if(id==='interceptor'&&!fixed){
      fighterSeat(tools,far,x,z,rootY,seat,top,.211,.063)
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
  drone:{length:.31,scale:.52,
    lower:{single:[.157,0,.078,-.202],pairs:[]},
    upper:{single:[.12,0,.215,.339],pairs:[]}},
  gunship:{length:.278,scale:.435,
    lower:{single:[.349,0,.085,-.104],pairs:[[.006,.262,.153,-.111]]},
    // Dorsal tail stations sit aft of the swept coaxial rotor disk.
    upper:{single:[-.464,0,.194,.381],pairs:[[-.454,.219,.179,.374]]}},
  deltawing:{length:.275,scale:.378,
    lower:{single:[.221,0,.11,-.036],pairs:[[-.034,.26,.129,-.022]]},
    upper:{single:[.079,0,.249,.388],pairs:[[-.059,.303,.154,.293]]}},
  interceptor:{length:.269,scale:.405,
    lower:{single:[.214,0,.116,-.076],pairs:[[-.071,.219,.134,-.061]]},
    upper:{single:[-.094,0,.199,.348],pairs:[[-.096,.203,.154,.344]]}},
  strikejet:{length:.295,scale:.394,
    lower:{single:[.199,0,.088,-.072],pairs:[[.035,.27,.11,-.079]]},
    // Bolt the intercept pods to the two nacelle crowns. No tall
    // outriggers across the pilot's sight lines or the intake faces.
    upper:{single:[-.04,0,.208,.492],pairs:[[-.192,.19,.366,.498]]}},
  bomberhull:{length:.288,scale:.345,
    lower:{single:[.279,0,.021,-.131],pairs:[[-.056,.119,.033,-.135]]},
    upper:{single:[.113,0,.207,.355],pairs:[[-.028,.217,.23,.351]]}},
  stratobomber:{length:.211,scale:.273,
    lower:{single:[.104,0,.082,-.048],pairs:[[.034,.118,.124,-.025],[-.055,.284,.129,-.011]]},
    upper:{single:[.006,0,.17,.341],pairs:[[-.013,.139,.166,.31],[-.064,.309,.145,.276]]}},
  strategic:{length:.233,scale:.264,
    lower:{single:[.153,0,.084,-.052],pairs:[[.021,.124,.114,-.049],[-.073,.251,.11,-.025],[-.095,.36,.126,-.009]]},
    upper:{single:[.035,0,.201,.334],pairs:[[-.051,.106,.21,.337],[-.08,.245,.14,.279],[-.091,.349,.127,.247]]}},
  superfortress:{length:.223,scale:.282,
    lower:{single:[.294,0,.084,-.119],pairs:[[.11,.173,.027,-.179],[-.067,.363,.027,-.179]]},
    upper:{single:[.115,0,.303,.467],pairs:[[.218,.173,.211,.455],[.031,.363,.201,.357]]}},
  heavyheli:{length:.266,scale:.407,
    // The simulator numbers the tiltrotor's starboard launcher first.
    lower:{single:[.327,0,.052,-.115],pairs:[[.05,-.211,.162,-.097]]},
    // Single centreline dorsal station, or a mount atop each rotor hub.
    upper:{single:[-.093,0,.203,.512],pairs:[[.069,-.334,.213,.505]]}},
}
export interface FlightStation {
  x:number; y:number; z:number; length:number; scale:number
  rootY:number; top:boolean; fixed:boolean
}
export function flightStation(id:string,i:number,count:number,top=false,fixed=false):FlightStation{
  const rig=stations[id],deck=top?rig.upper:rig.lower
  const single=count%2===1 && i===count-1
  const [x,lateral,rootY,y]=single?deck.single:deck.pairs[Math.floor(i/2)]??deck.single
  return {x,y,z:single?0:i%2?lateral:-lateral,rootY,top,fixed,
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
    ordered.forEach((slot,i)=>{
      const mod=arms[slot]
      const rack=flightStation(id,i,ordered.length,top,mod.projectile==='arc'&&!!mod.resupply)
      // Fixed bays return into the keel or the thick wing root. The
      // deeper traversing gun seats would hang them in open air.
      if(rack.fixed)switch(id){
        case 'deltawing':rack.x=rack.z?-.094:.021;rack.y=rack.z?.083:.067;break
        case 'bomberhull':rack.x=rack.z?-.051:.091;rack.y=-.038;break
        case 'stratobomber':rack.x=rack.z?.021:.043;rack.y=rack.z?.066:.048;break
        case 'strategic':rack.x=rack.z?.021:.073;rack.y=rack.z?.079:.046;break
        case 'superfortress':rack.x=rack.z?rack.x:.118;rack.y=rack.z?-.026:.039;break
      }
      // The two-row launcher has its own downward fork. Leave room for
      // the rear of the cassette at full depression without suspending
      // it a second time from a full-length cannon pylon.
      if(!top&&(mod.id==='rockets'||mod.id==='swarm')){
        if(id==='gunship')rack.y=rack.z?-.075:-.064
        if(id==='heavyheli')rack.y=rack.z?-.06:-.068
      }
      result[slot]=rack
    })
  }
  return result
}

// This fork turns with the train joint. Aiming and recoil share the cross
// pin's exact centre, so a full yaw cycle cannot swing a pod off its shoe.
export function flightBearing(station:FlightStation,height:number,breadth:number,far:boolean,drop=0){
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
  if(drop>0){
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
  pin('steel',new T.CylinderGeometry(r*.28,r*.28,r*1.8,n),0).rotation.x=Math.PI/2
  for(const d of [-1,1]){
    const z=d*r*.89
    pin('armor',new T.BoxGeometry(r*1.09,y*1.15,r*.29),y*.53,z)
    if(!far){
      pin('recess',new T.CylinderGeometry(r*.52,r*.52,r*.18,n),0,z*1.10).rotation.x=Math.PI/2
      pin('steel',new T.CylinderGeometry(r*.13,r*.13,r*.09,8),0,z*1.36).rotation.x=Math.PI/2
    }
    pin('steel',new T.CylinderGeometry(r*.42,r*.42,r*.45,n),0,z).rotation.x=Math.PI/2
    if(!far)pin('trim',new T.CylinderGeometry(r*.218,r*.218,r*.12,8),0,z*1.24).rotation.x=Math.PI/2
  }
  return group
}
