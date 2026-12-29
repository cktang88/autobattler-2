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
      ring('armor',[[1,-.28],[1.09,-.26],[1.126,-.01],[1.104,.27],[1,.27],[1,-.28]])
      ring('recess',[[.992,.24],[.992,-.21]])
      ring('trim',[[1.04,.28],[1,.28],[1,.25]])
      ring('team',[[1.13,-.01],[1.11,.28],[1.05,.28]],Math.PI/2-Math.sign(z)*.6-.19,.38)
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2
        part(root,cube,'steel',x+.5*r*Math.cos(a),h-.15*r,z+.5*r*Math.sin(a),r,.01,.018).rotation.y=-a
      }
      if(!far)for(let i=0;i<12;i++)ring('steel',[[1.13,-.01],[1.11,.269],[1.055,.277]],i*Math.PI/6,.036)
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
    // The root cuff carries a tapered, swept blade. The profile lies in
    // the rotor plane, then pitches around the spar to expose its chord.
    const chord=r*(duct?.234:.078)
    const profile=new T.Shape()
    profile.moveTo(.17*r,-chord*.23)
    profile.lineTo(.32*r,-chord*.55)
    profile.lineTo(.81*r,-chord*.44)
    profile.lineTo(.975*r,-chord*.09)
    profile.lineTo(.975*r,chord*.48)
    profile.lineTo(.32*r,chord*.36)
    profile.lineTo(.17*r,chord*.23)
    profile.closePath()
    const blade=new T.ExtrudeGeometry(profile,{depth:.004,bevelEnabled:false}).rotateX(Math.PI/2+.2)
    for(let k=0;k<blades;k++){
      const p=new T.Group()
      p.rotation.y=k*2*Math.PI/blades
      spindle.add(p)
      part(p,cube,'steel',.16*r,0,0,.21*r,.012,chord*.46)
      part(p,blade,'steel',0,0,0)
      if(!duct)part(p,cube,'team',.96*r,-.003,.16*chord,.024*r,.006,chord*.6).rotation.x=.2
      if(!far)part(p,barrel,'trim',.224*r,.008,0,.009,.007,.009)
    }
  }
  if(id==='drone') for(const s of [-1,1])lift(.012,s*.31,.15,.172,5,true)
  else if(id==='bomberhull')for(const s of [-1,1])for(const x of [-.221,.192])lift(x,s*.314,.162,.161,7,true)
  else if(id==='gunship'){
    // Coaxial mast replaces the exposed tail fan.
    lift(.025,0,.313,.622,3)
    lift(.025,0,.38,.622,3)
  }else if(id==='heavyheli')for(const s of [-1,1])lift(.069,s*.334,.295,.277,4)
  return root
}

