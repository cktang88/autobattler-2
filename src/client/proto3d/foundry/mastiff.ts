import * as T from 'three'
import {forge} from './walkingPress.ts'
import type {Battery} from './fieldBattery.ts'
import type {Point} from './hulls.ts'
import {mastiffStation} from './mastiffStation.ts'
import {mastiffCooling} from './skirmisherMachinery.ts'

type Mill=ReturnType<typeof forge>
const width=2.14

// The hull follows the drive tunnel, in thousandths of the wheel track
// envelope. Never stretch the gun or the wheelbase to fill the footprint.
// Two high shoulders enclose the crew and ammunition. Between them the
// tunnel necks down to clear the transfer case and forward steering links.
function driveCell(m:Mill,far:boolean){
  const {stock,turn,sheet,bolt}=m
  stock('recess',[[-897,32,165,200],[-813,-31,188,216],[-527,-83,223,234],
    [-351,-73,213,249],[-177,-9,218,226],[39,-47,211,207],[228,-83,237,221],
    [497,-94,244,224],[681,-64,196,202],[796,-11,192,187],[922,83,125,40]],.34)
  stock('steel',[[-868,30,186,193],[-775,-21,211,228],[-390,-76,234,237],
    [-166,-5,206,216],[60,-20,235,247],[302,-73,221,243],[547,-72,214,239],
    [716,-31,173,219],[829,-14,153,135],[924,41,144,42]],.28)
  stock('armor',[[-787,-49,21,151],[-634,-87,12,173],[-399,-89,-20,136],
    [-229,-40,54,113],[218,-82,-8,122],[471,-106,-6,159],[698,-67,24,114],[854,-8,79,66]],.22)
  stock('steel',[[-819,169,257,228],[-636,174,276,315],[-364,178,271,331],[-218,101,238,299],
    [-142,52,243,244],[42,46,266,233],[93,151,285,311],[337,157,304,337],
    [573,158,303,302],[720,137,228,277],[836,97,192,174],[920,72,142,58]],.3)
  // Long raised saddle. Only a narrow channel at the waist connects
  // it to the generators, so a top view still shows the axle layout.
  stock('armor',[[-116,134,252,157],[-46,126,308,228],[73,178,327,316],[193,193,333,338],
    [382,199,323,322],[558,178,296,288],[744,159,226,223],[849,128,162,126]],.27)
  stock('steel',[[-322,53,223,226],[-186,29,264,226],[-5,24,261,209],[120,134,266,208]],.13)
  stock('armor',[[-364,231,269,133],[-247,226,287,162],[-171,220,291,165],[-73,237,285,153],[46,188,294,142]],.24)
  // Front blade is a rolled back V, with its own antipersonnel mine
  // plate and a removable centreline towing assembly below the glacis.
  stock('steel',[[572,41,240,192],[723,7,237,214],[844,-9,174,152],[931,11,141,56]],.26)
  stock('armor',[[569,256,306,64],[674,216,265,63],[791,152,199,56],[918,70,126,46],[952,62,99,35]],.16)
  stock('steel',[[817,-19,69,52],[902,-4,138,51],[948,37,119,34]],.15)
  // The fixed track and its weather seal nest under the cheek plates.
  turn('steel',[233,284,0],[233,345,0],203,199,36)
  turn('recess',[233,332,0],[233,354,0],207,183,38)
  if(far)return
  turn('steel',[233,338,0],[233,349,0],209,206,32)
  for(let j=0;j<16;j++){
    const a=j*Math.PI/8
    bolt(233+199*Math.cos(a),349,199*Math.sin(a),3.8)
  }
  // Flush service cover in a sloping trough between the visor cheeks.
  stock('steel',[[436,272,329,69],[500,263,314,67],[644,214,272,61]],.19)
  sheet('recess',21,[452,-44,44,327,327],[523,-43,43,311,311],[637,-39,39,280,280])
  for(let k=0;k<9;k++) {
    const x=462+k*20,y=328-(x-462)*.263
    sheet('steel',8,[x,-35,35,y,y],[x+9,-35,35,y+2,y+2])
  }
  stock('armor',[[742,173,232,47],[792,156,204,42],[897,112,142,35]],.18)
  for(const s of [-1,1]){
    sheet('steel',17,[639,36*s-6,36*s+6,278,278],[756,36*s-5,36*s+5,230,230],
      [850,33*s-4,33*s+4,175,175])
    for(const [x,h] of [[771,222],[839,181],[699,254],[604,292]])bolt(x,h,34*s,3)
  }
}

