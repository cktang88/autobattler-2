import {wardenPack,wardenMagazine} from './fieldMachinery.ts'
import {makeShell,type Point,type Surface} from './hulls.ts'
import type {Tooling} from './platforms.ts'
import {coachwork} from './coachwork.ts'

// Convoy guard. The tub and side shields surround the track; the engineer
// blade and its two fork arms rotate together about the cross-shaft.
export const wardenRace={x:-.062,y:.246,lead:.251,beam:.59}
const fork={x:.167,y:.037}
const sides=[-1,1], up:Point=[0,1,0], out:Point=[0,0,1]

// The blade rotates in body space after baking. Turn both halves of
// its bearing round in that space (H/L = .96 * 1.38 / 2).
const forkAspect=.96*.69
function journal(h:Tooling,s:number,centre:{x:number,y:number},tag:Surface,n:number,
  ...profile:[z:number,r:number][]){
  h.shell(tag,profile.map(([z,r])=>Array.from({length:n},(_,i):Point=>{
    const a=(i+.5)*2*Math.PI/n
    return [centre.x+forkAspect*r*Math.cos(a),centre.y+r*Math.sin(a),z]
  })),s)
}

export function warden(h:Tooling,far:boolean){
  if(!far)h.attach(wardenPack())
  const {loft,disc,block,grille}=h
  const {rod,plate,fixing}=coachwork(h,far)
  const n=far?10:28
  // V-shaped floor. Retain an open throat behind the working edge.
  loft('steel',[[-.506,-.036,.126,.247],[-.439,-.105,.167,.316],
    [-.213,-.133,.201,.324],[.128,-.12,.176,.319],
    [.282,-.096,.141,.252],[.412,-.043,.057,.135]],1,.277)
  loft('recess',[[-.485,.066,.155,.324],[-.373,.042,.186,.416],
    [.101,.049,.203,.407],[.302,.017,.132,.317],[.404,.014,.059,.199]])
  loft('armor',[[-.482,.107,.189,.306],[-.381,.11,.224,.338],
    [-.173,.083,.229,.362],[.098,.106,.231,.348],[.249,.075,.172,.289],
    [.357,.013,.092,.221],[.397,-.01,.052,.161]])
  // Face of the turret well. Compensate for different X and Z scales.
  function ring(tag:Surface,low:number,r:number,high:number,R:number){
    function row(y:number,d:number):Point[]{
      return Array.from({length:2*n},(_,i)=>{
        const a=i*Math.PI/n
        return [wardenRace.x+.69*d*Math.sin(a),y,d*Math.cos(a)]
      })
    }
    h.shell(tag,[row(low,r),row(high,R)])
  }
  ring('steel',.181,.331,.229,.308)
  ring('recess',.227,.279,.249,.273)
  ring('armor',.248,.251,.253,.251)

  // Bolted guard over the exposed lower race. A split in the shield
  // leaves the central day sight clear when the gun traverses.
  for(const s of sides)for(const [a,b] of [[.195,.84],[.87,1.48],[1.51,1.94]]){
    const count=far?3:9
    const polar=(u:number,d:number,y:number):Point=>
      [wardenRace.x+.69*d*Math.cos(u),y,d*Math.sin(u)]
    h.shell('armor',Array.from({length:count+1},(_,i)=>{
      const u=a+(b-a)*i/count
      return [polar(u,.273,.212),polar(u,.335,.208),polar(u,.331,.233),
        polar(u,.307,.269),polar(u,.289,.272),polar(u,.275,.259)]
    }),s)
    if(far)continue
    for(const u of [a+.068,b-.068])
      fixing(polar(u,.321,.248),[Math.cos(u),1,Math.sin(u)],.006,s)
  }

  // A recessed centre service tunnel leaves a clear route for the blade
  // actuators, with two raised wedge plates carrying the inclined armor.
  loft('steel',[[.109,.121,.226,.078],[.19,.092,.225,.104],
    [.296,.086,.149,.073],[.376,.052,.085,.033]])
  loft('armor',[[.151,.193,.23,.056],[.193,.17,.237,.091],
    [.308,.069,.149,.068],[.383,.052,.089,.042]])
  block('recess',.186,.228,0,.048,.013,.109,1,.173)
  block('steel',.183,.237,0,.041,.016,.104,1,.23)
  block('glass',.203,.238,0,.009,.011,.082)
  for(const s of sides){
    // A knock-out power pack lifts straight up between the track and race.
    loft('steel',[[-.504,.067,.158,.068,.328],[-.43,.057,.195,.097,.341],
      [-.245,.056,.213,.129,.374],[-.104,.073,.196,.109,.372]],s)
    loft('armor',[[-.504,.124,.167,.074,.338],[-.454,.143,.202,.105,.344],
      [-.37,.133,.214,.123,.371],[-.265,.132,.229,.127,.377],[-.209,.119,.21,.11,.386]],s)
    loft('steel',[[-.51,.104,.181,.12,.123],[-.463,.151,.226,.113,.13],
      [-.285,.11,.224,.118,.126]],s)
    grille(-.376,.23,.132,.147,.191,s)
    // Recess the handles into a sloping service cover so a depressed
    // cannon sweeping the rear quarter clears it, even on its hard stop.
    const lid=(x:number,z:number,y=0):Point=>[x,.202+.14*(x+.454)+y,z]
    if(!far)plate('steel',[lid(-.452,.293),lid(-.44,.414),lid(-.397,.462),
      lid(-.28,.469),lid(-.254,.423),lid(-.282,.294)],up,.009,s,.003)
    plate('armor',[lid(-.437,.306,.008),lid(-.427,.414,.008),
      lid(-.397,.449,.008),lid(-.322,.449,.008),lid(-.303,.402,.008),
      lid(-.318,.302,.008)],up,.009,s,.003)
    // A removable track skirt, hung beneath a single bent shoulder. The
    // forward third tucks inboard around the fork arms at full elevation.
    loft('steel',[[-.491,.074,.144,.059,.431],[-.367,.06,.174,.07,.451],
      [.091,.054,.177,.081,.441],[.271,.042,.116,.048,.417],
      [.313,.006,.063,.036,.385]],s)
    loft('armor',[[-.31,.129,.22,.065,.437],[-.232,.075,.235,.104,.411],
      [.018,.055,.212,.107,.414],[.082,.067,.195,.099,.409],
      [.171,.074,.158,.042,.359]],s,.15)
    // Fold the leading shoulder over the blade's lift shaft. A single
    // swept recognition stripe follows the break between skirt and deck.
    if(!far)loft('armor',[[-.134,.133,.224,.071,.408],[-.092,.147,.237,.082,.421],
      [.014,.152,.224,.081,.432],[.093,.121,.194,.077,.42],
      [.171,.086,.155,.048,.386],[.202,.069,.118,.027,.381]],s,.224)
    plate('team',[[-.052,.23,.367],[.006,.223,.496],[.061,.216,.492],[.003,.223,.367]],
      up,.007,s,.002)
    loft('steel',[[-.455,-.021,.118,.033,.48],[-.32,-.054,.152,.027,.505],
      [.08,-.063,.146,.031,.504],[.152,-.031,.092,.025,.489]],s)
    // Removable skirt follows the return rollers, dipping between the
    // sprocket and idler. The drive sprocket remains accessible aft.
    for(const [i,x] of [-.442,-.298,-.153,-.008].entries()){
      const y=[-.011,-.049,-.068,-.038][i], h=[.128,.15,.16,.14][i]
      const z=i===0?.502:.519, len=.138
      const low=i===0?y+.06:i===3?y+.017:y
      const end=i===3?y+.059:y+.012
      const panel:Point[]=[[x,low+.026,z],[x,h-.043,z],[x+.036,h,z],[x+len-.02,h,z],
        [x+len,h-.02,z],[x+len,end+.022,z],[x+len-.024,end,z],[x+.025,low,z]]
      // Turn the deck band down the foremost skirt just ahead of its vent.
      const enamel=i===3?'team':'armor'
      if(far){plate(enamel,panel,out,.031,s);continue}
      plate('steel',panel,out,.017,s,.004)
      const face=z+.016
      plate(enamel,[[x+.009,low+.024,face],[x+.026,h-.023,face],[x+.044,h-.011,face],
        [x+len-.019,h-.017,face],[x+len-.01,end+.036,face],
        [x+len-.034,end+.017,face],[x+.036,low+.013,face]],out,.014,s,.006)
      if(i===2){
        plate('recess',[[x+.024,y+.07,z+.03],[x+.034,h-.037,z+.03],
          [x+.113,h-.037,z+.03],[x+.105,y+.065,z+.03]],out,.006,s,.002)
        for(let j=0;j<6;j++){
          const a=x+.033+j*.013
          rod('steel',[a,y+.078,z+.037],[a+.01,h-.041,z+.037],.0045,s,6)
        }
        rod('steel',[x+.022,h-.034,z+.039],[x+.122,h-.034,z+.039],.007,s)
      }else{
        // The return lip is thick enough to protect the retaining pin,
        // and canted to slide debris past the next overlapping panel.
        plate(enamel,[[x+.022,low+.036,z+.029],[x+.034,h-.043,z+.029],
          [x+.118,h-.054,z+.029],[x+.106,end+.031,z+.029]],
          out,.016,s,.005)
        rod('steel',[x+.038,low+.033,z+.044],[x+.102,end+.029,z+.044],.005,s)
      }
      rod('steel',[x+.017,h-.007,z+.017],[x+.123,h-.007,z+.017],.01,s)
      rod('trim',[x+.05,h-.007,z+.017],[x+.084,h-.007,z+.017],.011,s,8)
      for(const a of [x+.044,x+.102])fixing([a,h-.032,z+.03],out,.005,s)
    }
    loft('steel',[[.067,.082,.197,.102,.219],[.185,.057,.197,.147,.238],
      [.316,.031,.118,.146,.233],[.392,.004,.066,.088,.205]],s)
    loft('armor',[[.103,.147,.212,.063,.218],[.17,.128,.222,.126,.23],
      [.237,.111,.192,.126,.226],[.311,.062,.135,.104,.204],
      [.383,.021,.082,.067,.184]],s,.172)
    // Curved deflectors shed debris outside the inboard blade rams.
    if(!far)loft('steel',[[.166,.141,.221,.026,.335],[.203,.114,.213,.031,.353],
      [.281,.076,.159,.036,.33],[.357,.032,.09,.022,.274]],s,.21)
    loft('armor',[[.169,.175,.22,.021,.323],[.208,.137,.217,.028,.349],
      [.269,.119,.172,.03,.329],[.329,.069,.117,.022,.296]],s,.19)
    // A through pin and armored bosses support the moving fork.
    journal(h,s,fork,'steel',n,[.253,.046],[.551,.046])
    journal(h,s,fork,'recess',n,[.486,.058],[.532,.058])
    journal(h,s,fork,'armor',n,[.534,.04],[.561,.04])
    if(far)continue
    // Prismatic glacis with a visor under the rain lip, then a short
    // returned plate over the headlamp. Both fit inside the deflector.
    const nose:Point=[.717,1,0]
    const at=(x:number,z:number,d=0):Point=>[x,.352-.717*x+d,z]
    plate('steel',[at(.199,.154),at(.204,.281),at(.217,.316),at(.308,.275),
      at(.342,.224),at(.339,.163),at(.316,.125),at(.245,.128)],nose,.013,s,.004)
    plate('armor',[at(.208,.159,.011),at(.216,.293,.011),
      at(.257,.271,.011),at(.262,.164,.011),at(.247,.137,.011)],nose,.013,s,.005)
    plate('recess',[at(.257,.144,.012),at(.252,.288,.012),
      at(.286,.257,.012),at(.288,.15,.012)],nose,.007,s,.002)
    plate('glass',[at(.261,.158,.019),at(.26,.269,.019),
      at(.279,.253,.019),at(.281,.164,.019)],nose,.004,s,.001)
    plate('armor',[at(.284,.149,.012),at(.282,.27,.012),at(.299,.273,.012),
      at(.327,.243,.012),at(.331,.158,.012),at(.304,.138,.012)],nose,.013,s,.005)
    for(const z of [.177,.223,.256])rod('steel',at(.247,z,.027),at(.29,z-.011,.024),.0046,s,7)
    for(const z of [.166,.268])fixing(at(.23,z,.027),nose,.005,s)
    rod('steel',[.197,.218,.337],[.293,.148,.304],.005,s,8)
    block('recess',.333,.093,.223,.03,.04,.092,s,.31)
    block('glass',.348,.101,.222,.008,.026,.083,s)
    for(const d of [-1,1])block('light',.353,.111,.224+d*.017,.004,.011,.027,s)
    // Glacis return and winch inspection port, under the gun line.
    rod('steel',at(.205,.096,.021),at(.346,.069,.009),.008,s)
    rod('trim',at(.233,.097,.019),at(.308,.081,.013),.0044,s)
    plate('recess',[at(.235,.021),at(.235,.075),at(.282,.061),at(.282,.021)],nose,.017,s,.004)
    for(let j=0;j<4;j++) {
      const a=.252+.009*j
      rod('steel',at(a,.023,.022),at(a,.061,.022),.0042,s,6)
    }
    // Line behind the clamp serves the fork's rotary motor.
    rod('steel',[.123,.16,.371],[.137,.115,.436],.012,s)
    rod('trim',[.139,.119,.432],[fork.x,.071,.467],.009,s)
    const edge=.541
    plate('steel',[[.109,.049,edge],[.145,.086,edge],[.205,.069,edge],
      [.225,.023,edge],[.207,-.013,edge],[.129,-.006,edge]],out,.01,s,.005)
    rod('steel',[.103,.086,.418],[.16,.103,.391],.012,s)
    rod('trim',[.16,.103,.391],[.252,.077,.395],.009,s)
    rod('steel',[.24,.081,.395],[.307,.058,.394],.016,s)
    for(const u of [-.132,-.103,-.074])disc('steel',u,.21,.379,.013,.035,10,s)
    block('steel',-.161,.227,.387,.089,.019,.104,s,.185)
    block('recess',-.166,.244,.391,.064,.009,.072,s)
    rod('steel',[-.19,.258,.395],[-.143,.258,.395],.005,s)
    // Keel access, rear tow beam and engine outlet.
    for(const z of [.316,.423]){
      rod('steel',lid(-.419,z,.019),lid(-.332,z,.019),.004,s)
      for(const x of [-.413,-.339])fixing(lid(x,z,.02),up,.004,s)
    }
    plate('recess',[lid(-.406,.337,.015),lid(-.408,.394,.015),
      lid(-.331,.402,.015),lid(-.33,.336,.015)],up,.003,s)
    for(let j=0;j<5;j++){
      const x=-.4+j*.015
      rod('steel',lid(x,.339,.02),lid(x+.003,.397,.02),.003,s,6)
    }
    block('steel',-.502,.009,.156,.037,.126,.236,s,.176)
    for(const d of [-1,1]){
      disc('armor',-.532,.094,.162+d*.063,.052,.048,n,s,true)
      disc('recess',-.535,.094,.162+d*.063,.036,.011,n,s,true)
      for(const y of [.079,.097,.115])block('steel',-.538,y,.162+d*.063,.009,.005,.06,s)
    }
    block('recess',-.498,.117,.356,.038,.046,.106,s)
    block('heat',-.517,.126,.355,.007,.014,.074,s)
    rod('steel',[-.46,-.082,.24],[-.517,-.055,.228],.017,s)
    rod('trim',[-.517,-.055,.197],[-.517,-.055,.257],.012,s)
  }
}

