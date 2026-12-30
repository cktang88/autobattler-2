import type {Group} from 'three'
import {hinge,slide} from './actuator.ts'
import {forge} from './walkingPress.ts'

type Mill=ReturnType<typeof forge>

// The projector rides in an open fork. The accumulator and the independent
// cooling loop turn with the fork. Only the piece between the rotary unions
// tips down toward a close target. Coordinates are thousandths of race span.
export function assaultMount(far:boolean,width:number,axis:number,kind:string) {
  const hub=forge(far,1)
  const y=axis*1000, gap=width*500
  const hot=kind==='plasmaorb'||kind==='heatray'
  // Keep the race below the projector's lower lip at full depression. A
  // broad full-height ring cuts directly through a close napalm stream.
  hub.turn('steel',[0,-12,0],[0,31,0],266,273,48)
  hub.turn('recess',[0,27,0],[0,53,0],248,229,46)
  hub.turn('steel',[0,48,0],[0,81,0],227,198,45)
  if(!far)hub.turn('trim',[0,26,0],[0,32,0],271,271,48)
  const bearing=hub.finish()
  for(const s of [-1,1]){
    const f=forge(far,s)
    fork(f,y,gap,far)
    if(s<0)accumulator(f,hot,kind,far,bearing)
    else exchanger(f,hot,kind,far,bearing)
    bearing.add(f.finish())
  }
  return bearing
}

// A deep curved spar runs under each pressure circuit. The curved cut on
// its inside edge leaves room for the return stroke and cartridge doors.
function fork(f:Mill,y:number,gap:number,far:boolean) {
  const {cast,turn,panel,pipe,bolt}=f
  cast('steel',[-544,134,178,59,403],[-398,94,211,127,402],[-188,63,222,144,371],
    [-67,33,214,159,332],[144,49,211,137,343],[326,103,193,127,365],[526,154,221,64,312])
  cast('steel',[-194,52,102,88,184],[-96,19,131,119,178],[73,28,147,122,181],[176,49,122,91,191])
  turn('steel',[82,y,gap-38],[82,y,408],87,94,29)
  turn('recess',[82,y,gap+33],[82,y,gap+81],119,123,30)
  turn('steel',[82,y,gap+65],[82,y,331],142,132,31)
  turn('armor',[82,y,gap+82],[82,y,gap+125],144,147,32)
  panel('steel',269,97,[[-194,98],[4,43],[222,93],[260,181],
    [204,298],[142,349],[32,347],[-67,253]])
  // Spaced skirts are widest over the pin. The outer tip rolls under
  // the nose, giving the sight an unobstructed field across the glacis.
  cast('steel',[-457,121,173,56,526],[-231,75,198,108,545],[124,75,216,128,549],
    [302,114,241,123,493],[476,141,254,86,377],[584,168,221,53,306])
  cast('armor',[-119,86,151,46,629],[129,85,218,64,654],[267,112,253,69,612],
    [387,131,263,48,542],[504,174,233,28,422])
  cast('team',[248,225,253,48,617],[285,229,262,59,604],[336,233,264,36,576])
  cast('recess',[351,142,178,47,405],[453,148,229,65,365],[585,171,229,43,297])
  cast('glass',[505,179,215,63,350],[591,178,213,51,300])
  cast('light',[575,189,202,38,304],[595,191,201,35,302])
  if(far)return
  turn('trim',[82,y,gap+67],[82,y,gap+76],125,126,31)
  for(let j=0;j<9;j++){
    const a=2*Math.PI*j/9
    bolt(82+119*Math.cos(a),y+119*Math.sin(a),gap+127,9,true)
  }
  // Recessed edge rail protects the service hose along the outside
  // of the skirt. It stops short of the sacrificial nose on either side.
  panel('steel',690,21,[[-12,121],[42,109],[164,114],[195,147],
    [145,192],[64,181]])
  panel('recess',708,7,[[40,126],[133,139],[153,158],[117,177],[72,169]])
  for(const x of [44,77,110]) turn('steel',[x+5,131,714],[x+28,162,715],7,7,8)
  // Bleed line terminates at the moving shaft. Both ends stay inside
  // the silhouette of the heavy lower spar from above.
  pipe(15,[-429,194,386],[-354,163,297],[-269,142,268],
    [-102,164,256],[-44,212,248])
  pipe(9,[11,106,684],[137,116,704],[244,151,661],[365,184,589],[421,193,516])
  for(const [x,t,z] of [[31,128,712],[173,142,713],[217,173,694],[315,197,631]])
    bolt(x,t,z,10,true)
  cast('steel',[203,97,164,68,378],[391,134,247,86,378],[507,153,272,63,361],[591,212,242,51,307])
  turn('steel',[169,117,471],[459,188,412],25,17,16)
  turn('trim',[355,164,432],[451,187,412],14,12,16)
}

