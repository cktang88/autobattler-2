import {Object3D} from 'three'
import {billet,type Carving} from './outriderMill.ts'

// The bridge exchanges the whole gun, from shoe and breech lock to the
// forward jacket. A stacked 120 fires one of two independent slides.
// Dimensions are in the same thousandths of a cell as the bearing.
function lock(a:Carving,id:string,side:number){
  const {stock,far,rod}=a
  const twin=id==='twin120',fast=id==='autocannon',hot=id==='plasma'
  const top=twin?281:hot?233:fast?188:221,foot=twin?-232:fast?-128:-175
  const end=fast?483:hot?611:twin?543:688
  stock('steel',[[-696,-53,97,106],[-514,foot+48,top-42,183],[-228,foot,top-15,231],[131,foot,top-21,227],[end,foot*.70,top*.61,169]],.16)
  stock('recess',[[-556,top-106,top-29,184],[-301,top-118,top+6,218],[49,top-91,top+6,208],[end-95,top-133,top-58,148]],.14)
  for(const s of [-1,1]){
    const {stock,panel,rod,lathe}=a.sides(s)
    stock('armor',[[-561,top-148,top-74,47,167],[-319,top-164,top+33,59,197],[-36,top-109,top+31,53,194],[213,top-124,top-18,43,177]],.12)
    stock('armor',[[223,top-124,top-23,41,174],[409,top-176,top-52,63,183],[end+72,top-183,top-102,21,123]],.13)
    stock('team',[[-214,top-113,top+37,64,192],[-139,top-124,top+37,58,195]],.13)
    rod('steel',[0,0,164],[0,0,324],151,135,far?10:22)
    stock('steel',[[23,foot+17,foot+98,41,204],[201,foot-23,foot+47,61,233],[end+112,foot*.74,foot*.62+38,37,168]],.15)
    if(far)continue
    panel('steel',193,37,[[-519,foot+74],[-391,foot],[-122,foot+9],[-78,18],[-196,top-84],[-386,top-108]])
    panel('armor',221,34,[[-469,foot+108],[-343,foot+36],[-134,foot+48],[-201,6],[-339,36]])
    lathe('steel',foot+41,218,[[216,47],[493,48],[end+32,38]],16)
    lathe('recess',foot+41,218,[[end-14,51],[end+23,47]],16)
    lathe('trim',foot+41,218,[[end-15,25],[end+213,20]],14)
    rod('steel',[147,top-74,228],[369,top-92,248],23,21)
    rod('trim',[364,top-91,248],[end-46,top-118,171],13)
    rod('steel',[-567,top-82,171],[-363,top-51,225],26)
    rod('trim',[-391,top-54,218],[-231,top-61,234],16)
    for(const x of [-333,-108])rod('steel',[x,top+16,189],[x,top+45,189],19,18,8)
  }
  stock('steel',[[-146,top-56,top+16,127],[199,top-95,top-11,143],[end,top-152,top-89,87]],.13)
  if(fast){
    const feed=a.sides(side)
    feed.stock('armor',[[-622,-46,88,51,181],[-511,-98,181,108,253],[-272,-81,164,93,262],[-199,-23,108,28,224]],.15)
    feed.stock('steel',[[-569,63,143,51,233],[-498,127,191,76,277],[-293,132,183,67,288]],.14)
    if(!far)feed.vent(-403,189,264,142,89)
  }
  if(far)return
  rod('steel',[-393,top-12,0],[-393,top+4,0],87,73,20)
  rod('trim',[-393,top+3,0],[-393,top+9,0],47,41,14)
  a.vent(76,top+4,0,149,126)
  if(!hot)a.sides(side).optic(296,top-72,138,46,'glass')
  const shoe=billet(false)
  shoe.stock('steel',[[-463,top-47,top+4,84],[-389,top-58,top+47,102],[-252,top-56,top+53,99],[-167,top-37,top+14,77]],.13)
  shoe.stock('armor',[[-401,top-9,top+48,71],[-292,top+6,top+69,82],[-248,top+12,top+53,68]],.12)
  shoe.rod('trim',[-376,top+26,-87],[-376,top+26,87],18,18,10)
  return shoe.finish()
}

