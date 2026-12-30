import * as T from 'three'
import {makeShell,type Point,type Surface} from './hulls.ts'
import {billet,type Carving,type CastPart} from './outriderMill.ts'
import type {Battery} from './fieldBattery.ts'
import {riotFeed} from './lightCarriages.ts'
import {riotReceiver} from './riotFeeds.ts'
import {riotStation} from './riotBattery.ts'
import {riotTube} from './riotBarrels.ts'
import {riotTrunnion} from './riotTrunnions.ts'

// Close assault: a low swept nose, armored hydraulic accumulators over
// the two belts, and a folding V share. The bore sits low enough to fire
// down the slope. Set the sponsons into the track guards for a broadside.
const axle=.359,ring=.364,pivot=-360

function pressurePack(a:Carving,s:number){
  const {stock,lathe,rod}=a.sides(s)
  const n=a.far?9:22
  const y=258,z=1137
  stock('steel',[[-1372,132,271,47,895],[-1162,81,333,162,1013],[-714,96,267,199,1056],[88,96,173,145,1008],[268,113,182,87,883]],.16)
  lathe('steel',y,z,[[-1087,72],[-1017,128],[-929,141],[-127,141],[6,126],[107,61]],n)
  lathe('recess',y,z,[[-913,142],[-314,143]],n)
  for(const x of [-909,-318])lathe('armor',y,z,[[x-41,139],[x-24,159],[x+22,159],[x+48,137]],n)
  stock('armor',[[-1061,271,327,73,1036],[-881,287,374,162,1054],[-686,315,387,175,1039],[-433,302,384,149,1013]],.15)
  stock('armor',[[-419,288,379,147,1016],[-169,283,381,175,1047],[36,254,383,126,1082],[146,187,315,68,1006]],.14)
  stock('team',[[-633,329,390,164,1037],[-525,318,387,155,1022]],.14)
  if(a.far)return
  lathe('steel',y,z,[[-856,143],[-763,148],[-371,144]],22)
  lathe('trim',y,z,[[-837,150],[-811,151]],22)
  lathe('trim',y,z,[[-406,150],[-385,149]],22)
  lathe('steel',y,z,[[-1097,81],[-1088,106],[-1048,105]],20)
  lathe('trim',y,z,[[-1116,53],[-1086,58]],18)
  lathe('recess',y,z,[[-1122,36],[-1112,41]],14)
  for(const x of [-904,-314]){
    stock('steel',[[x-71,121,188,86,1183],[x-44,98,292,54,1231],[x+43,126,301,61,1231],[x+68,117,201,58,1185]],.16)
    rod('steel',[x,247,1266],[x,247,1309],47,44,16)
    rod('trim',[x,247,1307],[x,247,1324],26,24,8)
  }
  rod('recess',[-1029,184,1189],[-1176,182,1166],24,21)
  rod('steel',[-1159,182,1167],[-1253,258,1057],22)
  rod('trim',[-1167,181,1168],[-1184,199,1144],23)
  rod('recess',[-274,232,1277],[61,219,1251],18)
  rod('steel',[53,219,1252],[153,211,1156],19)
  rod('trim',[103,213,1203],[116,212,1189],22)
  stock('recess',[[-881,346,375,86,1059],[-684,329,394,102,1048],[-648,327,389,77,1041]],.13)
  for(let j=0;j<5;j++){
    const x=-854+j*37
    stock('steel',[[x,357,380+j*3,78,1063],[x+18,344,392+j*3,82,1057]],.11)
  }
  rod('steel',[-341,367,1084],[-87,358,1127],18,16)
  rod('trim',[-114,361,1123],[63,335,1106],11)
}

