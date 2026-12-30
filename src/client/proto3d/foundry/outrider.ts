import * as T from 'three'
import {outriderSeat} from '../../../shared/mountgeo.ts'
import type {Design,ModuleDef} from '../../../shared/types.ts'
import type {Unit3D} from '../units3d.ts'
import type {Turret} from '../weapons3d.ts'
import {cast} from './metal.ts'
import {runner} from './outriderLegs.ts'
import {billet} from './outriderMill.ts'
import {mountCutter} from './outriderTools.ts'
import {mountProjector} from './outriderWeapons.ts'
import {outriderShield} from './lightCarriages.ts'

// A narrow spine links two transverse motor cases. Both front hip drives
// sit aft of the cutting plane. The rear pair brackets a split exchanger.
function spine(far:boolean,tool:boolean) {
  const a=billet(far)
  const {stock,rod,optic}=a
  stock('steel',[[-678,274,334,85],[-530,208,403,174],[-382,186,419,237],[-77,197,427,132],[165,183,396,146],[383,215,391,218],[519,274,351,103]],0)
  stock('armor',[[-547,202,282,129],[-373,163,272,164],[-163,172,231,111],[89,161,253,122],[296,159,261,155],[465,213,279,144],[523,259,279,79]],.13)
  stock('recess',[[-591,313,406,115],[-392,318,457,190],[-182,344,461,161],[126,299,436,189],[367,342,427,188]],0)
  // Cab set low between the two hip gearboxes. The cutter variant
  // keeps the short nose, tucked behind the retracting forearms.
  const reach=tool?0:112
  stock('steel',[[187,284,381,192],[303,264,431,219],[428,248,428,207],[547+reach,235,359,152]],.18)
  stock('armor',[[206,359,435,118],[367,364,469,152],[472,352,444,176],[574+reach,332,358,138]],.23)
  stock('recess',[[430,276,348,144],[513,265,351,153],[577+reach,261,344,115]],.145)
  stock('steel',[[402,306,374,158],[465,317,386,168],[591+reach,308,361,125]],.21)
  stock('armor',[[421,329,411,144],[491,336,407,152],[594+reach,332,364,82]],.19)
  stock('glass',[[569+reach,267,327,113],[585+reach,274,317,102]],.19)
  stock('armor',[[369,221,267,133],[519,204,268,149],[603+reach,228,274,101]],.16)
  stock('steel',[[564+reach,234,278,118],[587+reach,217,261,118],[621+reach,225,249,87]],.28)
  optic(588+reach,296,-38,23,'light')
  for(const s of [-1,1]){
    const {stock,panel,rod}=a.sides(s)
    if(!far)stock('steel',[[339,233,389,44,188],[453,234,401,62,206],[571+reach,251,336,39,145]],0)
    stock('armor',[[357,289,424,47,211],[427,288,445,74,231],[477,273,402,75,238],
      [587+reach,262,339,42,158],[634+reach,267,291,28,129]],.25)
    if(!tool){
      // Bumper cheeks kick out under the gun cradles. Keep the gap
      // under the centre lens unobstructed on a descending sightline.
      stock('steel',[[440,294,399,61,249],[648,229,369,81,224],[751,223,304,63,168],[818,254,298,37,171]],.17)
      stock('armor',[[480,328,399,68,251],[599,292,409,80,233],[749,292,359,59,191],[798,286,316,38,170]],.17)
      stock('team',[[605,323,412,81,231],[669,332,391,72,211]],.23)
      if(!far){
        stock('steel',[[555,347,413,26,151],[603,306,404,38,157],[710,312,368,28,122],[778,288,316,19,137]],.17)
        stock('recess',[[689,341,391,40,211],[752,328,362,38,193],[771,326,348,30,185]],.2)
        for(const x of [704,728,752]){
          const y=385-(x-704)*.51,z=203-(x-704)*.27
          stock('armor',[[x-7,y-18,y+6,34,z],[x+7,y-17,y+2,32,z]],0)
        }
        panel('steel',261,34,[[517,302],[570,244],[647,271],[692,344],[621,381],[564,380]])
        rod('steel',[538,296,288],[585,344,313],19,17,8)
        rod('trim',[574,338,309],[659,303,288],10,10,7)
        rod('steel',[654,308,289],[726,297,226],15,13,8)
        rod('steel',[743,305,240],[804,283,201],13,10,8)
      }
    }else stock('team',[[444,409,436,53,232],[482,385,406,59,230],[532,349,378,41,196]],.18)
    if(far)continue
    panel('steel',262,28,[[412,289],[439,251],[492,278],[533,319],[486,379],[439,366]])
    if(tool){
      rod('steel',[421,329,251],[503,327,292],18,17,8)
      rod('trim',[495,327,288],[581,304,176],9,9,8)
      rod('steel',[570,309,186],[610,284,153],13,12,8)
    }
    rod('steel',[384,427,84],[501,392,82],13,12,8)
    rod('trim',[493,396,83],[564+reach,374,91],8,7,7)
    stock('steel',[[558+reach,311,335,12,97],[591+reach,267,332,10,83]],.13)
  }
  if(!far){
    a.lathe('steel',292,30,[[570+reach,17],[590+reach,18],[594+reach,14]],10)
    a.lathe('glass',292,30,[[594+reach,12],[598+reach,10]],10)
    // The detachable belly rail sits below two inspection pans.
    stock('steel',[[-534,196,218,77],[-377,151,179,96],[-148,161,181,72],[69,157,193,59],[316,146,183,108],[485,217,241,88]],.12)
    stock('armor',[[-422,155,178,70],[-318,142,166,89],[-218,153,179,65]],.13)
    stock('armor',[[41,146,171,49],[202,138,168,72],[354,153,183,86],[428,184,225,69]],.13)
    rod('steel',[0,136,0],[0,175,0],63,72,20)
    rod('trim',[0,132,0],[0,138,0],39,39,16)
    rod('steel',[0,125,0],[0,132,0],23,25,8)
    for(const s of [-1,1]){
      rod('steel',[396,348,s*122],[552,341,s*94],12)
      rod('trim',[545,341,s*94],[585,338,s*63],6)
      rod('steel',[392,411,s*82],[393,440,s*82],11)
      rod('trim',[393,440,s*82],[393,444,s*82],6,6,6)
      rod('steel',[-356,178,s*134],[-233,177,s*116],18)
      rod('trim',[-234,177,s*116],[173,164,s*106],11)
      rod('steel',[153,164,s*106],[334,171,s*136],16)
    }
  }
  // The flanged lower race seats the shoulder bridge against the toothed rim.
  rod('steel',[0,315,0],[0,445,0],205,225,far?10:24)
  rod('recess',[0,435,0],[0,492,0],215,209,far?10:28)
  rod('steel',[0,463,0],[0,492,0],225,228,far?12:28)
  if(!far){
    rod('trim',[0,453,0],[0,464,0],218,218,24)
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8,x=216*Math.cos(a),z=216*Math.sin(a)
      rod('recess',[x,490,z],[x,496,z],6,5,6)
    }
  }
  for(const s of [-1,1]){
    const {stock,lathe,rod,vent,panel}=a.sides(s)
    stock('steel',[[-543,279,394,63,185],[-376,264,435,99,218],[-196,221,375,57,198],[87,241,359,34,169],[249,253,401,69,217],[468,256,381,52,207]],0)
    stock('armor',[[-518,288,389,33,256],[-405,235,404,51,267],[-310,273,411,46,243],[-204,302,357,18,217]],.17)
    stock('armor',[[168,307,368,46,209],[305,275,453,83,237],[402,319,432,84,228]],.14)
    stock('steel',[[331,229,297,66,249],[423,233,339,76,237],[481,254,308,42,192]],0)
    // Canted drives have a lip outside the moving hip and a separate
    // seal that stays concentric with its spherical joint.
    for(const x of [-385,385]){
      rod('steel',[x,343,154],[x,343,337],97,81,far?7:16)
      rod('recess',[x,343,284],[x,343,331],94,86,far?7:16)
      if(far)continue
      rod('trim',[x,343,305],[x,343,316],95,90,18)
      rod('steel',[x,343,317],[x,343,345],83,74,16)
      rod('steel',[x-52,248,226],[x+61,248,226],24)
      rod('trim',[x-40,245,246],[x+30,245,246],11)
    }
    // Rear deck is split over two long, independently removable cores.
    stock('steel',[[-757,253,336,61,183],[-639,226,403,91,192],[-492,239,448,106,187],[-319,315,428,78,193]],.18)
    stock('armor',[[-732,333,378,58,194],[-615,336,459,92,185],[-441,341,462,87,186],[-316,373,446,63,199]],.14)
    stock('team',[[-581,371,463,94,185],[-523,372,464,93,185]],.12)
    vent(-408,455,191,88,103)
    lathe('steel',307,184,[[-775,52],[-741,73],[-666,79]],far?7:18)
    lathe('recess',307,184,[[-786,38],[-741,43]],far?7:16)
    if(far)continue
    stock('steel',[[-745,327,381,42,187],[-680,357,428,63,188],[-608,392,459,67,188]],.15)
    stock('armor',[[-706,371,410,32,187],[-643,379,446,46,188],[-616,421,457,41,188]],.14)
    lathe('trim',307,184,[[-767,61],[-754,64]],18)
    lathe('steel',307,184,[[-775,23],[-734,35]],14)
    rod('steel',[-661,253,240],[-565,243,279],18)
    rod('trim',[-565,243,279],[-455,250,289],10)
    rod('steel',[-473,248,286],[-385,286,264],17)
    panel('steel',271,26,[[-633,311],[-567,269],[-477,308],[-481,369],[-595,383],[-631,355]])
    panel('armor',294,16,[[-613,316],[-569,284],[-505,319],[-511,356],[-598,366]])
    rod('steel',[-558,326,306],[-558,326,319],14)
    rod('trim',[-558,326,319],[-558,326,325],7,7,6)
    // Exposed power runs disappear into steel glands at each end of
    // the waist. A curved skid protects them from oblique ground hits.
    for(const y of [275,312]){
      rod('recess',[-292,y,196],[-208,y,219],21)
      rod('trim',[-212,y,219],[132,y,209],12)
      rod('steel',[109,y,210],[206,y,239],17)
      rod('recess',[-118,y,215],[-86,y,214],18)
    }
    stock('steel',[[-346,234,303,27,208],[-229,200,234,36,222],[94,212,249,18,200],[281,241,292,38,252]],.16)
    panel('armor',239,20,[[262,332],[342,290],[451,313],[460,355],[347,403],[292,395]])
    for(const x of [315,418])rod('trim',[x,351,247],[x,351,265],8,8,6)
  }
  return a.finish()
}

