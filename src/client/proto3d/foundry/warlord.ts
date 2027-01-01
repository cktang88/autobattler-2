import { Group } from 'three'
import { warlordPin } from '../../../shared/mechLoad.ts'
import { GunLinkage } from '../gunLinkage.ts'
import { balancePackage, type GunCast } from './fitGun.ts'
import type { Turret } from '../weapons3d.ts'
import { warlordDrives } from './siegeActuators.ts'
import { makeShell } from './hulls.ts'
import { millShell } from './bipedShell.ts'
import { crawler } from './crawlers.ts'
import type { Tooling } from './platforms.ts'

// The Warlord has two distinct axes. The waist traverses the entire
// superstructure. Both arm drives hang on the same shoulder line, with an
// independent rocker and slide on each end. Measurements in hip spans.
export { warlordPin }
const cheek=(kind:string)=>kind==='twin30'||kind==='autocannon'?76:kind==='plasma'?65:52

// The elevation motor is on the outside of the fork. A crank on the
// shaft drives a captive rod. Its 52 mm throw (per metre of hip span)
// leaves 18 mm of rod inside the cylinder even at maximum extension.
const baseX=-.028,baseY=.164,throwY=.052
export function warlordLift(far:boolean,w:number,guns:Turret[],bake:GunCast) {
  const parts:Group[]=[]
  const sides=guns.map((gun,i)=>{
    const s=i?1:-1
    function member(key:string,make:(die:ReturnType<typeof crawler>)=>void) {
      const section=makeShell(far), node=new Group()
      make(crawler(section.tools,far,s,1,1))
      node.name=key+i
      bake(node.name,section.finish(),node,w,w,w)
      parts.push(node)
      return node
    }
    const cap=member('liftCrank',({turn,cast,bolt})=>{
      turn('armor',[0,0,440],[0,0,456],42,36,18)
      cast('steel',[-22,-3,42,7,454],[-11,-17,66,9,456],
        [10,-17,66,9,456],[22,-3,42,7,454])
      turn('steel',[0,52,452],[0,52,496],15,13,12)
      if(!far){
        turn('recess',[0,0,461],[0,0,466],20,16,16)
        turn('steel',[0,0,466],[0,0,472],12,11,8)
        bolt(0,52,495,6,true)
      }
    })
    cap.position.set(warlordPin.lead*w,warlordPin.height*w,0)
    const tube=member('liftCylinder',({turn})=>{
      turn('steel',[0,0,477],[128,0,477],17,14,14)
      turn('steel',[0,0,462],[0,0,493],22,18,14)
      turn('recess',[116,0,477],[134,0,477],17,15,12)
      if(!far){
        turn('armor',[26,0,477],[98,0,477],19,17,14)
        turn('trim',[110,0,477],[116,0,477],16,16,10)
      }
    })
    tube.position.set(baseX*w,baseY*w,0)
    const rod=member('liftRod',({turn})=>{
      turn('trim',[-144,0,477],[-9,0,477],9,9,12)
      turn('steel',[0,0,465],[0,0,490],18,16,12)
    })
    return {pitch:gun.pitch,cap,tube,rod}
  })
  const linkage=new GunLinkage(resolve=>{
    const drives=sides.map(({pitch,cap,tube,rod})=>({
      gun:resolve(pitch),crank:resolve(cap),barrel:resolve(tube),piston:resolve(rod),
    }))
    return ()=>{
      for(const {gun,crank,barrel,piston} of drives){
        const angle=crank.rotation.z=gun.rotation.z
        const x=crank.position.x-throwY*w*Math.sin(angle)
        const y=crank.position.y+throwY*w*Math.cos(angle)
        piston.position.set(x,y,0)
        barrel.rotation.z=piston.rotation.z=Math.atan2(y-barrel.position.y,x-barrel.position.x)
      }
    }
  })
  linkage.add(...parts)
  linkage.updateMatrix()
  return linkage
}

