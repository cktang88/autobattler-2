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

// Lift units are in beam coordinates. Keep the hubs and shrouds circular
// even on aircraft whose longitudinal scale differs from their span.
export function aviationGear(id:string,far:boolean,beam:number){
  const root=new T.Group()
  const barrel=new T.CylinderGeometry(1,1,1,far?10:24)
  const cube=new T.BoxGeometry()
  function part(parent:T.Group,shape:T.BufferGeometry,mat:Surface,x:number,y:number,z:number,w=1,h=1,d=1){
    const o=new T.Mesh(shape)
    o.name=mat;o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o)
    return o
  }
  function lift(at:number,z:number,h:number,r:number,blades:number,duct=false){
    const x=at/beam
    const bearing=duct?r*.19:.037
    const spindle=new T.Group()
    spindle.name='rotor';spindle.position.set(x,h,z);root.add(spindle)
    if(duct){
      const ring=(mat:Surface,section:number[][],angle=0,length=2*Math.PI)=>{
        part(root,new T.LatheGeometry(section.map(([u,v])=>new T.Vector2(u*r,v*r)),Math.ceil(length*(far?4:9)),angle,length),mat,x,h,z)
      }
      ring('armor',[[1,-.28],[1.18,-.26],[1.27,-.01],[1.15,.27],[1,.27],[1,-.28]])
      ring('recess',[[.992,.24],[.992,-.21]])
      ring('trim',[[1.04,.28],[1,.28],[1,.25]])
      ring('team',[[1.28,-.01],[1.16,.28],[1.05,.28]],Math.PI/2-Math.sign(z)*.6-.19,.38)
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2
        part(root,cube,'steel',x+.5*r*Math.cos(a),h-.15*r,z+.5*r*Math.sin(a),r,.01,.018).rotation.y=-a
      }
      if(!far)for(let i=0;i<12;i++)ring('steel',[[1.28,-.01],[1.156,.269],[1.055,.277]],i*Math.PI/6,.036)
    }else{
      part(root,barrel,'steel',x,(h+.155)/2,z,.025,h-.155,.025)
      part(root,barrel,'trim',x,h-.035,z,.031,.011,.031)
      if(!far)for(let k=0;k<6;k++){
        const a=k*Math.PI/3
        part(root,barrel,'steel',x+.032*Math.cos(a),h-.055,z+.032*Math.sin(a),.003,.087,.003)
      }
    }
    part(spindle,barrel,'steel',0,0,0,bearing,.035,bearing)
    part(spindle,barrel,'trim',0,.02,0,bearing*.69,.01,bearing*.69)
    part(spindle,barrel,'armor',0,.028,0,bearing*.56,.011,bearing*.56)
    for(let k=0;k<blades;k++){
      const p=new T.Group()
      p.rotation.y=k*2*Math.PI/blades
      spindle.add(p)
      const chord=r*(duct?.156:.068)
      part(p,cube,'steel',.19*r,0,0,.22*r,.012,chord*.48)
      part(p,cube,'recess',.601*r,0,0,.712*r,.007,chord).rotation.x=.13
      part(p,cube,duct?'steel':'team',.958*r,0,0,.061*r,.007,chord).rotation.x=.13
      if(!far)part(p,barrel,'trim',.224*r,.008,0,.009,.007,.009)
    }
  }
  if(id==='drone') for(const s of [-1,1])lift(.01,s*.289,.132,.171,4,true)
  else if(id==='bomberhull')for(const s of [-1,1])for(const x of [-.207,.117])lift(x,s*.262,.139,.115,8,true)
  else if(id==='gunship'){
    lift(.025,0,.359,.652,4)
    lift(.025,0,.449,.652,4)
    const x=-.437/beam
    part(root,new T.TorusGeometry(.099,.015,far?5:10,far?20:40),'armor',x,.22,0)
    part(root,barrel,'steel',x,.22,0,.028,.054,.028).rotation.x=Math.PI/2
    for(let j=0;j<3;j++)part(root,cube,'steel',x,.22,0,.191,.015,.015).rotation.z=j*Math.PI/3
  }else if(id==='heavyheli')for(const s of [-1,1])lift(.036,s*.35,.329,.336,4)
  else{
    // Underbody service spine and retracting arrestor plate.
    part(root,cube,'steel',-.081/beam,.068,0,.156/beam,.032,.054)
    part(root,cube,'recess',-.111/beam,.05,0,.076/beam,.009,.031)
  }
  return root
}

