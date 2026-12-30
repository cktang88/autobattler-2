import {purgeStacks} from './fieldMachinery.ts'
import type {Tooling} from './platforms.ts'
import type {Point} from './hulls.ts'
import {crawler} from './crawlers.ts'
import {millShell} from './bipedShell.ts'
import {assaultCooler,liftDuct} from './impeller.ts'
import {trackedBeds} from '../../../shared/mountgeo.ts'

// Four independent traction trucks. The two leading drives shoulder the
// ram, the trailing pair each carry an exchanger for the assault weapon.
// Keep all axle and cooling passages in the same frame as the belt units.
const length=3/2.236, span=2.6/2.236
function die(h:Tooling,far:boolean,side:number) {
  const stock=crawler(h,far,side,length,span)
  return {...stock,...millShell(h,far).sides(side)}
}
type Mill=ReturnType<typeof die>

// The thrust bearing goes into the deep longitudinal girder. The leading
// edge of the girder terminates in a sacrificial split V under the sight.
function tub(f:Mill,far:boolean){
  const {cast,turn,bolt}=f
  const ring=trackedBeds.juggernaut.ring*1000
  cast('steel',[-441,3,81,126],[-338,-46,147,179],[-181,-78,171,199],
    [87,-67,173,207],[283,-32,147,174],[429,4,101,138],[523,31,72,46])
  cast('recess',[-451,54,146,104],[-307,44,187,167],[-142,65,217,231],
    [83,102,187,236],[277,69,121,184],[404,53,86,159],[472,57,94,93])
  cast('armor',[-351,103,176,106],[-227,108,202,169],[-47,115,212,238],
    [107,119,184,207],[203,88,148,181],[361,54,87,171],[468,43,77,93])
  cast('steel',[147,108,162,102],[247,91,137,166],[382,51,93,147],[429,42,87,79])
  cast('glass',[232,82,126,163],[316,63,111,175],[399,41,79,149],[451,42,73,83])
  cast('armor',[152,137,173,124],[226,118,161,169],[331,88,126,186],
    [402,77,101,152],[451,67,87,92])
  cast('steel',[241,36,97,181],[332,34,99,193],[447,28,83,133],[534,19,64,41])
  cast('recess',[427,52,93,109],[456,54,71,93],[523,39,57,43],[538,43,47,23])
  // Keep the bolted bearing inside the trunnion cheeks. A wide
  // tapered shoulder feeds the deck girders below the rotating race.
  turn('steel',[ring,117,0],[ring,177,0],293,263,45)
  turn('armor',[ring,174,0],[ring,191,0],269,248,42)
  turn('recess',[ring,185,0],[ring,203,0],238,198,43)
  turn('steel',[ring,201,0],[ring,216,0],196,172,46)
  if(far)return
  for(let i=0;i<20;i++){
    const a=i*Math.PI*.1
    bolt(ring+251*Math.cos(a)/length,189,251*Math.sin(a)/span,6)
  }
  // Instrument cover between the sight hoods, over a recessed brush.
  cast('steel',[217,129,159,59],[281,104,139,62],[393,75,99,44],[437,73,88,22])
  cast('armor',[234,144,161,41],[282,125,143,52],[376,97,111,35],[397,89,102,18])
  turn('recess',[486,59,0],[527,49,0],16,17,19)
  turn('steel',[517,51,0],[541,46,0],13,11,16)
}

