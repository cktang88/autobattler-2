import {Group,Object3D} from 'three'
import type {Turret} from '../weapons3d.ts'
import {trackedBeds} from '../../../shared/mountgeo.ts'
import {makeShell,type Point} from './hulls.ts'
import type {Tooling} from './platforms.ts'
import {coachwork} from './coachwork.ts'
import {drillHead,hammerHead,grapple,turning} from './breakers.ts'

type Cast=(key:string,part:Group,parent:Group)=>void
const sides=[-1,1],up:Point=[0,1,0],out:Point=[0,0,1],face:Point=[1,0,0]
const mount=trackedBeds.crab

// Native rig dimensions. The tool pin is shared with the simulator.
// The two jacks flank the cutter so the entire working length is visible
// through the open well, even when the telescopic drive is at its stop.
export function breachTool(id:string,t:Turret,index:number,far:boolean,L:number,W:number,bake:Cast) {
  const {pitch,recoil,yaw}=t
  const lead=mount.toolLead*mount.beam*W
  yaw.position.set(mount.ring*L,.285,0)
  pitch.position.set(lead,.027,0)
  t.cutterDip=pitch.rotation.z=-.194
  t.fixed=true
  t.thrust=id==='hammer'?.672:.481
  t.r=.24
  t.ramLimit=id==='hammer'?.927:.66

  const cross=makeShell(far),guides=makeShell(far),piston=makeShell(far),head=makeShell(far)
  trunnions(cross.tools,lead,far)
  feed(guides.tools,piston.tools,head.tools,far)
  sight(guides.tools,far)
  for(const side of sides)jack(guides.tools,piston.tools,head.tools,side,far)
  bake('bearing'+index,cross.finish(),yaw)
  t.second=new Group()
  pitch.add(t.second)
  bake(index+'receiver',guides.finish(),pitch)
  bake(index+'second',piston.finish(),t.second)
  const tip=new Object3D()
  if(id==='claw')grapple(head.tools,t,tip,index,far,bake)
  else if(id==='drill')drillHead(head.tools,t,tip,index,far,bake)
  else hammerHead(head.tools,t,tip,index,far,bake)
  // The two hydraulic stages share the gun recoil clock. Keep the
  // crown-heat shader off the cold wear shoes and their guide rails.
  const sled=head.finish()
  sled.userData.crownResponse=0
  bake(index+'slide',sled,recoil)
  recoil.add(tip)
  t.muzzles.push(tip)
}

// Oil supply from the chassis terminates at the fixed side of the two
// hollow pins. The sleeve on the far side of each pin moves with pitch.
function trunnions(h:Tooling,lead:number,far:boolean){
  const {rod,fixing}=coachwork(h,far)
  const n=far?8:24
  for(const s of sides){
    h.loft('steel',[[-.146,-.127,.048,.062,.363],[-.086,-.155,.117,.072,.378],
      [-.013,-.114,.126,.077,.374],[.056,-.091,.056,.066,.352]],s)
    rod('steel',[lead,.027,.232],[lead,.027,.431],.096,s,n)
    if(far)continue
    rod('recess',[lead,.027,.426],[lead,.027,.439],.083,s,n)
    rod('steel',[lead,.027,.438],[lead,.027,.451],.071,s,n)
    rod('trim',[lead,.027,.451],[lead,.027,.457],.038,s,18)
    rod('steel',[lead,.027,.456],[lead,.027,.462],.031,s,8)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      fixing([lead+.053*Math.cos(a),.027+.053*Math.sin(a),.45],out,.007,s)
    }
    const z=.382
    rod('steel',[-.137,.052,z],[-.039,.052,z],.045,s,20)
    rod('brass',[-.082,.052,z],[-.051,.052,z],.049,s,10)
    rod('steel',[-.038,.047,z],[.027,.028,z],.044,s,16)
    rod('trim',[-.106,.052,z],[-.088,.052,z],.046,s,18)
    rod('steel',[-.126,.052,.46],[-.073,.052,.46],.032,s,16)
    rod('steel',[-.073,.052,.46],[-.041,.054,.422],.031,s,16)
    for(const dz of [-.047,.047])fixing([-.053,.121,z+dz],up,.01,s)
  }
}

