import * as T from 'three'
import type {Surface} from './hulls.ts'
import type {Drive} from './rolling.ts'

const V=T.Vector3, tau=2*Math.PI
type Finish=Surface|'tread'|'sidewall'|'wheel'

// Each axle is [longitudinal position / length, half-track / width].
// The entire running gear is machined in units of width, at hub height.
// The narrower leading pair of the 6x6 steers beneath the nose forks.
export const trucks={
  jackal:{radius:.194,half:.082,axles:[[.337,.307],[-.122,.403],[-.374,.403]]},
  mastiff:{radius:.186,half:.078,axles:[[.352,.403],[.134,.403],[-.131,.403],[-.355,.403]]},
} as const

// A row of continuous dogleg blocks per flank. Slip the two rows by half
// a pitch so the contact patch never falls into a gap on both shoulders.
// The lugs carry on over the round sidewall, leaving a shallow mud channel.
function crossCountry(r:number,w:number){
  const p:number[]=[],index:number[]=[]
  const segments=28
  for(let i=0;i<segments;i++)for(const side of [-1,1]){
    const offset=i+(side===1?.5:0)
    const at=(u:number,v:number,rho:number)=>{
      const a=(offset+u)*tau/segments
      return [Math.sin(a)*rho*r,-Math.cos(a)*rho*r,side*v*w]
    }
    function quad(a:number[],b:number[],c:number[],d:number[]){
      const j=p.length/3
      p.push(...a,...b,...c,...d)
      if(side<0)index.push(j,j+2,j+1,j,j+3,j+2)
      else index.push(j,j+1,j+2,j,j+2,j+3)
    }
    // Each cross section sweeps from root to chamfered contact face.
    const sections=[
      [-.055,-.02,.43,.883,.962],[.047,0,.47,.881,1],
      [.415,.17,.60,.86,1],[.61,.077,.66,.867,.994],
      [.823,.22,.82,.82,.955],[.953,.29,.901,.795,i%2?.889:.843],
      [1.038,.425,.784,.782,i%2?.832:.797]
    ].map(([v,a,b,h,k])=>[at(a-.038,v,h),at(a,v,k),at(b,v,k),at(b+.038,v,h)])
    for(let j=1;j<sections.length;j++){
      const A=sections[j-1],B=sections[j]
      for(let k=0;k<3;k++)quad(A[k],A[k+1],B[k+1],B[k])
    }
    const [a,b,c,d]=sections[0], [e,f,g,h]=sections.at(-1)!
    quad(d,c,b,a);quad(e,f,g,h)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setIndex(index);geo.computeVertexNormals()
  return geo
}

// Construct the tire and hub tooling once per casting. Spindle sleeves,
// CTIS lines and locking nuts rotate with the asymmetric outer wheel dish.
function tire(r:number,w:number,far:boolean){
  const group=new T.Group()
  function add(geo:T.BufferGeometry,tag:Finish){
    const mesh=new T.Mesh(geo)
    mesh.name=tag;group.add(mesh)
    return mesh
  }
  function spin(tag:Finish,outline:number[][],n=32){
    const path=outline.map(([radius,z])=>new T.Vector2(r*radius,w*z))
    return add(new T.LatheGeometry(path,n).rotateX(Math.PI/2),tag)
  }
  const hex=new T.CylinderGeometry(1,1,1,6).rotateX(Math.PI/2)
  const disc=new T.CylinderGeometry(1,1,1,far?8:20).rotateX(Math.PI/2)
  function boss(tag:Finish,x:number,y:number,z:number,R:number,D:number,geo=disc){
    const m=add(geo,tag)
    m.position.set(x*r,y*r,z*w);m.scale.set(R*r,R*r,D*w)
    return m
  }
  if(far){
    spin('rubber',[[.40,-.92],[.87,-.94],[1,-.62],[1,.62],[.88,.955],[.43,.955]],12)
    boss('steel',0,0,0,.50,1.85)
    boss('wheel',0,0,.963,.39,.13)
    return group
  }
  spin('sidewall',[[.46,-.90],[.6,-.983],[.753,-1.006],[.822,-.965],[.902,-.76],[.919,-.59],
    [.919,.59],[.902,.76],[.822,.965],[.753,1.006],[.57,.99],[.46,.90],[.46,-.90]],40)
  spin('sidewall',[[.541,.962],[.565,1.025],[.589,1.03],[.608,.98],
    [.72,.986],[.756,1.022],[.781,1.02],[.796,.98]])
  add(crossCountry(r,w),'tread').userData.tread=true
  // Recessed steel rim, outer retaining ring and ventilated dish.
  boss('steel',0,0,-.125,.491,1.59)
  spin('steel',[[.483,.512],[.499,.824],[.528,.909],[.536,.987],[.516,1.007],
    [.45,1.008],[.42,.938],[.40,.903],[.39,.696]])
  spin('wheel',[[.212,.69],[.302,.743],[.389,.914],[.413,.935],[.409,.974],
    [.35,.974],[.315,.897],[.242,.817],[.19,.803]])
  spin('recess',[[.195,.741],[.199,.91],[.185,.975],[.142,.987],[.134,.93]])
  boss('wheel',0,0,.864,.15,.292)
  boss('steel',0,0,1.014,.11,.046,hex)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    const polar=(tag:Finish,d:number,w:number,R:number,t:number,offset=0)=>
      boss(tag,Math.cos(a+offset)*d,Math.sin(a+offset)*d,w,R,t,hex)
    polar('wheel',.484,1.018,.017,.045)
    polar('recess',.338,.943,.046,.093)
    polar('steel',.25,.826,.025,.08,.26)
    if(i%3===1)for(let j=0;j<3;j++){
      const m=polar('sidewall',.65,1.008,.041,.023,j*.062)
      m.scale.y*=.44
      m.rotation.z=a+j*.062+.19
    }
  }
  for(let j=0;j<28;j++){
    const a=tau*j/28
    const lug=boss('sidewall',Math.sin(a)*.777,-Math.cos(a)*.777,1.011,.047,.052)
    lug.scale.y*=1.38
    lug.rotation.z=a-.23
  }
  const hose=new T.CatmullRomCurve3([[0,0,1.04],[.086,.028,1.071],[.209,.08,1.04],[.368,.089,.964]]
    .map(([x,y,z])=>new V(x*r,y*r,z*w)))
  add(new T.TubeGeometry(hose,9,.012*r,5,false),'steel')
  boss('brass',.368,.089,.984,.024,.065,hex)
  return group
}

