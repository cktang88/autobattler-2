import { Group } from 'three'
import { citadelReturn,citadelRecuperators } from './siegeActuators.ts'
import { columns } from './citadelLegs.ts'
import { forge } from './walkingPress.ts'
import type { ModuleDef } from '../../../shared/types.ts'

// The fortress carries either one centerline or two independent capital
// batteries. Shoulder layout follows occupied stations independently of
// slot order. Close defense hangs under the bridge, flak behind it.
export function citadelPlan(arms:readonly ModuleDef[]){
  const capital=arms.filter(m=>m.mount==='XL').length
  const air=arms.filter(m=>m.mount!=='XL'&&!m.targetsGround).length
  const close=arms.length-capital-air
  let heavy=0,high=0,low=0
  const stations=arms.map(m=>{
    if(m.mount==='XL'){
      const twin=capital===2
      const side=twin?(heavy++?1:-1):0
      const gun=m.id==='annihilator'?.368:m.id==='massdriver'?.371:.348
      // Put twin journals above the front hips. Their entire swept radius,
      // including both apertures, stays on its own side of the keel even
      // when both batteries train inward on opposite targets.
      const raceScale=twin?.706:1
      // Project the paired trunnions ahead of the hip. Both inner
      // apertures can depress across the nose at full traverse.
      const lead=twin?.047:.082
      const pin=twin?.488:.364
      return {side,weapon:m.id,x:pin-lead,z:.424*side,y:twin?.205:.356,lead,height:.102,
        breadth:twin?.354:.375,length:twin?gun:gun*1.15,capital:true,air:false,raceScale}
    }
    const aa=!m.targetsGround
    // Leave the stern firing corridor clear for a centerline main gun.
    const side=aa ? air===1 && capital!==1 ? 0 : high++?1:-1 : close===1 ? 0 : low++?1:-1
    return {side,weapon:m.id,x:aa?-.508:.444,z:side*(aa?.22:.143),y:aa?.366:-.069,
      lead:aa?.062:.022,height:aa?.105:-.046,breadth:.132,length:aa?.148:.111,capital:false,air:aa,raceScale:1}
  })
  return {capital,air,close,stations}
}

type Plan=ReturnType<typeof citadelPlan>
type Place=Plan['stations'][number]
type Mill=ReturnType<typeof forge>

