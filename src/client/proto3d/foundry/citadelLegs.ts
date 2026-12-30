import * as T from 'three'
import {forge} from './walkingPress.ts'
import type {Point} from './hulls.ts'

/** The frame origin is in the hanging cab. All stations use the same
 * scale on every axis to keep circular journals round at every pose. */
export const citadelKeel=.506
const ankleHeight=.099
export const columns=[
  {x:125,y:167,z:352,knee:[152,-291,76],foot:[126,19]},
  {x:-228,y:178,z:317,knee:[147,-269,86],foot:[99,37]},
] as const

// Two pressure columns per leg, caged by a single outer thigh fairing.
// The front pair carries the capital rings. The rear pair has a shorter
// upper link, wider service opening and an accumulator on the back.
function thigh(far:boolean,side:number,fore:boolean,X:number,Y:number,Z:number){
  const f=forge(far,side),{cast,turn,panel,pipe,bolt}=f
  const at=(p:number,x:number,z:number):Point=>[X*p+x,Y*p,Z*p+z]
  f.journal(0,0,0,85,87)
  // Split hip cover. Its upper edge overlaps the bearing axially,
  // leaving a dark crescent over the knee actuator.
  panel('armor',91,15,[[-89,14],[-51,-49],[1,-69],[55,-51],[79,5],[63,55],
    [7,81],[-57,72],[-81,45]])
  panel('team',106,5,[[-56,-27],[1,-56],[38,-49],[69,-9],[26,55],[-24,65]])
  turn('steel',[0,0,108],[0,0,114],29,29,19)
  turn('recess',[0,0,111],[0,0,119],21,21,16)
  turn('steel',[0,0,114],[0,0,122],13,13,8)
  if(!far)for(const [u,v] of [[-65,11],[-42,48],[13,62],[61,19],[7,-54]])
    bolt(u,v,107,6,true)
  for(const v of [-43,43]){
    turn('steel',at(.032,0,v),at(.393,0,v),44,34,21)
    turn('recess',at(.285,0,v),at(.387,0,v),31,27,19)
    turn('trim',at(.29,0,v),at(.805,0,v),27,25,18)
    turn('steel',at(.619,0,v),at(.957,0,v),41,43,20)
    turn('armor',at(.677,0,v),at(.927,0,v),44,47,24)
    if(!far)for(const t of [.278,.363,.643,.829]){
      const r=t<.5?39:t<.7?45:47
      turn('steel',at(t,0,v),at(t+.045,0,v),r,r,22)
      turn('trim',at(t+.036,0,v),at(t+.051,0,v),r-1,r,20)
    }
  }
  // A relieved arch exposes the return path behind the chromed rams.
  turn('steel',at(.102,-62,0),at(.884,-62,0),35,26,18)
  turn('armor',at(.22,-61,0),at(.616,-61,0),43,37,18)
  const outer=fore?89:78
  panel('steel',outer-23,35,[[-61,-35],[-49,-87],[X-83,Y+72],[X-34,Y+38],
    [X-24,Y+67],[65,-42],[27,-14],[-34,0]])
  panel('armor',outer,21,[[-62,-32],[-38,-103],[X-72,Y+64],[X-42,Y+51],
    [X-45,Y+91],[63,-71],[36,-38],[-19,-17]])
  panel('recess',outer+19,6,[[6,-93],[X-83,Y+121],[X-71,Y+126],[44,-86],[30,-72]])
  cast('steel',[-75,-81,-40,35,10],[-35,-116,-25,68,14],
    [35,-129,-63,86,25],[98,-113,-82,77,27],[126,-86,-71,42,33])
  cast('armor',[X-77,Y+24,Y+77,68,Z-11],[X-34,Y+15,Y+121,94,Z-11],
    [X+14,Y+23,Y+96,91,Z-9],[X+41,Y+16,Y+58,74,Z-6])
  cast('steel',[X-71,Y+6,Y+39,75,Z],[X-37,Y-22,Y+41,99,Z],
    [X+15,Y-27,Y+33,95,Z],[X+59,Y-6,Y+11,65,Z])
  f.journal(X,Y,Z,69,96)
  panel('armor',Z+78,21,[[X-74,Y+47],[X-38,Y+64],[X+21,Y+66],[X+48,Y+33],
    [X+65,Y+52],[X+47,Y+94],[X+6,Y+112],[X-35,Y+116],[X-61,Y+98]])
  panel('team',Z+99,6,[[X-35,Y+73],[X,Y+69],[X+25,Y+85],[X-6,Y+110],[X-37,Y+115]])
  if(!far)for(const d of [-46,38])bolt(X+d,Y+81,Z+101,6,true)

  if(!far){
    // A protected crook leaves room for the hose to flex at the knee.
    pipe(9,[X-49,Y+36,Z+69],[X-75,Y+67,Z+52],[X-102,Y+119,Z+47],
      [22,-105,116],[-15,-66,127],[5,-30,96])
    pipe(6,[X-11,Y+44,Z+83],[X-25,Y+87,Z+77],[X-37,Y+99,Z+54],
      [X-66,Y+113,Z+28])
    f.piston(at(.127,-68,-51),at(.761,-65,-47),17)
    f.piston(at(.16,-79,56),at(.74,-77,56),12)
    turn('brass',at(.269,-73,80),at(.759,-61,83),6,6,9)
    for(const p of [.335,.567,.686]){
      turn('steel',at(p,-76,78),at(p+.048,-74,78),12,11,10)
      turn('steel',at(p,-81,59),at(p,-78,86),12,10,10)
    }
    for(const [u,v] of [[-25,-65],[14,-79],[61,-158],[X-55,Y+79]])
      bolt(u,v,outer+21,5,true)
    for(const v of [-49,49]) {
      turn('steel',at(.608,28,v),at(.858,32,v),13,15,12)
      turn('steel',at(.763,34,v),at(.763,57,v),13,12,13)
    }
    if(!fore){
      turn('steel',at(.197,-101,10),at(.608,-103,14),31,32,18)
      turn('armor',at(.228,-104,11),at(.562,-105,13),34,34,21)
      for(const p of [.291,.464])turn('steel',at(p,-101,10),at(p+.046,-101,10),36,36,16)
    }
  }
  return f.finish()
}

