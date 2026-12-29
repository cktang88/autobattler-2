import * as T from 'three'
import { forge } from './walkingPress.ts'

// Four identical pin standards, two different presses. The rear legs
// run further aft, with a broad heel for braking. The front legs sweep
// laterally, leaving the chin weapons an open corridor between them.
function shoe(far:boolean,x:number,y:number,front:boolean){
  const hub=forge(far,1),{cast,turn}=hub
  const reach=front?101:114
  hub.journal(x,y,0,42,66)
  turn('steel',[x,y,-79],[x,y,-62],29,33,19)
  cast('steel',[x-76,y-63,y-32,31],[x-44,y-61,y+16,64],[x+15,y-63,y+8,61],
    [x+49,y-58,y-33,36])
  cast('rubber',[x-84,y-83,y-58,42],[x-56,y-83,y-54,59],[x-3,y-83,y-57,53])
  cast('steel',[x-88,y-68,y-52,38],[x-49,y-67,y-29,62],[x-6,y-67,y-42,58])
  const group=hub.finish()
  for(const z of [-1,1]){
    const tip=forge(far,z),{cast,turn,sheet}=tip
    // Separated elastomer wedges bear the load. The transverse pin
    // has a steel stop on each cheek of the shoe, above the ground.
    const s=front?39:43
    cast('rubber',[x-6,y-83,y-63,23,s],[x+41,y-83,y-49,37,s],
      [x+reach-8,y-83,y-61,32,s],[x+reach,y-72,y-62,21,s])
    cast('steel',[x-32,y-59,y-31,19,s],[x+13,y-65,y-9,31,s],
      [x+57,y-67,y-27,38,s],[x+reach,y-66,y-51,23,s])
    sheet('armor',13,[x+17,s-26,s+23,y-7,y-15],[x+49,s-34,s+39,y-17,y-23],
      [x+reach-11,s-27,s+28,y-36,y-46],[x+reach+1,s-19,s+17,y-52,y-51])
    if(!far) {
      turn('steel',[x-53,y-39,s+20],[x-26,y-5,s+20],9,8)
      turn('steel',[x+39,y-35,s+29],[x+39,y-35,s+42],13,11)
      tip.bolt(x+39,y-35,s+41,6,true)
      for(const d of [34,62])turn('steel',[x+d,y-68,s-30],[x+d,y-64,s+32],4,5,7)
      tip.bolt(x+65,y-24,s,5)
    }
    group.add(tip.finish())
  }
  group.name='shoe'
  return group
}

