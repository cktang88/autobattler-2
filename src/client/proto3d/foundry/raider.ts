import type {Leg} from './lightDrive.ts'
import * as T from 'three'
import {mill} from './heavywalker.ts'
import type {Die} from './bipedShell.ts'

// A sprint frame. Two ram-air coolers are swept aft of the open gun
// forks. Their armoured inboard webs form a V around the optical sled.
export function raider({sides,far}:Die){
  const {stock,optic,rod,vent}=sides()
  stock('steel',[[-292,113,244,79],[-211,63,307,144],[-58,48,332,174],[66,27,312,146],[198,57,189,88]],.22)
  // Battery spine, trunk and exchanger lid down the centre of the back.
  stock('recess',[[-367,169,247,73],[-328,119,293,108],[-160,107,341,118],[-56,172,322,102]])
  stock('steel',[[-364,196,262,68],[-326,211,318,107],[-199,258,367,112],[-97,278,381,84],[-56,304,366,57]])
  stock('steel',[[-309,295,329,61],[-201,336,373,62],[-122,345,376,59]],.14)
  vent(-165,375,0,73,100)
  if(!far){
    stock('armor',[[-359,145,182,74],[-335,92,172,111],[-249,94,185,133]])
    for(let i=0;i<5;i++){
      const x=-298+i*17,y=329+i*7
      stock('steel',[[x,y-5,y+6,53],[x+7,y-7,y+3,53]],.13)
    }
  }
  // The low, dark rangefinder projects through the V at the front.
  // Stagger the two optical paths behind separate canted sunshades.
  stock('recess',[[-87,115,324,107],[49,107,329,128],[183,84,297,114],[295,105,245,91],[338,151,230,71]],.2)
  stock('steel',[[93,116,213,81],[223,82,152,81],[321,110,142,82],[379,151,162,47]],.12)
  stock('steel',[[-108,254,358,69],[-11,236,368,108],[79,232,342,119],[201,209,306,87],[258,146,228,74]],.14)
  stock('recess',[[-93,311,359,51],[-29,309,385,56],[56,307,361,64],[194,271,299,39]],.09)
  stock('steel',[[-65,353,383,38],[11,337,391,43],[36,336,379,39]],.13)
  rod('steel',[-24,353,0],[-24,395,0],41,35)
  if(!far){
    rod('trim',[-24,392,0],[-24,399,0],29,26,18)
    rod('recess',[-24,397,0],[-24,405,0],19)
    stock('glass',[[38,352,378,34],[131,313,334,31],[176,296,315,22]],.12)
    stock('steel',[[89,341,357,38],[98,335,355,37]],.1)
  }
  optic(375,210,39,45)
  optic(332,208,-56,30,'light')
  if(!far)optic(340,164,-53,12,'glass')
  for(const s of [-1,1]){
    const {stock,rod,panel,lathe,vent}=sides(s)
    stock('recess',[[-222,96,261,46,150],[-83,66,326,75,186],[94,47,298,94,169],[248,77,181,29,102]],.21)
    stock('steel',[[-161,82,223,47,157],[33,24,223,97,150],[165,39,159,74,129],[249,94,123,32,101]],.22)
    // Forward sloping armour in two scarf-jointed leaves. Inboard
    // edges wrap underneath the sight, outboard edges brace the forks.
    stock('armor',[[-172,126,292,39,194],[-111,148,335,56,187],[-42,131,361,68,192],[21,114,357,53,190]],.15)
    stock('armor',[[31,101,354,59,184],[87,77,332,75,183],[136,62,294,68,172],[235,75,199,44,132],[277,110,155,19,99]],.19)
    // A raked, flush clamp and short external rail hold each lens
    // barrel. The side bridge is cut away below both windows.
    const nose=s>0?368:326, lens=s>0?42:55, diam=s>0?51:36
    lathe('recess',207,lens,[[146,diam+18],[221,diam+9],[nose-11,diam+9]],far?8:16)
    stock('steel',[[54,310,354,43,71],[137,276,344,51,75],[243,243,304,56,66],[nose+39,241,268,diam*.95,lens]],.12)
    stock('armor',[[43,318,356,21,99],[167,273,338,19,112],[255,235,298,14,111],[nose+25,206,268,10,lens+diam]],.13)
    stock('steel',[[279,142,207,12,91],[nose-12,139,182,19,lens+diam],[nose+29,161,185,10,lens+diam-5]],.13)
    if(!far){
      lathe('steel',207,lens,[[nose-49,diam+9],[nose-32,diam+13],[nose-23,diam+11]],18)
      rod('steel',[99,332,90],[197,300,107],11)
      rod('trim',[191,302,106],[284,270,108],6)
      rod('steel',[269,274,108],[302,263,107],10)
    }
    // Shoulder slats bridge the forward air intakes. Each top edge
    // turns down beside the angled cut in the cheek.
    stock('recess',[[204,149,227,29,141],[238,125,193,31,131],[266,124,163,14,110]],.08)
    stock('armor',[[213,116,169,42,140],[240,122,151,38,129],[281,111,130,18,110]],.06)
    stock('steel',[[16,174,268,96,235],[63,178,288,102,247],[113,212,300,97,273],[169,237,282,66,298]],.15)
    if(!far){
      for(let j=0;j<3;j++){
        const x=214+10*j,y=220-10*j,z=141-4*j
        stock('steel',[[x,y-14,y+3,25,z],[x+6,y-6,y,22,z-3]],.08)
      }
      stock('steel',[[67,129,174,14,242],[129,84,133,17,235],[206,86,113,10,175],[235,107,129,6,153]],.1)
      rod('steel',[6,141,226],[95,88,240],14,11)
      rod('trim',[94,89,240],[127,79,232],7)
      for(const x of [51,198]){
        const y=x===51?296:153,z=x===51?249:191
        rod('steel',[x,y,z-10],[x,y,z+3],12)
        rod('trim',[x,y,z+3],[x,y,z+6],7,7,6)
      }
    }
    // Deep slot over the breech allows the backs of the rifles to rise
    // at full depression. The cheek of the cooler passes outside it.
    stock('steel',[[-399,217,330,51,330],[-293,138,362,110,312],[-141,148,348,153,293],[-54,185,343,145,305],[31,288,341,130,324],[161,231,293,74,355]],.22)
    stock('recess',[[-492,241,326,46,385],[-421,196,390,84,359],[-307,174,396,106,332],[-127,207,383,132,326],[72,300,365,105,351],[163,245,310,72,361]],.16)
    stock('steel',[[-496,266,354,49,392],[-431,255,413,80,368],[-311,268,433,95,343],[-226,309,433,108,337]],.13)
    stock('armor',[[-210,303,433,108,334],[-63,300,431,121,340],[41,288,401,121,358],[163,256,323,84,373],[203,247,266,49,371]],.13)
    vent(-135,432,335,106,112)
    stock('team',[[-11,309,421,123,349],[41,292,405,124,358],[51,286,400,120,360]],.14)
    panel('team',481,10,[[-16,263],[40,248],[46,359],[8,377],[-16,382]],.025)
    panel('steel',412,52,[[-315,254],[-290,203],[-140,200],[17,275],[107,282],[70,349],[-52,393],[-262,368]])
    panel('steel',450,35,[[-245,253],[-219,223],[-142,219],[-48,261],[-62,393],[-205,375],[-245,342]])
    panel('armor',447,42,[[-46,264],[33,243],[103,247],[154,292],[39,371],[-55,393]])
    lathe('steel',231,299,[[-442,55],[-392,66],[-302,66]])
    lathe('recess',231,299,[[-449,40],[-428,43]],far?7:16)
    if(far)continue
    stock('steel',[[78,347,382,66,369],[147,299,336,60,369],[177,288,306,49,372]],.09)
    stock('armor',[[82,372,385,59,369],[137,334,348,55,369],[167,304,315,47,369]],.08)
    for(const z of [327,411]){
      rod('steel',[117,337,z],[125,359,z],8)
      rod('trim',[125,359,z],[127,362,z],4,4,6)
    }
    // Cooler core, airflow shutters and exposed return tubes. Guard
    // rails are bent inboard into the outriggers at both ends.
    stock('steel',[[-491,189,239,46,382],[-427,156,216,80,351],[-287,138,216,77,332]])
    for(let j=0;j<5;j++){
      const x=-428+28*j,y=412+4*j,z=366-6*j
      stock('steel',[[x,y-1,y+11,57,z],[x+14,y-6,y+3,55,z-2]],.18)
    }
    panel('recess',481,8,[[-216,271],[-191,251],[-117,264],[-102,294],[-116,350],[-197,341],[-216,329]])
    for(let i=0;i<5;i++){
      const x=-200+17*i,y=273+2*i
      panel('steel',487,10,[[x,y],[x+9,y],[x+18,y+60],[x+8,y+60]])
    }
    panel('steel',485,8,[[-28,286],[6,263],[69,265],[100,293],[37,343],[-18,366]])
    panel('team',491,9,[[-21,290],[9,270],[37,270],[40,329],[32,336],[-12,353]])
    for(const [x,y] of [[-14,297],[65,289]]){
      rod('recess',[x,y,498],[x,y,502],9)
      rod('trim',[x,y,501],[x,y,504],5,5,6)
    }
    rod('recess',[-442,223,419],[-253,202,445],22,19)
    rod('trim',[-386,217,427],[-296,207,439],23,20)
    rod('steel',[-302,208,437],[-250,213,442],25)
    rod('steel',[-363,410,288],[-350,447,272],8)
    rod('steel',[-352,447,272],[-258,451,257],8)
    rod('steel',[-259,451,257],[-246,420,253],8)
    rod('recess',[-13,266,457],[101,249,447],14,12)
    rod('steel',[62,252,452],[98,246,448],15)
  }
}

