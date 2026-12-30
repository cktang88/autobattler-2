import type {AirframeTools} from './aviation.ts'
import type {Frame,Point,Surface} from './hulls.ts'
import {aircraftSkin,flightHinge} from './aircraftSkin.ts'

// Shoulder inlet. The lip advances over the centre of the throat, then
// sweeps aft into the outer wing. Carry that same curve into the splitter
// and the inner wall so there is an actual shadow under the overhang.
function inlet(t:AirframeTools,far:boolean,s:number){
  const {shell}=t
  const count=far?6:18
  function section(u:number){
    const arch=(1-u*u)**.68
    const x=.132-.043*u+.067*arch
    const floor=.212-.011*u-.003*u*u
    const z=.154+.082*u
    const roof=floor+.042*arch
    const p=(dx:number,y:number):Point=>[x+dx,y,z]
    return {p,floor,roof,arch}
  }
  function strip(tag:Surface,profile:(row:ReturnType<typeof section>)=>Point[],width=1){
    shell(tag,Array.from({length:count+1},(_,i)=>profile(section((2*i/count-1)*width))),s)
  }
  strip('armor',({p,roof,arch})=>[
    p(-.133,.231-.022*(1-arch)),p(-.073,roof+.003),p(-.024,roof+.007),
    p(.001,roof+.002),p(-.008,roof-.005),p(-.054,roof-.006),p(-.117,.216)])
  strip('recess',({p,roof,floor})=>[p(-.062,floor-.004),p(-.063,roof),
    p(-.026,roof-.004),p(-.027,floor-.004)],.955)
  strip('steel',({p,floor,arch})=>[p(-.041,floor-.013),p(-.03,floor+.004),
    p(.024,floor),p(.079*arch+.024,floor-.024),p(.009,floor-.032)])
  if(far)return
  strip('steel',({p,roof})=>[p(-.021,roof+.007),p(-.006,roof+.006),
    p(.002,roof+.002),p(-.004,roof-.005),p(-.011,roof-.002)])
  strip('trim',({p,roof})=>[p(-.008,roof+.005),p(-.003,roof+.005),
    p(.001,roof+.003),p(-.005,roof+.002)],.901)
  // Two compressor paths share a single aperture. Shadow the splitter
  // and give each side its own pair of inlet guide vanes.
  for(const u of [-.64,-.34,0,.34,.64]){
    const w=u===0?.034:.012
    shell('steel',[-w,w].map(d=>{
      const {p,floor,roof}=section(u+d)
      const dx=u===0?-.001:-.016
      return [p(-.031,floor),p(-.031,roof),p(dx-.004,roof-.004),p(dx,floor+.001)]
    }),s)
  }
}