// A continuous, swept periscope brow backs onto the fighting compartment.
// Leave the front of the sight exposed under a deep lip. A separate
// cheek and rolled return protect the inboard edge and lower fairlead.
function visor(m:Mill,far:boolean){
  const {sheet,stock,turn,bolt}=m
  sheet('armor',53,[529,61,273,318,300],[665,59,313,276,242],
    [750,51,260,227,201],[818,48,207,187,163],[922,39,82,127,109])
  sheet('steel',43,[704,47,237,190,184],[818,42,220,155,135],
    [892,33,143,125,109],[928,21,71,97,92])
  if(!far)sheet('steel',30,[596,92,278,304,281],[648,81,294,290,256],[712,68,255,246,217],
    [797,59,202,191,173],[871,45,132,152,131])
  sheet('armor',26,[589,102,259,311,287],[627,97,281,306,276],[657,89,276,294,268],
    [681,84,260,284,255],[693,88,248,272,244])
  sheet('recess',22,[653,98,255,279,259],[687,91,254,277,245],[718,81,237,244,220])
  sheet('glass',10,[688,104,243,274,249],[711,93,231,247,228])
  sheet('armor',23,[710,79,248,248,226],[746,64,238,238,211],
    [819,52,184,201,173],[856,48,154,170,149],[888,41,111,154,137])
  if(!far){
    // Divided prisms behind a rain lip, with the armoured brow fixed
    // to the same cheeks as the lower access cover.
    for(const [i,h] of [[101,282],[145,274],[231,260]]){
      sheet('steel',10,[677,i+6,i+14,h+2,h+2],[694,i,i+8,h-2,h-2],[716,i-8,i,h-22,h-22])
    }
    sheet('steel',13,[708,81,248,253,230],[717,79,244,249,225],[724,76,240,246,224])
    sheet('steel',13,[747,64,237,238,215],[754,63,232,238,213],[818,56,186,201,175])
    sheet('armor',12,[752,77,224,241,217],[774,70,215,234,205],[813,62,186,207,179])
    turn('steel',[800,212,86],[800,200,177],4,4,8)
    for(const [x,y,z] of [[657,292,116],[653,273,245],[775,232,89],[775,214,202]])bolt(x,y,z,3.1)
  }
  // Buried running lights, twin screw-in tow eyes, hinged guard.
  sheet('recess',22,[796,171,239,174,150],[874,119,191,134,114])
  sheet('light',6,[831,179,212,153,147],[842,173,206,148,142])
  stock('armor',[[699,-8,118,34,159],[779,-19,181,61,173],[861,2,146,68,127],[924,27,115,26,72]],.16)
  if(far)return
  stock('steel',[[848,38,88,26,103],[898,39,81,22,103],[915,53,79,14,103]],.13)
  turn('steel',[906,64,81],[906,64,124],10,10,12)
  // Bent forging over the keeper. Its eye is open rather than a disc.
  const eye=(a:number):Point=>[918+4*Math.sin(a),46+20*Math.cos(a),103+17*Math.sin(a)]
  for(let k=0;k<14;k++)turn('brass',eye((k-.1)*Math.PI/7),eye((k+1.1)*Math.PI/7),4.7,4.7,7)
  for(const [x,y,z] of [[845,177,69],[873,156,113],[555,310,179]])bolt(x,y,z,3.4)
}

