import { millShell } from './bipedShell.ts'
import { lanceBed } from '../../../shared/mountgeo.ts'
import { forge } from './walkingPress.ts'
import { mantleForge } from './mantleForge.ts'
import type { Tooling } from './platforms.ts'

export { lanceBed }
type Mill=ReturnType<typeof mantleForge>

// A torsion cage rather than a turret deck. Two oblique servos and a
// short hydrostatic main bearing take the offset impulse into the hips.
export function lanceTub(h:Tooling,far:boolean){
  const {sides}=millShell(h,far,10/6,.76)
  const {rod,stock}=sides()
  const n=far?10:26
  rod('steel',[0,-33,0],[0,103,0],81,76,n)
  rod('recess',[0,18,0],[0,131,0],84,89,n)
  rod('steel',[0,84,0],[0,112,0],97,103,n)
  rod('recess',[0,109,0],[0,124,0],99,99,n)
  stock('armor',[[-103,61,98,61],[-68,49,112,93],[-33,76,96,79]])
  stock('steel',[[56,-82,26,62],[106,-51,49,48],[143,-31,16,27]])
  stock('armor',[[71,-54,-11,83],[117,-66,42,68],[154,-43,21,23]])
  for(const s of [-1,1]){
    const f=sides(s)
    f.rod('steel',[-124,-46,82],[-91,48,63],25,23,14)
    f.rod('trim',[-94,42,64],[-72,102,55],13,12)
    f.rod('steel',[14,-16,116],[82,79,63],14,12)
    f.stock('steel',[[-88,-51,1,23,87],[-43,-32,69,27,91],[41,-41,24,31,109]])
    f.stock('armor',[[-96,-38,-7,14,114],[-61,-34,42,22,114],[28,-53,16,31,123],[76,-47,-11,16,113]])
    f.stock('steel',[[-68,-22,34,12,119],[-34,-19,79,17,122],[33,31,91,20,103],[61,52,76,14,77]])
    f.stock('armor',[[-58,7,32,11,125],[-27,6,69,18,133],[19,39,78,17,115]])
    f.rod('steel',[-39,32,129],[-39,32,151],12,11)
    if(!far){
      f.rod('brass',[-102,29,67],[-98,42,65],25,24,14)
      f.rod('steel',[68,55,74],[89,93,52],18,17,14)
      f.rod('steel',[-47,24,115],[-47,24,147],17,15,13)
    }
  }
}

// The spotter sits forward of the spinal battery. A long crown shelters a
// narrow dark visor above the large offset periscope. Two independent
// range baselines are visible to the operator even with the rifle raised.
function observer(f:Mill,far:boolean){
  const {cast,press,turn}=f
  turn('recess',[26,336,44],[91,481,37],68,65,24)
  turn('steel',[34,387,44],[71,447,41],87,73,24)
  turn('trim',[82,457,38],[86,468,38],71,71,24)
  press('steel',[441,58,151,47,39],[476,-2,206,87,39,13],[522,-39,223,87,41],[576,-28,183,71,41])
  cast('steel',[115,428,488,48,39],[197,431,519,71,40],[231,467,521,63,40])
  cast('armor',[162,436,461,62,36],[203,461,491,73,42],[241,481,509,48,44],[253,492,506,31,46])
  cast('recess',[161,497,559,87,39],[226,493,557,83,40],[249,504,535,66,41])
  cast('glass',[214,502,549,86,39],[246,504,543,75,40],[257,516,537,53,41])
  cast('light',[237,522,529,63,39],[257,523,529,51,40],[259,524,529,46,41])
  press('armor',[538,-19,259,84,42,17],[563,-59,241,96,41,14],[593,-67,154,84,38],[612,-49,113,54,36],[618,3,72,32,33])
  f.cast('steel',[-119,526,556,59,43],[-45,451,574,91,46],[31,478,542,74,39])
  f.sheet('steel',27,[-84,41,137,594,577],[7,36,135,624,598],[104,38,132,615,585],[206,38,109,582,567])
  f.sheet('armor',18,[-112,46,93,599,591],[-12,34,111,634,615],[96,36,97,624,607],[174,39,91,600,586])
  f.turn('steel',[64,521,-48],[64,521,142],56,55,22)
  f.turn('recess',[64,521,131],[64,521,152],47,45,22)
  f.turn('armor',[64,521,143],[64,521,163],36,33,22)
  f.lathe('steel',491,118,[[79,21],[103,29],[184,28],[202,23]],far?8:19)
  f.optic(204,491,118,19,'heat')
  cast('steel',[-114,566,591,14,108],[-42,537,594,24,125],[17,522,579,19,127])
  turn('steel',[-27,571,116],[-98,693,127],7,5,9)
  turn('steel',[-63,633,121],[-76,655,122],10,9,9)
  turn('steel',[-26,561,-37],[-96,675,-63],6,4,9)
  if(!far){
    f.pipe(8,[81,460,99],[52,439,129],[11,453,132],[-21,516,102])
    f.pipe(7,[23,521,126],[18,503,141],[56,493,152])
    f.vent(23,634,63,76,39)
    f.bolt(64,521,164,8,true)
    for(const a of [-1,1])f.turn('steel',[191,468,44+a*44],[229,488,44+a*39],7,6)
    for(let j=0;j<4;j++)f.turn('steel',[68+18*j,560,128],[83+18*j,583,133],4,4,7)
  }
}

