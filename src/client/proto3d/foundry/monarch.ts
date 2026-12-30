import {hinge} from './actuator.ts'
import {fireOffsets} from '../../../shared/mountgeo.ts'
import type {Design} from '../../../shared/types.ts'
import {forge} from './walkingPress.ts'
import {monarchMount} from './monarch-mount.ts'
import {monarchRifle} from './monarchRifle.ts'
import type {Battery} from './fieldBattery.ts'

type Mill=ReturnType<typeof forge>

// A low tank destroyer built around one long rifle. The pressurized hull
// sits between two exposed return runs. Overlapping cheek plates slope
// down toward the idler, leaving a narrow depression lane over the nose.
function foredeck(f:Mill,far:boolean,s:number){
  const {cast,turn,sheet,panel,pipe,bolt}=f
  cast('steel',[-478,-117,179,187,499],[-46,-192,269,269,598],
    [518,-163,247,287,716],[1091,-226,195,266,769],
    [1596,-189,69,226,643],[2112,-108,-28,56,461])
  sheet('steel',87,[-193,416,872,279,178],[242,167,916,244,197],
    [693,193,987,216,222],[1248,238,974,168,127],
    [1738,228,831,42,77],[2111,239,502,-59,-81])
  // A narrow cheek on the inside and a broad removable outer hood.
  // They meet in a shadowed seam occupied by the periscope conduit.
  sheet('armor',61,[12,296,536,247,233],[411,145,571,227,298],
    [839,172,657,191,246],[1346,224,621,134,169],[1776,201,475,23,73],[2029,262,361,-52,-19])
  sheet('steel',47,[78,471,674,277,282],[449,521,719,301,266],
    [1012,641,799,212,198],[1665,502,647,88,58],[1948,368,446,12,3])
  sheet('armor',85,[66,614,807,231,239],[382,647,1096,303,228],
    [797,717,1294,256,192],[1058,738,1239,219,154])
  sheet('armor',72,[1092,741,1194,207,137],[1386,679,1062,153,96],
    [1701,561,891,97,32],[2012,392,602,-8,-51],[2133,339,441,-42,-91])
  sheet('team',16,[1416,667,1034,163,105],[1549,604,961,138,72])
  // Wide shoulders isolate the upper belt from the chassis. The leading
  // third drops away so the smooth idler can climb an obstacle.
  cast('steel',[74,89,177,86,931],[317,64,239,217,1032],
    [792,69,227,352,1138],[1352,47,152,248,1154],[1709,11,92,167,1037],[1902,-19,27,54,834])
  sheet('recess',59,[116,826,1122,206,143],[508,858,1443,228,151],
    [953,1073,1507,185,149],[1386,961,1482,123,56],[1707,839,1273,73,-11])
  sheet('armor',46,[367,1119,1301,204,194],[783,1221,1504,234,154],
    [1116,1196,1516,161,128],[1422,1097,1384,115,60],[1648,975,1191,79,18])
  cast('steel',[1264,47,127,69,1003],[1537,-37,121,117,1043],
    [1779,-73,89,163,916],[1936,-113,46,92,785],[2063,-178,-52,43,724])
  cast('armor',[1461,24,126,69,1104],[1668,29,102,134,1038],
    [1856,-42,54,131,947],[1972,-149,-7,73,831])
  // The inner fender holds a covered observation head on one side.
  // A lower set of pressure hatches opposite it opens away from the race.
  if(s<0){
    cast('steel',[319,193,249,102,444],[519,191,329,154,429],
      [765,157,284,157,439],[1027,116,211,84,463])
    cast('recess',[491,204,317,122,441],[738,192,299,129,428],[877,176,269,119,439])
    cast('armor',[343,239,276,71,466],[498,291,347,119,427],
      [681,273,329,148,421],[877,249,276,127,438],[917,237,257,118,449])
    f.optic(895,226,404,43)
    if(!far)f.optic(901,228,492,25,'light')
    if(!far){
      pipe(11,[466,253,566],[548,281,597],[791,239,577],[841,203,562])
      turn('steel',[498,307,521],[527,312,351],18,17,11)
    }
  }else{
    sheet('recess',39,[494,243,471,254,306],[771,281,576,243,268],[1213,328,541,181,209])
    for(const x of [537,804]){
      const y=x===537?314:266
      sheet('armor',31,[x,308,464,y-35,y],[x+89,292,518,y-49,y-12],
        [x+242,301,535,y-69,y-47])
      if(!far)turn('steel',[x+29,y-27,343],[x+58,y-6,492],14,13,12)
    }
  }
  // Intercept stones before they reach the exposed upper return. The
  // air knife, raised lip and oblique duct guide dust outboard.
  cast('steel',[226,153,238,63,1038],[523,164,269,156,1104],[883,127,231,192,1186],
    [1132,99,174,137,1203],[1305,64,112,61,1199])
  sheet('recess',36,[403,941,1119,284,271],[618,921,1224,272,243],
    [991,1024,1303,211,193],[1141,1096,1276,184,167])
  const vents=far?3:7
  for(let j=0;j<vents;j++){
    const k=j/(vents-1),x=464+k*529,y=281-k*67,z=965+k*77,w=far?42:17
    sheet('steel',17,[x,z,z+182+k*65,y+6,y-10],[x+w,z+9,z+205+k*61,y+13,y-4])
  }
  cast('armor',[335,173,226,21,1108],[576,184,258,51,1222],
    [974,163,208,42,1321],[1302,71,117,17,1217])
  // Paired driving lights housed behind a projecting armored brow.
  cast('recess',[1639,-54,62,82,936],[1781,-61,69,161,936],
    [1888,-92,11,108,837],[1907,-72,-21,83,817])
  cast('steel',[1794,-81,5,74,897],[1861,-69,-1,111,861],[1924,-111,-29,65,818])
  cast('recess',[1794,-103,24,128,891],[1911,-134,-3,116,872],
    [1963,-126,-49,105,839])
  f.optic(1962,-66,839,43,'light')
  if(!far)f.optic(1941,-74,930,25)
  sheet('armor',44,[1781,807,1067,78,49],[1908,744,1002,33,9],[1992,735,895,1,-34])
  // A flexible hung cheek at the forward corner protects the return
  // tensioner. The lower rim rises sharply clear of the rolling surface.
  panel('steel',1453,65,[[164,7],[417,-105],[1234,-149],[1531,-91],[1486,44],
    [1136,131],[636,192],[362,146]])
  panel('armor',1503,61,[[417,-39],[546,-121],[931,-139],[1089,132],[773,187],[506,159]])
  panel('armor',1512,52,[[979,-144],[1368,-121],[1501,-51],[1391,58],[1120,118]])
  panel('recess',1558,14,[[536,-16],[621,-76],[892,-89],[953,29],[786,66],[535,41]])
  if(far)return
  // A shouldered shackle under the prow, with a fixed pin and keeper.
  turn('steel',[1977,-121,398],[2168,-131,349],41,46,13)
  turn('steel',[2143,-76,342],[2174,-155,343],55,47,15)
  turn('recess',[2174,-116,292],[2174,-116,392],36,36,15)
  turn('steel',[2174,-116,271],[2174,-116,403],21,24,13)
  pipe(12,[1196,161,341],[1366,164,391],[1612,83,341],[1651,58,325])
  pipe(18,[538,269,891],[838,257,919],[1072,201,949],[1137,168,939])
  pipe(11,[991,232,684],[1156,219,673],[1313,197,674],[1411,113,629])
  for(const x of [647,801,955]){
    turn('steel',[x,263-(x-647)*.14,712],[x+61,257-(x-647)*.14,843],15,16,11)
  }
  for(const x of [1417,1546]){
    const y=x===1417?125:95
    turn('steel',[x,y,1084],[x+38,y-41,1172],13,16,13)
  }
  for(const x of [1071,1356]){
    const y=x===1071?178:103
    bolt(x,y,1267,13)
  }
  f.piston([498,-11,1573],[951,-28,1580],31)
  for(const x of [591,817]){
    turn('steel',[x,-64,1574],[x,52,1578],22,25,16)
    bolt(x,83,1562,13,true)
  }
  for(const [x,y] of [[1108,-36],[1209,-68],[1401,-21],[1157,58]])bolt(x,y,1560,13,true)
  pipe(16,[237,194,683],[434,271,612],[803,253,681],[1218,184,653],[1758,79,521])
  pipe(17,[648,165,1304],[964,184,1311],[1203,129,1292],[1394,86,1206])
  f.piston([1670,22,733],[1941,-138,648],43)
  turn('steel',[1937,-151,634],[1937,-151,759],54,51,16)
  turn('recess',[1937,-151,752],[1937,-151,778],34,32,16)
  for(const x of [353,514,675]){
    turn('steel',[x,179,935],[x+37,278-(x-353)*.17,963],36,32,14)
    bolt(x+37,281-(x-353)*.17,963,13)
  }
}

