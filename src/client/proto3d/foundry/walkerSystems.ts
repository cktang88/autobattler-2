import type {Tooling} from './platforms.ts'
import type {Point, Surface} from './hulls.ts'

// Each row is a station along a pressed cowling, in thousandths of the
// torso envelope. A shallow rolled roof meets straight return flanges.
type Station=[x:number,y:number,z:number,width:number,rise:number]
export function shoulderSystems(h:Tooling,id:string,far:boolean){
  const {loft,disc,block}=h
  const n=far?8:20
  function cover(s:number,tag:Surface,...stations:Station[]){
    h.shell(tag,stations.map(([x,y,z,w,r])=>{
      const arc:Point[]=[[x,y-11,z-w]]
      const m=far?4:12
      for(let i=0;i<=m;i++){
        const a=Math.PI*i/m
        arc.push([x,y+r*Math.sin(a),z-w*Math.cos(a)])
      }
      arc.push([x,y-11,z+w])
      return arc.map(([x,y,z]):Point=>[x*.001,y*.001,z*.001])
    }),s)
  }
  if(id==='hunter'){
    // Full-length port optic above a short, right-handed magazine.
    // A massive fluted objective shades the glass from the adjacent gun.
    disc('steel',-.232,.39,.293,.096,.422,n,-1,true)
    disc('recess',-.179,.39,.293,.119,.225,n,-1,true)
    disc('armor',-.156,.39,.293,.124,.134,n,-1,true)
    cover(-1,'armor',[-237,417,295,72,35],[-156,456,304,107,78],[13,449,299,111,91],[122,438,292,98,59])
    cover(-1,'steel',[-27,455,301,111,92],[0,455,301,111,92])
    cover(-1,'armor',[136,425,298,89,63],[194,426,298,93,61],[273,451,298,69,33])
    loft('steel',[[-.394,.134,.212,.028,.303],[-.349,.123,.25,.071,.291],[-.174,.11,.298,.074,.272]],1)
    cover(1,'armor',[-397,197,301,27,31],[-327,227,292,62,44],[-184,256,279,74,53])
    // Eccentric magazine opposite the sight. The inner guide continues
    // under the barrel carriage. The exposed link run ends at a roller.
    cover(1,'steel',[-259,224,232,41,34],[-173,267,266,91,56],[24,225,283,87,62],[91,194,279,53,26])
    cover(1,'armor',[-249,245,250,44,25],[-174,284,281,76,55],[-134,284,291,78,52])
    cover(1,'armor',[-16,261,299,83,54],[34,243,296,78,49],[111,193,275,49,39])
    loft('steel',[[-.166,.223,.328,.018,.206],[-.067,.229,.318,.021,.209],[.066,.19,.28,.012,.233]])
    if(!far){
      for(let i=0;i<5;i++){
        const x=-.121+.022*i,y=.323-.004*i
        block('steel',x,y-.028,.282,.019,.022,.123,1,.15)
        block('brass',x,y-.008,.275,.015,.009,.082,1,.25)
      }
      disc('steel',-.166,.279,.36,.016,.191,n,1,true)
      disc('trim',-.118,.279,.36,.017,.066,n,1,true)
      disc('steel',-.326,.264,.249,.018,.167,n,1,true)
      disc('trim',-.291,.264,.249,.019,.047,n,1,true)
      for(const x of [-.338,-.219])block('steel',x,.235,.267,.026,.059,.061,1,.14)
    }
    return
  }
  for(const s of [-1,1]){
    if(id==='strider'){
      // Return trunks turn in behind the launch rails. Keep exhaust
      // cones free by feeding up from below the hinged pod.
      cover(s,'steel',[-285,214,169,27,58],[-233,239,202,55,83],[-165,247,272,55,42],[-87,165,332,38,32])
      cover(s,'armor',[-293,242,167,29,36],[-244,265,202,52,77],[-211,257,238,59,67])
      if(!far){
        for(let i=0;i<3;i++)disc('steel',-.301,.2+i*.024,.169,.011,.058,10,s,true)
        for(const z of [.12,.187]){
          disc('steel',-.245,.294,z,.017,.066,n,s)
          disc('trim',-.245,.36,z,.014,.012,n,s)
        }
        disc('steel',-.245,.37,.12,.006,.058,9,s)
      }
    }else if(id==='mantis'){
      // Thick, forward-swept clearing guards protect the saw arm. A
      // stepped vertical pivot carries the upper blade above the elbow.
      loft('steel',[[-.193,.282,.36,.024,.421],[-.073,.197,.399,.061,.454],[.076,.173,.293,.05,.47],[.213,.126,.206,.015,.503]],s)
      cover(s,'armor',[-205,344,383,33,22],[-112,395,426,65,57],[-38,382,447,65,62],[39,316,467,52,59])
      cover(s,'armor',[46,310,468,51,58],[119,228,497,54,69],[228,144,516,22,43],[251,138,517,9,18])
      disc('steel',-.069,.321,.438,.047,.126,n,s)
      disc('trim',-.069,.447,.438,.036,.009,n,s)
      disc('recess',-.069,.456,.438,.029,.006,n,s)
      if(!far){
        disc('steel',-.069,.462,.438,.02,.007,8,s)
        for(const z of [.491,.511])disc('steel',-.149,.301,z,.013,.163,12,s,true)
        for(let i=0;i<3;i++)block('steel',-.14+.033*i,.278,.511,.012,.045,.019,s,.16)
      }
    }else{
      // Draw the interceptor shoulder aft into a pair of slotted,
      // swept heat exchangers, with the fan flush in its root.
      loft('steel',[[-.499,.401,.466,.029,.511],[-.374,.281,.424,.051,.471],[-.228,.23,.395,.067,.403],[-.149,.273,.389,.054,.396]],s)
      cover(s,'steel',[-469,423,499,36,27],[-331,373,461,57,46],[-203,337,440,53,61],[-64,321,418,64,67],[86,255,424,38,52])
      cover(s,'armor',[-532,464,524,17,17],[-443,438,501,45,57],[-318,378,461,68,56],[-222,369,426,63,39])
      cover(s,'armor',[-216,362,423,62,37],[-167,371,416,71,53],[-147,368,417,62,48])
      loft('armor',[[-.481,.355,.394,.019,.529],[-.332,.252,.349,.032,.489],[-.16,.211,.316,.019,.446]],s)
      // The extractor follows the crown of the cooling fin. Blades
      // bridge the open throat with a small overhang toward the tail.
      loft('recess',[[-.443,.46,.501,.029,.501],[-.318,.408,.44,.045,.461],[-.263,.396,.425,.043,.441]],s,.12)
      if(!far){
        for(let i=0;i<6;i++){
          const x=-.439+.029*i,z=.5-.0094*i
          const y=x<-.318?.502-(x+.443)*.488:.441-(x+.318)*.27
          const w=.03+Math.min(4,i)*.0037
          loft('steel',[[x,y-.003,y+.012,w,z],[x+.013,y-.019,y+.001,w,z-.004]],s,.11)
        }
        for(let i=0;i<5;i++){
          const x=-.441+i*.031,y=.414-i*.014,z=.491-i*.009
          loft('steel',[[x,y-.079,y+.01,.051,z],[x+.011,y-.088,y+.004,.049,z]],s,.07)
        }
        loft('trim',[[-.481,.439,.451,.009,.533],[-.322,.365,.377,.009,.527],[-.223,.354,.364,.008,.48]],s)
      }
      cover(s,'armor',[-153,378,425,62,42],[-52,369,422,64,54],[46,322,425,56,45],[137,238,412,31,23])
      disc('steel',-.103,.373,.404,.053,.051,n,s)
      disc('recess',-.103,.424,.404,.044,.004,n,s)
      if(!far){
        for(let i=-3;i<=3;i++)block('steel',-.103+i*.011,.428,.404,.005,.007,2*Math.sqrt(.044**2-(i*.011)**2),s,.17)
        disc('trim',-.103,.431,.404,.014,.007,n,s)
        for(let i=0;i<3;i++)disc('steel',-.306,.327,.414+i*.026,.012,.151,12,s,true)
      }
    }
  }
}

