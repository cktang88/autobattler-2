import * as T from 'three'

type Point=[reach:number,y:number,lateral:number]
type Slice=[height:number,heel:number,toe:number,center:number,halfWidth:number]
type Finish='armor'|'steel'|'trim'|'recess'|'rubber'

// The casting sections are specified in rising horizontal slices. Reach is
// measured away from the hip on both pairs. The pivots carry no mirror scale.
export function jackLegs(far:boolean,rail=false):T.Group {
  const frame=new T.Group()
  const tube=new T.CylinderGeometry(1,1,1,far?6:14)
  const nut=new T.CylinderGeometry(1,1,1,6)
  const pad=new T.BoxGeometry()
  for(const dir of [1,-1])for(const side of [1,-1]){
    const front=dir>0, x=front?2.98:3.08, z=front?1.66:rail?2.04:1.41
    const limb=new T.Group()
    limb.name='limb'
    limb.position.set(front?2.55:-2.85,2.96,side*1.89)
    frame.add(limb)
    const local=([u,y,v]:Point)=>new T.Vector3(dir*u,y-2.96,side*v)
    function mesh(tag:Finish,geometry:T.BufferGeometry){
      const m=new T.Mesh(geometry)
      m.name=tag
      limb.add(m)
      return m
    }
    function rod(tag:Finish,a:Point,b:Point,r:number,hex=false) {
      const p=local(a),q=local(b)
      const m=mesh(tag,hex?nut:tube)
      m.position.lerpVectors(p,q,.5)
      m.scale.set(r,q.distanceTo(p),r)
      m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize())
    }
    function box(tag:Finish,p:Point,w:number,h:number,d:number) {
      const m=mesh(tag,pad)
      m.position.copy(local(p))
      m.scale.set(w,h,d)
      return m
    }
    function cast(tag:Finish,rows:Slice[],bevel=.24) {
      const pos:number[]=[],idx:number[]=[]
      for(const [i,[y,a,b,v,radius]] of rows.entries()){
        const r=radius*(y<.64?1.2:1.4)
        const f=Math.min(r*bevel,(b-a)*.22)
        const points=far?[[a,-r],[a,r],[b,r],[b,-r]]:
          [[a,-r+f],[a,r-f],[a+f,r],[b-f,r],[b,r-f],[b,-r+f],[b-f,-r],[a+f,-r]]
        const n=points.length
        for(const [j,[u,l]] of points.entries()){
          pos.push(dir*u,y-2.96,side*(v+l))
          if(i){
            const c=i*n+j,d=i*n+(j+1)%n
            idx.push(c-n,d-n,d,c-n,d,c)
          }
        }
        if(i===0||i===rows.length-1)for(let k=1;k<n-1;k++){
          if(i===0) idx.push(0,k+1,k)
          else idx.push(i*n,i*n+k,i*n+k+1)
        }
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setIndex(dir*side<0?idx.reverse():idx)
      const flat=g.toNonIndexed()
      flat.computeVertexNormals()
      mesh(tag,flat)
    }
    function actuator(a:Point,b:Point,r:number){
      const at=(t:number):Point=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])]
      rod('trim',a,b,r*.61)
      rod('steel',a,at(.58),r)
      if(far)return
      rod('trim',at(.055),at(.48),r*1.01)
      for(const t of [.038,.494,.568,.869])rod('recess',at(t),at(t+.024),r*(t>.7?.78:1.072))
      rod('steel',at(.873),b,r*.83)
    }
    function axle([u,y,v]:Point,r:number,half:number){
      rod('recess',[u,y,v-half],[u,y,v+half],r)
      for(const s of [-1,1]){
        const cap=(t:number):Point=>[u,y,v+s*(half+r*t)]
        if(far&&s<0)continue
        rod('steel',cap(-.08),cap(.128),r*.857)
        if(far)continue
        rod('trim',cap(.125),cap(.175),r*.711)
        rod('recess',cap(.174),cap(.201),r*.633)
        rod('steel',cap(.198),cap(.233),r*.487)
        for(let j=0;j<6;j++){
          const a=Math.PI*j/3
          const p=u+Math.cos(a)*r*.784,q=y+Math.sin(a)*r*.784
          rod('trim',[p,q,cap(.123)[2]],[p,q,cap(.164)[2]],r*.061,true)
        }
      }
    }

    const k=front?1.78:1.88, h=front?2.31:1.855, v=z-(front?.193:.156)
    // The bolted hip cradle fits over the axle with a deep return underneath.
    axle([.087,2.84,.407],.548,.723)
    cast('steel',[[h-.231,k-.338,k+.101,v,.28],[h+.074,k-.665,k+.252,v-.071,.384],[2.731,-.127,.954,.643,.47],[3.027,-.243,.485,.336,.317]])
    cast('armor',[[2.372,-.119,.437,.563,.328],[2.622,-.387,.637,.493,.454],[3.184,-.372,.584,.425,.494],[3.477,-.262,.401,.361,.391],[3.525,-.176,.34,.318,.31]])
    cast('armor',[[h-.524,k-.58,k-.155,v-.19,.222],[h-.361,k-.83,k+.038,v-.23,.345],[h-.097,k-1.151,k-.028,v-.378,.384],[2.492,.016,.859,.584,.412]])
    for(const s of [-1,1]){
      const a:Point=[.016,2.557,.294+s*.469],b:Point=[k-.108,h-.261,v+s*.366]
      rod('recess',a,b,.224)
      actuator([.363,3.081,.457+s*.713],[k-.014,h+.019,v+s*.683],.181)
      if(!far){
        box('steel',[.022,2.871,.44+s*.606],.177,.714,.181)
        rod('rubber',[.11,2.462,.399+s*.618],[.744,h-.385,v-.43+s*.56],.057)
        rod('rubber',[.744,h-.385,v-.43+s*.56],[k-.123,h-.354,v+s*.514],.057)
      }
    }
    axle([k,h,v],front?.474:.436,.702)

    // Lower leg has two independent rams, protected by an outer prow
    // and backed by a separate load path from ankle to knee.
    cast('recess',[[.454,x-.227,x+.159,z,.244],[.847,x-.382,x+.169,z-.041,.281],[h-.175,k-.25,k+.401,v,.278],[h+.091,k-.238,k+.182,v,.23]])
    for(const s of [-1,1]){
      const u=z+s*.543
      actuator([x-.069,.673,u],[k+.201,h-.042,v+s*.562],front?.155:.127)
      cast('steel',[[.397,x-.225,x+.18,u,.122],[.689,x-.202,x+.138,u,.135],[.799,x-.093,x+.065,u,.098]])
      if(!far){
        const bend:Point=[k+.341,h-.427,v+s*.703]
        const low:Point=[x-.185,.854,z+s*.686]
        rod('rubber',[k,h-.068,v+s*.732],bend,.036)
        rod('rubber',bend,low,.036)
        rod('rubber',low,[x-.04,.564,u],.038)
      }
    }
    if(front){
      // Broken knee line, recessed sight grille, and an overlapping narrow greave.
      cast('armor',[[.692,x+.121,x+.429,z,.202],[.786,x+.096,x+.457,z,.224],[1.643,k+.416,k+.973,v+.166,.422],[1.96,k+.357,k+.773,v+.141,.475]])
      cast('armor',[[1.699,k+.46,k+.97,v+.148,.403],[1.979,k+.093,k+.917,v+.083,.567],[2.52,k-.143,k+.61,v,.526],[2.788,k-.216,k+.357,v-.039,.394],[2.841,k-.177,k+.244,v-.059,.306]],.33)
      cast('armor',[[1.172,k-.027,k+.356,v-.1,.189],[1.392,k-.317,k+.333,v-.12,.261],[1.826,k-.309,k+.089,v-.092,.239]])
      // Cheeks tuck behind the leading plate but stop short of the chrome ram.
      for(const sign of [-1,1]){
        const off=v+sign*.642
        cast('armor',[[1.806,k+.195,k+.521,off+.093,.101],[2.091,k-.177,k+.549,off,.148],[2.453,k-.371,k+.346,off-.031,.127],[2.637,k-.277,k+.15,off-.073,.088]])
      }
      if(!far){
        const a:Point=[k+.696,2.385,v+.256],b:Point=[k+.392,2.747,v+.216]
        const strip=box('recess',[(a[0]+b[0])/2,2.566,v+.236],.069,.468,.138)
        strip.rotation.z=.688
        for(let j=0;j<7;j++){
          const t=(j+.5)/7
          box('steel',[a[0]-.304*t+.02,a[1]+.362*t,a[2]-.04*t],.063,.019,.111).rotation.z=.688
        }
      }
    }else{
      // The rear pair carries a lower, swept-back shell above its short ankle.
      cast('armor',[[.592,x-.073,x+.365,z,.182],[.884,x-.266,x+.236,z-.035,.257],[1.618,k+.087,k+.731,v+.031,.451],[1.978,k-.247,k+.362,v,.389],[2.023,k-.208,k+.198,v-.052,.278]])
      cast('armor',[[1.506,k-.407,k+.207,v-.12,.206],[1.777,k-.663,k+.199,v-.211,.311],[2.297,.36,1.184,.785,.355],[2.723,-.141,.685,.432,.309],[2.817,-.107,.422,.311,.255]])
      for(const sign of [-1,1]){
        const off=v+sign*.67
        // The knee shield extends down over the outer clevis and follows
        // the sweep of the shin. Leave a reveal over the lower damper.
        cast('armor',[[.819,x-.153,x+.147,z+sign*.589,.094],[1.144,k+.276,k+.911,off+.048,.119],[1.772,k-.027,k+.605,off,.16],[1.994,k+.014,k+.418,off-.059,.142],[2.057,k+.083,k+.229,off-.099,.086]])
        cast('armor',[[1.423,k-.684,k-.291,off-.253,.119],[1.588,k-.894,k-.117,off-.246,.129],[1.912,k-1.133,k-.227,off-.45,.117],[2.295,k-1.21,k-.688,off-.688,.095]])
        if(!far) {
          for(const [a,b] of [[.142,1.806],[.436,1.681],[.676,1.251]]) {
            rod('steel',[k+a,b,off+sign*.132],[k+a,b,off+sign*.227],.038,true)
          }
        }
      }
      cast('steel',[[.484,x-.32,x+.059,z,.218],[1.172,k-.126,k+.38,v-.009,.233],[1.389,k-.157,k+.191,v-.047,.176]])
    }
    // Split toes sit on distinct wear pads with an open channel down the centre.
    axle([x-.035,.648,z],.376,.592)
    const length=front?1.52:1.297
    cast('rubber',[[0,x-.696,x+.352,z,.479],[.168,x-.63,x+.39,z,.501]])
    cast('steel',[[.043,x-.72,x+.441,z,.526],[.245,x-.658,x+.405,z,.551],[.408,x-.508,x+.281,z,.423]])
    for(const s of [-1,1]){
      const u=z+s*.394
      cast('steel',[[0,x-.285,x+length,u+s*.045,.251],[.056,x-.321,x+length-.015,u+s*.041,.26],[.308,x-.322,x+length-.23,u,.271],[.537,x-.265,x+length*.39,u,.248],[.628,x-.129,x+.161,u,.192]],.17)
      cast('steel',[[.038,x-.894,x-.22,z+s*.603,.173],[.234,x-.746,x-.202,z+s*.627,.175],[.351,x-.539,x-.239,z+s*.599,.104]])
      if(!far){
        box('recess',[x+.058,.181,u+s*.326],.462,.128,.027)
        for(let i=0;i<5;i++)box('steel',[x-.115+i*.084,.177,u+s*.342],.032,.105,.019)
        if(front)for(const t of [.071,.868]){
          const y=.786+(1.643-.786)*t
          const a=x+.457+(k+.973-x-.457)*t
          const b=z+(v+.166-z)*t+s*(.139+t*.114)
          rod('steel',[a-.023,y,b],[a+.014,y,b],.026,true)
        }
      }
    }
  }
  return frame
}