function core(f:Mill,far:boolean){
  const {cast,press,turn}=f
  turn('steel',[0,-8,0],[0,36,0],101,108,23)
  turn('recess',[0,31,0],[0,76,0],95,88,22)
  press('steel',[48,-61,42,61],[122,-42,95,93,14],[198,-31,171,109,22],[284,-37,142,152,28],[371,-89,86,125,16])
  // A continuous reinforced ridge between the collar and belt, with
  // isolated return links either side. The chest inclines into the shot.
  press('armor',[58,4,97,39],[127,48,161,68,14,17],[229,106,224,78,19,23],[259,107,182,76,21])
  press('steel',[119,56,167,21,14],[209,120,224,38,18],[246,137,215,31,19])
  cast('steel',[-247,231,441,89,9],[-158,192,447,145,12],[7,181,412,191,18],
    [148,211,387,164,26],[223,262,361,93,37])
  cast('armor',[-128,329,422,121,8],[-61,305,462,178,19],[70,276,436,187,34],[177,233,394,123,37],[236,265,348,74,42])
  cast('recess',[133,289,397,106,42],[209,282,397,82,39],[254,299,365,63,36])
  cast('steel',[172,374,417,107,39],[234,352,401,96,40],[278,342,373,54,43])
  cast('armor',[192,393,424,101,41],[244,373,414,84,43],[284,356,379,52,44])
  cast('armor',[201,254,292,86,33],[244,262,296,79,37],[271,288,304,46,42])
  for(let j=0;j<3;j++)turn('steel',[254,303+j*16,-6],[254,303+j*16,79],5,6,8)
  for(const z of [3,78])f.optic(251,320,z,14,'light')
  if(!far){
    f.piston([-111,204,13],[-94,43,0],19)
    f.pipe(11,[49,87,91],[123,179,139],[202,249,115],[231,289,118])
    f.pipe(9,[66,107,-47],[96,171,-89],[114,235,-131],[72,307,-143])
  }
}

function ribs(f:Mill,far:boolean){
  const {cast,turn}=f
  f.cast('steel',[-101,69,151,24,77],[-18,98,191,37,117],[42,104,213,26,122],[119,161,242,33,107])
  f.cast('armor',[-37,62,91,16,109],[13,85,166,34,128],[74,121,174,22,124])
  f.piston([-29,48,81],[-85,261,119],23)
  f.piston([39,91,83],[91,243,148],19)
  f.pipe(8,[-69,31,74],[-101,116,101],[-141,199,136],[-142,267,142])
  cast('steel',[42,249,394,41,146],[89,222,371,47,161],[177,235,351,29,161],[219,266,293,18,134])
  cast('armor',[43,261,404,31,176],[101,246,398,38,187],[179,272,333,31,165],[215,302,326,17,144])
  cast('team',[108,257,393,39,187],[137,269,371,41,178])
  turn('steel',[45,288,176],[45,288,231],36,38,21)
  turn('armor',[45,288,221],[45,288,239],28,29,21)
  f.bolt(45,288,239,9,true)
  cast('steel',[-391,293,406,32,108],[-278,217,444,61,92],[-115,203,391,71,103])
  cast('armor',[-372,321,425,47,119],[-302,238,456,52,117],[-188,202,419,68,96])
  f.sheet('steel',23,[-437,61,142,423,391],[-321,39,166,481,453],[-196,37,165,452,434],[-144,24,139,439,431])
  f.vent(-240,472,101,82,66)
  if(!far){
    f.pipe(10,[-318,284,154],[-251,223,179],[-123,184,135],[-62,243,139])
    f.pipe(7,[-343,388,170],[-284,321,176],[-177,269,159],[-89,255,156])
    for(let j=0;j<4;j++){
      const x=-318+22*j
      turn('steel',[x,313,166],[x+14,363,158],6,7,8)
    }
  }
}

