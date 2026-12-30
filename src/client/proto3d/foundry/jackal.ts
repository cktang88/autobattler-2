import * as T from 'three'
import type {Battery} from './fieldBattery.ts'
import {forge} from './walkingPress.ts'
import {jackalStation} from './jackalStation.ts'
import {jackalGills} from './lightCarriages.ts'

type Mill=ReturnType<typeof forge>

// An articulated scout car. The two steering wheels are tucked inboard
// of the tandem pair. All cuts are in thousandths of a cell about the
// wheel centres, so both the kingpin envelope and turret stay circular.
function keel(f:Mill,far:boolean){
  const {cast,turn,bolt}=f
  // The load-bearing spine narrows sharply for the front wishbones.
  // The case ahead of the wheel centres carries the radar transceiver.
  cast('steel',[-1466,41,159,172],[-1313,-83,201,252],[-846,-131,201,258],
    [-411,-112,239,244],[17,-96,227,198],[364,-71,201,182],[618,-13,203,146],
    [922,28,201,173],[1163,27,174,136],[1411,79,121,49])
  cast('armor',[-1392,-27,74,131],[-1096,-139,16,174],[-658,-153,-23,206],
    [-132,-127,-22,199],[238,-83,73,136],[716,28,103,114])
  // Raised collar between the engine and the short armoured cabin.
  cast('recess',[-1295,146,263,211],[-883,117,316,287],[-621,71,332,313],
    [-213,102,407,293],[82,149,406,317],[392,146,391,303],[714,169,336,207],
    [888,176,262,163])
  cast('armor',[-1392,94,235,182],[-1285,107,302,293],[-947,161,329,324],
    [-579,154,341,291],[-328,194,351,265])
  cast('steel',[-584,252,353,218],[-424,229,379,281],[-53,209,403,264],
    [106,201,401,229],[401,125,371,196],[709,118,329,162])
  cast('armor',[-453,321,366,227],[-206,301,428,267],[83,298,431,245],
    [346,276,391,228],[576,213,361,192],[802,167,291,132])
  // Single pointed forebody. The outer speed brakes read as separate
  // fenders because they bridge the wheels from the rear of the fork.
  cast('steel',[468,83,328,155],[741,92,316,193],[1023,73,253,191],
    [1241,37,216,139],[1456,44,113,63],[1513,67,93,46])
  cast('glass',[918,143,244,183],[1074,122,211,196],[1261,92,159,148],[1449,65,104,64])
  cast('armor',[631,244,347,166],[886,215,301,192],[1053,189,262,211],
    [1233,148,223,166],[1382,106,167,117],[1474,88,111,66],[1518,74,86,51])
  cast('armor',[1046,31,109,121],[1257,32,117,139],[1441,52,83,82],[1517,53,79,39])
  cast('steel',[1424,91,137,52],[1482,97,117,61],[1516,77,92,44])
  cast('recess',[1452,107,135,41],[1487,106,119,46],[1506,89,99,36])
  cast('recess',[528,251,363,109],[649,262,377,122],[937,223,296,98],[1014,209,266,73])
  cast('steel',[733,302,353,104],[841,284,328,109],[1017,232,291,85],[1167,208,247,33])
  cast('armor',[935,264,305,63],[1031,245,292,72],[1193,211,251,42],[1267,196,222,31])
  // Seats for the gun ring and the panoramic sight are on independent
  // frames. Neither is fixed to a spring or to a steering knuckle.
  // Low, broad shoulder on the roof itself. The inner deck stops at
  // 412; leave the centre open above it for the AA receiver's heel.
  turn('steel',[420,316,0],[420,401,0],264,295,34)
  turn('armor',[420,385,0],[420,409,0],294,267,35)
  turn('recess',[420,404,0],[420,412,0],248,241,34)
  cast('steel',[46,373,432,104],[136,367,432,169],[296,358,398,209],
    [562,311,389,202],[719,299,369,142])
  cast('steel',[-1101,292,341,123],[-1016,265,379,193],[-792,272,376,187],[-716,258,332,131])
  turn('recess',[-914,351,0],[-914,385,0],136,128,27)
  turn('steel',[-914,376,0],[-914,402,0],126,110,28)
  if(far)return
  // The forward grille lies on the actual slope, behind the two cheek
  // stringers. Two fine diagonal retainers guard its exposed centre.
  cast('recess',[623,299,381,99],[728,308,359,112],[895,267,319,107],[948,261,306,91])
  for(let i=0;i<13;i++){
    const x=652+20*i,y=377-4.6*i
    turn('steel',[x,y,-94],[x,y,94],6,6,8)
  }
  for(const z of [-77,-39,0,39,77])turn('steel',[634,382,z],[907,317,z],4,4,8)
  cast('steel',[-675,304,351,64],[-517,336,385,119],[-227,394,431,138],[-82,406,434,121])
  cast('armor',[-608,349,368,51],[-391,366,405,94],[-213,392,441,107],[-112,399,446,82])
  for(let j=0;j<16;j++){
    const a=j*Math.PI*.125
    bolt(420+254*Math.cos(a),410,254*Math.sin(a),6)
  }
  for(const z of [-53,53]){
    turn('steel',[1322,181,z],[1412,144,.7*z],7,7)
    bolt(1392,154,z*.74,5)
  }
}