type Rib=[span:number,aft:number,fore:number,height:number,depth:number]
export function airframe(id:string,far:boolean,weapons:number,{loft,shell,disc,block,grille,jet}:Tooling){
  // A wing is built from airfoil sections, with distinct spars, ailerons
  // and leading edges. A stripe follows the foil through sweep and dihedral.
  function foil(rows:Rib[],side:number,stripe=true,finish:Surface='armor',channel=false){
    function skin([z,a,b,y,d]:Rib,q:number):Point{
      return [a+(b-a)*q,y+d*(.13+.87*Math.sin(q*Math.PI)),z]
    }
    function panel(mat:Surface,path:Rib[],lo:number,hi:number,drop=0){
      shell(mat,path.map((rib):Point[]=>{
        const lip=(q:number,top:boolean):Point=>{
          const [x,h,z]=skin(rib,q)
          return [x,top?h-drop:rib[3]-.58*(h-rib[3]),z]
        }
        const mid=(lo+hi)/2
        return [lip(lo,false),lip(mid,false),lip(hi,false),lip(hi,true),lip(mid,true),lip(lo,true)]
      }),side)
    }
    for(let i=1;i<rows.length;i++){
      const path=[rows[i-1],rows[i]],mark=stripe&&i===rows.length-2
      if(far)panel(finish,path,0,1)
      else{
        panel('steel',path,0,.16)
        panel('recess',path,.16,.174)
        if(channel&&i>1&&i<rows.length-1){
          // Cut a trough through each successive rib. The internal rail
          // follows both the changing chord and the airfoil curvature.
          panel(finish,path,.174,.525)
          panel('recess',path,.525,.769,.011)
          panel(finish,path,.769,.89)
          shell('steel',path.map(rib=>{
            const [x,h,z]=skin(rib,.647)
            return Array.from({length:10},(_,j):Point=>[x+.009*Math.cos(j*Math.PI/5),h-.003+.011*Math.sin(j*Math.PI/5),z])
          }),side)
          for(const q of [.547,.744]){
            const w=.006
            shell('trim',path.map(rib=>{
              const [x,h,z]=skin(rib,q)
              return [[x-w,h-.009,z],[x+w,h-.009,z],[x+w,h+.003,z],[x-w,h+.003,z]]
            }),side)
          }
        }else panel(finish,path,.174,.89)
        panel(mark?'team':'steel',path,.89,1)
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
  function cassette(x:number,y:number,z:number,r:number,s:number){
    loft('steel',[[x-.17,y-r*.63,y+r*.63,.64*r,z],[x-.102,y-r,y+r,r,z],[x,y-r,y+r,r,z]],s,.32)
    disc('recess',x-.001,y,z,r*.92,.004,16,s,true)
    if(!far)for(let i=0;i<7;i++){
      const a=i*Math.PI/3,u=y+(i?r*.59*Math.cos(a):0),v=z+(i?r*.59*Math.sin(a):0)
      disc('steel',x,u,v,r*.246,.01,10,s,true)
      disc('recess',x+.008,u,v,r*.17,.004,10,s,true)
    }
  }
  switch(id){
    case 'drone':
      loft('armor',[[-.341,.118,.148,.033],[-.239,.079,.191,.072],[-.102,.042,.23,.106],[.071,.024,.256,.121],[.178,.042,.232,.098],[.256,.098,.189,.074],[.283,.138,.164,.054]],1,.43)
      loft('steel',[[-.315,.133,.158,.033],[-.185,.164,.22,.049],[.01,.223,.265,.061],[.168,.209,.246,.054],[.283,.161,.173,.053]])
      grille(-.104,.24,0,.069,.048,1)
      disc('steel',.229,.094,0,.065,.078,22,1,true)
      disc('recess',.307,.094,0,.053,.009,24,1,true)
      disc('glass',.315,.1,0,.033,.012,22,1,true)
      disc('trim',.327,.1,0,.021,.004,18,1,true)
      disc('glass',.33,.1,0,.017,.005,18,1,true)
      disc('light',.335,.109,-.003,.005,.002,10,1,true)
      pair(s=>{
        for(const d of [-1,1]){
          // Two independent load paths around the fan opening.
          foil([[.063,d*.115-.064,d*.115+.064,.145,.058],[.12,d*.119-.034,d*.119+.034,.153,.042],[.203,d*.139-.027,d*.139+.027,.177,.033]],s,false,'steel')
          loft('steel',[[d*.13-.036,.036,.13,.021,.079],[d*.13,-.043,.052,.016,.133],[d*.13+.028,-.095,-.038,.013,.171]],s)
          disc('trim',d*.13,.021,.128,.013,.018,12,s)
        }
        loft('steel',[[-.223,-.078,-.067,.007,.17],[-.152,-.102,-.083,.013,.17],[.174,-.102,-.083,.013,.17],[.232,-.073,-.062,.005,.17]],s)
        foil([[.029,-.326,-.173,.146,.028],[.074,-.382,-.266,.156,.019],[.164,-.446,-.365,.257,.01]],s)
        vane(.079,-.367,.15,.126,.126,.085,.085,s)
        block('light',.191,.187,.089,.017,.008,.006,s)
      })
      break
    case 'gunship':
      loft('armor',[[-.183,.094,.212,.066],[-.074,.027,.278,.117],[.078,-.004,.243,.133],[.248,.016,.204,.106],[.392,.039,.14,.077],[.489,.062,.097,.023]],1,.39)
      loft('steel',[[-.11,.22,.272,.062],[.026,.232,.31,.083],[.159,.17,.255,.079],[.29,.112,.182,.069]])
      canopy(.069,.184,.027,.234,.102,.071)
      canopy(.24,.209,-.014,.139,.089,.067)
      disc('steel',.025,.262,0,.069,.063,24)
      disc('armor',.025,.32,0,.052,.021,20)
      disc('glass',.432,.036,0,.031,.042,16,1,true)
      pair(s=>{
        foil([[.064,-.119,.161,.166,.055],[.191,-.116,.131,.171,.034],[.308,-.107,.051,.148,.023],[.391,-.098,.019,.104,.015]],s)
        loft('steel',[[-.49,.156,.179,.014,.193],[-.34,.139,.183,.019,.179],[-.161,.094,.216,.046,.158],[-.087,.093,.201,.056,.142]],s)
        loft('armor',[[-.209,.13,.205,.031,.154],[-.119,.113,.267,.06,.151],[-.019,.119,.275,.066,.144],[.081,.141,.217,.043,.121]],s)
        vane(.189,-.488,.155,.111,.128,.018,-.073,s)
        vane(.187,-.483,.177,.092,-.072,.011,.042,s)
        jet(-.239,.163,.151,.032,s)
        if(!far){
          grille(-.071,.271,.143,.076,.056,s)
          block('recess',.079,.151,.123,.008,.051,.061,s,.33)
          loft('steel',[[-.08,-.022,.08,.018,.079],[-.029,-.103,-.039,.012,.148],[.012,-.105,-.089,.014,.153]],s)
          loft('steel',[[.21,-.098,-.081,.014,.108],[.27,-.072,.066,.016,.073]],s)
        }
        cassette(.089,.093,.283,.052,s)
      })
      break
    case 'deltawing':
      loft('armor',[[-.303,.087,.169,.11],[-.227,.062,.211,.148],[-.038,.043,.247,.156],[.129,.056,.208,.114],[.361,.093,.169,.053],[.499,.119,.125,.004]],1,.34)
      loft('steel',[[-.329,.13,.178,.042],[-.187,.194,.241,.071],[.012,.222,.258,.058],[.374,.126,.167,.026],[.495,.122,.129,.002]])
      pair(s=>{
        foil([[.038,-.301,.432,.128,.091],[.141,-.428,.271,.123,.093],[.321,-.374,-.011,.123,.059],[.477,-.321,-.231,.127,.033],[.531,-.296,-.282,.136,.016]],s,true,'armor',true)
        loft('steel',[[-.328,.076,.179,.055,.057],[-.248,.057,.198,.061,.057]],s,.13)
        block('recess',-.331,.084,.057,.006,.087,.095,s,.14)
        block('heat',-.334,.115,.057,.004,.014,.091,s)
        if(!far)for(let j=0;j<5;j++)block('steel',-.336,.083,.015+.021*j,.02,.082,.005,s)
        vane(.198,-.374,.17,.205,.154,.056,-.061,s)
        grille(-.205,.209,.151,.075,.038,s)
        loft('recess',[[.173,.169,.202,.016,.1],[.279,.136,.163,.008,.068]],s)
      })
      break
    case 'interceptor':
      loft('armor',[[-.37,.112,.147,.023],[-.238,.071,.217,.073],[-.06,.041,.241,.112],[.127,.053,.214,.093],[.331,.089,.169,.052],[.532,.121,.13,.003]])
      loft('steel',[[-.358,.132,.16,.031],[-.103,.184,.262,.053],[.157,.159,.225,.044],[.374,.134,.161,.025]])
      canopy(.121,.241,0,.195,.072,.056)
      pair(s=>{
        foil([[.061,-.286,.208,.147,.074],[.179,-.234,.142,.146,.061],[.35,-.274,-.007,.141,.048],[.571,-.318,-.203,.119,.032],[.646,-.333,-.295,.118,.014]],s,true,'armor',true)
        foil([[.037,.167,.291,.143,.023],[.18,.139,.174,.183,.009]],s,false)
        motor(.137,-.381,.037,.147,.076,s)
        loft('armor',[[-.326,.143,.214,.061,.137],[-.227,.124,.241,.079,.137],[-.021,.121,.245,.072,.134],[.084,.147,.21,.049,.112]],s)
        vane(.168,-.326,.194,.194,.231,.114,-.085,s)
        foil([[.138,-.372,-.162,.151,.026],[.326,-.454,-.416,.183,.011]],s,false)
        if(!far){
          grille(-.157,.244,.135,.092,.041,s)
          block('light',-.309,.123,.627,.017,.005,.007,s)
          block('recess',.084,.154,.117,.006,.041,.063,s,.21)
        }
      })
      break
    case 'strikejet':
      loft('armor',[[-.364,.081,.175,.082],[-.203,.053,.239,.124],[.023,.021,.261,.137],[.238,.038,.219,.117],[.359,.056,.181,.074],[.483,.096,.123,.014]])
      canopy(.068,.321,0,.204,.094,.075)
      jet(-.421,.139,0,.073,1)
      disc('steel',-.376,.139,0,.082,.083,24,1,true)
      grille(-.056,.255,0,.119,.061,1)
      pair(s=>{
        foil([[.082,-.278,.138,.164,.075],[.238,-.249,.079,.173,.061],[.401,-.241,.028,.212,.039],[.58,-.317,-.167,.109,.019],[.602,-.324,-.207,.067,.012]],s)
        loft('steel',[[-.317,.105,.19,.023,.105],[-.174,.052,.254,.069,.141],[.019,.069,.24,.081,.159],[.115,.079,.216,.062,.155]],s)
        block('recess',.115,.096,.155,.009,.097,.099,s,.35)
        vane(.11,-.333,.166,.181,.174,.069,.068,s)
        loft('steel',[[-.221,.075,.154,.021,.269],[-.104,.065,.213,.063,.269],[.08,.065,.212,.062,.269],[.162,.093,.175,.043,.269]],s)
        loft('armor',[[-.11,.078,.191,.048,.269],[.186,.069,.191,.051,.269],[.314,.083,.171,.043,.269],[.375,.101,.151,.026,.269]],s,.35)
        disc('steel',.374,.126,.269,.023,.014,16,s,true)
        disc('glass',.388,.126,.269,.018,.011,16,s,true)
        if(!far){
          grille(-.15,.255,.141,.069,.048,s)
          grille(-.173,.237,.347,.061,.054,s)
          block('team',.276,.083,.269,.013,.096,.094,s,.37)
          for(let k=0;k<3;k++)block('trim',.121,.098,.124+.029*k,.003,.084,.005,s)
        }
      })
      break
    case 'bomberhull':
      loft('armor',[[-.47,.094,.168,.044],[-.341,.012,.219,.122],[-.144,-.062,.244,.161],[.174,-.052,.224,.157],[.334,-.041,.183,.12],[.408,-.012,.141,.091],[.461,.024,.105,.065]])
      loft('steel',[[-.455,.142,.182,.023],[-.197,.21,.258,.064],[.198,.174,.243,.061],[.417,.091,.139,.047],[.462,.082,.102,.037]])
      grille(-.113,.257,0,.152,.054,1)
      if(!far)for(const x of [-.29,-.232]){
        disc('steel',x,.201,0,.011,.023,10)
        disc('trim',x,.224,0,.003,x===-.29?.094:.065,8)
      }
      pair(s=>{
        foil([[.09,-.245,.125,.126,.061],[.357,-.16,-.01,.136,.039],[.448,-.207,-.1,.123,.028],[.527,-.223,-.165,.118,.023]],s)
        loft('steel',[[-.308,.049,.161,.046,.14],[-.094,.021,.156,.062,.157],[.197,.038,.178,.039,.143],[.321,.066,.128,.031,.096]],s)
        loft('steel',[[.19,.021,.142,.039,.13],[.328,-.009,.143,.037,.1],[.437,.032,.102,.019,.067]],s)
        block('glass',.458,.069,.031,.011,.019,.058,s)
        block('light',.459,.039,.052,.014,.007,.009,s)
        if(!far){
          grille(-.256,.243,.061,.092,.047,s)
          grille(.152,.244,.06,.073,.048,s)
        }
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
      // Blended cranked kite. The bridge glazing is flush under a
      // chined brow, with twin intake cutouts flanking the center ridge.
      loft('armor',[[-.428,.107,.121,.005],[-.262,.061,.188,.074],[-.109,.039,.231,.137],[.036,.024,.241,.148],[.223,.064,.188,.074],[.375,.102,.123,.009]],1,.39)
      loft('steel',[[-.386,.12,.15,.009],[-.042,.207,.251,.031],[.203,.146,.203,.05],[.347,.114,.149,.016]],1,.33)
      loft('glass',[[.194,.18,.207,.052],[.228,.166,.191,.051],[.277,.159,.165,.029]],1,.19)
      pair(s=>{
        foil([[.011,-.419,.372,.115,.094],[.091,-.285,.245,.13,.108],[.143,-.372,.163,.127,.096],[.198,-.251,.107,.125,.086],[.246,-.337,.057,.118,.069],[.281,-.243,.026,.117,.056],[.333,-.347,-.016,.117,.045],[.377,-.283,-.064,.114,.037],[.454,-.365,-.152,.111,.027],[.504,-.351,-.218,.109,.017],[.545,-.352,-.346,.108,.005]],s)
        loft('armor',[[-.338,.138,.171,.014,.137],[-.232,.164,.23,.045,.131],[-.018,.178,.253,.044,.104],[.089,.146,.219,.033,.095]],s)
        loft('recess',[[.044,.211,.244,.035,.103],[.103,.168,.215,.029,.092]],s)
        block('heat',-.333,.14,.137,.012,.007,.047,s)
        if(!far){
          grille(-.142,.244,.115,.074,.043,s)
          loft('steel',[[-.266,.154,.161,.012,.259],[-.14,.172,.183,.013,.259],[-.02,.146,.15,.005,.259]],s)
          block('trim',.23,.18,.024,.004,.007,.004,s)
        }
      })
      break
    case 'superfortress':
      // Flying arsenal. Carry the delta's full chord to the shoulders,
      // leaving only the four ramjet throats under its leading edge.
      loft('armor',[[-.51,.095,.144,.006],[-.294,.042,.207,.062],[-.135,.016,.232,.093],[.199,.046,.201,.077],[.412,.101,.161,.034],[.521,.12,.13,.003]])
      loft('steel',[[-.485,.125,.15,.008],[-.26,.176,.235,.028],[.041,.162,.249,.039],[.397,.137,.166,.021]])
      loft('armor',[[-.203,.196,.239,.037],[-.141,.208,.271,.047],[.031,.192,.26,.046],[.091,.174,.229,.028]])
      block('glass',.034,.241,0,.016,.019,.073,1,.21)
      block('armor',-.058,.258,0,.134,.031,.054,1,.28)
      if(!far)for(const x of [-.101,-.054,-.023])disc('steel',x,.288,0,.003,.097+x*.49,8)
      pair(s=>{
        foil([[.032,-.404,.448,.142,.092],[.101,-.327,.306,.141,.082],[.214,-.27,.116,.137,.079],[.32,-.295,-.011,.142,.058],[.381,-.326,-.095,.129,.045],[.433,-.36,-.167,.126,.037],[.468,-.391,-.226,.117,.032]],s)
        for(const z of [.117,.236]){
          const x=.354-.98*z
          loft('steel',[[-.333,.072,.162,.029,z],[-.24,.008,.183,.047,z],[x-.106,.026,.211,.055,z],[x,.031,.163,.047,z]],s,.29)
          loft('armor',[[x-.146,.06,.214,.054,z],[x-.06,.034,.206,.058,z],[x+.017,.033,.173,.05,z]],s,.21)
          block('recess',x+.019,.038,z,.011,.111,.084,s,.26)
          if(!far)for(let j=-4;j<=4;j++)block('brass',x+.025,.048,z+j*.008,.003,.013,.003,s)
          grille(x-.09,.214,z,.056,.037,s)
          jet(-.352,.109,z,.041,s)
        }
        vane(.466,-.391,.111,.147,.151,.006,.004,s)
        if(!far)for(const z of [.164,.198,.29,.309])block('steel',-.216,.179,z,.021,.016,.013,s,.23)
      })
      break
    case 'heavyheli':
      // Paired attack fuselages continue through the carry-through box
      // into two tail booms. Leave open air between the rear spars.
      loft('steel',[[-.159,.088,.182,.097],[-.064,.042,.202,.129],[.129,.045,.184,.131],[.196,.079,.127,.113]])
      grille(-.032,.202,0,.082,.075,1)
      pair(s=>{
        loft('armor',[[-.401,.163,.202,.018,.118],[-.207,.113,.169,.024,.115],[-.153,.032,.179,.052,.114],[-.018,-.017,.201,.073,.117],[.179,-.02,.191,.071,.116],[.297,-.019,.131,.061,.116],[.417,.029,.084,.034,.116]],s)
        loft('steel',[[-.278,.146,.18,.015,.116],[-.161,.132,.198,.041,.116],[.121,.159,.22,.062,.116],[.216,.134,.187,.049,.116]],s)
        canopy(.161,.197,.116,.131,.067,.049,s)
        foil([[0,-.044,.146,.186,.04],[.214,-.031,.164,.179,.038],[.363,-.057,.109,.16,.027],[.421,-.062,.09,.153,.023],[.498,-.077,.053,.137,.016]],s)
        loft('steel',[[-.049,.056,.171,.039,.271],[.029,.003,.215,.056,.271],[.083,.008,.218,.051,.271],[.142,.032,.182,.033,.271]],s)
        disc('armor',.069,.203,.271,.044,.034,18,s)
        vane(.117,-.407,.157,.085,.091,.017,.018,s)
        foil([[0,-.443,-.327,.22,.023],[.153,-.43,-.33,.221,.012]],s,false)
        vane(.153,-.446,.163,.119,.089,0,0,s)
        disc('steel',.397,.043,.116,.023,.043,12,s,true)
        disc('glass',.44,.043,.116,.016,.006,12,s,true)
        if(!far){
          grille(.028,.216,.118,.083,.041,s)
          block('light',.356,.079,.128,.017,.009,.014,s)
          for(const z of [.134,.098])disc('steel',.347,.018,z,.008,.137,8,s,true)
        }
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
  strikejet:[-.046,.26,.071,.322,.418],
  bomberhull:[-.087,.154,-.018,.324,.37],
  stratobomber:[-.051,.083,.054,.211,.273],
  strategic:[-.119,.125,.017,.233,.264],
  superfortress:[-.159,.178,.007,.223,.304],
  heavyheli:[.039,.196,.079,.238,.39]
}
export function flightStation(id:string,i:number,count:number){
  const [aft,lateral,height,length,scale]=stations[id]
  const center=count%2&&i===count-1
  const z=center?0:(i%2?1:-1)*(lateral+.125*Math.floor(i/2))
  return {x:aft-(i>=2&&!center?.046:0),y:center?Math.min(.004,height):height,z,length,scale}
}