// The magazine stands behind the spotter's left shoulder. Different
// rear spines reveal a recoil drum, induction cooling rails or a bank of
// high-voltage cells, without changing the shoulder's clear elevation.
function magazine(f:Mill,kind:string,far:boolean){
  const {turn,cast}=f
  const shell=kind==='doomsday',optic=kind==='annihilator'
  cast('steel',[-463,356,419,37,46],[-355,265,493,105,47],[-223,236,515,126,42],[-101,323,474,79,40])
  cast('armor',[-414,314,407,51,49],[-326,281,462,118,47],[-184,242,478,82,41])
  if(shell){
    turn('recess',[-323,409,-62],[-323,409,175],126,126,32)
    for(const d of [-1,1]){
      const left=46+d*115,right=46+d*141
      turn('steel',[-323,409,left],[-323,409,right],128,117,29)
      turn('recess',[-323,409,right],[-323,409,right+d*7],97,94,26)
      turn('armor',[-323,409,right+d*3],[-323,409,right+d*12],76,71,24)
    }
    if(!far)for(let j=0;j<10;j++){
      const angle=2*Math.PI*j/10
      turn('steel',[-323+126*Math.cos(angle),409+126*Math.sin(angle),-59],[-323+126*Math.cos(angle),409+126*Math.sin(angle),154],12,13,9)
    }
    return
  }
  const depth=optic?512:479
  for(const d of [-1,1]){
    const z=48+d*69
    f.lathe('recess',448,z,[[-depth,43],[-441,51],[-271,54],[-201,39]],far?8:21)
    f.lathe('steel',448,z,[[-depth-6,35],[-depth+19,54],[-depth+43,51],[-depth+58,44]],far?8:20)
    cast('armor',[-depth+11,461,478,36,z],[-depth+101,463,526,52,z],[-244,465,554,51,z],[-155,458,523,39,z])
    cast('recess',[-389,488,537,28,z],[-327,511,552,27,z],[-238,521,559,31,z])
    cast('team',[-289,521,559,19,z],[-265,523,558,19,z])
    if(!far){
      for(let j=0;j<4;j++){
        const x=-368+17*j
        turn('steel',[x,535+3*j,z-19],[x+7,542+3*j,z+19],4,4,8)
      }
      f.pipe(9,[-406,468,z+d*39],[-337,501,z+d*57],[-225,504,z+d*57],[-147,447,z+d*23])
    }
  }
  cast('steel',[-382,513,538,16,47],[-224,514,567,28,48],[-106,461,499,23,42])
}

