import type {Group} from 'three'
import {trainLane} from '../../../shared/mountgeo.ts'
import {forge} from './walkingPress.ts'

type Mill=ReturnType<typeof forge>

// One clevis and one knuckle per connection. Both pieces end at the same
// yaw axis, including when the train is held at its maximum steering angle.
function drawbar(f:Mill,i:number,p:number,far:boolean){
  const {cast,turn}=f
  if(i<4){
    cast('steel',[-p-26,-56,-14,47],[-p+53,-68,-21,81],[-309,-69,3,156])
    cast('steel',[-p-24,76,119,47],[-p+57,73,137,88],[-314,45,157,149])
    turn('steel',[-p,-48,0],[-p,-13,0],65,64,18)
    turn('steel',[-p,71,0],[-p,120,0],64,62,18)
    turn('recess',[-p,-74,0],[-p,131,0],36,36,16)
    if(!far)turn('steel',[-p,127,0],[-p,143,0],29,24,8)
  }
  if(i){
    cast('steel',[302,-44,110,156],[p-54,-12,69,101],[p+23,2,59,39])
    turn('recess',[p,-12,0],[p,72,0],69,69,18)
    turn('steel',[p,1,0],[p,62,0],72,71,18)
  }
}

// Chassis common to all five powered trucks. Armored sills taper before
// reaching the turning envelope. A dropped center lets the kingpin shaft
// sit at the same height as the reduction boxes on either side.
function underframe(f:Mill,far:boolean,i:number){
  const {cast,turn,panel,bolt}=f
  cast('steel',[-389,64,108,32,258],[-283,-7,144,84,201],
    [-47,-79,144,129,176],[151,-65,151,112,193],
    [288,17,146,76,222],[392,72,101,29,247])
  cast('recess',[-398,47,89,76,314],[-298,41,126,111,341],
    [38,43,155,116,345],[309,43,113,99,347],[394,53,81,63,323])
  cast('steel',[-374,75,104,43,364],[-261,48,137,81,379],
    [164,59,159,87,372],[281,57,129,85,363],[391,61,97,41,326])
  panel('steel',433,17,[[-268,62],[169,52],[289,88],[271,116],[71,157],[-176,139],[-301,105]])
  panel('recess',448,9,[[-222,78],[89,75],[136,121],[-145,123],[-243,102]])
  turn('steel',[207,93,423],[207,93,462],33,31,16)
  if(!far){
    turn('recess',[207,93,461],[207,93,466],21,18,13)
    bolt(207,93,465,10,true)
    f.piston([-211,94,463],[108,99,463],14)
    for(const x of [-183,37])turn('steel',[x,71,454],[x,128,462],8,10,8)
    if(i>0) f.pipe(9,[257,123,172],[316,161,144],[374,137,115],[407,68,79])
    if(i<4) f.pipe(9,[-267,131,179],[-349,173,144],[-399,159,118],[-457,114,54])
  }
}

// A low unmanned pilot unit. The protected lidar head and split thermal
// stations stay below the flat first salvo from either offset gun lane.
function pilot(f:Mill,far:boolean){
  const {cast,turn,vent}=f
  cast('armor',[-338,89,186,177],[-213,158,312,252],
    [7,119,324,284],[286,109,217,208],[423,95,166,123],[583,24,123,65])
  cast('steel',[-197,192,328,134],[-108,226,385,149],
    [38,248,361,157],[213,132,244,102],[381,112,188,72])
  cast('recess',[-84,259,331,139],[38,279,307,161],
    [162,211,286,171],[268,177,221,128],[302,163,192,92])
  cast('glass',[32,249,317,142],[145,224,285,172],[264,199,243,117],[303,177,211,96])
  cast('armor',[-159,288,351,128],[-84,316,386,162],
    [48,289,357,171],[181,246,285,146],[287,223,244,89])
  cast('steel',[207,122,171,111],[297,138,182,139],[402,91,177,121],[513,86,147,69],[586,39,99,38])
  cast('armor',[229,128,169,83],[346,116,192,79],[469,112,153,83],[584,47,109,39])
  turn('steel',[-86,344,0],[-86,390,0],106,104,24)
  turn('recess',[-86,382,0],[-86,403,0],92,91,21)
  cast('steel',[-194,402,432,73],[-128,391,449,114],[-4,396,443,96],[29,402,434,61])
  cast('recess',[-12,395,437,93],[24,398,437,71],[36,405,433,51])
  cast('armor',[-171,434,449,93],[-86,439,468,104],[35,433,449,71])
  f.optic(38,417,26,12,'light')
  f.optic(38,417,-26,12)
  vent(-261,274,0,123,207)
  if(!far)for(const z of [-143,143]){
    turn('steel',[-237,231,z],[-166,343,z],15,11)
    f.pipe(7,[161,269,z*.81],[24,333,z*.96],[-89,366,z*1.04],[-194,313,z*.89])
  }
}

