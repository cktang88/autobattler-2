import {forge} from './walkingPress.ts'
import {makeShell,type Point} from './hulls.ts'
import type {Battery} from './fieldBattery.ts'

type Mill=ReturnType<typeof forge>

// A compact, fully traversing observation-turret derivative. The breech
// hangs between two open forks. Give the AA receiver a higher pivot so
// the aft end can swing down into the recess between the cheeks.
const installs:Record<string,[length:number,breadth:number,axis:number]>={
  sniper:[1.276,.421,.224], cannon75:[1.012,.504,.238],
  ac40:[.868,.485,.293], atgm:[.85,.694,.227]
}

// The head rises when it traverses the aft sight. The long inner row
// still overlaps the cabin in that pose. An open ring above it admits
// the heel of the 40 mm receiver through its full anti-air stroke.
function race(f:Mill,far:boolean){
  const {turn}=f
  turn('steel',[0,-337,0],[0,-151,0],174,184,32)
  turn('armor',[0,-178,0],[0,-114,0],192,181,32)
  turn('recess',[0,-136,0],[0,-62,0],165,158,32)
  turn('steel',[0,-78,0],[0,-51,0],178,209,34)
  const lip=makeShell(far)
  const n=far?10:32
  lip.tools.shell('steel',Array.from({length:n+1},(_,i)=>{
    const a=i*Math.PI*2/n
    const at=(r:number,y:number):Point=>[r*.001*Math.cos(a),y*.001,r*.001*Math.sin(a)]
    return [at(178,-66),at(218,-66),at(263,2),at(252,32),at(227,32),at(211,-25)]
  }))
  // Split armor keys reinforce the sliding column. When the head is
  // depressed they retract inside the cabin, clear of its glazed sides.
  if(!far)for(let i=0;i<6;i++){
    const start=i*Math.PI/3
    lip.tools.shell('armor',Array.from({length:5},(_,j)=>{
      const a=start+(j-2)*.23
      const at=(r:number,y:number):Point=>[r*.001*Math.cos(a),y*.001,r*.001*Math.sin(a)]
      const edge=Math.abs(j-2)===2
      return [at(167,-324),at(197,-319),at(edge?206:222,-219),
        at(edge?205:216,-202),at(191,edge?-201:-184),at(169,-181)]
    }))
  }
  const deck=f.finish()
  deck.add(lip.finish())
  if(far)return deck
  const rib=forge(false,1)
  rib.turn('trim',[0,-168,0],[0,-156,0],194,194,34)
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6,x=Math.cos(a),z=Math.sin(a)
    rib.bolt(x*238,31,z*238,5)
    if(j%2===1)rib.turn('steel',[185*x,-311,185*z],[185*x,-175,185*z],10,9,7)
    rib.turn('steel',[172*x,-127,172*z],[164*x,-69,164*z],10,10,9)
  }
  deck.add(rib.finish())
  return deck
}

function bracket(f:Mill,y:number,z:number,far:boolean,id:string) {
  const {turn,panel,cast,bolt}=f
  cast('steel',[-239,59,124,36,179],[-145,26,171,49,192],[-54,11,169,54,193],
    [77,15,186,58,194],[158,54,162,71,202],[247,87,124,41,189])
  panel('steel',z+23,77,[[-177,82],[-58,34],[95,45],[169,114],
    [79,y+4],[-41,y+37],[-103,y-21]])
  turn('steel',[0,y,z-27],[0,y,z+94],56,61,23)
  turn('recess',[0,y,z+4],[0,y,z+39],89,91,26)
  turn('armor',[0,y,z+29],[0,y,z+63],89,82,25)
  turn('steel',[0,y,z+59],[0,y,z+113],66,64,27)
  // Tie the fork to the ring with an inclined shoe rather than an
  // exposed central barrel. Both end plates turn with the race.
  const tail=id==='ac40'?-376:id==='atgm'?-267:-324
  cast('steel',[tail,41,109,39,201],[-218,18,131,72,222],
    [-112,-18,125,86,232],[54,-21,129,94,231],
    [198,15,148,89,226],[287,62,124,55,197])
  cast('armor',[tail+3,67,117,33,215],[-197,31,168,72,265],
    [-52,11,134,58,278],[98,12,118,57,274],
    [195,39,155,48,246],[283,78,130,28,208])
  if(far)return
  // The folded outer lip continues into the magazine and masks the
  // edge of the roof race. Its dark line separates the telescoping ram.
  panel('steel',292,25,[[tail+85,74],[-163,18],[78,3],[202,41],
    [172,85],[-47,96],[-204,118]])
  panel('armor',313,21,[[tail+108,72],[-178,43],[48,17],[159,41],
    [102,78],[-59,83],[-199,104]])
  turn('steel',[-169,61,326],[67,33,333],9,9,10)
  turn('trim',[-82,51,331],[36,38,335],7,7,9)
  turn('trim',[0,y,z+13],[0,y,z+22],91,93,29)
  for(let j=0;j<8;j++){
    const a=j*Math.PI*.25
    bolt(74*Math.cos(a),y+74*Math.sin(a),z+63,7,true)
  }
  f.piston([-129,78,z+32],[-61,y-17,z+48],14)
}

