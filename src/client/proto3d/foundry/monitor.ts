import * as T from 'three'
import type {Design,ModuleDef} from '../../../shared/types.ts'
import type {Unit3D} from '../units3d.ts'
import type {Turret} from '../weapons3d.ts'
import {makeShell,type Point} from './hulls.ts'
import type {Tooling} from './platforms.ts'
import {crawler} from './crawlers.ts'
import {shipTools} from './liftShips.ts'
import {monitorPads} from './repulsors.ts'
import {monitorBus} from './skirmisherMachinery.ts'
import {cast} from './metal.ts'
import {buildGun} from './guns.ts'
import {fitGun} from './fitGun.ts'

const aspect=3.98/3.82
const pin=.196

type Pad=typeof monitorPads[number]
const flotation=.077

// A plated double-leg wishbone transfers the load to a central bearing.
// The front pair sit farther forward than the drives. Their light slots
// remain visible through the gap between the guards.
function wishbone(t:Tooling,s:number,p:Pad,far:boolean){
  const {turn,cast,bolt,pipe}=yard(t,s,far)
  const x=p.x*1000,z=p.z*1000,r=p.r*1000
  const {drum}=shipTools(t,far,1/aspect)
  drum('steel',p.x,p.z,[[.012,p.r*.34],[.035,p.r*.53],[.053,p.r*.77],[.092,p.r*.89]],s)
  for(const hand of [-1,1]){
    const a=x+hand*r*.79
    cast('steel',[a-28,57,85,47,z+47],[a-9,54,106,67,z+58],[a+29,61,86,36,z+57])
    turn('steel',[a,86,z+81],[x+hand*r*.53,67,z+135],17,16,far?6:12)
  }
  if(far)return
  drum('trim',p.x,p.z,[[.037,p.r*.56],[.046,p.r*.68]],s,20)
  turn('steel',[x,66,z+107],[x,62,z+142],23,20,16)
  turn('trim',[x,62,z+142],[x,62,z+149],15,13,14)
  turn('steel',[x,62,z+148],[x,62,z+151],9,9,9)
  for(const hand of [-1,1]){
    const a=x+hand*r*.84
    turn('steel',[a,75,z+76],[a,91,z+113],19,16,12)
    bolt(a,91,z+113,8,true)
    turn('trim',[a,74,z+104],[x+hand*r*.25,42,z+144],8,8,12)
    turn('steel',[a,74,z+104],[x+hand*r*.55,57,z+126],13,11,12)
  }
  pipe(5,[x-r*.23,72,z+105],[x-r*.14,53,z+126],
    [x+r*.14,53,z+126],[x+r*.23,72,z+105])
}

// The stator sits above a recessed field plate. Both roll and pitch
// act on this one rigid piece, including the throat, vanes and light.
function repulsor(t:Tooling,r:number,far:boolean){
  const {drum,ring}=shipTools(t,far,1)
  const n=far?10:28
  drum('steel',0,0,[[-.034,r*.88],[-.023,r],[.007,r],
    [.026,r*.92],[.039,r*.69]],1,n)
  drum('recess',0,0,[[-.044,r*.718],[-.029,r*.81]],1,n)
  drum('light',0,0,[[-.045,r*.56],[-.038,r*.589]],1,n)
  drum('steel',0,0,[[-.046,r*.367],[-.041,r*.395]],1,n)
  if(far)return
  ring('trim',0,0,[[r*.785,-.038],[r*.883,-.042],[r*.983,-.031],[r,-.015],[r*.887,-.015]])
  ring('steel',0,0,[[r*.694,-.036],[r*.72,-.053],[r*.836,-.052],[r*.87,-.029]])
  ring('light',0,0,[[r*.98,-.018],[r*1.013,-.016],[r*1.017,-.012],[r*.986,-.011]])
  ring('armor',0,0,[[r*.925,.021],[r*1.034,.012],[r*1.05,.003],[r,.002]])
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4
    ring('armor',0,0,[[r*.828,.033],[r*1.01,.017],[r*1.06,.008],
      [r*1.058,-.004],[r*.958,-.009],[r*.895,.013]],1,a+.027,a+.74,4)
    ring('steel',0,0,[[r*.989,-.005],[r*1.086,-.011],[r*1.076,-.032],
      [r*.93,-.044],[r*.909,-.027]],1,a+.118,a+.523,3)
    ring('brass',0,0,[[r*.83,-.044],[r*.812,-.054],[r*.768,-.054],[r*.762,-.046]],
      1,a+.03,a+.242,2)
  }
  drum('trim',0,0,[[-.05,r*.193],[-.042,r*.292]],1,14)
  drum('light',0,0,[[-.051,r*.112],[-.047,r*.125]],1,14)
}

