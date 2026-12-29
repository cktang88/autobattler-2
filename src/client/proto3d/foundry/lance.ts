import { millShell } from './bipedShell.ts'
import { forge } from './walkingPress.ts'
import type { Tooling } from './platforms.ts'

// The Lance carries its stores on the revolving superstructure, directly
// opposite the long XL barrel. This keeps the deck low on all four sides.
// Distances are fractions of the six-cell beam in all three axes.
export const lanceBed={race:.164,lead:.197,axis:.332,flak:[.086,.384,.368] as const}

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
  rod('steel',[0,48,0],[0,116,0],207,234,n)
  rod('recess',[0,98,0],[0,143,0],241,233,n)
  rod('steel',[0,123,0],[0,149,0],231,238,n)
  rod('recess',[0,144,0],[0,168,0],219,204,n)
  if(!far){
    for(let i=0;i<28;i++){
      const a=i*Math.PI/14,x=230*Math.cos(a),z=230*Math.sin(a)
      rod('steel',[x,95,z],[x*1.059,125,z*1.059],9,8,6)
    }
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
  turn('steel',[0,-15,0],[0,21,0],205,215,48)
  turn('recess',[0,17,0],[0,44,0],214,219,48)
  turn('steel',[0,41,0],[0,83,0],223,192,48)
  cast('steel',[-562,76,139,63],[-423,64,167,154],[-229,31,171,189],
    [1,41,126,169],[142,56,96,122])
  cast('recess',[-533,115,162,93],[-394,138,199,113],[-211,139,188,104],[-97,94,116,79])
  if(!far){
    for(let i=0;i<19;i++){
      const z=-117+i*13
      turn('steel',[-391,187,z],[-217,181,z],5,5,6)
    }
    for(const z of [-64,64])turn('steel',[-229,161,z],[-73,101,z],14,17,14)
    for(let i=0;i<18;i++){
      const a=i*Math.PI/9
      g.bolt(205*Math.cos(a),63,205*Math.sin(a),6)
    }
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
    // Removable guide shoulders carry two loaded recoil cylinders. The
    // lower return terminates in a bolted inspection plate at the ring.
    cast('steel',[-303,61,126,39,200],[-158,22,102,56,228],
      [-28,68,149,31,219],[21,103,158,27,221])
    panel('recess',254,9,[[-265,65],[-174,41],[-92,66],[-83,103],[-123,121],[-239,118]])
    panel('armor',260,8,[[-236,71],[-172,51],[-113,72],[-102,98],[-132,111],[-222,109]])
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
      turn('recess',[-461,201,343],[-461,201,354],134,129,32)
      turn('steel',[-461,201,349],[-461,201,359],77,74,28)
      // The circular magazine is armored on the outside. Expose only
      // the pair of shell bases at the inspection gate.
      turn('steel',[-461,201,354],[-461,201,372],143,140,32)
      turn('armor',[-461,201,369],[-461,201,384],128,119,32)
      turn('recess',[-461,201,379],[-461,201,387],81,75,28)
      turn('steel',[-461,201,382],[-461,201,397],51,45,16)
      panel('recess',379,11,[[-426,252],[-379,194],[-324,202],[-353,264],[-395,319],[-431,302]])
      for(const a of [0.34,.86]){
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
    if(s>0&&airDefense) {
      // The flak gun's entire trunnion lies outboard of the return web.
      cast('steel',[-95,153,249,47,248],[33,168,332,131,287],
        [109,209,347,122,313],[179,269,321,42,323])
      cast('armor',[1,221,312,63,338],[72,229,357,83,357],[173,266,322,64,326])
      turn('steel',[86,305,368],[86,369,368],70,88,26)
      turn('recess',[86,366,368],[86,386,368],81,76,24)
      if(!far)piston([-81,145,263],[67,298,414],17)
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
    turn('steel',[-498,237,0],[-378,237,0],32,31,20)
    turn('brass',[-404,237,0],[-381,237,0],34,32,17)
    turn('trim',[-381,237,0],[-217,237,0],17,17,16)
    for(const z of [-77,77]){
      turn('steel',[-484,225,z],[-128,177,z],14,15,16)
      turn('trim',[-431,235,z],[-142,196,z],8,8,13)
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
  p.cast('steel',[312,-61,29,46,211],[376,-113,18,63,224],
    [455,-127,-31,74,227],[537,-88,-35,58,229],[579,-72,-51,28,231])
  p.sheet('armor',34,[281,181,263,58,43],[351,176,295,37,18],
    [457,171,298,0,-26],[563,201,259,-33,-52])
  p.turn('steel',[465,-49,245],[467,-59,315],34,29,19)
  p.turn('recess',[467,-59,314],[467,-60,323],21,21,19)
  p.turn('steel',[523,-83,233],[523,-97,233],54,52,16)
  if(!far){
    p.bolt(468,-60,323,12,true)
    p.piston([294,8,291],[447,-53,291],16)
    p.pipe(7,[464,-77,295],[511,-78,295],[537,-65,267])
    p.optic(581,-62,225,13)
  }
  const arm=p.finish()
  arm.scale.set(.6,1/.76,1)
  return arm
}
