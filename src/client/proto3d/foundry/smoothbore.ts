import type {Group} from 'three'
import {projectorWorks,type Projector} from './projectorWorks.ts'
import {rifle,parallelSlide,outlet,type Barrel} from './rifleWorks.ts'

const pi=Math.PI
// A continuous dark liner sits inside the throat. The counterbore and
// last turned chamfer terminate at the muzzle marker, even on recoil.
function bore(m:Barrel,far:boolean,y:number,z:number,b:number,x:number){
  m.turn('recess',y,z,[[997,b+2],[991,b],[x,b],[x,0]],far?22:38)
}

// Four straps around a split thermal jacket. Slots between the halves
// reveal the steel below. The side rods return to the buffer cylinders.
function single(rig:Projector){
  const {slide,section,far,gun}=rig
  const m=section(slide)
  const b=35.6
  gun.userData.boreDiameter=.0712
  outlet(slide,0,0)
  m.turn('steel',0,0,far?[[53,89],[211,98],[381,65],[571,56],[782,47],[994,48],[1000,39],[993,b]]:
    [[42,91],[133,99],[169,113],[214,108],[232,94],[336,81],[406,66],
     [561,57],[708,54],[739,48],[917,48],[947,53],[971,53],[984,58],
     [994,58],[1000,52],[1000,39],[994,b],[954,b]],40)
  bore(m,far,0,0,b,829)
  m.turn('armor',0,0,far?[[487,58],[515,85],[614,81],[639,54]]:
    [[481,56],[498,69],[508,81],[518,85],[591,83],[606,81],[632,64],[639,54]],34)
  // The evacuator sits slightly high. A long narrow strengthening rib
  // follows its flank, and the thermal covers break on either side.
  m.turn('steel',13,0,[[509,60],[519,76],[599,75],[611,63]],28)
  for(const sign of [-1,1]){
    const s=m.sides(sign)
    m.casing('armor',0,0,sign*pi/2,2.83,
      [[239,81],[255,105],[312,100],[437,84],[472,77],[481,62],[372,66]],30,17)
    m.casing('steel',0,0,sign*pi/2,2.91,
      [[650,50],[658,70],[809,64],[868,59],[889,46],[874,45]],-18,15)
    s.rod('trim',[163,24,119],[385,24,119],16,16,far?6:16)
    s.stock('steel',[[348,-11,61,31,92],[373,-27,64,42,101],[394,-28,48,36,86],[438,-22,37,24,68]],.26)
    if(far)continue
    s.rod('steel',[383,23,96],[383,23,139],24,25,17)
    s.rod('trim',[383,23,138],[383,23,143],14,14,14)
    s.rod('recess',[383,23,141],[383,23,147],9,9,6)
    s.rod('steel',[517,5,83],[599,6,82],7,7,11)
    for(const x of [520,594])s.rod('trim',[x,5,82],[x,6,95],6,6,6)
    s.stock('steel',[[204,69,91,16,74],[264,71,108,19,74],[343,62,102,16,70],[391,53,79,11,57]])
    for(const x of [269,318,345]){
      s.rod('recess',[x,84,75],[x,108-(x-265)*.08,75],7,7,11)
      s.rod('trim',[x,104-(x-265)*.08,75],[x,111-(x-265)*.08,75],4,4,6)
    }
    m.conduit('steel',5,[[207,49,108*sign],[284,81,86*sign],[332,74,85*sign],[372,53,78*sign]])
    m.casing('armor',0,0,sign*1.24,1.98,[[653,61],[665,69],[808,67],[842,63],[850,58]],-9,14)
    s.rod('steel',[669,42,56],[838,37,53],4,4,8)
  }
  // Collimator for aligning the bore with the rangefinder. The front
  // face of the barrel stays circular and the aperture remains open.
  m.stock('steel',[[902,48,57,16],[929,46,77,24],[961,46,78,27],[979,46,61,17]],.18)
  if(!far){
    m.stock('recess',[[909,64,80,21],[927,59,88,23],[962,65,85,20]])
    m.turn('glass',74,0,[[908,11],[910,16],[917,16]],20)
    for(const [x,e,r] of [[187,207,119],[229,241,104],[308,323,106],[456,469,85],
      [483,494,73],[511,520,87],[596,605,85],[629,640,68],[655,661,75],
      [755,763,72],[835,843,69],[879,888,59],[921,927,53],[956,962,57],[977,982,56]]){
      m.band(x===511?'trim':'steel',0,0,x,e,r,2,28)
    }
    m.turn('trim',0,0,[[210,107],[219,107],[233,91]],35)
    m.turn('recess',0,0,[[944,53],[951,54]],34)
    m.casing('team',0,0,0,4.26,[[268,104],[272,108],[295,107],[299,103]],15,27)
    m.casing('recess',0,0,0,.245,[[341,88],[349,92],[444,83],[455,79]],0,5)
    m.rod('trim',[321,99,0],[463,82,0],4,4,9)
    for(let i=0;i<10;i++){
      const a=pi*.2*i
      m.rod('recess',[980,54*Math.cos(a),54*Math.sin(a)],[991,56*Math.cos(a),56*Math.sin(a)],3,3,7)
    }
    // Muzzle reference mirror. The hood returns over its polished
    // inner face. An isolated draw rod links it to the rear collimator.
    m.casing('steel',0,0,0,1.28,[[891,47],[902,60],[924,64],[948,58],[954,47]],0,13)
    for(const z of [-1,1]){
      const side=m.sides(z)
      side.panel('steel',18,11,[[897,56],[974,53],[968,79],[937,91],[918,91],[900,82]])
      side.panel('recess',28,3,[[911,66],[952,63],[946,77],[923,81]])
      for(const x of [913,952])side.rod('trim',[x,76,26],[x,76,34],3.2,3.2,8)
      side.rod('steel',[665,58,33],[846,53,32],6,6,10)
      side.rod('trim',[718,56,32],[786,54,33],7,7,11)
    }
    m.stock('steel',[[892,75,82,14],[911,81,93,29],[940,80,93,29],[958,77,88,21]])
    m.turn('trim',74,0,[[905,12],[904,15],[901,16],[897,14],[897,13]],22)
    for(const a of [-.75,.75]){
      const p=Math.sin(a),u=Math.cos(a)
      m.casing('steel',0,0,a,.59,[[179,91],[193,118],[224,123],[248,112],[315,101],[311,91]],18,13)
      m.rod('trim',[231,u*114,p*114],[324,u*106,p*106],6,7,10)
      for(const x of [218,254,298]){
        const r=117-(x-214)*.12
        m.rod('steel',[x,u*(r-11),p*(r-11)],[x,u*(r+5),p*(r+5)],10,10,12)
        m.rod('recess',[x,u*(r+3),p*(r+3)],[x,u*(r+8),p*(r+8)],7,7,10)
        m.rod('trim',[x,u*(r+5),p*(r+5)],[x,u*(r+9),p*(r+9)],5,5,6)
      }
    }
    m.stock('steel',[[184,112,133,28],[221,107,142,31],[291,87,125,21]])
    m.turn('steel',125,0,[[257,24],[281,23],[296,19],[296,14],[289,13]],21)
    m.turn('glass',125,0,[[288,0],[289,14],[294,13],[295,0]],18)
    // Unlock a pressure relief cap on the return stroke.
    const relief=section(slide,[4,-.021,.012,0])
    relief.stock('steel',[[518,78,84,19],[547,78,99,23],[584,78,96,21],[598,79,84,18]])
    relief.rod('trim',[532,97,0],[572,97,0],4,4,9)
    relief.seal()
  }
  m.seal()
}

