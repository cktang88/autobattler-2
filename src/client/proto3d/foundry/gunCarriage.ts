import { coachwork } from './coachwork.ts'
import { makeShell, type Point, type Surface } from './hulls.ts'
import type { Tooling } from './platforms.ts'

// Dimensions refer to the vehicle tub. The front axle rides under the
// blistered wheel arches. The two track returns end below the ammo lift.
export const gunDeck = {x:-.146, y:.281} as const

export function gunCarriage(h:Tooling, far:boolean) {
  const {loft,disc,block,grille}=h
  const {fixing,rod,plate}=coachwork(h,far)
  const sides=[-1,1], up:Point=[0,1,0], out:Point=[0,0,1]
  const n=far?9:24
  // Keel and V floor. The tub pinches behind the knuckles, then
  // breaks out into a projecting bumper with two forged recovery eyes.
  loft('steel',[[-.486,-.075,.134,.297],[-.399,-.142,.166,.347],
    [.014,-.132,.135,.349],[.167,-.123,.109,.273],[.339,-.11,.073,.228],
    [.454,-.084,.039,.246],[.502,-.037,.002,.181]],1,.31)
  loft('armor',[[-.47,.068,.185,.365],[-.362,.052,.229,.401],[-.012,.057,.247,.394],
    [.116,.038,.247,.353],[.206,.071,.239,.32],[.279,.108,.205,.24],[.377,.107,.143,.211]])
  // Annular bearing is round in world space, independent of the length
  // of the load bed. The crown seats directly under the turning skirt.
  function turntable(tag:Surface,y:number,z:number,r:number){
    const section=(at:number):Point[]=>Array.from({length:n*2},(_,i)=>{
      const a=i*Math.PI/n
      return [gunDeck.x+.61*r*Math.sin(a),at,r*Math.cos(a)]
    })
    h.shell(tag,[section(y),section(z)])
  }
  loft('armor',[[-.346,.195,.236,.198],[-.268,.194,.266,.332],
    [-.029,.188,.274,.326],[.052,.177,.223,.203]])
  turntable('steel',.219,.25,.302)
  turntable('armor',.24,.266,.29)
  turntable('recess',.264,.273,.274)
  turntable('steel',.271,gunDeck.y,.251)

  // Bow camera pit behind a short armoured brow. Taper the hood down
  // to the lower cooling intake between the two separate wheel hoods.
  loft('steel',[[.031,.189,.225,.288],[.113,.158,.319,.303],
    [.247,.169,.306,.253],[.347,.158,.187,.207]],1,.18)
  loft('glass',[[.105,.212,.307,.309],[.225,.201,.287,.297],[.313,.173,.256,.22],
    [.352,.172,.204,.201]],1,.18)
  loft('armor',[[.042,.211,.243,.317],[.091,.276,.341,.349],[.147,.297,.357,.336],
    [.269,.264,.301,.303],[.33,.247,.262,.197]],1,.13)
  loft('steel',[[.293,.174,.26,.011],[.316,.17,.267,.017],[.359,.172,.206,.014]])
  loft('steel',[[.12,.248,.326,.305],[.141,.244,.337,.3],[.155,.232,.296,.306]])
  loft('armor',[[.094,.324,.345,.162],[.134,.338,.365,.173],[.224,.299,.323,.163],[.284,.281,.296,.137]])
  loft('steel',[[.231,.017,.151,.243],[.315,.011,.177,.274],
    [.402,-.027,.11,.281],[.477,-.013,.056,.211],[.514,-.015,.018,.162]],1,.17)
  loft('armor',[[.279,.129,.182,.227],[.346,.051,.171,.261],
    [.409,.023,.116,.26],[.506,.002,.04,.177]],1,.108)
  loft('recess',[[.363,.132,.16,.136],[.452,.064,.085,.122],[.491,.033,.057,.09]])
  if(!far){
    // Canted radiator shutter, recessed between two longitudinal cappings.
    for(let i=0;i<9;i++){
      const x=.368+i*.0131,y=.161-(x-.363)*.834
      loft('steel',[[x-.003,y-.011,y+.004,.128-i*.004],[x+.003,y-.016,y+.001,.128-i*.004]])
    }
    for(const x of [.13,.162,.194]){
      const y=.366-(x-.132)*.433
      loft('steel',[[x-.004,y-.003,y+.007,.121],[x+.007,y-.007,y+.003,.121]])
    }
    block('recess',.487,-.036,0,.036,.042,.265)
    block('steel',.51,-.037,0,.016,.014,.217)
  }
  for (const s of sides) {
    // Boxed track shoulders. The segmented skirts follow the return,
    // revealing the end sprockets and the working run at the ground.
    loft('steel',[[-.495,.049,.098,.074,.398],[-.451,.044,.161,.118,.403],
      [-.223,.044,.192,.125,.396],[.016,.041,.17,.109,.398],[.094,.053,.093,.072,.381]],s)
    loft('armor',[[-.493,.104,.147,.086,.379],[-.433,.076,.211,.136,.369],
      [-.267,.067,.222,.141,.368],[-.029,.078,.214,.142,.369],
      [.058,.096,.153,.112,.366],[.099,.08,.104,.07,.363]],s)
    // Nose recesses and forward fender. The underside is a real arch,
    // leaving a gap for vertical movement and an open rear mud outlet.
    loft('recess',[[.179,-.022,.089,.081,.365],[.229,.092,.153,.084,.38],
      [.28,.149,.179,.11,.378],[.37,.148,.18,.101,.374],
      [.432,.061,.112,.092,.363],[.463,.008,.058,.046,.316]],s,.062)
    loft('armor',[[.109,.004,.105,.084,.333],[.173,.003,.144,.119,.347],
      [.228,.106,.205,.12,.35],[.268,.16,.221,.117,.366],
      [.364,.154,.192,.118,.365],[.435,.084,.125,.11,.352],
      [.487,.033,.064,.064,.277]],s,.18)
    // Recessed continuous armoured window, with a heavy divider just
    // inboard of each side-facing terrain camera.
    loft('steel',[[.155,.196,.221,.015,.303],[.241,.193,.213,.016,.295],
      [.336,.173,.189,.017,.22]],s)
    loft('steel',[[.228,.211,.296,.019,.298],[.266,.195,.3,.014,.28],
      [.298,.181,.269,.018,.24]],s)
    loft('armor',[[.004,.154,.239,.056,.301],[.066,.142,.273,.065,.326],
      [.112,.159,.318,.052,.313],[.162,.198,.293,.029,.298]],s)
    loft('armor',[[.119,.341,.349,.021,.279],[.152,.344,.36,.022,.285],
      [.241,.297,.314,.018,.263],[.284,.273,.286,.019,.22]],s)
    loft('team',[[.103,.263,.284,.015,.36],[.149,.216,.24,.013,.327]],s)
    if(!far){
      rod('steel',[.332,.216,.176],[.245,.243,.295],.007,s)
      rod('steel',[.377,.159,.171],[.427,.113,.175],.018,s)
      rod('armor',[.379,.168,.171],[.407,.142,.171],.021,s)
      for(const x of [.17,.224,.259])fixing([x,.359-(x-.152)*.492,.27],up,.005,s)
      for(const i of [0,1,2]){
        const z=.07+i*.043
        disc('recess',.308,.254,z,.017,.019,10,s,true)
        disc('glass',.326,.254,z,.012,.006,10,s,true)
      }
    }
    plate('team',[[.263,.214,.385],[.356,.19,.393],[.396,.154,.382],
      [.396,.154,.355],[.356,.191,.364],[.264,.216,.354]],up,.005,s)
    // Lit projector recessed under a folded lip. Faceted leading
    // corners protect the light when pushing through rubble.
    loft('recess',[[.419,.053,.102,.056,.368],[.467,.041,.071,.055,.324]],s)
    disc('light',.461,.056,.325,.011,.011,far?6:12,s,true)
    loft('steel',[[.415,.041,.074,.021,.429],[.46,.011,.065,.024,.386],
      [.492,-.012,.037,.025,.3]],s)
    loft('steel',[[.393,-.083,-.024,.051,.201],[.468,-.06,.008,.066,.202],[.51,-.042,.018,.034,.197]],s)
    // Diagonal stiffening frame between the gun bed and the steering box.
    loft('steel',[[.011,-.036,.163,.056,.331],[.1,-.059,.228,.087,.319],
      [.173,-.032,.226,.081,.311],[.244,.151,.181,.036,.344]],s)
    plate('armor',[[.029,.081,.418],[.069,-.019,.418],[.146,-.043,.418],
      [.169,.096,.418],[.146,.184,.418],[.089,.19,.418]],out,.017,s,.006)
    // Deep vertical air intake between each drive and the inset ring.
    loft('steel',[[-.484,.124,.174,.124,.251],[-.453,.163,.254,.117,.237],
      [-.336,.196,.269,.128,.255],[-.277,.177,.235,.132,.302]],s)
    loft('armor',[[-.48,.104,.178,.073,.396],[-.43,.203,.259,.079,.418],
      [-.381,.182,.261,.081,.437],[-.305,.188,.222,.074,.439]],s)
    grille(-.394,.261,.233,.111,.182,s)
    // Lift the weather cover to reveal the side access slot.
    loft('steel',[[-.31,.177,.213,.049,.389],[-.25,.191,.253,.077,.395],
      [-.086,.195,.249,.079,.39],[-.035,.179,.216,.052,.385]],s)
    if(!far) {
      block('recess',-.168,.216,.463,.131,.048,.008,s)
      for (let i=0;i<7;i++) block('steel',-.221+i*.018,.218,.469,.008,.043,.007,s)
      rod('steel',[-.246,.255,.448],[-.079,.253,.448],.008,s)
      rod('steel',[-.29,.218,.47],[-.245,.255,.448],.008,s)
      rod('steel',[-.079,.253,.448],[-.055,.207,.463],.008,s)
      for (const x of [-.43,-.377]) {
        plate('armor',[[x-.017,.104,.524],[x+.018,.113,.524],[x+.016,.161,.524],
          [x+.002,.217,.509],[x-.014,.205,.503]],out,.013,s,.004)
        rod('steel',[x,.069,.536],[x,.147,.536],.009,s)
      }
      block('recess',-.365,.215,.457,.048,.019,.017,s)
      plate('team',[[.265,.213,.413],[.3,.206,.424],[.296,.206,.464],[.261,.215,.455]],up,.008,s)
    }
    // Access hatch over each transfer case and spaced side armour.
    for(let i=0;i<3;i++){
      const x=-.472+i*.161, y=i===0?.154:.158, b=i===1?.004:.024
      plate('armor',[[x,y-.032,.502],[x+.018,y,.502],[x+.145,y,.502],
        [x+.164,.046,.502],[x+.148,.009+b,.502],[x+.03,.017+b,.502]],
        out,.021,s,.005)
    }
    if(far)continue
    // Rosette-bolted bearing, separate feed lift, ventilated side
    // door and protected steps at the junction of both running gears.
    for(let i=0;i<9;i++){
      const a=(i+.5)*Math.PI/9
      disc('steel',gunDeck.x+.164*Math.cos(a),.263,.269*Math.sin(a),.007,.009,6,s)
    }
    loft('armor',[[-.438,.134,.184,.013,.52],[-.379,.127,.219,.019,.526],
      [-.121,.132,.216,.023,.524],[.028,.117,.184,.013,.516]],s)
    for(let i=0;i<3;i++){
      const x=-.472+i*.161
      plate('steel',[[x+.032,.058,.523],[x+.047,.117,.523],[x+.118,.117,.523],
        [x+.139,.081,.523],[x+.12,.05,.523],[x+.051,.05,.523]],out,.004,s,.002)
      plate('armor',[[x+.036,.06,.527],[x+.049,.111,.527],[x+.11,.111,.527],
        [x+.13,.082,.527],[x+.119,.057,.527],[x+.052,.057,.527]],out,.004,s,.002)
      for(const dx of [.031,.129]){
        fixing([x+dx,.131,.523],out,.0064,s)
        fixing([x+dx,.058,.523],out,.004,s)
      }
      rod('steel',[x+.042,.158,.511],[x+.109,.158,.511],.008,s)
      for(const dx of [.044,.096])block('steel',x+dx,.152,.492,.018,.019,.048,s,.17)
    }
    plate('armor',[[-.304,.206,.384],[-.266,.219,.327],[-.062,.219,.327],
      [-.01,.207,.394],[-.016,.209,.454],[-.265,.209,.454]],up,.013,s,.004)
    for(const x of [-.06,-.285]){
      rod('steel',[x,.222,.315],[x,.235,.355],.009,s)
      rod('steel',[x,.235,.355],[x,.235,.434],.009,s)
      rod('steel',[x,.235,.434],[x,.19,.474],.009,s)
    }
    rod('steel',[-.285,.225,.464],[-.06,.225,.464],.009,s)
    for(const x of [-.259,-.088])rod('trim',[x,.208,.431],[x,.219,.47],.006,s)
    block('recess',-.173,.25,.389,.106,.007,.036,s,.18)
    block('steel',-.174,.257,.39,.071,.008,.015,s,.18)
    for(const x of [-.269,-.04])for(const z of [.351,.43])fixing([x,.222,z],up,.005,s)
    block('recess',.111,.042,.436,.064,.081,.006,s)
    for(let j=0;j<5;j++)block('steel',.111,.046+j*.015,.442,.06,.006,.007,s)
    rod('trim',[.059,.052,.434],[.089,-.018,.434],.007,s)
    rod('steel',[.053,-.068,.391],[.053,-.068,.458],.012,s)
    rod('steel',[.053,-.068,.458],[.147,-.068,.458],.012,s)
    rod('steel',[.147,-.068,.458],[.147,-.047,.39],.012,s)
    for(const d of [0,.012]){
      rod(d?'steel':'recess',[.17,.143+d,.466],[.256,.218+d,.469],.007,s)
      rod(d?'steel':'recess',[.256,.218+d,.469],[.356,.186+d,.475],.007,s)
      rod(d?'steel':'recess',[.356,.186+d,.475],[.436,.117+d,.453],.007,s)
    }
    plate('team',[[.351,.179,.484],[.374,.159,.484],
      [.374,.151,.484],[.349,.174,.484]],out,.004,s)
    rod('steel',[.357,.073,.133],[.484,.008,.1],.011,s)
    rod('trim',[.367,.153,.145],[.489,.052,.105],.005,s)
    for(const z of [.282,.349]){
      disc('steel',.464,.055,z,.015,.01,12,s,true)
      disc(z<.3?'light':'glass',.473,.055,z,.011,.004,12,s,true)
    }
    // Stainless recovery loops tucked into the underside. A rubber
    // rear flap and armoured cable trunk follow the drive sprocket.
    rod('steel',[.451,-.059,.217],[.481,-.093,.217],.014,s)
    rod('steel',[.481,-.093,.217],[.502,-.058,.217],.014,s)
    rod('steel',[.502,-.058,.217],[.47,-.026,.217],.014,s)
    disc('trim',.493,-.035,.193,.012,.024,10,s,true)
    block('rubber',-.494,-.063,.408,.011,.142,.178,s)
    block('armor',-.49,.067,.277,.027,.099,.187,s,.15)
    disc('recess',-.509,.107,.254,.037,.022,16,s,true)
    disc('steel',-.512,.107,.254,.028,.011,16,s,true)
    disc('heat',-.509,.146,.349,.009,.012,8,s,true)
    for(let i=0;i<4;i++)block('steel',-.487,.022+i*.027,.106,.022,.013,.165,s)
    rod('steel',[-.395,-.113,.286],[.051,-.104,.289],.022,s)
    for(const x of [-.347,-.162,.076])block('steel',x,-.149,.121,.048,.038,.292,s,.19)
  }
}

