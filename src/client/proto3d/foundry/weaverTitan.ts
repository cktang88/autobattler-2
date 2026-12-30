import { weaverGills, weaverDirector } from './siegeActuators.ts'
import { slide } from './actuator.ts'
import { forge } from './walkingPress.ts'

// The capital gun traverses in the arch below the four hips. Its
// independent air-defense saddle rides on top of the spine.
export const weaverPin={pivot:.069,race:-.149,throw:.009,height:-.206,arm:.318,rise:.144,span:.109}

type Bench=ReturnType<typeof forge>

function exchanger(f:Bench,far:boolean) {
  const {cast,turn,sheet,pipe}=f
  // A high-pressure return runs along the inside of each outrigger.
  // Between the two radiator banks the central spine is open to daylight.
  cast('steel',[-473,-52,-16,19,248],[-351,-58,41,49,223],
    [-194,-39,134,71,149],[-72,21,131,67,99])
  cast('recess',[-483,-58,-8,27,242],[-391,-51,66,51,237],
    [-284,-23,93,63,206],[-211,51,103,42,185])
  turn('steel',[-466,-42,216],[-239,32,128],18,27,18)
  turn('steel',[-445,-33,218],[-502,-58,238],29,24,16)
  turn('recess',[-490,-53,234],[-507,-60,240],22,18,16)
  sheet('steel',28,[-502,233,273,-15,-61],[-409,177,286,53,-33],
    [-321,141,288,97,-7],[-258,104,265,126,56],[-144,73,209,161,113])
  sheet('armor',23,[-521,248,277,-18,-61],[-443,199,293,41,-38],
    [-389,178,302,65,-18],[-354,165,261,72,4])
  sheet('armor',31,[-363,225,298,42,-7],[-286,197,287,87,21],
    [-208,179,251,113,87],[-115,134,182,169,148])
  sheet('armor',24,[-343,139,177,96,79],[-242,96,144,141,125],[-177,95,132,159,140])
  // Sloping lamellae and a sheltered copper header, following the slope
  // of the cutout rather than lying flat over the entire shoulder.
  turn('recess',[-369,55,219],[-230,112,164],41,48,16)
  if(!far){
    turn('brass',[-371,76,191],[-232,138,144],6,6,12)
    pipe(8,[-484,-30,278],[-401,-4,295],[-312,27,298],[-194,64,242])
    pipe(7,[-423,-45,185],[-343,9,155],[-254,47,97],[-201,62,77])
    f.piston([-413,-38,202],[-228,-28,125],13)
    f.bolt(-415,35,226)
    f.bolt(-306,67,229)
    f.bolt(-267,77,221)
  }
}

// The upper gearbox crosses the hip. A canted plate catches the
// load under each shoulder race, clear of the moving knee below it.
function brow(f:Bench,far:boolean,weapon:string|undefined){
  const {turn,cast,sheet,pipe,optic}=f
  cast('steel',[99,-41,76,47,124],[197,-56,88,57,135],
    [275,-38,51,48,122],[332,-24,11,22,108])
  cast('recess',[196,-41,84,49,126],[261,-76,58,57,113],[329,-67,25,36,93])
  sheet('armor',31,[133,94,228,123,64],[197,84,208,116,54],
    [266,79,173,67,17],[355,72,147,35,-1],[379,72,114,9,-18])
  turn('steel',[182,12,178],[269,-28,162],21,17,15)
  optic(338,-33,104,19,'light')
  pipe(7,[167,-31,173],[214,-59,177],[269,-71,143],[304,-42,137])
  if(!far){
    turn('steel',[222,-24,132],[222,-24,184],28,26,21)
    f.bolt(222,-24,185,11,true)
    for(let j=0;j<5;j++){
      const a=265+j*11
      turn('steel',[a,-44,144],[a+7,8,175-5*j],5,5,8)
    }
  }
  // Keep the cheek below the traversing dorsal bearing. No diagonal
  // feed line is exposed to the rotating breech overhead.
  if(weapon){
    f.piston([111,38,241],[227,43,179],18)
    pipe(7,[103,97,211],[139,79,241],[211,47,202],[264,19,166])
  }
}

