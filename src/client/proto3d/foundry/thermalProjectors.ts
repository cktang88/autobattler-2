import * as T from 'three'
import {makeShell,type Point,type Surface} from './hulls.ts'
import {millShell} from './bipedShell.ts'
import {projectorWorks} from './projectorWorks.ts'

// Work on the actual trunnion and bore axes. Axial coordinates cover one
// gun length, transverse coordinates one bearing unit, both in thousandths.
function mill(far:boolean){
  const {tools,finish}=makeShell(far)
  const {sides}=millShell(tools,far)
  const die=sides()
  // A machined segment of a ring, open at the ends. Leave a clear centre
  // even on a distant gun. The lips carry highlights around the bore.
  function shoe(tag:Surface,a:number,b:number,inside:number,outside:number,center:number,span:number,taper=1){
    const n=far?2:Math.ceil(span*8)
    const edge=far?0:Math.min(4,(b-a)*.14,(outside-inside)*.24)
    // Loft around the ring, not along the shaft. The closure faces
    // stay convex even across the wide split in the pressure guard.
    const section=[[a,inside],[b,inside*taper],[b,(outside-edge)*taper]]
    if(edge)section.push([b-edge,outside*taper],[a+edge,outside])
    section.push([a,outside-edge])
    tools.shell(tag,Array.from({length:n+1},(_,j)=>{
      const angle=center+span*(j/n-.5)
      return section.map(([x,r])=>[x*.001,r*.001*Math.cos(angle),r*.001*Math.sin(angle)])
    }))
  }
  function pipe(tag:Surface,r:number,...p:Point[]){
    for(let i=1;i<p.length;i++)die.rod(tag,p[i-1],p[i],r,r,far?6:10)
  }
  return {...die,sides,shoe,pipe,finish}
}

type Mill=ReturnType<typeof mill>
function install(parent:T.Group,part:Mill,motion?:number[]){
  for(const obj of [...part.finish().children]){
    if(motion)obj.userData.machine=motion
    parent.add(obj)
  }
}

function assembly(name:string,bore:number,far:boolean){
  const {gun:root,slide,terminal,section}=projectorWorks(far)
  root.name=name
  root.userData.boreDiameter=bore*.001
  terminal(0,0)
  return {root,slide,head:section(slide)}
}