// In elevation the near forks overlap. In plan each is a separate A-arm
// with a relief around the kingpin. Torque and rebound run independently.
function rocker(f:Mill,forward:boolean,far:boolean){
  const {turn,pipe,cast,bolt}=f
  const x=forward?117:-129,h=forward?103:79
  const axle=forward?274:-281,z=forward?462:411
  const point=(v:number,y:number,d:number):Point=>[v,y,d]
  const a=(t:number,dx:number,dz:number):Point=>[x+(axle-x)*t+dx,h+(33-h)*t,257+t*(z-324)+dz]
  turn('steel',[x,h,111],[x,h,298],94,87,30)
  turn('recess',[x,h,257],[x,h,292],99,97,29)
  turn('armor',[x,h,277],[x,h,315],89,78,30)
  turn('steel',[x,h,305],[x,h,342],66,59,25)
  turn('recess',[x,h,337],[x,h,354],47,43,28)
  turn('steel',[x,h,349],[x,h,357],27,24,8)
  turn('steel',[axle,33,z-155],[axle,33,z+28],78,58,23)
  for(const q of [-39,39]){
    turn('steel',a(0,0,q),a(1,0,q),47,41,17)
    turn('armor',a(.127,0,q),a(.476,0,q),52,42,19)
    turn('steel',a(.432,0,q),a(.563,0,q),46,45,21)
    turn('trim',a(.527,0,q),a(.896,0,q),29,27,18)
  }
  if(forward){
    cast('steel',[114,18,107,27,312],[171,9,128,32,327],
      [237,18,96,39,359],[312,11,69,28,409])
    cast('armor',[121,59,112,24,313],[184,63,116,33,344],[236,60,109,26,366])
  }
  if(far)return
  const d=forward?1:-1
  turn('steel',[x-d*48,34,158],[x+d*55,35,287],34,29,19)
  turn('trim',[x+d*24,32,261],[axle-d*24,26,z-89],18,19,17)
  pipe(8,[x-d*66,81,197],[x-d*19,67,274],[x+d*37,52,321],
    [axle-d*19,25,z-133],[axle,3,z-117])
  for(let j=0;j<7;j++){
    const t=j*2*Math.PI/7
    bolt(x+51*Math.cos(t)/length,h+51*Math.sin(t),344,6,true)
  }
  turn('steel',point(x,19,213),point(x,80,245),25,17)
  // Split retaining washer and keyed centre on each exposed axle.
  turn('armor',[x,h,355],[x,h,364],25,22,18)
  turn('recess',[x,h,363],[x,h,365],14,13,13)
  turn('trim',[x,h,364],[x,h,367],8,8,6)
}

function glacis(f:Mill,far:boolean,left:boolean){
  const {cast,sheet,turn,optic,pipe,bolt}=f
  // Two overlapping blast plates rake in opposite sections. The hook
  // hangs below the exposed corner and outside the sight line.
  sheet('steel',47,[229,119,211,113,102],[327,26,217,111,86],
    [412,16,193,104,63],[506,9,129,79,33],[549,12,66,53,27])
  sheet('armor',24,[306,19,211,116,99],[383,13,229,111,84],
    [459,16,188,89,66],[521,7,109,72,38],[548,8,51,59,39])
  sheet('armor',31,[313,137,189,65,32],[406,93,201,46,7],
    [481,54,167,31,-17],[535,33,99,23,-9])
  cast('steel',[329,105,161,16,167],[386,78,149,29,154],[452,75,126,18,88])
  turn('steel',[441,61,91],[450,108,93],6,6)
  turn('steel',[382,88,165],[367,145,171],7,8,12)
  if(left){
    cast('steel',[179,109,163,41,132],[222,111,158,48,155],[284,93,139,39,153],[316,87,123,24,142])
    optic(305,107,157,22,'light')
    optic(306,109,116,13)
  }else{
    cast('armor',[196,106,148,35,134],[236,113,151,39,149],[329,85,126,31,155])
    f.vent(256,144,131,69,52)
  }
  // Two narrow horizon sensors look through the armoured lip; a
  // recessed pulse window beside the left unit reads the overhang.
  cast('steel',[375,83,139,23,136],[419,73,125,33,127],[452,86,119,27,104])
  cast('glass',[416,86,117,31,123],[456,92,116,26,104])
  cast('light',[444,98,108,24,111],[459,98,108,18,103])
  if(far)return
  if(left)optic(425,97,153,17,'heat')
  pipe(6,[421,54,182],[454,27,174],[491,21,142],[519,16,88])
  for(const q of [132,158]){
    turn('steel',[406,33,q],[459,-8,q],15,14,14)
    turn('steel',[436,24,q],[474,-4,q],14,14,13)
  }
  turn('steel',[467,-6,118],[467,-6,173],17,17,17)
  bolt(467,-6,174,8,true)
  for(const [x,y,z] of [[354,104,129],[407,94,64],[481,75,29],[484,55,113]])bolt(x,y,z,6)
  // Rubbing rails are dark, with a bare contact edge on the leading slope.
  turn('steel',[328,111,46],[412,102,44],6,6)
  turn('steel',[410,103,44],[519,68,38],6,5)
}