// The rounded cheeks turn inside the fork. The pressure sleeve elevates
// with the receiver while the liner has its own recoil stroke. Bake them
// into the gun in hip-span units so the pins still fit on a long barrel.
export function warlordSleeve(gun:Group,far:boolean,kind:string,axial:number,radial:number) {
  const {tools,finish}=makeShell(far)
  const throat=cheek(kind)
  if(kind==='plasma'){
    // Seat the hot winding over the journal. The whole liner, including
    // the exit and its three moving shields, slides on a shorter receiver.
    // At full elevation the fork leaves only .195 W behind the shaft.
    for(const part of gun.children){
      if(part instanceof Group)balancePackage(part,.103*axial)
      else {
        part.scale.x*=.68
        part.position.x-=.070*axial
      }
    }
    // Both pulse banks and their return manifold pitch with the gun.
    // The big heat exchanger on the stationary arm cannot balance it.
    const {stock,rod}=millShell(tools,far).sides()
    stock('steel',[[-186,-21,33,41],[-155,-44,59,57],[-100,-32,72,55],[-61,11,51,47]])
    stock('steel',[[-174,-38,-14,38],[-141,-69,-16,57],[-86,-74,-24,52],[-33,-40,-23,36]])
    stock('steel',[[-169,38,62,34],[-138,45,101,44],[-82,49,108,46],[-41,30,65,32]])
    if(!far){
      stock('recess',[[-157,72,84,23],[-127,89,108,32],[-82,91,111,32],[-60,76,91,24]])
      for(let i=0;i<5;i++){
        const x=-132+i*11, y=107+i
        rod('steel',[x,y,-28],[x,y,28],4,4,7)
      }
    }
  }else if(kind==='cannon'){
    // Recess the falling block into its guides by 6 mm per metre so
    // the bottom corner clears the fork during converging fire.
    const block=gun.getObjectByName('action')
    if(block)block.position.x+=.006*axial
  }
  for(const s of [-1,1]){
    const {turn,cast,bolt}=crawler(tools,far,s,1,1)
    turn('steel',[0,0,31],[0,0,throat+10],44,43,18)
    turn('recess',[0,0,throat+7],[0,0,throat+18],45,39,18)
    turn('steel',[0,0,throat+16],[0,0,116],34,25,18)
    cast('steel',[-51,-39,24,10,throat-7],[5,-51,38,15,throat-4],
      [69,-43,36,12,throat-10],[107,-21,28,8,throat-17])
    cast('armor',[20,-27,33,10,throat+4],[62,-20,39,12,throat-3],[112,7,24,6,throat-14])
    if(kind==='plasma'){
      turn('steel',[-175,37,36],[-62,48,41],27,26,14)
      cast('armor',[-182,22,56,16,37],[-148,37,75,25,38],[-87,42,82,24,39],[-52,43,60,18,40])
      turn('steel',[-166,-32,39],[-51,-44,42],23,24,14)
      cast('armor',[-170,-44,-19,13,39],[-139,-67,-9,25,41],[-87,-69,-25,28,43],[-47,-46,-19,17,42])
      if(!far){
        turn('recess',[-171,37,39],[-179,36,39],24,22,12)
        turn('brass',[-178,36,39],[-182,36,39],17,15,12)
        turn('steel',[-161,10,53],[-68,23,59],9,8,10)
        turn('trim',[-73,22,59],[-27,21,67],6,7,9)
        turn('recess',[-166,-32,39],[-171,-32,39],20,18,12)
        turn('brass',[-170,-32,39],[-175,-32,39],13,11,12)
        turn('trim',[-155,-53,53],[-70,-62,60],5,5,9)
      }
    }
    if(kind==='cannon'){
      // A pair of recuperators straddles the moving breech block. The
      // centre stays open all the way through the ejection stroke.
      cast('steel',[-173,-18,19,11,45],[-146,-33,43,17,48],[-88,-41,52,20,50],[-31,-26,32,14,48])
      turn('steel',[-170,25,47],[-41,35,48],16,19,16)
      turn('steel',[-166,-18,47],[-52,-18,50],16,19,16)
      if(!far){
        for(const y of [-18,25]){
          turn('recess',[-165,y,47],[-172,y,47],16,14,12)
          turn('trim',[-171,y,47],[-176,y,47],10,9,8)
        }
        cast('armor',[-150,13,29,8,58],[-120,9,48,12,59],[-78,13,52,12,61],[-52,20,35,7,57])
        turn('trim',[-139,-9,65],[-57,-11,67],5,5,9)
      }
    }
    if(!far){
      turn('steel',[29,-31,throat+6],[90,-18,throat-3],8,7,9)
      turn('trim',[87,-19,throat-3],[114,-13,throat-7],4,4,8)
      bolt(59,8,throat+9,5,true)
    }
  }
  for(const part of [...finish().children]){
    part.scale.set(axial,radial,radial)
    gun.add(part)
  }
}

