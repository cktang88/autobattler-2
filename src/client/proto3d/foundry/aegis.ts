import {makeShell,type Point,type Surface} from './hulls.ts'
import type {Tooling} from './platforms.ts'
import {coachwork} from './coachwork.ts'

// Half-track workshop. Axle, cab, weapon station and array are four
// separate bays. Hull dimensions here are fractions of length/height/beam.
export const aegisDeck={x:1/30,y:.366,mast:-.362,collar:.456}
const sides=[-1,1], up:Point=[0,1,0], out:Point=[0,0,1]

// Belleville stops over the cab and antenna. The apertures can dip
// furthest abeam where no part of the hull can pass under the tubes.
export function aegisDepression(cos:number){
  const rear=Math.min(1,Math.max(0,(-cos-.61)/.20))
  const front=Math.min(1,Math.max(0,(cos-.24)/.43))
  return .41-.23*rear-.152*front
}

export function aegisCell(h:Tooling,far:boolean){
  const {loft,disc,block,grille}=h
  const {rod,plate,fixing}=coachwork(h,far)
  const n=far?8:18

  // A continuous spinal member projects between the wheel wells.
  loft('steel',[[-.485,-.031,.184,.257],[-.423,-.097,.189,.32],
    [.064,-.118,.122,.313],[.178,-.101,.106,.26],[.382,-.084,.13,.232],
    [.477,-.039,.113,.263],[.509,.006,.069,.174]],1,.233)
  loft('recess',[[-.48,.038,.129,.357],[-.444,.027,.159,.432],
    [-.051,.034,.166,.426],[.072,.042,.14,.303]])
  loft('armor',[[-.502,.116,.228,.313],[-.452,.09,.327,.385],
    [-.184,.094,.351,.395],[-.064,.083,.332,.359],
    [.163,.047,.307,.308],[.255,.102,.284,.284],
    [.367,.091,.216,.263],[.461,.06,.134,.226],[.499,.04,.087,.186]])
  // Armoured cockpit. A split set of recessed panes wraps round
  // a high break in the glacis above the front differential.
  loft('steel',[[.121,.158,.298,.31],[.149,.18,.317,.304],
    [.294,.18,.318,.291],[.388,.145,.197,.285],[.426,.13,.156,.233]],1,.19)
  loft('armor',[[.102,.266,.326,.268],[.143,.299,.339,.292],
    [.301,.3,.338,.28],[.327,.275,.302,.264]],1,.207)
  loft('armor',[[.36,.1,.212,.297],[.407,.093,.18,.28],[.479,.016,.12,.232],
    [.509,.001,.061,.169]],1,.21)
  loft('steel',[[.302,.303,.329,.239],[.318,.293,.316,.249],
    [.407,.166,.192,.207],[.417,.165,.18,.19]])
  loft('armor',[[.305,.312,.337,.017],[.323,.303,.314,.018],
    [.414,.175,.197,.025],[.462,.111,.142,.028]])
  // Body lofts follow the long chassis. Rings stay circular.
  function ring(tag:Surface,x:number,y:number,r:number,dy:number){
    const steps=2*Math.min(n,r<.15?12:18)
    function row(a:number):Point[]{
      return Array.from({length:steps},(_,i)=>[x+r*.547*Math.sin(i*2*Math.PI/steps),a,r*Math.cos(i*2*Math.PI/steps)])
    }
    h.shell(tag,[row(y),row(y+dy)])
  }
  const {x,mast}=aegisDeck
  ring('steel',x,.294,.298,.045)
  ring('recess',x,.334,.293,.014)
  ring('armor',x,.347,.276,.018)
  ring('steel',x,.363,.241,.005)
  // Six removable cast shields protect the ball race without fouling
  // the narrower telescoping pedestal as it lifts above the array.
  if(!far)for(let i=0;i<6;i++){
    const at=(a:number,r:number,y:number):Point=>[x+.547*r*Math.cos(a),y,r*Math.sin(a)]
    const arc=(a:number)=>[
      at(a,.246,.339),at(a,.309,.313),at(a,.311,.335),
      at(a,.279,.366),at(a,.253,.373),at(a,.246,.368)]
    const a=(i+.5)*Math.PI/3
    h.shell('armor',[-.505,-.25,0,.25,.505].map(t=>arc(a+t)))
    for(const d of [-.363,.363])rod('steel',at(a+d,.266,.366),at(a+d,.266,.373),.008,1,6)
  }
  ring('steel',mast,.303,.138,.046)
  ring('recess',mast,.347,.122,.012)
  ring('armor',mast,.357,.111,.024)
  ring('steel',mast,.378,.082,.066)
  ring('trim',mast,.44,.086,.009)
  ring('recess',mast,.448,.077,.013)
  for (const s of sides){
    const wind:Point=[1,1,0]
    plate('recess',[[.322,.307,.02],[.322,.307,.214],[.401,.192,.178],[.401,.192,.02]],wind,.011,s)
    plate('glass',[[.329,.304,.027],[.329,.304,.204],[.402,.199,.171],[.402,.199,.027]],wind,.011,s,.003)
    plate('armor',[[.314,.305,.221],[.315,.303,.257],[.406,.177,.223],[.407,.173,.184]],wind,.014,s,.005)
    plate('steel',[[.133,.164,.303],[.137,.311,.303],[.302,.313,.303],
      [.387,.182,.303],[.338,.165,.303]],out,.012,s,.004)
    plate('recess',[[.145,.209,.314],[.146,.303,.314],[.295,.302,.314],
      [.359,.208,.314]],out,.007,s)
    plate('glass',[[.22,.223,.321],[.211,.295,.321],[.289,.295,.321],
      [.345,.215,.321]],out,.004,s)
    plate('glass',[[.151,.216,.321],[.152,.294,.321],[.201,.294,.321],
      [.208,.221,.321]],out,.004,s)
    rod('armor',[.205,.3,.326],[.219,.216,.326],.009,s,6)
    // The crew look through two narrow forward quarter lights. Carry
    // each windshield strap to the sill and box in the corner glazing.
    plate('armor',[[.333,.313,.153],[.333,.313,.17],[.412,.202,.121],
      [.412,.202,.102]],wind,.009,s,.003)
    plate('steel',[[.263,.3,.322],[.276,.3,.322],[.311,.211,.322],
      [.298,.211,.322]],out,.011,s,.003)
    // Folded fender. Keep daylight between tyre and arch at lock.
    loft('steel',[[.14,-.027,.109,.083,.387],[.169,.028,.146,.097,.391],
      [.212,.134,.186,.102,.396],[.328,.152,.187,.097,.4],[.392,.092,.154,.108,.378],
      [.458,.04,.116,.084,.308]],s,.122)
    loft('armor',[[.132,.088,.112,.104,.388],[.202,.163,.213,.111,.393],
      [.331,.174,.207,.112,.396],[.389,.143,.181,.118,.376],
      [.446,.101,.142,.088,.334],[.465,.102,.111,.078,.308]],s,.205)
    loft('team',[[.341,.18,.205,.016,.447],[.392,.151,.18,.017,.425],
      [.451,.112,.14,.015,.386]],s)
    loft('steel',[[.386,.056,.11,.061,.384],[.411,.033,.129,.086,.372],
      [.456,.04,.109,.078,.325],[.474,.038,.097,.066,.292]],s)
    block('recess',.473,.054,.298,.019,.042,.133,s,.153)
    block('light',.483,.071,.294,.006,.014,.089,s)
    // Flush access to the coolant manifold and the cab escape door.
    // The sill jogs upwards to let the foremost idler travel under it.
    const q=(x:number,y:number,d:number):Point=>[x,y,.354-.323*x+d]
    const door=(x1:number,x2:number,y1:number,y2:number,d:number)=>[
      q(x1,y1+.035,d),q(x1,y2-.012,d),q(x1+.012,y2,d),
      q(x2,y2,d),q(x2,y1,d),q(x1+.028,y1,d)]
    plate('recess',door(-.065,.14,.116,.321,.006),out,.009,s)
    plate('armor',door(-.056,.131,.121,.313,.015),out,.009,s,.004)
    loft('armor',[[-.11,.17,.212,.051,.452],[-.052,.167,.243,.086,.411],
      [.093,.135,.206,.081,.406],[.177,.132,.179,.076,.4]],s,.17)
    if(!far){
      plate('steel',door(.032,.115,.214,.299,.024),out,.009,s,.004)
      plate('recess',door(.04,.107,.228,.289,.033),out,.005,s)
      plate('glass',door(.046,.102,.235,.284,.038),out,.003,s)
      // Armored retaining bars, lock cylinder and drain over the louvres.
      rod('steel',q(.118,.208,.028),q(.118,.274,.028),.008,s)
      rod('steel',q(-.043,.25,.025),q(-.043,.288,.025),.009,s,8)
      rod('steel',q(-.021,.26,.027),q(.016,.26,.027),.01,s)
      rod('trim',q(-.018,.264,.036),q(.014,.264,.036),.0045,s)
      for(const a of [.092,.062,.032]){
        const b=.216-.26*a
        rod('steel',[a,b,.447],[a+.005,b-.021,.447],.009,s,8)
      }
      for(const a of [.224,.292])rod('steel',[a,.212,.326],[a+.024,.212,.326],.006,s)
      // Offset bases of the two screen wipers. Keep the upper glass clear.
      rod('steel',[.415,.205,.035],[.399,.231,.078],.004,s,7)
      rod('steel',[.404,.224,.046],[.393,.239,.104],.005,s,6)
      rod('steel',[.335,.314,.214],[.335,.314,.019],.009,s)
      rod('steel',[.407,.199,.175],[.407,.199,.024],.009,s)
      for(const d of [.042,.156]){
        fixing([.338,.317,d],wind,.0054,s)
        fixing([.412,.202,d],wind,.0054,s)
      }
      for(const a of [.16,.267])fixing([a,.301,.326],out,.005,s)
      rod('steel',[.363,.181,.432],[.335,.208,.445],.005,s)
      rod('steel',[.335,.208,.445],[.275,.212,.445],.005,s)
      rod('steel',[.275,.212,.445],[.27,.194,.445],.005,s)
      block('steel',.281,.207,.443,.026,.009,.019,s,.12)
      for(const a of [.226,.311]){
        block('recess',a,.211,.407,.014,.006,.029,s,.16)
        fixing([a,.214,.41],up,.004,s)
      }
      // Folded cheek around the recovery lug.
      loft('steel',[[.398,-.02,.071,.079,.276],[.476,-.015,.082,.092,.237],
        [.5,.006,.061,.056,.192]],s,.134)
      loft('armor',[[.388,.147,.178,.071,.091],[.435,.112,.159,.072,.097],
        [.501,.033,.095,.064,.103],[.516,.006,.046,.051,.092]],s,.235)
      for(const d of [.474,.484,.494])rod('recess',[d,.12-(d-.474)*1.23,.062],[d,.12-(d-.474)*1.23,.142],.005,s,6)
    }
    // The two power cabinets are suspended above the track. Their
    // cooling faces lean inwards, leaving the top doors accessible.
    loft('steel',[[-.491,.11,.196,.112,.369],[-.467,.082,.302,.135,.384],
      [-.183,.085,.341,.124,.407],[-.084,.068,.289,.128,.383],
      [-.026,.047,.207,.135,.342],[.101,.019,.167,.09,.351]],s,.124)
    loft('armor',[[-.49,.153,.25,.091,.399],[-.448,.124,.356,.139,.377],
      [-.18,.13,.379,.141,.377],[-.135,.133,.341,.138,.382],
      [-.098,.127,.301,.102,.401],[-.063,.117,.209,.082,.381]],s)
    loft('armor',[[-.478,.082,.133,.092,.448],[-.443,.07,.161,.087,.461],
      [-.17,.067,.166,.092,.454],[-.063,.071,.151,.072,.436],
      [.04,.069,.13,.066,.41]],s,.16)
    loft('team',[[-.148,.328,.365,.135,.377],[-.134,.319,.346,.133,.383],
      [-.088,.248,.283,.099,.398],[-.046,.205,.215,.079,.395]],s)
    // Port and starboard cooler intakes behind the forward arches.
    plate('armor',[[-.094,.153,.5],[-.059,.228,.5],[.083,.192,.5],
      [.146,.111,.5],[.116,-.034,.5],[.03,-.053,.5]],out,.021,s,.007)
    plate('recess',[[-.063,.153,.52],[.07,.14,.52],[.103,-.011,.52],[.03,-.022,.52]],out,.006,s)
    for(const a of [-.445,-.306]){
      const at=(x:number,y:number,d:number):Point=>[x,y,.555-(y-.169)*.2+d]
      const pane=(l:number,b:number,r:number,t:number,d:number)=>[at(l,b,d),at(l,t,d),at(r,t,d),at(r,b,d)]
      plate('steel',pane(a,.161,a+.135,.344,-.016),out,.021,s,.007)
      plate('recess',pane(a+.006,.173,a+.128,.331,.005),out,.005,s)
      if(far)continue
      for(const u of [.008,.126])for(const y of [.17,.336])fixing(at(a+u,y,.007),[0,.2,1],.004,s)
      // Projecting slats shield each heat exchanger. A hinged prop at
      // the outer edge lets the louver pack fold up for maintenance.
      for(let j=0;j<7;j++){
        const y=.183+j*.021
        plate('steel',[at(a+.013,y,.024),at(a+.013,y+.013,.009),
          at(a+.122,y+.013,.009),at(a+.122,y,.024)],out,.005,s)
      }
      const u=a+(a<-.4?.027:.105)
      rod('steel',at(u,.171,.017),at(u,.33,.017),.007,s,7)
      plate('armor',pane(a+.007,.318,a+.128,.341,.005),out,.012,s,.005)
      rod('steel',at(a+.03,.334,.017),at(a+.092,.334,.017),.007,s,8)
      for(const x of [.022,.111])rod('steel',at(a+x,.144,-.004),at(a+x+.009,.144,-.004),.012,s,8)
    }
    loft('steel',[[-.441,.311,.35,.124,.195],[-.381,.32,.368,.089,.257],
      [-.226,.318,.366,.081,.249],[-.161,.311,.343,.048,.255]],s)
    grille(-.294,.37,.265,.115,.121,s)
    if(far)continue
    // A raised sill protects the aft ducts. The forward service tread
    // folds against it behind the track tensioner.
    loft('steel',[[-.446,.101,.121,.025,.538],[-.42,.109,.132,.03,.536],
      [-.169,.107,.131,.031,.531],[-.098,.085,.11,.018,.494]],s,.14)
    loft('armor',[[-.432,.089,.109,.022,.537],[-.393,.085,.111,.022,.535],
      [-.188,.084,.111,.023,.53],[-.106,.077,.095,.014,.492]],s)
    plate('steel',[[.147,.336,.245],[.281,.336,.246],[.308,.336,.173],
      [.198,.336,.171],[.145,.336,.202]],up,.009,s,.004)
    rod('steel',[.182,.345,.208],[.249,.345,.208],.008,s)
    // Armored conduits feed the mast and the two radiator packs from
    // the recessed power cell in the underside.
    loft('steel',[[-.406,-.116,-.04,.082,.172],[-.344,-.131,-.076,.094,.179],
      [-.184,-.134,-.076,.091,.196],[-.112,-.111,-.081,.058,.192]],s)
    rod('steel',[-.172,-.116,.185],[.084,-.119,.194],.017,s)
    for(const x of [-.086,.035])block('steel',x,-.136,.188,.033,.048,.08,s,.22)
    // Service locks, drip rails, recesses and steps.
    for(let j=0;j<7;j++){
      const y=.003+j*.02
      rod('steel',[.032-y*.57,y,.532],[.093-y*.22,y-.008,.532],.006,s,6)
    }
    for(let j=0;j<4;j++){
      const x=-.432+j*.085
      rod('steel',[x,.355,.453],[x+.058,.361,.452],.009,s,8)
      block('steel',x,.34,.455,.014,.022,.033,s,.22)
      fixing([x,.365,.456],up,.005,s)
    }
    for(const [x,y] of [[-.048,.196],[.074,.165],[.092,-.022],[.034,-.034],[.19,.206],[.286,.204]])
      fixing([x,y,x>.15?.495:.522],out,.006,s)
    for(const [x,y,z] of [[.32,.315,.243],[.397,.203,.216],[.454,.121,.346],[.42,.152,.088]])
      fixing([x,y,z],wind,.005,s)
    rod('steel',[.087,-.07,.419],[.169,-.07,.419],.01,s)
    for(const u of [.092,.163])rod('trim',[u,-.07,.419],[u,.036,.394],.008,s)
    for(const d of [-1,1])rod('recess',[.485,.071,.296+d*.017],[.49,.087,.296+d*.017],.003,s)
    block('armor',.457,-.055,.249,.052,.082,.069,s,.25)
    rod('steel',[.475,-.034,.215],[.475,-.034,.284],.029,s,n)
    rod('trim',[.475,-.034,.274],[.475,-.034,.29],.016,s,8)
    for(const d of [-1,1])rod('steel',[.479,-.037,.25+d*.019],[.518,-.028,.25+d*.019],.007,s)
    rod('trim',[.518,-.028,.231],[.518,-.028,.269],.009,s,12)
    const x=-.509
    block('steel',x,.066,.169,.039,.213,.284,s,.107)
    block('armor',x-.02,.087,.165,.011,.184,.257,s,.15)
    for(const y of [.107,.24])rod('steel',[x-.033,y,.219],[x-.033,y,.273],.011,s)
    block('recess',x-.031,.165,.079,.013,.05,.035,s)
    rod('steel',[x-.039,.173,.081],[x-.039,.207,.081],.008,s)
    block('recess',-.496,.127,.392,.018,.074,.094,s,.2)
    block('heat',-.507,.162,.391,.009,.016,.068,s)
    rod('steel',[-.245,.34,.144],[-.218,.415,.144],.012,s)
    rod('steel',[-.218,.415,.144],[-.195,.366,.144],.012,s)
    rod('steel',[mast+.025,.415,.064],[mast+.053,.358,.134],.018,s)
  }
}

