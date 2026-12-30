import {hinge} from './actuator.ts'
import {siegeDucts} from './batteryHandling.ts'
import {billet,type Carving} from './outriderMill.ts'
import type {Battery} from './fieldBattery.ts'
import {siegeTraverse} from './siegeTraverse.ts'
import {siegeBreech} from './siegeBreech.ts'

// A low, continuous track tub. The crew capsule and the turbine exchange
// as complete skids ahead of the barbette. All vertical dimensions on this
// chassis reference the sprung datum, 579 above the contact patch.
function chassis(far:boolean,pivot:number,id:string){
  const a=billet(far)
  const {stock,rod}=a
  stock('steel',[[-1820,-169,180,531],[-1600,-330,261,644],[-1170,-368,275,655],
    [1170,-368,282,655],[1630,-246,226,616],[1916,42,138,481]],.283)
  stock('recess',[[-1774,122,253,546],[-1535,168,289,759],[1322,176,267,796],[1819,105,187,559]])
  stock('armor',[[-1764,170,281,552],[-1602,195,346,662],[195,214,341,715],
    [1480,190,312,727],[1876,128,186,556],[1934,73,117,514]])
  stock('steel',[[1484,-279,-130,519],[1678,-195,-102,589],[1950,47,103,535]])
  stock('recess',[[1633,-172,-135,541],[1902,52,78,517],[1949,91,102,498]],0)
  stock('armor',[[1626,-197,-139,473],[1910,35,77,426],[1958,70,92,389]],.265)
  // The stationary ring projects above the aft deck but stays below
  // both service skids at the front. The rotating skirt nests around it.
  const n=far?16:40
  rod('steel',[pivot,330,0],[pivot,387,0],793,766,n)
  rod('armor',[pivot,373,0],[pivot,408,0],751,725,n)
  rod('recess',[pivot,401,0],[pivot,475,0],683,689,n)
  if(!far){
    rod('trim',[pivot,408,0],[pivot,420,0],698,699,n)
    for(const z of [-424,424]){
      stock('steel',[[-1572,-338,-300,62,z],[-1170,-390,-325,61,z],
        [1160,-390,-342,61,z],[1580,-280,-250,39,z]])
    }
    for(const x of [-1439,-922,-292,315,884,1383])
      stock('steel',[[x-17,-379,-287,454],[x+17,-379,-287,454]],0)
    // Sloped access door for the final drives. The tow bar between
    // the hinges is above the departure angle of the lower run.
    stock('recess',[[-1847,-171,151,441],[-1786,-205,194,459]])
    stock('armor',[[-1860,-160,135,395],[-1840,-172,149,412]])
    rod('steel',[-1854,-149,-497],[-1854,-149,497],30)
    for(const z of [-271,271]){
      rod('trim',[-1854,-149,z-50],[-1854,-149,z+50],38)
      stock('steel',[[-1887,-147,-6,34,z],[-1851,-149,23,37,z]])
    }
    for(const z of [-310,-166,-28,111,248]){
      stock('steel',[[1884,108,146,58,z],[1933,91,123,48,z]],.15)
    }
  }
  for(const s of [-1,1]){
    const {stock,rod,panel,lathe,optic,vent}=a.sides(s)
    // The crown of the moving return sits at 154. Bridge over it.
    // Only the outboard mudguards hang below the upper run.
    stock('steel',[[-1869,151,235,163,902],[-1620,195,286,341,967],
      [682,192,307,324,955],[1119,172,255,203,907],[1463,151,176,123,846]])
    stock('recess',[[-1687,197,294,307,974],[-1430,227,338,342,951],
      [733,229,323,325,947],[1336,193,232,161,923]])
    stock('armor',[[-1832,205,287,163,887],[-1619,208,398,321,978],
      [-1337,234,410,368,979],[-981,253,386,364,1006],[-884,274,340,313,1035]])
    stock('armor',[[-915,253,351,294,1041],[-741,241,376,301,1054],
      [124,217,378,315,1037],[473,215,344,341,1012],[584,212,293,293,1021]])
    stock('armor',[[527,211,321,339,983],[677,210,365,338,948],
      [1052,189,326,232,917],[1396,156,265,167,894],[1584,142,176,137,855]])
    stock('recess',[[681,318,363,145,1051],[739,316,366,131,1033],[1080,288,337,108,952],[1294,241,289,79,917]],.15)
    stock('team',[[717,336,371,112,1031],[785,332,367,104,1018],[1071,292,339,83,964],[1227,249,312,67,926]],.16)
    stock('steel',[[1192,217,316,86,944],[1287,182,304,139,936],[1513,141,248,116,878]],.18)
    panel('steel',1290,38,[[-1614,7],[-1312,-101],[409,-93],[761,32],[728,169],
      [582,270],[-1201,264],[-1632,171]],0)
    panel('armor',1318,49,[[-1621,132],[-1531,41],[-1281,-4],[-948,8],[-838,177],
      [-908,336],[-1423,365],[-1604,307]])
    panel('armor',1320,56,[[-879,13],[-732,-118],[-236,-121],[-96,-32],[-165,314],[-767,311]])
    panel('armor',1320,56,[[-54,-40],[80,-118],[437,-103],[650,52],[578,310],[-118,314]])
    panel('steel',1315,44,[[552,246],[567,76],[681,76],[790,170],[727,237],[632,267]])
    panel('team',1369,10,[[103,-86],[377,-81],[477,-26],[64,-39]],0)
    // Lamps on the nose, exhaust silencers and brake lights aft.
    stock('steel',[[1312,198,281,148,941],[1495,141,278,126,876],[1580,137,235,111,848]])
    stock('glass',[[1577,148,216,88,847],[1591,158,213,80,845]])
    stock('light',[[1591,173,202,53,858],[1596,177,201,50,855]],0)
    stock('steel',[[-1824,160,317,193,941],[-1591,221,341,201,961]])
    lathe('steel',231,951,[[-1881,70],[-1881,94],[-1821,101],[-1788,101]],far?8:20)
    lathe('recess',231,951,[[-1884,76],[-1878,76]],far?8:18)
    stock('heat',[[-1829,268,289,29,792],[-1824,263,289,35,796]],0)
    if(far)continue
    vent(-73,378,1086,288,181)
    for(const x of [-188,-132,-76,-20,36])
      stock('steel',[[x,385,394,87,1086],[x+22,389,400,87,1086]],0)
    // Removable track skirts hang from hinge rails. Recessed handles
    // leave the drive hub and idler accessible below the angled ends.
    for(const [x,y,l] of [[-1190,301,331],[-492,237,395],[245,240,366],[656,176,123]]){
      const z=x< -900?1365:x>625?1354:1374
      const w=l/2
      panel('recess',z,6,[[x-w,y-47],[x+w-30,y-47],[x+w,y+9],[x+w-22,y+23],[x-w+22,y+23]],0)
      rod('steel',[x-w+9,y-12,z+18],[x+w-6,y-12,z+18],15,15,8)
      for(const d of [-1,1]){
        const c=x+d*(w-41)
        rod('trim',[c-16,y-12,z+18],[c+16,y-12,z+18],19,19,8)
        panel('steel',z-8,31,[[c-24,y-93],[c+26,y-88],[c+23,y-3],[c-21,y-3]])
        rod('trim',[c,y-71,z+19],[c,y-71,z+32],11,11,6)
      }
    }
    for(const x of [-1374,-1023,-642,-302,109,367,648]){
      const y=x< -900?80:x>600?103:-55,z=x< -900?1367:x>600?1359:1376
      rod('steel',[x,y,z-7],[x,y,z+7],18,18,8)
      rod('trim',[x,y,z+7],[x,y,z+14],11,11,6)
    }
    // Rails follow the sponson breaks, with a standoff at each end.
    for(const [x1,x2,y,z] of [[-152,124,401,1230],[321,525,365,1287]]){
      rod('steel',[x1,y,z],[x2,y,z],11,11,8)
      for(const x of [x1,x2]){
        rod('steel',[x,y-68,z],[x,y,z],13,12,8)
        rod('trim',[x,y-6,z],[x,y+7,z],14,14,6)
      }
    }
    for(const d of [-1,1]){
      rod('steel',[1411,258,882+117*d],[1588,233,845+115*d],12,12,8)
      rod('steel',[1588,233,845+115*d],[1601,162,845+97*d],12,12,8)
    }
    rod('steel',[1588,233,730],[1588,233,960],11,11,8)
    optic(1595,184,792,15,'light')
    stock('steel',[[1687,-122,79,43,479],[1859,-49,126,42,493],[1978,18,94,36,502]])
    rod('steel',[1972,53,426],[1972,53,579],45,45,14)
    rod('trim',[1972,53,569],[1972,53,598],36,30,14)
    rod('recess',[1972,53,596],[1972,53,599],15,15,10)
    rod('steel',[1772,-6,523],[1415,223,680],18)
    // Front track deflector lies ahead of the climbing arc.
    stock('steel',[[1649,-128,115,49,715],[1775,-49,87,63,703],[1827,48,79,56,662]])
    stock('armor',[[1699,-132,0,34,716],[1799,-21,51,53,713],[1852,34,57,33,669]])
    for(const d of [-1,1]){
      rod('steel',[-1888,231,951+56*d],[-1871,231,951+56*d],6,6,6)
      rod('trim',[-1838,185,808+33*d],[-1813,185,808+33*d],9,9,7)
    }
  }
  const crane=far?a:billet(false)
  serviceGear(a,id,crane)
  skids(a)
  const hull=a.finish()
  if(!far){
    // The reload boom swings outward about its bolted turntable. A
    // vertical lift here would clip the rotating magazine over it.
    hull.add(hinge(crane.finish(),id==='mlrs'?'charge':'feed','xz',-1.493,-1.275,-.187))
    siegeDucts(hull)
  }
  return hull
}