// Shoulder above, rifle below. The elbow sits behind the full battery,
// while two outboard forearm rails carry the wrist forward. Leave the
// middle open all the way to the shoulder. At full depression a heavy
// breech rises between the rails and in climb it passes beneath them.
function rifleArm(f:Mill,kind:string,far:boolean){
  const {cast,turn,press}=f
  const x=1000*lanceBed.lead,y=1000*lanceBed.axis,z=-1000*lanceBed.side
  const compact=kind==='cannon'||kind==='heavyflak',w=compact?85:115
  // High swept shoulder, independent of the back magazine. The collar
  // is split over a pair of torsion links feeding a dropped service elbow.
  turn('steel',[-113,389,106],[-113,389,382],82,83,23)
  turn('recess',[-113,389,169],[-113,389,253],97,102,25)
  f.journal(-113,389,326,88,72)
  press('steel',[127,-262,-179,62,321],[209,-267,-181,70,326],[304,-253,-86,86,310],[408,-198,-54,76,304])
  press('armor',[217,-278,-218,36,345],[301,-268,-154,74,344],[385,-214,-132,58,332])
  f.piston([-62,352,393],[-179,165,409],24)
  f.piston([-185,366,357],[-273,138,361],23)
  cast('steel',[-322,339,433,42,301],[-201,328,504,93,317],[-103,372,522,116,327],[8,414,474,97,322],[68,414,448,68,306])
  f.sheet('armor',43,[-325,239,352,441,409],[-209,219,415,523,476],[-92,213,456,546,496],
    [27,227,434,513,452],[99,274,395,457,427])
  f.sheet('team',25,[-53,217,459,542,483],[-7,222,451,529,467])
  cast('armor',[-281,282,394,36,376],[-215,307,483,59,391],[-136,411,482,51,392])
  cast('steel',[-162,446,517,44,308],[-47,436,539,61,311],[49,412,489,49,292],[99,418,452,31,302])
  f.optic(99,436,302,16,'light')
  f.journal(-222,119,326,76,75)
  turn('steel',[-222,119,193],[-222,119,429],57,57,21)
  cast('armor',[-335,65,128,42,338],[-281,34,183,76,338],[-231,39,173,58,347])
  // Split forearm. The long rods transmit recoil back to each side of
  // the elbow. The thickened ends are the gun's two trunnion housings.
  for(const d of [-1,1]){
    const q=z+d*w
    cast('steel',[-234,87,168,37,q-d*18],[-153,71,193,26,q],[-24,121,209,19,q],
      [137,135,249,21,q],[x-19,71,189,21,q],[x+28,86,133,18,q])
    cast('armor',[-153,164,211,32,q+d*7],[-41,185,247,27,q+d*12],
      [88,189,278,31,q+d*6],[168,192,257,25,q+d*3],[219,155,211,19,q+d*9])
    f.piston([-161,88,q+d*7],[x-55,124,q+d*18],17)
    f.piston([45,221,q+d*11],[x+16,y+45,q+d*13],13)
    turn('steel',[x,y,z+d*(compact?49:65)],[x,y,q+d*21],58,73,25)
    turn('recess',[x,y,q+d*18],[x,y,q+d*36],61,58,23)
    turn('armor',[x,y,q+d*31],[x,y,q+d*45],41,38,21)
    f.pipe(9,[-224,127,q],[-137,158,q+d*41],[43,186,q+d*45],[169,178,q+d*39],[x-39,y+29,q+d*19])
  }
  f.panel('steel',z+w+22,17,[[-59,154],[119,133],[221,157],[174,238],[75,279],[-33,244]])
  f.panel('armor',z+w+36,14,[[-34,175],[114,147],[178,163],[141,235],[48,256],[-24,221]])
  f.panel('team',z+w+48,5,[[32,165],[72,157],[108,243],[67,254]])
  turn('steel',[x,y,z+w+39],[x,y,z+w+54],22,21,15)
  f.bolt(x,y,z+w+54,8,true)
  if(!far){
    f.vent(-109,527,329,96,72)
    f.pipe(10,[-274,435,393],[-193,487,412],[-98,509,429],[-8,464,435])
    f.pipe(7,[-233,287,392],[-242,207,420],[-179,147,447],[-87,193,456])
    f.bolt(-221,356,447,7,true)
    f.bolt(-2,196,z+w+51,6,true)
    f.bolt(141,176,z+w+51,7,true)
    for(let j=0;j<6;j++){
      const u=Math.cos(j*Math.PI/3),v=Math.sin(j*Math.PI/3)
      f.bolt(x+u*49,y+v*49,z+w+37,5,true)
    }
    const hose=kind==='doomsday'?14:10
    f.pipe(hose,[-264,309,145],[-310,248,197],[-293,113,196],[-121,148,171],[43,213,175],[x-52,158,z-w])
    f.pipe(hose-2,[-287,323,153],[-341,254,194],[-317,109,219],[-177,91,181],[23,134,156],[x-52,y-4,z-w])
  }
}