// Port optical channel. The long-wave objective and stereo marker sit
// directly on the traverse bearing, below the barrel at high elevation.
function rangefinder(f:Mill,y:number,z:number,far:boolean) {
  const {cast,panel,turn,optic,bolt}=f
  cast('steel',[-241,121,202,39,z+71],[-106,103,y+41,69,z+84],
    [94,87,y+52,79,z+99],[202,145,y+14,64,z+105],[236,151,y-2,48,z+101])
  cast('armor',[-235,131,203,28,z+79],[-123,158,y+41,68,z+93],
    [-21,y+15,y+86,72,z+101],[93,y+1,y+76,77,z+116],[241,y-2,y+27,58,z+109])
  panel('armor',z+151,34,[[-202,138],[-95,109],[63,113],[204,162],
    [161,y-18],[22,y+32],[-119,y+21],[-182,y-12]])
  const h=(y+163)*.5
  optic(249,h,z+94,42,'light')
  optic(217,h-21,z+151,21,'glass')
  if(far)return
  // Raked side armor overlaps the pivot and leaves a service slot
  // for the pull rod. The upper return shelters both forward lenses.
  panel('steel',z+172,21,[[-183,146],[-80,116],[67,129],[165,164],
    [91,y+8],[-11,y+37],[-119,y+11]])
  panel('armor',z+188,15,[[-155,y-40],[-114,y-81],[68,y-49],
    [152,y-19],[97,y+21],[-11,y+37],[-99,y+14]])
  panel('recess',z+201,5,[[-113,y-30],[-86,y-55],[68,y-32],[96,y-9],[35,y-6]])
  turn('steel',[-72,y-38,z+208],[45,y-17,z+209],6,6,9)
  turn('trim',[31,y-19,z+209],[59,y-14,z+209],8,8,8)
  turn('steel',[-99,y-38,z+204],[-87,y-35,z+212],13,11,10)
  panel('armor',z+183,14,[[-196,146],[-81,116],[-24,133],
    [-66,y-64],[-156,y-36]])
  for(const [x,b] of [[-141,y-44],[2,y+15],[91,y-21]])bolt(x,b,z+203,5,true)
  // Rounded sight cowl and three raised hinges over the objective.
  cast('steel',[-36,y+47,y+72,53,z+108],[9,y+44,y+91,45,z+108],
    [106,y+53,y+78,36,z+97])
  for(const x of [-41,31,88]){
    turn('steel',[x,y+69,z+64],[x+6,y+57,z+141],7,6,9)
    bolt(x,y+76,z+85,5)
  }
  f.pipe(8,[-223,132,z+58],[-199,156,z+119],[-112,143,z+187],
    [-29,144,z+196],[71,156,z+196],[149,h-4,z+175])
}