// Protected binocular ranging block on the pitch casting. The optical
// axes stay parallel to the ram when the chassis noses into the target.
function sight(h:Tooling,far:boolean){
  const {rod,fixing}=coachwork(h,far)
  h.loft('steel',[[-.448,-.106,.084,.126],[-.298,-.132,.139,.216],
    [-.167,-.15,.173,.237],[-.102,-.126,.157,.206]],1,.179)
  h.loft('steel',[[-.376,.085,.128,.133],[-.214,.122,.176,.135],
    [-.098,.151,.226,.128]],1,.124)
  if(!far){
    h.loft('armor',[[-.344,.107,.148,.073],[-.303,.131,.174,.105],
      [-.201,.152,.203,.098],[-.144,.179,.224,.065]],1,.19)
    fixing([-.221,.2,0],[-.28,1,0],.012)
  }
  h.loft('steel',[[-.165,.139,.213,.11],[-.077,.181,.265,.129],
    [.003,.229,.296,.109],[.084,.234,.271,.094]],1,.138)
  h.loft('steel',[[-.084,.223,.276,.081],[-.044,.243,.327,.104],
    [.069,.246,.324,.103],[.09,.25,.309,.097]],1,.178)
  h.block('recess',.089,.264,0,.019,.047,.168,1,.22)
  if(!far)h.loft('steel',[[-.049,.302,.325,.083],[-.024,.31,.334,.094],
    [.084,.308,.327,.103],[.111,.307,.315,.096]])
  for(const s of sides){
    h.loft('armor',[[-.419,.043,.095,.041,.115],[-.325,.061,.154,.049,.165],
      [-.194,.082,.181,.058,.178],[-.096,.072,.159,.045,.193]],s,.157)
    if(!far)h.disc('steel',.089,.288,.046,.032,.019,20,s,true)
    h.disc('glass',.097,.288,.046,.024,.015,far?7:20,s,true)
    if(far)continue
    h.disc('light',.111,.294,.05,.006,.002,9,s,true)
    // Slotted locks on the bearing cover and strain relief on the
    // umbilical, between the two shoulder castings.
    fixing([-.247,.166,.17],[-.16,1,0],.012,s)
    rod('steel',[-.331,.105,.1],[-.199,.173,.113],.016,s,14)
    rod('steel',[-.199,.173,.113],[-.075,.225,.089],.016,s,14)
    rod('steel',[-.13,.188,.138],[-.044,.218,.159],.026,s,14)
    for(const a of [.48,.94]){
      const p:Point=[.046,.266*Math.cos(a),.266*Math.sin(a)]
      fixing(p,[0,Math.cos(a),Math.sin(a)],.014,s)
    }
  }
}

function feed(fixed:Tooling,piston:Tooling,slide:Tooling,far:boolean){
  const block=turning(fixed,far),mid=turning(piston,far),nose=turning(slide,far)
  const {fixing}=coachwork(fixed,far)
  // Front face of a split thrust bearing. The bore is open all the way
  // back to the bulkhead. Neither of the plungers crosses a sealed end.
  block('steel',[[-.179,.146],[.094,.146],[.094,.232],[.054,.266],[-.095,.266],[-.179,.199]])
  if(!far){
    block('recess',[[.073,.16],[.104,.161],[.103,.231],[.078,.243]])
    block('steel',[[.073,.203],[.112,.20],[.112,.24],[.088,.267],[.026,.267],[.017,.255]])
    block('steel',[[-.128,.226],[-.049,.23],[-.049,.269],[-.076,.273],[-.118,.251]])
    block('trim',[[.066,.261],[.089,.261],[.086,.27],[.078,.271]])
    block('steel',[[.096,.151],[.115,.151],[.114,.179],[.101,.188]])
    for(let i=0;i<14;i++){
      const a=2*Math.PI*i/14
      fixing([.111,.222*Math.cos(a),.222*Math.sin(a)],face,.012)
    }
  }
  // The sleeve and the ram move at 1:2. At .927 extension the tail of
  // each remains behind the mouth of the preceding stage by >.06.
  const n=far?8:30
  mid('steel',[[-.445,.102],[.146,.102],[.146,.135],[-.445,.135]],n)
  if(!far)mid('steel',[[.109,.133],[.118,.149],[.151,.151],[.155,.121],[.143,.108],[.12,.108]],n)
  slide.disc('steel',-.415,0,0,.096,.607,n,1,true)
  nose('steel',[[.158,.089],[.233,.089],[.233,.158],[.214,.177],[.175,.177],[.158,.158]],n)
  if(far)return
  mid('trim',[[.024,.13],[.024,.136],[.119,.136],[.119,.13]],n)
  mid('brass',[[.123,.142],[.133,.142],[.133,.154],[.123,.154]],n)
  nose('trim',[[.211,.16],[.223,.15],[.221,.172],[.214,.177]],n)
  for(const s of sides){
    // The lower cross tie clears the jack barrels at full retraction.
    slide.loft('steel',[[.166,-.133,-.064,.038,.151],[.181,-.154,-.079,.127,.205],
      [.215,-.154,-.083,.132,.201],[.231,-.13,-.075,.042,.154]],s)
  }
}

