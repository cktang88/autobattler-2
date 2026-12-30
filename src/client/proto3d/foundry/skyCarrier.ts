import type {Tooling} from './platforms.ts'
import type {Frame,Point} from './hulls.ts'
import {aircraftSkin} from './aircraftSkin.ts'
import {carrierDucts,liftDuct} from './impeller.ts'
import {shipTools} from './liftShips.ts'

const aspect=4.4/6.55

// The shield coils feed into the flanks of a recessed director. A compact
// search array sits inside the ring, ahead of the two anti-air seats.
function director(t:Tooling,far:boolean){
  const {drum,ring}=shipTools(t,far,aspect)
  const x=.031
  drum('steel',x,0,[[.136,.184],[.199,.164],[.214,.129]])
  drum('recess',x,0,[[.206,.15],[.219,.137]])
  drum('glass',x,0,[[.217,.069],[.242,.064],[.254,.035]])
  ring('armor',x,0,[[.142,.207],[.169,.173],[.18,.174],[.172,.204],[.147,.224]])
  if(far)return
  ring('steel',x,0,[[.07,.214],[.081,.211],[.081,.222],[.069,.239]])
  ring('trim',x,0,[[.064,.226],[.074,.221],[.072,.226],[.068,.233]])
  drum('armor',x,0,[[.245,.056],[.252,.047],[.259,.021]])
  drum('steel',x,0,[[.254,.026],[.261,.021],[.262,.017]])
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4
    ring('steel',x,0,[[.09,.21],[.137,.206],[.135,.223],[.126,.232],[.096,.235],[.089,.229]],
      1,a+.027,a+.758,5)
    ring('armor',x,0,[[.106,.222],[.13,.224],[.128,.235],[.119,.241],[.104,.236]],
      1,a+.069,a+.714,5)
    ring('brass',x,0,[[.089,.218],[.1,.225],[.097,.233],[.089,.23]],
      1,a+.086,a+.684,4)
    for(const d of [.049,.739]){
      const X=x+.154*aspect*Math.cos(a+d),Z=.154*Math.sin(a+d)
      drum('steel',X,Z,[[.208,.008],[.22,.008],[.224,.006]],1,7)
      drum('trim',X,Z,[[.223,.004],[.225,.003]],1,6)
    }
  }
}

