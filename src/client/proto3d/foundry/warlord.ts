import { makeShell } from './hulls.ts'
import { millShell } from './bipedShell.ts'
import { crawler } from './crawlers.ts'
import type { Tooling } from './platforms.ts'

// The Warlord has two distinct axes. The waist traverses the entire
// superstructure. Both arm drives hang on the same shoulder line, with an
// independent rocker and slide on each end. Measurements in hip spans.
export const warlordPin={lead:.168,height:.234,span:.286}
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
  stock('steel',[[-221,90,191,69],[-129,36,222,128],[-12,61,237,154],
    [98,49,214,111],[167,62,163,82],[213,107,151,45]])
  // Electric drive case deep behind the breastplate. The forward keel
  // tapers below the pressure cell so the knees can rise while strafing.
  stock('recess',[[76,73,179,118],[146,49,185,84],[203,74,163,52],[235,107,138,43]])
  stock('armor',[[97,59,104,61],[149,42,122,73],[204,67,123,62],[237,91,112,41]])
  stock('steel',[[113,156,211,93],[173,146,179,78],[237,115,146,54]])
  for(const s of [-1,1]){
    const {stock,rod,optic,panel}=sides(s)
    stock('armor',[[-108,101,217,32,114],[-61,97,242,58,128],[31,96,213,66,135],
      [126,82,179,54,106],[187,112,168,28,78],[231,132,149,16,57]])
    stock('team',[[16,161,221,61,132],[69,148,207,62,119],[102,136,191,60,114]])
    stock('steel',[[-101,77,112,41,136],[35,69,116,62,149],[105,89,118,46,121]])
    stock('armor',[[-72,64,96,28,142],[20,53,101,59,144],[143,72,109,33,105]])
    rod('steel',[75,128,132],[167,109,85],18,14)
    if(!far){
      panel('recess',177,16,[[-82,117],[-27,117],[16,143],[-39,171],[-81,161]])
      for(let i=0;i<5;i++)rod('steel',[-76+i*12,125,195],[-73+i*12,158,194],4,4,6)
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
  rod('recess',[23,218,0],[23,281,0],83,78,n)
  rod('steel',[23,263,0],[23,282,0],91,92,n)
  stock('steel',[[-78,298,348,52],[-42,271,367,79],[43,262,366,97],[111,282,344,63]])
  stock('recess',[[29,265,336,88],[118,267,327,71],[159,279,316,55]])
  stock('armor',[[-91,314,341,48],[-46,304,378,72],[63,325,374,96],[134,319,356,81],[179,312,333,60]])
  stock('armor',[[63,252,282,63],[131,243,270,57],[165,259,272,44]])
  for(const s of [-1,1]){
    const {stock,rod}=sides(s)
    stock('armor',[[-65,292,345,18,74],[5,257,346,21,94],[72,264,336,20,86],[129,267,299,11,69]])
    rod('steel',[3,306,88],[3,306,114],31,26,far?8:20)
    rod('recess',[3,306,111],[3,306,117],19,20)
    if(!far)rod('steel',[3,306,117],[3,306,122],12,11,8)
  }
  stock('steel',[[85,338,368,83],[149,322,351,76],[179,314,333,63]])
  stock('recess',[[126,327,357,39],[184,316,335,29]])
  stock('steel',[[139,342,357,21],[185,326,334,19]])
  optic(169,294,18,25)
  for(const s of [-1,1]){
    const {rod,stock}=sides(s)
    stock('steel',[[-42,315,358,14,88],[38,323,369,17,86],[137,297,326,8,78]])
    if(!far) {
      rod('trim',[8,342,97],[79,337,92],3,3,8)
      rod('steel',[16,350,73],[86,353,67],8,8,10)
      rod('steel',[75,353,68],[129,340,56],6,5,9)
    }
  }
  if(!far) {
    optic(165,299,-26,13,'light')
    optic(163,274,-31,8)
    stock('steel',[[-23,354,369,27],[29,363,386,26],[68,372,381,21]])
    stock('glass',[[53,368,381,22],[74,367,379,20]])
    vent(-34,372,0,43,75)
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
    // Two swept spars under the drive. The void under the breech
    // is reserved for depression and shell ejection.
    cast('steel',[-249,91,142,69,222],[-148,42,149,134,212],[-57,37,146,138,214],
      [37,81,137,142,253],[139,128,156,91,272])
    cast('steel',[-238,138,218,51,269],[-168,73,183,123,266],
      [-48,91,179,117,275],[95,131,159,142,283],[152,177,202,113,280])
    // The wide outer cheeks are the recoil stop and shoulder gearbox.
    cast('steel',[-212,102,214,62,331],[-141,53,251,72,358],[-62,61,238,69,374],
      [72,83,232,54,382],[145,146,309,59,387],[217,174,294,37,382],[262,201,251,21,381])
    // A bolt-on reduction case projects below each arm, ahead of the
    // magazine. Its lower return wraps around the recoil damper.
    cast('recess',[-188,42,129,72,273],[-87,18,156,84,314],[14,47,131,63,337],[83,103,131,29,338])
    cast('steel',[-204,64,159,49,336],[-122,16,123,47,353],
      [-49,7,127,61,363],[28,49,152,46,377],[85,99,148,27,380])
    cast('armor',[-173,36,107,34,355],[-105,19,84,29,388],[-52,11,89,29,414],
      [26,54,109,19,429],[69,91,126,15,412])
    panel('steel',368,53,[[-195,153],[-101,65],[24,79],[191,167],[213,239],[117,238],[-127,238]])
    cast('armor',[-164,89,219,41,384],[-91,84,237,43,402],[39,97,212,48,415],
      [128,173,241,29,416],[174,191,228,16,416])
    panel('steel',412,15,[[-112,57],[-47,24],[6,56],[-4,97],[-103,114]])
    if(!far){
      for(let j=0;j<4;j++){
        const q=-86+j*18
        turn('steel',[q,56,433],[q+8,96,433],6,6,8)
      }
      turn('steel',[-134,28,254],[37,89,279],16,14,12)
      turn('trim',[-152,49,240],[-31,35,274],7,8,8)
    }
    panel('recess',441,12,[[-77,114],[19,128],[63,156],[48,186],[-59,183],[-96,142]])
    panel('armor',450,9,[[-70,121],[12,133],[52,156],[39,176],[-55,176],[-87,143]])
    // A shorter inner journal clears the plasma channel as the arm toes in.
    turn('steel',[x,y,161],[x,y,arc?223:237],58,51,20)
    turn('steel',[x,y,343],[x,y,410],64,84,24)
    turn('recess',[x,y,396],[x,y,441],81,77,26)
    turn('steel',[x,y,431],[x,y,452],72,68,24)
    turn('armor',[x,y,448],[x,y,459],53,49,22)
    turn('steel',[x,y,458],[x,y,465],39,37,16)
    if(!far){
      turn('recess',[x,y,464],[x,y,468],24,23,18)
      turn('steel',[x,y,468],[x,y,475],14,13,8)
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5
        bolt(x+60*Math.cos(a),y+60*Math.sin(a),452,4,true)
      }
      turn('steel',[-71,195,420],[66,216,431],15,16,14)
      turn('recess',[53,214,430],[72,217,431],19,18,14)
      turn('trim',[72,217,431],[114,224,434],11,10)
      turn('steel',[115,222,408],[115,222,442],19,17)
      pipe(6,[-163,103,388],[-106,85,432],[8,108,454],[69,130,439],[89,157,427])
      bolt(29,155,459,6,true)
      bolt(-56,157,459,6,true)
    }
    // Top blades bolt to the outboard side of the clevis. Inner ends
    // stop short of the bore throughout its complete depression arc.
    sheet('steel',32,[-239,331,419,252,201],[-77,338,449,289,242],
      [67,349,441,325,261],[172,350,419,327,264],[242,357,389,279,257])
    sheet('armor',27,[-224,326,409,267,225],[-66,341,450,314,253],
      [86,344,445,336,284],[174,353,424,343,288],[246,353,397,298,264])
    sheet('team',14,[-133,335,442,305,253],[-51,343,451,323,264])
    // Recessed access door, hood lip and the protected trunnion pin.
    sheet('recess',14,[-42,354,432,324,275],[82,352,439,344,292],[127,354,432,347,293])
    sheet('steel',11,[-33,361,424,324,285],[81,359,428,344,302],[118,361,427,346,303])
    sheet('armor',16,[-11,367,416,326,298],[59,364,423,339,312],[95,367,419,343,315])
    sheet('steel',26,[139,359,394,354,322],[179,361,395,357,324],[205,357,387,338,304])
    if(!far){
      turn('steel',[168,352,368],[168,325,416],14,12,14)
      for(const px of [9,75]){
        bolt(px,331+(px-9)*.17,377,5)
        bolt(px,299+(px-9)*.17,410,5)
      }
      pipe(5,[-142,280,408],[-119,274,433],[-11,277,447],[102,290,439],[146,301,418])
    }
    // A single arm fit carries an optical relay in the empty fork.
    if(!paired && s>0) {
      cast('steel',[-99,133,226,51,z],[-9,153,292,81,z],[153,166,309,82,z],[223,183,264,69,z])
      cast('armor',[28,252,303,76,z],[117,278,326,81,z],[253,241,275,47,z])
      optic(225,224,z,42)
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
        // Curved feed takes live rounds up over the rear axle.
        for(let i=0;i<7;i++){
          const a=-1.4+i*.22
          const u=-132+76*Math.cos(a), v=239+54*Math.sin(a)
          turn('brass',[u,v,z-36],[u+1,v,z+22],7,8,8)
          turn('steel',[u,v,z+15],[u,v,z+32],10,10,8)
        }
      }
    }
  }
  return finish()
}
