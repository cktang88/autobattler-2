import type {Group} from 'three'
import {machinery} from './lightMechanisms.ts'

// The existing gate, truck and skimmer decks are authored in different
// station systems. Mark each linkage locally, then cast it into the hull
// it belongs to. Distant models retain the original built-in grilles.
const signs=[-1,1]

// Two counter-rotating impellers between the high wheel housings pull
// engine air in. The banks either side lift to discharge it aft.
export function mastiffCooling(hull:Group,far:boolean){
  if(far)return hull
  const {fixed,swing,move,finish}=machinery(hull,false)
  for(const s of signs){
    const x=-552+s*66
    fixed.rod('steel',[x,269,0],[x,303,0],66,64,24)
    fixed.rod('recess',[x,303,0],[x,306,0],55,55,24)
    fixed.rod('steel',[x,304,0],[x,319,0],21,17,16)
    fixed.rod('trim',[x,318,0],[x,321,0],9,8,10)
    swing('spin','xz',x,0,s*Math.PI*2,a=>{
      for(let i=0;i<6;i++){
        const t=Math.PI*i/3,c=Math.cos(t),d=Math.sin(t)
        a.rod('steel',[x+c*13,312,d*13],[x+c*43-d*11,315,d*43+c*11],5.5,9,7)
      }
    })
    const {stock,rod}=fixed.sides(s)
    rod('steel',[-693,317,47],[-414,317,47],4,4,9)
    rod('steel',[-714,304,44],[-683,317,48],6,4,9)
    rod('steel',[-421,317,48],[-398,296,48],5,5,9)
    rod('steel',[-728,316,234],[-371,316,234],11,9,12)
    // Three louvres per radiator. Their pins stay fixed at the leading
    // edge instead of lifting the entire vent panel away from its bed.
    for(let j=0;j<3;j++){
      const u=-401-76*j
      rod('steel',[u,322,112],[u,322,231],6,6,8)
      stock('steel',[[u-17,278,324,9,116],[u+13,268,325,9,116]],.13)
      swing('vent','xy',u,322,-.38,a=>{
        const p=a.sides(s)
        p.stock('steel',[[u-72,313,324,52,173],[u-57,314,333,53,173],[u,317,325,51,173]],.13)
        p.stock('armor',[[u-68,318,327,48,173],[u-44,322,336,51,173],[u-19,322,330,49,173]],.12)
      })
    }
    // Each feed dog runs inside a recessed rail on its own axle box.
    stock('recess',[[-606,322,337,42,339],[-552,323,342,53,338],[-426,309,336,38,331]])
    rod('steel',[-628,335,296],[-419,332,291],8)
    rod('trim',[-570,336,381],[-414,326,374],6)
    move('feed',71,-2,0,a=>{
      const p=a.sides(s)
      p.stock('steel',[[-599,322,343,42,338],[-570,328,355,48,339],[-523,323,349,51,338]],.16)
      p.stock('armor',[[-588,344,358,45,338],[-555,339,364,41,338],[-527,338,353,40,337]],.15)
      p.rod('steel',[-573,346,292],[-571,346,384],9)
    })
  }
  // A survey head is low enough to clear the returning breech.
  fixed.rod('steel',[-347,231,0],[-347,276,0],55,49,18)
  fixed.rod('recess',[-347,274,0],[-347,289,0],46,42,18)
  swing('idle','xz',-347,0,1.82,a=>{
    a.stock('steel',[[-408,277,296,29],[-379,282,322,44],[-326,274,316,36],[-304,279,306,29]],.21)
    a.stock('armor',[[-389,307,325,43],[-354,308,333,44],[-318,302,318,31]])
    a.optic(-301,295,-7,16,'glass')
  })
  finish()
  return hull
}