function shoulder(f:Mill,far:boolean){
  const {cast,sheet,turn,pipe,panel,bolt}=f
  cast('steel',[-391,54,122,49,209],[-272,16,241,147,242],
    [48,41,293,168,289],[233,42,253,155,284],[389,39,208,123,294],[552,14,124,67,219])
  sheet('steel',42,[-384,133,252,152,107],[-255,93,406,289,211],
    [-81,109,454,336,226],[117,164,463,297,198],[344,147,401,202,151],[523,103,277,131,96])
  sheet('armor',36,[-376,108,237,164,135],[-283,76,366,269,211],
    [-158,116,425,329,246],[-97,143,444,342,261])
  sheet('armor',44,[-88,148,458,351,259],[88,162,481,321,232],
    [192,182,467,297,193],[337,133,419,228,174])
  sheet('team',17,[116,174,478,322,228],[173,179,471,313,207])
  sheet('armor',34,[343,132,398,224,169],[433,102,346,192,147],
    [506,112,291,142,118],[571,84,262,105,74])
  cast('steel',[147,61,111,67,319],[292,31,143,102,344],
    [401,19,162,101,323],[521,11,127,83,231],[614,15,76,53,213])
  cast('armor',[338,52,137,61,356],[431,26,149,86,329],
    [538,19,94,75,233],[624,6,61,42,203])
  cast('recess',[438,89,149,72,269],[512,62,143,61,243],[557,72,123,41,211])
  f.optic(549,101,212,25,'light')
  panel('armor',438,29,[[-269,125],[-119,108],[141,121],[247,181],[64,252],[-141,244],[-259,199]])
  panel('steel',462,16,[[-234,145],[-99,129],[-28,159],[-37,217],[-165,215]])
  panel('recess',477,9,[[-176,151],[-69,152],[-69,198],[-157,201]])
  panel('steel',467,13,[[9,147],[95,146],[156,174],[67,216],[6,203]])
  if(!far){
    for(let j=0;j<4;j++)turn('steel',[-166+j*20,151,487],[-147+j*20,199,487],6,5,7)
    for(const x of [25,67])bolt(x,183,479,9,true)
    pipe(8,[-298,181,361],[-199,242,429],[-69,261,456],[83,249,439],[178,215,417])
    f.piston([301,98,428],[488,59,296],18)
    turn('steel',[388,103,382],[461,104,347],21,19)
    f.optic(522,115,282,17)
    f.vent(-196,296,241,98,111)
  }
}

