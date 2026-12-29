import * as T from 'three'
import {mill} from './heavywalker.ts'
import type { Tooling } from './platforms.ts'
import type { Point, Surface } from './hulls.ts'

// Keep a clear view down the slots between the short front crash rails
// and the sensor tower. The suspension sweeps outside both rails.
export function strikerHull(h: Tooling,far:boolean) {
  const {loft,disc,block,grille,shell}=h
  const n=far?10:24
  const barrel=(x:number,y:number,z:number,r:number,l:number,s:number)=>{
    disc('steel',x,y,z,r,l,n,s,true)
    disc('trim',x+l*.84,y,z,r*1.06,l*.09,n,s,true)
    disc('recess',x+l,y,z,r*.82,.004,n,s,true)
    disc('glass',x+l+.004,y,z,r*.67,.004,n,s,true)
    disc('heat',x+l+.008,y,z,r*.44,.002,n,s,true)
  }
  // Longitudinal keel, twin radiator walls and central rangefinder.
  loft('steel',[[-.49,.046,.159,.118],[-.354,-.005,.174,.192],[-.19,-.033,.203,.157],[.138,-.052,.188,.161],[.26,-.002,.177,.119],[.367,.046,.129,.073]])
  loft('armor',[[-.471,.119,.212,.079],[-.344,.129,.214,.148],[-.195,.13,.219,.124],[.154,.134,.212,.121],[.283,.147,.198,.107],[.379,.128,.17,.064]])
  loft('recess',[[.211,.021,.135,.099],[.35,.031,.132,.092],[.39,.047,.112,.059]])
  block('steel',.367,.035,0,.051,.091,.101,1,.3)
  barrel(.376,.102,0,.023,.029,1)
  block('armor',.345,.132,0,.111,.029,.13,1,.33)
  block('recess',.323,.16,0,.038,.019,.071,1,.24)
  block('glass',.344,.163,0,.008,.013,.052)
  // Machined annular turntable under the two box launchers.
  for(const [y,r,t,tag] of [[.183,.147,.036,'steel'],[.219,.138,.017,'recess'],[.236,.128,.022,'armor']] as const){
    const row=(height:number):Point[]=>Array.from({length:n},(_,j)=>{
      const a=j*2*Math.PI/n
      return [-.061+.598*r*Math.sin(a),height,r*Math.cos(a)]
    })
    shell(tag,[row(y),row(y+t)])
  }
  for(const s of [-1,1]){
    barrel(.379,.066,.025,.015,.021,s)
    barrel(.292,.082,.087,.029,.068,s)
    // Swept wheel-arch armour over the forward shoulder. Leave a long
    // slot for the extension link. The outer lip steps down ahead of the
    // plate and returns to the fork above the retracting ankle.
    loft('steel',[[.021,.054,.154,.012,.269],[.145,.083,.193,.024,.314],[.269,.129,.241,.045,.347],[.375,.102,.189,.029,.354],[.439,.041,.093,.013,.308]],s)
    loft('armor',[[.033,.135,.195,.013,.259],[.172,.163,.231,.024,.325],[.253,.219,.283,.049,.356],[.301,.215,.276,.042,.369]],s)
    loft('armor',[[.311,.21,.268,.041,.369],[.346,.187,.247,.052,.381],[.414,.118,.172,.031,.349],[.465,.056,.112,.017,.285]],s)
    loft('steel',[[.217,.131,.175,.056,.281],[.263,.147,.203,.049,.296],[.315,.133,.187,.028,.307]],s)
    disc('steel',.275,.198,.354,.036,.083,n,s)
    if(!far){
      disc('trim',.275,.281,.354,.026,.008,n,s)
      disc('recess',.275,.289,.354,.016,.005,8,s)
      loft('steel',[[.279,.19,.218,.008,.395],[.368,.158,.184,.019,.426],[.432,.08,.103,.009,.347]],s)
      for(const x of [.351,.37,.389])block('steel',x,.184-(x-.351)*1.19,.407-(x-.351)*.31,.013,.033,.022,s,.19)
      disc('steel',.062,.154,.298,.012,.155,10,s,true)
      disc('trim',.182,.154,.298,.013,.065,10,s,true)
    }
    // Segmented cooling pack. Open sides reveal the heat exchanger fins.
    loft('recess',[[-.542,.052,.188,.071,.082],[-.485,.025,.219,.096,.091],[-.352,.014,.195,.094,.112]],s)
    for(let i=0;i<5;i++){
      const y=.056+i*.035
      loft('steel',[[-.565+i*.004,y,y+.011,.083,.086],[-.47,y+.004,y+.019,.096,.099],[-.397,y+.014,y+.027,.063,.127]],s,.12)
    }
    loft('armor',[[-.53,.196,.216,.064,.074],[-.471,.173,.249,.107,.105],[-.387,.127,.239,.089,.124],[-.29,.123,.212,.057,.128]],s)
    grille(-.441,.245,.088,.066,.087,s)
    loft('armor',[[-.439,.088,.168,.029,.164],[-.34,.045,.205,.06,.169],[-.222,.03,.183,.077,.174],[-.169,.058,.166,.062,.164]],s)
    // Twin scroll housings taper into a split exhaust. Their narrow
    // inboard edges leave the launcher turntable clear.
    loft('steel',[[-.57,.115,.177,.028,.243],[-.431,.087,.241,.071,.197],[-.313,.109,.226,.077,.193],[-.193,.124,.182,.034,.193]],s)
    loft('armor',[[-.536,.149,.209,.037,.236],[-.44,.157,.269,.061,.199],[-.405,.174,.265,.069,.192]],s)
    loft('armor',[[-.397,.183,.263,.069,.19],[-.323,.141,.251,.078,.187],[-.218,.144,.206,.049,.191]],s)
    disc('steel',-.345,.221,.189,.052,.035,n,s)
    disc('recess',-.345,.256,.189,.044,.005,n,s)
    disc('steel',-.345,.261,.189,.017,.009,n,s)
    disc('steel',-.58,.152,.232,.043,.106,n,s,true)
    disc('recess',-.583,.152,.232,.034,.007,n,s,true)
    if(!far){
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5
        disc('steel',-.345+.03*Math.cos(a),.261,.189+.03*Math.sin(a),.007,.004,8,s)
      }
      for(const z of [.211,.235]){
        disc('steel',-.303,.221,z,.011,.112,12,s,true)
        disc('trim',-.226,.221,z,.012,.019,12,s,true)
      }
    }
    // Cheeks are split into die-cast lower carriers and a removable flush
    // roof. The broad side surface carries one recessed recognition band.
    loft('steel',[[-.24,.004,.137,.046,.162],[-.159,-.006,.186,.069,.176],[.19,.004,.167,.075,.174],[.281,.039,.152,.062,.158]],s)
    loft('armor',[[-.195,.051,.203,.044,.167],[-.151,.049,.211,.074,.169],[.082,.031,.205,.077,.167],[.177,.019,.197,.071,.174],[.235,.052,.174,.047,.175]],s)
    loft('team',[[-.177,.114,.209,.047,.185],[-.156,.051,.215,.067,.18],[-.113,.045,.216,.068,.18],[-.102,.195,.215,.062,.181]],s,.1)
    loft('armor',[[.182,.079,.19,.066,.166],[.236,.051,.189,.061,.174],[.349,.041,.164,.049,.192],[.398,.026,.112,.036,.195]],s)
    loft('steel',[[.261,-.006,.071,.026,.198],[.321,-.017,.102,.043,.199],[.417,-.045,.049,.032,.187]],s)
    loft('armor',[[.33,.036,.119,.037,.187],[.356,.011,.151,.055,.196],[.424,-.033,.102,.043,.186],[.472,-.018,.029,.024,.175]],s)
    // Boxed crash rails terminate just ahead of the optics. The steel
    // bumper rolls up around a replaceable pad and transverse tow pin.
    loft('steel',[[.102,.051,.161,.042,.219],[.242,.066,.197,.052,.231],[.426,.018,.112,.029,.207],[.478,-.013,.064,.028,.213]],s)
    loft('armor',[[-.359,.183,.202,.015,.284],[-.164,.096,.261,.052,.269],[.044,.091,.233,.071,.259],[.26,.133,.221,.043,.222],[.379,.082,.153,.023,.202]],s)
    loft('team',[[-.15,.104,.267,.055,.269],[-.107,.106,.26,.061,.266]],s)
    loft('armor',[[.166,.128,.159,.017,.267],[.286,.104,.199,.032,.269],[.399,.046,.155,.053,.239],[.461,.008,.097,.046,.219]],s)
    loft('steel',[[.42,-.024,.073,.048,.199],[.466,-.036,.095,.064,.207],[.497,-.018,.055,.048,.211]],s)
    loft('rubber',[[.484,-.02,.064,.049,.211],[.503,-.015,.051,.042,.211]],s)
    disc('steel',.461,.053,.211,.034,.057,n,s)
    if(far)continue
    // Exposed fork cylinder and the load bridge under the outer skin.
    loft('steel',[[-.176,.071,.148,.023,.311],[-.057,.038,.188,.044,.31],[.052,.043,.178,.037,.287]],s)
    loft('armor',[[-.171,.129,.184,.022,.326],[-.111,.108,.235,.041,.328],[-.031,.133,.218,.039,.314],[.064,.127,.175,.012,.305]],s)
    disc('steel',-.013,.146,.313,.021,.168,12,s,true)
    disc('trim',.146,.146,.313,.012,.122,10,s,true)
    disc('steel',.247,.146,.313,.019,.061,12,s,true)
    block('steel',.275,.124,.308,.046,.047,.049,s,.18)
    loft('steel',[[.292,.139,.197,.013,.27],[.413,.076,.132,.018,.267],[.463,.029,.072,.016,.249]],s)
    disc('trim',.461,.11,.211,.023,.008,10,s)
    disc('recess',.461,.118,.211,.015,.003,8,s)
    // Access plates, recessed maintenance handles, latch pins and a pair
    // of roof-mounted radio whips behind the sweep of the launcher.
    for(const x of [-.34,.046,.117,.252]){
      const y=x<0?.201:x>.21?.187:x>.09?.201:.206
      block('steel',x,y,.162,.048,.006,.064,s,.21)
      block('armor',x,y+.006,.162,.045,.005,.057,s,.27)
      block('recess',x,y+.011,.168,.014,.002,.026,s)
      for(const k of [-1,1])disc('trim',x+.017*k,y+.01,.142,.0035,.003,6,s)
    }
    disc('steel',-.381,.222,.118,.011,.05,8,s)
    disc('trim',-.381,.272,.118,.003,s>0?.067:.129,6,s)
    for(let j=0;j<4;j++)block('steel',-.284+j*.026,.064,.227,.017,.046,.008,s,.31)
    for(const x of [.373,.394])block('brass',x,.079,.242,.009,.014,.006,s)
    loft('recess',[[.277,.158,.183,.024,.19],[.332,.141,.168,.024,.194]],s)
    block('light',.317,.162,.197,.018,.006,.018,s)
    for(const x of [.121,.148])loft('trim',[[x-.02,.069,.075,.002,.245],[x+.006,.109,.116,.002,.245]],s,0)
  }
}