function cabin(f:Mill,far:boolean,s:number){
  const {cast,panel,sheet,turn,pipe,bolt}=f
  // The dark, continuous window angles into the nose. A structural
  // bar runs directly below the sill from the door to the foreframe.
  panel('steel',218,62,[[-448,186],[-51,37],[403,77],[656,193],[503,315],
    [122,395],[-285,362]])
  panel('armor',267,39,[[-279,153],[-164,81],[175,61],[294,116],[235,228],
    [-61,278],[-249,219]])
  panel('steel',286,24,[[-368,284],[-96,211],[274,193],[676,211],[453,323],
    [47,392],[-244,381]])
  panel('recess',305,13,[[-244,318],[-112,238],[398,222],[538,263],[342,328],
    [-106,396],[-215,372]])
  panel('glass',317,7,[[-211,317],[-102,253],[378,236],[482,269],[308,325],
    [-99,382],[-184,368]])
  panel('armor',299,27,[[-448,292],[-391,177],[-217,153],[-98,230],
    [-219,344],[-161,388],[-326,372]])
  cast('armor',[-483,291,353,69,249],[-337,329,406,71,253],[-132,355,428,81,252],
    [121,349,431,69,244],[238,330,394,49,251],[489,281,367,71,237],
    [676,237,341,74,213],[828,236,302,34,168])
  cast('armor',[-258,181,254,37,296],[-42,174,245,32,312],[346,158,226,35,308],
    [489,163,223,53,299],[717,151,248,28,224])
  cast('recess',[157,57,169,29,282],[275,82,184,31,286],[432,122,163,24,273])
  // The crown transfers side load around the glass into the two door
  // posts. Follow the roof line down towards the front axle, leaving
  // a shoulder for the rotating shoe to ride over in either direction.
  sheet('armor',44,[13,94,221,443,409],[149,128,277,446,418],
    [324,234,313,441,398],[535,226,311,433,373],
    [691,154,264,402,347],[774,146,221,371,329])
  if(!far){
    sheet('steel',23,[105,155,271,437,419],[283,236,313,447,403],
      [461,247,315,442,397],[616,202,295,418,369])
    sheet('armor',19,[156,184,271,445,425],[292,242,303,452,417],
      [447,253,307,446,412],[529,241,295,436,396])
    turn('steel',[169,426,273],[288,420,301],7,7,9)
    for(const [x,h,z] of [[189,435,234],[344,437,273],[476,421,278],[619,395,244]])bolt(x,h,z,5)
  }
  // Two inner beams carry the suspension forces past the sight window.
  turn('steel',[172,99,276],[562,175,275],34,31,17)
  turn('armor',[371,126,273],[461,151,274],40,38,16)
  turn('steel',[58,-6,203],[409,132,278],32,29,16)
  turn('trim',[182,42,229],[341,107,262],22,21,15)
  turn('steel',[-432,114,301],[48,73,281],29,23,18)
  turn('brass',[-208,98,292],[-48,83,286],19,18,15)
  sheet('armor',32,[519,81,203,379,356],[583,96,241,397,365],[686,112,241,388,342],
    [829,111,228,353,311],[951,99,201,313,286],[1041,88,156,282,242])
  cast('steel',[954,179,252,21,195],[1089,146,214,29,193],[1269,128,158,17,145])
  cast('recess',[1091,152,195,17,203],[1167,138,172,21,187],[1245,119,158,22,155])
  cast('light',[1113,164,184,18,206],[1169,146,168,19,193],[1221,133,150,18,170])
  if(far)return
  // Windshield flange, right-side wiper and an inset armoured door
  // release. A welded channel under the sill hides the wire loom.
  turn('steel',[267,243,326],[210,357,327],8,8,11)
  turn('steel',[146,266,328],[106,374,328],6,6,10)
  turn('steel',[-186,368,325],[149,356,325],8,9,10)
  turn('steel',[143,354,325],[440,281,326],9,8,9)
  // A compliant trim seal and parting trim catch a narrow reflection
  // across the otherwise dark laminated glass.
  turn('trim',[-92,373,325],[93,367,325],3,3,8)
  turn('trim',[158,348,326],[293,319,327],3,3,8)
  turn('steel',[-169,345,326],[-103,253,327],6,8,9)
  turn('steel',[-111,249,326],[389,232,326],6,6,9)
  if(s>0){
    turn('steel',[-71,249,331],[108,294,331],6,6,9)
    turn('recess',[14,291,333],[201,306,333],7,6,9)
  }
  panel('steel',301,9,[[-112,111],[118,86],[153,101],[192,173],[-71,194],[-131,160]])
  panel('armor',310,6,[[-89,119],[128,100],[163,163],[-108,182]])
  turn('steel',[-71,151,318],[16,147,318],9,9,10)
  for(const [x,y] of [[-328,317],[-195,193],[202,193],[312,196],[384,202],[499,194]])bolt(x,y,331,6,true)
  for(const [x,y,z] of [[633,385,153],[805,346,164],[924,311,182],[1030,264,146]])bolt(x,y,z,6)
  pipe(11,[-383,135,322],[-299,92,326],[-37,55,299],[81,72,293],[203,146,296])
  turn('steel',[-12,43,202],[87,138,282],21,17,13)
  turn('steel',[19,-56,188],[277,66,300],26,23,15)
  turn('trim',[69,-33,209],[179,21,261],16,15,14)
  turn('steel',[126,98,312],[223,153,338],19,18,17)
  turn('brass',[113,99,311],[156,117,323],12,12,14)
  pipe(11,[253,174,334],[377,145,317],[459,136,303],[539,177,318],[636,239,292])
  f.piston([98,13,173],[371,113,199],23)
}

