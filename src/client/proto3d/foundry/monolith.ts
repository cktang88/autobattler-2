import { millShell } from './bipedShell.ts'
import { monolithBed as keep } from '../../../shared/mountgeo.ts'
import { forge } from './walkingPress.ts'
import type { Tooling } from './platforms.ts'

// Low stationary belt over the hips. Turning the crosshead, exchangers
// and casemate together lets the gun depress between the two shoulder
// walls at any bearing. All locations are fractions of the seven-cell beam.
export { keep }

export function monolithTub(h:Tooling,far:boolean){
  const {sides}=millShell(h,far,1,1.16)
  const {stock,rod,optic}=sides()
  const n=far?14:48
  stock('steel',[[-411,-11,68,119],[-298,-79,101,281],[-113,-121,116,348],
    [102,-96,131,337],[285,-67,93,238],[413,-42,21,114]])
  stock('steel',[[-436,-13,63,115],[-348,-63,107,199],[-292,-23,83,117]])
  stock('recess',[[-451,1,54,126],[-404,-24,73,139],[-333,-36,49,176]])
  stock('armor',[[-442,58,82,113],[-397,67,113,141],[-302,78,142,138],[-264,99,124,81]])
  rod('steel',[0,39,0],[0,113,0],303,344,n)
  rod('recess',[0,104,0],[0,151,0],345,336,n)
  rod('steel',[0,131,0],[0,147,0],347,345,n)
  rod('recess',[0,145,0],[0,166,0],311,304,n)
  stock('armor',[[115,-92,9,182],[263,-105,41,195],[341,-91,63,143],
    [437,-44,22,76]])
  stock('steel',[[276,19,87,84],[349,18,86,113],[413,-3,64,79],[457,-7,37,41]])
  stock('armor',[[312,38,91,119],[388,37,101,109],[437,34,71,67],[476,29,45,42]])
  stock('recess',[[395,3,46,74],[441,0,53,63],[474,6,33,39]])
  optic(476,19,12,13,'light')
  if(!far){
    optic(473,18,-17,9)
    for(let j=0;j<36;j++){
      const t=j*Math.PI/18,x=334*Math.cos(t),z=334*Math.sin(t)
      rod('steel',[x,104,z],[x*1.045,129,z*1.045],7,8,7)
    }
    for(let j=0;j<6;j++)rod('steel',[-451,6+11*j,-105],[-451,6+11*j,105],4,4,8)
  }
  for(const s of [-1,1]){
    const {stock,panel,rod,vent}=sides(s)
    // The outer sill rides over the hip housing and steps down to the
    // forward sensor. Leave the ground under the nose clear for a gun.
    stock('steel',[[-358,-47,59,51,194],[-271,-91,89,94,267],[-139,-122,98,94,342],
      [122,-123,97,107,327],[278,-91,82,102,272],[387,-83,58,68,216],[465,-74,-6,32,179]])
    stock('armor',[[-363,-21,47,39,228],[-285,-29,112,63,312],[-143,-43,129,69,383],
      [79,-64,122,64,402],[141,-62,93,49,381]])
    stock('armor',[[146,-53,106,51,378],[261,-61,119,68,317],
      [349,-76,96,61,264],[431,-58,53,47,227],[499,-71,-16,28,197]])
    stock('steel',[[136,9,107,39,371],[236,36,114,35,331],[266,12,76,22,330]])
    stock('team',[[231,-64,128,74,331],[284,-65,122,75,305]])
    // Replaceable compression strut enclosed by the sill. The cheek cap
    // breaks away short of the nose, alongside the sector guard below.
    stock('steel',[[151,-63,67,31,411],[193,-78,101,43,394],
      [228,-76,93,38,378],[293,-72,87,33,338],[353,-53,33,13,309]])
    stock('armor',[[157,-36,67,31,421],[178,-54,86,37,410],[221,-53,88,32,397]])
    stock('steel',[[276,23,102,33,367],[341,13,96,35,329],[423,-32,39,16,274]])
    stock('armor',[[288,44,101,31,369],[352,27,101,33,329],[442,-23,33,23,262]])
    rod('recess',[198,-11,434],[198,-11,454],31,29,far?8:23)
    rod('steel',[198,-11,451],[198,-11,468],19,17,far?8:20)
    stock('steel',[[-329,-62,22,37,279],[-196,-119,47,39,384],[-75,-123,52,68,411],
      [104,-114,42,47,408],[205,-94,9,26,368]])
    panel('steel',435,25,[[-187,-23],[-135,-73],[35,-95],[142,-46],[141,33],[81,87],[-111,94],[-175,59]])
    panel('armor',456,13,[[-167,-21],[-107,-55],[56,-63],[123,-36],[119,42],[67,71],[-118,77],[-158,59]])
    panel('recess',465,8,[[-112,-34],[55,-38],[83,7],[66,41],[-112,49],[-131,16]])
    vent(-179,124,338,102,79)
    if(!far){
      for(let j=0;j<10;j++){
        const x=-106+j*16
        rod('steel',[x,-21,476],[x+13,39,479],5,5,6)
      }
      rod('recess',[198,-11,465],[198,-11,471],11,9,9)
      rod('steel',[136,-47,421],[200,-53,426],15,16)
      rod('steel',[199,-53,426],[293,-52,371],16,15)
      rod('trim',[294,-52,371],[411,-45,287],10,10)
      rod('steel',[375,-47,312],[411,-45,287],15,14)
      for(const [x,y,z] of [[167,32,447],[207,57,441],[316,66,378],[373,42,340]]){
        rod('steel',[x,y,z-11],[x,y,z+3],10,8,12)
        rod('trim',[x,y,z],[x,y,z+6],5,5,6)
      }
      for(const z of [268,287]){
        rod('steel',[-303,28,z],[-332,83,z-79],11,10)
        rod('trim',[-331,83,z-77],[-355,79,z-143],7,7)
      }
    }
  }
}

