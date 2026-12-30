import { forge } from './walkingPress.ts'
import type { ModuleDef } from '../../../shared/types.ts'

// The fortress carries either one centerline or two independent capital
// batteries. Deck layout follows occupied stations, not their order in
// the editor. Forward close defense and rear sky defense stay separate.
export function citadelPlan(arms:readonly ModuleDef[]){
  const capital=arms.filter(m=>m.mount==='XL').length
  const air=arms.filter(m=>m.mount!=='XL'&&!m.targetsGround).length
  const close=arms.length-capital-air
  let heavy=0,high=0,low=0
  const stations=arms.map(m=>{
    if(m.mount==='XL'){
      const twin=capital===2
      const side=twin?(heavy++?1:-1):0
      const gun=m.id==='annihilator'?.374:m.id==='massdriver'?.386:.379
      // Put twin journals out over the drives. Their entire swept radius,
      // including both apertures, stays on its own side of the keel even
      // when both batteries train inward on opposite targets.
      const raceScale=twin?.748:1
      return {side,weapon:m.id,x:twin?.291:.211,z:.424*side,y:.381,lead:.153*raceScale,height:.159,
        breadth:twin?.183:.287,length:twin?gun*raceScale:gun*1.07,capital:true,air:false,raceScale}
    }
    const aa=!m.targetsGround
    // Leave the stern firing corridor clear for a centerline main gun.
    const side=aa ? air===1 && capital!==1 ? 0 : high++?1:-1 : close===1 ? 0 : low++?1:-1
    return {side,weapon:m.id,x:aa?-.508:.566,z:side*(aa?.22:.151),y:aa?.383:.019,
      lead:aa?.062:.022,height:aa?.105:-.046,breadth:.132,length:aa?.148:.132,capital:false,air:aa,raceScale:1}
  })
  return {capital,air,close,stations}
}

type Plan=ReturnType<typeof citadelPlan>
type Place=Plan['stations'][number]
type Mill=ReturnType<typeof forge>