function yard(t:Tooling,s:number,far:boolean){return crawler(t,far,s,aspect,1,true)}

// A cut-back intake lip surrounds a recessed bank of sloped louvers.
// All three ducts share the same transverse frame but different throat
// widths, slopes and lengths. Rear pressure jets discharge aft.
function intake(t:Tooling,s:number,far:boolean,x:number,y:number,z:number,
    radius:number,height:number,depth:number,reverse=false){
  const {cast,bolt,turn}=yard(t,s,far)
  const sign=reverse?-1:1
  const at=(d:number)=>x-d*sign
  function rim(d:number,w:number,h:number):Point[]{
    const r=radius*w,l=y+.5*height*(1-h),u=l+h*height
    const profile=[[l,-r*.86],[l+height*.14,-r],[u-height*.31,-r*.88],
      [u,-r*.68],[u,r*.68],[u-height*.31,r*.88],[l+height*.14,r],[l,r*.86]]
    const row=profile.map(([v,k]):Point=>[(at(d)-sign*(v-y)*.19)*.001,v*.001,(z+k)*.001])
    return reverse?row.reverse():row
  }
  const a=rim(1,1,1),b=rim(2,.83,.855),c=rim(12,.777,.811)
  const d=rim(depth*.48,1.085,1.058),e=rim(depth,.869,.812)
  const strips:Point[][]=[]
  for(let i=0;i<=8;i++)strips.push([c[i%8],b[i%8],a[i%8],d[i%8],e[i%8]])
  t.shell('armor',strips,s)
  t.shell('recess',[e,c],s)
  if(far)return
  const n=height>70?6:5
  for(let i=0;i<n;i++){
    const v=(i+1)/(n+1),b=y+height*(.1+.8*v),w=radius*(.742-.152*v)
    const p=at(3+(b-y)*.19),q=p-sign*7
    cast('steel',[Math.min(p,q),b-2,b+1,w,z],[Math.max(p,q),b+2,b+4,w*.985,z])
  }
  for(const hand of [-1,1]){
    const k=z+hand*radius*.807
    bolt(at(depth*.39),y+height*.82,k,3.4)
    turn('steel',[at(depth*.8),y+8,k],[at(2),y+8,k],4,4,8)
  }
}

// Inset louver cassettes. Model the folded aluminum blade tops and
// perimeter separately from the dark plenum so the slots resolve in
// plan view as well as from ground level.
function cassette(t:Tooling,s:number,x:number,y:number,z:number,w:number,count:number,slope=0){
  const {cast,turn}=yard(t,s,false)
  const half=count*6, at=(u:number)=>y+u*slope
  cast('recess',[x-half,at(-half)-11,at(-half),w,z],[x+half,at(half)-11,at(half),w,z])
  for(let i=0;i<count;i++){
    const u=i*12-half+2
    t.loft('trim',[[x+u,at(u)-1,at(u)+1,w-3,z],[x+u+6,at(u)+4,at(u)+6,w-3,z]]
      .map(([a,b,c,d,e])=>[a*.001,b*.001,c*.001,d*.001,e*.001]),s,0)
  }
  for(const k of [-1,1]){
    const z0=z+k*(w+1)
    cast('armor',[x-half-4,at(-half)-9,at(-half)+9,5,z0],[x+half+4,at(half)-6,at(half)+8,5,z0])
    const u=k*(half+1)
    turn('steel',[x+u,at(u)+3,z-w],[x+u,at(u)+3,z+w],4,4,7)
  }
}