export type TwinSetup='standard'|'monarch'|'stack'
function twinTube(rig:Projector,parent:Group,sign:number,setup:TwinSetup) {
  const {far,section}=rig
  const m=section(parent)
  const stack=setup==='stack',large=setup==='monarch'
  const y=stack?119*sign:0,z=stack?0:sign*(large?107:88)
  const b=large?48:stack?34:31
  const d=b+17
  const angle=stack?sign<0?pi:0:sign*pi*.5
  outlet(parent,y,z)
  m.turn('steel',y,z,far?[[90,d+17],[341,d+13],[522,d],[884,d]]:
    [[56,d+14],[123,d+17],[175,d+23],[268,d+18],[351,d+10],[537,d-2],
      [728,d-4],[752,d-2],[858,d-2],[879,d+2],[898,d],[898,b],[850,b]],31)
  m.casing('armor',y,z,angle,4.92,[[264,d+9],[271,d+22],[361,d+24],[487,d+13],
    [502,d+1],[472,d-3],[365,d+5]],42,24)
  // Two lateral windows. The return wall is segmented so daylight
  // passes through the ports instead of painting a hole on a cylinder.
  for(const [x,e] of [[873,901],[924,946],[976,1000]]){
    m.turn('steel',y,z,far?[[x,d+9],[e,d+9],[e,b+3],[x,b]]:
      [[x,b+2],[x,d+3],[x+6,d+12],[e-4,d+12],[e,d+7],[e,b+2],[e-3,b],[x,b]],28)
  }
  for(const side of [0,pi]){
    m.casing('steel',y,z,side,1.056,
      [[878,b+6],[879,d+15],[911,d+18],[973,d+17],[994,d+9],[995,b+4]],0,6)
  }
  // Close the unlit liner behind both open baffles. The moving
  // breech can be seen through the crown without blocking a side port.
  m.turn('recess',y,z,[[897,b+1],[892,b],[868,b],[868,0]],28)
  if(!far){
    for(const [x,len,r] of [[185,13,d+23],[294,13,d+27],[371,11,d+24],[481,13,d+15],
       [515,12,d+7],[559,12,d+10],[668,10,d+8],[761,13,d+3],[851,13,d+7]]){
      m.band('steel',y,z,x,x+len,r,1.5,24)
    }
    m.turn('steel',y,z,[[516,d-1],[552,d+8],[647,d+6],[681,d+3],[693,d-4]],28)
    m.turn('trim',y,z,[[666,d+7],[671,d+7]],24)
    m.casing('team',y,z,angle,3.79,[[323,d+25],[348,d+25],[350,d+20],[325,d+21]],19,18)
    // Split insulating guard. Its two longitudinal lands step back
    // from the sleeve, leaving the dark band clamps and seal visible.
    const cap=stack?angle:sign*.54
    m.casing('armor',y,z,cap,2.21,[[353,d+19],[376,d+41],[414,d+43],[548,d+32],
      [568,d+24],[562,d+13],[480,d+10],[391,d+21]],sign*36,16)
    m.casing('steel',y,z,cap,1.27,[[388,d+41],[393,d+47],[515,d+38],[541,d+31],
      [458,d+36]],sign*21,11)
    for(const x of [392,451,499,530]){
      const r=d+55-(x-392)*.078
      m.casing('armor',y,z,cap,1.78,[[x,r-14],[x+3,r],[x+8,r],[x+14,r-12]],0,13)
      for(const k of [-1,1]){
        const a=cap+.727*k,c=Math.cos(a),s=Math.sin(a)
        m.rod('steel',[x+6,y+c*(r-12),z+s*(r-12)],[x+6,y+c*(r+3),z+s*(r+3)],5,5,7)
      }
    }
    const c=Math.cos(cap),s=Math.sin(cap)
    m.conduit('trim',4,[[205,y+c*(d+9),z+s*(d+9)],[277,y+c*(d+35),z+s*(d+35)],
      [339,y+c*(d+35),z+s*(d+35)],[387,y+c*(d+48),z+s*(d+48)]])
    for(const j of [0,pi]){
      m.casing('trim',y,z,j,.431,[[887,d+16],[896,d+18],[976,d+19],[980,d+16]],0,4)
      for(const x of [887,933,984]){
        const dir=Math.cos(j)
        m.rod('recess',[x,y+dir*(d+13),z],[x,y+dir*(d+22),z],5,5,8)
        m.rod('steel',[x,y+dir*(d+19),z],[x,y+dir*(d+23),z],3.1,3.1,6)
      }
    }
    for(const dir of [-1,1]){
      const a=angle+dir*.84,c=Math.cos(a),s=Math.sin(a)
      m.rod('steel',[311,y+c*(d+23),z+s*(d+23)],[473,y+c*(d+15),z+s*(d+15)],4,5,9)
      for(const x of [335,448]){
        m.rod('trim',[x,y+c*(d+12),z+s*(d+12)],[x,y+c*(d+29),z+s*(d+29)],5,5,8)
      }
    }
    const py=stack?y+9*sign:87,pz=stack?81:z+12*sign
    m.rod('trim',[154,py,pz],[387,py,pz],14,14,14)
    m.rod('steel',[364,py,pz],[383,y,pz],19,20,15)
    m.rod('steel',[411,y+d*.86,z],[748,y+d-2,z],5,4,8)
    for(const x of [430,544,691])m.rod('steel',[x,y+d-4,z],[x,y+d+14,z],8,9,11)
  }
  m.seal()
}

export function smoothbore(type:'cannon'|'twin120',far:boolean,setup:TwinSetup='standard'){
  const rig=setup==='standard'?rifle(type,far):projectorWorks(far)
  if(type==='cannon')single(rig)
  else {
    rig.gun.userData.boreDiameter=setup==='stack'?.068:setup==='monarch'?.096:.062
    const other=parallelSlide(rig),s=setup==='stack'?1:-1
    twinTube(rig,rig.slide,s,setup)
    twinTube(rig,other,-s,setup)
  }
  return rig.gun
}