// The anti-air pair rides one low saddle. Rotation lives on the large
// ring and each tube toes in at its own trunnion. A single weapon gets a
// single fork on the centreline, never an empty outrigger on one side.
export function weaverShoulder(far:boolean,id:string,other?:string){
  const x=weaverPin.arm*1000,y=weaverPin.rise*1000
  const span=other?weaverPin.span*1000:0
  const hub=forge(far,1)
  hub.turn('recess',[0,-7,0],[0,14,0],161,168,34)
  hub.turn('steel',[0,11,0],[0,39,0],173,157,32)
  hub.cast('steel',[-191,31,72,39],[-114,9,89,96],[-27,4,99,101],
    [104,19,66,73],[184,38,51,42])
  hub.cast('armor',[-186,49,74,39],[-108,54,117,66],[-6,78,118,52],[109,61,89,41])
  // Split raised cowl. Leave the cooling fins and the paired sight
  // barrels visible between both outer feed housings in plan view.
  hub.cast('recess',[-174,59,94,29],[-117,86,131,61],[-41,91,135,52],[37,97,117,34])
  hub.cast('steel',[-59,101,137,48],[27,74,156,57],[104,63,143,41],[154,56,97,23])
  hub.cast('armor',[-32,123,146,43],[7,136,166,55],[94,114,159,45],[138,95,129,28])
  hub.vent(-97,134,0,75,94)
  hub.optic(139,106,16,19,'light')
  hub.optic(146,105,-19,17)
  if(!far){
    hub.turn('steel',[41,147,0],[41,173,0],35,32,19)
    hub.turn('recess',[41,171,0],[41,181,0],27,24,18)
    hub.turn('steel',[41,178,0],[41,185,0],17,15,17)
    hub.bolt(-19,154,26,6)
    hub.bolt(-19,154,-26,6)
  }
  const group=hub.finish()
  for(const side of [-1,1]){
    const f=forge(far,side)
    const {cast,sheet,turn,pipe}=f
    const z=span||26
    const load=side<0&&other?other:id
    // Wrap round the outer journal before reaching the breech. The
    // clustered rotary tubes need .025 of a hull width even at the
    // trunnion, increasing toward the guard as the paired guns toe in.
    cast('steel',[-103,26,82,31,z*.63],[6,4,97,46,z*.8],
      [174,32,103,43,z+9],[x-68,y-46,y+9,31,z+43],
      [x-24,y-36,y+9,21,z+58],[x+17,y-24,y+6,19,z+61])
    cast('armor',[-119,47,79,39,z*.83],[-29,23,114,45,z+9],
      [48,46,104,24,z+35],[126,59,78,16,z+42])
    sheet('armor',26,[-131,z*.61,z+33,98,74],[14,z*.53,z+61,123,93],
      [113,z*.65,z+52,112,88],[182,z*.74,z+68,129,84])
    sheet('armor',19,[189,z+9,z+61,133,99],[244,z+21,z+67,y+36,y+9],
      [x,z+41,z+81,y+38,y+22],[x+33,z+54,z+76,y+13,y-4])
    sheet('team',12,[69,z*.67,z+52,124,98],[114,z*.74,z+51,116,92])
    // Shoulder cooling gills sit in a scalloped recess aft of the
    // band. The raised stay follows the angle of the trunnion cover.
    const h=z+6
    cast('recess',[-128,67,103,22,h-18],[-59,96,142,38,h],[18,92,129,34,h+9],[54,92,108,17,h+11])
    sheet('armor',19,[-163,h-51,h-6,83,67],[-83,h-39,h+3,152,139],
      [4,h-29,h-8,143,131],[42,h-23,h-1,111,105])
    sheet('armor',18,[-123,h+7,h+37,109,73],[-48,h+23,h+64,137,99],
      [19,h+31,h+64,126,91],[65,h+21,h+43,107,92])
    turn('steel',[138,118,z+39],[238,y+34,z+47],11,13,13)
    turn('steel',[246,y+21,z+43],[x,y+28,z+55],9,10,12)
    if(!far){
      pipe(5,[-119,107,h+39],[-38,116,h+69],[31,109,h+59],[82,94,h+42])
      pipe(6,[118,117,z+48],[156,139,z+63],[224,y+36,z+65],[282,y+29,z+76])
      f.bolt(206,y-19,z+38)
      f.bolt(249,y+35,z+32)
      f.bolt(x+3,y+29,z+52)
    }
    f.journal(x,y,span+61,29,25)
    turn('steel',[x,y,span+30],[x,y,span+66],21,21,21)
    f.piston([57,38,z+41],[x-4,y-19,z+65],13)
    if(load==='avenger'){
      turn('steel',[-57,68,z*.56],[-57,68,z+47],51,48,24)
      turn('recess',[-57,68,z+41],[-57,68,z+58],39,38,24)
      turn('armor',[-57,68,z+52],[-57,68,z+62],33,29,21)
      if(!far)for(let j=0;j<8;j++){
        const k=-21+j*14
        turn('steel',[k,78,z+44],[k+4,61,z+57],7,7,9)
      }
    }else{
      turn('steel',[-114,79,z],[16,79,z+21],36,36,17)
      turn('brass',[-109,79,z+1],[-101,79,z+5],37,36,19)
      pipe(9,[-109,77,z+27],[-67,84,z+57],[7,89,z+59],[106,59,z+48])
    }
    if(!far){
      pipe(6,[42,72,z+52],[109,85,z+63],[168,78,z+74],[238,89,z+62])
      f.bolt(x,y,span+92,6,true)
      f.bolt(-57,68,z+60,8,true)
      turn('steel',[116,94,z+14],[197,119,z+34],9,9,13)
    }
    group.add(f.finish())
  }
  if(!far)weaverDirector(group,span)
  return group
}

