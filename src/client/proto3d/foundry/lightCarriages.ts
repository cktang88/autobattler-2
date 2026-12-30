import type {Group} from 'three'
import {machinery} from './lightMechanisms.ts'

const sides=[-1,1]

// The paired feed cassettes on Striker sit behind the free end of the
// gun. Their rammers open toward the tail, clear of either rising breech.
export function strikerFeed(deck:Group,far:boolean,twin:boolean){
  const {fixed,swing,move,finish}=machinery(deck,far)
  const p=twin?594:418
  if(far){
    for(const s of sides){
      const {stock}=fixed.sides(s)
      stock('armor',[[-889,317,382,38,p],[-812,339,446,73,p+12],[-746,405,438,61,p+14]])
      if(twin)stock('steel',[[-327,465,512,42,100],[-236,482,543,55,102],[-167,497,537,45,106]])
    }
    finish()
    return deck
  }
  for(const s of sides){
    const {stock,rod}=fixed.sides(s)
    stock('steel',[[-875,271,399,61,p],[-794,304,436,82,p+19],[-659,364,451,94,p+16]],.14)
    for(const d of [-1,1]){
      const z=p+13+62*d
      rod('steel',[-883,398,z],[-671,444,z],17,21,12)
      rod('trim',[-932,387,z],[-828,411,z],11)
      rod('steel',[-748,399,z],[-759,437,z],19)
      rod('steel',[-690,417,z],[-697,461,z],16)
    }
    if(twin){
      rod('steel',[-163,518,42],[-163,518,171],14)
      stock('steel',[[-298,461,509,12,155],[-189,483,531,19,162],[-129,465,527,14,158]])
    }else{
      stock('steel',[[235,247,296,54,418],[347,224,318,78,413],[423,245,289,68,410]])
      for(const z of [353,467])rod('steel',[313,295,z],[457,274,z],13)
    }
  }
  move('feed',-88,-19,0,a=>{
    for(const s of sides){
      const {stock,rod}=a.sides(s)
      stock('steel',[[-902,326,378,43,p],[-859,336,427,71,p+7],
        [-784,392,454,93,p+18],[-753,401,437,74,p+18]],.16)
      stock('armor',[[-893,364,399,51,p],[-842,403,438,63,p+8],[-792,433,457,65,p+11]],.15)
      rod('steel',[-873,367,p+63],[-861,414,p+72],14)
      rod('trim',[-862,388,p+68],[-837,427,p+79],9)
      rod('steel',[-882,401,p-48],[-882,401,p+48],12)
      stock('recess',[[-863,401,423,17,p+18],[-806,436,453,21,p+17]])
      rod('steel',[-856,425,p+17],[-806,448,p+17],8)
    }
  })
  if(!twin)move('recoil',67,-12,0,a=>{
    for(const s of sides){
      const {stock,rod}=a.sides(s)
      stock('armor',[[291,285,321,54,410],[349,269,329,77,413],[459,264,294,48,416]])
      rod('steel',[331,314,410],[416,294,411],13)
    }
  })
  else swing('vent','xy',-163,518,-.63,a=>{
    for(const sign of sides){
      const {stock,rod}=a.sides(sign)
      stock('steel',[[-338,498,522,36,103],[-237,503,542,55,102],[-157,509,536,47,101]])
      stock('armor',[[-326,516,536,38,102],[-254,525,553,47,103],[-202,531,548,41,104]])
      rod('steel',[-303,531,102],[-229,550,102],9)
    }
  })
  finish()
  return deck
}

