import * as T from 'three'
import type { Surface } from './hulls.ts'

import type { ModuleDef } from '../../../shared/types.ts'
import { weaverLegs } from './weaverLegs.ts'
import { weaverBody } from './weaverTitan.ts'

// Normalized coordinates. X is the bore axis. The independent hip groups
// pivot at y=0, so every sole must share a common vertical datum.
type V=T.Vector3
const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const up=vec(0,1,0)
const between=(a:V,b:V,t:number)=>a.clone().lerp(b,t)
const offset=(a:V,d:V,k:number)=>a.clone().addScaledVector(d,k)
type Rib=[x:number, y:number, z:number, halfHeight:number, halfWidth:number]

class Workshop {
  root=new T.Group()
  far:boolean
  constructor(far:boolean){this.far=far}
  part(mat:Surface,g:T.BufferGeometry,p?:V) {
    const m=new T.Mesh(g)
    m.name=mat
    if(p)m.position.copy(p)
    this.root.add(m)
    return m
  }
  bar(mat:Surface,a:V,b:V,r:number,end=r){
    const m=this.part(mat,new T.CylinderGeometry(end,r,a.distanceTo(b),this.far?8:16),between(a,b,.5))
    m.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
  }
  journal(center:V,axis:V,r:number,w:number){
    this.bar('recess',offset(center,axis,-w),offset(center,axis,w),r)
    for(const s of [-1,1]){
      const at=(k:number)=>offset(center,axis,s*(w+k*r))
      this.bar('steel',at(-.3),at(.09),r*.93,r*.86)
      this.bar('armor',at(.09),at(.17),r*.68)
      if(!this.far){
        this.bar('recess',at(.17),at(.2),r*.44)
        this.bar('trim',at(.2),at(.25),r*.316)
      }
    }
  }
  // Chamfered cross sections swept along a spine, including inclined
  // pistons and folded knees. Derive the third axis to preserve winding.
  shell(mat:Surface,rows:Rib[],origin=vec(0,0,0),along=vec(1,0,0),lateral=vec(0,0,1)){
    const normal=lateral.clone().cross(along).normalize()
    const positions:number[]=[],idx:number[]=[]
    for(const [x,y,z,h,w] of rows){
      const p=origin.clone().addScaledVector(along,x).addScaledVector(normal,y).addScaledVector(lateral,z)
      const k=positions.length/3,d=Math.min(h*.45,w*.42)
      for(const [a,b] of [[-h,-w+d],[-h+d,-w],[h-d,-w],[h,-w+d],[h,w-d],[h-d,w],[-h+d,w],[-h,w-d]])
        positions.push(...p.clone().addScaledVector(normal,a).addScaledVector(lateral,b).toArray())
      if(k)for(let j=0;j<8;j++){
        const i=k+j,l=k+(j+1)%8
        idx.push(i-8,l-8,i,i,l-8,l)
      }
    }
    const k=positions.length/3-8
    for(let j=1;j<7;j++)idx.push(0,j+1,j,k,k+j,k+j+1)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setIndex(idx)
    const flat=g.toNonIndexed()
    flat.computeVertexNormals()
    this.part(mat,flat)
  }
}

