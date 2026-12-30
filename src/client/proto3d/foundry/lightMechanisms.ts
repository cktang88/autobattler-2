import type {Group} from 'three'
import {slide,hinge} from './actuator.ts'
import {billet,type Carving} from './outriderMill.ts'

type Signal=Parameters<typeof slide>[1]
type Plane=Parameters<typeof hinge>[2]
const sides=[-1,1]

// Keep the original draftsman's stations. The bipeds are drawn in
// thousandths of a hip span, the vehicles in thousandths of a bounding
// box. A hinge is marked on its own part before the hull is flattened.
export function machinery(hull:Group,far:boolean,length=1,rise=1){
  const fixed=billet(far)
  function mount(a:Carving){
    const part=a.finish()
    part.scale.set(1/length,1/rise,1)
    hull.add(part)
    return part
  }
  function swing(input:Signal,plane:Plane,p:number,q:number,angle:number,cut:(a:Carving)=>void){
    const a=billet(far)
    cut(a)
    hinge(mount(a),input,plane,p*.001,q*.001,angle)
  }
  function move(input:Signal,x:number,y:number,z:number,cut:(a:Carving)=>void){
    const a=billet(far)
    cut(a)
    slide(mount(a),input,x*.001,y*.001,z*.001)
  }
  return {fixed,far,swing,move,finish:()=>mount(fixed)}
}
type Shop=ReturnType<typeof machinery>

// Raider's ram-air packs crack open above the exposed heat exchanger.
// The survey prism turns on the short existing circular roof bearing.
function sprint({fixed,far,swing}:Shop){
  if(far){
    fixed.stock('steel',[[-54,393,434,21,23],[-29,395,451,36],[27,419,447,17,-38]])
    for(const s of sides)fixed.sides(s).stock('armor',[[-271,358,389,32,356],
      [-231,367,411,46,358],[-147,393,417,42,359]])
    return
  }
  for(const s of sides){
    const base=fixed.sides(s)
    base.rod('steel',[-140,404,291],[-140,404,426],9,9,12)
    base.stock('steel',[[-182,382,407,12,293],[-134,377,416,11,302]])
    base.stock('steel',[[-182,382,407,12,423],[-134,377,416,11,418]])
    base.rod('trim',[-140,404,424],[-140,404,433],6,5,8)
    base.rod('trim',[-244,380,299],[-163,393,302],7,5)
  }
  swing('vent','xy',-140,404,-.59,a=>{
    for(const s of sides){
      const {stock,rod}=a.sides(s)
      stock('steel',[[-276,372,385,32,356],[-232,387,406,52,358],[-143,401,416,48,359]],.17)
      stock('armor',[[-268,383,389,32,356],[-231,397,411,46,358],[-172,403,417,41,359]],.14)
      stock('recess',[[-246,402,409,11,356],[-217,404,417,15,357],[-188,409,418,12,357]])
      rod('steel',[-255,386,313],[-154,406,312],5,6)
      rod('steel',[-255,386,403],[-154,406,405],5,6)
      for(const z of [329,384])rod('trim',[-205,411,z],[-205,416,z],4,4,6)
    }
  })
  fixed.rod('steel',[-24,388,0],[-24,413,0],32,28)
  swing('idle','xz',-24,0,1.23,({stock,rod})=>{
    stock('steel',[[-58,411,429,13,23],[-29,404,451,37,2],[24,417,443,20,-32]])
    stock('armor',[[-49,432,445,14,22],[-22,435,454,33,1],[37,443,448,16,-40]])
    rod('glass',[8,426,-20],[28,427,-35],13,11)
    rod('light',[25,427,-33],[30,427,-36],5,5)
  })
}

