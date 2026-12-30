import * as T from 'three'
import { contactPhase, spiderStride } from './giantGait.ts'

type Finish='steel'|'armor'|'recess'|'rubber'|'trim'
type Section=[station:number,back:number,face:number,halfWidth:number]
type Point=[number,number,number]

// The four sets of journals are radial. Model each link in metres along its own
// load axis, with the twin shock rods on the outward face of the lower casting.
export function matriarchLegs(far:boolean){
  const group=new T.Group()
  const tube=new T.CylinderGeometry(1,1,1,far?7:16)
  const bolt=new T.CylinderGeometry(1,1,1,6)
  const reach=Math.hypot(1.91,2.67), knee=1.54, drop=2.64
  const length=Math.hypot(reach-knee,drop)
  for(const dir of [1,-1])for(const side of [1,-1]){
    const leg=new T.Group(),shin=new T.Group(),shoe=new T.Group()
    leg.name='limb';shin.name='shin';shoe.name='shoe'
    leg.position.set(dir*2,3.25,side*2.25)
    group.add(leg)
    leg.add(shin,shoe)
    const x=dir*1.91/reach,z=side*2.67/reach
    function point(u:number,h:number,v:number){
      return new T.Vector3(x*u-z*v,h,z*u+x*v)
    }
    const K=point(knee,0,0), A=point(reach,-drop,0)
    leg.userData.knee=K
    leg.userData.ankle=A
    function link(target:T.Group,origin:T.Vector3,du:number,dh:number) {
      const at=([t,q,v]:Point)=>point(du*t-dh*q,dh*t+du*q,v).add(origin)
      function mesh(tag:Finish,geometry:T.BufferGeometry){
        const m=new T.Mesh(geometry)
        m.name=tag
        target.add(m)
        return m
      }
      function rod(tag:Finish,a:Point,b:Point,r:number,hex=false){
        const p=at(a),q=at(b),m=mesh(tag,hex?bolt:tube)
        m.position.lerpVectors(p,q,.5)
        m.scale.set(r,p.distanceTo(q),r)
        m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize())
      }
      // Cut corners taper independently of the depth of a casting.
      function shell(tag:Finish,rows:Section[],offset=0,cut=.26){
        const verts:number[]=[],idx:number[]=[]
        for(const [i,[t,lo,hi,r]] of rows.entries()){
          const d=Math.min(r*cut,(hi-lo)*.32)
          const ring=far?[[hi,r],[lo,r],[lo,-r],[hi,-r]]:
            [[hi,r-d],[hi-d,r],[lo+d,r],[lo,r-d],[lo,-r+d],[lo+d,-r],[hi-d,-r],[hi,-r+d]]
          const n=ring.length,j=n*i
          for(const [k,[q,v]] of ring.entries()){
            verts.push(...at([t,q,v+offset]).toArray())
            const a=j+k,b=j+(k+1)%n
            if(i)idx.push(a-n,b-n,b,a-n,b,a)
          }
          for(let k=1;k<n-1;k++){
            if(i===0)idx.push(0,k+1,k)
            if(i===rows.length-1)idx.push(j,j+k,j+k+1)
          }
        }
        const g=new T.BufferGeometry()
        g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
        g.setIndex(idx)
        const flat=g.toNonIndexed()
        flat.computeVertexNormals()
        mesh(tag,flat)
      }
      function journal(t:number,q:number,r:number,w:number){
        rod('recess',[t,q,-w],[t,q,w],r)
        for(const s of [-1,1]){
          function ring(from:number,to:number,rad:number,tag:Finish){
            rod(tag,[t,q,s*(w+r*from)],[t,q,s*(w+r*to)],r*rad)
          }
          ring(-.11,.09,.905,'steel')
          if(far)continue
          ring(.085,.131,.795,'trim')
          ring(.13,.17,.735,'recess')
          ring(.168,.204,.649,'steel')
          ring(.202,.219,.349,'recess')
          ring(.218,.249,.309,'steel')
          ring(.247,.26,.113,'trim')
          for(let j=0;j<8;j++){
            const a=t+Math.cos(j*Math.PI/4)*r*.537,b=q+Math.sin(j*Math.PI/4)*r*.537
            rod('trim',[a,b,s*(w+r*.202)],[a,b,s*(w+r*.232)],r*.054,true)
          }
        }
      }
      return {shell,rod,journal}
    }

    // Shallow fork from the hull. The lower compression beam takes the
    // standing load, the exposed upper cylinders control knee extension.
    const hip=link(leg,new T.Vector3(),1,0)
    hip.journal(.015,0,.542,.686)
    hip.shell('steel',[[-.24,-.395,.39,.5],[.33,-.484,.413,.603],[.6,-.429,.212,.435],[1.53,-.39,.193,.421]])
    hip.shell('armor',[[-.19,.13,.557,.57],[.24,.138,.588,.603],[.445,.13,.48,.536]])
    for(const s of [-1,1]){
      const v=s*.325
      hip.rod('trim',[.22,.345,v],[1.55,.345,v],.119)
      if(!far){
        hip.rod('steel',[.28,.345,v],[.983,.345,v],.157)
        hip.rod('recess',[.91,.345,v],[1.01,.345,v],.169)
        hip.rod('steel',[1.235,.345,v],[1.546,.345,v],.144)
        hip.rod('recess',[1.225,.345,v],[1.278,.345,v],.155)
        hip.rod('steel',[.82,-.201,.407*s],[1.52,-.201,.407*s],.13)
        hip.rod('rubber',[.23,-.224,s*.55],[.76,-.047,s*.484],.039)
        hip.rod('rubber',[.76,-.047,s*.484],[1.41,-.044,s*.495],.039)
        hip.shell('steel',[[.36,-.4,-.172,.093],[.63,-.453,-.13,.12],[1.42,-.341,-.104,.115]],s*.464)
      }
    }
    const lower=link(shin,K,(reach-knee)/length,-drop/length)
    lower.journal(0,0,.467,.708)
    lower.shell('steel',[[.04,-.411,.311,.52],[.86,-.496,.23,.542],[2.37,-.327,.157,.401],[length,-.228,.097,.31]])
    // The knee hood falls away from the cannon sweep. The lifting
    // eyes sit in the two side pockets, below the leading edge.
    lower.shell('armor',[[-.484,.082,.187,.348],[-.319,-.041,.434,.591],[.154,.31,.683,.619],[.83,.268,.711,.586],[.98,.224,.659,.506]])
    lower.shell('armor',[[-.468,-.178,.138,.409],[-.335,-.437,.355,.542],[-.153,-.416,.404,.584]])
    for(const s of [-1,1]){
      lower.shell('armor',[[.29,.286,.544,.082],[.571,-.278,.558,.124],[1.091,-.315,.368,.109],[1.359,-.19,.111,.083]],s*.544)
      const v=.231*s
      // Paired chrome pistons emerge from separate wipers below the hood.
      lower.rod('trim',[.728,.441,v],[2.334,.441,v],.129)
      if(!far){
        const sleeve=(tag:Finish,a:number,b:number,r:number)=>lower.rod(tag,[a,.441,v],[b,.441,v],r)
        sleeve('recess',.678,1.097,.203)
        sleeve('steel',1.074,1.186,.187)
        sleeve('recess',1.183,1.232,.163)
        sleeve('recess',1.83,2.37,.179)
        sleeve('steel',1.801,1.871,.181)
        sleeve('trim',1.783,1.808,.161)
        lower.shell('steel',[[.754,-.363,.114,.07],[1.81,-.37,.089,.084],[2.881,-.235,.032,.068]],s*.369)
        lower.rod('rubber',[.83,-.382,.503*s],[1.533,-.504,.403*s],.042)
        lower.rod('rubber',[1.533,-.504,.403*s],[2.491,-.352,.389*s],.042)
        lower.shell('steel',[[1.673,-.323,.079,.063],[1.919,-.338,.364,.081],[2.016,-.274,.318,.058]],s*.412)
        lower.rod('trim',[1.889,.134,.478*s],[1.889,.134,.512*s],.039,true)
        lower.shell('steel',[[2.049,-.273,.218,.057],[2.332,-.258,.312,.118],[2.731,-.193,.196,.08]],.386*s)
        for(const [t,q] of [[.642,.386],[.68,-.154],[.977,-.153],[1.013,.223]]){
          lower.rod('steel',[t,q,.599*s],[t,q,.676*s],.032,true)
        }
      }
    }
    // The shin plate wraps onto the ankle trunnion, leaving its cap free.
    lower.shell('armor',[[1.945,.168,.622,.432],[2.117,.082,.681,.494],[2.734,.021,.641,.431],[3.224,.193,.551,.288]])
    if(!far){
      lower.shell('steel',[[2.67,.612,.653,.396],[2.739,.557,.66,.403],[2.877,.522,.634,.355]])
      lower.shell('recess',[[2.729,.631,.666,.149],[2.846,.582,.646,.149]])
      lower.shell('armor',[[-.274,.328,.456,.416],[.161,.596,.716,.486],[.887,.604,.734,.432]])
      // The sacrificial lip unbolts from the outside of the joint.
      lower.shell('steel',[[.903,.607,.706,.481],[.996,.601,.665,.423]])
      for(const side of [-1,1]){
        const v=side*.569
        lower.rod('steel',[-.244,.411,v],[-.144,.55,v],.046)
        lower.rod('steel',[-.144,.55,v],[.021,.615,v],.046)
        lower.rod('steel',[.021,.615,v],[.135,.532,v],.046)
      }
      for(const s of [-1,1]){
        for(const [t,q,v] of [[.21,.712,.373],[.771,.738,.353],[2.153,.678,.343],[2.592,.65,.337],[3.017,.59,.232]]){
          lower.rod('steel',[t,q-.047,s*v],[t,q+.029,s*v],.026,true)
        }
      }
    }
    const foot=link(shoe,A,1,0)
    foot.journal(0,0,.329,.525)
    foot.shell('steel',[[-.81,-.563,-.44,.366],[-.502,-.584,-.182,.563],[.244,-.584,-.165,.589],[.473,-.571,-.322,.391]])
    for(const s of [-1,1]){
      foot.shell('armor',[[-.332,-.427,.084,.101],[-.12,-.329,.264,.111],[.184,-.373,.203,.108],[.417,-.421,-.173,.098]],.421*s)
      // Forged split claws with separate soles and a centre clearance for mud.
      const v=.328*s
      foot.shell('steel',[[-.137,-.566,-.209,.245],[.372,-.547,-.078,.247],[.690,-.533,-.298,.198],[.728,-.542,-.416,.162]],v)
      foot.shell('rubber',[[-.643,-.61,-.535,.208],[.492,-.61,-.509,.228],[.722,-.61,-.507,.154]],v)
      if(!far){
        foot.shell('steel',[[-.495,-.453,-.241,.14],[-.298,-.399,.066,.153],[-.157,-.277,.142,.153]],.393*s)
        foot.rod('steel',[.079,-.183,v],[.611,-.342,v],.098)
        foot.rod('trim',[.24,-.123,.326*s],[.257,-.04,.326*s],.035,true)
        foot.shell('armor',[[.239,-.291,-.09,.177],[.429,-.201,-.061,.196],[.662,-.362,-.244,.162]],v)
        foot.rod('steel',[.411,-.227,.471*s],[.411,-.227,.608*s],.11)
        foot.rod('trim',[.411,-.227,.606*s],[.411,-.227,.626*s],.064,true)
        foot.shell('steel',[[-.859,-.601,-.478,.138],[-.677,-.602,-.317,.149],[-.405,-.534,-.287,.12]],s*.404)
      }
    }
  }
  return group
}

