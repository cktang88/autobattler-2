import * as T from 'three'
import {projectorWorks,type Projector} from './projectorWorks.ts'

export type Barrel=ReturnType<Projector['section']>
export type Rifle='cannon'|'twin120'|'howitzer'|'barrage'|'gauss'|'railgun'

// The trunnions remain on the pitch cradle. The forward cylinders are
// the stationary buffer housings. Their polished rods move with the tube.
export function cradle(rig:Projector,type:Rifle) {
  const {gun,far,section}=rig
  const magnetic=type==='gauss'||type==='railgun'
  const dual=type==='twin120',tri=type==='barrage'
  const h=tri?152:dual?86:magnetic?134:103
  const w=tri||dual?164:magnetic?139:102
  const m=section(gun)
  m.stock('recess',[[-312,-83,64,w-38],[-225,-121,119,w],[-43,-144,h+8,w+5],
    [104,-137,h+6,w],[192,-85,h-27,w-25]],.36)
  m.stock('steel',[[-271,-99,-37,w-51],[-169,-157,-98,w-9],
    [119,-152,-89,w-9],[286,-97,-51,w-31]],.27)
  m.stock('armor',[[-312,45,76,69],[-239,65,142,97],
    [-142,112,Math.max(161,h+37),111],[29,h+6,h+42,126],[136,h-3,h+29,98],
    [197,h-12,h+8,55]],.19)
  for(const sign of [-1,1]){
    const s=m.sides(sign)
    s.rod('steel',[0,0,w-36],[0,0,209],94,91,far?9:28)
    s.panel('steel',w-21,39,[[-295,19],[-191,-97],[73,-108],[117,11],[89,86],[-112,136],[-231,101]])
    s.panel('armor',w+12,19,[[-261,21],[-184,-67],[-88,-76],[-67,33],[-123,109],[-228,87]])
    if(!magnetic){
      const y=dual?87:tri?96:24,z=dual?100:tri?104:119
      s.rod('steel',[46,y,z],[298,y,z],33,29,far?8:18)
      s.rod('steel',[195,y,z],[221,y,z],34,35,far?6:18)
      if(!far){
        s.rod('recess',[282,y,z],[307,y,z],34,32,18)
        s.rod('trim',[303,y,z],[312,y,z],29,27,18)
        s.rod('brass',[309,y,z],[315,y,z],22,21,15)
        s.rod('trim',[58,y+32,z],[185,y+29,z],6,6,11)
      }
    }
    if(far)continue
    s.rod('recess',[0,0,193],[0,0,212],81,85,24)
    s.rod('steel',[0,0,207],[0,0,218],74,70,24)
    s.rod('trim',[0,0,217],[0,0,220],52,53,25)
    s.rod('steel',[0,0,219],[0,0,224],47,40,20)
    for(let i=0;i<6;i++){
      const a=(i+.5)*Math.PI/3,x=64*Math.cos(a),y=64*Math.sin(a)
      s.rod('recess',[x,y,216],[x,y,221],6,6,6)
    }
    for(const [x,y] of [[-233,20],[-190,-39],[-116,-52],[-145,86]]){
      s.rod('recess',[x,y,w+26],[x,y,w+33],6,6,9)
      s.rod('trim',[x,y,w+32],[x,y,w+35],4,4,6)
    }
    m.conduit('steel',8,[[-281,-43,w*sign],[-210,-96,(w+9)*sign],
      [-132,-107,(w+9)*sign],[36,-116,(w+9)*sign],[108,-86,(w-4)*sign]])
    s.panel('recess',w+29,6,[[-194,8],[-174,-15],[-99,-13],[-101,27],[-174,33]])
    for(let j=0;j<5;j++){
      const x=-164+13*j
      s.rod('steel',[x,-11,w+35],[x-11,29,w+35],4,4,6)
    }
  }
  if(!far){
    const y=h+42
    m.stock('recess',[[-127,142,180,69],[-86,146,Math.max(180,y+6),78],[18,h+25,y+6,77]])
    const roof=Math.max(180,y+6)
    m.vent(-68,roof,0,114,111)
    for(const s of [-1,1]){
      const dog=section(gun,[4,.083,0,0])
      dog.stock('steel',[[-308,-66,54,18,s*(w-1)],[-277,-88,87,21,s*(w+4)],
        [-235,-61,66,16,s*(w+2)]],.22)
      dog.rod('trim',[-295,-32,(w+25)*s],[-289,32,(w+25)*s],5,5,9)
      dog.seal()
    }
  }
  m.seal()
}

export function fallingBlock(rig:Projector){
  const {gun,far,section}=rig
  if(far)return
  const group=new T.Group()
  group.name='action'
  gun.add(group)
  const m=section(group)
  m.stock('steel',[[-381,-93,64,83],[-362,-109,92,96],[-303,-108,93,106],[-265,-76,71,89]],.21)
  m.turn('steel',0,0,[[-389,26],[-389,48],[-380,57],[-371,57]],22)
  m.turn('recess',0,0,[[-391,26],[-390,34],[-387,36]],16)
  for(const z of [-79,79]){
    m.rod('trim',[-379,-85,z],[-376,77,z],8,9,10)
    m.rod('brass',[-386,35,z],[-365,35,z],12,12,11)
  }
  m.seal()
}

export function outlet(group:T.Group,y:number,z:number){
  const o=new T.Object3D()
  o.name='muzzle'
  o.position.set(1,y*.001,z*.001)
  group.add(o)
}

// A second slide cannot be a child of the first. The inactive half of a
// twin gun must retain its world-space muzzle when its neighbour fires.
export function parallelSlide(rig:Projector){
  const group=new T.Group()
  group.name='second'
  rig.gun.add(group)
  return group
}

export function rifle(type:Rifle,far:boolean){
  const rig=projectorWorks(far)
  rig.gun.name=type
  cradle(rig,type)
  if(type!=='gauss'&&type!=='railgun')fallingBlock(rig)
  return rig
}