// The shield bus is shared across the service bays. The moving contact
// disappears into the ceramic throat on charge. An outer fin spills the
// heat from that bus while the inner riser uncovers the return lines.
export function monitorBus(hull:Group,far:boolean,bays:readonly boolean[],sills:Group){
  if(far)return hull
  const {fixed,swing,move,finish}=machinery(sills,false)
  for(const s of signs){
    const y=bays[s>0?1:0]?213:197
    const {stock,rod,lathe}=fixed.sides(s)
    stock('steel',[[-222,y-66,y-18,46,317],[-179,y-35,y+5,72,319],[-32,y-41,y-5,64,316]],.2)
    stock('recess',[[-196,y-16,y+8,54,321],[-151,y-6,y+9,62,319],[-64,y-21,y+4,51,316]],.14)
    for(const z of [274,356]){
      rod('steel',[-186,y+6,z],[-30,y+2,z],9,8,11)
      lathe('steel',y+7,z,[[-56,18],[-41,19],[-4,14],[18,9]],14)
      rod('trim',[-10,y+7,z],[65,y-24,z],6,5,9)
      rod('brass',[6,y+1,z],[18,y-5,z],8,8,9)
    }
    for(let j=0;j<5;j++){
      const x=-165+j*21
      rod('steel',[x,y+6,290],[x,y+6,345],8,8,9)
      rod('trim',[x,y+8,322],[x,y+8,338],7,7,8)
    }
    move('charge',61,-3,0,a=>{
      const p=a.sides(s)
      p.stock('steel',[[-199,y-8,y+17,49,317],[-167,y+7,y+39,55,318],[-125,y+6,y+29,53,316]],.14)
      p.stock('armor',[[-196,y+4,y+28,44,317],[-160,y+13,y+44,46,317],[-140,y+18,y+34,43,317]],.12)
      p.rod('steel',[-141,y+21,263],[-141,y+21,371],10,10,12)
      p.rod('trim',[-141,y+24,296],[-141,y+24,340],9,9,10)
    })
    rod('steel',[-196,171,394],[-21,171,394],11,11,12)
    stock('steel',[[-207,126,172,24,393],[-172,134,181,28,392],[-128,147,166,21,390]],.12)
    rod('trim',[-140,171,394],[-118,171,394],14,14,10)
    swing('vent','yz',171,s*394,-.96*s,a=>{
      const p=a.sides(s)
      p.stock('steel',[[-203,153,164,15,421],[-158,153,174,39,421],
        [-80,154,174,37,418],[-9,145,162,18,417]],.12)
      p.stock('armor',[[-181,158,175,19,429],[-115,164,186,29,428],
        [-68,162,182,31,424],[-35,154,173,18,419]],.12)
      p.rod('steel',[-151,180,415],[-55,174,408],6,6,9)
    })
    // Short fixed tracks keep the bow shutters engaged during a shot.
    for(const z of [313,391])rod('steel',[173,195,z],[276,201,z],6,6,10)
    move('recoil',-36,-3,0,a=>{
      const p=a.sides(s)
      p.stock('steel',[[228,197,214,38,353],[247,200,217,44,352],[275,181,210,41,351]])
      p.stock('armor',[[235,206,217,38,352],[264,197,221,36,351],[277,185,209,34,352]])
    })
  }
  finish()
  const mast=machinery(hull,false)
  mast.fixed.rod('steel',[-266,195,0],[-266,228,0],43,37,18)
  mast.fixed.rod('recess',[-266,228,0],[-266,233,0],34,33,18)
  mast.swing('idle','xz',-266,0,-1.31,a=>{
    a.stock('steel',[[-313,222,247,15],[-276,229,257,33],[-241,224,252,26]],.15)
    a.stock('armor',[[-303,238,256,24],[-266,244,266,27],[-241,241,254,22]],.12)
    a.optic(-240,242,5,11,'glass')
  })
  mast.finish()
  return hull
}

// Each Petrel canard feathers about the exposed pivot outboard of the
// pitch link. It trails the arm while coasting and swings out under
// power. A separate leading shoe retracts under a shot's impulse.
export function petrelTrim(hull:Group,far:boolean,aspect:number){
  if(far)return hull
  const {fixed,swing,move,finish}=machinery(hull,false)
  for(const s of signs){
    const x=181*aspect
    const {rod,stock}=fixed.sides(s)
    rod('steel',[x,204,347],[x,237,347],19,19,15)
    rod('trim',[x,233,347],[x,242,347],14,12,12)
    rod('steel',[x,237,347],[x,246,347],8,7,8)
    rod('steel',[x,214,345],[x-106,197,329],9,8,12)
    swing('travel','xz',x,347*s,-.36*s,a=>{
      const p=a.sides(s)
      p.stock('steel',[[x-227,182,204,11,374],[x-177,178,214,21,376],
        [x-61,195,222,23,361],[x+7,201,227,17,348]],.24)
      p.stock('armor',[[x-221,196,209,12,374],[x-134,198,225,21,371],
        [x-51,206,232,19,358],[x-11,207,229,15,349]],.18)
      p.rod('trim',[x-174,197,395],[x-103,211,388],5,4,9)
      p.stock('team',[[x-181,197,224,21,374],[x-151,196,227,22,373]])
    })
    const X=307*aspect
    rod('steel',[X-132,218,248],[X+93,185,205],7,7,10)
    rod('trim',[X-61,208,234],[X+12,196,221],8,8,10)
    move('recoil',-62,10,12*s,a=>{
      const p=a.sides(s)
      p.stock('steel',[[X-19,196,223,17,222],[X+42,183,213,21,211],[X+113,177,189,12,188]],.18)
      p.stock('armor',[[X-16,211,232,17,223],[X+21,205,225,21,217],[X+108,183,192,13,189]],.12)
      p.rod('steel',[X+14,208,219],[X+67,198,207],6,6,9)
    })
    // Air from the main rotors is metered across the power pack.
    stock('steel',[[-366,279,317,17,69],[-311,291,327,31,69],[-218,277,319,26,86]],.15)
    rod('steel',[-333,321,74],[-218,321,74],8,8,10)
    swing('vent','yz',321,74*s,.91*s,a=>{
      const p=a.sides(s)
      p.stock('steel',[[-331,316,324,32,47],[-301,315,331,36,46],[-213,316,324,33,45]])
      p.stock('armor',[[-329,319,332,29,47],[-294,321,337,32,45],[-223,321,332,32,44]])
      p.rod('trim',[-306,335,39],[-246,332,39],4,4,8)
    })
    rod('steel',[-113,322,87],[21,321,87],9)
    rod('trim',[-76,330,87],[11,329,87],5)
  }
  move('charge',48,-2,0,a=>{
    a.stock('steel',[[-143,313,329,61],[-123,317,341,82],[-68,316,337,76]])
    a.stock('armor',[[-132,320,339,69],[-104,321,349,76],[-77,314,341,71]])
    a.rod('steel',[-97,335,-85],[-97,335,85],9,9,10)
  })
  finish()
  return hull
}