function rearDrive(f:Mill,far:boolean,s:number){
  const {cast,sheet,panel,turn,vent,bolt,pipe}=f
  cast('steel',[-2061,-176,68,87,431],[-1883,-226,163,264,554],
    [-1572,-248,221,251,619],[-953,-231,218,285,612],[-329,-206,216,296,567],
    [118,-163,146,213,667],[467,-182,52,107,702])
  cast('recess',[-1942,6,106,71,824],[-1521,6,174,286,1067],
    [-1188,23,133,311,1033],[-776,46,137,261,936],[-343,27,113,141,815])
  sheet('steel',81,[-1977,279,773,131,76],[-1781,101,964,187,142],
    [-1408,182,1316,196,136],[-971,191,1254,183,149],
    [-645,236,959,213,139],[-201,324,804,192,174])
  // Intercoolers and generators are not mirror copies. The starboard
  // duct draws through a recessed fan and the opposite flank contains
  // the drive inverters and a bank of longitudinal vanes.
  if(s>0){
    sheet('armor',47,[-1898,452,826,136,127],[-1771,387,1083,203,157],
      [-1475,413,1198,233,198],[-1017,512,1033,182,147])
    turn('steel',[-1482,146,628],[-1482,233,628],291,261,29)
    turn('recess',[-1482,214,628],[-1482,247,628],237,236,34)
    turn('steel',[-1482,245,628],[-1482,269,628],75,71,16)
    if(!far){
      // Fixed cross guard. Leave clearance for the tips of the scrolled
      // impeller below it, including the stepped shaft cap in the centre.
      turn('steel',[-1731,287,657],[-1227,287,588],11,12,9)
      turn('steel',[-1464,286,377],[-1511,286,892],11,12,9)
      for(const [x,z] of [[-1731,657],[-1227,588],[-1464,377],[-1511,892]]){
        turn('steel',[x,204,z],[x,285,z],21,15,12)
        bolt(x,287,z,10)
      }
    }
  }else{
    cast('steel',[-1871,64,158,114,601],[-1712,51,236,247,617],
      [-1341,87,229,219,592],[-1039,92,159,214,612])
    sheet('armor',39,[-1857,332,539,162,184],[-1649,269,469,261,239],
      [-1378,263,434,242,213],[-1004,189,427,203,167])
    if(far)vent(-1497,237,649,456,253)
    else cast('recess',[-1739,166,245,126,649],[-1702,173,249,146,649],
      [-1283,172,248,144,649],[-1254,163,239,127,649])
    if(!far)for(const x of [-1659,-1517,-1375]){
      turn('steel',[x,117,841],[x,217,841],72,63,17)
      turn('recess',[x,206,841],[x,232,841],53,49,14)
      turn('steel',[x,221,841],[x,242,841],32,23,13)
    }
  }
  // Sponsons sweep inward at the waist, exposing the return shoes below
  // the race. The filter banks bridge the final drives near the back.
  cast('steel',[-2029,-97,59,83,863],[-1848,35,154,207,917],
    [-1479,44,229,244,1107],[-1247,69,226,191,1078],[-974,88,179,114,882])
  sheet('armor',48,[-2016,758,968,56,21],[-1833,694,1172,192,83],
    [-1587,914,1348,239,154],[-1274,904,1307,237,151],[-987,737,1054,189,104])
  cast('recess',[-1891,112,158,41,1024],[-1683,139,189,89,1098],
    [-1421,177,238,118,1114],[-1127,126,193,74,1016])
  vent(-1408,238,1087,208,149)
  sheet('armor',52,[-1199,337,754,183,146],[-877,314,1072,222,186],
    [-549,477,997,273,206],[-401,566,809,251,163])
  cast('armor',[-837,102,211,47,809],[-612,86,254,93,904],
    [-237,76,283,121,809],[143,46,249,158,792],[503,91,211,136,989])
  cast('steel',[-278,102,222,64,731],[-83,97,303,99,758],
    [118,124,307,91,764],[371,156,227,56,857])
  if(!far)vent(-87,297,772,171,86)
  // A pair of bridge irons carries the removable skirt clear of the
  // moving return links. Its hinge pin is parallel to the upper belt.
  cast('steel',[-1663,88,144,86,1263],[-1522,124,186,157,1312],
    [-1391,132,169,121,1336],[-1256,102,154,74,1298])
  cast('steel',[-1238,111,163,186,1279],[-1125,93,148,211,1249],[-962,52,99,184,1197])
  turn('steel',[-1543,128,1432],[-1138,147,1432],36,39,14)
  if(!far)for(const x of [-1486,-1397,-1288,-1176]){
    turn('recess',[x,152,1432],[x+37,152,1432],41,41,13)
    turn('steel',[x+3,152,1432],[x+28,152,1432],46,45,15)
  }
  // Access panels stop before the sprocket and open at the waist.
  panel('steel',1421,55,[[-1695,-22],[-1543,-153],[-1086,-146],[-788,43],
    [-1104,149],[-1519,159],[-1664,89]])
  panel('armor',1467,56,[[-1648,13],[-1508,-103],[-1334,-89],[-1167,111],[-1471,153],[-1618,104]])
  panel('armor',1472,51,[[-1303,-114],[-1091,-107],[-941,-39],[-847,49],[-1109,133]])
  panel('recess',1519,13,[[-1597,33],[-1466,-39],[-1397,-13],[-1334,81],[-1487,116]])
  // Thermal shutter in the tail. Its inclined vanes shield the hot duct.
  cast('steel',[-2118,-153,26,159,522],[-2079,-146,123,237,507],[-1922,-118,146,266,486])
  cast('recess',[-2137,-81,39,147,488],[-2059,-99,103,196,489])
  if(far)return
  for(let i=0;i<5;i++){
    const x=-1584+i*39
    turn('steel',[x,23,1532],[x+65,92,1532],11,11,7)
  }
  for(const [x,y] of [[-1613,75],[-1511,-52],[-1072,-18],[-1127,71]])bolt(x,y,1519,14,true)
  for(let k=0;k<4;k++)turn('steel',[-2137,-67+k*33,348],[-2136,-64+k*34,627],11,11,8)
  pipe(19,[-2073,91,613],[-1866,168,673],[-1819,188,827],[-1755,208,876])
  f.piston([-1222,101,907],[-802,169,1047],34)
  f.piston([-628,133,968],[-192,207,918],31)
  for(const z of [158,823]){
    turn('steel',[-2121,-139,z],[-1972,-89,z+23],38,54,19)
    turn('steel',[-2113,-146,z-76],[-2113,-146,z+42],51,49,18)
  }
}