// Port loading crane stowed fore-and-aft, starboard power pack and
// reloads. Keep every fitting below the swept floor of the bustle.
function serviceGear(a:Carving,id:string,crane:Carving){
  const {far,stock,rod,lathe,panel}=a
  const base=a.sides(-1)
  // A continuous stringer feeds the two crane pivots on the outboard
  // edge. The top link folds back over the inboard return cylinder.
  base.stock('recess',[[-1839,259,365,124,1161],[-1570,326,421,327,1187],
    [-774,312,402,282,1211],[-353,318,385,233,1159],[-148,346,391,112,1189]])
  base.stock('steel',[[-1735,265,406,59,1408],[-1420,233,421,134,1434],
    [-992,249,413,137,1411],[-842,272,393,89,1391],[-544,293,369,66,1364]])
  base.rod('steel',[-1493,357,1275],[-1493,456,1275],232,201,far?10:24)
  base.rod('armor',[-1493,447,1275],[-1493,486,1275],188,161,far?10:24)
  const k=crane.sides(-1)
  k.stock('armor',[[-1693,468,542,71,1241],[-1592,445,566,141,1238],
    [-1407,431,582,159,1252],[-1062,433,547,112,1274],[-636,412,508,102,1313],[-461,424,489,71,1305]])
  k.panel('steel',1377,78,[[-1548,488],[-1508,433],[-651,387],[-491,439],[-605,484],[-1376,532]])
  k.rod('steel',[-1532,495,1044],[-1532,495,1441],86,83,far?9:20)
  k.rod('trim',[-1532,495,1436],[-1532,495,1473],61,55,far?9:18)
  k.rod('recess',[-1532,495,1471],[-1532,495,1479],27,27,10)
  k.rod('steel',[-479,453,1028],[-479,453,1396],68,75)
  k.rod('armor',[-479,453,1396],[-479,453,1412],43,38)
  k.stock('steel',[[-1484,429,481,64,1017],[-1278,421,516,89,1026],[-566,404,504,84,1101],[-401,419,477,87,1115]])
  k.rod('steel',[-1395,468,939],[-830,474,999],51,54)
  k.rod('trim',[-842,473,999],[-469,465,1039],29,27)
  k.rod('brass',[-1523,483,1071],[-728,464,1166],17,19)
  // Powerhead, rear roller coupling and inboard hook out of the blast.
  if(!far){
    k.rod('steel',[-1507,467,1101],[-1401,457,912],62,57)
    k.rod('trim',[-1409,466,930],[-1401,457,886],32,32)
    k.rod('steel',[-1693,441,1130],[-1693,422,1031],22)
    k.rod('steel',[-1693,422,1031],[-1604,437,1016],22)
    k.rod('steel',[-1604,437,1016],[-1593,473,1079],22)
    k.rod('steel',[-1498,563,1313],[-1098,535,1351],16)
    k.rod('steel',[-1098,535,1351],[-570,507,1356],16)
    k.stock('team',[[-1068,513,551,94,1278],[-923,493,537,91,1292]],.098)
    for(const x of [-1421,-1012,-739,-572]){
      const t=(x+1421)/849
      k.rod('trim',[x,491-42*t,1443],[x,491-42*t,1468],19,18,6)
    }
    for(const x of [-1188,-911]){
      const z=967+(x+1188)*.114
      k.rod('steel',[x-23,479,z],[x+23,481,z],62,62)
      k.rod('armor',[x-16,479,z],[x+17,481,z],63,63)
    }
    // Two plate clamps at the outer shear seam transfer load into the keel.
    for(const x of [-1390,-1060]){
      base.panel('armor',1464,95,[[x-71,290],[x-33,146],[x+52,153],[x+82,327],
        [x+41,413],[x-48,416]])
      base.rod('steel',[x,297,1547],[x,297,1577],39,39)
      base.rod('trim',[x,297,1576],[x,297,1590],24,23,6)
    }
  }
  // Starboard insulated stowage trough with one rack per feed type.
  stock('steel',[[-1706,285,381,169,1102],[-1546,284,451,299,1151],[-1175,327,419,293,1170],
    [-452,311,414,237,1169],[-306,367,400,218,1131]])
  stock('recess',[[-1674,369,459,188,1097],[-1388,414,468,232,1115],[-539,409,447,214,1123],[-477,394,430,172,1125]])
  const count=id==='barrage'?4:id==='mlrs'?2:3
  const r=id==='barrage'?45:id==='mlrs'?81:63
  for(let i=0;i<count;i++){
    const z=1121+(i-(count-1)*.5)*(2*r+13)
    lathe('steel',489,z,[[-1515,r*.88],[-1472,r],[-578,r*.96],[-516,r*.79]],far?7:14)
    lathe('armor',489,z,[[-1465,r],[-1394,r+5],[-845,r+4],[-773,r]],far?8:16)
    if(!far){
      lathe('recess',489,z,[[-1521,r*.71],[-1513,r*.73]],12)
      lathe('trim',489,z,[[-1513,r*.82],[-1464,r*.84]],12)
      lathe('steel',489,z,[[-517,r*.7],[-492,r*.68],[-485,r*.52]],12)
      lathe('brass',489,z,[[-489,r*.49],[-448,r*.36]],12)
      lathe('steel',489,z,[[-1345,r+6],[-1303,r+6]],14)
    }
  }
  for(const [x,y] of [[-1348,558],[-766,547]]){
    stock('steel',[[x-24,468,y+r-27,227,1121],[x+24,454,y+r-26,227,1121]])
    rod('steel',[x,394,1386],[x,y+r-36,1345],19)
    rod('trim',[x,420,1332],[x,420,1429],24,23,8)
  }
  panel('armor',1312,106,[[-1664,323],[-1531,216],[-1237,224],[-827,331],
    [-642,408],[-737,452],[-1443,493]])
  // Grated steps over the side skirts allow access to the loader shackle.
  for(const side of [-1,1]){
    const {rod,panel,stock}=a.sides(side)
    stock('steel',[[192,319,386,211,1117],[337,302,415,228,1095],[547,278,353,174,1054]])
    stock('armor',[[198,348,399,163,1129],[311,356,438,175,1130],[523,322,387,130,1071]])
    if(far)continue
    for(const x of [339,376,413,450]){
      const y=431-(x-339)*.23
      rod('steel',[x,y,993],[x,y,1229],11)
    }
    for(const [x,y] of [[-494,49],[242,53]]){
      panel('steel',1370,17,[[x-155,y-21],[x+136,y-21],[x+159,y+13],[x+129,y+51],[x-118,y+51]])
      panel('recess',1385,9,[[x-114,y-10],[x+97,y-10],[x+106,y+24],[x-92,y+24]],0)
      rod('steel',[x-96,y+8,1404],[x+107,y+8,1404],12,12,8)
      for(const d of [-1,1]){
        const t=x+d*104
        rod('trim',[t,y+8,1397],[t,y+8,1424],17,16,6)
      }
    }
    rod('steel',[392,234,1265],[874,184,1173],16)
    rod('steel',[874,184,1173],[1266,103,1151],16)
    rod('steel',[1266,103,1151],[1352,119,1011],17)
    for(const [x,y,z] of [[497,224,1256],[947,172,1168],[1194,117,1147]]){
      rod('trim',[x-23,y+8,z+4],[x+23,y-6,z-4],22)
      rod('steel',[x,y,z],[x-36,y+86,z-32],18)
    }
  }
}