// Fender skins span both wheels of their bogie, dipping into the gap.
// The steel liner is continuous, the outer skins can be unbolted in sections.
function shoulder(m:Mill,far:boolean,front:boolean){
  const {panel,sheet,stock,turn,pipe,bolt}=m
  const x=front?453:-453
  const lo=front?-1:1
  const d=(u:number)=>x+lo*u
  const arch=(depth:number,a:number,b:number,h:number,tag:'steel'|'armor'|'team'|'recess')=>{
    const cuts:number[][]=[
      [-425,126,295,383],[-349,204,250,468],[-309,238,244,481],[-123,243,223,482],[-52,219,231,489],
      [12,215,225,485],[109,243,242,481],[301,243,227,473],[381,205,228,441],[434,115,211,383]]
    // Forward arches turn in towards the steering knuckles. This
    // exposes the tyre below the nose without cutting into its crown.
    if(front)cuts.splice(0,3,[-398,148,265,347],[-355,214,245,412],[-309,238,244,464])
    const seq=cuts.slice(a,b).map(([u,y,i,o]):[number,number,number,number,number]=>[d(u),i,o,y+h+34,y+h])
    if(lo<0)seq.reverse()
    sheet(tag,depth,...seq)
  }
  arch(24,0,10,0,'steel')
  arch(26,0,4,17,'armor')
  arch(25,3,7,15,'armor')
  arch(27,6,10,16,'armor')
  const outer=(z:number,t:number,points:[number,number][],tag:'armor'|'steel'|'recess'|'team'='armor')=>{
    const shape=points.map(([u,h]):[number,number]=>[d(u),h])
    if(lo<0)shape.reverse()
    panel(tag,z,t,shape)
  }
  if(front)outer(421,55,[[-302,205],[-278,199],[-109,204],[-56,214],[-116,259],[-275,258],[-302,243]])
  else outer(421,55,[[-362,166],[-302,199],[-109,204],[-56,214],[-116,259],[-295,258]])
  outer(403,77,[[-116,230],[-44,166],[0,116],[28,141],[82,213],[74,252],[-70,249]])
  outer(426,52,[[42,206],[103,199],[295,198],[313,254],[109,259]])
  outer(426,52,[[295,198],[366,159],[377,186],[313,254]])
  outer(364,81,[[318,214],[420,102],[442,117],[389,218],[324,244]])
  // Sunken service face and protective rub strips on the waist.
  outer(369,64,[[317,203],[420,88],[438,77],[447,131],[410,209],[327,236]],'steel')
  outer(399,47,[[335,209],[423,111],[429,106],[431,128],[400,200],[344,229]])
  if(front){
    // Outboard flanges and an inboard bumper enclose a continuous dark
    // rubber edge. The short shoulder light sits behind the leading rail.
    if(!far)sheet('steel',23,[516,352,480,274,247],[612,326,484,291,260],
      [747,300,475,300,257],[789,287,436,277,232],[838,273,371,215,179])
    sheet('armor',far?32:21,[535,377,477,272,257],[612,354,477,291,271],
      [738,328,460,299,276],[785,317,422,277,250],[823,306,383,233,214])
    if(!far){
      sheet('recess',16,[756,334,440,290,265],[801,321,410,262,236],[816,317,385,242,224])
      sheet('light',9,[791,339,402,270,253],[801,334,395,260,243])
      sheet('armor',17,[741,323,455,300,274],[768,321,437,293,267],[784,320,427,281,260])
      sheet('steel',11,[579,370,470,288,267],[626,359,475,297,274],[715,335,462,300,279])
      sheet('armor',11,[593,375,459,293,273],[640,360,463,302,280],[696,350,453,301,282])
      for(const [u,h,z] of [[608,280,436],[677,297,367],[739,282,420]])bolt(u,h,z,3)
    }
  }else{
    sheet('team',7,[-665,329,477,286,265],[-604,330,477,287,266])
  }
  if(far)return
  for(const u of [front?-285:-304,-120,108,299]){
    const v=d(u)
    turn('recess',[v,210,469],[v,248,478],2.4,2.4,6)
    bolt(v+9,225,478,3.8,true)
  }
  outer(477,6,[[-52,196],[32,195],[56,215],[43,224],[-63,221]],'recess')
  outer(482,4,[[-44,202],[34,201],[43,213],[-49,213]],'steel')
  for(const [u,h,z] of [[front?-258:-320,219,475],[-168,237,477],[-6,129,481],[267,212,478],[344,193,445],[410,116,445]])bolt(d(u),h,z,4,true)
  const track=(v:number,y:number,z:number):Point=>[d(v),y,z]
  if(front)pipe(4,[567,274,353],[607,298,342],[710,304,326],[754,293,314])
  else pipe(5,track(-369,197,321),track(-316,243,344),track(-271,265,363),track(-156,264,363))
  for(const u of front?[177]:[-224,177]){
    const b=d(u)
    stock('steel',[[b-29,258,275,22,374],[b-18,255,278,25,374],[b+22,254,277,25,374],[b+32,256,273,16,374]],.11)
    turn('trim',[b-15,275,374],[b+16,274,374],3,3,9)
  }
}