// A pair of back-swept armored evaporators replace the exposed stack
// array. Their ring ducts cant away from the occupied battery aisle.
// A radial fan sits below a raised guard and a separately armored exhaust.
function cooler(f:ReturnType<typeof forge>,far:boolean,offset:number) {
  const {cast,sheet,turn,pipe,bolt}=f
  const x=-281+offset,z=238
  cast('steel',[x-181,77,173,44,z-16],[x-99,31,261,123,z-2],
    [x+39,63,273,131,z],[x+131,82,228,74,z+31])
  turn('recess',[x,114,z],[x,306,z],128,142,36)
  turn('steel',[x,168,z],[x,254,z],158,129,36)
  turn('armor',[x,246,z],[x,317,z],141,157,36)
  turn('steel',[x,302,z],[x,351,z],158,146,40)
  turn('recess',[x,342,z],[x,354,z],127,126,40)
  const blades=far?8:16
  for(let j=0;j<blades;j++){
    const a=Math.PI*2*j/blades
    turn('steel',[x+24*Math.cos(a),359,z+24*Math.sin(a)],
      [x+109*Math.cos(a+.415),355,z+109*Math.sin(a+.415)],8,12,6)
  }
  turn('steel',[x,348,z],[x,371,z],45,43,26)
  turn('recess',[x,370,z],[x,374,z],29,26,22)
  turn('steel',[x,372,z],[x,382,z],16,14,12)
  if(!far){
    for(let j=0;j<5;j++){
      const a=j*Math.PI*.4
      const u=x+129*Math.cos(a),v=z+129*Math.sin(a)
      turn('steel',[u,357,v],[x+39*Math.cos(a),383,z+39*Math.sin(a)],6,5,8)
      turn('steel',[u,329,v],[u,359,v],12,9,9)
      bolt(u,356,v,5)
    }
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8
      turn('steel',[x+149*Math.cos(a),244,z+149*Math.sin(a)],
        [x+158*Math.cos(a),284,z+158*Math.sin(a)],7,7,7)
    }
    for(const q of [-68,0,68]){
      pipe(9,[x-46,209,z+q],[x-134,164,z+q],[x-156,116,z+q],[x-131,85,z+q])
    }
  }
  sheet('steel',38,[x-226,104,244,171,156],[x-151,116,366,262,255],
    [x-75,323,413,354,286],[x+76,341,434,323,251],[x+153,312,398,274,238])
  sheet('armor',51,[x-243,135,224,175,164],[x-165,92,358,274,266],
    [x-128,174,374,337,281],[x-83,307,411,363,299])
  sheet('armor',55,[x-78,331,411,368,318],[x+22,377,444,353,306],
    [x+117,341,437,338,295],[x+194,307,431,291,244])
  if(!far){
    pipe(8,[x-183,239,303],[x-141,294,355],[x-89,322,395],[x-51,288,429])
    turn('steel',[x-161,274,214],[x-146,310,207],13,12)
    f.piston([x-77,141,381],[x+79,304,423],17)
  }
}

