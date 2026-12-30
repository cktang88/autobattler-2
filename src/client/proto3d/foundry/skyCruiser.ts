import type {Tooling} from './platforms.ts'
import type {Frame,Point} from './hulls.ts'
import {aircraftSkin} from './aircraftSkin.ts'
import {shipTools} from './liftShips.ts'

const aspect=4.8/8

// An independent compression spike meters each turbine. Its central cone
// is carried by the inner ring, leaving a real annular opening. The
// return lip and the four bypass struts continue aft into the nacelle.
function compressor(t:Tooling,far:boolean,s:number){
  const {pod,jacket,shaft,nozzle}=aircraftSkin(t,far)
  const {drum,conduit}=shipTools(t,far,aspect)
  const z=.369,y=.07,r=.104,h=.126
  const row=(x:number,k:number):Frame=>[x,y-h*k,y+h*k,r*k,z]
  const point=(x:number,k:number,a:number):Point=>[x,y+h*k*Math.cos(a),z+r*k*Math.sin(a)]
  const core:Frame[]=[row(-.459,.739),row(-.386,.886),row(-.278,1.02),row(-.192,1.091),
    row(-.102,1.102),row(-.038,1.067),row(-.013,1.052)]
  pod('steel',core,s,.812,far?8:20)
  jacket('armor',core.slice(1,5),-.84,.721,s,.006,.812)
  jacket('armor',core.slice(2,6),1.861,3.753,s,.004,.812)
  jacket('team',core.slice(2,4),1.851,2.028,s,.007,.812)
  nozzle(-.532,y,z,.076,.087,s,true)
  const inlet:Frame[]=[row(-.077,1.097),row(-.022,1.061),row(.019,1.05),
    row(.056,.99),row(.073,.893)]
  jacket('armor',inlet,-Math.PI,Math.PI,s,.004,.956)
  jacket('steel',inlet.slice(0,4),-.479,.479,s,.01,.956)
  jacket('recess',[row(-.002,.75),row(.035,.748),row(.069,.807)],-Math.PI,Math.PI,s,.002,.956)
  jacket('trim',[row(.062,.812),row(.076,.841),row(.074,.908),row(.055,.984)],
    -Math.PI,Math.PI,s,.002,.956)
  pod('recess',[row(-.015,.809),row(.013,.8)],s,.92,far?8:20)
  const spike:Frame[]=[row(.006,.449),row(.046,.421),row(.079,.284),row(.102,.171),row(.132,.037)]
  pod('steel',spike,s,.94,far?7:16)
  jacket('armor',spike.slice(1,4),-.739,.747,s,.003,.94)
  if(far)return
  const shield:Frame[]=[[-.144,.162,.199,.016,z],[-.093,.15,.226,.043,z],
    [-.023,.166,.228,.049,z],[.024,.163,.219,.039,z],[.05,.142,.192,.011,z]]
  pod('steel',shield,s,.56,14)
  jacket('armor',shield.slice(2),-.763,.813,s,.006,.56)
  jacket('recess',shield.slice(1,3),-.62,.671,s,.005,.56)
  for(let i=0;i<4;i++){
    const x=-.079+.015*i
    shaft('steel',[x,.233,z-.034],[x+.006,.231,z+.034],.006,s,7)
  }
  jacket('steel',[row(.006,1.068),row(.015,1.061)],-1.251,1.168,s,.007,.956)
  jacket('trim',[row(.062,.374),row(.067,.357)],-Math.PI,Math.PI,s,.004,.94)
  for(let i=0;i<18;i++){
    const a=i*Math.PI/9
    const vane=(k:number,b:number):Point[]=>[point(.011,k,b),point(.015,k,b+.063),
      point(.031,k,b+.231),point(.029,k,b+.197)]
    t.shell('steel',[vane(.411,a),vane(.557,a+.119),vane(.786,a+.168)],s)
  }
  for(let j=0;j<4;j++){
    const a=Math.PI*(.25+j*.5)
    shaft('steel',point(.051,.357,a),point(.033,.838,a+.14),.005,s)
    jacket('steel',inlet.slice(0,4),a-.082,a+.072,s,.008,.956)
  }
  // Break the pressure jacket into three removable shells with narrow
  // returns. The aft nozzle remains fully exposed behind the heat shield.
  for(const i of [1,3,4]){
    const [a,b,d,w]=core[i]
    const band:Frame[]=[[a-.009,b,d,w,z],[a+.004,b,d,w,z]]
    jacket('steel',band,-.618,2.794,s,.009,.812)
    jacket('trim',band,.144,.276,s,.011,.812)
  }
  const fascia:Frame[]=[[-.341,.048,.091,.008,.449],[-.274,.007,.133,.022,.473],
    [-.168,-.006,.145,.022,.48],[-.083,.011,.134,.023,.479],[-.034,.048,.103,.017,.473]]
  pod('steel',fascia,s,.59,12)
  jacket('armor',fascia.slice(1),.283,1.906,s,.005,.59)
  jacket('recess',fascia.slice(1,4),1.147,1.778,s,.009,.59)
  for(let j=0;j<7;j++){
    const a=-.245+.021*j
    shaft('steel',[a,.041,.513],[a+.008,.095,.508],.005,s,7)
  }
  conduit([[-.377,.111,.454],[-.242,.156,.467],[-.096,.158,.469],
    [-.062,.137,.476],[-.012,.119,.473]],.006,s,'trim')
  for(const a of [-.193,-.147]){
    drum('steel',a,.423,[[.151,.017],[.204,.016],[.211,.012]],s,12)
    drum('trim',a,.423,[[.21,.009],[.215,.008]],s,10)
  }
}