// The cooling trunk is fixed between the final drives. Its rain lip
// projects beyond the intake and the recovery eyes are tied into the
// lower hull, clear of both tread returns.
function transom(a:Carving){
  const {stock}=a
  stock('steel',[[-1526,151,194,211],[-1447,108,223,316],[-1339,113,242,355]],.16)
  stock('recess',[[-1467,-61,171,264],[-1421,-88,186,297]],.12)
  stock('steel',[[-1509,-97,-46,209],[-1444,-127,-22,283],[-1352,-142,11,319]],.14)
  if(a.far)return
  for(let k=0;k<4;k++){
    const y=-35+k*48
    stock('steel',[[-1508,y,y+13,236],[-1461,y+19,y+39,245]],.12)
  }
  // The dorsal inspection panel wraps down the slope. Stand the return
  // pipes off it on individual clamps so they read in the rear view.
  stock('steel',[[-1407,194,239,151],[-1272,286,332,181],[-1179,331,386,214]],.11)
  stock('recess',[[-1398,225,244,124],[-1234,322,357,162]],.12)
  stock('armor',[[-1383,227,261,96],[-1255,306,353,139]],.12)
  for(const s of [-1,1]){
    const {stock,rod,panel,lathe}=a.sides(s)
    stock('steel',[[-1492,-71,117,53,313],[-1421,-136,199,68,351],[-1292,-126,213,105,445]],.18)
    for(const z of [288,383]){
      panel('steel',z,34,[[-1573,-64],[-1536,-88],[-1449,-61],[-1433,41],[-1545,16],[-1573,-8]])
    }
    rod('steel',[-1533,-37,277],[-1533,-37,424],23,23,10)
    rod('trim',[-1533,-37,415],[-1533,-37,433],31,28,6)
    lathe('steel',110,315,[[-1518,42],[-1462,53]],10)
    lathe('glass',110,315,[[-1523,28],[-1513,35]],10)
    lathe('heat',110,315,[[-1526,17],[-1521,18]],8)
    rod('steel',[-1456,193,216],[-1208,360,302],24,21,10)
    rod('trim',[-1379,245,243],[-1354,262,251],27,27,8)
    rod('steel',[-1255,322,287],[-1135,354,415],22,19,8)
    stock('steel',[[-1431,243,289,63,703],[-1294,289,361,128,757],[-1222,319,386,143,763]],.16)
    stock('recess',[[-1419,262,301,39,706],[-1281,321,368,84,752],[-1256,324,376,74,755]],.13)
    for(let i=0;i<3;i++){
      const x=-1402+i*46,y=301+i*22
      stock('steel',[[x,y-21,y+3,46+i*10,716+i*13],[x+24,y-26,y+21,49+i*10,721+i*13]],.12)
    }
  }
}

