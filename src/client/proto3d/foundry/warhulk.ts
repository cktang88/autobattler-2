import { hatch, transom } from './deckworks.ts'
import type {Tooling} from './platforms.ts'
import type {Point,Surface} from './hulls.ts'
import {trucks} from './chassis.ts'

// Warhulk. An open trough under the gun separates the two windbreaks on
// the prow. Each cheek folds over one of the forward track assemblies.
export function warhulk(hull:Tooling,far:boolean){
  const {loft,shell,disc,block,grille}=hull
  loft('steel',[[-.514,.034,.141,.193],[-.402,-.034,.171,.374],[.153,-.044,.165,.431],[.33,-.068,.071,.278],[.422,-.083,.013,.216]])
  loft('armor',[[-.501,.097,.188,.175],[-.346,.114,.214,.323],[.114,.105,.216,.392],[.266,.023,.125,.291]])
  // Recessed recoil channel and blast louvers. The sloping floor terminates
  // well before the tips of the blades, leaving a V cutout in plan.
  loft('recess',[[.119,.159,.222,.086],[.184,.107,.191,.093],[.342,.029,.097,.124],[.429,-.061,.024,.137]])
  grille(-.402,.209,0,.137,.202,1)
  if(!far){
    for(let i=0;i<11;i++){
      const x=.188+i*.014,y=.195-.0084*i
      loft('steel',[[x,y-.014,y+.007,.078],[x+.008,y-.012,y,.078]],1,0)
    }
    block('steel',-.455,.172,0,.089,.05,.149,1,.23)
    hatch(hull,-.459,.222,0)
    transom(hull,-.511,.099)
    // Rear recovery winch below a pair of raised cable guides.
    block('steel',-.537,.149,0,.071,.023,.23,1,.16)
  }
  for(const s of [-1,1]){
    // Rolling shoulder plates descend in two tiers. The track packs each
    // have their own forward kick and trailing lip, exposing the pivots.
    for(const [a,b,span,,h] of trucks.goliath){
      const z=span+.128
      const nose=a>0
      const fall=(x:number)=>nose?Math.max(0,x-.253)*.436:0
      loft('steel',[[a-.005,.026,h-.073,.107,span],[a+.039,.003,h-.027,.118,span],[b-.064,.008,h-.037-fall(b-.064),.096,span],[b,.012,h-.029-fall(b),.072,span]],s)
      // Each skirt is wider across the bottom. A second shorter overlay
      // covers the mounting bolts and casts a shadow over the lower leaf.
      const lower=(x:number,inset:number):Point[]=>{
        const top=h-.054-fall(x)*.45
        const bottom=-.064+inset*.68
        const outside=z-.011-inset
        return [[x,bottom,outside-.026],[x,top-.018,outside-.081],
          [x,top,outside-.065],[x,top-.011,outside-.047],
          [x,bottom+.018,outside],[x,bottom,outside-.009]]
      }
      const upper=(x:number,inset:number):Point[]=>{
        const top=h-fall(x), edge=z-inset
        return [[x,top-.059,span-.148],[x,top-.014,span-.13],[x,top,span-.081],
          [x,top-.019,edge-.076],[x,top-.046,edge-.037],
          [x,top-.111,edge],[x,top-.121,edge-.007],[x,top-.117,edge-.033]]
      }
      shell('armor',[lower(a+.016,.039),lower(a+.051,0),lower(b-.05,0),lower(b-.012,.042)],s)
      const joint=a+(b-a)*.55
      for(const [u,v] of [[a-.018,joint-.003],[joint+.003,b+.004]]){
        const edge=u<a?.028:.004,tip=v>b?.034:.004
        shell('armor',[upper(u,edge),upper(u+.022,.001),upper(v-.023,0),upper(v,tip)],s)
        if(far)continue
        for(const x of [u+.03,v-.035]){
          const y=h-fall(x)
          disc('steel',x-.013,y-.012,z-.12,.009,.027,10,s,true)
          block('steel',x,y-.103,z-.009,.013,.018,.008,s,.18)
        }
        // The top seam follows the drop toward the bow, not world Y.
        loft('steel',[[u+.019,h-fall(u+.019)-.016,h-fall(u+.019)-.008,.009,span+.006],
          [v-.02,h-fall(v-.02)-.016,h-fall(v-.02)-.008,.009,span+.006]],s,0)
      }
      if(!far){
        for(const x of [a+.065,b-.068]){
          block('steel',x,-.059,z-.018,.022,.024,.008,s,.16)
          block('trim',x,-.055,z-.011,.009,.008,.003,s)
        }
        disc('steel',a-.027,.081,span-.049,.031,.101,12,s,true)
        disc('trim',a-.029,.081,span-.049,.014,.011,10,s,true)
      }
    }
    // Forward tine. Each station describes the upper crease and its inboard
    // and outboard margins. A thin hardened nose cap extends beyond the keel.
    const wedge=(x:number,bottom:number,y:number,l:number,c:number,r:number):Point[]=>{
      const t=y-bottom
      return [[x,bottom,l+.006],[x,bottom+.016,l],[x,y-t*.36,l],[x,y-.004,c-.014],
        [x,y,c],[x,y-t*.21,r-.021],[x,y-t*.43,r],[x,bottom+.014,r],[x,bottom,r-.017]]
    }
    shell('steel',[wedge(.091,.021,.216,.072,.222,.431),wedge(.283,-.014,.189,.075,.211,.43),
      wedge(.462,-.069,.109,.111,.222,.383),wedge(.569,-.083,.031,.154,.224,.304),wedge(.64,-.086,-.042,.205,.224,.245)],s)
    shell('armor',[wedge(.046,.152,.229,.094,.217,.343),wedge(.209,.138,.232,.068,.192,.408),
      wedge(.311,.105,.202,.069,.199,.421),wedge(.425,.059,.149,.078,.208,.368)],s)
    shell('armor',[wedge(.429,.055,.147,.079,.208,.366),wedge(.536,-.023,.077,.132,.223,.318),
      wedge(.616,-.059,-.004,.171,.22,.266),wedge(.657,-.072,-.032,.208,.224,.239)],s)
    loft('steel',[[.576,-.081,-.04,.083,.224],[.651,-.083,-.05,.024,.223],[.666,-.074,-.064,.011,.225]],s)
    // Back-swept shoulder and inlaid team band flank the prow's raised ridge.
    loft('armor',[[.042,.149,.208,.059,.398],[.152,.163,.225,.083,.394],
      [.211,.146,.222,.076,.39],[.327,.102,.177,.043,.397],[.389,.092,.137,.012,.368]],s)
    // A narrow recognition stripe folds over the crease of the nose plate.
    const stripe=(x:number):Point[]=>[
      [x,.21,.159],[x,.22,.159],[x+.016,.227,.198],[x+.074,.182,.38],
      [x+.073,.169,.38],[x+.016,.217,.198]]
    shell('team',[stripe(.255),stripe(.274)],s)
    loft('armor',[[-.23,.131,.219,.053,.395],[-.179,.136,.231,.111,.372],[.043,.143,.226,.106,.368],[.14,.159,.202,.061,.347]],s)
    loft('steel',[[.152,.13,.206,.014,.083],[.285,.116,.187,.018,.081],[.459,.037,.097,.009,.109],[.613,-.039,-.017,.004,.176]],s)
    if(!far){
      // Split optical heads are set into the armoured return of each tine.
      // Their lips follow the rake, with the aperture below the overhang.
      loft('steel',[[.366,.106,.163,.044,.152],[.408,.111,.173,.049,.16],
        [.468,.088,.117,.038,.177]],s)
      loft('armor',[[.384,.141,.169,.042,.157],[.419,.145,.175,.051,.161],
        [.476,.111,.127,.037,.177]],s)
      block('recess',.467,.094,.177,.014,.019,.069,s)
      block('glass',.475,.098,.177,.006,.013,.061,s)
      for(const z of [.162,.19])block('light',.479,.102,z,.004,.005,.021,s)
      // A two-part serrated sacrificial blade follows the lower return.
      loft('steel',[[.469,-.071,-.038,.033,.312],[.554,-.086,-.041,.033,.296],
        [.632,-.087,-.063,.019,.25]],s)
      for(let j=0;j<3;j++){
        const x=.51+j*.035,z=.334-j*.014
        loft('armor',[[x-.014,-.075,-.046,.013,z],[x,-.08,-.021-j*.013,.019,z],
          [x+.015,-.079,-.033-j*.013,.012,z-.007]],s,0)
      }
      // Ports, inspection panels, tie-down eyes and recessed optical slit.
      loft('steel',[[.166,.21,.239,.061,.278],[.227,.21,.244,.059,.282],[.265,.184,.217,.043,.291]],s)
      block('glass',.255,.202,.289,.012,.017,.058,s)
      disc('steel',.495,.088,.227,.021,.015,20,s)
      disc('recess',.495,.101,.227,.015,.005,16,s)
      disc('armor',.495,.106,.227,.01,.004,12,s)
      for(const x of [-.126,.012]){
        block('steel',x,.217,.401,.122,.015,.082,s,.24)
        block('armor',x,.231,.401,.113,.007,.073,s,.24)
        for(const d of [-1,1])block('steel',x+.044*d,.229,.419,.013,.014,.033,s)
      }
    }
    // The swept tail deck runs under the cooler and folds up against
    // the outside edge of the core. The narrow upper lip faces astern.
    loft('armor',[[-.548,.089,.166,.077,.347],[-.509,.076,.211,.126,.349],
      [-.32,.092,.215,.164,.335],[-.227,.087,.229,.158,.313],[-.12,.142,.223,.079,.317]],s)
    loft('steel',[[-.519,.146,.312,.052,.284],[-.433,.178,.334,.116,.325],
      [-.356,.173,.261,.135,.324],[-.211,.193,.207,.109,.359]],s)
    // Rear-facing radiator returns sit below the sloping inlets.
    // A raised shroud and a split grille keep the tail readable in chase view.
    loft('steel',[[-.551,.127,.28,.068,.314],[-.504,.119,.327,.094,.312],
      [-.448,.144,.331,.113,.326]],s,.13)
    block('recess',-.552,.164,.312,.011,.094,.123,s,.13)
    for(const y of [.173,.205,.237])
      block('steel',-.559,y,.312,.018,.012,.12,s,.18)
    if(!far){
      // Tail cheeks carry vertical recovery shackles and guarded stop lamps.
      block('steel',-.533,.112,.157,.059,.074,.045,s,.24)
      block('recess',-.563,.124,.157,.009,.049,.029,s)
      block('heat',-.568,.145,.157,.004,.018,.018,s)
      for(const d of [-1,1])block('steel',-.562,.075,.157+d*.018,.047,.058,.009,s)
      block('trim',-.578,.083,.157,.013,.013,.052,s)
      for(const z of [.061,.092]){
        disc('steel',-.566,.17,z,.012,.084,10,s,true)
        disc('trim',-.569,.17,z,.009,.006,8,s,true)
      }
      block('steel',-.563,.156,.312,.011,.11,.009,s)
      for(const z of [.251,.373]){
        block('armor',-.555,.145,z,.024,.126,.015,s,.23)
        for(const y of [.16,.255])disc('trim',-.57,y,z,.005,.006,6,s,true)
      }
    }
    // All the louvers follow the same double cant. Coordinates along the
    // face run from the tall inboard corner to the low outboard corner.
    function cassette(tag:Surface,u:number,v:number,left:number,right:number,base:number,lip:number){
      const row=(t:number):Point[]=>{
        const point=(z:number,d:number):Point=>[
          -.531+.224*t+.078*z+d*.55,.362-.152*t-.012*z+d,.224+.243*z+.017*t]
        return [point(left,base),point(left,lip),point(right,lip),point(right,base)]
      }
      shell(tag,[row(u),row(v)],s)
    }
    cassette('steel',0,1,0,1,-.056,.003)
    cassette('recess',.035,.965,.041,.959,.002,.008)
    cassette('armor',-.009,.054,-.018,1.014,-.046,.026)
    cassette('armor',.94,1.01,-.015,1.022,-.036,.028)
    for(const edge of [0,.945]){
      cassette('armor',.04,.95,edge-.019,edge+.073,-.028,.027)
      cassette('trim',.064,.938,edge+.019,edge+.032,.026,.03)
    }
    // Wrap the mounting arms into the bustle. A cutaway between the two
    // side ribs exposes the high-pressure return line at deck level.
    loft('armor',[[-.553,.155,.315,.018,.208],[-.491,.191,.331,.031,.192],
      [-.296,.181,.244,.038,.216],[-.168,.19,.223,.019,.313]],s)
    loft('armor',[[-.505,.153,.233,.027,.467],[-.456,.153,.344,.018,.472],
      [-.36,.143,.282,.031,.476],[-.224,.169,.208,.018,.462]],s)
    if(!far){
      // Keep the intake in tension between two cross-members and
      // service the fan motor through a triangular cheek inspection bay.
      for(const t of [.29,.71])cassette('steel',t,t+.022,.044,.955,.016,.026)
      loft('steel',[[-.491,.218,.267,.016,.48],[-.439,.213,.321,.016,.484],
        [-.352,.205,.255,.015,.48],[-.302,.2,.214,.013,.477]],s,0)
      loft('armor',[[-.477,.226,.253,.008,.494],[-.439,.225,.313,.009,.499],
        [-.369,.219,.254,.008,.494],[-.331,.215,.226,.006,.49]],s,0)
      for(let j=0;j<4;j++){
        const x=-.446+j*.015
        block('steel',x,.239,.505,.008,.055-j*.01,.009,s)
      }
      // A retained cap covers the back of the bell-mouth over the
      // exhaust. Lift ears project from its rolled edge.
      block('steel',-.526,.298,.311,.024,.024,.155,s)
      for(const z of [.252,.37]){
        block('steel',-.526,.277,z,.023,.046,.012,s)
        disc('trim',-.54,.298,z,.004,.009,6,s,true)
      }
      for(let j=0;j<19;j++){
        const z=.088+j*.045
        cassette('steel',.067,.935,z,z+.012,.006,.02)
      }
      for(const t of [.114,.469,.839])for(const z of [.016,.969])
        cassette('steel',t,t+.04,z-.013,z+.013,.023,.039)
      grille(-.394,.208,.134,.125,.064,s)
      disc('steel',-.514,.23,.167,.014,.154,12,s,true)
      for(const x of [-.497,-.389])disc('trim',x,.23,.167,.018,.011,10,s,true)
      block('steel',-.478,.266,.482,.037,.028,.044,s,.19)
      disc('steel',-.478,.291,.48,.013,.038,12,s)
      disc('steel',-.478,.329,.48,.002,.093,6,s)
    }
  }
}

