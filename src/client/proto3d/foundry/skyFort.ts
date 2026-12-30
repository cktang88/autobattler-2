import type {AirframeTools,FlightStation} from './aviation.ts'
import type {Frame,Point} from './hulls.ts'
import {aircraftSkin,flightHinge} from './aircraftSkin.ts'

// High-bypass module in airframe space. Both axes of the intake are
// independent, since span and deck height scale differently. The spinner
// and inlet guides are well inside the lip, leaving its throat open.
function intake(t:AirframeTools,far:boolean,s:number,x:number,y:number,z:number,r:number,h:number){
  const {pod,jacket,shaft}=aircraftSkin(t,far)
  const row=(q:number,k:number):Frame=>[x+q*r,y-h*k,y+h*k,r*k,z]
  const p=(q:number,k:number,a:number):Point=>[x+q*r,y+h*k*Math.cos(a),z+r*k*Math.sin(a)]
  const casework:Frame[]=[row(-.94,1.088),row(-.56,1.051),row(-.186,1.038),row(-.037,1.013),row(0,.956)]
  const liner:Frame[]=[row(-.81,.784),row(-.291,.817),row(-.077,.84),row(0,.89)]
  jacket('armor',casework,-Math.PI,Math.PI,s,.002,.94)
  jacket('recess',liner,-Math.PI,Math.PI,s,.002,.94)
  jacket('steel',[row(-.013,.858),row(.029,.903),row(.024,.963),row(-.019,1.008)],
    -Math.PI,Math.PI,s,.002,.94)
  pod('recess',[row(-.831,.844),row(-.723,.844)],s,.93,far?9:20)
  pod('steel',[row(-.741,.347),row(-.41,.278),row(-.178,.166),row(-.109,.033)],s,.94,far?7:16)
  if(far)return
  jacket('trim',[row(-.072,1.024),row(-.02,1.021),row(.013,.999)],
    -Math.PI,Math.PI,s,.003,.94)
  jacket('recess',[row(-.409,1.046),row(-.356,1.045)],-Math.PI,Math.PI,s,.003,.94)
  // The inlet struts stay still in front of the rotating first stage.
  // Inboard and outboard engines have opposite rotation on each wing.
  flightHinge(t,'spin','yz',y,s*z,s*(z>.3?-2:2)*Math.PI,rotor=>{
    const edge=(u:number,k:number,a:number):Point=>[x+r*u,y+r*k*Math.cos(a),z+r*k*Math.sin(a)]
    for(let j=0;j<17;j++){
      const a=j*Math.PI*2/17
      const vane=(k:number,b:number):Point[]=>[edge(-.715,k,b),edge(-.713,k,b+.079),
        edge(-.463,k,b+.309),edge(-.46,k,b+.24)]
      rotor.shell('steel',[vane(.274,a),vane(.623,a+.057),vane(.767,a+.114)],s)
    }
  })
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+.31
    shaft('steel',p(-.316,.211,a),p(-.28,.843,a+.076),.0033,s,7)
    const segment=[row(-.818,1.093),row(-.546,1.083),row(-.239,1.048)]
    jacket('steel',segment,a-.067,a+.067,s,.004,.94)
  }
}

