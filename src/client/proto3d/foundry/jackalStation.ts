import {forge} from './walkingPress.ts'
import type {Battery} from './fieldBattery.ts'

type Mill=ReturnType<typeof forge>

// A compact, fully traversing observation-turret derivative. The breech
// hangs between two open forks. Give the AA receiver a higher pivot so
// the aft end can swing down into the recess between the cheeks.
const installs:Record<string,[length:number,breadth:number,axis:number]>={
  sniper:[1.276,.421,.224], cannon75:[1.012,.504,.238],
  ac40:[.868,.485,.293], atgm:[.85,.694,.227]
}

function race(f:Mill,far:boolean){
  const {turn,bolt}=f
  // The stepped skirt withdraws completely into the cabin at rest.
  // Turning aft raises it above the panoramic sight.
  turn('steel',[0,-269,0],[0,-158,0],139,145,33)
  turn('armor',[0,-181,0],[0,-112,0],148,133,32)
  turn('recess',[0,-135,0],[0,-6,0],124,115,33)
  turn('steel',[0,-16,0],[0,37,0],169,185,34)
  turn('recess',[0,32,0],[0,52,0],176,164,34)
  if(far)return
  turn('trim',[0,-168,0],[0,-156,0],149,149,34)
  turn('trim',[0,26,0],[0,32,0],185,184,35)
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6,x=Math.cos(a),z=Math.sin(a)
    bolt(x*151,52,z*151,6)
    turn('steel',[129*x,-127,129*z],[117*x,-11,117*z],10,10,10)
  }
}

function bracket(f:Mill,y:number,z:number,far:boolean) {
  const {turn,panel,cast,bolt}=f
  cast('steel',[-216,59,124,36,154],[-145,26,171,83,145],[-54,11,169,89,141],
    [77,15,186,93,151],[158,54,162,71,162],[247,87,124,41,169])
  panel('steel',z+23,77,[[-177,82],[-58,34],[95,45],[169,114],
    [79,y+4],[-41,y+37],[-103,y-21]])
  turn('steel',[0,y,z-27],[0,y,z+94],56,61,23)
  turn('recess',[0,y,z+4],[0,y,z+39],89,91,26)
  turn('armor',[0,y,z+29],[0,y,z+63],89,82,25)
  turn('steel',[0,y,z+59],[0,y,z+113],66,64,27)
  // Tie the fork to the ring with an inclined shoe rather than an
  // exposed central barrel. Both end plates turn with the race.
  cast('steel',[-188,9,72,49,107],[-79,-4,113,79,145],[68,-6,126,91,147],
    [152,9,116,71,144],[227,67,121,39,163])
  cast('armor',[-207,62,94,31,141],[-118,19,116,58,165],
    [26,6,101,47,189],[137,27,148,44,186],[212,92,161,33,174])
  if(far)return
  turn('steel',[-129,61,190],[77,37,228],14,12,15)
  turn('trim',[-74,58,206],[36,43,222],9,9,11)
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
  cast('steel',[-178,106,202,49,z+48],[-73,91,y+56,73,z+95],
    [94,87,y+52,79,z+99],[202,146,y+14,64,z+105],[237,174,y-12,48,z+101])
  cast('armor',[-177,127,168,23,z+64],[-102,191,y+56,53,z+78],
    [-21,y+15,y+86,72,z+101],[93,y+1,y+76,77,z+116],[216,y+1,y+37,61,z+111])
  panel('armor',z+145,32,[[-128,134],[-52,97],[55,107],[164,143],
    [123,y-11],[13,y+28],[-68,y+9]])
  const h=(y+163)*.5
  optic(219,h,z+94,41,'light')
  optic(172,h-24,z+158,22,'glass')
  if(far)return
  turn('steel',[-78,y-36,z+174],[-78,y-36,z+191],23,21,19)
  turn('brass',[-78,y-36,z+189],[-78,y-36,z+194],16,16,14)
  bolt(-78,y-36,z+194,10,true)
  for(const [x,b] of [[-41,128],[41,137],[21,y],[95,y-30]])bolt(x,b,z+178,6,true)
  // Rounded sight cowl and three raised hinges over the objective.
  cast('steel',[-36,y+47,y+72,53,z+108],[9,y+44,y+91,45,z+108],
    [106,y+53,y+78,36,z+97])
  for(const x of [-41,31,88]){
    turn('steel',[x,y+69,z+64],[x+6,y+57,z+141],7,6,9)
    bolt(x,y+76,z+85,5)
  }
  f.pipe(8,[-195,125,z+48],[-158,162,z+116],[-92,172,z+169],
    [-31,195,z+184],[84,y+14,z+175],[153,y+19,z+149])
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
  race(a,far)
  const deck=a.finish()
  const z=id==='ac40'?131:id==='sniper'?98:108
  for(const s of [-1,1]){
    const f=forge(far,s)
    bracket(f,axis*1000,z,far)
    if(s<0)rangefinder(f,axis*1000,z,far)
    else feed(f,axis*1000,z,id,far)
    deck.add(f.finish())
  }
  return {deck,ring:.467,rise:.246,axis,
    depression:c=>.328-.12*Math.max(0,-c)**6,
    fit:()=>({length,breadth,guard:guards(id,far)})}
}