function fittings(t:Tooling,s:number){
  const {cast,turn,sheet,bolt}=yard(t,s,false)
  // The maintenance plate is sunk into the forward armour, inside
  // the seam with the outside spray deflector. Offset both hinges.
  sheet('steel',15,[317,289,413,174,163],[368,274,419,183,162],[422,285,397,171,149],[454,302,381,155,143])
  sheet('armor',9,[324,300,401,180,170],[369,286,405,190,174],[417,292,390,177,158],[441,314,376,165,151])
  cast('recess',[348,169,188,18,336],[402,162,177,18,336])
  cast('armor',[353,178,191,14,336],[397,168,182,14,336])
  for(const x of [353,399]){
    const y=x===353?172:161
    turn('steel',[x-10,y+3,398],[x+12,y,398],6,6,10)
    turn('trim',[x-3,y+3,398],[x+5,y+1,398],7,7,9)
  }
  for(const [x,y,z] of [[335,177,381],[345,183,306],[409,172,311],[424,160,364]])
    bolt(x,y,z,4)
  // Eyes beside the navigation optics take a tow line even with the
  // removable leading-edge guards fitted. Keep the eye centre open.
  cast('steel',[327,86,123,24,447],[388,82,129,21,434],[442,92,122,21,405],[503,95,121,12,383])
  cast('armor',[359,111,151,14,438],[409,98,136,18,423],[470,116,136,12,405],[490,114,129,17,392])
  cast('recess',[404,93,117,11,435],[454,97,128,16,418],[501,90,123,16,392])
  turn('steel',[469,108,404],[495,108,402],15,12,13)
  turn('light',[495,108,402],[501,108,402],8,8,13)
  turn('steel',[444,116,428],[464,115,420],8,8,12)
  turn('light',[462,115,420],[466,115,420],4,4,10)
  const eye:Point[][]=[]
  for(let i=0;i<=18;i++){
    const a=i*Math.PI/9
    eye.push([[10,-5],[17,-5],[20,0],[17,5],[10,5]].map(([r,z])=>
      [.396+r*Math.cos(a)*.001/aspect,.105+r*Math.sin(a)*.001,.457+z*.001]))
  }
  t.shell('steel',eye,s)
  turn('steel',[398,116,427],[397,116,461],8,8,10)
  turn('brass',[397,116,456],[397,116,463],6,6,10)
  // Rear jet stator, fairing split, diagonal service joints.
  cast('steel',[-427,103,126,43,329],[-383,107,132,59,338],[-357,112,143,61,329])
  sheet('armor',19,[-429,269,374,136,124],[-397,251,394,144,132],[-349,259,389,156,142])
  cassette(t,s,-383,143,336,32,4,.19)
  sheet('team',9,[-425,287,377,143,128],[-405,269,388,149,138])
  turn('steel',[-362,151,271],[-351,143,393],6,6,12)
  for(const x of [-423,-409]){
    turn('steel',[x,112,378],[x+4,118,391],12,11,12)
    bolt(x+4,118,391,5,true)
  }
}

function pilothouse(t:Tooling,s:number){
  const {cast,sheet,turn,bolt}=yard(t,s,false)
  sheet('armor',16,[-227,22,76,252,246],[-177,28,98,276,264],[-142,39,104,285,273])
  sheet('armor',16,[-136,27,106,288,276],[-97,30,103,294,283],[-55,39,86,268,255])
  cast('armor',[-196,193,245,12,103],[-177,192,242,15,116],[-156,189,224,13,116])
  cast('armor',[-134,183,225,16,110],[-96,195,224,12,111],[-55,185,218,11,96])
  // Thin side prisms and a second protected aperture for the gunner.
  cast('glass',[-138,228,248,9,108],[-94,232,258,8,106],[-65,226,242,7,96])
  turn('steel',[-133,221,107],[-96,227,111],5,5,9)
  turn('steel',[-105,219,115],[-121,262,111],4,4,9)
  cast('steel',[-86,261,279,18,57],[-53,229,261,18,57],[-42,221,249,17,57])
  cast('glass',[-62,248,262,16,57],[-41,231,249,15,57],[-35,229,239,15,56])
  turn('light',[-41,240,57],[-35,238,57],4,4,10)
  turn('steel',[-24,199,69],[-57,248,84],5,5,10)
  bolt(-172,266,86,4)
  bolt(-102,284,91,4)
  // External service rails on the aft crossmember.
  cast('steel',[-402,121,161,25,239],[-354,157,189,33,213],[-298,153,201,34,203])
  cast('armor',[-362,162,193,24,209],[-322,170,202,27,205],[-288,146,198,19,192])
  turn('steel',[-365,185,194],[-302,192,169],9,9,12)
  turn('trim',[-352,187,188],[-333,190,182],11,11,12)
  turn('steel',[-301,188,148],[-298,188,197],12,12,12)
  bolt(-303,203,199,5)
}