// The pressure hull is a double-deck aircraft, not a single cockpit
// scaled to fill the whole cabin. Windows on the lower gallery flank the
// projecting observation bridge. The main spar runs through its roof.
function bridge(t:AirframeTools,far:boolean){
  const {disc,loft}=t
  const {pod,jacket,greenhouse,lens,shaft}=aircraftSkin(t,far)
  const keel:Frame[]=[[-.491,.126,.196,.022],[-.405,.088,.238,.049],
    [-.26,.054,.27,.067],[-.114,.033,.302,.077],[.068,.029,.318,.085],
    [.249,.026,.294,.087],[.379,.056,.254,.094],[.451,.094,.213,.08],
    [.502,.126,.183,.038],[.518,.143,.165,.015]]
  pod('steel',keel,1,.64)
  jacket('armor',keel.slice(1,8),-.952,.952,1,.004,.64)
  jacket('armor',keel.slice(1,8),1.845,4.438,1,.004,.64)
  const flight:Frame[]=[[-.293,.201,.278,.023],[-.174,.216,.32,.046],
    [.014,.24,.353,.051],[.151,.246,.368,.061],[.286,.233,.359,.069],
    [.362,.214,.323,.081],[.434,.173,.267,.07],[.472,.16,.229,.056]]
  pod('armor',flight,1,.68,far?8:18)
  jacket('steel',flight.slice(1,6),-.693,.693,1,.005,.68)
  greenhouse([[.267,.292,.347,.063],[.309,.271,.357,.073],[.347,.255,.341,.079],
    [.388,.237,.317,.077],[.419,.216,.286,.072],[.461,.2,.249,.053],
    [.477,.193,.225,.034]],[1,3,4,5],true)
  const cap:Frame[]=[[.164,.297,.367,.038],[.261,.317,.376,.061],
    [.318,.33,.372,.074],[.364,.316,.35,.066],[.396,.304,.319,.048]]
  pod('armor',cap,1,.71,far?6:16)
  jacket('steel',cap.slice(2),-1.147,1.147,1,.003,.71)
  const radome:Frame[]=[[.424,.104,.196,.077],[.462,.103,.21,.076],
    [.5,.123,.196,.049],[.522,.14,.18,.024],[.528,.153,.168,.007]]
  pod('steel',radome,1,.75,far?6:18)
  jacket('armor',radome.slice(1),-1.687,1.687,1,.003,.75)
  if(!far){
    jacket('recess',[[.454,.103,.204,.077],[.46,.103,.208,.076]],-2.761,2.788,1,.005,.75)
    jacket('armor',cap.slice(2),-.81,.81,1,.006,.71)
    // Pilot hatch, refuelling socket and the upper row of air brakes.
    const canoe:Frame[]=[[-.232,.254,.304,.017],[-.159,.274,.338,.028],
      [-.044,.29,.372,.035],[.041,.34,.371,.031],[.074,.351,.366,.009]]
    pod('steel',canoe,1,.62,14)
    jacket('armor',canoe,-1.037,1.179,1,.005,.62)
    cooler(t,1,canoe.slice(2,4),6)
    // A flush refuelling receptacle between two walkway rails behind
    // the pilot hatch. Leave the forward deck clear of the dorsal race.
    disc('steel',.276,.368,0,.032,.012,28)
    disc('recess',.276,.377,0,.027,.006,28)
    disc('trim',.276,.382,0,.019,.003,24)
    disc('steel',.276,.384,0,.016,.003,24)
    const hatch:Frame[]=[[.304,.349,.381,.031],[.318,.35,.383,.049],
      [.346,.334,.372,.05],[.359,.325,.362,.037]]
    pod('steel',hatch,1,.48,14)
    jacket('armor',hatch.slice(1),-1.08,1.08,1,.004,.48)
    for(const s of [-1,1]){
      shaft('steel',[.238,.369,.041],[.313,.375,.052],.005,s)
      shaft('trim',[.242,.372,.041],[.265,.375,.045],.002,s)
      shaft('steel',[.325,.373,.049],[.34,.368,.049],.006,s)
    }
    // Protected belly optics aft of the lower crew deck.
    disc('steel',.401,.036,0,.046,.067,20)
    disc('trim',.401,.033,0,.043,.007,20)
    pod('steel',[[.365,.021,.067,.018],[.397,.008,.057,.041],
      [.429,.014,.054,.029],[.443,.025,.044,.022]],1,.63,14)
    lens(.436,.034,.009,.012)
    lens(.435,.034,-.013,.007,1,true)
  }
  for(const s of [-1,1]){
    const rail:Frame[]=[[-.374,.123,.224,.014,.052],[-.194,.099,.239,.022,.065],
      [-.039,.083,.254,.025,.075],[.164,.096,.257,.021,.087],
      [.297,.112,.241,.018,.091],[.396,.115,.223,.019,.086],[.459,.131,.204,.011,.075]]
    pod('steel',rail,s,.53,far?6:12)
    jacket('armor',rail.slice(0,5),.472,1.353,s,.004,.53)
    if(far)continue
    jacket('team',rail.slice(3,6),1.822,2.143,s,.004,.53)
    // Side gangway windows and the projecting armoured brow.
    const glass:Frame[]=[[.298,.184,.221,.007,.101],[.368,.178,.219,.008,.105],
      [.416,.165,.211,.008,.095],[.454,.16,.202,.006,.086]]
    pod('glass',glass,s,.53,10)
    for(let j=0;j<6;j++){
      const x=.307+.027*j,z=j<3?.11+j*.001:.111-.0057*(j-2)
      const h=.218-.0028*j
      shaft('steel',[x,h-.041,z],[x+.008,h+.004,z],.003,s,7)
      if(j===2)lens(x+.018,h-.037,z,.004,s)
    }
    loft('armor',[[.283,.21,.237,.013,.094],[.362,.214,.239,.015,.104],
      [.432,.2,.217,.013,.092],[.468,.193,.211,.007,.073]],s,.23)
    // Pressure gallery under a continuous eave. The small panes give
    // the cabin a scale cue beside the much larger flight deck.
    const eave:Frame[]=[[-.008,.264,.305,.007,.047],[.052,.259,.322,.013,.054],
      [.163,.263,.33,.014,.063],[.227,.261,.325,.014,.071],[.268,.262,.304,.008,.073]]
    pod('steel',eave,s,.6,14)
    jacket('glass',eave.slice(1,4),.695,1.766,s,.004,.6)
    jacket('armor',eave,-.248,.633,s,.006,.6)
    for(let i=0;i<6;i++){
      const x=.052+i*.035,z=.068+i*.0036
      shaft('steel',[x,.286,z],[x+.005,.326,z],.0037,s,7)
    }
    shaft('steel',[.351,.163,.106],[.413,.157,.096],.003,s)
    shaft('trim',[.38,.158,.103],[.436,.155,.092],.002,s)
  }
}

