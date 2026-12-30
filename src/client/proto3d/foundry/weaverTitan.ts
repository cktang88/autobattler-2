import { weaverApron, weaverBowl, weaverProw } from './weaverBowl.ts'
import { weaverGills, weaverDirector } from './siegeActuators.ts'
import { slide } from './actuator.ts'
import { forge } from './walkingPress.ts'

// The capital gun traverses in the arch below the four hips. Its
// independent air-defense saddle rides on top of the spine.
export const weaverPin={pivot:.069,race:-.149,throw:.009,height:-.206,arm:.337,rise:.166,span:.109}

type Bench=ReturnType<typeof forge>

function exchanger(f:Bench,far:boolean) {
  const {cast,turn,sheet,pipe}=f
  // A high-pressure return runs along the inside of each outrigger.
  // Between the two radiator banks the central spine is open to daylight.
  cast('steel',[-449,-54,-19,19,232],[-351,-58,41,49,223],
    [-194,-39,134,71,149],[-72,21,131,67,99])
  cast('recess',[-458,-58,-8,27,237],[-391,-51,66,51,237],
    [-284,-23,93,63,206],[-211,51,103,42,185])
  turn('steel',[-466,-42,216],[-239,32,128],18,27,18)
  turn('steel',[-445,-33,218],[-469,-57,227],29,24,16)
  turn('recess',[-457,-55,225],[-476,-60,229],22,18,16)
  sheet('steel',28,[-457,226,254,-23,-61],[-395,177,274,46,-36],
    [-321,141,288,97,-7],[-258,104,265,126,56],[-144,73,209,161,113])
  sheet('armor',23,[-470,241,259,-29,-61],[-418,198,278,29,-42],
    [-389,178,302,65,-18],[-354,165,261,72,4])
  sheet('armor',31,[-363,225,298,42,-7],[-286,197,287,87,21],
    [-208,179,251,113,87],[-115,134,182,169,148])
  sheet('armor',24,[-343,139,177,96,79],[-242,96,144,141,125],[-177,95,132,159,140])
  // Sloping lamellae and a sheltered copper header, following the slope
  // of the cutout rather than lying flat over the entire shoulder.
  turn('recess',[-369,55,219],[-230,112,164],41,48,16)
  if(!far){
    turn('brass',[-371,76,191],[-232,138,144],6,6,12)
    pipe(8,[-452,-39,249],[-383,-13,284],[-312,27,298],[-194,64,242])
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
  hub.turn('recess',[0,-3,0],[0,12,0],145,159,36)
  hub.turn('steel',[0,11,0],[0,27,0],157,142,36)
  hub.cast('steel',[-191,31,72,39],[-114,9,89,96],[-27,4,99,101],
    [104,19,66,73],[184,38,51,42])
  hub.cast('armor',[-186,49,74,39],[-108,54,117,66],[-6,78,118,52],[109,61,89,41])
  // Split raised cowl. Leave the cooling fins and the paired sight
  // barrels visible between both outer feed housings in plan view.
  hub.cast('recess',[-174,59,94,29],[-117,86,131,61],[-41,91,135,52],[37,97,117,34])
  hub.cast('steel',[-59,101,137,48],[27,74,156,57],[104,63,143,41],[154,56,97,23])
  hub.cast('armor',[-32,123,146,43],[7,136,166,55],[94,114,159,45],
    [161,72,139,36],[219,28,101,22])
  // Recess the paired range finders between the two loading trunks.
  // The barrel tails only travel aft to x=.25 on their deepest lay.
  hub.cast('recess',[81,94,143,57],[161,71,151,48],[214,58,116,39])
  hub.cast('armor',[68,129,158,38],[114,121,169,55],[175,98,153,47],[218,82,114,24])
  hub.vent(-97,134,0,75,94)
  hub.optic(225,87,16,19,'light')
  hub.optic(224,86,-19,17)
  hub.cast('steel',[149,34,66,65],[215,32,69,75],[237,54,67,43])
  if(!far){
    // Optical bus from the rotating periscope to the forward lenses.
    // Its runners flank a narrow replaceable cover on the sloped nose.
    hub.cast('recess',[92,155,164,23],[115,162,176,31],[164,147,166,28],[199,124,139,14])
    hub.cast('steel',[103,163,173,16],[118,169,182,19],[161,153,173,17],[189,134,146,10])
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
    // Deep split cheeks carry the firing loads straight into the race.
    // At x=.27 the receiver starts to swing through the open centre of
    // the fork. Keep a .075W pocket on either side of the gun there.
    const ear=span+95
    cast('steel',[-103,26,82,31,z*.63],[6,4,97,46,z*.8],
      [156,8,134,49,z+21],[212,14,155,46,z+37],
      [246,32,y+9,26,ear-17],[x-60,59,y+12,19,ear-1],
      [x-23,y-55,y+11,16,ear],[x+17,y-24,y+6,12,ear+4])
    cast('armor',[-119,47,79,39,z*.83],[-29,23,114,45,z+9],
      [48,36,124,34,z+35],[126,39,113,31,z+42],[213,51,97,24,z+41])
    sheet('armor',23,[-131,z*.61,z+33,98,74],[14,z*.53,z+61,123,93],
      [113,z*.65,z+61,152,119],[177,z*.49,z+64,166,139],[218,z*.53,z+59,142,108])
    sheet('team',9,[63,z*.60,z+61,150,117],[105,z*.65,z+61,163,130])
    // Shoulder cooling gills sit in a scalloped recess aft of the
    // band. The raised stay follows the angle of the trunnion cover.
    const h=z+6
    cast('recess',[-128,67,103,22,h-18],[-59,96,142,38,h],[18,92,129,34,h+9],[54,92,108,17,h+11])
    sheet('armor',19,[-163,h-51,h-6,83,67],[-83,h-39,h+3,152,139],
      [4,h-29,h-8,143,131],[42,h-23,h-1,111,105])
    sheet('armor',18,[-123,h+7,h+37,109,73],[-48,h+23,h+64,137,99],
      [19,h+31,h+64,126,91],[65,h+21,h+43,107,92])
    // Two sloping plates meet on the outboard seam. The lower one
    // sweeps back under the breech to shelter the return cylinder and
    // leaves a cutout behind the trunnion for the supply fittings.
    sheet('armor',21,[125,z+23,z+77,157,106],[178,z+31,z+83,175,128],
      [222,z+45,ear+11,y+18,138],[246,ear-28,ear+15,y+27,147],
      [x-51,ear-14,ear+16,y+31,y-5],[x-27,ear-15,ear+12,y+22,y+9])
    sheet('steel',26,[72,z+47,z+73,83,66],[145,z+40,z+87,97,61],
      [225,ear-54,ear+15,102,79],[268,ear-19,ear+22,132,91],
      [x-40,ear-16,ear+11,136,116])
    sheet('armor',17,[75,z+54,z+79,71,47],[121,z+54,z+94,95,48],
      [174,z+61,z+102,111,29],[222,ear-30,ear+27,123,46],
      [269,ear-14,ear+28,141,69],[x-37,ear-16,ear+19,148,104])
    sheet('armor',16,[x-30,ear-15,ear+14,y+29,y+16],
      [x-8,ear-17,ear+21,y+38,y+21],[x+15,ear-10,ear+19,y+29,y+13],
      [x+33,ear-5,ear+12,y+7,y-5])
    f.journal(x,y,ear-5,28,21)
    // A paired wrist toes outward by 32 degrees. End the pin at the
    // receiver wall so its inner face cannot clip an outboard barrel.
    turn('steel',[x,y,span?span+44:33],[x,y,ear-5],14,20,21)
    turn('steel',[174,34,z+25],[251,59,ear-8],21,17,14)
    f.piston([114,37,z+76],[x-14,y-27,ear+3],12)
    if(!far){
      pipe(5,[-119,107,h+39],[-38,116,h+69],[31,109,h+59],[82,94,h+42])
      pipe(6,[69,131,z+37],[142,153,z+53],[208,y+4,ear-26],
        [247,y+19,ear-12],[x-45,y+24,ear-4])
      turn('steel',[111,168,29],[173,153,27],6,6,11)
      turn('trim',[159,158,27],[175,153,27],5,5,13)
      f.bolt(118,166,42,4)
      f.bolt(170,149,37,4)
      // Feed runs in a guarded track. A drum takes cased rounds past
      // a sliding shutter. The arc projector uses ceramic insulators.
      if(span){
        cast('recess',[101,133,150,14,z-13],[139,142,162,22,z-14],
          [182,150,169,21,z-16],[211,134,154,13,z-12])
        if(load==='avenger'){
          sheet('steel',12,[128,z-27,z+1,163,157],[151,z-34,z+3,171,164],
            [178,z-36,z+3,174,168],[201,z-22,z-2,161,154])
          turn('steel',[144,168,z-36],[144,162,z+5],6,6,12)
        }else{
          turn('steel',[112,147,z-15],[199,166,z-15],8,8,12)
          for(let i=0;i<3;i++){
            const k=128+i*20
            turn('trim',[k,152+i*4,z-16],[k+8,154+i*4,z-16],12,12,14)
          }
        }
      }
      f.bolt(210,173,z+48)
      // The journal keeper and paired inspection covers sit flush
      // with the front armor. Fold the lip down over the supply line.
      f.panel('steel',ear+12,9,[[222,95],[242,86],[272,99],[296,127],[284,139],[243,119]])
      f.panel('armor',ear+18,6,[[235,99],[247,95],[271,106],[287,126],[277,127],[252,114]])
      f.panel('recess',ear+24,3,[[248,103],[252,102],[273,117],[271,120],[257,112]])
      f.bolt(239,99,ear+24,4,true)
      f.bolt(280,123,ear+24,4,true)
      f.bolt(246,y+19,ear-13)
      f.bolt(x+3,y+29,ear+3)
    }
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
      pipe(6,[42,72,z+52],[109,86,z+74],[168,77,z+89],[238,86,ear+18])
      f.bolt(x,y,ear+22,6,true)
      f.bolt(-57,68,z+60,8,true)
      turn('steel',[116,94,z+14],[197,119,z+34],9,9,13)
    }
    group.add(f.finish())
  }
  weaverApron(group,far,span)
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
  if(arms.length)group.add(weaverBowl(far))
  if(main||arms.length)weaverProw(group,far)
  for(const side of [-1,1]){
    const f=forge(far,side),{turn,cast,sheet,pipe}=f
    if(main||arms.length){
      // The hood turns down over the drive plate and projects beyond
      // the rangefinder, leaving space for a traversing ventral gun.
      cast('steel',[-121,87,164,61,124],[-12,45,204,64,167],
        [147,42,168,61,145],[292,44,124,36,136],[358,7,86,26,126])
      sheet('steel',38,[-119,62,227,233,139],[29,102,251,229,136],
        [124,74,221,225,129],[249,66,199,158,91],[389,49,153,64,29])
      if(!arms.length)sheet('armor',34,[-99,81,228,247,156],[-21,71,243,262,185],
        [92,72,252,256,148],[168,72,219,213,144])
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
    cast('steel',[-349,71,135,27,177],[-265,73,175,45,169],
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
      // Spare canisters run downhill into the magazine, keeping the
      // latch and the access cowling below a depressed rotary barrel.
      turn('steel',[-356,86,134],[-82,187,119],54,55,24)
      turn('recess',[-369,82,136],[-343,91,134],54,56,23)
      turn('steel',[-372,79,135],[-362,84,134],42,43,22)
      turn('recess',[-373,80,137],[-366,83,136],28,29,21)
      hood.sheet('armor',31,[-356,89,151,159,119],[-288,68,194,209,149],
        [-181,84,183,249,192],[-94,83,148,234,210])
      turn('steel',[-305,101,128],[-289,108,128],62,62,23)
      hood.vent(-226,228,135,76,43)
      pipe(9,[-307,107,187],[-226,139,226],[-86,161,193],[22,151,133])
    }else if(coil){
      // The cover runs inboard as it opens. The outside of each
      // condenser sits below the camera and rotary gun's rear arc.
      turn('steel',[-341,84,143],[-95,183,109],50,62,24)
      const count=far?4:10
      for(let i=1;i<count;i++){
        const u=i/count
        turn('brass',[-328+227*u,89+92*u,143-33*u],
          [-322+227*u,92+92*u,142-33*u],53+u*10,54+u*10,16)
      }
      turn('steel',[-352,79,146],[-322,91,142],55,57,22)
      turn('recess',[-367,73,149],[-349,79,146],44,51,21)
      hood.sheet('armor',24,[-357,99,152,154,133],[-294,78,172,191,167],
        [-239,66,186,218,199],[-145,59,155,246,211])
      pipe(11,[-349,116,145],[-315,157,153],[-213,209,83],[-121,243,54],[-65,203,58])
      pipe(8,[-337,85,197],[-257,153,207],[-182,212,196],[-105,198,173])
    }else{
      // Annihilator has a deep return tank and a diagonal plate heat
      // exchanger on each side of the trunk. Route both under the
      // breech envelope. A deployed cover still clears the rear ray.
      cast('steel',[-397,33,92,18,155],[-337,59,132,43,149],
        [-229,88,204,54,134],[-111,133,207,39,127])
      cast('armor',[-394,48,83,16,183],[-321,79,152,29,169],
        [-249,90,186,37,173],[-188,106,169,31,170])
      hood.sheet('armor',19,[-391,132,182,104,73],[-339,92,197,157,114],
        [-297,75,181,194,147],[-269,76,145,205,174])
      hood.sheet('armor',21,[-263,75,173,213,174],[-190,66,185,238,199],
        [-121,61,166,205,181])
      turn('recess',[-387,76,117],[-161,165,97],35,43,22)
      turn('steel',[-396,61,112],[-179,132,64],18,22,20)
      if(!far){
        for(let j=0;j<8;j++){
          const a=-361+24*j,b=108+12*j,c=94-6*j
          turn('steel',[a,b,c],[a+9,b+35,c+52],6,7,10)
        }
        pipe(9,[-391,94,115],[-336,118,78],[-246,152,59],[-118,192,65],[6,161,54])
        pipe(7,[-381,87,191],[-328,137,199],[-251,159,219],[-177,144,209])
      }
    }
    if(!far){
      for(const r of [0,1]){
        const x=r?-203:-311,y=r?181:119,z=r?114:119
        turn('steel',[x,y,z-28],[x,y,z+71],10,11,11)
        hood.turn('trim',[x,y,z+4],[x,y,z+48],7,7,11)
        hood.turn('steel',[x,y,z+25],[x,y+33,z+31],11,10,12)
      }
      group.add(slide(hood.finish(),'vent',0,0,-side*.042))
    }
    group.add(q.finish())
  }
  group.position.set(.004,-.064,0)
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
