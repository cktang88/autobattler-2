import {MathUtils,Mesh} from 'three'
import {buildGun} from './guns.ts'
import type {Battery} from './fieldBattery.ts'
import {strikerRotary} from './strikerRotary.ts'
import {strikerDrive} from './strikerDrive.ts'
import {strikerFeed} from './lightCarriages.ts'
import {billet} from './outriderMill.ts'

// A narrow central torsion box joins the hips. The front pair flanks the
// rangefinder in the prow. The rear pair pulls against the flywheel case.
function fuselage(far:boolean){
  const a=billet(far)
  const {stock,rod,optic}=a
  stock('steel',[[-1291,471,612,127],[-1044,356,688,236],[-756,299,672,318],[-505,339,659,246],[-88,381,642,193],[299,368,651,151],[581,351,630,242],[854,406,577,106]],.19)
  stock('armor',[[-901,304,388,186],[-697,275,398,268],[-252,301,389,231],[232,342,423,167],[657,336,447,226],[869,393,465,94]],.16)
  stock('recess',[[211,473,637,161],[504,417,636,235],[782,436,586,189],[1038,457,538,74]],.15)
  stock('steel',[[419,567,631,217],[659,524,672,241],[864,505,607,172],[1076,478,536,63]],.13)
  stock('armor',[[292,558,646,157],[541,571,686,199],[757,568,662,171],[916,528,604,104]],.14)
  stock('armor',[[894,529,611,107],[1027,501,564,86],[1111,509,527,51]],.13)
  stock('armor',[[817,392,469,151],[989,394,445,101],[1093,456,468,56]],.13)
  optic(1078,488,0,32,'heat')
  for(const x of [611,-756]){
    rod('steel',[x,523,-302],[x,523,302],122,122,far?9:22)
    for(const s of [-1,1]){
      const {rod,stock}=a.sides(s)
      rod('recess',[x,523,211],[x,523,272],147,126,far?10:20)
      stock('armor',[[x-137,446,596,49,219],[x-58,409,655,61,235],[x+51,429,641,61,231],[x+123,511,553,27,213]],.19)
      if(far)continue
      rod('steel',[x,523,251],[x,523,289],129,108,18)
      rod('trim',[x,523,281],[x,523,288],112,111,18)
      for(const dx of [-99,99])rod('steel',[x+dx,471,219],[x+dx,467,267],18)
    }
  }
  for(const s of [-1,1]){
    const {stock,panel,rod,lathe,optic}=a.sides(s)
    stock('steel',[[-1256,371,547,66,137],[-1068,365,604,129,223],[-871,373,589,94,224]],.17)
    stock('armor',[[-1317,561,626,31,161],[-1129,532,711,87,229],[-962,526,697,103,247],[-871,524,638,42,211]],.14)
    stock('armor',[[701,441,538,56,172],[833,448,577,57,196],[1029,423,504,46,143],[1131,439,463,17,105]],.14)
    optic(1055,479,117,29,'glass')
    lathe('steel',531,161,[[-1327,63],[-1144,94],[-968,77]],far?9:20)
    lathe('recess',531,161,[[-1174,46],[-1331,51],[-1335,33],[-1287,27]],far?8:18)
    if(far)continue
    lathe('trim',531,161,[[-1333,63],[-1318,67]],20)
    lathe('recess',531,161,[[-1342,45],[-1314,38]],18)
    panel('steel',192,43,[[-546,542],[-388,392],[-102,377],[208,415],[315,519],[112,613],[-348,608]])
    panel('armor',211,39,[[-475,534],[-364,433],[-107,411],[59,445],[147,526],[-97,568],[-361,571]])
    panel('recess',243,15,[[-403,522],[-350,464],[-209,457],[-178,497],[-236,543],[-374,548]])
    for(let i=0;i<5;i++){
      const x=-353+i*32
      rod('steel',[x,487,258],[x+18,534,263],11,11,8)
    }
    rod('steel',[122,478,201],[379,474,197],29,25)
    rod('trim',[337,474,198],[515,488,205],14)
    rod('steel',[812,487,211],[951,469,186],19)
    rod('trim',[934,471,189],[1028,462,157],9)
    stock('team',[[824,556,646,38,84],[896,548,615,36,71]],.14)
    stock('recess',[[-1201,616,689,53,197],[-1113,644,711,59,217],[-987,642,708,55,248]],.13)
    for(let j=0;j<5;j++){
      const x=-1169+j*35,z=208+j*8
      stock('steel',[[x,681,704,56,z],[x+19,689,721,56,z+2]],.12)
    }
  }
  // The ring gear sits in a lowered well between the hip beams. Two
  // boxed gussets take the overturning load into the torsion box.
  rod('steel',[-201,526,0],[-201,713,0],338,295,far?16:32)
  rod('recess',[-201,709,0],[-201,765,0],287,281,far?16:32)
  for(const sign of [-1,1]){
    const {stock,panel,rod}=a.sides(sign)
    stock('steel',[[-633,519,638,50,154],[-436,462,676,89,218],[-135,451,694,96,241],[144,486,638,82,195],[362,573,618,55,145]],.16)
    stock('armor',[[-584,597,665,36,168],[-391,551,715,82,232],[-157,559,723,81,248],[87,583,696,65,211],[302,606,651,31,161]],.17)
    if(far)continue
    panel('carbide',303,18,[[-386,592],[-294,538],[-128,542],[-54,599],[-88,663],[-343,659]])
    panel('armor',318,17,[[-359,601],[-284,566],[-167,568],[-85,609],[-108,642],[-330,642]])
    for(const x of [-318,-136])rod('titanium',[x,608,334],[x,608,342],14,12,8)
    rod('blued',[32,560,244],[239,532,187],29,25,14)
    rod('machined',[230,534,191],[388,512,166],14,14,12)
    stock('steel',[[327,473,544,55,135],[403,466,570,71,157],[459,516,557,31,184]],.12)
  }
  if(!far){
    stock('steel',[[-759,280,334,164],[-649,257,314,179],[-209,274,333,133],[216,316,389,129],[621,323,375,99]],.15)
    for(const s of [-1,1]){
      const {stock,rod}=a.sides(s)
      stock('recess',[[-651,253,293,42,89],[-234,271,332,52,71],[157,302,365,31,77]],.14)
      rod('steel',[-612,262,87],[-274,279,71],28)
      rod('trim',[-288,278,71],[86,305,76],17)
      stock('steel',[[-489,268,303,40,154],[-177,293,367,56,172],[51,309,383,29,151]],.16)
    }
    rod('blued',[-201,704,0],[-201,721,0],311,306,38)
    stock('steel',[[443,648,675,72],[566,658,703,83],[759,627,678,67]],.14)
    stock('recess',[[501,679,699,58],[583,683,709,65],[694,659,696,56]],.13)
  }
  return a.finish()
}

