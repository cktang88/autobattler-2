import * as T from 'three'
import type {Point, Surface, Frame} from './hulls.ts'

interface Tooling {
  loft:(tag:Surface,frames:Frame[],side?:number,bevel?:number)=>void
  shell:(tag:Surface,rows:Point[][],side?:number)=>void
  disc:(tag:Surface,x:number,y:number,z:number,r:number,h:number,n?:number,side?:number,axial?:boolean)=>void
  block:(tag:Surface,x:number,y:number,z:number,dx:number,dy:number,dz:number,side?:number,b?:number)=>void
  grille:(x:number,y:number,z:number,length:number,width:number,side:number)=>void
  jet:(x:number,y:number,z:number,r:number,side:number)=>void
}

// Rotor machinery is built in beam units. A rotating blade cannot be stretched
// with the fuselage or its angular velocity and tip path would both distort.
export function aviationGear(id:string,far:boolean,beam:number){
  const root=new T.Group()
  const cyl=new T.CylinderGeometry(1,1,1,far?10:24)
  const cube=new T.BoxGeometry()
  function mesh(parent:T.Group,geo:T.BufferGeometry,tag:Surface,x:number,y:number,z:number,a:number,b:number,c:number){
    const m=new T.Mesh(geo)
    m.name=tag
    m.position.set(x,y,z)
    m.scale.set(a,b,c)
    parent.add(m)
    return m
  }
  function hub(at:number,z:number,y:number,r:number,count:number,duct=false){
    const x=at/beam, w=Math.min(.084,r*.26)
    const base=id==='gunship'?.121:id==='heavyheli'?.157:.086
    mesh(root,cyl,'steel',x,(base+y)/2,z,w*.58,y-base,w*.58)
    if(!far&&!duct)for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      mesh(root,cyl,'trim',x+w*.64*Math.cos(a),(base+y)/2,z+w*.64*Math.sin(a),.004,y-base-.041,.004)
    }
    mesh(root,cyl,'armor',x,base+.026,z,w,.098,w)
    mesh(root,cyl,'team',x,base+.059,z,w*1.015,.014,w*1.015)
    mesh(root,cyl,'trim',x,y-.046,z,w*.69,.021,w*.69)
    if(duct){
      const profile=[[r+.004,-.041],[r+.022,-.044],[r+.028,.016],[r+.022,.031],[r+.006,.031],[r+.004,-.041]]
      mesh(root,new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),far?24:48),'armor',x,y,z,1,1,1)
      for(let j=0;j<4;j++){
        const a=j*Math.PI/2
        mesh(root,cube,'steel',x+r*.51*Math.cos(a),y-.037,z+r*.51*Math.sin(a),r,.015,.023).rotation.y=-a
      }
    }
    if(!far){
      // Fluted transmission casings and the fixed pitch-change ring.
      for(let i=0;i<12;i++){
        const t=i*Math.PI/6
        mesh(root,cube,'steel',x+w*.986*Math.cos(t),base+.013,z+w*.986*Math.sin(t),.008,.05,.014).rotation.y=-t
      }
      for(const h of [-.016,.016])mesh(root,cyl,'recess',x,y-.051+h,z,w*.76,.009,w*.76)
      if(duct)for(let j=0;j<6;j++){
        const a=Math.PI*j/3
        const ring=new T.LatheGeometry([new T.Vector2(r+.009,.032),new T.Vector2(r+.022,.032),new T.Vector2(r+.029,.016),new T.Vector2(r+.025,-.012)].reverse(),6,a,.236)
        mesh(root,ring,j%3?'steel':'team',x,y,z,1,1,1)
      }
    }
    const rotor=new T.Group()
    rotor.name='rotor'
    rotor.position.set(x,y,z)
    root.add(rotor)
    mesh(rotor,cyl,'steel',0,0,0,w*.78,.038,w*.78)
    mesh(rotor,cyl,'armor',0,.022,0,w*.57,.024,w*.57)
    mesh(rotor,cyl,'team',0,.036,0,w*.31,.008,w*.31)
    for(let i=0;i<count;i++){
      const p=new T.Group()
      p.rotation.y=i*Math.PI*2/count+(id==='gunship'&&y>.4?Math.PI/count:0)
      rotor.add(p)
      mesh(p,cube,'trim',r*.148,0,0,r*.204,.016,w*.47)
      // Twisted blades have a swept, thinning tip and a heavier root cuff.
      const chord=duct?r*.25:r*(id==='drone'?.127:.086)
      function blade(tag:Surface,stations:number[][]){
        const coords:number[]=[],idx:number[]=[]
        for(const [k,[t,sweep,scale]] of stations.entries()){
          for(const [z,h] of [[-.51,0],[-.21,.109],[.31,.077],[.5,0],[.21,-.062],[-.28,-.052]]){
            coords.push(t*r,chord*(h+z*(duct?.47:.245)*(1.2-t)),chord*(sweep+z*scale))
          }
          if(k)for(let j=0;j<6;j++){
            const a=k*6+j,b=k*6+(j+1)%6
            idx.push(a-6,b-6,a,b-6,b,a)
          }
        }
        const end=coords.length/3-6
        for(let j=1;j<5;j++)idx.push(0,j+1,j,end,end+j,end+j+1)
        const geo=new T.BufferGeometry()
        geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
        geo.setIndex(idx)
        const flat=geo.toNonIndexed()
        flat.computeVertexNormals()
        mesh(p,flat,tag,0,0,0,1,1,1)
      }
      const breakPoint=[.869,.113,.98],tip=[.945,.232,.873]
      blade('recess',[[.174,0,.53],[.302,-.057,1.14],[.735,.041,1.047],breakPoint])
      blade('team',[breakPoint,tip])
      blade('steel',[tip,[.986,.427,.634]])
      if(!far){
        mesh(p,cyl,'steel',r*.156,.006,0,w*.164,.015,w*.164)
        mesh(p,cyl,'trim',r*.156,.014,0,w*.077,.005,w*.077)
        mesh(p,cube,'steel',r*.219,0,0,r*.096,.017,chord*.737)
      }
    }
  }
  switch(id){
    case 'drone':
      for(const x of [-.266,.266])for(const z of [-.325,.325])hub(x,z,.227,.219,3)
      break
    case 'gunship':
      hub(-.019,0,.341,.682,5)
      hub(-.019,0,.429,.632,5)
      break
    case 'heavyheli':
      hub(-.31,0,.394,.644,4)
      hub(.252,0,.321,.61,4)
      break
    case 'bomberhull':
      for(const z of [-.457,.457])hub(-.027,z,.22,.217,9,true)
      break
    default:
      // The recessed keel fairing stays rigid with the aircraft.
      mesh(root,cube,'steel',.06/beam,.041,0,.372/beam,.062,.104)
  }
  return root
}