// A low recessed bank of exhaust shutters whose lips follow the changing
// roof crown. Conformal covers on either side allow removal of the fans.
function cooler(t:AirframeTools,s:number,rows:Frame[],count:number){
  const {jacket,shaft}=aircraftSkin(t,false)
  const [a,b]=rows
  const at=(u:number):Frame=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,
    a[2]+(b[2]-a[2])*u,a[3]+(b[3]-a[3])*u,a[4]]
  jacket('steel',rows,-.61,.61,s,.005,.61)
  jacket('recess',[at(.057),at(.947)],-.514,.514,s,.006,.61)
  for(let i=0;i<count;i++){
    const q=.093+.82*i/count
    const lo=at(q),hi=at(q+.441/count)
    lo[2]+=.001
    hi[2]+=.004
    // Pleated shutters on each of the four bypass ducts open under
    // thrust. The central unit is linked to the ordnance conveyor.
    flightHinge(t,count===6?'charge':'vent','xy',lo[0],lo[2]+.007,.694,part=>
      aircraftSkin(part,false).jacket('steel',[lo,hi],-.488,.488,s,.007,.61))
  }
  for(const side of [-1,1]){
    const pin=([x,,y,r,z=0]:Frame):Point=>[x,y-.004,z+side*r*.83]
    shaft('steel',pin(at(.12)),pin(at(.85)),.004,s,7)
  }
}

