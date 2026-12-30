import type {Carving} from './outriderMill.ts'

type Face=ReturnType<Carving['sides']>

// The elevation shaft is common. Below and behind it two webs transfer
// the load to the race. Keep the inner journal completely free for the
// converging gun and package motors, feed guides and coolers outboard.
export function riotTrunnion(a:Carving,s:number,p:number,kind:string){
  const f=a.sides(s),{stock,rod}=f,z=p+234
  stock('steel',[[-439,109,206,41,z-62],[-227,117,364,59,z-12],
    [-54,161,461,63,z+17],[59,211,441,58,z+26],[176,182,284,46,z+6]],.2)
  stock('steel',[[32,101,344,64,z+33],[143,93,286,54,z+23],
    [271,108,193,44,z+7],[366,134,178,18,z-8]],.15)
  if(!p){
    // With one barrel the free halves of the deck carry an additional
    // sight and the command radio behind the elevation drives.
    stock('steel',[[-677,156,267,98,315],[-362,143,344,133,464],
      [33,102,242,167,527],[309,112,201,122,518],[386,131,168,71,514]],.16)
    stock('armor',[[-566,235,316,87,447],[-464,216,378,113,498],
      [-247,215,359,131,514],[-122,172,279,87,550]],.19)
    stock('team',[[-418,271,381,126,502],[-358,246,372,130,507]],.16)
    if(s>0){
      stock('armor',[[-113,172,236,103,533],[47,136,271,122,546],[215,171,231,84,547]],.18)
      if(!a.far)f.vent(72,268,550,101,123)
    }else{
      stock('armor',[[63,172,248,67,513],[182,196,326,101,522],[293,171,303,94,528],[353,174,248,72,519]],.19)
      f.optic(344,227,514,53,'glass')
      if(!a.far)f.optic(295,281,564,25,'light')
    }
  }
  switch(kind){
    case 'shotgun': plunger(f,z,a.far); break
    case 'flechette': braces(f,z,a.far); break
    case 'grenade': chute(f,z,a.far); break
    case 'concussion': buffer(f,z,a.far); break
    case 'tesla': radiator(f,z,a.far); break
    case 'minigun': chainMotor(f,z,a.far); break
    default: rangefinder(f,z,a.far)
  }
  if(!a.far){
    // The snap ring and keyed keeper are proud of every bearing cap.
    for(const h of [-1,1])rod('steel',[h*78,391,z+129],[h*78,391,z+158],13,12,8)
    rod('steel',[-377,179,z+52],[-208,217,z+92],23,21,13)
    rod('trim',[-223,214,z+87],[-114,242,z+115],13,12,11)
  }
}

// Short breaching gun. A deep knuckle protects the twin return pistons.
function plunger(f:Face,z:number,far:boolean){
  const {stock,rod,panel}=f
  stock('armor',[[-293,218,316,54,z+13],[-189,188,413,74,z+41],
    [-39,246,481,77,z+52],[94,231,446,73,z+38],[153,215,341,51,z+37]],.24)
  stock('armor',[[97,116,214,47,z+101],[286,98,197,61,z+99],[364,132,187,33,z+89]],.19)
  for(const y of [191,252]){
    rod('steel',[-156,y,z+131],[78,y-11,z+147],36,33,far?7:16)
    rod('trim',[54,y-10,z+146],[295,y-24,z+93],17,15,far?6:12)
    if(!far)rod('steel',[53,y-10,z+146],[98,y-13,z+143],40,35,14)
  }
  if(far)return
  panel('steel',z+108,36,[[-243,241],[-198,188],[-144,185],[-93,313],[-131,385],[-202,363]])
  rod('steel',[-172,302,z+139],[-172,302,z+161],39,33,14)
  rod('recess',[-172,302,z+160],[-172,302,z+164],19,17,7)
  rod('steel',[273,166,z+104],[295,247,z+89],36,31,14)
  rod('trim',[284,185,z+132],[284,185,z+151],17,13,8)
}

// The narrow sabot cassette leaves space between two long braced rails.
function braces(f:Face,z:number,far:boolean){
  const {stock,rod,panel}=f
  stock('steel',[[-246,299,365,36,z+54],[-49,393,463,64,z+51],
    [38,355,461,58,z+51],[323,244,312,34,z+43],[539,188,213,21,z+28]],.18)
  stock('armor',[[-169,149,207,43,z+98],[39,91,195,59,z+104],
    [283,123,172,41,z+82],[512,172,194,21,z+31]],.15)
  stock('armor',[[139,340,393,53,z+46],[271,286,352,41,z+47],[511,202,246,29,z+33],[588,188,202,14,z+26]],.17)
  if(far)return
  panel('steel',z+114,21,[[-187,188],[-151,133],[28,123],[31,149],[-61,186]])
  rod('steel',[-162,197,z+121],[102,197,z+140],21,19,13)
  rod('trim',[97,196,z+141],[361,183,z+82],12,9)
  rod('trim',[166,355,z+98],[438,238,z+82],11,9)
  rod('steel',[295,308,z+86],[438,242,z+82],18,16)
  rod('steel',[421,209,z+42],[437,209,z+98],24,21,12)
  rod('recess',[437,209,z+97],[437,209,z+105],14,12,7)
}