function shank(far:boolean,side:number,fore:boolean,X:number,Y:number,Z:number){
  const f=forge(far,side),{cast,turn,panel,pipe,bolt}=f
  const at=(p:number,x:number,z:number):Point=>[X*p+x,Y*p,Z*p+z]
  // Two cheeks wrap around the rotating knee pin and extend below
  // the lower seals. Only the crosshead joins the two piston rods.
  for(const v of [-46,46]){
    cast('steel',[-55,-91,46,31,v],[-23,-105,68,45,v],[32,-89,57,43,v],[74,-43,23,33,v])
    cast('armor',[12,-71,69,33,v],[48,-76,54,39,v],[74,-56,31,38,v],[83,-23,9,31,v])
    turn('steel',at(.179,18,v),at(.281,17,v),41,39,18)
    turn('trim',at(.244,18,v),at(.675,18,v),28,25,21)
    turn('steel',at(.462,18,v),at(.944,17,v),42,38,20)
    turn('armor',at(.511,17,v),at(.799,17,v),46,42,20)
    if(!far){
      for(const t of [.257,.453,.727,.868]){
        turn('steel',at(t,18,v),at(t+.044,18,v),45,44,19)
        turn('trim',at(t+.035,18,v),at(t+.048,18,v),43,42,16)
      }
      // Reflective rods remain visible between the sleeve and cap.
      turn('trim',at(.282,18,v),at(.449,18,v),33,33,20)
      turn('steel',at(.492,53,v),at(.842,58,v),13,10,13)
      turn('steel',at(.736,55,v),at(.928,49,v),14,15,13)
    }
  }
  turn('steel',at(.065,-46,0),at(.938,-49,0),38,29,14)
  panel('steel',Z+46,24,[[X-81,Y+38],[X-45,Y-12],[X+34,Y+7],
    [X+47,Y+92],[2,-102],[-29,-47],[-66,-92]])
  panel('armor',Z+65,19,[[X-82,Y+75],[X-54,Y+43],[X+13,Y+54],
    [X+35,Y+128],[-45,-88],[-69,-119]])
  cast('steel',[X-84,Y+7,Y+52,39,Z],[X-57,Y-19,Y+53,74,Z],
    [X+33,Y-22,Y+44,84,Z],[X+72,Y+21,Y+41,51,Z])
  panel('armor',Z+76,23,[[X-79,Y+47],[X-47,Y-13],[X+44,Y+8],
    [X+91,Y+66],[X+104,Y+151],[X+63,Y+159],[X+32,Y+78]])
  panel('team',Z+98,6,[[X+46,Y+45],[X+86,Y+85],[X+92,Y+116],[X+59,Y+98]])
  f.journal(X,Y,Z,54,79)
  if(!far){
    f.piston(at(.147,-73,9),at(.872,-66,11),16)
    pipe(8,[X-33,Y+17,Z+87],[X-69,Y+47,Z+89],[X-86,Y+111,Z+59],
      [-96,-104,22],[-63,-69,37],[-52,-39,75])
    turn('steel',at(.238,-68,42),at(.659,-63,36),22,21,17)
    turn('trim',at(.628,-63,36),at(.883,-62,33),12,12,14)
    for(const v of [-51,51]){
      turn('steel',[X+67,Y+61,Z+v],[X+89,Y+129,Z+v],12,15)
      turn('recess',[X+69,Y+79,Z+v],[X+91,Y+127,Z+v],11,11)
    }
    for(const [u,v] of [[-38,33],[37,33],[76,81],[92,139]])bolt(X+u,Y+v,Z+99,5,true)
    if(fore){
      turn('steel',at(.375,-83,-9),at(.667,-91,-9),14,12)
      turn('brass',at(.389,-95,-9),at(.653,-103,-9),6,6)
    }
  }
  return f.finish()
}