export function warlordCell(h:Tooling,far:boolean) {
  const {sides}=millShell(h,far,.75,.8625)
  const {stock,rod,optic,vent}=sides()
  const n=far?10:32
  // Open waist, armored harness and the hydraulic rotary union.
  rod('steel',[0,-24,0],[0,36,0],107,119,n)
  rod('recess',[0,26,0],[0,63,0],122,124,n)
  rod('steel',[0,54,0],[0,79,0],132,145,n)
  if(!far) {
    rod('trim',[0,31,0],[0,38,0],124,124,n)
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12,x=119*Math.cos(a),z=119*Math.sin(a)
      rod('steel',[x,41,z],[x*1.036,56,z*1.036],6,5,6)
    }
  }
  stock('steel',[[-221,90,191,69],[-129,36,222,128],[-12,61,237,137],
    [98,49,214,111],[167,62,163,82],[213,107,151,45]])
  // Electric drive case deep behind the breastplate. The forward keel
  // tapers below the pressure cell so the knees can rise while strafing.
  stock('recess',[[76,73,179,118],[146,49,185,84],[203,74,163,52],[235,107,138,43]])
  stock('armor',[[97,59,104,61],[149,42,122,73],[204,67,123,62],[237,91,112,41]])
  stock('steel',[[113,156,211,93],[173,146,179,78],[237,115,146,54]])
  for(const s of [-1,1]){
    const {stock,rod,optic,panel}=sides(s)
    // Scallop the breastplate behind each fork. The inboard heel
    // of an elevated projector can pass quite close on a split aim.
    stock('armor',[[-108,101,217,32,114],[-61,97,242,46,117],[31,96,213,39,104],
      [126,82,179,45,98],[187,112,168,28,78],[231,132,149,16,57]])
    stock('team',[[16,161,221,44,103],[69,148,207,44,103],[102,136,191,44,98]])
    stock('steel',[[-101,77,112,41,136],[35,69,116,47,105],[105,89,118,46,102]])
    stock('armor',[[-72,64,96,28,142],[20,53,101,49,108],[143,72,109,33,105]])
    rod('steel',[75,128,121],[167,109,85],18,14)
    if(!far){
      panel('recess',152,10,[[-86,117],[-37,117],[-14,143],[-39,171],[-81,161]])
      for(let i=0;i<5;i++)rod('steel',[-76+i*10,125,164],[-73+i*10,158,163],4,4,6)
      for(const y of [63,77]){
        rod('steel',[31,y,135],[123,y+7,123],9,8)
        rod('trim',[122,y+7,123],[164,y+22,82],5,5,8)
      }
      for(let i=0;i<4;i++)rod('steel',[231,115+i*6,4],[232,115+i*6,38],3,3,6)
      optic(185,111,79,8)
    }
    // Split hot-side returns enter the external cooling banks behind
    // the shoulder bearings. A deep box beam takes the reaction load.
    rod('steel',[-132,151,53],[-132,163,233],61,56,far?9:20)
    rod('recess',[-132,161,169],[-132,162,198],61,61,far?9:20)
    stock('steel',[[-334,111,237,28,120],[-267,65,305,74,126],[-165,74,276,96,149],[-112,112,176,65,142]])
    stock('armor',[[-347,125,204,16,122],[-306,98,261,32,161],[-231,121,269,52,175],[-129,142,221,22,184]])
    stock('recess',[[-337,127,239,26,83],[-241,113,318,54,103],[-117,144,280,59,128]])
    stock('armor',[[-332,204,234,10,118],[-260,241,323,11,153],[-172,207,313,15,181],[-129,191,267,11,187]])
    if(!far){
      for(let i=0;i<10;i++){
        const y=137+i*11
        rod('steel',[-339,y,56],[-336,y,117],3,4,6)
      }
      rod('steel',[-323,240,100],[-256,309,159],9,8)
      rod('steel',[-302,109,132],[-242,99,227],14,15)
      rod('trim',[-258,109,203],[-222,110,243],10,11)
    }
  }
  stock('steel',[[-297,182,256,61],[-230,171,309,85],[-119,205,295,107],[-32,198,253,129]])
  for(const s of [-1,1]){
    const side=sides(s)
    side.stock('steel',[[-284,248,285,43,107],[-267,281,316,59,105],[-169,281,316,57,107],[-136,263,291,33,109]])
    side.vent(-218,316,104,97,95)
    side.rod('steel',[-273,221,151],[-277,248,202],20,16)
    if(!far){
      side.rod('trim',[-260,277,155],[-168,279,175],6,6,7)
      side.rod('steel',[-186,246,181],[-129,235,223],14,13)
    }
  }
  vent(-119,292,0,68,48)
  // Independent search head above the breastplate. Two adjacent IR
  // objectives occupy a deep brow with a separate daylight periscope.
  rod('steel',[23,207,0],[23,251,0],119,109,n)
  rod('recess',[23,251,0],[23,315,0],83,78,n)
  rod('steel',[23,283,0],[23,319,0],89,92,n)
  if(!far){
    rod('steel',[23,252,0],[23,262,0],97,93,n)
    rod('trim',[23,282,0],[23,288,0],92,93,n)
  }
  stock('steel',[[-78,337,387,52],[-42,310,406,79],[43,301,405,97],[111,321,383,63]])
  stock('recess',[[29,304,375,88],[118,306,366,71],[159,318,355,55]])
  stock('armor',[[-91,353,380,48],[-46,343,417,72],[63,364,413,96],[134,358,395,81],[179,351,372,60]])
  stock('armor',[[63,291,321,63],[131,282,309,57],[165,298,311,44]])
  for(const s of [-1,1]){
    const {stock,rod}=sides(s)
    stock('armor',[[-65,331,384,18,74],[5,296,385,21,94],[72,303,375,20,86],[129,306,338,11,69]])
    rod('steel',[3,345,88],[3,345,114],31,26,far?8:20)
    rod('recess',[3,345,111],[3,345,117],19,20)
    if(!far){
      rod('steel',[3,345,117],[3,345,122],12,11,8)
      rod('steel',[86,194,86],[76,258,79],14,12)
      rod('trim',[76,258,79],[68,306,76],8,7)
    }
  }
  stock('steel',[[85,377,407,83],[149,361,390,76],[179,353,372,63]])
  stock('recess',[[126,366,396,39],[184,355,374,29]])
  stock('steel',[[139,381,396,21],[185,365,373,19]])
  optic(169,333,18,27)
  for(const s of [-1,1]){
    const {rod,stock}=sides(s)
    stock('steel',[[-42,354,397,14,88],[38,362,408,17,86],[137,336,365,8,78]])
    if(!far) {
      rod('trim',[8,381,97],[79,376,92],3,3,8)
      rod('steel',[16,389,73],[86,392,67],8,8,10)
      rod('steel',[75,392,68],[129,379,56],6,5,9)
    }
  }
  if(!far) {
    optic(165,338,-26,13,'light')
    optic(163,313,-31,8)
    stock('steel',[[-23,393,408,27],[29,402,425,26],[68,411,420,21]])
    stock('glass',[[53,407,420,22],[74,406,418,20]])
    vent(-34,411,0,43,75)
    for(const [z,l] of [[-96,464],[-143,399]]){
      rod('steel',[-148,242,z],[-148,324,z],14,10)
      rod('rubber',[-148,311,z],[-148,341,z],9,7)
      rod('steel',[-148,339,z],[-158,l,z],3,2,7)
    }
  }
}

