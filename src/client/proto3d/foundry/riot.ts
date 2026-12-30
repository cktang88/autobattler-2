import * as T from 'three'
import {makeShell,type Point,type Surface} from './hulls.ts'
import {billet,type Carving,type CastPart} from './outriderMill.ts'
import type {Battery} from './fieldBattery.ts'
import {riotFeed} from './lightCarriages.ts'

// Close assault: a low swept nose, armored hydraulic accumulators over
// the two belts, and a folding V share. The bore sits low enough to fire
// down the slope. The yoke can climb out of its well for a broadside.
const axle=.359,ring=.364,pivot=-360

function pressurePack(a:Carving,s:number){
  const {stock,lathe,rod}=a.sides(s)
  const n=a.far?9:22
  const y=258,z=1137
  stock('steel',[[-1372,132,271,47,895],[-1162,81,333,162,1013],[-714,96,267,199,1056],[88,96,173,145,1008],[268,113,182,87,883]],.16)
  lathe('steel',y,z,[[-1087,72],[-1017,128],[-929,141],[-127,141],[6,126],[107,61]],n)
  lathe('recess',y,z,[[-913,142],[-314,143]],n)
  for(const x of [-909,-318])lathe('armor',y,z,[[x-41,139],[x-24,159],[x+22,159],[x+48,137]],n)
  stock('armor',[[-1061,271,346,73,1036],[-881,312,441,162,1054],[-686,354,457,175,1039],[-433,342,418,149,1013]],.15)
  stock('armor',[[-419,324,416,147,1016],[-169,288,402,175,1047],[36,254,383,126,1082],[146,187,315,68,1006]],.14)
  stock('team',[[-633,382,455,164,1037],[-525,351,435,155,1022]],.14)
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
  stock('recess',[[-881,412,442,86,1059],[-684,396,463,102,1048],[-648,389,457,77,1041]],.13)
  for(let j=0;j<5;j++){
    const x=-854+j*37
    stock('steel',[[x,424,451+j*4,78,1063],[x+18,411,463+j*4,82,1057]],.11)
  }
  rod('steel',[-341,383,1084],[-87,371,1127],18,16)
  rod('trim',[-114,373,1123],[63,335,1106],11)
}

