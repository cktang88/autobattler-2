import * as T from 'three'
import type {Point} from './hulls.ts'
import {projectorWorks,receiver,type Projector} from './projectorWorks.ts'

type Part=ReturnType<Projector['section']>
const spacing=102, tau=Math.PI*2

// Ring centres measured about the discharge axis, in thousandths of
// an installation width. The same points define the metal and the
// markers, including the XZ contact plane on the upright installation.
function contacts(n:number){
  return Array.from({length:n},(_,i)=>{
    const angle=tau*i/n
    return {angle:Math.PI*.5-angle,y:spacing*Math.sin(angle),z:spacing*Math.cos(angle)}
  })
}

// Tapered copper bus inside a stack of shed insulators. The conducting
// stud never moves with the charging arms. It is rigid with the slide.
function pole(m:Part,y:number,z:number,a:number,core:boolean,far:boolean){
  const r=core?57:46, d=core?42:33
  // A press-fit tungsten button carries the actual strike. The arc
  // starts at this metal face, never on the corona behind its seat.
  m.turn('machined',y,z,[[970,8],[989,8],[992,11],[996,11],[1000,7],[1000,0]],far?17:22)
  if(far){
    m.turn('blued',y,z,[[341,r],[665,r-6],[864,d],[933,d-9]],18)
    m.turn('copper',y,z,[[791,d-8],[802,d+3],[831,d+3],[838,d-8]],16)
    m.turn('trim',y,z,[[893,d-11],[911,d],[936,d],[945,d-7]],17)
    m.turn('blued',y,z,[[932,d-7],[971,d-9],[986,15],[986,8]],15)
    return
  }
  // The root joint and the stem are separate castings. A split ring
  // retains the ceramic cartridge so the entire post can be serviced.
  m.turn('recess',y,z,[[282,r+1],[414,r],[541,r-15],[782,d-9],[913,d-15]],27)
  m.turn('copper',y,z,[[387,r-8],[398,r+3],[436,r+3],[451,r-6]],23)
  m.band('steel',y,z,401,433,r+8,3,24)
  m.turn('ceramic',y,z,[[428,r-9],[479,r-12],[739,d-9],[813,d-15]],23)
  const n=core?5:4
  for(let j=0;j<n;j++){
    const t=j/n,x=466+t*295,h=r+4-14*t
    const w=core?31:36
    m.turn('ceramic',y,z,[[x,h-18],[x+9,h-17],[x+14,h-2],[x+19,h],
      [x+24,h-1],[x+w,h-18]],18)
    if(j===1||j===n-1)m.turn('trim',y,z,[[x+14,h-1],[x+17,h+1],[x+21,h+1]],18)
  }
  // Bare interruption in the jacket just behind the flash shield.
  // Only the inner arc is bright, leaving a dark rim in silhouette.
  m.turn('copper',y,z,[[735,d-14],[749,d-3],[767,d-3],[771,d-11],
    [805,d-9],[814,d+1],[837,d-2],[845,d-9]],21)
  m.turn('glass',y,z,[[777,d-9],[779,d-7],[788,d-7],[789,d-9]],18).userData.excited=core?0xad6818:0x3e6cb1
  m.turn('titanium',y,z,[[819,d-8],[831,d+3],[857,d+3],[864,d],[883,d],
    [891,d-8],[904,d-12]],28)
  m.turn('carbide',y,z,[[888,d-11],[892,d-4],[939,d-3],[947,d-6]],23)
  m.band('machined',y,z,898,916,d+2,3,24)
  // The core gets three broad collector fingers per terminal while
  // the lighter tower has a narrow, continuous flared corona guard.
  const h=core?24:20
  m.turn('blued',y,z,[[927,d-7],[934,d],[952,d],[965,d-8],[972,h],[974,h-2],
    [974,7]],24)
  m.turn('carbide',y,z,[[973,h-3],[987,15],[987,14],[978,14],[978,8]],20)
  m.turn('glass',y,z,[[977,14],[982,13],[983,11],[978,8]],19).userData.excited=core?0xea9230:0x5796ff
  if(core){
    for(let k=0;k<3;k++){
      m.casing('copper',y,z,a+tau*k/3,1.74,[[966,22],[984,14],[990,15],
        [989,19],[977,25],[971,25]],2,6)
    }
  }else{
    m.turn('copper',y,z,[[969,h-2],[974,h+2],[982,h],[987,17],[987,15]],20)
  }
  // Each conducting insert has its own recessed collet nut and
  // castellated retention lugs. Leave the full end of the stud clear.
  for(let j=0;j<5;j++){
    const angle=a+tau*j/5
    m.casing('titanium',y,z,angle,.74,[[939,d-5],[961,d-8],[967,d-3],
      [954,d+3],[944,d+4]],4,5)
    const c=Math.cos(angle),s=Math.sin(angle)
    m.rod('machined',[947,y+c*(d+1),z+s*(d+1)],
      [949,y+c*(d+6),z+s*(d+6)],4,4,6)
  }
  // A divided tungsten mask rises around the outside of each tip.
  for(const q of [-.57,.57]){
    m.casing('steel',y,z,a+q,1.02,[[871,d-4],[946,d-3],[967,d+2],
      [945,d+8],[909,d+9],[869,d+2]],5*q,5)
    m.casing('trim',y,z,a+q,.89,[[909,d+7],[916,d+7],[917,d+11],[907,d+11]],4*q,5)
  }
}