// A deep penetration wing. The centre pressure cabin and the two bays
// are structurally separate. Each shoulder draws air into a recessed
// pair of ducts above the magazine, then hides the turbine discharge in
// a broad ceramic-lined trough. Nothing projects above the intake lips.
export function penetrator(t:AirframeTools,far:boolean){
  const {disc,shell}=t
  const {pod,jacket,foil,greenhouse,lens,shaft,wheelWell}=aircraftSkin(t,far)
  const keel:Frame[]=[[-.463,.127,.157,.008],[-.357,.103,.187,.068],
    [-.23,.068,.204,.084],[-.064,.043,.227,.091],
    [.102,.032,.221,.107],[.214,.054,.219,.121],[.318,.091,.202,.095],
    [.402,.128,.178,.05],[.457,.139,.157,.011]]
  pod('armor',keel,1,.65)
  jacket('steel',keel.slice(1,7),-.526,.526,1,.004,.65)
  jacket('steel',keel.slice(5),1.26,5.014,1,.003,.65)
  const crown:Frame[]=[[-.345,.162,.193,.018],[-.219,.161,.231,.045],
    [-.049,.175,.24,.062],[.074,.186,.244,.067],
    [.18,.181,.253,.078],[.242,.17,.241,.085],[.311,.163,.213,.07]]
  pod('steel',crown,1,.56,far?8:18)
  jacket('armor',crown.slice(0,6),-.936,.936,1,.004,.56)
  greenhouse([[.203,.214,.252,.057],[.258,.206,.254,.064],
    [.287,.196,.251,.068],[.347,.178,.224,.052],
    [.397,.166,.187,.024]],[1,3],true)
  if(!far){
    // A faired satellite link and two service hatches lie along the
    // spine. No blade aerial above the skin of the airframe.
    const radome:Frame[]=[[-.123,.215,.242,.026],[-.08,.208,.26,.039],
      [.01,.206,.262,.039],[.067,.228,.251,.028]]
    pod('steel',radome,1,.6,16)
    jacket('armor',radome,-1.297,1.297,1,.005,.6)
    jacket('recess',radome.slice(1,3),-.296,.29,1,.009,.6)
    jacket('steel',radome.slice(1,3),-.245,.244,1,.011,.6)
    const hatch:Frame[]=[[.121,.229,.253,.023],[.151,.232,.261,.048],
      [.201,.229,.262,.056],[.235,.237,.255,.043]]
    pod('steel',hatch,1,.58,16)
    jacket('armor',hatch,-1.116,1.116,1,.004,.58)
    for(const s of [-1,1]){
      shaft('steel',[.149,.259,.034],[.205,.26,.039],.003,s,8)
      shaft('trim',[.151,.262,.034],[.173,.262,.036],.0016,s,6)
    }
    pod('steel',[[.313,.089,.133,.04],[.348,.087,.151,.048],[.414,.123,.154,.027]],1,.57,14)
    pod('glass',[[.329,.088,.103,.027],[.363,.086,.122,.038],[.403,.113,.142,.023]],1,.63,14)
    lens(.401,.13,0,.01)
  }

  for(const s of [-1,1]){
    // A continuous cranked leading edge with distinct inboard and
    // outboard control bays. The hot exhaust ends in the inner notch.
    foil([[.006,-.462,.452,.143,.062],[.086,-.351,.373,.148,.077],
      [.167,-.25,.291,.146,.071],[.226,-.212,.219,.141,.063],
      [.325,-.364,.09,.139,.05,.012],[.356,-.321,.027,.137,.046,.012],
      [.391,-.274,-.046,.131,.039,.021],[.444,-.363,-.144,.112,.031,.023],
      [.49,-.451,-.233,.101,.02,.02],[.519,-.46,-.302,.105,.014,.01],
      [.538,-.468,-.337,.142,.008,.011]],s,'main',[.775,.855],[2,3,'charge',-.17])
    // Faceted strips at the leading edge shelter the lateral apertures.
    const chine:Frame[]=[[-.338,.132,.152,.005,.538],[-.297,.102,.122,.009,.517],
      [-.229,.098,.122,.01,.489],[-.142,.108,.139,.013,.444],
      [-.043,.125,.153,.014,.391],[.033,.129,.154,.014,.356],
      [.096,.132,.157,.014,.325],[.222,.127,.161,.017,.226],
      [.293,.125,.163,.017,.167],[.382,.129,.163,.02,.087],[.449,.14,.158,.009,.021]]
    pod('steel',chine,s,.51,far?6:10)
    if(!far){
      jacket('glass',chine.slice(3,6),.266,2.023,s,.003,.51)
      jacket('armor',chine.slice(4,8),-.89,.25,s,.003,.51)
      jacket('glass',chine.slice(7,10),.94,2.09,s,.004,.51)
      for(const j of [2,5,7,9]){
        const [x,y,h,r,z]=chine[j]
        jacket('trim',[[x-.003,y,h,r,z],[x+.003,y,h,r,z!-.004]],-.69,1.83,s,.004,.51)
      }
      lens(.418,.142,.055,.007,s)
      // Outer split rudders lie flush in cruise. Opposed actuator
      // fairings and ceramic stripes mark their hinge axes.
      const rudder:Frame[]=[[-.453,.098,.113,.009,.501],[-.381,.088,.14,.019,.473],
        [-.305,.102,.158,.023,.452],[-.207,.126,.145,.007,.418]]
      pod('steel',rudder,s,.61,12)
      jacket('armor',rudder,-1.237,1.413,s,.004,.61)
      jacket('team',rudder.slice(1,3),-.603,.674,s,.008,.61)
      shaft('steel',[-.444,.111,.498],[-.346,.141,.464],.008,s)
      shaft('trim',[-.423,.116,.491],[-.378,.134,.476],.004,s)
      shaft('steel',[-.364,.088,.469],[-.275,.09,.438],.005,s)
    }
    // The inner section is the load-bearing box for a pair of weapons.
    // Its lower edges form the doors of the adjacent landing gear bogies.
    const nacelle:Frame[]=[[-.297,.103,.156,.072,.153],[-.209,.074,.188,.096,.153],
      [-.105,.066,.224,.095,.154],[.006,.062,.242,.09,.147],
      [.101,.066,.219,.086,.139],[.178,.079,.198,.077,.126],
      [.238,.092,.188,.066,.12],[.306,.105,.181,.034,.112]]
    pod('steel',nacelle,s,.54,far?8:20)
    jacket('armor',nacelle.slice(1),-.969,1.171,s,.004,.54)
    jacket('armor',nacelle.slice(1),1.679,3.669,s,.004,.54)
    wheelWell([[-.189,.095,.159,.015,.229],[-.137,.071,.154,.037,.221],
      [-.022,.065,.161,.039,.217],[.117,.081,.152,.033,.209],[.16,.116,.138,.013,.197]],s)
    // A hot plenum behind the aft face, followed by a cooled, gently
    // spreading trough. The dark annulus is visible between the vanes.
    const tray:Frame[]=[[-.351,.122,.139,.081,.165],[-.313,.108,.152,.093,.16],
      [-.243,.092,.171,.094,.156],[-.189,.091,.176,.083,.159]]
    pod('steel',tray,s,.49,far?6:14)
    const slot=(tag:Surface,x:number,r:number,top:number,h:number)=>{
      const lip:Frame[]=[[x,top-h,top,r,.148],[x+.021,top-h-.005,top+.003,r,.148]]
      pod(tag,lip,s,.417,far?6:12)
    }
    slot('recess',-.238,.067,.204,.031)
    slot('heat',-.24,.059,.196,.008)
    // The shallow plenum vents into an open trough behind the lip.
    t.exhaust(-.248,.18,.148*s,.058,.017)
    const hood:Frame[]=[[-.246,.171,.207,.077,.151],[-.178,.172,.222,.081,.153],
      [-.085,.185,.238,.083,.158],[.019,.188,.246,.079,.154],
      [.091,.19,.254,.068,.141],[.138,.194,.256,.043,.123]]
    pod('armor',hood,s,.78,far?8:22)
    inlet(t,far,s)
    if(!far){
      // Overlapping thermal shields divide the throat and continue
      // down each side of the exhaust trough.
      for(const z of [.074,.146,.223]){
        const wall=(x:number,a:number,b:number,r:number):Point[]=>[
          [x,a,z-r],[x,b,z-r],[x,b,z+r],[x,a,z+r]]
        shell('steel',[wall(-.337,.119,.155,.004),wall(-.273,.114,.18,.008),
          wall(-.231,.114,.207,.009),wall(-.159,.138,.209,.007)],s)
      }
      for(let i=0;i<4;i++){
        const x=-.34+.023*i,a=.131+.0075*i
        jacket('recess',[[x,a-.022,a+.006,.076,.157],
          [x+.021,a-.024,a+.014,.076,.157]],-1.269,1.22,s,.006,.54)
        for(const z of [.109,.184]){
          shaft('steel',[x,a+.014,z],[x+.022,a+.021,z],.005,s,7)
        }
      }
      jacket('steel',hood.slice(1,5),-.741,.883,s,.003,.78)
      jacket('armor',hood.slice(2,5),-.693,.793,s,.005,.78)
      // Flush heat exchanger over each plenum. Follow the curved skin
      // all the way to the hinge rather than bridging it with a box.
      jacket('recess',hood.slice(1,3),-.428,.626,s,.005,.78)
      const row=(q:number,rise:number):Frame=>[-.178+.093*q,.172+.013*q,
        .222+.016*q+rise,.081+.002*q,.153+.005*q]
      for(let i=0;i<7;i++){
        const q=.036+.137*i
        const lo=row(q,0),hi=row(q+.087,.003)
        flightHinge(t,'vent','xy',lo[0],lo[2]+.006,.72,p=>
          aircraftSkin(p,false).jacket('steel',[lo,hi],-.405,.599,s,.006,.78))
      }
      jacket('team',nacelle.slice(3,7),.624,1.091,s,.008,.54)
      // The inner wing's spoiler has two panels and a scissor link
      // behind a long swept inspection hatch.
      const spoiler:Frame[]=[[-.377,.135,.157,.006,.325],[-.315,.141,.173,.02,.31],
        [-.225,.145,.194,.025,.29],[-.079,.149,.212,.029,.268],
        [.038,.155,.204,.031,.256],[.123,.148,.182,.012,.248]]
      pod('steel',spoiler,s,.58,14)
      // The upper spoiler deploys behind its forward scissor pin;
      // the sealed steel box beneath it remains part of the spar.
      flightHinge(t,'travel','xy',-.079,.212,-.083,p=>{
        const {jacket,shaft}=aircraftSkin(p,false)
        jacket('armor',spoiler.slice(1,4),-.937,1.39,s,.004,.58)
        jacket('team',spoiler.slice(1,3),-.476,.682,s,.008,.58)
        shaft('steel',[-.302,.172,.307],[-.186,.202,.282],.007,s)
        shaft('trim',[-.229,.191,.291],[-.185,.203,.281],.004,s)
      })
      jacket('steel',spoiler.slice(3),-.786,1.03,s,.008,.58)
      jacket('armor',spoiler.slice(3),-.681,.847,s,.011,.58)
      disc('recess',-.087,.211,.267,.016,.005,14,s)
      disc('armor',-.087,.215,.267,.011,.005,14,s)
      shaft('steel',[-.213,.193,.274],[-.164,.197,.302],.005,s)
    }
  }
}
