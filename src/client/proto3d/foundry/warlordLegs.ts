import * as T from 'three'
import { forge, mountLeg } from './walkingPress.ts'

// Compact assault frame. Forward armored knees, protected rear hamstrings
// and a high waist let the shoulders sweep above a raised knee guard.
export function warlordLegs(far:boolean){
  const gear=new T.Group()
  const body=forge(far,1)
  body.turn('steel',[0,-137,0],[0,0,0],122,158,32)
  body.turn('recess',[0,-52,0],[0,-19,0],174,174,32)
  body.turn('steel',[0,-27,0],[0,-8,0],182,173,32)
  body.cast('steel',[-151,-151,-71,83],[-77,-211,-31,167],
    [62,-222,-41,186],[134,-166,-66,122],[167,-123,-94,51])
  body.cast('armor',[49,-181,-72,107],[109,-196,-68,106],
    [158,-167,-59,62],[193,-127,-87,29])
  if(!far) {
    body.turn('steel',[-111,-112,-77],[-111,-112,77],75,75,22)
    body.turn('steel',[127,-155,-59],[127,-155,59],16,16)
  }
  gear.add(body.finish())
  for(const s of [-1,1]){
    const pelvis=forge(far,s),thigh=forge(far,s),shin=forge(far,s)
    const hip=271, h=-126
    const x=239+s*13,y=-287,z=88
    const a=-38+s*36,b=-604,c=136
    pelvis.turn('steel',[0,h,86],[0,h,hip],94,82,22)
    pelvis.turn('recess',[0,h,134],[0,h,201],106,98,22)
    pelvis.turn('steel',[0,h,146],[0,h,173],109,109,20)
    pelvis.piston([95,-92,61],[27,-119,231],19)
    pelvis.pipe(11,[-81,-68,72],[-144,-101,109],[-148,-154,182],[-71,-186,217])
    // Raised guard with a gap behind the chin for the waist bearing.
    pelvis.cast('steel',[-153,-115,-68,38,184],[-73,-158,-37,79,206],
      [27,-112,-19,83,221],[112,-124,-51,49,193])
    pelvis.sheet('armor',36,[-157,134,229,-52,-81],[-96,127,288,-18,-53],
      [25,141,318,-12,-33],[98,138,273,-37,-62])
    gear.add(pelvis.finish())
    thigh.journal(0,0,0,92,101)
    thigh.journal(x,y,z,89,108)
    thigh.turn('steel',[0,0,0],[x,y,z],71,67,18)
    // Deep tapered leg spar with a floating nose plate over the joint.
    thigh.cast('steel',[-48,-87,24,72,12],[39,-149,42,91,16],
      [112,-247,-29,94,47],[x-42,y-54,y+151,92,z-14],[x+42,y-57,y+69,85,z])
    thigh.sheet('armor',63,[-29,-69,104,32,14],[83,-57,139,14,-11],
      [134,-43,151,-34,-62],[x-15,z-79,z+96,y+163,y+139])
    thigh.sheet('team',23,[65,-61,133,21,1],[108,-49,144,-10,-29])
    thigh.sheet('steel',47,[x-52,z-71,z+111,y+143,y+128],[x+56,z-114,z+122,y+141,y+106],
      [x+110,z-73,z+93,y+79,y+41],[x+141,z-55,z+57,y-17,y-41])
    thigh.sheet('armor',42,[x-42,z-65,z+107,y+157,y+136],[x+49,z-117,z+114,y+158,y+126],
      [x+101,z-86,z+98,y+111,y+74],[x+129,z-68,z+75,y+32,y+8])
    thigh.cast('armor',[x+77,y-54,y+43,78,z],[x+124,y-95,y+77,71,z],
      [x+147,y-67,y+45,62,z],[x+153,y-19,y+17,48,z])
    thigh.sheet('steel',27,[79,-45,102,23,6],[128,-25,118,-22,-48],[191,-9,128,-72,-104])
    thigh.sheet('recess',19,[99,-42,96,11,-6],[173,-12,114,-53,-86])
    thigh.sheet('armor',13,[101,2,89,6,-3],[139,22,98,-23,-45],[164,34,103,-45,-69])
    thigh.sheet('steel',26,[x+32,z-63,z+53,y+172,y+155],
      [x+97,z-64,z+49,y+132,y+101],[x+128,z-51,z+43,y+47,y+26])
    thigh.sheet('armor',17,[x+46,z-51,z+42,y+171,y+161],
      [x+93,z-53,z+38,y+142,y+116],[x+114,z-36,z+31,y+89,y+69])
    thigh.cast('steel',[x+116,y-49,y+42,46,z],[x+146,y-43,y+21,48,z],[x+158,y-14,y+9,33,z])
    thigh.piston([23,-9,110],[x-35,y+28,z+99],24)
    thigh.piston([-49,-44,17],[x-92,y,z-38],28)
    if(!far) {
      thigh.turn('steel',[x+73,y+155,z-71],[x+73,y+132,z+72],6,6,10)
      for(const dz of [-51,51])thigh.bolt(x+58,y+162-dz*.14,z+dz,7)
      thigh.pipe(6,[34,-11,96],[87,-14,112],[154,-66,116],[188,-91,138],[201,-114,143])
      thigh.pipe(8,[-68,-51,57],[7,-102,95],[83,-144,137],[174,-219,z+67],[x-32,y+44,z+62])
      thigh.turn('steel',[65,-46,107],[75,-51,148],22,22)
      thigh.bolt(75,-51,148,11,true)
      for(const u of [x-19,x+35])thigh.bolt(u,y+135,z+82)
      for(const dz of [-41,41])thigh.turn('steel',[x+131,y-31,z+dz],[x+146,y+6,z+dz],9,9,8)
    }
    // Side-by-side link and piston assemblies wind back below the knee.
    // Keep daylight behind the thin shin plate at maximum compression.
    shin.journal(a,b,c,77,104)
    shin.turn('steel',[x,y,z],[a,b,c],54,49,20)
    for(const d of [-1,1]) {
      const v=d*55
      shin.piston([x-42,y-8,z+v],[a-11,b+29,c+v],22)
      shin.turn('steel',[x+24,y-42,z+v],[a+31,b-9,c+v],14,12,10)
      if(!far){
        shin.turn('steel',[x-47,y-14,z+v-26],[x-47,y-14,z+v+26],23,23,14)
        shin.turn('steel',[a-10,b+31,c+v-24],[a-10,b+31,c+v+24],21,21,14)
      }
    }
    const j=a+(x-a)*.46,k=b+(y-b)*.46
    shin.cast('steel',[a-49,b-14,b+46,52,c],[a+43,b-47,b+71,85,c],
      [j+58,k-86,k+14,86,c-13],[x+64,y-73,y-16,62,z])
    shin.cast('armor',[a+43,b-41,b+39,78,c],[j,k-93,k-11,87,c-9],
      [j+90,k-27,k+21,84,c-13],[x+52,y-95,y-51,65,z])
    shin.cast('team',[j+8,k-91,k-26,89,c-9],[j+41,k-68,k-15,91,c-11])
    // A swept calf runs from the ankle cap to the back of the knee.
    // Two bolted outer guards leave an open throat for the return ram.
    shin.cast('steel',[a-73,b+17,b+59,49,c],[a-43,b-7,b+120,78,c],
      [j-53,k-37,k+121,102,c-9],[j+16,k+42,k+174,94,z+10],[x-29,y-111,y-33,66,z])
    shin.cast('armor',[a-83,b+41,b+66,27,c+47],[a-41,b+19,b+123,42,c+74],
      [j-67,k-36,k+75,47,c+78],[j-32,k+47,k+124,42,c+57],[j+8,k+97,k+137,23,c+41])
    shin.cast('steel',[j-46,k-61,k+12,38,c+73],[j+3,k-64,k+64,42,c+72],
      [j+72,k-41,k+109,37,z+96],[x+18,y-63,y+23,44,z+72])
    shin.cast('armor',[j-28,k-56,k-14,39,c+76],[j+25,k-66,k+29,48,c+80],
      [j+106,k-14,k+106,39,z+108],[x+58,y-42,y+17,26,z+86])
    shin.cast('armor',[a-66,b-1,b+66,49,c],[a-28,b-31,b+91,96,c],
      [a+87,b-27,b+66,106,c],[j+44,k-99,k-12,78,c-13])
    shin.piston([a-21,b+58,c+113],[j+49,k+97,z+125],18)
    if(!far) {
      for(const dz of [-36,36]){
        shin.turn('steel',[a-67,b+53,c+dz],[j+6,k+96,c+dz],14,13,12)
        shin.turn('trim',[j-8,k+73,c+dz],[j+49,k+134,z+dz],10,9,10)
      }
      for(const f of [.22,.4,.71]){
        const u=j+25+81*f,v=k-41+58*f
        shin.bolt(u,v,c+130-f*32,6,true)
      }
      shin.cast('recess',[j-18,k-17,k,13,c+110],[j+7,k-1,k+18,14,c+107],
        [j+19,k+12,k+26,9,c+102])
      shin.pipe(7,[x-15,y-33,z+84],[x-92,y-84,z+111],[j-3,k+16,c+79],[a+28,b+32,c+79])
      shin.piston([x-88,y-27,z-8],[a-46,b+27,c],19)
      shin.turn('steel',[a+18,b+27,c+76],[j+45,k-42,c+78],9,9)
      shin.bolt(j+41,k-41,c+82,7,true)
    }
    mountLeg(gear,'warlord',far,s,[0,h,hip],[x,y,z],[a,b,c],119,thigh.finish(),shin.finish())
  }
  return gear
}