// Long leading shoe with a slim upturned inner runner. The cutaway on
// the outside of the track leaves the tension drum and road wheels open.
function foreTruck(f:Mill,far:boolean,left:boolean){
  const {cast,sheet,turn,panel,pipe,bolt}=f
  cast('steel',[78,9,61,45,426],[127,11,115,98,454],
    [239,27,149,121,465],[337,14,127,112,474],[442,-7,67,101,471],[502,-31,13,57,448])
  sheet('steel',43,[94,386,492,84,77],[152,342,548,137,119],[226,331,584,161,118],
    [319,365,604,146,88],[394,383,574,113,66],[507,412,541,46,4])
  sheet('armor',25,[111,391,471,96,106],[155,354,536,145,136],
    [209,361,551,175,159],[257,391,572,178,148],[319,404,583,155,127])
  sheet('armor',28,[244,337,412,142,178],[306,336,447,132,174],[367,341,454,126,143],
    [418,318,452,92,121],[483,367,431,51,72],[523,394,424,23,31])
  sheet('armor',31,[329,447,568,155,119],[368,451,583,139,102],
    [423,449,571,108,69],[492,429,542,68,33],[535,419,491,25,-7])
  sheet('team',7,[336,451,571,154,121],[368,451,583,143,107],
    [393,450,578,129,91])
  // Deep side break slopes toward the idler; the rail tapers clear of
  // the belt at either end. The rear cheek covers the spring chamber.
  panel('steel',547,42,[[134,64],[154,8],[233,-14],[356,-1],[444,17],[437,46],
    [321,108],[237,135],[171,117]])
  panel('armor',584,21,[[166,62],[196,19],[274,3],[297,23],[286,116],[219,131],[182,107]])
  panel('armor',586,23,[[304,19],[346,6],[429,21],[414,59],[384,80],[301,111]])
  panel('team',609,5,[[315,21],[350,17],[373,77],[331,91]])
  cast('steel',[439,8,73,59,475],[501,-14,33,48,464],
    [539,-41,6,39,439],[563,-65,-39,19,424])
  cast('armor',[475,21,64,32,419],[509,-17,45,37,405],
    [553,-45,-7,33,404],[578,-62,-33,21,419])
  cast('recess',[478,18,46,41,477],[517,8,36,33,463],[534,10,31,21,454])
  cast('light',[516,13,27,26,464],[535,16,24,22,454])
  if(far)return
  // Thermal louvers on the inner runner and a rock shield over the
  // headlamp lens. Each guard lands on a boss, not a floating bar.
  cast('steel',[135,126,139,49,424],[178,129,167,66,444],[234,151,175,53,462],[248,168,176,31,456])
  cast('recess',[153,145,154,41,437],[189,156,174,47,446],[221,165,177,39,451])
  for(let j=0;j<5;j++){
    const x=161+j*13,y=163+4*j
    turn('steel',[x,y,406],[x-4,y-8,484],6,6,10)
  }
  turn('steel',[351,174,372],[488,72,389],9,8,14)
  turn('trim',[375,150,373],[449,96,385],5,6,11)
  for(const [x,y] of [[350,148],[413,109],[473,62]]){
    turn('steel',[x,y,365],[x,y+15,395],12,10,13)
    bolt(x,y+17,391,5)
  }
  pipe(9,[235,67,598],[264,116,599],[307,114,599],[394,73,595],[431,40,558])
  for(const [x,y] of [[191,55],[222,112],[263,41],[321,41],[385,55],[417,31]])bolt(x,y,607,6,true)
  panel('recess',604,6,[[187,72],[203,51],[251,42],[263,92],[216,101]])
  for(let j=0;j<4;j++)turn('steel',[201+j*14,57,612],[210+j*14,86,612],6,7,9)
  for(const z of [436,475]){
    turn('steel',[493,29,z],[543,21,z],6,6,12)
    turn('steel',[541,23,z],[539,-7,z],6,6,10)
  }
  if(left)f.optic(414,79,361,18,'glass')
}