// Travelling arrestors pull out and aft on telescopic guides while a
// shot builds. Keep both the actuator and the emitting contacts on the
// same recoil frame. Step 5 drives the existing packed mechanism shader.
function arrestor(rig:Projector,m:Part,a:number,core:boolean,vertical:boolean){
  const {slide,far,section}=rig
  const c=Math.cos(a),s=Math.sin(a)
  const f=(x:number,r:number,u=0):Point=>[x,r*c-u*s,r*s+u*c]
  const rise=core?.036:.031, pull=core?-.049:-.039
  const motion=vertical?[5,-c*rise,pull,s*rise]:[5,pull,c*rise,s*rise]
  const rail=far?m:section(slide,motion)
  const v=core?1.06:.73
  const length=core?889:822
  // A long rolled dorsal shield on the three-pole gun, a shorter
  // forked hood over each conductor on the four-pole installation.
  rail.casing('steel',0,0,a,v,[[387,145],[length-111,139],
    [length,141],[length-31,165],[604,183],[462,191],[387,179]],24,8)
  rail.casing('armor',0,0,a,v*.87,[[431,176],[674,163],[length-45,154],
    [length-101,177],[604,198],[477,202],[413,189]],-18,8)
  if(far)return
  rail.casing('recess',0,0,a,v*.55,[[480,194],[699,183],[672,197],
    [537,205],[473,202]],7,6)
  rail.casing('steel',0,0,a,v*.3,[[469,193],[747,171],[723,191],
    [598,207],[511,210],[476,203]],-7,5)
  rail.casing('armor',0,0,a,v*.53,[[length-132,164],[length-12,148],
    [length-43,169],[length-111,183]],-12,6)
  // The silver edge is the pressure seal, not a glowing barrel band.
  rail.rod('trim',f(524,204),f(704,191),4,3,8)
  for(const d of [-1,1]){
    const q=d*(core?56:38)
    m.rod('steel',f(312,144,q),f(461,161,q),16,15,13)
    m.rod('machined',f(428,157,q),f(585,177,q),8,7,12)
    rail.rod('steel',f(455,164,q),f(566,171,q),13,11,12)
    rail.rod('steel',f(471,165,q),f(476,183,q),11,11,10)
    rail.rod('trim',f(476,181,q),f(477,193,q),7,7,8)
    // Two guide lugs overlap the fixed rails throughout the stroke.
    rail.rod('steel',f(406,143,q),f(458,184,q),12,14,12)
    rail.rod('recess',f(456,186,q),f(461,189,q),6,7,9)
  }
  for(let j=0;j<5;j++){
    const u=508+j*26,h=211-Math.max(0,j-2)*2
    rail.rod('steel',f(u,h-5,-v*24),f(u+3,h-5,v*24),5,5,8)
  }
  // A pair of lateral shear links carries the moving shield. Their
  // outer cheeks cover the sliding guides and turn sharply inboard
  // before the uninsulated electrode. The gap between is the vent.
  for(const side of [-1,1]){
    const offset=side*v*.314
    rail.casing('steel',0,0,a+offset,v*.186,[[485,182],[707,174],[743,172],
      [717,182],[558,205],[506,206]],side*18,5)
    rail.casing('armor',0,0,a+offset,v*.117,[[502,198],[706,176],[681,193],
      [562,209],[534,211]],side*12,5)
    const z=side*v*49
    for(const x of [531,656]){
      const d=x===531?195:184
      rail.rod('steel',f(x,d-14,z),f(x,d+9,z),11,12,13)
      rail.rod('recess',f(x,d+8,z),f(x,d+13,z),9,8,13)
      rail.rod('trim',f(x,d+12,z),f(x,d+16,z),5,4,6)
    }
    // A polished expansion bend terminates in a keyed clamp beneath
    // the contact shroud. It stays on the live slide as the arm lifts.
    const w=side*(core?35:29)
    m.conduit('trim',4.5,[f(678,143,w),f(713,151,w),f(804,146,w),
      f(847,144,w),f(889,123,w*.91)],9)
    m.rod('steel',f(847,129,w*.86),f(883,125,w*.93),9,10,12)
    m.rod('copper',f(850,140,w),f(862,135,w),7,7,11)
    m.rod('steel',f(716,133,w),f(721,156,w),8,7,11)
  }
  // Buried light leak under the moving rail. The front tips remain
  // the only hot points visible from the receiving end.
  rail.rod('trim',f(651,189,-v*31),f(720,181,-v*31),4,3,9)
  rail.seal()
}

