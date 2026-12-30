import {fitAccelerator} from './magnetic.ts'
import {smoothbore} from './smoothbore.ts'
import * as T from 'three'
import {forge} from './walkingPress.ts'
import {energyProjector} from './energyProjectors.ts'

type Mill=ReturnType<typeof forge>

// Make each pressure part to physical dimensions, then normalize X for
// the recoil slide and hot-crown shader. Bearings, bores and journals all
// retain their round section in side view.
function join(parent:T.Group,f:Mill,length:number){
  for(const m of [...f.finish().children]){
    if(!(m instanceof T.Mesh))continue
    m.geometry.scale(1/length,1,1)
    parent.add(m)
  }
}

// A compact pivoting breech keeps the rear shoulder inside the yoke at
// full elevation. The moving slide runs through its pressure-bearing nose.
function receiver(body:T.Group,far:boolean,length:number,gun:string){
  const twin=gun==='twin120'
  const core=forge(far,1),{cast,turn}=core
  cast('steel',[-217,-119,112,108],[-104,-173,147,193],[147,-169,148,194],
    [427,-114,146,173],[572,-83,116,131])
  cast('recess',[-161,73,163,129],[18,97,197,161],[293,136,199,142],
    [537,62,158,127],[732,63,117,71])
  cast('armor',[-143,113,162,107],[11,123,211,132],[193,151,231,126],
    [501,126,168,107],[707,91,144,72],[846,81,104,41])
  turn('steel',[-201,-91,-68],[-201,-91,68],41,44,17)
  if(!twin){
    turn('steel',[334,0,0],[571,0,0],181,152,23)
    turn('recess',[537,0,0],[614,0,0],164,163,27)
    turn('steel',[590,0,0],[657,0,0],171,151,29)
    if(!far)turn('trim',[613,0,0],[624,0,0],167,165,24)
  }
  join(body,core,length)
  for(const s of [-1,1]){
    const f=forge(far,s)
    f.turn('steel',[0,0,91],[0,0,239],141,122,22)
    f.cast('steel',[-94,-74,119,41,142],[184,-111,173,74,169],
      [478,-83,138,67,161],[717,-61,111,37,151],[866,-14,51,21,139])
    f.cast('armor',[77,91,158,46,159],[211,47,161,56,177],
      [494,24,142,48,168],[728,66,97,31,133])
    f.cast('steel',[109,-131,-91,42,176],[283,-144,-61,51,173],
      [613,-79,-29,44,156],[827,-57,1,33,123])
    f.turn('recess',[202,32,141],[736,28,182],47,41,21)
    f.turn('steel',[239,31,175],[729,28,202],31,26,14)
    if(!far){
      f.piston([262,-75,183],[783,-46,158],22)
      f.pipe(12,[133,74,217],[276,118,236],[542,107,211],[773,56,168])
      for(const x of [111,152,193,234,275])f.turn('steel',[x,172,113],[x+13,197,42],16,18,9)
      for(const x of [179,473])f.bolt(x,93,222,11,true)
    }
    join(body,f,length)
  }
}

export function monarchRifle(far:boolean,id:string){
  const twin=id==='twin120',railgun=id==='railgun',arc=id==='arclance'
  const L=twin?2810:railgun?3190:arc?2630:2740
  if(arc||id==='voidlance'){
    const weapon=energyProjector(arc?'arclance':'voidlance',far,true)
    receiver(weapon,far,L/1000,id)
    return {length:L/1000,breadth:1,weapon}
  }
  const weapon=twin?smoothbore('twin120',far,'monarch'):new T.Group()
  receiver(weapon,far,L/1000,id)
  if(!twin)fitAccelerator(weapon,'railgun',far,1,.102)
  return {length:L/1000,breadth:1,weapon}
}