// Needle's visor takes debris off the high sight during a strike.
// The paired extractor gates uncover the tool beam return galleries.
function needle({fixed,far,swing,move}:Shop){
  if(far){
    fixed.stock('armor',[[217,416,438,64],[246,419,443,71],[309,418,427,54]])
    for(const s of sides)fixed.sides(s).stock('armor',[[1,379,417,48,307],
      [32,382,421,49,307],[82,353,388,39,315]])
    return
  }
  fixed.rod('steel',[230,427,-86],[230,427,86],10)
  for(const s of sides){
    const {rod,stock}=fixed.sides(s)
    stock('steel',[[193,396,441,14,84],[227,408,439,16,82],[242,418,431,13,79]])
    rod('steel',[3,377,249],[3,411,249],9)
    rod('steel',[3,377,363],[3,411,363],9)
    rod('steel',[2,405,244],[2,405,369],9,9,12)
    rod('trim',[230,427,92],[230,427,99],7,6,8)
    rod('trim',[2,405,368],[2,405,376],6,5,7)
    stock('recess',[[49,356,385,39,308],[72,332,368,31,315]])
    rod('steel',[8,395,248],[72,363,268],7,8)
    rod('steel',[8,395,365],[73,359,375],7,8)
  }
  swing('recoil','xy',230,427,-1.01,({stock,rod})=>{
    stock('steel',[[224,419,435,71],[248,419,441,79],[311,414,426,54]],.17)
    stock('armor',[[242,429,442,62],[277,425,441,61],[302,419,430,54]],.15)
    rod('steel',[304,422,-55],[304,422,55],6)
  })
  swing('vent','xy',2,405,.81,a=>{
    for(const s of sides){
      const {stock,rod}=a.sides(s)
      stock('steel',[[1,399,413,49,307],[32,397,419,51,307],[82,376,387,39,315]],.15)
      stock('armor',[[19,403,421,43,307],[59,391,414,42,311],[84,385,399,29,312]],.16)
      rod('steel',[15,418,313],[71,403,315],6)
    }
  })
  // The captive lock takes up the slack during the strike.
  for(const z of [-44,44])fixed.rod('steel',[-78,512,z],[66,520,z],19)
  move('recoil',55,0,0,({stock,rod})=>{
    stock('steel',[[-119,477,511,34],[-74,501,541,49],[-59,523,543,39]])
    stock('armor',[[-104,507,521,33],[-71,534,552,41],[-44,528,547,31]])
    rod('steel',[-74,546,-37],[-74,546,37],8)
  })
}

// The marksman's objective has a retracting sun guard and a quick
// shock shutter. Across the bore two compensation shoes release the
// copper exchanger bank. Each shoe stays captive between its guides.
function stalk({fixed,far,move}:Shop){
  if(far){
    fixed.stock('steel',[[268,437,487,73,-292],[312,433,485,69,-292]])
    for(const x of [-84,-20])fixed.stock('armor',[[x-29,293,328,54,302],
      [x-13,282,341,61,302],[x+24,289,334,55,302]])
    return
  }
  for(const z of [-371,-213]){
    fixed.rod('steel',[186,472,z],[302,449,z],10)
    fixed.rod('steel',[300,451,z],[300,354,z],8)
    fixed.rod('trim',[293,391,z],[293,456,z],4)
    fixed.rod('steel',[171,504,z],[171,461,z],10)
  }
  move('recoil',0,-71,0,({stock,rod})=>{
    stock('steel',[[289,435,487,69,-292],[306,428,489,81,-292],[318,438,482,67,-292]],.2)
    stock('armor',[[310,438,488,56,-292],[324,442,478,45,-292]])
    rod('steel',[308,433,-358],[308,433,-226],7)
  })
  for(const s of sides){
    const z=302+s*71
    fixed.rod('steel',[-134,311,z],[27,295,z],11)
    fixed.rod('steel',[-94,284,z],[-102,317,z],13)
    fixed.rod('trim',[-114,320,z],[28,303,z],6)
  }
  for(const i of [-1,1]){
    const x=-52+32*i,y=319-5*i
    move('feed',i*54,-i*7,0,({stock,rod})=>{
      stock('steel',[[x-30,y-16,y+11,77,302],[x+18,y-17,y+11,78,302],
        [x+29,y-16,y+2,72,302]],.16)
      stock('armor',[[x-29,y,y+14,48,302],[x-13,y+1,y+23,61,302],
        [x+24,y,y+18,55,302]],.16)
      for(const z of [231,375])rod('steel',[x-23,y-8,z],[x+22,y-11,z],11)
    })
  }
  move('charge',37,-5,0,({stock,rod})=>{
    stock('steel',[[90,483,519,29,-293],[154,498,526,39,-293],[214,481,508,31,-293]])
    stock('armor',[[114,511,523,27,-293],[147,516,536,33,-293],[195,508,517,28,-293]])
    rod('steel',[122,517,-329],[172,518,-329],8)
    rod('trim',[172,518,-329],[201,512,-329],5)
  })
}