function manifold(rig:Projector,core:boolean) {
  const {section,gun,far}=rig
  const m=section(gun)
  const w=core?146:153
  if(far){
    m.stock('steel',[[-329,-71,57,105],[-197,-153,153,w],[39,-136,137,w+13],[316,-93,106,143]],.25)
    m.stock('armor',[[-286,59,119,103],[-81,114,179,109],[121,73,155,103],[241,86,124,66]],.27)
    m.rod('steel',[0,0,-195],[0,0,195],96,96,9)
  }else receiver(rig,core?'fork':'tower')
  // The crown has a solid current collector, not a second set of
  // tubes behind the contacts. The articulated arms run along it.
  m.turn('steel',0,0,[[69,122],[155,159],[248,163],[374,145],[441,124]],far?24:36)
  m.turn('recess',0,0,[[136,151],[178,161],[219,161],[437,121]],far?20:34)
  m.turn('brass',0,0,[[213,158],[217,171],[233,171],[241,158]],far?18:36)
  m.stock('steel',[[-31,102,156,53],[33,119,181,81],[147,138,196,67],[314,102,157,51]],.25)
  m.stock('armor',[[33,151,183,76],[111,138,214,61],[253,127,191,53],[338,97,143,34]],.29)
  for(const sign of [-1,1]){
    const q=m.sides(sign)
    q.stock('armor',[[-64,-67,111,34,138],[1,-79,153,49,142],[123,-105,123,56,139],
      [241,-99,112,39,153],[346,-54,63,33,144]],.29)
    q.stock('steel',[[-108,-101,-53,34,126],[96,-166,-73,58,117],
      [271,-127,-57,44,132],[371,-79,-42,24,139]],.27)
    q.stock('team',[[73,113,139,34,125],[112,99,132,37,136],[149,97,124,33,141]],.21)
    if(far)continue
    // Two oil-filled disconnects sit one above the other with the
    // return cables protected by the bottom of the trunnion casting.
    q.panel('steel',177,17,[[61,-66],[152,-89],[264,-57],[308,22],
      [253,66],[125,91],[63,33]])
    q.panel('recess',192,8,[[94,-42],[128,-66],[244,-48],[279,-5],[243,53],[108,63]])
    for(const [x,y] of [[135,21],[176,-32]]){
      q.rod('brass',[x,y,194],[x,y,202],24,22,18)
      q.rod('steel',[x,y,201],[x,y,213],18,17,12)
      q.rod('trim',[x,y,210],[x,y,216],9,8,7)
    }
    for(let j=0;j<5;j++){
      const x=197+j*12
      q.rod('steel',[x,-18,201],[x+13,39,201],5,5,8)
    }
    m.conduit('rubber',11,[[-143,-78,sign*162],[-39,-135,sign*171],[84,-159,sign*144],
      [199,-142,sign*161],[307,-101,sign*163],[347,-91,sign*128]])
    m.conduit('trim',6,[[-75,-123,sign*111],[89,-165,sign*133],
      [201,-156,sign*144],[309,-116,sign*149],[394,-64,sign*121]])
    q.rod('steel',[133,-153,151],[152,-142,153],17,17,11)
    q.rod('steel',[237,-134,168],[248,-131,165],15,15,11)
  }
  if(!far){
    m.stock('composite',[[86,188,213,37],[159,177,214,41],[253,157,193,26]],.16)
    for(let j=0;j<7;j++){
      const x=118+j*17,y=217-j*3
      m.rod('steel',[x,y-3,-37],[x+2,y-7,37],7,7,10)
    }
    m.band('trim',0,0,251,266,165,3,34)
    m.band('steel',0,0,262,309,161,4,34)
  }
  m.seal()
}

