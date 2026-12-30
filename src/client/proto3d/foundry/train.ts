import * as T from 'three'
import {trainLane,trainSeats} from '../../../shared/mountgeo.ts'
import {trainCar,trainBearing} from './trainHardware.ts'
import type {GunCast} from './fitGun.ts'

// The aft rocket bank fires over the first car. Keep its trunnion high
// enough for the bottom row of the cassette to clear a launcher slewing
// independently right across the train, at full lock in either direction.
export const trainStep=.315
const limit=.136
// Signed curvature over one truck pitch. Fade the command at a
// standstill so a pivot turn never buckles a parked train.
export function trainSteer(current:number,turn:number,fwd:number,dt:number,length:number){
  if(dt<=0)return current
  const curve=Math.atan2(turn*length*trainSeats[0]*Math.sign(fwd),Math.abs(fwd))
  const lock=T.MathUtils.clamp(curve,-limit,limit)*Math.min(1,Math.abs(fwd)/(.4*dt))
  const next=current+(lock-current)*(1-Math.exp(-9*dt))
  return Math.abs(next)<.0001?0:next
}

// The hull heading is the tangent at the middle ammunition car. Each car
// carries its own powered truck, with a double clevis halfway to its peers.
// A constant angle between consecutive cars puts the axle centers on a
// circle and keeps both halves of every kingpin on the exact same axis.
export function train(bake:GunCast,body:T.Group,base:T.Group,gear:T.Group,
    length:number,width:number,rise:number,guns:(string|null)[],far:boolean,tracked:boolean){
  const stacked=guns[0]==='mlrs'&&guns[1]==='mlrs'
  const decks=stacked?[.35,.35+trainStep,.688,.688]:[.39,.39,.688,.688]
  const half=trainSeats[0]*length/2
  const yaws:T.Group[]=[]
  const bogies:T.Group[]=[]
  const cars:T.Group[]=[]
  for(let i=0;i<5;i++){
    const shell=new T.Group()
    shell.name='car'+i
    cars.push(shell)
    body.add(shell)
    const car=trainCar(far,i,!!guns[i-1],half*1000/width,decks[i-1]??0)
    bake(i?'hull'+i:'hull',car,shell,width,width,width)
  }

  if(tracked){
    const suspension=gear.children[0]
    // Drive attributes refer to the original longitudinal coordinates
    // of each link. Rotate around a displaced axle instead of rewriting
    // the shoe data or applying a yaw below a nonuniform hull scale.
    base.scale.setScalar(1)
    const groups=cars.map(()=>{
      const src=new T.Group()
      src.scale.copy(suspension.scale)
      return src
    })
    for(const obj of [...suspension.children]){
      const i=2-Math.round(obj.position.x*rise/(2*half))
      groups[i].add(obj)
    }
    for(const [i,group] of groups.entries()){
      const pivot=new T.Group(),offset=new T.Group()
      pivot.name='truck'+i
      offset.position.x=(i-2)*2*half
      base.add(pivot)
      pivot.add(offset)
      bogies.push(pivot)
      bake(i?'gear'+i:'gear',group,offset,length,rise,width)
    }
  }else bake('gear',gear,base,1,1,1)

  function mount(i:number,index:number,gun:string,yaw:T.Group,pitch:T.Group){
    const mortar=gun==='mortar'
    const rack=gun==='mlrs'||gun==='barrage'
    const h=mortar?.234:rack?.203:.171
    yaw.position.set(trainSeats[i]*length,decks[i]*width,trainLane(i)*width)
    pitch.position.set(0,h*width,0)
    bake('bearing'+index,trainBearing(far,h*1000,gun),yaw,width,width,width)
    yaws[i+1]=yaw
  }

  function place(i:number,x:number,z:number,angle:number,sine:number,cosine:number){
    const car=cars[i],truck=bogies[i],yaw=yaws[i]
    car.position.set(x,0,z)
    car.rotation.y=-angle
    if(truck){
      truck.position.copy(car.position)
      truck.quaternion.copy(car.quaternion)
    }
    if(yaw){
      // The gun has its own azimuth. Only its axis translates as the
      // offset service lane follows the steering deck underneath.
      const lane=trainLane(i-1)*width
      yaw.position.x=x-lane*sine
      yaw.position.z=z+lane*cosine
    }
  }
  function steer(a:number){
    if(!tracked)a=0
    const q=T.MathUtils.clamp(a,-limit,limit)
    const s=Math.sin(q),c=Math.cos(q),s2=2*s*c,c2=2*c*c-1
    // Center the chord and middle axle about the footprint centerline.
    const z=half*(s+s2*.5),x=half*(1+2*c+c2),inner=half*(1+c)
    place(0,x,z,2*q,s2,c2)
    place(1,inner,half*s-z,q,s,c)
    place(2,0,-z,0,0,1)
    place(3,-inner,half*s-z,-q,-s,c)
    place(4,-x,z,-2*q,-s2,c2)
  }
  steer(0)
  return {steer,mount}
}
