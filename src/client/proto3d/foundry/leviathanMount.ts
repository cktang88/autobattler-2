import * as T from 'three'
import type {Surface} from './hulls.ts'

type Cheek=[x:number,bottom:number,top:number,inner:number,outer:number]

// A revolving saddle open on the entire recoil axis. The two trunnions
// share the lower ammunition carousel. Each retains its own lay and kick
// even when a missile pack and a long cannon are fitted together.
export function leviathanMount(far:boolean,paired:boolean,axis:number,rack:boolean){
  const g=new T.Group()
  const inner=paired?.401:rack?.262:.211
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
  drum('steel',0,.012,0,.396,.092,'y',40)
  drum('recess',0,.047,0,.414,.037,'y',40)
  drum('armor',0,.076,0,.387,.035,'y',40)
  drum('steel',0,.103,0,.315,.042,'y',36)
  if(!far)for(let i=0;i<18;i++){
    const a=(i+.5)*Math.PI/9
    drum('trim',.371*Math.cos(a),.096,.371*Math.sin(a),.008,.018,'y',6)
  }
  // Split blast wall encloses the rotary loading path without closing
  // off the daylight between the two barrels.
  if(paired){
    drum('steel',-.118,.133,0,.116,.085,'y',20)
    drum('recess',-.118,.178,0,.103,.024,'y',20)
    drum('armor',-.118,.197,0,.088,.034,'y',20)
    pad('steel',.144,.119,0,.357,.052,.128)
    if(!far){
      for(const z of [-.054,.054]){
        drum('steel',.081,.151,z,.023,.244,'x',14)
        drum('trim',.246,.151,z,.013,.094,'x',12)
        drum('armor',.298,.15,z,.039,.037,'z',16)
      }
      for(const x of [-.176,-.14,-.104,-.068])pad('steel',x,.218,0,.023,.014,.087)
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
    // Side sills carry their loads out to thick cheek journals. A dark
    // gap between the sills shows each rear feed path in plan.
    cheek('steel',[-.522,.012,.164,-.109,.079],[-.246,-.05,.121,-.188,.229],
      [.151,-.032,.107,-.228,.202],[.41,.063,.169,-.047,.183])
    cheek('steel',[-.556,.067,.281,.011,.159],[-.319,.026,.367,.006,.253],
      [.046,.041,.377,.014,.259],[.325,.092,.391,.009,.197],[.473,.137,.272,.013,.104])
    cheek('armor',[-.603,.103,.261,.024,.134],[-.452,.067,.36,.003,.244],
      [-.156,.086,.398,.024,.271],[.018,.121,.374,.004,.243])
    cheek('armor',[-.021,.147,.366,.015,.26],[.117,.13,.411,.007,.225],
      [.318,.155,.406,.02,.185],[.492,.198,.302,.006,.099])
    cheek('team',[-.302,.073,.394,.016,.269],[-.214,.079,.405,.018,.277])
    // Steel pins run far enough into the thinner cannon receiver, too.
    drum('steel',.284,axis,z(.108),.126,.337,'z',28)
    drum('steel',.284,axis,z(-.081),.084,.075,'z',20)
    drum('recess',.284,axis,z(.273),.103,.028,'z',26)
    drum('armor',.284,axis,z(.292),.083,.022,'z',22)
    drum('steel',.284,axis,z(.309),.053,.02,'z',20)
    // Counter-recoil cylinder and exposed return rod above each saddle.
    drum('steel',-.273,.406,z(.11),.065,.644,'x',24)
    drum('trim',.131,.406,z(.11),.031,.281,'x',18)
    for(const x of [-.491,-.219,-.021])drum('armor',x,.406,z(.11),.081,.043,'x',18)
    cheek('steel',[.171,.349,.467,.045,.174],[.258,.337,.489,.042,.188],[.401,.264,.384,.026,.164])
    cheek('armor',[.19,.384,.471,.07,.177],[.268,.388,.504,.063,.173],[.414,.29,.388,.03,.12])
    drum('recess',-.58,.196,z(.112),.065,.067,'x',18)
    drum('trim',-.615,.196,z(.112),.048,.024,'x',14)
    if(far)continue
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