// The pitch bearing is split around a sliding receiver. Power, sights,
// drives and the stowed ammunition revolve together on the same race.
export function carriageMount(far:boolean,axis:number,gap:number,pod:boolean) {
  const {tools:h,finish}=makeShell(far)
  const {loft,disc,block}=h
  const {rod,plate,fixing}=coachwork(h,far)
  const n=far?10:24
  disc('steel',0,.027,0,.316,.096,n)
  disc('recess',0,.111,0,.309,.042,n)
  disc('steel',0,.143,0,.317,.031,n)
  const arm=gap+.055, end=pod?.119:.243
  loft('steel',[[-.387,.157,.24,.157],[-.307,.13,.257,.259],[-.131,.147,.224,.279],
    [.169,.141,.199,.253],[.233,.161,.184,.155]])
  for(const s of [-1,1]){
    const z=arm+.031
    // Tapered return below the breech, with a separate apron over
    // the bearing. Leave the front and rear open around the slide.
    loft('armor',[[-.472,.093,.213,.039,z+.039],[-.322,.062,.214,.073,z+.033],
      [-.176,.069,.185,.12,z+.014],[.11,.082,.181,.103,z+.015],
      [.221,.146,.193,.054,z-.009]],s)
    loft('steel',[[-.46,.137,.233,.047,z+.086],[-.317,.132,.257,.051,z+.094],
      [-.043,.151,.217,.048,z+.11],[.186,.172,.214,.028,z+.092]],s)
    if(!far){
      const out=z+.171
      rod('steel',[-.327,.136,out-.048],[-.254,.168,out+.016],.014,s)
      rod('steel',[-.254,.168,out+.016],[-.03,.178,out+.018],.014,s)
      rod('steel',[-.03,.178,out+.018],[.08,.196,out-.022],.014,s)
      for(const x of [-.23,-.056])block('steel',x,.118,out-.024,.026,.083,.043,s,.21)
      plate('recess',[[-.47,.229,out-.061],[-.37,.201,out-.021],
        [-.369,axis+.04,out-.021],[-.445,axis+.044,out-.052]],[0,0,1],.019,s)
      for(let j=0;j<4;j++){
        const x=-.437+j*.019
        rod('steel',[x,.244,out-.031+j*.008],[x-.012,axis+.032,out-.036+j*.008],.009,s)
      }
    }
    // Recoil slot between the actual cheeks, tapering beyond the pivot.
    loft('steel',[[-.478,.138,.313,.048,z],[-.307,.113,axis+.109,.086,z],
      [-.12,.109,axis+.077,.082,z],[.087,.155,axis+.089,.078,z],[end,.186,axis+.017,.052,z]],s)
    loft('armor',[[-.499,.219,axis+.019,.064,z+.024],[-.385,.16,axis+.144,.088,z+.052],
      [-.231,.144,axis+.152,.099,z+.068],[-.105,.153,axis+.116,.097,z+.065],
      [.047,.168,axis+.13,.09,z+.038],[end,.213,axis+.036,.073,z+.012]],s,.181)
    loft('armor',[[.048,.197,axis+.079,.054,z+.091],[.146,.205,axis+.103,.067,z+.087],
      [end+.092,.223,axis+.049,.042,z+.047]],s,.14)
    rod('steel',[.082,axis,0],[.082,axis,z+.151],.088,s,n)
    rod('recess',[.082,axis,z+.142],[.082,axis,z+.161],.092,s,n)
    rod('armor',[.082,axis,z+.153],[.082,axis,z+.169],.077,s,n)
    if(far)continue
    rod('steel',[.082,axis,z+.167],[.082,axis,z+.179],.049,s,n)
    rod('trim',[.082,axis,z+.178],[.082,axis,z+.186],.023,s,8)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      fixing([.082+.061*Math.cos(a),axis+.061*Math.sin(a),z+.17],[0,0,1],.007,s)
    }
    const f=z+.163
    plate('steel',[[-.359,.187,f],[-.372,axis+.06,f],[-.308,axis+.113,f],
      [-.218,axis+.123,f],[-.063,axis+.067,f],[-.051,.203,f]],[0,0,1],.015,s,.005)
    plate('armor',[[-.342,.207,f+.014],[-.35,axis+.054,f+.014],[-.3,axis+.096,f+.014],
      [-.206,axis+.098,f+.014],[-.074,axis+.056,f+.014],[-.067,.216,f+.014]],[0,0,1],.009,s,.004)
    for(const x of [-.29,-.105])for(const y of [.233,.337])
      fixing([x,y,f+.023],[0,0,1],.008,s)
    block('recess',-.204,.262,f+.026,.123,.055,.011,s,.11)
    rod('steel',[-.255,.294,f+.038],[-.161,.294,f+.038],.014,s)
    rod('steel',[-.33,.162,f-.045],[-.19,.15,f-.044],.023,s)
    rod('trim',[-.195,.15,f-.044],[.042,.184,f-.044],.011,s)
    for(let j=0;j<6;j++)
      block('steel',-.411+j*.024,axis+.113,z+.058,.013,.044,.097,s,.06)
    loft('team',[[-.277,axis+.14,axis+.155,.076,z+.069],
      [-.226,axis+.141,axis+.156,.082,z+.069]],s)
    if(s===-1){
      loft('steel',[[-.07,axis+.074,.429,.054,z+.048],[.104,axis+.052,.436,.062,z+.052]],s)
      for(const x of [-.035,.018,.071])disc('steel',x,.428,z+.058,.022,.039,9,s)
    }
    if(s===1){
      // Head with a pair of rangefinder apertures under an armoured brow.
      loft('steel',[[-.222,axis+.111,axis+.201,.037,z+.039],[-.118,axis+.091,axis+.194,.06,z+.052],
        [.043,axis+.122,axis+.182,.051,z+.05]],s)
      loft('armor',[[-.165,axis+.186,axis+.206,.064,z+.052],
        [-.105,axis+.174,axis+.227,.082,z+.052],[.068,axis+.163,axis+.183,.069,z+.05]],s)
      for(const d of [-1,1]){
        disc('recess',.02,axis+.15,z+.052+d*.027,.029,.035,n,s,true)
        disc('glass',.053,axis+.15,z+.052+d*.027,.02,.007,14,s,true)
      }
    }
  }
  return finish()
}