// The breacher leads with the wide brow. Both cheeks curl around the
// debris visor and carry impact loads to the arm pivots. The rotating
// waist remains beneath the hood and the two wrists extend underneath.
export function breachHood(h:Tooling,far:boolean){
  const {loft,disc,grille}=h
  const n=far?8:20
  loft('steel',[[-.131,.163,.333,.079],[-.052,.185,.41,.23],[.132,.111,.418,.246],[.286,.163,.332,.148]])
  loft('recess',[[.151,.184,.419,.207],[.294,.19,.314,.178],[.348,.224,.292,.103]])
  loft('armor',[[-.216,.301,.349,.071],[-.111,.348,.429,.156],[.051,.387,.485,.239],[.166,.384,.481,.218],[.273,.331,.404,.141]])
  // The visor slides back into twin armored channels. The relief
  // between the slides exposes the central bleed duct above the eye.
  loft('recess',[[-.178,.376,.39,.063],[-.085,.411,.466,.109],[.057,.448,.497,.113],[.162,.44,.497,.114],[.293,.367,.413,.084]])
  grille(.084,.502,0,.139,.126,1)
  loft('steel',[[-.165,.385,.403,.035],[-.089,.449,.477,.068],[.008,.468,.501,.064]])
  disc('steel',.317,.258,0,.051,.038,n,1,true)
  disc('glass',.355,.258,0,.044,.009,n,1,true)
  disc('heat',.364,.258,0,.021,.004,n,1,true)
  loft('steel',[[.229,.321,.41,.107],[.316,.308,.391,.15],[.386,.293,.327,.096]])
  loft('armor',[[.229,.392,.438,.116],[.31,.365,.407,.16],[.397,.319,.349,.101]])
  for(const s of [-1,1]){
    loft('steel',[[-.118,.269,.401,.074,.262],[.071,.245,.396,.133,.304],[.242,.252,.361,.117,.278],[.381,.233,.297,.038,.212]],s)
    loft('armor',[[-.143,.356,.417,.044,.259],[.004,.329,.495,.116,.286],[.14,.303,.45,.112,.307],[.24,.284,.393,.085,.294]],s)
    loft('armor',[[.245,.286,.391,.081,.292],[.319,.212,.362,.072,.257],[.414,.18,.266,.031,.193],[.435,.186,.217,.014,.169]],s)
    loft('team',[[.244,.302,.394,.067,.29],[.272,.276,.381,.064,.279]],s)
    loft('steel',[[-.162,.349,.391,.033,.09],[-.067,.389,.475,.064,.135],[.072,.441,.519,.071,.159],[.169,.421,.504,.057,.151],[.311,.341,.393,.038,.113]],s)
    loft('armor',[[-.161,.379,.398,.026,.093],[-.067,.443,.493,.058,.136],[.045,.459,.538,.069,.162],[.123,.472,.528,.059,.156]],s)
    loft('armor',[[.129,.467,.525,.059,.154],[.172,.441,.519,.055,.151],[.296,.379,.424,.039,.111],[.364,.337,.371,.024,.082]],s)
    disc('steel',.291,.261,.134,.03,.065,n,s,true)
    if(!far){
      disc('heat',.355,.261,.134,.016,.005,12,s,true)
      grille(-.015,.5,.276,.071,.106,s)
      disc('steel',.109,.491,.163,.016,.051,12,s,true)
      disc('trim',.154,.489,.164,.011,.008,8,s,true)
      loft('steel',[[.214,.405,.457,.063,.012],[.305,.355,.398,.046,.011],[.383,.32,.35,.027,.006]],s)
      for(const [x,y] of [[.044,.536],[.099,.53],[.165,.517]])disc('steel',x,y,.15,.008,.006,6,s)
      loft('steel',[[.057,.362,.401,.017,.401],[.145,.32,.39,.024,.411],[.213,.3,.351,.012,.386]],s)
      disc('steel',.025,.356,.411,.015,.138,10,s,true)
    }
  }
}