function command(t:Tooling,far:boolean){
  const {pod,jacket,greenhouse,shaft,lens}=aircraftSkin(t,far)
  const {drum,array,conduit,ring}=shipTools(t,far,aspect)
  const {grille}=t
  // Ventral weapons load through the centre spars. Only the crescent
  // of the observation gallery projects past their deck in elevation.
  const keel:Frame[]=[[-.494,-.011,.104,.073],[-.421,-.064,.173,.151],
    [-.287,-.069,.193,.195],[-.157,-.092,.197,.217],
    [.035,-.126,.174,.211],[.128,-.101,.163,.174],[.202,-.053,.119,.119],
    [.269,-.003,.097,.066],[.303,.032,.071,.022]]
  pod('steel',keel,1,.62)
  jacket('armor',keel.slice(1,5),-.955,.955,1,.005,.62)
  jacket('armor',keel.slice(2,7),2.184,4.106,1,.005,.62)
  // The matching lower shield face protects the airspace below the
  // ship. The six radial panels have separate power and coolant feeds.
  drum('steel',-.249,0,[[-.109,.091],[-.081,.122],[-.032,.134]])
  drum('recess',-.249,0,[[-.116,.079],[-.104,.083]])
  drum('glass',-.249,0,[[-.122,.042],[-.114,.045]])
  if(!far){
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      ring('armor',-.249,0,[[.051,-.111],[.066,-.12],[.091,-.115],[.105,-.082],[.071,-.074]],1,a+.041,a+.999,4)
    }
  }
  const citadel:Frame[]=[[-.449,.082,.13,.078],[-.36,.112,.209,.124],
    [-.236,.151,.244,.149],[-.141,.178,.232,.136],[-.052,.154,.188,.082]]
  pod('armor',citadel,1,.64,far?8:18)
  jacket('steel',citadel.slice(1,4),-.599,.599,1,.006,.64)
  if(!far){
    const spine:Frame[]=[[-.365,.158,.205,.031],[-.326,.181,.246,.079],
      [-.237,.174,.247,.075],[-.195,.181,.233,.044]]
    pod('steel',spine,1,.51,12)
    grille(-.283,.246,0,.084,.116,1)
    for(const x of [-.219,-.165]){
      drum('steel',x,0,[[.225,.031],[.248,.031],[.254,.026]],1,16)
      drum('trim',x,0,[[.253,.022],[.255,.021]],1,16)
      drum('armor',x,0,[[.254,.018],[.259,.017]],1,16)
    }
  }
  director(t,far)
  const gallery:Frame[]=[[.093,.096,.142,.113],[.137,.081,.157,.127],
    [.188,.069,.165,.129],[.224,.052,.14,.108],[.257,.043,.109,.077],[.271,.048,.083,.064]]
  pod('steel',gallery,1,.68,far?6:14)
  greenhouse([[.14,.117,.151,.084],[.182,.088,.161,.127],
    [.215,.079,.147,.118],[.244,.071,.128,.106],[.268,.059,.105,.082],
    [.275,.055,.092,.072]],[1,2,4],true)
  const brow:Frame[]=[[.105,.134,.178,.064],[.163,.13,.191,.114],
    [.21,.144,.183,.134],[.249,.105,.144,.116],[.273,.098,.118,.085]]
  pod('armor',brow,1,.63,far?7:14)
  jacket('steel',brow.slice(2),-.619,.619,1,.006,.63)
  const canopy:Frame[]=[[.209,.082,.122,.121],[.259,.059,.121,.117],
    [.278,.064,.103,.098],[.288,.062,.098,.078]]
  pod('glass',canopy,1,.47,far?6:12)
  jacket('armor',canopy,-1.014,1.014,1,.005,.47)
  if(!far){
    for(let i=-4;i<=4;i++){
      const z=i*.016
      shaft('steel',[.287,.059,z],[.29,.104,z],.003)
    }
    for(const k of [-1,1]){
      lens(.286,.047,.021,.009,k,true)
      drum('steel',.196,.056,[[.167,.014],[.187,.014],[.191,.008]],k,12)
    }
  }
  for(const s of [-1,1]){
    const channel:Frame[]=[[-.448,-.041,.051,.016,.093],[-.352,-.079,.056,.043,.119],
      [-.251,-.102,.036,.049,.142],[-.148,-.119,.039,.041,.16],
      [-.065,-.087,.018,.029,.154]]
    pod('steel',channel,s,.62,far?6:12)
    if(!far){
      jacket('armor',channel.slice(1,4),1.849,3.472,s,.006,.62)
      conduit([[-.376,-.044,.148],[-.273,-.092,.179],[-.183,-.104,.193],[-.08,-.087,.173]],.008,s)
      for(let i=0;i<5;i++){
        const x=-.363+.019*i,y=-.079-.007*i
        shaft('steel',[x,y,.092],[x,y+.003,.149],.007,s,7)
      }
    }
    array([[-.441,.047,.126,.021,.117],[-.361,.077,.178,.037,.159],
      [-.287,.083,.196,.046,.164],[-.198,.087,.181,.046,.169],
      [-.139,.098,.181,.035,.173],[-.085,.102,.165,.023,.164]],s)
    const shoulder:Frame[]=[[-.37,.109,.166,.022,.107],[-.294,.151,.224,.039,.119],
      [-.212,.161,.247,.048,.112],[-.129,.159,.226,.044,.109],[-.088,.135,.19,.029,.12]]
    pod('steel',shoulder,s,.57,far?6:12)
    jacket('armor',shoulder.slice(1),-.624,1.187,s,.006,.57)
    // Keep an exposed circular collar for both dorsal yokes. On a
    // floor-mounted gunship these are the closed loading hatch covers.
    drum('steel',-.222,.114,[[.203,.055],[.236,.053],[.248,.04]],s)
    drum('armor',-.222,.114,[[.247,.039],[.256,.034]],s)
    if(far)continue
    drum('recess',-.222,.114,[[.255,.023],[.258,.021]],s,14)
    drum('steel',-.222,.114,[[.257,.018],[.262,.015]],s,12)
    conduit([[-.319,.161,.202],[-.218,.16,.216],[-.172,.159,.213],
      [-.097,.142,.247],[.008,.145,.249],[.097,.119,.231]],.009,s)
    conduit([[-.372,.154,.171],[-.319,.142,.209],[-.196,.144,.218],
      [-.116,.133,.238],[-.064,.138,.265]],.005,s,'trim')
    // Recessed socket for the twin ventral stations and a breakaway
    // nose panel above the pitch travel of either receiver.
    const shoe:Frame[]=[[-.113,-.065,.041,.034,.114],[-.052,-.119,.012,.053,.129],
      [.027,-.136,.011,.068,.131],[.071,-.128,.013,.061,.126],
      [.129,-.106,.009,.048,.117],[.179,-.071,.026,.019,.098]]
    pod('steel',shoe,s,.61,12)
    jacket('armor',shoe.slice(1),1.748,2.818,s,.004,.61)
    shaft('steel',[-.023,-.087,.174],[.12,-.083,.164],.011,s)
    shaft('trim',[.084,-.087,.168],[.15,-.066,.139],.006,s)
  }
}

