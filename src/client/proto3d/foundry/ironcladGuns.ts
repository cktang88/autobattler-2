import {smoothbore} from './smoothbore.ts'
import {Object3D,type Group} from 'three'
import {projectorWorks} from './projectorWorks.ts'
import {energyProjector} from './energyProjectors.ts'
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
    stock('armor',[[223,top-124,top-23,41,174],[409,top-176,top-52,63,183],[end+72,top-183,top-102,21,twin?141:123]],.13)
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
  const belt=id==='autocannon'
  const end=belt?1022:1314,d=belt?55:74
  lathe('steel',y,0,[[201,d+45],[end-177,d+44],[end,d],[exit-292,d*.77],[exit-96,d*.71]],n)
  lathe('recess',y,0,[[end-248,d+50],[end-169,d+48]],n)
  lathe('armor',y,0,[[end-179,d+43],[end-152,d+61],[end-52,d+47],[end+31,d+28],[end+59,d+9]],n)
  // A long flash hider on the belt gun, a double-baffle muzzle brake on
  // the 75.
  const port=belt?306:247
  const b=belt?57:107
  lathe('steel',y,0,[[exit-port-88,d*.81],[exit-port-42,b*.84],[exit-port,b],[exit-21,b],[exit,b*.86],[exit,r+4],[exit-5,r],[exit-109,r]],n)
  lathe('recess',y,0,[[exit-93,r],[exit-33,r]],n)
  stock('steel',[[349,y-143,y+97,138],[676,y-126,y+124,167],[end-264,y-111,y+101,115]],.16)
  stock('armor',[[437,y+61,y+136,148],[646,y+61,y+164,164],[end-68,y+11,y+106,94],[end+57,y+27,y+66,45]],.13)
  if(far)return
  lathe('trim',y,0,[[end-161,d+53],[end-144,d+62],[end-119,d+59]],n)
  lathe('recess',y,0,[[end+11,d+29],[end+47,d+26]],n)
  lathe('trim',y,0,[[exit-port-77,d*.86],[exit-port-61,d*.82]],n)
  for(const s of [-1,1]){
    const {stock,rod,lathe}=a.sides(s)
    const z=152
    rod('steel',[374,y+9,z],[775,y+27,z+17],41,38,14)
    rod('trim',[773,y+27,z+17],[end-81,y+26,z-36],21,19,12)
    stock('steel',[[552,y-44,y+51,31,z+21],[612,y-64,y+69,48,z+13],[872,y-64,y+49,41,z+17],[end-81,y-39,y+33,24,z-33]],.14)
    stock('armor',[[615,y-81,y+68,37,164],[832,y-94,y+81,59,181],[end-97,y-61,y+75,31,118]],.13)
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

// Capture the stacked sliding jackets in a common forward guide. The
// space between bore axes has to admit either jacket through
// the complete recoil stroke while the other tube stays at battery.
function twinGuide(gun:Group,far:boolean){
  const m=projectorWorks(far).section(gun)
  for(const s of [-1,1]){
    const y=119*s
    m.turn('steel',y,0,far?[[577,94],[577,137],[715,123],[715,94],[577,94]]:
      [[562,114],[562,119],[573,124],[643,124],[662,120],[706,120],
        [716,125],[729,125],[733,119],[729,114],[562,114]],24)
    // The front register sits past the moving heat jacket. The struts
    // meet on either side, leaving the sleeve between the two bores open.
    m.turn('steel',y,0,far?[[1374,77],[1374,96],[1486,96],[1486,77],[1374,77]]:
      [[1374,78],[1374,89],[1392,97],[1437,97],[1459,87],[1484,87],
        [1491,81],[1491,78],[1374,78]],far?24:20)
    const c=m.sides(s)
    if(far){
      // One continuous web carries both annuli beyond inspection range.
      c.panel('steel',117,43,[[397,-128],[726,-165],[1407,-142],
        [1446,97],[414,158]])
      c.panel('armor',151,28,[[481,-32],[1104,-89],[1351,-34],[762,62],[477,100]])
      c.rod('steel',[1414,-119,115],[1414,119,115],31,31,6)
      continue
    }
    // Sight along opposite sides of the stack from the fixed guide.
    // Seat the optical boss in the wall of the forward ring (78–97).
    // Its foot must leave the whole bore clear for the recoiling jacket.
    c.rod('steel',[1410,y,85],[1410,y,119],33,34,12)
    c.optic(1482,y,107,23,'glass')
    // Only the outer halves have room for the extra armour shell.
    m.casing('armor',y,0,s<0?Math.PI:0,2.84,
      [[457,119],[476,141],[555,153],[622,144],[703,129],[711,118]],s*26,12)
    c.stock('steel',[[366,-86,112,36,181],[496,-143,129,52,169],
      [654,-117,126,31,153],[733,-80,83,24,143],[896,-41,47,16,132]],.16)
    c.panel('armor',158,34,[[422,-43],[583,-112],[708,-85],[804,-17],[783,24],
      [559,126],[441,108]],.14)
    c.stock('steel',[[698,-61,63,23,146],[884,-28,45,23,141],[1194,-60,16,20,143],
      [1365,-105,102,31,117],[1447,-107,109,23,103]],.18)
    c.panel('armor',141,31,[[710,-48],[1097,-92],[1324,-84],[1418,-43],
      [1256,-14],[855,39],[703,52]],.132)
    c.stock('armor',[[1306,-75,82,22,130],[1389,-138,154,29,107],
      [1436,-156,149,26,101],[1473,-86,101,21,100]],.18)
    c.rod('steel',[715,98,162],[942,146,160],28,26,14)
    c.rod('trim',[931,144,160],[1211,133,152],16,15,14)
    c.rod('steel',[1181,134,153],[1364,96,133],23,27,14)
    c.rod('brass',[1181,134,153],[1200,131,151],24,24,14)
    c.panel('steel',170,9,[[842,-40],[1019,-68],[1192,-63],[1068,-24],[861,0]],.18)
    c.rod('steel',[1394,83,118],[1394,83,156],31,26,12)
    c.rod('trim',[1394,83,155],[1394,83,164],17,17,6)
    m.band('trim',y,0,1459,1472,89,2,18)
    // The lower piston rod on the cradle ends in an eye, pinned through
    // this cheek. A capped pressure return is visible above the guide.
    c.stock('steel',[[601,-169,-33,35,175],[682,-224,-71,56,189],
      [759,-220,-91,42,197],[797,-176,-131,24,185]],.18)
    c.rod('steel',[725,-188,159],[725,-188,249],43,39,16)
    c.rod('trim',[725,-188,245],[725,-188,259],28,24,18)
    c.rod('recess',[725,-188,258],[725,-188,262],14,14,6)
    c.panel('steel',190,11,[[463,-23],[606,-71],[689,-39],[705,0],[528,72],[472,54]])
    c.rod('steel',[462,158,173],[693,118,159],29,26,16)
    c.rod('trim',[514,149,170],[562,141,167],31,31,16)
    c.rod('steel',[687,119,162],[727,87,139],25,23,14)
    for(const [x,y] of [[514,19],[652,-23]]){
      c.rod('trim',[x,y,199],[x,y,216],21,18,10)
      c.rod('recess',[x,y,212],[x,y,219],11,11,6)
    }
    m.casing('trim',y,0,s<0?Math.PI:0,3.28,[[674,120],[678,127],[691,126],[693,120]],0,15)
    m.conduit('steel',8,[[408,177,171*s],[466,189,170*s],[562,175,168*s],[624,142,152*s]])
  }
  m.seal()
}

// Each muzzle reference mirror follows its own tube. The opposite
// hoods keep the two independent strokes visible from above. Mount the
// collar ahead of the guide even when the slide is at full setback.
function mirror(slide:Group,far:boolean,s:number){
  const m=projectorWorks(far).section(slide),c=m.sides(s),y=119*s
  if(far){
    c.stock('steel',[[784,y-23,y+26,25,65],[804,y-34,y+54,47,86],[851,y-15,y+33,28,67]],0)
    m.seal()
    return
  }
  // A split saddle wraps the tube between its two retaining bands.
  // Its lower jaw carries the mirror even with the hood removed.
  m.casing('steel',y,0,s*Math.PI/2,5.76,[[775,46],[781,61],[845,62],[850,46]],0,22)
  c.stock('steel',[[787,y-18,y+18,26,64],[800,y-35,y+32,45,88],
    [825,y-29,y+31,44,86],[852,y-14,y+14,24,67]],.19)
  c.stock('steel',[[783,y-42,y-24,37,81],[799,y-52,y-19,46,88],
    [828,y-48,y-26,33,68],[843,y-37,y-23,21,61]],.18)
  c.stock('armor',[[783,y+33,y+48,33,68],[794,y+39,y+65,63,68],
    [820,y+40,y+66,64,68],[846,y+37,y+51,29,54]],.23)
  c.rod('steel',[802,y,107],[788,y,107],29,28,12)
  c.rod('trim',[789,y,107],[786,y,107],21,19,12)
  c.rod('glass',[787,y,107],[785,y,107],15,15,12)
  for(const x of [799,822]){
    c.rod('steel',[x,y+27,93],[x,y+68,93],10,9,8)
    c.rod('trim',[x,y+67,93],[x,y+72,93],6,6,6)
  }
  m.seal()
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
  if(hot){
    // The bridge and its captive bearing are built in cells. Extend only
    // the new slide along X; the locator is extracted before the bake.
    const emitter=energyProjector('plasma',far,true),reach=1.948
    const slide=emitter.getObjectByName('recoil')!
    slide.scale.x=reach
    for(const part of slide.children){
      if(part.name==='muzzle')part.position.x=reach
      const act=part.userData.machine
      if(act?.[0]===5)part.userData.machine=[5,act[1]*reach,act[2],act[3]]
    }
    gun.userData.boreDiameter=emitter.userData.boreDiameter
    gun.add(slide)
    return gun
  }
  if(twin){
    twinGuide(gun,far)
    const pair=smoothbore('twin120',far,'stack')
    gun.userData.boreDiameter=pair.userData.boreDiameter
    for(const slide of [...pair.children] as Group[]){
      const muzzle=slide.getObjectByName('muzzle')!
      mirror(slide,far,Math.sign(muzzle.position.y))
      slide.scale.x=2.332
      muzzle.position.x=2.332
      gun.add(slide)
    }
    return gun
  }
  const exit=fast?2096:2381
  const aperture=fast?23:31
  gun.userData.boreDiameter=aperture*.002
  const section=billet(far)
  barrel(section,0,exit,aperture,id)
  const slide=section.finish(),muzzle=new Object3D()
  slide.name='recoil'
  muzzle.name='muzzle';muzzle.position.set(exit*.001,0,0)
  slide.add(muzzle)
  gun.add(slide)
  return gun
}