// Each tread carries the load through a fork around the ankle pin. The
// replaceable sole and the heel land in one plane. A deeper split between
// the lead runners leaves space for the shin to rotate on compression.
function landingPad(h:Workshop,d:V,radial:V,axis:V,floor:number,front:boolean) {
  const heel=vec(d.x,floor,d.z), pin=d.y-floor
  const reach=(front?.139:.113)*.83
  const back=front?-.074:-.097
  const at=(u:number,y:number,z:number)=>offset(offset(offset(heel,radial,u),axis,z),up,y)
  const cast=(tag:Surface,rows:Rib[])=>h.shell(tag,rows,heel,radial,axis)
  // Heel block, sling under the journal, cross-pin and lateral cheek irons.
  cast('rubber',[[back,.007,0,.007,.035],[-.042,.009,0,.009,.058],[.008,.009,0,.009,.06]])
  cast('steel',[[back+.002,.015,0,.009,.038],[-.032,.027,0,.017,.067],[.024,.026,0,.014,.062],[.048,.021,0,.011,.031]])
  h.journal(d,axis,.033,.058)
  // A domed wrist seal around the central ram, flanked by the two
  // polished bushings of the fork. Let the dark gasket show between.
  h.bar('steel',at(0,pin,-.022),at(0,pin,.022),.035)
  for(const side of [-1,1]){
    const fork=side*.05
    cast('steel',[[-.059,.021,fork,.007,.009],[-.021,pin*.62,fork,.03,.014],[.002,pin*.68,fork,.032,.014],[.038,.029,fork,.015,.013]])
    const runner=side*(front?.047:.052)
    cast('rubber',[[.003,.008,runner,.008,.026],[reach*.72,.007,runner,.007,.032],[reach,.006,runner,.006,.025]])
    cast('steel',[[-.012,.028,runner,.016,.03],[.026,.033,runner,.022,.034],[reach*.72,.025,runner,.016,.032],[reach,.015,runner,.008,.025]])
    if(h.far)continue
    cast('armor',[[.023,.049,runner,.006,.027],[reach*.48,.046,runner,.008,.031],[reach*.73,.037,runner,.006,.03],[reach-.009,.022,runner,.005,.025]])
    cast('trim',[[reach-.013,.021,runner,.003,.025],[reach+.002,.013,runner,.003,.022]])
    // Locking plate and exposed cap of the transverse pin.
    const cap=(v:number)=>at(0,pin,v*side)
    h.bar('armor',cap(.032),cap(.053),.035)
    h.bar('trim',cap(.032),cap(.036),.036)
    h.bar('recess',cap(.061),cap(.064),.023)
    h.bar('steel',cap(.064),cap(.068),.018)
    h.bar('trim',cap(.068),cap(.071),.009)
    h.bar('recess',at(reach*.44,.049,runner),at(reach*.44,.056,runner),.007)
  }
}

