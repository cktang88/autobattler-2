import type {Tooling} from './platforms.ts'
import type {Frame,Point} from './hulls.ts'
import {aircraftSkin,flightHinge} from './aircraftSkin.ts'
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
  // The bronze feeds are fixed to the power ring. A counterweighted
  // pair of tracking heads sweeps the glass dome inside that ring.
  flightHinge(t,'spin','xz',x,0,-2*Math.PI,part=>{
    const {ring}=shipTools(part,false,aspect)
    for(const hand of [0,Math.PI]){
      ring('steel',x,0,[[.017,.246],[.059,.228],[.074,.233],[.067,.257],[.031,.268],[.017,.266]],
        1,hand-.31,hand+.31,6)
      ring('armor',x,0,[[.026,.263],[.059,.252],[.067,.257],[.032,.272]],
        1,hand-.256,hand+.256,5)
      ring('glass',x,0,[[.065,.242],[.073,.241],[.073,.25],[.065,.249]],
        1,hand-.201,hand+.201,5)
    }
  })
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
  }
}

// A rolled throat stays concentric with each fan. Outside the throat,
// a longitudinal spar runs past the intake and into the prow or stern.
// Leave the middle section of each spar open around the oil cooler.
function elbow(t:Tooling,far:boolean,s:number,x:number,z:number,y:number,r:number){
  const {conduit,drum}=shipTools(t,far,aspect)
  const {pod,jacket,shaft}=aircraftSkin(t,far)
  const aft=x<0
  const end=r/aspect
  // Local X and inboard/outboard stations in fan radii. Even between
  // the end frames, the inside chord stays outside the .805 swept tip.
  const spar=(rows:number[][]):Frame[]=>rows.map(([a,inner,outer,bottom,top])=>
    [x+r*a,y+bottom,y+top,(outer-inner)*end*.5,z+end*(outer+inner)*.5])
  const casing=spar(aft?[
    [-1.84,.035,.415,-.092,-.008],[-1.22,.169,.759,-.119,.015],
    [-.814,.663,.982,-.117,.037],[-.279,.946,1.221,-.098,.043],
    [.309,.981,1.292,-.087,.051],[.804,.674,1.272,-.079,.069],
    [1.289,.313,1.023,-.086,.067],[1.764,.241,.671,-.064,.032],
  ]:[
    [-1.792,.144,.612,-.081,.037],[-1.294,.209,.934,-.091,.064],
    [-.784,.644,1.107,-.094,.051],[-.276,.949,1.208,-.094,.046],
    [.337,.965,1.256,-.086,.033],[.772,.679,1.192,-.074,.023],
    [1.276,.221,.949,-.059,.018],[1.975,-.101,.451,-.037,.042],
  ])
  pod('steel',casing,s,.55,far?6:12)
  jacket('armor',casing.slice(0,3),-1.323,1.651,s,.008,.55)
  jacket('armor',casing.slice(5),-.824,1.738,s,.009,.55)
  jacket('steel',casing.slice(2,6),1.308,2.748,s,.007,.55)
  // Upper fairings stagger fore and aft. Their lower edges sweep up
  // above a dark band of exposed cooler vanes and the return line.
  const ramp=spar(aft?[
    [.168,1.007,1.238,.007,.048],[.593,.939,1.277,.008,.081],
    [.934,.676,1.252,.009,.092],[1.352,.416,1.003,.014,.086],
    [1.693,.337,.78,.011,.056],
  ]:[
    [-1.576,.286,.767,.004,.061],[-1.076,.504,.973,.017,.087],
    [-.702,.771,1.156,.009,.084],[-.337,.972,1.167,.013,.067],
    [-.117,1.012,1.188,.019,.052],
  ])
  pod('armor',ramp,s,.59,far?6:12)
  jacket(aft?'steel':'team',ramp.slice(1,3),-1.103,1.631,s,.005,.59)
  if(far)return
  jacket('recess',casing.slice(2,6),.816,1.562,s,.011,.55)
  jacket('trim',casing.slice(3,6),1.751,1.968,s,.009,.55)
  const at=(a:number,k:number,h:number):Point=>[x+r*a,y+h,z+end*k]
  const curve=(k:number,h:number)=>[
    at(-.893,aft?.978:1.124,h-.004),at(-.423,aft?1.205:1.207,h),
    at(.056,aft?1.291:1.251,h),at(.48,k,h+.004),at(.936,aft?1.261:1.16,h+.009)]
  conduit(curve(aft?1.332:1.279,-.009),.009,s)
  conduit(curve(aft?1.339:1.283,-.027),.005,s,'trim')
  for(let i=0;i<5;i++){
    const a=(aft?-.453:-.191)+i*.142
    const k=(aft?1.295:1.284)+a*(aft?.103:.064)
    shaft('steel',at(a,k,-.016),at(a+.11,k-.107,.046-(aft?-.012:.013)*a),.007,s,6)
  }
  for(const a of [-.801,.794]){
    const k=aft?(a<0?.959:1.256):(a<0?1.08:1.146)
    shaft('steel',at(a-.147,k-.219,.041),at(a+.061,k+.011,-.055),.013,s,7)
    drum('trim',x+r*a,z+end*(k-.196),[[y+.031,.013],[y+.049,.011]],s,7)
  }
  const b=aft?1.21:-1.046
  shaft('steel',at(b,.44,-.038),at(b,.69,.064),.023,s,10)
  drum('steel',x+r*b,z+end*.754,[[y+.047,.024],[y+.086,.026],[y+.096,.022]],s,12)
  drum('trim',x+r*b,z+end*.754,[[y+.095,.018],[y+.1,.014]],s,9)
}