// Three struts turn the phased array and carry its power and data.
// The slotted reflector cassettes lean out of the central well under
// the protective dielectric lip. No part exceeds the gun's aft stop.
export function radarBlade(far:boolean){
  const {tools:h,finish}=makeShell(far)
  const {disc}=h, {rod,plate}=coachwork(h,far)
  const n=far?8:22
  disc('steel',0,-.005,0,.064,.081,n)
  disc('armor',0,.043,0,.092,.059,n)
  if(!far)disc('recess',0,.098,0,.083,.011,n)
  disc('steel',0,far?.098:.109,0,.067,far?.025:.014,n)
  if(!far){
    disc('armor',0,.122,0,.059,.009,18)
    disc('steel',0,.13,0,.037,.005,18)
    disc('recess',0,.134,0,.026,.004,18)
  }
  function pt(a:number,r:number,y:number):Point{return [Math.sin(a)*r,y,Math.cos(a)*r]}
  const step=Math.PI/6
  for(let j=0;j<12;j++){
    const a=j*step
    const section=(tag:Surface,shape:number[][],g:number)=>{
      const row=(theta:number):Point[]=>shape.map(([r,y])=>pt(theta,r,y))
      const lo=a+g,hi=a+step-g
      h.shell(tag,far?[row(lo),row(hi)]:[row(lo),row((2*lo+hi)/3),row((lo+2*hi)/3),row(hi)])
    }
    // The rim is continuous across vents. Each receiver banks into
    // the inner frame, leaving an open duct alongside its drive arm.
    section('steel',[[.29,.071],[.29,.146],[.35,.148],[.354,.083]],0)
    if(!far)section('armor',[[.336,.077],[.35,.103],[.362,.095],[.357,.074]],.009)
    const index=j===8||j===9
    section(index?'team':'armor',[[.289,.126],[.295,.15],[.349,.157],[.361,.144],
      [.361,.129]],.012)
    if(j%4!==3){
      const inner=j%4===1?.108:.136
      if(!far)section('recess',[[inner,.073],[inner,.09],[.301,.112],[.304,.072]],.012)
      section(index?'team':j%4===1?'steel':'armor',[[inner,.094],[inner+.014,.11],
        [.205,.12],[.292,.142],[.304,.099]],.027)
    }
    if(j%4===0){
      plate('steel',[pt(a-.79,.052,.051),pt(a-.105,.316,.064),pt(a+.105,.316,.064),
        pt(a+.79,.052,.051)],up,.025,1,.007)
      if(!far){
        rod('steel',pt(a,.045,.016),pt(a,.308,.081),.013)
        for(const sign of sides)rod('trim',pt(a+sign*.13,.088,.074),pt(a+sign*.083,.3,.084),.006)
        rod('steel',pt(a,.073,.095),pt(a,.315,.144),.014,1,8)
      }
    }
    if(far)continue
    section('recess',[[.348,.101],[.348,.14],[.356,.135],[.358,.101]],.021)
    section('steel',[[.349,.125],[.349,.134],[.361,.134],[.361,.121]],.027)
    section('trim',[[.351,.09],[.354,.097],[.363,.096],[.361,.092]],.044)
    if(j%4===1){
      for(const r of [.205,.225,.245,.265])
        rod('recess',pt(a+.061,r,.121+(r-.205)*.253),pt(a+step-.061,r,.121+(r-.205)*.253),.005,1,6)
    }else if(j%4===3){
      rod('steel',pt(a+.26,.289,.086),pt(a+.26,.314,.107),.018,1,8)
    }
    rod('steel',pt(a,.338,.07),pt(a,.338,.153),.012,1,8)
    rod('trim',pt(a,.338,.153),pt(a,.338,.159),.008,1,6)
    for(const d of [.102,.422])rod('steel',pt(a+d,.303,.074),pt(a+d,.309,.058),.01,1,6)
  }
  return finish()
}