// The end drives run on parallel rails, with the torsion shafts crossing
// the open waist. Armored end castings curl over the return flight. Keep
// the side runs and every road wheel visible below the service sill.
function truss(f:Mill,far:boolean) {
  const {cast,sheet,panel,turn,bolt,pipe,vent}=f
  cast('steel',[-503,61,151,54,372],[-364,5,206,114,376],
    [-177,11,217,96,318],[-83,14,191,76,256],[62,29,207,86,279],
    [211,47,224,113,357],[373,61,168,81,416],[473,92,131,51,413])
  for(const x of [-307,294]){
    turn('steel',[x,34,135],[x,34,393],86,76,25)
    turn('recess',[x,34,247],[x,34,319],91,91,21)
    turn('steel',[x,34,252],[x,34,281],93,91,24)
    f.piston([x*.39,90,246],[x*.73,106,412],26)
    if(!far){
      pipe(8,[x*.71,46,261],[x*.6,36,333],[x*.49,71,383],[x*.44,68,446])
      turn('steel',[x,48,119],[x,108,201],26,25)
    }
  }
  cast('steel',[-194,89,168,96,302],[-93,55,197,82,371],[-35,3,141,43,363],
    [80,33,213,64,391],[179,109,211,78,384])
  cast('recess',[-127,131,199,61,428],[-61,79,179,33,474],[-2,62,154,52,427],[82,79,172,49,421])
  turn('steel',[-11,75,332],[-11,75,438],89,87,26)
  turn('recess',[-11,75,433],[-11,75,452],74,71,28)
  turn('steel',[-11,75,447],[-11,75,464],52,48,24)
  if(!far) {
    turn('recess',[-11,75,457],[-11,75,466],34,29,19)
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3
      bolt(-11+58*Math.cos(a),75+58*Math.sin(a),461,7,true)
    }
    f.piston([-137,159,469],[-49,88,481],18)
    f.piston([143,175,462],[51,106,467],19)
    pipe(8,[-201,151,429],[-90,193,508],[-23,162,482],[16,158,469],[91,179,481])
  }
  // Front idler fender and paired observation scopes.
  cast('steel',[42,137,172,68,421],[112,91,208,121,425],[238,89,231,145,435],
    [433,78,178,143,429],[528,37,142,126,424],[575,17,75,77,391])
  sheet('steel',31,[54,356,526,174,141],[141,282,574,228,163],
    [322,292,589,229,162],[474,329,548,193,121],[555,331,493,133,88],[589,342,418,73,46])
  sheet('armor',43,[56,349,517,201,137],[114,306,559,253,188],
    [192,322,586,266,179],[282,354,592,228,159])
  sheet('armor',33,[291,329,589,233,171],[417,305,572,222,151],
    [493,298,533,172,132],[563,314,493,119,84])
  cast('armor',[448,92,136,37,518],[501,62,163,49,508],[552,11,128,33,467],
    [598,-11,54,19,411])
  cast('steel',[408,111,161,37,501],[455,109,194,51,473],[509,61,162,43,445],[542,79,121,27,433])
  cast('recess',[457,113,171,44,476],[511,93,151,48,448],[544,97,122,25,432])
  f.optic(533,119,442,16,'light')
  sheet('team',17,[311,344,574,244,177],[353,333,568,239,167])
  // Folded dark return cover over the forward track, with a paired
  // sliding take-up guide. The link clears the swept belt below it.
  cast('recess',[156,51,111,103,451],[301,48,139,123,446],
    [393,49,118,131,447],[469,45,89,109,437],[521,44,81,58,412])
  sheet('recess',21,[241,414,576,118,68],[366,415,577,112,61],
    [451,407,576,103,61],[508,374,541,92,55],[541,377,459,78,51])
  sheet('steel',16,[324,499,572,101,73],[441,478,571,107,72],[495,442,556,102,63])
  if(!far)for(let i=0;i<4;i++){
    const x=391+22*i
    turn('steel',[x,72,559],[x+23,104,471],6,6,7)
  }
  panel('steel',567,11,[[204,46],[271,31],[402,35],[453,78],[384,91],[258,72]])
  panel('recess',577,7,[[252,47],[283,38],[392,41],[412,63],[352,74],[271,63]])
  if(!far){
    f.piston([259,53,583],[394,62,583],10)
    turn('steel',[381,59,546],[381,59,585],17,13,19)
    bolt(381,59,583,7,true)
  }
  panel('steel',553,19,[[78,98],[141,42],[277,37],[409,64],[465,114],[366,163],[213,202],[116,162]])
  panel('armor',568,12,[[114,88],[174,59],[264,55],[318,75],[302,143],[199,161],[107,137]])
  panel('recess',579,7,[[158,86],[232,83],[263,103],[246,129],[149,128]])
  if(!far){
    for(let i=0;i<6;i++)turn('steel',[156+i*15,87,588],[167+i*15,131,588],5,5,7)
    for(const [x,y] of [[125,109],[189,141],[281,83],[281,128]])bolt(x,y,582,6,true)
    pipe(7,[275,176,521],[348,185,539],[422,168,525],[453,161,497])
    f.optic(542,113,421,9)
    for(const z of [348,393]){
      turn('steel',[541,22,z],[582,12,z],17,14)
      turn('trim',[579,11,z],[588,9,z],8,9,9)
    }
  }

}