function skids(a:Carving){
  const {stock,rod,optic,vent,far}=a
  // Offset command capsule with a split periscope bank. To starboard,
  // recessed shutters open above the front turbine during a firing cycle.
  stock('recess',[[377,287,373,201,-320],[641,261,475,353,-371],[1389,229,385,351,-393],[1734,202,268,283,-364]])
  stock('armor',[[386,321,414,237,-358],[564,325,518,327,-397],
    [989,280,514,363,-408],[1318,264,404,331,-390],[1713,190,267,303,-378],[1834,165,192,205,-322]])
  stock('steel',[[746,443,552,263,-451],[1023,416,538,269,-429],[1237,357,484,224,-395]])
  stock('glass',[[1170,421,484,229,-404],[1239,394,461,221,-390],[1289,395,442,207,-383]])
  stock('armor',[[821,524,561,226,-455],[1047,496,554,237,-436],
    [1266,456,503,240,-397],[1291,457,487,223,-391]])
  stock('steel',[[463,308,389,237,358],[663,257,441,360,377],[1413,221,424,347,371],[1715,180,237,242,360]])
  stock('armor',[[495,317,418,239,366],[633,317,462,331,394],
    [1359,312,462,323,385],[1661,228,306,309,377],[1803,156,199,207,325]])
  vent(832,462,363,309,425)
  vent(1164,462,363,292,425)
  stock('team',[[1361,385,461,103,407],[1513,340,388,123,393],[1728,209,257,89,351]],.08)
  rod('steel',[651,487,-410],[651,547,-410],171,169,far?10:24)
  rod('armor',[651,543,-410],[651,568,-410],150,144,far?10:24)
  if(far)return
  for(const x of [698,762,826,890,954,1031,1095,1159,1223,1287]){
    stock('steel',[[x,466,473,177,363],[x+33,473,485,177,363]],0)
  }
  for(const z of [-597,-489,-342,-213]){
    stock('steel',[[1188,423,489,13,z],[1298,406,471,9,z+31]])
  }
  stock('steel',[[940,531,586,65,-145],[1134,483,574,72,-154],[1209,466,541,59,-161]])
  optic(1208,513,-164,31,'light')
  rod('recess',[651,567,-410],[651,572,-410],98,98,22)
  rod('armor',[651,572,-410],[651,577,-410],86,86,22)
  rod('steel',[578,595,-435],[716,595,-435],9)
  for(const x of [581,713])rod('steel',[x,561,-435],[x,595,-435],11)
  for(const z of [-543,-208]){
    stock('steel',[[1309,335,419,65,z],[1581,255,334,51,z],[1686,213,293,42,z]],.131)
    rod('trim',[1366,387,z],[1629,300,z],11)
    for(const x of [1375,1418,1461,1503]){
      const y=391-(x-1375)*.33
      stock('recess',[[x,y-11,y,28,z+13],[x+18,y-11,y-6,28,z+11]],0)
    }
  }
  for(const z of [108,621]){
    rod('steel',[674,448,z],[1379,448,z],27)
    for(const x of [705,975,1025,1321])rod('trim',[x-10,452,z],[x+10,452,z],29)
    stock('steel',[[1355,394,477,27,z],[1615,276,345,27,z-24],[1748,205,251,24,z-47]])
  }
  stock('recess',[[615,304,328,53],[1538,273,301,47],[1697,201,259,32]])
  // Transport lock stowed flat between the two skids. The open end
  // folds forward so raising the gun always clears the nose.
  rod('steel',[871,354,-118],[871,354,118],61,61,16)
  for(const s of [-1,1]){
    const {rod,stock}=a.sides(s)
    stock('steel',[[678,323,352,35,51],[849,314,403,42,61],[953,321,367,28,56]])
    rod('trim',[871,354,87],[871,354,131],37,37)
    stock('armor',[[888,348,390,28,38],[992,333,385,31,41],
      [1311,297,355,32,41],[1372,301,342,29,89]])
    rod('steel',[1318,332,61],[1397,333,140],26,29)
    rod('steel',[1387,336,134],[1461,349,143],39,31)
    rod('rubber',[1389,358,118],[1468,362,124],21,19)
    rod('trim',[1167,348,40],[1237,344,41],21)
  }
  stock('recess',[[1714,53,176,271],[1884,22,151,369],[1942,81,120,352]])
  for(const z of [-264,-172,-80,12,104,196]){
    stock('steel',[[1844,108,158,19,z],[1951,61,143,17,z]],.18)
  }
}

export function fieldHowitzer(far:boolean,id:string,pivot:number):Battery{
  const axis=.795
  return {
    hull:chassis(far,pivot*1000,id),gear:'treads',deck:siegeTraverse(far,id,axis*1000),
    // The rear-biased race has enough deck clearance to traverse
    // without lifting the turret off its stationary bearing.
    ring:.443,axis,rise:0,finish:[0x526568,0x725f4d],
    fit:gun=>({length:1,breadth:1,weapon:siegeBreech(far,gun)})
  }
}
