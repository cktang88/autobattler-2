import type {Group} from 'three'
import {hinge, slide} from './actuator.ts'
import {billet,type Carving} from './outriderMill.ts'

// Above the common trunnion each gun has its own ammunition route. Keep
// the moving meshes in the receiver draw. FieldBattery normalises the
// guard's vertices before casting so express its strokes in that space.
export function riotReceiver(base:Carving,id:string,side:number,length:number,breadth:number){
  if(base.far){
    // Distant silhouettes keep the same support, cap and exposed barrel
    // length without an extra vertex attribute on every receiver.
    if(id==='shotgun'){
      base.rod('steel',[-102,175,-154],[-102,175,154],159,159,10)
      base.stock('armor',[[-297,156,232,118],[-202,242,358,137],[-141,284,355,121]])
      base.stock('armor',[[329,96,193,104],[415,144,236,122],[655,115,201,121],[782,103,152,78]])
    }else if(id==='flechette'){
      base.stock('recess',[[-304,164,234,116],[-140,141,258,123],[373,118,203,93]])
      for(const s of [-1,1])base.sides(s).stock('armor',[[-312,121,247,31,99],
        [-181,149,293,38,110],[284,117,243,34,103],[675,74,119,19,76]])
    }else if(id==='quad20'){
      base.stock('steel',[[-357,148,241,132],[94,167,251,127],[758,82,130,78]])
      base.sides(side).stock('armor',[[-356,159,244,58,94],[-299,182,328,63,104],[-153,158,292,53,117]])
    }else{
      base.stock('steel',[[-443,101,297,114],[-391,168,456,139],[-304,234,469,142],[-89,192,338,137],[55,107,248,114]])
      base.stock('armor',[[-414,391,469,134],[-359,389,508,148],[-168,322,463,143],[-94,289,337,103]])
      base.stock('armor',[[46,146,274,143],[152,103,281,133],[436,52,131,91]])
    }
    return base.finish()
  }
  const parts:Group[]=[]
  function rail(axis:'feed'|'recoil',travel:number,part:Carving,cross=0){
    const group=part.finish()
    for(const piece of group.children)slide(piece,axis,travel*.001/length,0,cross*.001/breadth)
    parts.push(group)
  }
  function louver(sign:number,y:number,z:number,part:Carving){
    const group=part.finish()
    for(const piece of group.children)hinge(piece,'load','yz',y*.001/breadth,z*.001*sign/breadth,.78*sign)
    parts.push(group)
  }
  if(id==='shotgun')scatter(base,rail)
  else if(id==='flechette')dartCassette(base,louver,rail)
  else if(id==='quad20')belt(base,side,rail)
  else grenade(base,rail,side,(index,round,x,y)=>{
    const group=round.finish()
    for(const piece of group.children)piece.userData.machine=[40,(index+.5)/4,x*.001/length,y*.001/breadth]
    parts.push(group)
  })
  const shell=base.finish()
  for(const p of parts)shell.add(...p.children)
  return shell
}

type Rail=(axis:'feed'|'recoil',travel:number,part:Carving,cross?:number)=>void
type Louver=(s:number,y:number,z:number,part:Carving)=>void

