import {Object3D} from 'three'
import {billet,type Carving} from './outriderMill.ts'

// These are complete chambers and slides in model cells, sharing the same
// pin diameter and charge terminals. The barrel crown and shot locator use
// the same dimensions. A set-back liner leaves the lip open at both LODs.
function crown(a:Carving,exit:number,bore:number,r:number) {
  const n=a.far?10:28
  a.lathe('steel',0,0,[[exit-147,r*.84],[exit-98,r*.84],[exit-81,r],[exit-18,r],[exit,r*.87],[exit,bore+3],[exit-4,bore],[exit-87,bore]],n)
  a.lathe('recess',0,0,[[exit-92,bore],[exit-28,bore]],n)
  if(a.far)return
  a.lathe('trim',0,0,[[exit-81,r],[exit-69,r*1.023],[exit-65,r*1.023],[exit-55,r]],n)
  // Sweep the liner back into the throat rather than closing a trim
  // sleeve over the mouth. Only the chamfer terminates at the flash plane.
  a.lathe('recess',0,0,[[exit-54,bore],[exit-23,bore*.98]],n)
  for(const z of [-1,1])for(const y of [-1,1]){
    const v=r*.676
    a.rod('steel',[exit-109,v*y,v*z],[exit-17,v*y,v*z],r*.127,r*.113,10)
    a.rod('recess',[exit-19,v*y,v*z],[exit-14,v*y,v*z],r*.072,r*.063,6)
  }
}

function chamber(a:Carving,fast:boolean){
  const {stock,far}=a
  const end=fast?598:794
  stock('steel',[[-766,-88,61,122],[-568,-188,131,177],[-348,-214,213,232],[67,-236,209,251],[358,-177,197,235],[end,-123,107,171]],.18)
  stock('armor',[[-639,64,112,106],[-395,81,254,193],[-122,146,283,216],[14,139,281,209]],.16)
  stock('armor',[[22,128,279,207],[291,127,241,192],[end,96,146,146]],.14)
  stock('steel',[[-574,91,162,137],[-408,181,264,204],[-96,152,281,236],[162,154,264,206],[429,138,213,157]],.17)
  stock('armor',[[-423,158,209,184],[-312,243,296,193],[-141,246,316,198],[-78,224,296,187]],.13)
  stock('steel',[[-473,176,226,62],[-282,206,296,88],[-84,239,312,82],[217,216,265,47]],.13)
  stock('recess',[[103,209,273,122],[311,196,245,126],[end,119,156,79]],.14)
  for(const sign of [-1,1]){
    const {stock,rod,panel,lathe}=a.sides(sign)
    stock('steel',[[-432,-92,55,31,164],[-238,-143,169,74,184],[110,-143,192,82,186],[412,-86,113,61,166]],.17)
    stock('armor',[[169,53,206,63,196],[333,-41,209,68,213],[end-36,-31,127,38,192],[end+111,-6,69,19,161]],.14)
    stock('team',[[199,142,264,143,104],[251,137,253,143,108]],.14)
    stock('armor',[[-629,33,94,48,153],[-384,69,229,58,198],[-92,134,269,51,212],[94,111,248,38,213]],.14)
    if(far)continue
    lathe('steel',-73,201,[[161,47],[429,46],[end-88,39]],14)
    lathe('trim',-73,201,[[end-127,28],[end+149,22]],14)
    rod('steel',[198,238,99],[421,195,109],20,18)
    rod('trim',[382,204,107],[end,141,71],11)
    rod('steel',[-468,209,109],[-309,269,115],23)
    rod('trim',[-313,269,116],[-68,279,131],11)
    panel('steel',224,29,[[-184,12],[-103,-101],[46,-111],[153,26],[79,169],[-96,139]])
    rod('steel',[0,0,197],[0,0,293],137,122,20)
    for(let i=0;i<5;i++){
      const x=329+i*41
      stock('steel',[[x,169-i*8,239-i*9,71,113],[x+17,151-i*6,232-i*8,64,111]],.12)
    }
  }
  if(!far){
    a.vent(-208,311,0,142,108)
    stock('armor',[[-374,276,291,44],[-329,279,304,68],[-298,276,318,63]],.15)
    a.rod('steel',[-73,279,0],[-73,333,0],61,51,18)
    a.rod('recess',[-73,332,0],[-73,342,0],39,36,16)
    a.rod('trim',[-73,341,0],[-73,348,0],18,16,8)
    stock('steel',[[146,235,271,36],[306,225,261,39],[end-46,124,179,21]],.12)
  }
}

