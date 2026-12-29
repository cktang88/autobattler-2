import type { Tooling } from './platforms.ts'
import type { Point } from './hulls.ts'

// The blade is the nose of a single V-section hull. Its hollow wings
// bridge the front idlers and overlap the first suspended cheek plates.
export function warden({loft,disc,block,shell,grille}:Tooling,far:boolean){
  loft('steel',[[-.501,.009,.123,.301],[-.396,-.046,.163,.384],[-.161,-.062,.198,.395],[.193,-.047,.173,.359],[.384,-.064,.045,.197],[.585,-.106,-.061,.012]])
  loft('armor',[[-.367,.091,.183,.248],[-.236,.128,.201,.291],[.117,.064,.205,.303],[.195,.063,.168,.242]])
  // Butt joints follow the change in pitch. Narrow spine facets prevent
  // the highlight washing across the whole nose on grazing sun angles.
  function blade(x:number,y:number,w:number,b:number):Point[]{
    const d=y-b
    return [[x,b,-w*.68],[x,b+.19*d,-w],[x,y-.48*d,-w],[x,y-.18*d,-w*.62],
      [x,y-.014*d,-w*.11],[x,y,0],[x,y-.014*d,w*.11],[x,y-.18*d,w*.62],
      [x,y-.48*d,w],[x,b+.19*d,w],[x,b,w*.68]]
  }
  const rows=[
    [.083,.208,.241,.032],[.226,.163,.269,-.019],[.374,.099,.181,-.062],
    [.486,.028,.107,-.083],[.619,-.074,.004,-.092]
  ]
  for(let i=1;i<rows.length;i++){
    const [x,y,w,b]=rows[i-1], [xx,yy,ww,bb]=rows[i]
    shell('armor',[blade(x,y,w,b),blade(xx-.002,yy,ww,bb)])
    if(i<4)shell('steel',[blade(xx-.005,yy-.006,ww-.004,bb),blade(xx+.004,yy-.006,ww-.005,bb)])
    if(!far&&i<4)for(const s of [-1,1]){
      const edge=(u:number,v:number,r:number):Point[]=>{
        const z=r*.36
        return [[u,v-.009,z-.003],[u,v-.001,z-.003],[u,v-.001,z+.003],[u,v-.009,z+.003]]
      }
      shell('steel',[edge(x,y-(y-b)*.087,w),edge(xx-.004,yy-(yy-bb)*.087,ww)],s)
      for(const k of [.11,.89]){
        const t=y+(yy-y)*k, z=w+(ww-w)*k
        disc('steel',x+(xx-x)*k,t-.004,z*.074,.004,.006,6,s)
      }
    }
  }
  for(const s of [-1,1]){
    // Spaced wedge skirts flare above the idler, then draw inward at
    // the final drive. A visible rail bridges the gap on each side.
    loft('steel',[[-.284,.05,.137,.016,.492],[-.161,.041,.166,.033,.514],
      [.07,.061,.143,.058,.528],[.241,.024,.116,.044,.502],[.369,.002,.067,.024,.404]],s)
    loft('armor',[[-.222,.079,.111,.015,.522],[-.145,.047,.155,.026,.539],
      [-.102,.037,.161,.029,.544]],s)
    // A forward-facing louvred intake in the gap between the return
    // skirts. The lower rail follows the datum of the front panel.
    loft('recess',[[-.119,.032,.159,.019,.54],[-.038,.031,.159,.038,.547],
      [.034,.021,.168,.039,.555]],s)
    loft('armor',[[-.103,.026,.063,.028,.547],[.019,.007,.043,.042,.557],
      [.077,.007,.035,.043,.555]],s)
    loft('armor',[[.022,.011,.182,.044,.554],[.105,-.004,.169,.046,.558]],s)
    loft('armor',[[.113,-.009,.165,.046,.557],[.205,-.029,.153,.049,.544],
      [.309,-.022,.107,.038,.482],[.42,-.018,.039,.019,.387]],s)
    loft('steel',[[.072,.067,.161,.016,.526],[.204,.041,.147,.031,.459],[.317,.007,.081,.021,.416]],s)
    if(!far){
      for(const x of [.044,.147]){
        disc('steel',x,.153,.551,.021,.03,16,s)
        disc('recess',x,.182,.551,.016,.004,12,s)
        disc('trim',x,.186,.551,.009,.005,6,s)
      }
      loft('team',[[.218,.148,.154,.038,.538],[.254,.132,.139,.032,.517]],s)
      for(let j=0;j<4;j++){
        const x=-.103+j*.026,z=.555+j*.005
        loft('steel',[[x,.059,.151,.016,z],[x+.017,.064,.169+j*.003,.023,z+.009],
          [x+.022,.077,.165+j*.003,.024,z+.01]],s)
      }
      for(const x of [.138,.165,.192]){
        const z=.601-(x-.136)*.09
        loft('steel',[[x,.006,.04,.006,z],[x+.026,.099,.123,.006,z-.004]],s)
      }
    }
    // Wrapped track shoulder, descending to the leading link.
    loft('recess',[[-.489,.008,.122,.079,.382],[-.341,.007,.155,.108,.382],[.173,.018,.164,.117,.38],[.311,.014,.095,.108,.374]],s)
    loft('armor',[[-.487,.021,.132,.069,.355],[-.354,.023,.176,.113,.374],[-.257,.014,.191,.129,.361]],s)
    loft('armor',[[.065,.082,.17,.069,.407],[.144,.067,.182,.095,.383],[.276,.03,.132,.115,.375],[.327,.007,.08,.084,.361]],s)
    loft('armor',[[.127,.091,.19,.062,.288],[.201,.077,.182,.132,.301],[.326,.019,.123,.087,.235],[.424,-.004,.064,.034,.143]],s)
    // Swept skirt shingles. The outer folds ride forward of the bolted
    // top edges, overhanging the belt but exposing the road wheels.
    for(const [x,rise,drop,span] of [[-.298,.182,-.033,.49],[-.174,.198,-.089,.505],[-.051,.193,-.094,.512],[.073,.182,-.089,.502],[.19,.148,-.033,.48]]){
      const row=(offset:number,dy:number):Point[]=>[
        [x+offset-.009,rise-.049+dy,.302],
        [x+offset-.036,rise+dy,.314],
        [x+offset-.015,rise+.007+dy,span-.093],
        [x+offset+.029,rise-.041+dy,span-.019],
        [x+offset+.053,rise-.067+dy,span+.011],
        [x+offset-.016,drop+.009,span+.024],
        [x+offset-.031,drop,span-.002],
        [x+offset+.006,rise-.092+dy,span-.037],
        [x+offset-.009,rise-.059+dy,span-.105]
      ]
      shell('armor',[row(-.055,0),row(.059,-.008)],s)
      if(far)continue
      for(const d of [-.039,.039]){
        disc('steel',x+d-.018,rise+.001,.373,.006,.007,6,s)
        block('steel',x+d+.018,rise-.105,span+.011,.009,.017,.009,s,.22)
      }
      block('steel',x-.022,rise-.004,.332,.049,.008,.018,s,.22)
      block('recess',x-.017,rise-.002,.34,.022,.009,.008,s)
    }
    // Two swept exhaust housings bracket the rear deck and leave the
    // radiator cores clear. Cover the final drive at the shoulder only.
    loft('steel',[[-.584,.066,.151,.049,.281],[-.459,.031,.163,.079,.334],
      [-.332,.058,.189,.081,.363],[-.267,.036,.144,.066,.337]],s)
    loft('armor',[[-.596,.109,.178,.052,.287],[-.516,.113,.2,.079,.322],
      [-.42,.128,.217,.071,.358],[-.304,.13,.203,.081,.376]],s)
    loft('armor',[[-.39,.06,.125,.074,.434],[-.24,.072,.176,.082,.469],
      [-.166,.048,.136,.036,.477]],s)
    if(!far){
      for(const x of [-.507,-.479,-.451])block('steel',x,.201+(x+.501)*.18,.339,.014,.009,.087,s,.22)
      disc('steel',-.316,.173,.462,.028,.012,14,s)
      disc('trim',-.316,.185,.462,.012,.007,6,s)
    }
    // Exhaust diverters draw inward past the final drives. A recessed
    // rounded mouth under each hood leaves a break in the rear profile.
    loft('steel',[[-.611,.096,.148,.024,.244],[-.53,.046,.183,.076,.288],
      [-.42,.069,.206,.074,.345]],s)
    loft('armor',[[-.626,.104,.151,.031,.239],[-.578,.107,.191,.062,.269],
      [-.523,.117,.218,.087,.313],[-.441,.134,.223,.057,.354]],s)
    for(const z of [.222,.264]){
      disc('steel',-.637,.115,z,.028,.091,far?7:16,s,true)
      disc('recess',-.639,.115,z,.023,.007,far?7:16,s,true)
      if(!far){
        disc('trim',-.631,.115,z,.03,.006,16,s,true)
        for(const i of [-1,0,1])block('steel',-.641,.113+i*.012,z,.004,.005,.038,s)
      }
    }
    if(!far){
      for(let j=0;j<4;j++){
        const x=-.561+j*.023
        block('steel',x,.197+j*.006,.29+j*.013,.011,.014,.083,s,.2)
      }
    }
    // Separate trailing radiators. Coolant elbows enter below the narrow
    // transverse frame, leaving the core removable from directly above.
    loft('armor',[[-.508,.054,.133,.108,.146],[-.481,.049,.184,.148,.148],[-.322,.08,.187,.148,.148],[-.289,.096,.16,.122,.149]],s)
    block('steel',-.415,.163,.146,.158,.044,.266,s,.24)
    block('recess',-.415,.204,.146,.126,.018,.217,s,.22)
    if(!far){
      for(let i=-6;i<=6;i++){
        const z=.146+i*.015
        block('steel',-.414,.221,z,.115,.009,.007,s)
      }
      for(const x of [-.478,-.414,-.35]){
        block('armor',x,.22,.146,.007,.016,.218,s,.19)
        for(const z of [.056,.236])disc('trim',x,.235,z,.004,.003,6,s)
      }
      for(const z of [.028,.264]){
        disc('steel',-.488,.213,z,.013,.145,12,s,true)
        for(const x of [-.486,-.38,-.357])disc('brass',x,.213,z,.014,.008,12,s,true)
      }
      for(const x of [-.484,-.345]){
        block('steel',x,.19,.146,.016,.025,.217,s,.24)
        for(const z of [.03,.262])disc('steel',x,.168,z,.014,.052,10,s)
      }
      grille(-.376,.213,.368,.074,.063,s)
      block('recess',.31,.069,.362,.024,.031,.11,s,.24)
      for(const z of [.337,.383])block('glass',.322,.073,z,.005,.015,.036,s)
    }
  }
}