type Rib=[z:number,aft:number,fore:number,y:number,depth:number]
const bodies:Record<string,Frame[]>={
  drone:[[-.34,.094,.145,.046],[-.17,.04,.19,.111],[.117,.012,.222,.142],[.322,.066,.173,.091],[.376,.089,.132,.037]],
  gunship:[[-.542,.147,.197,.022],[-.341,.102,.174,.046],[-.218,.033,.209,.117],[.091,-.012,.245,.15],[.286,.011,.196,.111],[.427,.062,.127,.051]],
  heavyheli:[[-.477,.102,.313,.071],[-.341,.004,.337,.161],[-.191,-.042,.263,.204],[.178,-.039,.252,.197],[.349,-.028,.218,.184],[.463,.035,.142,.121],[.483,.086,.126,.063]],
  bomberhull:[[-.452,.116,.207,.109],[-.293,-.012,.232,.186],[.164,-.039,.265,.199],[.339,.004,.213,.144],[.442,.068,.139,.077]],
  deltawing:[[-.405,.069,.144,.068],[-.278,.027,.192,.183],[.047,.006,.203,.151],[.228,.063,.179,.085],[.528,.099,.112,.008]],
  interceptor:[[-.431,.079,.163,.071],[-.232,.045,.208,.123],[.107,.038,.194,.098],[.327,.081,.165,.059],[.546,.119,.123,.004]],
  strikejet:[[-.422,.079,.169,.085],[-.25,.025,.204,.168],[.126,.01,.207,.149],[.31,.052,.159,.088],[.504,.089,.116,.018]],
  stratobomber:[[-.324,.074,.128,.075],[-.133,.021,.182,.172],[.091,.009,.201,.167],[.286,.045,.18,.127],[.461,.102,.129,.017]],
  strategic:[[-.492,.115,.196,.036],[-.27,.048,.212,.076],[.03,-.024,.245,.099],[.271,.008,.212,.091],[.424,.076,.181,.063],[.522,.098,.132,.017]],
  superfortress:[[-.494,.125,.202,.041],[-.297,.053,.225,.086],[.126,-.028,.253,.112],[.378,.008,.222,.099],[.492,.077,.159,.063]],
}
const wings:Record<string,Rib[]>={
  gunship:[[.086,-.157,.154,.109,.059],[.321,-.108,.063,.127,.033],[.412,-.074,.019,.103,.021]],
  heavyheli:[[.141,-.155,.183,.1,.062],[.372,-.079,.095,.086,.024]],
  bomberhull:[[.129,-.244,.203,.135,.06],[.447,-.127,.059,.14,.049]],
  deltawing:[[.055,-.39,.397,.096,.087],[.248,-.387,.003,.104,.063],[.506,-.383,-.301,.128,.016]],
  interceptor:[[.061,-.163,.261,.118,.046],[.207,-.192,.035,.135,.034],[.512,-.403,-.297,.16,.016]],
  strikejet:[[.09,-.356,.094,.112,.051],[.214,-.252,.067,.149,.036],[.487,-.041,.113,.173,.022]],
  stratobomber:[[.061,-.282,.435,.092,.104],[.174,-.159,.272,.092,.082],[.268,-.261,.124,.087,.055],[.361,-.21,-.034,.083,.031],[.566,-.433,-.35,.078,.018]],
  strategic:[[.064,-.156,.299,.133,.081],[.285,-.245,.071,.179,.046],[.534,-.409,-.259,.204,.018]],
  superfortress:[[.068,-.186,.287,.161,.074],[.297,-.167,.232,.175,.056],[.547,-.138,.152,.204,.022]],
}

