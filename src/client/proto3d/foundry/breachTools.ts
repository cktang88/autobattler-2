import { Group,Object3D } from 'three'
import type { Turret } from '../weapons3d.ts'
import { trackedBeds } from '../../../shared/mountgeo.ts'
import { makeShell,type Point } from './hulls.ts'
import { coachwork } from './coachwork.ts'

// Native rig dimensions. The moving intermediate tube and head each take
// half the travel. At maximum reach both still overlap their guide bush.
type Cast=(key:string,part:Group,parent:Group)=>void
const sides=[-1,1],out:Point=[0,0,1],face:Point=[1,0,0]
const mount=trackedBeds.crab

export function breachTool(id:string,t:Turret,index:number,far:boolean,L:number,W:number,bake:Cast) {
  const {pitch,recoil,yaw}=t
  const n=far?9:24
  const lead=mount.toolLead*mount.beam*W
  yaw.position.set(mount.ring*L,.285,0)
  pitch.position.set(lead,.027,0)
  t.cutterDip=pitch.rotation.z=-.194
  t.fixed=true
  t.thrust=id==='hammer'?.672:.481
  t.r=.24
  t.ramLimit=id==='hammer'?.927:.66
  const cross=makeShell(far), guides=makeShell(far), piston=makeShell(far), head=makeShell(far)
  const {rod,fixing}=coachwork(cross.tools,far)
  const fixed=coachwork(guides.tools,far), slider=coachwork(head.tools,far)
  cross.tools.loft('steel',[[-.344,-.156,.005,.24],[-.146,-.167,.061,.304],
    [.072,-.183,.043,.249],[.252,-.186,-.131,.197]])
  for(const s of sides){
    cross.tools.loft('armor',[[-.224,-.053,.067,.066,.256],[-.01,-.084,.127,.055,.273],
      [.098,-.151,.134,.064,.279],[.205,-.141,.034,.059,.254]],s)
    rod('steel',[lead,.027,0],[lead,.027,.318],.091,s,n)
    rod('recess',[lead,.027,.317],[lead,.027,.346],.08,s,n)
    rod('trim',[lead,.027,.339],[lead,.027,.355],.053,s,n)
    if(!far)for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      fixing([lead+.062*Math.cos(a),.027+.062*Math.sin(a),.348],out,.008,s)
    }
    // Twin chromed guides sit outside the hydraulic cylinder but inside
    // the trunnion cheeks. Each is captured at both ends of its stroke.
    const z=.167
    const a:Point=[-.174,0,z],b:Point=[.497,0,z]
    fixed.rod('steel',a,b,.049,s,n)
    fixed.rod('armor',[.112,0,z],[.437,0,z],.057,s,n)
    fixed.rod('recess',[.449,0,z],[.504,0,z],.056,s,n)
    piston.tools.disc('trim',-.057,0,z,.039,.779,n,s,true)
    piston.tools.disc('steel',.609,0,z,.05,.124,n,s,true)
    piston.tools.disc('brass',.692,0,z,.051,.025,n,s,true)
    head.tools.disc('trim',.199,0,z,.026,.682,n,s,true)
    head.tools.disc('steel',.818,0,z,.049,.114,n,s,true)
    if(far)continue
    fixed.rod('steel',[-.132,.025,z],[-.051,.093,.173],.018,s)
    fixed.rod('steel',[-.051,.093,.173],[.358,.09,.153],.014,s)
    fixed.rod('trim',[.358,.09,.153],[.431,.035,.155],.014,s)
    for(const x of [.146,.349]){
      guides.tools.disc('steel',x,0,z,.065,.033,n,s,true)
      guides.tools.block('steel',x+.017,.012,.109,.03,.054,.122,s,.217)
      fixed.fixing([x+.017,.065,.112],[0,1,0],.012,s)
    }
    guides.tools.block('team',.234,.051,z,.105,.01,.042,s)
  }
  bake('bearing'+index,cross.finish(),yaw)
  guides.tools.disc('steel',-.234,0,0,.124,.771,n,1,true)
  guides.tools.disc('armor',-.151,0,0,.136,.477,n,1,true)
  guides.tools.loft('steel',[[-.157,.103,.145,.07],[-.033,.11,.176,.097],
    [.324,.106,.156,.081],[.367,.081,.125,.065]])
  guides.tools.block('armor',.099,.156,0,.207,.026,.135,1,.266)
  guides.tools.block('team',.224,.155,0,.034,.019,.138,1,.18)
  guides.tools.disc('recess',.424,0,0,.133,.094,n,1,true)
  guides.tools.disc('trim',.509,0,0,.129,.026,n,1,true)
  if(!far){
    for(let j=0;j<5;j++)guides.tools.disc('steel',.316+.019*j,0,0,.137,.011,n,1,true)
    for(let i=0;i<8;i++){
      const a=Math.PI*i/4
      fixed.fixing([.538,.111*Math.cos(a),.111*Math.sin(a)],face,.007)
    }
    fixed.rod('trim',[-.013,.191,-.059],[.172,.191,-.059],.008)
    fixed.rod('trim',[-.013,.191,.059],[.172,.191,.059],.008)
  }
  piston.tools.disc('steel',-.036,0,0,.092,.788,n,1,true)
  piston.tools.disc('trim',.071,0,0,.096,.596,n,1,true)
  piston.tools.disc('steel',.341,0,0,.103,.206,n,1,true)
  if(!far)for(const x of [.369,.49])piston.tools.disc('recess',x,0,0,.107,.018,n,1,true)
  piston.tools.disc('recess',.655,0,0,.105,.078,n,1,true)
  piston.tools.disc('brass',.666,0,0,.106,.027,n,1,true)
  head.tools.disc('trim',.19,0,0,.07,.72,n,1,true)
  head.tools.disc('steel',.794,0,0,.095,.094,n,1,true)
  head.tools.loft('steel',[[.817,-.064,.041,.151],[.871,-.128,.121,.225],[.965,-.086,.124,.228]])
  for(const s of sides){
    head.tools.loft('armor',[[.851,-.031,.079,.077,.141],[.897,-.029,.127,.09,.141],
      [.985,-.014,.098,.067,.141]],s)
    if(!far){
      slider.fixing([.912,.125,.126],[0,1,0],.013,s)
      slider.rod('steel',[.899,-.041,.212],[.899,-.041,.243],.044,s,12)
      slider.rod('trim',[.899,-.041,.243],[.899,-.041,.251],.029,s,8)
    }
  }
  t.second=new Group()
  pitch.add(t.second)
  bake(index+'receiver',guides.finish(),pitch)
  bake(index+'second',piston.finish(),t.second)
  const tip=new Object3D()
  if(id==='claw')grapple(head,t,tip,index,far,bake)
  else if(id==='drill')drill(head,t,tip,index,far,bake)
  else hammer(head,tip,far)
  bake(index+'slide',head.finish(),recoil)
  recoil.add(tip)
  t.muzzles.push(tip)
}

