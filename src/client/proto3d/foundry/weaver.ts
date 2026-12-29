import * as T from 'three'
import type { Surface } from './hulls.ts'

export const arachneRing = [.218,.345] as const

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
function landingPad(h:Workshop,d:V,radial:V,axis:V,floor:number,front:boolean,heavy:boolean) {
  const heel=vec(d.x,floor,d.z), pin=d.y-floor
  const reach=(front?.139:.113)*(heavy?1:.83)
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
    if(heavy){
      h.bar('trim',at(reach*.44,.055,runner),at(reach*.44,.057,runner),.004)
      for(const a of [.42,2.52,4.62]){
        const boss=offset(offset(d,up,.025*Math.sin(a)),radial,.025*Math.cos(a))
        h.bar('trim',offset(boss,axis,.058*side),offset(boss,axis,.064*side),.004)
      }
    }
  }
}

// All four Weaver legs have a thigh, a reverse rocker and a load strut.
// The lighter Outrider runs a shorter four-point suspension.
export function spiderCarriage(id:string,far:boolean){
  const heavy=id==='arachne', base=new Workshop(far)
  const mounts=[-1,1]
  for(const s of [-1,1])for(const station of mounts){
    const hip=vec(station*(heavy?.187:.158),0,s*(heavy?.193:.152))
    const fore=station*(heavy?.646:.623)
    const radial=vec(fore,0,Math.sqrt(1-fore*fore)*s)
    const axis=radial.clone().cross(up)
    const at=(u:number,h:number)=>offset(vec(0,h,0),radial,u)
    const a=at(.006,0)
    const b=heavy?at(.175,-.089):at(.132,-.055)
    const c=heavy?at(.406,.126):at(.292,.185)
    const d=heavy?at(.657,-.365):at(.514,-.226)
    const foot=heavy?-.445:-.293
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
      if(heavy){
        shin.shell('armor',[[.03,.017,.048*side,.021,.026],[run*.32,.034,.065*side,.032,.027],[run*.68,.012,.052*side,.015,.015]],c,lower,axis)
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
        if(!heavy)continue
        // Return cleat fixed to the chamfer on the lower dust cover.
        guard('steel',[[run*.58,.05,.045*side,.011,.005],[run*.653,.042,.041*side,.009,.006],[run*.73,.036,.036*side,.006,.004]])
        const shaft=(k:number)=>point(k,.005,.055*side)
        shin.bar('steel',shaft(.414),shaft(.693),.016,.014)
        shin.bar('trim',shaft(.692),shaft(.919),.008)
        shin.bar('recess',shaft(.681),shaft(.715),.017)
        shin.bar('steel',shaft(.912),offset(d,axis,.046*side),.012)
        guard('steel',[[run*.315,.032,.064*side,.018,.009],[run*.392,.031,.064*side,.024,.012],[run*.473,.01,.055*side,.015,.011]])
      }
      shin.bar('steel',point(.34,.083,-.026),point(.34,.083,.026),.006)
      const rear=offset(c,radial,-.041),toe=offset(d,radial,-.023)
      shin.bar('steel',rear,between(rear,toe,.59),.012)
      shin.bar('trim',between(rear,toe,.59),toe,.007)
    }
    landingPad(shoe,d,radial,axis,foot,front,heavy)
  }
  return base.root
}