// One group on the cross-shaft. The arms sit outside the idlers, with
// a boxed cross-member behind five curved, replaceable wear plates.
export function roadBlade(far:boolean){
  const {tools:h,finish}=makeShell(far)
  const {loft,block}=h,{plate,rod,fixing}=coachwork(h,far)
  const n=far?8:16
  block('steel',.246,-.144,0,.063,.087,.966,1,.29)
  block('recess',.272,-.118,0,.03,.087,1,1,.26)
  for(const s of sides){
    loft('steel',[[-.034,-.022,.019,.017,.538],[.006,-.057,.056,.023,.538],
      [.143,-.069,.031,.026,.541],[.249,-.144,-.036,.03,.512]],s,.235)
    plate('armor',[[-.013,-.028,.561],[-.013,.031,.561],[.134,.024,.561],[.207,-.044,.561],
      [.19,-.084,.561],[.116,-.053,.561],[.042,-.046,.561]],out,.014,s,.005)
    loft('armor',[[.158,-.075,.008,.025,.533],[.204,-.14,-.039,.032,.521],
      [.27,-.149,-.079,.046,.486]],s)
    // Put the retainer on the exposed end of the fork, clear of the
    // skirt. A raised shoulder protects the recessed seal and hex plug.
    const pivot={x:0,y:0}
    if(far){
      journal(h,s,pivot,'steel',n,[.555,.053],[.588,.043])
      journal(h,s,pivot,'armor',6,[.586,.019],[.597,.016])
    }else{
      journal(h,s,pivot,'steel',n,[.555,.053],[.579,.053],[.588,.044],
        [.588,.036],[.58,.033])
      journal(h,s,pivot,'blued',n,[.579,.033],[.584,.032])
      // The dark bolt shank is visible through the socket in the nut.
      journal(h,s,pivot,'recess',6,[.582,.021],[.587,.021],[.587,.0079],[.592,.0079])
      journal(h,s,pivot,'titanium',6,[.586,.017],[.594,.017],[.597,.014],
        [.597,.008],[.591,.008])
      for(let i=0;i<3;i++){
        const a=i*2*Math.PI/3
        const bolt={x:forkAspect*.027*Math.cos(a),y:.027*Math.sin(a)}
        journal(h,s,bolt,'armor',6,[.582,.004],[.589,.004])
      }
    }
    rod('steel',[.229,-.14,.475],[.229,-.14,.561],.043,s,n)
    // Open cheeks protect the end teeth and leave room to shed spoil.
    plate('steel',[[.24,-.154,.538],[.252,.044,.538],[.304,.058,.538],
      [.346,-.18,.538],[.334,-.221,.538],[.285,-.202,.538]],out,.024,s,.006)
    rod('steel',[.138,-.046,.553],[.244,-.151,.553],.013,s)
    if(far)continue
    for(const [x,y] of [[.047,.008],[.144,-.01],[.214,-.122],[.27,-.014],[.307,-.176]])
      fixing([x,y,.565],out,.007,s)
    rod('steel',[.045,.021,.55],[.19,-.017,.549],.008,s)
    rod('trim',[.186,-.02,.549],[.244,-.089,.528],.007,s)
    rod('steel',[.191,-.014,.543],[.272,-.028,.434],.016,s)
    rod('steel',[.228,-.138,.532],[.228,-.138,.579],.025,s,8)
  }
  // Cross sections through the face. The stock curls forwards again
  // at the edge. The V in plan view feeds debris clear of the tracks.
  const face:Point=[1,0,0]
  for(let j=-2;j<=2;j++){
    const z=j*.215
    const x=.298-.014*Math.abs(j)
    const slice=(dz:number,d:number):Point[]=>{
      const a=x+d-(j?Math.sign(j)*.064*dz:0)
      return [[a+.038,.043,z+dz],[a+.062,.053,z+dz],[a+.019,-.035,z+dz],
        [a+.013,-.106,z+dz],[a+.046,-.183,z+dz],[a+.017,-.196,z+dz],
        [a-.013,-.118,z+dz],[a-.008,-.023,z+dz]]
    }
    // shell requires ordered outward end caps. Reverse the loop so
    // that each interior strip is front facing on the working surface.
    h.shell('steel',[slice(-.1075,-.006).reverse(),slice(.1075,-.006).reverse()])
    const l=z-.103,r=z+.103
    const at=(d:number,y:number,w:number):Point=>[x+d-(j?Math.sign(j)*.064*(w-z):0),y,w]
    const field=(d1:number,y1:number,d2:number,y2:number,tag:Surface,t:number)=>
      plate(tag,[at(d1,y1,l),at(d2,y2,l),at(d2,y2,r),at(d1,y1,r)],face,t,1,.006)
    field(.054,.051,.012,-.035,'armor',.011)
    field(.012,-.038,.008,-.106,'armor',.011)
    field(.009,-.109,.04,-.18,'armor',.011)
    field(.024,-.159,.069,-.221,'recess',.015)
    field(.039,-.175,.078,-.229,'steel',.012)
    field(.068,-.214,.08,-.23,'trim',.008)
    if(far)continue
    rod('steel',at(.057,.049,l),at(.057,.049,r),.008)
    for(const d of [-1,1]){
      const c=z+d*.064
      fixing(at(.054,.021,c),[1,-.3,0],.008)
      fixing(at(.022,-.079,c),face,.0075)
      fixing(at(.054,-.173,c),[1,.7,0],.007)
      rod('steel',at(.013,-.035,z+.094*d),at(.009,-.105,z+.094*d),.006)
      if(j===0)continue
      loft('steel',[[x+.036,-.202,-.186,.029,c],[x+.06,-.221,-.184,.036,c],
        [x+.088,-.231,-.219,.032,c],[x+.096,-.232,-.225,.022,c]])
    }
  }
  return {mesh:finish(),fork}
}

