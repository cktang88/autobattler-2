import type {AirframeTools} from './aviation.ts'
import type {Frame} from './hulls.ts'
import {aircraftSkin,flightHinge} from './aircraftSkin.ts'
import {cargoFans} from './rotorHeads.ts'

// Heavy vertical-lift bomber. A low suspended weapons cassette is the
// keel. Diagonal spars carry it into two pairs of different-height duct
// rings, leaving the air path open above and below every fan.
export function skyCrane(t:AirframeTools,far:boolean){
  const {loft,disc}=t
  const {pod,jacket,shaft,lens,greenhouse,nozzle,rudder,wheelWell}=aircraftSkin(t,far)
  const body:Frame[]=[[-.457,.079,.167,.025],[-.39,.015,.19,.073],
    [-.283,-.029,.216,.109],[-.156,-.05,.235,.127],
    [.114,-.049,.211,.129],[.245,-.035,.18,.115],
    [.351,.008,.14,.102],[.441,.055,.114,.077],[.482,.082,.109,.026]]
  pod('steel',body,1,.57)
  jacket('armor',body.slice(1,7),-.697,.697,1,.006,.57)
  jacket('armor',body.slice(5),1.424,4.859,1,.005,.57)
  // Rounded armoured pressure cell. The two front panes run down to the
  // chin optics for a clear view of the drop, with separate side windows.
  const cell:Frame[]=[[.131,.108,.233,.072],[.234,.107,.247,.105],
    [.292,.093,.232,.113],[.38,.07,.199,.099],[.443,.083,.16,.073]]
  pod('armor',cell,1,.58)
  greenhouse([[.234,.159,.236,.108],[.286,.151,.245,.115],
    [.341,.142,.228,.112],[.392,.118,.209,.101],[.444,.098,.167,.075],
    [.467,.1,.128,.047]],[1,3,4],true)
  const crown:Frame[]=[[-.396,.139,.214,.026],[-.27,.14,.274,.051],
    [-.113,.133,.292,.084],[.043,.121,.266,.082],
    [.163,.133,.26,.104],[.261,.171,.26,.113],[.347,.19,.233,.087]]
  pod('steel',crown,1,.68,far?8:16)
  jacket('armor',crown.slice(1,6),-1.116,1.129,1,.004,.68)
  if(!far){
    jacket('steel',cell.slice(1),1.249,2.369,1,.006,.58)
    jacket('steel',cell.slice(1),-2.369,-1.249,1,.006,.58)
    jacket('armor',crown.slice(4),-.881,.881,1,.008,.68)
    jacket('steel',crown.slice(4,6),-.736,.736,1,.012,.68)
    jacket('armor',crown.slice(4,6),-.629,.632,1,.015,.68)
    // Two articulated cheek cameras share an armoured stabiliser ring.
    disc('steel',.396,.024,0,.054,.034,18)
    disc('recess',.396,.015,0,.045,.011,20)
    disc('trim',.396,.01,0,.042,.007,20)
    pod('steel',[[.356,-.013,.018,.016],[.396,-.022,.033,.041],[.437,-.017,.024,.033]],1,.69,14)
    lens(.431,.006,.012,.015)
    lens(.433,.006,-.017,.009,1,true)
    // Twin axial oil coolers and recessed lifting points along the roof.
    jacket('recess',crown.slice(1,4),-.497,.497,1,.012,.68)
    for(let i=0;i<12;i++){
      const x=-.245+i*.022,h=x<-.113?.286+.11*(x+.27):.303-.165*(x+.113)
      const r=.031+.035*Math.min(1,(x+.25)*6)
      const w=r*.64
      flightHinge(t,'charge','xy',x-.006,h,.75,p=>{
        p.loft('steel',[[x-.008,h-.004,h+.003,w],[x+.009,h-.001,h+.006,w]],1,.19)
        p.block('trim',x+.008,h+.004,0,.003,.003,w*1.71)
      })
    }
    disc('steel',.151,.268,0,.031,.01,18)
    disc('armor',.151,.277,0,.024,.005,16)
    disc('glass',.151,.281,0,.013,.003,16)
  }

  for(const s of [-1,1]){
    // A full-depth lower shoulder covers the return path of the gear.
    // Keep its upper edge inside the forward and rear fan cut-outs.
    const shoulder:Frame[]=[[-.364,.033,.154,.026,.083],[-.285,-.013,.176,.044,.109],
      [-.174,-.036,.18,.052,.106],[-.057,-.039,.197,.061,.108],
      [.088,-.032,.164,.049,.105],[.226,-.01,.131,.041,.102],
      [.349,.019,.123,.031,.101],[.432,.047,.097,.018,.077]]
    pod('steel',shoulder,s,.57,far?6:18)
    jacket('armor',shoulder.slice(1),1.131,2.451,s,.006,.57)
    wheelWell([[-.287,.003,.078,.023,.113],[-.211,-.039,.092,.034,.129],
      [-.129,-.053,.101,.038,.121],[.104,-.045,.095,.036,.121],
      [.246,-.011,.094,.029,.114],[.294,.012,.1,.017,.102]],s)
    // The carry-through spars form a rigid H between the two rings.
    // Neither the flight deck nor the belly intrudes into the inlet.
    const bridge:Frame[]=[[-.09,.187,.239,.027,.328],[-.066,.132,.267,.065,.316],
      [-.022,.096,.264,.078,.311],[.034,.08,.216,.068,.308],
      [.087,.115,.166,.022,.308]]
    pod('steel',bridge,s,.62,far?6:16)
    jacket('armor',bridge,-1.053,1.421,s,.005,.62)
    const rib:Frame[]=[[-.142,.134,.213,.029,.121],[-.081,.094,.26,.088,.168],
      [-.036,.073,.263,.097,.181],[.017,.074,.238,.096,.172],[.081,.101,.191,.054,.133]]
    pod('armor',rib,s,.56,far?7:16)
    jacket('steel',rib.slice(1,4),-.539,1.01,s,.004,.56)
    shaft('steel',[-.062,.192,.244],[-.059,.191,.329],.041,s,far?6:16)
    shaft('armor',[.02,.157,.212],[.021,.149,.314],.033,s,far?6:16)
    // Two turbo-generators in the aft shoulders feed the electric
    // lift motors. The canted tails sit outside the engine nozzles.
    const nacelle:Frame[]=[[-.414,.069,.164,.044,.092],[-.341,.058,.227,.052,.098],
      [-.206,.064,.253,.06,.095],[-.104,.108,.277,.062,.093],
      [.015,.124,.268,.061,.102],[.102,.17,.236,.043,.095]]
    pod('steel',nacelle,s,.66,far?7:16)
    jacket('armor',nacelle.slice(0,4),-.696,1.117,s,.005,.66)
    nozzle(-.451,.116,.092,.041,.047,s,false,'travel')
    rudder([[.148,-.403,-.26,.106,.022],[.205,-.427,-.273,.125,.018],
      [.309,-.488,-.382,.165,.016],[.336,-.491,-.409,.169,.011]],s)
    if(!far){
      // Folded reverser cover and the pressure duct over the engine.
      jacket('team',nacelle.slice(1,3),-.183,.522,s,.011,.66)
      jacket('recess',nacelle.slice(3),-.272,1.189,s,.009,.66)
      for(let i=0;i<6;i++){
        const x=-.092+.027*i,h=i<4?.287-i*.0021:.285-(i-3)*.0094
        shaft('steel',[x,h,.093],[x+.004,h-.022,.158],.006,s,7)
      }
      jacket('armor',bridge.slice(1,4),-.481,.829,s,.01,.62)
      jacket('team',bridge.slice(1,3),-.346,.724,s,.014,.62)
      jacket('recess',bridge.slice(1,4),1.262,1.978,s,.011,.62)
      // The transfer gearbox is accessible from the outer face of the
      // spar. A recessed drive cap and the two angled lines run back to
      // the motor collars, clear of both moving blade envelopes.
      const cap=(tag:'steel'|'trim'|'recess'|'armor',a:number,b:number,r:number,d=r)=>
        shaft(tag,[-.015,.178,a],[-.015,.178,b],r,s,20,d)
      cap('steel',.347,.385,.057,.048)
      cap('recess',.383,.396,.049,.041)
      cap('armor',.395,.403,.04,.036)
      cap('steel',.402,.408,.026)
      cap('trim',.407,.409,.012)
      for(const d of [-1,1]){
        const x=-.015+.041*d,h=.172-.032*d
        shaft('steel',[-.014+d*.021,.138,.364],[x,h-.012,.381],.009,s)
        shaft('trim',[x,h-.012,.381],[x+.022*d,h+.012,.357],.006,s)
        shaft('steel',[x+.022*d,h+.012,.357],[x+.028*d,h+.022,.343],.011,s)
        shaft('steel',[.206+.034*d,.265,.05],[.206+.034*d,.278,.05],.006,s)
      }
      jacket('steel',bridge.slice(1,4),-.445,.246,s,.015,.62)
      jacket('recess',bridge.slice(1,4),-.355,.154,s,.018,.62)
      for(const [x,h] of [[-.048,.281],[-.029,.281],[-.01,.27],[.01,.252]]){
        shaft('steel',[x,h,.287],[x,h+.004,.332],.004,s,7)
      }
      shaft('steel',[-.039,.129,.211],[-.029,.091,.284],.016,s,10)
      shaft('trim',[-.031,.107,.26],[-.022,.086,.311],.01,s,10)
      for(const z of [.194,.263,.314]){
        disc('recess',-.042,.247,z,.022,.015,14,s)
        disc('steel',-.042,.259,z,.016,.007,14,s)
        disc('trim',-.042,.264,z,.008,.006,8,s)
      }
      jacket('team',shoulder.slice(5,7),1.021,1.78,s,.011,.57)
      jacket('steel',shoulder.slice(5,7),1.101,1.295,s,.015,.57)
      shaft('steel',[.302,.09,.148],[.304,.125,.156],.006,s)
      shaft('steel',[.324,.09,.147],[.324,.126,.156],.006,s)
      shaft('trim',[.3,.125,.155],[.326,.126,.156],.003,s)
      jacket('recess',shoulder.slice(2,5),1.461,1.854,s,.011,.57)
      for(let j=1;j<6;j++){
        const [x,b,h,r,z]=shoulder[j]
        jacket('steel',[[x-.009,b,h,r,z],[x+.009,b,h,r,z]],1.021,2.49,s,.015,.57)
      }
      // Camera cover with downward taxi lamps and handholds under the
      // glazing. A forward-facing lamp on each side marks the nose.
      pod('steel',[[.341,.052,.123,.02,.103],[.393,.047,.113,.026,.106],
        [.445,.063,.103,.016,.088]],s,.67,12)
      lens(.441,.084,.089,.011,s,true)
      shaft('steel',[.292,.132,.121],[.37,.111,.116],.005,s)
      shaft('trim',[.307,.128,.123],[.345,.118,.121],.004,s)
    }
    for(const {x,h,z,r} of cargoFans){
      // Lift ring trunnions on the inboard rim. Keep every return tube
      // out of the swept blade radius, including at the top of the bell.
      for(const d of [-1,1]){
        const a=x+d*.057
        shaft('steel',[a,h-.013,.111],[a,h+.014,z-r*.963],.019,s,far?6:12)
        if(far)continue
        shaft('armor',[a,h+.026,.126],[a,h+.025,z-r*.993],.016,s,10)
        disc('steel',a,h+.031,z-r*.991,.012,.011,10,s)
        disc('trim',a,h+.041,z-r*.991,.006,.004,8,s)
      }
    }
  }
}