type Section=ReturnType<typeof makeShell>
function grapple({tools:h}:Section,t:Turret,tip:Object3D,index:number,far:boolean,bake:Cast){
  const jaw=makeShell(far)
  const {rod,fixing}=coachwork(jaw.tools,far)
  const pivot:Point=[.969,.035,0]
  // The two hooks share a transverse splined shaft. Each rotates down
  // onto its own serrated anvil. Nothing shears through the boom.
  const arc:Point[]=[[.011,-.087,0],[-.057,-.04,0],[-.084,.09,0],
    [-.056,.243,0],[.024,.349,0],[.165,.382,0],[.269,.342,0],[.33,.239,0]]
  const inner:Point[]=[[.086,-.068,0],[.083,.021,0],[.046,.113,0],
    [.057,.201,0],[.106,.257,0],[.173,.29,0],[.245,.286,0],[.325,.234,0]]
  for(const s of sides){
    const z=.187
    rod('steel',[0,0,0],[0,0,.239],.079,s,far?8:24)
    rod('recess',[0,0,.226],[0,0,.266],.061,s,far?8:20)
    rod('trim',[0,0,.263],[0,0,.274],.043,s,9)
    rod('steel',[0,0,.274],[0,0,.281],.026,s,8)
    const band=(points:Point[],other:Point[],width:number,center:number)=>{
      // Cross sections, each normal to the direction of the hooked beam.
      return points.map(([x,y],i):Point[]=>{
        const [a,b]=other[i],z=center,w=width*(i===7?.56:1)
        return [[x,y,z-w],[x,y,z+w],[a,b,z+w],[a,b,z-w]]
      })
    }
    jaw.tools.shell('steel',band(arc,inner,.052,z),s)
    if(!far){
      const at=(i:number,u:number):Point=>[arc[i][0]*(1-u)+inner[i][0]*u,arc[i][1]*(1-u)+inner[i][1]*u,z]
      const contour=(f:number)=>arc.map((_,i)=>at(i,f))
      jaw.tools.shell('armor',band(contour(.15),contour(.83),.055,z),s)
      jaw.tools.shell('trim',band(contour(.853),contour(1.045),.048,z),s)
      for(const i of [2,3,4,5]){
        const [x,y]=at(i,.49)
        fixing([x,y,z+.056],out,.009,s)
      }
      rod('steel',[.02,.053,.249],[.02,.053,.26],.011,s)
      for(const i of [3,4,5]){
        const [x,y]=inner[i]
        jaw.tools.loft('steel',[[x-.016,y-.008,y+.021,.044,z],
          [x+.024,y-.026,y+.013,.033,z]],s,.18)
      }
    }
    headstock(s,z)
    h.loft('steel',[[.916,-.114,.023,.075,z],[1.038,-.131,-.042,.064,z],
      [1.191,-.128,-.037,.06,z],[1.28,-.102,-.013,.052,z],[1.305,-.065,-.024,.037,z]],s)
    h.loft('trim',[[1.215,-.049,-.03,.049,z],[1.286,-.03,-.007,.051,z],
      [1.31,-.06,-.013,.041,z]],s)
    if(!far)for(const x of [1.045,1.102,1.159]){
      h.loft('trim',[[x,-.056,-.043,.056,z],[x+.03,-.06,-.016,.048,z],
        [x+.044,-.061,-.045,.05,z]],s)
    }
  }
  function headstock(s:number,z:number){
    const {rod}=coachwork(h,far)
    rod('steel',[.676,0,.167],[.929,.018,z],.049,s,far?8:20)
    rod('trim',[.753,.016,.167],[.921,.031,z],.027,s,far?6:16)
    rod('steel',[.835,.063,.122],[.969,.043,z-.022],.041,s,10)
    if(!far)for(let i=0;i<5;i++)h.disc('recess',.649+i*.017,0,.166,.053,.01,14,s,true)
  }
  t.action=new Group()
  t.recoil.add(t.action)
  t.action.position.fromArray(pivot)
  t.bite=.692
  bake(index+'action',jaw.finish(),t.action)
  tip.position.set(1.303,-.032,.187)
}