function heel(far:boolean,side:number) {
  const f=forge(far,side),{cast,turn,bolt}=f
  cast('steel',[-112,-85,-66,53],[-85,-91,-42,78],[-29,-93,10,94],
    [14,-76,35,89],[53,-49,-6,71])
  cast('rubber',[-124,-97,-84,55],[-106,-99,-74,81],
    [-33,-99,-72,93],[33,-99,-74,86],[54,-93,-88,65])
  cast('armor',[-121,-75,-63,58],[-84,-81,-25,73],
    [-47,-76,4,95],[2,-61,23,92],[48,-43,-15,69])
  turn('steel',[16,-49,-108],[16,-49,108],25,25,24)
  if(!far){
    for(const z of [-102,102]){
      turn('steel',[16,-49,z-8],[16,-49,z+8],22,22,16)
      turn('recess',[16,-49,z-9],[16,-49,z+9],15,15,17)
      turn('steel',[16,-49,z-10],[16,-49,z+10],10,10,8)
    }
    for(const x of [-89,-56,-28]){
      turn('steel',[x,-84,78],[x,-84,96],9,9,8)
      bolt(x,-76,96,5,true)
    }
  }
  return f.finish()
}

function toes(far:boolean,side:number) {
  const f=forge(far,side),{cast,turn,bolt}=f
  for(const v of [-51,51]){
    cast('steel',[-13,-28,12,37,v],[28,-46,26,47,v],[86,-41,11,46,v],[121,-36,-15,38,v])
    cast('rubber',[-3,-50,-31,38,v],[31,-50,-32,47,v],[108,-50,-31,47,v],[132,-47,-34,39,v])
    cast('armor',[11,-27,21,37,v],[47,-36,34,44,v],[96,-33,16,43,v],[126,-31,-17,34,v])
    if(far)continue
    cast('steel',[28,24,31,28,v],[48,26,36,33,v],[92,17,22,27,v])
    turn('steel',[17,17,v],[69,29,v],9,8)
    for(const x of [66,101]){
      turn('steel',[x,-41,v-48],[x,-41,v+48],7,7,8)
      bolt(x,x===66?29:12,v,5)
    }
  }
  return f.finish()
}