// The narrow mast keeps the full swept volume of the rotating array
// between the two launch rails. The folding collector ahead of it
// opens on a slower cycle than the rocket exhaust doors.
function search({fixed,far,swing}:Shop){
  if(far){
    fixed.rod('steel',[-269,567,0],[-269,665,0],47,41,8)
    fixed.stock('armor',[[-302,647,687,71],[-285,637,695,121],[-239,642,681,93]])
    fixed.stock('steel',[[-93,441,476,42],[-71,448,486,53],[-24,437,473,52]])
    return
  }
  const n=18
  fixed.rod('steel',[-269,573,0],[-269,621,0],48,42,n)
  fixed.rod('recess',[-269,612,0],[-269,633,0],39,39,n)
  fixed.rod('trim',[-269,619,0],[-269,627,0],40,40,n)
  swing('spin','xz',-269,0,Math.PI*2,({rod,stock,sides:side})=>{
    rod('steel',[-269,627,0],[-269,663,0],45,38,n)
    stock('steel',[[-302,643,687,64],[-285,637,695,114],[-248,638,683,102],[-232,646,675,43]])
    for(const s of sides){
      const die=side(s)
      die.stock('armor',[[-304,665,682,37,83],[-285,642,691,44,89],
        [-249,645,684,37,86],[-238,657,679,17,74]],.18)
      die.stock('glass',[[-258,648,677,29,78],[-242,650,676,23,69]])
      die.rod('steel',[-302,647,106],[-302,686,106],8)
      die.rod('trim',[-300,655,118],[-300,677,118],4,4,6)
      die.rod('steel',[-281,686,28],[-286,687,104],7)
    }
  })
  fixed.rod('steel',[-27,461,-66],[-27,461,66],10)
  for(const z of [-57,57]){
    fixed.rod('steel',[-25,439,z],[-25,466,z],12)
    fixed.rod('trim',[-28,461,z],[-28,461,z*1.23],6)
  }
  swing('vent','xy',-27,461,-.7,({stock,rod})=>{
    stock('steel',[[-93,462,476,42],[-71,458,486,53],[-24,454,473,52]])
    stock('armor',[[-97,472,484,38],[-72,476,494,46],[-48,471,485,43]])
    rod('recess',[-83,482,-31],[-83,482,31],7)
  })
}

// Scout's battery fan sits under a raised bridge over the existing
// radiator. Each pitched blade runs under the bridge and the band.
// The outer intakes separately open up as road speed comes on.
function buggy({fixed,far,swing,move}:Shop){
  if(far){
    fixed.rod('steel',[-337,167,0],[-337,199,0],26,20,7)
    for(const s of sides)fixed.sides(s).stock('armor',[[-394,142,165,37,197],
      [-337,142,188,47,199],[-279,162,183,43,211]])
    return
  }
  const n=20
  fixed.rod('recess',[-337,166,0],[-337,181,0],69,68,n)
  fixed.rod('steel',[-337,175,0],[-337,205,0],15,12,n)
  for(let i=0;i<16;i++){
    const p=(j:number):[number,number,number]=>[-337+70*Math.cos(j*Math.PI/8),187,70*Math.sin(j*Math.PI/8)]
    fixed.rod('steel',p(i-.08),p(i+1.08),5,5,6)
  }
  for(const z of [-86,86]){
    fixed.rod('steel',[-337,157,z],[-337,202,z*.79],7)
    fixed.rod('steel',[-337,198,z*.83],[-337,204,0],6)
    fixed.rod('trim',[-337,197,z*.8],[-337,206,z*.8],4,4,7)
  }
  swing('spin','xz',-337,0,Math.PI*2,({rod})=>{
    rod('steel',[-337,180,0],[-337,195,0],23,17,n)
    for(let i=0;i<7;i++){
      const angle=i*2*Math.PI/7
      const at=(a:number,y:number,r:number):[number,number,number]=>[-337+Math.cos(angle+a)*r,y,Math.sin(angle+a)*r]
      rod('steel',at(0,188,14),at(.32,187,59),5,8,4)
      rod('trim',at(.34,191,34),at(.42,189,61),2,3,5)
    }
  })
  for(const s of sides){
    const f=fixed.sides(s)
    f.rod('steel',[-390,154,146],[-390,154,246],9)
    f.stock('recess',[[-399,130,158,38,197],[-313,138,168,45,202],[-262,141,175,39,219]])
    f.stock('steel',[[-414,128,153,11,245],[-335,132,162,14,258],[-273,134,176,12,266]])
    for(let j=0;j<4;j++){
      const x=-376+26*j
      f.rod('steel',[x,159+j*3,163],[x,160+j*3,231],5,5,7)
    }
  }
  swing('travel','xy',-390,154,.24,a=>{
    for(const s of sides){
      const {stock,rod}=a.sides(s)
      stock('steel',[[-398,148,161,42,197],[-346,159,183,49,198],[-279,168,182,44,209]])
      stock('armor',[[-374,165,176,32,195],[-337,172,189,43,201],[-274,177,186,38,212]])
      rod('steel',[-287,178,177],[-287,180,251],6)
    }
  })
  fixed.rod('steel',[-430,142,-82],[-430,142,82],10)
  move('feed',-35,-6,0,({stock,rod})=>{
    stock('steel',[[-456,141,160,56],[-420,152,171,74],[-405,153,164,65]])
    rod('steel',[-456,150,-47],[-456,150,47],9)
  })
}