// A single folding, counterbalanced off arm. Short-range defense runs
// through the wrist while the AA installation occupies a raised blade on
// the shoulder, above the hand's traverse and the spotter's earpiece.
function shieldArm(f:Mill,far:boolean,wrist:boolean,air:boolean){
  const {cast,press,turn}=f
  const [x,y,z]=lanceBed.wrist.map(v=>v*1000)
  turn('steel',[-53,321,117],[-53,321,377],79,79,22)
  turn('recess',[-53,321,205],[-53,321,251],93,91,22)
  f.journal(-53,321,304,86,69)
  press('steel',[101,-87,22,59,322],[163,-106,29,64,327],[268,-122,13,67,314],[377,-96,-11,54,302])
  press('armor',[182,-84,-7,44,374],[245,-132,5,61,363],[311,-99,-5,59,329])
  f.piston([-116,286,358],[-99,71,387],19)
  f.piston([22,298,331],[12,138,369],24)
  f.journal(-28,96,341,64,68)
  cast('steel',[-256,333,412,39,257],[-168,268,449,77,299],[-61,289,468,121,328],
    [94,337,409,91,343],[176,344,388,46,356])
  f.sheet('armor',39,[-254,239,316,426,387],[-153,225,411,461,427],
    [-82,229,443,488,457],[36,243,451,433,417],[159,276,419,391,373],[207,309,391,370,361])
  f.sheet('steel',22,[-115,271,398,482,464],[-59,269,394,492,470],[94,314,412,429,401],[162,331,381,383,370])
  f.cast('armor',[-84,412,471,22,248],[14,398,457,31,269],[129,374,398,21,293])
  f.cast('armor',[-127,389,436,23,428],[-54,387,467,24,437],[69,346,414,17,432],[164,333,369,15,412])
  f.sheet('team',19,[-39,234,449,471,447],[9,239,452,449,431])
  f.cast('armor',[-193,263,329,24,349],[-106,267,371,61,362],[-77,329,412,59,371],[58,358,412,49,359])
  f.panel('steel',399,15,[[-163,279],[-113,263],[-74,397],[52,386],[32,414],[-99,444],[-174,389]])
  f.cast('recess',[88,348,392,52,347],[174,331,365,34,348])
  f.optic(173,349,350,17,'light')
  if(!far){
    f.vent(-102,483,296,59,61)
    f.vent(41,454,335,57,62)
    for(let j=0;j<4;j++){
      const x=30+j*21
      turn('steel',[x,453-j*9,299],[x,435-j*9,398],7,6,7)
    }
    f.bolt(-108,447,451,5,true)
    f.bolt(39,425,443,5,true)
    f.pipe(9,[-198,419,372],[-128,458,383],[-70,466,399],[37,414,417])
    f.pipe(7,[-137,291,337],[-157,229,371],[-111,130,381],[-46,115,391])
    f.bolt(-148,373,416,7,true)
    f.bolt(-117,411,415,7,true)
    turn('steel',[-197,293,323],[-125,423,371],12,12,12)
  }
  if(air){
    const [u,v,w]=lanceBed.flak.map(t=>1000*t)
    cast('steel',[27,333,405,53,362],[128,339,421,76,364],[211,401,471,62,w],[u+18,481,514,38,w])
    cast('armor',[105,377,426,49,369],[179,394,481,53,383],[272,464,534,64,w],[342,493,523,39,w])
    turn('steel',[u,v-58,w],[u,v,w],57,43,19)
    cast('steel',[161,357,432,51,w],[242,383,492,69,w],[u+31,459,517,36,w])
    cast('armor',[207,409,462,44,w],[258,397,468,73,w],[327,441,496,58,w],[370,473,504,34,w])
    f.journal(236,429,w,37,63)
    turn('recess',[u,v-31,w],[u,v-13,w],61,54,21)
    turn('steel',[u,v-17,w],[u,v+4,w],50,45,19)
    f.piston([73,331,408],[u-29,442,417],17)
    f.pipe(8,[132,382,319],[181,374,351],[240,413,346],[u,494,w-23])
  }
  if(wrist){
    cast('steel',[-51,48,141,39,347],[71,62,177,67,z],[208,63,153,54,z],[x+17,y+6,y+74,43,z])
    cast('armor',[6,113,164,42,347],[88,129,199,73,z],[145,159,188,57,z],[197,115,158,41,z])
    f.journal(142,107,z,49,66)
    cast('armor',[141,73,132,51,z],[225,69,172,87,z],[269,88,141,84,z],[321,66,99,49,z])
    f.piston([177,92,z+43],[x-6,71,z+53],13)
    turn('steel',[x,y-2,z],[x,y+53,z],64,69,22)
    turn('recess',[x,y-9,z],[x,y+11,z],65,66,21)
    cast('steel',[238,48,91,51,z],[311,34,112,70,z],[382,29,87,63,z],[414,36,71,41,z])
    cast('armor',[278,66,104,43,z],[327,51,119,62,z],[401,46,82,44,z])
    turn('steel',[319,78,z+48],[319,78,z+76],26,24,17)
    f.bolt(319,78,z+76,7,true)
    f.pipe(6,[273,111,404],[334,119,409],[395,68,396])
    f.pipe(7,[58,168,389],[153,167,409],[221,143,425],[334,80,415])
    f.bolt(225,132,433,9,true)
  }else{
    // The free hand locks a counterweight forearm in front of the knee.
    cast('steel',[-59,44,112,54,341],[47,-13,93,69,356],[142,-37,84,57,354],[206,-73,11,44,357])
    cast('armor',[14,64,131,49,357],[69,36,144,77,371],[125,26,113,87,366],[185,-18,67,54,354])
    f.piston([-12,57,407],[157,-27,406],17)
    press('steel',[-157,173,254,52,346],[-94,126,247,67,364],[-22,108,223,61,351],[16,99,158,33,347])
    press('armor',[-108,191,254,52,372],[-84,167,272,61,374],[-14,138,242,58,352])
    for(const q of [314,352,390]){
      turn('steel',[195,-158,q],[233,-193,q],17,18,12)
      turn('steel',[233,-193,q],[265,-158,q],17,13,12)
      turn('armor',[247,-119,q],[265,-158,q],18,15,11)
    }
    f.pipe(7,[62,111,416],[171,57,429],[221,-62,435],[207,-147,391])
  }
}