function tub(far:boolean){
  const a=billet(far),guards=billet(far)
  const {stock,rod}=a
  stock('steel',[[-1451,-91,196,343],[-1218,-169,299,668],[-763,-189,311,836],[-355,-179,294,731],[73,-157,297,679],[394,-178,232,778],[777,-149,157,718],[1192,-66,74,384]],.17)
  stock('armor',[[-1221,-199,-23,331],[-694,-244,-94,571],[144,-211,-56,501],[942,-114,-52,462]],.15)
  stock('steel',[[-1332,147,267,397],[-1126,179,388,521],[-819,171,372,614],[-584,184,289,494]],.13)
  stock('armor',[[-1391,168,232,232],[-1153,231,399,349],[-978,216,373,368],[-771,199,311,287]],.14)
  transom(a)
  stock('steel',[[129,41,248,549],[459,11,211,571],[913,-63,119,581],[1227,-76,68,219]],.18)
  stock('armor',[[93,223,295,271],[422,146,249,339],[841,88,173,283],[1096,7,104,146]],.14)
  stock('armor',[[118,166,282,103],[497,157,253,172],[913,62,138,91],[1332,-11,44,48]],.16)
  stock('steel',[[1091,-113,98,138],[1244,-164,69,119],[1396,-237,-39,57]],.16)
  for(const s of [-1,1]){
    const {stock,panel,rod,lathe,optic,vent}=guards.sides(s)
    pressurePack(guards,s)
    // Vented tail shields leave part of the steering clutch exposed.
    stock('armor',[[-1491,103,221,64,677],[-1384,76,326,147,711],[-1212,93,375,241,833],[-979,141,397,213,886],[-822,247,367,139,795]],.16)
    stock('steel',[[-1415,-83,136,97,761],[-1241,-119,259,161,901],[-1018,28,233,158,971]],.16)
    lathe('steel',183,692,[[-1514,82],[-1413,121],[-1306,132]],far?9:20)
    lathe('recess',183,692,[[-1521,68],[-1468,72]],far?8:20)
    stock('armor',[[-1012,122,298,122,785],[-735,109,388,166,847],[-432,96,369,209,851],[-61,93,325,211,812],[113,95,263,157,749]],.15)
    stock('steel',[[-189,128,276,119,856],[264,134,318,243,879],[541,147,288,222,928],[1019,81,162,154,892],[1139,55,92,76,829]],.13)
    stock('armor',[[-108,254,333,119,824],[153,188,352,217,856],[416,213,307,218,934],[766,137,236,167,953]],.14)
    stock('armor',[[723,142,253,171,944],[846,97,221,186,919],[1124,41,151,131,877],[1249,7,59,79,774]],.15)
    stock('team',[[381,241,322,208,933],[492,203,298,201,941]],.15)
    stock('armor',[[162,142,243,144,452],[513,93,211,204,551],[932,78,137,179,638],[1164,46,108,136,609]],.14)
    stock('steel',[[479,126,218,61,336],[793,97,169,91,394],[1173,39,109,86,473]],.14)
    optic(1154,64,481,52,s>0?'glass':'light')
    // The hydraulic hinge sits outboard of the moving tread, with a
    // second keeper on its inboard end under the sloping cheek.
    rod('steel',[704,-8,978],[704,-8,1277],116,104,far?9:20)
    rod('recess',[704,-8,1154],[704,-8,1261],131,117,far?9:20)
    if(far)continue
    rod('trim',[704,-8,1238],[704,-8,1254],124,123,20)
    stock('steel',[[-1177,321,381,159,810],[-1089,319,401,183,806],[-886,284,392,114,749]],.14)
    vent(-1094,401,849,142,156)
    lathe('steel',183,692,[[-1451,109],[-1518,102],[-1542,91],[-1545,73],[-1536,72]],20)
    for(let k=-2;k<=2;k++)rod('steel',[-1528,184+23*k,643],[-1528,188+23*k,742],8,9,8)
    panel('armor',867,77,[[-1458,111],[-1284,-117],[-1216,36],[-1254,185],[-1328,247],[-1428,192]])
    rod('steel',[-1181,149,1063],[-1037,163,1154],22)
    rod('trim',[-1074,159,1130],[-961,177,1153],13)
    panel('steel',1138,72,[[89,126],[284,75],[532,42],[693,97],[642,184],[373,251],[132,237]])
    panel('armor',1191,37,[[143,163],[339,104],[521,88],[533,127],[341,201],[184,212]])
    panel('steel',1151,72,[[224,204],[415,119],[581,154],[575,239],[511,307],[363,291]],.14)
    panel('armor',1187,46,[[304,211],[397,164],[511,179],[546,238],[460,266],[318,243]])
    rod('steel',[519,241,1152],[519,241,1269],53,48,18)
    rod('trim',[519,241,1266],[519,241,1283],27,22,8)
    stock('steel',[[139,261,354,61,793],[379,226,325,64,841],[721,155,273,54,864]],.17)
    rod('steel',[558,254,987],[948,163,953],22)
    rod('trim',[921,169,956],[1123,104,904],13)
    stock('recess',[[801,157,237,75,945],[996,103,201,81,923],[1091,94,172,49,896]],.16)
    for(let i=0;i<5;i++){
      const x=826+i*47
      stock('steel',[[x,173-i*13,232-i*10,61,936-i*6],[x+24,143-i*13,243-i*11,62,927-i*6]],.14)
    }
    rod('steel',[1017,95,716],[1122,61,691],13)
    rod('trim',[1067,76,705],[1091,69,697],16,16,6)
    stock('steel',[[256,209,242,127,415],[532,174,223,153,486],[848,112,154,146,533]],.14)
    stock('armor',[[282,219,248,94,418],[464,203,244,135,456],[823,127,165,91,552]],.16)
    for(const z of [373,497])rod('steel',[334,241,z],[332,261,z],13,12,8)
    rod('steel',[-1054,-188,359],[-561,-244,386],39,32)
    rod('trim',[-588,-241,385],[384,-201,394],19)
    stock('steel',[[-732,-223,-166,88,211],[-352,-276,-204,106,223],[176,-238,-151,86,261],[789,-123,-74,57,308]],.15)
  }
  // Recess the gearbox beneath two steps of glacis, with an exposed
  // hydraulic return and a bash rail between the direction lamps.
  stock('steel',[[348,193,271,107],[468,161,268,161],[816,94,177,134],[1082,73,119,51]],.16)
  stock('armor',[[483,137,264,121],[714,108,237,127],[932,88,157,74]],.16)
  if(!far){
    stock('recess',[[551,222,270,79],[648,205,258,83],[811,133,211,76],[878,149,183,66]],.15)
    for(let i=0;i<4;i++){
      const x=601+43*i,h=268-i*11
      stock('steel',[[x,h-27,h,74],[x+27,h-37,h+7,72]],.14)
    }
    for(const s of [-1,1]){
      const {rod,stock}=a.sides(s)
      stock('steel',[[831,101,173,42,217],[974,71,136,45,244],[1088,55,134,58,222],[1181,64,89,39,157]],.21)
      rod('trim',[968,126,238],[1154,106,181],13)
      rod('steel',[1104,92,201],[1143,91,187],28)
      rod('steel',[467,249,213],[801,177,226],21)
      rod('trim',[782,182,226],[1011,134,234],12)
    }
    rod('steel',[1146,108,-169],[1146,108,169],21)
  }
  rod('recess',[pivot,236,0],[pivot,368,0],562,539,far?12:32)
  rod('armor',[pivot,291,0],[pivot,351,0],577,581,far?12:32)
  if(!far){
    rod('steel',[pivot,343,0],[pivot,382,0],557,547,32)
    a.vent(-1151,397,0,179,258)
    stock('steel',[[482,217,259,81],[633,184,231,72],[918,128,153,43]],.13)
    stock('recess',[[547,221,251,47],[692,183,221,56],[839,134,184,31]],.15)
  }
  const hull=a.finish(),sills=guards.finish()
  sills.position.y=-.085
  hull.add(sills)
  return hull
}

