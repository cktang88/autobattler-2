import * as T from 'three'
import {bodyScale} from '../../../shared/mountgeo.ts'
import {billet,type Carving,type CastPart} from './outriderMill.ts'

// The runner carries its weight across the body, then along the sides.
// In plan the knees fold in toward the middle of the vehicle, keeping the
// space ahead of each hip free for the cutter carriage.
const upper=.467, lower=.574, travel=1.13
const rate=3.2*(.14+.17*2)/(travel*bodyScale(2))

// Save the finer cuts for the exposed collars. A ram sits between the
// clevises and is barely a few pixels across even in the hangar.
function hardware(a:Carving):Carving['rod'] {
  return (tag,start,end,r,tip=r,n=a.far?6:r<15?7:r<30?9:12)=>a.rod(tag,start,end,r,tip,n)
}

function journal({rod,far}:Carving,x:number,r:number,z:number) {
  rod('recess',[x,0,-z],[x,0,z],r,r,far?7:10)
  if(far)return
  for(const s of [-1,1]){
    rod('steel',[x,0,s*(z-8)],[x,0,s*(z+9)],r*.94,r*.85,14)
    rod('trim',[x,0,s*(z+9)],[x,0,s*(z+12)],r*.69,r*.69,10)
    rod('steel',[x,0,s*(z+12)],[x,0,s*(z+18)],r*.56,r*.47,8)
    rod('recess',[x,0,s*(z+18)],[x,0,s*(z+21)],r*.26,r*.26,6)
  }
}

function link(far:boolean,front:boolean) {
  const a=billet(far)
  const {stock}=a,rod=hardware(a)
  journal(a,0,67,71)
  // The inner fork is open around the knee spindle. A pair of wiper
  // seals divides the fixed upper piston from its exposed bright end.
  stock('steel',[[6,-49,42,52],[80,-68,43,78],[180,-61,54,72],[346,-43,49,54]],0)
  stock('armor',[[46,-17,67,70],[117,-32,91,86],[211,-19,93,75],[315,11,66,56],[359,9,44,41]],.14)
  if(front)stock('team',[[151,44,95,83],[200,49,97,79]],.15)
  if(far){
    stock('steel',[[259,-45,31,67],[436,-62,26,82],[483,-33,21,81]],0)
    return a.finish()
  }
  for(const s of [-1,1]){
    const {stock,panel}=a.sides(s)
    stock('steel',[[223,-45,31,22,46],[341,-46,16,25,53],[436,-62,26,18,64],[483,-33,21,16,65]],0)
    panel('armor',72,20,[[41,-27],[67,-51],[146,-42],[206,-14],[161,37],[107,52],[48,27]])
    rod('steel',[117,3,s*89],[117,3,s*96],12)
    rod('trim',[117,3,s*96],[117,3,s*100],7,7,6)
    rod('recess',[111,-57,s*48],[299,-43,s*41],20)
    rod('steel',[269,-46,s*42],[306,-44,s*41],23,20)
    rod('trim',[306,-44,s*41],[408,-29,s*46],11)
    rod('steel',[395,-31,s*46],[455,-18,s*48],17)
    rod('steel',[274,48,s*36],[405,26,s*40],14)
    rod('trim',[399,27,s*40],[460,12,s*36],8)
  }
  stock('steel',[[213,74,94,44],[304,51,73,47],[338,33,60,32]],.13)
  stock('steel',[[71,46,87,42],[125,54,99,59],[160,77,98,51]],.14)
  for(const z of [-31,31]){
    rod('steel',[113,85,z],[114,102,z],9)
    rod('trim',[114,102,z],[115,105,z],6,6,6)
  }
  if(front)stock('armor',[[241,74,91,34],[305,53,77,39],[386,17,36,23]],.14)
  else for(let j=0;j<4;j++){
    const x=225+j*21,y=91-j*5
    stock('steel',[[x,y-10,y+1,33],[x+12,y-12,y+4,33]],0)
  }
  return a.finish()
}