// Work in units of hull length, then compensate for the suspension scale
// once at each pivot. Bearings and piston rods thus stay circular.
export function strikerGear(far:boolean) {
  const root=new T.Group()
  const rigid=new T.Group()
  rigid.scale.set(1,3.35/2.4,3.35/1.52)
  root.add(rigid)
  const n=far?8:16
  const V=(a:Point)=>new T.Vector3(...a)
  const pipe=new T.CylinderGeometry(1,1,1,n)
  function part(parent:T.Group,g:T.BufferGeometry,tag:Surface,p:Point){
    const m=new T.Mesh(g)
    m.name=tag;m.position.set(...p);parent.add(m)
    return m
  }
  function rod(p:T.Group,tag:Surface,a:Point,b:Point,r:number){
    const d=V(b).sub(V(a))
    const m=part(p,pipe,tag,V(a).lerp(V(b),.5).toArray())
    m.scale.set(r,d.length(),r)
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
  }
  function housing(p:T.Group,a:Point,b:Point,tag:Surface,w:number,d:number){
    const v:number[]=[],ix:number[]=[]
    const axis=V(b).sub(V(a)).normalize(),u=new T.Vector3(0,1,0).cross(axis).normalize(),t=axis.clone().cross(u)
    const profile=[[1,.59],[.65,1],[-.65,1],[-1,.59],[-1,-.59],[-.65,-1],[.65,-1],[1,-.59]]
    for(const [q,k] of [[0,.72],[.15,1],[.61,.93],[.88,.73],[1,.54]]){
      const start=v.length/3
      for(const [x,y] of profile)v.push(...V(a).lerp(V(b),q).addScaledVector(u,x*w*k).addScaledVector(t,y*d*k).toArray())
      if(start)for(let j=0;j<8;j++){
        const i=start+j,r=start+(j+1)%8
        ix.push(i-8,r-8,r,i-8,r,i)
      }
    }
    for(let j=1;j<7;j++)ix.push(0,j+1,j,32,32+j,33+j)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix)
    const f=g.toNonIndexed();f.computeVertexNormals()
    part(p,f,tag,[0,0,0])
  }
  for(const s of [-1,1]) for(const f of [-1,1]){
    const x=f>0?.217:-.286
    const z=s*.112
    rod(rigid,'steel',[x,.013,0],[x,.013,z],.043)
    rod(rigid,'armor',[x,.006,z],[x,.049,z],.047)
    const pivot=new T.Group(),p=new T.Group()
    pivot.name='limb'
    pivot.position.set(x,0,z*rigid.scale.z)
    p.scale.copy(rigid.scale)
    root.add(pivot);pivot.add(p)
    // Front knees sit outboard of the fixed shoulder shields. Their
    // wider stroke projects a distinct pair of elbows at tactical zoom.
    const hip:Point=[0,0,0]
    const knee:Point=f>0?[.076,.112,.186*s]:[-.112,.139,.16*s]
    const ankle:Point=[.207*f,-.132,(f>0?.199:.179)*s]
    // Supply the same frame to the two-link solver as to bake().
    // The Striker gearbox compensates for the long hull at each pivot.
    pivot.userData.knee=V(knee).multiply(rigid.scale)
    pivot.userData.ankle=V(ankle).multiply(rigid.scale)
    const shin=new T.Group(),shoe=new T.Group()
    for(const part of [shin,shoe]){
      const joint=new T.Group()
      joint.name=part===shin?'shin':'shoe'
      part.scale.copy(rigid.scale)
      joint.add(part)
      pivot.add(joint)
    }
    const along=(a:Point,b:Point,q:number,dx=0,h=0,dz=0):Point=>V(a).lerp(V(b),q).add(new T.Vector3(dx*f,h,dz*s)).toArray()
    // Double-supported transverse hinge and nested actuator.
    for(const point of [hip,knee,ankle]){
      const [a,b,c]=point,link=point===ankle?shoe:p
      const r=point===ankle?.022:.032
      rod(link,'steel',[a-.042*f,b,c+.021*s],[a+.042*f,b,c-.021*s],r)
      if(far)continue
      for(const sign of [-1,1]){
        const pin=(d:number):Point=>[a+d*sign*f,b,c-.5*d*s*sign]
        rod(link,'recess',pin(.04),pin(.044),r*.88)
        rod(link,'trim',pin(.044),pin(.047),r*.64)
        rod(link,'steel',pin(.047),pin(.049),r*.45)
      }
    }
    housing(p,hip,knee,'steel',.036,.025)
    housing(p,along(hip,knee,.1,0,.017),along(hip,knee,.89,0,.024),'armor',.031,.016)
    if(f>0){
      housing(p,along(hip,knee,.31,0,.022),along(hip,knee,.99,0,.021),'armor',.049,.024)
      rod(p,'steel',along(knee,knee,0,0,.006),along(knee,knee,0,0,.048),.039)
      rod(p,'recess',along(knee,knee,0,0,.048),along(knee,knee,0,0,.052),.029)
      if(!far){
        rod(p,'trim',along(knee,knee,0,0,.052),along(knee,knee,0,0,.058),.016)
        housing(shin,along(knee,ankle,.05,0,0,.028),along(knee,ankle,.48,0,0,.028),'armor',.022,.037)
      }
    }
    rod(shin,'steel',knee,ankle,.017)
    housing(shin,along(knee,ankle,.07,0,.003),along(knee,ankle,.63,0,.006),'armor',.036,.031)
    housing(shin,along(knee,ankle,.16,0,.017,.016),along(knee,ankle,.58,0,.013,.017),'steel',.017,.013)
    for(const sign of [-1,1]){
      const piston=(q:number)=>along(knee,ankle,q,.023*sign,0,-.014*sign)
      rod(shin,'steel',piston(.07),piston(.56),.013)
      rod(shin,'trim',piston(.56),piston(.95),.008)
      if(!far){
        rod(shin,'recess',piston(.533),piston(.59),.015)
        rod(shin,'steel',piston(.8),piston(.94),.012)
        const a=along(hip,knee,.01,.017*sign,-.01),b=along(hip,knee,.98,.017*sign,-.026,-.008)
        rod(p,'steel',a,along(a,b,.52),.012)
        rod(p,'trim',along(a,b,.52),b,.007)
      }
    }
    // Tapered shin guard over the piston crosshead. Carry the two feed
    // lines on the lower link so the knee stays closed while turning.
    housing(shin,along(knee,ankle,.43,.023,.01),along(knee,ankle,.89,.024,.009),'armor',.028,.014)
    if(!far){
      rod(shin,'trim',along(knee,ankle,.56,.028,.011),along(knee,ankle,.76,.027,.009),.005)
      housing(shin,along(knee,ankle,.4,.015,.005),along(knee,ankle,.48,.015,.005),'steel',.036,.022)
    }
    // Wide leading skid, short rear shoe. Mount the detachable cleats
    // to a common heel through a diagonal transverse wrist.
    const pad=new T.Group()
    shoe.add(pad)
    pad.position.set(...ankle)
    pad.rotation.y=f<0?Math.PI:0
    const foot=mill(pad,far,s*f)
    const reach=f>0?89:74
    foot.casting('rubber',[-36,-51,24,0,35],[-28,-52,32,0,39])
    foot.casting('steel',[-29,-52,23,0,37],[-19,-41,39,0,43],[-5,-19,23,0,31])
    for(const sign of [-1,1]){
      const z=sign*24
      foot.casting('rubber',[-36,19,reach,z,17],[-28,12,reach-1,z,19])
      foot.casting('steel',[-29,13,reach,z,19],[-23,16,reach,z,21],[-11,7,reach-22,z,19],[1,8,31,z,14])
      foot.casting('armor',[-22,27,reach-5,z,19],[-13,21,reach-14,z,19],[1,12,38,z,14],[6,11,23,z,11])
      if(!far){
        foot.ram('trim',[41,-8,z],[41,-3,z],4,3,6)
        foot.casting('steel',[-23,-42,-17,z,12],[-12,-34,-5,z,14],[7,-21,9,z,8])
      }
    }
  }
  return root
}