// Rigid twin conductors under tension, feeding the same central launch
// aperture. The lighter rifle has an exposed gap extending to the lip.
function rails(a:Carving,light:boolean,exit:number,r:number) {
  const {stock,lathe,far}=a
  const n=far?9:22
  const z=light?89:142,w=light?42:74,h=light?69:116
  const cuff=light?981:1321
  lathe('steel',0,0,[[383,193],[635,204],[cuff-77,174],[cuff,137]],n)
  stock('steel',[[536,-136,137,176],[736,-181,169,213],[cuff-75,-147,144,183],[cuff,-142,123,166]],.14)
  stock('armor',[[674,88,154,184],[812,119,212,196],[cuff-22,103,162,148],[cuff+67,78,131,124]],.16)
  stock('recess',[[cuff-57,-113,117,174],[cuff+83,-119,117,153]],.14)
  for(const s of [-1,1]){
    const {stock,panel,lathe}=a.sides(s)
    stock('steel',[[cuff-68,-h*.96,h*.96,w,z],[cuff+202,-h,h,w,z],[exit-176,-h*.78,h*.78,w*.93,z*.92],[exit-34,-h*.66,h*.66,w*.83,z*.86]],.14)
    stock('armor',[[762,-64,121,66,181],[931,-136,123,57,193],[cuff+141,-104,83,41,148],[cuff+228,-51,33,26,147]],.15)
    stock('steel',[[exit-271,-h*.69,h*.61,w*.83,z*1.34],[exit-172,-h*.87,h*.74,w*.69,z*1.27],[exit-52,-h*.69,h*.67,w*.78,z*1.14]],.17)
    stock('light',[[cuff+89,-10,9,8,z-w-2],[exit-94,-8,8,8,z*.94-w-3]],.1)
    if(far)continue
    lathe('steel',h*.71,z+w-12,[[cuff+76,18],[exit-235,15]],12)
    lathe('trim',-h*.68,z+w-12,[[cuff+54,12],[exit-226,11]],10)
    lathe('recess',0,z+w-2,[[cuff+78,27],[exit-228,23]],14)
    lathe('brass',0,z+w+5,[[cuff+87,22],[exit-217,17]],12)
    stock('trim',[[cuff+112,h-11,h+6,w*.44,z],[exit-224,h*.75,h*.83,w*.29,z*.93]],.12)
    for(let i=0;i<3;i++){
      const x=cuff+263+i*((exit-cuff-480)/3)
      panel('steel',z+w-9,38,[[x-23,-h*.51],[x+29,-h*.49],[x+47,h*.36],[x-1,h*.71],[x-29,h*.49]])
      a.sides(s).rod('trim',[x,0,z+w+22],[x,0,z+w+38],14,13,6)
    }
  }
  if(!light){
    // The axial sleeve stops behind the two clamp bands at the crown.
    lathe('recess',0,0,[[cuff-7,74],[exit-171,72],[exit-97,68]],n)
    for(const q of [cuff+476,exit-391]){
      stock('steel',[[q,-88,98,192],[q+29,-139,138,221],[q+101,-117,137,218],[q+141,-96,109,196]],.14)
      stock('armor',[[q+22,92,136,136],[q+41,99,147,178],[q+94,94,142,148]],.12)
      if(!far){
        for(const z of [-136,136])a.rod('trim',[q+59,134,z],[q+59,156,z],13,12,6)
        a.rod('steel',[q+59,121,-71],[q+59,121,71],22)
      }
    }
  }
  crown(a,exit,r,light?67:113)
}