export function monolithTurret(kind:string,flak:boolean,far:boolean) {
  const crown=kind==='stormtower',rotary=kind==='avenger'
  const main=forge(far,1),{cast,turn}=main
  const x=keep.lead*1000,y=keep.axis*1000
  turn('steel',[0,-4,0],[0,57,0],326,344,48)
  turn('recess',[0,43,0],[0,79,0],338,326,48)
  turn('steel',[0,76,0],[0,108,0],331,291,48)
  // Individually removable gear cases around the outboard yaw drive,
  // overlapping the stationary collar only on the outside of the race.
  const covers=[]
  for(const side of [-1,1]){
    const f=forge(far,side)
    f.cast('steel',[36,-34,99,27,328],[136,-42,109,42,323],
      [223,-36,95,39,273],[332,-16,127,46,165],[361,51,119,21,102])
    f.cast('armor',[61,11,85,29,347],[121,-13,117,41,336],[183,-1,103,37,309])
    f.cast('armor',[192,1,106,33,307],[249,-9,112,44,258],[333,42,123,31,178])
    f.cast('steel',[-293,17,103,23,191],[-231,-17,112,42,245],[-124,-42,64,36,313],[-17,-19,82,34,331])
    f.cast('armor',[-291,31,111,32,205],[-198,-8,98,43,286],[-124,-11,66,31,339])
    f.cast('steel',[-64,-13,104,21,345],[6,-21,101,36,351],[73,26,93,29,348])
    f.turn('steel',[1,19,369],[1,19,397],33,31,far?7:20)
    f.turn('recess',[1,19,394],[1,19,402],22,18,14)
    f.cast('steel',[287,24,141,71,87],[334,-21,116,63,78],[373,21,94,49,77])
    f.cast('armor',[334,-12,112,47,111],[363,-1,94,52,79],[388,34,77,21,83])
    if(!far){
      f.turn('steel',[-224,41,285],[-139,-3,357],15,17)
      f.turn('trim',[-142,-1,356],[-87,-2,368],9,9)
      f.turn('steel',[-92,-7,368],[-22,25,391],13,11)
      f.bolt(1,19,401,12,true)
      f.pipe(11,[68,49,374],[136,27,374],[229,47,315],[295,76,263])
      f.turn('steel',[123,31,366],[123,31,392],24,21,19)
      f.bolt(123,31,391,11,true)
    }
    covers.push(f.finish())
  }
  cast('steel',[-487,81,133,112],[-361,66,196,291],[-167,24,229,347],[114,52,221,301],
    [257,66,184,196],[361,107,156,69])
  cast('armor',[-456,87,162,54],[-363,105,234,113],[-218,139,227,126],[-136,176,206,81])
  cast('recess',[-424,167,237,59],[-304,207,246,87],[-149,168,233,64])
  main.vent(-314,244,0,112,91)
  // The central recoil chamber has to remain unobstructed ahead of
  // the pin. Keep its twin slide rails on either side of the line of fire.
  cast('steel',[-292,134,213,57],[-127,182,283,78],[88,141,269,76],[188,161,206,48])
  cast('armor',[-187,225,281,48],[-92,235,319,53],[-41,256,314,46])
  main.vent(-117,316,0,89,54)
  for(const side of [-1,1]){
    const z=side*61
    turn('recess',[-139,271,z],[129,247,z],23,21,20)
    turn('steel',[-116,284,z],[116,267,z],17,14,18)
    if(!far){
      turn('trim',[-67,288,z],[131,277,z],9,8,12)
      turn('steel',[58,281,z],[112,278,z],14,14,14)
    }
  }
  const group=main.finish()
  group.add(...covers)
  for(const side of [-1,1]){
    const f=forge(far,side)
    const {cast,turn,sheet,bolt,panel,vent,pipe}=f
    cooler(f,far,side>0?0:-43)
    // Units of spaced composite armor enclose alternate, exposed cast
    // shelves. The outside rail turns every cheek into a return flange.
    cast('steel',[-228,68,213,84,285],[-93,51,279,146,303],
      [91,46,272,124,302],[198,73,315,135,281],[315,115,227,101,231],[449,156,212,61,155])
    cast('armor',[-117,107,248,51,379],[53,53,282,68,386],[194,63,251,65,363],
      [317,105,238,63,303],[413,151,217,31,232])
    sheet('steel',42,[-154,178,412,254,219],[28,154,437,287,262],
      [145,113,413,309,273],[267,119,367,327,247],[432,113,241,263,193])
    sheet('armor',51,[-129,248,422,289,248],[12,156,441,302,262],
      [123,163,439,337,281],[245,135,379,353,286])
    sheet('team',35,[59,209,445,336,303],[129,182,437,352,302])
    sheet('armor',47,[249,132,386,359,301],[299,133,346,372,302],
      [389,99,286,312,259],[465,103,197,231,211])
    cast('steel',[41,56,149,18,428],[151,71,186,36,413],[287,114,193,21,357],
      [359,153,179,14,291])
    panel('steel',417,22,[[-132,106],[-43,54],[114,91],[199,166],[174,241],[15,254],[-124,212]])
    panel('recess',434,12,[[-93,136],[-36,116],[92,134],[102,193],[34,219],[-83,194]])
    if(!far){
      for(let j=0;j<9;j++){
        const d=-87+j*19
        turn('steel',[d,137,449],[d+21,200,452],6,6,7)
      }
      panel('armor',441,11,[[84,128],[154,135],[186,169],[171,218],[101,218]])
      bolt(146,157,451,7,true)
      bolt(124,197,451,7,true)
      pipe(8,[203,91,347],[299,143,363],[388,185,301],[431,207,225])
      for(const q of [0,1]) {
        const k=24*q
        turn('steel',[289,171+k,291],[383,189+k,275],14,12,13)
        turn('trim',[383,189+k,275],[431,194+k,221],9,9)
      }
    }
    if(!crown) {
      // Very long forward throw. The pitch pin is level with the thick
      // side wall, and the drive cap projects through a relieved slot.
      cast('steel',[-122,169,261,44,172],[21,166,302,73,183],[161,156,359,81,169],
        [287,131,404,64,172],[417,191,422,77,158],[504,243,391,63,161],[546,291,348,45,154])
      cast('armor',[104,291,339,41,174],[221,286,393,58,173],[372,314,451,72,181],
        [477,308,438,64,161],[542,329,369,32,137])
      sheet('steel',31,[212,128,234,398,362],[349,115,248,453,404],[471,119,233,438,397],[548,127,197,365,341])
      sheet('armor',26,[227,137,222,404,372],[339,117,229,461,416],[391,118,231,466,424])
      sheet('armor',26,[398,113,228,465,423],[475,111,215,447,408],[538,119,187,385,357])
      sheet('steel',37,[262,202,304,193,144],[366,171,251,223,177],[491,118,206,282,235])
      sheet('armor',27,[338,217,279,199,168],[397,185,255,232,191],[499,178,228,286,251])
      f.journal(x,y,167,77,85)
      turn('steel',[x,y,39],[x,y,129],47,65,19)
      f.piston([258,168,248],[411,293,242],24)
      if(!far) {
        bolt(379,449,165,7)
        pipe(8,[228,351,221],[268,347,242],[309,368,253],[389,381,226])
        turn('steel',[311,314,231],[409,311,247],9,7)
        turn('steel',[254,170,219],[254,170,284],36,34,23)
        turn('recess',[254,170,282],[254,170,291],21,17,19)
        bolt(254,170,291,11,true)
        vent(330,448,175,69,48)
      }
      if(rotary) {
        // Sealed side magazines with a guided link feed to the rotor.
        cast('steel',[-125,204,266,51,131],[-51,142,321,73,135],[114,174,298,71,151],[185,197,267,43,149])
        turn('steel',[27,258,109],[27,258,204],74,72,23)
        turn('recess',[27,258,198],[27,258,223],47,44,20)
        turn('armor',[27,258,217],[27,258,237],35,31,17)
        for(let j=0;j<(far?4:12);j++){
          const t=j/(far?3:11),u=17+171*t,v=322+39*Math.sin(t*2.5)
          turn('steel',[u,v,112-16*t],[u,v+5,144-26*t],8,8,8)
          if(!far)turn('brass',[u,v,108-15*t],[u,v+5,123-23*t],7,7,8)
        }
      } else {
        cast('steel',[-124,186,249,51,139],[14,195,288,69,137],[139,186,297,78,143],[217,216,264,46,161])
        vent(61,294,158,121,76)
        turn('steel',[-133,256,73],[137,288,96],19,18,14)
        pipe(9,[-163,212,113],[-115,298,79],[87,319,101],[179,297,131])
      }
    } else {
      // The induction discharge fits a bridge between the casemate walls.
      cast('steel',[-177,161,222,142,132],[29,104,243,126,144],
        [194,119,265,113,131],[349,111,227,93,76],[423,163,194,52,86])
      turn('steel',[83,209,135],[221,262,94],41,44,20)
      pipe(14,[-89,211,102],[36,288,128],[178,303,114],[243,294,87])
      vent(27,244,177,137,119)
    }
    if(flak&&side>0) {
      // Raked shoulder spar. Its lower web bears on the long cheek,
      // keeping the rotating fork outboard of the high trunnion cap.
      const [a,b,c]=keep.flak.map(v=>v*1000)
      cast('steel',[132,202,298,42,355],[238,179,356,71,369],
        [371,252,405,64,376],[a,386,444,48,c],[a+38,414,431,21,c])
      cast('steel',[197,218,305,63,319],[292,191,354,84,304],
        [386,239,375,75,310],[465,283,341,32,338])
      sheet('armor',38,[119,288,381,330,303],[223,261,442,377,340],
        [362,292,444,417,398],[a,356,432,448,427])
      sheet('steel',27,[240,229,312,344,296],[362,216,343,381,369],
        [433,241,369,389,378],[481,276,348,348,341])
      cast('armor',[237,237,281,35,325],[334,227,312,67,306],
        [437,262,337,58,300],[483,302,341,24,324])
      cast('armor',[206,166,263,19,433],[266,181,301,26,438],[388,271,334,21,421])
      turn('steel',[a,b-73,c],[a,b-21,c],59,48,26)
      turn('recess',[a,b-31,c],[a,b-9,c],53,44,28)
      turn('steel',[a,b-14,c],[a,b+3,c],43,41,25)
      if(!far){
        f.piston([265,181,361],[a,401,c],16)
        pipe(7,[179,231,438],[279,266,453],[388,341,446],[a-15,b-66,c+38])
        turn('steel',[263,237,424],[263,237,469],32,28,23)
        bolt(263,237,469,13,true)
        vent(317,392,342,89,64)
        pipe(7,[366,376,262],[414,393,286],[459,379,312],[480,386,354])
        for(const j of [0,1,2])turn('steel',[254+28*j,359+10*j,435],[248+28*j,376+10*j,321],6,5,9)
        for(const k of [-1,1])turn('steel',[236,361,381+33*k],[402,421,387+22*k],9,7)
      }
    } else if(side<0) {
      // Offset optical director and independent protected sight.
      cast('steel',[73,242,336,57,316],[179,229,384,88,319],
        [268,231,374,95,301],[339,241,329,42,286])
      cast('recess',[167,329,386,71,302],[304,291,365,62,294],[334,296,339,59,278])
      cast('armor',[92,324,342,51,305],[163,362,404,72,309],
        [285,342,388,78,291],[361,326,353,53,269])
      cast('steel',[141,249,282,29,381],[206,232,314,23,388],[312,272,316,18,351])
      cast('armor',[144,268,307,18,396],[220,263,343,19,394],[301,286,339,18,368])
      f.optic(338,315,286,22)
      f.optic(341,307,249,11,'light')
      if(!far) {
        turn('steel',[112,322,346],[108,411,346],14,9)
        turn('steel',[108,403,346],[102,514,346],4,2,7)
        vent(172,397,286,76,51)
      }
    }
    group.add(f.finish())
  }
  if(crown) {
    const mount=forge(far,1)
    mount.turn('steel',[300,119,0],[300,247,0],131,113,34)
    mount.turn('recess',[300,241,0],[300,258,0],118,106,32)
    mount.turn('armor',[300,252,0],[300,278,0],117,106,34)
    group.add(mount.finish())
  }
  return group
}