// Bridge the forward hip castings with a relieved Y. Two swept arms
// carry the breeches outboard, leaving clear space under the cab.
function yoke(f:Mill,far:boolean,twin:boolean){
  const {turn,sheet,pipe,bolt,cast}=f
  for(const {x,y,z} of columns){
    const front=x>0
    const root=front?147:-168
    turn('steel',[root,121,38],[x,y,z],76,92,21)
    turn('steel',[root,124,41],[x*.9,y,236],84,82,24)
    turn('steel',[x,y,254],[x,y,z+51],102,99,21)
    turn('recess',[x,y,z-55],[x,y,z-39],107,107,22)
    turn('armor',[x,y,z-69],[x,y,z-48],104,105,21)
    // Inboard reaction arm and external hard line under the saddle.
    f.piston([root-28,103,48],[x-38,y-41,z-55],25)
    if(!far){
      turn('brass',[x,y,z-43],[x,y,z-32],103,103,28)
      turn('steel',[x,y,z-34],[x,y,z-21],109,106,28)
      for(const d of [-42,34]){
        pipe(9,[root+d,128,79],[root+d,113,151],[x+d,y-21,211],
          [x+d,y-54,243],[x+d,y-51,z-36])
      }
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5
        bolt(x+88*Math.cos(a),y+88*Math.sin(a),z+53,8,true)
      }
    }
  }
  // A folded V-section follows the load from each thrust ring down
  // to the narrow lower stringer. The two ribs do not meet at the top.
  sheet('steel',64,[38,86,192,174,209],[123,75,276,197,286],
    [191,63,346,174,211],[243,51,334,134,172],[297,63,226,99,152],[361,71,134,73,107])
  sheet('armor',36,[137,122,253,203,280],[194,101,336,163,218],
    [241,132,341,144,199],[283,161,301,139,163])
  sheet('armor',39,[229,48,304,149,211],[277,58,283,134,181],
    [327,68,217,111,174],[374,88,164,97,135])
  if(twin){
    // Inclined front shoulder takes the load straight into the upper
    // hip. Its narrow return curves behind the hanging breech.
    cast('steel',[8,121,216,53,326],[94,68,249,95,372],
      [191,69,211,102,394],[267,45,174,83,414],[346,64,136,54,422])
    cast('armor',[-17,154,217,53,354],[81,151,258,91,376],
      [157,129,236,79,391],[224,83,179,81,409],[291,91,133,56,423])
    sheet('steel',47,[137,92,402,223,236],[211,71,401,203,211],
      [284,61,396,153,154],[326,84,318,146,112],[383,111,162,96,83])
    sheet('armor',29,[173,75,361,197,238],[207,66,347,184,213],
      [272,63,337,163,182],[327,117,313,151,117])
  }
  sheet('steel',42,[-312,95,305,185,246],[-206,73,347,168,254],
    [-143,76,291,154,257],[-82,54,174,136,185])
  sheet('armor',37,[-319,116,279,174,242],[-246,101,342,168,274],
    [-187,149,352,185,282],[-122,147,278,178,236])
  // A return beam connecting the shoulders to the haunches. Its
  // recessed piping stays visible through the gap under each ring.
  cast('steel',[-291,191,262,62,282],[-143,193,245,53,237],
    [-21,151,217,44,194],[143,195,255,57,238],[224,146,206,51,286])
  cast('armor',[-231,226,281,48,268],[-129,217,256,32,243],
    [-39,178,226,27,199],[78,203,242,32,212],[192,187,228,39,242])
  if(!far){
    pipe(10,[-222,247,333],[-144,234,294],[-49,201,254],[39,196,253],
      [127,228,272],[191,193,312])
    pipe(7,[-212,221,331],[-146,207,292],[-47,171,243],[43,164,251],[148,184,307])
    for(const x of [-123,66]){
      turn('steel',[x,177,224],[x,231,270],18,16,16)
      bolt(x,225,271,7,true)
    }
    turn('steel',[324,83,79],[278,171,249],23,22,20)
    turn('trim',[285,165,237],[257,191,293],14,14,17)
    turn('steel',[275,146,201],[273,174,226],25,27,20)
  }
}

// The protected bridge is suspended between the upper columns. A deep,
// faceted visor and short optical jaw sit below the split shoulder arms.
function bridge(f:Mill,far:boolean){
  const {cast,turn,panel,pipe,bolt}=f
  cast('steel',[-384,131,189,58],[-238,68,227,119],[-103,36,197,92],
    [97,21,188,84],[257,-4,167,97],[373,-24,115,117],[473,-11,79,94])
  cast('recess',[-347,113,227,62],[-187,102,248,96],[14,63,218,65],
    [184,61,207,71],[325,21,158,76],[446,18,82,83])
  cast('armor',[-192,194,259,72],[-56,161,237,74],
    [83,155,221,67],[194,163,225,59],[273,126,175,54])
  cast('steel',[261,29,141,69],[304,22,169,78],[361,13,124,93],[419,2,81,97])
  cast('armor',[265,95,178,63],[332,73,166,96],[394,48,127,119],[449,38,92,108],[486,28,68,77])
  cast('recess',[303,1,105,97],[384,-16,107,119],[451,-25,94,106],[502,-5,73,84])
  cast('glass',[367,5,99,124],[429,3,89,121],[465,7,76,109],[508,13,68,86])
  cast('steel',[317,-19,24,117],[391,-33,18,136],[453,-28,17,128],[515,2,19,94])
  cast('armor',[319,-6,28,123],[398,-24,22,139],[458,-19,19,126],[519,6,18,87])
  cast('steel',[301,93,146,117],[387,91,115,136],[447,83,101,128],[515,62,71,91])
  cast('armor',[302,102,157,118],[383,103,134,133],[448,94,112,135],[514,68,79,95])
  // Narrow periscope spine and an illuminated sighting bar set well
  // behind the sun brow. Keep the crossed trajectories clear above it.
  cast('steel',[216,142,229,44],[273,129,193,47],[335,125,168,36],[361,129,147,29])
  cast('armor',[197,183,238,31],[262,156,207,37],[324,150,182,28],[347,144,166,25])
  cast('steel',[390,108,129,61],[436,102,121,53],[458,99,112,31])
  cast('team',[353,121,136,47],[391,124,135,58],[441,109,123,52],[469,102,111,35])
  cast('light',[503,46,56,69],[512,48,54,58])
  turn('steel',[511,13,0],[511,69,0],5,6)
  if(!far){
    f.vent(264,209,0,43,59)
    turn('steel',[511,18,0],[511,34,0],8,8)
    turn('steel',[511,45,0],[517,45,0],9,9)
    turn('glass',[515,45,0],[519,45,0],7,7)
    f.vent(18,225,0,107,93)
    for(const x of [-111,127]){
      turn('recess',[x,186,0],[x,236,0],48,47,22)
      turn('steel',[x,229,0],[x,247,0],43,42,25)
      bolt(x,247,0,10)
    }
    panel('steel',84,11,[[-103,64],[72,35],[145,76],[38,136],[-128,107]])
    pipe(8,[-196,219,77],[-115,182,82],[-85,144,84],[22,115,86],[161,145,91])
  }
}