function splitter(body:T.Group,bake:CastPart,far:boolean){
  const hinge=new T.Group(),ram=new T.Group(),piston=new T.Group()
  const eyeX=422,eyeY=52
  hinge.position.set(.704,-.008,0)
  ram.position.set(.519,.241,0)
  body.add(hinge,ram)
  ram.add(piston)
  // The cap dips at the seam to clear the lower pair of barrels even
  // with the blade hoisted for travel. The toes stay on one ground line.
  const edge=(z:number)=>819-z*.304
  const face=(z:number,y:number)=>y-(205-z*.051)*Math.max(0,.72+y/382)
  const blade=makeShell(far),arm=billet(far),barrel=billet(far),shaft=billet(far)
  for(const s of [-1,1]){
    const {stock,rod,panel}=arm.sides(s)
    rod('steel',[0,0,1181],[0,0,1329],103,101,far?9:20)
    stock('steel',[[-59,-59,38,63,1254],[69,-131,68,77,1254],[378,-101,6,58,1221],[431,-153,-29,53,1183]],.16)
    stock('armor',[[64,-31,77,67,1249],[227,-94,54,64,1239],[363,-83,31,67,1232],[418,-77,-22,48,1177]],.14)
    panel('steel',1214,101,[[294,-49],[395,-127],[426,-84],[467,66],[429,103],[371,74],[356,3]])
    rod('steel',[eyeX,eyeY,1147],[eyeX,eyeY,1298],58,51,far?9:18)
    const tube=barrel.sides(s),slide=shaft.sides(s)
    tube.lathe('steel',0,1251,[[-42,52],[99,59],[324,54],[361,41]],far?7:16)
    slide.lathe('trim',0,1251,[[-387,29],[-34,29]],far?7:16)
    slide.lathe('steel',0,1251,[[-101,42],[-27,48],[24,31]],far?7:16)
    if(!far){
      tube.lathe('recess',0,1251,[[281,62],[324,61]],16)
      tube.lathe('trim',0,1251,[[296,63],[314,62]],16)
      rod('trim',[0,0,1315],[0,0,1336],86,77,20)
      rod('steel',[0,0,1334],[0,0,1352],64,63,16)
      rod('recess',[0,0,1347],[0,0,1358],27,19,8)
      rod('trim',[eyeX,eyeY,1293],[eyeX,eyeY,1306],31,27,8)
      rod('steel',[121,-83,1321],[392,-99,1262],13)
      stock('steel',[[343,-38,47,51,1197],[415,-141,39,62,1183],[442,-154,-21,67,1091]],.14)
    }
    // Press a curved face from the nose seam to each trailing wing.
    // Each step is a replaceable wear plate tucked under the cap.
    type Profile=[number,number][]
    function form(tag:Surface,d:number,e:number,profile:Profile){
      const area=profile.reduce((sum,[x,y],i)=>{
        const [u,v]=profile[(i+1)%profile.length]
        return sum+x*v-y*u
      },0)
      if(area<0)profile.reverse()
      const row=(z:number):Point[]=>profile.map(([x,y])=>[(x+edge(z))*.001,face(z,y)*.001,z*.001])
      blade.tools.shell(tag,[row(d),row(e)],s)
    }
    form('steel',0,1286,[[-64,-384],[101,-384],[44,-204],[28,-38],[82,77],[-67,119],[-136,-159]])
    form('steel',3,1298,[[-43,59],[63,44],[117,111],[109,137],[-12,139]])
    form('steel',6,1281,[[44,-316],[112,-339],[149,-407],[63,-397]])
    for(const [start,end] of [[19,391],[407,818],[833,1273]]){
      form('armor',start,end,[[11,-237],[61,-228],[44,-33],[78,71],[32,73]])
      form('armor',start-6,end+5,[[-28,111],[103,89],[125,119],[112,147],[-1,142]])
      form('steel',start,end,[[52,-317],[113,-355],[84,-226],[26,-234]])
      if(far)continue
      // Cold-formed return, recessed bolt channel and individual bolt-on
      // sole plates. Everything here hinges with the share and cylinders.
      form('steel',start+23,end-23,[[44,-210],[73,-207],[67,-181],[48,-169]])
      form('recess',start+39,end-39,[[74,-278],[99,-292],[95,-254],[75,-248]])
      form('steel',start+3,end,[[96,-343],[126,-338],[166,-404],[149,-410],[119,-388]])
      for(const z of [start+51,end-51]){
        const x=edge(z),y=face(z,7)
        rod('steel',[x+42,y,z],[x+76,y,z],24,23,12)
        rod('trim',[x+74,y,z],[x+82,y,z],13,12,6)
        rod('steel',[x+84,face(z,-270),z],[x+109,face(z,-270),z],17,16,6)
        form('recess',z-31,z+31,[[98,-357],[147,-415],[168,-418],[126,-353]])
        form('steel',z-29,z+29,[[114,-362],[158,-419],[183,-428],[198,-412],[139,-358]])
      }
      form('steel',end-16,end+9,[[-112,-293],[76,-324],[43,-67],[-8,99],[-151,-168]])
    }
    if(!far){
      form('steel',0,62,[[32,-227],[101,-309],[112,-151],[97,71],[144,121],[65,133],[10,46]])
      form('armor',0,42,[[78,-219],[117,-137],[106,57],[69,91]])
      form('trim',0,11,[[79,66],[133,84],[116,146],[85,119]])
      for(const i of [391,818]){
        form('steel',i-26,i+39,[[42,-216],[75,-202],[81,16],[117,109],[98,129],[46,76]])
        rod('trim',[edge(i)+69,face(i,-122),i],[edge(i)+87,face(i,-122),i],18,17,8)
      }
    }
    if(!far){
      form('steel',1286,1326,[[-93,-302],[98,-413],[141,-394],[47,-112],[95,123],[-22,113],[-152,-166]])
      form('armor',1321,1341,[[-94,-266],[49,-348],[17,-142],[64,91],[-23,86],[-125,-155]])
      panel('steel',1324,19,[[319,-138],[395,-221],[439,-177],[403,-23],[373,-13]])
      rod('steel',[365,-133,1333],[365,-133,1351],28,27,10)
      rod('trim',[365,-133,1349],[365,-133,1357],16,14,6)
    }
  }
  const mesh=blade.finish()
  mesh.add(arm.finish())
  bake('splitter',mesh,hinge)
  bake('ram',barrel.finish(),ram)
  bake('piston',shaft.finish(),piston)
  function travel(_time:number,_dt:number,speed:number) {
    const tilt=.171*speed
    hinge.rotation.z=tilt
    // Resolve the cylinder between its fixed clevis on the hull and
    // the moving wrist pin. The rod must stay in the eye through lift.
    const c=Math.cos(tilt)*.001,s=Math.sin(tilt)*.001
    const u=hinge.position.x-ram.position.x+eyeX*c-eyeY*s
    const v=hinge.position.y-ram.position.y+eyeX*s+eyeY*c
    ram.rotation.z=Math.atan2(v,u)
    piston.position.x=Math.hypot(u,v)
  }
  travel(0,0,0)
  return travel
}