// The whole crosshead slews about a single point over the waist, keeping
// both weapons ahead of the pilot optics even on a reversing strafe.
function carrier(far:boolean,tool:boolean,paired:boolean) {
  const a=billet(far)
  const {stock,rod,optic,vent}=a
  rod('recess',[0,-258,0],[0,-42,0],173,173,far?10:24)
  rod('steel',[0,-106,0],[0,34,0],191,196,far?10:24)
  if(!far){
    rod('trim',[0,-157,0],[0,-98,0],179,179,24)
    rod('steel',[0,-185,0],[0,-151,0],191,193,24)
    rod('trim',[0,-43,0],[0,-32,0],199,199,24)
  }
  rod('steel',[0,-25,0],[0,31,0],233,227,far?10:26)
  stock('steel',[[-456,44,94,94],[-291,-9,123,162],[-117,-4,151,189],[51,11,103,216],[186,26,74,112]],.16)
  stock('recess',[[-505,26,97,77],[-386,27,142,136],[-178,39,186,164],[-67,54,147,146]],.15)
  if(paired&&!tool){
    // Low, slanted splinter shields around a stabilized optical bench.
    // A recess down each side admits the breech on a converging shot.
    stock('steel',[[-454,31,139,112],[-279,78,224,132],[-28,94,249,158],[157,87,241,148],
      [294,94,209,123],[383,123,188,81]],0)
    stock('armor',[[-438,91,137,88],[-332,96,204,134],[-223,107,254,156],
      [-89,154,289,153],[-14,182,262,118]],.20)
    if(!far)stock('recess',[[-246,214,269,117],[-147,196,305,115],[79,158,281,109],[318,148,204,98]])
    stock('glass',[[88,189,321,89],[151,173,297,101],[261,135,251,107],[374,131,203,79]],.18)
    stock('steel',[[-204,241,277,115],[-107,235,339,134],[61,259,346,119],[139,287,318,104]],.22)
    stock('armor',[[-185,272,302,109],[-103,299,344,125],[41,287,350,132],[151,292,326,105]],.17)
    stock('steel',[[317,111,189,88],[383,95,196,81],[419,125,174,64]],.2)
    stock('armor',[[261,103,159,102],[321,77,155,109],[441,106,142,74]],.19)
    stock('armor',[[266,211,248,95],[368,178,211,96],[434,179,194,63]],.18)
    optic(421,159,-19,25,'light')
    vent(-61,348,0,109,126)
    // The aft heat exchanger moves with the pair. Its broad cowl
    // counterbalances the long forebody, above the fixed motor pods.
    stock('steel',[[-679,62,137,147,-27],[-542,21,197,224,-39],[-381,23,187,257,-26],[-294,69,133,182]],0)
    stock('armor',[[-657,117,167,141,-43],[-571,99,219,205,-49],[-481,84,243,251,-25],[-349,101,218,208],[-301,128,185,157]],.2)
    stock('team',[[-544,181,232,220,-42],[-461,201,248,247,-21]],.2)
    if(!far){
      stock('steel',[[-638,148,178,87,-89],[-557,162,226,105,-86],[-448,197,252,89,-76],[-291,176,242,92,-45]],.16)
      vent(-448,245,-68,144,139)
      stock('steel',[[-584,147,199,36,104],[-521,169,242,49,125],[-397,174,249,58,131],[-362,193,221,45,124]],.16)
      rod('steel',[-426,238,126],[-426,258,126],47,44,13)
      rod('armor',[-426,258,126],[-426,269,126],38,36,12)
      for(const s of [-1,1]){
        const z=s*225-21
        rod('steel',[-588,111,s*193-32],[-496,117,z],18,19,9)
        rod('trim',[-510,115,z],[-386,139,z],11,10,7)
        rod('steel',[-394,139,z],[-321,108,s*161],17,15,8)
      }
    }
    for(const s of [-1,1]){
      const {stock,rod}=a.sides(s)
      stock('armor',[[-112,158,267,45,122],[9,133,314,49,132],[107,110,317,53,143],
        [255,95,251,32,121],[381,108,184,21,98]],.213)
      stock('team',[[23,253,319,45,140],[103,256,324,48,137],[155,256,303,33,132]],.15)
      if(far)continue
      rod('steel',[99,318,102],[321,223,104],11,9,8)
      rod('steel',[334,191,96],[392,180,83],9,8,7)
      rod('steel',[-171,231,123],[-99,263,172],14,13,8)
      rod('trim',[-111,261,166],[-19,261,172],9,8,8)
      rod('steel',[-104,178,147],[26,151,176],11,10,8)
      for(const x of [-77,69])rod('trim',[x,197,158],[x,197,186],11,10,6)
    }
    if(!far){
      rod('steel',[113,321,0],[346,225,0],9,7,8)
      rod('steel',[-279,197,34],[-279,253,34],30,29,10)
      rod('armor',[-279,249,34],[-279,266,34],25,23,10)
      rod('steel',[-312,185,-69],[-315,252,-69],16,15,8)
      rod('steel',[-315,248,-69],[-367,431,-69],6,2,7)
      a.lathe('glass',162,29,[[414,16],[432,13]],10)
    }
  }
  if(paired&&tool){
    // The cutter shoulders need a narrower central sight.
    const h=47
    stock('steel',[[-464,28,134,112],[-248,71,151+h,136],[-126,42,174+h,121],[71,44,178+h,128],[255,67,114+h,83]],.14)
    stock('armor',[[-414,107,148,104],[-309,137,166+h,116],[-167,155,194+h,145],[-48,160,186+h,119]],.13)
    stock('team',[[-220,148+h,189+h,142],[-169,157+h,198+h,148]],.14)
    stock('steel',[[-177,154+h,206+h,98],[-85,166+h,243+h,103],[109,143+h,238+h,87],[204,130+h,189+h,73]],.15)
    stock('steel',[[-94,208+h,249+h,88],[2,191+h,259+h,104],[123,173+h,231+h,87],[279,156+h,172+h,56]],.13)
    stock('recess',[[94,101+h,184+h,73],[183,85+h,168+h,77],[244,97+h,157+h,53]],.2)
    optic(245,126+h,-13,33)
    vent(-36,255+h,0,78,105)
    if(!far){
      optic(245,119+h,33,14,'light')
      stock('steel',[[91,132+h,208+h,64],[192,143+h,211+h,85],[285,143+h,174+h,54]],.13)
      stock('armor',[[103,208+h,234+h,43],[155,186+h,223+h,61],[254,157+h,192+h,49]],.14)
      for(const s of [-1,1]){
        const {stock}=a.sides(s)
        stock('steel',[[-144,157+h,219+h,20,69],[-61,205+h,245+h,27,85],[61,183+h,244+h,23,80],[155,133+h,214+h,21,74]],.14)
        rod('trim',[-66,228+h,s*88],[101,205+h,s*84],7)
      }
      rod('steel',[-284,168,0],[-284,194+h,0],33)
      rod('trim',[-284,193+h,0],[-284,201+h,0],28,24)
    }
  }
  for(const s of [-1,1]){
    const {stock,rod,panel,vent}=a.sides(s)
    if(paired){
      if(tool){
        stock('steel',[[-283,78,136,41,159],[-132,71,208,57,212],[20,41,213,78,274],[196,71,180,67,264],[341,102,167,32,261]],.16)
        stock('armor',[[-250,118,183,37,181],[-181,127,229,63,208],[-80,101,201,79,234],[51,115,156,48,274]],.13)
      }else{
        stock('steel',[[-200,22,95,49,183],[-95,12,123,124,234],[27,18,113,172,327],[153,16,78,165,376],[237,24,65,78,382]],.17)
        stock('armor',[[-238,42,121,41,159],[-128,61,152,86,204],[-21,68,154,79,241],[147,48,89,63,311]],.17)
        stock('armor',[[-145,38,72,52,245],[-16,13,83,74,387],[83,32,76,66,458]],.13)
        rod('steel',[158,7,402],[158,82,402],87,87,far?9:20)
      }
    }else{
      // A single central receiver is flanked by two sloped heat sinks.
      // Open space behind the chamber accepts the raised breech.
      stock('steel',[[-401,27,95,61,173],[-328,11,177,82,194],[-77,17,196,104,217],[91,29,169,99,218],[257,57,116,61,205]],.16)
      stock('armor',[[-364,108,173,47,174],[-282,125,213,72,201],[-92,97,223,85,213],[46,89,189,72,241],[123,103,144,36,241]],.14)
      stock('team',[[-242,179,218,79,203],[-192,176,222,81,207]],.14)
      vent(-127,222,211,81,96)
      if(!far){
        panel('steel',272,35,[[-277,81],[-166,34],[-31,56],[52,119],[-113,159],[-249,138]])
        panel('armor',303,18,[[-246,86],[-175,51],[-42,63],[13,115],[-123,144],[-226,132]])
        panel('recess',316,11,[[-202,94],[-149,67],[-54,81],[-82,114],[-196,117]])
        for(let i=0;i<4;i++){
          const x=-187+i*29
          panel('steel',326,8,[[x,89],[x+8,86],[x+13,110],[x+5,112]])
        }
        rod('steel',[-16,99,313],[-16,99,330],12)
        rod('trim',[-16,99,330],[-16,99,335],7,7,6)
      }
    }
    if(far)continue
    rod('steel',[-349,73,109],[-322,94,163],20)
    rod('trim',[-328,93,154],[-184,116,207],11)
    rod('steel',[-198,115,202],[-84,104,222],18)
    if(paired&&!tool){
      rod('steel',[62,34,348],[148,32,493],21)
      rod('trim',[138,29,480],[177,34,503],12)
      rod('recess',[158,61,402],[158,83,402],92,85,22)
      rod('trim',[158,83,402],[158,90,402],78,78,22)
    }
  }
  return a.finish()
}