function sponson(t:Tooling,s:number,far:boolean,bay:boolean){
  const {cast,turn,bolt,sheet,pipe}=yard(t,s,far)
  cast('steel',[-438,84,111,61,337],[-377,77,132,98,337],[-147,72,159,111,337],
    [128,74,164,147,337],[377,77,134,111,337],[433,81,123,96,337],[494,89,106,60,337])
  cast('armor',[-429,103,119,67,324],[-347,102,146,103,332],
    [-197,104,171,105,329],[-116,104,167,109,318])
  cast('armor',[-108,91,158,122,325],[26,92,178,118,336],
    [171,102,167,138,334],[284,92,154,131,345])
  cast('armor',[288,89,151,128,345],[379,89,173,115,343],
    [429,98,158,92,339],[479,106,142,64,336],[501,115,132,50,336])
  // Replaceable outer belt, one team panel spanning the pressure valve.
  sheet('armor',23,[-107,361,471,169,128],[11,357,486,181,139],[157,376,487,179,128])
  sheet('team',21,[33,325,493,191,137],[128,346,493,186,127])
  sheet('armor',15,[298,253,403,166,163],[363,252,389,179,167],[437,281,384,164,152],[489,302,361,143,138])
  sheet('steel',21,[-386,181,279,159,141],[-321,168,308,167,158],[-259,169,312,184,171])
  cast('steel',[159,133,179,64,374],[211,143,197,83,363],
    [252,135,199,71,357],[291,127,151,57,352])
  intake(t,s,far,523,91,336,67,52,70)
  intake(t,s,far,319,146,354,86,74,156)
  intake(t,s,far,-241,131,326,76,51,79)
  intake(t,s,far,-456,98,162,94,65,96,true)
  cast('steel',[-445,92,114,53,331],[-421,78,135,72,334],[-352,101,140,77,321])
  cast('recess',[-451,86,133,65,333],[-439,88,135,59,337])
  cast('heat',[-453,103,112,47,334],[-449,101,116,53,335])
  // Exposed accumulator in the inset between the two lift inlets.
  // The service bay above the inlet closes over its own power bus.
  cast('recess',[-286,139,172,73,314],[-175,147,188,98,311],[-91,136,169,73,316])
  if(bay){
    cast('steel',[-264,145,182,59,312],[-214,152,208,71,303],[-112,143,197,68,309])
    cast('armor',[-256,163,189,54,312],[-206,181,209,65,306],[-138,164,211,58,306])
    if(!far)cassette(t,s,-164,210,303,33,5,-.06)
  }else{
    cast('armor',[-269,146,174,63,311],[-227,159,192,67,309],[-109,151,179,54,314])
    if(!far)cassette(t,s,-188,194,315,39,6,-.14)
  }
  turn('steel',[-317,119,459],[-116,127,464],19,20,16)
  turn('trim',[-292,119,459],[-214,127,464],22,22,16)
  if(far)return
  // Long shoulder plates are set proud of the drive rams. The central
  // return protects the actuator without blanking off its stroke.
  cast('armor',[-399,88,117,23,382],[-373,88,132,35,393],[-352,92,137,39,421],[-301,124,149,18,459])
  cast('armor',[-291,136,159,36,428],[-214,143,171,43,421],[-147,125,167,42,421])
  sheet('armor',11,[174,287,417,197,185],[228,295,405,206,198],[276,302,398,207,196])
  sheet('steel',7,[186,321,393,198,190],[208,324,392,204,199],[242,321,389,207,200])
  cassette(t,s,215,207,355,36,5,.13)
  fittings(t,s)
  cast('armor',[-133,98,129,24,453],[-84,91,134,29,457],[41,91,139,31,461],[149,88,117,23,453])
  cast('steel',[-108,101,126,9,486],[-32,105,133,11,484],[22,99,124,12,486])
  turn('steel',[-81,124,488],[18,124,488],8,8,12)
  turn('trim',[-69,124,488],[-27,124,488],9,9,11)
  for(const x of [-288,-214,-133]){
    turn('steel',[x,127,428],[x,127,488],24,22,15)
    bolt(x,127,488,9,true)
  }
  pipe(6,[-358,125,448],[-289,101,474],[-161,101,474],[-98,109,445])
  pipe(5,[-356,119,424],[-279,142,461],[-231,151,471],[-174,151,471],[-98,131,459])
  pipe(6,[91,137,214],[199,139,211],[312,132,219],[379,118,235])
  pipe(4,[182,114,472],[301,114,463],[367,119,458],[416,117,427],[468,107,398],[507,109,383])
  for(const x of [157,282,377]){
    turn('steel',[x,111,x===377?433:451],[x+4,119,x===377?453:472],9,9,12)
    bolt(x+4,119,x===377?455:471,5,true)
  }
  turn('steel',[398,116,243],[467,115,274],9,8,12)
  turn('light',[465,115,274],[471,115,277],5,5,12)
  turn('steel',[311,172,414],[299,208,413],6,6,10)
  turn('steel',[251,169,447],[253,211,428],6,5,10)
  pipe(5,[169,166,432],[178,197,418],[239,207,428],[274,201,417])
  turn('steel',[288,167,250],[311,162,268],16,13,14)
  turn('light',[309,162,266],[315,161,266],7,6,10)
  for(const [x,y,z] of [[349,174,382],[406,164,379],[303,167,372],[246,153,254],
    [171,169,243],[47,171,216],[-216,181,251],[-353,142,379],[-373,129,409]])
    bolt(x,y,z,4.1)
}