// Two cast clevis blades run outside the receiver. The pins terminate
// at the trunnions so the recoil slide has a clear path between them.
export function raiderCradle(length:number,width:number,height:number,paired:boolean,far:boolean){
  const group=new T.Group()
  const pin=new T.Vector3(.158*length,.113*height,-.357*width)
  for(const s of paired?[-1,1]:[-1]){
    const fork=new T.Group()
    fork.position.set(pin.x,pin.y,-s*pin.z)
    fork.scale.setScalar(width)
    group.add(fork)
    const a=mill(fork,far,s)
    for(const flank of [-1,1]){
      const z=flank*86
      a.casting('steel',[-29,-15,28,z,14],[18,-54,32,z,19],[101,-137,-25,z,23],[157,-121,-53,z,27])
      a.casting('armor',[19,-33,26,z+flank*9,12],[61,-86,-2,z+flank*11,18],[137,-110,-38,z+flank*7,21])
      a.ram('recess',[0,0,flank*54],[0,0,flank*110],43)
      a.ram('steel',[0,0,flank*100],[0,0,flank*116],39,34)
      if(far)continue
      a.ram('trim',[0,0,flank*116],[0,0,flank*119],24)
      a.ram('steel',[0,0,flank*119],[0,0,flank*125],19,15,8)
      a.ram('recess',[0,0,flank*124],[0,0,flank*127],9,8,6)
      a.ram('steel',[-135,85,z],[-81,40,z],16)
      a.ram('trim',[-85,44,z],[-30,2,z],9)
      a.pipe([[-117,126,z],[-151,77,z],[-95,21,z],[-27,-9,z]],6)
    }
  }
  return {group,pin}
}

