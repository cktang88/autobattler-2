import * as T from 'three'
import {bodyScale} from '../../../shared/mountgeo.ts'
import {mill} from './heavywalker.ts'

type Joint = ReturnType<typeof mill>
export interface Leg {
  thigh:Joint, shin:Joint, foot:Joint
  length:number, far:boolean
  pad:(z:number,r:number,tip:number,toeZ?:number)=>void
}
export type Bake=(key:string,src:T.Group,parent:T.Group)=>void

// In units of frame width. Travel is the ground covered by the body
// during a full step cycle, including the opposite foot's stance.
const stance={
  raider:{size:1,hip:.209,reach:.557,link:.333,span:.324,splay:.09,lead: .012,travel:.745,lift:.096,toe:.11},
  mantis:{size:1,hip:.241,reach:.472,link:.292,span:.348,splay:.48,lead: .038,travel:.679,lift:.076,toe:.26},
  strider:{size:2,hip:.251,reach:.551,link:.334,span:.338,splay:.15,lead: .017,travel:.766,lift:.082,toe:.13},
  hunter:{size:2,hip:.285,reach:.571,link:.342,span:.376,splay:.84,lead:-.007,travel:.806,lift:.088,toe:.27},
}

function journal(part:Joint,z:number,r:number,far:boolean){
  part.ram('recess',[0,0,-z+9],[0,0,z],r)
  part.ram('steel',[0,0,z-8],[0,0,z+10],r*.92,r*.82)
  if(far)return
  // The return cheek is visible on the inside of a splayed knee.
  // A short recessed nut keeps it clear of the opposite leg.
  part.ram('steel',[0,0,-z+11],[0,0,-z+3],r*.88,r*.72,14)
  part.ram('trim',[0,0,-z+3],[0,0,-z+1],r*.53,r*.53,12)
  part.ram('steel',[0,0,-z+1],[0,0,-z-3],r*.38,r*.3,6)
  part.ram('trim',[0,0,z+10],[0,0,z+13],r*.73,r*.73,18)
  part.ram('steel',[0,0,z+12],[0,0,z+16],r*.65,r*.55,18)
  part.ram('recess',[0,0,z+15],[0,0,z+18],r*.34,r*.34,10)
  part.ram('steel',[0,0,z+18],[0,0,z+22],r*.21,r*.21,6)
}

function buildLeg(thigh:Joint,shin:Joint,foot:Joint,length:number,far:boolean):Leg{
  const l=length*1000
  journal(thigh,69,63,far)
  // Side-by-side box spars carry the outer bearings. The flexible
  // service loop and actuator pass through the gap between them.
  for(const z of [-46,46]){
    thigh.casting('steel',[-l+18,-34,28,z,12],[-l+96,-64,35,z,20],[-90,-71,47,z,23],[-21,-42,38,z,14])
    if(far)continue
    thigh.ram('recess',[-40,-46,z],[-48,-123,z],21)
    thigh.ram('trim',[-45,-112,z],[-45,-l+92,z],13)
    thigh.ram('steel',[-45,-l+93,z],[0,-l+23,z],18,14)
  }
  if(!far){
    thigh.pipe([[-33,-20,38],[-78,-58,58],[-83,-108,66],[-79,-l+118,69],[-24,-l+23,45]],11)
    thigh.pipe([[-33,-20,13],[-77,-58,26],[-96,-108,35],[-89,-l+118,40],[-24,-l+23,23]],8)
  }

  journal(shin,82,66,far)
  // Two polished struts land on the ankle knuckle. The dust collars
  // and telescoping stops share the strut axes exactly.
  shin.casting('steel',[-l+5,-27,26,0,49],[-l+77,-57,31,0,61],[-74,-54,15,0,58],[-27,-42,24,0,56])
  for(const z of [-44,44]){
    shin.ram('trim',[37,-51,z],[37,-l+46,z],13)
    shin.ram('steel',[37,-l*.6,z],[37,-l+42,z],22,19)
    if(far)continue
    shin.ram('recess',[37,-43,z],[37,-94,z],23)
    shin.ram('steel',[37,-84,z],[37,-106,z],24,21)
    for(const y of [-l*.6,-94]){
      shin.ram('trim',[37,y+3,z],[37,y-4,z],24)
      shin.ram('recess',[37,y+10,z],[37,y+3,z],24)
    }
    shin.ram('steel',[37,-l+55,z],[0,-l,z],20,17)
  }
  if(!far){
    shin.ram('steel',[0,-l,-48],[0,-l,48],41)
    shin.pipe([[-18,-22,46],[-71,-51,57],[-87,-103,57],[-75,-l+109,54],[-45,-l+51,37]],9)
  }

  journal(foot,75,46,far)
  foot.casting('steel',[-88,-79,64,1,73],[-51,-89,98,1,86],[-18,-56,63,0,66],[15,-43,39,0,49])
  function tread(back:number,front:number,z:number,r:number){
    // Four raised lugs share one contact plane. Keep a solid shoe on
    // the distant model so simplification can't move the contact point.
    if(far)return
    const pitch=(front-back-14)/4
    for(let j=0;j<4;j++){
      const width=j===0||j===3?r*1.4:r*1.83
      foot.plate('rubber',[back+7+pitch*(j+.5),-96,z],pitch*.76,8,width)
    }
  }
  foot.casting('rubber',[far?-100:-93,-122,15,2,70],[-80,-129,31,2,80])
  tread(-122,15,2,70)
  foot.casting('steel',[-81,-133,-42,1,75],[-53,-127,-34,1,77],[-25,-78,-36,0,62])
  if(!far){
    for(const z of [-60,62]){
      foot.ram('steel',[-107,-65,z],[-49,-28,z],16)
      foot.ram('trim',[-55,-32,z],[-29,-14,z],10)
    }
    foot.ram('steel',[63,-44,-84],[63,-44,88],17)
    foot.ram('trim',[63,-44,86],[63,-44,94],12,10,8)
  }
  function pad(z:number,r:number,tip:number,toeZ=z){
    // Hinged toes have their own rubber and a replaceable wear shoe.
    // Keep the complete sole on the level foot, including the heel.
    foot.casting('rubber',[far?-100:-93,23,tip-9,toeZ,r-3],[-84,18,tip,toeZ,r])
    tread(23,tip-9,toeZ,r-3)
    foot.casting('steel',[-85,17,tip,toeZ,r],[-61,24,tip-5,toeZ,r],[-29,26,tip-57,z,r-4])
    foot.casting('armor',[-67,75,tip-7,toeZ,r-3],[-47,56,tip-17,toeZ,r-3],[-20,48,tip-64,z,r-5])
    if(far)return
    foot.casting('steel',[-84,tip-27,tip+3,toeZ,r-2],[-66,tip-31,tip+1,toeZ,r-2],[-54,tip-27,tip-7,toeZ,r-7])
    foot.casting('recess',[-81,103,tip-33,toeZ,r+1],[-74,101,tip-39,toeZ,r+1])
    foot.ram('steel',[tip-54,-41,toeZ],[tip-50,-30,toeZ],7,6,6)
  }
  return {thigh,shin,foot,length:l,far,pad}
}