// A paired armoured channel runs along the outside of each fan,
// carrying the command bus from bow sensors to tail deflectors. The
// arched armour follows the outer casing and stays off the blade disk.
function elbow(t:Tooling,far:boolean,s:number,x:number,z:number,y:number,r:number){
  const {ring,conduit,drum}=shipTools(t,far,aspect)
  const {pod,jacket,shaft}=aircraftSkin(t,far)
  const left=x<0
  const end=r/aspect
  const start=left?.291:.616,finish=left?2.71:2.938
  const wrap=(a:number,b:number,path:number[][],tag:Parameters<typeof ring>[0],n:number)=>
    ring(tag,x,z,path.map(([q,h])=>[end*q,y+h]),s,a,b,n)
  wrap(start,finish,[[1.023,-.12],[1.264,-.127],[1.343,-.072],[1.304,.003],
    [1.147,.047],[1.03,.048]],'steel',far?6:14)
  wrap(start+.09,finish-.094,[[1.087,-.012],[1.338,-.046],[1.322,.009],
    [1.218,.044],[1.104,.07],[.976,.066],[.963,.051]],'armor',far?5:14)
  // Flush returns grow into the midship casing in front and the
  // generator in the stern. A radial seam articulates each turn.
  const z1=z+end*1.092
  const tie:Frame[]=left?
    [[x+.02,.043,.141,.018,z1],[x+.068,.04,.167,.024,z1-.034],
      [x+.115,.06,.183,.03,z1-.074],[x+.183,.066,.154,.019,z1-.105]]:
    [[x-.148,.061,.128,.015,z1-.069],[x-.102,.046,.147,.031,z1-.074],
      [x-.061,.035,.177,.028,z1-.024],[x-.021,.054,.131,.017,z1]]
  pod('steel',tie,s,.66,far?6:12)
  jacket('armor',tie.slice(0,3),-.404,1.27,s,.005,.66)
  if(far)return
  wrap(start+.18,finish-.094,[[1.278,-.085],[1.326,-.098],[1.333,-.069],[1.307,-.056]],'trim',16)
  wrap(start+.238,finish-.241,[[1.265,-.063],[1.346,-.075],[1.348,-.056],[1.317,-.025]],'recess',16)
  for(const a of [start+.182,1.29,1.85,finish-.177]){
    wrap(a-.048,a+.048,[[1.02,.043],[1.352,-.073],[1.359,-.031],[1.333,.01],
      [1.224,.052],[1.11,.077],[.997,.071]],'steel',2)
    drum('trim',x+r*1.104*Math.cos(a),z+end*1.104*Math.sin(a),
      [[y+.068,.009],[y+.079,.007]],s,7)
  }
  for(const d of [-1,1]){
    const route:Point[]=Array.from({length:8},(_,i)=>{
      const a=1.309+i*.074
      return [x+1.351*r*Math.cos(a),y-.052+d*.01,z+1.351*end*Math.sin(a)]
    })
    conduit(route,.005,s,d===1?'trim':'steel')
  }
  const boss=x+(left?.098:-.098)
  shaft('steel',[boss,.137,z+.051],[boss+(left?.038:-.038),.136,z+.074],.014,s)
}