// Engine bridges are broad swept lifting surfaces, relieved along
// the tail. The rudder is split between a fixed cruciform web and a
// canted moveable panel. Both pressure hulls end in separate boattails.
function afterbody(t:Tooling,far:boolean,s:number){
  const {pod,jacket,foil,rudder,shaft,nozzle}=aircraftSkin(t,far)
  const {grille}=t
  const {conduit}=shipTools(t,far,aspect)
  compressor(t,far,s)
  foil([[.102,-.332,.286,.092,.041],[.231,-.318,.239,.061,.043],
    [.289,-.298,.139,.047,.036],[.362,-.408,-.089,.041,.022],
    [.45,-.423,-.194,.063,.016],[.511,-.446,-.293,.089,.012],
    [.525,-.459,-.363,.11,.007]],s,'main',[.694,.784])
  const fin:Frame[]=[[-.477,.029,.117,.014,.281],[-.392,.015,.157,.037,.289],
    [-.243,.039,.207,.046,.311],[-.151,.088,.197,.041,.316],
    [-.043,.136,.169,.012,.322]]
  pod('steel',fin,s,.61,far?6:14)
  jacket('armor',fin.slice(0,4),-1.049,.862,s,.005,.61)
  rudder([[.128,-.423,-.174,.303,.024],[.191,-.43,-.22,.325,.018],
    [.282,-.467,-.338,.376,.014],[.313,-.478,-.388,.394,.008]],s)
  const tail:Frame[]=[[-.534,.031,.139,.043,.142],[-.439,.017,.179,.078,.133],
    [-.336,-.039,.204,.118,.134],[-.193,-.057,.183,.136,.144],
    [-.063,-.041,.181,.127,.149]]
  pod('steel',tail,s,.67,far?7:14)
  jacket('armor',tail.slice(0,4),-.664,.531,s,.006,.67)
  jacket('armor',tail.slice(1),1.461,2.379,s,.005,.67)
  nozzle(-.574,.081,.143,.045,.058,s,true)
  const trunk:Frame[]=[[-.491,.09,.153,.024,.122],[-.407,.105,.191,.044,.093],
    [-.312,.131,.224,.059,.101],[-.237,.146,.212,.061,.111],
    [-.174,.148,.194,.034,.123]]
  pod('steel',trunk,s,.52,far?6:12)
  jacket('armor',trunk.slice(1,4),-.892,.949,s,.005,.52)
  if(far)return
  grille(-.286,.226,.101,.073,.086,s)
  const chest:Frame[]=[[-.291,.147,.179,.021,.213],[-.187,.124,.212,.052,.201],
    [-.139,.128,.219,.059,.196],[-.062,.129,.193,.041,.199]]
  pod('armor',chest,s,.59,14)
  jacket('steel',chest.slice(1,3),-.627,.44,s,.006,.59)
  for(let j=0;j<4;j++){
    const a=-.248+j*.036
    shaft('steel',[a,.163,.247],[a+.021,.188,.281],.007,s,7)
  }
  conduit([[-.493,.126,.161],[-.417,.169,.175],[-.379,.182,.153],
    [-.303,.192,.175],[-.227,.179,.187]],.009,s)
  conduit([[-.482,.146,.118],[-.413,.177,.133],[-.325,.192,.138],
    [-.247,.194,.155]],.005,s,'trim')
  // A second radiator face occupies the inner wall of each tail.
  for(let i=0;i<6;i++){
    const a=-.402+.026*i
    shaft('steel',[a,.058,.046],[a+.007,.149,.043],.006,s,6)
  }
}

