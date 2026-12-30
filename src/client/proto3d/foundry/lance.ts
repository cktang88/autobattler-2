import { millShell } from './bipedShell.ts'
import { lanceBed } from '../../../shared/mountgeo.ts'
import { forge } from './walkingPress.ts'
import type { Tooling } from './platforms.ts'

// The Lance carries its stores on the revolving superstructure, directly
// opposite the long XL barrel. This keeps the deck low on all four sides.
// Distances are fractions of the six-cell beam in all three axes.
export { lanceBed }

export function lanceTub(h:Tooling,far:boolean){
  const {sides}=millShell(h,far,10/6,.76)
  const {stock,rod}=sides()
  const n=far?12:40
  stock('steel',[[-384,1,67,63],[-236,-21,85,157],[-82,-79,109,216],
    [104,-73,94,219],[229,-51,93,151],[337,-11,41,73]])
  stock('recess',[[-399,19,51,72],[-293,4,88,132],[-169,61,93,146]])
  stock('armor',[[-385,39,68,76],[-314,61,111,102],[-194,82,118,98],[-114,92,117,71]])
  stock('steel',[[175,48,99,86],[246,53,109,78],[358,28,54,56]])
  stock('recess',[[222,87,111,58],[265,77,108,49],[337,40,72,43]])
  stock('armor',[[225,87,119,53],[275,84,109,39],[312,64,86,32]])
  stock('armor',[[68,9,71,193],[217,28,104,154],[318,11,68,99],[376,9,29,66]])
  // The gearbox lives inside the hip bridge. A narrow seal is the only
  // exposed band between the stationary shoulder and the slewing cradle.
  stock('steel',[[-286,67,107,73],[-163,44,128,177],[-36,54,131,235],
    [96,42,134,217],[195,57,126,132],[250,78,97,69]])
  rod('steel',[0,98,0],[0,137,0],216,196,n)
  rod('recess',[0,134,0],[0,163,0],191,189,n)
  if(!far){
    for(let i=0;i<6;i++)rod('steel',[-402,18+i*7,-69],[-399,20+i*7,69],3,3,7)
  }
  for(const s of [-1,1]){
    const {stock,rod,optic,panel,vent}=sides(s)
    // The two outside spars enter the same crosshead as the hip motors.
    // Their dropped ends provide clear depression for the low cannon.
    stock('steel',[[-346,7,73,63,193],[-204,-27,112,106,241],[-91,-43,117,114,273],
      [124,-29,109,113,241],[301,-38,79,76,226],[408,-64,16,43,206],[457,-66,-11,28,188]])
    stock('armor',[[-324,49,91,28,219],[-184,72,133,73,273],[-37,71,124,91,304],
      [146,43,119,64,274],[264,23,84,53,231],[391,-14,14,25,202]])
    stock('team',[[102,59,123,71,284],[175,47,118,61,266]])
    stock('steel',[[-188,0,91,28,310],[-76,-36,86,41,339],[38,-43,75,43,326],[157,-21,59,23,304]])
    stock('armor',[[54,-17,86,47,292],[191,-69,85,53,276],[346,-48,13,41,237],[427,-51,-14,16,207]])
    stock('recess',[[147,-11,91,22,308],[249,-38,51,23,291],[351,-28,14,9,259]])
    stock('armor',[[151,3,85,21,319],[233,-26,54,20,308],[333,-17,16,9,277]])
    stock('steel',[[67,76,128,19,305],[195,43,112,16,279],[268,14,89,14,258]])
    if(!far){
      rod('steel',[72,114,305],[197,96,274],9,8)
      rod('steel',[143,128,216],[199,107,208],8,8)
    }
    // Split cheek castings carry loads from the race into the spars.
    // Their upper lips stop just below the moving lower crossmember.
    stock('steel',[[-281,78,108,43,164],[-154,82,135,65,193],[-41,81,141,63,215],
      [102,86,137,72,193],[251,55,108,34,161],[305,46,73,24,136]])
    stock('armor',[[-213,95,121,29,202],[-97,101,142,47,222],
      [33,107,144,47,234],[127,93,132,42,212],[243,69,107,26,176]])
    if(!far){
      stock('recess',[[18,117,139,24,267],[89,105,137,28,251],[131,99,125,25,234]])
      stock('steel',[[34,127,142,19,268],[75,115,140,19,258],[121,116,128,15,243]])
      rod('steel',[111,107,233],[221,102,178],8,9)
      rod('trim',[201,103,188],[247,89,165],6,6)
      rod('steel',[33,135,253],[88,132,243],9,8)
    }
    // Outward-looking laser warning heads are under the rolled outer lip.
    stock('steel',[[302,-22,21,37,161],[361,-42,21,36,160],[403,-31,3,31,161]])
    optic(406,-17,161,17)
    panel('steel',352,17,[[-161,38],[-98,-12],[51,-17],[108,21],[48,67],[-128,85]])
    panel('recess',365,9,[[-104,22],[42,17],[60,41],[31,58],[-111,64],[-130,48]])
    vent(-146,127,279,124,99)
    if(far)continue
    for(let j=0;j<9;j++){
      const x=-108+17*j
      rod('steel',[x,21,377],[x+8,60,376],4,4,7)
    }
    stock('steel',[[-282,61,91,32,177],[-211,78,124,39,206],[-187,73,97,31,201]])
    for(const z of [119,139]){
      rod('steel',[-304,76,z],[-268,101,z+47],9,9)
      rod('trim',[-279,94,z+32],[-189,99,z+66],6,6)
    }
    rod('steel',[198,70,304],[315,12,264],9,9)
    rod('trim',[304,19,268],[364,-12,241],5,5)
    rod('steel',[358,-14,219],[363,-13,252],12,11,9)
    optic(332,34,76,11,'light')
    rod('steel',[315,39,44],[371,21,44],10,8)
    for(const x of [-279,-232])rod('trim',[x,99,234],[x,116,234],5,5,7)
  }
}