function aftCase(f:Mill,far:boolean){
  const {cast,sheet,panel,turn,bolt,pipe,vent}=f
  // The rear sponsons carry the intercoolers. Split them into an outer
  // transmission shield, a raked inlet and a recessed bank of hot louvers.
  cast('steel',[-576,42,113,54,403],[-495,32,185,104,437],[-334,81,198,137,424],
    [-178,89,167,137,414],[-63,76,183,99,398])
  sheet('steel',39,[-597,341,444,97,58],[-549,272,514,147,96],
    [-416,266,562,203,169],[-201,305,581,178,143],[-86,281,521,188,129])
  sheet('armor',38,[-574,373,491,119,68],[-517,312,531,174,121],
    [-424,327,573,189,162],[-301,327,584,212,163])
  sheet('armor',37,[-292,356,586,223,171],[-202,333,585,212,158],
    [-132,313,548,188,157],[-49,314,474,172,131])
  cast('steel',[-573,6,123,62,366],[-489,105,244,101,388],
    [-358,129,257,104,381],[-217,172,226,61,376],[-143,154,202,37,349])
  cast('recess',[-538,117,158,56,418],[-471,166,249,82,414],[-331,144,248,93,421],
    [-186,177,221,43,391])
  cast('armor',[-574,71,106,47,436],[-461,126,234,37,493],[-356,174,263,36,497],
    [-242,167,246,24,473],[-145,146,186,13,421])
  cast('armor',[-495,124,226,32,339],[-386,165,274,35,334],[-229,168,232,21,348],[-174,154,211,16,361])
  vent(-413,245,414,143,108)
  vent(-256,219,405,101,71)
  panel('steel',545,29,[[-530,67],[-419,33],[-211,26],[-142,42],[-97,121],[-216,171],[-438,167]])
  panel('armor',572,19,[[-447,73],[-376,48],[-239,52],[-179,78],[-174,121],[-214,153],[-408,138]])
  panel('recess',589,5,[[-396,96],[-347,71],[-235,76],[-251,124],[-368,123]])
  if(!far){
    for(let j=0;j<7;j++)turn('steel',[-361+17*j,82,595],[-353+17*j,122,595],5,5,7)
    for(const x of [-411,-226])for(const y of [83,123])bolt(x,y,590,6,true)
    pipe(8,[-513,129,476],[-462,189,513],[-323,219,535],[-191,195,499],[-129,141,468])
    for(const z of [361,402]){
      turn('steel',[-594,79,z],[-483,127,z],29,24,14)
      turn('recess',[-601,73,z],[-586,84,z],20,22,16)
    }
  }
}

function shoulder(far:boolean,p:Place){
  const f=forge(far,p.side||1)
  // The tall collar rests across a torsion box, not on the fender.
  // Mirror the two front magazines together, or put a single, broader
  // trunk astride the central keel for a vehicle with only one battery.
  const x=p.x*1000,z=Math.abs(p.z)*1000
  const {cast,turn,pipe}=f
  turn('steel',[x,146,z],[x,256,z],202,175,38)
  turn('recess',[x,234,z],[x,311,z],176,172,38)
  turn('steel',[x,294,z],[x,339,z],176,165,38)
  turn('recess',[x,333,z],[x,390,z],156,153,37)
  turn('steel',[x,352,z],[x,375,z],163,166,36)
  // Separate curved side shields protect the annular drive. Each one
  // keys into the fixed collar, clear of the rotating overlap flange.
  for(const s of [-1,1]){
    const v=(dz:number)=>z+s*dz
    cast('steel',[x-193,201,243,38,v(72)],[x-131,173,325,51,v(133)],
      [x-54,171,349,46,v(163)],[x+75,163,364,38,v(171)],[x+137,196,327,31,v(127)])
    cast('armor',[x-185,219,289,28,v(96)],[x-113,233,362,46,v(149)],
      [x-42,222,356,31,v(173)])
    cast('armor',[x-31,212,358,33,v(171)],[x+52,235,371,39,v(177)],
      [x+131,198,349,41,v(129)],[x+176,183,291,31,v(86)])
    cast('steel',[x+115,211,309,39,v(86)],[x+151,212,343,51,v(84)],
      [x+198,189,258,31,v(67)])
    cast('armor',[x+149,244,336,37,v(69)],[x+174,212,314,42,v(87)],
      [x+213,178,221,21,v(74)])
    turn('steel',[x+16,297,v(187)],[x+16,297,v(217)],32,26,17)
    turn('recess',[x+16,297,v(211)],[x+16,297,v(222)],21,19,15)
    if(!far){
      f.piston([x+94,237,v(175)],[x+173,189,v(128)],16)
      pipe(6,[x-123,329,v(162)],[x-89,297,v(196)],[x-24,278,v(214)],[x-13,297,v(214)])
      turn('steel',[x+16,297,v(214)],[x+16,297,v(223)],12,10,10)
    }
  }
  if(!far)for(let j=0;j<8;j++) {
    const a=j*Math.PI/4
    const u=x+155*Math.cos(a),v=z+155*Math.sin(a)
    turn('steel',[u,266,v],[u,337,v],14,9)
    f.bolt(u,333,v,6)
  }
  const collar=f.finish()
  // Scale the ring about its own center. The cross-brace below it
  // still has to span the full width of the drive.
  collar.scale.set(p.raceScale,1,p.raceScale)
  collar.position.set(p.x*(1-p.raceScale),0,p.z*(1-p.raceScale))
  return collar
}