// Draw the horn and its bearing in trunnion coordinates so the second
// station can train independently on the same rotating crosshead.
function fork(far:boolean,tool:boolean,x:number,y:number,z:number) {
  const a=billet(far)
  for(const s of [-1,1]){
    const {panel,rod}=a.sides(s)
    panel('steel',128,43,[[-163,-118],[-76,-196],[39,-134],[62,-31],[27,46],[-37,59],[-121,8]],.12)
    panel('armor',161,27,[[-128,-102],[-66,-141],[1,-117],[37,-32],[-37,2],[-106,-36]],.11)
    rod('recess',[0,0,137],[0,0,176],62,67,far?8:18)
    rod('steel',[0,0,171],[0,0,197],57,49,far?8:18)
    if(far)continue
    rod('trim',[0,0,197],[0,0,201],38,36,18)
    rod('steel',[0,0,201],[0,0,209],26,22,10)
    rod('recess',[0,0,208],[0,0,211],12,12,8)
    rod('steel',[-97,-88,172],[-73,-78,201],16)
    rod('trim',[-77,-80,198],[-37,-39,206],8)
    rod('steel',[-41,-42,206],[-23,-31,186],13)
  }
  a.stock('steel',[[-178,-181,-125,96],[-114,-202,-121,156],[-36,-186,-133,161],[28,-180,-140,133]],.18)
  if(!tool)a.rod('steel',[0,-194,0],[0,-163,0],81,74,far?9:18)
  const cheek=a.finish()
  cheek.position.set(x,y,z)
  return cheek
}