function jaw(f:Mill,side:number,far:boolean){
  const {cast,turn,pipe,bolt}=f
  cast('armor',[159,47,124,43,84],[247,16,164,37,88],[297,13,152,38,99],
    [341,-11,108,29,129],[389,9,73,22,131])
  cast('steel',[156,6,79,23,86],[242,18,119,21,112],[382,12,75,18,149])
  cast('armor',[283,65,89,21,133],[313,58,143,31,149],[351,69,121,29,147],[398,81,108,16,128])
  cast('team',[332,124,148,15,139],[359,117,134,24,123],[394,103,124,15,113])
  turn('steel',[459,6,115],[451,91,124],8,8,14)
  turn('steel',[506,18,84],[509,74,93],6,7,14)
  turn('steel',[397,6,135],[388,95,136],6,8,12)
  turn('steel',[341,22,124],[344,79,163],28,27,17)
  f.optic(384,68,157,21,'light')
  f.optic(383,31,154,13)
  // Recessed side beam behind the chin armament.
  turn('steel',[327,2,117],[434,6,133],21,18,17)
  cast('armor',[318,-5,32,29,121],[384,-16,21,37,129],
    [428,-9,19,31,143],[463,-6,5,23,131])
  if(!far){
    f.piston([118,24,105],[262,19,121],14)
    pipe(9,[196,78,108],[249,51,145],[298,46,156],[334,63,168])
    pipe(5,[437,111,104],[407,114,119],[374,124,121],[366,117,147])
    for(const x of [391,429,463])bolt(x,113-(x-390)*.26,102,5)
    if(side<0){
      f.vent(371,138,88,47,37)
      f.optic(441,113,89,13,'glass')
    }
  }
}

function haunch(f:Mill,far:boolean){
  const {cast,turn,panel,pipe,bolt,vent}=f
  cast('steel',[-451,133,218,51,177],[-348,118,276,93,196],
    [-255,122,251,97,209],[-201,137,241,81,207])
  cast('armor',[-419,194,236,49,183],[-347,209,275,89,193],[-249,209,265,81,197])
  panel('steel',252,33,[[-421,189],[-396,147],[-313,112],[-239,135],[-249,216],[-346,266]])
  panel('armor',277,16,[[-417,201],[-374,141],[-321,123],[-272,147],[-303,212],[-373,248]])
  turn('steel',[-329,186,186],[-451,186,186],66,57,19)
  turn('recess',[-441,186,186],[-469,186,186],53,51,20)
  if(!far){
    turn('steel',[-461,186,186],[-474,186,186],42,39,17)
    turn('recess',[-468,186,186],[-479,186,186],36,36,18)
    for(const v of [-21,-7,7,21])turn('steel',[-478,186+v,159],[-478,186+v,213],6,6)
    for(const [x,y] of [[-379,158],[-353,225],[-308,158]])bolt(x,y,293,7,true)
    vent(-352,266,192,84,113)
    pipe(8,[-392,179,271],[-351,187,294],[-288,211,294],[-258,232,266])
  }
}

