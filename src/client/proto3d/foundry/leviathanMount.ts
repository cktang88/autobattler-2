import * as T from 'three'
import type {Surface} from './hulls.ts'
import type {Turret} from '../weapons3d.ts'

// Both guns traverse with the front truck. Stop short of the raised
// magazine car. The follower can toe in from its own trunnion.
export function leviathanGun(t:Turret,id:string,paired:boolean,host?:T.Group) {
  const rack=id==='missilebattery'
  if(host){
    t.shoulderArc=id==='siege240'?.142:rack?.148:.152
    t.table=host
  }else{
    const arc=104*Math.PI/180
    t.sweep=[-arc,arc]
    // Share the convergence angle. A single pin would put the whole
    // inward slew on one long tube and let it cross the other jacket.
    if(paired&&id!=='clusterhow')t.shoulderArc=rack?.141:.107
  }
  t.elevation=()=>rack?.401:id==='clusterhow'?.275:.128
  t.depression=c=>rack?.368:.342+.041*T.MathUtils.smoothstep(c,.831,.988)
}

type Cheek=[x:number,bottom:number,top:number,inner:number,outer:number]

// A revolving saddle open on the entire recoil axis. The two trunnions
// share the lower ammunition carousel. Each retains its own lay and kick
// even when a missile pack and a long cannon are fitted together.
export function leviathanMount(far:boolean,paired:boolean,axis:number,rack:boolean){
  const g=new T.Group()
  const inner=paired?.507:rack?.278:axis>.32?.25:.211
  function fit(tag:Surface,geo:T.BufferGeometry,x=0,y=0,z=0){
    const m=new T.Mesh(geo)
    m.name=tag
    m.position.set(x,y,z)
    g.add(m)
    return m
  }
  const pad=(tag:Surface,x:number,y:number,z:number,l:number,h:number,w:number)=>
    fit(tag,new T.BoxGeometry(l,h,w),x,y,z)
  function drum(tag:Surface,x:number,y:number,z:number,r:number,l:number,d:'x'|'y'|'z',n=18){
    const m=fit(tag,new T.CylinderGeometry(r,r,l,far?Math.min(10,n):n),x,y,z)
    if(d==='x')m.rotation.z=Math.PI/2
    if(d==='z')m.rotation.x=Math.PI/2
  }
  // A captured horizontal bearing. Four sloped bolster webs feed the
  // thrust directly into the split ring fixed to the forward truck.
  drum('steel',0,-.037,0,.359,.058,'y',40)
  drum('recess',0,-.014,0,.373,.028,'y',40)
  drum('steel',0,.005,0,.396,.041,'y',40)
  drum('recess',0,.029,0,.414,.021,'y',40)
  drum('armor',0,.045,0,.387,.022,'y',40)
  if(!far)for(let i=0;i<18;i++){
    const a=(i+.5)*Math.PI/9
    drum('trim',.371*Math.cos(a),.056,.371*Math.sin(a),.008,.014,'y',6)
  }
  // Split blast wall encloses the rotary loading path without closing
  // off the daylight between the two barrels.
  if(paired){
    pad('steel',.157,.078,0,.307,.078,.111)
    drum('steel',.078,.121,0,.052,.074,'y',20)
    drum('armor',.078,.154,0,.042,.018,'y',20)
    // Inboard journals tuck behind each receiver. The pin is aligned
    // with both pitch axes and the bridge ends before the throat.
    drum('steel',.284,axis,0,.074,.362,'z',26)
    drum('steel',.284,.205,0,.061,.162,'y',18)
    for(const s of [-1,1])drum('armor',.284,axis,s*.151,.087,.045,'z',24)
    if(!far){
      drum('recess',.351,axis,0,.04,.031,'x',20)
      drum('steel',.367,axis,0,.027,.02,'x',16)
      drum('trim',.375,axis,0,.016,.01,'x',8)
      for(const z of [-.038,.038]){
        pad('steel',.187,.226,z,.044,.237,.031).rotation.z=-.704
        drum('steel',.245,.231,z,.027,.128,'y',10)
      }
      for(const z of [-.054,.054]){
        drum('steel',.081,.151,z,.023,.244,'x',14)
        drum('trim',.246,.151,z,.013,.094,'x',12)
        drum('armor',.298,.15,z,.039,.037,'z',16)
      }
      for(const x of [-.113,-.077,-.041,-.005])pad('steel',x,.062,0,.023,.019,.051)
    }
  }
  for(const s of [-1,1]){
    function cheek(tag:Surface,...frames:Cheek[]){
      const v:number[]=[],ix:number[]=[]
      for(const [x,b,t,l,r] of frames){
        const j=v.length/3,w=Math.min((r-l)*.27,(t-b)*.32,.039)
        for(const [y,z] of [[b,l+w],[b+w,l],[t-w,l],[t,l+w],[t,r-w],[t-w,r],[b+w,r],[b,r-w]])v.push(x,y,s*(inner+z))
        if(j)for(let i=0;i<8;i++){
          const a=j+i,b=j+(i+1)%8
          ix.push(a-8,b-8,b,a-8,b,a)
        }
      }
      const end=v.length/3-8
      for(let i=1;i<7;i++)ix.push(0,i+1,i,end,end+i,end+i+1)
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
      geo.setIndex(s===1?ix:ix.reverse())
      const flat=geo.toNonIndexed()
      flat.computeVertexNormals()
      fit(tag,flat)
    }
    const z=(d:number)=>s*(inner+d)
    const web=paired?0:.164
    cheek('steel',[-.381,.011,.067,-.233+web,-.044+web],[-.277,-.047,.059,-.24+web,.104],
      [.103,-.063,.071,-.235+web,.191],[.331,-.021,.084,-.197+web,.147],
      [.398,.064,.143,-.026,.103])
    cheek('armor',[-.325,.028,.073,.035,.121],[-.196,-.021,.137,.077,.211],
      [.082,-.033,.154,.131,.241],[.252,.036,.129,.105,.199])
    // Side sills carry their loads out to thick cheek journals. A dark
    // gap between the sills shows each rear feed path in plan.
    cheek('steel',[-.522,.012,.052,-.109,.079],[-.246,-.05,.056,-.188,.229],
      [.151,-.032,.082,-.159,.202],[.41,.042,.169,-.047,.183])
    cheek('steel',[-.556,.067,.281,.011,.159],[-.319,.026,.367,.006,.253],
      [.046,.041,.377,.014,.259],[.325,.092,.391,.009,.197],[.473,.137,.272,.013,.104])
    cheek('armor',[-.603,.103,.261,.024,.134],[-.452,.067,.36,.003,.244],
      [-.156,.086,.398,.024,.271],[.018,.121,.374,.004,.243])
    cheek('armor',[-.021,.147,.366,.015,.26],[.117,.13,.411,.007,.225],
      [.318,.155,.406,.02,.185],[.492,.198,.302,.006,.099])
    cheek('team',[-.302,.073,.394,.016,.269],[-.214,.079,.405,.018,.277])
    // Stop the pin before the outer column of the 4×4 launcher. A
    // narrow single receiver needs the longer spindle on both sides.
    drum('steel',.284,axis,z(.108),.126,paired?.303:.337,'z',28)
    drum('steel',.284,axis,z(paired?-.021:-.081),.084,paired?.042:.075,'z',20)
    drum('recess',.284,axis,z(.273),.103,.028,'z',26)
    drum('armor',.284,axis,z(.292),.083,.022,'z',22)
    drum('steel',.284,axis,z(.309),.053,.02,'z',20)
    // A forward cheek wraps the journal and leaves the recoil path
    // between the two cheeks open even at maximum elevation.
    cheek('steel',[.18,.024,.168,.046,.203],[.292,.031,.222,.026,.274],
      [.448,.126,.316,.008,.222],[.539,.193,.302,.01,.081])
    cheek('armor',[.248,.08,.17,.103,.208],[.313,.076,.216,.136,.288],
      [.425,.113,.31,.105,.249],[.552,.205,.285,.013,.106])
    // Counter-recoil cylinder and exposed return rod above each saddle.
    drum('steel',-.273,.406,z(.11),.065,.644,'x',24)
    drum('trim',.131,.406,z(.11),.031,.281,'x',18)
    for(const x of [-.491,-.219,-.021])drum('armor',x,.406,z(.11),.081,.043,'x',18)
    cheek('steel',[.171,.349,.467,.045,.174],[.258,.337,.489,.042,.188],[.401,.264,.384,.026,.164])
    cheek('armor',[.19,.384,.471,.07,.177],[.268,.388,.504,.063,.173],[.414,.29,.388,.03,.12])
    drum('recess',-.58,.196,z(.112),.065,.067,'x',18)
    drum('trim',-.615,.196,z(.112),.048,.024,'x',14)
    if(far)continue
    for(const x of [-.221,.162]){
      const a=new T.Vector3(x,-.042,s*.257),b=new T.Vector3(x,.007,z(.124))
      const l=a.distanceTo(b)
      const brace=fit('steel',new T.CylinderGeometry(.041,.049,l,12))
      brace.position.lerpVectors(a,b,.5)
      brace.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize())
      drum('steel',x,.014,z(.132),.044,.064,'x',16)
    }
    // Pipes disappear into the segmented feed block on the outboard
    // face. Their retainers explain where the return cylinder terminates.
    drum('steel',-.404,.283,z(.215),.034,.308,'x',14)
    drum('trim',-.526,.283,z(.218),.021,.143,'x',14)
    for(const x of [-.487,-.353])drum('armor',x,.283,z(.221),.042,.029,'x',14)
    cheek('steel',[-.578,.102,.21,.083,.148],[-.443,.036,.183,.144,.251],
      [-.314,.029,.185,.162,.279],[-.262,.072,.117,.188,.265])
    drum('recess',-.394,.12,z(.261),.047,.028,'z',16)
    drum('steel',-.394,.12,z(.281),.032,.023,'z',16)
    drum('trim',-.394,.12,z(.294),.019,.011,'z',8)
    for(const x of [.348,.407])drum('steel',x,.157+(x-.348)*.49,z(.26),.019,.033,'z',8)
    drum('recess',.284,axis,z(.324),.032,.014,'z',10)
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4
      drum('trim',.284+.071*Math.cos(a),axis+.071*Math.sin(a),z(.307),.009,.016,'z',6)
    }
    drum('brass',.053,.406,z(.11),.043,.027,'x',16)
    drum('recess',-.597,.406,z(.11),.049,.019,'x',16)
    drum('trim',-.607,.406,z(.11),.024,.011,'x',10)
    for(let j=0;j<5;j++)drum('steel',-.413+j*.031,.406,z(.11),.069,.013,'x',18)
    // Round access cover and two front latches beside the travel lock.
    pad('recess',-.028,.231,z(.256),.202,.138,.042)
    for(let i=0;i<6;i++)pad('steel',-.107+i*.032,.234,z(.283),.014,.114,.028).rotation.z=.19
    for(const x of [-.121,.07])drum('trim',x,.311,z(.279),.009,.022,'z',6)
    for(const x of [-.509,-.387]){
      pad('steel',x,.223,z(.234),.04,.126,.061)
      drum('trim',x,.244,z(.273),.014,.022,'z',8)
    }
    if(s===-1){
      // Shielded range head on the port journal. Its square hood and
      // recessed lens are small enough to clear the bore at full elevation.
      cheek('steel',[-.212,.346,.487,.143,.251],[-.106,.341,.527,.129,.287],
        [.005,.352,.504,.136,.271],[.041,.381,.455,.161,.259])
      drum('recess',.035,.44,z(.206),.061,.06,'x',18)
      drum('glass',.07,.44,z(.206),.049,.013,'x',18)
      drum('light',.078,.453,z(.219),.012,.005,'x',10)
      pad('armor',-.016,.509,z(.211),.216,.018,.157)
    }
  }
  return g
}