// Sliding heat exchangers live in the narrow exposed space between the
// armoured cells. Behind each is a visible bulkhead with a low access
// door, tow link and armoured cable trunks for the two wheel motors.
function transmission(m:Mill,far:boolean){
  const {panel,stock,pipe,turn,bolt}=m
  panel('steel',175,97,[[-324,45],[-251,4],[-155,-4],[38,-6],[154,68],[96,164],[-254,177]])
  panel('recess',271,14,[[-237,87],[-192,33],[15,35],[37,63],[28,140],[-155,150]])
  panel('steel',284,21,[[-177,87],[-151,48],[11,51],[21,107],[13,160],[-137,144]])
  panel('recess',303,12,[[-112,85],[-99,69],[-7,67],[10,92],[-1,131],[-91,129]])
  stock('recess',[[-364,159,246,41,269],[-272,159,284,61,263],
    [-81,167,286,53,264],[92,167,266,58,265],[148,198,232,21,277]],.15)
  stock('steel',[[-311,235,261,37,257],[-235,258,284,61,241],[-46,259,286,52,265],[47,246,274,61,267]],.24)
  if(far)return
  for(const x of [-131,13]){
    turn('steel',[x,48,304],[x-12,136,312],9,9)
    bolt(x-7,94,315,5,true)
  }
  for(let j=0;j<8;j++)turn('steel',[-88+12*j,73,314],[-95+12*j,124,316],3,3,7)
  for(let j=0;j<30;j++){
    const x=-255+j*10
    turn('steel',[x-16,176,319],[x,258,316],3.5,4.5,5)
  }
  pipe(9,[-298,214,328],[-255,209,324],[63,190,314],[98,246,335])
  pipe(6,[-295,247,324],[-237,274,321],[-66,276,319],[59,270,323])
  pipe(8,[-263,77,282],[-209,78,306],[-183,23,303],[17,18,307],[52,62,281])
  m.piston([-312,32,268],[-73,-25,296],13)
  for(const x of [-128,-24]){
    turn('brass',[x,161,305],[x+14,161,305],8,8)
    bolt(x,148,312,4,true)
  }
}

function cab(m:Mill,far:boolean,side:number){
  const {sheet,turn,bolt,pipe,stock,vent}=m
  sheet('armor',42,[59,185,310,318,282],[123,146,364,342,293],[326,144,372,344,299],
    [467,141,355,337,288],[584,71,342,311,276],[663,65,299,276,242])
  sheet('recess',32,[99,311,354,301,266],[197,314,397,314,269],[444,312,397,311,272],[505,306,345,297,272])
  sheet('team',9,[129,213,345,329,305],[176,216,354,335,304],[208,274,361,323,304],[218,290,363,318,303])
  stock('steel',[[438,302,331,21,234],[476,300,349,27,238],[511,298,347,27,239],[565,293,323,17,235]],.26)
  if(!far){
    for(let i=0;i<23;i++){
      const x=202+i*10.2
      turn('steel',[x,309,345],[x+4,269,399],2.1,2.7,5)
    }
    pipe(3,[194,274,396],[221,286,388],[425,286,388],[450,274,393])
    for(const [x,z,y] of [[85,227,312],[136,254,324],[316,301,316],[488,279,310],[613,138,309]])bolt(x,y,z,3.4)
    m.optic(550,318,238,8,side<0?'glass':'light')
    turn('brass',[472,334,238],[472,354,238],7,7)
    vent(487,347,239,31,24)
  }
}