// Each bearing seats on the leading end of two forged, swept spars.
// Inboard and outboard spars divide the load around the return hoses.
// The front rim sits below the pitch pin, leaving an open throat.
function shoulder(far:boolean,p:Place){
  const f=forge(far,1),{turn,cast,pipe}=f
  const y=p.y*1000
  turn('steel',[-24,y-102,0],[-12,y-58,0],85,108,29)
  turn('recess',[-12,y-63,0],[0,y-27,0],105,94,33)
  turn('steel',[0,y-37,0],[0,y-13,0],109,89,33)
  turn('trim',[0,y-26,0],[0,y-19,0],99,97,34)
  turn('recess',[0,y-16,0],[0,y-7,0],91,84,35)
  if(!far)for(let i=0;i<23;i++){
    const a=(i-11)*Math.PI/13
    const x=-Math.cos(a),z=Math.sin(a)
    turn('steel',[100*x,y-54,100*z],[117*x,y-41,117*z],7,9,6)
  }
  for(const s of [-1,1]){
    if(p.side){
      // The hip thrust beam dives under the swept rear of the turret.
      // The outer conduit sits in its own channel behind the hinge.
      cast('steel',[-519,113,194,41,26*s],[-443,66,222,63,36*s],
        [-354,48,144,69,71*s],[-216,21,115,73,76*s],
        [-69,28,124,57,66*s],[36,52,127,28,53*s])
      cast('armor',[-491,124,212,35,73*s],[-414,95,169,41,92*s],
        [-307,64,121,32,127*s],[-186,34,111,27,144*s],
        [-84,54,119,29,128*s],[26,88,130,21,82*s])
      cast('steel',[-432,104,144,41,86*s],[-309,45,81,36,114*s],
        [-201,5,73,33,117*s],[-29,26,86,29,77*s],[53,66,118,12,41*s])
      cast('armor',[-316,42,67,44,125*s],[-218,4,58,33,133*s],
        [-126,18,56,31,126*s],[-23,37,79,27,87*s])
      if(!far){
        f.piston([-375,116,108*s],[-119,48,107*s],17)
        pipe(11,[-383,141,93*s],[-303,113,129*s],[-163,73,168*s],[-31,92,111*s],[8,109,87*s])
        pipe(7,[-423,141,138*s],[-297,68,161*s],[-146,49,171*s],[-63,76,148*s])
        for(const [x,h,z] of [[-418,122,117],[-366,102,144],[-199,51,168],[-96,77,157]]){
          turn('steel',[x,h,(z-12)*s],[x,h,(z+6)*s],11,10,15)
          turn('trim',[x,h,(z+3)*s],[x,h,(z+8)*s],6,6,6)
        }
      }
    }else{
      // A centerline battery straddles the command cabin. The inclined
      // back plate merges into the two upper hip beams below the race.
      cast('steel',[-306,181,257,47,48*s],[-247,161,281,74,87*s],
        [-105,145,295,89,94*s],[-16,173,299,64,86*s],[81,223,261,17,49*s])
      cast('armor',[-254,176,265,27,132*s],[-143,194,281,37,155*s],
        [-49,181,258,36,147*s],[39,215,271,17,97*s])
      cast('steel',[-283,225,281,28,89*s],[-157,263,296,37,87*s],[-48,275,307,41,64*s])
      if(!far){
        pipe(9,[-202,247,165*s],[-128,232,193*s],[-51,227,187*s],[5,257,96*s])
        f.piston([-241,191,143*s],[-26,221,133*s],14)
        for(const [x,h,z] of [[-208,222,158],[-128,226,196],[-62,229,183]]){
          turn('steel',[x,h,(z-12)*s],[x,h,(z+7)*s],9,9,12)
          turn('trim',[x,h,(z+5)*s],[x,h,(z+11)*s],5,5,6)
        }
      }
    }
  }
  cast('steel',[-174,y-154,y-98,97],[-112,y-171,y-83,123],
    [-29,y-169,y-68,103],[49,y-118,y-62,54],[91,y-102,y-73,27])
  cast('armor',[-148,y-161,y-112,88],[-46,y-187,y-113,84],
    [41,y-151,y-89,65],[99,y-107,y-72,36])
  if(!far){
    for(const [u,h] of [[48,-119],[59,-111],[70,-103],[80,-95]])
      turn('steel',[u,y+h,-39],[u,y+h,39],5,5,9)
  }
  const ring=f.finish()
  ring.scale.set(p.raceScale,1,p.raceScale)
  ring.position.set(p.x,0,p.z)
  return ring
}