const ring=.781,axis=.359
// Each fork turns as a unit on a thin toe bearing. The cheeks are
// separated by a full breech width, even at the foot of the triangle.
// The pins stop inside the side bosses, leaving the shaft and feed clear.
function yoke(far:boolean,outboard:number){
  const a=billet(far)
  const {rod}=a
  rod('blued',[0,-315,0],[0,-285,0],203,215,far?14:28)
  rod('steel',[0,-290,0],[0,-271,0],215,203,far?14:28)
  for(const s of [-1,1]){
    const {rod,stock,panel}=a.sides(s)
    stock('steel',[[-174,-290,-271,39,152],[-79,-303,-263,116,178],[81,-302,-266,119,178],[196,-285,-268,41,154]],.17)
    stock('steel',[[-191,-276,-237,26,254],[-141,-294,-125,41,252],[-51,-299,58,44,254],
      [18,-274,79,44,255],[106,-279,3,41,253],[223,-236,-182,24,249]],.18)
    stock('armor',[[-101,-221,-35,16,298],[-31,-249,11,25,302],
      [49,-246,39,26,302],[129,-216,-53,21,295],[196,-198,-161,14,278]],.19)
    rod('steel',[0,0,146],[0,0,306],69,86,far?9:24)
    rod('blued',[0,0,288],[0,0,319],87,74,far?10:24)
    // A flush cap faces the sight. Put the oil line and inspection
    // hatch on the service side, outside the convergence envelope.
    if (outboard && outboard!==s)continue
    if(far)continue
    // The cap comes off from outside the yoke without lifting the gun.
    rod('machined',[0,0,315],[0,0,337],67,62,22)
    rod('blued',[0,0,336],[0,0,343],55,51,18)
    rod('steel',[0,0,342],[0,0,351],33,28,6)
    rod('recess',[0,0,350],[0,0,353],16,16,6)
    panel('blued',320,9,[[-65,-204],[-44,-108],[39,-86],[125,-185],[82,-209]])
    panel('steel',329,8,[[-48,-192],[-34,-131],[35,-109],[99,-177],[72,-196]])
    for(const x of [-26,51])rod('titanium',[x,-164,335],[x,-164,344],10,9,7)
    // An oil return line terminates at the rear reduction box.
    rod('blued',[-143,-221,298],[-54,-29,294],20,16,10)
    rod('titanium',[-121,-174,297],[-84,-93,295],20,18,12)
    rod('steel',[-155,-224,251],[-155,-224,318],33,29,14)
    rod('trim',[-155,-224,317],[-155,-224,323],16,13,8)
    stock('team',[[115,-198,-102,24,295],[133,-197,-125,21,294]],.16)
  }
  return a.finish()
}

