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
      const chord=duct?r*.191:r*.081
      mesh(p,cube,'recess',r*.54,0,0,r*.694,.009,chord).rotation.x=.185
      mesh(p,cube,'team',r*.914,0,chord*.11,r*.091,.01,chord*.94).rotation.y=-.23
      if(!far){
        mesh(p,cube,'trim',r*.966,0,chord*.28,r*.039,.011,chord*.86).rotation.y=-.23
        mesh(p,cyl,'steel',r*.156,.008,0,w*.185,.012,w*.185)
        mesh(p,cube,'steel',r*.537,.004,-chord*.436,r*.663,.004,chord*.14)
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
  loft('armor',shellFrames,1,.352)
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
    grille(-.086,.209,0,.158,.104,1)
  }else{
    const [a,b,w,h,f]=cabin[id]??cabin.interceptor
    const mid=a+(b-a)*(heavy||fort?.605:.421)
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
      const last=ribs[ribs.length-1],prev=ribs[ribs.length-2]
      const split=last.map((v,i)=>v+(prev[i]-v)*.152) as Rib
      const stations=tips?[...ribs.slice(0,-1),split]:ribs
      function panel(tag:Surface,rows:Rib[],u:number,v:number){
        shell(tag,rows.map(([z,a,b,y,d]):Point[]=>{
          const sample=(q:number):Point=>[a+(b-a)*q,y+d*(.18+q*.174),z]
          const crest=(q:number):Point=>[a+(b-a)*q,y+d*(.946-.586*Math.pow(2*q-1,2)),z]
          return [sample(u),sample(v),crest(v),crest((u+v)*.5),crest(u)]
        }),s)
      }
      panel('steel',stations,0,.185)
      panel('armor',stations,.185,.926)
      panel('trim',stations,.926,1)
      if(tips){
        panel('team',[split,last],0,1)
        block('light',last[1]+.034,last[3]+.006,last[0],.024,.009,.005,s)
      }
      if(!far)for(let j=1;j<ribs.length;j++){
        const [z,a,b,y,d]=ribs[j]
        const [zp,ap,bp,yp,dp]=ribs[j-1]
        for(const f of [.29,.72]){
          const x=a+(ap-a)*f,z0=z+(zp-z)*f,h=y+(yp-y)*f+(d+(dp-d)*f)*.546
          block('steel',x+(b+(bp-b)*f-x)*.116,h-.014,z0,.055,.017,.013,s,.23)
        }
      }
    }
    function fin(z:number,a:number,b:number,y:number,h:number,cant:number,rake:number){
      const slice=(u:number):Point[]=>{
        const x=a-u*rake,f=x+(b-a)*(1-.631*u),v=y+h*u,r=.015-.009*u,p=z+cant*u
        return [[x,v,p-r],[x,v,p+r],[f,v,p+r*.43],[f,v,p-r*.43]]
      }
      shell('armor',[slice(0),slice(.83)],s)
      shell('team',[slice(.83),slice(1)],s)
    }
    if(wings[id]){
      wing(wings[id])
      if(!far){
        // The diagonal recognition band sits flush with the changing wing camber.
        const ribs=wings[id],outer=ribs.length-1
        const first=ribs[outer-1],last=ribs[outer]
        function stripe(f:number):Point[]{
          const [z,a,b,y,h]=first.map((v,i)=>v+(last[i]-v)*f)
          const peak=y+h*.94+.001
          return [[a+(b-a)*.193,y+h*.727,z],[a+(b-a)*.55,peak,z],[a+(b-a)*.903,y+h*.576,z],[a+(b-a)*.55,peak+.002,z],[a+(b-a)*.193,y+h*.727+.002,z]]
        }
        shell('team',[stripe(.548),stripe(.637)],s)
      }
    }
    for(let j=0;j<Math.floor(weapons/2);j++){
      const z=.205+.118*j
      loft('steel',[[-.095,.083,.139,.021,z],[-.024,.008,.14,.032,z],[.108,.008,.107,.031,z],[.166,.062,.091,.014,z]],s)
    }
    function engine(z:number,a:number,b:number,y:number,r:number,pod=false){
      const n=far?8:16
      const intake=pod?'armor':'steel'
      loft('steel',[[a+.019,y-r*.72,y+r*.72,r*.732,z],[a+.091,y-r,y+r,r,z],[b-.02,y-r*.931,y+r*.946,r*.963,z]],s,.414)
      loft('armor',[[a+.051,y,y+r*.79,r*.72,z],[a+.109,y-.014,y+r*1.107,r,z],[b-.03,y,y+r,r*.84,z]],s,.42)
      jet(a,y,z,r*.74,s)
      disc(intake,b-.04,y,z,r,.04,n,s,true)
      disc('recess',b,y,z,r*.813,.006,n,s,true)
      disc('steel',b+.006,y,z,r*.31,.009,n,s,true)
      if(!far){
        for(let j=0;j<8;j++){
          const a=j*Math.PI/4
          disc('steel',b+.004,y+Math.cos(a)*r*.569,z+Math.sin(a)*r*.569,r*.074,.003,5,s,true)
        }
        disc('team',b-.049,y,z,r*1.021,.014,n,s,true)
        if(!pod)grille(a+.134,y+r*1.077,z,.069,r,s)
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
        break
      case 'gunship':
        engine(.129,-.321,.092,.164,.074)
        fin(.013,-.514,-.326,.163,.148,.049,.023)
        wing([[0,-.519,-.362,.165,.036],[.223,-.517,-.444,.172,.016]])
        loft('team',[[-.389,.151,.182,.012,.046],[-.171,.158,.194,.017,.108]],s)
        loft('steel',[[.152,.013,.102,.041,.126],[.329,.044,.121,.038,.103],[.386,.077,.096,.02,.071]],s)
        disc('glass',.381,.086,.071,.016,.012,10,s,true)
        break
      case 'heavyheli':
        loft('steel',[[-.423,.166,.272,.077,.029],[-.339,.198,.348,.067,.034],[-.272,.205,.347,.055,.036],[-.181,.215,.253,.063,.057]],s)
        loft('armor',[[.104,.201,.237,.065,.04],[.204,.217,.281,.081,.043],[.298,.19,.278,.069,.036]],s)
        engine(.209,-.388,-.038,.181,.082)
        loft('armor',[[-.36,.031,.137,.042,.197],[-.23,.013,.14,.073,.203],[.203,.012,.126,.064,.206],[.341,.048,.104,.041,.163]],s)
        loft('team',[[-.338,.244,.318,.018,.096],[-.231,.238,.292,.024,.112],[-.057,.224,.265,.019,.135]],s)
        if(!far)for(let j=0;j<5;j++)block('glass',-.129+j*.072,.168,.194,.046,.048,.013,s,.31)
        break
      case 'bomberhull':
        loft('armor',[[-.476,.131,.199,.036,.253],[-.176,.065,.201,.062,.253],[.095,.071,.173,.055,.24]],s)
        fin(.253,-.464,-.252,.156,.144,-.034,.038)
        wing([[0,-.485,-.358,.167,.032],[.285,-.491,-.407,.193,.016]],false)
        if(!far)grille(-.123,.245,.083,.216,.062,s)
        break
      case 'deltawing':
        engine(.138,-.458,.122,.126,.078)
        if(s===1)fin(0,-.39,-.104,.125,.224,0,.057)
        loft('team',[[-.318,.145,.168,.021,.252],[-.201,.146,.162,.011,.219]],s)
        break
      case 'interceptor':
        engine(.098,-.491,.174,.127,.071)
        fin(.117,-.431,-.159,.176,.188,.128,.061)
        wing([[.092,-.476,-.287,.148,.037],[.322,-.498,-.439,.151,.012]])
        break
      case 'strikejet':
        engine(.151,-.481,.09,.124,.088)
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
        break
      case 'strategic':
      case 'superfortress':
        for(const z of fort?[.154,.232,.31,.388,.466]:[.164,.242,.349,.427]){
          const x=fort?.149-z*.093:.271-z*.964
          const y=(fort?.159:.137)+.112*z
          loft('steel',[[x-.134,y-.047,y+.009,.011,z],[x-.069,y-.081,y+.032,.02,z],[x+.018,y-.062,y+.027,.013,z]],s)
          engine(z,x-.184,x+.076,y-.085,.037,true)
        }
        if(fort){
          wing([[0,-.484,-.284,.16,.048],[.297,-.472,-.366,.177,.021]])
          fin(.219,-.448,-.285,.175,.191,.026,.051)
          for(const x of [-.229,.152]){
            loft('steel',[[x-.075,.119,.188,.025,.083],[x,.086,.211,.053,.101],[x+.061,.123,.17,.026,.095]],s)
            disc('glass',x+.054,.151,.095,.017,.017,12,s,true)
          }
        }else{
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