// The two capacitor cassettes leave the breech down the centreline.
// Their covers do not move with recoil. Behind the cross pins, the
// charging dogs follow the injector back into its jacket after a shot.
function inductionBreech(far:boolean,root:T.Group){
  const die=mill(far)
  const {lathe,stock,sides}=die
  const n=far?8:28
  lathe('steel',0,0,[[-342,74],[-308,118],[-176,144],[163,145],[282,116]],n)
  if(!far)lathe('recess',0,0,[[-346,61],[-339,88],[-322,92]],n)
  lathe('armor',0,0,[[-328,102],[-308,130],[-239,151],[-183,149]],n)
  stock('steel',[[-278,63,128,84],[-173,85,181,118],[99,103,175,119],[211,67,147,84]])
  stock('armor',[[-227,128,155,81],[-177,141,204,89],[23,145,199,77],[87,137,171,47]])
  if(!far){
    lathe('steel',0,0,[[-353,43],[-348,61],[-342,59]],24)
    lathe('brass',0,0,[[-350,61],[-345,73]],24)
    die.vent(-84,201,0,129,98)
    stock('steel',[[31,141,186,47],[81,137,211,59],[147,96,209,57],[172,89,168,48]])
    die.optic(164,181,0,26,'glass')
    for(let j=-1;j<=1;j++)die.rod('trim',[-349,18,j*19],[-355,18,j*19],5,5,6)
  }
  const dogs=mill(far)
  for(const sign of [-1,1]){
    const a=sides(sign)
    a.stock('steel',[[-287,-59,68,45,121],[-176,-116,111,61,159],
      [126,-103,121,63,172],[273,-76,87,38,141]],.37)
    a.stock('armor',[[-282,-23,53,43,134],[-203,-86,121,52,172],
      [-128,-94,137,42,184],[66,-88,132,51,182],[174,-51,92,45,176]],.29)
    a.stock('team',[[75,56,126,46,185],[123,54,113,46,181],[149,41,102,37,179]],.23)
    a.rod('recess',[0,0,190],[0,0,246],81,72,n)
    a.rod('steel',[0,0,221],[0,0,254],72,61,n)
    if(far)continue
    a.rod('trim',[0,0,255],[0,0,258],54,48,22)
    a.rod('steel',[0,0,256],[0,0,265],44,39,16)
    a.rod('recess',[0,0,263],[0,0,267],25,23,10)
    a.panel('composite',216,14,[[-224,-22],[-178,-59],[-89,-59],[-69,35],[-104,77],[-209,62]])
    for(let j=0;j<5;j++){
      const x=-198+j*21
      a.panel('steel',227,13,[[x,-32],[x+9,-32],[x+20,47],[x+9,48]],.04)
    }
    // Copper bus under a pair of removable covers. The corner elbows
    // meet the two plugs entering the fixed aft and forward carriers.
    const z=sign
    die.pipe('copper',9,[-239,53,193*z],[-208,84,212*z],[-78,93,222*z],
      [-44,94,192*z],[113,95,190*z],[188,71,176*z],[226,77,135*z])
    a.stock('steel',[[91,-107,8,24,201],[122,-117,36,29,204],[232,-51,64,21,181],[254,-32,41,14,164]])
    for(const [x,y,w] of [[-202,69,210],[-67,88,221],[121,83,191],[199,64,161]]){
      a.rod('steel',[x-7,y,w],[x+10,y+2,w+1],15,14,10)
    }
    for(const [x,y,w] of [[103,3,231],[129,-49,229],[-171,113,181],[42,128,183]]){
      a.rod('trim',[x,y-5,w],[x,y+7,w],6,6,6)
    }
    // Lift ears bolted across the two covers meet a common flashing
    // strip. A coolant channel passes underneath on the inner face.
    die.pipe('steel',8,[-185,165,107*sign],[-137,211,112*sign],[-25,210,111*sign],[17,167,115*sign])
    die.pipe('brass',6,[-141,162,78*sign],[-124,207,73*sign],[-9,208,71*sign],[48,199,47*sign])
    for(const x of [-177,3]){
      a.stock('steel',[[x-19,147,188,17,108],[x,143,194,18,105],[x+17,143,183,16,102]])
      a.rod('trim',[x,186,111],[x,197,111],7,6,6)
    }
    a.rod('trim',[127,-63,226],[243,-33,179],8,7)
    const d=dogs.sides(sign)
    d.stock('steel',[[129,-82,-21,23,195],[165,-77,-4,26,203],[202,-47,-1,19,193]])
    d.stock('trim',[[159,-50,-29,6,227],[191,-40,-25,6,215]],.1)
  }
  install(root,die)
  if(!far)install(root,dogs,[4,-.091,-.015,0])
}