function feed(f:Mill,y:number,z:number,id:string,far:boolean) {
  const {cast,turn,panel,bolt,pipe}=f
  const missile=id==='atgm'
  const aft=id==='sniper'?-249:missile?-176:-307
  cast('steel',[aft,133,219,43,z+83],[aft+43,94,y+19,72,z+84],
    [-54,73,y+36,76,z+88],[123,114,y+14,61,z+86],[163,151,y-21,43,z+58])
  if(missile){
    // Protected datalink head, not a second missile cell.
    cast('armor',[aft+13,117,221,36,z+118],[-61,136,y+37,53,z+136],
      [69,148,y+33,54,z+129],[153,157,y+8,31,z+88])
    turn('steel',[-96,y+4,z+97],[-119,y+54,z+114],25,21,18)
    turn('recess',[-119,y+43,z+114],[-128,y+67,z+119],21,19,17)
    f.optic(159,193,z+95,29,'glass')
  }else{
    // The rifle has a slim cassette. The Bofors and 75 carry a larger
    // forward-tilted clip with the open throat directly under the pin.
    const l=id==='sniper'?54:86
    cast('armor',[aft-11,156,222,24,z+128],[aft+41,128,y+47,l,z+135],
      [-97,83,y+29,l,z+142],[-26,131,y-22,33,z+127])
    cast('armor',[-68,134,y+41,41,z+122],[-21,106,y+63,68,z+129],
      [76,119,y+28,59,z+121],[177,153,y-26,29,z+102])
    cast('team',[-52,y+7,y+55,42,z+118],[-26,y+2,y+68,61,z+118],[19,y+4,y+56,56,z+115])
    if(id!=='sniper'){
      panel('steel',z+215,17,[[-242,168],[-199,121],[-132,134],[-118,y+12],[-249,y+21]])
      if(!far){
        for(const x of [-218,-179,-140])turn('steel',[x,169,z+232],[x-13,y+11,z+232],9,8,10)
        for(const x of [-231,-144])bolt(x,158,z+232,7,true)
      }
    }
  }
  if(far)return
  turn('steel',[33,y-6,z+155],[33,y-6,z+206],38,37,18)
  turn('recess',[33,y-6,z+203],[33,y-6,z+213],34,31,17)
  turn('steel',[33,y-6,z+211],[33,y-6,z+219],25,21,8)
  pipe(11,[62,y-11,z+190],[96,163,z+172],[116,134,z+137],[126,95,z+41])
  if(!missile){
    pipe(11,[aft-1,184,z+143],[aft-29,231,z+112],[aft+10,247,z+52],
      [-117,231,z+35],[-32,y,z+51])
    for(const x of [aft+44,-116]){
      turn('steel',[x,y+8,z+43],[x,y+41,z+122],12,13)
      bolt(x,y+40,z+146,8)
    }
  }
}

// The precision rifle and the contact breaker use the same two trunnions
// but different shoes on the live receiver. The missile rail hangs open
// underneath so a launched round never drags scenery down the bore.
function guards(id:string,far:boolean) {
  const guard=forge(far,1).finish()
  for(const s of [-1,1]){
    const f=forge(far,s)
    if(id==='atgm'){
      f.cast('steel',[-154,45,113,24,62],[-106,32,139,46,77],[73,17,126,39,82],
        [341,33,92,27,76],[524,34,65,21,63])
      f.cast('armor',[-121,81,136,19,83],[-34,56,156,37,86],[129,34,126,34,86],
        [281,66,119,16,78])
      f.turn('steel',[0,0,91],[0,71,86],29,31,19)
      if(!far)f.turn('trim',[106,101,93],[364,72,81],7,6,10)
    } else {
      const d=id==='sniper'?82:98
      f.turn('steel',[0,0,d-26],[0,0,d+33],56,61,19)
      f.cast('steel',[-152,-62,-5,13,d],[-56,-77,1,25,d+3],[123,-71,13,22,d-2],[276,-37,-5,9,d-17])
      if(!far){
        f.turn('trim',[-83,-42,d+14],[219,-39,d+7],8,7,11)
        for(const x of [-74,106])f.bolt(x,-42,d+23,7,true)
      }
    }
    // attach() consumes the actual guard meshes in gun space.
    guard.add(...f.finish().children.slice())
  }
  return guard
}

export function jackalStation(far:boolean,id:string):Pick<Battery,'deck'|'ring'|'rise'|'axis'|'depression'|'fit'>{
  const [length,breadth,axis]=installs[id]??installs.sniper
  const a=forge(far,1)
  const deck=race(a,far)
  const z=id==='ac40'?131:id==='sniper'?98:108
  for(const s of [-1,1]){
    const f=forge(far,s)
    bracket(f,axis*1000,z,far,id)
    if(s<0)rangefinder(f,axis*1000,z,far)
    else feed(f,axis*1000,z,id,far)
    deck.add(f.finish())
  }
  return {deck,ring:.467,rise:.246,axis,
    depression:c=>.328-.12*Math.max(0,-c)**6,
    fit:()=>({length,breadth,guard:guards(id,far)})}
}