function strut(far:boolean,front:boolean) {
  const a=billet(far)
  const {stock}=a,rod=hardware(a)
  journal(a,0,66,70)
  stock('steel',[[-24,-44,9,59],[89,-62,9,61],[209,-67,3,58],[392,-52,-11,41],[554,-32,5,43]],0)
  // The leading struts push through debris, taking the first impacts
  // on large wraparound shields. Leave the rear return rams exposed.
  if(front){
    stock('steel',[[-51,1,37,48],[6,6,83,77],[106,-32,76,92],[205,-25,73,76],[325,28,55,64]],0)
    stock('armor',[[-67,2,41,32],[-27,27,88,65],[42,13,108,93],[124,23,101,104],[167,56,93,93]],.2)
    stock('armor',[[115,18,73,96],[173,11,108,100],[254,37,106,89],[329,47,83,62],[371,39,54,42]],.18)
    stock('team',[[173,67,112,98],[219,79,110,96]],.19)
    if(!far) {
      stock('steel',[[6,67,101,54],[49,84,120,73],[112,81,110,77],[141,62,95,60]],.15)
      stock('armor',[[14,98,109,37],[72,89,123,55],[129,86,106,43]],.14)
      stock('recess',[[228,96,109,52],[283,78,104,43],[327,76,86,30]],.1)
      for(const s of [-1,1]){
        const {panel}=a.sides(s)
        panel('steel',73,18,[[53,5],[104,-47],[181,-47],[262,33],[209,64],[103,57]])
        panel('armor',87,19,[[67,18],[111,-27],[162,-29],[237,29],[193,78],[119,67]])
        panel('recess',103,7,[[112,22],[128,4],[158,3],[190,33],[161,46],[130,36]],0)
        rod('steel',[136,21,s*102],[136,21,s*117],13,11,6)
        rod('steel',[79,93,s*68],[118,108,s*79],13)
        rod('trim',[114,106,s*78],[231,98,s*79],7)
        rod('steel',[227,98,s*79],[287,78,s*60],11)
        rod('trim',[58,106,s*36],[58,125,s*36],8,7,6)
      }
      for(let i=0;i<3;i++){
        const x=237+i*23,y=107-i*5,w=46-i*6
        stock('steel',[[x,y-10,y+5,w],[x+12,y-14,y+1,w]],0)
      }
    }
  }else{
    stock('steel',[[-16,23,66,58],[97,8,69,65],[191,8,76,61],[254,11,68,54]],0)
    stock('armor',[[-66,3,43,34],[-35,33,75,51],[19,31,91,78],[91,32,79,61],[133,42,70,42]],.15)
    stock('armor',[[136,34,72,51],[181,23,91,66],[227,51,81,57],[269,42,55,37]],.12)
    if(!far){
      stock('steel',[[-23,49,80,29],[13,68,94,49],[84,59,91,41],[126,49,71,22]],.14)
      stock('armor',[[-9,69,89,21],[16,68,102,37],[69,67,95,32],[86,72,87,21]],.15)
      for(const z of [-23,23])rod('steel',[27,92,z],[27,107,z],7,7,6)
      for(const s of [-1,1]){
        const {panel}=a.sides(s)
        panel('steel',47,19,[[49,-17],[94,-54],[160,-62],[230,-40],[253,26],[178,56],[97,46]])
        panel('armor',61,18,[[84,-19],[118,-41],[175,-37],[214,22],[166,44],[95,29]])
        rod('steel',[158,2,s*73],[158,2,s*89],14,13,8)
        rod('trim',[158,2,s*89],[158,2,s*96],8,8,6)
        rod('steel',[302,22,s*35],[331,22,s*35],21,22)
        rod('recess',[328,22,s*35],[341,22,s*35],20)
        rod('steel',[341,22,s*35],[352,22,s*35],22,20)
      }
    }
  }
  // The ferrule enters the ankle bearing from above and ends inside it.
  // Keeping its outboard face short also contains the rotated shin box.
  stock('armor',[[439,-36,3,37],[502,-57,41,57],[556,-26,34,39]],.15)
  for(const s of [-1,1]){
    const z=s*35
    rod('trim',[194,22,z],[515,22,z],16)
    if(far)continue
    rod('steel',[186,22,z],[287,22,z],25)
    rod('recess',[267,22,z],[304,22,z],26)
    rod('steel',[291,22,z],[311,22,z],28,24)
    rod('steel',[425,22,z],[527,22,z],23,20)
    for(const x of [311,419])rod('trim',[x,22,z],[x+6,22,z],25)
    rod('recess',[202,-56,z],[381,-44,z],14)
    rod('steel',[368,-45,z],[399,-44,z],15)
    rod('trim',[399,-44,z],[493,-30,z],8)
    rod('steel',[503,2,z],[550,5,z],20)
    rod('steel',[464,32,z],[489,38,z],10)
    rod('trim',[488,38,z],[526,41,z],6)
  }
  if(!far)stock('steel',[[221,-72,-51,36],[316,-66,-45,37],[358,-62,-43,33]],.1)
  return a.finish()
}