function shore(f:Mill,far:boolean){
  const {cast,sheet,turn,pipe}=f
  cast('steel',[-127,116,201,52,246],[-23,66,246,97,271],
    [101,49,291,117,246],[193,72,271,144,216],[351,87,197,86,269],[476,108,176,43,287])
  sheet('armor',45,[-87,177,313,209,173],[-9,121,331,266,234],
    [97,102,349,211,291],[206,167,333,193,286])
  cast('armor',[-51,128,201,26,399],[33,139,269,61,471],
    [132,172,271,48,511],[216,179,267,37,504],[299,153,192,21,492])
  cast('steel',[-44,157,204,36,454],[27,187,291,38,474],
    [113,208,307,39,493],[219,192,293,47,486],[287,184,241,39,456])
  cast('armor',[217,209,256,47,467],[274,202,302,49,437],
    [369,179,243,62,369],[445,132,194,26,312])
  cast('armor',[191,143,273,33,196],[278,156,302,39,226],[358,157,243,59,293],[415,123,177,31,308])
  turn('steel',[113,241,456],[113,241,541],46,41,21)
  turn('recess',[113,241,537],[113,241,557],36,32,19)
  turn('steel',[113,241,546],[113,241,561],21,20,19)
  if(!far){
    f.bolt(113,241,559,8,true)
    pipe(7,[-16,239,462],[54,269,501],[184,261,521],[231,247,486],[316,231,428])
    f.piston([-121,143,313],[7,218,361],23)
    f.piston([236,134,218],[318,226,311],21)
  }
}