// A shallow boat tail leaves the hot side of each drive accessible
// between the tracks. The oil sump sits above the two sacrificial runners.
function undertray(f:Mill,far:boolean){
  const {cast,turn}=f
  cast('steel',[-1935,-165,-119,148],[-1652,-301,-122,403],
    [-1041,-341,-124,587],[207,-308,-116,528],[1331,-255,-102,412],
    [1762,-189,-82,316],[2079,-141,-73,117])
  if(far)return
  for(const s of [-1,1]){
    cast('steel',[-1834,-241,-176,36,s*261],[-1491,-351,-211,52,s*401],
      [-976,-382,-291,59,s*476],[391,-359,-216,55,s*451],
      [1492,-281,-177,53,s*339],[1921,-167,-92,31,s*226])
    cast('armor',[-1326,-377,-304,39,s*416],[-1067,-393,-341,44,s*459],
      [229,-374,-297,47,s*438],[1339,-303,-213,32,s*336],[1613,-257,-184,24,s*306])
    turn('steel',[1491,-231,s*463],[1899,-133,s*407],32,34,15)
  }
  for(const [x,y,end,bottom,w] of [[-1288,-344,-786,-359,283],[-739,-357,118,-337,342],
    [154,-332,714,-311,321],[759,-307,1254,-271,213]]){
    cast('armor',[x,y,y+44,w-71],[x+77,y-3,y+65,w],
      [end-82,bottom,bottom+69,w],[end,bottom+9,bottom+79,w-51])
    for(const s of [-1,1])for(const [at,h] of [[x+87,y],[end-97,bottom]]){
      const z=s*(w-58)
      turn('steel',[at,h+4,z],[at,h-13,z],19,16,7)
    }
  }
  turn('recess',[-487,-326,0],[-487,-363,0],97,88,21)
  turn('steel',[-487,-354,0],[-487,-374,0],53,49,8)
}