// Laminate pressure vessels with hard chines. Most of the length is
// two decks deep. The shallow upper belt protects the glazed side arrays
// and wraps down to the tips of the raked bow.
function pressureHull(t:Tooling,far:boolean,s:number){
  const {pod,jacket,shaft,lens}=aircraftSkin(t,far)
  const {array,drum,conduit}=shipTools(t,far,aspect)
  const vessel:Frame[]=[[-.287,-.018,.116,.049,.142],[-.171,-.074,.173,.105,.136],
    [-.052,-.097,.21,.137,.142],[.101,-.122,.239,.145,.152],
    [.228,-.108,.204,.117,.159],[.341,-.091,.171,.088,.141],
    [.431,-.054,.139,.051,.127],[.493,-.009,.091,.027,.116],
    [.536,.023,.054,.009,.09]]
  pod('steel',vessel,s,.694,far?8:20)
  jacket('armor',vessel.slice(1,5),-.899,.718,s,.005,.694)
  jacket('armor',vessel.slice(4,8),-.754,.813,s,.006,.694)
  jacket('armor',vessel.slice(2,8),2.169,3.973,s,.005,.694)
  const chine:Frame[]=[[-.104,.016,.132,.015,.241],[.039,-.018,.16,.053,.254],
    [.213,-.031,.167,.05,.238],[.329,.006,.139,.036,.205],
    [.431,.007,.104,.026,.154],[.53,.001,.069,.023,.104],
    [.563,.02,.044,.006,.081]]
  pod('steel',chine,s,.58,far?6:14)
  jacket('armor',chine.slice(2),.022,1.409,s,.005,.58)
  jacket('steel',chine.slice(1),1.897,2.211,s,.006,.58)
  const crown:Frame[]=[[.018,.092,.176,.02,.248],[.121,.117,.221,.043,.236],
    [.211,.138,.21,.039,.219],[.291,.139,.189,.031,.176],
    [.326,.132,.184,.026,.161],[.375,.124,.167,.024,.143],
    [.473,.083,.116,.022,.121],[.538,.046,.084,.006,.096]]
  pod('steel',crown,s,.54,far?6:12)
  jacket('armor',crown.slice(1,4),-.979,1.079,s,.006,.54)
  jacket('team',crown.slice(3,6),-.836,1.126,s,.006,.54)
  jacket('armor',crown.slice(5),-.817,1.118,s,.006,.54)
  const sponson:Frame[]=[[-.062,.038,.11,.017,.247],[.027,.021,.126,.035,.281],
    [.146,.004,.133,.036,.291],[.236,.006,.134,.033,.263],
    [.308,.022,.127,.021,.234],[.389,.053,.107,.012,.188]]
  array(sponson,s)
  const beak:Frame[]=[[.351,-.042,.021,.021,.185],[.451,-.044,.002,.038,.136],
    [.507,-.013,.023,.026,.118],[.548,.006,.034,.019,.101]]
  pod('armor',beak,s,.68,far?6:12)
  lens(.554,.033,.091,.009,s,true)
  // Puck-shaped vector nozzles are recessed into each pressure hull.
  // Dark vanes sit above the lowest moving gun, behind its muzzle arc.
  for(const a of [-.284,.181]){
    const z=a<0?.154:.178,base=a<0?-.051:-.116
    drum('steel',a,z,[[base-.021,.072],[base,.099],[base+.079,.103]],s)
    drum('recess',a,z,[[base-.027,.057],[base-.018,.061]],s)
    if(far)continue
    drum('trim',a,z,[[base-.029,.048],[base-.026,.054]],s,18)
    drum('steel',a,z,[[base-.032,.039],[base-.027,.046]],s,18)
    for(let i=-1;i<=1;i++){
      shaft('steel',[a+.011*i,base-.029,z-.043],[a+.011*i,base-.029,z+.043],.004,s,6)
    }
  }
  if(far)return
  const rail:Frame[]=[[.151,-.031,.019,.029,.262],[.225,-.064,.008,.027,.241],
    [.338,-.046,.027,.019,.198],[.436,-.031,.039,.014,.156],
    [.506,.009,.031,.007,.113]]
  pod('steel',rail,s,.64,10)
  jacket('armor',rail.slice(1,4),.982,2.497,s,.004,.64)
  const cover:Frame[]=[[.095,.178,.202,.024,.205],[.161,.159,.228,.04,.192],
    [.252,.152,.213,.029,.171],[.298,.108,.19,.017,.144]]
  pod('steel',cover,s,.55,12)
  jacket('recess',cover.slice(1,3),-.616,.639,s,.006,.55)
  for(let i=0;i<5;i++){
    const x=.166+i*.017,y=.235-i*.003,z=.193-i*.004
    shaft('armor',[x,y,z-.022],[x+.007,y-.004,z+.026],.006,s,6)
  }
  conduit([[.078,-.009,.311],[.165,-.018,.313],[.225,-.013,.293],
    [.311,.004,.245],[.391,.018,.203],[.469,.029,.145]],.007,s)
  conduit([[.065,.139,.305],[.178,.142,.294],[.258,.137,.253],
    [.312,.127,.237],[.403,.104,.176],[.454,.085,.144]],.004,s,'trim')
  for(const [x,z,h] of [[.059,.248,.199],[.168,.24,.221],[.299,.173,.19],[.402,.133,.149]]){
    drum('steel',x,z,[[h-.026,.012],[h+.005,.012]],s,10)
    drum('trim',x,z,[[h+.004,.007],[h+.01,.006]],s,8)
  }
}