type Rib=[span:number,aft:number,fore:number,height:number,depth:number]
export function airframe(id:string,far:boolean,weapons:number,{loft,shell,disc,block,grille,jet}:Tooling){
  // A wing is built from airfoil sections, with distinct spars, ailerons
  // and leading edges. A stripe follows the foil through sweep and dihedral.
  function foil(rows:Rib[],side:number,stripe=true,finish:Surface='armor'){
    function panel(mat:Surface,path:Rib[],lo:number,hi:number){
      shell(mat,path.map(([z,a,b,y,d]):Point[]=>{
        const lip=(q:number,top:boolean):Point=>[a+(b-a)*q,y+(top?1:-.58)*d*(.13+.87*Math.sin(q*Math.PI)),z]
        const mid=(lo+hi)/2
        return [lip(lo,false),lip(mid,false),lip(hi,false),lip(hi,true),lip(mid,true),lip(lo,true)]
      }),side)
    }
    for(let i=1;i<rows.length;i++){
      const path=[rows[i-1],rows[i]],mark=stripe&&i===rows.length-2
      if(far)panel(mark?'team':finish,path,0,1)
      else{
        panel('steel',path,0,.16)
        panel('recess',path,.16,.174)
        panel(mark?'team':finish,path,.174,.83)
        panel(mark?'team':'steel',path,.83,1)
      }
    }
  }
  function vane(z:number,x:number,y:number,root:number,h:number,sweep:number,cant:number,s:number){
    function edge(k:number):Point[]{
      const a=x-sweep*k,b=a+root*(1-k*.69),t=.012-k*.007,u=z+cant*k
      return [[a,y+h*k,u-t],[a,y+h*k,u+t],[b,y+h*k,u+t*.18],[b,y+h*k,u-t*.18]]
    }
    shell('armor',[edge(0),edge(.87)],s)
    shell('steel',[edge(.87),edge(1)],s)
    if(!far)block('light',x-sweep+.008,y+h,z+cant,.014,.004,.006,s)
  }
  function canopy(x:number,l:number,z:number,y:number,h:number,w:number,s=1){
    const arc=(k:number):Frame=>{
      const u=.12+.88*Math.sin(Math.PI*k)
      return [x+k*l,y-h*.54,y+h*u,w*u**.48,z]
    }
    loft('steel',[arc(0),arc(.39),arc(.71),arc(1)],s,.38)
    const pane=(k:number):Frame=>{
      const [a,b,t,d]=arc(k)
      return [a,b+.017,t+.005,d+.003,z]
    }
    for(const [a,b] of [[.06,.39],[.425,.69],[.724,.944]])loft('glass',[pane(a),pane((a+b)/2),pane(b)],s,.38)
  }
  function motor(z:number,a:number,b:number,y:number,r:number,s:number){
    const n=far?10:22
    const tube=(mat:Surface,path:number[][])=>shell(mat,path.map(([x,k])=>Array.from({length:n},(_,j):Point=>{
      const theta=j*2*Math.PI/n
      return [x,y+Math.cos(theta)*r*k,z+Math.sin(theta)*r*k]
    })),s)
    tube('steel',[[a,.72],[a+r,.86],[b-r*.43,1],[b,.89],[b,.765],[b-r*.36,.732]])
    tube('armor',[[a+r,.88],[a+(b-a)*.62,1.039],[b-r*.43,1.01]])
    jet(a-.035,y,z,r*.7,s)
    disc('recess',b-r*.32,y,z,r*.75,.003,n,s,true)
    disc('trim',b-r*.31,y,z,r*.235,r*.27,n,s,true)
    if(!far)for(let i=0;i<n;i++){
      const f=i*Math.PI*2/n
      const at=(rad:number,t:number):Point=>[b-r*.28,y+r*rad*Math.cos(f+t),z+r*rad*Math.sin(f+t)]
      shell('steel',[[at(.23,0),at(.76,.32),at(.76,.45),at(.23,.13)],[at(.23,0),at(.76,.32),at(.76,.45),at(.23,.13)].map(([x,p,q]):Point=>[x+.003,p,q])],s)
    }
  }
  const pair=(f:(s:number)=>void)=>{f(-1);f(1)}
  switch(id){
    case 'drone':
      loft('armor',[[-.338,.104,.153,.046],[-.22,.057,.2,.101],[.06,.034,.226,.124],[.213,.082,.222,.096],[.309,.108,.181,.069]])
      loft('steel',[[-.273,.157,.199,.019],[-.083,.187,.249,.043],[.199,.194,.239,.054],[.251,.203,.212,.037]])
      grille(.043,.247,0,.116,.046,1)
      disc('steel',.246,.133,0,.057,.107,18,1,true)
      disc('recess',.352,.133,0,.051,.008,18,1,true)
      disc('glass',.357,.133,0,.033,.012,18,1,true)
      disc('trim',.368,.133,0,.021,.004,18,1,true)
      disc('glass',.371,.133,0,.017,.005,18,1,true)
      disc('light',.376,.141,-.003,.005,.002,10,1,true)
      pair(s=>{
        loft('armor',[[.137,.071,.125,.027,.063],[.294,.035,.143,.046,.093],[.369,.038,.113,.034,.084],[.486,.029,.048,.006,.046]],s)
        loft('steel',[[-.46,.125,.132,.004,.077],[-.246,.077,.171,.026,.064],[-.149,.091,.198,.033,.074]],s)
        block('light',.329,.108,.069,.009,.01,.009,s)
      })
      break
    case 'gunship':
      loft('armor',[[-.398,.161,.216,.03],[-.194,.063,.243,.085],[-.04,.004,.278,.137],[.206,.029,.222,.091],[.413,.024,.137,.056],[.496,.039,.091,.024]])
      loft('steel',[[.031,.19,.269,.072],[.159,.16,.249,.079],[.259,.119,.163,.069]])
      canopy(.089,.181,0,.198,.099,.072)
      canopy(.267,.187,0,.12,.093,.057)
      disc('steel',.026,.239,0,.067,.071,18)
      vane(0,-.385,.17,.111,.284,.119,0,1)
      disc('glass',.434,.033,0,.029,.038,14,1,true)
      pair(s=>{
        foil([[.051,-.119,.149,.143,.048],[.284,-.136,.066,.129,.03],[.386,-.146,.016,.11,.02],[.451,-.144,-.019,.089,.018]],s)
        loft('steel',[[-.217,.15,.228,.048,.092],[-.126,.134,.28,.087,.133],[.007,.147,.27,.074,.147]],s)
        block('recess',.007,.163,.145,.008,.067,.084,s,.31)
        if(!far)grille(-.073,.277,.131,.091,.066,s)
      })
      break
    case 'deltawing':
      loft('armor',[[-.424,.074,.189,.128],[-.168,.042,.226,.154],[.188,.062,.182,.095],[.534,.116,.121,.005]])
      loft('steel',[[-.394,.153,.202,.04],[-.026,.2,.272,.048],[.445,.124,.147,.011]])
      canopy(-.044,.296,0,.197,.085,.047)
      pair(s=>{
        foil([[.038,-.428,.381,.128,.09],[.151,-.374,.122,.114,.081],[.352,-.313,-.102,.118,.036],[.443,-.289,-.209,.121,.021],[.489,-.282,-.248,.124,.014]],s)
        motor(.069,-.409,.035,.134,.073,s)
        vane(.134,-.399,.127,.279,.143,.018,.021,s)
        grille(-.114,.182,.162,.102,.043,s)
      })
      break
    case 'interceptor':
      loft('steel',[[-.238,.067,.126,.081],[-.102,.037,.212,.104],[.259,.082,.196,.092],[.493,.128,.134,.003]])
      canopy(.008,.316,0,.175,.083,.067)
      pair(s=>{
        foil([[.041,-.237,.209,.128,.072],[.214,-.134,.052,.132,.042],[.49,-.089,.054,.124,.032],[.604,-.068,.06,.105,.018],[.641,-.045,.044,.088,.009]],s)
        motor(.135,-.326,.031,.171,.074,s)
        loft('armor',[[-.198,.098,.216,.047,.13],[.023,.111,.244,.053,.128],[.194,.132,.158,.015,.086]],s)
        loft('steel',[[-.487,.167,.173,.003,.135],[-.34,.143,.199,.024,.135]],s)
        if(!far)grille(-.119,.244,.133,.062,.04,s)
      })
      break
    case 'strikejet':
      loft('armor',[[-.371,.087,.173,.086],[-.098,.033,.233,.119],[.243,.029,.21,.114],[.38,.046,.18,.078],[.482,.079,.122,.031]])
      canopy(.071,.343,0,.188,.096,.079)
      grille(.032,.231,0,.062,.062,1)
      pair(s=>{
        foil([[.061,-.291,.232,.111,.088],[.287,-.128,.081,.181,.041],[.475,-.124,.036,.177,.025],[.562,-.117,-.017,.137,.023],[.579,-.123,-.025,.086,.014]],s)
        motor(.107,-.312,.004,.224,.087,s)
        loft('steel',[[-.409,.094,.152,.024,.182],[-.245,.067,.165,.039,.169],[.114,.081,.149,.029,.081]],s)
        vane(.182,-.41,.123,.191,.23,.021,.041,s)
        if(!far)block('light',.405,.081,.056,.018,.009,.011,s)
      })
      break
    case 'bomberhull':
      loft('armor',[[-.47,.094,.168,.044],[-.341,.049,.219,.12],[-.144,.022,.244,.164],[.174,.031,.224,.144],[.426,.051,.141,.064],[.503,.066,.101,.041]])
      loft('steel',[[-.455,.142,.182,.023],[-.197,.21,.258,.064],[.198,.174,.243,.051],[.492,.086,.129,.027]])
      grille(-.113,.257,0,.152,.054,1)
      if(!far)for(const x of [-.29,-.232]){
        disc('steel',x,.201,0,.011,.023,10)
        disc('trim',x,.224,0,.003,x===-.29?.094:.065,8)
      }
      pair(s=>{
        foil([[.09,-.266,.112,.126,.061],[.357,-.174,-.016,.136,.039],[.424,-.192,-.092,.123,.028],[.509,-.238,-.178,.118,.023]],s)
        loft('steel',[[-.308,.049,.161,.046,.14],[-.094,.021,.156,.062,.157],[.197,.038,.178,.039,.143],[.321,.066,.128,.031,.096]],s)
        block('light',.482,.076,.042,.013,.007,.009,s)
      })
      break
    case 'stratobomber':
      loft('steel',[[-.401,.125,.154,.009],[-.136,.096,.171,.025],[.026,.068,.189,.049],[.249,.099,.146,.026],[.436,.12,.124,.002]])
      canopy(.03,.173,0,.152,.054,.025)
      pair(s=>{
        foil([[.006,-.04,.187,.133,.042],[.087,-.026,.101,.129,.036],[.269,-.047,.048,.117,.022],[.363,-.067,.009,.112,.016],[.443,-.096,-.037,.112,.012],[.526,-.146,-.143,.156,.005]],s,true,'trim')
        vane(.005,-.371,.13,.084,.092,.069,.128,s)
        motor(.136,-.072,.127,.083,.033,s)
      })
      break
    case 'strategic':
      loft('armor',[[-.352,.107,.127,.011],[-.121,.043,.221,.146],[.169,.067,.209,.093],[.366,.112,.143,.004]])
      canopy(.111,.217,0,.16,.069,.067)
      pair(s=>{
        foil([[.023,-.312,.303,.13,.079],[.084,-.221,.202,.131,.082],[.142,-.327,.131,.123,.071],[.217,-.195,.072,.126,.062],[.253,-.269,.036,.121,.046],[.284,-.21,-.016,.119,.036],[.338,-.281,-.058,.116,.031],[.371,-.237,-.098,.115,.027],[.443,-.293,-.181,.111,.023],[.513,-.316,-.314,.11,.008]],s)
        loft('steel',[[-.228,.139,.177,.032,.095],[.006,.154,.232,.052,.092],[.089,.132,.201,.027,.07]],s)
        grille(-.018,.216,.112,.102,.064,s)
        block('heat',-.237,.13,.095,.012,.011,.041,s)
      })
      break
    case 'superfortress':
      loft('armor',[[-.453,.101,.158,.017],[-.218,.032,.237,.081],[.123,.047,.222,.086],[.504,.122,.135,.006]])
      loft('steel',[[-.239,.171,.276,.051],[-.151,.201,.297,.054],[.023,.189,.286,.044]])
      block('glass',.024,.237,0,.011,.033,.076,1,.27)
      block('armor',-.117,.285,0,.136,.042,.062,1,.28)
      if(!far)for(const x of [-.156,-.093,-.051])disc('steel',x,.318,0,.003,.144+x*.41,8)
      pair(s=>{
        foil([[.031,-.218,.312,.141,.092],[.193,-.208,.11,.147,.074],[.393,-.254,-.091,.129,.047],[.449,-.281,-.144,.128,.039],[.499,-.308,-.195,.113,.03]],s)
        for(const z of [.142,.258]){
          const x=.279-.77*z
          loft('armor',[[-.243,.063,.151,.032,z],[x-.088,.031,.221,.056,z],[x,.053,.182,.047,z]],s,.33)
          block('recess',x,.063,z,.006,.102,.078,s,.26)
          if(!far)for(let j=-3;j<=3;j++)block('brass',x+.004,.071,z+j*.009,.003,.018,.003,s)
          grille(x-.121,.213,z,.065,.036,s)
          jet(-.274,.102,z,.042,s)
        }
        vane(.478,-.303,.117,.101,.194,.006,.007,s)
      })
      break
    case 'heavyheli':
      loft('steel',[[-.171,.027,.18,.117],[.016,.009,.247,.169],[.21,.039,.153,.111]])
      grille(-.083,.218,0,.106,.074,1)
      pair(s=>{
        loft('armor',[[-.369,.174,.224,.022,.117],[-.132,.043,.226,.072,.128],[.098,.006,.232,.083,.127],[.239,.023,.179,.071,.128],[.327,.049,.117,.042,.124]],s)
        canopy(.156,.15,.126,.156,.069,.052,s)
        foil([[0,-.059,.152,.197,.055],[.448,-.045,.118,.214,.038],[.552,-.05,.102,.202,.029],[.637,-.053,.084,.192,.023]],s)
        loft('steel',[[-.047,.09,.257,.05,.35],[.028,.039,.288,.072,.35],[.093,.069,.283,.051,.35]],s)
        disc('armor',.036,.257,.35,.061,.046,18,s)
        vane(.117,-.372,.211,.066,.104,.035,.047,s)
        foil([[0,-.429,-.351,.3,.021],[.186,-.431,-.362,.303,.011]],s,false)
        vane(.186,-.432,.259,.082,.112,0,0,s)
      })
      break
  }
  // Recessed hardpoint shoes descend to the paired racks or centre bay.
  for(let i=0;i<weapons;i++){
    const {x,y,z}=flightStation(id,i,weapons)
    loft('steel',[[x-.048,y+.015,.093,.012,z],[x+.021,y-.009,.119,.02,z],[x+.081,y+.017,.092,.017,z]])
  }
}

// The same shoe coordinates drive the static rib and animated store.
// Receiver origins sit behind their release points. Keep these far enough
// aft for large ordnance to stay inside the leading edge of the nose.
type Rack=[aft:number,lateral:number,height:number,length:number,scale:number]
const stations:Record<string,Rack>={
  drone:[.189,0,.013,.31,.59],
  gunship:[-.052,.271,.029,.248,.405],
  deltawing:[-.122,.16,.029,.275,.378],
  interceptor:[-.068,.178,.029,.31,.405],
  strikejet:[-.046,.26,.071,.281,.36],
  bomberhull:[-.087,.154,-.018,.324,.37],
  stratobomber:[-.051,.083,.054,.211,.273],
  strategic:[-.119,.125,.017,.233,.264],
  superfortress:[-.159,.178,.007,.223,.304],
  heavyheli:[.025,.202,.033,.238,.442]
}
export function flightStation(id:string,i:number,count:number){
  const [aft,lateral,height,length,scale]=stations[id]
  const center=count%2&&i===count-1
  const z=center?0:(i%2?1:-1)*(lateral+.125*Math.floor(i/2))
  return {x:aft-(i>=2&&!center?.046:0),y:center?Math.min(.004,height):height,z,length,scale}
}
