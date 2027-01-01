import {Mesh,type Group} from 'three'
import type { Tooling } from './platforms.ts'
import type { Point } from './hulls.ts'
import { coachwork } from './coachwork.ts'

// Put the feed heel and the pin nearly in line, as on a remote gun
// station. Keep the installed muzzle in the same place on each weapon.
// Cradle and slide stay separate, so the retainer still follows recoil.
export function scoutHeel(gun:Group,length:number) {
  const shift=.30
  gun.traverse(part=>{
    if(part instanceof Mesh||part.name==='muzzle')part.position.x+=shift
  })
  return length/(1+shift)
}

// Long-travel reconnaissance interceptor. The transmission tunnel is narrow at
// both axles so the upper and lower wishbones have room to articulate.
export function scoutCell(h:Tooling, far:boolean) {
  const {loft,block,disc,grille}=h
  const {rod,plate,fixing}=coachwork(h,far)
  const up:Point=[0,1,0], out:Point=[0,0,1]
  const n=far?10:32
  loft('steel',[[-.469,-.028,.085,.074],[-.387,-.072,.118,.11],[-.221,-.094,.133,.155],
    [-.128,-.107,.146,.182],[.089,-.104,.151,.176],[.218,-.087,.137,.148],
    [.382,-.073,.093,.113],[.507,-.022,.066,.053]],1,.31)
  loft('armor',[[-.474,.029,.092,.071],[-.314,.032,.127,.114],[-.169,.047,.163,.171],
    [.081,.056,.165,.179],[.229,.045,.144,.13],[.487,.027,.096,.064],[.522,.018,.066,.052]])
  loft('recess',[[-.213,.119,.161,.151],[-.155,.111,.205,.152],
    [.084,.123,.204,.149],[.257,.112,.15,.116]])
  // Small swept roof, ending in a visor over the ballistic windscreen.
  loft('armor',[[-.198,.156,.184,.146],[-.157,.186,.209,.152],
    [.072,.194,.212,.141],[.109,.192,.204,.13]],1,.2)
  disc('recess',0,.194,0,.108,.018,n)
  disc('carbide',0,.205,0,.101,.009,n)
  if(!far){
    // Four replaceable clamps around the stationary outer race. Keep
    // their raised lips clear of the .079-radius rotating flange.
    disc('recess',0,.212,0,.088,.003,n)
    for(let i=0;i<4;i++){
      const angle=i*Math.PI/2
      h.shell('blued',Array.from({length:11},(_,j)=>{
        const a=angle+(j-5)*.15, c=Math.cos(a),s=Math.sin(a)
        const p=(r:number,y:number):Point=>[r*s,y,r*c]
        return [p(.085,.211),p(.085,.218),p(.1,.218),p(.106,.214),p(.106,.211)]
      }))
      for(const d of [-.55,.55]){
        const x=.094*Math.sin(angle+d),z=.094*Math.cos(angle+d)
        disc('recess',x,.217,z,.0064,.002,10)
        disc('steel',x,.218,z,.004,.004,6)
      }
    }
    // Ventilated skid plate rises above both axle reduction cases.
    loft('steel',[[-.396,-.08,-.062,.086],[-.25,-.106,-.067,.125],
      [.178,-.12,-.077,.142],[.457,-.065,-.03,.084],[.524,-.019,.026,.049]])
    for(let i=0;i<5;i++)block('recess',-.12+i*.04,-.117-i*.001,0,.018,.008,.134)
  }

  // Longitudinal battery cooling and a replaceable exhaust cassette.
  loft('steel',[[-.486,.079,.11,.083],[-.413,.086,.13,.115],
    [-.253,.106,.133,.13],[-.17,.117,.181,.123]])
  grille(-.337,.133,0,.153,.176,1)
  block('recess',-.471,.048,0,.024,.076,.164)
  if(!far)for(let i=0;i<5;i++)block('steel',-.485,.051+i*.014,0,.011,.005,.15)
  for(const s of [-1,1]){
    // A continuous shoulder carries the front and rear spring towers.
    // A low diagonal box section below each door is the side intrusion beam.
    if(!far)loft('steel',[[-.366,.058,.12,.024,.109],[-.234,.05,.171,.044,.151],
      [-.138,.031,.172,.063,.168],[.069,.038,.148,.052,.154],
      [.242,.021,.162,.038,.148],[.399,.008,.103,.015,.102]],s,.21)
    if(!far)loft('armor',[[-.296,.077,.126,.017,.151],[-.213,.041,.168,.043,.172],
      [-.141,.021,.181,.048,.189],[.048,.027,.146,.046,.17],
      [.216,.04,.128,.021,.151],[.291,.077,.121,.012,.139]],s,.22)
    if(!far)loft('recess',[[-.201,-.023,.076,.014,.16],[-.137,-.065,.066,.024,.191],
      [.079,-.055,.067,.027,.178],[.225,-.017,.074,.007,.134]],s)
    if(!far)loft('armor',[[-.165,-.026,.041,.016,.189],[-.132,-.041,.051,.022,.203],
      [.087,-.034,.051,.018,.19],[.178,-.01,.045,.013,.158]],s,.23)
    loft('team',[[-.181,.178,.183,.012,.187],[-.141,.178,.185,.018,.202],
      [.064,.14,.147,.011,.185],[.172,.128,.135,.007,.167]],s,0)
    // Folded hem under the roof stripe. A single narrow return keeps
    // the belt line legible all the way around the front quarter.
    if(!far)loft('steel',[[-.151,.124,.139,.006,.235],[-.14,.123,.138,.007,.236],
      [.049,.09,.107,.006,.215],[.157,.074,.092,.005,.186]],s,.1)
    const bar:Point[]=[[.093,.201,.119],[.095,.203,.006],[.254,.145,.006],[.242,.149,.104]]
    plate('glass',bar,up,.008,s)
    rod('armor',[.086,.202,.129],[.257,.145,.115],.011,s,7,.009)
    rod('steel',[.083,.202,.004],[.254,.147,.004],.0056,s,6)
    // Waisted side glazing is canted in two facets around an armour pillar.
    plate('glass',[[-.151,.193,.148],[-.136,.18,.174],[-.024,.166,.173],[-.03,.199,.15]],out,.006,s)
    plate('glass',[[-.016,.198,.151],[-.011,.158,.176],[.096,.145,.159],
      [.19,.158,.13],[.073,.198,.137]],out,.007,s)
    rod('armor',[-.027,.2,.154],[-.02,.154,.181],.008,s,6)
    rod('armor',[-.154,.197,.152],[-.132,.148,.191],.012,s,7)
    loft('armor',[[.086,.134,.199,.009,.137],[.107,.148,.197,.013,.128],
      [.26,.133,.151,.012,.108]],s)
    // The diagonal box sections pick up the shock towers. Their outboard
    // ends support short mudguards over the tire crowns. Leave the lower
    // half of each arch open for steering and the long-travel links.
    if(!far)loft('steel',[[.085,.034,.15,.031,.191],[.152,.05,.173,.057,.216],
      [.22,.102,.166,.063,.244],[.293,.113,.144,.067,.27],
      [.364,.097,.132,.044,.256],[.434,.064,.098,.017,.193]],s,.22)
    if(!far)loft('recess',[[.12,.056,.114,.021,.227],[.196,.078,.136,.037,.28],
      [.258,.118,.145,.056,.334],[.317,.121,.141,.07,.361],
      [.384,.101,.116,.043,.36],[.422,.083,.097,.018,.336]],s,.18)
    loft('armor',[[.148,.118,.154,.026,.225],[.202,.122,.159,.046,.262],
      [.264,.134,.158,.067,.325],[.312,.134,.147,.077,.353],
      [.381,.110,.119,.064,.351],[.425,.09,.106,.037,.317]],s,.15)
    if(!far){
      loft('steel',[[.057,.038,.107,.012,.24],[.126,.014,.109,.034,.252],
        [.171,.04,.121,.033,.268],[.192,.086,.106,.017,.275]],s,.24)
      rod('steel',[.137,.044,.268],[.211,.116,.308],.013,s,10,.008)
      rod('steel',[.139,-.014,.253],[.159,.068,.286],.011,s,10,.009)
      rod('steel',[.148,.064,.271],[.112,.043,.276],.009,s,9)
    }
    // Forward optical boxes are carried inboard of the steering arc.
    // They follow the rising cut of the glacis and screen the CV pots.
    if(!far)loft('steel',[[.213,.04,.156,.04,.19],[.317,.006,.145,.063,.192],
      [.412,.008,.111,.06,.171],[.482,.025,.075,.029,.138]],s,.27)
    loft('armor',[[.218,.103,.176,.032,.172],[.29,.087,.164,.06,.174],
      [.35,.074,.147,.059,.175],[.46,.061,.101,.045,.137],
      [.486,.059,.081,.02,.12]],s,.19)
    if(!far)loft('recess',[[.35,.051,.105,.019,.216],[.412,.045,.098,.019,.193],
      [.445,.048,.083,.017,.166]],s,.18)
    rod('steel',[.388,.072,.188],[.481,.072,.172],.029,s,far?7:16,.023)
    if(!far)rod('glass',[.479,.072,.173],[.485,.072,.172],.02,s,far?7:14,.016)
    rod('light',[.484,.072,.172],[.487,.072,.171],.011,s,8,.009)
    if(!far){
      loft('steel',[[.372,.097,.118,.018,.201],[.448,.084,.105,.026,.18],
        [.493,.088,.093,.018,.169]],s,.15)
      rod('steel',[.444,.049,.177],[.473,.031,.161],.009,s,8)
      rod('steel',[.469,.031,.161],[.479,.031,.085],.009,s,8)
    }
    loft('team',[[.23,.144,.159,.016,.295],[.266,.142,.161,.032,.33],
      [.283,.142,.157,.033,.342]],s,.07)

    // A pair of heat exchangers flank the aft battery door. The duct
    // at each shoulder turns into a swept wheel arch, pinched at the
    // rear to expose the tire and the lower suspension pickup.
    loft('steel',[[-.483,.057,.09,.043,.152],[-.416,.022,.115,.081,.193],
      [-.318,.006,.137,.083,.204],[-.216,.018,.168,.074,.207],
      [-.118,.056,.16,.028,.193]],s,.29)
    if(!far)loft('recess',[[-.433,.075,.096,.024,.318],[-.379,.104,.121,.065,.344],
      [-.316,.120,.137,.084,.358],[-.235,.110,.142,.079,.326],
      [-.18,.078,.144,.053,.273],[-.135,.038,.108,.035,.231]],s,.16)
    loft('armor',[[-.436,.079,.100,.029,.323],[-.384,.110,.125,.055,.349],
      [-.316,.132,.142,.078,.363],[-.259,.130,.152,.085,.345],
      [-.201,.115,.172,.081,.291],[-.12,.088,.151,.051,.219]],s,.16)
    loft('armor',[[-.487,.066,.094,.026,.123],[-.425,.065,.121,.056,.184],
      [-.303,.066,.147,.082,.205],[-.223,.099,.157,.077,.214],
      [-.136,.143,.189,.048,.186]],s,.19)
    if(!far)loft('steel',[[-.429,.09,.127,.013,.205],[-.325,.107,.145,.046,.207],
      [-.23,.123,.166,.05,.213],[-.202,.135,.169,.034,.21]],s,.12)
    loft('team',[[-.307,.130,.145,.021,.388],[-.27,.136,.152,.034,.363],
      [-.255,.135,.154,.032,.355]],s,.14)

    // Shoulder armor folds down into the door sills at the waist.
    // Underneath, the two narrow return lips protect the service joint.
    loft('steel',[[-.163,-.022,.148,.038,.205],[-.11,-.048,.177,.052,.221],
      [.066,-.049,.16,.054,.222],[.137,-.018,.14,.042,.208],
      [.171,.049,.115,.02,.194]],s,.24)
    loft('armor',[[-.138,.037,.161,.03,.227],[-.086,.007,.174,.046,.234],
      [.065,.014,.154,.041,.232],[.136,.058,.134,.018,.22]],s,.22)
    loft('armor',[[-.131,-.037,.018,.016,.239],[-.091,-.054,.021,.02,.261],
      [.063,-.052,.018,.019,.259],[.132,-.022,.024,.013,.225]],s,.23)
    if(!far){
      // A flush louver bank follows the canted cooling deck. The
      // opposite side carries a horizontally parked sensor canister.
      if(s>0){
        loft('recess',[[-.365,.124,.139,.028,.209],[-.264,.138,.156,.04,.211],
          [-.234,.143,.159,.031,.212]],s,.12)
        for(let j=0;j<6;j++){
          const x=-.353+.019*j,y=.139+.0033*j
          loft('steel',[[x,y-.009,y+.002,.027+.001*j,.21],
            [x+.008,y-.003,y+.007,.029+.001*j,.21]],s,.11)
        }
      }else{
        rod('recess',[-.416,.113,.18],[-.249,.135,.195],.026,s,14,.024)
        for(const x of [-.376,-.29]){
          const y=.113+(x+.416)*.132,z=.18+(x+.416)*.09
          rod('armor',[x,y,z],[x+.02,y+.003,z+.002],.028,s,14)
        }
        rod('steel',[-.432,.109,.18],[-.41,.113,.18],.02,s,12,.024)
        rod('trim',[-.436,.108,.18],[-.43,.109,.18],.015,s,12)
      }
      // Outer fender hems and a tapered pressed stiffener disappear
      // inside each bracket. There are no exposed blade ends at the hub.
      loft('steel',[[.193,.111,.136,.009,.296],[.265,.121,.148,.011,.389],
        [.313,.122,.140,.009,.425],[.383,.103,.116,.009,.409],
        [.427,.083,.103,.007,.352]],s,.15)
      loft('steel',[[-.436,.072,.095,.008,.345],[-.383,.100,.120,.009,.399],
        [-.313,.119,.134,.009,.435],[-.256,.121,.145,.009,.425],
        [-.192,.087,.161,.014,.369],[-.114,.061,.145,.006,.267]],s,.14)
      rod('steel',[.224,.123,.236],[.346,.105,.292],.014,s,8,.01)
      rod('steel',[.344,.106,.291],[.418,.086,.322],.01,s,8,.009)
      rod('steel',[-.436,.09,.218],[-.401,.095,.325],.013,s,8,.01)
      for(const side of [-1,1]){
        const z=.378+side*.016
        rod('steel',[.303,.145,z],[.374,.122,z-.021],.004,s,7,.003)
        rod('steel',[-.365,.126,z-.012],[-.307,.143,z],.004,s,7,.003)
      }
      for(const x of [-.081,.046])fixing([x,.035,.274],out,.006,s)
      plate('steel',[[-.099,.055,.279],[-.051,.039,.281],[.046,.056,.274],
        [.093,.108,.266],[.044,.141,.27],[-.096,.146,.277]],out,.006,s,.002)
      plate('recess',[[-.079,.075,.286],[.001,.077,.283],[.051,.123,.277],
        [-.075,.123,.285]],out,.004,s)
      for(let j=0;j<4;j++)rod('steel',[-.069+j*.021,.076,.288-j*.001],
        [-.056+j*.022,.123,.288-j*.001],.005,s,6)
      rod('steel',[-.122,-.045,.238],[-.091,-.052,.274],.008,s,8)
      rod('steel',[-.092,-.052,.274],[.063,-.053,.269],.008,s,8)
      rod('steel',[.062,-.053,.269],[.141,-.023,.214],.008,s,8)
    }
    // Raised spine over the steering service hatch, flush Dzus screws
    // and two recessed scoops at the base of the armoured windscreen.
    if(!far)loft('steel',[[.249,.143,.154,.043,.053],[.324,.126,.147,.042,.05],
      [.44,.108,.124,.031,.04],[.508,.079,.099,.015,.031]],s,.1)
    loft('armor',[[.248,.15,.161,.032,.053],[.319,.134,.151,.037,.049],
      [.434,.109,.128,.029,.041],[.5,.08,.101,.012,.032]],s,.16)
    if(far)continue

    // Tied-down rear deck and high mounting eyes for the shock clevises.
    loft('armor',[[-.45,.078,.117,.017,.092],[-.402,.089,.126,.022,.118],
      [-.259,.094,.153,.034,.144],[-.166,.104,.181,.025,.157]],s)
    for(const x of [-.237,.23]){
      disc('steel',x,.096,.154,.029,.08,16,s)
      disc('armor',x,.167,.154,.026,.016,16,s)
      disc('recess',x,.183,.154,.018,.004,14,s)
      disc('trim',x,.186,.154,.011,.008,6,s)
      for(const j of [-1,1])rod('steel',[x,.123,.168],[x+j*.079,.015,.141],.009,s,8)
    }
    for(const d of [-1,1]){
      const z=.092+d*.009
      rod('steel',[.238,.151,z],[.426,.116,z*.68],.004,s,6)
    }
    // Tie-downs below the skid, tucked inside the steering envelope.
    rod('steel',[.462,-.041,.064],[.514,-.035,.059],.01,s)
    rod('steel',[.514,-.035,.059],[.508,.036,.061],.01,s)
    rod('steel',[.508,.036,.061],[.486,.065,.072],.01,s)
    loft('recess',[[.255,.153,.165,.027,.052],[.288,.152,.16,.025,.053],
      [.324,.145,.152,.016,.054]],s,.08)
    for(const p of [[.316,.15,.074],[.409,.132,.057],[.467,.115,.034]] as Point[])
      fixing(p,[.24,1,0],.0048,s)
    rod('steel',[.252,.16,.117],[.275,.132,.132],.006,s)
    rod('steel',[.273,.134,.13],[.439,.091,.084],.005,s)
    // Lifting eyes and insulated antenna foot on a ceramic spacer. The two
    // aerials run aft, beneath the depressed tube at full traverse.
    rod('steel',[-.443,.089,.096],[-.458,.128,.103],.006,s)
    rod('steel',[-.458,.128,.103],[-.405,.131,.112],.006,s)
    disc('steel',-.264,.137,.137,.019,.016,12,s)
    disc('trim',-.264,.151,.137,.011,.009,12,s)
    rod('rubber',[-.264,.156,.137],[-.283,.166,.135],.008,s,10,.005)
    rod('steel',[-.283,.165,.135],[s>0?-.428:-.393,.131,.119],.0028,s,7,.0015)
    disc('recess',-.477,.087,.088,.028,.05,16,s,true)
    disc('steel',-.486,.087,.088,.023,.014,16,s,true)
    disc('heat',-.488,.087,.088,.014,.003,12,s,true)
    rod('steel',[-.453,.037,.089],[-.373,-.047,.107],.008,s)
    for(const x of [-.329,-.067,.124,.375])fixing([x,x<-.22?-.089:x<.2?-.115:-.084,.073],[0,-1,0],.008,s)
  }
}
