import type {AirframeTools} from './aviation.ts'
import type {Frame} from './hulls.ts'
import {aircraftSkin} from './aircraftSkin.ts'

// A short-range strike drone. The centre duct crosses the weapons bay,
// leaving a flattened exhaust, two outboard gear blisters and no exposed
// cockpit. The folded tips and split drag rudders provide yaw authority.
export function deltaWing(t:AirframeTools,far:boolean){
  const {loft,disc,shell}=t
  const {pod,jacket,foil,nozzle,lens,wheelWell,shaft}=aircraftSkin(t,far)
  const keel:Frame[]=[[-.416,.112,.199,.093],[-.362,.084,.222,.135],
    [-.266,.055,.243,.153],[-.126,.04,.25,.17],[.044,.045,.237,.161],
    [.178,.057,.221,.145],[.268,.068,.198,.121],[.366,.09,.164,.09],
    [.432,.111,.151,.049],[.493,.125,.14,.007]]
  pod('armor',keel,1,.71)
  jacket('steel',keel.slice(1,8),-.743,.743,1,.004,.71)
  const intake:Frame[]=[[-.333,.181,.227,.073],[-.208,.179,.258,.083],
    [-.091,.178,.292,.079],[.035,.178,.307,.083],
    [.13,.18,.303,.087],[.19,.191,.282,.088]]
  pod('armor',intake,1,.74)
  const lip:Frame[]=[[.181,.194,.286,.089],[.221,.201,.274,.094],
    [.244,.211,.266,.089]]
  jacket('steel',lip,-2.04,2.04,1,.004,.69)
  pod('recess',[[.184,.194,.281,.086],[.198,.204,.276,.089]],1,.61,far?8:18)
  nozzle(-.49,.154,0,.112,.044,1,true)
  if(!far){
    // The intake roof and vanes turn away from the exposed frontal
    // aperture. The narrow lower splitter clears the boundary layer.
    jacket('armor',lip,-1.19,1.19,1,.009,.69)
    jacket('trim',lip.slice(1),-.866,.866,1,.011,.69)
    loft('steel',[[.197,.206,.224,.095],[.251,.21,.225,.082],[.275,.202,.213,.069]],1,.26)
    for(let i=-3;i<=3;i++){
      const z=i*.021,d=.016*Math.abs(i/3)
      loft('steel',[[.197,.222,.277-d,.003,z],[.22,.222,.267-d,.001,z+.002]],1,.31)
    }
    for(const [from,to] of [[0,2],[2,4]]){
      jacket('steel',intake.slice(from,to+1),-.415,.415,1,.004,.74)
      jacket('armor',intake.slice(from,to+1),-.35,.35,1,.007,.74)
    }
    for(const i of [2,3]){
      const [x,b,h,r]=intake[i]
      jacket('recess',[[x-.002,b,h,r],[x+.002,b,h,r]],-1.49,1.49,1,.009,.74)
    }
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
      [.231,-.286,.284,.145,.077,.014],[.333,-.239,.143,.146,.067,.021],
      [.448,-.309,-.012,.145,.049,.03],[.529,-.392,-.143,.139,.032,.025],
      [.575,-.426,-.232,.152,.022,.019],[.608,-.445,-.315,.204,.012,.01],
      [.617,-.448,-.361,.241,.006,.01]],s,'main',[.703,.807])
    // Continuous dielectric leading edge, split at the outer hinge.
    const edge:Frame[]=[[-.234,.145,.164,.007,.575],[-.14,.138,.163,.012,.529],
      [-.008,.146,.173,.014,.448],[.146,.14,.172,.016,.333],
      [.286,.13,.164,.018,.231],[.393,.118,.159,.021,.144],[.458,.124,.142,.009,.028]]
    pod('steel',edge,s,.62,far?6:12)
    if(!far){
      jacket('armor',edge.slice(1,5),-.74,.462,s,.004,.62)
      jacket('glass',edge.slice(4),.43,1.796,s,.003,.62)
      lens(.402,.139,.132,.009,s)
      jacket('team',[edge[1],[-.11,.14,.164,.0125,.51]],-1.2,1.9,s,.005,.62)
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
      const tip:Frame[]=[[-.443,.209,.227,.006,.613],[-.398,.208,.23,.01,.614],
        [-.341,.202,.224,.008,.61],[-.323,.198,.211,.005,.608]]
      pod('steel',tip,s,.66,10)
      jacket('team',tip.slice(1,3),-1.14,1.22,s,.004,.66)
      lens(-.323,.205,.608,.005,s,true)
    }
    wheelWell([[-.302,.089,.148,.016,.178],[-.211,.061,.161,.045,.189],
      [-.077,.054,.16,.051,.169],[.092,.06,.148,.05,.143],
      [.182,.084,.143,.042,.128],[.271,.118,.146,.009,.1]],s)
  }
}