export function lanceCradle(far:boolean,kind:string,airDefense:boolean){
  const g=forge(far,1),{turn,cast,sheet}=g
  const pieces=[]
  const rail=kind==='massdriver',shell=kind==='doomsday'
  const small=kind==='heavyflak'||kind==='cannon'
  const x=lanceBed.lead*1000,y=lanceBed.axis*1000
  // Thrust bearing and recessed service windlass. Heavy recoil goes
  // through both webs into this ring, leaving a central loading aisle.
  turn('steel',[0,-11,0],[0,37,0],193,203,40)
  cast('steel',[-294,27,93,136],[-145,-6,105,215],[3,-7,119,227],
    [113,1,125,195],[224,41,144,131],[257,64,121,75])
  cast('steel',[-562,76,139,63],[-423,64,167,154],[-229,31,171,189],
    [1,41,126,169],[142,56,96,122])
  cast('recess',[-533,115,162,93],[-394,138,199,113],[-211,139,188,104],[-97,94,116,79])
  if(!far){
    for(let i=0;i<19;i++){
      const z=-117+i*13
      turn('steel',[-391,187,z],[-217,181,z],5,5,6)
    }
    for(const z of [-64,64])turn('steel',[-229,161,z],[-73,101,z],14,17,14)
  }

  for(const s of [-1,1]){
    const f=forge(far,s),{cast,turn,sheet,panel,bolt,pipe,piston,vent}=f
    // Trunnions are well ahead of the turntable. Separate the front
    // web from the recoil yoke so the slewing tube clears both.
    cast('steel',[-564,74,148,56,146],[-314,16,134,84,177],
      [-81,16,156,96,164],[128,88,194,58,162],[257,247,335,27,158])
    cast('steel',[-225,65,118,42,136],[-81,51,218,72,137],[48,87,322,64,158],
      [173,146,388,77,165],[244,221,368,69,171],[321,264,324,27,162])
    sheet('steel',59,[-146,95,186,184,133],[-69,108,218,264,182],[147,103,238,418,379],
      [227,114,235,417,365],[328,122,193,333,313])
    sheet('armor',36,[-141,109,194,191,151],[-49,107,211,292,222],
      [41,106,224,357,309],[119,102,229,406,349],[152,103,239,431,380])
    sheet('armor',39,[158,103,239,433,383],[211,111,237,442,411],
      [292,126,208,399,361],[355,119,168,323,303])
    sheet('team',18,[48,103,229,376,331],[99,102,234,411,354])
    // Machine both shaft ends against the actual shoulder centerline.
    f.journal(x,y,164,78,89)
    turn('steel',[x,y,small?29:42],[x,y,104],51,59,22)
    piston([-103,101,206],[112,296,237],28)
    turn('steel',[101,281,189],[108,294,256],26,23)
    if(!far) {
      pipe(8,[153,272,222],[83,237,229],[16,168,237],[-42,129,226],[-86,121,196])
      pipe(6,[245,256,227],[295,283,211],[313,301,184],[319,317,152])
      bolt(124,397,143,6)
      bolt(181,421,156,5)
      bolt(208,417,201,5)
      panel('recess',225,9,[[-39,111],[86,167],[133,251],[97,264],[-13,165]])
      panel('steel',231,7,[[-27,122],[79,174],[118,247],[94,252],[-8,160]])
    }
    // The splayed web takes the trunnion load down to the rotating
    // crossmember. A deep cut under the front return reveals the paired
    // guides. The gap at the centre is open for the depressed breech.
    cast('steel',[-266,19,75,39,182],[-139,-3,92,54,207],[31,2,125,69,216],
      [149,32,141,58,198],[238,128,224,44,175],[262,213,271,31,168])
    panel('steel',224,28,[[-141,4],[46,5],[111,31],[188,104],[228,212],[195,258],
      [139,229],[69,124],[-56,84],[-163,78]])
    if(!far)panel('recess',247,9,[[-74,24],[37,22],[98,47],[170,113],[206,208],
      [174,202],[116,127],[54,83],[-62,65]])
    panel('armor',255,19,[[-163,18],[-29,10],[47,15],[115,48],[126,73],
      [100,94],[-11,63],[-151,58]])
    sheet('armor',22,[75,198,259,98,76],[152,182,254,162,136],
      [216,176,239,245,214],[260,154,210,274,252])
    if(!far){
      turn('steel',[63,53,261],[182,205,257],18,19)
      turn('steel',[147,168,258],[200,234,243],24,21)
      piston([37,63,272],[142,188,249],14)
      turn('steel',[61,43,241],[61,43,287],19,18,16)
      turn('recess',[61,43,286],[61,43,292],14,13)
      bolt(61,43,292,8,true)
      pipe(6,[-202,23,241],[-145,10,255],[-41,12,272],[7,17,276],[42,40,278])
      bolt(-84,41,275,5,true)
      bolt(-26,36,275,5,true)
    }
    // Removable guide shoulders carry two loaded recoil cylinders. The
    // lower return terminates in a bolted inspection plate at the ring.
    cast('steel',[-303,61,126,39,200],[-158,22,102,56,228],
      [-28,68,149,31,219],[21,103,158,27,221])
    if(!far)panel('recess',254,9,[[-265,65],[-174,41],[-92,66],[-83,103],[-123,121],[-239,118]])
    if(!far)panel('armor',260,8,[[-236,71],[-172,51],[-113,72],[-102,98],[-132,111],[-222,109]])
    sheet('steel',18,[14,113,169,339,308],[101,114,183,414,378],[208,121,171,453,431],[302,136,183,401,375])
    sheet('armor',19,[133,121,169,432,407],[211,127,165,462,443],[275,146,172,425,411])
    if(!far) {
      bolt(-209,91,267,6,true)
      bolt(-124,89,266,6,true)
      turn('steel',[89,385,164],[168,431,153],9,9)
      turn('trim',[176,418,191],[269,390,186],5,5)
      f.optic(328,301,161,15)
    }
    // Store loads hang beside a central negative space. Their geometry
    // changes with the required feed path instead of sharing a turret box.
    if(rail) {
      cast('steel',[-723,123,191,42,207],[-648,64,234,79,218],[-443,21,267,93,231],
        [-239,29,212,92,212],[-131,69,146,61,188])
      for(let j=0;j<3;j++){
        const z=274+13*j,t=89+j*57
        turn('recess',[-667,t,z-9],[-254,t-23,z],35,36,18)
        turn('steel',[-707,t,z-11],[-552,t-9,z-3],30,31,18)
        turn('brass',[-597,t-7,z-4],[-573,t-8,z-3],31,32,16)
        turn('steel',[-478,t-11,z-3],[-327,t-20,z],31,32,18)
        if(!far){
          turn('trim',[-712,t,z-11],[-709,t,z-11],19,17,14)
          turn('recess',[-715,t,z-11],[-712,t,z-11],11,10,9)
        }
      }
      sheet('armor',41,[-731,166,255,211,206],[-632,124,327,316,279],
        [-505,117,351,342,269],[-307,108,312,267,233],[-172,109,256,201,133])
      sheet('steel',21,[-711,186,241,235,232],[-626,166,251,309,306],
        [-513,157,267,337,311],[-375,146,232,279,258])
      sheet('recess',19,[-618,139,279,315,299],[-511,152,297,344,316],[-414,137,284,313,284])
      sheet('armor',16,[-601,158,258,320,309],[-513,161,273,349,331],[-437,148,257,324,309])
      sheet('team',19,[-372,125,311,302,257],[-298,111,302,278,245])
      if(!far) {
        turn('steel',[-581,308,248],[-507,319,235],15,13)
        for(const q of [-638,-453,-279]){
          const h=q<-500?276:q<-400?282:226
          pipe(6,[q,h,279],[q,h-16,336],[q,h-65,348],[q,82,343],[q,54,309])
        }
      }
    } else if(shell) {
      cast('steel',[-651,129,256,63,188],[-566,49,337,111,197],[-348,32,304,129,203],[-213,67,183,87,184])
      turn('recess',[-461,201,113],[-461,201,337],167,172,36)
      turn('steel',[-461,201,278],[-461,201,346],163,158,36)
      if(!far)turn('recess',[-461,201,343],[-461,201,354],134,129,32)
      if(!far)turn('steel',[-461,201,349],[-461,201,359],77,74,28)
      // The circular magazine is armored on the outside. Expose only
      // the pair of shell bases at the inspection gate.
      turn('steel',[-461,201,354],[-461,201,372],143,140,32)
      turn('armor',[-461,201,369],[-461,201,384],128,119,32)
      turn('recess',[-461,201,379],[-461,201,387],81,75,28)
      turn('steel',[-461,201,382],[-461,201,397],51,45,16)
      panel('recess',379,11,[[-426,252],[-379,194],[-324,202],[-353,264],[-395,319],[-431,302]])
      if(!far)for(const a of [0.34,.86]){
        const u=-461+107*Math.cos(a),v=201+107*Math.sin(a)
        turn('steel',[u,v,389],[u,v,398],27,25,16)
        turn('brass',[u,v,395],[u,v,399],20,19,16)
      }
      if(!far) for(let i=0;i<9;i++){
        const a=i*Math.PI*2/9
        bolt(-461+67*Math.cos(a),201+67*Math.sin(a),386,5,true)
      }
      sheet('armor',37,[-681,138,263,229,209],[-569,88,324,386,311],
        [-405,103,332,408,366],[-298,128,298,333,286],[-218,142,251,248,211])
      sheet('team',23,[-493,102,332,421,371],[-416,114,337,425,383])
      cast('steel',[-341,143,267,44,201],[-211,128,213,78,187],[-69,143,194,52,166])
    } else {
      // Breathing heat exchangers on electric or short-gun loadouts.
      cast('recess',[-643,112,213,61,188],[-522,56,299,97,182],
        [-321,21,301,119,219],[-146,71,192,78,183])
      cast('steel',[-624,203,249,52,209],[-486,114,314,107,189],
        [-315,123,305,121,213],[-174,89,222,74,219])
      sheet('armor',39,[-654,174,239,204,194],[-576,134,279,308,286],
        [-354,103,322,309,288],[-221,114,308,257,241],[-136,113,237,212,159])
      vent(-442,311,195,194,121)
      for(let i=0;i<3;i++){
        const h=89+51*i
        turn('steel',[-528,h,248],[-308,h-9,331],22,19,14)
        if(!far)pipe(9,[-317,h-7,331],[-279,h+5,328],[-219,h+11,271],[-201,h,236])
      }
      f.optic(294,296,199,19)
      turn('steel',[-474,153,218],[-645,153,173],45,49,20)
      turn('recess',[-641,153,173],[-649,153,173],39,39,18)
    }
    // A bent lower spine backs the loading bed. Viewed from below, a
    // narrow slot separates its accumulator line from the return rib.
    cast('steel',[-573,62,111,23,191],[-492,29,96,41,203],
      [-286,3,61,51,179],[-162,6,57,28,143])
    pipe(11,[-573,78,151],[-495,27,158],[-309,4,121],[-192,27,101])
    if(!far) {
      turn('steel',[-512,104,81],[-524,42,181],17,16)
      turn('steel',[-327,106,103],[-305,28,198],15,16)
    }
    // Keep the sliding breech open at the back. Twin rams react against
    // a short tie between the frame rails. Short barrels use a lower tie.
    const rear=small?-402:-554,cap=small?274:372
    cast('steel',[rear-64,162,265,55,107],[rear,126,cap+18,73,109],
      [rear+91,126,cap-34,59,118],[rear+174,116,228,39,102])
    piston([rear+13,cap-17,115],[-136,116,128],21)
    turn('steel',[rear,cap,41],[rear,cap,164],32,38,19)
    if(!far){
      pipe(6,[rear-41,cap-24,153],[rear+79,cap-77,163],[-291,213,163],[-161,132,146])
      turn('steel',[rear,cap,161],[rear,cap,176],27,24,20)
      bolt(rear,cap,176,13,true)
    }
    if(s<0){
      // A fixed coincidence sight measures along the same azimuth as
      // the rail. Keep it on the port cheek, over the elevation joint
      // and clear of the separate anti-air turret's traverse.
      cast('steel',[64,337,375,23,213],[139,361,438,38,228],
        [218,376,441,45,236],[287,349,413,32,233])
      cast('recess',[186,388,452,31,233],[266,373,447,39,234],
        [324,366,429,34,229])
      sheet('armor',17,[73,185,231,393,369],[145,181,257,452,429],
        [218,179,275,463,451],[312,188,268,447,437],[347,196,246,439,430])
      f.optic(324,398,226,26)
      if(!far){
        turn('steel',[146,403,257],[221,413,273],11,13)
        turn('steel',[216,407,264],[284,400,271],9,9)
        pipe(6,[101,374,233],[49,331,241],[-29,244,232],[-118,172,215])
        bolt(221,452,253,5)
      }
    }else if(!far){
      // Two locking dogs on the opposite removable trunnion cap.
      turn('steel',[84,371,198],[198,418,214],9,11)
      turn('steel',[173,410,211],[277,382,191],8,9)
      bolt(124,391,203,6)
      bolt(231,405,205,6)
    }
    if(s>0&&airDefense) {
      // A cantilever carries the AA drive beyond the rail's outboard
      // trunnion. Pull the leading edge back under the swivel so the
      // lower pair of tubes can depress in front of the bearing.
      cast('steel',[-76,126,218,41,221],[22,119,254,76,244],
        [155,124,194,76,284],[279,182,221,55,333],[364,211,261,46,382],
        [423,258,305,27,430])
      cast('armor',[0,183,231,36,295],[124,141,223,60,313],[222,172,232,47,356],
        [304,193,251,51,393],[382,236,282,42,423],[424,267,284,26,430])
      sheet('steel',29,[129,215,318,261,211],[227,208,358,252,226],
        [288,249,401,250,241],[365,341,440,266,255],[405,399,452,292,280])
      sheet('armor',22,[173,221,294,267,242],[226,234,334,258,246],
        [314,287,381,260,254],[381,348,441,279,272],[407,385,444,302,294])
      turn('steel',[407,264,414],[427,334,430],51,31,24)
      turn('recess',[427,333,430],[427,351,430],28,26,24)
      turn('steel',[427,346,430],[427,355,430],27,24,28)
      piston([25,136,259],[318,224,405],21)
      if(!far){
        pipe(7,[165,269,241],[202,260,271],[276,253,329],[346,264,391],[386,283,407])
        turn('steel',[285,224,362],[305,222,457],37,25,18)
        bolt(305,222,457,14,true)
        pipe(7,[87,157,323],[139,189,371],[234,208,404],[282,218,416])
        pipe(6,[318,206,418],[378,236,474],[409,268,469],[426,319,455])
      }
    }
    // Attach to the cradle only after the mirrored cuts have been made.
    pieces.push(f.finish())
  }
  const rear=small?-402:-554,cap=small?274:372
  turn('steel',[rear,cap,-111],[rear,cap,111],31,31,24)
  cast('steel',[rear-61,cap-27,cap+12,101],[rear-23,cap-22,cap+56,131],[rear+54,cap-18,cap+37,114])
  sheet('armor',22,[rear-48,-112,112,cap+33,cap+33],[rear-12,-117,117,cap+65,cap+65],[rear+49,-92,92,cap+45,cap+45])
  if(!far) {
    turn('steel',[rear-33,cap+51,-117],[rear-33,cap+51,117],9,9)
    for(const q of [-93,93]){
      g.bolt(rear+11,cap+56,q,7)
      turn('steel',[rear+3,cap+55,q],[rear+74,cap+18,q],11,10)
    }
  }
  // Buffer carriage in the open aisle. It slides toward the after stop
  // during the feed cycle. The lowered rails stay fixed to the rotating
  // cradle under the recoiling gun, including at full elevation.
  if(!small) {
    cast('steel',[-548,161,263,62],[-473,166,251,92],[-436,168,214,81])
    cast('recess',[-493,234,269,58],[-451,195,267,67],[-423,180,244,46])
    if(!far)turn('steel',[-498,237,0],[-378,237,0],32,31,20)
    turn('brass',[-404,237,0],[-381,237,0],34,32,17)
    turn('trim',[-381,237,0],[-217,237,0],17,17,16)
    for(const z of [-77,77]){
      turn('steel',[-484,225,z],[-128,177,z],14,15,16)
      if(!far)turn('trim',[-431,235,z],[-142,196,z],8,8,13)
      turn('steel',[-211,184,z],[-142,144,z],17,21)
    }
    const slide=forge(far,1)
    slide.cast('steel',[-322,209,242,73],[-302,185,271,87],[-266,182,275,86],[-231,188,233,56])
    slide.sheet('armor',21,[-321,-66,66,253,253],[-305,-78,78,283,283],
      [-252,-61,61,279,279],[-205,-39,39,246,246])
    slide.turn('steel',[-311,237,0],[-258,237,0],35,37,18)
    if(!far) {
      for(const z of [-62,62])slide.bolt(-287,282,z,6)
      for(let i=0;i<4;i++){
        const x=-311+i*16
        slide.turn('steel',[x,286,-51],[x,286,51],6,6,7)
      }
      g.vent(-461,268,0,55,91)
    }
    const carriage=slide.finish()
    if(!far)for(const mesh of carriage.children)mesh.userData.machine=[4,-.059,.008,0]
    pieces.push(carriage)
  }
  const group=g.finish()
  group.add(...pieces)
  return group
}

