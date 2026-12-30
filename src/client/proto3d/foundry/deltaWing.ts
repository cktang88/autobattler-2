import type {AirframeTools} from './aviation.ts'
import type {Frame,Point} from './hulls.ts'
import {aircraftSkin,flightHinge} from './aircraftSkin.ts'

// The single engine draws from a raised dorsal inlet. Flatten the lip
// across the throttle throat and taper it into the curved shoulders.
// The paired aft doors follow the compressor case and split for service.
function dorsalDuct(t:AirframeTools,far:boolean){
  const {pod,jacket,shaft,nozzle,lens}=aircraftSkin(t,far)
  const {shell,disc}=t
  const duct:Frame[]=[[-.414,.142,.207,.112],[-.348,.176,.226,.097],
    [-.218,.179,.251,.078],[-.117,.187,.282,.064],[-.046,.187,.316,.071],
    [.048,.189,.348,.095],[.132,.196,.35,.112],[.186,.199,.321,.106]]
  pod('steel',duct,1,.78,far?9:24)
  jacket('armor',duct.slice(1,7),-1.153,1.153,1,.004,.78)
  const lip:Frame[]=[[.131,.196,.353,.112],[.172,.203,.339,.118],
    [.204,.21,.324,.108],[.246,.222,.299,.089]]
  jacket('steel',lip,-2.066,2.066,1,.004,.71)
  pod('recess',[[.183,.204,.324,.102],[.196,.213,.315,.099]],1,.57,far?8:18)
  const sill:Frame[]=[[.192,.189,.228,.103],[.266,.189,.236,.092],
    [.316,.176,.213,.059],[.354,.16,.18,.023]]
  pod('steel',sill,1,.43,far?6:14)
  jacket('armor',sill.slice(1),-1.246,1.246,1,.004,.43)
  nozzle(-.49,.154,0,.112,.044,1,true,'travel')
  if(far)return
  jacket('armor',lip,-1.391,1.391,1,.009,.71)
  jacket('trim',lip.slice(2),-.925,.925,1,.011,.71)
  // Compressor inlet guide vanes curve back behind the boundary layer
  // splitter. Leave the centre of the opening in shadow.
  for(let i=-3;i<=3;i++){
    const z=i*.023
    const vane=(y:number,taper:number):Point[]=>[
      [.195,y,z*taper-.003],[.204,y,z*taper-.003],
      [.224,y,z*taper+.005],[.206,y,z*taper+.002],[.195,y,z*taper+.002]]
    flightHinge(t,'load','xz',.2,z,-.255,part=>
      part.shell('steel',[vane(.212,1.15),vane(.264,1.03),vane(.319-.018*Math.abs(i/3),.96)]))
  }
  // A pressure hatch on the centreline with a low, two-pane back-
  // looking sensor behind it. Keep both clear of the exhaust.
  const crown:Frame[]=[[-.187,.234,.265,.037],[-.113,.242,.292,.056],
    [-.045,.267,.329,.059],[.017,.31,.35,.047],[.093,.332,.361,.021]]
  pod('steel',crown,1,.67,18)
  jacket('armor',crown.slice(1,4),-1.09,1.09,1,.004,.67)
  disc('recess',-.028,.33,0,.033,.011,24)
  disc('steel',-.028,.339,0,.026,.005,24)
  disc('armor',-.028,.343,0,.021,.004,20)
  const eye:Frame[]=[[-.266,.207,.254,.019],[-.232,.218,.277,.041],
    [-.186,.219,.284,.042],[-.142,.242,.283,.022]]
  pod('steel',eye,1,.61,14)
  jacket('glass',eye.slice(1,3),-1.351,1.351,1,.004,.61)
  for(const s of [-1,1]){
    const rail:Frame[]=[[-.246,.206,.238,.022,.071],[-.182,.21,.266,.029,.079],
      [-.105,.221,.289,.027,.075],[-.006,.244,.289,.017,.092],[.041,.248,.274,.008,.104]]
    pod('steel',rail,s,.66,12)
    jacket('armor',rail.slice(1),-.47,.981,s,.004,.66)
    shaft('steel',[-.174,.263,.067],[-.106,.286,.064],.006,s,8)
    shaft('trim',[-.152,.274,.065],[-.122,.283,.064],.003,s,7)
    lens(.299,.202,.051,.01,s)
  }
}