// Port holds a stepped pressure vessel. Fuel projectors need an extended
// unbroken liner. The two energy variants instead expose stacked ceramic
// insulators between the charge bottle and its isolating head.
function accumulator(f:Mill,hot:boolean,kind:string,far:boolean,bearing:Group) {
  const {cast,sheet,lathe,turn,bolt,pipe,optic}=f
  const y=292, z=465, end=hot?-63:145
  lathe('steel',y,z,[[-613,77],[-597,98],[-491,118],[-409,146],[end,145],
    [end+69,125],[end+109,86],[end+126,56]],far?11:32)
  lathe('armor',y,z,[[-502,119],[-443,152],[-408,156],[end-24,156],[end+61,131]],far?11:31)
  lathe('recess',y,z,[[-644,73],[-599,87],[-577,84]],far?9:22)
  lathe('steel',y,z,[[-651,62],[-637,72],[-632,58]],far?8:21)
  const flange=end-62
  for(const x of [-404,flange]){
    lathe('steel',y,z,[[x-39,152],[x-28,167],[x+16,167],[x+25,152]],far?11:34)
    if(far)continue
    lathe('trim',y,z,[[x-26,167],[x-19,169]],32)
    turn('steel',[x,275,626],[x,171,623],26,23,17)
    bolt(x,223,648,12,true)
  }
  // The outer shroud protects the lower shell, leaving both bands and
  // the primary valve accessible. Its aft end cradles a separate outlet.
  cast('steel',[-591,149,224,69,434],[-505,114,238,111,513],[-217,101,222,104,547],
    [98,117,211,97,564],[279,139,263,73,521])
  sheet('armor',56,[-536,427,558,235,201],[-412,512,634,254,227],
    [-293,565,671,256,196],[-128,586,672,217,171],[47,567,649,197,151])
  cast('armor',[-535,184,253,61,509],[-389,138,244,51,612],[-229,115,191,44,636],[-113,129,167,29,634])
  if(hot){
    lathe('recess',y,z,[[-6,122],[49,102],[201,106],[239,84]],far?9:24)
    const n=far?3:7
    for(let i=0;i<n;i++){
      const x=43+i*145/n
      lathe('steel',y,z,[[x,112],[x+3,126],[x+12,126],[x+18,111]],far?9:22)
    }
    cast('armor',[183,187,423,83,432],[227,196,434,124,449],
      [298,204,409,115,418],[371,197,337,83,354],[423,198,261,54,329])
    f.vent(246,431,449,68,114)
  } else {
    turn('steel',[214,y,z],[374,254,392],71,47,22)
    turn('steel',[287,271,416],[289,274,254],54,48,21)
    cast('armor',[263,194,317,87,421],[340,185,363,91,405],[413,178,332,81,359],[483,203,258,42,314])
  }
  optic(473,243,329,39,hot?'light':'heat')
  if(far)return
  // Axial guard follows the barrel of the vessel between the clamps.
  sheet('steel',33,[-383,369,539,448,451],[-332,352,552,454,454],
    [flange-60,367,535,458,455],[flange-39,387,511,448,439])
  sheet('armor',15,[-356,406,515,463,462],[flange-66,423,497,473,468])
  for(const x of [-343,flange-91])for(const z of [385,532])bolt(x,456,z,6)
  // A flush isolator bolts into the service strip. Leave a small
  // running gap under the lever through the whole quarter turn.
  const valve=kind==='napalm'?-211:kind==='incendiary'?-39:-249
  turn('steel',[valve,441,z],[valve,462,z],43,45,20)
  turn('recess',[valve,459,z],[valve,470,z],38,38,19)
  // A quarter-turn isolator on the pressure vessel opens before
  // ignition. The offset handle shows its state even from above.
  const handle=forge(false,-1)
  handle.turn('steel',[valve,467,z],[valve,483,z],26,28,8)
  handle.turn('trim',[valve-51,482,z],[valve+67,482,z],6,6,11)
  handle.turn('steel',[valve+24,482,z],[valve+83,482,z],6,8,13)
  handle.turn('brass',[valve+68,482,z],[valve+79,482,z],8,9,11)
  bearing.add(hinge(handle.finish(),'vent','xz',valve*.001,-z*.001,Math.PI*.5))

  // The purge cartridge strokes through the existing aft seal. A
  // magnetic breech preloads the cooler while the liquid propellant
  // version drives its transfer piston in time with the pump.
  const plug=forge(false,-1),shackle=forge(false,-1)
  plug.lathe('trim',y,z,[[-689,24],[-541,24]],15)
  plug.lathe('steel',y,z,[[-718,39],[-709,47],[-679,46],[-668,35]],19)
  plug.lathe('recess',y,z,[[-727,25],[-714,33]],17)
  plug.lathe('brass',y,z,[[-701,47],[-692,47]],19)
  for(const w of [z-68,z+68]){
    turn('steel',[-502,277,w],[-607,277,w],16,14,12)
    plug.turn('trim',[-519,277,w],[-683,277,w],10,10,11)
    plug.turn('steel',[-681,277,w],[-699,292,z],17,17,12)
  }
  shackle.turn('steel',[-241,275,615],[-104,275,615],21,20,13)
  shackle.turn('trim',[-152,275,615],[-109,275,615],22,23,13)
  shackle.turn('steel',[-188,224,612],[-182,319,619],15,16,12)
  turn('steel',[-386,275,615],[74,275,615],15,15,13)
  turn('steel',[42,231,592],[72,275,615],21,23,14)
  // The plasma orb kicks like a solid shot. The incendiary cylinders
  // have no kick or feed stroke and open on ignition pressure instead.
  const pressurised=kind==='heatray'||kind==='incendiary'
  bearing.add(slide(plug.finish(),pressurised?'charge':'recoil',-.074,0,0),
    slide(shackle.finish(),pressurised?'load':'feed',.119,0,0))
  // Feed and purge return through a regulator on the inboard cheek.
  lathe('recess',y,z,[[-657,49],[-638,58]],18)
  lathe('trim',y,z,[[-663,22],[-653,32]],12)
  turn('steel',[-544,303,412],[-544,292,279],49,51,22)
  for(const h of [266,319]){
    pipe(17,[-544,h,367],[-523,h,284],[-471,h,256],[-128,h,258],[-49,h,266])
    turn('trim',[-373,h,258],[-167,h,258],14,14,15)
    for(const x of [-391,-177])turn('steel',[x,h,258],[x+29,h,258],26,26,17)
  }
  pipe(12,[-539,348,514],[-455,376,614],[-367,382,619],[flange+16,382,619],
    [end+65,334,579],[end+101,246,553])
}