export function weaverBody(far:boolean,main:string|undefined,arms:readonly string[]) {
  const core=forge(far,1)
  const {cast,turn}=core
  // A continuous deep keel transfers the carriage moment into two
  // crossheads. Keep its section narrow enough to see through the hips.
  cast('steel',[-321,4,67,34],[-214,-51,116,78],[-162,-64,136,114],
    [-69,-92,137,101],[95,-69,129,116],[187,-39,114,82],
    [294,-39,88,49],[367,-18,36,23])
  cast('recess',[-238,-54,14,47],[-164,-117,8,95],
    [-51,-109,-16,102],[118,-99,-22,91],[239,-55,-2,33])
  cast('armor',[-192,-92,-21,71],[-138,-129,-59,85],[-51,-128,-78,77],
    [51,-107,-67,86],[115,-86,-31,51])
  if(arms.length){
    turn('steel',[26,143,0],[26,233,0],172,182,36)
    turn('recess',[26,224,0],[26,253,0],183,176,37)
    turn('steel',[26,241,0],[26,264,0],189,173,37)
  }
  if(main&&!arms.length){
    // Without an AA saddle the power pack opens straight to the
    // roof. Two laterally offset fan towers carry the aft venturi.
    cast('recess',[-105,144,206,39],[-38,153,263,101],
      [63,146,288,93],[133,178,253,82],[218,142,199,47])
    cast('armor',[-89,202,227,21],[4,231,294,49],
      [108,244,287,42],[187,181,219,27])
    core.vent(42,294,0,87,63)
    turn('steel',[149,207,0],[152,259,0],31,26,17)
    core.optic(183,235,0,21,'light')
  }
  if(main){
    // A load ring under the keel, armored at the forward quadrant.
    turn('steel',[69,-51,0],[69,-119,0],186,153,38)
    turn('recess',[69,-108,0],[69,-143,0],171,166,42)
    turn('steel',[69,-134,0],[69,-154,0],176,163,42)
  }
  cast('steel',[-174,82,176,123],[-55,84,234,148],[69,93,225,157],
    [213,46,191,121],[307,35,129,96],[383,-14,45,68])
  cast('armor',[-33,162,219,86],[61,184,271,104],[121,159,251,84],
    [251,118,175,66],[369,22,84,43],[412,-7,21,24])
  cast('recess',[288,-34,62,67],[365,-56,38,73],[402,-42,8,43])
  core.optic(415,-18,18,23)
  core.optic(412,-18,-29,14,'light')
  if(!main&&!arms.length){
    // The unarmed race carries a command cupola. Its steep brow
    // affords the acquisition optics a clear view over both booms.
    turn('steel',[0,212,0],[0,251,0],197,172,36)
    cast('steel',[-247,152,223,47],[-156,162,259,119],[-54,163,307,147],
      [92,209,294,113],[164,221,242,47])
    cast('armor',[-269,186,216,34],[-157,213,289,83],[-73,259,331,93],
      [83,288,332,72],[195,254,276,47])
    cast('recess',[47,224,311,89],[137,222,287,96],[182,228,264,53])
    core.vent(-98,321,0,91,74)
    core.optic(175,245,17,23)
    core.optic(177,242,-24,15,'light')
  }
  const group=core.finish()
  for(const side of [-1,1]){
    const f=forge(far,side),{turn,cast,sheet,pipe}=f
    if(main||arms.length){
      // The hood turns down over the drive plate and projects beyond
      // the rangefinder, leaving space for a traversing ventral gun.
      cast('steel',[-121,87,164,61,124],[-12,45,204,64,167],
        [147,42,168,61,145],[292,44,124,36,136],[358,7,86,26,126])
      sheet('steel',38,[-119,62,227,233,139],[29,102,251,229,136],
        [124,74,221,225,129],[249,66,199,158,91],[389,49,153,64,29])
      sheet('armor',34,[-99,81,228,247,156],[-21,71,243,262,185],
        [92,72,252,256,148],[168,72,219,213,144])
      sheet('armor',27,[173,61,216,211,149],[252,49,222,177,99],
        [355,39,168,103,55],[423,21,106,48,19],[439,28,91,16,9])
      sheet('team',12,[243,71,209,169,106],[291,61,186,135,83])
      if(!far){
        f.vent(26,219,135,104,59)
        f.bolt(315,119,89)
        pipe(7,[47,124,245],[115,119,245],[211,116,215],[288,60,199])
        pipe(6,[218,154,174],[281,109,193],[355,54,159],[402,24,126])
        for(let j=0;j<6;j++){
          const x=-81+22*j
          turn('steel',[x,84,202],[x+15,149,223],7,8,11)
        }
      }
      if(!arms.length){
        cast('steel',[-75,172,221,36,134],[-17,169,267,76,121],
          [81,192,254,61,124],[144,174,212,36,128])
        turn('steel',[9,211,133],[9,269,133],68,64,29)
        turn('recess',[9,261,133],[9,277,133],57,54,31)
        turn('steel',[9,275,133],[9,292,133],19,16,21)
        if(!far){
          for(let j=0;j<11;j++){
            const a=j*Math.PI*2/11
            turn('steel',[9+14*Math.cos(a),282,133+14*Math.sin(a)],
              [9+49*Math.cos(a+.39),281,133+49*Math.sin(a+.39)],6,9,7)
          }
          pipe(7,[-79,220,127],[-53,252,184],[11,251,215],[104,229,172],[177,179,145])
        }
        sheet('armor',18,[75,85,187,276,231],[166,61,196,243,185],
          [226,61,181,184,137],[327,51,113,119,76])
        sheet('steel',17,[108,87,151,266,227],[166,79,148,245,198],
          [211,73,138,205,166])
      }
    }
    if(!main&&!arms.length){
      cast('steel',[-185,128,217,44,98],[-51,125,273,65,137],
        [91,122,267,61,137],[206,138,198,33,128])
      sheet('armor',35,[-194,77,131,253,198],[-126,93,187,301,217],
        [-36,85,205,312,191],[48,105,189,294,203])
      sheet('armor',31,[53,93,201,308,211],[108,86,204,291,209],
        [168,67,185,252,182],[262,74,147,156,128])
      sheet('team',16,[65,100,193,305,228],[99,94,191,294,219])
      pipe(7,[-136,183,174],[-51,219,211],[101,201,218],[192,165,157])
      if(side<0){
        turn('steel',[-136,189,135],[-157,309,146],21,16,18)
        turn('steel',[-157,298,146],[-201,454,146],8,4,11)
      }
    }
    // One compact bearing block on each side, with a dark gap
    // between the scissor braces and the teeth of the upper race.
    cast('steel',[-203,-16,84,49,111],[-155,-54,127,69,136],
      [-74,14,114,45,154],[46,-1,115,41,153],[137,-28,82,44,136])
    cast('armor',[-219,19,103,37,141],[-139,54,143,54,169],
      [-66,61,117,32,176],[3,54,91,27,151])
    turn('steel',[17,127,154],[17,127,222],35,37,22)
    turn('recess',[17,127,212],[17,127,236],29,26,24)
    turn('steel',[17,127,231],[17,127,244],22,16,20)
    if(!far){
      for(let i=-4;i<=4;i++){
        const u=.211*i
        const x=Math.sin(u)*188,z=Math.cos(u)*188
        turn('steel',[x,147,z],[x+10,173,z],7,7,8)
      }
      f.piston([-185,-21,156],[21,64,161],18)
      f.piston([-121,-84,86],[163,-42,104],16)
      f.bolt(17,127,243,7,true)
      pipe(8,[-178,-34,172],[-111,-61,144],[19,-43,117],[127,-53,127])
      pipe(6,[-184,-72,72],[-79,-113,99],[29,-105,94],[105,-68,98])
    }
    exchanger(f,far)
    brow(f,far,arms[side>0?0:1])
    group.add(f.finish())
  }
  if(main||arms.length)group.add(weaverEngine(far,main||arms[0]))
  if(!far)weaverGills(group)
  group.scale.y=1/.9
  return group
}