// The lighter Outrider runs a shorter four-point suspension.
export function spiderCarriage(id:string,far:boolean){
  if(id==='arachne')return weaverLegs(far)
  const base=new Workshop(far)
  const mounts=[-1,1]
  for(const s of [-1,1])for(const station of mounts){
    const hip=vec(station*.158,0,s*.152)
    const fore=station*.623
    const radial=vec(fore,0,Math.sqrt(1-fore*fore)*s)
    const axis=radial.clone().cross(up)
    const at=(u:number,h:number)=>offset(vec(0,h,0),radial,u)
    const a=at(.006,0)
    const b=at(.132,-.055)
    const c=at(.292,.185)
    const d=at(.514,-.226)
    const foot=-.293
    const leg=new Workshop(far)
    leg.root.name='limb'
    leg.root.position.copy(hip)
    base.root.add(leg.root)
    base.journal(hip,axis,.062,.063)
    base.bar('steel',vec(hip.x,.052,0),offset(hip,up,.024),.059)
    leg.bar('steel',a,b,.048,.032)
    leg.journal(b,axis,.043,.053)
    leg.journal(c,axis,.057,.054)
    const shin=new Workshop(far),shoe=new Workshop(far)
    shin.root.name='shin'
    shoe.root.name='shoe'
    leg.root.userData.knee=c
    leg.root.userData.ankle=d
    leg.root.add(shin.root,shoe.root)
    const upper=c.clone().sub(b).normalize(),length=b.distanceTo(c)
    const lower=d.clone().sub(c).normalize(),run=c.distanceTo(d)
    leg.shell('steel',[[0,0,0,.032,.035],[length,0,0,.044,.044]],b,upper,axis)
    leg.shell('armor',[[.003,.034,0,.018,.049],[length*.48,.048,0,.026,.052],[length,.055,0,.017,.037]],b,upper,axis)
    // Paired pressure cans sit proud of the upper spar. Follow the
    // live limb transform through a step, including on the rear pair.
    for(const side of [-1,1]){
      const p=offset(b,axis,.052*side),q=offset(c,axis,.059*side)
      leg.bar('steel',p,between(p,q,.6),.023,.02)
      leg.bar('trim',between(p,q,.58),q,.011)
      if(!far){
        leg.bar('recess',between(p,q,.53),between(p,q,.62),.024)
        leg.bar('steel',between(p,q,.61),between(p,q,.66),.018)
      }
    }
    // Forked knee guards flare out above the trunnions.
    for(const side of [-1,1]){
      leg.shell('armor',[[-.134,.026,.042*side,.012,.011],[-.025,.048,.071*side,.047,.018],[.032,.036,.072*side,.037,.016],[.074,-.016,.052*side,.009,.009]],c,radial,axis)
      leg.bar('trim',offset(c,axis,.076*side),offset(c,axis,.09*side),.014)
    }
    shin.bar('recess',c,d,.037,.018)
    for(const flank of [-1,1]){
      // Twin telescoping rods run inboard of the greave.
      const rodA=offset(between(c,d,.044),axis,.029*flank)
      const rodB=offset(d,axis,.029*flank)
      shin.bar('trim',rodA,rodB,.011)
      shin.bar('steel',rodA,between(rodA,rodB,.663),.019)
      shin.bar('recess',between(rodA,rodB,.633),between(rodA,rodB,.689),.021)
      if(!far){
        const p=offset(b,axis,.038*flank),q=offset(c,axis,.038*flank)
        leg.bar('trim',p,q,.009)
        leg.bar('steel',p,between(p,q,.57),.015)
        leg.bar('brass',between(p,q,.541),between(p,q,.59),.016)
      }
    }
    // The lower fork overlaps the upper guard but terminates above
    // the foot pivot. Shorter rear fairings expose more of the ram.
    const guard=(tag:Surface,rows:Rib[])=>shin.shell(tag,rows,c,lower,axis)
    const front=station>0,end=front?.895:.81
    guard('steel',[[.035,.028,0,.022,.042],[run*.28,.032,0,.031,.057],[run*.6,.031,0,.019,.045],[run*end,.022,0,.012,.027]])
    guard('armor',[[run*.358,.048,0,.021,.056],[run*.57,.049,0,.019,.049],[run*(end-.057),.033,0,.017,.034],[run*end,.029,0,.014,.028]])
    guard('recess',[[run*.31,.058,0,.015,.061],[run*.443,.058,0,.011,.052]])
    guard('armor',[[-.016,.036,0,.018,.036],[run*.116,.05,0,.028,.06],[run*.283,.056,0,.029,.066],[run*.419,.055,0,.019,.056]])
    if(!far){
      const normal=axis.clone().cross(lower)
      const point=(t:number,h:number,z:number)=>offset(offset(offset(c,lower,t*run),normal,h),axis,z)
      // An inset service door with two retaining pins and lateral
      // hinge. The unbroken lower shell doubles as the dust deflector.
      guard('steel',[[run*.12,.076,0,.005,.036],[run*.272,.084,0,.005,.042],[run*.371,.077,0,.004,.038]])
      guard('armor',[[run*.14,.08,0,.004,.032],[run*.272,.088,0,.004,.038],[run*.348,.082,0,.003,.033]])
      guard('team',[[run*.433,.068,0,.003,.047],[run*.477,.068,0,.003,.046]])
      for(const side of [-1,1]){
        shin.bar('steel',point(.155,.082,.023*side),point(.155,.087,.023*side),.006)
      }
      shin.bar('steel',point(.34,.083,-.026),point(.34,.083,.026),.006)
      const rear=offset(c,radial,-.041),toe=offset(d,radial,-.023)
      shin.bar('steel',rear,between(rear,toe,.59),.012)
      shin.bar('trim',between(rear,toe,.59),toe,.007)
    }
    landingPad(shoe,d,radial,axis,foot,front)
  }
  return base.root
}