// Suspended armoured keel. Stepped observation decks are different sizes
// to the main pressure hulls, with a survey bridge above the gun race.
function bridge(t:Tooling,far:boolean){
  const {pod,jacket,greenhouse,shaft,lens}=aircraftSkin(t,far)
  const {drum,conduit}=shipTools(t,far,aspect)
  const keel:Frame[]=[[-.394,.03,.127,.082],[-.285,-.009,.177,.127],
    [-.176,-.068,.19,.162],[-.019,-.103,.195,.189],
    [.124,-.119,.18,.196],[.25,-.119,.168,.146],[.327,-.136,.132,.119],
    [.389,-.127,.1,.086],[.431,-.077,.069,.057],[.461,-.021,.047,.022]]
  pod('steel',keel,1,.64)
  jacket('armor',keel.slice(0,6),-.808,.808,1,.005,.64)
  jacket('armor',keel.slice(3,8),2.104,4.178,1,.005,.64)
  const island:Frame[]=[[-.31,.116,.207,.039],[-.196,.119,.23,.079],
    [-.071,.171,.249,.123],[.057,.168,.289,.138],[.156,.132,.253,.113],
    [.234,.102,.199,.107],[.308,.09,.189,.087],[.361,.074,.154,.063],
    [.419,.052,.103,.019]]
  pod('armor',island,1,.61,far?8:16)
  jacket('steel',island.slice(4),-.869,.869,1,.005,.61)
  greenhouse([[-.123,.209,.253,.064],[-.042,.233,.283,.092],
    [.051,.201,.306,.132],[.108,.194,.291,.146],[.148,.178,.27,.136],
    [.181,.176,.243,.112],[.208,.181,.231,.089]],[1,3,4,6],true)
  const visor:Frame[]=[[-.163,.207,.236,.047],[-.062,.213,.294,.067],
    [.023,.254,.32,.122],[.086,.286,.321,.137],[.154,.253,.291,.145],
    [.203,.213,.253,.121],[.224,.207,.235,.093]]
  pod('steel',visor,1,.57,far?6:14)
  jacket('armor',visor.slice(1,6),-.998,.998,1,.007,.57)
  // The crown is a protected sensor above the command gallery rather
  // than an exposed tower in the traverse of the flak batteries.
  const crown:Frame[]=[[-.183,.211,.241,.032],[-.077,.231,.306,.053],
    [.018,.276,.343,.081],[.105,.291,.34,.089],[.132,.289,.313,.057]]
  pod('armor',crown,1,.58,far?6:12)
  jacket('steel',crown.slice(1,4),-.673,.673,1,.005,.58)
  if(!far){
    drum('steel',.076,0,[[.332,.052],[.35,.048],[.358,.035]],1)
    const umbilical:Frame[]=[[-.103,.252,.294,.016],[-.057,.268,.32,.028],
      [.012,.306,.351,.04],[.049,.315,.343,.029]]
    pod('steel',umbilical,1,.52,12)
    jacket('armor',umbilical.slice(1,4),-.993,.993,1,.006,.52)
    drum('recess',.076,0,[[.355,.032],[.359,.031]],1,18)
    drum('armor',.076,0,[[.358,.027],[.365,.026]],1,18)
    drum('trim',.076,0,[[.364,.011],[.366,.01]],1,10)
    const vent:Frame[]=[[-.285,.163,.216,.036],[-.223,.199,.248,.054],
      [-.127,.201,.254,.063],[-.077,.212,.256,.034]]
    pod('steel',vent,1,.56,12)
    t.grille(-.172,.252,0,.091,.084,1)
    for(let i=-4;i<=4;i++){
      const z=i*.022
      shaft('steel',[.179,.184,z],[.207,.234,z],.004)
    }
  }
  const bow:Frame[]=[[.181,.082,.186,.084],[.239,.07,.206,.097],
    [.302,.026,.217,.101],[.359,.033,.201,.087],[.409,.02,.145,.057],
    [.452,.01,.101,.038],[.479,.031,.068,.017]]
  pod('steel',bow,1,.64,far?6:14)
  jacket('armor',bow.slice(1,5),-.827,.827,1,.007,.64)
  jacket('steel',bow.slice(4),-.677,.677,1,.005,.64)
  if(!far){
    drum('steel',.307,0,[[.167,.084],[.211,.078],[.225,.064]],1)
    drum('recess',.307,0,[[.224,.063],[.228,.061]],1,22)
    drum('armor',.307,0,[[.226,.054],[.234,.046]],1,22)
    for(const s of [-1,1]){
      const route:Frame[]=[[-.063,.229,.261,.007,.079],[.023,.253,.314,.024,.106],
        [.083,.275,.319,.023,.117],[.122,.263,.302,.016,.121],
        [.168,.222,.256,.008,.119]]
      pod('steel',route,s,.61,12)
      jacket('armor',route.slice(2),-.676,.892,s,.007,.61)
      shaft('trim',[.023,.291,.118],[.089,.309,.123],.004,s)
      for(let i=0;i<4;i++){
        const a=.016+i*.014
        shaft('steel',[a,.31,.061],[a+.01,.326,.104],.006,s,6)
      }
      // Lock bars under the belly and the insulated arcs of the
      // ventral transfer trunk continue from one deck into the next.
      const feed:Frame[]=[[-.246,-.059,.048,.018,.072],[-.125,-.096,.028,.042,.082],
        [.016,-.127,.051,.039,.058],[.181,-.139,.036,.043,.071],[.278,-.114,.007,.033,.11]]
      pod('steel',feed,s,.65,12)
      jacket('armor',feed.slice(1,4),2.076,3.894,s,.004,.65)
      conduit([[-.243,-.063,.064],[-.127,-.086,.129],[.027,-.119,.104],[.187,-.122,.115]],.009,s)
      for(let i=0;i<4;i++){
        const a=-.173+.023*i
        shaft('steel',[a,-.089,.016],[a+.004,-.094,.099],.006,s,7)
      }
      const rail:Frame[]=[[.219,.104,.183,.009,.103],[.274,.091,.201,.024,.102],
        [.354,.084,.197,.017,.082],[.418,.058,.132,.009,.059]]
      pod('armor',rail,s,.56,10)
      conduit([[.217,.175,.115],[.265,.188,.119],[.32,.194,.118],
        [.388,.155,.081],[.429,.099,.054]],.006,s)
      const panel:Frame[]=[[-.134,.171,.209,.009,.118],[-.057,.181,.25,.02,.142],
        [.054,.148,.242,.021,.161],[.133,.139,.235,.02,.158],[.189,.169,.203,.014,.127]]
      pod('steel',panel,s,.61,12)
      jacket('armor',panel.slice(1,4),-.221,1.098,s,.004,.61)
      for(let i=0;i<5;i++){
        const x=.031+i*.024
        shaft('steel',[x,.208,.162],[x-.009,.286-i*.006,.139],.004,s,7)
      }
      lens(.454,.047,.036,.012,s)
      const chin:Frame[]=[[.161,-.101,.059,.018,.117],[.263,-.116,.044,.026,.119],
        [.359,-.15,-.001,.034,.099],[.414,-.089,.017,.023,.078],
        [.466,-.028,.061,.013,.052]]
      pod('steel',chin,s,.67,12)
      jacket('armor',chin.slice(1),1.964,3.246,s,.007,.67)
      shaft('trim',[.251,-.083,.131],[.386,-.088,.114],.009,s)
    }
  }
}

export function skyCruiser(t:Tooling,far:boolean){
  bridge(t,far)
  for(const s of [-1,1]){
    afterbody(t,far,s)
    pressureHull(t,far,s)
  }
}