export function citadelHull(far:boolean,plan:Plan){
  const b=forge(far,1)
  const {cast}=b
  // A low, split bridge keel. Sightlines run through the forward gap
  // and beneath the sloped leading shield to the two gun sponsons.
  cast('steel',[-511,44,133,62],[-404,2,189,147],[-226,-24,194,217],
    [-68,24,179,183],[114,4,211,237],[299,21,184,187],[486,93,161,79])
  cast('steel',[-277,7,101,141],[-119,-17,141,116],[35,-11,126,161],[267,14,97,139])
  cast('armor',[-311,17,81,88],[-166,-23,76,139],[54,11,143,169],[244,14,128,102],[334,39,76,61])
  cast('steel',[-391,136,246,98],[-294,118,293,136],[-127,97,289,169],
    [87,84,231,92],[293,103,171,83],[435,112,147,51])
  cast('armor',[-149,182,281,58],[-31,161,273,81],[212,169,221,48],[331,116,171,29])
  cast('recess',[-231,202,277,68],[-115,241,296,87],[11,214,279,51],[131,193,237,41])
  b.vent(-99,296,0,129,91)
  if(!far)for(const z of [-1,1]){
    b.turn('steel',[-176,284,z*36],[-144,312,z*56],9,9)
    b.turn('steel',[-144,312,z*56],[-31,311,z*56],9,8)
    for(let j=0;j<7;j++)b.turn('steel',[-151+j*17,301,z*4],[-144+j*17,306,z*51],5,5,7)
  }
  b.vent(42,273,0,83,64)
  b.vent(-319,274,0,86,92)
  if(plan.capital!==1){
    // A slit-front command bridge occupies the gap between the two
    // forward batteries. Its optical strip has a deep anti-glare hood.
    cast('steel',[-42,217,288,93],[54,217,317,141],
      [173,176,343,116],[247,173,311,87],[306,173,244,42])
    cast('recess',[85,237,326,128],[169,243,324,119],[263,226,308,96],[296,236,277,62])
    cast('glass',[145,248,303,128],[251,239,291,106],[299,236,261,62])
    cast('armor',[-23,283,312,74],[67,295,358,122],[171,287,364,141],
      [246,274,319,118],[312,259,277,64])
    cast('steel',[195,176,241,78],[244,149,229,119],[312,181,231,91],[403,142,196,43])
    b.vent(68,356,0,89,98)
    if(!far)for(let j=0;j<5;j++){
      const x=33+j*17
      b.turn('steel',[x,364,-51],[x,364,51],5,5,8)
    }
    b.turn('steel',[155,341,0],[155,378,0],57,52,24)
    b.turn('recess',[155,374,0],[155,385,0],37,34,22)
    if(!far)b.turn('armor',[155,379,0],[155,392,0],32,28,18)
    for(const z of [-1,1]){
      b.turn('steel',[249,222,74*z],[259,297,82*z],10,8)
      b.turn('steel',[279,217,41*z],[297,272,45*z],6,5)
      b.optic(321,217,z*49,12,'light')
      if(!far)b.pipe(5,[14,318,z*92],[153,321,z*141],[223,298,z*127],[245,286,z*105])
    }
  }
  const hull=b.finish()
  for(const side of [-1,1]){
    const f=forge(far,side),{cast,sheet,turn,pipe,vent}=f
    truss(f,far)
    const stern=forge(far,side)
    aftCase(stern,far)
    const rear=stern.finish()
    rear.position.set(-.023,0,-side*.07)
    hull.add(rear)
    cast('steel',[-503,41,119,63,243],[-422,26,202,98,218],
      [-319,7,223,111,177],[-183,21,237,94,203],[-89,69,168,57,201])
    sheet('steel',36,[-521,73,269,168,104],[-393,48,307,244,191],
      [-233,51,337,304,219],[-69,72,237,277,186])
    sheet('armor',29,[-511,104,258,166,123],[-441,93,293,251,147],
      [-322,84,301,298,192],[-232,128,312,283,195])
    sheet('armor',37,[-225,104,326,304,221],[-144,67,261,327,224],
      [-81,82,219,291,209],[-31,77,157,286,233])
    sheet('team',22,[-208,117,304,314,238],[-179,93,298,323,237])
    // Forward armor flares around the cable troughs into a recessed
    // armored optical slit at the very front of the bridge.
    cast('steel',[14,83,139,54,144],[199,21,189,87,174],[378,79,188,82,201],[478,102,131,52,192])
    sheet('steel',41,[17,62,243,267,164],[186,8,237,198,193],
      [312,21,261,199,171],[464,17,231,172,151])
    sheet('armor',38,[82,51,142,268,216],[268,21,181,246,179],
      [334,13,169,221,162],[435,11,118,181,138])
    cast('steel',[276,31,118,58,89],[372,42,153,71,96],[485,81,144,79,117],[533,98,132,66,95])
    cast('recess',[388,111,157,62,70],[489,109,157,75,78],[535,111,142,61,64])
    sheet('armor',29,[344,0,126,213,174],[476,0,143,176,167],[552,0,87,149,132])
    f.optic(531,123,52,15,'light')
    if(!far) {
      f.optic(528,124,85,11)
      pipe(6,[219,116,152],[317,162,156],[427,137,149],[462,121,123])
      pipe(9,[-483,127,246],[-422,194,248],[-343,201,272],[-261,174,263])
      for(const x of [-291,-268,-245,-222])turn('steel',[x,201,244],[x+16,267,183],11,11)
      for(const x of [283,302,321])turn('steel',[x,170,101],[x+14,228,64],8,8)
    }
    if(plan.capital<2){
      // A single gun leaves the outboard machinery exposed. Carry its
      // reservoirs down either fender and converge on the common bearing.
      cast('steel',[-53,101,197,53,359],[54,139,251,91,381],
        [136,104,274,127,378],[307,97,231,114,366],[419,129,201,49,338])
      sheet('armor',31,[-86,203,334,233,156],[39,164,399,316,223],
        [176,179,491,301,247],[303,194,483,246,194])
      cast('steel',[37,151,224,42,397],[127,185,289,81,421],
        [279,141,242,73,421],[366,167,214,37,363])
      cast('recess',[34,201,236,31,362],[151,209,292,61,386],[289,199,228,47,372])
      vent(152,287,397,158,91)
      sheet('armor',35,[231,206,336,261,197],[323,204,443,248,224],[489,251,351,177,126])
      f.piston([243,151,386],[371,196,409],18)
      if(!far) {
        turn('steel',[68,213,402],[192,228,486],14,16,16)
        pipe(8,[12,174,413],[96,244,489],[203,231,462],[260,212,388])
      }
    }
    // Exposed interlock plate, tow cleat and sloping follower on the
    // center prow. Avoid one uninterrupted armor slope between the guns.
    cast('steel',[262,152,188,27,88],[306,137,204,39,124],
      [409,134,184,34,151],[461,93,149,17,167])
    sheet('steel',27,[341,31,95,214,201],[439,47,136,192,173],[532,41,91,146,128])
    sheet('armor',17,[355,49,101,224,208],[407,61,133,208,194],[476,73,125,176,164])
    if(!far){
      turn('steel',[391,173,127],[458,163,142],12,11)
      pipe(5,[289,181,143],[344,214,125],[423,194,132],[447,186,117])
    }
    if(!plan.air) {
      // Keep the relay low in the rear trough for ground-only loadouts.
      cast('steel',[-443,179,223,51,98],[-351,194,291,84,93],
        [-245,201,323,92,99],[-169,251,289,39,96])
      sheet('armor',24,[-422,34,152,233,196],[-298,31,185,326,292],
        [-202,49,192,316,307],[-153,51,112,289,273])
      turn('steel',[-297,273,117],[-297,332,117],58,54,21)
      turn('recess',[-297,324,117],[-297,339,117],49,46,19)
      if(!far){
        turn('armor',[-297,337,117],[-297,348,117],39,36,24)
        turn('steel',[-353,278,136],[-365,382,138],8,3,8)
        f.bolt(-301,344,112,7)
      }
    }
    hull.add(f.finish())
  }
  for(const port of plan.stations) {
    const f=forge(far,port.side||1),{cast,turn,sheet}=f
    const x=port.x*1000,z=Math.abs(port.z)*1000,y=port.y*1000
    if(port.capital){
      hull.add(shoulder(far,port))
      if(!port.side)continue
      shore(f,far)
    }else if(port.air) {
      cast('steel',[-527,121,213,61,z],[-493,113,305,87,z],
        [-418,191,356,91,z],[-322,184,321,72,z],[-254,221,269,43,z])
      cast('armor',[-481,197,279,67,z],[-457,217,364,79,z],[-348,226,371,67,z],[-263,224,311,31,z])
      turn('steel',[x,288,z],[x,342,z],97,99,22)
      turn('recess',[x,329,z],[x,y,z],98,72,26)
      turn('steel',[x,344,z],[x,361,z],95,84,24)
      // The flak service bay supplies the ring through an armored
      // throat. Lugs around the sleeve distinguish its stationary half.
      cast('steel',[x-93,222,327,14,z+21],[x-44,195,345,29,z+84],
        [x+28,223,361,33,z+94],[x+135,248,347,41,z+57],[x+217,241,293,29,z+26])
      cast('armor',[x-49,248,317,14,z+74],[x-14,216,342,21,z+93],
        [x+59,264,349,26,z+108],[x+137,271,329,24,z+81])
      if(!far){
        f.piston([-308,251,z+63],[-381,331,z+97],16)
        for(let j=0;j<9;j++){
          const a=j*Math.PI*2/9,u=x+91*Math.cos(a),v=z+91*Math.sin(a)
          turn('steel',[u,315,v],[u,349,v],11,9,8)
          f.bolt(u,349,v,5)
        }
        f.pipe(6,[x-77,246,z+3],[x-111,291,z+24],[x-72,338,z+85],
          [x-31,347,z+110],[x+51,334,z+131],[x+137,310,z+64])
      }
    } else {
      cast('steel',[319,88,138,41,z],[403,68,151,69,z],
        [521,38,131,79,z],[566,21,86,68,z],[616,35,56,39,z])
      sheet('armor',29,[358,z-59,z+38,172,161],[432,z-68,z+73,194,191],
        [524,z-61,z+64,138,113],[578,z-62,z+59,96,77],[622,z-36,z+41,61,51])
      cast('steel',[427,69,141,68,z],[502,48,92,71,z],[564,33,89,74,z],[622,26,61,41,z])
      cast('armor',[466,68,154,29,z+61],[504,44,123,35,z+66],[568,12,93,32,z+66],[609,21,48,14,z+59])
      turn('steel',[x,78,z],[x,y+18,z],61,56,27)
      turn('recess',[x,y+21,z],[x,y,z],58,54,28)
      if(!far) {
        f.piston([366,77,z+42],[488,123,z+87],18)
        turn('steel',[523,71,z+91],[523,71,z+106],21,18)
        f.bolt(523,71,z+106,7,true)
        f.pipe(6,[428,161,z+65],[503,132,z+66],[555,89,z+68],[606,59,z+52])
      }
    }
    hull.add(f.finish())
  }
  return hull
}

