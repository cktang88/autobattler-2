import * as T from 'three'
import {billet,type Carving} from './outriderMill.ts'
import {siegeJaw} from './siegeTraverse.ts'
import {loadRocket} from './rocketPack.ts'

function muzzle(slide:T.Group,x:number,y=0,z=0){
  const tip=new T.Object3D()
  tip.name='muzzle'
  tip.position.set(x*.001,y*.001,z*.001)
  slide.add(tip)
}

// Forged tube, air-spaced thermal jacket, bore evacuator and an open
// two-port brake. The counterbore is cut back from the same station as
// the shot origin. Its inner lip stays on the recoiling barrel.
function longTom(a:Carving){
  const {far,lathe,stock,rod}=a
  const n=far?9:26
  lathe('steel',0,0,[[180,143],[754,139],[888,129],[1048,106],[1353,97],[3004,81]],n)
  lathe('armor',0,0,[[1002,107],[1047,121],[1171,121],[1258,110],[1881,99],[1922,92]],n)
  lathe('steel',0,0,[[1894,92],[1951,120],[2197,116],[2259,89]],n)
  lathe('armor',0,0,[[1964,115],[1992,123],[2173,121],[2192,114]],n)
  lathe('trim',0,0,[[2877,82],[2906,97],[2967,97]],n)
  lathe('steel',0,0,[[2950,96],[2993,131],[3041,131],[3041,57],[3023,53]],n)
  lathe('steel',0,0,[[3146,97],[3175,127],[3212,127],[3212,55],[3186,53]],n)
  const end=3384
  lathe('steel',0,0,[[3311,88],[3337,117],[end-9,117],[end,107],[end,57],[end-17,52],[3316,52]],n)
  lathe('recess',0,0,[[3305,53],[3322,53]],n)
  for(const d of [-1,1]){
    const y=d*97
    stock('steel',[[2991,y-29,y+29,48],[3317,y-24,y+24,42],[3352,y-17,y+17,39]],.23)
  }
  if(!far){
    for(const [x,r] of [[1063,123],[1180,123],[1428,111],[1744,107],[1895,103],[1991,127],[2167,125],[2250,96],[2853,88]]){
      lathe('steel',0,0,[[x-13,r-6],[x-9,r],[x+9,r],[x+13,r-6]],22)
    }
    lathe('trim',0,0,[[969,122],[1011,119]],24)
    lathe('team',0,0,[[1081,123],[1149,123]],24)
    lathe('recess',0,0,[[2922,98],[2931,98]],24)
    // An optical reference on top of the tube stays clear of both vents.
    stock('steel',[[2721,68,103,23],[2853,75,139,34],[2898,77,136,33]])
    lathe('steel',115,0,[[2798,16],[2798,24],[2866,25]],14)
    lathe('glass',115,0,[[2797,17],[2801,17]],14)
    for(const s of [-1,1]){
      rod('steel',[1201,53,96*s],[1874,47,83*s],9)
      rod('steel',[2012,42,112*s],[2165,42,110*s],10)
      rod('trim',[2926,0,92*s],[2926,0,104*s],13,12,6)
    }
  }
  return end
}

function mortar(a:Carving){
  const {far,lathe,stock,rod}=a
  const n=far?10:30,end=1802
  lathe('steel',0,0,[[46,185],[934,177],[1113,149],[end-123,135],[end-83,167],[end-13,167],
    [end,152],[end,85],[end-24,76],[end-193,76]],n)
  lathe('recess',0,0,[[end-201,78],[end-161,78]],n)
  lathe('armor',0,0,[[785,188],[885,192],[1088,163],[1176,164],[1211,152]],n)
  lathe('team',0,0,[[899,192],[991,180]],n)
  lathe('trim',0,0,[[1645,139],[1689,145]],n)
  if(!far){
    for(let i=0;i<9;i++){
      const x=1217+i*42,r=171-i*2
      lathe('steel',0,0,[[x,142],[x+6,r],[x+18,r],[x+18,143]],22)
    }
    for(const s of [-1,1]){
      const z=149*s
      stock('steel',[[749,-68,68,29,z],[935,-55,55,27,z],[1136,-29,29,18,z]],.28)
      rod('brass',[903,25,z*1.15],[1071,26,z*1.1],11)
      rod('steel',[1081,0,z],[1081,0,z*1.21],23,20,8)
    }
  }
  return end
}