export function drive(id:keyof typeof stance,gear:T.Group,base:T.Group,bake:Bake,far:boolean,fit:(leg:Leg)=>void){
  const {size,hip,reach,link,span,splay,lead,travel,lift,toe}=stance[id]
  const legs:{s:number,upper:T.Group,lower:T.Group,boot:T.Group}[]=[]
  for(const s of [-1,1]){
    const a=mill(gear,far,s)
    a.ram('steel',[0,0,0],[0,0,hip*1000],53)
    a.ram('recess',[0,0,94],[0,0,hip*1000-42],65)
    a.casting('steel',[-86,-45,55,51,46],[-41,-86,95,63,62],[27,-82,89,64,63])
    a.casting('armor',[-87,-35,61,44,41],[-48,67,108,54,48],[32,49,92,58,53])
    if(!far){
      a.ram('steel',[0,0,107],[0,0,134],72,69,18)
      a.ram('trim',[0,0,134],[0,0,141],61,61,18)
      a.ram('recess',[81,-34,63],[106,-34,63],11)
      a.ram('trim',[104,-34,63],[110,-34,63],7,7,6)
    }
    const upper=new T.Group(),lower=new T.Group(),boot=new T.Group()
    upper.name='limb';lower.name='knee';boot.name='boot'
    base.add(upper,lower,boot)
    upper.position.z=s*hip
    legs.push({s,upper,lower,boot})
    const thigh=new T.Group(),shin=new T.Group(),foot=new T.Group()
    fit(buildLeg(mill(thigh,far,s),mill(shin,far,s),mill(foot,far,s),link,far))
    bake('thigh'+s,thigh,upper);bake('shin'+s,shin,lower);bake('shoe'+s,foot,boot)
  }

  const delta=new T.Vector3(),forward=new T.Vector3(),axle=new T.Vector3()
  const x=new T.Vector3(),y=new T.Vector3(),basis=new T.Matrix4()
  function align(arm:T.Group,to:T.Vector3){
    // The upper fork and lower stator share one physical knee spindle,
    // even on a diagonal step. Twist belongs at the hip and ankle.
    y.subVectors(arm.position,to).normalize()
    x.crossVectors(y,axle)
    arm.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,axle))
  }
  // Rig.locomote supplies an odometer in frame-size units. Set the rate
  // from the physical sole travel so the stance pad rests on the ground.
  const rate=3.2*(.2+.2*size)/(travel*base.scale.y*bodyScale(size))
  // The close-assault runner brakes at arbitrary points in its step.
  // Begin with the two feet staggered at the ends of a step. Distance alone
  // sets the horizontal offset so settling never pulls a sole sideways.
  const runner=id==='mantis'
  function pose(time:number,speed:number,dir:number,brace=0){
    for(const {s,upper,lower,boot} of legs){
      const cycle=rate*time+(s<0?.5:0),phase=cycle-Math.floor(cycle)
      // Lift before advancing and finish the return before landing. The
      // quintic horizontal recovery starts and ends at zero acceleration.
      // Broadening the top of the lift clears the tread past the other leg.
      const step=travel*(runner?1:speed)*(.25-phase+T.MathUtils.smootherstep(phase,.535,.965))
      const up=Math.max(0,-Math.sin(2*Math.PI*phase))**2
      // Settle onto the contact plane under load. Keep the stride's
      // horizontal travel and solve both links to the lowered ankle.
      const raised=lift*speed*up*(1+.85*(1-up))*(1-brace)
      boot.position.set(lead+s*.036+step*Math.cos(dir),-reach+raised,s*span+step*Math.sin(dir))
      boot.rotation.y=-s*toe
      delta.subVectors(boot.position,upper.position)
      const half=delta.length()*.5
      delta.normalize()
      forward.set(1,0,s*splay)
      forward.addScaledVector(delta,-delta.dot(forward)).normalize()
      axle.crossVectors(delta,forward)
      lower.position.copy(upper.position).addScaledVector(delta,half).addScaledVector(forward,Math.sqrt(Math.max(0,link*link-half*half)))
      align(upper,lower.position)
      align(lower,boot.position)
    }
  }
  pose(0,0,0)
  return {height:reach+.1,pose}
}
