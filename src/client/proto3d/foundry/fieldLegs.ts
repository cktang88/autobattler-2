import * as T from 'three'
import {billet,type Carving,type CastPart} from './outriderMill.ts'

// All three moving parts are local to their own bearing. Each fork turns
// about Z with +X down the spar. The final joint keeps the sole horizontal.
export interface WalkingGear {
  size:number
  travel:number
  lift:number
  front:Drive
  rear:Drive
  machine:(top:Carving,leg:Carving,heel:Carving,front:boolean)=>void
}
type Vector=[number,number,number]
type Drive={
  hip:Vector
  ankle:Vector
  upper:number
  lower:number
  pole:Vector
  toe:number
}

export function fieldLegs(base:T.Group,far:boolean,plan:WalkingGear,bake:CastPart,scale:number){
  const legs:{arm:T.Group,shin:T.Group,heel:T.Group,stop:T.Vector3,out:T.Vector3,foot:T.Quaternion,offset:number}[]=[]
  for(const front of [true,false])for(const sign of [-1,1]){
    const d=front?plan.front:plan.rear
    const mirror=([x,y,z]:Vector)=>new T.Vector3(x,y,z*sign)
    const arm=new T.Group(),shin=new T.Group(),heel=new T.Group()
    arm.name='limb';shin.name='shin';heel.name='shoe'
    arm.position.copy(mirror(d.hip))
    shin.position.x=d.upper
    heel.position.x=d.lower
    base.add(arm);arm.add(shin);shin.add(heel)
    const one=billet(far),two=billet(far),pad=billet(far)
    plan.machine(one,two,pad,front)
    const i=legs.length
    bake('joint'+i,one.finish(),arm)
    bake('shin'+i,two.finish(),shin)
    bake('shoe'+i,pad.finish(),heel)
    const foot=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-d.toe*sign)
    legs.push({arm,shin,heel,stop:mirror(d.ankle),out:mirror(d.pole),foot,offset:i===1||i===2?.5:0})
  }
  const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3(),basis=new T.Matrix4()
  const dir=new T.Vector3(),pole=new T.Vector3(),knee=new T.Vector3(),ankle=new T.Vector3()
  const lower=new T.Quaternion()
  function point(q:T.Quaternion,from:T.Vector3,to:T.Vector3){
    x.subVectors(to,from).normalize()
    y.crossVectors(z,x)
    q.setFromRotationMatrix(basis.makeBasis(x,y,z))
  }
  const rate=3.2*(.14+.17*plan.size)/(plan.travel*scale)
  function walk(time:number,_dt:number,speed:number,way=0){
    const fwd=Math.cos(way),side=Math.sin(way)
    for(const {arm,shin,heel,stop,out,foot,offset} of legs){
      const clock=time*rate+offset
      const t=clock-Math.floor(clock)
      // During stance the pad travels back exactly as far as the body
      // travels forwards. Return only after lift and finish before loading.
      const step=speed*plan.travel*(.25-t+T.MathUtils.smootherstep(t,.54,.96))
      const rise=Math.max(0,-Math.sin(t*Math.PI*2))**2
      ankle.set(stop.x+step*fwd,stop.y+rise*(2-rise)*plan.lift*speed,stop.z+step*side)
      const hip=arm.position,a=shin.position.x,b=heel.position.x
      dir.subVectors(ankle,hip)
      const d=dir.length(),along=(d+(a*a-b*b)/d)*.5
      dir.multiplyScalar(1/d)
      pole.copy(out).addScaledVector(dir,-dir.dot(out)).normalize()
      z.crossVectors(dir,pole)
      knee.copy(hip).addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
      point(arm.quaternion,hip,knee)
      point(lower,knee,ankle)
      shin.quaternion.copy(arm.quaternion).invert().multiply(lower)
      heel.quaternion.copy(lower).invert().multiply(foot)
    }
  }
  walk(0,0,0)
  return walk
}

// Load-bearing spindle with the lower seal inside each cheek plate.
export function spindle(a:Carving,x:number,r:number,width:number) {
  const {rod,far}=a
  rod('steel',[x,0,-width],[x,0,width],r,r,far?7:18)
  if(far)return
  for(const s of [-1,1]){
    const {rod}=a.sides(s)
    rod('recess',[x,0,width-2],[x,0,width+8],r*.83,r*.77,18)
    rod('trim',[x,0,width+7],[x,0,width+11],r*.69,r*.63,16)
    rod('steel',[x,0,width+11],[x,0,width+17],r*.55,r*.46,14)
    rod('recess',[x,0,width+16],[x,0,width+20],r*.27,r*.24,8)
  }
}