// Leave the entire steering envelope open below each blade. The little
// return behind it sweeps down on the outside of the turning shoulder.
function steeringGuards(f:Mill,far:boolean) {
  const {cast,sheet,panel,turn,bolt,pipe}=f
  cast('steel',[401,125,242,31,299],[541,89,289,62,368],[623,168,337,73,447],
    [791,312,381,72,434],[941,334,357,48,341])
  turn('steel',[432,133,294],[612,87,527],28,27,20)
  turn('steel',[615,88,526],[763,338,569],27,31,18)
  turn('steel',[752,346,543],[721,299,195],35,39,18)
  // The leading arch is higher than the tire at its crown and tapers
  // sharply into a long, thin, replaceable front corner.
  sheet('steel',27,[539,418,672,241,193],[668,339,749,347,283],
    [832,326,762,401,369],[1008,317,721,416,375],[1137,386,636,374,358],
    [1189,452,571,355,328])
  sheet('armor',24,[574,411,558,281,278],[661,345,579,360,347],
    [816,312,552,404,403],[942,313,521,434,407],[1058,354,463,402,388])
  sheet('armor',27,[684,579,742,350,314],[831,562,761,406,378],[969,523,746,404,381],
    [1098,488,691,394,369],[1151,479,612,374,347])
  sheet('team',7,[776,587,735,389,362],[831,579,742,410,387],[939,565,734,407,388])
  sheet('armor',21,[1057,351,474,397,385],[1126,361,497,389,371],[1221,451,509,313,303])
  panel('steel',741,31,[[531,119],[668,82],[777,157],[873,316],[843,373],[657,288]])
  panel('armor',766,27,[[558,138],[661,99],[746,146],[832,307],[791,347],[676,309]])
  panel('recess',787,12,[[620,179],[674,139],[716,179],[766,265],[682,245]])
  cast('steel',[563,223,282,49,445],[736,297,391,41,396],[935,344,417,29,337])
  turn('steel',[606,144,608],[568,126,379],24,21,17)
  turn('steel',[564,116,652],[617,234,654],23,22,16)
  f.piston([526,107,383],[667,295,651],25)
  if(far)return
  turn('steel',[622,191,494],[722,353,476],18,16)
  turn('trim',[633,207,491],[695,313,477],11,10)
  pipe(9,[938,402,324],[889,426,332],[771,406,345],[714,361,367],[651,347,411])
  for(const [x,y] of [[604,146],[701,271],[736,171],[799,292]])bolt(x,y,790,8,true)
  for(let j=0;j<4;j++){
    const x=643+17*j
    turn('steel',[x,181-4*j,800],[x+26,228+6*j,800],7,6,9)
  }
  for(const [x,y,z] of [[753,366,676],[1001,404,591],[1121,366,638],[1157,355,521]])bolt(x,y,z,7)
  turn('steel',[853,384,753],[1028,381,724],7,7)
  turn('steel',[1057,393,359],[1119,382,369],7,7)
  turn('steel',[1117,379,369],[1214,308,462],6,7)
}