// The launcher vehicle's acquisition array is offset aft so the mast
// can rise between the two pods without crossing their exhausts.
export function launcherSensor(h:Tooling,far:boolean){
  const {loft,disc,block}=h,n=far?9:24
  loft('steel',[[-.377,.264,.317,.047],[-.24,.177,.351,.114],[-.138,.221,.338,.09]])
  loft('armor',[[-.363,.321,.363,.052],[-.282,.276,.38,.079],[-.17,.247,.351,.061]])
  disc('steel',-.294,.287,0,.061,.174,n)
  disc('trim',-.294,.419,0,.067,.018,n)
  disc('recess',-.294,.461,0,.077,.024,n)
  // Canted phased-array panels over a narrow pedestal. Keep the wing
  // tips behind the rear faces of the launch boxes.
  loft('steel',[[-.416,.466,.549,.158],[-.352,.445,.588,.299],[-.287,.468,.609,.211],[-.248,.501,.586,.089]])
  // Central feed spine and elevation pivot remain proud of the
  // radiator backplane, even at the reduced tactical detail level.
  loft('steel',[[-.431,.491,.552,.024],[-.366,.523,.614,.061],[-.296,.568,.639,.046],[-.233,.567,.617,.023]])
  loft('armor',[[-.413,.538,.574,.021],[-.356,.579,.631,.034],[-.301,.609,.649,.027],[-.26,.603,.638,.016]])
  disc('recess',-.325,.632,0,.023,.019,n)
  disc('trim',-.325,.651,0,.015,.005,n)
  for(const s of [-1,1]){
    loft('armor',[[-.447,.459,.528,.034,.269],[-.404,.453,.586,.075,.244],[-.311,.514,.61,.112,.126],[-.24,.566,.612,.037,.046]],s)
    loft('glass',[[-.382,.467,.558,.027,.295],[-.328,.48,.569,.032,.246],[-.26,.488,.584,.021,.088],[-.24,.501,.573,.034,.047]],s)
    // Three dark transmit tiles on each canted face. The outer
    // edge drops down the front so the array reads in profile too.
    for(let i=0;i<3;i++){
      const x=-.412+i*.051,z=.262-i*.069,y=.595+i*.012
      loft('recess',[[x,y-.064,y,.035,z],[x+.044,y-.043,y+.011,.048,z-.058]],s,.085)
      loft('glass',[[x+.004,y-.024,y+.003,.032,z-.012],[x+.041,y-.016,y+.012,.037,z-.06]],s,.085)
    }
    if(!far){
      disc('steel',-.381,.439,.245,.025,.062,n,s)
      disc('light',-.381,.436,.245,.013,.004,10,s)
      block('steel',-.339,.407,.043,.074,.066,.027,s,.12)
      for(let i=0;i<3;i++)disc('steel',-.401+.048*i,.568+.011*i,.287-.063*i,.008,.026,8,s)
    }
  }
}