// Scorpion channels its discharge through two high capacitor saddles.
// Outboard piano hinges leave a clear channel between them even fully
// deployed. Each impact also shifts the coupler along its upper guide.
export function scorpionBanks(deck:Group,far:boolean){
  const {fixed,swing,move,finish}=machinery(deck,far)
  if(far){
    for(const s of sides)fixed.sides(s).stock('armor',[[-1631,726,853,68,469],
      [-1547,788,881,122,446],[-1377,788,887,117,448],[-1282,768,844,87,483]])
    finish()
    return deck
  }
  for(const s of sides){
    const {rod,stock}=fixed.sides(s)
    stock('steel',[[-1639,701,821,38,565],[-1508,723,839,42,589],[-1270,687,821,33,584]])
    rod('steel',[-1632,819,577],[-1275,819,577],22,25,14)
    rod('steel',[-982,673,434],[-737,783,436],38,34,14)
    for(const x of [-1543,-1376]){
      rod('steel',[x,730,585],[x,827,586],28)
      rod('trim',[x-18,818,577],[x+18,818,577],26)
    }
    rod('trim',[-985,682,434],[-710,804,462],24)
    rod('steel',[-623,763,534],[-512,727,531],34)
    for(const x of [-1505,-1440,-1375])rod('brass',[x,789,340],[x,824,499],16,14)
    swing('vent','yz',819,577*s,.89*s,a=>{
      const {stock,rod}=a.sides(s)
      stock('steel',[[-1631,807,841,66,492],[-1547,799,868,136,441],
        [-1377,808,867,127,443],[-1282,804,846,88,502]],.16)
      stock('armor',[[-1598,842,866,59,457],[-1533,851,889,98,445],
        [-1391,847,892,112,444],[-1332,838,869,63,466]],.16)
      stock('recess',[[-1545,881,891,53,445],[-1474,874,904,46,453],[-1381,875,893,39,461]])
      for(const x of [-1547,-1385]){
        rod('steel',[x,843,351],[x,853,530],19)
        rod('trim',[x,859,352],[x,870,352],12,12,7)
      }
      rod('steel',[-1602,817,339],[-1357,835,333],16)
      rod('trim',[-1520,799,375],[-1393,805,375],14)
    })
  }
  move('recoil',-102,-39,0,a=>{
    for(const sign of sides){
      const {stock,rod}=a.sides(sign)
      stock('steel',[[-809,715,792,63,441],[-716,706,838,81,453],[-608,753,832,97,464]],.18)
      stock('armor',[[-790,773,794,51,457],[-651,807,859,79,467],[-575,766,825,66,459]])
      rod('steel',[-776,769,522],[-659,810,552],19)
    }
  })
  finish()
  return deck
}

// The split brow on Outrider shields its sight during a strike.
// In the single-weapon fit the same cable take-up is mounted behind
// the two side coolers instead, away from the barrel centreline.
export function outriderShield(deck:Group,far:boolean,tool:boolean,paired:boolean){
  const {fixed,swing,move,finish}=machinery(deck,far)
  if(far){
    if(paired){
      const y=tool?305:351
      fixed.stock('armor',[[-122,y-31,y+17,36],[-66,y-31,y+38,57],[6,y-35,y+15,47]])
      fixed.stock('steel',[[49,y-45,y+11,47],[96,y-49,y+1,74],[191,y-91,y-49,46]])
    }else for(const s of sides)fixed.sides(s).stock('armor',[[-177,202,249,38,218],
      [-141,189,264,53,216],[-84,196,249,44,211]])
    finish()
    return deck
  }
  if(paired){
    const y=tool?305:351
    fixed.rod('steel',[7,y+6,-77],[7,y+6,77],10)
    for(const s of sides){
      const {stock,rod}=fixed.sides(s)
      stock('steel',[[-38,y-35,y+12,16,68],[16,y-31,y+13,18,73],[46,y-34,y,15,76]])
      rod('steel',[71,y-21,63],[136,y-46,74],14)
      rod('trim',[7,y+7,74],[7,y+7,85],6,6,7)
      rod('steel',[94,y-22,59],[167,y-44,66],11)
    }
    swing('vent','xy',7,y+6,-.738,({stock,rod})=>{
      stock('steel',[[-124,y-7,y+9,41],[-66,y+3,y+31,61],[9,y-3,y+16,55]])
      stock('armor',[[-121,y+4,y+21,31],[-65,y+17,y+39,53],[-23,y+15,y+29,51]])
      rod('steel',[-97,y+23,0],[-43,y+36,0],8)
    })
    move('recoil',63,-21,0,({stock,rod})=>{
      stock('steel',[[49,y-37,y+8,47],[96,y-45,y+1,74],
        [167,y-65,y-32,71],[202,y-73,y-57,42]])
      stock('armor',[[77,y-6,y+13,53],[113,y-24,y+7,68],[189,y-64,y-36,56]])
      for(const s of sides)rod('steel',[96,y-14,s*62],[151,y-40,s*67],8)
    })
  }else{
    for(const s of sides){
      const {rod,stock}=fixed.sides(s)
      stock('steel',[[-196,184,228,41,216],[-153,185,232,52,205],[-64,194,224,41,222]])
      rod('steel',[-236,228,221],[-97,228,212],10,11)
      rod('steel',[-90,232,161],[-90,232,268],10)
    }
    swing('vent','xy',-90,232,-.78,a=>{
      for(const s of sides)a.sides(s).stock('armor',[[-177,223,249,38,218],
        [-141,231,264,53,216],[-84,224,249,44,211]])
    })
    move('recoil',-57,-9,0,a=>{
      for(const s of sides){
        const {stock,rod}=a.sides(s)
        stock('steel',[[-324,163,213,38,209],[-269,182,241,54,212],[-219,196,239,51,208]])
        rod('steel',[-258,239,177],[-258,239,251],8)
      }
    })
  }
  finish()
  return deck
}