export function airframe(id:string,far:boolean,weapons:number,{loft,shell,disc,block,grille,jet}:Tooling){
  const heavy=id==='heavyheli',fort=id==='superfortress',strategic=id==='strategic'
  const bomber=fort||strategic||id==='bomberhull'
  const shellFrames=bodies[id]??bodies.interceptor
  // Chined pressure shell. The upper crown flows into the cockpit and
  // narrows toward the keel, with a separate lower skin and maintenance sill.
  const section=[[-.42,0],[-.836,.13],[-1,.369],[-.975,.61],[-.826,.815],[-.528,.954],
    [-.222,1],[.222,1],[.528,.954],[.826,.815],[.975,.61],[1,.369],[.836,.13],[.42,0]]
  shell('armor',shellFrames.map(([x,b,t,r])=>section.map(([u,v]):Point=>[x,b+(t-b)*v,r*u])))
  for(const side of [-1,1]){
    const flange=shellFrames.map(([x,b,t,r]):Frame=>[x,b+(t-b)*.282,b+(t-b)*.477,r*.061,r*.963])
    loft('steel',flange,side,.31)
    if(!far)for(const [x,b,t,r] of shellFrames.slice(1,-1)){
      const y=b+(t-b)*.697
      block('recess',x,y,r*.93,.032,.012,.009,side)
      block('trim',x+.004,y+.002,r*.936,.014,.006,.007,side)
    }
  }
  loft('steel',shellFrames.map(([x,b,t,r])=>[x,b-.008,b+(t-b)*.39,r*.947]),1,.33)
  if(weapons%2)block('steel',.104,-.027,0,.279,.108,.079,1,.23)
  if(weapons===1&&id==='drone'){
    loft('recess',[[.086,-.071,.044,.054],[.218,-.078,.063,.082],[.357,-.056,.023,.049]])
    loft('armor',[[.126,-.068,.036,.067],[.222,-.069,.042,.084],[.313,-.049,.029,.061]])
  }
  if(weapons===1&&id==='deltawing'){
    loft('recess',[[.036,-.062,.037,.062],[.217,-.078,.038,.074],[.398,-.027,.066,.041]])
  }
  // The canopy sits on a tapered coaming. Glazing is divided into true facets.
  const cabin:Record<string,[number,number,number,number,number]>={
    gunship:[.068,.394,.099,.301,.107],heavyheli:[.254,.471,.17,.281,.123],
    bomberhull:[.126,.417,.129,.291,.124],interceptor:[.076,.36,.071,.281,.143],
    strikejet:[.093,.347,.089,.263,.133],deltawing:[.034,.352,.074,.258,.127],
    stratobomber:[.154,.388,.092,.213,.143],strategic:[.276,.464,.073,.227,.151],
    superfortress:[.279,.494,.097,.257,.152]
  }
  if(id==='drone'){
    disc('steel',.298,.089,0,.082,.051,16,1,true)
    disc('glass',.345,.089,0,.063,.022,18,1,true)
    disc('light',.367,.089,0,.027,.009,16,1,true)
    loft('steel',[[-.241,.146,.184,.061],[-.136,.151,.218,.104],[.102,.187,.237,.106],[.187,.177,.207,.076]])
    grille(-.076,.225,0,.132,.097,1)
    disc('recess',.051,.222,0,.043,.018,14)
    disc('armor',.051,.238,0,.035,.017,14)
    disc('steel',.361,.089,0,.06,.011,18,1,true)
    disc('glass',.37,.089,0,.049,.012,16,1,true)
    disc('light',.382,.1,.013,.012,.003,12,1,true)
  }else{
    const [a,b,w,h,f]=cabin[id]??cabin.interceptor
    const mid=a+(b-a)*(heavy||fort?.605:.421)
    for(const side of [-1,1]){
      loft('armor',[[a-.111,h-.091,h-.048,w*.15,w*.585],[a,h-.095,h-.016,w*.211,w*.862],
        [mid,h-.105,h-.039,w*.175,w*.993],[b,f-.021,f+.009,w*.13,w*.609]],side,.415)
      if(!far){
        loft('steel',[[a,h-.071,h-.068,.006,w],[mid,h-.071,h-.059,.009,w*1.045],[b,f-.005,f+.01,.006,w*.603]],side,0)
        loft('steel',[[mid,h-.023,h-.012,.005,w*.919],[b,f+.005,f+.021,.004,w*.596]],side,0)
      }
    }
    loft('steel',[[a-.124,h-.113,h-.041,w*.66],[a,h-.076,h+.002,w],[mid,h-.093,h-.023,w*1.07],[b,f-.02,f+.013,w*.571]],1,.346)
    loft('glass',[[a,h-.049,h+.006,w*.922],[mid,h-.068,h+.009,w],[b,f-.014,f+.025,w*.634]],1,.426)
    if(!far){
      loft('steel',[[mid-.006,h-.072,h+.013,w*1.025],[mid+.006,h-.072,h+.013,w*1.025]],1,.41)
      loft('trim',[[mid,h,h+.014,.003],[b,f+.019,f+.03,.003]],1,0)
      if(id==='gunship')loft('armor',[[a+.058,h-.084,h+.013,w],[a+.077,h-.077,h+.009,w]],1,.4)
    }
  }
  for(const s of [-1,1]){
    function wing(ribs:Rib[],tips=true){
      const last=ribs[ribs.length-1]
      function panel(tag:Surface,rows:Rib[],u:number,v:number,offset=0){
        shell(tag,rows.map(([z,a,b,y,d]):Point[]=>{
          const sample=(q:number):Point=>[a+(b-a)*q,y+d*(.17+q*.132),z]
          const crest=(q:number):Point=>[a+(b-a)*q,y+d*(.952-.578*Math.pow(2*q-1,2))+offset,z]
          return [sample(u),sample(v),crest(v),crest((u+v)*.5),crest(u)]
        }),s)
      }
      for(let j=1;j<ribs.length;j++){
        const start=ribs[j-1],end=ribs[j]
        const at=(t:number)=>start.map((v,k)=>v+t*(end[k]-v)) as Rib
        const tip=tips&&j===ribs.length-1
        const row=[start,tip?at(.833):end]
        if(far){
          panel('steel',row,0,.19)
          panel('armor',row,.19,1)
        }else{
          // Individually hinged flap bays, removable spar caps and leading slats.
          panel('recess',row,.001,.202,-.002)
          for(const [u,v] of [[.022,.473],[.505,tip?.812:.98]]){
            panel('steel',[at(u),at(v)],0,.171,.001)
            const [z,a,b,y,d]=at((u+v)*.5)
            loft('steel',[[a-.008,y+.004,y+.013,.005,z],[a+.08*(b-a),y+.004,y+d*.656,.009,z],[a+.281*(b-a),y+.005,y+d*.876,.004,z]],s,.24)
          }
          panel('armor',row,.202,.866)
          panel('steel',row,.866,.884)
          panel('armor',row,.884,1)
          const chord=end[2]-end[1]
          if(tip){
            panel('team',[at(.549),at(.696)],.206,.848,.001)
            panel('steel',[at(.523),at(.535)],.206,.848,.001)
          }else if(chord>.28){
            panel('steel',[at(.915),at(.955)],.207,.79,.001)
          }
        }
        if(tip)panel('team',[at(.833),end],0,1)
      }
      if(tips){
        const [z,a,b,y,d]=last
        const m=a+(b-a)*.53
        loft('steel',[[a-.018,y+.002,y+.009,.006,z],[m,y-.009,y+d+.006,.014,z],[b+.017,y+.005,y+.014,.006,z]],s,.32)
        disc('light',b+.014,y+.009,z,.005,.009,8,s,true)
      }
    }
    function fin(z:number,a:number,b:number,y:number,h:number,cant:number,rake:number){
      function slice(u:number,start:number,end:number):Point[]{
        const x=a-u*rake,d=(b-a)*(1-.631*u),v=y+h*u,r=.015-.009*u,p=z+cant*u
        const l=x+start*d,f=x+end*d
        return [[l,v,p-r],[l,v,p+r],[f,v,p+r*.57],[f,v,p-r*.57]]
      }
      for(const [lo,hi] of [[0,.427],[.427,.834]]){
        shell('steel',[slice(lo,0,.209),slice(hi,0,.209)],s)
        shell('armor',[slice(lo,.209,.994),slice(hi,.209,.994)],s)
      }
      shell('team',[slice(.834,0,1),slice(1,0,1)],s)
    }
    if(wings[id])wing(wings[id])
    for(let j=0;j<Math.floor(weapons/2);j++){
      const z=.205+.118*j
      loft('steel',[[-.095,.083,.139,.021,z],[-.024,.008,.14,.032,z],[.108,.008,.107,.031,z],[.166,.062,.091,.014,z]],s)
    }
    function engine(z:number,a:number,b:number,y:number,r:number,pod=false){
      const n=far?8:pod?12:20
      // A hollow, rolled intake lip around the recessed compressor face.
      function sleeve(tag:Surface,profile:number[][]){
        shell(tag,profile.map(([x,k])=>Array.from({length:n},(_,i):Point=>{
          const ang=i*2*Math.PI/n
          return [x,y+r*k*Math.cos(ang),z+r*k*Math.sin(ang)]
        })),s)
      }
      const len=b-a
      sleeve('steel',[[a+.018,.713],[a+len*.249,.965],[a+len*.689,1],[b-r*.73,.97]])
      loft('armor',[[a+.047,y-.016,y+r*.841,r*.744,z],[a+len*.391,y-r*.389,y+r*1.13,r*.984,z],[b-r*.719,y-.004,y+r*1.044,r*.925,z]],s,.426)
      jet(a,y,z,r*.709,s)
      if(far){
        disc('steel',b-.061,y,z,r,.059,n,s,true)
        disc('recess',b-.003,y,z,r*.785,.004,n,s,true)
        return
      }
      // Open annular segments, so the fan face remains visible down the throat.
      function cowl(tag:Surface,shape:number[][]){
        for(let j=0;j<n;j++){
          shell(tag,[j,j+1].map(k=>shape.map(([x,q]):Point=>[b+x*r,y+r*q*Math.cos(k*2*Math.PI/n),z+r*q*Math.sin(k*2*Math.PI/n)])),s)
        }
      }
      cowl('armor',[[-.82,.782],[-.039,.782],[.027,.861],[-.041,.984],[-.824,1.015]])
      cowl('steel',[[-.308,.77],[-.093,.77],[.032,.846],[.033,.886],[-.15,.886]])
      cowl('team',[[-.769,.975],[-.49,.975],[-.49,1.04],[-.769,1.04]])
      disc('recess',b-r*.625,y,z,r*.808,r*.095,n,s,true)
      for(let j=0;j<(pod?7:13);j++){
        const angle=j*Math.PI*2/(pod?7:13)
        const vane=(radius:number,sweep:number):Point[]=>[
          [-.4,0],[-.284,.136],[-.243,.186],[-.335,.028]
        ].map(([x,da]):Point=>[b+x*r,y+r*radius*Math.cos(angle+da+sweep),z+r*radius*Math.sin(angle+da+sweep)])
        shell('steel',[vane(.224,0),vane(.77,.327)],s)
      }
      disc('steel',b-r*.554,y,z,r*.274,r*.402,n,s,true)
      disc('trim',b-r*.154,y,z,r*.134,r*.055,n,s,true)
      if(!pod){
        grille(a+len*.402,y+r*1.123,z,len*.211,r,s)
        loft('steel',[[a+.057,y-.008,y+r*.23,r*.081,z+r*.782],[a+len*.37,y-.016,y+r*.385,r*.121,z+r*.946],[b-.071,y,y+r*.23,r*.081,z+r*.946]],s)
      }
    }
    // Paired electro-optical apertures share an armoured brow. The upper
    // housing overhangs the lenses to keep the polished faces in shade.
    function sight(x:number,y:number,z:number,r:number){
      loft('steel',[[x-r*3.8,y-r*.87,y+r*.59,r*.86,z*.804],[x-r,y-r*1.09,y+r*1.23,r*1.29,z],[x,y-r*.88,y+r*1.09,r*1.095,z]],s,.37)
      disc('recess',x-.002,y,z,r,.006,far?8:14,s,true)
      disc('glass',x+.004,y,z,r*.767,.004,far?8:14,s,true)
      if(!far){
        disc('trim',x+.008,y+.18*r,z-.12*r,r*.218,.002,8,s,true)
        loft('armor',[[x-r*2,y+r*.811,y+r*1.15,r*1.144,z],[x+r*.226,y+r*.774,y+r*1.009,r*.892,z]],s)
      }
    }
    function fairing(a:number,b:number,y:number,z:number,r:number){
      loft('steel',[[a,y-.32*r,y+.355*r,.39*r,z],[a+(b-a)*.264,y-r*.713,y+.904*r,.841*r,z],[b-r*.718,y-r*.655,y+.711*r,.873*r,z],[b,y-.303*r,y+.24*r,.402*r,z]],s,.438)
      loft('armor',[[a+.042,y,y+.655*r,r*.71,z],[a+(b-a)*.416,y-r*.12,y+1.037*r,r*.847,z],[b-r*.524,y-.001,y+.491*r,.651*r,z]],s,.36)
      if(!far){
        grille(a+(b-a)*.42,y+r*1.033,z,(b-a)*.236,r*.723,s)
        disc('steel',b-.01,y,z,r*.398,.016,10,s,true)
      }
    }
    switch(id){
      case 'drone':
        for(const d of [-1,1]){
          const frames:Frame[]=[[d*.054,.063,.144,.046,.082],[d*.183,.109,.154,.044,.236],[d*.273,.108,.149,.049,.331]]
          loft('steel',d>0?frames:frames.reverse(),s)
          const cap:Frame[]=[[d*.086,.115,.174,.042,.103],[d*.196,.129,.161,.037,.258],[d*.255,.117,.153,.027,.312]]
          loft('team',d>0?cap:cap.reverse(),s)
          if(!far)disc('trim',d*.203,.158,.262,.013,.018,8,s)
        }
        loft('steel',[[-.157,.061,.144,.034,.115],[.103,.031,.192,.042,.124],[.247,.073,.168,.027,.111]],s)
        loft('team',[[-.19,.15,.182,.017,.076],[.087,.187,.218,.024,.093],[.217,.16,.203,.018,.079]],s)
        fin(.049,-.328,-.16,.133,.089,.064,.018)
        sight(.309,.113,.085,.027)
        loft('armor',[[-.161,.053,.115,.039,.131],[-.026,.02,.167,.065,.141],[.168,.059,.16,.043,.121],[.221,.094,.139,.032,.106]],s)
        if(!far)for(let j=0;j<6;j++)block('recess',-.061+j*.025,.058,.197-j*.003,.011,.059,.009,s)
        break
      case 'gunship':
        engine(.129,-.321,.092,.164,.074)
        fin(.013,-.514,-.326,.163,.148,.049,.023)
        wing([[0,-.519,-.362,.165,.036],[.223,-.517,-.444,.172,.016]])
        loft('team',[[-.389,.151,.182,.012,.046],[-.171,.158,.194,.017,.108]],s)
        loft('steel',[[.152,.013,.102,.041,.126],[.329,.044,.121,.038,.103],[.386,.077,.096,.02,.071]],s)
        sight(.389,.084,.071,.023)
        // Vented cheek fairings follow the tandem cockpit sill.
        loft('armor',[[.062,.067,.174,.031,.131],[.17,.063,.161,.048,.127],[.291,.065,.124,.031,.104],[.366,.08,.111,.026,.083]],s)
        if(!far){
          for(let j=0;j<5;j++)block('recess',.111+.021*j,.088,.169,.009,.038,.009,s)
          fairing(-.187,.047,.119,.325,.041)
        }
        break
      case 'heavyheli':
        loft('steel',[[-.423,.166,.272,.077,.029],[-.339,.198,.348,.067,.034],[-.272,.205,.347,.055,.036],[-.181,.215,.253,.063,.057]],s)
        loft('armor',[[.104,.201,.237,.065,.04],[.204,.217,.281,.081,.043],[.298,.19,.278,.069,.036]],s)
        engine(.209,-.388,-.038,.181,.082)
        loft('armor',[[-.36,.031,.137,.042,.197],[-.23,.013,.14,.073,.203],[.203,.012,.126,.064,.206],[.341,.048,.104,.041,.163]],s)
        loft('team',[[-.338,.244,.318,.018,.096],[-.231,.238,.292,.024,.112],[-.057,.224,.265,.019,.135]],s)
        sight(.454,.073,.106,.031)
        loft('steel',[[-.278,.089,.162,.041,.202],[-.113,.069,.155,.045,.234],[.205,.071,.157,.039,.224],[.353,.061,.109,.043,.167]],s)
        if(!far){
          for(let j=0;j<5;j++)block('glass',-.129+j*.072,.168,.194,.046,.048,.013,s,.31)
          for(const x of [-.158,.067,.192]){
            block('steel',x,.009,.216,.013,.163,.026,s)
            block('trim',x,.079,.246,.032,.011,.018,s)
          }
          grille(.015,.261,.071,.157,.056,s)
        }
        break
      case 'bomberhull':
        loft('armor',[[-.476,.131,.199,.036,.253],[-.176,.065,.201,.062,.253],[.095,.071,.173,.055,.24]],s)
        fin(.253,-.464,-.252,.156,.144,-.034,.038)
        wing([[0,-.485,-.358,.167,.032],[.285,-.491,-.407,.193,.016]],false)
        if(!far)grille(-.123,.245,.083,.216,.062,s)
        sight(.416,.091,.078,.037)
        fairing(-.389,.164,.171,.15,.064)
        loft('steel',[[-.299,.03,.088,.038,.161],[-.198,.003,.098,.042,.188],[.209,.008,.112,.033,.19],[.333,.03,.103,.027,.135]],s)
        break
      case 'deltawing':
        engine(.138,-.458,.122,.126,.078)
        fairing(-.394,-.066,.142,.264,.043)
        loft('steel',[[.181,.113,.163,.017,.112],[.326,.103,.149,.021,.084],[.494,.097,.12,.008,.019]],s)
        if(s===1)fin(0,-.39,-.104,.125,.224,0,.057)
        loft('team',[[-.318,.145,.168,.021,.252],[-.201,.146,.162,.011,.219]],s)
        break
      case 'interceptor':
        engine(.098,-.491,.174,.127,.071)
        fairing(-.297,.037,.191,.059,.031)
        loft('armor',[[.109,.114,.179,.031,.088],[.204,.079,.152,.035,.112],[.388,.096,.131,.018,.046]],s)
        fin(.117,-.431,-.159,.176,.188,.128,.061)
        wing([[.092,-.476,-.287,.148,.037],[.322,-.498,-.439,.151,.012]])
        break
      case 'strikejet':
        engine(.151,-.481,.09,.124,.088)
        fairing(-.414,-.161,.145,.245,.04)
        sight(.384,.088,.052,.019)
        wing([[.078,.155,.357,.142,.042],[.331,.067,.153,.19,.018]])
        fin(.156,-.434,-.223,.178,.122,.158,.059)
        break
      case 'stratobomber':
        // Buried intakes and a shallow sawtooth exhaust avoid a vertical tail.
        loft('armor',[[-.301,.09,.14,.041,.185],[-.132,.106,.207,.068,.151],[.111,.111,.178,.047,.145]],s)
        block('recess',.111,.142,.144,.007,.038,.077,s,.22)
        block('steel',-.283,.109,.166,.061,.035,.088,s,.22)
        block('heat',-.315,.115,.166,.006,.012,.059,s)
        if(!far)grille(-.113,.205,.148,.079,.047,s)
        loft('steel',[[-.263,.106,.149,.031,.212],[-.156,.134,.161,.049,.229],[.009,.116,.144,.047,.246],[.104,.106,.138,.016,.218]],s)
        loft('team',[[-.19,.143,.167,.014,.227],[.035,.123,.149,.012,.244]],s)
        fairing(-.276,-.014,.129,.068,.041)
        sight(.349,.105,.069,.023)
        break
      case 'strategic':
      case 'superfortress':
        for(const z of fort?[.154,.232,.31,.388,.466]:[.164,.242,.349,.427]){
          const x=fort?.149-z*.093:.271-z*.964
          const y=(fort?.204:.177)+.112*z
          // Recess the pylon head in the local wing rather than letting
          // the engine mount project through the upper skin at the tip.
          const spar=(fort?.164:.146)+z*.087
          loft('steel',[[x-.134,y-.071,spar-.004,.011,z],[x-.069,y-.081,spar+.012,.018,z],[x+.018,y-.07,spar+.003,.009,z]],s)
          engine(z,x-.184,x+.076,y-.085,.037,true)
        }
        sight(fort?.491:.459,fort?.104:.122,fort?.059:.044,fort?.029:.021)
        if(fort){
          fairing(-.291,.219,.199,.081,.039)
          wing([[0,-.484,-.284,.16,.048],[.297,-.472,-.366,.177,.021]])
          fin(.219,-.448,-.285,.175,.191,.026,.051)
          for(const x of [-.229,.152]){
            loft('steel',[[x-.075,.119,.188,.025,.083],[x,.086,.211,.053,.101],[x+.061,.123,.17,.026,.095]],s)
            disc('glass',x+.054,.151,.095,.017,.017,12,s,true)
          }
        }else{
          fairing(-.236,.184,.208,.046,.033)
          if(s===1)fin(0,-.436,-.167,.127,.252,0,.072)
          wing([[0,-.48,-.349,.318,.032],[.23,-.508,-.449,.346,.014]])
        }
        break
    }
    if(!far&&(fort||strategic)){
      loft('team',[[-.355,.155,.193,.014,.045],[-.16,.197,.224,.014,.062],[.102,.212,.244,.012,.069],[.241,.193,.228,.009,.067]],s)
    }
    if(!far&&bomber){
      for(let i=0;i<5;i++)block('steel',-.174+i*.061,.051,fort?.092:strategic?.081:.177,.027,.06,.018,s,.2)
    }
  }
}