function drill({tools:h}:Section,t:Turret,tip:Object3D,index:number,far:boolean,bake:Cast){
  const feed=makeShell(far),n=far?10:32
  const {rod}=coachwork(feed.tools,far)
  h.disc('steel',.896,0,0,.169,.109,n,1,true)
  h.disc('recess',.948,0,0,.174,.039,n,1,true)
  h.disc('armor',.98,0,0,.162,.045,n,1,true)
  feed.tools.disc('brass',1,0,0,.146,.04,n,1,true)
  rod('steel',[1.024,0,0],[1.277,0,0],.134,1,n,.035)
  rod('trim',[1.252,0,0],[1.351,0,0],.046,1,far?6:12,.008)
  // Three helical cutting flights with a row of separate carbide teeth.
  const point=(u:number,a:number,w:number):Point=>{
    const angle=a+u*4.9
    const r=(.158+w)*(1-.818*u)
    return [1.038+.276*u,r*Math.cos(angle),r*Math.sin(angle)]
  }
  const N=far?7:24
  for(let j=0;j<3;j++){
    const a=j*Math.PI*2/3
    feed.tools.shell('steel',Array.from({length:N+1},(_,i)=>{
      const u=i/N
      return [point(u,a-.24,-.04),point(u,a-.123,.013),point(u,a+.127,.016),point(u,a+.251,-.045)]
    }))
    if(!far)for(let i=0;i<8;i++){
      const u=(i+.14)/8
      rod('trim',point(u,a-.14,.008),point(u+.036,a+.22,.022),.017-u*.009,1,7,.016-u*.01)
    }
  }
  const rotor=t.spin=new Group()
  t.recoil.add(t.spin)
  t.spinV=t.idleSpin=3
  bake(index+'rotary',feed.finish(),rotor)
  tip.position.x=1.35
}

function hammer({tools:h}:Section,tip:Object3D,far:boolean){
  const {plate,fixing,rod}=coachwork(h,far)
  h.loft('steel',[[.894,-.067,.043,.179],[.988,-.119,.146,.21],
    [1.146,-.136,.143,.285],[1.236,-.121,.116,.285]],1,.221)
  for(const s of sides){
    h.loft('armor',[[.957,-.046,.118,.067,.093],[1.029,-.068,.166,.112,.134],
      [1.177,-.061,.137,.107,.184],[1.218,-.081,.112,.097,.192]],s,.17)
    plate('recess',[[1.232,-.103,.008],[1.232,-.104,.244],[1.232,.081,.244],
      [1.232,.098,.008]],face,.032,s,.009)
    for(let j=0;j<3;j++){
      const z=.05+.079*j
      h.loft('steel',[[1.239,-.102,.087,.036,z],[1.29,-.092,.091,.037,z],
        [1.34,-.032,.019,.033,z]],s,.136)
      h.loft('trim',[[1.309,-.073,.071,.038,z],[1.354,-.035,.026,.034,z]],s)
    }
    if(far)continue
    rod('steel',[.934,.043,.195],[1.089,.075,.257],.018,s)
    rod('trim',[1.005,.057,.226],[1.064,.068,.251],.019,s)
    plate('steel',[[1.059,.049,.274],[1.128,.111,.274],[1.212,.081,.274],
      [1.227,-.091,.274],[1.115,-.087,.274]],out,.024,s,.009)
    for(const x of [1.127,1.196])for(const y of [-.047,.051])fixing([x,y,.298],out,.012,s)
    h.block('team',1.096,.149,.173,.043,.012,.121,s,.181)
  }
  tip.position.set(1.354,0,0)
}