// One guard per rear wheel. A dropped attachment between them exposes
// the lower rocker and spring without joining the two into a long skirt.
function tandem(f:Mill,far:boolean){
  const {cast,sheet,turn,bolt,pipe}=f
  for(const x of [-366,-1122]){
    const rear=x<-500
    turn('steel',[x,251,286],[x,335,492],36,31,18)
    turn('steel',[x-97,191,304],[x-72,357,524],22,23,17)
    cast('steel',[x-266,201,252,67,398],[x-124,253,346,76,415],
      [x+68,231,351,76,416],[x+221,193,284,56,389])
    sheet('steel',26,[x-249,477,697,296,257],[x-154,434,733,362,322],
      [x-76,415,749,387,359],[x+91,451,746,386,351],[x+196,493,719,332,298])
    sheet('armor',22,[x-256,497,692,316,279],[x-173,458,756,363,333],
      [x-93,427,766,403,366],[x+41,456,737,403,368])
    sheet('armor',21,[x+44,460,737,402,369],[x+113,483,733,383,354],[x+226,537,719,323,297])
    // Rolled drip edge, folded over the outer face of the mudguard.
    cast('steel',[x-252,247,282,16,695],[x-173,298,333,15,745],[x-96,332,365,13,759],
      [x+93,326,365,14,742],[x+211,263,304,16,718])
    if(rear)sheet('team',8,[x-124,562,727,380,363],[x-93,561,717,394,377],[x+21,574,704,395,379])
    if(far)continue
    for(const d of [-84,53]){
      turn('steel',[x+d,335,431],[x+d,367,545],13,12)
      turn('steel',[x+d,364,535],[x+d,392,571],11,12)
      bolt(x+d,393,551,8)
    }
    turn('steel',[x-206,299,729],[x-118,353,758],7,7)
    turn('steel',[x+117,346,745],[x+211,292,731],8,8)
    for(const [u,y,z] of [[-233,308,613],[-107,363,748],[83,365,711],[192,322,653]])bolt(x+u,y,z,7)
  }
  cast('steel',[-867,91,284,89,389],[-789,14,311,106,411],[-699,41,281,84,403],[-564,108,227,56,377])
  turn('steel',[-742,98,396],[-742,82,543],44,38,18)
  turn('brass',[-742,83,532],[-742,82,553],36,38,21)
  turn('steel',[-742,82,548],[-742,82,566],26,22,12)
  turn('steel',[-742,89,532],[-822,319,547],24,27,17)
  turn('steel',[-742,87,534],[-665,347,537],23,21,17)
  if(far)return
  pipe(9,[-616,174,391],[-663,141,422],[-717,136,476],[-749,124,512],[-768,184,504],[-822,211,457])
  bolt(-742,82,566,9,true)
}