// The magazine and charger occupy the inboard side of an offset race.
// A boxer rail below them carries recoil across both track housings.
function gunBay(f:Mill,i:number,z:number,far:boolean){
  const {cast,turn,vent}=f
  const h=i<3?390:688
  cast('steel',[-351,31,119,159],[-251,-13,237,258],
    [97,-42,253,283],[277,41,186,246],[368,54,131,124])
  cast('armor',[-373,69,149,71,z*.38],[-256,97,218,148,z*.73],
    [83,77,251,207,z*.89],[272,83,187,135,z*.92],[377,82,143,61,z*.61])
  cast('steel',[-202,91,h-168,73,z*.77],[-98,143,h-79,153,z*.88],
    [84,141,h-67,137,z],[219,146,h-181,67,z*.79])
  turn('steel',[0,199,z],[0,h-73,z],198,171,23)
  turn('armor',[0,h-134,z],[0,h-67,z],188,161,25)
  turn('recess',[0,h-86,z],[0,h-21,z],183,177,27)
  turn('steel',[0,h-39,z],[0,h-17,z],189,188,28)
  turn('recess',[0,h-21,z],[0,h,z],161,155,25)
  for(const sign of [-1,1]){
    const x=sign*147
    const edge=z>0?-1:1
    // A tapered girder embraces the lower collar while leaving the
    // pinion and the polished bearing land clear of the armor.
    cast('steel',[x-61,140,h-155,41,z*.84],[x-18,143,h-47,53,z],
      [x+34,154,h-57,52,z*.89],[x+58,133,h-137,31,z*.87])
    cast('armor',[x-41,151,h-136,34,z+edge*53],[x,209,h-39,43,z+edge*43],
      [x+45,137,h-97,33,z+edge*61])
    f.piston([x*1.34,116,-z*.41],[x*.87,h-54,z*.46],32)
    turn('steel',[x*1.53,144,z*1.41],[x*.89,h-69,z*1.64],23,21)
    if(!far){
      turn('steel',[x*1.5,177,z*1.57],[x*.86,h-61,z*1.67],13,11)
      f.pipe(10,[x*1.96,126,z*.44],[x*1.16,229,z*.68],
        [x*.63,h-118,z*1.81],[x*.35,h-65,z*1.84])
    }
  }
  // Curved removable cheek shield and exposed external elevation line.
  cast('steel',[-177,126,h-149,39,z*1.46],[-69,148,h-38,67,z*1.76],
    [44,162,h-45,63,z*1.77],[184,131,h-151,41,z*1.45])
  cast('armor',[-123,165,h-122,33,z*1.64],[-61,201,h-41,42,z*1.81],
    [53,196,h-68,34,z*1.82],[151,161,h-112,27,z*1.54])
  if(!far){
    turn('steel',[-53,h-78,z*1.88],[57,h-99,z*2.03],11,12)
    f.pipe(8,[-145,167,z*1.76],[-91,h-94,z*2.02],[67,h-102,z*2.12],[164,183,z*1.93])
  }
  cast('steel',[-361,66,154,65,-z],[-263,67,241,104,-z*1.17],
    [-144,54,248,151,-z*1.23],[131,93,233,129,-z*1.29],[339,118,168,65,-z])
  cast('armor',[-328,104,182,47,-z*1.19],[-217,187,287,71,-z*1.32],
    [-41,193,267,94,-z*1.21],[208,131,239,81,-z*1.33],[319,136,204,41,-z*1.18])
  vent(-141,282,-z*1.21,116,103)
  if(!far){
    turn('steel',[91,173,-z*.98],[91,251,-z*.98],71,72,16)
    turn('recess',[91,237,-z*.98],[91,258,-z*.98],67,61,16)
    turn('armor',[91,253,-z*.98],[91,273,-z*.98],49,42,13)
    f.pipe(9,[-313,162,-z*1.48],[-184,251,-z*1.91],[84,241,-z*1.91],[246,142,-z*1.68])
  }
}

function bayRail(f:Mill,far:boolean,active:boolean,i:number){
  const {cast,sheet,panel,turn}=f
  cast('steel',[-383,81,118,41,251],[-271,49,184,83,329],
    [-46,63,192,126,346],[212,69,213,111,351],[366,79,164,68,281])
  sheet('steel',34,[-394,179,337,127,92],[-247,177,436,199,163],
    [128,156,469,228,171],[311,143,432,201,157],[384,113,324,159,127])
  sheet('armor',32,[-366,211,343,174,126],[-287,233,429,211,169],
    [-177,273,472,234,166],[-98,312,471,236,187])
  sheet('armor',38,[37,313,476,246,189],[187,237,482,263,156],
    [252,241,449,241,161],[365,134,377,167,129])
  panel('steel',451,19,[[-258,108],[-182,72],[-101,85],[-59,191],[-147,201],[-224,165]])
  panel('armor',468,14,[[26,117],[157,85],[244,106],[188,173],[116,193],[55,171]])
  if(i===1||i===3)sheet('team',15,[124,306,483,237,176],[178,256,481,267,166])
  if(active){
    cast('armor',[-235,136,214,26,418],[-128,151,257,36,429],
      [-63,139,276,26,421],[53,171,239,32,408],[117,115,189,32,411])
    turn('steel',[-258,83,363],[-148,223,389],26,21)
    turn('steel',[246,103,378],[98,245,406],25,21)
  }else{
    turn('steel',[-229,147,398],[238,152,383],42,47,16)
    if(!far){
      for(const x of [-117,109])turn('trim',[x,119,401],[x,221,391],9,11)
      f.pipe(8,[-321,107,358],[-121,228,423],[177,221,392],[309,147,308])
    }
  }
  if(!far){
    turn('recess',[-174,133,462],[-174,133,482],51,43,19)
    turn('steel',[-174,133,478],[-174,133,491],34,33,17)
    f.bolt(-174,133,491,13,true)
    for(const x of [74,159])f.bolt(x,134,483,7,true)
  }
}