export function lanceCradle(far:boolean,kind:string,airDefense:boolean,wrist=false){
  const main=mantleForge(far)
  core(main,far)
  observer(main,far)
  magazine(main,kind,far)
  const torso=main.finish()
  for(const s of [-1,1]){
    const side=mantleForge(far,s)
    ribs(side,far)
    if(s<0&&kind)rifleArm(side,kind,far)
    else shieldArm(side,far,s>0&&wrist,s>0&&airDefense)
    torso.add(side.finish())
  }
  return torso
}

// The yoke rotates independently above the leading cantilever. Its arms
// fold out around the ammunition trunk and leave the underside of the
// triple muzzle free. Pivot matches the M-class trunnion in the assembler.
export function lanceFlakYoke(far:boolean) {
  const base=forge(far,1),x=lanceBed.flakLead*1000
  const n=far?9:24
  base.turn('steel',[0,-8,0],[0,28,0],151,139,n)
  base.turn('recess',[0,19,0],[0,42,0],135,123,n)
  base.cast('steel',[-237,56,121,47],[-137,24,128,139],[-15,27,88,138],[74,39,62,124])
  base.cast('armor',[-315,114,191,102],[-235,106,246,153],[-98,105,187,131],[-83,107,121,113])
  base.cast('steel',[-361,76,132,82],[-263,29,146,149],[-133,72,153,119])
  base.turn('steel',[-249,133,-169],[-249,133,169],91,91,n)
  const group=base.finish()
  for(const s of [-1,1]){
    const side=forge(far,s)
    side.cast('steel',[-205,85,146,34,103],[-105,24,166,56,134],
      [46,29,203,44,153],[x-30,124,241,37,156],[x+64,163,214,23,147])
    side.cast('armor',[-163,59,144,23,167],[-41,31,187,38,167],
      [72,76,217,42,165],[x-78,125,253,56,143],[x+29,163,257,39,156])
    side.turn('recess',[-249,133,165],[-249,133,175],75,73,n)
    side.turn('steel',[-249,133,172],[-249,133,184],58,52,n)
    side.turn('steel',[x,198,83],[x,198,217],64,72,n)
    side.turn('recess',[x,198,204],[x,198,223],59,54,n)
    side.turn('steel',[x,198,215],[x,198,235],41,32,n)
    if(!far){
      side.bolt(x,198,236,14,true)
      side.piston([-123,84,191],[x-61,184,198],21)
      side.pipe(9,[-181,116,129],[-153,76,173],[-77,53,194],[-7,89,191])
    }
    group.add(side.finish())
  }
  return group
}
