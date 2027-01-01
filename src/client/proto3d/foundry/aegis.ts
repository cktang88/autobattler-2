import {hinge} from './actuator.ts'
import {serviceArms,sentryDrive} from './fieldMachinery.ts'
import {makeShell,type Point,type Surface} from './hulls.ts'
import type {Tooling} from './platforms.ts'
import {coachwork} from './coachwork.ts'

// Half-track workshop. Axle, cab, weapon station and array are four
// separate bays. Hull dimensions here are fractions of length/height/beam.
export const aegisDeck={x:1/30,y:.366,mast:-.362,collar:.456}
const sides=[-1,1], up:Point=[0,1,0], out:Point=[0,0,1]

// The cab masks a deep bow shot. The side sectors clear the outer
// shoulder and the yaw stops keep the aerial outside the gun arc.
export function aegisDepression(cos:number){
  const front=Math.min(1,Math.max(0,(cos-.24)/.43))
  // The split windshield projects beyond the shoulder taper.
  const visor=Math.min(1,Math.max(0,(cos-.39)/.17))
  return Math.min(.36,.41-.152*front-.036*visor)
}

export function aegisCell(h:Tooling,far:boolean){
  if(!far)h.attach(serviceArms())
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
    [-.184,.094,.351,.395],[-.064,.083,.332,.359],[-.018,.062,.296,.346],
    [.163,.047,.293,.308],[.255,.102,.284,.284],
    [.367,.091,.216,.263],[.461,.06,.134,.226],[.499,.04,.087,.186]])
  // Armoured cockpit. A split set of recessed panes wraps round
  // a high break in the glacis above the front differential.
  loft('steel',[[.121,.158,.298,.31],[.149,.18,.317,.304],
    [.294,.18,.274,.291],[.388,.145,.197,.285],[.426,.13,.156,.233]],1,.19)
  // Seat the two inspection covers down in the cab roof. The centre
  // section lies directly under the gun at maximum depression.
  const roof=(x:number,y:number)=>y-.31*(x-.15)
  loft('armor',[[.102,.266,.326,.245],[.15,.297,.329,.25],
    [.301,.254,roof(.301,.329),.249],[.327,.246,.277,.264]],1,.207)
  loft('armor',[[.36,.1,.212,.297],[.407,.093,.18,.28],[.479,.016,.12,.232],
    [.509,.001,.061,.169]],1,.21)
  loft('steel',[[.302,.248,.282,.239],[.318,.246,.277,.249],
    [.407,.166,.192,.207],[.417,.165,.18,.19]])
  loft('armor',[[.305,.265,.288,.017],[.334,.265,.281,.018],
    [.414,.175,.197,.025],[.462,.111,.142,.028]])
  // Body lofts follow the long chassis. Rings stay circular.
  function ring(tag:Surface,x:number,y:number,r:number,dy:number,top=r){
    const steps=2*Math.min(n,r<.15?12:18)
    function row(a:number,r:number):Point[]{
      return Array.from({length:steps},(_,i)=>[x+r*.547*Math.sin(i*2*Math.PI/steps),a,r*Math.cos(i*2*Math.PI/steps)])
    }
    h.shell(tag,[row(y,r),row(y+dy,top)])
  }
  const {x,mast}=aegisDeck
  ring('steel',x,.294,.298,.014)
  ring('steel',x,.308,.298,.017,.258)
  ring('recess',x,.325,.258,.016)
  ring('armor',x,.341,.253,.01)
  ring('steel',x,.351,.211,.017)
  // Six removable shields carry the race into the roof shoulders.
  // The stop lugs sit just outside the revolving upper flange.
  for(const side of sides){
    loft('steel',[[-.056,.308,.341,.02,.212],[-.022,.323,.364,.035,.239],
      [.011,.321,.346,.025,.238]],side,.18)
    if(!far)rod('trim',[-.027,.351,.244],[-.027,.376,.244],.009,side,8)
  }
  if(!far)for(let i=0;i<6;i++){
    const at=(a:number,r:number,y:number):Point=>[x+.547*r*Math.cos(a),y,r*Math.sin(a)]
    const arc=(a:number)=>[
      at(a,.229,.31),at(a,.303,.294),at(a,.302,.301),
      at(a,.274,.319),at(a,.237,.346),at(a,.228,.347)]
    const a=(i+.5)*Math.PI/3
    h.shell('armor',[-.505,-.25,0,.25,.505].map(t=>arc(a+t)))
    for(const d of [-.363,.363])rod('steel',at(a+d,.259,.327),at(a+d,.259,.341),.008,1,6)
  }
  ring('steel',mast,.303,.138,.046)
  ring('recess',mast,.347,.122,.012)
  ring('armor',mast,.357,.111,.024)
  ring('steel',mast,.378,.082,.066)
  ring('trim',mast,.44,.086,.009)
  ring('recess',mast,.448,.077,.013)
  for (const s of sides){
    const wind:Point=[1,1,0]
    plate('recess',[[.333,.266,.02],[.333,.266,.214],[.401,.192,.178],[.401,.192,.02]],wind,.011,s)
    plate('glass',[[.34,.265,.027],[.34,.265,.204],[.402,.199,.171],[.402,.199,.027]],wind,.011,s,.003)
    plate('armor',[[.326,.274,.221],[.327,.273,.257],[.406,.177,.223],[.407,.173,.184]],wind,.014,s,.005)
    plate('steel',[[.133,.164,.303],[.137,.295,.303],[.302,.274,.303],
      [.387,.182,.303],[.338,.165,.303]],out,.012,s,.004)
    plate('recess',[[.145,.209,.314],[.146,.286,.314],[.295,.264,.314],
      [.359,.208,.314]],out,.007,s)
    plate('glass',[[.22,.223,.321],[.211,.28,.321],[.289,.259,.321],
      [.345,.215,.321]],out,.004,s)
    plate('glass',[[.151,.216,.321],[.152,.28,.321],[.201,.271,.321],
      [.208,.221,.321]],out,.004,s)
    rod('armor',[.205,.282,.326],[.219,.216,.326],.009,s,6)
    // The crew look through two narrow forward quarter lights. Carry
    // each windshield strap to the sill and box in the corner glazing.
    plate('armor',[[.346,.274,.153],[.346,.274,.17],[.412,.202,.121],
      [.412,.202,.102]],wind,.009,s,.003)
    plate('steel',[[.263,.28,.322],[.276,.278,.322],[.311,.211,.322],
      [.298,.211,.322]],out,.011,s,.003)
    // The forward shutters protect the lower glazing. Upper eyebrows
    // project over the two line-of-sight slits. Leave the wiper boxes
    // in the recess between the shutter and the frame.
    plate('armor',[[.386,.231,.021],[.387,.229,.197],[.419,.192,.181],
      [.434,.153,.14],[.43,.156,.024]],wind,.012,s,.004)
    plate('steel',[[.319,.271,.018],[.32,.273,.233],[.351,.269,.224],
      [.364,.255,.029]],up,.012,s,.003)
    loft('armor',[[.114,.181,.249,.047,.344],[.164,.186,.265,.054,.349],
      [.2,.197,.281,.041,.349],[.232,.211,.26,.017,.331]],s,.2)
    plate('armor',[[.204,.182,.33],[.206,.253,.329],[.336,.246,.324],
      [.374,.194,.305],[.336,.176,.312]],out,.018,s,.005)
    // Independent cheek fittings. A recessed range head on the near
    // side, a guarded radio and horizontal aerial on the opposite side.
    if(s<0){
      loft('steel',[[.119,.19,.226,.039,.419],[.168,.182,.226,.051,.423],
        [.219,.202,.247,.042,.418],[.238,.212,.244,.032,.414]],s,.18)
      loft('armor',[[.146,.196,.213,.047,.424],[.186,.208,.23,.047,.423],
        [.231,.247,.267,.043,.411],[.251,.255,.263,.029,.407]],s,.15)
      rod('steel',[.208,.235,.415],[.249,.235,.414],.029,s,n)
      rod('glass',[.245,.235,.414],[.254,.235,.414],.023,s,n,.018)
      rod('light',[.253,.236,.414],[.256,.236,.414],.009,s,9,.007)
    }else{
      loft('steel',[[.067,.161,.202,.019,.438],[.117,.17,.218,.047,.413],
        [.183,.178,.221,.042,.415],[.211,.205,.236,.029,.408]],s,.21)
      rod('steel',[.146,.205,.405],[.147,.234,.398],.022,s,n,.018)
      rod('rubber',[.147,.23,.398],[.127,.241,.382],.012,s,8,.009)
      rod('steel',[.129,.241,.382],[.274,.233,.347],.006,s,8,.003)
    }
    if(!far){
      rod('steel',[.249,.245,.344],[.31,.245,.345],.008,s,8)
      for(const z of [.043,.154]){
        rod('steel',[.402,.218,z],[.411,.207,z],.012,s,9)
        fixing([.394,.232,z],wind,.006,s)
      }
      rod('steel',[.21,.211,.395],[.241,.237,.318],.009,s)
      rod('steel',[.152,.216,.453],[.123,.2,.444],.011,s)
      rod('trim',[.15,.217,.455],[.176,.217,.453],.007,s)
    }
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
    plate('recess',door(-.065,.14,.116,.277,.006),out,.009,s)
    plate('armor',door(-.056,.131,.121,.271,.015),out,.009,s,.004)
    loft('armor',[[-.11,.17,.212,.051,.452],[-.052,.167,.243,.086,.411],
      [.093,.135,.206,.081,.406],[.177,.132,.179,.076,.4]],s,.17)
    if(!far){
      plate('steel',door(.032,.115,.192,.263,.024),out,.009,s,.004)
      plate('recess',door(.04,.107,.201,.255,.033),out,.005,s)
      plate('glass',door(.046,.102,.207,.251,.038),out,.003,s)
      // Armored retaining bars, lock cylinder and drain over the louvres.
      rod('steel',q(.118,.208,.028),q(.118,.259,.028),.008,s)
      rod('steel',q(-.043,.221,.025),q(-.043,.259,.025),.009,s,8)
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
      rod('steel',[.345,.281,.214],[.345,.281,.019],.009,s)
      rod('steel',[.407,.199,.175],[.407,.199,.024],.009,s)
      for(const d of [.042,.156]){
        fixing([.348,.282,d],wind,.0054,s)
        fixing([.412,.202,d],wind,.0054,s)
      }
      for(const a of [.16,.267])fixing([a,.287-(a-.16)*.16,.326],out,.005,s)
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
      const flap=makeShell(false)
      const slat=coachwork(flap.tools,false)
      for(let j=0;j<7;j++){
        const y=.183+j*.021
        slat.plate('steel',[at(a+.013,y,.024),at(a+.013,y+.013,.009),
          at(a+.122,y+.013,.009),at(a+.122,y,.024)],out,.005,s)
      }
      h.attach(hinge(flap.finish(),'vent','yz',.33,s*.536,-s*.59))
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
    const rake=([x,y,z]:Point):Point=>[x,roof(x,y),z]
    const sill:Point[]=[[.147,.325,.245],[.281,.325,.246],[.308,.325,.173],
      [.198,.325,.171],[.145,.325,.202]]
    plate('steel',sill.map(rake),up,.012,s,.004)
    rod('steel',rake([.182,.337,.208]),rake([.234,.337,.208]),.006,s)
    // Removable ballistic lids on captive outboard hinges. A narrow
    // rubber seal shows around each lid and beneath the locking dog.
    const lid=(y:number,d:number):Point[]=>[
      [.18+d,y,.017+d],[.194+d,y,.006+d],[.278-d,y,.006+d],
      [.296-d,y,.032+d],[.296-d,y,.136-d],[.279-d,y,.16-d],
      [.195+d,y,.16-d],[.18+d,y,.133-d]]
    plate('rubber',lid(.327,0).map(rake),up,.005,s)
    plate('armor',lid(.331,.006).map(rake),up,.009,s,.003)
    for(const a of [.2,.251]){
      rod('steel',rake([a,.337,.154]),rake([a+.03,.337,.154]),.007,s,9)
      rod('trim',rake([a+.008,.337,.154]),rake([a+.019,.337,.154]),.008,s,9)
    }
    rod('recess',rake([.204,.34,.042]),rake([.239,.34,.042]),.008,s,8)
    rod('steel',rake([.21,.347,.042]),rake([.234,.347,.042]),.004,s,8)
    fixing(rake([.27,.341,.04]),[.31,1,0],.006,s)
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
    for(const [x,y,z] of [[.331,.28,.239],[.397,.203,.216],[.454,.121,.346],[.42,.152,.088]])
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

// A rotating, canted AESA with a structural center joint. The antenna
// is wider than the saddle but shallow enough to scan under the gun.
// Local X faces the beam, Z spans the two cold plates.
export function radarBlade(far:boolean){
  const {tools:h,finish}=makeShell(far)
  const {disc,loft}=h,{rod,plate,fixing}=coachwork(h,far)
  const n=far?9:22
  disc('steel',0,-.005,0,.073,.031,n)
  disc('recess',0,.023,0,.088,.023,n)
  disc('steel',0,.041,0,.079,.017,n)
  loft('steel',[[-.146,.017,.062,.041],[-.108,.006,.104,.085],
    [-.054,.012,.13,.093],[.026,.016,.123,.064],[.076,.032,.068,.053]],1,.21)
  // The receiver panels rake back towards the top and the outer
  // ends. Give each a weatherproof bezel and replaceable outer lip.
  const normal:Point=[1,.39,.21]
  const pt=(z:number,y:number,d=0):Point=>[.134-.39*y-.21*z+d,y,z]
  for(const s of sides){
    const frame=(a:number,b:number,lo:number,hi:number,d:number,r:number):Point[]=>[
      pt(a,lo+r,d),pt(a+r,lo,d),pt(b-r,lo,d),pt(b,lo+r,d),
      pt(b,hi-r,d),pt(b-r,hi,d),pt(a+r,hi,d),pt(a,hi-r,d),
    ]
    plate('steel',frame(.002,.334,-.036,.144,-.052,.027),normal,.048,s,.007)
    plate('armor',frame(.006,.33,-.031,.14,-.008,.022),normal,.017,s,.004)
    plate('recess',frame(.019,.315,-.015,.131,.008,.014),normal,.005,s)
    // Replaceable dielectric tiles sit behind a compression rail. Roll
    // each exposed edge back to the dark gasket on the cold plate.
    for(const z of [.024,.169]){
      if(far)plate('carbide',frame(z,z+.139,-.008,.125,.013,.008),normal,.006,s)
      else for(const y of [-.008,.061])
        plate('carbide',frame(z,z+.139,y,y+.064,.013,.007),normal,.01,s,.003)
    }
    // Machined top and heel rails follow the folded edge all the way
    // out to the hinge cartridge, leaving a shadow behind each tile.
    rod('steel',pt(.009,.132,-.024),pt(.311,.132,-.024),.015,s,far?6:12)
    rod('steel',pt(.009,-.02,-.048),pt(.304,-.02,-.048),.014,s,far?6:12)
    loft('steel',[[-.094,.038,.097,.027,.137],[-.066,.002,.117,.061,.131],
      [-.031,.004,.125,.066,.138],[.042,.012,.087,.068,.141]],s,.19)
    rod('steel',[-.118,.047,.03],pt(.296,.056,-.058),.019,s,far?6:12,.016)
    rod('steel',[-.063,.088,.027],pt(.248,.114,-.058),.014,s,far?6:10,.011)
    rod('steel',pt(.31,.053,-.055),pt(.34,.053,-.055),.036,s,n,.033)
    if(far)continue
    plate('steel',frame(.157,.175,-.018,.135,.021,.005),normal,.009,s,.003)
    for(const y of [.007,.107])fixing(pt(.166,y,.031),normal,.006,s)
    // The leading rail shields the tile seals and ties the two cold
    // plates into the drive through the armoured centre knuckle.
    plate('steel',frame(.004,.313,.124,.144,.007,.007),normal,.028,s,.005)
    plate('armor',frame(.002,.025,-.018,.136,.009,.01),normal,.026,s,.005)
    // Offset power pack and IFF interrogator counterbalance the
    // antenna. The cable loop crosses only rigid, rotating parts.
    if(s>0){
      loft('steel',[[-.169,.022,.06,.044,.095],[-.13,.008,.119,.062,.101],
        [-.062,.022,.134,.071,.094],[-.028,.054,.094,.048,.086]],s,.21)
      loft('armor',[[-.152,.074,.103,.037,.094],[-.13,.065,.126,.055,.099],
        [-.065,.101,.142,.061,.096],[-.044,.099,.128,.043,.093]],s,.16)
      rod('steel',[-.134,.097,.153],[-.131,.107,.173],.021,s,n)
    }else{
      rod('steel',[-.126,.053,.117],[-.052,.079,.117],.053,s,n,.047)
      rod('recess',[-.14,.049,.117],[-.125,.053,.117],.044,s,n)
      rod('steel',[-.138,.086,.136],[-.175,.067,.181],.012,s)
      rod('steel',[-.174,.067,.181],[-.147,.034,.197],.012,s)
      rod('rubber',[-.148,.034,.197],[-.065,.046,.179],.008,s)
    }
    rod('trim',pt(.339,.053,-.055),pt(.345,.053,-.055),.024,s,14,.021)
    rod('steel',pt(.344,.053,-.055),pt(.349,.053,-.055),.014,s,8,.011)
    plate('team',frame(.242,.29,.122,.145,.036,.003),normal,.004,s,.002)
    for(const z of [.028,.163,.309]){
      for(const y of [-.021,.134])fixing(pt(z,y,y>0?.037:.011),normal,.0045,s)
      rod('steel',pt(z,.026,-.043),pt(z,.132,-.057),.009,s,8)
    }
    for(let j=0;j<6;j++){
      const z=.083+j*.019
      rod('steel',[-.095,.031,z],[-.09,.101,z],.006,s,6)
    }
    for(const y of [.017,.109]){
      rod('steel',pt(.199,y,-.062),pt(.285,y,-.061),.009,s,8)
      rod('trim',pt(.075,y,-.056),pt(.205,y,-.061),.005,s,8)
    }
    rod('rubber',[-.067,.027,.128],[-.076,.006,.227],.006,s,8)
    rod('rubber',[-.076,.006,.227],pt(.276,.043,-.058),.006,s,8)
    rod('steel',pt(.268,.038,-.055),pt(.291,.054,-.048),.012,s,8)
  }
  return finish()
}

// Narrow unmanned station with cheek magazines and the optical head
// carried to starboard. All fittings travel with the traverse race.
export function sentryMount(far:boolean,axis:number,gap:number,kind:string){
  const {tools:h,finish}=makeShell(far)
  const {loft,disc,block}=h, {rod,plate,fixing}=coachwork(h,far)
  const n=far?10:28
  disc('steel',0,-.015,0,.316,.032,n)
  disc('recess',0,.012,0,.342,.086,n)
  disc('armor',0,.031,0,.349,.017,n)
  if(!far)for(let i=0;i<20;i++){
    const a=i*Math.PI/10
    disc('steel',.326*Math.cos(a),.102,.326*Math.sin(a),.009,.009,7)
  }
  disc('steel',0,.091,0,.343,.014,n)
  disc('armor',0,.092,0,.224,.055,n)
  for(const s of sides){
    const z=gap+.099
    loft('steel',[[-.41,.184,axis+.094,.049,z-.016],[-.259,.123,axis+.125,.105,z],
      [.104,.132,axis+.072,.097,z],[.29,.136,.242,.062,z-.023]],s,.133)
    loft('armor',[[-.358,.19,axis+.096,.071,z+.045],[-.24,.155,axis+.122,.084,z+.055],
      [.056,.169,axis+.101,.093,z+.079],[.23,.194,axis+.014,.082,z+.029],
      [.321,.174,.219,.06,z-.04]],s,.178)
    // Split bearing stubs leave the optical path and both 30 mm bores
    // open at either end of the traverse.
    rod('steel',[.082,axis,gap-.025],[.082,axis,z+.153],.087,s,n)
    rod('recess',[.082,axis,z+.144],[.082,axis,z+.176],.079,s,n)
    rod('steel',[.082,axis,z+.164],[.082,axis,z+.183],.065,s,n)
    // The magazines sit above the race on stepped outriggers, leaving
    // a low relief cut under the depressed emitter and its full aperture.
    loft('steel',[[-.372,.127,.193,.028,z-.02],[-.267,.088,.208,.089,z-.025],
      [.114,.089,.164,.103,z-.014],[.268,.108,.147,.045,z-.014]],s,.13)
    loft('steel',[[.02,.191,.278,.057,z+.079],[.105,.181,.296,.052,z+.141],
      [.218,.153,.269,.041,z+.123],[.311,.149,.213,.032,z+.051]],s,.17)
    loft('armor',[[.157,.23,.311,.036,z+.121],[.234,.203,.274,.047,z+.109],
      [.277,.169,.245,.049,z+.083],[.322,.175,.215,.027,z+.032]],s,.14)
    rod('recess',[.082,axis,z+.185],[.082,axis,z+.198],.052,s,n)
    rod('steel',[.082,axis,z+.194],[.082,axis,z+.218],.039,s,n,.033)
    if(!far){
      rod('trim',[.082,axis,z+.217],[.082,axis,z+.223],.018,s,8,.015)
      rod('steel',[.093,.266,z+.173],[.201,.224,z+.171],.016,s,10,.013)
      rod('trim',[.176,.234,z+.172],[.27,.201,z+.135],.008,s,10)
      rod('steel',[.253,.207,z+.141],[.29,.193,z+.114],.013,s,10)
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3
        fixing([.082+.061*Math.cos(a),axis+.061*Math.sin(a),z+.18],out,.006,s)
      }
    }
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
  if(!far)h.attach(sentryDrive(gap+.099,kind))
  return finish()
}