// Concentric quenched conductors around a ceramic throat. The rotor runs
// inside the two side spars. Its outer copper sectors pass through the
// windows above and below the breech while the axial field builds.
export function siegeProjector(far:boolean){
  const {root,slide,head}=assembly('siegeplasma',138,far)
  inductionBreech(far,root)
  const die=mill(far), n=far?8:36
  const {lathe,shoe}=die
  lathe('steel',0,0,[[124,104],[227,129],[281,159],[326,151],[376,101],[822,81]],n)
  lathe('trim',0,0,[[271,158],[282,166],[298,165],[305,152]],n)
  if(!far){
    lathe('glass',0,0,[[337,114],[532,103],[689,98]],n)
    head.turn('glass',0,0,[[351,117],[365,119],[523,109],[599,105]],n).userData.excited=0x1b4d79
  }
  lathe('steel',0,0,[[536,111],[573,145],[613,143],[659,106],[768,98]],n)
  lathe('armor',0,0,[[628,106],[662,129],[741,119],[771,92]],n)
  lathe('blued',0,0,[[721,89],[801,81],[927,83],[949,104],[986,113],[1000,101],
    [1000,77],[984,71],[899,69]],n)
  lathe('carbide',0,0,[[886,72],[927,71],[938,69],[929,53]],n)
  // The refractory collar turns back into a dark throat. The induction
  // head is behind it, visible through the eight quench slots on charge.
  if(!far){
    head.turn('machined',0,0,[[928,52],[940,53],[947,47],[947,40],[934,37],[931,33]],34)
    head.turn('glass',0,0,[[927,41],[935,32],[934,15]],32).userData.excited=0x2674aa
    head.turn('carbide',0,0,[[928,13],[938,17],[942,13],[942,10],[933,8],[930,0]],24)
    const core=head.turn('glass',0,0,[[935,19],[941,14],[943,10],[945,6],[946,0]],24)
    core.userData.aperture=.019
    core.userData.excited=0x46bcff
    const shield=head.turn('titanium',0,0,[[968,69.4],[964,69.1],[952,68],[944,68]],33)
    shield.userData.excited=0x46bcff
    shield.userData.spill=[938,970]
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      shoe('ceramic',938,955,49,66,a,.49,1.033)
      shoe('steel',948,954,59,72,a,.25,.97)
      head.turn('glass',0,0,[[935,69],[941,58],[937,51]],4,a+.39,.31).userData.excited=0x23577f
    }
  }
  // The supports are continuous between the reaction mass and the
  // floating nose collar. Clearance under each rib admits the rotor.
  for(const s of [-1,1]){
    const a=die.sides(s)
    a.stock('steel',[[184,-67,83,38,142],[289,-82,102,47,179],[459,-78,87,31,208],
      [607,-68,75,36,172],[815,-51,59,24,135],[901,-27,29,21,101]],.37)
    a.stock('armor',[[231,3,85,42,173],[279,22,123,56,185],[376,33,119,43,204],
      [483,38,78,27,213],[523,28,55,16,204]],.33)
    a.stock('armor',[[559,-61,38,25,181],[624,-72,63,39,176],
      [765,-53,49,28,154],[836,-36,23,17,124]],.32)
    if(far)continue
    a.panel('recess',208,11,[[560,-24],[619,-54],[685,-41],[674,16],[633,33],[586,14]])
    // Articulated bypass and its grounded return follow the bridge over
    // the moving field drum. Keep both lines outside the rotor envelope.
    a.panel('recess',231,12,[[297,13],[326,-30],[448,-36],[486,-3],[431,39],[338,47]])
    a.rod('steel',[305,3,245],[386,-1,248],19,16,16)
    a.rod('trim',[368,0,248],[480,-4,242],10,10)
    a.rod('steel',[455,-2,243],[495,-4,238],15,14,16)
    a.rod('brass',[318,32,239],[434,25,239],6,6,10)
    for(const [x,y,w] of [[310,5,245],[479,-4,241],[294,82,237],[355,86,238],[607,-39,214],[661,-31,214]]){
      a.rod('steel',[x,y,w-14],[x,y,w+6],13,12,12)
      a.rod('trim',[x,y,w+3],[x,y,w+10],7,7,6)
    }
    for(const x of [318,377,455]){
      a.rod('steel',[x-4,3,248],[x+5,3,248],19,19)
    }
    a.rod('steel',[276,-91,151],[509,-82,170],23,18)
    a.rod('trim',[499,-82,170],[613,-67,166],11,10)
    a.rod('steel',[602,-68,166],[657,-48,158],17,13)
    die.pipe('steel',10,[296,114,185*s],[326,132,178*s],[413,114,183*s],
      [477,93,184*s],[573,89,154*s],[624,91,124*s],[698,90,84*s])
    for(const [x,y,z] of [[314,125,179],[453,102,184],[562,91,157],[616,89,128]]){
      a.rod('trim',[x-7,y+2,z+2],[x+7,y-1,z-1],14,14,10)
    }
    for(const x of [596,616,636,656]){
      a.rod('steel',[x,14,217],[x-6,-24,221],6,6,7)
    }
    a.rod('steel',[657,47,169],[784,39,139],11,10)
    a.rod('brass',[775,38,140],[866,23,109],7,6)
  }
  if(!far){
    for(const [x,r] of [[320,158],[548,128],[565,147],[608,145],[745,123],[773,98],[907,95]]){
      lathe('steel',0,0,[[x-6,r-6],[x-3,r],[x+5,r],[x+7,r-4]],28)
    }
    // Turn the return behind the quench port. A capped outer collar
    // across this section would close the injector in the close mesh.
    lathe('blued',0,0,[[923,83],[952,103],[955,112],[963,112],[965,108],[958,99],[923,80]],32)
    for(let i=0;i<5;i++){
      const x=801+i*19
      lathe(i===0 || i===4?'trim':'steel',0,0,[[x-4,83],[x,94],[x+7,94],[x+11,83]],28)
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      shoe('armor',867,965,96,118,a,.52,.95)
      shoe('steel',916,969,110,121,a,.23,.98)
      shoe('titanium',975,991,109,115,a,.322,.95)
      const y=Math.cos(a),z=Math.sin(a)
      die.rod('recess',[883,108*y,108*z],[883,121*y,121*z],10,10,10)
      die.rod('steel',[883,120*y,120*z],[883,125*y,125*z],6,6,6)
      // The quench ring steps around the inside return lip.
      shoe('copper',953,966,71,79,a,.463)
      die.rod('steel',[988,94*y,94*z],[999,94*y,94*z],7,6,12)
    }
    const rotor=mill(far), flywheel=new T.Group()
    flywheel.name='spin'
    for(let j=0;j<7;j++){
      const angle=j*Math.PI*2/7
      rotor.shoe('steel',337,534,120,154,angle,.708,.886)
      rotor.shoe('copper',356,407,151,159,angle,.654,.976)
      rotor.shoe('copper',424,495,143,152,angle,.654,.968)
      rotor.shoe('steel',359,517,141,162,angle+.223,.099,.914)
      rotor.shoe('steel',382,512,141,160,angle-.218,.086,.914)
      rotor.shoe('trim',414,422,145,157,angle,.697,.993)
      for(const x of [352,506]){
        const r=x===352?155:141,y=Math.cos(angle),z=Math.sin(angle)
        rotor.rod('steel',[x,(r-9)*y,(r-9)*z],[x,(r+7)*y,(r+7)*z],11,10,10)
        rotor.rod('trim',[x,(r+6)*y,(r+6)*z],[x,(r+11)*y,(r+11)*z],6,5,6)
      }
    }
    install(flywheel,rotor)
    slide.add(flywheel)
  }else lathe('steel',0,0,[[368,148],[473,141],[529,127]],n)
  for(const s of [-1,1]){
    const jaws=mill(far)
    const angle=s>0?0:Math.PI
    jaws.shoe('steel',532,619,126,172,angle,1.95,.969)
    jaws.shoe('armor',561,717,123,181,angle,1.214,.789)
    if(!far){
      jaws.shoe('trim',551,572,166,179,angle,1.841,.986)
      jaws.shoe('copper',588,707,129,177,angle,.128,.813)
      for(const sign of [-1,1]){
        jaws.shoe('steel',609,739,132,173,angle+sign*.59,.19,.761)
        jaws.shoe('ceramic',614,704,157,175,angle+sign*.73,.084,.804)
        const t=angle+sign*.32,y=Math.cos(t),z=Math.sin(t)
        jaws.shoe('recess',576,688,141,184,t,.247,.835)
        jaws.rod('steel',[579,184*y,184*z],[625,173*y,173*z],14,12)
        jaws.rod('trim',[620,174*y,174*z],[685,159*y,159*z],7,7)
        jaws.rod('steel',[677,160*y,160*z],[710,144*y,144*z],12,9)
      }
    }
    install(slide,jaws,far?undefined:[5,.052,.035*s,0])
  }
  install(slide,die)
  return root
}