// Twin oil scavenge doors above the tracks. The breaching tool pumps
// the rear accumulator out on contact. On the incendiary fit keep all
// shutters below the traversing breech and slave the purge to heat.
function crawler({fixed,far,swing,move}:Shop,gun:boolean){
  if(far){
    for(const s of sides)fixed.sides(s).stock('armor',[[-432,175,214,26,334],
      [-383,184,225,45,342],[-324,191,219,32,349]])
    return
  }
  for(const s of sides){
    const {stock,rod}=fixed.sides(s)
    stock('steel',[[-447,170,208,13,393],[-362,188,219,14,393],[-313,183,215,12,393]])
    rod('steel',[-447,208,388],[-315,208,388],9,9,12)
    stock('steel',[[-448,193,215,13,132],[-397,193,234,17,131],
      [-322,192,240,13,136]],.18)
    rod('steel',[-466,197,134],[-405,210,134],15,16)
    rod('trim',[-508,188,134],[-446,201,134],8,10)
    rod('trim',[-444,208,388],[-455,208,388],6,6,7)
    rod('trim',[-329,208,388],[-338,208,388],10,10,8)
    stock('recess',[[-457,180,219,36,134],[-427,192,228,38,135]])
    swing('vent','yz',208,s*388,s*(gun?.122:.59),a=>{
      const {stock,rod}=a.sides(s)
      stock('steel',[[-436,202,211,31,345],[-395,202,218,49,342],
        [-331,203,217,47,344],[-319,204,215,27,356]],.11)
      stock('armor',[[-417,211,218,24,342],[-377,212,225,38,341],[-331,212,221,31,342]])
      rod('steel',[-393,220,317],[-337,219,317],6,5)
      stock('recess',[[-399,221,224,16,351],[-375,223,228,18,351],[-344,219,223,15,351]])
    })
  }
  move(gun?'feed':'recoil',-43,-8,0,a=>{
    for(const s of sides){
      const {stock,rod}=a.sides(s)
      stock('steel',[[-503,155,194,29,135],[-477,177,216,45,133],[-449,198,219,42,131]])
      stock('armor',[[-494,189,201,28,133],[-471,200,222,37,132],[-445,211,223,34,131]])
      rod('steel',[-502,176,128],[-502,176,153],13)
      rod('trim',[-502,176,153],[-502,176,162],8,8,7)
    }
  })
}

export function lightMechanisms(hull:Group,id:string,far:boolean,offsetBreacher:boolean){
  switch(id){
    case 'scout':return install(buggy,1,1)
    case 'crab':return install(s=>crawler(s,offsetBreacher),1,1)
    case 'raider':return install(sprint,1/.78,.92)
    case 'mantis':return install(needle,1.65,.86)
    case 'hunter':return install(stalk,2/1.28,.95)
    case 'strider':return install(search,1.25,1.07)
  }
  function install(build:(s:Shop)=>void,length:number,rise:number){
    const shop=machinery(hull,far,length,rise)
    build(shop)
    shop.finish()
  }
}
