import * as T from 'three'
import { forge, mountLeg } from './walkingPress.ts'

// A narrow rail carriage. The rear-set hocks keep the entire area under
// the forward trunnions clear, even at maximum depression. Each long heel
// takes the backward impulse while the split forefoot stays planted.
export function lanceLegs(far:boolean) {
  const gear=new T.Group()
  const keel=forge(far,1)
  keel.cast('steel',[-261,-91,42,49],[-138,-142,78,108],
    [14,-155,71,202],[157,-124,49,164],[251,-74,15,74])
  keel.cast('armor',[39,-87,-12,139],[127,-126,-31,116],[204,-114,6,99],[262,-72,-11,76])
  keel.turn('steel',[0,-77,-286],[0,-77,286],96,96,34)
  if(!far) {
    for(let j=0;j<6;j++)keel.turn('steel',[242,-81+j*10,-61],[244,-81+j*10,61],4,5,8)
  }
  gear.add(keel.finish())
  for(const s of [-1,1]){
    const body=forge(far,s),leg=forge(far,s),shin=forge(far,s)
    const x=-291+s*27,y=-197,z=59
    const a=29+s*63,b=-429,c=68
    body.turn('recess',[0,-77,142],[0,-77,221],107,109,24)
    body.turn('steel',[0,-77,173],[0,-77,201],117,116,24)
    body.cast('steel',[-185,-126,-13,41,207],[-92,-94,24,97,224],
      [92,-106,14,91,212],[159,-101,-29,49,198])
    if(!far)body.piston([-171,-129,92],[-53,-121,204],23)
    body.pipe(11,[-169,-84,123],[-198,-126,134],[-174,-158,144],[-73,-151,178])
    gear.add(body.finish())

    // Forged upper spar and a pair of exposed accumulators below its
    // pulled-back armored hood. The keeper is concentric with the knee.
    leg.journal(0,0,0,88,104)
    leg.journal(x,y,z,86,97)
    leg.cast('steel',[x-76,y-19,y+47,47,z],[x+13,y-43,y+98,74,z],
      [-103,-117,42,94,21],[21,-53,65,74,4],[96,-4,32,51,-9])
    leg.sheet('armor',41,[x-97,z-11,z+39,y+41,y+33],[x-23,z-77,z+66,y+117,y+116],
      [-112,-63,116,48,26],[12,-77,87,71,65],[91,-47,41,37,32])
    leg.sheet('team',34,[x+55,-23,127,y+178,y+151],[x+119,-48,118,y+213,y+194])
    // The accumulator cowling hooks over the back of the hock. It
    // belongs to the upper link. Its lower scallop leaves the outer
    // forging of the shin free to pivot around the exposed sun shaft.
    leg.cast('steel',[x-123,y-27,y+29,37,z+28],[x-91,y-55,y+65,73,z+29],
      [x-14,y+53,y+119,84,z+12],[x+96,y+112,y+179,76,z+9])
    leg.sheet('armor',29,[x-118,z-23,z+78,y+39,y+22],
      [x-68,z-77,z+103,y+98,y+81],[x+14,z-79,z+87,y+151,y+129],
      [x+86,z-79,z+71,y+191,y+166])
    leg.panel('steel',z+87,23,[[x-117,y-23],[x-83,y-32],[x-64,y+39],
      [x-16,y+73],[x+67,y+66],[x+142,y+125],[x+118,y+171],
      [x+29,y+133],[x-76,y+74],[x-111,y+34]])
    if(!far)leg.panel('armor',z+109,14,[[x-89,y+45],[x-27,y+82],[x+62,y+81],
      [x+101,y+113],[x+46,y+132],[x-42,y+95]])
    leg.piston([-38,31,71],[x+32,y+29,z+74],21)
    for(const d of [-49,49])leg.piston([47,-71,d],[x+43,y-33,z+d],26)
    leg.turn('steel',[-19,-65,-87],[-19,-65,89],32,32,17)
    if(!far) {
      leg.pipe(8,[-17,-55,92],[-79,-91,111],[x+119,y+8,z+41],[x+21,y+39,z+77])
      leg.pipe(7,[-28,61,42],[-126,28,98],[x-6,y+102,z+64],[x-50,y+45,z+73])
      leg.pipe(7,[x-103,y-15,z+76],[x-113,y+32,z+91],[x-78,y+71,z+112],
        [x-19,y+112,z+122],[x+51,y+142,z+97])
      leg.turn('steel',[x-108,y-3,z+98],[x-108,y-3,z+119],21,17,18)
      leg.bolt(x-108,y-3,z+119,8,true)
      leg.bolt(x+16,y+98,z+122,6,true)
      leg.bolt(x+74,y+111,z+122,6,true)
      leg.turn('steel',[x+96,y+122,z+97],[x+169,y+161,z+65],11,13)
      leg.turn('trim',[x+128,y+138,z+82],[x+197,y+182,z+41],6,6)
    }
    shin.journal(a,b,c,56,77)
    // A through-slot between the two slung cylinders exposes the
    // chromed return rods and leaves the heel jack free to compress.
    const r=x+(a-x)*.52,t=y+(b-y)*.52
    for(const d of [-1,1]){
      const q=d*51
      shin.piston([a-19,b+33,c+q],[x+54,y+17,z+q],21)
      shin.turn('steel',[x-24,y-52,z+q],[a-11,b-13,c+q],18,17)
      if(!far) {
        shin.turn('steel',[x-21,y-41,z+q-24],[x-21,y-41,z+q+24],22,24,17)
        shin.turn('steel',[a-24,b+33,c+q-31],[a-24,b+33,c+q+36],27,28,17)
      }
    }
    shin.cast('steel',[x-42,y-62,y+17,62,z],[r-44,t-37,t+21,83,z],[a+68,b-39,b+21,62,c])
    shin.cast('armor',[r-97,t-39,t+43,37,z],[r-14,t-64,t+59,82,z],
      [r+74,t-88,t+16,76,c],[a+87,b-31,b+19,34,c])
    shin.sheet('steel',31,[r-19,z-66,z+72,t+73,t+68],[r+36,z-84,z+77,t+58,t+46],
      [a+88,c-43,c+43,b+22,b+14])
    shin.piston([x+72,y-93,z],[a-94,b-11,c],15)
    shin.turn('steel',[a-94,b-11,c-51],[a-94,b-11,c+51],20,20)
    shin.cast('steel',[a-111,b-18,b-3,37,c],[a-68,b-24,b+35,48,c],[a-21,b-12,b+26,58,c])
    // Replaceable gaiter and its two side runners expose a narrow strip
    // of the shin's cooling circuit instead of a flat outer face.
    if(!far)shin.sheet('recess',18,[r-1,z-58,z+57,t+71,t+67],
      [r+58,z-61,z+62,t+49,t+42],[a+34,c-39,c+38,b+54,b+48])
    shin.sheet('armor',21,[r+9,z-49,z+46,t+78,t+72],
      [r+44,z-51,z+52,t+65,t+61],[a+12,c-31,c+31,b+71,b+63])
    if(!far)for(const d of [-1,1]){
      const q=d*68
      shin.turn('steel',[r+21,t+41,z+q],[a+51,b+34,c+q*.66],7,8)
      shin.turn('steel',[r+26,t+48,z+q],[r+49,t+46,z+q],12,9)
      shin.bolt(r+41,t+55,z+q,5)
    }
    // Fork around the lower half of the axle. Wrap the outboard blade
    // into the ankle jack instead of scaling up the flat centre gaiter.
    shin.panel('steel',z+63,34,[[x-66,y-52],[x-16,y-94],[r-8,t-63],
      [a+4,b-19],[a+31,b+39],[r+31,t+22],[x+84,y+19],
      [x+61,y-31],[x+13,y-63],[x-36,y-55]])
    if(!far)shin.panel('recess',z+96,10,[[x-33,y-78],[r-5,t-56],[a-26,b-16],
      [a-4,b+26],[r+21,t+8],[x+78,y-21],[x+63,y-67],[x+1,y-84]])
    shin.panel('armor',z+104,13,[[x+25,y-98],[r-4,t-45],[a-53,b-4],
      [a-26,b+51],[r+25,t-3],[x+84,y-52],[x+72,y-77]])
    if(!far){
      shin.turn('steel',[x+35,y-66,z+82],[x+35,y-66,z+129],23,24,18)
      shin.piston([x+35,y-66,z+124],[a-29,b+38,c+95],14)
      shin.turn('steel',[a-29,b+38,c+53],[a-29,b+38,c+112],19,18,16)
      shin.bolt(x+35,y-66,z+128,10,true)
      shin.bolt(a-29,b+38,c+111,8,true)
      shin.turn('steel',[x+11,y-105,z+116],[a-72,b+3,c+106],9,10)
      shin.turn('steel',[r+31,t+17,z+83],[a+53,b+25,c+56],9,12)
      shin.pipe(8,[x+11,y-39,z+65],[r-74,t+11,z+103],[r+17,t-61,z+92],[a+7,b+16,c+56])
      shin.turn('trim',[r+14,t+43,c+61],[a+27,b+28,c+52],6,5,8)
      shin.bolt(a+29,b+28,c+52,7,true)
    }
    mountLeg(gear,'lance',far,s,[0,-77,252],[x,y,z],[a,b,c],106,leg.finish(),shin.finish())
  }
  return gear
}