// A split trunnion leaves a clear slot for the three low flak tubes.
// The feed case hangs behind the vertical shaft, inside the turning circle.
export function monolithFlakYoke(far:boolean) {
  const f=forge(far,1),x=keep.flakLead*1000,y=keep.flakAxis*1000
  f.turn('recess',[0,-6,0],[0,34,0],193,182,24)
  f.turn('steel',[0,19,0],[0,81,0],174,147,26)
  f.cast('steel',[-362,58,124,72],[-179,37,126,154],[96,18,98,114])
  const group=f.finish()
  for(const s of [-1,1]){
    const arm=forge(far,s)
    arm.cast('steel',[-342,66,126,39,142],[-241,33,188,57,161],
      [-43,23,192,78,155],[x,145,302,43,176],[x+65,213,246,31,171])
    arm.cast('armor',[-282,118,184,38,185],[-78,72,221,46,206],
      [78,108,238,33,193],[196,191,254,24,188])
    arm.turn('steel',[x,y,67],[x,y,216],58,71,20)
    arm.turn('recess',[x,y,207],[x,y,226],57,53,17)
    arm.turn('steel',[x,y,222],[x,y,236],39,34,18)
    if(!far){
      arm.bolt(x,y,236,13,true)
      arm.piston([-105,98,224],[x-36,198,222],17)
      arm.pipe(11,[-271,88,201],[-184,62,215],[-29,58,206],[x-45,176,187])
    }
    group.add(arm.finish())
  }
  return group
}

