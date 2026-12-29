import type {AirframeTools,FlightStation} from './aviation.ts'
import type {Frame,Point,Surface} from './hulls.ts'
import {aircraftSkin} from './aircraftSkin.ts'

// High-bypass module in airframe space. Both axes of the intake are
// independent, since span and deck height scale differently. The spinner
// and inlet guides are well inside the lip, leaving its throat open.
function intake(t:AirframeTools,far:boolean,s:number,x:number,y:number,z:number,r:number,h:number){
  const {shell}=t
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
  for(let j=0;j<17;j++){
    const a=j*Math.PI*2/17
    const vane=(k:number,b:number):Point[]=>[p(-.715,k,b),p(-.713,k,b+.079),
      p(-.463,k,b+.309),p(-.46,k,b+.24)]
    shell('steel',[vane(.274,a),vane(.623,a+.057),vane(.844,a+.114)],s)
  }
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
  const {disc,loft,grille}=t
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
    grille(.008,.374,0,.071,.045,1)
    for(const x of [.137,.201,.28]){
      const y=x>.24?.376:x>.19?.371:.367
      disc('steel',x,y-.007,0,.023,.011,18)
      disc('recess',x,y+.002,0,.018,.004,18)
      disc('armor',x,y+.005,0,.015,.004,16)
      disc('trim',x+.008,y+.008,0,.0025,.002,8)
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
    for(const x of [.079,.143,.215]){
      const z=x<.1?.056:.067
      pod('steel',[[x-.029,.27,.325,.009,z],[x-.008,.264,.344,.014,z],
        [x+.026,.263,.32,.012,z]],s,.59,10)
      shaft('trim',[x-.019,.319,z+.011],[x+.011,.321,z+.015],.003,s,7)
    }
    shaft('steel',[.351,.163,.106],[.413,.157,.096],.003,s)
    shaft('trim',[.38,.158,.103],[.436,.155,.092],.002,s)
  }
}