function bridge(far:boolean,twin:boolean){
  const a=billet(far)
  const {stock,rod,optic}=a
  // A low transverse beam ties the two floating bearings into a single
  // azimuth ring. Keep its upper face below the moving fork's shoe.
  const span=twin?633:393
  rod('blued',[0,-37,0],[0,22,0],295,338,far?14:32)
  if(!far)rod('titanium',[0,-43,0],[0,-37,0],291,295,32)
  stock('blued',[[-382,7,33,span-201],[-231,-13,43,span-63],
    [-46,-19,44,span+86],[127,-11,44,span+77],[263,1,41,span-83],[329,21,36,span-176]],.14)
  for(const sign of [-1,1]){
    const {stock,rod}=a.sides(sign)
    const p=twin?507:0
    if(twin || sign>0)rod('recess',[0,33,p],[0,44,p],224,215,far?12:28)
    stock('steel',[[-694,94,223,73,270],[-523,64,194,88,253],
      [-373,16,108,65,184],[-278,5,43,51,139]],.14)
    if(far)continue
    stock('blued',[[-235,-2,32,18,span-41],[-57,-17,35,19,span+83],
      [104,-9,32,24,span+85],[252,9,31,12,span-47]],.12)
    rod('machined',[-172,-3,span],[-42,-5,span+92],9)
    rod('steel',[-116,0,span+42],[-63,-3,span+77],13,12)
    const z=twin?328:136
    stock('composite',[[174,34,48,17,z],[211,36,56,34,z],[298,29,47,37,z-39],[318,26,37,17,z-54]],.19)
    stock('steel',[[205,44,53,14,z],[227,42,56,12,z-8],[291,38,49,9,z-39]],.19)
  }
  if(twin){
    // Neck the sight between the two moving inner cheeks. Its feed
    // trunk widens aft of the pins into a pair of induction throats.
    stock('steel',[[-318,19,121,133],[-199,7,139,146],[129,9,158,124],
      [271,29,164,145],[419,124,181,113]],.18)
    stock('steel',[[-811,115,239,64],[-571,38,329,206],[-312,81,427,142],
      [-96,112,421,121],[162,113,417,127],[426,138,329,139],[650,157,226,44]],.17)
    stock('armor',[[-662,239,334,108],[-536,266,399,151],[-276,309,468,141],[-117,333,472,128]],.14)
    stock('armor',[[-109,323,473,128],[159,284,426,126],[398,255,380,141],[615,243,299,52]],.14)
    stock('steel',[[309,202,303,149],[540,173,291,95],[665,176,264,48]],.14)
    stock('armor',[[543,257,324,94],[600,244,299,74],[679,239,254,44]],.13)
    stock('recess',[[557,149,236,74],[630,141,235,57],[682,174,227,47]],.13)
    optic(657,203,-19,28,'light')
    // Twin induction throats behind the fire-control blister. The
    // shallow radiant fins sit below the armoured lips of the ducts.
    stock('team',[[81,407,449,129],[166,397,433,127]],.13)
    stock('steel',[[18,412,465,91],[171,393,466,108],[366,357,427,79],[471,334,388,48]],.12)
    stock('recess',[[75,457,471,61],[166,448,475,63],[315,402,447,41],[419,383,405,28]],.16)
    for(const sign of [-1,1]){
      const {stock,rod,vent}=a.sides(sign)
      stock('steel',[[-578,347,389,69,81],[-466,389,457,76,98],[-293,419,487,87,98],[-138,409,502,76,102]],.13)
      stock('recess',[[-494,413,457,39,86],[-299,444,498,67,99],[-155,457,513,58,102]],.16)
      if(!far){
        vent(-236,505,102,111,97)
        for(let j=0;j<4;j++){
          const x=-456+j*47
          stock('steel',[[x,425+j*9,477+j*8,48,93],[x+14,436+j*9,483+j*8,48,93]],.11)
        }
        stock('armor',[[-482,391,463,13,139],[-307,413,504,19,173],[-149,430,517,13,173]],.16)
        rod('steel',[-99,457,153],[47,448,148],16)
        rod('trim',[39,448,148],[166,429,137],8)
        rod('steel',[175,419,86],[338,393,63],14)
        rod('trim',[323,396,66],[452,366,49],8)
      }
    }
    if(!far)optic(669,202,23,17,'glass')
  }
  for(const side of [-1,1]){
    const {stock,rod,lathe,optic,panel}=a.sides(side)
    if(!twin){
      stock('armor',[[-402,74,228,41,374],[-256,31,345,71,409],[-167,32,381,105,463],
        [149,38,307,123,481],[328,42,264,91,423],[464,87,227,62,402],[513,132,193,43,389]],.15)
      optic(492,183,411,61,side>0?'glass':'light')
      if(!far){
        // Only the single mount has room for outboard feed access.
        // A removable hatch opens between the cooler and the scanner.
        panel('blued',557,37,[[-191,173],[-141,131],[111,138],[161,173],[137,276],[-135,334],[-184,286]])
        panel('armor',591,17,[[-154,183],[-111,151],[84,155],[129,179],[106,253],[-123,301],[-154,266]])
        panel('recess',607,9,[[-99,224],[-72,183],[61,178],[72,229],[-93,267]])
        for(let i=0;i<4;i++){
          const x=-74+i*37
          rod('titanium',[x,196,619],[x+17,248-i*7,619],9,9,7)
        }
        for(const x of [-121,89])rod('titanium',[x,173,605],[x,173,618],12,10,8)
        // Rake an access seam back from the scout optic to the hatch.
        // Its transverse adjuster sits in a recessed, replaceable shoe.
        stock('blued',[[172,94,157,24,576],[246,61,234,23,539],
          [379,94,216,24,485],[467,126,174,16,450]],.21)
        stock('steel',[[202,96,137,18,579],[248,74,202,19,555],
          [386,111,181,18,499],[446,143,165,14,468]],.21)
        rod('blued',[323,147,478],[323,147,548],55,50,18)
        rod('machined',[323,147,546],[323,147,557],42,36,16)
        rod('steel',[323,147,556],[323,147,563],27,26,8)
        rod('recess',[323,147,562],[323,147,566],12,11,6)
        rod('steel',[178,103,583],[276,145,549],18,15,10)
        rod('machined',[232,126,566],[286,151,544],10,9,9)
        rod('blued',[247,232,546],[408,214,477],12,9,10)
        rod('trim',[258,232,543],[302,227,525],11,11,9)
        stock('composite',[[-175,331,377,94,439],[-86,342,373,97,442],[131,279,319,107,455],[233,244,299,78,429]],.15)
        stock('steel',[[-123,353,373,81,439],[-91,352,381,82,438],[114,298,331,81,447],[186,273,303,57,439]],.16)
        stock('team',[[-17,326,364,82,444],[26,309,354,82,445]],.15)
        for(const z of [395,499])rod('titanium',[-128,372,z],[115,315,z],9)
      }
    }
    // High-capacity cassette follows the bearing, behind the gun and
    // outside the recoiling breech. Its ribs turn into the return chute.
    const p=twin?594:418
    stock('steel',[[-853,161,297,71,p],[-737,84,345,127,p],[-589,99,289,143,p],[-367,103,223,76,p-57]],.18)
    stock('armor',[[-922,199,274,38,p-41],[-808,206,418,91,p],[-677,264,447,142,p+33],[-573,223,364,134,p+34]],.14)
    stock('team',[[-775,306,436,117,p+14],[-727,323,448,132,p+27]],.15)
    lathe('steel',213,p,[[-889,61],[-816,104],[-661,87]],far?7:16)
    if(far)continue
    // A curved, armored feed tunnel runs under the pitch pin. The
    // flex links stay clear of the receiver as the second gun toes in.
    const q=twin?674:454
    stock('blued',[[-614,129,318,71,p],[-513,131,299,69,q],[-416,134,253,64,q],[-341,98,173,42,q-47]],.19)
    for(let j=0;j<4;j++){
      const x=-562+j*42,h=326-j*17,z=q+(p-q)*(.65-.16*j)
      stock('steel',[[x,177,h,77,z],[x+16,165,h-7,78,z-3]],.15)
    }
    lathe('recess',213,p,[[-883,54],[-899,51],[-901,39],[-862,34]],16)
    stock('steel',[[-802,392,425,56,p],[-697,421,454,86,p+23],[-573,343,379,61,p+27]],.16)
    rod('steel',[-417,125,322],[-342,86,312],21)
    rod('trim',[-356,96,314],[-263,31,287],13)
    rod('steel',[-639,136,p-68],[-489,128,p-116],36)
    rod('steel',[-529,129,p-102],[-313,117,311],29)
    rod('trim',[-476,139,p-111],[-397,134,p-149],27)
  }
  return a.finish()
}