export function monarch(far:boolean,design:Design,system:string):Battery{
  // The pivot is also the simulator's neutral firing anchor.
  const x=system?fireOffsets(design)[0].x*1000:-261
  const core=forge(far,1),{cast,turn}=core
  undertray(core,far)
  cast('steel',[-2067,-151,31,269],[-1788,-298,182,582],
    [-1034,-322,162,678],[-357,-289,236,737],[714,-203,203,638],
    [1477,-241,66,477],[1873,-153,9,318],[2116,-78,-16,139])
  cast('armor',[-2077,-117,114,96],[-1797,-97,204,247],[-1487,23,239,291],
    [-841,36,207,265],[-491,141,219,218])
  cast('steel',[174,83,243,339],[781,48,164,273],[1436,-45,79,286],
    [1861,-111,-29,231],[2125,-149,-75,124])
  cast('armor',[327,119,207,73],[533,127,232,138],[1094,57,168,186],
    [1677,-45,38,155],[2044,-115,-31,219],[2236,-114,-79,78])
  cast('recess',[353,136,199,74],[549,177,248,133],[733,137,219,137],[826,107,174,97])
  cast('glass',[604,171,237,106],[769,147,203,103],[819,146,182,74])
  cast('armor',[305,159,237,111],[452,216,271,175],[676,221,249,141],[812,188,211,111])
  // The winch sits in a trough cut into the glacis. Its cap drops
  // below the cheeks and the fairlead is recessed in the stem.
  cast('recess',[882,66,144,163],[1121,91,155,189],
    [1472,24,98,176],[1709,-42,36,161],[1812,-65,12,82])
  cast('armor',[889,104,165,89],[1132,126,164,132],[1438,54,102,119],
    [1656,6,49,101],[1739,-4,31,78])
  cast('steel',[1758,-149,15,144],[1964,-159,-18,216],[2212,-176,-78,122])
  cast('recess',[2124,-153,-46,154],[2242,-149,-98,121])
  if(!far){
    turn('steel',[2217,-92,-117],[2217,-92,117],16,16,12)
    turn('steel',[2237,-153,-104],[2237,-153,104],16,16,15)
    for(const s of [-1,1]){
      turn('steel',[2227,-159,s*107],[2226,-83,s*118],16,14,14)
      turn('steel',[1094,151,s*146],[1498,84,s*127],13,14,11)
      turn('steel',[1492,84,s*127],[1783,12,s*91],14,11,11)
      core.bolt(1105,161,s*77,12)
    }
    core.pipe(9,[1137,156,-75],[1202,153,-75],[1202,153,75],[1136,155,75])
  }
  if(!far)core.vent(-1613,238,0,296,198)
  turn('steel',[x,137,0],[x,278,0],677,659,44)
  turn('recess',[x,257,0],[x,343,0],603,592,43)
  turn('steel',[x,303,0],[x,351,0],639,619,48)
  turn('recess',[x,344,0],[x,377,0],552,528,48)
  if(!far)for(let j=0;j<20;j++){
    const a=j*Math.PI/10
    const c=Math.cos(a),s=Math.sin(a)
    turn('steel',[x+613*c,226,613*s],[x+591*c,356,591*s],36,23,10)
    core.bolt(x+592*c,354,592*s,13)
  }
  if(!system){
    turn('armor',[x,366,0],[x,409,0],548,492,36)
    cast('steel',[x-306,404,488,212],[x-121,382,581,241],[x+166,361,529,225],[x+291,369,452,104])
    core.vent(x-43,568,0,163,254)
  }
  const hull=core.finish()
  for(const s of [-1,1]){
    const f=forge(far,s)
    foredeck(f,far,s)
    rearDrive(f,far,s)
    hull.add(f.finish())
  }
  if(!far){
    // This tank drives two independent intercoolers. The right bank
    // circulates continuously. The left set of shutters breathes under load.
    const fan=forge(false,1)
    for(let i=0;i<11;i++){
      const a=i*2*Math.PI/11
      fan.turn('steel',[-1482+58*Math.cos(a),258,628+58*Math.sin(a)],
        [-1482+211*Math.cos(a+.31),258,628+211*Math.sin(a+.31)],11,9,8)
      fan.turn('steel',[-1482+107*Math.cos(a+.22),259,628+107*Math.sin(a+.22)],
        [-1482+206*Math.cos(a+.43),259,628+206*Math.sin(a+.43)],10,8,7)
    }
    hull.add(hinge(fan.finish(),'spin','xz',-1.482,.628,2*Math.PI))
    const rails=forge(false,-1)
    for(const z of [534,761]){
      rails.turn('steel',[-1732,258,z],[-1252,258,z],14,14,12)
    }
    for(let j=0;j<6;j++){
      const x=-1676+j*72
      rails.turn('steel',[x,261,511],[x,261,782],11,11,9)
      const vane=forge(false,-1)
      vane.sheet('steel',13,[x-11,531,766,258,258],[x+4,534,764,270,270],
        [x+56,544,754,273,273])
      vane.turn('steel',[x+47,273,551],[x+47,273,747],7,7,6)
      hull.add(hinge(vane.finish(),'vent','xy',x*.001,.261,.93))
    }
    hull.add(rails.finish())
  }
  const limit=120*Math.PI/180
  return {gear:'treads',hull,deck:monarchMount(far,system),ring:.417,axis:.376,sweep:[-limit,limit],
    // The long pressure jacket is lowest on either front fender.
    // Recover a little travel over the winch and through the waist.
    elevation:()=>.33,
    depression:c=>.21+(system==='voidlance'?.054:.062)*Math.max(0,(c-.966)/.034)+.061*Math.max(0,1-2*Math.abs(c)),
    finish:[0x637780,0x7c6b5c],fit:gun=>monarchRifle(far,gun)}
}