// The reactors, magazine and power banks feed through a protected
// central shaft and leave the lower cradle clear to turn.
function weaverEngine(far:boolean,id:string){
  const rocket=id==='tactnuke',coil=id==='stormcore'
  const f=forge(far,1)
  f.cast('steel',[-294,81,141,39],[-142,21,176,111],[-33,34,181,127],
    [94,36,124,131],[172,46,119,96],[219,77,85,48])
  f.cast('recess',[-237,137,173,66],[-102,147,188,98],[54,124,164,81],[132,98,141,52])
  f.cast('armor',[-229,128,184,34],[-148,142,217,78],[-54,136,197,56],[63,119,161,46])
  f.vent(-87,209,0,96,82)
  if(rocket) {
    // The rack indexes a new canister along the central guide.
    f.turn('steel',[-359,164,0],[-147,209,0],46,61,24)
    f.turn('armor',[-308,178,0],[-182,209,0],48,68,23)
    f.turn('recess',[-366,162,0],[-347,169,0],37,37,21)
    f.turn('steel',[-109,214,0],[138,155,0],26,19,17)
  }else if(coil) {
    f.turn('steel',[-139,176,0],[-139,231,0],89,82,28)
    f.turn('brass',[-139,225,0],[-139,244,0],81,73,27)
    f.turn('recess',[-139,243,0],[-139,269,0],76,61,26)
    f.turn('armor',[-139,257,0],[-139,284,0],53,45,27)
  }else{
    f.cast('armor',[-254,114,169,23],[-174,133,216,66],[-121,135,181,41])
    f.vent(51,165,0,99,74)
  }
  const group=f.finish()
  for(const side of [-1,1]){
    const q=forge(far,side)
    const {cast,turn,pipe}=q
    cast('steel',[-361,101,157,25,208],[-265,73,175,45,169],
      [-119,33,189,57,136],[-17,17,153,58,136],[82,24,101,43,128])
    cast('armor',[-263,89,178,32,185],[-186,61,211,48,161],
      [-124,65,197,46,168],[-44,47,149,27,159])
    cast('steel',[-154,21,88,44,111],[-74,4,115,53,162],[44,19,87,46,161],[125,26,68,23,129])
    q.panel('recess',198,11,[[-128,72],[-88,37],[27,59],[57,84],[26,124],[-108,149]])
    turn('steel',[-43,54,165],[-43,170,171],38,42,20)
    if(!far){
      for(let j=0;j<7;j++){
        const u=-105+j*18
        turn('steel',[u,59,211],[u+15,127-j*4,213],5,6,8)
      }
      pipe(7,[-244,91,199],[-142,49,218],[-61,18,216],[67,31,193],[124,66,176])
      pipe(8,[-248,117,139],[-201,164,77],[-105,182,54],[13,169,41],[136,132,39])
    }
    // Each exchanger has a retractable fairing. It runs sideways along
    // the outer rail, below the AA saddle's rear depression envelope.
    const hood=far?q:forge(false,side)
    if(rocket){
      // Exposed end caps identify the two reserve tubes in plan view.
      turn('steel',[-395,135,194],[-82,187,119],59,55,24)
      turn('recess',[-406,132,198],[-369,139,190],54,56,23)
      turn('steel',[-408,132,198],[-397,134,195],42,43,22)
      turn('recess',[-409,132,198],[-405,132,196],27,29,21)
      hood.sheet('armor',38,[-366,161,233,198,158],[-261,98,215,231,169],
        [-181,84,183,249,192],[-94,83,148,234,210])
      turn('steel',[-328,148,175],[-314,150,173],67,66,24)
      hood.vent(-226,228,135,76,43)
      pipe(9,[-324,156,238],[-226,139,226],[-86,161,193],[22,151,133])
    }else if(coil){
      // Paired inclined condensers with split heat bridges.
      turn('steel',[-373,195,227],[-95,183,109],57,62,24)
      const count=far?5:10
      for(let i=1;i<count;i++){
        const u=i/count
        turn('brass',[-342+216*u,191-11*u,212-93*u],
          [-334+216*u,190-11*u,208-93*u],59,62,15)
      }
      turn('steel',[-381,196,227],[-329,194,206],67,68,22)
      turn('recess',[-394,195,235],[-372,196,224],41,54,21)
      // The rear-facing rotary can depress over this sloping fairing.
      // Route the return pipe below the stop's swept circle too.
      hood.sheet('armor',24,[-395,182,277,239,214],[-326,131,241,247,229],
        [-257,107,196,237,246],[-145,59,155,246,211])
      pipe(12,[-349,216,186],[-315,237,148],[-213,234,83],[-121,256,54],[19,212,81])
      pipe(8,[-337,185,265],[-257,204,243],[-182,242,203],[-105,198,173])
    }else{
      // Deep narrow exchanger cassettes sweep back around the
      // projector power trunk, exposing the inner coolant galleries.
      cast('steel',[-474,147,194,21,260],[-362,105,241,57,214],
        [-236,92,225,69,172],[-111,133,208,39,127])
      cast('armor',[-492,158,188,17,272],[-397,122,248,37,256],
        [-296,101,229,41,224],[-204,107,167,29,191])
      hood.sheet('armor',26,[-508,237,287,204,174],[-421,182,291,256,207],
        [-355,156,263,272,223],[-322,138,239,234,195])
      hood.sheet('armor',24,[-313,128,234,251,216],[-189,73,215,238,204],
        [-120,66,173,196,171])
      turn('recess',[-427,195,179],[-173,162,83],45,48,22)
      turn('steel',[-436,165,170],[-179,137,63],19,21,20)
      if(!far){
        for(let j=0;j<9;j++){
          const a=-411+24*j,b=208-3*j,c=138-9*j
          turn('steel',[a,b,c],[a+9,b+34,c+50],6,7,10)
        }
        pipe(10,[-421,196,138],[-347,169,99],[-246,167,59],[-118,198,64],[18,161,57])
        pipe(7,[-465,188,283],[-351,216,297],[-273,173,266],[-177,144,209])
      }
    }
    if(!far){
      for(const r of [0,1]){
        const x=r?-203:-324,y=rocket?168:coil?200:190,z=r?121:192
        turn('steel',[x,y,z-28],[x,y,z+71],10,11,11)
        hood.turn('trim',[x,y,z+4],[x,y,z+48],7,7,11)
        hood.turn('steel',[x,y,z+25],[x,y+33,z+31],11,10,12)
      }
      group.add(slide(hood.finish(),'vent',0,0,side*.051))
    }
    group.add(q.finish())
  }
  group.position.set(-.039,-.064,0)
  return group
}