// The forward optics sit outboard of each lift fan in a swept cheek.
// Its lower edge rises behind the aperture of the second chin turret,
// exposing the independent depression mechanism even in a low flyby.
function cheek(t:Tooling,far:boolean,s:number){
  const {pod,jacket,lens,shaft}=aircraftSkin(t,far)
  const {drum,array,conduit}=shipTools(t,far,aspect)
  const visor:Frame[]=[[.315,.054,.131,.048,.323],[.352,.036,.165,.083,.379],
    [.395,.052,.162,.088,.401],[.431,.073,.127,.052,.424],
    [.471,.081,.109,.028,.443]]
  pod('steel',visor,s,.58,far?7:14)
  jacket('armor',visor.slice(0,3),-1.094,1.144,s,.005,.58)
  jacket('armor',visor.slice(2),-1.221,.67,s,.006,.58)
  jacket('trim',visor.slice(2),.853,1.361,s,.003,.58)
  const brow:Frame[]=[[.327,.078,.128,.035,.294],[.361,.089,.176,.059,.304],
    [.386,.086,.181,.068,.326],[.426,.093,.151,.051,.37],
    [.469,.108,.131,.02,.404]]
  pod('steel',brow,s,.585,far?6:12)
  jacket('armor',brow.slice(1),-.87,1.409,s,.007,.585)
  jacket('team',brow.slice(2,4),-.878,.499,s,.009,.585)
  array([[.331,.058,.109,.024,.442],[.371,.044,.131,.042,.462],
    [.407,.059,.121,.036,.467],[.439,.073,.109,.027,.469],[.47,.083,.104,.017,.455]],s)
  lens(.472,.094,.454,.017,s,true)
  if(far)return
  // Access lid for the optical bench and an open, armoured return
  // channel that runs down to the gimbal behind the smaller lens.
  const cap:Frame[]=[[.34,.124,.156,.018,.395],[.361,.139,.167,.036,.393],
    [.392,.142,.167,.039,.39],[.425,.118,.144,.027,.408]]
  pod('steel',cap,s,.53,10)
  t.grille(.376,.166,.395,.035,.047,s)
  const lip:Frame[]=[[.323,.045,.072,.021,.362],[.365,.023,.048,.051,.397],
    [.421,.047,.086,.034,.419],[.459,.066,.084,.018,.419]]
  pod('steel',lip,s,.58,10)
  jacket('armor',lip.slice(1),1.285,3.677,s,.004,.58)
  conduit([[.338,.05,.315],[.372,.048,.32],[.411,.067,.367],
    [.436,.084,.395],[.464,.091,.414]],.008,s)
  conduit([[.339,.145,.321],[.383,.162,.362],[.416,.152,.382],
    [.451,.135,.394],[.467,.12,.403]],.004,s,'trim')
  shaft('steel',[.406,.091,.45],[.467,.094,.421],.013,s,9)
  lens(.467,.094,.421,.009,s)
  for(const i of [-1,1]){
    const x=.374+.021*i
    drum('steel',x,.443,[[.113,.012],[.139,.014],[.152,.011]],s,9)
    drum('trim',x,.443,[[.152,.007],[.155,.006]],s,7)
  }
  for(let k=0;k<4;k++){
    const x=.326+k*.017
    shaft('steel',[x,.034,.269+k*.014],[x+.011,.112,.251+k*.014],.007,s,7)
  }
}