function barrel(a:Carving,y:number,exit:number,r:number,id:string){
  const {lathe,stock,far}=a,n=far?9:22
  const twin=id==='twin120',belt=id==='autocannon'
  const end=belt?1022:twin?1148:1314,d=twin?69:belt?55:74
  lathe('steel',y,0,[[201,d+45],[end-177,d+44],[end,d],[exit-292,d*.77],[exit-96,d*.71]],n)
  lathe('recess',y,0,[[end-248,d+50],[end-169,d+48]],n)
  lathe('armor',y,0,[[end-179,d+43],[end-152,d+61],[end-52,d+47],[end+31,d+28],[end+59,d+9]],n)
  // A long flash hider on the belt gun, a double-baffle muzzle brake on
  // the 75, and short parallel blast deflectors on the two large tubes.
  const port=belt?306:twin?143:247
  const b=twin?82:belt?57:107
  lathe('steel',y,0,[[exit-port-88,d*.81],[exit-port-42,b*.84],[exit-port,b],[exit-21,b],[exit,b*.86],[exit,r+4],[exit-5,r],[exit-109,r]],n)
  lathe('recess',y,0,[[exit-93,r],[exit-33,r]],n)
  if(!twin){
    stock('steel',[[349,y-143,y+97,138],[676,y-126,y+124,167],[end-264,y-111,y+101,115]],.16)
    stock('armor',[[437,y+61,y+136,148],[646,y+61,y+164,164],[end-68,y+11,y+106,94],[end+57,y+27,y+66,45]],.13)
  }
  if(far)return
  lathe('trim',y,0,[[end-161,d+53],[end-144,d+62],[end-119,d+59]],n)
  lathe('recess',y,0,[[end+11,d+29],[end+47,d+26]],n)
  lathe('trim',y,0,[[exit-port-77,d*.86],[exit-port-61,d*.82]],n)
  for(const s of [-1,1]){
    const {stock,rod,lathe}=a.sides(s)
    const z=twin?113:152
    rod('steel',[374,y+9,z],[775,y+27,z+17],41,38,14)
    rod('trim',[773,y+27,z+17],[end-81,y+26,z-36],21,19,12)
    stock('steel',[[552,y-44,y+51,31,z+21],[612,y-64,y+69,48,z+13],[872,y-64,y+49,41,z+17],[end-81,y-39,y+33,24,z-33]],.14)
    if(!twin)stock('armor',[[615,y-81,y+68,37,164],[832,y-94,y+81,59,181],[end-97,y-61,y+75,31,118]],.13)
    for(let j=0;j<(belt?5:2);j++){
      const step=(port-23)/(belt?5:2)
      const x=exit-port+j*step+11
      stock('recess',[[x,y-b*.44,y+b*.29,8,b*.86],[x+step*.68,y-b*.26,y+b*.38,11,b*.92]],.12)
    }
    lathe('steel',y+d*.61,d*.49,[[end+54,12],[end+202,9],[exit-port-87,8]],8)
  }
  for(const x of [end+163,exit-port-177]){
    const w=d*(x>end+202?.88:1.02)
    lathe('steel',y,0,[[x-17,w],[x-12,w+6],[x+26,w+6],[x+33,w]],16)
  }
}

function plasma(a:Carving,exit:number,bore:number) {
  const {lathe,far}=a,n=far?10:26
  lathe('steel',0,0,[[254,169],[738,189],[881,142],[1412,137],[exit-188,113]],n)
  lathe('recess',0,0,[[813,164],[1318,155]],n)
  lathe('brass',0,0,[[898,168],[924,179],[1179,172],[1253,158]],n)
  lathe('steel',0,0,[[1241,179],[1369,187],[exit-272,144],[exit-116,163],[exit-33,143],[exit,119],[exit,bore+5],[exit-6,bore],[exit-93,bore]],n)
  lathe('glass',0,0,[[exit-79,bore],[exit-59,bore],[exit-36,bore*.7]],n)
  lathe('heat',0,0,[[exit-43,bore*.73],[exit-26,bore*.45]],n)
  for(const s of [-1,1]){
    const {stock,rod}=a.sides(s)
    stock('armor',[[544,-86,119,38,159],[708,-157,156,57,187],[1038,-82,106,51,204],[1306,-37,84,26,194]],.13)
    stock('steel',[[832,-171,-39,53,153],[1172,-179,-56,53,158],[1513,-116,-24,32,148]],.16)
    for(const h of [-1,1]){
      stock('steel',[[606,h*148-29,h*148+48,42,81],[893,h*168-48,h*168+42,46,107],[1331,h*141-38,h*141+41,39,113],[1683,h*94-31,h*94+37,33,109]],.14)
      if(far)continue
      rod('trim',[746,152*h,143],[1095,164*h,151],19)
      rod('steel',[1071,162*h,147],[1361,137*h,125],29)
      rod('recess',[1124,143*h,172],[1556,114*h,116],17)
    }
  }
  if(far)return
  for(const x of [949,1158])lathe('steel',0,0,[[x-46,169],[x-38,192],[x+31,192],[x+37,173]],24)
  lathe('heat',0,0,[[exit-162,163],[exit-144,169]],n)
  lathe('trim',0,0,[[exit-147,166],[exit-127,169]],n)
  lathe('recess',0,0,[[exit-54,148],[exit-27,143]],n)
}

export function bridgeGun(id:string,side:number,far:boolean){
  const twin=id==='twin120',fast=id==='autocannon',hot=id==='plasma'
  if(!twin&&!hot&&!fast&&id!=='cannon75')return
  const a=billet(far)
  const shoe=lock(a,id,side),gun=a.finish()
  if(shoe)for(const obj of [...shoe.children]){
    obj.userData.machine=hot?[5,0,.046,0]:[4,.158,0,0]
    gun.add(obj)
  }
  const exit=twin?2332:hot?1948:fast?2096:2381
  const aperture=twin?34:hot?73:fast?23:31
  gun.userData.boreDiameter=aperture*.002
  for(const [i,y] of (twin?[119,-119]:[0]).entries()){
    const section=billet(far)
    if(hot)plasma(section,exit,aperture)
    else barrel(section,y,exit,aperture,id)
    const slide=section.finish(),muzzle=new Object3D()
    if(hot)for(const mesh of slide.children)if(mesh.name==='heat')mesh.name='ion'
    slide.name=i?'second':'recoil'
    muzzle.name='muzzle';muzzle.position.set(exit*.001,y*.001,0)
    slide.add(muzzle)
    gun.add(slide)
  }
  return gun
}