// Independent ventral slew race. The fork carries the breech on its
// outer journals. The receiver tips freely inside the two bow cheeks.
export function weaverYoke(far:boolean,id:string){
  const x=weaverPin.throw*1000,y=weaverPin.height*1000
  const f=forge(far,1)
  f.turn('recess',[0,6,0],[0,-29,0],157,164,38)
  f.turn('steel',[0,-23,0],[0,-58,0],173,162,40)
  f.cast('steel',[73,-83,-14,126],[164,-94,-21,64],[218,-65,-41,21])
  f.cast('armor',[62,-34,8,103],[144,-71,-5,91],[209,-84,-26,58],[243,-69,-54,38])
  f.optic(223,-59,0,17)
  f.cast('steel',[-237,-135,-89,43],[-197,-121,-64,83],[-91,-128,-24,107],
    [14,-83,-21,143],[98,-81,-44,121],[179,-96,-73,42])
  const group=f.finish()
  for(const s of [-1,1]){
    const q=forge(far,s)
    const {turn,cast,sheet,pipe}=q
    const l=117
    cast('armor',[-128,-66,-26,36,101],[-17,-85,-19,44,153],
      [87,-92,-27,52,134],[164,-101,-39,32,104])
    if(!far){
      pipe(7,[-117,-37,135],[-52,-53,184],[49,-64,193],[129,-77,163])
      for(let j=0;j<6;j++){
        const a=-79+24*j
        turn('steel',[a,-38,188],[a+12,-78,197],7,6,8)
      }
    }
    cast('steel',[-226,-177,-114,19,93],[-127,-193,-49,51,118],[-32,y-28,-51,43,137],
      [x+21,y-44,-95,39,137],[x+109,y-8,-107,32,121],[x+177,-157,-115,26,111])
    cast('armor',[-233,-169,-138,21,104],[-173,-183,-92,42,144],[-128,-207,-103,30,171],[-68,-176,-141,19,166])
    sheet('armor',25,[-179,71,169,-76,-118],[-91,76,193,-37,-85],
      [-27,114,192,-42,-117],[48,109,189,-72,-154])
    sheet('armor',29,[53,104,184,-74,-147],[127,101,187,-79,-154],
      [207,84,136,-121,-177],[231,89,112,-159,-176])
    q.journal(x,y,l+8,51,53)
    turn('steel',[x,y,51],[x,y,l],37,42,21)
    q.piston([-101,-83,169],[x-4,y+32,173],16)
    if(!far){
      q.bolt(99,-104,131,7)
      pipe(6,[-156,-82,158],[-47,-61,194],[34,-117,202],[112,-145,191],[174,-169,152])
      pipe(8,[-202,-145,123],[-135,-152,175],[-59,-203,189],[24,y-33,161])
      for(let i=0;i<6;i++){
        const a=-166+i*14
        turn('steel',[a,-151,179],[a+16,-106,176],6,6,8)
      }
    }
    if(id==='tactnuke')turn('steel',[-223,-165,81],[-141,-86,102],31,37,17)
    else if(id==='stormcore')turn('brass',[-126,-172,117],[-63,-185,123],21,23,18)
    else q.piston([-191,-158,137],[-83,-133,164],15)
    group.add(q.finish())
  }
  return group
}
