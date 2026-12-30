import * as T from 'three'
import { forge } from './walkingPress.ts'

// Four identical pin standards, two different presses. The rear legs
// run further aft, with a broad heel for braking. The front legs sweep
// laterally, leaving the chin weapons an open corridor between them.
function shoe(far:boolean,x:number,y:number,front:boolean){
  const hub=forge(far,1),{cast,turn}=hub
  const reach=front?111:119
  hub.journal(x,y,0,42,66)
  turn('steel',[x,y,-79],[x,y,-62],29,33,19)
  cast('steel',[x-76,y-63,y-32,31],[x-44,y-61,y+16,64],[x+15,y-63,y+8,61],
    [x+49,y-58,y-33,36])
  cast('rubber',[x-97,y-83,y-58,58],[x-56,y-83,y-54,74],[x-3,y-83,y-57,68])
  cast('steel',[x-101,y-68,y-52,58],[x-49,y-67,y-29,76],[x-6,y-67,y-42,68])
  const group=hub.finish()
  for(const z of [-1,1]){
    const tip=forge(far,z),{cast,turn,sheet}=tip
    // Separated elastomer wedges bear the load. The transverse pin
    // has a steel stop on each cheek of the shoe, above the ground.
    const s=front?48:49
    cast('rubber',[x-6,y-83,y-63,23,s],[x+41,y-83,y-49,37,s],
      [x+reach-8,y-83,y-61,32,s],[x+reach,y-72,y-62,21,s])
    cast('steel',[x-32,y-59,y-31,19,s],[x+13,y-65,y-9,31,s],
      [x+57,y-67,y-27,38,s],[x+reach,y-66,y-51,23,s])
    sheet('armor',13,[x+17,s-26,s+23,y-7,y-15],[x+49,s-34,s+39,y-17,y-23],
      [x+reach-11,s-27,s+28,y-36,y-46],[x+reach+1,s-19,s+17,y-52,y-51])
    if(!far) {
      tip.piston([x-86,y-51,s+13],[x-29,y+2,s+10],11)
      turn('steel',[x-85,y-45,s-4],[x-85,y-45,s+23],15,14)
      tip.bolt(x-85,y-45,s+22,7,true)
      tip.pipe(4,[x-38,y-28,s+19],[x-6,y-45,s+19],[x+21,y-43,s+38],[x+40,y-29,s+34])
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

// All dimensions are thousandths of the hip span. The rising inboard
// part and the long return link turn about the same transverse axle.
function limb(far:boolean,front:boolean) {
  const upper=forge(far,1), lower=forge(far,1)
  const x=front?345:367,y=front?95:117
  const a=front?517:557,b=-516
  const flank=[-1,1]
  upper.turn('steel',[0,0,-86],[0,0,86],56,56,far?8:22)
  upper.journal(x,y,0,69,94)
  upper.turn('recess',[x,y,-101],[x,y,-68],61,64,22)
  upper.turn('steel',[x,y,-106],[x,y,-95],41,47,20)
  upper.cast('steel',[-17,-61,43,59],[66,-81,36,74],[134,-59,55,58],
    [x-107,y-141,y-25,61],[x-28,y-54,y+30,63],[x+24,y-42,y+33,46])
  // The raised shear caps follow the load path. Keep a strip of the
  // dark lower chord visible below the cast magnesium cladding.
  upper.cast('armor',[29,-58,46,73],[103,-31,69,67],[168,1,94,59],
    [x-84,y-61,y+43,63],[x-14,y-31,y+69,73],[x+36,y-29,y+34,57])
  upper.sheet('steel',27,[39,-73,74,29,22],[125,-65,69,79,68],
    [x-82,-68,70,y+49,y+31],[x-13,-79,79,y+83,y+62],[x+68,-52,49,y+11,y-8])
  upper.sheet('armor',22,[52,-52,59,52,46],[134,-58,63,96,82],
    [x-108,-71,72,y+37,y+18],[x-62,-69,69,y+63,y+48])
  upper.sheet('armor',22,[x-57,-73,71,y+66,y+49],[x+1,-81,83,y+83,y+62],
    [x+49,-65,72,y+61,y+39],[x+84,-41,46,y+15,y+5])
  if(front)upper.sheet('team',10,[x-99,-72,73,y+45,y+25],[x-71,-70,71,y+62,y+45])
  else upper.sheet('team',10,[108,-59,59,86,73],[147,-59,62,104,93])
  // Longitudinal inspection wells break the knuckle cover where a
  // mechanic can reach both shims without opening the hydraulic line.
  upper.sheet('steel',22,[x-56,-41,37,y+72,y+69],
    [x-4,-61,53,y+94,y+88],[x+56,-46,48,y+61,y+47])
  upper.sheet('recess',14,[x-31,-31,38,y+86,y+79],
    [x+1,-38,44,y+102,y+95],[x+36,-27,34,y+83,y+79])
  if(!far){
    for(const d of [-17,-1,16,32]){
      const h=y+104-Math.abs(d)*.56
      upper.turn('steel',[x+d,h,-29],[x+d+4,h-5,36],5,5,8)
    }
    for(const s of [-1,1]){
      upper.turn('steel',[177,84,s*39],[x-109,y+24,s*52],8,7,10)
      upper.bolt(x-17,y+86,s*54,6)
    }
  }
  // A loaded pivot and the two triangular webs above the ram trunnion.
  const ca=x-168,cy=y-182
  upper.turn('recess',[ca,cy,-74],[ca,cy,74],39,39,21)
  upper.turn('steel',[ca,cy,-79],[ca,cy,79],28,28,21)
  for(const d of flank){
    const z=d*61
    upper.cast('steel',[60,-57,9,17,z],[ca-31,cy-26,cy+65,18,z],
      [ca+27,cy-29,cy+72,13,z],[x-52,y-88,y-19,22,z*.91])
    upper.piston([ca,cy,z],[x-21,y-22,z*1.36],16)
    if(!far) {
      upper.pipe(7,[11,-28,z],[94,13,z*1.23],[171,49,z*1.14],
        [x-74,y-8,z*1.25],[x-22,y+22,z*1.34])
      upper.pipe(6,[58,-39,z],[111,-43,z*1.18],[ca-31,cy-18,z*1.25],[ca,cy,z*1.25])
      upper.turn('steel',[x-57,y+1,z],[x-41,y+34,z*1.18],21,17)
      upper.turn('trim',[x-25,y+63,z*.48],[x+18,y+67,z*.48],6,6,9)
    }
  }
  // A sparse knee cover and a fork sharing the landing pin. The curved
  // forearms project clear of the ankles beneath them. Their taper is
  // reversed on the trailing pair, set up to brake a heavy load.
  const bend=front?23:18,u=a+bend,v=b+214
  lower.cast('steel',[x-29,y-52,y+31,47],[x+25,y-134,y+39,72],
    [x+84,y-259,y-41,52],[u-27,v-8,y-195,46],[u+15,v+22,v+149,28])
  lower.cast('steel',[a-31,b-19,b+56,31],[a+21,b-31,v+14,34],
    [u+31,v+24,v+105,36],[u+39,v+76,v+94,27])
  lower.sheet('armor',26,[x+6,-63,62,y+42,y+27],[x+52,-65,67,y+31,y+16],
    [x+121,-46,47,y-64,y-92],[u+8,-32,37,v+186,v+154])
  lower.sheet('armor',31,[x+77,-59,63,y-60,y-88],[x+125,-57,53,y-124,y-151],
    [u+21,-43,49,v+126,v+96],[u+48,-26,33,v+62,v+44])
  lower.turn('steel',[a,b,-53],[a,b,53],32,32,22)
  const cb=a+5,cc=b+262
  lower.turn('steel',[cb,cc,-61],[cb,cc,61],42,42,20)
  lower.turn('recess',[cb,cc,-65],[cb,cc,65],28,28,18)
  for(const d of flank){
    const z=d*53
    lower.piston([x+4,y-63,z],[a+2,b+61,z*.67],24)
    lower.turn('steel',[a-6,b+22,z*.64],[a-23,b+139,z*.73],21,18,16)
    if(!far){
      lower.pipe(8,[x+61,y-25,z],[x+99,y-133,z*1.32],[u-7,v+109,z*1.11],
        [u-18,v-92,z*1.01],[cb,cc,z*.95])
      lower.pipe(6,[x+9,y-11,z],[x+8,y-96,z*1.4],[x+67,y-241,z*1.29],[a-36,b+327,z*.95],[cb,cc,z*.91])
    }
  }
  // Tie rods and a shroud around the rolling ankle. The rear foot has
  // an offset damper, biased for traction as the body decelerates.
  lower.cast('armor',[a-28,b+37,b+102,24],[a-11,b+21,b+146,42],
    [a+26,b+13,b+169,51],[u+18,b+67,b+221,39],[u+26,b+158,b+196,28])
  lower.cast('steel',[a-33,b+13,b+48,26],[a-17,b+33,b+123,37],
    [cb+22,b+89,cc+19,48],[u+15,b+89,cc+32,30])
  lower.cast('armor',[a+21,b+56,b+158,38],[a+48,b+43,b+192,49],
    [u+42,b+161,b+235,38],[u+52,b+183,b+227,21])
  if(!far) {
    for(const d of flank){
      const z=d*48
      lower.turn('steel',[a+31,b+59,z],[cb+38,cc-57,z],12,15)
      lower.turn('steel',[cb,cc,z],[cb,cc,z*1.44],24,19)
      lower.turn('trim',[cb,cc,z*1.43],[cb,cc,z*1.5],10,10,8)
      lower.pipe(6,[a+36,b+62,z],[a+21,b+131,z],[cb,cc-14,z*1.25])
    }
  }
  const leg=upper.finish(),shin=lower.finish()
  leg.name='limb'
  shin.name='shin'
  leg.userData.knee=new T.Vector3(x*.001,y*.001,0)
  leg.userData.ankle=new T.Vector3(a*.001,b*.001,0)
  leg.userData.hydraulic=[new T.Vector3(ca*.001,cy*.001,0),new T.Vector3(cb*.001,cc*.001,0)]
  leg.add(shin,shoe(far,a,b,front))
  return leg
}

type Bake=(name:string,src:T.Group,dst:T.Group)=>void
type Stride=(x:number,y:number,z:number)=>void

// Both ends swivel. Solve only after IK so the ram travels inside the
// cylinder, without scaling either the barrel or the polished rod.
export function driveWeaverKnee(hip:T.Group,shin:T.Group,base:T.Group,
    [a,b]:[T.Vector3,T.Vector3],stride:Stride,bake:Bake,index:number):Stride{
  const casing=new T.Group(),rod=new T.Group()
  const sleeve=forge(false,1),stem=forge(false,1)
  const length=b.distanceTo(a)*1000
  const head=length*.58
  sleeve.turn('steel',[0,0,0],[head,0,0],33,31,18)
  sleeve.turn('recess',[head-39,0,0],[head-11,0,0],34,32,19)
  sleeve.turn('brass',[head,0,0],[head+6,0,0],26,24,20)
  for(const x of [46,head-52,head-12]){
    sleeve.turn('steel',[x,0,0],[x+12,0,0],38,39,18)
  }
  for(const z of [-34,34]){
    sleeve.pipe(6,[34,0,z*.83],[62,0,z*1.2],[head-44,0,z*1.2],[head-27,0,z*.81])
  }
  stem.turn('trim',[-length*.7,0,0],[0,0,0],18,18,18)
  stem.turn('steel',[-68,0,0],[0,0,0],24,30,18)
  stem.turn('recess',[-49,0,0],[-40,0,0],27,27,17)
  casing.name='actuator'
  rod.name='ram'
  bake('cylinder'+index,sleeve.finish(),casing)
  bake('rod'+index,stem.finish(),rod)
  base.add(casing,rod)
  const axis=new T.Vector3(1,0,0),line=new T.Vector3()
  return (x,y,z)=>{
    stride(x,y,z)
    casing.position.copy(a).applyQuaternion(hip.quaternion).add(hip.position)
    rod.position.copy(b).applyQuaternion(shin.quaternion).add(shin.position)
    casing.quaternion.setFromUnitVectors(axis,line.subVectors(rod.position,casing.position).normalize())
    rod.quaternion.copy(casing.quaternion)
  }
}

export function weaverLegs(far:boolean) {
  const gear=new T.Group()
  for(const side of [-1,1])for(const front of [false,true]) {
    const hip=forge(far,side)
    const x=front?111:-171,z=front?158:152
    const leg=limb(far,front)
    leg.position.set(x*.001,0,z*.001*side)
    leg.rotation.y=-side*Math.acos(front?.532:-.732)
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
