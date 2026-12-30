import * as T from 'three'
import { makeShell, type Point, type Surface } from './hulls.ts'
import { forge } from './walkingPress.ts'

type Section=[height:number,rear:number,front:number,radius:number,offset?:number,sweep?:number]

// A vertical swage for breastplates, greaves and knuckles. The leading
// face bows around the mechanism while the trailing corners stay square
// for the fasteners. A skirt can pull aft at its outer edges, independently
// of the inner die, so it wraps a hinge rather than filling its travel.
export function mantleForge(far:boolean,side=1){
  const main=forge(far,side)
  const shell=makeShell(far)
  function press(tag:Surface,...stations:Section[]){
    const rings:Point[][]=[]
    const ring=([height,a,b,r,z=0,s=0]:Section,inset=0,dy=0) => {
      const x=a+inset,depth=b-a-2*inset,span=r-inset
      const edge=Math.min(.32*span,.22*depth)
      // Walk clockwise around the XZ plane to leave the top facing +Y.
      const p=(u:number,v:number):Point=>[(x+u*depth-Math.abs(v)*s)*.001,(height+dy)*.001,(z+v*span)*.001]
      const chamfer=edge/depth,step=1-edge/span
      const row=far?
        [p(.95,.55),p(.95,-.55),p(1-chamfer,-1),p(chamfer,-1),p(0,-step),p(0,step),p(chamfer,1),p(1-chamfer,1)]:
        [p(1,.26),p(1,-.26),p(.967,-.56),p(.89,-.79),p(.76,-.955),p(.64,-1),p(chamfer,-1),
          p(0,-step),p(0,step),p(chamfer,1),p(.64,1),p(.76,.955),p(.89,.79),p(.967,.56)]
      rings.push(row)
    }
    for(const [i,f] of stations.entries()){
      const first=i===0,last=i===stations.length-1
      const bevel=far||!first&&!last?0:Math.min(4,(f[2]-f[1])*.13,f[3]*.15,Math.abs(f[0]-stations[first?1:i-1][0])*.16)
      if(first&&bevel)ring(f,bevel)
      ring(f,0,first?bevel:-bevel)
      if(last&&bevel)ring(f,bevel)
    }
    shell.tools.shell(tag,rings,side)
  }
  function finish(){
    const group=main.finish()
    group.add(shell.finish())
    return group
  }
  return {...main,press,finish}
}

// Slip the steel toe armour over the actual rocker, independently of the
// shin. Its two staggered sections follow the lengths of the toe pads.
// The sole remains the lowest point throughout the stance.
export function toeGuard(far:boolean,side:number,wide:boolean,ankle:Point){
  const f=forge(far,side)
  const heel=wide?-237:-197
  f.cast('steel',[heel,-68,-46,48],[heel+42,-64,-8,72],[-91,-54,11,81],[-38,-37,13,44])
  f.cast('armor',[heel,-53,-33,56],[heel+57,-51,3,61],[-92,-29,21,59],[-66,-8,4,44])
  f.cast('steel',[12,-42,21,87],[89,-47,43,99],[145,-53,5,91])
  f.cast('armor',[53,12,28,79],[98,5,52,94],[151,-23,21,86],[166,-31,-9,60])
  for(const d of [-1,1]){
    const z=(wide?71:59)*d,w=wide?45:38
    const tip=wide?(d<0?264:239):(d<0?293:256)
    f.cast('steel',[92,-61,4,w,z],[156,-61,7,w+4,z+9*d],[tip-41,-74,-23,w,z+18*d],[tip,-71,-48,w-11,z+17*d])
    f.cast('armor',[108,-18,14,w-6,z],[144,-27,14,w,z+4*d],[tip-53,-43,-4,w+2,z+14*d],[tip-30,-51,-23,w-3,z+15*d])
    f.cast('armor',[tip-49,-53,-23,w-8,z+15*d],[tip-19,-67,-17,w-2,z+19*d],[tip+4,-72,-46,w-7,z+18*d])
    f.turn('steel',[140,-18,z+d*(w-7)],[140,-18,z+d*(w+10)],18,16,13)
    if(!far){
      f.turn('trim',[141,-18,z+d*(w+9)],[141,-18,z+d*(w+14)],8,7,9)
      f.turn('steel',[tip-35,-31,z+d*(w+13)],[tip-28,-32,z+d*(w+18)],9,8,8)
      f.bolt(tip-67,-1,z+14*d,5)
      f.pipe(6,[heel+26,-44,d*57],[-112,-7,d*82],[-48,24,d*64],[-2,4,d*69])
      f.piston([21,26,z],[123,12,z+d*8],9)
    }
  }
  const boot=f.finish()
  boot.position.set(ankle[0],ankle[1],ankle[2]*side).multiplyScalar(.001)
  return boot
}

// A three-finger clamp turns *with* the wrist. Fold the plates into the
// existing receiver mesh so the slide can recoil through the open palm.
export function wristGrip(gun:T.Group,far:boolean,aspect:number){
  const f=forge(far,1)
  f.cast('steel',[64,-228,-133,109],[191,-298,-126,218],[348,-261,-101,202],[421,-193,-118,130])
  f.cast('armor',[116,-233,-171,111],[235,-328,-221,174],[346,-293,-193,172],[431,-202,-129,95])
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const x=169+84*i,z=s*(214-22*i)
      f.turn('steel',[x,-171,z*.73],[x+16,-106,z*1.19],47,43,far?7:13)
      f.turn('armor',[x+16,-137,z*1.2],[x+31,42,z*1.19],44,39,far?7:13)
      f.turn('steel',[x+31,42,z*1.19],[x+38,102,z*.87],37,31,far?7:11)
      if(!far){
        f.turn('recess',[x+17,-111,z*1.21],[x+16,-108,z*1.42],34,31,12)
        f.turn('steel',[x+17,-111,z*1.39],[x+16,-108,z*1.48],23,21,10)
      }
    }
  }
  for(const part of [...f.finish().children]){
    if(part instanceof T.Mesh)part.scale.x=aspect
    gun.add(part)
  }
}