// Scattergun. Transverse case drum behind a short sliding piston bridge.
// The two inboard thrust rods stay in the guide bores throughout recoil.
function scatter(a:Carving,rail:Rail){
  const {stock,rod}=a
  stock('steel',[[-377,77,154,72],[-281,112,211,121],[113,128,187,123],[372,88,133,74]],.18)
  rod('recess',[-102,175,-142],[-102,175,142],150,150,30)
  for(const s of [-1,1]){
    const {rod,stock,lathe}=a.sides(s)
    rod('steel',[-102,175,83],[-102,175,154],164,161,28)
    rod('armor',[-102,175,153],[-102,175,171],151,129,24)
    stock('steel',[[-304,161,194,28,141],[-186,169,331,29,146],[-93,178,343,29,147],[11,157,290,29,144],[108,123,172,26,133]],.16)
    stock('armor',[[-275,132,204,22,161],[-199,137,309,23,161],[-117,127,286,24,171],[28,107,226,27,164],[94,82,187,17,156]],.17)
    stock('armor',[[-355,84,140,42,108],[-296,91,214,46,112],[-208,144,228,34,94]],.12)
    stock('armor',[[57,102,208,41,99],[124,91,219,39,97],[353,86,143,27,84]],.16)
    lathe('steel',146,62,[[92,44],[269,43],[298,31]],14)
    rod('trim',[273,146,62],[551,146,62],18,18,12)
    rod('recess',[-102,175,169],[-102,175,176],106,102,22)
    rod('steel',[-102,175,173],[-102,175,192],83,71,18)
    rod('trim',[-102,175,188],[-102,175,199],37,33,8)
    for(const ang of [.4,1.4,2.4]){
      const x=-102+Math.cos(ang)*113,y=175+Math.sin(ang)*113
      rod('trim',[x,y,161],[x,y,175],10,9,6)
    }
    lathe('steel',146,62,[[199,43],[222,49],[245,49],[252,42]],14)
    rod('brass',[187,204,82],[269,186,71],8)
    rod('steel',[92,221,88],[201,204,81],10)
    rod('steel',[-263,324,122],[-128,345,122],16)
    rod('trim',[-148,342,122],[-13,344,122],9)
  }
  // A shield rides back over the rear of the receiver for extraction.
  // Leave the path between the front pair of guide rollers visible.
  const gate=billet(false)
  gate.stock('steel',[[-274,214,249,118],[-201,265,344,137],[-143,321,355,131]],.13)
  gate.stock('armor',[[-291,199,257,109],[-216,275,351,136],[-162,309,369,134],[-136,341,354,123]],.12)
  gate.rod('steel',[-154,346,-129],[-154,346,129],18,18,14)
  gate.rod('trim',[-148,353,-73],[-148,353,73],14,14,12)
  gate.stock('recess',[[-253,280,320,69],[-198,326,362,61],[-184,332,355,49]])
  rail('feed',-86,gate)
  // A short drum carries the rounds longitudinally. Its exposed upper
  // cell sits in a yoke with room for the extractor to run rearward.
  for(const s of [-1,1]){
    const {lathe,rod,stock}=a.sides(s)
    lathe('steel',297,62,[[-168,46],[-144,52],[-35,52],[3,47],[61,42],[71,37]],16)
    lathe('brass',297,62,[[-165,49],[-161,54],[-128,54],[-118,51]],14)
    lathe('trim',297,62,[[47,44],[58,44],[68,42]],14)
    stock('steel',[[64,166,218,41,101],[92,159,289,36,91],[126,158,289,38,79],[171,158,234,33,74]],.15)
    rod('steel',[115,187,89],[315,177,112],23,22,14)
    rod('trim',[301,178,111],[511,164,126],12,12,12)
  }
  const pump=billet(false)
  pump.stock('steel',[[339,104,154,76],[379,111,197,107],[621,111,177,115],[751,89,133,72]],.12)
  pump.stock('armor',[[334,108,182,93],[397,142,239,122],[488,137,231,124],
    [656,119,201,121],[783,96,152,76]],.17)
  pump.stock('team',[[402,174,242,123],[446,175,241,123]],.1)
  pump.stock('recess',[[462,207,232,78],[647,181,207,73],[702,161,188,49]],.1)
  for(let i=0;i<5;i++){
    const x=471+i*39,y=227-i*5
    pump.stock('steel',[[x,y-14,y+5,86],[x+19,y-12,y+15,88]],.14)
  }
  for(const s of [-1,1]){
    const {rod,panel,lathe}=pump.sides(s)
    lathe('steel',161,127,[[341,28],[386,42],[431,43],[493,32],[639,28],[712,16]],14)
    rod('trim',[511,172,146],[636,165,140],9,7,11)
    panel('armor',110,34,[[462,153],[508,88],[657,63],[741,103],[668,174],[552,188]])
    panel('steel',142,12,[[493,137],[528,101],[635,79],[684,117],[647,146],[541,163]])
    for(const x of [536,627])rod('trim',[x,x<600?133:115,153],[x,x<600?133:115,165],13,11,7)
  }
  rail('recoil',-88,pump)
}

