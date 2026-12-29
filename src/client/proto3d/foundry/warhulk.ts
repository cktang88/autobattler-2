import type {Tooling} from './platforms.ts'
import type {Frame,Point} from './hulls.ts'

// Warhulk. The forward armor is a V in plan, with the two track noses tucked
// under its chines. The return runs stay exposed below the removable skirts.
export function warhulk({loft,shell,disc,block,grille}:Tooling,far:boolean){
  loft('steel',[[-.506,.004,.148,.372],[-.376,-.041,.192,.442],[.146,-.036,.202,.451],[.401,-.049,.132,.292],[.576,-.074,.014,.078],[.645,-.079,-.042,.004]])
  loft('armor',[[-.494,.128,.191,.332],[-.342,.121,.222,.387],[.125,.137,.227,.378],[.263,.113,.199,.296],[.486,.023,.086,.151],[.651,-.068,-.024,.005]])
  // The centerline channel has a hood at the high end and louvers stepped
  // into a sump at the prow. It follows the pitch change in the foredeck.
  loft('recess',[[.205,.196,.216,.088],[.348,.135,.172,.07],[.48,.069,.104,.047],[.546,.023,.061,.031]])
  loft('steel',[[.188,.212,.231,.083],[.234,.198,.218,.078],[.273,.186,.208,.07]])
  loft('armor',[[.336,.164,.184,.068],[.423,.116,.136,.053]])
  if(!far){
    for(let i=0;i<5;i++){
      const x=.279+.011*i,y=.204-.004*i
      loft('steel',[[x,y-.008,y+.003,.061],[x+.006,y-.009,y+.002,.061]])
    }
    for(let i=0;i<7;i++){
      const x=.43+.015*i,y=.135-.009*i
      loft('steel',[[x,y-.007,y+.003,.048-.003*i],[x+.008,y-.011,y,.048-.003*i]])
    }
  }
  for(const s of [-1,1]){
    // One trapezoidal cassette per track shoe group, with a common dark
    // subframe. The outer faces slope outwards toward the road wheels.
    function skirts(start:number,end:number,z:number,top:number,count:number){
      const span=(end-start)/count
      loft('steel',[[start,.012,top-.044,.122,z-.146],[start+.025,-.023,top-.015,.129,z-.14],[end-.021,-.023,top-.015,.129,z-.14],[end,.014,top-.044,.122,z-.146]],s)
      for(let j=0;j<count;j++){
        const a=start+j*span+.003, b=a+span-.006
        const low=j===0||j===count-1?-.043:-.074
        const row=(x:number,edge:number):Point[]=>[
          [x,low+edge,z-.045],[x,top-.034-edge,z-.108],[x,top-edge,z-.091],
          [x,top-edge,z-.071],[x,top-.027-edge,z-.046],[x,.014,z-.002-edge],
          [x,low+.011+edge,z-edge],[x,low+edge,z-.009-edge]]
        shell('armor',[row(a,.007),row(a+.009,0),row(b-.009,0),row(b,.007)],s)
        if(far)continue
        for(const x of [a+.021,b-.021]){
          disc('steel',x-.012,top-.003,z-.081,.009,.024,8,s,true)
          block('steel',x,low+.021,z-.001,.018,.015,.006,s,.19)
        }
        block('steel',(a+b)/2,low+.007,z-.003,span-.027,.007,.009,s)
      }
    }
    skirts(-.495,-.093,.585,.147,4)
    skirts(.018,.437,.558,.128,4)
    // Faceted return roller caps wrap forward and down over each track.
    loft('armor',[[.318,.082,.142,.115,.407],[.433,.036,.093,.126,.413],[.507,-.022,.033,.096,.414],[.528,-.061,-.037,.078,.414]],s)
    loft('steel',[[.428,.031,.098,.032,.406],[.509,-.036,.031,.029,.409],[.532,-.064,-.033,.019,.412]],s)
    loft('armor',[[-.53,-.02,.105,.065,.443],[-.457,.018,.184,.112,.435],[-.226,.045,.195,.104,.43],[.07,.052,.173,.092,.414]],s)
    // An upper armored rail floats clear of the belt. Individual removable
    // side bins follow the chassis shoulder, with access to the center joint.
    loft('steel',[[-.491,.142,.216,.067,.423],[-.346,.118,.227,.104,.422],[-.039,.072,.231,.092,.431],[.226,.116,.202,.096,.372]],s)
    for(const x of [-.426,-.303,-.18,-.057,.066]){
      block('armor',x,.151,.431,.117,.084,.162,s,.21)
      block('recess',x,.166,.511,.101,.05,.009,s,.18)
      if(!far){
        block('steel',x,.232,.443,.094,.009,.082,s,.22)
        for(const d of [-1,1])block('steel',x+.037*d,.18,.521,.012,.018,.008,s)
      }
    }
    block('armor',-.092,.084,.495,.277,.134,.084,s,.24)
    block('steel',-.092,.102,.537,.221,.101,.008,s,.12)
    for(let i=-1;i<=1;i++){
      const x=-.092+i*.041
      loft('team',[[x-.023,.117,.119,.003,.542],[x-.005,.117,.189,.003,.542],[x+.006,.117,.189,.003,.542],[x+.024,.187,.189,.003,.542]],s,0)
    }
    // A narrow stepped cheek on either side of the turret introduces the
    // taper. The headlamp and intake sit behind the outer lip of the blade.
    loft('steel',[[.056,.124,.197,.132,.309],[.17,.109,.221,.162,.332],[.288,.066,.182,.145,.276],[.444,.009,.108,.099,.184],[.633,-.054,-.018,.015,.025]],s)
    loft('armor',[[.071,.172,.229,.073,.27],[.197,.164,.239,.112,.264],[.347,.113,.181,.097,.191],[.507,.011,.088,.055,.121],[.639,-.047,-.017,.008,.016]],s)
    loft('armor',[[.191,.177,.224,.062,.121],[.324,.143,.186,.067,.134],[.502,.059,.104,.034,.081],[.638,-.033,-.006,.005,.011]],s)
    loft('recess',[[.201,.108,.198,.066,.431],[.337,.069,.156,.064,.337],[.529,-.008,.038,.026,.158]],s)
    // Split spaced armor follows the diagonal at the prow. The outer lip
    // kicks down over each gap, leaving thin sections of the intake exposed.
    const rim=(x:number,dy:number):Frame=>{
      const t=(x-.179)/.456
      const y=.227-.148*t-.109*t*t
      return [x,y-.061+.037*t+dy,y+dy,.084-.079*t,.437-.422*t]
    }
    for(const [a,b] of [[.179,.282],[.287,.356],[.402,.471],[.503,.584],[.588,.633]]){
      loft('armor',[rim(a,-.006),rim(a+.009,0),rim(b-.009,0),rim(b,-.006)],s,.18)
      if(!far&&a<.5){
        const [x,,y,,z]=rim(a+.017,0)
        disc('steel',x,y-.006,z!, .006,.01,6,s)
      }
    }
    block('steel',.481,.041,.151,.04,.041,.091,s,.23)
    block('glass',.499,.049,.151,.009,.025,.068,s)
    for(const d of [-1,1])block('light',.504,.054,.151+.016*d,.009,.015,.022,s)
    if(!far){
      for(let i=0;i<4;i++){
        const x=.359+i*.011
        loft('steel',[rim(x,-.014),rim(x+.005,-.014)],s,0)
      }
      // Observation hoods and service hatches on the flanking decks.
      disc('steel',.163,.228,.243,.048,.014,24,s)
      disc('recess',.163,.242,.243,.041,.004,24,s)
      disc('armor',.163,.246,.243,.036,.006,16,s)
      block('steel',.128,.247,.243,.012,.01,.049,s)
      block('steel',.252,.187,.304,.105,.046,.071,s,.26)
      block('glass',.304,.197,.304,.01,.025,.049,s)
      block('armor',.264,.228,.304,.102,.013,.077,s,.21)
      grille(-.219,.224,.272,.084,.096,s)
    }
    // Two canted radiator banks, each in its own armored cassette with a
    // center divider, top rim, angled cooling fins and transverse hinge.
    loft('armor',[[-.519,.124,.292,.094,.181],[-.461,.151,.349,.139,.181],[-.421,.157,.349,.142,.181],[-.275,.181,.222,.137,.181]],s)
    loft('recess',[[-.432,.315,.354,.111,.181],[-.289,.19,.232,.111,.181]],s)
    for(const d of [-1,1]){
      const z=.181+.119*d
      loft('steel',[[-.446,.31,.365,.012,z],[-.283,.194,.237,.013,z]],s)
    }
    if(!far){
      for(let j=0;j<11;j++){
        const x=-.424+.0125*j, y=.351-.0107*j
        loft('steel',[[x,y-.006,y+.006,.107,.181],[x+.006,y-.011,y+.004,.107,.181]],s,0)
      }
      loft('steel',[[-.433,.343,.364,.005,.181],[-.288,.225,.241,.005,.181]],s,0)
      block('steel',-.445,.342,.181,.027,.022,.216,s,.23)
      for(const z of [.087,.272]){
        block('steel',-.283,.219,z,.037,.026,.039,s,.21)
        disc('trim',-.283,.243,z,.006,.006,8,s)
      }
      disc('steel',-.32,.238,.388,.018,.031,12,s)
      disc('trim',-.32,.267,.388,.009,.026,10,s)
      disc('steel',-.32,.292,.388,.003,.089,6,s)
    }
  }
}
