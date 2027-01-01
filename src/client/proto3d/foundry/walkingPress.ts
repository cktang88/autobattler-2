import * as T from 'three'
import { makeShell, type Point } from './hulls.ts'
import { millShell } from './bipedShell.ts'
import { crawler } from './crawlers.ts'
import { rockerFoot } from './heavywalker.ts'
import { contactPhase } from './giantGait.ts'

// Work in hip units on all axes. Different aspect ratios in the hull's art
// box must not turn round axles into ovals as the thigh pitches forward.
export function forge(far:boolean,s:number) {
  const {tools,finish}=makeShell(far)
  const mill=crawler(tools,far,s,1,1)
  const {turn,bolt}=mill
  // An oil-bath joint with a sun shaft, bronze thrust ring and retainer.
  // Keep the drive dark inside the cover, the thrust ring is barely seen.
  function journal(x:number,y:number,z:number,r:number,d:number) {
    const b=z+d
    const n=far?9:26
    turn('steel',[x,y,z-d],[x,y,b],r*.88,r*.89,n)
    turn('recess',[x,y,z-d*.78],[x,y,b-r*.08],r,r,n)
    turn('steel',[x,y,b-r*.22],[x,y,b+r*.03],r*.93,r*.94,n)
    turn('recess',[x,y,b+r*.01],[x,y,b+r*.09],r*.75,r*.73,n)
    turn('steel',[x,y,b+r*.08],[x,y,b+r*.19],r*.53,r*.48,n)
    if(far)return
    turn('brass',[x,y,b+r*.041],[x,y,b+r*.083],r*.62,r*.6,n)
    turn('recess',[x,y,b+r*.161],[x,y,b+r*.203],r*.27,r*.25,16)
    turn('steel',[x,y,b+r*.191],[x,y,b+r*.245],r*.21,r*.19,8)
    for(let j=0;j<8;j++) {
      const a=j*Math.PI*.25
      bolt(x+Math.cos(a)*r*.817,y+Math.sin(a)*r*.817,b+r*.04,r*.044,true)
    }
  }
  // Compression strut with chrome ram, elastomer wiper and keeper.
  function piston(a:Point,b:Point,r:number) {
    const at=(t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
    turn('steel',a,at(.61),r*1.1,r,far?7:16)
    turn('trim',at(.58),b,r*.57,r*.57,far?7:14)
    if(far)return
    turn('recess',at(.49),at(.55),r*1.1,r*1.1)
    turn('steel',at(.54),at(.61),r*1.18,r*1.17)
    turn('brass',at(.607),at(.625),r*.93,r*.87)
    turn('steel',at(.87),b,r*.85,r*.912)
    turn('recess',at(.123),at(.168),r*1.15,r*1.14)
  }
  return {...mill,...millShell(tools,far).sides(s),finish,journal,piston}
}

export function mountLeg(gear:T.Group,id:string,far:boolean,s:number,
    hip:Point,knee:Point,ankle:Point,padHeight:number,upper:T.Group,lower:T.Group) {
  const v=([x,y,z]:Point)=>new T.Vector3(x,y,z*s).multiplyScalar(.001)
  const limb=new T.Group(),shoe=new T.Group()
  limb.position.copy(v(hip))
  limb.name='limb'
  upper.name='thigh'
  lower.name='shin'
  shoe.name='shoe'
  limb.userData.press={knee:v(knee),ankle:v(ankle),side:s}
  rockerFoot(shoe,s,far,id,v(ankle).toArray(),padHeight*.001/.59)
  limb.add(upper,lower,shoe)
  gear.add(limb)
  return shoe
}

type Bake=(name:string,source:T.Group,dest:T.Group)=>void

// Solve hip and knee in the moving plane through the ankle and a fixed
// pole. Unlike rotating a complete leg, the articulated ankle can keep a
// level heel and toe at the exact same ground location throughout stance.
export function walkingPress(src:T.Group,base:T.Group,bake:Bake) {
  const limb=new T.Group()
  limb.name='limb'
  limb.position.copy(src.position)
  base.add(limb)
  limb.userData.press=src.userData.press
  const {knee,ankle,side}=src.userData.press as {knee:T.Vector3,ankle:T.Vector3,side:number}
  const attach=(name:string,key:string)=>{
    const joint=new T.Group()
    joint.name=name
    limb.add(joint)
    const part=src.getObjectByName(name) as T.Group
    part.removeFromParent()
    bake(key+(side<0?0:1),part,joint)
    return joint
  }
  const thigh=attach('thigh','joint'),shin=attach('shin','shin'),shoe=attach('shoe','shoe')
  const upper=knee.clone().normalize(), lower=ankle.clone().sub(knee)
  const lengthSq=knee.lengthSq(), diff=lengthSq-lower.lengthSq()
  lower.normalize()
  const pole=knee.clone().addScaledVector(ankle,-knee.dot(ankle)/ankle.lengthSq()).normalize()
  const axis=new T.Vector3(), hinge=new T.Vector3(), vec=new T.Vector3()
  function pose(time:number,speed:number,dir:number,cycle:number){
    const phase=time+(side<0?0:.5)
    const shift=contactPhase(phase)*speed*cycle
    const y=.078*speed*Math.max(0,-Math.sin(phase*Math.PI*2))**2
    shoe.position.set(shift*Math.cos(dir),y,shift*Math.sin(dir))
    axis.addVectors(ankle,shoe.position)
    const span=axis.length(), along=(span+diff/span)*.5
    axis.normalize()
    hinge.copy(pole).addScaledVector(axis,-pole.dot(axis)).normalize()
      .multiplyScalar(Math.sqrt(Math.max(0,lengthSq-along*along))).addScaledVector(axis,along)
    thigh.quaternion.setFromUnitVectors(upper,vec.copy(hinge).normalize())
    shin.quaternion.setFromUnitVectors(lower,vec.copy(axis).multiplyScalar(span).sub(hinge).normalize())
    shin.position.copy(hinge).sub(vec.copy(knee).applyQuaternion(shin.quaternion))
  }
  pose(0,0,0,0)
  return pose
}