// The inner pair carry high thrust at low airspeed. The staggered outer
// pair share the armoured magazine plan but use a smaller bypass stage
// and bolt to the spar further aft. Every mount seats on a structural rib.
function engine(t:AirframeTools,far:boolean,s:number,outer:boolean){
  const {disc,grille}=t
  const {pod,jacket,shaft,nozzle,wheelWell}=aircraftSkin(t,far)
  const z=outer?.363:.173, x=outer?-.067:.11, y=outer?.14:.165
  const r=outer?.059:.066,h=outer?.079:.092
  const inlet=outer?.193:.358
  const rear=outer?-.4:-.458
  const duct:Frame[]=[[rear+.036,y-h*.74,y+h*.74,r*.89,z],
    [rear+.112,.044,y+h*1.09,r*1.09,z],
    [x-.193,-.005,y+h*1.12,r*1.21,z],
    [x-.083,-.028,y+h*1.27,r*1.27,z],
    [x+.034,-.034,y+h*1.282,r*1.266,z],
    [x+.114,-.017,y+h*1.26,r*1.201,z],
    [inlet-.084,.047,y+h*1.17,r*1.09,z],
    [inlet-.054,y-h*1.06,y+h*1.07,r*1.074,z]]
  pod('steel',duct,s,.65,far?8:20)
  jacket('armor',duct.slice(1,6),-1.127,1.016,s,.005,.65)
  jacket('armor',duct.slice(2,7),1.917,3.577,s,.004,.65)
  intake(t,far,s,inlet,y,z,r,h)
  nozzle(rear,y,z,r*.88,h*.79,s)
  const scoop:Frame[]=[[rear+.09,y+.017,y+h*1.053,.017,z],
    [x-.174,y+.032,y+h*1.29,.041,z],
    [x-.065,y+.032,y+h*1.476,.043,z],
    [x+.053,y+.048,y+h*1.524,.038,z],
    [x+.137,y+.042,y+h*1.337,.026,z],
    [inlet-.063,y+.039,y+h*1.072,.016,z]]
  pod('steel',scoop,s,.61,far?6:14)
  jacket('armor',scoop.slice(0,4),-.86,1.092,s,.004,.61)
  jacket('team',scoop.slice(2,4),.081,.603,s,.006,.61)
  // Close the gear in a blister on the outboard side of every bay.
  const knee=z+r*.86
  wheelWell([[x-.207,.073,.142,.016,knee],[x-.128,.028,.158,.03,knee],
    [x-.028,.015,.147,.033,knee],[x+.072,.031,.146,.029,knee],
    [x+.127,.068,.155,.017,knee]],s)
  if(far)return
  const high=y+h*1.518
  grille(x+.011,high+.006,z,.072,.05,s)
  jacket('recess',scoop.slice(1,3),-.476,.556,s,.009,.61)
  for(let j=0;j<5;j++){
    const f=j*.18,a=x-.164+f*.11,level=y+h*(1.298+f*.186)
    shaft('steel',[a,level+.01,z-.027],[a,level+.01,z+.027],.005,s,7)
  }
  for(const j of [1,2,5,6]){
    const [at,b,top,rad]=duct[j]
    const ring:Frame[]=[[at-.006,b,top,rad,z],[at+.006,b,top,rad,z]]
    jacket('steel',ring,.149,2.526,s,.008,.65)
    jacket('trim',ring,.38,.526,s,.01,.65)
  }
  // Access walkway, coolant return and the aft inspection panel.
  const lip=z+r*1.218
  shaft('steel',[x-.171,.116,lip],[x+.11,.106,lip],.009,s)
  shaft('trim',[x-.164,.109,lip+.006],[x-.034,.105,lip+.008],.004,s)
  for(let j=0;j<4;j++){
    const at=x-.147+.061*j
    shaft('steel',[at,.09,lip],[at,.144,lip+.007],.006,s)
    shaft('trim',[at,.122,lip+.004],[at,.122,lip+.012],.004,s,7)
  }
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
    foil([[.045,-.196,.367,.187,.103],[.111,-.219,.259,.184,.087],
      [.223,-.256,.19,.177,.073],[.279,-.243,.128,.179,.069,.021],
      [.341,-.264,.076,.164,.065,.029],[.409,-.303,.008,.153,.059,.021],
      [.451,-.346,-.069,.151,.045,.02],[.491,-.383,-.149,.156,.022,.017],
      [.505,-.402,-.196,.215,.009,.011]],s,'main',[.638,.782])
    // Upper aft stabiliser with active rudders on the twin boom tips.
    foil([[.027,-.498,-.301,.217,.026],[.134,-.471,-.287,.242,.023],
      [.219,-.463,-.306,.241,.021],[.283,-.461,-.344,.26,.014],
      [.341,-.453,-.395,.292,.008]],s,'tail')
    rudder([[.221,-.456,-.25,.197,.018],[.269,-.48,-.329,.21,.015],
      [.344,-.507,-.411,.235,.011],[.367,-.508,-.438,.24,.008]],s)
    engine(t,far,s,false)
    engine(t,far,s,true)
    const stabilizer:Frame[]=[[-.493,.228,.26,.008,.196],[-.428,.181,.279,.029,.19],
      [-.313,.157,.287,.033,.187],[-.194,.19,.271,.017,.184]]
    pod('steel',stabilizer,s,.63,far?6:14)
    jacket('armor',stabilizer.slice(0,3),-.628,1.697,s,.006,.63)
    if(!far){
      const strap:Frame[]=[[-.253,.171,.214,.009,.287],[-.172,.162,.248,.027,.286],
        [-.034,.164,.26,.028,.282],[.073,.162,.247,.023,.277],[.164,.15,.199,.007,.25]]
      pod('steel',strap,s,.6,12)
      jacket('armor',strap,-.638,1.016,s,.005,.6)
      jacket('team',strap.slice(1,3),-.19,.359,s,.011,.6)
      disc('recess',-.046,.259,.281,.016,.008,16,s)
      disc('steel',-.046,.266,.281,.012,.005,16,s)
      disc('trim',-.046,.269,.281,.005,.004,10,s)
      shaft('steel',[-.168,.227,.301],[-.028,.247,.3],.008,s)
      shaft('trim',[-.196,.214,.3],[-.139,.233,.3],.005,s)
      const antenna:Frame[]=[[-.407,.195,.225,.007,.502],[-.338,.179,.242,.016,.498],
        [-.244,.174,.236,.017,.496],[-.174,.166,.201,.006,.494]]
      pod('steel',antenna,s,.67,12)
      jacket('armor',antenna,-1.21,.681,s,.004,.67)
      jacket('team',antenna.slice(1,3),.823,2.086,s,.005,.67)
      lens(-.172,.182,.494,.007,s,true)
    }
  }
  // Extra longitudinal cheeks surround the heavy cannon race. Leave
  // the corresponding cradle open on aircraft carrying gravity stores.
  for(const {x,z,top,fixed} of racks){
    if(top||fixed||!z)continue
    const s=Math.sign(z)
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