// The low reload wagon carries two sealed magazines, a bronze primer
// cap at the tail and a folded transfer hoist down the spine. Keep the
// crowns in their armored trays when the adjacent train cars turn.
function magazine(f:Mill,far:boolean){
  const {cast,turn}=f
  cast('steel',[-383,52,152,149],[-287,13,231,312],[87,-37,196,307],
    [304,71,201,287],[367,83,142,121])
  cast('armor',[-316,132,181,82],[-241,153,269,103],[157,116,233,115],[312,91,209,79])
  cast('steel',[-319,186,267,49],[-262,191,336,61],[-126,198,319,66],[121,194,311,77],[307,181,242,34])
  cast('armor',[-198,276,318,41],[52,282,351,57],[229,219,294,64],[317,207,254,27])
  turn('steel',[113,272,-84],[113,272,84],39,39,17)
  for(const s of [-1,1]){
    const z=s*221
    turn('steel',[-308,196,z],[264,196,z],112,118,23)
    turn('recess',[-343,196,z],[-267,196,z],101,103,18)
    turn('steel',[-361,196,z],[-333,196,z],82,91,17)
    turn('steel',[233,196,z],[337,196,z],103,93,16)
    for(const x of [-212,154])turn('armor',[x,196,z],[x+54,196,z],124,124,19)
    if(!far){
      turn('brass',[-371,196,z],[-359,196,z],48,47,13)
      turn('recess',[-374,196,z],[-366,196,z],27,28,9)
      f.piston([-266,306,s*61],[123,274,s*96],18)
      for(const x of [-198,171]){
        turn('steel',[x,97,z*1.53],[x,277,z*1.37],17,14,10)
        f.bolt(x,317,z,9)
      }
    }
  }
}

// The last car provides cooling, onboard power and rear recovery points.
// The high folded exhausts at the very back identify the tail at a glance.
function tender(f:Mill,far:boolean){
  const {cast,turn}=f
  cast('steel',[-512,6,93,138],[-389,-73,206,209],[-272,-77,251,302],[49,-21,231,283],
    [297,39,249,234],[386,66,143,162])
  cast('armor',[-451,51,138,91],[-333,163,291,197],[-128,151,277,253],
    [138,176,292,231],[293,131,237,146],[387,89,183,107])
  cast('steel',[-446,92,152,41],[-283,217,302,84],[-99,178,317,79],[227,123,257,61])
  turn('steel',[-182,246,0],[-182,305,0],172,167,26)
  turn('recess',[-182,302,0],[-182,321,0],143,142,28)
  turn('steel',[-182,317,0],[-182,339,0],57,51,17)
  for(let j=0;j<(far?5:10);j++){
    const a=j*Math.PI*2/(far?5:10)
    const x=-182+Math.cos(a)*124,z=Math.sin(a)*124
    turn('steel',[-182+Math.cos(a-.27)*43,321,Math.sin(a-.27)*43],[x,325,z],17,9,7)
  }
  for(const s of [-1,1]){
    f.vent(121,288,s*139,199,128)
    turn('steel',[-476,23,s*78],[-433,93,s*111],31,33)
    if(!far){
      turn('steel',[-475,33,s*72],[-475,34,s*154],27,32)
      turn('recess',[-475,34,s*147],[-475,34,s*161],17,18)
    }
  }
}
function manifold(f:Mill,far:boolean){
  const {cast,sheet,turn}=f
  cast('steel',[-506,15,126,66,198],[-411,66,202,117,232],
    [-305,53,274,108,277],[-85,96,269,97,279],[268,87,195,88,237])
  sheet('armor',43,[-483,149,231,152,93],[-397,137,327,223,151],
    [-296,175,369,309,182],[-126,201,391,318,223],[52,209,347,273,189])
  sheet('team',20,[-363,155,344,265,181],[-307,171,366,313,191])
  cast('steel',[-431,143,211,58,237],[-336,199,306,64,243],[-237,245,322,48,269],[-41,219,277,33,296])
  turn('steel',[-287,257,259],[-445,236,213],54,63,19)
  turn('recess',[-474,233,206],[-439,237,214],49,53,22)
  if(!far){
    for(let j=0;j<4;j++){
      const x=-251+34*j
      turn('steel',[x,203,341],[x+21,287,254],16,14)
    }
    f.pipe(10,[298,167,211],[172,216,267],[63,276,288],[-158,321,291],[-269,301,244])
  }
}