// An indexed three-tube recoiling block. Short steps at the forward
// ends keep all three blast baffles clear of their neighbours.
function salvo(a:Carving){
  const {far,lathe,stock}=a
  const n=far?8:18
  const bores:[[number,number,number],[number,number,number],[number,number,number]]=[
    [2367,-62,-164],[2487,102,0],[2367,-62,164]
  ]
  for(const [end,y,z] of bores){
    lathe('steel',y,z,[[265,99],[1022,76],[end-211,55],[end-172,68],[end-136,67]],n)
    lathe('armor',y,z,[[885,90],[963,91],[1082,84],[1558,73],[1587,69]],n)
    lathe('steel',y,z,[[end-145,66],[end-110,84],[end-11,81],
      [end,76],[end,37],[end-16,31],[end-137,31]],n)
    lathe('recess',y,z,[[end-141,32],[end-121,32]],n)
    if(far)continue
    for(const [p,r] of [[1124,86],[1385,83],[1544,81],[1910,67],[end-140,73]]){
      lathe('steel',y,z,[[p-11,r-6],[p-7,r],[p+7,r],[p+11,r-6]],16)
    }
    for(let j=0;j<3;j++){
      const x=end-98+j*29
      lathe('recess',y,z,[[x,84],[x+13,84]],16)
    }
    stock('steel',[[1170,y+70,y+88,16,z],[1531,y+55,y+79,15,z]],.12)
  }
  return bores
}

function loadFrame(a:Carving,id:string){
  const {far,stock,lathe}=a
  const jaw=siegeJaw(id),h=id==='barrage'?207:id==='firebomb'?183:145
  const w=jaw-69
  // The recoil cylinders are fixed to the trunnion. The ram rods
  // telescope into them with the sliding tube, without changing scale.
  stock('recess',[[-364,-h,h-4,w-41],[-279,-h-24,h+13,w-6],[286,-h-18,h-3,w],[418,-h+12,h-25,w-27]])
  stock('steel',[[-316,-h-11,h,w-32],[-217,-h-53,h+23,w-6],[229,-h-42,h+14,w+6],
    [483,-h-43,h-21,w],[649,-h-31,h-42,w-55]],.25)
  stock('armor',[[-215,h-29,h+39,w-26],[-69,h-7,h+79,w],[189,h-21,h+68,w-21],
    [426,h-26,h+31,w-51],[532,h-61,h-8,w-73]])
  stock('steel',[[-61,h+36,h+102,66],[178,h+27,h+91,69],[254,h+15,h+58,49]])
  if(!far){
    a.optic(232,h+43,0,28,'heat')
    a.vent(93,h+77,w-66,145,58)
    a.vent(93,h+77,66-w,145,58)
  }
  for(const s of [-1,1]){
    const {rod,panel,stock,lathe}=a.sides(s)
    rod('steel',[0,0,w-19],[0,0,jaw+16],163,159,far?10:24)
    rod('recess',[0,0,jaw-39],[0,0,jaw-18],181,179,far?10:24)
    panel('armor',w+7,28,[[-203,-h+16],[96,-h-18],[474,-h-21],
      [641,-h+32],[607,49],[337,118],[69,h+1],[-232,h-29]])
    const y=-h+64,z=jaw-85
    lathe('steel',y,z,[[225,62],[330,76],[624,69],[676,58],[698,59]],far?8:18)
    stock('armor',[[215,8,88,37,z],[490,4,144,65,z],[734,36,110,38,z-28],[785,59,85,15,z-37]],.246)
    if(far)continue
    lathe('armor',y,z,[[343,71],[372,81],[522,78],[543,72]],18)
    lathe('trim',y,z,[[644,69],[661,68]],18)
    rod('steel',[274,92,z+42],[599,141,z+45],13)
    rod('brass',[379,116,z+46],[506,134,z+49],12)
    for(const x of [285,562]){
      rod('steel',[x,63,z+31],[x,63,z+77],28,26,10)
      rod('trim',[x,63,z+73],[x,63,z+85],15,14,6)
    }
  }
  // Falling block and loading tray move in distinct stages of the cycle.
  const block=billet(far)
  block.stock('steel',[[-429,-h+33,h-41,w-49],[-411,-h+2,h-5,w-25],[-349,-h+8,h-8,w-16]])
  block.stock('armor',[[-429,-h+45,h-44,w-89],[-417,-h+21,h-28,w-52]])
  block.lathe('recess',0,0,[[-442,h*.54],[-413,h*.63]],far?8:18)
  block.lathe('steel',0,0,[[-449,h*.39],[-432,h*.5]],far?8:18)
  block.lathe('brass',0,0,[[-454,h*.24],[-446,h*.24]],far?8:18)
  const action=block.finish()
  action.name='action'
  if(!far){
    const tray=billet(false)
    tray.stock('steel',[[-478,-h-37,-h-15,w-25],[-306,-h-35,-h-7,w-47]])
    for(const sign of [-1,1]){
      const z=(w-31)*sign
      tray.rod('steel',[-449,-h-9,z],[-178,-h-8,z],19)
      tray.rod('trim',[-449,-h-9,z],[-356,-h-6,z],20)
    }
    const f=tray.finish()
    // The lowest corner clears the turning well even at full feed
    // with the block dropped and the muzzle at maximum elevation.
    for(const part of f.children)part.userData.machine=[4,-.062,0,0]
    action.add(...f.children.slice())
  }
  // Breech cylinder and exposed guide sleeves use the full recoil travel.
  const barrel=billet(far)
  lathe('steel',-h+32,0,[[367,45],[741,43]],far?8:16)
  for(const s of [-1,1]){
    const y=-h+64,z=jaw-85
    const {lathe,stock}=barrel.sides(s)
    lathe('trim',y,z,[[422,37],[858,37]],far?7:14)
    lathe('steel',y,z,[[805,51],[870,58],[905,46]],far?8:16)
    stock('steel',[[813,y-32,y+42,47,z-20],[879,y-38,y+44,69,z-28],[922,y-31,y+22,74,z-65]],.241)
  }
  return {barrel,action}
}

