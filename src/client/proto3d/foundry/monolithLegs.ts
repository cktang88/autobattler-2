import * as T from 'three'
import { forge, mountLeg } from './walkingPress.ts'

// Central armored keel and two forward folding links. The hip seals sit
// behind individual guards, with a deep slot separating them from the
// walking knee. Keep the long heel over unpainted, replaceable shoes.
export function monolithLegs(far:boolean) {
  const gear=new T.Group()
  const keel=forge(far,1)
  keel.cast('steel',[-314,-107,-3,102],[-187,-159,23,167],[-22,-183,31,188],
    [136,-139,33,171],[292,-91,-8,127])
  keel.cast('armor',[-298,-131,-72,87],[-175,-178,-79,141],
    [-17,-186,-106,151],[157,-168,-71,128],[277,-111,-51,82])
  keel.turn('steel',[0,-121,-282],[0,-121,282],94,94,28)
  keel.cast('recess',[173,-162,0,109],[276,-111,-34,103],[318,-101,-31,78])
  if(!far) {
    for(let j=0;j<6;j++){
      const y=-98+j*12
      keel.turn('steel',[322,y,-73],[322,y,73],5,5,7)
    }
    for(const z of [-76,76]){
      keel.turn('steel',[-324,-83,z],[-338,-78,z],28,31)
      keel.turn('recess',[-336,-78,z],[-344,-78,z],17,17)
    }
  }
  gear.add(keel.finish())
  for(const s of [-1,1]){
    const hip=forge(far,s),leg=forge(far,s),shin=forge(far,s)
    const x=197+s*23,y=-226,z=48
    const a=-19+s*56,b=-437,c=57
    hip.turn('recess',[0,-121,111],[0,-121,202],105,103,24)
    hip.turn('steel',[0,-121,134],[0,-121,165],113,108,24)
    hip.piston([-223,-56,99],[-66,-122,238],26)
    hip.cast('steel',[-262,-149,-37,58,205],[-177,-207,-23,83,229],
      [-73,-168,35,91,239],[41,-129,21,46,231])
    hip.cast('armor',[-251,-139,-62,44,241],[-193,-206,-91,57,271],
      [-111,-154,-42,63,273],[-71,-99,-21,42,265])
    hip.pipe(14,[-199,-84,174],[-212,-144,198],[-136,-183,177],[-43,-171,211])
    gear.add(hip.finish())

    // The flexor pack is on the inboard face to clear the projecting
    // knee armor. The exposed lateral piston controls the final reduction.
    leg.journal(0,0,0,97,106)
    leg.journal(x,y,z,78,121)
    leg.cast('steel',[-74,-67,38,54,12],[8,-176,81,93,8],[92,-223,0,96,23],
      [x+19,y-67,y+108,94,z],[x+85,y-34,y+48,73,z])
    leg.piston([-78,-33,-68],[x-67,y-53,z-71],25)
    leg.piston([38,17,96],[x-11,y+52,z+91],22)
    leg.cast('armor',[15,-74,24,39,97],[72,-151,-8,56,94],
      [x-57,y-11,y+162,63,z+52],[x+17,y-41,y+81,52,z+43])
    leg.sheet('steel',61,[46,-85,112,36,13],[x-46,-53,159,y+172,y+141],
      [x+67,-47,173,y+133,y+108],[x+139,-29,129,y+56,y+42])
    leg.sheet('armor',45,[54,-77,111,52,32],[x-22,-64,164,y+182,y+142],
      [x+41,-72,171,y+163,y+119],[x+102,-49,143,y+126,y+101])
    leg.sheet('team',15,[x+6,-68,173,y+184,y+141],[x+49,-66,172,y+166,y+133])
    // The knee shield straddles the bearing instead of hiding the hub.
    leg.cast('steel',[x+47,y-57,y+64,89,z],[x+67,y-85,y+106,116,z],
      [x+133,y-51,y+87,95,z],[x+158,y-32,y+39,71,z])
    leg.cast('armor',[x+63,y+41,y+152,105,z],[x+98,y+26,y+124,112,z],
      [x+153,y+13,y+67,91,z],[x+174,y+21,y+41,57,z])
    leg.cast('armor',[x+58,y-85,y-29,104,z],[x+95,y-96,y-9,113,z],
      [x+161,y-64,y-9,82,z],[x+169,y-37,y-17,61,z])
    leg.cast('recess',[x+122,y-28,y+41,96,z],[x+172,y-14,y+22,62,z])
    leg.panel('steel',z+99,21,[[x+7,y+102],[x+78,y+37],[x+148,y+12],[x+121,y+92],[x+2,y+152],[x-33,y+137]])
    leg.panel('armor',z+116,14,[[x+11,y+110],[x+61,y+63],[x+123,y+43],[x+107,y+92],[x+4,y+146],[x-12,y+137]])
    leg.cast('steel',[x+36,y-49,y+7,93,z],[x+71,y-65,y+13,121,z],[x+139,y-35,y+16,83,z])
    if(!far) {
      leg.turn('steel',[x+17,y+109,z+112],[x+17,y+109,z+138],22,21,16)
      leg.bolt(x+17,y+109,z+133,9,true)
      leg.pipe(6,[x+18,y+124,z+128],[x+46,y+93,z+134],[x+106,y+63,z+138],[x+138,y+18,z+94])
      for(const q of [-9,4,17])leg.turn('steel',[x+174,y+q,z-63],[x+174,y+q,z+63],5,4,8)
      leg.pipe(8,[22,-58,86],[51,-112,139],[x-51,y+18,z+91],[x+7,y+31,z+73])
      leg.turn('steel',[x+41,y+116,z-121],[x+41,y+108,z+117],9,11)
      for(const t of [-64,64])leg.bolt(x+38,y+147,z+t)
    }
    shin.journal(a,b,c,66,96)
    for(const d of [-1,1]){
      const q=d*63
      shin.piston([x-43,y-17,z+q],[a-17,b+13,c+q],24)
      shin.turn('steel',[x+24,y-44,z+q],[a+34,b-12,c+q],18,16,16)
    }
    const r=a+(x-a)*.52,t=b+(y-b)*.52
    shin.cast('steel',[a-51,b-28,b+46,48,c],[a+27,b-43,b+76,91,c],
      [r+53,t-106,t+22,103,c],[x+66,y-89,y-18,66,z])
    shin.cast('armor',[a+26,b-23,b+49,73,c],[r,t-109,t+18,98,c],
      [r+48,t-81,t+48,109,c],[x+52,y-104,y-56,76,z])
    shin.sheet('steel',33,[r-26,c-93,c+113,t-43,t-51],[r+49,c-106,c+100,t+25,t+13],
      [x+66,z-64,z+73,y-69,y-101])
    shin.sheet('armor',32,[r-16,c-98,c+101,t-44,t-52],[r+53,c-102,c+92,t+37,t+11],[x+73,z-56,z+67,y-63,y-87])
    if(!far){
      shin.pipe(9,[x-18,y-32,z+94],[r+21,t+33,c+121],[r-33,t-7,c+116],[a+5,b+29,c+81])
      shin.turn('steel',[x-24,y-88,z+87],[x-24,y-88,z+113],19,18,14)
      shin.bolt(x-24,y-88,z+112,9,true)
    }
    mountLeg(gear,'monolith',far,s,[0,-121,242],[x,y,z],[a,b,c],111,leg.finish(),shin.finish())
  }
  return gear
}