function tub(far:boolean){
  const a=billet(far)
  const {stock,rod}=a
  stock('steel',[[-1451,-91,196,343],[-1218,-169,299,668],[-763,-189,311,836],[-355,-179,294,731],[73,-157,297,679],[394,-178,232,778],[777,-149,157,718],[1192,-66,74,384]],.17)
  stock('armor',[[-1221,-199,-23,331],[-694,-244,-94,571],[144,-211,-56,501],[942,-114,-52,462]],.15)
  stock('steel',[[-1332,147,267,397],[-1126,179,388,521],[-819,171,372,614],[-584,184,289,494]],.13)
  stock('armor',[[-1391,168,232,232],[-1153,231,399,349],[-978,216,373,368],[-771,199,311,287]],.14)
  stock('steel',[[129,41,248,549],[459,11,211,571],[913,-63,119,581],[1227,-76,68,219]],.18)
  stock('armor',[[93,223,295,271],[422,146,249,339],[841,88,173,283],[1096,7,104,146]],.14)
  stock('armor',[[118,166,282,103],[497,157,253,172],[913,62,138,91],[1332,-11,44,48]],.16)
  stock('steel',[[1091,-113,98,138],[1244,-164,69,119],[1396,-237,-39,57]],.16)
  for(const s of [-1,1]){
    const {stock,panel,rod,lathe,optic,vent}=a.sides(s)
    pressurePack(a,s)
    // Vented tail shields leave part of the steering clutch exposed.
    stock('armor',[[-1491,103,221,64,677],[-1384,76,326,147,711],[-1212,93,375,241,833],[-979,141,397,213,886],[-822,247,367,139,795]],.16)
    stock('steel',[[-1415,-83,136,97,761],[-1241,-119,259,161,901],[-1018,28,233,158,971]],.16)
    lathe('steel',183,692,[[-1514,82],[-1413,121],[-1306,132]],far?9:20)
    lathe('recess',183,692,[[-1521,68],[-1468,72]],far?8:20)
    stock('armor',[[-1012,122,298,122,785],[-735,109,388,166,847],[-432,96,369,209,851],[-61,93,325,211,812],[113,95,263,157,749]],.15)
    stock('steel',[[-189,128,276,119,856],[264,134,318,243,879],[541,147,288,222,928],[1019,81,162,154,892],[1139,55,92,76,829]],.13)
    stock('armor',[[-108,254,333,119,824],[153,188,367,217,856],[416,221,328,218,934],[766,137,236,167,953]],.14)
    stock('armor',[[723,142,253,171,944],[846,97,221,186,919],[1124,41,151,131,877],[1249,7,59,79,774]],.15)
    stock('team',[[381,253,344,208,933],[492,211,318,201,941]],.15)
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
    stock('steel',[[139,273,363,61,793],[379,237,351,64,841],[721,155,273,54,864]],.17)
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
  return a.finish()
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
  const face=(z:number,y:number)=>y-(139-z*.067)*Math.max(0,.72+y/382)
  const blade=makeShell(far),arm=billet(far),barrel=billet(far),shaft=billet(far)
  for(const s of [-1,1]){
    const {stock,rod,panel}=arm.sides(s)
    rod('steel',[0,0,1181],[0,0,1329],103,101,far?9:20)
    stock('steel',[[-59,-59,38,63,1254],[69,-131,68,77,1254],[422,-101,6,58,1221],[546,-153,-29,53,1183]],.16)
    stock('armor',[[64,-31,77,67,1249],[227,-94,54,64,1239],[393,-83,31,67,1232],[486,-77,-22,48,1177]],.14)
    panel('steel',1214,101,[[294,-49],[419,-127],[487,-84],[473,66],[429,103],[371,74],[356,3]])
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
      stock('steel',[[343,-38,47,51,1197],[427,-141,39,62,1183],[531,-154,-21,67,1091]],.14)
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
    form('armor',3,1298,[[-43,59],[63,44],[117,111],[109,137],[-12,139]])
    form('steel',6,1281,[[44,-316],[112,-339],[149,-407],[63,-397]])
    for(const [start,end] of [[19,391],[407,818],[833,1273]]){
      form('armor',start,end,[[11,-237],[61,-228],[44,-33],[78,71],[32,73]])
      form('steel',start,end,[[52,-317],[113,-355],[84,-226],[26,-234]])
      if(far)continue
      for(const z of [start+51,end-51]){
        const x=edge(z),y=face(z,7)
        rod('steel',[x+42,y,z],[x+76,y,z],24,23,12)
        rod('trim',[x+74,y,z],[x+82,y,z],13,12,6)
        form('recess',z-31,z+31,[[98,-357],[147,-415],[168,-418],[126,-353]])
        form('steel',z-29,z+29,[[114,-362],[158,-419],[183,-428],[198,-412],[139,-358]])
      }
      form('steel',end-16,end+9,[[-112,-293],[76,-324],[43,-67],[-8,99],[-151,-168]])
    }
    if(!far){
      form('steel',0,77,[[41,-174],[109,-208],[121,-321],[84,-333],[43,-257]])
      form('trim',0,11,[[79,66],[133,84],[116,146],[85,119]])
      for(const i of [391,818]){
        form('steel',i-26,i+39,[[42,-216],[75,-202],[81,16],[117,109],[98,129],[46,76]])
        rod('trim',[edge(i)+69,face(i,-122),i],[edge(i)+87,face(i,-122),i],18,17,8)
      }
    }
    if(!far)form('armor',1286,1326,[[-93,-302],[98,-413],[141,-394],[47,-112],[95,123],[-22,113],[-152,-166]])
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
function saddle(far:boolean,offset:number){
  const a=billet(far)
  const {stock,rod}=a
  const p=offset*1000,side=p+234
  // At full broadside lift the bottom of the inner race remains
  // captive inside the outer thrust bearing.
  rod('steel',[0,-409,0],[0,112,0],377,418,far?12:32)
  if(!far){
    rod('trim',[0,-327,0],[0,-271,0],392,399,32)
    rod('recess',[0,-197,0],[0,-102,0],421,432,32)
    for(const s of [-1,1]){
      for(const d of [-1,1])rod('steel',[s*258,-401,d*294],[s*286,58,d*313],59,71,16)
    }
    rod('armor',[0,-69,0],[0,17,0],463,486,32)
  }
  rod('steel',[0,16,0],[0,87,0],519,527,far?12:32)
  stock('steel',[[-938,89,141,177],[-703,77,269,351],[-386,42,235,523],[29,64,151,532],[397,68,117,304]],.16)
  stock('armor',[[-1056,123,247,137],[-891,107,348,273],[-684,131,319,273],[-511,116,189,223]],.14)
  if(p){
    const width=Math.min(p-221,286)
    stock('steel',[[-772,109,212,width*.82],[-619,92,387,width],[-132,119,492,width*.97],[271,126,432,width*.93],[586,164,261,width*.45]],.14)
    stock('armor',[[-537,303,431,width*.91],[-369,336,502,width],[-189,392,521,width*.94]],.13)
    stock('armor',[[-175,371,528,width*.97],[141,298,542,width],[488,253,396,width*.61]],.13)
    stock('recess',[[311,263,362,98],[537,187,348,139],[616,239,314,58]],.14)
    a.optic(599,279,-28,54,'light')
    if(!far){
      a.optic(604,279,47,28,'glass')
      a.vent(-284,518,0,114,118)
      stock('steel',[[22,422,541,112],[138,477,559,103],[327,342,468,81]],.15)
      a.rod('steel',[122,539,0],[122,577,0],81,77,18)
      a.rod('recess',[122,574,0],[122,586,0],63,59,18)
      a.rod('armor',[122,578,0],[122,597,0],51,47,14)
    }
  }
  for(const sign of [-1,1]){
    const {stock,rod,panel,optic,lathe,vent}=a.sides(sign)
    const w=Math.max(side,387)
    stock('steel',[[-686,88,183,73,w-205],[-449,76,202,183,w-119],[-54,96,165,221,w-95],[289,63,183,144,w-101]],.19)
    stock('steel',[[-441,129,196,66,side-72],[-191,99,443,91,side],[21,98,471,81,side+43],[248,92,338,68,side+24],[446,124,233,24,side-32]],.14)
    stock('armor',[[-241,184,384,51,side+36],[-57,181,449,81,side+65],[104,113,427,94,side+69],[384,149,278,48,side+32]],.14)
    stock('armor',[[387,149,285,42,side+21],[518,159,243,33,side],[562,177,198,16,side-17]],.15)
    rod('steel',[0,359,p+126],[0,359,side+135],117,96,far?9:20)
    rod('recess',[0,359,side+127],[0,359,side+151],91,87,far?9:20)
    if(p)rod('steel',[0,359,0],[0,359,p-113],99,81,far?8:16)
    else{
      stock('armor',[[-716,164,277,93,318],[-363,161,444,193,456],[24,173,369,201,509],[391,169,274,108,481]],.15)
      stock('team',[[-316,322,447,197,469],[-221,309,429,191,483]],.15)
      optic(389,242,486,76,sign>0?'glass':'light')
    }
    const trail=Math.max(p-25,442)
    stock('steel',[[-984,152,288,119,trail-113],[-781,83,417,203,trail-43],[-571,113,303,161,trail],[-403,108,247,126,trail+37]],.17)
    stock('armor',[[-958,271,356,77,trail-37],[-802,288,461,142,trail+37],[-639,266,447,144,trail+52],[-501,253,336,74,trail+97]],.14)
    stock('team',[[-767,339,467,156,trail+43],[-699,331,459,162,trail+49]],.14)
    lathe('steel',238,trail,[[-993,89],[-864,133],[-737,115]],far?8:18)
    if(far)continue
    lathe('recess',238,trail,[[-993,73],[-1011,61],[-1014,52],[-997,43]],16)
    rod('trim',[0,359,side+149],[0,359,side+163],68,66,20)
    rod('steel',[0,359,side+161],[0,359,side+174],53,49,16)
    rod('recess',[0,359,side+174],[0,359,side+177],26,23,8)
    panel('steel',side+101,23,[[-171,197],[-49,136],[162,129],[327,229],[247,294],[127,232],[-73,242]])
    rod('steel',[-127,204,side+112],[94,183,side+149],23)
    rod('trim',[87,184,side+149],[337,202,side+74],11)
    rod('steel',[-675,198,trail+96],[-323,152,side+62],29)
    rod('trim',[-344,154,side+61],[-171,186,side+97],17)
    stock('steel',[[-843,433,449,72,trail],[-766,413,482,88,trail+17],[-567,372,405,61,trail+64]],.15)
    vent(-718,466,trail+27,95,113)
    rod('steel',[-729,399,trail+128],[-575,369,trail+154],18)
    rod('trim',[-603,374,trail+148],[-367,338,side+59],12)
  }
  return a.finish()
}

function mantle(far:boolean,id:string,side:number,single:boolean){
  const a=billet(far)
  const drum=id==='grenade',quad=id==='quad20',fan=id==='flechette'
  const end=drum?427:quad?819:fan?691:558
  const width=quad||drum?201:161
  const {stock}=a
  stock('steel',[[-478,48,99,78],[-263,77,209,163],[17,91,219,149],[end*.58,73,173,118],[end,33,112,76]],.17)
  stock('armor',[[-344,146,197,129],[-112,154,247,158],[117,136,227,143],[end*.57,96,184,91]],.15)
  stock('armor',[[end*.58,99,185,86],[end*.83,68,159,102],[end,33,113,84]],.14)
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
  if(!far){
    a.vent(-93,244,0,151,143)
    for(const z of [-68,68])a.rod('steel',[104,196,z],[end*.69,136,z*.73],14)
    if(drum)a.rod('steel',[-321,-84,-84],[-321,-84,84],91,91,16)
  }
  return a.finish()
}

export function riot(far:boolean,pair:boolean):Battery {
  return {hull:tub(far),gear:'treads',equipment:(body,bake)=>splitter(body,bake,far),
    deck:slot=>riotFeed(saddle(far,slot),far,slot),ring,axis:axle,rise:.352,finish:[0x626e72,0x766552],
    fit(id,side){
      const length=id==='quad20'?1.612:id==='grenade'?1.197:id==='flechette'?1.529:1.314
      const breadth=id==='quad20'?.735:id==='grenade'?.763:.868
      return {length,breadth,guard:mantle(far,id,side,!pair)}
    }}
}