// Each curved fin is a sandwich of two independently shaped spar caps,
// a recessed matrix, and fan-folded thermal vanes.
function blade(h:Workshop,s:number){
  const path=(t:number)=>{
    const bow=Math.sin(Math.PI*t)
    return {x:-.086-.563*t,y:.144+.295*t+.063*bow,z:s*(.142+.283*t+.051*bow),r:.068*(1-t)+.013*t+.033*bow}
  }
  const ribs=(mat:Surface,k:number,y:number,d:number,r:number)=>{
    const sections:Rib[]=[]
    for(let i=0;i<=8;i++){
      const p=path(i/8)
      sections.unshift([p.x,p.y+y,p.z+s*k*p.r,d,r*p.r])
    }
    h.shell(mat,sections)
  }
  ribs('recess',0,0,.041,1)
  ribs('steel',0,-.041,.013,.94)
  ribs('armor',-.936,.038,.021,.145)
  ribs('armor',.92,.034,.023,.162)
  ribs('brass',0,.037,.007,.79)
  // Removable pressure covers divide the sail into three exposed banks.
  // Raise the root further than the tip to taper the trailing silhouette.
  for(const [a,b] of [[.086,.253],[.429,.513],[.708,.784],[.914,.997]]){
    const rows:Rib[]=[]
    for(const t of [a,a+.016,b-.016,b]){
      const p=path(t),lip=t===a||t===b
      rows.unshift([p.x,p.y+.034,p.z,lip?.031:.047-t*.013,p.r*(lip?1.13:1.23)])
    }
    h.shell('armor',rows)
    const p=path((a+b)*.5)
    if(!h.far){
      for(const sign of [-1,1]){
        const k=p.z+p.r*sign*.72
        h.bar('steel',vec(p.x,p.y+.052,k),vec(p.x,p.y+.086-.013*b,k),.009)
      }
    }
  }
  const root=path(.184)
  h.journal(vec(root.x,root.y+.034,root.z),up,.054,.046)
  h.bar('steel',vec(-.322,.127,s*.117),vec(-.336,.351,s*.318),.022,.012)
  if(!h.far)for(let i=5;i<36;i++){
    const p=path(i/36)
    h.bar('steel',vec(p.x,.046+p.y,p.z-.79*p.r),vec(p.x,.046+p.y,p.z+.79*p.r),.0038)
  }
  h.shell('armor',[[-.186,.207,s*.202,.043,.091],[-.103,.177,s*.156,.049,.096],[-.066,.144,s*.121,.037,.072]])
}