export function truckGear(far:boolean,chassis:string,width:number,length:number){
  const truck=trucks[chassis as keyof typeof trucks]
  if(!truck)throw Error('Missing axle plan for '+chassis)
  const {radius,half,axles}=truck
  const rear=(axles.at(-1)![0]+axles.at(-2)![0])*.5
  const wheel=tire(radius,half,far),group=new T.Group()
  const round=new T.CylinderGeometry(1,1,1,8)
  const block=new T.BoxGeometry()
  const up=new V(0,1,0)
  for(const [axle,track] of axles)for(const side of [-1,1]){
    const x=axle*length/width
    const at=(a:number,y:number,z:number)=>new V(x+a,y,side*z)
    const hub=wheel.clone()
    hub.position.set(x,0,side*track)
    // Rotate the dish to face out. Tread direction stays common to both sides.
    if(side<0)for(const m of hub.children){
      if(m.userData.tread)continue
      m.position.z=-m.position.z
      m.position.x=-m.position.x
      m.rotateOnWorldAxis(up,Math.PI)
    }
    // Both trucks use the same .0 hub height. Store the steering
    // lever in that lane so each axle needs no extra GPU attribute.
    const leverage=axle>0?(axle-rear)/(axles[0][0]-rear):0
    if(!far)hub.children.forEach(m=>m.userData.drive=[x,-1-leverage,radius,track*side] satisfies Drive)
    group.add(hub)
    const inner=track-half, len=inner-.101
    const move:Drive=[.112,inner,0,1]
    function link(tag:Finish,shape:T.BufferGeometry){
      const mesh=new T.Mesh(shape)
      mesh.name=tag;group.add(mesh)
      if(!far)mesh.userData.drive=move
      return mesh
    }
    function rod(tag:Finish,a:T.Vector3,b:T.Vector3,r:number,box=false){
      const axis=b.clone().sub(a),m=link(tag,box?block:round)
      const d=box?2*r:r
      m.position.lerpVectors(a,b,.5)
      m.scale.set(d,axis.length(),d)
      m.quaternion.setFromUnitVectors(up,axis.normalize())
    }
    const lead=axle>0?-1:1
    const upright=at(0,-.027,inner+.006)
    for(const j of [-1,1]){
      const dx=.10*j+.037*lead
      rod('steel',at(dx,.01,.092),upright,.018,true)
      if(!far){
        rod('steel',at(dx,.078,.117),at(0,.036,inner),.012)
        rod('recess',at(dx-.023,.014,.118),at(dx+.023,.014,.118),.026)
        rod('trim',at(dx-.026,.014,.118),at(dx+.026,.014,.118),.012)
      }
    }
    if(far)continue
    rod('recess',at(0,-.049,inner),at(0,.055,inner),.026)
    rod('steel',at(0,.018,.059),at(0,0,inner+.015),.019)
    for(let k=0;k<4;k++){
      const z=inner-.013-k*.011
      rod('rubber',at(0,0,z),at(0,0,z-.008),.031-k*.0025)
    }
    const top=at(lead*.055,.149,.115),end=at(0,-.018,inner-.013)
    const strut=(t:number)=>top.clone().lerp(end,t)
    rod('trim',top,end,.009)
    rod('steel',top,strut(.55),.017)
    for(const k of [.1,.73])rod('steel',strut(k),strut(k+.044),.03)
    const axis=end.clone().sub(top).normalize()
    const a=new V(1,0,0).cross(axis).normalize(),b=a.clone().cross(axis)
    class Coil extends T.Curve<T.Vector3>{
      constructor(){super()}
      getPoint(t:number){
        const theta=t*tau*(len>.15?5:4)
        return strut(.142+.59*t).addScaledVector(a,.023*Math.cos(theta)).addScaledVector(b,.023*Math.sin(theta))
      }
    }
    link('brass',new T.TubeGeometry(new Coil(),42,.0043,5,false))
  }
  return {group,radius}
}