// Jackal can keep scanning on the existing, independent mast. Shutters
// slide fore and aft inboard of it and purge air through the gills on
// the outer cheek, below the keep-out plane of a rearward shot.
export function jackalGills(hull:Group,far:boolean){
  const {fixed,swing,move,finish}=machinery(hull,far)
  if(far){
    for(const s of sides)fixed.sides(s).stock('steel',[[-821,333,419,46,332],
      [-757,363,444,68,332],[-613,345,437,61,331],[-571,345,403,51,329]])
    finish()
    return
  }
  for(const s of sides){
    const {rod,stock}=fixed.sides(s)
    stock('steel',[[-837,338,402,19,268],[-731,357,423,18,251],[-557,342,411,31,273]])
    stock('steel',[[-843,339,398,31,396],[-747,356,423,17,403],[-568,321,416,24,392]])
    rod('steel',[-834,318,504],[-654,310,501],14,14,12)
    rod('steel',[-887,397,263],[-515,398,263],12)
    rod('trim',[-804,413,397],[-518,405,392],8,7)
    for(const x of [-801,-587]){
      rod('steel',[x,319,397],[x,418,397],16)
      rod('trim',[x,416,397],[x,424,397],8,8,7)
    }
    swing('vent','yz',314,504*s,-.39*s,a=>{
      const {panel,rod}=a.sides(s)
      panel('steel',495,21,[[-839,213],[-717,195],[-664,286],[-680,322],[-802,320]])
      panel('armor',510,16,[[-824,229],[-725,214],[-700,261],[-705,293],[-798,304]])
      rod('steel',[-814,281,524],[-729,264,527],9)
    })
  }
  for(const d of [-1,1]){
    const x=-686+57*d
    move('feed',d*77,d*3,0,a=>{
      for(const s of sides){
        const {stock,rod}=a.sides(s)
        stock('steel',[[x-54,399,419,71,334],[x-29,401,432,73,333],
          [x+42,404,429,71,331],[x+52,396,421,57,333]])
        stock('armor',[[x-41,419,432,48,332],[x-17,421,445,59,332],[x+42,419,437,53,332]])
        rod('steel',[x-35,416,399],[x+32,419,399],12)
        rod('steel',[x-41,424,284],[x-41,424,375],10)
      }
    })
  }
  finish()
}

// Riot has two sealed return chutes outboard of the gun trenches.
// The toothed roller cover pulls out on charging. The smaller feed
// door opens across it to reveal the chute, never across a breech.
export function riotFeed(deck:Group,far:boolean,offset:number){
  const {fixed,swing,move,finish}=machinery(deck,far)
  const p=Math.max(offset*1000-25,442)
  if(far){
    for(const s of sides)fixed.sides(s).stock('armor',[[-842,393,461,47,p+48],
      [-752,427,509,78,p+45],[-644,397,481,56,p+57]])
    finish()
    return deck
  }
  for(const s of sides){
    const {stock,rod}=fixed.sides(s)
    stock('steel',[[-916,239,414,63,p+73],[-817,294,439,108,p+92],
      [-672,332,438,113,p+95],[-586,301,424,91,p+121]],.18)
    rod('steel',[-816,466,p+114],[-608,464,p+114],24,22)
    rod('steel',[-977,335,p+115],[-738,349,p+134],26,39)
    rod('steel',[-985,267,p+88],[-794,286,p+128],21)
    for(let i=0;i<5;i++){
      const x=-811+i*39
      rod('steel',[x,421,p+121],[x,422,p+179],18,16,10)
      rod('trim',[x,423,p+169],[x,423,p+185],11,9,8)
    }
    rod('trim',[-1018,334,p+112],[-934,337,p+118],19,18)
    rod('steel',[-859,397,p+91],[-798,468,p+109],25,21)
    rod('steel',[-627,379,p+151],[-648,463,p+114],25,21)
    swing('feed','yz',464,(p+114)*s,.95*s,a=>{
      const {stock,rod}=a.sides(s)
      stock('steel',[[-842,435,466,59,p+48],[-772,463,501,93,p+44],
        [-669,449,492,76,p+59],[-621,437,463,43,p+87]],.14)
      stock('armor',[[-823,455,479,31,p+46],[-755,486,513,68,p+43],
        [-644,458,488,39,p+57]],.11)
      rod('steel',[-788,487,p+78],[-688,500,p+78],11)
      rod('steel',[-797,478,p+16],[-684,487,p+19],11)
      stock('recess',[[-781,496,501,17,p+45],[-749,503,518,22,p+48],[-684,485,493,16,p+47]])
    })
  }
  move('charge',-77,-7,0,a=>{
    for(const s of sides){
      const {stock,rod}=a.sides(s)
      stock('steel',[[-1007,259,338,44,p+93],[-959,235,366,63,p+115],[-852,262,375,58,p+152]])
      stock('armor',[[-1001,316,353,39,p+117],[-936,311,396,51,p+129],[-862,341,401,53,p+156]],.2)
      rod('steel',[-956,272,p+168],[-963,352,p+172],17)
    }
  })
  finish()
  return deck
}