// The breeches occupy two open trenches. Their inner cheeks share
// a spine, or move back to the centre on a single-weapon installation.
function saddle(far:boolean,offset:number,kind:string){
  const a=billet(far)
  const {stock,rod}=a
  const p=offset*1000,side=p+234
  // Broad captive thrust race. Recess all the keys below the
  // receiver channels so they stay clear of the breech on recoil.
  rod('steel',[0,-59,0],[0,31,0],455,470,far?12:32)
  if(!far){
    rod('recess',[0,-20,0],[0,23,0],538,525,32)
    rod('armor',[0,17,0],[0,28,0],523,517,32)
    for(let j=0;j<20;j++){
      const t=j*Math.PI/10,x=498*Math.cos(t),z=498*Math.sin(t)
      rod('steel',[x,24,z],[x,35,z],15,14,6)
    }
  }
  // A stepped slew race leaves the forward quadrant clear. The bottom
  // flutes of the rotary cannon pass below the lip at point blank.
  rod('steel',[0,5,0],[0,24,0],481,478,far?12:32)
  rod('steel',[-91,31,0],[-91,87,0],419,412,far?12:32)
  // A dropped bed runs forward between the two feed boxes. Under the
  // guns it sits below the heels even at maximum AA elevation.
  stock('steel',[[-938,89,141,177],[-703,77,186,351],[-535,42,123,523],
    [-386,27,116,523],[29,51,148,532],[311,19,89,304]],.16)
  stock('armor',[[-1056,123,247,137],[-891,107,348,273],[-684,131,319,273],[-572,112,147,223]],.14)
  // The manual release is accessible from the back between the two
  // moving feed covers. Its grab rails stay on the traversing deck.
  if(!far){
    stock('steel',[[-1081,128,237,112],[-1044,115,263,139],[-929,219,332,181]],.12)
    stock('recess',[[-1085,147,219,87],[-1074,139,228,93]],.14)
    stock('armor',[[-1089,154,208,68],[-1082,148,212,76]],.1)
    rod('steel',[-1062,250,-108],[-1062,250,108],16,16,10)
    stock('recess',[[-1024,251,282,68],[-888,319,355,107],[-777,312,342,101]],.18)
    stock('steel',[[-1004,264,299,53],[-877,331,366,74],[-806,312,348,62]],.15)
    for(const s of [-1,1]){
      const {rod}=a.sides(s)
      rod('steel',[-1064,222,117],[-1022,308,147],14,15,8)
      rod('steel',[-1022,308,147],[-894,380,189],15,15,8)
      rod('steel',[-894,380,189],[-813,297,208],15,17,8)
      rod('trim',[-1096,181,99],[-1068,181,99],13,14,6)
    }
  }
  if(p){
    const width=Math.min(p-233,218)
    stock('steel',[[-772,109,212,width*.82],[-619,92,387,width],[-132,119,492,width*.97],[188,127,422,width*.87],[429,164,266,width*.37]],.14)
    stock('armor',[[-537,303,431,width*.91],[-369,336,502,width],[-189,392,521,width*.94]],.13)
    stock('armor',[[-175,371,528,width*.97],[118,298,542,width],[344,256,396,width*.61]],.13)
    stock('recess',[[248,263,365,83],[357,193,348,88],[421,239,314,54]],.14)
    a.optic(402,279,-28,54,'light')
    if(!far){
      a.optic(407,279,47,28,'glass')
      a.vent(-284,518,0,114,118)
      for(const s of [-1,1]){
        const {stock,rod}=a.sides(s)
        const z=width*.62
        stock('steel',[[-552,351,436,26,z*.78],[-416,366,491,39,z],[-258,438,527,34,z]],.15)
        rod('steel',[-435,476,z],[-268,527,z],15,14,8)
        rod('trim',[-413,483,z],[-398,487,z],18,17,8)
      }
      stock('steel',[[22,422,541,112],[113,477,559,103],[259,363,458,72]],.15)
      a.rod('steel',[122,539,0],[122,577,0],81,77,18)
      a.rod('recess',[122,574,0],[122,586,0],63,59,18)
      a.rod('armor',[122,578,0],[122,597,0],51,47,14)
    }
  }
  for(const sign of [-1,1]){
    const {stock,rod,lathe,vent}=a.sides(sign)
    const w=Math.max(side,387)
    stock('steel',[[-747,88,183,73,w-205],[-592,53,134,151,w-119],
      [-461,49,114,183,w-119],[-184,56,122,221,w-95],[-54,65,159,218,w-95],[289,39,121,144,w-101]],.19)
    // Each cheek carries a rear journal and two external load webs.
    const cheek=p+254
    stock('steel',[[-665,132,304,52,cheek+5],[-492,88,395,55,cheek+6],
      [-356,92,433,58,cheek+8],[-155,149,306,44,cheek+18]],.18)
    rod('steel',[-416,359,cheek-74],[-416,359,cheek+104],102,88,far?9:24)
    rod('armor',[-416,359,cheek+97],[-416,359,cheek+142],96,71,far?9:24)
    if(!far){
      rod('recess',[-416,359,cheek+137],[-416,359,cheek+148],59,55,16)
      rod('trim',[-416,359,cheek+144],[-416,359,cheek+153],32,31,12)
      for(const k of [-1,1])rod('steel',[-416+k*54,364,cheek+133],[-416+k*54,364,cheek+147],11,11,7)
    }
    riotTrunnion(a,sign,p,kind)
    rod('steel',[0,359,p+126],[0,359,side+135],117,96,far?9:20)
    rod('recess',[0,359,side+127],[0,359,side+151],91,87,far?9:20)
    if(p){
      // A narrow inner journal lets the second AA battery toe in under
      // full elevation. The stepped collar stops short of the tube sweep.
      rod('steel',[0,359,0],[0,359,p-192],99,85,far?8:16)
      rod('steel',[0,359,p-193],[0,359,p-155],43,38,far?8:16)
    }
    const trail=Math.max(p-25,442)
    stock('steel',[[-984,152,288,119,trail-113],[-781,83,417,203,trail-43],[-658,113,303,161,trail],[-602,108,216,126,trail+37]],.17)
    stock('armor',[[-958,271,356,77,trail-37],[-802,288,461,142,trail+37],[-701,266,447,144,trail+52],[-609,245,336,74,trail+97]],.14)
    stock('team',[[-767,339,467,156,trail+43],[-699,331,459,162,trail+49]],.14)
    lathe('steel',238,trail,[[-993,89],[-864,133],[-737,115]],far?8:18)
    if(far)continue
    lathe('recess',238,trail,[[-993,73],[-1011,61],[-1014,52],[-997,43]],16)
    rod('trim',[0,359,side+149],[0,359,side+163],68,66,20)
    rod('steel',[0,359,side+161],[0,359,side+174],53,49,16)
    rod('recess',[0,359,side+174],[0,359,side+177],26,23,8)
    rod('steel',[-675,198,trail+96],[-323,152,side+62],29)
    rod('trim',[-344,154,side+61],[-171,186,side+97],17)
    stock('steel',[[-843,433,449,72,trail],[-766,413,482,88,trail+17],[-635,372,405,61,trail+64]],.15)
    vent(-718,466,trail+27,95,113)
    rod('steel',[-729,399,trail+128],[-633,369,trail+154],18)
    rod('trim',[-642,374,trail+148],[-367,338,side+59],12)
  }
  return a.finish()
}