export function raiderLeg({thigh:a,shin:b,foot:c,length:l,far,pad}:Leg){
  // Narrow, laid-back air scoops on the thigh. The rear tendon and the
  // planetary drives remain exposed for quick replacement in the field.
  a.casting('armor',[-l+82,-15,63,5,61],[-l+138,-33,82,6,68],[-96,-39,91,6,67],[-27,-7,52,5,49])
  a.casting('steel',[-l+86,-19,28,61,14],[-127,-56,54,65,14],[-68,-37,50,61,13])
  a.casting('armor',[-l+111,-26,27,74,10],[-135,-57,51,77,10],[-81,-42,42,72,11])
  // Long shin spring under a short knee cowl. Aft cable stays between
  // its saddles when the knee closes on recovery.
  b.casting('steel',[-91,34,72,1,56],[-43,17,85,1,74],[33,27,78,0,69],[53,22,61,1,54])
  b.casting('armor',[-81,43,80,1,43],[-43,54,105,2,64],[21,39,100,3,59],[71,17,36,2,41])
  b.casting('team',[-42,89,106,25,18],[-22,89,105,25,18])
  b.casting('armor',[-l+29,-38,20,0,46],[-l+78,-61,4,3,71],[-l+133,-67,-21,6,54])
  b.casting('steel',[-l+66,-67,-48,27,28],[-133,-104,-47,38,29],[-83,-119,-61,38,23])
  b.casting('armor',[-l+91,-81,-53,36,25],[-137,-114,-76,39,31],[-86,-131,-94,38,22],[-62,-130,-117,37,13])
  pad(-41,38,144,-44)
  pad(43,43,186,51)
  c.casting('armor',[-48,35,119,47,41],[-11,17,86,36,37],[13,18,46,33,25])
  if(far)return
  a.casting('steel',[-l+113,61,79,4,50],[-l+140,74,87,4,55],[-101,84,94,5,55],[-73,63,82,6,39])
  a.casting('armor',[-l+126,61,84,5,45],[-l+147,74,93,6,49],[-117,84,99,6,45],[-93,77,88,6,39])
  a.casting('steel',[-198,-24,9,83,7],[-137,-36,28,86,5],[-112,-28,22,82,7])
  for(const y of [-177,-157,-137])a.ram('steel',[-26,y,90],[16,y,90],6,6,7)
  a.ram('recess',[41,-98,67],[42,-98,89],10)
  a.ram('trim',[42,-98,89],[42,-98,92],6,6,6)
  b.ram('steel',[-44,-59,66],[-58,-170,75],18)
  b.ram('trim',[-58,-170,75],[-65,-226,79],10)
  b.ram('steel',[-65,-226,79],[-39,-242,45],15)
  b.casting('steel',[-42,98,108,1,39],[-19,96,108,2,39],[16,97,103,2,34])
  for(const z of [-31,31])b.ram('recess',[87,12,z],[105,12,z],6,6,6)
  c.casting('armor',[-68,-122,-65,0,69],[-44,-102,-57,0,65],[-26,-69,-39,0,53])
}