function foot(far:boolean,front:boolean) {
  const a=billet(far)
  const {stock}=a,rod=hardware(a)
  journal(a,0,36,65)
  if(far){
    // Collapse each pad into its sole at formation scale but keep the
    // support plane, tips and open notch between the two rear toes.
    stock('steel',[[-89,-66,-33,41],[-46,-66,-17,69],[22,-66,18,63],[58,-66,-31,36]],0)
    if(front)stock('armor',[[17,-66,-15,52],[74,-66,11,94],[128,-66,-14,87],[170,-55,-32,57]],.12)
    else for(const s of [-1,1])
      a.sides(s).stock('armor',[[16,-66,-22,29,34],[68,-66,-9,34,37],[105,-66,-28,30,45],[138,-55,-42,17,49]],.12)
    return a.finish()
  }
  stock('steel',[[-89,-59,-33,41],[-46,-63,-17,69],[22,-56,18,63],[74,-56,-31,36]],0)
  if(front){
    // The leading shoe can brake on its full width, while the split
    // rear toes can push off the ground on their outside edge.
    stock('rubber',[[-88,-66,-45,46],[-12,-66,-42,69],[108,-66,-41,93],[161,-59,-38,57]],.094)
    stock('armor',[[17,-50,-15,52],[74,-52,11,94],[128,-47,-14,87],[159,-47,-32,57]],.21)
    stock('steel',[[123,-60,-36,84],[159,-61,-27,65],[170,-55,-36,49]],.15)
    stock('steel',[[24,-24,-4,36],[61,-18,17,45],[116,-23,-6,33]],.17)
    for(const s of [-1,1]){
      const {stock,panel}=a.sides(s)
      stock('recess',[[56,-18,16,13,57],[93,-16,6,12,65],[133,-27,-9,8,49]],.13)
      panel('steel',73,15,[[37,-38],[72,-59],[113,-44],[91,-18],[67,-8]])
      rod('steel',[69,-31,s*83],[69,-31,s*94],11,11,8)
      rod('trim',[69,-31,s*94],[69,-31,s*99],6,6,6)
      rod('steel',[-39,-28,s*50],[9,-17,s*70],15,11)
      rod('trim',[5,-18,s*68],[55,-25,s*80],8,7)
    }
  }else{
    stock('rubber',[[-95,-66,-52,36],[-34,-66,-54,63],[18,-66,-46,52]],.13)
    for(const s of [-1,1]){
      const {stock}=a.sides(s)
      stock('rubber',[[17,-66,-51,26,29],[113,-66,-47,32,45],[131,-61,-39,19,49]],.17)
      stock('armor',[[16,-53,-22,29,34],[68,-54,-9,34,37],[105,-53,-28,30,45],[131,-51,-42,17,49]],.13)
      stock('steel',[[98,-59,-43,33,44],[131,-56,-34,24,49],[138,-55,-41,18,49]],.2)
      rod('steel',[14,4,s*48],[55,-3,s*48],12)
      rod('trim',[49,-2,s*48],[94,-18,s*49],6)
      rod('steel',[93,-19,s*49],[103,-31,s*47],9)
      stock('steel',[[-69,-58,-37,11,51],[-43,-56,-8,12,61],[-9,-51,-27,12,58]],0)
    }
    rod('steel',[58,-24,-73],[58,-24,73],16)
    for(const s of [-1,1])rod('trim',[58,-24,s*73],[58,-24,s*78],10,8,8)
  }
  stock('armor',[[-82,-43,-28,42],[-46,-49,-8,47],[-26,-17,4,42]],.16)
  return a.finish()
}

export function runner(base:T.Group,far:boolean,bake:CastPart) {
  const legs:{f:number,s:number,hip:T.Group,knee:T.Group,heel:T.Group}[]=[]
  for(const f of [1,-1])for(const s of [-1,1]){
    const hip=new T.Group(),knee=new T.Group(),heel=new T.Group()
    hip.name='limb';knee.name='shin';heel.name='shoe'
    const i=legs.length
    base.add(hip,knee,heel)
    hip.position.set(f*.385,.343,s*.34)
    heel.rotation.y=-Math.atan2(s*(f>0?.12:.55),f>0?.99:-.84)
    bake('joint'+i,link(far,f>0),hip)
    bake('shin'+i,strut(far,f>0),knee)
    bake('shoe'+i,foot(far,f>0),heel)
    legs.push({f,s,hip,knee,heel})
  }
  const direction=new T.Vector3(),pole=new T.Vector3(),shaft=new T.Vector3()
  const x=new T.Vector3(),y=new T.Vector3(),basis=new T.Matrix4()
  function align(joint:T.Group,end:T.Vector3){
    x.subVectors(end,joint.position).normalize()
    y.crossVectors(shaft,x)
    joint.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,shaft))
  }
  function animate(time:number,_dt:number,speed:number,dir=0){
    const dx=Math.cos(dir),dz=Math.sin(dir)
    for(const {f,s,hip,knee,heel} of legs){
      const cycle=time*rate+(f===s?.5:0),phase=cycle-Math.floor(cycle)
      const slide=travel*speed*(.25-phase+T.MathUtils.smootherstep(phase,.54,.96))
      const up=Math.max(0,-Math.sin(phase*2*Math.PI))**2
      // Diagonally opposite feet share stance. Delay the return until
      // the entire pad is airborne, and land with zero lateral slip.
      heel.position.set((f>0?.812:-.765)+dx*slide,.066+.088*speed*up*(2-up),s*(f>0?.743:.815)+dz*slide)
      direction.subVectors(heel.position,hip.position)
      const d=direction.length(),along=.5*(d+(upper*upper-lower*lower)/d)
      direction.multiplyScalar(1/d)
      // Let the front knees shield the hull as the rear pair folds
      // inward for a longer push. Keep the two diagonal pairs in phase.
      if(f>0)pole.set(-.44,.266,s*1.04)
      else pole.set(.94,.58,s*.92)
      pole.addScaledVector(direction,-pole.dot(direction)).normalize()
      shaft.crossVectors(direction,pole)
      knee.position.copy(hip.position).addScaledVector(direction,along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)))
      align(hip,knee.position)
      align(knee,heel.position)
    }
  }
  animate(0,0,0)
  return animate
}