export function spiderChassis(id:string,far:boolean,arms:ModuleDef[]){
  if(id==='arachne')return weaverBody(far,arms[0]?.mount==='XL'?arms[0].id:undefined,arms.filter(m=>m.mount==='L').map(m=>m.id))
  const h=new Workshop(far)
  const x=.377
  h.shell('steel',[[-.379,.096,0,.061,.089],[-.22,.08,0,.103,.134],[.169,.083,0,.102,.138],[x,.085,0,.037,.077]])
  h.shell('armor',[[-.312,.127,0,.053,.099],[-.157,.149,0,.084,.159],[.165,.144,0,.084,.137],[x-.064,.103,0,.039,.106],[x,.077,0,.027,.084]])
  {
    h.bar('steel',vec(0,.135,0),vec(0,.242,0),.169,.141)
    h.bar('recess',vec(0,.238,0),vec(0,.253,0),.148)
    h.bar('trim',vec(0,.253,0),vec(0,.267,0),.137)
  }
  for(const s of [-1,1]){
    const q=vec(0,0,s)
    h.shell('armor',[[-.264,.103,s*.136,.045,.058],[-.11,.118,s*.144,.083,.061],[.148,.118,s*.138,.078,.067],[.291,.097,s*.132,.039,.046]])
    h.shell('team',[[-.121,.117,s*.145,.083,.063],[-.066,.119,s*.144,.084,.065]])
    h.shell('steel',[[-.178,.064,s*.129,.035,.067],[.116,.058,s*.149,.036,.058],[.242,.036,s*.121,.018,.038]])
    h.journal(vec(.212,.126,s*.142),q,.045,.039)
    h.shell('armor',[[.139,.137,s*.141,.049,.05],[.277,.173,s*.155,.059,.046],[.407,.164,s*.128,.043,.036],[.537,.096,s*.069,.004,.005]])
    h.shell('trim',[[.31,.14,s*.155,.009,.043],[.407,.124,s*.128,.007,.027],[.525,.091,s*.071,.003,.004]])
    h.bar('recess',vec(x-.04,.078,s*.04),vec(x+.008,.078,s*.04),.032)
    h.bar('glass',vec(x+.008,.078,s*.04),vec(x+.017,.078,s*.04),.024)
    h.bar('light',vec(x+.017,.078,s*.04),vec(x+.02,.078,s*.04),.012)
    {
      blade(h,s)
      // Forward gimballed scopes sit at the ends of short swept braces
      // either side of the needle. Keep a slot under the long combiner
      // and a clear firing lane down the axis of the carriage.
      h.shell('steel',[[.142,.123,s*.169,.043,.032],[.271,.11,s*.222,.042,.042],[.362,.106,s*.227,.035,.038],[.488,.077,s*.146,.016,.024]])
      h.shell('armor',[[.136,.142,s*.183,.028,.019],[.235,.153,s*.239,.033,.04],[.316,.133,s*.251,.041,.038],[.424,.129,s*.214,.023,.024]])
      h.bar('steel',vec(.302,.099,s*.224),vec(.463,.095,s*.21),.046,.032)
      h.bar('glass',vec(.463,.095,s*.21),vec(.474,.094,s*.209),.028,.024)
      if(!far){
        h.bar('light',vec(.474,.094,s*.209),vec(.479,.094,s*.208),.012,.011)
        h.journal(vec(.242,.139,s*.223),up,.031,.048)
        h.bar('trim',vec(.304,.116,s*.167),vec(.405,.097,s*.201),.007)
        h.bar('steel',vec(.245,.125,s*.166),vec(.352,.108,s*.18),.014)
        h.shell('trim',[[.219,.168,s*.269,.004,.005],[.317,.161,s*.281,.006,.008],[.413,.138,s*.236,.004,.005]])
      }
      // Sloping brow meets the long, ventral needle.
      h.shell('armor',[[.096,.175,s*.116,.041,.077],[.281,.193,s*.109,.055,.066],[.499,.093,s*.068,.027,.049],[.643,.019,s*.024,.008,.014]])
      h.shell('team',[[.173,.197,s*.112,.037,.071],[.206,.198,s*.11,.043,.071]])
      h.bar('steel',vec(.279,.071,s*.044),vec(.635,.014,s*.011),.029,.014)
      h.bar('trim',vec(.63,.014,s*.011),vec(.73,-.003,s*.007),.013,.006)
    }
    if(!far){
      for(const z of [.11,.135]){
        h.bar('trim',vec(.06,.183,s*z),vec(.245,.154,s*z),.009)
        h.bar('steel',vec(.184,.161,s*z),vec(.356,.148,s*z),.017)
      }
      for(let j=0;j<7;j++){
        const a=.027+j*.017
        h.shell('steel',[[a,.114,s*.205,.036,.006],[a+.008,.114,s*.205,.029,.006]])
      }
      h.bar('steel',vec(-.131,.178,s*.161),vec(-.131,.289,s*.161),.004)
      h.bar('trim',vec(-.131,.289,s*.161),vec(-.131,.346,s*.161),.0017)
    }
  }
  return h.root
}