// Rig.locomote advances one spider clock per 3.2 * (.14 + .17 * size)
// cells. Match stance speed after the size-four field scale is applied.
// A longer step would overextend the outboard knee in a diagonal strafe.
const strideMetres=2.14
export const matriarchPace=(k:number)=>3.2*(.14+.17*4)/(.89*strideMetres*k)

export function mountMatriarchLegs(base:T.Group,far:boolean,k:number,bake:(key:string,src:T.Group,dst:T.Group)=>void){
  const source=matriarchLegs(far)
  const poses=[...source.children].map((limb,i)=>{
    const hip=new T.Group()
    hip.name='limb'
    hip.position.copy(limb.position).multiplyScalar(k)
    base.add(hip)
    source.remove(limb)
    limb.position.setScalar(0)
    const extract=(name:string)=>{
      const segment=limb.getObjectByName(name) as T.Group
      limb.remove(segment)
      const dst=new T.Group()
      dst.name=name
      base.add(dst)
      bake(name+i,segment,dst)
      return dst
    }
    const step=spiderStride(hip,extract('shin'),extract('shoe'),limb.userData.knee.multiplyScalar(k),limb.userData.ankle.multiplyScalar(k))
    step(0,0,0)
    bake('joint'+i,limb as T.Group,hip)
    return step
  })
  const travel=strideMetres*k, pace=matriarchPace(k)
  return (time:number,_dt:number,speed:number,dir=0)=>{
    const x=Math.cos(dir),z=Math.sin(dir)
    for(let i=0;i<4;i++){
      const phase=time*pace+(i===0||i===3?0:.5)
      const stride=contactPhase(phase)*travel*speed
      const rise=.394*k*speed*Math.max(0,-Math.sin(phase*Math.PI*2))**2
      poses[i](stride*x,rise,stride*z)
    }
  }
}