// Mantlet and low bustle turn as one unit. The heavy gun has a side
// loader, the electrical fit carries a vented bank instead.
export function wardenMount(far:boolean,axis:number,gap:number,kind:string){
  const {tools:h,finish}=makeShell(far)
  const {loft,disc,block,grille}=h,{rod,plate,fixing}=coachwork(h,far)
  const n=far?12:32
  const pin=wardenRace.lead, heavy=kind==='cannon',coil=kind==='tesla'
  const medium=kind==='cannon75'
  const tail=heavy?-.613:medium?-.562:coil?-.534:-.466
  disc('recess',0,.051,0,.395,.061,n)
  disc('steel',0,.109,0,.421,.042,n)
  disc('armor',0,.149,0,.39,.033,n)
  loft('recess',[[tail,.18,axis+.073,.247],[tail+.113,.146,axis+.117,.362],
    [-.169,.136,axis+.107,.365],[-.072,.123,axis+.042,.287]])
  // A hooped feed bridge over the transverse ram. Stop short of the
  // receiver's swept envelope, including the long 75 mm breech block.
  const throat=medium?-.456:heavy?-.429:-.332
  loft('steel',[[tail-.006,.241,.408,.081],[tail+.04,.25,.452,.155],
    [throat-.022,.232,.46,.167],[throat,.19,.397,.131]],1,.25)
  if(!far){
    const belt=throat-tail-.076
    block('recess',tail+.042+belt*.5,.451,0,belt,.011,.212,1,.18)
    for(let i=0;i<4;i++){
      const x=tail+.043+belt*(i+.5)*.25
      rod('steel',[x,.462,-.096],[x,.462,.096],.0055,1,7)
    }
    rod('trim',[throat-.029,.443,-.124],[throat-.029,.443,.124],.009)
  }
  for(const s of sides){
    const z=gap+.154
    loft('steel',[[tail-.015,.179,axis+.068,.154,.133],[tail+.06,.144,axis+.145,.184,.194],
      [-.122,.106,axis+.149,.157,z-.037],[.151,.131,axis+.12,.156,z-.006],
      [.41,.147,axis+.062,.105,z-.018],[.474,.165,.232,.061,z-.041]],s,.188)
    loft('armor',[[tail,.217,axis+.098,.123,.228],[tail+.073,.169,axis+.16,.18,.242],
      [-.19,.135,axis+.171,.164,z+.024],[-.066,.147,axis+.141,.139,z+.062],
      [.017,.181,axis+.083,.077,z+.047]],s,.15)
    loft('armor',[[-.114,.183,axis+.162,.133,z+.041],[-.014,.122,axis+.148,.159,z+.061],
      [.178,.143,axis+.129,.14,z+.059],[.382,.163,axis+.061,.084,z+.049],
      [.502,.164,.227,.039,z-.019]],s,.183)
    loft('team',[[.032,axis+.081,axis+.148,.143,z+.054],
      [.09,axis+.092,axis+.141,.144,z+.056]],s)
    // A replaceable ammunition cassette locks into the trailing cheek,
    // with a short overhanging coaming shielding the ejector below.
    const cheek=z+.19
    const slot=tail+.105
    const door=(tag:Surface,x:number,y:number,b:number,t:number,r:number,d:number)=>{
      plate(tag,[[x,y+.052,r],[x+.014,t-.045,r],[x+.057,t,r],
        [b-.047,t,r],[b,t-.038,r],[b-.009,y+.032,r],
        [b-.057,y,r],[x+.064,y+.017,r]],out,d,s,.009)
    }
    door('steel',slot,.169,-.123,axis+.106,cheek-.033,.041)
    door('armor',slot+.014,.186,-.14,axis+.093,cheek+.006,.018)
    loft('armor',[[tail+.058,axis+.073,axis+.112,.041,cheek-.061],
      [tail+.188,axis+.079,axis+.151,.069,cheek-.01],
      [-.138,axis+.091,axis+.152,.069,cheek-.001],
      [-.071,axis+.086,axis+.119,.037,cheek-.008]],s)
    // Stop each pin at the cheek of the sliding receiver.
    rod('steel',[pin,axis,gap*.74],[pin,axis,z+.13],.111,s,n)
    rod('recess',[pin,axis,z+.128],[pin,axis,z+.171],.094,s,n)
    rod('armor',[pin,axis,z+.155],[pin,axis,z+.18],.079,s,n)
    // Ballistic aperture over the left cheek. Right carries a loader hatch.
    if(s<0){
      loft('steel',[[-.272,axis+.127,axis+.193,.098,z-.01],[-.173,axis+.122,axis+.236,.119,z-.016],
        [.021,axis+.128,axis+.214,.097,z-.018]],s)
      loft('armor',[[-.211,axis+.202,axis+.235,.089,z-.019],
        [-.16,axis+.213,axis+.256,.121,z-.018],
        [.017,axis+.205,axis+.238,.111,z-.01],[.065,axis+.201,axis+.22,.091,z-.014]],s)
      for(const d of [-1,1]){
        disc('recess',.011,axis+.182,z-.018+d*.045,.04,.041,n,s,true)
        disc('glass',.05,axis+.182,z-.018+d*.045,.028,.008,n,s,true)
      }
    }else{
      disc('steel',-.183,axis+.111,z-.03,.117,.071,n,s)
      disc('recess',-.183,axis+.179,z-.03,.097,.009,n,s)
      disc('armor',-.183,axis+.188,z-.03,.086,.013,n,s)
    }
    if(far)continue
    // Chamfered catch bezel and folded lift handle. Rivets lock through
    // the corners of the outer lid rather than its backing plate.
    for(const x of [slot+.065,-.196]){
      fixing([x,.236,cheek+.023],out,.008,s)
      fixing([x,axis+.062,cheek+.023],out,.008,s)
      rod('steel',[x-.019,.204,cheek+.021],[x+.019,.204,cheek+.021],.01,s)
    }
    const mid=(slot-.121)*.5
    const length=(-.123-slot)*.53
    const a=mid-length*.39, b=mid+length*.39
    plate('steel',[[a-.022,.259,cheek+.022],[a+.004,.351,cheek+.022],
      [b+.008,.351,cheek+.022],[b+.021,.273,cheek+.022],[b-.011,.251,cheek+.022]],
      out,.017,s,.005)
    block('recess',mid,.288,cheek+.037,length*.76,.037,.006,s,.14)
    for(const x of [a,b])rod('steel',[x,.305,cheek+.036],[x,.328,cheek+.066],.008,s,8)
    rod('trim',[a,.328,cheek+.065],[b,.328,cheek+.065],.006,s)
    if(heavy||coil) {
      block('steel',mid,axis+.153,cheek-.013,length,.019,.076,s,.15)
      block('recess',mid,axis+.171,cheek-.013,length*.885,.011,.058,s,.19)
      for(let j=0;j<6;j++){
        const x=mid+length*(j-2.5)*.13
        rod('steel',[x,axis+.182,cheek-.037],[x,axis+.182,cheek+.013],.006,s,6)
      }
    }
    // Side recess with angled flanges and a recessed handle.
    const f=z+.211
    plate('steel',[[-.122,.195,f],[-.087,.34,f],[.093,.348,f],
      [.115,.288,f],[.089,.187,f]],out,.013,s,.004)
    block('recess',-.008,.244,f+.014,.13,.057,.009,s)
    rod('steel',[-.062,.286,f+.026],[.047,.286,f+.026],.012,s)
    for(const [x,y] of [[-.066,.326],[-.081,.215],[.073,.32],[.066,.21]])
      fixing([x,y,f+.012],out,.008,s)
    // The trunnion's axle is a separate rotating cap in a cut-away
    // dust shroud. A cranked armor jaw ties it into the mantlet.
    plate('armor',[[.111,.193,z+.14],[.115,.347,z+.14],[.193,.419,z+.14],
      [.258,.41,z+.14],[.394,.323,z+.14],[.423,.248,z+.14],[.332,.19,z+.14]],
      out,.023,s,.009)
    rod('steel',[pin,axis,z+.179],[pin,axis,z+.202],.053,s,16)
    rod('recess',[pin,axis,z+.201],[pin,axis,z+.207],.039,s,12)
    rod('trim',[pin,axis,z+.205],[pin,axis,z+.211],.024,s,8)
    for(let j=0;j<6;j++){
      const a=Math.PI*j/3
      fixing([pin+.065*Math.cos(a),axis+.065*Math.sin(a),z+.18],out,.006,s)
    }
    for(let j=0;j<3;j++){
      const x=tail+.048+j*.046
      const end:Point=[x-.076,.347,.403]
      rod('steel',[x,.256,.35],end,.024,s)
      rod('recess',end,[x-.082,.356,.409],.018,s)
      rod('trim',[x-.063,.332,.394],[x-.068,.337,.397],.025,s)
    }
    if(coil)grille(tail+.139,axis+.17,.232,.123,.103,s)
    if(heavy){
      block('steel',tail+.131,axis+.155,.232,.158,.022,.122,s,.179)
      rod('trim',[tail+.086,axis+.19,.252],[tail+.164,axis+.19,.252],.009,s)
    }
    if(s>0){
      rod('steel',[-.174,axis+.207,z-.063],[-.174,axis+.207,z+.004],.009,s)
      block('steel',-.276,axis+.175,z-.031,.03,.048,.113,s,.19)
    }
    // Latch pins at the aft blow-out panel.
    rod('steel',[tail-.021,.189,.065],[tail-.021,.189,.348],.014,s)
    block('steel',tail-.019,.236,.201,.021,.111,.203,s,.11)
    for(let j=0;j<5;j++)block('recess',tail-.033,.254+j*.018,.201,.007,.009,.172,s)
  }
  if(!far)h.attach(wardenMagazine(tail,gap+.154,coil))
  return finish()
}