function outrigger(t:Tooling,far:boolean,s:number){
  const {grille}=t
  const {pod,jacket,lens,shaft,nozzle,foil,rudder}=aircraftSkin(t,far)
  const {drum,array,conduit}=shipTools(t,far,aspect)
  for(const fan of carrierDucts){
    liftDuct(t,fan,1/aspect,s,far)
    elbow(t,far,s,fan.x,fan.z,fan.y,fan.r)
  }
  // The spar follows the inner edge of each opening and splits into a
  // forward antenna sponson, an aft turbine, and a shield coil between.
  const beam:Frame[]=[[-.489,.016,.103,.018,.172],[-.395,-.009,.156,.068,.158],
    [-.259,-.062,.168,.054,.17],[-.149,-.059,.166,.076,.213],
    [-.031,-.103,.184,.112,.245],[.093,-.112,.167,.104,.28],
    [.179,-.092,.146,.076,.221],[.241,-.051,.143,.04,.223],
    [.323,-.02,.137,.054,.244],[.441,-.056,.108,.071,.295],
    [.51,-.031,.089,.034,.337]]
  pod('steel',beam,s,.57,far?7:16)
  jacket('armor',beam.slice(2,6),.103,1.131,s,.005,.57)
  jacket('armor',beam.slice(4),2.256,3.862,s,.006,.57)
  jacket('armor',beam.slice(6),-.716,.758,s,.005,.57)
  const tail:Frame[]=[[-.491,-.024,.119,.074,.31],[-.458,-.042,.153,.096,.314],
    [-.422,-.069,.169,.126,.317],[-.388,-.038,.171,.112,.311],
    [-.361,.011,.13,.036,.277]]
  pod('steel',tail,s,.61,far?7:16)
  jacket('armor',tail.slice(1),-1.099,1.412,s,.007,.61)
  nozzle(-.544,.053,.31,.072,.074,s,true)
  foil([[.094,-.477,-.323,.095,.034],[.216,-.5,-.351,.106,.033],
    [.349,-.504,-.361,.112,.041],[.454,-.491,-.373,.119,.027],
    [.543,-.444,-.384,.164,.013]],s,'tail')
  rudder([[.119,-.497,-.374,.416,.021],[.18,-.506,-.411,.438,.016],
    [.227,-.535,-.482,.469,.008]],s)
  const rake:Frame[]=[[-.181,.018,.116,.039,.253],[-.113,-.028,.197,.108,.36],
    [-.018,-.077,.218,.122,.39],[.063,-.048,.214,.134,.388],
    [.121,-.024,.197,.114,.392],[.155,.012,.148,.049,.301]]
  pod('steel',rake,s,.61,far?8:16)
  jacket('armor',rake.slice(1,4),-.597,.974,s,.006,.61)
  jacket('armor',rake.slice(2,5),1.867,2.991,s,.006,.61)
  jacket('team',rake.slice(2,4),.299,.681,s,.009,.61)
  // Three arched exchanger covers on each flank. Lamination runs
  // front to back so there is an open alley between their faces.
  const coil:Frame[]=[[-.125,.115,.167,.032,.307],[-.079,.143,.221,.052,.322],
    [-.008,.157,.242,.058,.327],[.056,.159,.234,.058,.321],
    [.11,.096,.197,.03,.295]]
  pod('steel',coil,s,.61,far?7:14)
  jacket('armor',coil.slice(1,4),-.819,.834,s,.006,.61)
  array([[-.132,.046,.137,.036,.379],[-.076,.018,.157,.042,.448],
    [.017,.009,.161,.039,.487],[.078,.013,.157,.037,.492],
    [.114,.009,.122,.029,.477],[.137,.056,.128,.023,.438]],s)
  // Twin raked nose sponsons hold long-baseline sensors on separate
  // flight decks. Bow thickness falls off rapidly at the leading edge.
  const prow:Frame[]=[[.289,.009,.081,.024,.284],[.338,-.024,.134,.085,.349],
    [.397,-.059,.17,.117,.387],[.464,-.053,.154,.109,.401],
    [.516,-.009,.092,.074,.421],[.558,.023,.054,.029,.433]]
  pod('steel',prow,s,.62,far?8:16)
  jacket('armor',prow.slice(1,4),-1.023,.867,s,.006,.62)
  jacket('armor',prow.slice(2),1.981,3.869,s,.005,.62)
  jacket('armor',prow.slice(3),-1.142,1.124,s,.007,.62)
  const sensor:Frame[]=[[.37,.002,.068,.033,.469],[.415,-.011,.112,.052,.487],
    [.459,.009,.131,.041,.493],[.504,.014,.101,.021,.491],[.542,.018,.054,.008,.461]]
  pod('steel',sensor,s,.62,far?6:12)
  jacket('armor',sensor.slice(1,4),-.718,1.186,s,.007,.62)
  const nose:Frame[]=[[.383,.039,.136,.039,.312],[.431,.013,.169,.061,.308],
    [.486,.002,.146,.057,.322],[.528,.029,.117,.043,.347],
    [.571,.046,.099,.029,.368],[.581,.057,.076,.013,.374]]
  pod('steel',nose,s,.57,far?6:14)
  jacket('armor',nose.slice(0,4),-.833,.864,s,.005,.57)
  jacket('team',nose.slice(1,3),-.794,.123,s,.007,.57)
  const lower:Frame[]=[[.338,-.028,.062,.021,.329],[.451,-.086,.071,.078,.385],
    [.53,-.035,.059,.061,.399],[.566,-.019,.046,.037,.404]]
  pod('steel',lower,s,.58,far?6:12)
  jacket('armor',lower.slice(1),1.306,3.581,s,.006,.58)
  array([[.455,.008,.093,.014,.424],[.495,.021,.082,.026,.438],
    [.526,.014,.076,.02,.444],[.561,.016,.062,.014,.438],[.57,.023,.046,.007,.427]],s)
  lens(.57,.035,.417,.016,s,true)
  lens(.571,.014,.392,.009,s)
  if(far)return
  // Load crossheads touch the fan cases tangentially. Nothing runs
  // through the fan plane or blocks its exit.
  for(const {x,y,z,r} of carrierDucts){
    for(const sign of [-1,1]){
      const at=x+r*sign
      drum('steel',at,z,[[y-.076,.026],[y+.055,.023],[y+.067,.019]],s,14)
      drum('armor',at,z,[[y+.064,.017],[y+.073,.014]],s,12)
      drum('trim',at,z,[[y+.072,.009],[y+.075,.007]],s,10)
      shaft('steel',[at,y-.03,z],[at+sign*.051,.079,z-.059],.019,s)
    }
  }
  const cap:Frame[]=[[.34,.097,.128,.013,.395],[.371,.119,.173,.045,.391],
    [.433,.121,.18,.052,.398],[.476,.099,.147,.03,.407]]
  pod('steel',cap,s,.53,14)
  jacket('armor',cap.slice(2),-.911,1.158,s,.006,.53)
  grille(.404,.175,.391,.056,.073,s)
  const splitter:Frame[]=[[.389,-.021,.011,.02,.44],[.455,-.066,.014,.041,.46],
    [.519,-.031,.033,.039,.455],[.562,-.019,.03,.02,.429]]
  pod('steel',splitter,s,.61,12)
  jacket('armor',splitter.slice(1),1.633,2.887,s,.004,.61)
  for(let j=0;j<3;j++){
    const y=.018+j*.011
    shaft('steel',[.477,y,.524],[.524,y-.004,.486],.005,s,7)
  }
  for(const x of [.387,.422,.462]){
    drum('steel',x,.452,[[.089,.01],[.12,.01],[.126,.007]],s,8)
  }
  const flange:Frame[]=[[-.093,.165,.226,.022,.321],[-.064,.197,.247,.056,.322],
    [.036,.195,.248,.049,.323],[.086,.139,.204,.028,.331]]
  pod('steel',flange,s,.51,12)
  grille(-.013,.247,.326,.092,.067,s)
  conduit([[.409,.124,.33],[.463,.136,.354],[.519,.105,.369],
    [.553,.087,.377],[.569,.077,.393]],.008,s)
  conduit([[.391,.008,.302],[.428,.001,.281],[.491,-.003,.307],
    [.522,.003,.344],[.556,.027,.382]],.005,s,'trim')
  for(let k=0;k<4;k++){
    const x=.389+k*.022
    shaft('steel',[x,.024,.291],[x+.012,.103,.274],.007,s,7)
  }
  jacket('steel',tail.slice(2,4),-.241,.428,s,.012,.61)
  jacket('recess',sensor.slice(2),.677,1.809,s,.005,.62)
  jacket('trim',sensor.slice(2,4),1.829,1.958,s,.007,.62)
  shaft('steel',[.447,.127,.463],[.509,.092,.473],.008,s)
  lens(.517,.04,.468,.011,s)
  for(const [x,z,h] of [[.374,.33,.157],[.422,.338,.164],[.065,.454,.201],
    [-.083,.407,.194],[-.398,.383,.168],[-.438,.361,.165]]){
    drum('steel',x,z,[[h-.028,.014],[h+.006,.014],[h+.012,.011]],s,10)
    drum('trim',x,z,[[h+.011,.008],[h+.014,.006]],s,8)
  }
  conduit([[-.107,.12,.474],[-.057,.136,.49],[.018,.13,.519],
    [.078,.133,.519],[.132,.127,.477]],.008,s)
  conduit([[-.108,.114,.472],[-.058,.124,.493],[.018,.119,.519],
    [.079,.118,.519],[.132,.109,.478]],.005,s,'trim')
  // Heat sinks run in a shadow line along the inboard gap between
  // the command unit and the shield windings.
  for(let i=0;i<6;i++){
    const x=-.076+i*.026
    shaft('steel',[x,.191,.237],[x+.011,.21,.286],.009,s,7)
  }
  for(let j=0;j<3;j++){
    const a=.343+j*.046
    t.shell('recess',[[a,.118],[a+.033,.114]].map(([x,y])=>
      [[x,y-.022,.273],[x,y-.022,.284],[x,y,.288],[x,y,.274]] as Point[]),s)
  }
}

export function skyCarrier(t:Tooling,far:boolean){
  command(t,far)
  for(const s of [-1,1])outrigger(t,far,s)
}
