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
export function iris(m:Part,r:number,far:boolean,kind:Exclude<MediumEnergy,'arclance'>){
  const stops=kind==='plasma'?12:kind==='gravity'?8:9
  m.turn('blued',0,0,[[879,r+12],[927,r+37],[973,r+34],[1000,r+17],
    [1000,r+2],[997,r],[936,r]],far?30:42)
  // No flat emissive disc. The three installations share an outer
  // sleeve but have different focal depths, return paths and optics.
  m.turn('carbide',0,0,[[948,r],[946,r*.72],[918,0]],far?28:37)
  if(far)return
  m.band('trim',0,0,928,943,r+39,3,37)
  m.turn('titanium',0,0,[[995,r],[991,r-3],[982,r-3],[980,r-1]],37)
  const lining=m.turn('titanium',0,0,[[980,r-1],[972,r-2],[953,r-4],[948,r*.69]],37)
  lining.userData.excited=kind==='plasma'?0xb340ea:kind==='gravity'?0x804bff:0xc336ff
  lining.userData.spill=[946,981]
  if(kind==='plasma'){
    // Three copper throats inject into the space around the tungsten
    // cathode. The refractory insert has a break at each injection port.
    m.turn('brass',0,0,[[940,18],[951,25],[962,23],[964,19],[957,15]],29)
    m.turn('machined',0,0,[[941,16],[960,18],[968,12],[968,10],[963,9],[960,0]],28)
    // A pinched arc on the recessed tungsten emitter, with the three
    // liquid-cooled injection slots visible even at full power.
    const pinch=m.turn('glass',0,0,[[951,26],[956,23],[963,19],[967,13],[969,7],[970,0]],28)
    pinch.userData.excited=0xc746ff
    pinch.userData.aperture=.026
    m.turn('glass',0,0,[[945,56],[953,41],[951,22]],34).userData.excited=0xb340ea
    for(let j=0;j<3;j++){
      const a=tau*j/3
      m.casing('copper',0,0,a,1.75,[[948,41],[952,60],[976,69],[978,58],[956,38]],6,12)
      m.casing('ceramic',0,0,a,1.54,[[958,48],[974,62],[983,61],[972,50]],5,11)
    }
  }else if(kind==='gravity'){
    // Eight interleaved magnetic pole shoes surround an empty axial
    // channel. Recess the two windings at different depths.
    m.turn('carbide',0,0,[[944,48],[949,36],[944,31],[933,28]],33)
    const trap=m.turn('glass',0,0,[[936,29],[941,20],[944,10],[945,0]],30)
    trap.userData.excited=0x7041ff
    trap.userData.aperture=.03
    m.turn('glass',0,0,[[944,51],[951,38],[947,31]],35).userData.excited=0x6732e2
    m.turn('glass',0,0,[[947,70],[961,67],[957,53]],36).userData.excited=0x4824b9
    for(let j=0;j<8;j++){
      const a=j*tau/8
      m.casing('titanium',0,0,a,.61,[[948,42],[967,43],[979,55],[977,61],[945,58]],13,5)
      m.casing('copper',0,0,a+.28,.53,[[960,69],[984,78],[986,84],[963,85]],9,4)
    }
  }else{
    // A short apochromatic objective under a nine-bladed diaphragm.
    const lens=m.turn('glass',0,0,[[938,47],[946,39],[952,24],[955,11],[956,0]],36)
    lens.userData.aperture=.047
    lens.userData.excited=0xa926ff
    m.turn('glass',0,0,[[947,50],[958,43],[962,37],[948,35]],36).userData.excited=0x6d10d2
    for(let j=0;j<9;j++){
      const a=tau*j/9
      m.casing('blued',0,0,a,.67,[[955,42],[969,40],[988,50],[978,55],[962,54]],12,6)
    }
  }
  for(let j=0;j<stops;j++){
    const a=tau*j/stops,f=radial(a)
    m.casing('titanium',0,0,a,5.6/stops,[[942,r+21],[981,r+19],[987,r+25],
      [967,r+40],[953,r+39]],3,5)
    m.rod('recess',f(989,r+13),f(1000,r+13),4.6,4.5,10)
    m.rod('machined',f(998,r+13),f(1000,r+13),2.3,2.2,6)
  }
}