// Both guns can sit below the bow instead of on a central turntable. Fill
// the protected volume with an accumulator pack and its heat exchangers.
// The supply tubes split around the central duct and follow the two tines.
export function warhulkFeed({loft,disc,grille,block}:Tooling,far:boolean){
  loft('steel',[[-.37,.142,.207,.094],[-.274,.163,.284,.192],
    [.093,.157,.266,.198],[.276,.102,.188,.105]])
  loft('armor',[[-.326,.186,.25,.078],[-.235,.194,.331,.097],
    [.066,.21,.317,.072],[.247,.137,.223,.045]])
  for(const s of [-1,1]){
    disc('recess',-.28,.282,.142,.074,.382,far?10:24,s,true)
    disc('steel',-.293,.282,.142,.063,.429,far?10:24,s,true)
    for(const x of [-.241,-.094,.044]){
      disc('armor',x,.282,.142,.073,.04,far?10:20,s,true)
      if(!far)disc('trim',x+.012,.282,.142,.075,.007,16,s,true)
    }
    disc('recess',-.299,.282,.142,.046,.013,far?10:20,s,true)
    disc('trim',-.305,.282,.142,.027,.009,12,s,true)
    loft('armor',[[-.275,.202,.274,.025,.213],[-.163,.187,.32,.057,.239],
      [.09,.19,.304,.059,.237],[.179,.15,.282,.037,.197],[.264,.139,.21,.023,.164]],s)
    loft('team',[[.034,.294,.317,.048,.236],[.069,.29,.312,.049,.232]],s)
    for(const z of [.12,.159]){
      disc('recess',.118,.269,z,.021,.045,12,s,true)
      loft('steel',[[.15,.249,.288,.015,z],[.204,.213,.25,.016,z+.022],
        [.298,.168,.197,.015,z+.093],[.345,.116,.151,.015,z+.127]],s)
    }
    if(!far){
      for(const x of [-.252,-.048,.066]){
        block('steel',x,.316,.081,.031,.016,.026,s,.28)
        disc('trim',x,.329,.081,.006,.009,6,s)
      }
    }
  }
  grille(-.153,.33,0,.122,.113,1)
  grille(-.013,.325,0,.099,.106,1)
}