// Pull air through the exchanger on each return run. A sill around the
// rotor takes the heat shields, with a strainer over the exposed blades.
function aftTruck(h:Tooling,f:Mill,s:number,far:boolean){
  const {cast,sheet,turn,panel,pipe,bolt}=f
  cast('steel',[-531,6,47,51,413],[-456,27,98,119,423],
    [-342,25,104,136,412],[-193,11,92,112,406],[-106,4,47,53,385])
  cast('armor',[-541,9,52,57,419],[-481,32,111,99,424],
    [-426,67,135,109,421],[-410,76,117,82,416])
  cast('steel',[-241,42,128,86,414],[-178,18,145,98,423],[-119,28,121,66,405])
  cast('armor',[-263,84,127,79,411],[-214,101,159,106,419],
    [-175,69,162,81,437],[-131,43,137,47,453])
  sheet('armor',31,[-514,456,507,91,73],[-441,485,551,132,104],
    [-376,517,561,119,86],[-264,511,553,149,109],[-217,493,541,137,92])
  panel('steel',496,49,[[-471,37],[-432,1],[-287,-2],[-167,34],[-153,79],
    [-217,129],[-344,114],[-434,107]])
  panel('armor',543,24,[[-454,53],[-394,21],[-326,15],[-308,68],[-321,107],[-413,102]])
  panel('armor',545,20,[[-291,17],[-206,31],[-178,57],[-196,116],[-288,103]])
  cast('steel',[-546,17,57,62,416],[-529,1,79,91,421],[-507,21,73,73,425])
  cast('heat',[-549,34,48,44,421],[-539,27,52,49,421])
  liftDuct(h,assaultCooler,length/span,s,far,true)
  if(far)return
  pipe(7,[-474,76,534],[-399,87,561],[-323,102,563],[-247,117,563],[-191,112,503])
  turn('steel',[-433,138,414],[-438,163,449],11,11,14)
  turn('steel',[-242,143,411],[-234,164,445],10,12,14)
  for(const z of [373,448]){
    turn('steel',[-428,172,z],[-237,172,z],5,5,11)
    turn('steel',[-437,104,z],[-423,172,z],7,7,12)
    turn('steel',[-248,171,z],[-228,129,z],7,7,12)
  }
  for(const x of [-406,-250])for(const z of [373,448])bolt(x,175,z,5)
  for(const [x,y] of [[-427,67],[-371,39],[-264,48],[-218,93]])bolt(x,y,567,5,true)
  f.vent(-191,152,416,78,107)
}

// The common fin pack is deliberately lower than the shoulder of the
// race, leaving an uninterrupted off-axis path over the stern.
function manifold(f:Mill,far:boolean,s:number){
  const {cast,turn,pipe,bolt}=f
  cast('steel',[-498,11,102,48,116],[-428,11,162,74,115],[-301,46,185,83,121],[-199,49,122,61,111])
  cast('armor',[-472,43,137,37,123],[-399,118,181,59,131],[-337,121,189,73,132],[-288,96,167,69,129])
  turn('steel',[-367,74,88],[-521,78,88],71,61,23)
  turn('recess',[-498,77,88],[-534,78,88],56,57,26)
  turn('steel',[-522,77,88],[-541,78,88],41,43,24)
  turn('recess',[-531,77,88],[-543,78,88],34,34,20)
  cast('steel',[-419,27,121,47,241],[-357,43,153,51,249],[-234,63,178,59,242],[-123,65,111,43,217])
  turn('steel',[-446,82,219],[-178,109,246],57,67,19)
  turn('armor',[-408,86,226],[-221,106,242],62,71,20)
  f.vent(-359,184,136,91,88)
  if(far)return
  for(const x of [-367,-269]){
    const y=x===-367?94:101,z=x===-367?231:238
    turn('steel',[x,y,z],[x+18,y+3,z+3],73,73,19)
    turn('trim',[x,y,z],[x+5,y,z+3],74,74,22)
    bolt(x,y+62,z,7)
  }
  pipe(11,[-479,118,149],[-415,141,211],[-378,147,273],[-246,124,286],[-181,96,274])
  pipe(8,[-408,69,173],[-397,59,236],[-331,84,273],[-216,94,288])
  for(const y of [58,76,94])turn('steel',[-544,y,64],[-544,y,112],5,5,9)
  if(s<0){
    turn('steel',[-442,106,172],[-417,149,163],19,17,19)
    turn('recess',[-419,145,163],[-412,156,161],14,14,17)
    turn('trim',[-419,153,161],[-411,157,161],7,7,8)
  }
}

export function juggernaut(h:Tooling,far:boolean){
  if(!far)h.attach(purgeStacks())
  tub(die(h,far,1),far)
  for(const side of [-1,1]){
    const f=die(h,far,side)
    rocker(f,true,far)
    rocker(f,false,far)
    glacis(f,far,side<0)
    foreTruck(f,far,side<0)
    aftTruck(h,f,side,far)
    manifold(f,far,side)
  }
}