// Two banks of replaceable copper evaporators brace the mass driver.
// The ring is inclined in three dimensions and split at the crown to
// leave the breech open for service. Its ribs are real curved sections.
function collector(h:Workshop,s:number){
  const at=(t:number,r:number,b:number)=>{
    const a=t*1.31+.182, d=r*Math.cos(a)
    return vec(-.232-d*.708+b*.707,.158+d*.707+b*.708,.375*s*Math.sin(a)*r/.29)
  }
  function segment(m:Surface,a:number,b:number,ri:number,ro:number,depth:number,w:number){
    const mid=(a+b)/2,center=(ri+ro)/2
    const p=at(mid,center,depth)
    const along=at(b,center,depth).sub(at(a,center,depth)).normalize()
    const cross=vec(.707,.708,0)
    const out=cross.clone().cross(along).normalize()
    const rows:Rib[]=[]
    const steps=h.far?1:b-a>.12?5:2
    for(let j=0;j<=steps;j++){
      const t=a+(b-a)*j/steps
      const q=at(t,center,depth).sub(p)
      rows.push([q.dot(along),q.dot(out),0,(ro-ri)/2,w])
    }
    h.shell(m,rows,p,along,cross)
  }
  for(let j=0;j<6;j++){
    const a=j/6,b=(j+1)/6
    segment('recess',a,b,.206,.335,-.017,.04)
    segment('armor',a+.005,b-.005,.286,.346,-.006,.052)
    segment('steel',a,b,.189,.211,.015,.034)
    segment('brass',a,b,.211,.283,.021,.008)
    segment('steel',a,a+.012,.199,.316,.03,.023)
    if(!h.far){
      segment('steel',a+.014,b-.014,.301,.333,.048,.007)
      for(let i=1;i<8;i++){
        const v=a+i/48
        h.bar('brass',at(v,.213,.04),at(v,.287,.041),.006)
        h.bar('recess',at(v+.01,.214,.036),at(v+.01,.287,.037),.004)
      }
      for(const t of [a+.03,b-.03])h.bar('trim',at(t,.319,.052),at(t,.319,.061),.007)
    }
  }
  h.shell('steel',[[-.437,.227,s*.159,.038,.033],[-.317,.109,s*.206,.062,.06],[-.211,.082,s*.275,.061,.064],[-.152,.083,s*.227,.042,.041]])
  h.bar('trim',vec(-.174,.134,s*.149),at(.331,.224,-.025),.017)
  // Feed and return headers wrap the collector. The end cans and the
  // centre yoke interrupt the radial fins and clamp the manifolds.
  for(const t of [.028,.49,.921]){
    segment('steel',t-.022,t+.069,.176,.371,.019,.052)
    segment('armor',t-.012,t+.056,.194,.365,.074,.022)
    if(!h.far){
      h.bar('steel',at(t+.02,.257,.079),at(t+.02,.257,.111),.021)
      h.bar('trim',at(t+.02,.257,.111),at(t+.02,.257,.119),.013)
    }
  }
  if(!h.far)for(const r of [.192,.352]){
    for(let j=0;j<18;j++)h.bar('steel',at(j/18,r,.054),at((j+1)/18,r,.054),.009)
  }
  h.bar('steel',vec(-.201,.112,s*.183),at(.927,.285,.024),.032,.021)
  h.bar('trim',at(.927,.225,.021),at(.927,.298,.022),.027)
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

export function spiderChassis(id:string,far:boolean){
  const heavy=id==='arachne',h=new Workshop(far)
  const x=heavy?.45:.377
  h.shell('steel',[[-.379,.096,0,.061,.089],[-.22,.08,0,.103,.134],[.169,.083,0,.102,.138],[x,.085,0,.037,.077]])
  h.shell('armor',[[-.312,.127,0,.053,.099],[-.157,.149,0,.084,.159],[.165,.144,0,.084,.137],[x-.064,.103,0,.039,.106],[x,.077,0,.027,.084]])
  if(heavy){
    // A swept saddle ties both optical spars to the forward bearing.
    // Leave the descending arc between the two outriggers open.
    const [ax,ay]=arachneRing
    h.shell('steel',[[-.118,.185,0,.037,.079],[.032,.213,0,.062,.128],[.174,.226,0,.088,.144],[.287,.223,0,.078,.103],[.385,.138,0,.029,.049]])
    h.shell('armor',[[-.136,.208,0,.018,.057],[.048,.256,0,.031,.107],[.152,.275,0,.043,.113],[.28,.25,0,.052,.095],[.34,.181,0,.021,.067]])
    h.bar('recess',vec(ax,ay-.096,0),vec(ax,ay-.027,0),.134,.121)
    h.bar('steel',vec(ax,ay-.027,0),vec(ax,ay-.011,0),.119)
    h.bar('trim',vec(ax,ay-.011,0),vec(ax,ay,0),.107)
    for(const s of [-1,1]){
      h.shell('armor',[[.033,.174,s*.129,.028,.013],[.158,.237,s*.145,.046,.025],[.223,.243,s*.14,.036,.021],[.314,.207,s*.132,.012,.008]])
      h.bar('steel',vec(.002,.184,s*.134),vec(.135,.253,s*.149),.016,.021)
      if(!far){
        h.bar('trim',vec(-.063,.156,s*.139),vec(.053,.209,s*.141),.009)
        h.journal(vec(.158,.245,s*.155),vec(0,0,s),.026,.012)
      }
    }
  }else{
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
    h.shell('armor',[[.139,.137,s*.141,.049,.05],[.277,.173,s*.155,.059,.046],[.407,.164,s*.128,.043,.036],[heavy?.686:.537,heavy?.236:.096,s*.069,.004,.005]])
    h.shell('trim',[[.31,.14,s*.155,.009,.043],[.407,.124,s*.128,.007,.027],[heavy?.661:.525,heavy?.22:.091,s*.071,.003,.004]])
    h.bar('recess',vec(x-.04,.078,s*.04),vec(x+.008,.078,s*.04),.032)
    h.bar('glass',vec(x+.008,.078,s*.04),vec(x+.017,.078,s*.04),.024)
    h.bar('light',vec(x+.017,.078,s*.04),vec(x+.02,.078,s*.04),.012)
    if(heavy){
      collector(h,s)
      // Triangulate the long forward spars around two independent
      // rangefinders. Keep the centre clear below the main gun.
      h.shell('steel',[[.291,.138,s*.139,.044,.027],[.396,.133,s*.136,.039,.038],[.547,.19,s*.101,.016,.022]])
      h.shell('armor',[[.3,.163,s*.16,.035,.017],[.397,.157,s*.164,.038,.026],[.511,.184,s*.127,.022,.019]])
      if(!far){
        h.bar('steel',vec(.38,.128,s*.137),vec(.473,.153,s*.127),.027,.021)
        h.bar('glass',vec(.473,.153,s*.127),vec(.481,.155,s*.126),.016)
        h.bar('trim',vec(.395,.103,s*.146),vec(.552,.178,s*.105),.006)
        h.bar('steel',vec(.315,.122,s*.154),vec(.407,.111,s*.145),.013)
      }
    }
    else {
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