// The auxiliary stores live aft on the bridge. A short breech leaves
// room for the live charge and the extractor below a raised barrel.
// Fit only the fixed receiver and its action to this bay. Keep the
// whole recoiling slide, including the bore locators, at full reach.
function shortBreech(id:string,far:boolean,side:number){
  const gun=buildGun(id,0,far,'striker',side)
  const scale=id==='lightrail'?.31:id==='mortar'?.39:.37
  for(const part of gun.children){
    if(!(part instanceof Mesh) && part.name!=='action')continue
    part.scale.x*=scale
    part.position.x*=scale
    if(part.userData.machine?.[0]===4)part.userData.machine[1]*=scale
  }
  return gun
}

function jacket(far:boolean,id:string,side:number) {
  const a=billet(far)
  const {stock,rod,lathe}=a.sides(side)
  const paired=id==='twin30', end=id==='mortar'?371:paired?741:861
  const z=paired?158:151
  stock('steel',[[-162,-61,42,36,z-58],[-98,-97,97,43,z-29],[194,-98,84,40,z],
    [end*.73,-66,32,37,z],[end,-43,11,24,z-24]],.16)
  stock('armor',[[-117,41,109,38,z],[159,11,127,39,z+8],[end*.7,-7,91,41,z-4],[end,-14,24,23,z-26]],.15)
  stock('armor',[[-164,52,93,64,8],[-111,67,189,127,21],[-8,89,183,128,36],[76,91,137,112,43]],.15)
  stock('team',[[-87,126,193,132,31],[-41,131,189,132,36]],.14)
  if(!far){
    stock('steel',[[-122,126,181,39,14],[-36,82,167,59,37],[99,98,121,51,43]],.15)
    rod('steel',[124,21,z+31],[end*.66,11,z+31],14)
    rod('trim',[end*.64,11,z+31],[end*.9,-4,z-3],9)
    lathe('steel',-87,z-24,[[189,19],[end*.77,18]],12)
    lathe('trim',-87,z-24,[[end*.77,12],[end*.91,9]],10)
    for(let j=0;j<4;j++){
      const u=212+j*(end-193)*.123
      stock('steel',[[u,87-j*6,113-j*7,24,z+14],[u+15,78-j*6,111-j*7,26,z+13]],.11)
    }
  }
  return a.finish()
}

export function striker(far:boolean,twin:boolean):Battery {
  return {hull:fuselage(far),gear:strikerDrive,ring,axis,
    deck(offset){
      const deck=strikerFeed(bridge(far,twin),far,twin)
      // The primary fork shares the bridge draw. Its partner has an
      // independent yaw joint and carries a matching fork of its own.
      const lead=yoke(far,twin?-1:0)
      lead.position.set(0,axis,-offset)
      deck.add(lead)
      return deck
    },
    depression:c=>.171-.021*MathUtils.smoothstep(c,.4,.90),convergence:.381,
    finish:[0x617684,0x7e6a5d],
    fit(id,side){
      const bearing=twin && side>0 ? yoke(far,1) : undefined
      if(id==='minigun')return {length:1.49,breadth:.768,weapon:strikerRotary(far,side),yoke:bearing}
      if(id==='mlrs')return {length:1.382,breadth:.856}
      const length=id==='mortar'?.976:id==='lightrail'?1.971:1.382
      return {length,breadth:id==='twin30'?.674:.768,guard:jacket(far,id,side),
        weapon:shortBreech(id,far,side),yoke:bearing}
    }}
}