export function trainCar(far:boolean,i:number,armed:boolean,hinge:number){
  const core=forge(far,1)
  core.cast('steel',[-414,8,96,106],[-294,-91,182,183],
    [155,-116,154,219],[299,-51,162,189],[407,17,119,121])
  drawbar(core,i,hinge,far)
  const z=trainLane(i-1)*1000
  if(!i)pilot(core,far)
  else if(armed)gunBay(core,i,z,far)
  else if(i===4)tender(core,far)
  else magazine(core,far)
  const shell=core.finish()
  for(const s of [-1,1]){
    const f=forge(far,s)
    underframe(f,far,i)
    if(!i)shoulder(f,far)
    else{
      bayRail(f,far,armed&&z*s>0,i)
      if(!armed&&i===4)manifold(f,far)
    }
    shell.add(f.finish())
  }
  return shell
}

// Open trunnion pockets leave the breech free to descend as the tube
// comes up. The wider rocket cassette carries its bearing farther out.
export function trainBearing(far:boolean,h:number,rack:boolean,mortar:boolean){
  const root=forge(far,1)
  root.turn('steel',[0,-4,0],[0,37,0],163,168,28)
  root.turn('recess',[0,31,0],[0,46,0],155,149,24)
  root.cast('steel',[-182,9,42,87],[-102,7,68,141],[81,13,61,143],[169,17,49,61])
  const group=root.finish()
  for(const s of [-1,1]){
    const f=forge(far,s),{cast,turn}=f
    const z=rack?155:mortar?111:119
    cast('steel',[-187,29,111,24,z-7],[-81,17,h+37,51,z],
      [14,31,h+57,47,z],[112,28,h-13,26,z+4],[156,37,81,21,z+1])
    cast('armor',[-173,64,117,23,z+34],[-114,61,h+24,31,z+41],
      [-24,113,h+61,28,z+34],[39,h-33,h+43,21,z+24],[101,77,h-6,16,z+12])
    if(rack){
      cast('steel',[-186,51,121,22,z],[-141,31,176,58,z],
        [-87,87,242,49,z+15],[-28,172,241,39,z+14])
      cast('armor',[-184,89,154,16,z+25],[-134,79,166,32,z+53],
        [-74,131,214,31,z+54],[-34,145,197,11,z+43])
      if(!far){
        turn('steel',[-128,83,z+67],[-82,179,z+84],15,11)
        f.bolt(-113,146,z+84,8,true)
      }
    }
    turn('steel',[0,h,z-59],[0,h,z+65],48,62,22)
    turn('recess',[0,h,z+61],[0,h,z+77],52,49,21)
    turn('steel',[0,h,z+74],[0,h,z+89],33,31,17)
    if(!far){
      f.bolt(0,h,z+86,12,true)
      f.piston([113,54,z+37],[31,h-37,z+54],18)
      f.pipe(8,[-151,62,z+16],[-129,146,z+71],[-81,h+11,z+82],[-46,h+18,z+49])
    }
    group.add(f.finish())
  }
  return group
}

// Mount the cassette release rail on the pitching receiver. Two keepers
// lock the transport tray to the breech without crossing the cell faces.
export function trainLatch(gun:Group,far:boolean){
  for(const s of [-1,1]){
    const f=forge(far,s)
    f.panel('steel',247,28,[[81,-18],[184,-34],[549,-13],[632,37],[567,84],[207,72],[133,113],[71,61]])
    f.panel('recess',269,11,[[149,11],[529,19],[572,38],[519,61],[172,56]])
    f.turn('steel',[166,34,282],[425,39,282],16,18)
    f.turn('trim',[421,39,282],[539,42,282],12,12)
    f.cast('steel',[101,53,147,12,241],[155,37,164,28,259],
      [217,39,143,20,251],[279,97,127,13,243])
    if(!far){
      for(const x of [175,507]){
        f.turn('steel',[x,-11,278],[x,87,281],21,18)
        f.turn('steel',[x,45,277],[x,45,307],32,24)
        f.bolt(x,45,307,12,true)
      }
      f.pipe(9,[203,127,249],[292,97,264],[463,96,252],[549,111,256],[601,131,233])
    }
    gun.add(...f.finish().children)
  }
}