type Bake=(id:string,src:T.Group,parent:T.Group)=>void

/** Solve a fixed-length thigh and shank in the plane of the knee.
 * The four assists take turns carrying the frame. Ankle travel cancels
 * ground velocity through stance. The split toe curls only off the floor. */
export function plantCitadel(base:T.Group,far:boolean,W:number,cycle:number,bake:Bake) {
  base.scale.setScalar(W)
  const legs:((t:number,speed:number,dx:number,dz:number)=>void)[]=[]
  for(const arm of columns)for(const s of [-1,1]){
    const id=legs.length, fore=arm.x>0,sign=fore?1:-1,side=sign*s
    const hip=new T.Group(),upper=new T.Group(),lower=new T.Group(),shoe=new T.Group(),toe=new T.Group()
    hip.name='limb'
    upper.name='thigh'
    lower.name='shin'
    shoe.name='shoe'
    toe.name='toe'
    hip.position.set(arm.x,arm.y,arm.z*s).multiplyScalar(.001)
    if(!fore)hip.rotation.y=Math.PI
    const [x,y,z]=arm.knee
    const ankle=new T.Vector3(arm.foot[0]*.001,ankleHeight-citadelKeel-arm.y*.001,side*arm.foot[1]*.001)
    const knee=new T.Vector3(x,y,z*side).multiplyScalar(.001)
    const shin=ankle.clone().sub(knee)
    bake('joint'+id,thigh(far,side,fore,x,y,z),upper)
    bake('shin'+id,shank(far,side,fore,shin.x*1000,shin.y*1000,shin.z*1000*side),lower)
    bake('shoe'+id,heel(far,side),shoe)
    bake('toe'+id,toes(far,side),toe)
    toe.position.set(.016,-.049,0)
    shoe.add(toe)
    hip.add(upper,lower,shoe)
    base.add(hip)
    const upperDir=knee.clone().normalize(),lowerDir=shin.clone().normalize()
    const length2=knee.lengthSq(),delta=length2-shin.lengthSq()
    const pole=knee.clone().addScaledVector(ankle,-knee.dot(ankle)/ankle.lengthSq()).normalize()
    const dir=new T.Vector3(),bend=new T.Vector3(),line=new T.Vector3()
    const phase=[0,.5,.75,.25][id]+.02
    legs.push((time,speed,dx,dz)=>{
      const f=time+phase-Math.floor(time+phase)
      const swing=Math.max(0,(f-.61)/.39)
      const lift=speed*Math.sin(Math.PI*swing)**2
      const stride=(.305-f+swing*swing*(3-2*swing))*speed*sign*cycle/(W*1.4)
      shoe.position.copy(ankle)
      shoe.position.x+=stride*dx
      shoe.position.z+=stride*dz
      shoe.position.y+=lift*.074
      toe.rotation.z=lift*.31
      dir.copy(shoe.position)
      const h=dir.length(),along=.5*(h+delta/h)
      dir.normalize()
      bend.copy(pole).addScaledVector(dir,-dir.dot(pole)).normalize()
        .multiplyScalar(Math.sqrt(Math.max(0,length2-along*along))).addScaledVector(dir,along)
      upper.quaternion.setFromUnitVectors(upperDir,line.copy(bend).normalize())
      lower.position.copy(bend)
      lower.quaternion.setFromUnitVectors(lowerDir,line.subVectors(shoe.position,bend).normalize())
    })
  }
  const pose=(time:number,speed:number,angle:number)=>{
    const dx=Math.cos(angle),dz=Math.sin(angle)
    for(const step of legs)step(time*1.4,speed,dx,dz)
  }
  pose(0,0,0)
  return pose
}