function coil(a:Carving,exit:number,r:number) {
  const {lathe,far}=a
  const n=far?10:24
  lathe('steel',0,0,[[393,163],[793,181],[1577,133],[2077,107],[exit-64,89]],n)
  lathe('recess',0,0,[[725,206],[1476,189],[1776,159]],n)
  // Nested windings with progressively shorter acceleration stages.
  for(const [x,w,radius] of [[691,383,246],[1151,290,229],[1503,222,206],[1801,151,174]]){
    lathe('steel',0,0,[[x,radius*.89],[x+22,radius],[x+w-19,radius*.97],[x+w,radius*.89]],n)
    lathe('armor',0,0,[[x+35,radius],[x+43,radius*1.04],[x+w*.56,radius*1.01],[x+w*.61,radius*.98]],n)
    lathe('brass',0,0,[[x+w*.71,radius*.99],[x+w*.83,radius*.99]],n)
    if(!far){
      lathe('recess',0,0,[[x+7,radius],[x+32,radius]],n)
      lathe('trim',0,0,[[x+15,radius*1.015],[x+22,radius*1.015]],n)
      for(const z of [-1,1]){
        a.rod('steel',[x+34,radius*.92,z*82],[x+w*.54,radius*.9,z*86],22)
        a.rod('trim',[x+w*.27,radius*.92,z*83],[x+w*.27,radius*1.06,z*83],14,12,6)
      }
    }
  }
  for(const s of [-1,1]){
    const {stock,rod}=a.sides(s)
    stock('armor',[[529,-57,123,49,219],[924,-96,126,58,238],[1468,-109,48,38,209],[1822,-64,26,31,176]],.17)
    if(far)continue
    rod('steel',[735,-24,277],[1271,-23,259],18)
    rod('trim',[1262,-23,261],[1721,-24,209],12)
  }
  lathe('steel',0,0,[[1972,128],[2051,137],[exit-72,111]],n)
  crown(a,exit,r,129)
}

function emitter(a:Carving,exit:number,r:number){
  const {lathe,far}=a
  const n=far?10:26
  lathe('steel',0,0,[[351,178],[799,246],[958,225],[1117,171]],n)
  lathe('glass',0,0,[[877,166],[1497,162],[1636,134]],n)
  lathe('heat',0,0,[[1254,164],[1286,167]],n)
  lathe('heat',0,0,[[1308,164],[1342,163]],n)
  lathe('steel',0,0,[[1482,168],[1568,211],[1624,203],[exit-129,146]],n)
  for(const s of [-1,1]){
    const {stock,rod}=a.sides(s)
    stock('armor',[[614,-46,171,62,194],[939,-132,178,76,208],[1264,-94,112,43,198],[1343,-63,74,39,196]],.15)
    stock('steel',[[947,-141,2,39,179],[1198,-186,-31,47,192],[1488,-159,-77,31,175],[1653,-97,-43,29,152]],.15)
    for(const h of [-1,1]){
      rod('steel',[866,h*191,91],[1544,h*163,93],41,29)
      if(!far){
        rod('trim',[974,h*216,93],[1332,h*193,94],22,18)
        rod('recess',[1221,h*185,136],[1494,h*153,104],16,11)
        rod('brass',[1163,h*192,125],[1214,h*189,131],17)
      }
    }
    if(far)continue
    rod('steel',[745,35,245],[924,27,267],31)
    rod('trim',[923,27,267],[1283,31,231],16)
    stock('armor',[[1382,-101,86,37,186],[1502,-149,138,46,187],[1679,-78,71,26,158]],.14)
  }
  crown(a,exit,r,167)
  lathe('glass',0,0,[[exit-23,r*.98],[exit-19,r*.96],[exit-13,r*.79],[exit-9,r*.62]],n)
  lathe('heat',0,0,[[exit-16,r*.64],[exit-6,r*.47]],n)
  lathe('light',0,0,[[exit-10,r*.22],[exit-3,r*.19]],n)
}

export function backstopGun(id:string,far:boolean){
  const light=id==='lightrail',gauss=id==='gauss',ray=id==='entropy'
  if(id!=='railgun'&&!light&&!gauss&&!ray)return
  const exit=light?2463:gauss?2342:ray?1844:2868
  const bore=light?30:gauss?58:ray?96:61
  const fixed=billet(far),barrel=billet(far)
  chamber(fixed,light)
  if(gauss)coil(barrel,exit,bore)
  else if(ray)emitter(barrel,exit,bore)
  else rails(barrel,light,exit,bore)
  const gun=fixed.finish(),slide=barrel.finish()
  const tip=new Object3D()
  tip.name='muzzle';tip.position.x=exit*.001
  slide.name='recoil';slide.add(tip)
  gun.userData.boreDiameter=bore*.002
  gun.add(slide)
  return gun
}