// Continuous-rotation projectors. The sweep of each forward journal is
// entirely inside the sister battery's circle of clearance. Shoulder
// plates follow the gun in yaw, leaving the pitch and recoil axes free.
export function citadelBearing(far:boolean,p:Place){
  const core=forge(far,1)
  const {cast,turn}=core
  // Place both physical journals on the pitch pin after the collar
  // and inverted chin fork receive their own longitudinal scales.
  const scaleX=p.capital?p.raceScale:p.air?1:.81
  const x=p.lead*1000/scaleX,h=Math.abs(p.height)*1000
  if(!p.capital){
    turn('steel',[0,-3,0],[0,21,0],77,68,24)
    turn('recess',[0,17,0],[0,38,0],65,61,23)
    cast('steel',[-102,13,48,36],[-64,8,h+21,69],[6,9,h-18,49])
    const group=core.finish()
    for(const s of [-1,1]){
      const f=forge(far,s)
      if(p.air){
        f.cast('steel',[-131,24,68,12,51],[-96,27,101,25,51],[-64,36,85,16,82])
        if(!far){
          f.pipe(5,[-63,8,31],[-123,21,37],[-128,58,65],[-98,86,89],[-44,94,76])
          for(const y of [39,51,63,75])f.turn('steel',[-125,y,42],[-101,y+6,83],4,4,7)
        }
      }
      f.cast('steel',[-113,19,53,18,39],[-68,12,h+29,37,41],
        [37,9,h+25,24,52],[82,h-8,h+22,17,47])
      f.cast('armor',[-95,28,54,21,59],[-57,25,h+41,28,61],
        [7,h+7,h+39,23,54],[73,h+5,h+21,14,46])
      f.turn('steel',[x,h,22],[x,h,81],33,31,22)
      f.turn('recess',[x,h,78],[x,h,87],22,21,21)
      f.turn('steel',[x,h,84],[x,h,91],14,13,13)
      if(!far) {
        f.bolt(x,h,91,7,true)
        f.pipe(4,[-85,41,72],[-51,h+26,83],[6,h+29,74],[39,h+25,74])
      }
      group.add(f.finish())
    }
    if(!p.air){group.rotation.x=Math.PI;group.scale.set(scaleX,1,.72)}
    return group
  }
  const coil=p.weapon==='annihilator',rail=p.weapon==='massdriver'
  // The over-center lift keeps both rear obliques clear when the long
  // tube slews across the transmission deck. A telescoping annulus stays
  // engaged below the main collar at the end of the stroke.
  turn('steel',[0,-126,0],[0,-6,0],121,136,32)
  turn('recess',[0,-105,0],[0,-78,0],126,129,32)
  turn('steel',[0,-76,0],[0,-35,0],133,138,32)
  turn('steel',[0,-6,0],[0,43,0],158,152,32)
  turn('recess',[0,33,0],[0,56,0],161,154,32)
  cast('steel',[-251,39,96,58],[-203,14,147,123],[-71,24,173,148],
    [29,9,111,134],[133,36,73,74])
  cast('armor',[-259,59,103,57],[-209,87,173,111],[-129,108,198,95],[-61,124,143,69])
  cast('recess',[-226,86,161,41],[-136,139,202,61],[-42,106,161,46])
  core.vent(-147,201,0,84,72)
  const group=core.finish()
  group.scale.set(scaleX,1,p.raceScale)
  for(const side of [-1,1]){
    const f=forge(far,side)
    const {cast,turn,sheet,pipe,vent}=f
    cast('steel',[-211,61,137,29,83],[-121,13,156,41,124],[-11,8,151,43,128],
      [81,16,152,56,111],[159,42,184,54,98],[212,114,151,27,91])
    cast('armor',[-202,89,119,31,96],[-114,53,192,37,138],
      [-24,27,159,36,147],[67,36,143,29,145],[118,77,134,31,134])
    sheet('steel',26,[-198,28,144,159,131],[-111,55,174,196,161],
      [34,51,174,196,138],[132,53,146,223,177],[213,53,113,172,144])
    sheet('armor',31,[-213,46,126,164,124],[-123,57,167,211,176],
      [-37,47,187,193,154],[33,59,168,189,163])
    sheet('armor',27,[42,52,163,201,168],[112,61,162,226,183],
      [159,49,145,221,197],[221,54,114,169,156])
    sheet('team',17,[-58,57,181,207,170],[-19,54,177,197,169])
    cast('steel',[-99,33,95,27,143],[-39,7,117,23,171],[54,23,137,23,159],[121,52,109,18,138])
    f.panel('recess',174,18,[[-118,89],[-82,59],[11,67],[44,94],[24,126],[-98,132]])
    cast('steel',[-157,27,83,31,84],[-54,-8,102,34,151],
      [21,-9,67,32,159],[86,8,106,31,139],[166,18,58,24,83])
    cast('armor',[-108,31,97,27,141],[-43,3,82,33,155],
      [27,17,69,24,159],[83,48,87,27,138])
    f.journal(x,h,105,46,59)
    // Two short stub axles leave the twin bore paths open.
    turn('steel',[x,h,43],[x,h,93],34,38,19)
    f.piston([43,46,173],[142,104,164],15)
    if(!far){
      for(let j=0;j<7;j++){
        const u=-99+17*j
        turn('steel',[u,77,196],[u+17,127,197],4,4,6)
      }
      pipe(6,[-108,157,172],[-38,141,184],[57,138,167],[121,183,150])
      turn('steel',[66,143,152],[143,176,145],7,7)
      f.bolt(183,194,101,6)
    }
    if(rail) {
      turn('steel',[-215,157,57],[-52,167,104],28,32,18)
      turn('armor',[-188,184,98],[-39,175,108],31,28,19)
      if(!far)for(let j=0;j<5;j++) {
        const d=-171+19*j
        turn('steel',[d,193,91],[d+5,197,107],27,27,13)
      }
    }else if(coil){
      turn('steel',[-186,165,64],[-19,181,87],27,22,22)
      cast('steel',[-206,127,179,24,81],[-124,98,183,41,112],[-32,127,161,24,98])
      if(!far){
        pipe(8,[-196,116,131],[-178,192,119],[-121,217,81],[-31,187,75],[57,148,72])
        pipe(6,[-217,94,104],[-209,189,74],[-67,204,51],[4,173,53])
      }
    }else {
      cast('steel',[-231,41,121,41,86],[-172,66,198,56,114],[-31,113,179,26,121])
      cast('armor',[-244,77,93,29,126],[-171,153,218,39,137],[-68,146,194,34,131])
      vent(-159,208,139,74,51)
    }
    if(side===(p.side||-1)){
      cast('steel',[-111,89,149,32,144],[-33,81,177,47,152],[68,136,179,24,157])
      cast('armor',[-86,113,169,35,164],[-19,153,208,42,166],[71,161,196,34,153])
      f.optic(71,157,161,15,'light')
      if(!far) {
        turn('steel',[-41,138,165],[-79,243,177],7,3,7)
        vent(-29,203,153,55,36)
      }
    }
    group.add(f.finish())
  }
  return group
}

// Depression stops in radians. Positive traverse cosine faces the bow.
// The lower bank of flak tubes clears the sloped service bay first,
// then the shortened rear studs as it passes the beam.
export function citadelDepression(p:Place){
  if(p.air)return (c:number)=>{
    const clearBay=Math.max(0,Math.min(1,(.975-c)/.31))
    const aft=Math.min(0,c)
    return .75+.22*clearBay+.238*aft*aft
  }
  if(!p.capital)return
  // Outboard installations can depress steeply over their own drive.
  // A single center gun crosses both track shoulders at broadside.
  if(p.side)return ()=>1.26
  return (c:number)=>.741+(c<0?.16:.375)*c*c
}
