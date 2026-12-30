import type {AirframeTools,FlightStation} from './aviation.ts'
import type {Point,Frame} from './hulls.ts'
import {aircraftSkin} from './aircraftSkin.ts'

// Close-coupled front stabilizers balance the swept-forward wingtips.
// The two compressor decks are also the AA station shoulders. Keep the
// twin canted tails low enough for the launchers to train over them.
export function interceptor(t:AirframeTools,far:boolean,racks:readonly FlightStation[]){
  const {shell,loft,disc,grille}=t
  const {pod,jacket,shaft,foil,rudder,nozzle,blister,wheelWell,lens}=aircraftSkin(t,far)
  const mid:Frame[]=[[-.398,.123,.182,.035],[-.336,.082,.195,.065],
    [-.24,.06,.229,.082],[-.108,.039,.236,.089],[.036,.031,.226,.113],
    [.134,.047,.214,.1],[.241,.069,.192,.082],[.336,.083,.166,.062],
    [.417,.102,.144,.043],[.472,.11,.136,.023]]
  pod('armor',mid,1,.65)
  jacket('steel',mid.slice(1,8),-.544,.544,1,.005,.65)
  const radome:Frame[]=[[.383,.089,.152,.051],[.43,.101,.142,.041],
    [.479,.111,.135,.026],[.524,.119,.127,.004]]
  pod('steel',radome,1,.84,far?8:18)
  jacket('armor',radome,-1.05,1.04,1,.005,.84)
  if(!far){
    jacket('recess',[[.397,.092,.149,.049],[.402,.093,.148,.048]],-2.8,2.83,1,.007,.84)
    disc('trim',.52,.123,0,.002,.027,8,1,true)
    // Sensor below the nose, clear of the single gun's seating flange.
    pod('recess',[[.274,.053,.11,.031],[.323,.048,.097,.028],[.363,.075,.104,.017]],1,.65,12)
    pod('glass',[[.308,.045,.072,.026],[.329,.049,.072,.024],[.351,.064,.079,.013]],1,.8,14)
  }
  // Crown flows into an unbroken flush pressure blister. A single
  // armoured frame divides the forward pane at the cockpit sill.
  pod('steel',[[-.298,.147,.222,.034],[-.106,.191,.252,.048],
    [.065,.183,.258,.053],[.183,.174,.221,.056],[.267,.163,.194,.044]],1,.73,far?8:16)
  blister([[.026,.151,.245,.045],[.097,.145,.274,.055],[.161,.138,.279,.058],
    [.211,.131,.263,.059],[.265,.129,.231,.047],[.317,.119,.183,.036],
    [.342,.113,.16,.024]],[1,3,5])
  if(!far){
    pod('steel',[[-.306,.187,.222,.02],[-.241,.195,.246,.036],
      [-.18,.206,.25,.036],[-.124,.227,.249,.024]],1,.64,14)
    pod('armor',[[-.289,.214,.227,.021],[-.224,.237,.252,.031],
      [-.176,.231,.253,.028],[-.145,.221,.247,.016]],1,.59,14)
    disc('recess',-.196,.25,0,.018,.005,14)
    disc('steel',-.196,.254,0,.013,.004,14)
    disc('glass',-.196,.257,0,.009,.003,14)
    if(!racks.some(r=>r.top&&!r.z)){
      pod('steel',[[-.117,.229,.248,.021],[-.086,.244,.264,.038],[-.042,.234,.262,.029],
        [.036,.217,.249,.014]],1,.59,14)
      disc('recess',-.075,.259,0,.021,.006,16)
      disc('armor',-.075,.264,0,.017,.004,16)
    }
  }
  for(const s of [-1,1]){
    // Deep chine from the intake splitter up to the radar aperture.
    const chine:Frame[]=[[.002,.101,.199,.046,.089],[.112,.109,.199,.043,.097],
      [.213,.115,.177,.034,.081],[.302,.115,.161,.028,.062],
      [.404,.115,.132,.009,.046],[.454,.119,.125,.004,.031]]
    pod('steel',chine,s,.51,far?6:14)
    jacket('armor',chine,-.58,1.234,s,.003,.51)
    if(!far){
      jacket('team',chine.slice(2,5),.69,1.209,s,.005,.51)
      pod('glass',[[.231,.128,.15,.006,.112],[.268,.124,.15,.008,.101],
        [.302,.12,.143,.007,.085]],s,.49,10)
      shaft('steel',[.25,.124,.107],[.336,.131,.082],.004,s)
      loft('armor',[[.102,.153,.209,.009,.071],[.198,.148,.198,.014,.068],
        [.295,.135,.176,.008,.055]],s,.27)
    }
    // Forward controls are separate from the wing, with an overhanging
    // hinge fairing either side of the canard root.
    foil([[.084,.133,.255,.171,.032],[.155,.141,.239,.184,.028],
      [.25,.212,.287,.183,.016],[.314,.258,.306,.159,.01]],s,'canard',undefined,[1,2,'travel',-.258])
    pod('steel',[[.105,.136,.184,.011,.114],[.183,.143,.218,.034,.134],
      [.246,.152,.198,.015,.148]],s,.61,far?6:14)
    disc('armor',.185,.203,.131,.024,.015,far?8:18,s)
    if(!far){
      disc('steel',.185,.217,.131,.017,.005,16,s)
      disc('trim',.185,.221,.131,.009,.005,10,s)
      pod('steel',[[.228,.161,.189,.006,.29],[.265,.15,.19,.012,.303],
        [.318,.153,.164,.006,.315]],s,.72,12)
      lens(.318,.159,.315,.006,s)
    }
    // The tip loom is physically housed in the terminal fairing. Keep a
    // visible cleft between the tip rail and the inner forward stabilizer.
    foil([[.117,-.329,.089,.125,.082],[.237,-.301,.018,.146,.064],
      [.351,-.182,.036,.139,.045,.021],[.467,-.06,.129,.147,.033,.009],
      [.541,.017,.195,.168,.024,.009],[.588,.085,.207,.212,.019],
      [.618,.122,.218,.274,.01]],s,'main',[.74,.864])
    const tip:Frame[]=[[.004,.146,.18,.006,.537],[.058,.132,.197,.019,.55],
      [.152,.15,.206,.021,.556],[.204,.157,.191,.016,.563],[.249,.17,.185,.006,.568]]
    pod('steel',tip,s,.65,far?6:12)
    if(!far){
      jacket('armor',tip.slice(1,4),-.726,1.901,s,.005,.65)
      jacket('team',[[.128,.146,.205,.021,.556],[.153,.15,.206,.021,.556]],
        -.735,1.97,s,.007,.65)
      lens(.245,.178,.568,.008,s,true)
      shaft('steel',[.09,.196,.568],[.164,.251,.611],.006,s)
      pod('armor',[[.101,.228,.252,.006,.605],[.174,.252,.283,.012,.616],
        [.235,.266,.276,.004,.622]],s,.59,10)
      disc('light',.226,.271,.622,.004,.013,8,s,true)
    }
    const duct:Frame[]=[[-.345,.063,.207,.071,.143],[-.227,.044,.245,.099,.144],
      [-.112,.045,.246,.113,.153],[-.007,.05,.219,.099,.147],
      [.074,.063,.206,.064,.142],[.113,.079,.186,.046,.143]]
    pod('steel',duct,s,.6,far?8:18)
    jacket('armor',duct.slice(0,5),-.837,1.314,s,.005,.6)
    jacket('armor',duct.slice(1,6),1.843,2.877,s,.006,.6)
    // Raked diverter lip surrounds a setback diffuser. Inner turning
    // vanes follow the inlet's incline, not the vehicle's world axes.
    const ramp=(x:number,k:number):Point[]=>[
      [x-.019,.125-.048*k,.151-.049*k],[x,.125+.047*k,.151-.051*k],
      [x+.009,.125+.065*k,.151+.039*k],[x-.009,.125-.044*k,.151+.054*k],
      [x-.017,.125-.057*k,.151-.034*k]]
    shell('recess',[ramp(.105,.962),ramp(.116,.944)],s)
    const rims=[ramp(.078,1.096),ramp(.146,1),ramp(.147,.91),ramp(.109,.836)]
    for(let i=0;i<5;i++)shell(i===1?'armor':'steel',[i,(i+1)%5].map(k=>rims.map(r=>r[k])),s)
    if(!far){
      for(let j=-1;j<=1;j++){
        shaft('steel',[.113,.085,.154+j*.021],[.129,.17,.151+j*.021],.004,s)
      }
      const collar:Frame[]=[[-.289,.089,.209,.064,.208],[-.192,.08,.242,.081,.204],
        [-.059,.071,.242,.074,.208],[.032,.082,.198,.039,.188]]
      pod('steel',collar,s,.55,14)
      jacket('armor',collar.slice(0,3),-.82,1.62,s,.005,.55)
      shaft('trim',[-.221,.179,.289],[-.113,.171,.287],.004,s)
      const hatch:Frame[]=[[-.281,.099,.221,.094,.159],[-.222,.09,.244,.11,.157],
        [-.18,.091,.252,.105,.177]]
      jacket('steel',hatch,.464,1.554,s,.012,.6)
      jacket('armor',hatch,.563,1.438,s,.016,.6)
      for(const x of [-.23,-.191]){
        const z=x<-.21?.265:.281
        shaft('steel',[x,.171,z],[x,.174,z+.022],.008,s)
        shaft('trim',[x,.172,z+.014],[x,.173,z+.024],.005,s)
      }
      grille(-.203,.246,.128,.066,.046,s)
      // Retracted main gear doors sit inboard of the train axis.
      wheelWell([[-.267,.068,.1,.021,.137],[-.184,.035,.106,.046,.127],
        [-.018,.027,.089,.056,.117],[.084,.039,.092,.045,.102],[.177,.061,.086,.017,.089]],s)
    }
    nozzle(-.413,.142,.14,.068,.093,s,false,'load')
    // Cant outward for roll authority without raising the rudders into
    // the line of the dorsal launchers. Light fins clear a level shot.
    foil([[.119,-.373,-.212,.14,.029],[.232,-.406,-.278,.142,.025],
      [.343,-.462,-.391,.148,.015],[.375,-.465,-.421,.16,.009]],s,'tail',undefined,[1,2,'charge',.174])
    rudder([[.144,-.322,-.12,.204,.018],[.192,-.381,-.197,.236,.015],
      [.263,-.435,-.349,.318,.009],[.275,-.439,-.364,.33,.007]],s)
    if(!far){
      pod('steel',[[-.377,.149,.176,.009,.247],[-.296,.127,.207,.023,.219],
        [-.193,.147,.232,.021,.226],[-.153,.178,.204,.011,.239]],s,.52,12)
      shaft('steel',[-.326,.179,.239],[-.35,.213,.27],.006,s)
      shaft('trim',[-.313,.166,.23],[-.326,.179,.239],.004,s)
    }
  }
}