function limb(far:boolean,front:boolean){
  const upper=forge(far,1),lower=forge(far,1)
  const x=front?287:291,y=front?34:44
  const a=front?504:541,b=-298
  // The first link runs beneath the bearing and rises into a broad
  // transverse pin. The exposed cylinders have room to fold below it.
  // This pin lives entirely inside the fixed hip bell. Only its
  // through-shaft can be seen as the upper link rocks outwards.
  upper.turn('steel',[0,0,-75],[0,0,75],57,57,16)
  upper.journal(x,y,0,62,88)
  upper.turn('steel',[x,y,-97],[x,y,-76],41,44,23)
  upper.cast('steel',[-36,-33,19,48],[14,-69,44,63],[132,-101,21,56],
    [239,-64,64,71],[x+23,y-65,y+29,69])
  upper.cast('armor',[4,-49,29,51],[82,-84,48,67],[165,-72,41,64],
    [237,-39,64,49],[x-9,y-54,y+43,58])
  upper.cast('steel',[101,-119,-57,57],[174,-129,-27,66],[257,-78,-9,54],[x-6,-32,12,33])
  if(!far)upper.turn('recess',[144,-69,-69],[144,-69,69],44,44,21)
  upper.turn('steel',[144,-69,-76],[144,-69,76],36,36,21)
  if(!far)upper.turn('steel',[144,-69,-79],[144,-69,79],22,22,16)
  upper.sheet('steel',27,[87,-61,59,41,23],[152,-72,81,42,30],[239,-76,89,76,62],
    [x-11,-68,77,y+44,y+37],[x+46,-56,54,y+12,y+2])
  upper.sheet('armor',29,[96,-49,46,43,39],[157,-72,69,54,49],[210,-69,76,79,64],
    [252,-64,77,106,87])
  upper.sheet('armor',32,[256,-66,79,110,89],[x-17,-82,81,y+66,y+54],
    [x+26,-61,61,y+55,y+40],[x+54,-46,41,y+22,y+4])
  if(front)upper.sheet('team',13,[219,-68,76,89,78],[248,-66,78,111,92])
  else upper.vent(197,73,0,79,68)
  upper.piston([154,-62,-74],[x-14,y-3,-79],19)
  upper.piston([152,-61,77],[x-12,y,82],17)
  if(!far){
    upper.pipe(7,[68,-47,61],[103,-76,76],[167,-99,78],[222,-63,79],[301,18,85])
    upper.pipe(9,[34,38,-19],[81,46,-59],[129,27,-80],[162,28,-73],[244,56,-66])
    upper.bolt(144,-69,80,9,true)
    for(const z of [-44,43])upper.bolt(x+11,y+53,z,6)
  }
  // Deep box spar and exposed compression ram. The knee guard and
  // its two brake covers belong to the shin and travel with it.
  lower.cast('steel',[x-53,y-38,y+23,59],[x+34,y-179,y+37,72],
    [a-52,b-16,y-142,55],[a+24,b-15,b+63,32])
  lower.cast('armor',[x-18,y-68,y+12,54],[x+53,y-149,y+27,69],
    [a-77,b+64,y-104,57],[a-31,b+45,b+151,42])
  if(!far)lower.piston([x-25,y-12,0],[a-21,b+6,0],31)
  lower.turn('steel',[a,b,-33],[a,b,33],32,36,18)
  const u=x+41,t=y-49,r=a-57,v=b+116
  lower.sheet('steel',38,[x-12,-44,51,y+46,y+13],[u,-77,74,t+69,t+55],
    [u+55,-74,67,t-9,t-23],[r+31,-48,52,v+38,v+8],[a+38,-26,27,b+52,b+43])
  lower.sheet('armor',24,[x+3,-46,41,y+38,y+14],[u-18,-59,61,t+66,t+58],
    [u+31,-67,67,t+53,t+34],[u+68,-65,49,t+1,t-31])
  lower.sheet('armor',35,[u+39,-56,59,t+12,t+2],[u+72,-67,56,t-2,t-25],
    [r+19,-56,49,v+77,v+56],[r+37,-51,43,v+18,v-6])
  lower.sheet('steel',21,[r+18,-46,49,v+22,v-22],[r+43,-44,47,v+6,v-19],
    [a+46,-23,29,b+43,b+28])
  if(front)lower.sheet('team',17,[u+48,-57,55,t+21,t+4],[u+65,-65,56,t+9,t-20])
  else lower.sheet('armor',21,[r+21,-46,43,v+31,v-4],[r+47,-38,49,v+7,v-17],
    [a+49,-23,31,b+48,b+42])
  for(const sign of [-1,1]){
    const z=sign*57
    lower.piston([x-46,y-32,z],[a-16,b+31,z*.7],17)
    if(!far)lower.turn('steel',[x+29,y-58,z],[a,b+6,z*.58],11,9)
    if(!far)lower.turn('steel',[a-26,b+35,z*.47],[a,b,z*.54],18,23)
    if(!far) {
      lower.pipe(6,[x+22,y-54,z],[x+48,y-76,z*1.4],[u+38,y-122,z*1.21],[r+1,v+58,z],[a+6,b+42,z*.56])
      lower.turn('steel',[u+23,t-77,z*.61],[u+23,t-77,z*1.34],17,15,14)
      lower.turn('recess',[u+23,t-77,z*1.32],[u+23,t-77,z*1.39],8,8)
      lower.turn('steel',[a,b+37,z*.77],[a,b+37,z*.97],12,12)
    }
  }
  // Separate the kneecap from the brake shoe below it. Carry a
  // short housing over the pin and exposed side dampers down the blade.
  lower.sheet('steel',31,[u+51,-47,52,t+10,t-13],[u+82,-55,52,t+3,t-22],
    [r+21,-48,42,v+70,v+55],[r+41,-34,35,v+22,v+6])
  lower.sheet('armor',19,[u+67,-41,34,t+9,t-2],[u+97,-38,36,t+1,t-14],
    [r+18,-34,25,v+85,v+74],[r+28,-29,25,v+49,v+32])
  lower.sheet('armor',18,[r+39,-38,34,v+21,v+8],[a+11,-42,39,v+5,v-17],
    [a+39,-33,31,b+43,b+31])
  if(!far){
    for(const s of [-1,1]){
      const z=s*57
      lower.turn('steel',[u+56,t-29,z],[r+24,v+33,z*.81],10,9)
      lower.turn('trim',[r+12,v+42,z*.79],[a+21,b+37,z*.62],7,7)
      lower.turn('steel',[r+13,v+46,z*.82],[r+23,v+27,z*.74],14,12)
      lower.turn('steel',[u+42,t-17,z*.87],[u+56,t-43,z*1.23],14,12)
      lower.bolt(u+26,t+23,z*.63,7)
    }
    upper.turn('steel',[216,49,-74],[216,63,72],12,9)
    upper.bolt(x-12,y+61,-32,6)
    upper.bolt(x-12,y+61,29,6)
  }
  const leg=upper.finish(),shin=lower.finish()
  leg.name='limb'
  shin.name='shin'
  leg.userData.knee=new T.Vector3(x*.001,y*.001,0)
  leg.userData.ankle=new T.Vector3(a*.001,b*.001,0)
  leg.add(shin,shoe(far,a,b,front))
  return leg
}

export function weaverLegs(far:boolean) {
  const gear=new T.Group()
  for(const side of [-1,1])for(const front of [false,true]) {
    const hip=forge(far,side)
    const x=front?139:-157,z=front?150:143
    const leg=limb(far,front)
    leg.position.set(x*.001,0,z*.001*side)
    leg.rotation.y=-side*Math.acos(front?.57:-.751)
    gear.add(leg)
    hip.turn('steel',[x,0,12],[x,0,z],76,71,24)
    hip.turn('recess',[x,-49,z],[x,38,z],86,95,28)
    hip.turn('steel',[x,22,z],[x,76,z],99,77,26)
    hip.cast('steel',[x-86,-37,24,34,z-33],[x-32,-63,64,63,z-11],[x+62,-54,46,44,z-21])
    if(!far)hip.piston([x*.37,-72,77],[x,-22,z+33],18)
    gear.add(hip.finish())
  }
  return gear
}