// The opposite circuit uses an open stream of air through oblique fins,
// two insulated manifolds and a protected stereoscopic sight. Its lower
// half follows the front lip so a side view never reads as a second drum.
function exchanger(f:Mill,hot:boolean,kind:string,far:boolean,bearing:Group) {
  const {cast,turn,sheet,panel,pipe,optic,bolt}=f
  const rear=hot?-573:-455
  cast('steel',[rear,161,243,86,389],[rear+46,128,324,128,411],[-293,122,297,153,463],
    [-38,93,312,154,481],[177,152,286,111,491],[319,173,292,93,414])
  cast('recess',[rear+32,262,321,107,412],[-294,237,396,175,451],
    [-96,216,386,174,464],[91,209,317,101,498])
  const n=far?5:hot?13:9
  for(let i=0;i<n;i++){
    const t=i/(n-1),x=rear+76+(16-rear)*t
    const y=393-42*t+28*Math.sin(t*Math.PI)
    const z=432+58*t
    const fin=far?f:forge(false,1)
    fin.sheet('steel',far?26:15,[x-60,z-128,z+127,y-51,y-76],
      [x-17,z-113,z+109,y,y-23],[x,z-101,z+82,y-9,y-35])
    // Each folded lip rotates around a fixed axle deep in the fins.
    // Stagger the angles to maintain a clear outlet over the manifold.
    if(!far){
      turn('steel',[x-56,y-59,z-121],[x-56,y-59,z+116],8,8,10)
      fin.turn('trim',[x-17,y+1,z-96],[x-17,y-21,z+91],7,7,8)
      bearing.add(hinge(fin.finish(),'vent','xy',.001*(x-56),.001*(y-59),.71+.16*t))
    }
  }
  // Fixed shoulder on the inside, breakaway shield on the outside. The
  // folded leading edge curls into the eyebrow over the two lenses.
  sheet('armor',58,[rear-17,282,379,287,313],[rear+31,241,361,357,394],
    [-265,234,353,394,437],[-47,234,375,419,415],[137,239,359,381,349])
  cast('steel',[rear-14,194,298,46,504],[-283,144,331,69,595],[-95,156,307,61,602],[79,163,282,48,572])
  panel('steel',554,76,[[rear+67,189],[-267,102],[32,98],[145,165],
    [48,278],[-202,328],[-373,321]])
  panel('armor',624,39,[[rear+68,209],[-308,142],[-208,129],[-151,213],
    [-195,314],[-376,322]])
  panel('armor',630,43,[[-177,135],[-88,108],[51,111],[83,191],[51,272],[-123,305]])
  panel('recess',670,8,[[-91,173],[-21,143],[27,151],[51,203],[-13,254],[-112,258]])
  cast('steel',[29,201,322,83,439],[119,227,416,136,457],
    [231,198,422,146,431],[372,175,357,133,381],[486,197,274,72,322])
  sheet('armor',43,[73,317,489,361,396],[127,261,574,417,426],[178,257,606,443,396],
    [231,276,597,431,366],[312,298,558,386,333],[443,284,426,324,277])
  sheet('team',9,[207,291,457,445,420],[242,317,491,438,398],[287,335,486,407,371])
  cast('steel',[297,227,349,82,373],[373,223,339,91,359],[486,213,301,68,330])
  optic(479,261,320,49,kind==='heatray'?'heat':'light')
  optic(436,249,406,26,'heat')
  if(far)return
  // Two stepped return pipes run around the outer face. The rear bends
  // disappear into the heat sink while the forward sections land on the
  // manifold at each side of the elevation pin.
  for(const d of [0,1]){
    const z=592+44*d,y=376-44*d
    pipe(19,[rear,225,431],[rear-18,268,512],[rear+46,y,565],[-286,y,z],
      [-27,y-23,z+2],[86,y-55,z-6],[151,247,532])
    turn('trim',[-244,y-4,z],[-79,y-19,z+1],15,15,14)
    for(const x of [-288,-97]){
      const h=y-(x===-97?17:0)
      turn('steel',[x,h,z],[x+30,h-3,z],26,27,17)
      turn('steel',[x+18,h,z],[x+11,h-58,z-27],13,16,12)
    }
  }
  for(let j=0;j<4;j++){
    const x=-86+27*j
    turn('steel',[x,185,677],[x+19,250-7*j,677],8,9,10)
  }
  for(const [x,y] of [[-334,222],[-284,172],[-211,284],[-84,143],[52,207]])bolt(x,y,671,8,true)
  turn('steel',[339,312,483],[443,258,416],17,16,13)
  pipe(8,[202,394,582],[258,376,572],[309,313,568],[359,246,527])
  cast('armor',[rear-28,197,259,57,334],[rear+7,193,319,68,351],[rear+76,147,258,69,378])
  for(let j=0;j<4;j++){
    const y=207+j*22
    turn('steel',[rear-27,y,334],[rear+1,y-11,462],7,8,9)
  }
}