// Return conductors run in the gaps between the live post jackets.
// A three-pole Tempest has an exposed lower bridge. On the four-pole
// tower, the four thicker braids terminate at a square collector.
function returns(rig:Projector,m:Part,a:number,core:boolean) {
  const r=core?144:154
  const c=Math.cos(a),s=Math.sin(a)
  const f=(x:number,d:number,u=0):Point=>[x,c*d-u*s,s*d+u*c]
  m.rod('steel',f(252,r-9),f(564,r-12),19,16,rig.far?5:15)
  m.rod('copper',f(433,r+1),f(726,r-42),10,7,rig.far?5:13)
  // Bridge the gap to both adjacent ceramic stacks. The braid and
  // its bare conductor seat in a split insulated saddle at the knee.
  const span=core?1.54:1.08
  m.casing('steel',0,0,a,span,[[692,90],[709,78],[733,82],[733,104],[716,108]],0,10)
  if(rig.far)return
  m.casing('brass',0,0,a,span*.96,[[709,96],[713,106],[719,109],[721,103]],0,10)
  m.rod('steel',f(672,r-28),f(725,98),15,18,15)
  if(core){
    // Longitudinal cover with a scalloped front return. The open
    // sides leave the conductor and split collars visible as it turns.
    m.casing('steel',0,0,a,.51,[[534,134],[688,103],[737,99],[713,119],
      [641,140],[552,159]],-18,8)
    m.casing('armor',0,0,a,.38,[[573,147],[652,131],[692,123],
      [639,147],[568,162]],-15,7)
    for(const d of [-1,1]){
      m.rod('steel',f(671,109,24*d),f(680,143,24*d),12,13,11)
      m.rod('trim',f(680,141,24*d),f(681,146,24*d),7,6,7)
    }
  }
  m.conduit('rubber',11,[f(286,r-5),f(344,r+31),f(486,r+24),f(644,r-11),f(724,r-42)])
  m.conduit('trim',6,[f(289,r-11,24),f(345,r+25,18),f(486,r+22,17),f(648,r-18,13),f(721,r-43,7)])
  for(const [x,h] of [[373,r+29],[511,r+18],[623,r-9]]){
    m.rod('steel',f(x,h-24),f(x,h),12,13,11)
    m.rod('steel',f(x,h,-12),f(x,h,20),12,12,12)
    m.rod('trim',f(x,h,19),f(x,h,25),8,7,8)
  }
  m.casing('steel',0,0,a,.29,[[278,r-11],[479,r-23],[437,r+19],
    [379,r+32],[309,r+21]],9,5)
  m.casing('armor',0,0,a,.234,[[257,r+1],[355,r+35],[443,r+12],
    [393,r+39],[331,r+39],[273,r+26]],6,5)
}