// A duplex shoe rides the end of each jack. The clevis pin passes through
// the central rod eye and the two cheek pieces, above the removable teeth.
function jack(fixed:Tooling,piston:Tooling,head:Tooling,s:number,far:boolean){
  const z=.359,y=.014,n=far?8:24
  const anchor=coachwork(fixed,far),moving=coachwork(head,far)
  const {rod,fixing}=moving
  const barrel=turning(fixed,far,z,y,s),sleeve=turning(piston,far,z,y,s)
  barrel('steel',[[-.074,.053],[.316,.053],[.316,.075],[.211,.079],[-.061,.081]])
  if(!far)barrel('recess',[[.268,.068],[.32,.055],[.318,.083],[.291,.085],[.267,.079]])
  sleeve('trim',[[-.246,.032],[.642,.032],[.642,.048],[-.246,.048]])
  sleeve('steel',[[.624,.033],[.624,.061],[.696,.061],[.696,.033]],n)
  head.disc('trim',.119,y,z,.029,.803,n,s,true)
  head.loft('steel',[[.822,-.011,.042,.035,z],[.876,-.032,.063,.041,z],
    [.929,-.079,.064,.04,z],[1.025,-.063,.014,.034,z]],s)
  const pin:Point=[.955,-.018,z]
  rod('steel',[pin[0],pin[1],z-.081],[pin[0],pin[1],z+.081],.044,s,n)
  for(const d of [-1,1]){
    const a=z+d*.057
    if(!far)head.loft('steel',[[.869,-.064,.006,.019,a],[.928,-.093,.05,.026,a],
      [1.015,-.12,.02,.022,a],[1.079,-.16,-.047,.02,a]],s,.26)
    const tooth=z+d*.043
    head.loft('steel',[[1.004,-.133,-.043,.035,tooth],[1.083,-.208,-.077,.039,tooth],
      [1.191,-.271,-.163,.04,tooth],[1.249,-.267,-.214,.037,tooth]],s,far?0:.139)
    head.loft('trim',[[1.214,-.278,-.251,.039,tooth],[1.242,-.279,-.246,.038,tooth],
      [1.267,-.26,-.24,.035,tooth]],s,far?0:.12)
  }
  head.loft('armor',[[.99,-.092,-.034,.066,z],[1.022,-.069,.014,.082,z],
    [1.106,-.152,-.051,.082,z],[1.14,-.165,-.099,.079,z]],s,.18)
  if(far)return
  // The service clamps expose their split and draw bolts on top. The
  // bright rod meets a dark dust wiper on each telescoping stage.
  barrel('steel',[[.102,.074],[.137,.074],[.138,.088],[.128,.09],[.108,.09],[.102,.084]],20)
  barrel('steel',[[.252,.07],[.284,.072],[.29,.088],[.262,.09],[.25,.082]],20)
  barrel('trim',[[.31,.056],[.326,.052],[.326,.075],[.313,.082]],20)
  fixed.loft('steel',[[.058,.05,.102,.063,z],[.084,.042,.119,.068,z],
    [.139,.043,.111,.068,z],[.177,.048,.081,.052,z]],s,.125)
  for(const d of [-1,1]){
    anchor.fixing([.102,.115,z+d*.041],up,.011,s)
    const a=z+d*.079
    rod('trim',[.955,-.018,a],[.955,-.018,a+d*.006],.041,s,18)
    rod('steel',[.955,-.018,a+d*.006],[.955,-.018,a+d*.011],.031,s,8)
    fixing([1.069,-.023,z+d*.051],[.77,1,0],.011,s)
    const tooth=z+d*.043
    head.loft('armor',[[1.128,-.148,-.098,.036,tooth],[1.202,-.203,-.16,.04,tooth],
      [1.23,-.228,-.196,.039,tooth]],s,.132)
  }
  // Collars lock the inner guide clear of both sliding seals. Leave a
  // band of ground steel visible between the two blackened lands.
  sleeve('steel',[[.325,.046],[.335,.054],[.403,.054],[.413,.046]],18)
  sleeve('steel',[[.551,.045],[.56,.052],[.611,.055],[.618,.045]],18)
  sleeve('steel',[[.601,.042],[.634,.045],[.637,.063],[.623,.066],[.602,.057]],18)
  sleeve('recess',[[.679,.029],[.706,.031],[.703,.051],[.686,.061]],18)
  sleeve('brass',[[.654,.058],[.654,.062],[.666,.062],[.666,.058]],20)
  head.disc('steel',.802,y,z,.048,.064,n,s,true)
  head.disc('recess',.808,y,z,.049,.012,n,s,true)
  head.disc('steel',.827,y,z,.054,.034,8,s,true)
  rod('steel',[.197,-.11,.312],[.322,-.118,z],.029,s,12)
  rod('steel',[.311,-.118,z],[.965,-.076,z],.034,s,14)
}

// Module cards use the same pressure pack, telescoping guides and
// replaceable head as the Bunker Crawler. Keep the bare tool level.
export function breachModel(id:'drill'|'hammer',far:boolean){
  const yaw=new Group(),pitch=new Group(),recoil=new Group()
  yaw.add(pitch)
  pitch.add(recoil)
  yaw.name=id
  recoil.name='recoil'
  const t:Turret={yaw,pitch,recoil,spinV:0,idleSpin:0,muzzles:[],fixed:true,shot:'none',rate:1,r:0,tris:0}
  breachTool(id,t,0,far,2.76,1.98,(_key,source,parent)=>{parent.add(source)})
  yaw.position.set(0,0,0)
  pitch.rotation.z=0
  t.muzzles[0].name='muzzle'
  if(t.spin)t.spin.name='spin'
  if(t.action)t.action.name='action'
  return yaw
}