export function outrider(design:Design,team:0|1,far:boolean,mods:ModuleDef[],shot:(m:ModuleDef)=>Turret['shot'],
  shadow:(l:number,w:number,base?:T.Group)=>T.Mesh):Unit3D {
  const L=2,W=2,S=2
  const root=new T.Group(),base=new T.Group(),body=new T.Group()
  root.name='foundry'
  root.add(body,base)
  let tris=0
  function bake(key:string,source:T.Group,parent:T.Group){
    const mesh=cast(source,team,far,key,team?0x786754:0x4f626c)!
    mesh.name=key
    parent.add(mesh)
    tris+=mesh.geometry.index!.count/3
  }
  const animate=runner(base,far,bake)
  bake('hull',spine(far,mods.some(m=>m.projectile==='melee')),body)
  root.add(shadow(L,W,base))
  const paired=mods.filter(m=>m.kind==='weapon').length>1
  const turrets:Turret[]=[]
  for(const [i,mod] of mods.entries()){
    const yaw=new T.Group(),pitch=new T.Group(),recoil=new T.Group()
    body.add(yaw);yaw.add(pitch);pitch.add(recoil)
    const t:Turret={yaw,pitch,recoil,heat:0,feed:0,charge:0,spinV:0,idleSpin:0,
      shot:shot(mod),fixed:false,rate:mod.cooldown??1,r:.184,tris:0,muzzles:[]}
    turrets.push(t)
    if(mod.kind!=='weapon')continue
    const start=tris,tool=mod.projectile==='melee'
    const {x,y:z}=outriderSeat(tool,paired?(i===0?-1:1):0)
    const y=tool?.182:.257
    const saddle=new T.Group()
    if(i===0){
      yaw.position.y=.519
      saddle.add(outriderShield(carrier(far,tool,paired),far,tool,paired))
    }else{
      t.host=0
      turrets[0].yaw.add(yaw)
      if(tool)t.coupled=true
      else t.roofRing=true
    }
    if(t.roofRing)yaw.position.set(x,y,z)
    else pitch.position.set(x,y,z)
    // Let the cutters swing between the runners. Guns ride above
    // their path and keep the entire slewing circle.
    if(tool && !i)t.sweep=[-.438,.438]
    if(!tool)t.depression=()=>.292
    saddle.add(fork(far,tool,pitch.position.x,pitch.position.y,pitch.position.z))
    bake('bearing'+i,saddle,yaw)
    if(tool)mountCutter(mod.id,t,i,far,bake)
    else mountProjector(mod.id,t,i,far,bake)
    t.tris=tris-start
  }
  return {root,body,design,team,turrets,L,W,S,tris,radius:1.3,flying:false,animate}
}