export function citadelHull(far:boolean,plan:Plan){
  const body=forge(far,1)
  bridge(body,far)
  if(plan.capital===0) {
    body.vent(207,216,0,75,89)
    body.turn('steel',[82,182,0],[82,262,0],51,43,16)
  }
  // The paired batteries enclose the cab. Set the visor and its
  // optical cheeks aft of the gun channels, forward of the chin arms.
  const group=new Group(),cabin=body.finish()
  for(const side of [-1,1]){
    const f=forge(far,side)
    jaw(f,side,far)
    cabin.add(f.finish())
  }
  if(plan.capital===2)cabin.position.x=-.054
  group.add(cabin)
  for(const side of [-1,1]){
    const f=forge(far,side)
    yoke(f,far,plan.capital===2)
    haunch(f,far)
    if(plan.capital!==2) {
      f.cast('steel',[111,201,243,41,244],[182,214,313,76,321],
        [276,226,302,81,349],[321,218,254,43,362])
      f.cast('armor',[133,223,254,36,246],[207,259,325,76,313],[279,242,298,75,343],[337,216,247,32,359])
      f.vent(232,315,342,64,79)
      f.optic(333,243,347,23,'light')
    }
    group.add(f.finish())
  }
  for(const p of plan.stations){
    if(p.capital){group.add(shoulder(far,p));continue}
    const f=forge(far,p.side||1)
    const {cast,turn,pipe}=f
    const x=p.x*1000,y=p.y*1000,z=Math.abs(p.z)*1000
    if(p.air) {
      cast('steel',[-559,174,262,46,z],[-505,178,301,82,z],[-376,172,287,77,z*.887],[-286,171,205,57,z*.719])
      cast('armor',[-523,244,326,67,z],[-437,245,331,81,z],[-337,201,288,63,z*.87],[-299,217,242,37,z*.71])
      turn('steel',[x,221,z],[x,y-39,z],83,94,19)
      turn('recess',[x,y-42,z],[x,y,z],96,73,22)
      turn('steel',[x,y-29,z],[x,y-11,z],95,91,25)
      // The aft watch station is part of the exchanger housing. The
      // narrow ring remains above the rear service panels for traverse.
      cast('steel',[-594,195,267,42,z],[-536,157,289,87,z],
        [-409,160,304,92,z*.86],[-294,188,238,57,z*.76])
      cast('armor',[-581,222,272,45,z+19],[-506,162,286,67,z+63],
        [-436,181,314,61,z+67],[-364,195,301,54,z*.79+77],[-307,213,243,39,z*.79+67])
      cast('armor',[-575,281,302,44,z+4],[-506,266,339,56,z+44],
        [-438,261,333,57,z+49],[-398,238,312,38,z+57])
      cast('steel',[-516,163,217,17,z+122],[-447,163,254,23,z+119],[-377,185,224,18,z+79])
      f.vent(-401,311,z+42,63,81)
      if(!far){
        for(let i=0;i<4;i++){
          const a=-505+i*19,b=z+145-i*3
          turn('steel',[a,184,b],[a+11,225+i*4,b+3],5,6,10)
        }
        f.piston([-426,153,z+63],[-312,217,z+28],16)
        pipe(8,[-477,197,z+143],[-427,208,z+119],[-366,231,z+102],[-323,262,z+66])
      }
      if(!far) {
        f.piston([x+187,218,z+42],[x+33,296,z+87],17)
        pipe(8,[x+212,219,z+16],[x+119,262,z+85],[x+69,313,z+77],[x+8,337,z+79])
      }
    } else {
      // Underslung defensive gun. The lower face of the saddle is
      // open, giving its barrel steep depression at point blank.
      cast('steel',[279,16,57,34,z*.74],[352,-29,47,57,z*.91],
        [422,-38,18,63,z],[459,-44,-17,56,z],[482,-45,-27,39,z])
      cast('armor',[336,1,40,21,z+11],[381,-19,18,31,z+30],
        [419,-35,11,28,z+39],[452,-46,-8,23,z+38],[471,-53,-31,17,z+23])
      turn('steel',[x,-31,z],[x,y+13,z],47,55,19)
      turn('recess',[x,y+11,z],[x,y,z],56,48,19)
      if(!far){
        f.piston([292,6,z+13],[398,-31,z+53],15)
        pipe(6,[365,17,z+39],[397,9,z+61],[428,-17,z+64],[455,-43,z+51])
      }
    }
    group.add(f.finish())
  }
  if(!far)citadelReturn(cabin)
  return group
}