// Front suspension arm on the ground-defense installation. The assembly
// is canted down as a unit so the cannon fits beneath the XL swept disk.
export function lanceJaw(far:boolean){
  const p=forge(far,1)
  // Pull the chin race back under the front spar. At the deepest XL
  // angle the slung gun can still traverse with an empty sweep ahead.
  p.cast('steel',[182,-41,22,44,199],[246,-111,14,64,198],
    [309,-175,-31,67,174],[366,-148,-62,61,170],[427,-113,-81,42,168])
  p.sheet('armor',32,[231,172,258,55,43],[305,161,283,32,11],
    [369,153,265,-12,-46],[419,153,214,-65,-79])
  p.turn('steel',[351,-59,219],[354,-65,272],34,29,19)
  p.turn('recess',[354,-65,270],[354,-65,278],21,21,19)
  p.turn('steel',[318,-126,142],[318,-188,142],47,53,22)
  if(!far){
    p.bolt(354,-65,279,12,true)
    p.piston([209,3,285],[336,-58,272],15)
    p.pipe(7,[348,-85,254],[363,-116,234],[308,-168,185])
    p.optic(428,-97,165,13)
  }
  const arm=p.finish()
  arm.scale.set(.6,1/.76,1)
  return arm
}

// The yoke rotates independently above the leading cantilever. Its arms
// fold out around the ammunition trunk and leave the underside of the
// triple muzzle free. Pivot matches the M-class trunnion in the assembler.
export function lanceFlakYoke(far:boolean) {
  const base=forge(far,1),x=lanceBed.flakLead*1000
  const n=far?9:24
  base.turn('steel',[0,-8,0],[0,28,0],151,139,n)
  base.turn('recess',[0,19,0],[0,42,0],135,123,n)
  base.cast('steel',[-237,56,121,47],[-137,24,128,139],[-15,27,88,138],[74,39,62,124])
  base.cast('armor',[-315,114,191,102],[-235,106,246,153],[-98,105,187,131],[-83,107,121,113])
  base.cast('steel',[-361,76,132,82],[-263,29,146,149],[-133,72,153,119])
  base.turn('steel',[-249,133,-169],[-249,133,169],91,91,n)
  const group=base.finish()
  for(const s of [-1,1]){
    const side=forge(far,s)
    side.cast('steel',[-205,85,146,34,103],[-105,24,166,56,134],
      [46,29,203,44,153],[x-30,124,241,37,156],[x+64,163,214,23,147])
    side.cast('armor',[-163,59,144,23,167],[-41,31,187,38,167],
      [72,76,217,42,165],[x-78,125,253,56,143],[x+29,163,257,39,156])
    side.turn('recess',[-249,133,165],[-249,133,175],75,73,n)
    side.turn('steel',[-249,133,172],[-249,133,184],58,52,n)
    side.turn('steel',[x,198,83],[x,198,217],64,72,n)
    side.turn('recess',[x,198,204],[x,198,223],59,54,n)
    side.turn('steel',[x,198,215],[x,198,235],41,32,n)
    if(!far){
      side.bolt(x,198,236,14,true)
      side.piston([-123,84,191],[x-61,184,198],21)
      side.pipe(9,[-181,116,129],[-153,76,173],[-77,53,194],[-7,89,191])
    }
    group.add(side.finish())
  }
  return group
}
