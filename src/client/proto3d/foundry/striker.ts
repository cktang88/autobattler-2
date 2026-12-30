import {MathUtils} from 'three'
import type {Battery} from './fieldBattery.ts'
import {strikerDrive} from './strikerDrive.ts'
import {strikerFeed} from './lightCarriages.ts'
import {billet,type Carving} from './outriderMill.ts'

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
  rod('steel',[-201,572,0],[-201,718,0],286,327,far?12:32)
  rod('armor',[-201,667,0],[-201,739,0],339,311,far?12:32)
  rod('recess',[-201,732,0],[-201,799,0],303,292,far?12:32)
  if(!far){
    stock('steel',[[-759,280,334,164],[-649,257,314,179],[-209,274,333,133],[216,316,389,129],[621,323,375,99]],.15)
    for(const s of [-1,1]){
      const {stock,rod}=a.sides(s)
      stock('recess',[[-651,253,293,42,89],[-234,271,332,52,71],[157,302,365,31,77]],.14)
      rod('steel',[-612,262,87],[-274,279,71],28)
      rod('trim',[-288,278,71],[86,305,76],17)
      stock('steel',[[-489,268,303,40,154],[-177,293,367,56,172],[51,309,383,29,151]],.16)
    }
    rod('trim',[-201,744,0],[-201,759,0],305,302,32)
    stock('steel',[[443,648,675,72],[566,658,703,83],[759,627,678,67]],.14)
    stock('recess',[[501,679,699,58],[583,683,709,65],[694,659,696,56]],.13)
  }
  return a.finish()
}

const ring=.781,axis=.359
function yoke(a:Carving,center:number){
  const {stock,far}=a
  for(const sign of [-1,1]){
    const z=center+sign*199
    stock('steel',[[-243,52,172,39,z-sign*57],[-146,44,299,56,z-sign*37],[-38,68,409,47,z],[61,116,392,39,z],[179,91,204,17,z-sign*29]],.17)
    stock('armor',[[-181,142,224,33,z],[-69,197,375,37,z+sign*27],[38,261,349,31,z+sign*21],[102,212,249,16,z]],.16)
    const {rod}=a.sides(sign),u=center*sign
    // Short cross-pins clear the inboard rotor at full toe-in.
    rod('steel',[0,359,u+158],[0,359,u+227],77,81,far?8:20)
    if(far)continue
    rod('recess',[0,359,u+215],[0,359,u+242],81,72,20)
    rod('trim',[0,359,u+239],[0,359,u+249],61,58,18)
    rod('steel',[0,359,u+248],[0,359,u+259],43,39,14)
    rod('recess',[0,359,u+259],[0,359,u+264],21,18,8)
    rod('steel',[-197,176,u+177],[-166,264,u+222],24)
    rod('trim',[-172,252,u+217],[-53,356,u+234],12)
  }
}