// Narrow unmanned station with cheek magazines and the optical head
// carried to starboard. All fittings travel with the traverse race.
export function sentryMount(far:boolean,axis:number,gap:number){
  const {tools:h,finish}=makeShell(far)
  const {loft,disc,block}=h, {rod,plate,fixing}=coachwork(h,far)
  const n=far?10:28
  disc('recess',0,.039,0,.342,.066,n)
  disc('steel',0,.099,0,.358,.047,n)
  disc('armor',0,.137,0,.323,.039,n)
  for(const s of sides){
    const z=gap+.099
    loft('steel',[[-.41,.184,axis+.094,.049,z-.016],[-.259,.123,axis+.125,.105,z],
      [.104,.132,axis+.072,.097,z],[.29,.136,.242,.062,z-.023]],s,.133)
    loft('armor',[[-.358,.19,axis+.096,.071,z+.045],[-.24,.155,axis+.122,.084,z+.055],
      [.056,.169,axis+.101,.093,z+.079],[.23,.194,axis+.014,.082,z+.029],
      [.321,.174,.219,.06,z-.04]],s,.178)
    rod('steel',[.082,axis,0],[.082,axis,z+.153],.087,s,n)
    rod('recess',[.082,axis,z+.144],[.082,axis,z+.176],.079,s,n)
    rod('steel',[.082,axis,z+.164],[.082,axis,z+.183],.065,s,n)
    if(s===1){
      loft('steel',[[-.29,.321,.52,.067,z],[-.191,.37,.558,.106,z],
        [.046,.388,.544,.094,z]],s,.11)
      loft('armor',[[-.255,.472,.53,.096,z],[-.164,.524,.584,.122,z],
        [.071,.531,.572,.108,z]],s)
      for(const d of [-1,1]){
        disc('recess',.036,.476,z+d*.041,.045,.034,far?8:16,s,true)
        disc('glass',.066,.476,z+d*.041,.031,.007,far?8:16,s,true)
      }
    }else {
      loft('steel',[[-.235,.368,.446,.073,z],[-.064,.362,.411,.091,z],[.074,.338,.378,.064,z]],s)
      if(!far)for(let j=0;j<3;j++)disc('steel',-.216+j*.053,.421-j*.009,z,.023,.054,10,s)
    }
    if(far)continue
    if(s===1){
      block('steel',-.09,.561,z,.153,.019,.158,s,.133)
      block('armor',-.09,.578,z,.124,.009,.131,s,.1)
      for(const d of [-1,1]){
        rod('trim',[-.195,.549,z+.12*d],[.054,.542,z+.105*d],.009,s)
        rod('steel',[-.191,.511,z+.114*d],[-.067,.511,z+.114*d],.017,s,9)
        fixing([-.134,.585,z+d*.045],up,.008,s)
      }
    }
    rod('trim',[.082,axis,z+.181],[.082,axis,z+.191],.028,s,8)
    const f=z+.161
    plate('steel',[[-.267,.195,f],[-.257,.366,f],[-.038,.36,f],[-.021,.206,f]],out,.012,s,.005)
    plate('armor',[[-.243,.213,f+.011],[-.233,.352,f+.011],[-.063,.344,f+.011],[-.051,.22,f+.011]],out,.011,s,.005)
    block('recess',-.145,.257,f+.022,.089,.027,.011,s)
    rod('trim',[-.18,.282,f+.034],[-.11,.282,f+.034],.009,s)
    rod('steel',[-.351,.225,z+.072],[-.326,.395,z+.074],.013,s)
    for(const x of [-.223,-.075])for(const y of [.234,.32])fixing([x,y,f+.022],out,.009,s)
    for(const x of [-.371,-.323])rod('steel',[x,.239,z-.055],[x,.234,z+.084],.017,s)
    loft('team',[[.163,.311,.329,.068,z+.051],[.194,.29,.317,.069,z+.04]],s)
  }
  return finish()
}
