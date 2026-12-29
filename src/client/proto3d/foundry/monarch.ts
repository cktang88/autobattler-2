import { trackedBeds } from '../../../shared/mountgeo.ts'
import type { Tooling } from './platforms.ts'
import type { Point } from './hulls.ts'

// The single-receiver Monarch is a low rail carrier. A through-beam above
// the fourth road wheels transfers recoil equally into both suspension rails.
// Its twin capacitor trunks straddle a deep, clear channel under the bore.
export const monarchRing = [trackedBeds.colossus.ring,.194] as const

export function monarch({loft,block,shell,grille,disc}:Tooling,far:boolean){
  const [cx,seat]=monarchRing
  const n=far?12:36
  loft('steel',[[-.49,.004,.088,.21],[-.408,-.032,.135,.296],[-.13,-.059,.146,.315],
    [.184,-.04,.078,.284],[.406,-.083,.019,.192],[.48,-.036,.016,.094]])
  loft('recess',[[-.19,.051,.101,.234],[-.127,.014,.119,.419],[-.041,.014,.119,.417],[.025,.049,.101,.208]])
  // Stepped seat with an exposed race at the front. The upper rim nests
  // into the rotary base, clear of the retained fasteners around the race.
  disc('steel',cx,.105,0,.188,.048,n)
  disc('armor',cx,.151,0,.178,.022,n)
  disc('recess',cx,.171,0,.159,.014,n)
  disc('steel',cx,.184,0,.148,seat-.184,n)
  if(!far)for(let k=0;k<26;k++){
    const a=k*Math.PI/13,x=cx+Math.cos(a)*.168,z=Math.sin(a)*.168
    disc('steel',x,.172,z,.007,.004,8)
    disc('trim',x,.176,z,.004,.003,6)
  }
  // Two reverse-raked cheeks surround the armoured driver's slit.
  loft('armor',[[.042,.052,.119,.109],[.157,.042,.124,.14],[.292,.024,.081,.136],
    [.428,-.052,.034,.163],[.507,-.021,.001,.10]])
  loft('steel',[[.096,.099,.143,.067],[.148,.099,.141,.077],[.212,.08,.103,.052]])
  block('glass',.177,.116,0,.039,.015,.129,1,.2)
  block('armor',.158,.131,0,.087,.014,.163,1,.3)
  // Flush powerpack between the exhaust stacks. A low rear edge keeps the
  // aft depression sector open and exposes the two replaceable tail screens.
  loft('armor',[[-.505,.002,.073,.196],[-.462,.052,.121,.213],[-.272,.078,.152,.21],[-.219,.103,.131,.185]])
  for(const s of [-1,1]){
    // Continuous steel stringer, then separate armoured nose and access tail.
    loft('steel',[[-.488,.025,.075,.093,.385],[-.402,.026,.097,.124,.41],
      [.244,.026,.079,.126,.406],[.403,.024,.057,.112,.414],[.45,.023,.034,.071,.42]],s)
    // Sloped armour tiles follow the outer chine. Section coordinates are
    // bottom and top at the two edges, so breaks stay straight over the bend.
    type Rib = [number,number,number,number,number]
    function skin([x,i,o,h,l]:Rib,rise:number,edge:number):Point[]{
      const ridge=i+(o-i)*.47, c=(h+l)*.5+.018
      return [[x,h-.049,i],[x,h+rise-.014,i],[x,h+rise,i+edge],
        [x,c+rise,ridge-.014],[x,c+rise-.001,ridge+.012],
        [x,l+rise,o-edge-.017],[x,l+rise-.022,o],[x,l-.047,o]]
    }
    function shroud(...p:Rib[]){
      shell('recess',p.map(r=>skin(r,-.01,.012).map(([x,y,z],j):Point=>[x,y-(j===0||j===7 ? .01 : 0),z+(j<4 ? .005 : -.005)])),s)
      if(far){shell('armor',p.map(r=>skin(r,.002,.014)),s);return}
      for(let i=1;i<p.length;i++){
        const a=p[i-1],b=p[i]
        const at=(q:number)=>a.map((v,j)=>v+(b[j]-v)*q) as Rib
        const cut=.002/(b[0]-a[0])
        shell('armor',[skin(at(cut),.001,.02),skin(at(cut*2),.006,.012),
          skin(at(1-cut*2),.006,.012),skin(at(1-cut),.001,.02)],s)
        for(const q of [.15,.82]){
          const [x,i,o,h,l]=at(q)
          disc('steel',x,l+(h-l)*.12+.011,o-.032,.006,.004,8,s)
        }
      }
    }
    shroud([-.483,.242,.444,.091,.078],[-.41,.215,.509,.135,.115],[-.273,.204,.516,.157,.114],[-.213,.24,.483,.146,.105])
    shroud([-.189,.289,.506,.137,.107],[.012,.292,.519,.149,.114],[.136,.3,.493,.136,.093])
    shroud([.155,.263,.494,.14,.092],[.278,.223,.514,.13,.092],[.381,.184,.504,.094,.079],[.46,.163,.417,.051,.051])
    // Bank of long pulse-forming modules, jacket coolant return exposed along
    // the inner edge. The dark axial break reads at tactical zoom.
    loft('recess',[[-.228,.059,.125,.049,.251],[-.166,.074,.141,.071,.242],
      [.106,.048,.124,.093,.23],[.318,.016,.079,.072,.186],[.434,-.012,.029,.024,.178]],s)
    loft('armor',[[-.234,.111,.137,.031,.243],[-.164,.096,.174,.065,.25],[.039,.114,.178,.071,.247],
      [.103,.094,.164,.036,.263]],s)
    loft('team',[[.05,.129,.163,.019,.204],[.121,.111,.156,.03,.21],[.279,.056,.119,.026,.165],[.376,.03,.073,.009,.166]],s)
    loft('armor',[[.12,.091,.157,.026,.262],[.225,.078,.144,.046,.225],[.373,.044,.088,.046,.21],
      [.497,-.03,.019,.031,.223],[.53,-.045,-.017,.016,.236]],s)
    // An inset sight protected by a brow on the inside of the prow.
    loft('steel',[[.257,.043,.089,.054,.083],[.317,.054,.101,.045,.078],[.351,.042,.081,.043,.069]],s)
    block('glass',.347,.061,.07,.033,.022,.069,s,.23)
    loft('armor',[[.253,.078,.096,.032,.078],[.291,.088,.11,.048,.081],[.372,.079,.093,.041,.064]],s)
    // Rear deck warm-air bypass with hinged vanes and separate armoured lip.
    loft('steel',[[-.449,.096,.126,.051,.364],[-.394,.101,.158,.074,.378],[-.271,.126,.165,.064,.363]],s)
    grille(-.345,.164,.372,.102,.102,s)
    // Deck grilles and running lights sit below the turret's swept volume.
    grille(-.359,.14,.096,.125,.125,s)
    grille(-.08,.178,.244,.113,.072,s)
    block('recess',.442,.043,.386,.047,.041,.107,s,.23)
    block('glass',.463,.048,.385,.019,.024,.093,s,.23)
    block('light',.472,.056,.38,.006,.009,.058,s)
    block('armor',.435,.078,.386,.083,.01,.12,s,.28)
    // The skirt follows the road wheels and leaves both sprockets serviceable.
    for(const [aft,bow,z] of [[-.399,-.208,.524],[-.192,-.037,.531],[-.025,.138,.531],[.154,.344,.523]]){
      loft('steel',[[aft,.019,.058,.016,z-.014],[aft+.027,-.018,.087,.024,z],[bow-.021,-.03,.077,.024,z],[bow,.018,.068,.016,z]],s)
      loft('armor',[[aft+.007,.031,.077,.014,z],[aft+.036,-.011,.098,.019,z+.011],
        [bow-.041,-.021,.087,.019,z+.011],[bow,.022,.064,.011,z]],s)
      if(!far) {
        const x=(aft+bow)*.5, w=(bow-aft)*.29
        loft('steel',[[x-w,.03,.048,.004,z+.03],[x-w+.014,.009,.065,.005,z+.031],
          [x+w-.009,.002,.056,.005,z+.031],[x+w,.017,.045,.004,z+.03]],s)
        loft('armor',[[x-w+.008,.029,.041,.003,z+.035],[x-w+.016,.014,.061,.005,z+.036],
          [x+w-.014,.006,.051,.005,z+.036],[x+w-.005,.022,.04,.003,z+.035]],s)
      }
      if(!far)for(const x of [aft+.048,bow-.051]){
        block('steel',x,.069,z+.031,.031,.015,.012,s,.25)
        block('trim',x,.071,z+.038,.014,.007,.006,s)
      }
    }
    if(far)continue
    // Paired hydraulic runs pass through clamped unions at the recoil beam.
    for(const z of [.31,.332]){
      disc('steel',-.227,.158,z,.009,.356,12,s,true)
      for(const x of [-.211,.031,.115])disc('trim',x,.158,z,.011,.015,10,s,true)
    }
    // Raised hold-downs follow the angle of the forward plates.
    for(const x of [.202,.337]){
      loft('steel',[[x-.031,.092,.116,.018,.389],[x,.096,.137,.026,.389],
        [x+.026,.086,.112,.017,.389]],s)
      disc('trim',x,.121,.389,.007,.009,8,s)
    }
    for(const z of [.111,.167]){
      disc('steel',-.517,.044,z,.029,.041,20,s,true)
      disc('recess',-.523,.044,z,.021,.012,16,s,true)
      for(const y of [.039,.048])block('steel',-.524,y,z,.009,.003,.034,s)
    }
    // Retained access latches and lifting lugs.
    for(const x of [-.147,.002]){
      block('steel',x,.173,.244,.024,.014,.062,s,.22)
      block('trim',x,.185,.244,.011,.004,.034,s)
    }
    block('steel',-.335,.142,.188,.102,.011,.015,s,.25)
    for(const x of [-.38,-.29])block('steel',x,.124,.188,.011,.023,.019,s,.13)
    for(const x of [.256,.281,.306])block('steel',x,.086-(x-.256)*.32,.12,.012,.013,.018,s,.25)
    for(const z of [.038,.055])block('steel',.197,.114,z,.006,.017,.005,s)
  }
}