// Four brass-rimmed cups wait above the feed throat. The ram retracts
// to the front cup, between two heat shields that peel away on firing.
function dartCassette(a:Carving,louver:Louver,rail:Rail){
  const {stock}=a
  stock('armor',[[-362,80,202,112],[-241,125,229,141],[105,122,225,131],[423,117,201,101],[586,88,122,78]],.1)
  stock('recess',[[-307,190,223,108],[-89,203,214,122],[226,191,216,104],[456,124,213,64]],.11)
  stock('steel',[[-323,203,247,93],[-296,217,278,132],[-271,211,281,128],[-257,208,253,89]])
  for(let j=0;j<4;j++){
    const x=-236+47*j,y=251-j*3
    a.rod('steel',[x,212,0],[x,y-4,0],18,21,12)
    a.rod('brass',[x,y-5,0],[x,y+7,0],21,22,14)
    a.rod('recess',[x,y+7,0],[x,y+9,0],14,14,12)
    a.rod('trim',[x,y+9,0],[x,y+11,0],7,7,9)
  }
  const ram=billet(false)
  ram.lathe('recess',237,0,[[61,27],[97,34],[287,32],[342,21]],16)
  ram.stock('steel',[[54,211,271,46],[82,208,284,55],[127,216,274,51],[189,231,263,27]],.14)
  ram.lathe('trim',237,0,[[187,32],[213,37],[247,37],[254,31]],16)
  ram.stock('trim',[[65,271,278,22],[81,278,288,23],[126,271,282,18]],.12)
  rail('feed',-116,ram)
  for(const s of [-1,1]){
    const {stock,rod}=a.sides(s)
    stock('steel',[[304,139,204,33,92],[497,113,193,41,81],[748,80,108,19,51]],.15)
    rod('steel',[-302,224,117],[286,224,117],22,21,14)
    const cap=billet(false)
    const lid=cap.sides(s)
    stock('recess',[[-258,218,259,16,48],[-75,210,246,14,47],[-55,212,239,11,50]])
    rod('steel',[-63,234,61],[343,223,61],10,10)
    lid.stock('armor',[[-313,211,236,26,97],[-231,222,293,36,107],[121,219,271,34,106],[396,174,246,31,97],[599,127,186,27,72]],.12)
    lid.stock('team',[[-237,240,297,35,106],[-186,248,294,35,105]])
    lid.stock('steel',[[-196,276,297,21,93],[-139,269,310,25,97],[189,227,275,21,98],[446,195,237,14,88]],.13)
    lid.rod('trim',[-161,302,96],[145,278,95],10,8)
    lid.panel('steel',116,23,[[-129,225],[162,219],[273,238],[31,271],[-108,282]])
    lid.panel('recess',136,9,[[-67,236],[83,234],[162,243],[44,255],[-67,266]])
    lid.rod('trim',[-92,251,138],[52,242,139],6,5,10)
    for(let i=0;i<4;i++){
      const x=-88+i*58
      rod('trim',[x,213,115],[x+18,246,119],14,14,8)
    }
    rod('trim',[362,204,84],[739,124,72],14,12)
    stock('steel',[[491,124,174,38,73],[533,114,185,39,73],[579,114,164,38,65]],.12)
    louver(s,224,117,cap)
  }
}