// The warheads sit down inside separate canisters. Their exhaust path
// through the open carriage tail remains free when the rack pitches.
function rocketRack(far:boolean){
  const a=billet(far),payload=new T.Group(),locks=billet(far)
  const jaw=siegeJaw('mlrs')
  const n=far?8:22,x0=-397,end=1468
  const tips:[number,number][]=[]
  // Two removable sixpacks, each three cells high and two across.
  for(const s of [-1,1]){
    const {stock,rod,panel,lathe}=a.sides(s)
    const z=208
    rod('steel',[0,0,367],[0,0,jaw+15],160,164,far?10:26)
    rod('recess',[0,0,401],[0,0,jaw-16],176,183,far?9:22)
    stock('steel',[[-238,-264,260,178,z],[1073,-257,247,183,z],[1227,-236,219,164,z]])
    stock('armor',[[-283,243,277,138,z],[-157,230,307,194,z],[196,230,298,183,z],
      [382,225,266,157,z]])
    stock('armor',[[863,218,264,169,z],[965,227,298,179,z],
      [1073,221,282,174,z],[1247,211,237,142,z]])
    stock('steel',[[347,236,265,152,z],[879,237,265,151,z]])
    for(const d of [-1,1]){
      const rail=z+d*126
      stock('armor',[[303,236,276,43,rail],[525,247,305,41,rail],[898,242,278,39,rail]])
    }
    stock('team',[[254,277,296,159,z],[308,273,289,153,z]],.081)
    panel('steel',376,29,[[-267,-186],[-48,-254],[746,-239],[1171,-184],
      [1201,125],[1117,246],[506,257],[-104,263],[-293,205]])
    panel('armor',402,25,[[180,-167],[670,-187],[1123,-114],[1182,131],
      [1042,208],[397,227],[233,122]])
    if(!far){
      a.vent(132,304,z*s,254,198)
      for(const p of [69,1007]){
        stock('steel',[[p-23,-284,-213,188,z],[p+23,-288,-209,191,z]])
        stock('steel',[[p-19,238,314,186,z],[p+19,238,314,186,z]])
        panel('steel',401,30,[[p-19,-254],[p+21,-254],[p+37,246],[p-17,246]])
        for(const y of [-176,152])rod('trim',[p,y,426],[p,y,444],16,15,6)
      }
      rod('steel',[532,303,z+131],[1001,302,z+131],14)
      panel('steel',424,14,[[341,71],[418,-99],[728,-133],[915,-96],
        [884,-40],[684,-66],[607,118],[438,150]])
      panel('recess',435,9,[[421,54],[465,-56],[573,-62],[543,83],[460,95]],0)
      for(let j=0;j<4;j++){
        const y=-38+j*29,x=452-j*5
        panel('steel',442,14,[[x,y-8],[x+115,y-17],[x+109,y],[x,y+17]],0)
      }
      rod('steel',[956,185,429],[657,185,429],12)
      for(const x of [674,804,953]){
        rod('trim',[x,185,425],[x,185,444],18,16,6)
      }
      rod('trim',[770,31,423],[941,31,433],13)
      for(const p of [756,958])rod('steel',[p,31,411],[p,31,452],25,24,10)
      // A removable cassette carries its own insulated release ram.
      // Its shuttle walks aft as the feed empties, between the rails.
      stock('recess',[[328,258,269,88,z],[924,254,269,87,z]])
      const cover=locks.sides(s)
      for(const d of [-1,1]){
        const line=z+d*52
        lathe('trim',278,line,[[302,14],[891,14]],14)
        lathe('steel',278,line,[[373,22],[409,22],[424,18],[554,18]],14)
        cover.lathe('steel',278,line,[[612,21],[667,22],[689,19],[823,19],[844,22]],14)
        cover.lathe('brass',278,line,[[678,24],[689,24]],14)
        rod('steel',[1127,203,line],[1254,169,line],19,17)
      }
      cover.stock('steel',[[734,265,312,78,z],[817,263,322,86,z],[872,262,299,82,z]])
      for(const x of [368,542,892]){
        rod('steel',[x,246,58],[x,293,72],19,17)
        rod('trim',[x,293,72],[x,307,72],11,11,8)
      }
    }
    for(const y of [-161,0,161])for(const c of [119,286]){
      lathe('steel',y,c,[[x0,67],[x0+19,79],[1020,78],[1350,70],[end-92,78],[end-11,78],
        [end,74],[end,58],[end-16,54],[end-127,54]],n)
      lathe('recess',y,c,[[end-133,55],[end-118,55]],n)
      if(!far){
        lathe('recess',y,c,[[x0-3,58],[x0+2,58]],14)
        lathe('trim',y,c,[[end-102,64],[end-46,79],[end-32,79],[end-98,65]],22)
        lathe('recess',y,c,[[end-97,67],[end-30,79],[end-21,79],[end-96,67]],22)
        lathe('steel',y,c,[[x0-15,68],[x0+14,76],[x0+23,78],[x0+31,76]],18)
        lathe('recess',y,c,[[x0-25,45],[x0-18,61],[x0,62]],18)
        lathe('armor',y,c,[[1232,78],[1322,76]],16)
      }
      const rounds=billet(far)
      rounds.lathe('steel',y,c*s,[[end-121,45],[end-46,45],[end-28,38]],n)
      rounds.lathe('armor',y,c*s,[[end-36,42],[end-22,34],[end-12,23],[end-7,11]],n)
      if(!far){
        rounds.lathe('brass',y,c*s,[[end-42,45],[end-35,44]],18)
        rounds.lathe('steel',y,c*s,[[end-9,15],[end-5,8]],16)
      }
      loadRocket(payload,rounds.finish(),tips.length,12)
      tips.push([y,c*s])
    }
  }
  const gun=a.finish()
  if(!far){
    const shuttle=locks.finish()
    for(const part of [...shuttle.children]){
      part.userData.machine=[4,-.169,0,0]
      gun.add(part)
    }
  }
  payload.name='payload'
  payload.userData.ram=.25
  gun.add(payload)
  for(const [y,z] of tips)muzzle(gun,end,y,z)
  gun.userData.store={length:1.68,diameter:.09,exposed:false}
  return gun
}

export function siegeBreech(far:boolean,id:string){
  if(id==='mlrs')return rocketRack(far)
  const receiver=billet(far)
  const {barrel,action}=loadFrame(receiver,id)
  const gun=receiver.finish()
  const tips=id==='barrage'?salvo(barrel):[[id==='firebomb'?mortar(barrel):longTom(barrel),0,0]]
  const slide=barrel.finish()
  slide.name='recoil'
  for(const [x,y,z] of tips)muzzle(slide,x,y,z)
  gun.add(slide,action)
  gun.userData.boreDiameter=id==='barrage'?.062:id==='firebomb'?.152:.104
  return gun
}