// A narrow bridge above the aft pressure manifold leaves the chamber
// around the bearing open. The two cylinders reinforce the lower tray.
function deck(t:Tooling,far:boolean){
  const {cast,turn,bolt}=yard(t,1,far)
  cast('steel',[-468,71,122,238],[-413,52,162,303],[-185,56,163,317],
    [-37,61,141,264],[24,75,116,244],[68,71,108,195])
  cast('armor',[-425,127,158,156],[-369,122,182,232],[-133,106,187,237],
    [-31,105,159,221],[29,91,124,161])
  cast('steel',[-24,58,101,192],[103,45,93,234],[288,61,88,205],[324,74,87,129])
  cast('armor',[291,59,87,165],[316,58,94,146],[337,76,89,104])
  cast('recess',[-321,149,204,120],[-226,165,236,113],
    [-98,159,235,109],[-15,133,201,83])
  cast('armor',[-303,157,234,97],[-218,153,252,103],
    [-136,152,262,101],[-88,157,248,96],[-27,156,218,79])
  // The slanted windscreen wraps to meet the side vision ports.
  cast('glass',[-217,208,247,106],[-103,213,271,106],
    [-77,212,263,95],[-11,185,222,78])
  cast('armor',[-241,206,247,70],[-173,242,277,96],
    [-95,254,292,91],[-43,229,256,86])
  cast('steel',[-27,168,191,71],[-16,169,207,77],[-6,177,192,72])
  const {ring,drum}=shipTools(t,far,1/aspect)
  // Tie the trunnion loads into the outboard box spars. The cast
  // shoulders fall away on both sides of the forward gun channel.
  for(const side of [-1,1]){
    const {cast,turn}=yard(t,side,far)
    cast('steel',[12,72,123,54,151],[107,78,159,83,134],
      [208,78,162,72,142],[284,77,134,56,141],[317,80,110,40,155])
    cast('armor',[24,97,125,43,158],[133,123,174,54,127],
      [196,112,176,42,128],[238,112,164,41,123],[294,94,126,27,152])
    if(!far){
      cast('steel',[103,151,167,23,136],[148,153,178,28,142],[188,145,179,21,147])
      turn('steel',[68,146,177],[243,153,160],11,9,10)
      turn('trim',[197,152,164],[244,153,160],6,6,10)
      turn('steel',[234,154,130],[244,153,173],13,13,12)
    }
  }
  drum('steel',pin,0,[[.156,.087],[.189,.093],[.206,.079]])
  drum('steel',pin,0,[[.078,.137],[.107,.146],[.121,.135],[.129,.132]])
  ring('armor',pin,0,[[.073,.105],[.081,.129],[.125,.133],[.141,.119],[.142,.101]])
  drum('recess',pin,0,[[.116,.093],[.135,.097]])
  drum('steel',pin,0,[[.123,.123],[.135,.131],[.173,.109],[.187,.098]])
  drum('steel',pin,0,[[.013,.068],[.028,.079],[.072,.083]])
  if(!far){
    ring('recess',pin,0,[[.095,.179],[.112,.179],[.103,.187],[.091,.187]])
    for(let j=0;j<6;j++){
      const start=j*Math.PI/3
      ring('armor',pin,0,[[.096,.146],[.128,.143],[.113,.176],[.103,.181]],1,start+.04,start+.986,7)
    }
    cast('steel',[-404,153,179,84],[-331,169,214,111],[-274,170,216,107],[-248,163,221,88])
    cast('armor',[-386,165,192,58],[-313,180,227,91],[-258,172,231,77])
    cassette(t,1,-298,230,0,64,5,.09)
    cast('steel',[-211,242,263,32],[-165,264,279,38],[-107,277,293,47],[-76,242,279,33])
    cast('armor',[-194,251,271,31],[-152,261,283,29],[-115,271,293,29],[-91,260,288,29])
    turn('steel',[-179,275,-27],[-179,275,27],5,5,10)
    turn('steel',[-14,197,0],[-68,259,0],6,5,10)
    for(let j=0;j<18;j++){
      const a=j*Math.PI/9
      bolt(196+103*Math.cos(a)/aspect,182,103*Math.sin(a),4)
    }
    for(let j=-2;j<=2;j++){
      const z=34*j
      turn('steel',[327,78,z],[342,79,z],9,8,10)
      turn('trim',[341,79,z],[344,79,z],4,4,8)
    }
  }
  for(const s of [-1,1]){
    const {cast,turn,sheet,pipe}=yard(t,s,far)
    cast('steel',[-395,125,162,41,102],[-352,159,188,72,127],
      [-229,164,191,54,143],[-108,158,192,59,134],[11,111,159,66,151])
    sheet('armor',18,[-186,125,219,203,191],[-44,129,242,192,184],[44,177,251,162,153])
    turn('steel',[29,121,159],[255,92,194],16,11,14)
    turn('steel',[15,105,211],[71,104,112],17,16,14)
    cast('steel',[74,86,114,33,194],[125,67,103,42,194],[309,71,94,34,205])
    cast('armor',[-410,123,164,21,119],[-351,171,208,54,107],[-273,169,221,44,111],[-251,171,219,35,113])
    if(far)continue
    turn('steel',[-331,191,151],[-181,208,143],11,10,12)
    turn('steel',[-157,206,114],[-156,249,119],17,14,15)
    turn('trim',[-155,246,119],[-157,272,119],8,7,13)
    turn('trim',[108,111,169],[194,99,185],13,12,13)
    turn('steel',[237,95,191],[241,95,218],17,21,13)
    turn('steel',[-47,213,88],[-88,263,91],7,6,9)
    turn('steel',[-146,181,105],[-152,263,102],7,6,9)
    turn('light',[-9,181,54],[-4,181,54],5,4,10)
    pipe(5,[-421,139,82],[-321,176,86],[-288,187,117],[-245,189,161],[-171,189,161])
    pipe(4,[19,150,155],[57,109,137],[212,79,161],[273,78,163])
    t.grille(-.081,.192,.166,.063,.046,s)
    pilothouse(t,s)
  }
}