// Barrage. The rear column accepts cased grenades lengthways, held by
// opposed shoes against a rising follower. The upper shoe and cartridge
// travel together to the mouth of the enclosed, forward dropping chute.
function grenade(a:Carving,rail:Rail,side:number,store:(index:number,round:Carving,x:number,y:number)=>void){
  const {stock,rod}=a
  stock('steel',[[-448,39,177,98],[-404,41,246,147],[-236,76,296,134],
    [6,116,278,137],[121,98,209,135]],.14)
  stock('recess',[[-425,91,341,97],[-384,137,434,103],[-291,163,438,102],
    [-179,124,351,99],[41,127,288,117]],.12)
  stock('armor',[[44,146,274,143],[156,117,289,137],[335,98,167,109],[436,59,126,92]],.13)
  stock('steel',[[28,261,341,68],[68,247,354,88],[129,218,329,83],[257,144,208,77]],.15)
  // Leave the top of the feed ramp open. The nose of the next round
  // travels between two steel guide rails, under the short front stop.
  stock('armor',[[105,282,376,91],[144,253,357,99],[191,225,295,81],
    [249,163,218,78]],.18)
  rod('steel',[122,359,-103],[122,359,103],14,14,14)
  // Fixed upper cover and guide rails. The belt is visible at the open
  // cutouts, three rounds under the extractor, not on top of the chute.
  stock('steel',[[-443,166,317,134],[-398,151,456,131],[-369,155,448,134]],.14)
  stock('armor',[[-441,322,417,116],[-371,364,496,137],[-257,394,483,112],[-118,329,412,77]],.17)
  stock('team',[[-363,417,496,138],[-322,424,494,128]],.15)
  for(const s of [-1,1]){
    const {rod,stock,panel}=a.sides(s)
    stock('steel',[[-428,267,381,29,121],[-354,325,493,33,129],[-267,412,474,34,126],
      [-154,385,420,29,123],[-96,378,398,21,106]],.17)
    stock('armor',[[-114,295,371,21,117],[-35,305,412,26,112],[54,313,403,31,109],
      [158,246,336,21,112],[217,199,236,14,95]],.16)
    rod('steel',[-107,401,114],[43,407,114],11,11,13)
    rod('trim',[47,401,111],[154,322,106],8,7,10)
    rod('trim',[123,359,95],[123,359,124],13,11,10)
    panel('armor',136,34,[[-431,163],[-372,71],[-338,101],[-306,282],[-328,368],[-389,385]])
    rod('steel',[-374,168,169],[-357,341,169],17,14,12)
    rod('trim',[-358,322,169],[-342,438,159],8)
    rod('steel',[-292,434,154],[-139,369,144],14,13,14)
    rod('steel',[-67,175,161],[-59,355,148],13,11,12)
    rod('steel',[51,245,111],[136,229,112],27,24,12)
    rod('trim',[129,233,113],[340,141,76],13,10)
    if(s!==side){
      // The inboard side is the fixed wall of the magazine. One stack
      // of three cased rounds feeds the fourth on the loading shuttle.
      panel('steel',121,27,[[-318,178],[-196,124],[-53,198],[-59,359],[-174,405],[-328,355]])
      panel('armor',145,16,[[-277,215],[-151,176],[-75,226],[-81,322],[-177,371],[-286,332]])
      rod('steel',[-255,268,162],[-118,276,162],13,12,12)
      continue
    }
    for(let i=0;i<3;i++){
      const x=-289+i*14,y=138+i*99
      const round=billet(false)
      const {lathe}=round.sides(s)
      lathe('steel',y,119,[[x-29,42],[x-21,49],[x+121,49],[x+163,47],[x+206,35],[x+218,13]],17)
      lathe('brass',y,119,[[x-19,42],[x-9,50],[x+54,50],[x+61,48]],16)
      lathe('trim',y,119,[[x+127,48],[x+143,51],[x+159,48]],13)
      store(i,round,0,9)
      panel('steel',142,15,[[x-8,y+39],[x+154,y+34],[x+168,y+51],[x+9,y+55]])
    }
  }
  rod('steel',[-321,-84,-84],[-321,-84,84],91,91,16)
  const round=billet(false)
  round.lathe('steel',387,0,[[-147,46],[-93,53],[23,49],[62,45],[91,37],[115,21],[116,9]],22)
  round.lathe('brass',387,0,[[-151,52],[-139,55],[-38,53],[-32,51]],22)
  round.lathe('trim',387,0,[[16,49],[22,52],[36,51],[41,48]],18)
  store(3,round,-114,0)
  const tray=billet(false)
  tray.stock('steel',[[-201,301,387,67],[-164,332,449,68],[-137,341,439,63]],.14)
  for(const s of [-1,1]){
    const lip=tray.sides(s)
    lip.rod('steel',[-162,411,63],[47,409,66],14,14,12)
    lip.rod('trim',[-145,417,64],[-99,416,65],15,15,10)
  }
  rail('feed',-114,tray)
}