function contactSet(rig:Projector,core:boolean,vertical:boolean){
  const {gun,slide,section,terminal}=rig
  const count=core?3:4
  if(!core&&!vertical){
    terminal(0,0)
    gun.userData.electrodes=contacts(count).map(({y,z})=>[y*.001,z*.001])
  }
  const m=section(slide)
  m.turn('composite',0,0,[[241,119],[393,145],[521,82],[616,48],[682,34],[693,0]],rig.far?20:33)
  if(!rig.far){
    m.band('steel',0,0,423,447,116,3,32)
    m.band('brass',0,0,598,617,52,3,24)
  }
  for(const {angle,y,z} of contacts(count)){
    if(core)terminal(y,z)
    pole(m,y,z,angle,core,rig.far)
    arrestor(rig,m,angle,core,vertical)
    returns(rig,m,angle+Math.PI/count,core)
  }
  m.seal()
}

export function stormProjector(far:boolean,core:boolean){
  const rig=projectorWorks(far)
  rig.gun.name=core?'stormcore':'stormtower'
  manifold(rig,core)
  contactSet(rig,core,false)
  return rig.gun
}

// Monolith carries the current collector vertically on its arm. The
// lower contact shoe engages the wrist at 0.266 vehicle widths. All
// four live terminals are in the crown plane, not at the pitch axle.
export function stormCrown(far:boolean,scale:number) {
  const rig=projectorWorks(far)
  const {gun:tower,section,slide}=rig
  const base=section(tower)
  base.turn('steel',0,0,[[161,121],[176,166],[211,184],[258,176],[306,159],[353,154]],42)
  base.turn('recess',0,0,[[219,178],[225,189],[259,189],[271,177]],37)
  base.turn('armor',0,0,[[254,153],[275,188],[331,194],[381,165],[441,119]],37)
  base.turn('steel',0,0,[[372,144],[403,167],[451,174],[471,162],[544,114]],36)
  base.turn('brass',0,0,[[438,161],[445,176],[461,174],[471,157]],34)
  if(!far){
    base.band('steel',0,0,191,211,189,3,43)
    base.band('trim',0,0,244,253,192,2,41)
    base.band('recess',0,0,301,326,196,3,40)
    base.band('trim',0,0,313,318,197,2,40)
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,y=Math.cos(a),z=Math.sin(a)
      base.rod('steel',[198,y*173,z*173],[213,y*173,z*173],9,11,9)
      base.rod('trim',[205,y*173,z*173],[220,y*173,z*173],6,5,8)
    }
  }
  for(const {angle} of contacts(4)){
    // Arched approach to the heat shield. The two inboard service
    // loops carry current to separate sliding brushes at the neck.
    const c=Math.cos(angle),s=Math.sin(angle)
    const f=(x:number,r:number,u=0):Point=>[x,r*c-u*s,r*s+u*c]
    base.casing('steel',0,0,angle,1.119,[[193,154],[467,137],[572,116],
      [501,163],[354,196],[251,203],[194,183]],18,7)
    base.casing('armor',0,0,angle,.886,[[217,173],[297,178],[482,154],
      [408,193],[325,211],[235,203]],17,8)
    if(far)continue
    base.casing('recess',0,0,angle,.601,[[241,198],[328,201],[389,184],
      [361,207],[299,215],[247,212]],9,6)
    base.casing('armor',0,0,angle,.441,[[253,209],[338,203],[325,215],[267,219]],9,5)
    base.rod('trim',f(297,209),f(297,223),13,11,12)
    base.rod('steel',f(297,220),f(297,226),7,7,7)
    for(const sign of [-1,1]){
      const d=47*sign
      base.rod('steel',f(331,192,d),f(464,166,d),18,16,14)
      base.rod('trim',f(439,171,d),f(541,143,d*.84),11,11,13)
      base.rod('steel',f(405,179,d),f(427,171,d),21,22,15)
      base.conduit('rubber',9,[f(267,177,d*1.6),f(322,204,d*1.4),
        f(388,184,d*1.5),f(439,167,d*1.66),f(502,141,d*1.7)])
      base.rod('steel',f(344,198,d*1.36),f(347,152,d*1.41),13,11,11)
    }
  }
  base.seal()
  contactSet(rig,false,true)
  tower.rotation.z=Math.PI*.5
  slide.position.x=.07
  const electrodes=contacts(4).map(({y,z})=>new T.Vector3(-y,0,z).multiplyScalar(.001*scale))
  return {tower,electrodes,height:1.07*scale}
}