function outrigger(t:Tooling,far:boolean,s:number){
  const {grille}=t
  const {pod,jacket,shaft,nozzle,foil,rudder}=aircraftSkin(t,far)
  const {drum,array,conduit}=shipTools(t,far,aspect)
  for(const fan of carrierDucts){
    liftDuct(t,fan,1/aspect,s,far,true)
    elbow(t,far,s,fan.x,fan.z,fan.y,fan.r)
  }
  // The spar follows the inner edge of each opening and splits into a
  // forward antenna sponson, an aft turbine, and a shield coil between.
  const beam:Frame[]=[[-.489,.016,.103,.018,.172],[-.395,-.009,.156,.068,.158],
    [-.259,-.062,.168,.054,.17],[-.149,-.059,.166,.076,.213],
    [-.031,-.103,.184,.112,.245],[.093,-.112,.167,.104,.28],
    [.179,-.092,.146,.076,.221],[.241,-.051,.143,.04,.223],
    [.314,.004,.14,.057,.256],[.373,.024,.124,.059,.312],
    [.439,.087,.109,.028,.386]]
  pod('steel',beam,s,.57,far?7:16)
  jacket('armor',beam.slice(2,6),.103,1.131,s,.005,.57)
  // End each rolled panel at the tangent. A single end cap spanning
  // the curved spar would bridge the underside of the fan.
  for(let i=4;i<beam.length-1;i++){
    const edge=beam.slice(i,i+2)
    jacket('armor',edge,2.256,3.862,s,.006,.57)
    if(i>=6)jacket('armor',edge,-.716,.758,s,.005,.57)
  }
  const tail:Frame[]=[[-.491,-.024,.119,.074,.31],[-.458,-.042,.153,.096,.314],
    [-.422,-.069,.169,.126,.317],[-.388,-.038,.171,.112,.311],
    [-.361,.011,.13,.036,.277]]
  pod('steel',tail,s,.61,far?7:16)
  jacket('armor',tail.slice(1),-1.099,1.412,s,.007,.61)
  nozzle(-.544,.053,.31,.072,.074,s,true,'load')
  foil([[.094,-.477,-.323,.095,.034],[.216,-.5,-.351,.106,.033],
    [.349,-.504,-.361,.112,.041],[.428,-.485,-.363,.131,.034],
    [.507,-.444,-.382,.154,.018]],s,'tail',undefined,[1,3,'travel',.17])
  rudder([[.119,-.481,-.363,.388,.025],[.18,-.49,-.393,.41,.019],
    [.231,-.513,-.466,.452,.01]],s)
  const fillet:Frame[]=[[-.502,.108,.156,.016,.424],[-.469,.092,.179,.041,.408],
    [-.394,.104,.17,.053,.385],[-.365,.092,.139,.019,.356]]
  pod('steel',fillet,s,.58,far?6:10)
  jacket('armor',fillet.slice(1),.387,1.714,s,.005,.58)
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
  cheek(t,far,s)
  if(far)return
  // Load crossheads touch the fan cases tangentially. Nothing runs
  // through the fan plane or blocks its exit.
  for(const {x,y,z,r} of carrierDucts){
    for(const sign of [-1,1]){
      const at=x+r*1.096*sign
      drum('steel',at,z,[[y-.076,.026],[y+.055,.023],[y+.067,.019]],s,14)
      drum('armor',at,z,[[y+.064,.017],[y+.073,.014]],s,12)
      drum('trim',at,z,[[y+.072,.009],[y+.075,.007]],s,10)
      shaft('steel',[at,y-.03,z],[at+sign*.051,.079,z-.059],.019,s)
    }
  }
  const flange:Frame[]=[[-.093,.165,.226,.022,.321],[-.064,.197,.247,.056,.322],
    [.036,.195,.248,.049,.323],[.086,.139,.204,.028,.331]]
  pod('steel',flange,s,.51,12)
  grille(-.013,.247,.326,.092,.067,s)
  jacket('steel',tail.slice(2,4),-.241,.428,s,.012,.61)
  shaft('steel',[-.475,.142,.419],[-.39,.151,.388],.009,s)
  conduit([[-.438,.131,.41],[-.397,.123,.415],[-.364,.131,.448],
    [-.314,.139,.47]],.009,s)
  for(const [x,z,h] of [[.065,.454,.201],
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
}

export function skyCarrier(t:Tooling,far:boolean){
  command(t,far)
  for(const s of [-1,1])outrigger(t,far,s)
}
