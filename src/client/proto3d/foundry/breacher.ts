import {trackedBeds} from '../../../shared/mountgeo.ts'
import {coachwork} from './coachwork.ts'
import type {Point,Surface} from './hulls.ts'
import type {Tooling} from './platforms.ts'

// Two deep box beams carry the working load through the tracks to the
// engine bulkhead. Between them the well is open all the way to the shoe.
const up:Point=[0,1,0],out:Point=[0,0,1],face:Point=[1,0,0]
export function breacher(h:Tooling,far:boolean,offset:boolean){
  const {loft,block,disc,grille}=h
  const {rod,fixing,plate}=coachwork(h,far)
  const n=far?9:24
  loft('steel',[[-.492,.012,.09,.176],[-.416,-.076,.183,.315],
    [-.084,-.102,.206,.343],[.152,-.083,.035,.322],[.362,-.073,.02,.292],
    [.474,-.079,-.021,.213]],1,.214)
  loft('recess',[[-.491,.064,.149,.226],[-.321,.078,.223,.348],
    [-.123,.062,.249,.326],[.029,.049,.185,.245],[.115,.038,.096,.182]])
  // A stepped power pack. Paired downward exhausts keep the trailing air
  // intake above the tracks, away from spoil and grit from the claw.
  loft('armor',[[-.507,.109,.15,.157],[-.463,.102,.211,.234],
    [-.318,.127,.24,.277],[-.183,.152,.247,.303]])
  loft('steel',[[-.412,.194,.231,.086],[-.28,.212,.268,.092],[-.174,.217,.244,.081]])
  block('recess',-.369,.234,0,.15,.009,.128,1,.17)
  grille(-.366,.244,0,.134,.113,1)
  block('steel',-.256,.256,0,.064,.014,.126,1,.14)
  for(const s of [-1,1]){
    const cab=!offset||s===1
    // Wheelhouse is a rolled upper lip, dark recessed belt gap, and
    // three pinned armor sections. The forward panel folds away from
    // the tensioner and the rear section carries the filter screen.
    loft('steel',[[-.487,.031,.104,.052,.326],[-.394,.034,.16,.112,.371],
      [-.217,.043,.181,.13,.368],[.208,.055,.134,.124,.367],
      [.368,.064,.107,.095,.368],[.462,.034,.068,.066,.326]],s,.18)
    loft('armor',[[-.488,.097,.119,.054,.333],[-.428,.103,.181,.096,.367],
      [-.318,.113,.194,.111,.37],[-.251,.121,.201,.107,.37],
      [-.192,.112,.185,.084,.356]],s)
    loft('steel',[[-.396,-.021,.088,.022,.454],[-.304,-.079,.124,.027,.466],
      [.179,-.084,.128,.024,.464],[.334,-.052,.083,.013,.468]],s)
    const p=.48
    plate('armor',[[-.383,.061,p],[-.332,.094,p],[-.187,.093,p],[-.159,.041,p],
      [-.199,-.071,p],[-.331,-.043,p]],out,.014,s,.006)
    plate('armor',[[-.182,.095,p],[.044,.095,p],[.011,-.047,p],
      [-.041,-.077,p],[-.181,-.067,p],[-.148,.037,p]],out,.017,s,.006)
    plate('armor',[[.055,.095,p],[.25,.095,p],[.232,.013,p],
      [.171,-.05,p],[.025,-.059,p]],out,.019,s,.007)
    plate('steel',[[.183,-.043,p],[.241,.02,p],[.259,.091,p],
      [.333,.061,p],[.344,.011,p],[.307,-.021,p]],out,.014,s,.006)
    // Reinforcement lands on the outer wall of the horn instead of
    // bridging the exposed tensioner.
    plate('armor',[[.228,.045,.491],[.259,.094,.491],[.314,.068,.491],
      [.347,.019,.491],[.314,.01,.491],[.244,.024,.491]],out,.015,s,.006)
    // An uninterrupted swept rail. Its inside edge is the wall of the
    // sliding well. The long clear gap below it is visible in profile.
    loft('steel',[[-.265,.086,.187,.094,.356],[-.117,.095,.228,.098,.357],
      [.148,.093,.202,.086,.354],[.324,.047,.117,.079,.323],
      [.408,.028,.069,.068,.292],[.483,-.066,.029,.057,.277],
      [.513,-.092,-.026,.032,.254]],s)
    loft('armor',[[-.241,.146,.207,.086,.37],[-.13,.156,.237,.108,.368],
      [.059,.157,cab?.24:.192,.096,.368],[.231,.109,.165,.088,.351],
      [.374,.053,.109,.085,.312],[.456,-.031,.054,.071,.277],
      [.511,-.079,-.004,.045,.246]],s,.195)
    plate('armor',[[.033,.156,.462],[.197,.176,.462],[.338,.095,.431],
      [.356,.06,.427],[.212,.109,.45],[.047,.116,.462]],out,.008,s,.003)
    // The colored band follows the join in the press, folding over the
    // top corner and down onto the skirt as one continuous hard edge.
    const cap=cab?.239:.206
    loft('team',[[-.124,.117,.238,.098,.377],[-.052,.111,cap,.106,.37]],s,.095)
    plate('team',[[-.12,.094,.498],[-.047,.094,.498],[.01,-.069,.498],
      [-.071,-.069,.498]],out,.004,s)
    plate('team',[[-.125,.157,.477],[-.053,.158,.477],[-.044,.09,.499],
      [-.12,.09,.499]],out,.004,s)
    loft('steel',[[.174,.101,.192,.032,.282],[.357,.066,.121,.043,.251],
      [.499,-.086,.011,.025,.219]],s)
    // The auger drive's accumulator and high-pressure hard lines are
    // protected by a split shroud. The opposite shoulder carries the
    // return cooler. Both are omitted under the offset projector's race.
    if(!offset){
      const y=(x:number)=>.262-.421*x
      if(s<0){
        loft('steel',[[.017,.184,.246,.057,.36],[.083,.152,.246,.081,.36],
          [.243,.122,.188,.073,.353],[.292,.099,.135,.039,.328]],s,.2)
        rod('steel',[.044,.253,.363],[.228,.178,.363],.044,s,n)
        rod('armor',[.067,.247,.363],[.195,.195,.363],.039,s,n)
        rod('steel',[.19,.197,.363],[.217,.184,.363],.047,s,n)
        rod('recess',[.212,.185,.363],[.241,.172,.363],.032,s,n)
        if(!far){
          for(const x of [.084,.165]){
            rod('steel',[x,y(x)+.012,.363],[x+.015,y(x)+.006,.363],.046,s,16)
            fixing([x+.008,y(x)+.056,.363],[.4,1,0],.008,s)
          }
          for(const z of [.35,.377]){
            rod('steel',[.214,.191,z],[.263,.169,z],.01,s)
            rod('trim',[.256,.172,z],[.316,.141,z-.023],.007,s)
            rod('steel',[.314,.143,z-.023],[.339,.111,z-.044],.011,s)
          }
          rod('steel',[.058,.261,.365],[.033,.27,.314],.013,s)
          rod('steel',[.033,.27,.314],[.021,.172,.253],.011,s)
        }
      }else{
        const quad=(a:number,b:number,l:number,r:number):Point[]=>[
          [a,y(a),l],[a,y(a),r],[b,y(b),r],[b,y(b),l]]
        plate('steel',quad(.014,.287,.301,.42),up,.014,s,.005)
        plate('recess',quad(.051,.236,.313,.41),up,.017,s)
        if(!far){
          for(let i=0;i<8;i++){
            const u=.058+i*.022
            rod('steel',[u,y(u)+.021,.319],[u,y(u)+.021,.404],.007,s,6)
          }
          rod('steel',[.048,.264,.313],[.244,.178,.313],.011,s)
          for(const x of [.033,.256])fixing([x,y(x)+.018,.37],[.4,1,0],.008,s)
        }
      }
    }
    // Driver's armored picture window or a lowered power bus on the gun fit.
    if(cab){
      loft('armor',[[-.313,.128,.218,.101,.211],[-.204,.147,offset?.278:.32,.128,.229],
        [-.066,.121,offset?.273:.318,.154,.2],[.042,.076,offset?.225:.234,.133,.178]],s,.135)
      const x=-.174
      block('steel',x,.197,.361,.151,.061,.061,s,.19)
      block('recess',x,.215,.396,.113,.054,.012,s)
      for(let i=0;i<(far?1:4);i++){
        const y=.213+.014*i
        rod('steel',[x-.058,y,.406],[x+.058,y,.406],.005,s,6)
      }
    }
    grille(-.372,.197,.332,.104,.113,s)
    block('recess',-.491,.046,.164,.031,.104,.199,s,.14)
    for(const z of [.124,.205]){
      disc('steel',-.524,.103,z,.043,.043,n,s,true)
      disc('recess',-.526,.103,z,.031,.023,n,s,true)
      if(!far)for(const a of [-1,1])block('steel',-.529,.101+a*.011,z,.009,.005,.056,s)
    }
    // Replaceable horn skins and a low split guard. A sheared shoe
    // can leave the channel downward without pulling the grapple.
    loft('steel',[[.344,-.011,.071,.067,.377],[.423,-.064,.022,.089,.329],
      [.492,-.168,-.021,.106,.308],[.548,-.191,-.089,.072,.301]],s,.168)
    loft('armor',[[.346,.03,.115,.087,.338],[.417,-.014,.073,.094,.329],
      [.493,-.129,.003,.1,.32],[.535,-.168,-.045,.084,.314],
      [.553,-.171,-.089,.062,.292]],s,.174)
    loft('steel',[[.351,-.126,-.065,.089,.165],[.512,-.156,-.131,.169,.188],
      [.559,-.186,-.151,.184,.19]],s)
    block('trim',.555,-.183,.18,.014,.011,.339,s,.21)
    block('recess',.539,-.091,.319,.022,.034,.079,s,.205)
    block('light',.552,-.078,.32,.006,.011,.05,s)
    if(far)continue
    // Layered service cutouts. A shallow overhang shields the latch.
    block('steel',-.269,-.019,.495,.124,.093,.007,s,.25)
    block('recess',-.265,-.008,.5,.098,.072,.006,s)
    for(let i=0;i<4;i++)rod('steel',[-.313,.004+.016*i,.508],[-.215,.004+.016*i,.508],.005,s,6)
    for(const x of [-.323,-.162,.035,.205,.288]){
      rod('steel',[x-.012,.102,.479],[x+.017,.102,.479],.011,s,9)
      fixing([x,.067,.498],out,.005,s)
      fixing([x,x<-.25||x>.25?-.016:-.041,.498],out,.005,s)
    }
    rod('steel',[.026,-.06,.5],[.157,-.052,.5],.007,s)
    rod('steel',[.066,.109,.459],[.251,.11,.456],.008,s)
    plate('steel',[[.073,.073,.498],[.187,.073,.498],[.173,.014,.498],
      [.135,-.015,.498],[.059,-.015,.498]],out,.011,s,.006)
    plate('armor',[[.087,.067,.508],[.172,.067,.508],[.16,.014,.508],
      [.073,.014,.508]],out,.008,s,.004)
    rod('steel',[.102,.039,.522],[.146,.039,.522],.006,s,8)
    for(const x of [.084,.162])fixing([x,.054,.516],out,.005,s)
    for(const x of [-.146,.035,.226]){
      const y=x<0?-.065:-.048
      block('steel',x,y,.49,.036,.023,.024,s,.205)
      rod('trim',[x-.013,y+.01,.507],[x+.013,y+.01,.507],.004,s)
    }
    rod('steel',[.259,.135,.428],[.391,.064,.391],.01,s)
    plate('steel',[[.345,.094,.274],[.366,.088,.373],[.445,.043,.367],
      [.421,.045,.284]],up,.012,s,.004)
    for(const u of [.359,.394])fixing([u,.1-(u-.359)*.59,.33],[.58,1,0],.007,s)
    // Fairlead, steel sacrificial cap, lifting eyes and blade locks.
    for(const x of [-.277,-.06]){
      for(const a of [-1,1])rod('steel',[x+.018*a,.209,.431],[x+.018*a,.246,.431],.005,s)
      rod('trim',[x-.02,.244,.431],[x+.02,.244,.431],.005,s)
    }
    for(let j=0;j<3;j++){
      rod('steel',[.118,.141-j*.008,.451],[.191,.139-j*.008,.45],.0038,s,6)
      rod('recess',[.303,.109-j*.012,.437],[.349,.084-j*.012,.427],.004,s,6)
    }
    for(const [x,y,z] of [[.123,cab?.212:.183,.329],[.219,.17,.344],[.322,.125,.316],[.409,.077,.298]]){
      fixing([x,y,z],[.35,1,0],.006,s)
    }
    for(let j=0;j<5;j++){
      const z=.052+j*.059
      rod('steel',[.45,-.106,z],[.552,-.151,z],.007,s,6)
      fixing([.534,-.142,z],[.33,1,0],.007,s)
    }
    for(let j=0;j<3;j++){
      const y=-.055+j*.016
      rod('recess',[.436,y,.419],[.484,y-.026,.421],.0057,s,6)
    }
    const hook:Point[]=[[.467,-.025,.34],[.492,-.016,.349],[.501,-.038,.349],
      [.497,-.071,.349],[.481,-.079,.349],[.461,-.071,.338],[.467,-.025,.34]]
    rod('steel',[.489,-.093,.357],[.523,-.099,.415],.023,s,n)
    const eye=([x,y,z]:Point):Point=>[x+.043,y-.064,z+.063]
    for(let i=1;i<hook.length;i++)rod('brass',eye(hook[i-1]),eye(hook[i]),.007,s)
    rod('steel',[-.464,.02,.343],[-.49,-.004,.351],.018,s)
    block('recess',-.464,.114,.313,.021,.043,.133,s)
    block('heat',-.476,.126,.314,.011,.011,.086,s)
    rod('steel',[-.444,.195,.259],[-.292,.221,.259],.008,s)
    for(const x of [-.451,-.318])fixing([x,x<-.35?.205:.237,.213],up,.006,s)
  }
  if(offset){
    // The projector rises over these filters on traverse. Its pivot stays
    // at the left final drive to keep the cockpit on the opposite side.
    const x=trackedBeds.crab.ring,z=trackedBeds.crab.gunSide
    loft('steel',[[-.182,.097,.194,.113,z],[-.02,.055,.214,.231,z],
      [.219,.015,.21,.213,z],[.362,.006,.117,.118,z],[.489,-.03,.004,.063,z]])
    loft('armor',[[.065,.041,.17,.128,.172],[.153,.034,.217,.123,.176],
      [.315,.026,.148,.116,.177],[.452,-.045,.051,.045,.169]],1,.2)
    grille(.153,.22,.171,.122,.137,1)
    // The bearing sits down inside a welded plinth. The two outboard
    // braces wrap the final drive and carry the load into the left track.
    // Stay under the swivelling feed loop even at maximum depression.
    loft('steel',[[-.078,.128,.164,.12,z],[-.011,.096,.215,.206,z],
      [.162,.067,.218,.229,z],[.271,.051,.184,.19,z],[.373,.018,.098,.123,z]],1,.23)
    const race=(a:number,r:number,y:number):Point=>[x+.7174*r*Math.sin(a),y,z+r*Math.cos(a)]
    const band=(tag:Surface,...profile:[number,number][])=>{
      h.shell(tag,profile.map(([r,y])=>Array.from({length:n*2},(_,i)=>race(Math.PI*i/n,r,y))))
    }
    band('steel',[.221,.163],[.209,.217],[.196,.227])
    band('recess',[.192,.223],[.189,.24])
    band('steel',[.172,.236],[.169,.245],[.158,.25])
    band('rubber',[.148,.248],[.141,.254])
    for(const a of [.33,1.17,2.04,2.81,3.58,4.35,5.17,5.87]){
      // Segment joints are deliberate service breaks in the outer race.
      // Each keeper is stepped up from the sloping skirt to the captive lip.
      const end=a>5.5?.279:.32
      const sector=(r:number,y:number,d:number):Point[]=>[
        race(a-d,r,y),race(a,r+.006,y),race(a+d,r,y),
        race(a+d*.92,.171,y),race(a-d*.92,.171,y),
      ]
      h.shell('steel',[sector(.239,.181,end),sector(.218,.222,end),sector(.214,.232,end-.025)])
      if(far)continue
      for(const b of [a-.166,a+.166])fixing(race(b,.195,.232),up,.008)
    }
    for(const side of [-1,1]){
      const c=side*.085
      loft('armor',[[.073+c,.105,.181,.055,.354],[.109+c,.113,.207,.068,.351],
        [.162+c,.112,.205,.065,.342],[.19+c,.102,.154,.054,.337]],-1,.23)
      if(far)continue
      plate('recess',[[.1+c,.202,-.357],[.113+c,.206,-.38],
        [.154+c,.204,-.378],[.159+c,.202,-.356]],up,.004)
      fixing([.133+c,.21,-.369],up,.009)
    }
    if(!far){
      // Two narrow pressure lines leave the fixed side of the union
      // and enter the access cover behind the gun.
      for(const r of [.226,.244]){
        const points:Point[]=[[-.126,.254,z+r*.4],[-.07,.257,z+r*.41],
          race(-1.05,r,.224),race(-.64,r,.222),race(-.24,r,.204)]
        for(let i=1;i<points.length;i++)rod('trim',points[i-1],points[i],.005)
        rod('steel',points[0],points[1],.01)
      }
    }
    loft('armor',[[-.207,.189,.263,.151],[-.05,.17,.267,.183],[.057,.122,.195,.139]])
    if(!far){
      rod('steel',[.245,.172,.232],[.403,.083,.214],.009)
      rod('trim',[.331,.132,.222],[.434,.067,.214],.006)
      for(const z of [.139,.244])disc('steel',.068,.222,z,.018,.027,10)
      rod('steel',[-.283,.258,.084],[-.124,.276,.094],.007)
    }
    return
  }
  // The front glass and its steel cheeks tuck behind the transverse pin.
  loft('armor',[[-.281,.168,.268,.165],[-.171,.149,.332,.26],
    [-.06,.088,.332,.279],[.043,.087,.221,.216]])
  function window(tag:Surface,c:number,w:number,y:number,t:number,b:number,s:number){
    const at=(z:number,k:number):Point=>[.254-.952*k,k,z]
    plate(tag,[at(c-w,y),at(c+w-.021,y),at(c+w,t),at(c-w+.006,t)],face,b,s,.005)
  }
  for(const s of [-1,1]){
    window('steel',.113,.112,.218,.322,.015,s)
    window('glass',.113,.101,.232,.311,.023,s)
    window('recess',.114,.09,.247,.296,.025,s)
    loft('steel',[[.008,.069,.165,.116,.145],[.096,.041,.185,.092,.148],
      [.177,.038,.175,.061,.174],[.296,.044,.113,.029,.204]],s,.198)
    // Armored eyebrow, corner glasses and staggered roof hatches.
    loft('steel',[[-.141,.318,.34,.131,.122],[-.051,.31,.345,.14,.121],
      [-.014,.308,.328,.124,.123]],s)
    loft('armor',[[-.185,.326,.351,.104,.108],[-.127,.318,.37,.117,.114],
      [-.046,.319,.363,.126,.129],[-.006,.318,.34,.126,.132]],s)
    loft('recess',[[-.164,.354,.373,.083,.113],[-.061,.352,.373,.089,.123]],s)
    block('armor',-.114,.365,.12,.093,.018,.163,s,.242)
    rod('steel',[-.025,.334,.223],[.06,.223,.229],.015,s,far?6:10)
    const edge:Point=[.6,.75,.54]
    plate('steel',[[-.061,.318,.238],[-.102,.298,.302],[-.025,.239,.319],
      [.032,.22,.234]],edge,.021,s,.004)
    plate('glass',[[-.056,.314,.247],[-.092,.293,.302],[-.023,.253,.318],
      [.016,.237,.25]],edge,.023,s,.004)
    if(far)continue
    for(const z of [.079,.208])fixing([-.018,.307,z],[1,.91,0],.005,s)
    rod('steel',[.043,.244,.033],[.024,.261,.102],.006,s)
    rod('trim',[.033,.251,.057],[.025,.26,.178],.003,s,6)
    for(const x of [-.176,-.113])disc('steel',x,.322,.209,.009,.018,n,s)
    for(const x of [-.165,-.114]){
      rod('steel',[x,.388,.081],[x,.388,.155],.006,s)
      for(const z of [.081,.155])fixing([x,.383,z],up,.01,s)
    }
    for(let j=0;j<3;j++)rod('steel',[-.257+j*.025,.289+j*.012,.031],
      [-.257+j*.025,.289+j*.012,.205],.005,s)
    rod('steel',[.041,.237,.035],[.051,.218,.091],.005,s)
    rod('steel',[.043,.232,.054],[.039,.244,.18],.004,s)
    rod('steel',[.093,.055,.196],[.406,-.033,.141],.013,s)
    rod('trim',[.286,.001,.169],[.394,-.027,.143],.006,s)
  }
  // Offset stereo head on a protected stem. All glazing is hooded.
  disc('steel',-.085,.199,.32,.041,.115,n,-1)
  disc('recess',-.085,.313,.32,.029,.038,n,-1)
  loft('steel',[[-.128,.334,.381,.062,.317],[-.093,.328,.397,.071,.317],
    [-.046,.327,.395,.066,.317]],-1,.173)
  block('armor',-.089,.39,.316,.091,.016,.139,-1,.23)
  for(const a of [-1,1]){
    disc('recess',-.052,.359,.318+a*.031,.03,.016,n,-1,true)
    disc('glass',-.044,.359,.318+a*.031,.021,.013,n,-1,true)
    if(a===1)disc('light',-.036,.359,.318+a*.031,.006,.007,n,-1,true)
  }
}