function cradle(far:boolean){
  const {tools,finish}=makeShell(far)
  const {drum,ring}=shipTools(tools,far,1)
  // A short retaining flange keys into the slewing ring under the
  // cheek plates. The open fore arc lets the barrel pass below deck.
  drum('steel',0,0,[[-.112,.077],[-.091,.096],[-.083,.091],[-.072,.079]])
  if(!far){
    const {turn}=crawler(tools,false,1,1,1)
    for(let i=2;i<=18;i++){
      const t=i*Math.PI/10,x=Math.cos(t)*88,z=Math.sin(t)*88
      turn('steel',[x,-87,z],[x,-77,z],5,4,8)
    }
  }
  ring('armor',0,0,[[.058,-.068],[.083,-.043],[.107,-.048],[.108,-.065],[.074,-.084]],1,.77,Math.PI*2-.77)
  for(const s of [-1,1]){
    const {cast,turn}=crawler(tools,far,s,1,1)
    cast('steel',[-102,-49,11,17,56],[-55,-69,34,25,83],
      [-11,-54,53,26,98],[47,-36,31,15,92])
    cast('armor',[-77,-13,29,14,89],[-43,-34,51,17,103],
      [12,-37,45,22,107],[53,-13,13,14,98])
    turn('steel',[0,0,46],[0,0,132],32,31,far?10:24)
    if(far)continue
    turn('trim',[0,0,132],[0,0,135],26,24,20)
    turn('steel',[0,0,134],[0,0,139],17,18,12)
    turn('brass',[0,0,139],[0,0,141],8,7,8)
    turn('steel',[-86,-41,47],[-24,-25,103],13,11,14)
  }
  return finish()
}