function bridge(far:boolean,twin:boolean){
  const a=billet(far)
  const {stock,rod,optic}=a
  // The bridge turns in a wide race under the paired feeds. A tapered
  // optical housing keeps the adjacent tube clear at maximum toe-in.
  rod('recess',[0,-68,0],[0,64,0],263,273,far?12:26)
  rod('steel',[0,-42,0],[0,14,0],303,312,far?12:30)
  if(!far)rod('trim',[0,-13,0],[0,-4,0],314,314,30)
  rod('steel',[0,-24,0],[0,61,0],289,308,far?12:28)
  stock('steel',[[-591,38,102,119],[-403,-36,157,216],[-197,-14,189,293],[58,7,159,358],[259,47,114,183]],.18)
  if(twin){
    stock('steel',[[-811,115,239,64],[-571,38,329,206],[-254,81,427,232],[162,113,417,219],[426,138,329,147],[650,157,226,44]],.17)
    stock('armor',[[-662,239,334,108],[-536,266,399,151],[-276,309,468,203],[-117,333,472,202]],.14)
    stock('armor',[[-109,323,473,202],[159,284,426,222],[398,255,380,161],[615,243,299,52]],.14)
    stock('steel',[[309,202,303,149],[540,173,291,95],[665,176,264,48]],.14)
    stock('armor',[[543,257,324,94],[600,244,299,74],[679,239,254,44]],.13)
    stock('recess',[[557,149,236,74],[630,141,235,57],[682,174,227,47]],.13)
    optic(657,203,-19,28,'light')
    // Twin induction throats behind the fire-control blister. The
    // shallow radiant fins sit below the armoured lips of the ducts.
    stock('team',[[81,407,449,199],[166,397,433,187]],.13)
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
  }else yoke(a,0)
  for(const side of [-1,1]){
    const {stock,rod,lathe,optic}=a.sides(side)
    const slot=twin?507:0
    if(twin)yoke(a,slot*side)
    stock('steel',[[-362,25,119,61,275],[-176,28,174,237,428],[41,21,202,244,399],[204,44,129,77,348]],.18)
    if(!twin){
      stock('armor',[[-394,77,213,61,308],[-167,113,381,129,437],[149,119,307,153,455],[516,112,214,46,389]],.15)
      optic(416,212,411,67,side>0?'glass':'light')
    }
    // High-capacity cassette follows the bearing, behind the gun and
    // outside the recoiling breech. Its ribs turn into the return chute.
    const p=twin?594:418
    stock('steel',[[-853,161,297,71,p],[-737,84,345,127,p],[-589,99,289,143,p],[-367,103,223,76,p-57]],.18)
    stock('armor',[[-922,199,274,38,p-41],[-808,206,418,91,p],[-677,264,447,142,p+33],[-573,223,364,134,p+34]],.14)
    stock('team',[[-775,306,436,117,p+14],[-727,323,448,132,p+27]],.15)
    lathe('steel',213,p,[[-889,61],[-816,104],[-661,87]],far?7:16)
    if(far)continue
    lathe('recess',213,p,[[-883,54],[-899,51],[-901,39],[-862,34]],16)
    stock('steel',[[-802,392,425,56,p],[-697,421,454,86,p+23],[-573,343,379,61,p+27]],.16)
    rod('steel',[-417,168,322],[-71,134,408],21)
    rod('trim',[-87,135,401],[159,119,423],13)
    rod('steel',[-639,136,p-68],[-489,128,p-116],36)
    rod('steel',[-529,129,p-102],[-209,117,302],29)
    rod('trim',[-476,139,p-111],[-397,134,p-149],27)
  }
  return a.finish()
}

// Each loadout has its own sloping cheek. The shroud ends behind the
// exposed release channel and never rotates with the barrel cluster.
function fork(far:boolean,id:string,side:number) {
  const a=billet(far)
  const {stock,rod,lathe}=a.sides(side)
  const rotary=id==='minigun',mort=id==='mortar',paired=id==='twin30'
  const end=mort?393:paired?741:rotary?632:861
  const z=paired?171:156
  stock('steel',[[-359,-73,28,46,z-71],[-111,-97,97,51,z-29],[194,-98,84,45,z],[end*.73,-66,32,41,z],[end,-43,11,24,z-24]],.16)
  stock('armor',[[-117,41,109,38,z],[159,11,127,59,z+8],[end*.7,-7,91,51,z-4],[end,-14,24,23,z-26]],.15)
  stock('armor',[[-444,46,101,71,8],[-339,67,189,127,21],[-148,89,183,132,36],[22,91,137,115,43]],.15)
  stock('team',[[-276,126,193,132,31],[-213,131,189,134,39]],.14)
  if(!far){
    stock('steel',[[-182,126,181,39,14],[-36,82,167,59,37],[99,98,121,51,43]],.15)
    rod('steel',[124,21,z+37],[end*.66,11,z+37],16)
    rod('trim',[end*.64,11,z+37],[end*.9,-4,z-3],10)
    lathe('steel',-87,z-24,[[189,19],[end*.77,18]],12)
    lathe('trim',-87,z-24,[[end*.77,12],[end*.91,9]],10)
    for(let j=0;j<4;j++){
      const u=212+j*(end-193)*.123
      stock('steel',[[u,87-j*6,113-j*7,29,z+14],[u+15,78-j*6,111-j*7,31,z+13]],.11)
    }
    if(rotary)lathe('steel',-77,z-36,[[-499,63],[-311,67],[-133,38]],16)
  }
  return a.finish()
}

export function striker(far:boolean,twin:boolean):Battery {
  return {hull:fuselage(far),gear:strikerDrive,deck:strikerFeed(bridge(far,twin),far,twin),ring,axis,
    // The foreknees pass closest to the gun during diagonal strides.
    // Keep the two long channel liners from meeting ahead of the bow.
    depression:c=>.171-.021*MathUtils.smoothstep(c,.4,.90),convergence:.381,
    finish:[0x617684,0x7e6a5d],
    fit(id,side){
      const length=id==='mortar'?.976:id==='lightrail'?1.971:id==='minigun'?1.49:1.382
      const breadth=id==='mlrs'?.856:id==='twin30'?.674:.768
      return {length,breadth,guard:id==='mlrs'?undefined:fork(far,id,side)}
    }}
}