// These side girders and breech drives use the same unit as the torso,
// even on a single-gun machine. No oversized central substitute turret.
export function warlordYoke(far:boolean,kind:string,paired:boolean) {
  const {tools,finish}=makeShell(far)
  const arc=kind==='plasma', chain=kind==='twin30'||kind==='autocannon'
  const x=warlordPin.lead*1000,y=warlordPin.height*1000,z=warlordPin.span*1000
  for(const s of [-1,1]) {
    const {cast,sheet,turn,bolt,pipe}=crawler(tools,far,s,1,1)
    const {panel,vent,optic}=millShell(tools,far).sides(s)
    // The shoulder pivot carries a deep drop link. Its heel is below
    // the drum so the two fork tines can rise outside the moving breech.
    cast('steel',[-249,103,176,61,243],[-164,62,226,102,248],
      [-97,36,189,117,250],[-43,24,138,119,261],[5,46,103,91,266])
    turn('steel',[-147,176,155],[-147,176,353],69,78,20)
    turn('recess',[-147,176,180],[-147,176,213],72,77,20)
    // The inner tine sits below the full depression arc. A transverse
    // casting ties both tines together behind the pitch axis.
    cast('steel',[-87,43,131,54,211],[-39,29,106,39,177],
      [43,63,136,23,134],[132,147,237,19,138],[176,195,258,20,144])
    cast('steel',[-87,42,138,96,279],[-29,23,107,112,284],
      [8,31,80,113,284],[39,45,66,82,285])
    cast('armor',[-112,48,80,59,z],[-65,21,51,85,z],[-1,16,51,77,z],[49,47,73,47,z])
    turn('steel',[-48,61,182],[-48,61,377],42,41,16)
    if(!far){
      for(const p of [230,342]){
        turn('steel',[-69,25,p],[21,26,p],10,9,10)
        turn('trim',[18,26,p],[51,44,p],6,6,8)
        turn('steel',[46,45,p-11],[46,45,p+11],13,12,10)
      }
    }
    cast('steel',[-229,124,211,40,348],[-163,84,251,62,365],
      [-97,26,201,61,370],[-52,17,122,62,369],[-7,37,111,46,372])
    cast('armor',[-182,117,208,30,387],[-139,66,232,42,396],
      [-96,49,173,43,405],[-48,70,117,24,413])
    // A thick taper through the elbow and a separate cylinder take
    // recoil back into the drum. Leave a slot under the ram.
    cast('steel',[-100,44,106,39,377],[-48,22,112,51,385],
      [24,60,132,14,434],[116,146,199,13,434],[171,202,254,24,411])
    panel('steel',422,12,[[-53,35],[9,62],[122,160],[177,205],[128,220],[43,149],[-49,94]])
    panel('armor',432,14,[[-21,58],[24,78],[150,187],[102,203],[36,147],[-33,96]])
    panel('team',445,5,[[28,83],[60,110],[37,146],[6,125]])
    turn('steel',[-53,68,317],[-53,68,443],49,54,20)
    turn('recess',[-53,68,441],[-53,68,450],46,43,20)
    turn('armor',[-53,68,448],[-53,68,457],36,30,20)
    turn('steel',[-53,68,456],[-53,68,464],22,18,12)
    // Fork bearings end at the rounded cheeks on the moving sleeve.
    turn('steel',[x,y,144],[x,y,z-102],45,28,20)
    turn('recess',[x,y,147],[x,y,140],37,36,16)
    turn('armor',[x,y,140],[x,y,137],28,25,14)
    turn('steel',[x,y,z+102],[x,y,410],28,62,20)
    turn('recess',[x,y,405],[x,y,434],66,62,24)
    turn('steel',[x,y,431],[x,y,446],57,53,24)
    const empty=!kind || (!paired && s>0)
    if(!empty)turn('steel',[-28,164,382],[-28,164,499],25,17,14)
    else {
      turn('armor',[x,y,445],[x,y,455],41,37,20)
      turn('steel',[x,y,454],[x,y,460],26,22,16)
    }
    if(!far){
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4
        bolt(x+47*Math.cos(a),y+47*Math.sin(a),446,4,true)
      }
      bolt(-53,68,464,6,true)
      if(!empty)bolt(-28,164,499,6,true)
      pipe(6,[-151,104,391],[-127,77,441],[-96,32,441],
        [-53,14,440],[-9,30,432],[78,113,422],[109,158,414])
      pipe(5,[-90,168,213],[-19,118,150],[36,132,145],[109,198,156])
    }
    // The guard covers the shoulder drive, leaving the sliding breech
    // visible from above and the optical head clear in profile.
    cast('steel',[-235,178,243,34,350],[-160,145,263,55,366],
      [-93,133,249,51,372],[-43,143,205,42,381],[-16,151,179,29,396])
    sheet('steel',34,[-233,329,421,248,207],[-162,331,441,287,249],
      [-87,338,451,267,226],[-27,349,441,213,189])
    sheet('armor',27,[-232,329,415,263,219],[-163,326,445,302,259],
      [-90,337,455,284,241],[-19,349,433,222,189])
    sheet('team',15,[-159,325,446,307,264],[-97,334,455,291,249])
    if(!far) {
      sheet('recess',12,[-85,341,446,286,248],[-34,352,433,242,207])
      sheet('steel',10,[-80,348,438,285,251],[-40,353,429,250,219])
      for(const px of [-197,-67])
        for(const pz of [367,412])bolt(px,px===-197?268-(pz-367)*.4:275-(pz-367)*.42,pz,5)
      pipe(6,[-191,221,417],[-160,232,443],[-94,213,448],[-45,187,439],[-36,168,429])
    }
    // Empty stations keep their load-bearing fork and weather seals.
    // The rangefinder sits behind the blanking plate, out of the way
    // of its neighbouring gun and the knee on the recovery stroke.
    if(empty) {
      cast('steel',[-221,122,230,73,z],[-146,78,251,86,z],[-63,73,164,75,z])
      cast('armor',[-236,149,211,63,z],[-176,122,267,87,z],[-93,131,234,79,z],[-59,142,189,76,z])
      cast('steel',[84,205,244,59,z],[119,177,275,88,z],[183,179,275,91,z],[211,205,259,56,z])
      cast('armor',[90,231,257,53,z],[144,252,285,74,z],[224,242,264,51,z])
      turn('steel',[x,y,183],[x,y,393],34,34,16)
      optic(203,221,z,28)
      if(!far){
        turn('steel',[-147,175,215],[-147,175,367],67,62,18)
        pipe(7,[-120,207,z],[-59,174,z],[27,152,z],[104,222,z])
      }
      continue
    }
    // Magazine covers curve around the drive pin on ballistic fits.
    // The projector replaces the drum with a coolant heat exchanger.
    const r=chain?92:82
    cast('steel',[-341,131,198,66,z],[-266,88,232,99,z],[-167,131,247,95,z],[-114,156,199,64,z])
    if(arc) {
      cast('armor',[-347,151,227,64,z],[-301,106,292,83,z],[-242,114,313,93,z],[-187,154,278,76,z])
      for(const j of [-1,1]){
        const c=z+j*41
        turn('steel',[-201,184,c],[-353,184,c],37,38,20)
        turn('recess',[-353,184,c],[-363,184,c],31,32,18)
        turn('brass',[-359,184,c],[-366,184,c],19,18)
      }
      vent(-259,307,z,78,124)
    } else {
      turn('steel',[-236,193,z-85],[-236,193,z+109],r,r,26)
      turn('recess',[-236,193,z+54],[-236,193,z+96],r+2,r+4,26)
      turn('armor',[-236,193,z+101],[-236,193,z+117],r-7,r-9,26)
      turn('steel',[-236,193,z+117],[-236,193,z+121],r*.73,r*.67,24)
      turn('recess',[-236,193,z+119],[-236,193,z+123],r*.48,r*.44,20)
      if(!far) {
        for(let j=0;j<8;j++){
          const a=j*Math.PI/4
          bolt(-236+Math.cos(a)*r*.79,193+Math.sin(a)*r*.79,z+119,4,true)
        }
        turn('steel',[-236,193,z+122],[-236,193,z+128],17,17,8)
      }
      sheet('armor',22,[-351,z-44,z+59,204,197],[-283,z-91,z+84,294,276],
        [-173,z-88,z+70,294,278],[-135,z-72,z+48,246,236])
      sheet('steel',13,[-334,z-28,z+48,236,224],[-284,z-53,z+47,303,288],
        [-179,z-46,z+44,303,288],[-159,z-33,z+33,277,265])
      sheet('armor',12,[-316,z-14,z+29,257,252],[-280,z-39,z+31,307,298],
        [-214,z-34,z+32,311,299],[-184,z-33,z+34,306,298])
      if(!far){
        turn('steel',[-252,297,z-33],[-252,308,z-33],12,12,8)
        pipe(6,[-326,182,z+67],[-339,229,z+81],[-283,289,z+99],[-194,280,z+93],[-169,261,z+81])
      }
    }
  }
  const group=finish()
  if(!far && kind)warlordDrives(group,arc,paired)
  return group
}
