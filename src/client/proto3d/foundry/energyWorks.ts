import type {Point,Surface} from './hulls.ts'
import {receiver,type Projector} from './projectorWorks.ts'

export type MediumEnergy='arclance'|'plasma'|'voidlance'|'gravity'
export type Part=ReturnType<Projector['section']>
export const tau=2*Math.PI

// Work about the line of sight. A positive u goes clockwise around the
// bearing viewed from behind the gun. All profiles are in thousandths.
export function radial(angle:number){
  const c=Math.cos(angle),s=Math.sin(angle)
  return (x:number,r:number,u=0):Point=>[x,c*r-s*u,s*r+c*u]
}

// Two independent guides keep the sliding shield captive all the way
// to its charging stop. Build the fixed rods and moving sockets together.
export function guides(m:Part,shoe:Part,f:ReturnType<typeof radial>,
    x:number,r:number,u:number,dx:number,h:number){
  for(const sign of [-1,1]){
    const z=u*sign
    m.rod('steel',f(x-4,r-16,z),f(x,r,z),14,15,13)
    m.rod('trim',f(x,r-6,z),f(x+dx,r+h,z),8,8,12)
    shoe.rod('steel',f(x,r-10,z),f(x+dx*.58,r+h*.58,z),11,12,12)
    shoe.rod('steel',f(x+dx*.35,r+h*.35,z),f(x+dx*.35,r+h*.35+12,z),12,11,13)
    shoe.rod('recess',f(x+dx*.35,r+h*.35+11,z),f(x+dx*.35,r+h*.35+15,z),8,7,11)
    shoe.rod('trim',f(x+dx*.35,r+h*.35+14,z),f(x+dx*.35,r+h*.35+18,z),5,4,6)
  }
}

// Dovetailed joints and captive screws on one side of a cover.
export function clamps(m:Part,f:ReturnType<typeof radial>,x:number,r:number,u:number){
  for(const z of [u,-u]){
    m.rod('steel',f(x-3,r-19,z),f(x,r,z),12,11,12)
    m.rod('recess',f(x,r-2,z),f(x,r+4,z),9,8,11)
    m.rod('trim',f(x,r+3,z),f(x,r+8,z),5,4,6)
  }
}

// The two tank mounts supply their own trunnion casing, traverse gear,
// breech and recoil cylinder. Leave the exposed neck on the slide so the
// same emitters can fit either that joint or a free-pitch installation.
export function cradle(rig:Projector,kind:MediumEnergy){
  const {section,gun,far}=rig
  const fork=kind==='arclance',lens=kind==='voidlance',tractor=kind==='gravity'
  const h=fork?174:lens?193:tractor?132:151
  const w=tractor?174:lens?121:146
  if(!far)receiver(rig,fork?'fork':lens?'lens':'tower')
  const m=section(gun)
  if(far){
    m.stock('steel',[[-328,-76,79,107],[-214,-136,117,154],[84,-156,132,143],[302,-106,100,106]],.25)
    m.stock('armor',[[-317,41,84,96],[-218,79,173,116],[-32,95,177,111],[135,116,124,62]],.25)
    m.rod('steel',[0,0,-191],[0,0,191],97,97,9)
  }
  m.stock('steel',[[-41,-93,112,129],[142,-157,h-24,w],[271,-112,102,125],[348,-93,96,84]],.28)
  m.stock('armor',[[-116,129,163,67],[1,112,h+24,76],[117,91,h+16,67],[266,106,133,48],[326,89,111,31]],.28)
  const shape:Surface=tractor?'steel':'armor'
  for(const sign of [-1,1]){
    const q=m.sides(sign)
    q.stock('steel',[[-51,-113,-64,34,143],[64,-147,-74,41,141],
      [219,-119,-51,45,w-14],[317,-71,-38,31,112]],.33)
    q.stock(shape,[[29,-29,121,34,129],[133,-86,h-34,45,w+2],
      [208,-81,h-59,41,w],[329,-42,72,34,132],[389,-27,42,22,101]],.28)
    q.stock('team',[[98,92,h-29,33,w-12],[143,68,h-33,31,w-3],[164,58,h-42,24,w]],.23)
    if(far)continue
    const d=w+36
    q.panel('recess',d-18,21,[[119,-39],[166,-71],[236,-53],[279,21],
      [218,81],[107,69],[92,21]])
    q.panel('steel',d,9,[[124,-32],[171,-61],[229,-46],[263,18],[212,69],[111,59],[106,19]])
    q.rod('steel',[148,15,d+4],[148,15,d+13],34,36,23)
    q.rod('recess',[148,15,d+12],[148,15,d+17],26,24,18)
    q.rod('trim',[148,15,d+15],[148,15,d+21],14,11,8)
    for(let j=0;j<5;j++){
      const x=169+j*12
      q.rod('steel',[x,-40,d+9],[x+24,5,d+10],5,4,8)
    }
    m.conduit('rubber',10,[[-92,-115,sign*132],[22,-154,sign*151],[141,-140,sign*(d-9)],
      [218,-93,sign*d],[254,-71,sign*(d-33)],[333,-32,sign*113]])
    q.rod('steel',[111,-157,d-33],[128,-119,d-9],17,15,11)
  }
  if(!far){
    m.stock('recess',[[26,h+1,h+24,47],[149,h-19,h+16,39],[184,h-27,h,32]],.14)
    for(let i=0;i<6;i++)m.rod('steel',[62+i*18,h+23-i*2,-37],[65+i*18,h+22-i*2,37],6,6,8)
  }
  m.seal()
}

// A recessed active face inside a chamfered, open metal lip. The aft
// barrel is closed before the optical seat. The forward face stays
// exactly on x=1000 so the exit marker is unchanged under recoil.
export function iris(m:Part,r:number,far:boolean,stops:number){
  m.turn('steel',0,0,[[879,r+12],[927,r+37],[973,r+34],[1000,r+17],
    [1000,r+2],[997,r],[936,r]],far?30:42)
  m.turn('glass',0,0,[[934,r],[967,r],[985,r*.8],[988,0]],far?24:39)
  m.turn('ion',0,0,[[983,r*.67],[989,r*.6],[991,0]],far?21:31)
  if(far)return
  m.band('trim',0,0,928,943,r+39,3,37)
  m.turn('recess',0,0,[[965,r-3],[974,r-4],[988,r-2],[992,r]],37)
  m.turn('brass',0,0,[[975,r-4],[978,r-6],[982,r-5],[985,r-3]],37)
  m.turn('steel',0,0,[[984,r*.48],[988,r*.51],[991,r*.46],[988,r*.39]],33)
  for(let j=0;j<stops;j++){
    const a=tau*j/stops,f=radial(a)
    m.casing('steel',0,0,a,5.6/stops,[[942,r+21],[981,r+19],[987,r+25],
      [967,r+40],[953,r+39]],3,5)
    m.rod('recess',f(989,r+13),f(1000,r+13),4.6,4.5,10)
    m.rod('trim',f(998,r+13),f(1000,r+13),2.3,2.2,6)
  }
}
