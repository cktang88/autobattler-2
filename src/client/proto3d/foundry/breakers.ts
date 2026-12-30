import {BufferGeometry,Float32BufferAttribute,Group,Mesh,type Object3D} from 'three'
import type {Turret} from '../weapons3d.ts'
import {makeShell,type Point,type Surface} from './hulls.ts'
import type {Tooling} from './platforms.ts'
import {coachwork} from './coachwork.ts'

const sides=[-1,1],tau=Math.PI*2
const front:Point=[1,0,0],out:Point=[0,0,1],up:Point=[0,1,0]
type Bake=(key:string,part:Group,parent:Group)=>void
const polar=(x:number,r:number,a:number):Point=>[x,r*Math.cos(a),r*Math.sin(a)]

// Sweep a machined profile. Share normals around a turn but split them
// across each rake and land so the polished edges carry separate highlights.
// These meshes go into the same instanced cast as the rest of the tooling.
function sweep(h:Tooling,tag:Surface,rows:Point[][],loop:boolean){
  const xyz:number[]=[],indices:number[]=[],N=rows.length,M=rows[0].length
  for(let j=0;j<M;j++){
    const base=xyz.length/3
    for(let i=0;i<N;i++){
      xyz.push(...rows[i][j],...rows[i][(j+1)%M])
      if(!loop&&i===N-1)continue
      const a=base+2*i,b=base+2*((i+1)%N)
      indices.push(a,a+1,b+1,a,b+1,b)
    }
  }
  if(!loop){
    const start=xyz.length/3
    for(const row of [rows[0],rows[N-1]])for(const p of row)xyz.push(...p)
    for(let j=1;j<M-1;j++){
      indices.push(start,start+j+1,start+j,start+M,start+M+j,start+M+j+1)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(xyz,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const mesh=new Mesh(g)
  mesh.name=tag
  h.attach(new Group().add(mesh))
}

// Turn a closed axial section about its own shaft, including the hollow
// return and dust seals inside a sleeve.
export function turning(h:Tooling,far:boolean,z=0,y=0,side=1){
  return (tag:Surface,profile:number[][],n=far?8:24)=>{
    const winding=profile.reduce((v,[x,r],i)=>{
      const [X,R]=profile[(i+1)%profile.length]
      return v+x*R-X*r
    },0)
    if(winding<0)profile=profile.slice().reverse()
    sweep(h,tag,Array.from({length:n},(_,i)=>{
      const a=tau*i/n,c=Math.cos(a),s=Math.sin(a)
      return profile.map(([x,r]):Point=>[x,y+r*c,z*side+r*s])
    }),true)
  }
}

// One right-handed auger. The narrow polished crest carries on down
// the taper, leaving a wide returning flute for spoil. Impact picks are
// confined to the pilot so the body of the screw stays unobstructed.
export function drillHead(h:Tooling,t:Turret,tip:Object3D,index:number,far:boolean,bake:Bake){
  const feed=makeShell(far),cut=feed.tools
  const collar=turning(h,far),spindle=turning(cut,far)
  const {rod}=coachwork(cut,far)
  const n=far?11:40
  collar('recess',[[.222,.128],[.246,.128],[.246,.177],[.222,.177]],n)
  spindle('steel',[[.233,.078],[.237,.157],[.249,.182],[.278,.183],[.291,.156],[.291,.074]],n)
  if(!far){
    spindle('trim',[[.25,.175],[.256,.188],[.265,.188],[.271,.179]],n)
    spindle('steel',[[.277,.135],[.289,.158],[.323,.158],[.33,.145]],n)
  }
  // The stem is turned in the same setup as the flight. The taper
  // follows the teeth all the way to the hardened pilot socket.
  const root=(u:number)=>.151-.035*u-.064*u*u
  const profile:number[][]=[[.263,.012],[1.227,.012],[1.227,.044]]
  const sections=far?3:12
  for(let k=sections;k>=0;k--){
    const x=.331+.839*k/sections,r=root(k/sections)
    // Shallow relief cuts where the screw changes section. Leave the
    // polished cutting lands bright against a blued steel core.
    if(!far&&k!==0&&k!==sections&&k%4===0){
      profile.push([x+.008,r-.001],[x+.005,r-.004],[x-.002,r-.004],[x-.006,r+.001])
    }else profile.push([x,r])
  }
  profile.push([.263,.15])
  spindle('steel',profile,n)
  const turns=4.12,steps=far?40:164
  const helix=(edge:boolean)=>{
    const rows=Array.from({length:steps+1},(_,i)=>{
      const u=i/steps,a=.93+tau*turns*u,x=.329+.838*u
      const k=1-.39*u,foot=root(u),crest=foot+(.068-.017*u)*(.51+.49*Math.min(1,27*u,24*(1-u)))
      const p=(dx:number,r:number)=>polar(x+dx*k,r,a)
      return edge?[p(-.014,crest-.014),p(.014,crest-.014),
        p(.007,crest+.001),p(-.006,crest+.001)]:far?
        [p(-.044,foot-.01),p(.039,foot-.011),p(.009,crest),p(-.009,crest)]:
        [p(-.039,foot-.013),p(.034,foot-.012),p(.019,foot+.012),
          p(.011,crest-.003),p(-.01,crest-.003),p(-.022,foot+.012)]
    })
    sweep(cut,edge?'trim':'steel',rows,false)
  }
  helix(false)
  if(!far)helix(true)
  spindle('steel',[[1.157,.017],[1.163,.05],[1.222,.062],[1.277,.039],[1.304,.03],[1.304,.018]],n)
  for(let i=0;i<3;i++){
    const a=i*tau/3+.43
    // A keyed hexagonal sleeve backs each tungsten tooth. Rotate the
    // second bank sixty degrees to cut the land left by the first.
    const tooth=(x:number,r:number,b:number,w:number)=>{
      const base=polar(x,r,b),shoe=polar(x+.031,r+.018,b+.08)
      if(!far){
        rod('recess',base,shoe,w*1.17,1,12,w*1.1)
        rod('steel',polar(x+.009,r+.009,b),polar(x+.046,r+.017,b+.12),w*1.08,1,8,w)
      }
      rod('brass',shoe,polar(x+.082,r+.009,b+.21),w,1,far?5:8,w*.52)
      if(!far)rod('trim',polar(x+.077,r+.01,b+.21),polar(x+.092,r+.005,b+.244),w*.58,1,7,w*.19)
    }
    tooth(1.155,.045,a,.019)
    if(!far)tooth(1.226,.034,a+Math.PI/3,.013)
  }
  rod('steel',[1.246,0,0],[1.318,0,0],.038,1,n,.024)
  rod('brass',[1.282,0,0],[1.339,0,0],.031,1,far?7:15,.013)
  rod('trim',[1.334,0,0],[1.35,0,0],.016,1,far?7:12,.004)
  const rotor=t.spin=new Group()
  t.recoil.add(rotor)
  t.spinV=t.idleSpin=3
  const screw=feed.finish()
  screw.userData.crownResponse=0
  bake(index+'rotary',screw,rotor)
  tip.position.x=1.35
}

// A captive slide hammer. The dense striker runs along the exposed
// stock, hits the split anvil and opens a gap at the rear buffer.
// The fixed chisel at the centre remains the contact datum.
export function hammerHead(h:Tooling,t:Turret,tip:Object3D,index:number,far:boolean,bake:Bake){
  const weight=makeShell(far),slug=weight.tools
  const {rod,fixing,plate}=coachwork(h,far),moving=coachwork(slug,far)
  const sleeve=turning(h,far),mass=turning(slug,far)
  const n=far?10:30
  h.disc('trim',.216,0,0,.095,.853,n,1,true)
  sleeve('steel',[[.217,.093],[.23,.171],[.337,.189],[.393,.154],[.402,.092]],n)
  sleeve('recess',[[.374,.094],[.395,.148],[.433,.145],[.434,.094]],n)
  mass('steel',[[.436,.103],[.436,.156],[.497,.206],[.818,.206],
    [.884,.172],[.891,.103]],n)
  h.loft('steel',[[.99,-.12,.13,.145],[1.036,-.157,.177,.194],
    [1.153,-.17,.18,.251],[1.222,-.161,.155,.251],[1.248,-.141,.111,.238]],1,.207)
  h.loft('recess',[[1.205,-.165,.131,.234],[1.251,-.147,.121,.245],[1.268,-.117,.105,.225]])
  h.loft('steel',[[1.197,-.121,.103,.096],[1.288,-.126,.104,.089],
    [1.323,-.081,.073,.083]],1,.139)
  h.loft('trim',[[1.299,-.117,.098,.086],[1.342,-.062,.052,.082],
    [1.354,-.023,.02,.079]],1,.102)
  for(const s of sides){
    // Two open slideways straddle the round stock. The four corners
    // of the weight run on replaceable bronze shoes.
    h.loft('steel',[[.253,-.069,.097,.036,.132],[.32,-.077,.111,.061,.181],
      [.394,-.061,.088,.039,.202]],s)
    rod('steel',[.334,.053,.211],[1.118,.053,.211],.03,s,n)
    slug.loft('armor',[[.464,-.049,.103,.047,.183],[.546,-.12,.158,.061,.19],
      [.737,-.136,.168,.071,.188],[.846,-.084,.116,.058,.185]],s,.232)
    h.loft('armor',[[1.018,.034,.122,.033,.166],[1.075,.03,.194,.061,.188],
      [1.143,.027,.208,.063,.194],[1.24,.045,.121,.054,.188]],s)
    // Independent wear pads on either side of the leading edge.
    h.loft('steel',[[1.215,-.124,.099,.065,.166],[1.263,-.13,.107,.069,.173],
      [1.325,-.098,.061,.047,.176]],s,.2)
    h.loft('trim',[[1.291,-.114,.093,.057,.175],[1.333,-.074,.038,.046,.175]],s,.167)
    if(far)continue
    rod('trim',[.781,.054,.21],[1.103,.054,.21],.032,s,18)
    for(const x of [.512,.791]){
      moving.rod('steel',[x-.041,.053,.211],[x+.032,.053,.211],.054,s,18)
      moving.rod('brass',[x+.022,.053,.211],[x+.04,.053,.211],.047,s,16)
      moving.fixing([x,.091,.248],[0,.62,1],.009,s)
    }
    moving.plate('steel',[[.526,-.056,.24],[.585,-.101,.24],[.712,-.099,.24],
      [.791,-.04,.24],[.788,.09,.24],[.708,.119,.24],[.537,.097,.24]],out,.022,s,.006)
    moving.rod('steel',[.473,.123,.149],[.779,.133,.164],.026,s,16)
    moving.rod('trim',[.519,.127,.152],[.671,.131,.16],.027,s,16)
    moving.rod('recess',[.694,.131,.163],[.736,.133,.164],.028,s,16)
    plate('steel',[[1.098,-.044,.228],[1.128,.13,.228],[1.17,.162,.228],
      [1.237,.11,.228],[1.236,-.108,.228],[1.186,-.127,.228]],out,.034,s,.011)
    for(const y of [-.063,.074]){
      rod('steel',[1.184,y,.245],[1.184,y,.27],.034,s,20)
      fixing([1.184,y,.272],out,.018,s)
    }
    // Anvil keys and hydraulic return buffers.
    rod('steel',[.998,.142,.099],[1.173,.152,.103],.049,s,18)
    rod('trim',[.985,.142,.099],[1.052,.145,.101],.035,s,16)
    h.loft('steel',[[1.128,.133,.185,.069,.153],[1.163,.146,.219,.058,.156],
      [1.226,.115,.173,.048,.162]],s)
    fixing([1.166,.216,.162],up,.011,s)
    fixing([1.278,.087,.217],front,.01,s)
  }
  if(!far){
    sleeve('steel',[[.259,.152],[.277,.189],[.319,.189],[.339,.151]])
    sleeve('trim',[[.355,.139],[.366,.179],[.383,.173],[.385,.146]])
    for(const x of [.46,.779]){
      mass('steel',[[x,.164],[x+.016,.216],[x+.066,.216],[x+.078,.17]])
      mass('trim',[[x+.023,.209],[x+.024,.22],[x+.034,.22],[x+.035,.209]])
    }
    slug.loft('steel',[[.523,.173,.207,.076],[.552,.179,.228,.096],
      [.715,.177,.229,.094],[.759,.168,.196,.073]])
    slug.loft('recess',[[.564,.223,.229,.058],[.695,.224,.23,.061]])
    for(const x of [.586,.679])moving.fixing([x,.23,0],up,.013)
  }
  t.action=new Group()
  t.recoil.add(t.action)
  t.travel=[.096,0,0]
  bake(index+'action',weight.finish(),t.action)
  tip.position.x=1.354
}

// Opposed grapple. The split crushing dies stay on the moving carriage.
// Both talons rotate about the same transverse spline, reaching the
// ends of the two anvils at the common bite angle.
export function grapple(h:Tooling,t:Turret,tip:Object3D,index:number,far:boolean,bake:Bake){
  const jaw=makeShell(far),j=jaw.tools
  const moving=coachwork(j,far),base=coachwork(h,far)
  const z=.187,n=far?8:22
  const arm=turning(h,far)
  arm('steel',[[.224,.054],[.227,.159],[.289,.183],[.477,.168],[.56,.121],[.565,.054]])
  h.disc('trim',.516,0,0,.111,.416,n,1,true)
  h.loft('steel',[[.703,-.102,.119,.101],[.765,-.125,.129,.143],
    [.93,-.106,.12,.136],[1.001,-.086,.055,.108]])
  if(!far){
    arm('recess',[[.484,.101],[.491,.174],[.537,.148],[.54,.102]])
    arm('trim',[[.492,.167],[.513,.157],[.514,.166],[.497,.18]])
    arm('steel',[[.664,.104],[.683,.134],[.769,.139],[.772,.101]])
  }
  for(const s of sides){
    // A pair of slave rams drives the splined shaft from the back of
    // the wrist. Their knuckles are fixed to the gearbox, not the tips.
    base.rod('steel',[.244,.007,.121],[.53,.044,z],.067,s,n)
    base.rod('trim',[.493,.04,z],[.797,.063,z],.041,s,n)
    base.rod('steel',[.688,.057,z],[.829,.066,z],.067,s,n)
    h.loft('armor',[[.712,-.013,.079,.046,z],[.803,-.063,.144,.061,z],
      [.875,-.051,.165,.064,z],[.977,-.049,.117,.044,z]],s)
    base.rod('steel',[.969,.035,0],[.969,.035,.204],.076,s,n)
    moving.rod('steel',[0,0,.121],[0,0,.247],.101,s,n)
    moving.rod('recess',[0,0,.246],[0,0,.257],.083,s,n)
    moving.rod('trim',[0,0,.257],[0,0,.266],.062,s,n)
    moving.rod('steel',[0,0,.265],[0,0,.27],.045,s,8)
    h.loft('steel',[[.81,-.092,.051,.047,z],[.914,-.136,.038,.063,z],
      [1.084,-.142,-.054,.069,z],[1.211,-.139,-.073,.061,z],
      [1.29,-.085,-.041,.052,z]],s,.163)
    h.loft('trim',[[1.21,-.087,-.06,.058,z],[1.276,-.078,-.035,.055,z],
      [1.303,-.056,-.026,.04,z]],s,.147)
    // Outer and inner die edges, from the pin round to the tip. The
    // web is bevelled in the local section along the whole bend.
    const die=[
      [-.072,-.066,.069,-.054],[-.094,.012,.089,.018],[-.108,.109,.051,.118],
      [-.094,.202,.036,.183],[-.053,.29,.067,.22],[.02,.352,.107,.251],
      [.111,.375,.151,.261],[.198,.361,.185,.263],[.261,.311,.225,.241],
      [.288,.244,.254,.209],[.296,.169,.285,.163],
    ]
    function band(from:number,to:number,w:number,d:number){
      return die.map(([x,y,a,b],i)=>{
        const at=(u:number,r:number):Point=>[x+u*(a-x),y+u*(b-y),z+r*w*(i===10?.42:i===9?.78:1)]
        return far?[at(from,-1),at(from,1),at(to,1),at(to,-1)]:
          [at(from,-.78),at(from,.78),at(from+d,1),at(to-d,1),
            at(to,.78),at(to,-.78),at(to-d,-1),at(from+d,-1)]
      })
    }
    j.shell('steel',band(0,1,.061,.106),s)
    j.shell('trim',band(.83,1.025,.053,.044).slice(3),s)
    if(far)continue
    j.shell('armor',band(.091,.742,.067,.124).slice(1,9),s)
    j.shell('trim',band(.056,.154,.064,.04).slice(3,9),s)
    for(const i of [2,4,6,8]){
      const [x,y,a,b]=die[i]
      moving.fixing([x*.59+a*.41,y*.59+b*.41,z+.067],out,.009,s)
    }
    for(const x of [1.037,1.092,1.147]){
      h.loft('trim',[[x,-.081,-.057,.051,z],[x+.013,-.078,-.022,.051,z],
        [x+.038,-.073,-.048,.05,z]],s)
    }
    for(const x of [.305,.461,.695]){
      h.disc('steel',x,.034,z,.069,.032,18,s,true)
      base.fixing([x+.014,.103,z],up,.009,s)
    }
    for(const x of [.814,.899])base.fixing([x,.145,z],up,.011,s)
    base.rod('steel',[.275,-.067,.153],[.834,-.078,.165],.031,s,14)
    base.rod('trim',[.473,-.07,.158],[.704,-.076,.163],.033,s,14)
    base.rod('steel',[.24,.098,.126],[.317,.122,.133],.021,s,14)
    base.rod('steel',[.312,.121,.133],[.522,.126,.14],.018,s,14)
    base.rod('steel',[.518,.126,.14],[.546,.056,z],.021,s,14)
  }
  t.action=new Group()
  t.recoil.add(t.action)
  t.action.position.set(.969,.035,0)
  t.bite=.692
  bake(index+'action',jaw.finish(),t.action)
  tip.position.set(1.303,-.032,.187)
}