function powerUnit(m:Mill,far:boolean,side:number){
  const {sheet,stock,turn,pipe,bolt,vent,panel}=m
  // Ribbed generator vaults outboard and a lower channel in the middle
  // leave room to depress the barrel across the tail at full traverse.
  stock('armor',[[-916,65,192,46,207],[-856,111,259,76,193],
    [-763,147,290,85,177],[-495,172,295,75,155],[-276,143,265,74,156],[-211,89,214,32,151]],.32)
  sheet('steel',33,[-916,101,279,189,168],[-848,34,351,269,236],
    [-718,28,397,292,251],[-363,117,401,288,254],[-223,106,298,258,234])
  stock('steel',[[-856,215,262,42,321],[-775,225,321,77,341],[-477,237,329,82,333],
    [-392,234,327,67,326],[-301,216,286,43,317]],.27)
  for(const [a,b] of [[-818,-613],[-607,-422],[-417,-322]]){
    const y=b===-322?32:0
    stock('armor',[[a,258,304,61,345],[a+29,244,331,78,343],[b-19,242,334-y*.63,77,342],[b,248,323-y,70,339]],.31)
  }
  panel('steel',423,14,[[-785,257],[-706,238],[-487,247],[-424,267],[-464,304],[-742,305]])
  panel('armor',433,8,[[-766,266],[-676,255],[-520,260],[-491,275],[-514,294],[-742,293]])
  stock('recess',[[-783,266,290,46,184],[-716,272,310,65,177],[-457,265,305,64,176],[-372,251,289,34,172]],.18)
  vent(-592,311,176,243,112)
  sheet('team',12,[-816,293,381,310,301],[-764,269,412,330,323],[-719,269,414,336,325])
  // Offset tail lights and exhaust scavenging port.
  stock('recess',[[-920,103,169,55,233],[-848,72,187,66,242]],.12)
  turn('heat',[-916,167,265],[-925,168,265],9,9,8)
  if(far)return
  for(const x of [-797,-624,-581,-444,-397]){
    turn('steel',[x,246,418],[x-16,307,425],5,5)
    for(const y of [254,296])bolt(x-6,y,426,4,true)
  }
  pipe(11,[-435,262,284],[-361,278,264],[-313,315,256],[-249,310,256],[-201,225,266])
  turn('brass',[-310,315,256],[-287,314,256],13,13)
  for(const z of [115,235])pipe(5,[-778,274,z],[-713,312,z],[-453,307,z],[-382,274,z])
  for(const z of [151,215]){
    turn('steel',[-865,119,z],[-910,132,z],29,32,14)
    turn('recess',[-910,132,z],[-913,133,z],28,28,14)
    for(const dy of [-15,-5,5,15])turn('steel',[-915,134+dy,z-19],[-915,134+dy,z+19],2.8,2.8,7)
  }
  for(const x of [-423,-544,-712,-783])for(const z of [315,380])bolt(x,331,z,3.7)
  if(side<0){
    stock('steel',[[-381,244,274,28,84],[-318,258,310,31,87],[-282,253,278,24,81]],.14)
    turn('steel',[-318,300,89],[-318,329,89],16,12,12)
    turn('brass',[-316,326,89],[-323,344,89],6,6,9)
  }
}

export function mastiff(far:boolean,id:string):Battery{
  const hull=new T.Group()
  hull.scale.setScalar(width)
  const m=forge(far,1)
  driveCell(m,far)
  m.stock('armor',[[-917,35,143,166],[-842,29,246,220],[-752,60,273,185],
    [-547,112,276,202],[-361,146,268,183],[-214,145,255,128]],.23)
  m.stock('steel',[[-834,171,251,79],[-753,201,282,113],[-371,183,280,104],[-246,196,253,81]],.21)
  m.vent(-554,282,0,281,152)
  if(!far){
    for(const [x,y] of [[-729,281],[-368,280],[-262,284],[-134,287]]){
      m.stock('armor',[[x-9,y-21,y,66],[x+3,y-19,y+7,72],[x+14,y-14,y-1,65]],.19)
      for(const z of [-49,49])m.bolt(x+2,y+6,z,3.5)
    }
    m.stock('recess',[[-929,52,154,116],[-859,70,183,151]],.21)
    for(const y of [67,90,113,136])m.turn('steel',[-930,y,-105],[-930,y,105],6,6,9)
  }
  hull.add(m.finish())
  for(const side of [-1,1]){
    const s=forge(far,side)
    shoulder(s,far,true)
    shoulder(s,far,false)
    visor(s,far)
    cab(s,far,side)
    transmission(s,far)
    powerUnit(s,far,side)
    hull.add(s.finish())
  }
  return {...mastiffStation(far,id),hull:mastiffCooling(hull,far),gear:'wheels',finish:[0x687278,0x7a7369]}
}