function mantle(far:boolean,id:string,side:number,single:boolean,length:number,breadth:number){
  const a=billet(far)
  const drum=id==='grenade',quad=id==='quad20',fan=id==='flechette'
  const end=drum?427:quad?819:fan?691:558
  const width=quad||drum?201:161
  const {stock}=a
  stock('steel',[[-478,48,99,78],[-263,77,209,163],[17,91,219,149],[end*.58,73,173,118],[end,33,112,76]],.17)
  if(quad){
    for(const s of [-1,1]){
      const {stock,rod}=a.sides(s)
      stock('steel',[[429,-88,112,42,133],[633,-104,129,47,143],[988,-69,118,34,118],[1164,-33,51,28,109]],.14)
      rod('steel',[681,-71,158],[1092,-19,133],19,16,far?6:14)
    }
  }
  for(const s of single?[-1,1]:[side]){
    const {stock,lathe,rod}=a.sides(s)
    stock('steel',[[-366,-81,108,73,width-48],[-184,-99,174,62,width],[183,-86,159,69,width],[end*.79,-68,87,36,width-25]],.15)
    stock('armor',[[-421,33,87,43,width-49],[-287,21,169,77,width+7],[-114,31,187,61,width+22],[128,47,143,53,width+19]],.14)
    stock('team',[[-221,84,182,69,width+15],[-163,64,192,66,width+19]],.16)
    if(far)continue
    rod('steel',[39,93,width+59],[end*.59,78,width+19],21)
    rod('trim',[end*.54,79,width+24],[end*.86,76,width-36],11)
    lathe('steel',-46,width,[[-208,44],[111,53],[end*.33,44]],14)
    lathe('trim',-46,width,[[end*.23,28],[end*.86,21]],14)
    for(const x of [151,191,231]){
      stock('steel',[[x,111,158,29,width+12],[x+21,104,171,33,width+9]],.16)
    }
  }
  return riotReceiver(a,id,side,length,breadth)
}