// A short-range strike drone. The centre duct crosses the weapons bay,
// leaving a flattened exhaust, two outboard gear blisters and no exposed
// cockpit. The folded tips and split drag rudders provide yaw authority.
export function deltaWing(t:AirframeTools,far:boolean){
  const {disc,shell}=t
  const {pod,jacket,foil,lens,wheelWell,shaft}=aircraftSkin(t,far)
  const keel:Frame[]=[[-.416,.112,.199,.093],[-.362,.084,.222,.135],
    [-.266,.055,.243,.153],[-.126,.04,.25,.17],[.044,.045,.237,.161],
    [.178,.057,.221,.145],[.268,.068,.198,.121],[.366,.09,.164,.09],
    [.432,.111,.151,.049],[.493,.125,.14,.007]]
  pod('armor',keel,1,.71)
  jacket('steel',keel.slice(1,8),-.743,.743,1,.004,.71)
  dorsalDuct(t,far)
  if(!far){
    // Low underside and side-looking optics on a single nose assembly.
    pod('steel',[[.334,.084,.138,.044],[.37,.07,.135,.046],
      [.414,.088,.136,.038],[.445,.117,.13,.018]],1,.56,14)
    pod('glass',[[.346,.085,.104,.029],[.381,.067,.114,.036],[.41,.084,.112,.028]],1,.58,14)
    lens(.416,.103,0,.014)
    jacket('recess',[[.397,.101,.159,.067],[.402,.101,.159,.064]],-2.8,2.84,1,.005,.71)
  }

  for(const s of [-1,1]){
    // Twisted half-wing. The trailing edge turns sharply into the
    // central jet trough. Each break carries a separate moving surface.
    foil([[.06,-.396,.455,.134,.089],[.144,-.371,.393,.14,.094],
      [.231,-.273,.284,.145,.077,.014],[.333,-.192,.143,.146,.067,.021],
      [.391,-.218,.062,.145,.058,.021],[.448,-.299,-.012,.145,.049,.03],
      [.529,-.398,-.112,.142,.032,.025],[.575,-.443,-.181,.158,.022,.019],
      [.608,-.464,-.252,.225,.012,.01],[.617,-.467,-.313,.314,.006,.01]],s,'main',[.657,.798],[3,4,'charge',.274])
    // Continuous dielectric leading edge, split at the outer hinge.
    const edge:Frame[]=[[-.184,.147,.167,.007,.575],[-.112,.141,.166,.012,.529],
      [-.008,.146,.173,.014,.448],[.146,.14,.172,.016,.333],
      [.286,.13,.164,.018,.231],[.393,.118,.159,.021,.144],[.458,.124,.142,.009,.028]]
    pod('steel',edge,s,.62,far?6:12)
    if(!far){
      jacket('armor',edge.slice(1,5),-.74,.462,s,.004,.62)
      jacket('glass',edge.slice(4),.43,1.796,s,.003,.62)
      lens(.402,.139,.132,.009,s)
      jacket('team',[edge[1],[-.086,.142,.169,.0125,.509]],-1.2,1.9,s,.005,.62)
    }
    // Fuel cells wrap around the duct shoulders. The raised rear
    // shoulders flatten into a shield across the hot exhaust edges.
    const fairing:Frame[]=[[-.438,.122,.189,.014,.136],[-.353,.099,.221,.05,.168],
      [-.202,.096,.243,.07,.19],[-.084,.111,.257,.077,.172],
      [.038,.106,.255,.068,.15],[.172,.12,.235,.05,.13],
      [.278,.137,.197,.034,.112],[.373,.142,.158,.009,.09]]
    pod('steel',fairing,s,.67,far?7:18)
    jacket('armor',fairing,-.61,1.42,s,.004,.67)
    // A separate carbon heat shield curves around each side of the
    // exhaust trough. The launch doors sit between the lower chines.
    const cheek:Frame[]=[[-.463,.145,.177,.009,.118],[-.402,.124,.204,.033,.123],
      [-.281,.09,.193,.034,.115],[-.131,.034,.152,.039,.087],
      [.019,.002,.099,.029,.078],[.185,.004,.093,.031,.079],
      [.32,.066,.123,.022,.056],[.361,.099,.124,.008,.039]]
    pod('steel',cheek,s,.59,far?6:14)
    jacket('armor',cheek.slice(2,7),1.529,2.799,s,.005,.59)
    const actuator:Frame[]=[[-.316,.129,.169,.011,.271],[-.251,.121,.211,.028,.276],
      [-.146,.122,.23,.034,.279],[-.038,.136,.219,.021,.291],[.034,.158,.214,.006,.3]]
    pod('steel',actuator,s,.64,far?6:14)
    if(!far){
      jacket('armor',actuator.slice(1),-1.2,1.17,s,.005,.64)
      jacket('recess',actuator.slice(2),-.51,.53,s,.007,.64)
      jacket('steel',actuator.slice(2),-.38,.33,s,.01,.64)
      jacket('armor',cheek.slice(0,3),-1.34,1.05,s,.004,.59)
      jacket('steel',cheek.slice(4,6),2.07,2.21,s,.008,.59)
      for(const x of [-.22,-.163,-.112]){
        disc('steel',x,.21,.278,.01,.017,12,s)
        disc('trim',x,.226,.278,.005,.004,9,s)
      }
      shaft('steel',[-.311,.151,.271],[-.273,.179,.274],.012,s)
      shaft('trim',[-.298,.156,.272],[-.269,.188,.275],.007,s)
      // Swept glove above the front spar, with a cooler behind its
      // aft face. The movable outer drag brake has a visible narrow gap.
      const glove:Frame[]=[[-.14,.154,.176,.007,.491],[-.063,.158,.199,.027,.432],
        [.036,.148,.224,.031,.352],[.145,.15,.224,.028,.255],[.251,.15,.191,.013,.183]]
      pod('armor',glove,s,.62,12)
      jacket('steel',glove.slice(1,4),-1.4,-.477,s,.004,.62)
      jacket('recess',glove.slice(1,3),-.382,.51,s,.004,.62)
      for(let i=0;i<5;i++){
        const x=-.054+i*.018,y=.199+i*.0046,z=.425-i*.0146
        shaft('steel',[x-.006,y+.004,z-.012],[x+.008,y+.006,z+.009],.003,s,6)
      }
      jacket('team',fairing.slice(1,4),.047,.277,s,.009,.67)
      jacket('recess',fairing.slice(2,5),.447,.96,s,.009,.67)
      for(let i=0;i<7;i++){
        const x=-.151+i*.024,v=1-Math.abs(x+.084)*.85
        const z=.172-(x+.084)*.168
        const top=.257-(1-v)*.139
        jacket('steel',[[x,.11,top,.076*v,z],[x+.013,.11,top,.076*v,z-.002]],
          .471,.914,s,.013,.67)
      }
      jacket('armor',fairing.slice(4,7),-.17,.902,s,.009,.67)
      jacket('steel',fairing.slice(4,7),.937,1.095,s,.008,.67)
      const rail:Frame[]=[[-.303,.213,.229,.009,.125],[-.209,.224,.255,.021,.122],
        [-.131,.237,.266,.024,.116],[-.079,.255,.266,.008,.112]]
      pod('steel',rail,s,.61,12)
      jacket('trim',rail.slice(1),-.331,.486,s,.004,.61)
      disc('recess',-.149,.263,.116,.011,.005,14,s)
      disc('glass',-.149,.267,.116,.008,.004,14,s)
      // Outer drag brake with a swept hinge and a visible fork at
      // the tip. The lower leaf stays clear of the gear enclosure.
      for(const hand of [-1,1]){
        const a=.139+hand*.01,b=.142+hand*.03
        shell('steel',[[[-.277,b-.004,.394],[-.199,a-.006,.394],[-.197,a+.006,.394],[-.276,b+.004,.394]],
          [[-.404,b-.002,.537],[-.34,a-.004,.537],[-.339,a+.004,.537],[-.404,b+.003,.537]]],s)
        shaft('steel',[-.336,b,.461],[-.276,a,.461],.005,s)
        shaft('trim',[-.312,b,.461],[-.271,a,.461],.003,s)
      }
      const tip:Frame[]=[[-.478,.278,.311,.006,.616],[-.412,.284,.324,.011,.616],
        [-.334,.277,.319,.009,.614],[-.303,.26,.293,.005,.612]]
      pod('steel',tip,s,.66,10)
      jacket('team',tip.slice(1,3),-1.14,1.22,s,.004,.66)
      lens(-.302,.277,.612,.008,s,true)
    }
    wheelWell([[-.302,.089,.148,.016,.178],[-.211,.061,.161,.045,.189],
      [-.077,.054,.16,.051,.169],[.092,.06,.148,.05,.143],
      [.182,.084,.143,.042,.128],[.271,.118,.146,.009,.1]],s)
  }
}
