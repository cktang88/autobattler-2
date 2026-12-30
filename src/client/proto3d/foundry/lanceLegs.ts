import * as T from 'three'
import { mountLeg } from './walkingPress.ts'
import { mantleForge, toeGuard } from './mantleForge.ts'

// A long recoil leg with the hock behind the hip. The diagonal compressor
// and tension strap stay on opposite faces of the lower forging, leaving
// the space under the rifle open for crossing fire.
export function lanceLegs(far:boolean){
  const gear=new T.Group()
  const keel=mantleForge(far)
  keel.press('steel',[-153,-79,11,51],[-85,-124,104,109],[-39,-83,117,95],[12,-68,74,67])
  keel.turn('steel',[0,-58,-187],[0,-58,187],66,66,23)
  keel.cast('armor',[3,-94,1,67],[83,-126,-2,81],[148,-102,-37,49],[167,-61,-39,33])
  keel.cast('recess',[117,-77,-48,58],[157,-68,-34,41],[172,-49,-32,31])
  keel.cast('steel',[-154,-97,-12,79],[-101,-145,24,108],[-34,-108,11,84])
  if(!far)keel.vent(-95,12,0,74,99)
  gear.add(keel.finish())
  for(const s of [-1,1]){
    const hip=mantleForge(far,s),thigh=mantleForge(far,s),shin=mantleForge(far,s)
    const x=-226+s*26,y=-396,z=67
    const a=47+s*57,b=-893,c=104
    hip.turn('steel',[0,-58,75],[0,-58,141],88,81,24)
    hip.turn('recess',[0,-58,93],[0,-58,123],92,92,24)
    hip.turn('trim',[0,-58,122],[0,-58,130],86,85,24)
    hip.piston([-57,-8,67],[-141,-78,152],18)
    hip.pipe(8,[-41,-4,61],[-118,-23,106],[-152,-78,129],[-93,-93,159])
    gear.add(hip.finish())

    thigh.journal(0,0,0,82,64)
    thigh.journal(x,y,z,81,82)
    thigh.press('steel',[y-9,x-38,x+41,51,z],[y+71,x-44,x+74,69,z-9],
      [-202,-168,-29,61,29],[-69,-98,39,65,8],[34,-46,32,38])
    // The forward cuirass curls over the knee line. Its ridge follows
    // the tensile member, with both charging bottles left in shadow.
    thigh.press('steel',[-295,-153,-58,40,51],[-169,-137,57,88,21],[-88,-87,98,73,8],[-37,-4,79,43])
    thigh.press('armor',[-263,-112,-34,45,48],[-191,-94,39,80,32,13],
      [-122,-38,114,92,19,23],[-71,12,136,89,12,11],[-9,36,108,68,0],[26,43,68,42])
    thigh.panel('steel',87,24,[[-138,-208],[-81,-228],[74,-121],[97,-74],[61,-54],[-28,-88]])
    thigh.panel('armor',108,12,[[-99,-186],[-44,-199],[93,-89],[63,-63],[-26,-99]])
    thigh.panel('team',118,7,[[-68,-189],[-37,-193],[19,-147],[2,-118]])
    for(const d of [-1,1]){
      thigh.piston([-78,-23,d*49],[x-22,y+58,z+d*47],26)
      thigh.piston([13,-119,d*62],[x+67,y+22,z+d*67],17)
    }
    thigh.press('steel',[y-81,x-76,x+14,61,z],[y-38,x-122,x+4,85,z],[y+78,x-123,x+54,78,z],[y+129,x-79,x+33,46,z])
    thigh.press('armor',[y-72,x-92,x-51,54,z],[y+17,x-151,x-74,79,z],
      [y+112,x-138,x-31,81,z],[y+174,x-59,x+24,61,z-22])
    thigh.cast('steel',[x-143,y+34,y+98,54,z],[x-103,y+21,y+129,67,z],[x-70,y+66,y+127,41,z])
    if(!far){
      thigh.turn('steel',[-54,-136,103],[-54,-136,137],16,14,18)
      thigh.bolt(-54,-136,137,6,true)
      thigh.pipe(10,[-13,-51,69],[-108,-111,111],[-153,-234,101],[x-81,y+129,z+68],[x-84,y+41,z+47])
      thigh.pipe(7,[53,-87,79],[-67,-185,111],[x+57,y+119,z+91],[x+61,y+38,z+67])
      thigh.turn('steel',[x-77,y+121,z-83],[x-77,y+121,z+92],14,15,16)
      thigh.bolt(x-77,y+121,z+92,8,true)
      for(let j=0;j<4;j++){
        const r=y+16*j
        thigh.turn('steel',[x-152,r,z-43],[x-152,r,z+43],4,4,8)
      }
    }

    const m=(x+a)*.5,n=(b+y)*.5,q=(c+z)*.5
    shin.journal(a,b,c,59,77)
    shin.press('steel',[b-17,a-27,a+25,44,c],[b+74,a-88,a+34,62,c],
      [n,m-51,m+43,56,q],[y-57,x-25,x+88,59,z],[y+3,x-17,x+43,33,z])
    // The open aft side is real negative space down to the toe actuator.
    // The wide cap at its root belongs to the shin and clears the hock.
    for(const d of [-1,1]){
      shin.piston([x+47,y-18,z+d*62],[a+49,b+29,c+d*57],19)
      shin.piston([x-62,y-44,z+d*51],[a-93,b+16,c+d*38],24)
      shin.turn('steel',[x-36,y-44,z+d*29],[x-59,y-75,z+d*53],34,29,15)
    }
    shin.press('steel',[n-48,m+14,m+99,45,q],[n+67,m-61,m+57,76,q],[y-111,x-26,x+146,92,z],[y-36,x+8,x+83,53,z])
    shin.press('armor',[n-43,m+42,m+126,41,q],[n+21,m+5,m+101,64,q],
      [y-146,x+16,x+159,86,z,22],[y-68,x+44,x+125,71,z,14],[y-33,x+38,x+64,38,z])
    shin.press('armor',[b+26,a-23,a+67,71,c],[b+93,a-84,a+81,82,c,13],
      [b+205,a-101,a+22,57,q],[n-2,m-37,m+31,41,q])
    shin.press('steel',[b-61,a-79,a+78,63,c],[b+8,a-91,a+118,77,c],[b+57,a-72,a+32,59,c])
    shin.press('armor',[b-42,a+28,a+143,83,c],[b-3,a+14,a+121,91,c,17],[b+39,a+8,a+81,71,c])
    shin.press('armor',[b-31,a-136,a-41,61,c],[b+12,a-124,a-51,68,c],[b+53,a-85,a-46,43,c])
    if(!far){
      shin.panel('steel',q+74,14,[[m-31,n+44],[m+34,n+36],[x+136,y-133],[x+66,y-82],[x+43,y-121]])
      shin.pipe(7,[x+37,y-49,z+63],[x+73,y-138,z+96],[m-37,n-39,q+67],[a-38,b+83,c+91],[a+24,b+34,c+73])
      shin.pipe(8,[x-66,y-36,z+29],[x-73,y-86,z+81],[m-94,n+28,q+51],[a-65,b+58,c+67])
      shin.bolt(x+104,y-134,q+90,7,true)
      shin.bolt(m+7,n+59,q+91,6,true)
      for(const d of [-45,45]){
        shin.piston([a-9,b+108,c+d],[a+80,b-21,c+d],15)
        shin.turn('steel',[a+33,b+83,c+d],[a+27,b+136,c+d],11,10)
      }
    }
    const shoe=mountLeg(gear,'lance',far,s,[0,-58,163],[x,y,z],[a,b,c],117,thigh.finish(),shin.finish())
    shoe.add(toeGuard(far,s,false,[a,b,c]))
  }
  return gear
}