// The inboard pair supply lift at low speed. The shorter, slimmer outer
// engines sit well aft of the forward spar and leave a broad shoulder
// of exposed wing. Both types share the same armoured magazine keel.
function engine(t:AirframeTools,far:boolean,s:number,outer:boolean){
  const {disc}=t
  const {pod,jacket,shaft,nozzle,wheelWell}=aircraftSkin(t,far)
  const z=outer?.363:.173, x=outer?-.067:.11, y=outer?.132:.149
  const r=outer?.046:.064,h=outer?.062:.086
  const inlet=outer?.057:.29
  const rear=outer?-.43:-.446
  const nose=inlet-x
  const duct:Frame[]=[[rear+.036,y-h*.74,y+h*.74,r*.89,z],
    [rear+.112,.044,y+h*1.09,r*1.09,z],
    [x-.193,-.005,y+h*1.12,r*1.21,z],
    [x-.083,-.028,y+h*1.27,r*1.27,z],
    [x+nose*.11,-.034,y+h*1.282,r*1.266,z],
    [x+nose*.416,-.017,y+h*1.26,r*1.201,z],
    [inlet-r*1.32,.047,y+h*1.17,r*1.09,z],
    [inlet-r*.83,y-h*1.06,y+h*1.07,r*1.074,z]]
  pod('steel',duct,s,.65,far?8:20)
  jacket('armor',duct.slice(1,6),-1.127,1.016,s,.005,.65)
  jacket('armor',duct.slice(2,7),1.917,3.577,s,.004,.65)
  intake(t,far,s,inlet,y,z,r,h)
  nozzle(rear,y,z,r*.88,h*.79,s,false,'load')
  const scoop:Frame[]=[[rear+.09,y+.017,y+h*1.053,.017,z],
    [x-.174,y+.032,y+h*1.29,r*.61,z],
    [x-.065,y+.032,y+h*1.476,r*.67,z],
    [x+.022,y+.04,y+h*1.524,r*.612,z],
    [x+nose*.477,y+.032,y+h*1.337,r*.495,z],
    [inlet-r*.956,y+.029,y+h*1.072,r*.313,z]]
  pod('steel',scoop,s,.61,far?6:14)
  jacket('armor',scoop.slice(0,5),-.86,1.092,s,.004,.61)
  jacket('team',scoop.slice(1,4),.739,1.13,s,.006,.61)
  // Close the gear in a blister on the outboard side of every bay.
  const knee=z+r*.86
  wheelWell([[x-.207,.073,.142,.016,knee],[x-.128,.028,.143,r*.432,knee],
    [x-.028,.015,.131,r*.492,knee],[x+nose*.26,.031,.128,r*.425,knee],
    [x+nose*.488,.068,.139,r*.183,knee]],s)
  if(far)return
  cooler(t,s,scoop.slice(1,3),outer?5:7)
  jacket('steel',scoop.slice(2,4),-.63,.63,s,.006,.61)
  jacket('armor',scoop.slice(2,4),-.58,.58,s,.008,.61)
  for(const j of [1,2,5,6]){
    const [at,b,top,rad]=duct[j]
    const ring:Frame[]=[[at-.004,b,top,rad,z],[at+.004,b,top,rad,z]]
    jacket('steel',ring,.149,1.437,s,.006,.65)
    jacket('trim',ring,.38,.526,s,.008,.65)
  }
  // A swept inspection channel follows the outer wall and tapers
  // behind the gear blister. Recess the coolant lines under its sill.
  const lip=z+r*1.228
  const sill:Frame[]=[[x-.212,.096,.123,.005,lip-.015],[x-.156,.068,.128,.013,lip],
    [x-.059,.049,.121,.016,lip+.002],[x+nose*.298,.061,.107,.014,lip],
    [x+nose*.49,.085,.103,.006,lip-.006]]
  pod('steel',sill,s,.63,12)
  jacket('armor',sill.slice(1),1.903,2.892,s,.004,.63)
  jacket('recess',sill.slice(1,4),1.059,1.841,s,.003,.63)
  for(const [i,j] of [[1,2],[2,3]]){
    const pipe=([x,y,h,r,z=0]:Frame):Point=>[x,y*.38+h*.62,z+r+.004]
    shaft('steel',pipe(sill[i]),pipe(sill[j]),.004,s,8)
  }
  shaft('trim',[x-.089,.1,lip+.021],[x-.062,.094,lip+.021],.002,s,7)
  const roof=y+h*1.34
  for(const d of [-1,1]){
    const rail=z+d*r*.719
    shaft('steel',[x-.187,y+h*.96,rail],[x-.034,roof-.014,rail],.007,s)
    shaft('trim',[x-.179,y+h*1.009,rail],[x-.128,y+h*1.118,rail],.003,s)
    disc('steel',x-.065,roof-.024,rail,.008,.014,10,s)
  }
}