export function riot(far:boolean,pair:boolean,kind:string):Battery {
  const narrow=kind==='shotgun'||kind==='grenade'
  // The nose drops between the taller track packs. Bias the opening by
  // the main trunnion's toe-in at 1.5 cells (10° or 15.5°). Both guns
  // ride one table so the follower must use that same signed bearing.
  const toe=pair?(narrow?.17:.27):0
  function apron(yaw:number){
    const nose=Math.cos(yaw+toe)
    return 2.55-.62*T.MathUtils.smoothstep(nose,.35,.78)
      -.454*T.MathUtils.smoothstep(nose,pair?.914:.75,pair?.979:.93)
  }
  return {hull:tub(far),gear:'treads',equipment:(body,bake)=>splitter(body,bake,far),
    deck:slot=>riotFeed(saddle(far,slot,kind),far,slot),ring,axis:axle,sweep:pair?[-1.94,1.94]:[-2.18,2.18],
    // Split the paired batteries just before the forward or trailing
    // tube crosses the director at the centre of the rotating saddle.
    // Positive Z is the outboard direction on the starboard follower.
    // Its tube can toe inward, but the outer feed prevents splaying it.
    followerSweep:[narrow?-.404:-.647,.04],convergence:narrow?.404:.647,rocker:.416,
    apron:kind==='grenade'?undefined:apron,finish:[0x626e72,0x766552],
    fit(id,side){
      const battery=riotStation(id,far,side)
      if(battery)return battery
      const length=id==='quad20'?1.612:id==='grenade'?1.197:id==='flechette'?1.581:1.134
      const breadth=id==='quad20'?.735:id==='grenade'?.763:.868
      return {length,breadth,weapon:riotTube(id,far,side),guard:mantle(far,id,side,!pair,length,breadth)}
    }}
}