// AA. Two exposed linked belts entering from the outer ammunition path.
// The central spine below the links carries the four barrel guides.
function belt(a:Carving,side:number,rail:Rail){
  const {stock}=a
  stock('recess',[[-342,123,214,106],[-218,167,235,138],[148,145,235,128],[313,119,207,108]],.1)
  stock('steel',[[155,120,225,137],[294,113,238,127],[486,99,163,112],[757,87,136,63]],.12)
  stock('armor',[[172,159,247,135],[237,171,256,134],[335,147,204,123]],.11)
  a.vent(222,255,0,87,153)
  for(const s of [-1,1]){
    const {rod,stock,lathe}=a.sides(s)
    stock('armor',[[-372,86,207,76,88],[-289,128,269,41,116],[174,112,266,28,114],[312,129,202,28,103]],.15)
    lathe('steel',141,77,[[282,48],[340,51],[663,34],[742,21]],14)
    rod('steel',[586,141,77],[887,126,76],21,14,12)
    lathe('trim',141,77,[[560,41],[578,44],[593,41]],14)
    lathe('steel',141,77,[[674,32],[739,34],[756,27]],14)
    stock('steel',[[781,81,134,32,78],[844,59,147,36,78],[915,73,119,21,71]],.1)
    rod('steel',[-298,267,112],[168,265,116],14,13,10)
    rod('trim',[-323,197,153],[-242,248,136],11,10)
    const chain=billet(false),lane=chain.sides(s)
    for(let i=0;i<3;i++){
      const z=51+i*44
      lane.lathe('steel',241,z,[[-249,20],[-61,20],[-37,14]],10)
      lane.lathe('brass',241,z,[[-231,21],[-159,21]],9)
      lane.lathe('trim',241,z,[[-42,14],[17,13],[63,4]],8)
    }
    rail('feed',0,chain,-28*s)
  }
  // An optical lead tracker sits above the outboard guide where the
  // sight line clears a descending barrel. No third traverse frame.
  const tracker=a.sides(side)
  tracker.stock('steel',[[-368,161,215,76,94],[-299,195,281,64,104],[-172,148,271,53,129]],.09)
  tracker.stock('armor',[[-366,184,256,41,99],[-311,214,327,62,111],[-207,212,338,58,108],[-153,232,292,47,117]],.14)
  tracker.optic(-141,294,108,39,'glass')
  tracker.stock('team',[[-291,271,331,63,109],[-243,265,336,61,108]],.14)
  tracker.rod('steel',[-258,285,156],[-19,219,143],13)
  tracker.rod('trim',[-52,227,146],[161,215,103],8)
  a.rod('steel',[-246,257,-148],[-246,257,148],15,15,10)
  a.rod('steel',[-62,258,-121],[-62,258,121],10,10,10)
}