// Side-facing coolers leave the centre of the service deck free for
// the duplex observation head. The tall aerial folds down for traverse.
function machinery(f:Mill,far:boolean,s:number){
  const {turn,cast,sheet,panel,bolt,pipe}=f
  cast('steel',[-1466,124,186,69,244],[-1354,78,269,95,304],[-976,112,293,124,325],
    [-779,67,281,128,341],[-461,103,223,97,341],[-311,188,242,43,281])
  cast('armor',[-1387,151,262,62,292],[-1261,191,314,106,332],[-988,202,346,105,352],
    [-887,253,339,92,378],[-787,211,301,99,381])
  cast('recess',[-929,235,343,92,322],[-803,197,326,118,356],[-603,199,344,125,362],[-464,229,332,74,348])
  sheet('armor',48,[-970,218,387,350,334],[-822,201,459,383,338],
    [-539,229,437,409,363],[-427,261,389,349,321])
  panel('steel',421,57,[[-986,217],[-914,163],[-643,133],[-482,204],
    [-519,323],[-797,351],[-941,337]])
  panel('armor',472,33,[[-979,225],[-908,154],[-859,164],[-807,335],[-912,341]])
  panel('armor',477,31,[[-676,152],[-549,175],[-489,223],[-519,337],[-604,346]])
  panel('recess',474,19,[[-836,181],[-701,161],[-631,324],[-791,334]])
  const n=far?3:7
  for(let j=0;j<n;j++){
    const x=-822+j*124/(n-1)
    turn('steel',[x,192,493],[x+61,317,492],8,8,9)
  }
  cast('steel',[-1469,42,126,61,198],[-1383,21,206,102,221],[-1298,88,189,88,233])
  turn('steel',[-1474,154,237],[-1331,152,229],48,54,23)
  turn('recess',[-1484,154,239],[-1466,154,237],39,37,22)
  cast('heat',[-1469,96,116,52,243],[-1443,88,123,67,238])
  if(far)return
  pipe(12,[-1294,301,184],[-1154,348,172],[-786,335,161],[-518,379,166],[-358,397,198])
  turn('steel',[-1326,309,218],[-1169,336,191],15,14)
  turn('steel',[-939,353,185],[-416,390,222],17,16)
  for(const x of [-849,-587]){
    const y=x===-849?375:396
    turn('steel',[x,y-27,165],[x,y-25,245],24,17,16)
    bolt(x,y,212,7)
  }
  f.vent(-1104,334,337,159,94)
  cast('steel',[-836,344,381,62,326],[-723,355,406,89,322],[-545,356,386,59,327])
  cast('recess',[-812,359,388,59,323],[-687,362,407,74,329],[-581,349,393,55,322])
  for(let i=0;i<8;i++){
    const x=-786+26*i,y=402+9*Math.sin(i*.42)
    turn('steel',[x,y,273],[x+17,y-13,383],8,8,9)
  }
  turn('steel',[-476,246,342],[-395,242,363],47,44,23)
  turn('brass',[-412,244,359],[-391,240,364],31,33,20)
  turn('steel',[-395,241,362],[-382,241,365],25,22,14)
  for(const [x,y] of [[-935,271],[-891,313],[-581,273],[-544,314]])bolt(x,y,506,8,true)
  for(const y of [142,156,170])turn('steel',[-1487,y,211],[-1487,y,266],4,4,9)
  turn('steel',[-1306,34,211],[-1439,34,222],21,21)
  if(s<0){
    turn('steel',[-1226,259,374],[-1244,364,386],34,24,18)
    turn('recess',[-1244,347,386],[-1256,391,389],26,25,15)
    turn('steel',[-1254,377,389],[-1305,461,383],15,11)
    turn('steel',[-1303,458,383],[-1509,507,326],8,5,10)
  } else {
    cast('steel',[-1233,317,348,37,244],[-1193,288,383,52,239],[-1124,301,366,41,228])
    f.optic(-1123,331,228,23,'glass')
  }
}

function scanner(far:boolean){
  const a=forge(far,1)
  a.turn('steel',[0,-11,0],[0,39,0],96,78,24)
  a.turn('recess',[0,21,0],[0,58,0],66,61,24)
  a.turn('armor',[0,43,0],[0,112,0],57,43,23)
  a.turn('steel',[0,108,-69],[0,108,69],41,41,20)
  a.cast('steel',[-72,121,159,68],[-41,118,183,101],[58,102,181,106],[79,114,162,99])
  const head=a.finish()
  for(const s of [-1,1]){
    const f=forge(far,s)
    f.cast('armor',[-104,131,161,34,64],[-66,93,184,53,63],
      [51,94,183,52,61],[87,105,171,49,62])
    f.optic(84,137,61,38,s<0?'light':'glass')
    if(!far){
      f.turn('steel',[-39,12,49],[-34,110,45],11,10)
      f.turn('steel',[0,89,41],[0,89,66],31,30,17)
      f.bolt(0,89,67,12,true)
      f.turn('steel',[-34,112,113],[-34,171,113],5,6)
      f.turn('steel',[-30,183,32],[-30,183,90],5,5)
    }
    head.add(f.finish())
  }
  return head
}

export function jackal(far:boolean,id:string):Battery{
  const core=forge(far,1)
  keel(core,far)
  const hull=core.finish()
  for(const s of [-1,1]){
    const f=forge(far,s)
    cabin(f,far,s)
    steeringGuards(f,far)
    tandem(f,far)
    machinery(f,far,s)
    hull.add(f.finish())
  }
  const optic=scanner(far)
  jackalGills(hull,far)
  const seat=new T.Vector3(-.914,.4,0)
  return {...jackalStation(far,id),hull,gear:'wheels',finish:[0x616e71,0x716a60],
    equipment:(body,bake)=>{
      const pivot=new T.Group()
      pivot.name='jackalScanner'
      pivot.position.copy(seat)
      body.add(pivot)
      bake('scanner',optic,pivot)
      // Dwell on each end of the scan. The protected lens pair can
      // mark movement even while the car and its turret are parked.
      return time=>{pivot.rotation.y=1.23*Math.sin(time*.89)+.22*Math.sin(time*1.91)}
    }}
}