// Coaxial variable-flow head. Both pumps stay with the trunnion. The
// short mixing throat slides independently of the return manifolds.
export function infernoProjector(far:boolean){
  const {root,slide,head}=assembly('inferno',151,far)
  const base=mill(far), nozzle=mill(far)
  const {lathe,stock,sides}=base
  const n=far?8:32
  lathe('steel',0,0,[[-333,94],[-304,139],[-204,156],[124,158],[258,123],[353,111]],n)
  if(!far)lathe('recess',0,0,[[-351,83],[-327,111],[-308,107]],n)
  stock('armor',[[-298,52,126,91],[-202,51,165,134],[84,91,161,137],[243,64,133,114]],.34)
  if(!far)stock('steel',[[-263,-109,-55,96],[-183,-171,-96,121],[147,-174,-77,118],[295,-135,-49,83]])
  stock('armor',[[-201,-163,-91,103],[-134,-193,-108,139],[105,-197,-132,147],[212,-159,-104,114]])
  if(!far){
    lathe('steel',0,0,[[-356,52],[-352,79],[-335,89]],28)
    lathe('brass',0,0,[[-359,27],[-351,32]],20)
    lathe('rubber',0,0,[[-360,21],[-355,20]],16)
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4,y=60*Math.sin(a),z=60*Math.cos(a)
      base.rod('trim',[-355,y,z],[-363,y,z],6,5,6)
    }
    for(const x of [-129,-62,5,72]){
      stock('composite',[[x,-196,-183,78],[x+41,-197,-182,78]],0)
      for(let i=0;i<3;i++){
        const a=x+i*13
        stock('steel',[[a,-205,-190,72],[a+6,-202,-191,72]],0)
      }
    }
    // Two service handles flank the pressure inspection cap.
    for(const s of [-1,1]){
      base.pipe('steel',6,[-191,-154,83*s],[-163,-195,95*s],[-103,-204,95*s],[-77,-161,84*s])
    }
  }
  for(const s of [-1,1]){
    const a=sides(s)
    // Sealed stator at the rear, pump turbine, then a bright shaft
    // running into the check valve at the tapered end of the shroud.
    a.stock('steel',[[-295,-57,37,64,137],[-195,-108,98,78,169],
      [71,-117,114,84,171],[215,-106,82,69,175],[414,-97,49,48,167]],.34)
    a.lathe('steel',-23,183,[[-257,49],[-198,81],[225,84],[397,70],[488,54],[527,28]],n)
    if(!far){
      a.lathe('armor',-23,183,[[-234,63],[-207,87],[-102,94],[-71,84]],n)
      a.lathe('armor',-23,183,[[81,83],[119,99],[312,88],[361,73]],n)
      a.lathe('steel',-23,183,[[344,78],[372,79],[447,66],[509,41]],n)
    }
    a.stock('armor',[[13,27,102,88,167],[109,23,142,87,187],[272,22,137,79,184],
      [413,19,104,58,183],[457,16,69,45,169]],.27)
    a.stock('team',[[267,72,138,77,182],[305,67,130,72,181]],.23)
    a.rod('recess',[0,-18,205],[0,-18,278],97,86,n)
    a.rod('steel',[0,-18,254],[0,-18,292],76,68,n)
    a.rod('steel',[475,-23,192],[637,-19,77],27,18)
    if(far)continue
    a.rod('brass',[0,-18,290],[0,-18,299],53,50,20)
    a.rod('recess',[0,-18,298],[0,-18,308],36,32,18)
    a.rod('steel',[0,-18,306],[0,-18,317],22,20,8)
    for(let k=0;k<8;k++){
      const theta=k*Math.PI/4, x=61*Math.cos(theta), y=61*Math.sin(theta)-18
      a.rod('trim',[x,y,288],[x,y,296],5,5,6)
    }
    for(const [x,r] of [[-215,91],[-113,98],[97,102],[341,87],[391,83],[456,67],[499,48]]){
      a.lathe('steel',-23,183,[[x-8,r-5],[x-3,r],[x+8,r],[x+13,r-5]],20)
      if(x>0)a.lathe('trim',-23,183,[[x,r+1],[x+5,r+1]],20)
    }
    a.lathe('brass',-23,183,[[409,70],[417,76],[431,74],[436,67]],20)
    a.panel('steel',249,15,[[100,64],[137,32],[248,21],[290,44],[248,108],[129,113]])
    a.panel('recess',261,9,[[126,65],[147,52],[249,47],[230,92],[137,97]])
    for(let i=0;i<5;i++){
      const x=145+18*i
      a.panel('steel',268,11,[[x,59],[x+10,57],[x+4,90],[x-7,90]],.06)
    }
    a.panel('armor',215,22,[[-286,25],[-241,-67],[-119,-61],[-78,34],[-155,99],[-247,74]])
    a.stock('recess',[[-281,72,102,36,158],[-168,114,142,59,167],[-88,81,129,44,156]])
    // Braided return, crimped elbows and a smaller insulated pilot line.
    base.pipe('rubber',16,[-251,81,178*s],[-183,136,192*s],[-97,147,183*s],[34,135,189*s],
      [173,151,189*s],[264,142,189*s],[351,125,176*s],[437,82,136*s],[467,46,84*s])
    base.pipe('steel',10,[-258,-69,199*s],[-198,-117,188*s],[-109,-112,181*s],
      [-44,-151,162*s],[139,-151,163*s],[336,-123,175*s],[457,-65,166*s],[489,-14,157*s])
    base.pipe('brass',9,[389,88,192*s],[445,94,168*s],[521,87,122*s],
      [682,76,99*s],[736,31,102*s])
    a.rod('trim',[499,-24,173],[554,-23,124],20,17,16)
    a.rod('steel',[554,-23,125],[645,-21,88],22,20,18)
    a.rod('steel',[607,-21,108],[623,-21,98],30,29,16)
    for(const [x,y,z] of [[-161,142,191],[-77,144,184],[153,149,189],[327,129,181]]){
      a.rod('steel',[x-9,y,z],[x+9,y,z],21,21,12)
      a.rod('trim',[x-4,y,z],[x+2,y,z],23,23,10)
    }
    a.rod('steel',[247,-104,164],[354,-85,210],12,10)
    a.rod('steel',[192,-97,174],[182,-139,178],14,13,8)
    a.rod('trim',[183,-132,178],[178,-154,177],8,8,8)
    // Hot fuel recirculates into the stator through a check valve.
    // Its poppet throws forward when the projector is pressurised.
    a.panel('recess',256,13,[[123,-29],[143,-65],[274,-69],[322,-31],[264,9],[151,6]])
    a.rod('steel',[121,-24,271],[176,-24,271],25,24,14)
    a.rod('steel',[238,-24,270],[308,-24,263],26,16,16)
    a.rod('trim',[166,-24,271],[254,-24,271],13,12)
    const valve=mill(false),v=valve.sides(s)
    v.lathe('steel',-24,271,[[163,20],[170,27],[186,27],[195,17]],18)
    v.lathe('brass',-24,271,[[177,28],[183,28]],18)
    install(root,valve,[5,.052,0,0])
    base.pipe('steel',7,[327,-29,224*s],[293,-64,245*s],[216,-82,254*s],
      [19,-107,236*s],[-109,-96,237*s],[-156,-63,235*s])
    for(const [x,y,z] of [[274,-73,248],[175,-87,251],[-96,-98,237]]){
      a.rod('steel',[x+6,y+1,z+1],[x-6,y-1,z-1],12,12,10)
      a.rod('trim',[x,y-2,z+7],[x,y-2,z+16],6,6,6)
    }
    for(const [x,y] of [[-218,-17],[-153,43],[126,85],[226,69],[292,48]]){
      const z=x<0?237:266
      a.rod('steel',[x,y,z-11],[x,y,z+5],11,10,10)
      a.rod('trim',[x,y,z+2],[x,y,z+9],5,5,6)
    }
    for(let i=0;i<4;i++){
      const x=-222+i*22
      a.rod('steel',[x,57,228],[x+31,-34,237],8,10,8)
    }
    // The port opposite the return has a two-piece relief gland. The
    // bleed line dives behind the dispenser rather than into the bore.
    a.rod('steel',[387,-17,230],[387,-17,261],34,28,22)
    a.rod('brass',[387,-17,260],[387,-17,269],24,22,20)
    a.rod('recess',[387,-17,268],[387,-17,275],18,15,16)
    a.rod('machined',[387,-17,274],[387,-17,281],11,10,6)
    base.pipe('rubber',9,[387,-7,264*s],[397,29,247*s],[471,37,193*s],
      [518,31,163*s],[538,21,112*s])
    for(const [x,y,z] of [[389,8,257],[417,31,234],[482,37,189]]){
      a.rod('steel',[x-5,y-1,z+3],[x+5,y+1,z-3],13,13,10)
    }
  }
  install(root,base)
  const {lathe:cut,shoe}=nozzle
  cut('steel',0,0,[[213,109],[381,141],[433,115],[678,87],[769,78],[846,79]],n)
  if(!far)cut('trim',0,0,[[449,114],[506,111]],n)
  cut('steel',0,0,[[507,107],[526,135],[616,129],[665,110],[775,108]],n)
  cut('armor',0,0,[[549,133],[567,146],[648,131],[713,104]],n)
  if(!far)cut('recess',0,0,[[682,108],[762,103],[877,110]],n)
  cut('blued',0,0,[[785,89],[813,104],[874,133],[904,131],[968,144],
    [990,140],[1000,129],[1000,108],[981,97],[881,86]],n)
  cut('carbide',0,0,[[872,88],[939,97],[945,96],[931,83]],n)
  cut('brass',0,0,[[934,78],[958,87],[974,88],[978,81],[965,79],[938,72]],n)
  // Seat the atomizer inside the diverging nozzle. Turn the return
  // without seal faces so that the swirl passages have real depth.
  if(!far){
    head.turn('carbide',0,0,[[931,71],[942,72],[953,67],[942,64],[939,58]],32)
    head.turn('steel',0,0,[[939,36],[953,42],[960,38],[960,31],[950,28],[944,18]],32)
    head.turn('glass',0,0,[[938,66],[948,54],[943,36]],28).userData.excited=0xe65209
    head.turn('brass',0,0,[[944,24],[951,20],[954,14],[953,9],[946,8],[943,0]],24)
    for(let i=0;i<10;i++){
      const a=(i+.5)*Math.PI*.2
      head.casing('titanium',0,0,a,.41,[[942,39],[950,41],[958,65],[944,66]],10,4)
    }
    head.seal()
  }
  if(!far){
    for(const [x,r] of [[437,123],[488,118],[521,139],[616,141],[669,133],[782,116],[863,138]]){
      cut('steel',0,0,[[x-8,r-8],[x-4,r],[x+4,r],[x+7,r-5]],28)
    }
    cut('titanium',0,0,[[934,127],[957,140],[961,148],[969,148],[972,143],[965,136],[934,122]],32)
    for(let i=0;i<8;i++){
      const x=682+13*i,r=129-i*2
      cut('steel',0,0,[[x,97],[x+2,r],[x+7,r],[x+8,103]],24)
    }
    for(let i=0;i<10;i++){
      const angle=i*Math.PI*.2
      shoe('steel',838,945,119,146,angle,.38,1.07)
      shoe('trim',907,921,150,158,angle,.31)
      shoe('trim',951,971,84,92,angle,.202)
      const y=86*Math.cos(angle),z=86*Math.sin(angle)
      cut('steel',y,z,[[940,8],[953,8],[959,5]],9)
      // Recessed injector holes and bolted flash arrestors.
      cut('recess',y,z,[[957,4],[960,4]],8)
      const c=Math.cos(angle),s=Math.sin(angle)
      nozzle.rod('steel',[859,122*c,122*s],[891,151*c,151*s],12,10,10)
      nozzle.rod('trim',[891,146*c,146*s],[891,160*c,160*s],6,6,6)
      shoe('steel',919,968,140,154,angle,.111,.954)
    }
  }
  for(const s of [-1,1]){
    const a=nozzle.sides(s)
    // Twin pilot torches share the cross-feed below the main exit.
    // Their ends deliberately trail the main lip through the recoil.
    a.stock('steel',[[721,-122,-47,28,87],[795,-157,-89,33,106],[857,-154,-95,34,108],[938,-126,-84,22,103]])
    a.lathe('blued',-118,114,[[782,24],[916,32],[945,24],[957,21]],far?7:16)
    const z=114*s
    head.turn('titanium',-118,z,[[954,26],[967,25],[979,21],[980,15],[969,14],[957,14]],20)
    if(far)continue
    head.turn('copper',-118,z,[[960,14],[970,15],[972,12],[966,10]],18)
    head.turn('glass',-118,z,[[960,11],[965,9],[962,5]],16).userData.excited=0xff7515
    head.turn('machined',-118,z,[[957,5],[967,5],[970,3],[970,0]],14)
    a.lathe('brass',-118,114,[[897,30],[912,30]],16)
    a.lathe('recess',-118,114,[[819,28],[873,30]],18)
    for(const x of [825,847,869]){
      a.lathe('steel',-118,114,[[x-5,28],[x,35],[x+7,34],[x+10,29]],18)
    }
    nozzle.pipe('steel',6,[932,-128,129*s],[905,-133,148*s],[811,-127,150*s],
      [753,-102,140*s],[734,-52,101*s])
    nozzle.pipe('brass',9,[617,-77,104*s],[671,-109,117*s],[750,-117,121*s],[800,-118,114*s])
    for(const x of [642,707,779]){
      const y=x<650?-92:-116,z=x<650?108:119
      a.rod('steel',[x-5,y,z],[x+5,y,z],14,14,12)
    }
    // Split ceramic heat guards rise off the throat as flow increases.
    const guard=mill(false)
    guard.shoe('armor',717,842,117,147,s*1.29,.928,1.05)
    guard.shoe('steel',772,856,147,157,s*1.29,.486,1.09)
    guard.shoe('ceramic',826,844,152,169,s*1.29,.621)
    guard.rod('recess',[724,38,128*s],[785,50,151*s],20,18,16)
    guard.rod('trim',[751,43,148*s],[817,48,154*s],9,8,12)
    guard.rod('steel',[796,47,154*s],[839,49,158*s],15,15,12)
    for(const x of [794,812,830]){
      guard.rod('steel',[x,-3,148*s],[x+3,23,159*s],6,8,10)
    }
    install(slide,guard,[5,.028,.009,.024*s])
  }
  install(slide,nozzle)
  return root
}