// Dropped defense station. Loads pass from a low clevis through two
// armored cheeks to the front of the immobile hip truss.
export function monolithJaw(far:boolean){
  const f=forge(far,1)
  f.cast('steel',[275,-96,11,122],[368,-131,21,126],
    [466,-146,-23,116],[576,-151,-91,54])
  f.turn('steel',[534,-102,0],[534,-161,0],64,59,22)
  f.turn('recess',[534,-149,0],[534,-166,0],55,53,23)
  const group=f.finish()
  for(const side of [-1,1]){
    const cheek=forge(far,side)
    cheek.sheet('armor',41,[287,0,141,53,31],[341,0,129,40,17],
      [433,0,122,-6,-46],[579,0,68,-92,-121])
    if(!far){
      cheek.piston([308,-18,116],[489,-98,116],14)
      cheek.turn('steel',[489,-98,79],[489,-98,127],27,21)
      cheek.bolt(489,-98,127,11,true)
    }
    group.add(cheek.finish())
  }
  group.scale.y=1/1.16
  return group
}

// This half-shell is part of the local chin azimuth drive. Its armor
// hangs either side of the pitch axle so it cannot block a downward shot.
export function monolithSling(far:boolean) {
  const back=forge(far,1)
  back.turn('recess',[0,6,0],[0,94,0],316,271,28)
  back.turn('steel',[0,45,0],[0,103,0],312,276,28)
  const group=back.finish()
  for(const side of [-1,1]){
    const f=forge(far,side)
    f.cast('steel',[-396,114,238,41,171],[-233,7,304,101,204],
      [107,1,349,128,201],[283,59,283,77,207],[412,147,211,39,178])
    f.cast('armor',[-339,167,241,46,221],[-217,137,293,81,257],
      [104,251,361,96,248],[243,179,302,91,234],[399,146,224,66,193])
    f.cast('armor',[-152,31,83,42,282],[21,17,184,79,252],
      [199,91,208,83,234],[387,142,177,54,189])
    f.turn('steel',[82,198,163],[82,198,344],139,126,24)
    f.turn('recess',[82,198,324],[82,198,371],99,93,21)
    f.turn('steel',[82,198,366],[82,198,379],51,48,19)
    if(!far){
      f.bolt(82,198,378,19,true)
      f.pipe(15,[-271,186,284],[-152,204,306],[-64,268,299],[161,299,327],[232,203,316])
      f.bolt(272,197,298,18,true)
    }
    group.add(f.finish())
  }
  return group
}