// Independent projectors. The sweep of each forward journal is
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
  // The two forks suspend the pin below a continuous armored vault.
  // A low turntable moves with the whole upper arm while the barrel
  // pitches and recoils through the slot between the hanging cheek plates.
  turn('steel',[0,-11,0],[0,14,0],89,76,34)
  turn('recess',[0,12,0],[0,27,0],76,63,31)
  cast('steel',[-384,95,142,46],[-263,66,198,89],[-164,9,184,125],[-68,-6,135,103],[3,9,36,77])
  const lip=p.weapon==='doomsday'?x-29:105
  cast('steel',[-333,153,223,68],[-228,176,251,134],[-95,163,248,158],
    [-29,169,233,137],[lip*.61,148,208,96],[lip,159,187,79])
  cast('armor',[-428,166,203,52],[-337,179,255,112],[-234,222,275,143],
    [-121,213,267,159],[2,173,238,146],[lip*.72,172,209,103],[lip+13,168,181,73])
  cast('steel',[-263,241,269,86],[-176,247,278,92],[-72,232,262,68])
  core.vent(-192,274,0,94,118)
  const group=core.finish()
  group.scale.set(scaleX,1,p.raceScale)
  for(const s of [-1,1]){
    const f=forge(far,s),{turn,cast,pipe,panel,bolt}=f
    const outside=s===(p.side||1)
    // The dorsal cap and its swept cheek are one pressure-bearing
    // structure. Recoil passes into a broad inverted fork,
    // with open space below the barrel and a protected central spine.
    cast('steel',[-462,131,184,31,86],[-409,119,211,47,132],[-321,108,249,53,151],
      [-230,61,257,44,171],[-110,3,196,36,184],[-43,11,93,23,163])
    cast('armor',[-481,146,177,21,76],[-429,137,218,44,121],[-349,153,248,39,151],
      [-263,173,277,31,175],[-151,144,263,31,194],[-49,118,218,26,196],[41,107,191,18,164])
    cast('armor',[-271,23,95,21,161],[-222,-4,86,31,172],
      [-139,-19,79,37,185],[-63,-27,58,32,179],[2,2,27,21,147])
    if(!far){
      pipe(8,[-413,189,155],[-363,196,193],[-265,179,214],[-167,137,203],[-121,56,200])
      f.piston([-287,86,174],[-139,-5,201],14)
    }
    cast('steel',[-392,132,205,29,88],[-244,34,237,55,119],[-126,4,206,59,131],
      [-17,5,213,54,152],[67,38,194,29,134],[133,96,177,26,117])
    cast('armor',[-428,136,186,33,81],[-283,139,245,51,134],
      [-155,145,258,46,156],[-52,145,237,45,152],[65,136,201,31,123])
    if(!far){
      f.piston([-256,95,163],[-68,18,149],19)
      pipe(8,[-317,184,93],[-275,111,158],[-153,49,172],[-77,41,147])
      pipe(6,[-306,154,113],[-216,123,173],[-143,86,172],[-41,79,158])
      for(const y of [111,131,151])turn('steel',[-216,y,152],[-101,y-34,163],7,7,10)
      f.vent(-292,243,127,74,78)
    }
    // The larger reflected ring faces the bridge. There is no axle
    // across the bore. Bake the complete disc on the same scale in
    // every axis, then bring its axis back onto the true pitch pin.
    const disc=forge(far,s)
    disc.turn('steel',[x,h,p.weapon==='doomsday'?93:72],[x,h,132],40,38,23)
    disc.turn('recess',[x,h,101],[x,h,169],103,105,32)
    disc.turn('steel',[x,h,104],[x,h,126],119,117,36)
    disc.turn('armor',[x,h,121],[x,h,137],109,116,38)
    disc.turn('recess',[x,h,134],[x,h,156],109,111,38)
    disc.turn('steel',[x,h,152],[x,h,169],113,104,38)
    disc.turn('steel',[x,h,164],[x,h,203],87,69,35)
    if(!far){
      disc.turn('brass',[x,h,169],[x,h,183],84,84,36)
      disc.turn('recess',[x,h,185],[x,h,212],66,58,36)
      disc.turn('steel',[x,h,193],[x,h,216],42,33,28)
      disc.turn('recess',[x,h,207],[x,h,221],29,23,19)
      disc.turn('steel',[x,h,211],[x,h,224],17,17,8)
      for(let j=0;j<16;j++){
        const a=j*Math.PI/8,u=x+96*Math.cos(a),v=h+96*Math.sin(a)
        disc.turn('steel',[u,v,157],[u,v,175],12,10,10)
        disc.bolt(u,v,175,6,true)
      }
    }
    const journal=disc.finish()
    journal.scale.y=p.raceScale
    journal.position.y=.001*h*(1-p.raceScale)
    group.add(journal)
    if(outside){
      // One vented cheek extends back along each shoulder. The light
      // stripe wraps across the crown so the crew identifier survives
      // overhead inspection, with dark unpainted bearings underneath.
      cast('steel',[-404,144,207,38,102],[-299,74,239,51,148],
        [-199,26,247,39,169],[-83,17,236,34,182],[28,31,216,46,161],
        [119,48,185,37,148],[167,85,163,18,138])
      panel('steel',186,23,[[-329,126],[-253,76],[-137,15],[33,13],[89,39],
        [141,112],[104,187],[-49,232],[-215,236],[-312,206]])
      panel('armor',207,15,[[-305,127],[-181,49],[-81,21],[47,37],[109,105],
        [101,174],[-64,223],[-197,216],[-289,201]])
      panel('team',222,4,[[-194,62],[-105,27],[-53,25],[50,186],[-11,204],[-105,220]])
      panel('armor',189,26,[[-233,234],[-64,225],[64,195],[48,221],[-95,263],[-208,260]])
      cast('team',[-129,261,269,27,133],[-72,244,260,51,149],[-37,231,251,37,152],[31,217,228,21,144])
      if(!far){
        const stripe=(y:number,u:number,v:number,w:number,z:number,dy:number)=>{
          const stroke=[[u,y],[v,y],[z,y+dy],[w,y+dy]].map(([a,b])=>[-71+s*a,b] as [number,number])
          panel('trim',226,3,s>0?stroke:stroke.reverse())
        }
        stripe(166,-27,29,-21,23,13)
        stripe(145,-31,-17,-27,-13,21)
        stripe(145,17,31,14,28,21)
        stripe(126,8,26,17,31,19)
        stripe(91,-31,-11,8,26,35)
        stripe(76,-31,32,-31,32,15)
        for(const [u,v] of [[-263,154],[-187,201],[-172,66],[-11,73],[46,163],[79,111]])
          bolt(u,v,221,5,true)
        pipe(6,[-186,234,197],[-34,221,217],[89,192,191],[136,157,155])
        for(const u of [-252,-233,-214,-195]){
          turn('steel',[u,129,222],[u+21,174,222],6,6,10)
        }
      }
    }else{
      panel('armor',155,23,[[-271,135],[-161,39],[-59,28],[-45,49],[-63,112],[-168,186]])
      cast('armor',[-303,156,205,31,123],[-219,157,231,42,137],
        [-136,137,235,37,143],[-44,144,212,29,115])
    }
    if(p.weapon==='massdriver'){
      turn('steel',[-323,133,89],[-36,102,118],34,27,19)
      if(!far)for(const q of [-268,-242,-216,-191,-166]){
        turn('steel',[q,122,102],[q+11,121,104],39,37,19)
      }
    }else if(p.weapon==='annihilator'){
      turn('steel',[-296,127,79],[-53,118,107],28,23,20)
      if(!far){
        pipe(9,[-281,81,122],[-209,171,122],[-134,133,116],[-43,116,99])
        pipe(7,[-288,116,116],[-233,194,117],[-142,152,113],[-49,138,112])
      }
    }else {
      cast('steel',[-342,101,169,36,76],[-241,57,158,61,89],[-27,93,144,42,106])
      cast('armor',[-323,91,123,21,93],[-223,75,107,38,103],[-149,82,135,31,96])
    }
    group.add(f.finish())
  }
  if(!far)citadelRecuperators(group)
  return group
}

// Keep the aft flak muzzle above the tail while it crosses the bridge.
// The two low batteries pivot in front of the bridge.
export function citadelDepression(p:Place){
  if(p.air)return (c:number)=>{
    const clearBay=Math.max(0,Math.min(1,(.975-c)/.31))
    const aft=Math.min(0,c)
    return .75+.22*clearBay+.238*aft*aft
  }
  if(!p.capital)return
  // The twin guns have clear undersides. A single capital barrel
  // clears the forward armor slope but must turn above the hips.
  if(p.side)return (c:number)=>Math.min(1.19,.988+.24*c*c)
  return (c:number)=>.34+.756*Math.max(c,0)**2
}