export function monitor(design:Design,team:0|1,far:boolean,L:number,W:number,S:number,seed:number,
    mods:ModuleDef[],slots:number[],shot:(m:ModuleDef)=>Turret['shot'],
    shadow:(l:number,w:number,base?:T.Group)=>T.Mesh,scale:number):Unit3D{
  const root=new T.Group(),body=new T.Group(),turrets:Turret[]=[]
  root.name='foundry'
  root.add(body)
  let tris=0
  function bake(key:string,source:T.Group,parent:T.Group,x=W,y=W,z=W){
    const m=cast(source,team,far,key,team?0x897867:0x747e83)
    if(!m)return
    m.name=key
    m.scale.set(x,y,z)
    parent.add(m)
    tris+=m.geometry.index!.count/3
  }
  const hull=makeShell(far),guards=makeShell(far)
  const gimbals:T.Group[]=[]
  const heave=flotation*W
  body.position.y=heave
  for(const s of [-1,1]){
    for(const pad of monitorPads){
      wishbone(hull.tools,s,pad,far)
      // A named, lower-detail drive replaces the near one in the live
      // batch. Baking it into the hull would draw a second, fixed pad.
      const engine=makeShell(far),pivot=new T.Group()
      pivot.name='vector'
      pivot.position.set(pad.x*L,(pad.y-flotation+.043)*W,s*pad.z*W)
      body.add(pivot)
      repulsor(engine.tools,pad.r,far)
      bake('repulsor'+gimbals.length,engine.finish(),pivot)
      gimbals.push(pivot)
    }
    sponson(guards.tools,s,far,!!design.mounts[s>0?2:1])
  }
  deck(hull.tools,far)
  root.add(shadow(L,W))
  // A dropped outer deck leaves the forward bearing clear over the
  // pressure hoods without moving the pilot house or the lift pods.
  const tub=hull.finish(),sills=guards.finish()
  sills.position.y=-.039
  monitorBus(tub,far,[!!design.mounts[1],!!design.mounts[2]],sills)
  tub.add(sills)
  bake('hull',tub,body,L,W*.836,W)
  for(const [i,m] of mods.entries()){
    const slot=slots[i],yaw=new T.Group(),pitch=new T.Group(),recoil=new T.Group()
    body.add(yaw)
    yaw.add(pitch)
    pitch.add(recoil)
    const gun:Turret={yaw,pitch,recoil,heat:0,feed:0,charge:0,spinV:0,idleSpin:0,
      shot:shot(m),fixed:slot!==0,rate:m.cooldown??1,r:W*.065,tris:0,muzzles:[]}
    turrets.push(gun)
    if(slot!==0){
      yaw.position.set(-.19*L,.216*W,slot===1?-.32*W:.32*W)
      continue
    }
    const start=tris
    yaw.position.set(pin*L,.245*W,0)
    gun.sweep=[-1.92,1.92]
    // The cam allows a deeper shot between the bows. Traverse stops
    // before the receiver reaches the bridge and aft service bays.
    gun.depression=c=>.181+.259*T.MathUtils.smoothstep(c,.425,.971)
    gun.elevation=()=>1.24
    bake('bearing'+i,cradle(far),yaw)
    const width=.223,length=m.id==='plasmaorb'?.34:.371
    const arm=buildGun(m.id,seed,far,design.chassis,1,length/width)
    fitGun(gun,i,arm,bake,length*W,width*W,design.chassis)
    gun.tris=tris-start
  }
  return {root,body,design,team,turrets,L,W,S,flying:false,radius:Math.max(L,W)*.62,tris,
    animate(time){
      body.position.y=heave+.029*Math.sin(time*2.36)/scale
      body.rotation.x=.012*Math.sin(time*1.73)
      const pitch=Math.sin(1.85*time)*.109,roll=Math.sin(2.29*time)*.074
      for(let i=0;i<gimbals.length;i++){
        const axis=gimbals[i].rotation
        axis.z=(i%2?pitch:-pitch)+(i<2?roll:-roll)*.36
        axis.x=(i<2?-roll:roll)
      }
    }}
}