export function skyFort(t:AirframeTools,far:boolean,racks:readonly FlightStation[]){
  const {disc}=t
  const {pod,jacket,foil,rudder,shaft,lens}=aircraftSkin(t,far)
  bridge(t,far)
  for(const s of [-1,1]){
    // A continuous high cranked wing, stepped aft at the outboard
    // generators. The inner and outer engines have clear through-flow.
    foil([[.045,-.144,.411,.197,.099],[.111,-.172,.251,.19,.079],
      [.223,-.227,.184,.185,.066],[.279,-.199,.12,.191,.054,.017],
      [.341,-.249,.009,.184,.052,.022],[.404,-.296,-.063,.169,.047,.028],
      [.45,-.333,-.117,.164,.033,.023],[.484,-.389,-.195,.18,.019,.019],
      [.501,-.428,-.267,.253,.011,.012]],s,'main',[.656,.743])
    // Upper aft stabiliser with active rudders on the twin boom tips.
    foil([[.027,-.506,-.339,.217,.026],[.134,-.483,-.324,.242,.023],
      [.219,-.472,-.356,.241,.021],[.257,-.466,-.379,.256,.014],
      [.294,-.465,-.419,.268,.008]],s,'tail',undefined,[1,3,'travel',-.235])
    rudder([[.221,-.456,-.208,.197,.018],[.269,-.48,-.296,.21,.015],
      [.344,-.516,-.379,.235,.011],[.367,-.521,-.409,.24,.008]],s)
    engine(t,far,s,false)
    engine(t,far,s,true)
    const stabilizer:Frame[]=[[-.493,.228,.26,.008,.196],[-.428,.181,.279,.029,.19],
      [-.313,.157,.287,.033,.187],[-.194,.19,.271,.017,.184]]
    pod('steel',stabilizer,s,.63,far?6:14)
    jacket('armor',stabilizer.slice(0,3),-.628,1.697,s,.006,.63)
    if(!far){
      const strap:Frame[]=[[-.253,.171,.209,.009,.287],[-.172,.162,.235,.027,.286],
        [-.034,.164,.245,.028,.282],[.073,.162,.229,.023,.277],[.164,.15,.199,.007,.25]]
      pod('steel',strap,s,.6,12)
      jacket('armor',strap,-.638,1.016,s,.005,.6)
      jacket('team',strap.slice(1,3),-.19,.359,s,.011,.6)
      disc('recess',-.046,.244,.281,.016,.008,16,s)
      disc('steel',-.046,.251,.281,.012,.005,16,s)
      disc('trim',-.046,.254,.281,.005,.004,10,s)
      shaft('steel',[-.168,.213,.301],[-.028,.232,.3],.008,s)
      shaft('trim',[-.196,.201,.3],[-.139,.219,.3],.005,s)
      const antenna:Frame[]=[[-.447,.21,.236,.005,.5],[-.398,.205,.25,.011,.498],
        [-.308,.201,.241,.01,.494],[-.261,.209,.228,.004,.493]]
      pod('steel',antenna,s,.67,12)
      jacket('armor',antenna,-1.21,.681,s,.004,.67)
      jacket('team',antenna.slice(1,3),.823,1.472,s,.005,.67)
      lens(-.259,.221,.494,.007,s,true)
    }
  }
  // The lower fairing carries the magazine bulkheads into the engine
  // pod. Keep its floor above the fins and forward lip below the fan.
  for(const {x,z,top,fixed} of racks){
    if(top||!z)continue
    const s=Math.sign(z)
    if(fixed){
      const at=Math.abs(z)
      const pannier:Frame[]=[[x-.173,.056,.123,.017,at],[x-.121,-.009,.11,.03,at],
        [x-.082,-.028,.089,.039,at],[x+.034,-.037,.062,.044,at],
        [x+.156,-.039,.051,.043,at],[x+.217,-.021,.046,.04,at],
        [x+.257,.001,.032,.023,at],[x+.27,.015,.028,.009,at]]
      pod('steel',pannier,s,.63,far?8:16)
      if(!far){
        jacket('armor',pannier.slice(1,7),1.017,2.374,s,.005,.63)
        jacket('armor',pannier.slice(4),-.858,.854,s,.004,.63)
        shaft('steel',[x-.109,.009,at+.032],[x+.13,.005,at+.045],.005,s,8)
        shaft('trim',[x+.137,.005,at+.045],[x+.19,.011,at+.041],.003,s,8)
      }
      continue
    }
    // Extra longitudinal cheeks surround the heavy cannon race.
    for(const hand of [-1,1]){
      const at=Math.abs(z)+.037*hand
      const cheek:Frame[]=[[x-.175,.015,.068,.012,at],[x-.108,-.024,.055,.028,at],
        [x-.031,-.077,.033,.023,at],[x+.039,-.069,.029,.028,at],
        [x+.117,-.009,.058,.026,at],[x+.159,.034,.083,.01,at]]
      pod('steel',cheek,s,.57,far?6:14)
      if(!far){
        jacket('armor',cheek.slice(1),2.092,3.122,s,.007,.57)
        shaft('trim',[x-.097,-.014,at+.021],[x-.033,-.052,at+.019],.005,s)
      }
    }
  }
}
