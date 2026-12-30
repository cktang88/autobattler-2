import type {AirframeTools,FlightStation} from './aviation.ts'
import type {Frame,Point} from './hulls.ts'
import {aircraftSkin,flightHinge} from './aircraftSkin.ts'
import {rotaryTools} from './rotaryTools.ts'

// Twin high-bypass engines sit above the wing. A stator and spinner are
// visible deep inside the rolled lips. Keep the two attachment rails and
// the arched reverser fairings outside the compressor flow.
export function strikeJet(t:AirframeTools,far:boolean,racks:readonly FlightStation[]){
  const {loft,block,grille,disc}=t
  const {pod,jacket,shaft,foil,rudder,nozzle,blister,wheelWell,lens}=aircraftSkin(t,far)
  const hull:Frame[]=[[-.534,.181,.212,.017],[-.467,.139,.244,.034],
    [-.331,.089,.24,.049],[-.248,.057,.222,.076],[-.13,.029,.223,.105],
    [.017,.017,.246,.117],[.107,.013,.236,.119],[.237,.016,.211,.098],
    [.343,.031,.181,.076],[.411,.049,.162,.064],[.46,.063,.13,.039],
    [.496,.082,.114,.02]]
  pod('steel',hull,1,.68)
  jacket('armor',hull.slice(1,5),-1.499,1.499,1,.006,.68)
  jacket('armor',hull.slice(5),-1.214,1.214,1,.005,.68)
  jacket('armor',hull.slice(4,10),2.537,3.763,1,.004,.68)
  pod('armor',[[-.263,.131,.238,.021],[-.168,.132,.256,.047],
    [-.038,.206,.275,.076],[.097,.208,.271,.072],[.178,.192,.245,.052]],1,.76,far?8:16)
  blister([[.049,.131,.252,.057],[.137,.135,.306,.076],[.191,.129,.319,.071],
    [.229,.12,.311,.071],[.29,.121,.274,.061],[.346,.114,.204,.049],
    [.377,.105,.162,.039]],[1,3,5])
  const snout:Frame[]=[[.344,.054,.164,.074],[.408,.05,.169,.069],
    [.46,.063,.15,.054],[.493,.083,.134,.04],[.517,.096,.119,.022]]
  pod('steel',snout,1,.73,far?8:18)
  jacket('armor',snout.slice(1),-1.207,1.207,1,.007,.73)
  if(!far){
    // A low optical drum on the nose, two receivers and a pressure tap.
    pod('steel',[[.329,.046,.1,.021],[.381,.014,.095,.042],
      [.414,.02,.091,.044],[.444,.044,.083,.03]],1,.77,16)
    lens(.443,.059,.005,.026,1,true)
    lens(.469,.091,.033,.009)
    shaft('steel',[.455,.108,.043],[.506,.107,.032],.005)
    disc('trim',.502,.107,.032,.003,.03,8,1,true)
    jacket('recess',[[.414,.053,.164,.068],[.419,.054,.16,.067]],-1.8,1.8,1,.008,.73)
    if(!racks.some(r=>r.top&&!r.z))grille(-.049,.272,0,.072,.059,1)
    grille(-.182,.249,0,.052,.045,1)
    disc('recess',-.523,.198,0,.024,.019,16,1,true)
    disc('glass',-.538,.198,0,.017,.02,16,1,true)
  }
  for(const s of [-1,1]){
    // A heavy cockpit tub and a tapered below-sill maintenance door.
    const tub:Frame[]=[[-.109,.066,.193,.017,.106],[.089,.038,.227,.029,.111],
      [.169,.036,.209,.033,.104],[.293,.061,.184,.023,.085],
      [.352,.073,.153,.019,.07],[.412,.079,.128,.009,.062]]
    pod('armor',tub,s,.53,far?6:16)
    jacket('steel',tub.slice(1,6),1.558,2.204,s,.007,.53)
    jacket('team',tub.slice(2,6),1.22,1.492,s,.005,.53)
    if(!far){
      const access:Frame[]=[[.127,.061,.21,.018,.12],[.17,.056,.207,.028,.112],
        [.249,.068,.192,.021,.099],[.281,.079,.169,.009,.095]]
      jacket('recess',access,.583,2.331,s,.007,.49)
      jacket('armor',access,.675,2.213,s,.01,.49)
      shaft('trim',[.133,.187,.14],[.256,.172,.12],.003,s)
      loft('steel',[[.249,.094,.146,.004,.115],[.29,.096,.148,.012,.109],[.344,.102,.137,.009,.087]],s)
      shaft('steel',[.294,.097,.118],[.346,.089,.101],.004,s)
      lens(.344,.108,.094,.009,s)
      for(const d of [.143,.178]){
        block('steel',d,.112,.15,.014,.016,.007,s,.26)
      }
    }
    // Outer wings break downward, then turn up into small endplates
    // behind the long outboard fairings. Keep a broad, high-lift root.
    foil([[.073,-.198,.188,.124,.074],[.218,-.206,.156,.141,.065],
      [.316,-.202,.113,.145,.049],[.439,-.204,.078,.148,.039,.014],
      [.531,-.205,.044,.124,.028,.014],[.568,-.216,.006,.101,.018,.01],
      [.618,-.213,-.083,.116,.013],[.636,-.218,-.139,.159,.009]],s,'main',[.563,.676],[2,4,'travel',.198])
    const tip:Frame[]=[[-.302,.109,.134,.009,.576],[-.218,.076,.154,.022,.574],
      [-.066,.072,.126,.026,.578],[.012,.072,.125,.019,.581],
      [.089,.097,.117,.006,.586]]
    pod('steel',tip,s,.65,far?6:16)
    jacket('armor',tip.slice(1,4),-1.23,1.51,s,.005,.65)
    rudder([[.123,-.238,-.129,.574,.011],[.172,-.262,-.198,.596,.009],
      [.232,-.311,-.26,.622,.007],[.244,-.321,-.277,.624,.005]],s)
    if(!far){
      lens(.078,.105,.586,.011,s,true)
      disc('steel',-.317,.126,.578,.008,.041,10,s,true)
      disc('light',-.321,.126,.578,.005,.008,8,s,true)
      // Two split flap actuators and a shallow ram-air plenum.
      for(const z of [.352,.489]){
        pod('steel',[[-.254,.078,.093,.005,z],[-.182,.067,.131,.016,z],
          [-.058,.071,.147,.013,z],[-.002,.114,.14,.008,z]],s,.67,10)
        shaft('trim',[-.234,.088,z],[-.156,.069,z],.005,s)
      }
    }
    // The wheel doors form the lower faces of the two sponsons. The
    // forward crown carries a small independent observation window.
    const bay:Frame[]=[[-.23,.071,.17,.021,.264],[-.13,.029,.204,.044,.271],
      [.04,.027,.205,.052,.27],[.144,.035,.17,.054,.269],
      [.237,.066,.164,.04,.265],[.282,.094,.148,.022,.265]]
    pod('steel',bay,s,.62,far?6:16)
    jacket('armor',bay.slice(1,6),-1.588,1.566,s,.006,.62)
    if(!far){
      jacket('team',[[.16,.038,.17,.053,.269],[.192,.047,.166,.05,.268]],
        -1.689,1.601,s,.009,.62)
      lens(.273,.119,.265,.02,s)
      wheelWell([[-.124,.061,.111,.018,.232],[-.049,.019,.108,.049,.22],
        [.08,.004,.119,.044,.215],[.15,.012,.105,.044,.213],[.219,.051,.091,.016,.212]],s)
      wheelWell([[.142,.065,.101,.021,.073],[.244,.011,.108,.03,.067],
        [.291,.018,.113,.03,.057],[.349,.043,.086,.014,.049]],s)
      shaft('steel',[.105,.119,.328],[.238,.127,.31],.007,s)
      shaft('trim',[.181,.124,.325],[.248,.132,.306],.005,s)
    }
    // Wide exhaust ramp with a high horizontal stabilizer in clean air.
    // The hot exhaust passes above the stabilizer and between both
    // fins at zero angle of attack, even with the elevator raised.
    foil([[.021,-.538,-.341,.18,.029],[.219,-.534,-.383,.162,.026],
      [.337,-.528,-.416,.206,.016],[.398,-.546,-.464,.239,.008]],s,'tail',undefined,[1,2,'vent',-.225])
    rudder([[.141,-.523,-.413,.302,.013],[.211,-.534,-.381,.302,.016],
      [.376,-.541,-.456,.335,.01],[.395,-.546,-.471,.339,.007]],s)
    if(!far){
      pod('steel',[[-.561,.199,.22,.008,.311],[-.528,.168,.24,.023,.307],
        [-.473,.187,.236,.024,.3],[-.389,.191,.207,.008,.301]],s,.62,12)
      disc('glass',-.566,.209,.31,.008,.011,10,s,true)
      shaft('trim',[-.502,.235,.311],[-.498,.306,.331],.004,s)
    }
    // Aft engine cradles transfer thrust to the wing spar, with raised
    // nacelles to keep both inlet and exhaust clear of the moving stores.
    const support:Frame[]=[[-.394,.151,.232,.016,.157],[-.336,.107,.289,.034,.146],
      [-.233,.088,.295,.049,.123],[-.146,.103,.285,.057,.12],[-.036,.146,.209,.052,.119]]
    pod('steel',support,s,.61,far?6:16)
    jacket('armor',support.slice(1,5),1.293,2.674,s,.005,.61)
    if(!far){
      shaft('steel',[-.294,.138,.143],[-.227,.255,.25],.017,s)
      shaft('steel',[-.255,.139,.141],[-.121,.233,.228],.013,s)
      shaft('trim',[-.297,.125,.143],[-.261,.168,.177],.009,s)
    }
    const z=.19,y=.302,r=.091
    const fan:Frame[]=[[-.368,.223,.362,.068,z],[-.302,.191,.391,.087,z],
      [-.203,.174,.423,.098,z],[-.125,.17,.427,.1,z],
      [-.075,.178,.423,.098,z],[-.024,.196,.391,.084,z]]
    pod('steel',fan,s,.84,far?10:26)
    jacket('armor',fan.slice(0,3),-.96,1.478,s,.007,.84)
    jacket('armor',fan.slice(2,5),-1.087,1.708,s,.006,.84)
    jacket('armor',fan.slice(1,5),1.898,2.509,s,.005,.84)
    nozzle(-.432,.299,z,.069,.081,s,false,'load')
    const rim:Frame[]=[[-.104,.181,.418,.097,z],[-.047,.182,.419,.095,z],
      [-.021,.19,.412,.091,z],[-.014,.197,.406,.085,z],
      [-.015,.205,.398,.079,z],[-.024,.211,.391,.075,z]]
    pod('steel',rim,s,.9,far?10:28)
    pod('recess',[[-.028,.209,.393,.075,z],[-.022,.211,.391,.075,z]],s,.96,far?10:22)
    if(!far){
      jacket('trim',rim.slice(2,4),-2.84,2.83,s,.0019,.9)
      jacket('steel',[[-.21,.174,.425,.098,z],[-.195,.174,.425,.098,z]],
        -1.479,1.789,s,.011,.84)
      // The two halves of the cowl open at this recessed seam. Hinges
      // on the upper rail are offset from the aft compression fittings.
      const hatch:Frame[]=[[-.187,.172,.423,.1,z],[-.123,.169,.428,.1,z],
        [-.084,.178,.426,.1,z]]
      jacket('recess',hatch,.346,1.318,s,.009,.84)
      jacket('armor',hatch,.406,1.186,s,.012,.84)
      shaft('steel',[-.183,.408,.253],[-.09,.411,.254],.006,s)
      shaft('trim',[-.145,.407,.254],[-.116,.41,.254],.007,s)
      for(const x of [-.162,-.108]){
        shaft('steel',[x,.349,.279],[x,.352,.301],.009,s)
        shaft('trim',[x,.351,.298],[x,.351,.303],.005,s)
      }
      jacket('steel',[[-.284,.19,.396,.09,z],[-.264,.187,.399,.091,z]],
        -.815,1.504,s,.008,.84)
      shaft('steel',[-.328,.362,.236],[-.209,.401,.245],.007,s)
      shaft('trim',[-.304,.374,.241],[-.254,.389,.244],.005,s)
      // Twisted bypass fan and a curved, non-reflecting centrebody.
      flightHinge(t,'spin','yz',y,s*z,s*Math.PI*2,rotor=>{
        const edge=rotaryTools(rotor,false)
        // A circular tip path fits entirely inside the shallow oval
        // intake even when the disk has turned a quarter revolution.
        for(let i=0;i<15;i++){
          function ring(q:number):Point[]{
            const p=(x:number,f:number):Point=>{
              const a=(i+f)*Math.PI*2/15+q*.41
              return [x,y+r*q*Math.cos(a),z+r*q*Math.sin(a)]
            }
            return [p(-.021,.765),p(-.016,.645),p(-.014,.413),p(-.016,.154),p(-.021,0)]
          }
          rotor.shell('armor',[ring(.198),ring(.522),ring(.801)],s)
          edge.shaft('trim',ring(.251)[3],ring(.736)[3],.0021,s,6)
        }
      })
      pod('steel',[[-.025,.276,.326,.024,z],[-.017,.272,.329,.023,z],
        [.002,.282,.314,.014,z],[.009,.296,.305,.004,z]],s,1,16)
      disc('trim',-.008,.3,z,.018,.004,16,s,true)
      // Reverser rails, stowed clamshell and two accessible latches.
      const rail:Frame[]=[[-.352,.254,.316,.014,.261],[-.264,.236,.354,.027,.271],
        [-.118,.251,.348,.026,.278],[-.075,.272,.314,.011,.286]]
      pod('steel',rail,s,.61,12)
      jacket('armor',rail.slice(1,4),.721,1.403,s,.004,.61)
      shaft('trim',[-.301,.288,.293],[-.113,.288,.304],.006,s)
      for(const x of [-.243,-.145]){
        shaft('steel',[x,.271,.298],[x,.32,.302],.007,s)
        shaft('trim',[x,.281,.302],[x,.3,.304],.008,s)
      }
      if(!racks.some(r=>r.top&&r.z)){
        pod('steel',[[-.25,.383,.401,.024,.19],[-.204,.387,.432,.037,.19],
          [-.156,.396,.433,.039,.19],[-.113,.401,.429,.028,.19]],s,.66,12)
        grille(-.185,.43,.191,.062,.052,s)
      }
    }
  }
}