// Barrage feeds up and forward to the magazine. Protect the belt's bend
// behind the shaft; the short exposed rollers remain visible from above.
function chute(f:Face,z:number,far:boolean){
  const {stock,rod,panel}=f
  stock('steel',[[-528,192,258,37,z-66],[-381,181,328,69,z+11],
    [-221,167,487,81,z+40],[-112,215,503,66,z+28],[8,306,448,56,z+21]],.22)
  stock('armor',[[-446,257,318,64,z-4],[-286,289,439,66,z+56],
    [-187,358,522,76,z+56],[-52,344,486,61,z+19]],.18)
  stock('armor',[[-179,121,261,58,z+45],[-6,121,295,71,z+41],[228,148,206,34,z+26]],.21)
  if(far)return
  panel('steel',z+80,57,[[-283,206],[-154,154],[-96,214],[-113,346],[-233,427],[-301,339]])
  panel('recess',z+136,19,[[-263,221],[-176,183],[-122,222],[-145,312],[-233,394],[-271,337]])
  for(let i=0;i<3;i++){
    const x=-176-26*i,y=236+53*i
    rod('steel',[x,y,z+149],[x,y,z+167],28,25,14)
    rod('trim',[x,y,z+167],[x,y,z+175],12,10,8)
  }
  rod('steel',[-283,421,z+106],[-111,504,z+97],16,16)
  rod('trim',[-204,472,z+106],[-164,491,z+101],18,17,12)
}

// The pressure projector's recuperator is a long, shielded accumulator
// beneath the shaft. Its bleed return curls up to a small stop valve.
function buffer(f:Face,z:number,far:boolean){
  const {stock,lathe,rod}=f
  stock('armor',[[-287,173,309,39,z+46],[-207,138,376,86,z+56],
    [-59,206,468,63,z+57],[123,198,444,51,z+51],[219,196,271,48,z+37]],.22)
  lathe('steel',197,z+126,[[-186,62],[-121,92],[218,86],[297,64],[319,34]],far?9:22)
  stock('armor',[[-202,159,211,36,z+172],[-112,119,231,49,z+181],[78,119,215,44,z+175]],.15)
  if(far)return
  for(const x of [-103,181]){
    lathe('steel',197,z+126,[[x-15,83],[x,98],[x+29,98],[x+43,84]],19)
    rod('steel',[x+15,181,z+218],[x+15,181,z+235],16,15,12)
    rod('recess',[x+15,181,z+233],[x+15,181,z+239],9,8,6)
  }
  lathe('trim',197,z+126,[[236,81],[251,82],[258,76]],19)
  lathe('recess',197,z+126,[[295,54],[315,54],[323,42],[318,26]],18)
  rod('steel',[237,242,z+148],[187,334,z+96],17)
  rod('trim',[199,316,z+104],[141,359,z+98],13)
  rod('steel',[127,346,z+52],[127,346,z+124],31,27,13)
}

// Heat exchanger with the outer face open and the supply running over
// the top lip. Keep copper to the exposed joints on the two bus bars.
function radiator(f:Face,z:number,far:boolean){
  const {stock,rod,panel}=f
  stock('armor',[[-231,124,293,62,z+43],[-117,118,432,78,z+51],
    [-18,142,472,64,z+56],[86,204,434,57,z+38],[186,171,281,36,z+37]],.19)
  panel('steel',z+31,106,[[47,169],[114,116],[331,141],[416,216],[264,334],[163,342]])
  panel('recess',z+136,15,[[98,184],[133,146],[305,168],[362,211],[257,289],[161,308]])
  if(far)return
  for(let i=0;i<5;i++){
    const x=116+37*i
    panel('steel',z+147,19,[[x,173],[x+18,165],[x+85,286-i*13],[x+72,291-i*13]])
  }
  rod('steel',[84,402,z+84],[231,337,z+112],16)
  rod('brass',[213,344,z+108],[274,316,z+121],12)
  rod('steel',[264,322,z+119],[391,219,z+98],16)
  rod('steel',[-117,203,z+139],[103,187,z+149],24,23)
  rod('brass',[-58,198,z+142],[29,192,z+147],25,24)
}

function chainMotor(f:Face,z:number,far:boolean){
  const {rod,stock}=f
  stock('armor',[[-344,206,276,36,z+15],[-227,139,404,63,z+49],
    [-86,154,424,65,z+49],[11,133,313,56,z+63],[183,148,202,22,z+36]],.18)
  rod('steel',[155,252,z+17],[155,252,z+151],137,119,far?9:23)
  rod('armor',[155,252,z+133],[155,252,z+178],109,88,far?9:21)
  if(far)return
  rod('steel',[155,252,z+176],[155,252,z+185],72,69,16)
  rod('recess',[155,252,z+184],[155,252,z+198],44,41,16)
  rod('trim',[155,252,z+198],[155,252,z+205],22,16,8)
  for(const a of [-1,0,1]){
    const x=155+83*Math.cos(a),y=252+83*Math.sin(a)
    rod('steel',[x,y,z+171],[x,y,z+192],12,10,8)
  }
  rod('steel',[-233,223,z+110],[31,205,z+144],27,24,14)
  rod('trim',[-174,219,z+113],[-46,211,z+132],29,25,15)
}

function rangefinder(f:Face,z:number,far:boolean){
  const {stock,rod,optic}=f
  stock('steel',[[-222,191,301,47,z+42],[-72,106,459,61,z+53],
    [132,143,338,53,z+41],[421,161,221,43,z+62]],.22)
  stock('armor',[[86,261,393,59,z+59],[172,246,406,75,z+86],
    [288,232,379,78,z+106],[373,212,316,61,z+121]],.21)
  optic(370,274,z+126,46,'glass')
  if(far)return
  rod('steel',[-126,207,z+121],[174,194,z+116],24)
  rod('trim',[152,195,z+116],[286,181,z+113],13)
  rod('steel',[138,361,z+111],[279,349,z+169],19)
  rod('trim',[183,358,z+132],[261,353,z+166],20)
}
