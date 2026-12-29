import type {ModuleDef} from '../../../shared/types.ts'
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
  // Mirror the blade pitch as well as the rotation of each opposing disk.
  // The pose sampler signs the angular rate by rotor insertion order.
  let rotorIndex=0
  function lift(at:number,z:number,h:number,r:number,blades:number,duct=false){
    const x=at/beam,hand=rotorIndex++%2?-1:1
    // Park the blades between the guns' forward axes so a stationary
    // tiltrotor reads as two distinct sets of tubes from directly above.
    const phase=id==='heavyheli'?hand*Math.PI/4:0
    const bearing=duct?r*.19:.037
    const spindle=new T.Group()
    spindle.name='rotor';spindle.position.set(x,h,z);root.add(spindle)
    if(duct){
      const ring=(mat:Surface,section:number[][],angle=0,length=2*Math.PI)=>{
        part(root,new T.LatheGeometry(section.map(([u,v])=>new T.Vector2(u*r,v*r)),Math.ceil(length*(far?4:9)),angle,length),mat,x,h,z)
      }
      ring('steel',[[1,-.231],[1.048,-.228],[1.092,-.161],[1.086,.128],[1.039,.19],[1,.19],[1,-.231]])
      ring('armor',[[1.091,-.121],[1.127,-.087],[1.127,.074],[1.106,.133]])
      ring('steel',[[1.093,.091],[1.111,.184],[1.069,.212],[1,.212]])
      ring('recess',[[.992,.21],[.992,-.21]])
      if(id==='drone'){
        // Rolled inlet lips catch skylight even with the fan seen end-on.
        ring('armor',[[1.135,.079],[1.169,.16],[1.147,.209],[1.084,.234],[1.016,.222],[1,.192]])
      }else ring('trim',[[1.042,.217],[1,.217],[1,.195]])
      ring('team',[[1.129,-.086],[1.129,.075],[1.11,.135]],Math.PI/2-Math.sign(z)*.6-.19,.38)
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2
        part(root,cube,'steel',x+.5*r*Math.cos(a),h-.15*r,z+.5*r*Math.sin(a),r,.01,.018).rotation.y=-a
      }
      // A stationary motor barrel joins the stator vanes to the live hub.
      part(root,barrel,'steel',x,h-.135*r,z,.158*r,.237*r,.158*r)
      if(!far)for(let i=0;i<8;i++){
        const a=i*Math.PI/4
        ring('recess',[[1.131,-.091],[1.132,.079],[1.112,.183]],a,.041)
        ring('armor',[[1.137,-.115],[1.143,.08],[1.116,.205],[1.069,.223]],a+.042,.097)
        part(root,barrel,'trim',x+r*1.087*Math.sin(a+.093),h+.219*r,z+r*1.087*Math.cos(a+.093),.003,.004,.003)
      }
      if(!far&&id==='drone'){
        // Keep the stator fasteners exposed above the thicker rolled
        // lip. The outboard clamp also carries the navigation light.
        const out=z<0?Math.PI:0
        for(const d of [-1,1])ring('steel',[[1.106,.012],[1.19,.121],[1.167,.219],[1.057,.245],[1.023,.214]],out+d*.67-.059,.118)
        ring('armor',[[1.11,-.133],[1.228,-.098],[1.224,.186],[1.138,.242],[1.085,.232]],out-.17,.34)
        ring('recess',[[1.229,-.062],[1.232,.131],[1.207,.206]],out-.107,.214)
        ring('light',[[1.236,.011],[1.238,.06]],out-.05,.1)
      }
      // Bolted saddles sit on the load-bearing rim. Leave the inlet
      // fully open and mirror the forward and aft fairings.
      for(const d of [-1,1]){
        const a=d*Math.PI/2
        ring('armor',[[1.064,-.194],[1.18,-.153],[1.224,.173],[1.18,.254],[1.09,.263],[1.05,.207]],a-.18,.36)
        if(!far){
          ring('steel',[[1.209,-.128],[1.236,.169],[1.19,.275],[1.095,.277],[1.06,.215]],a-.069,.138)
          part(root,barrel,'trim',x+d*r*1.14,h+.272*r,z,r*.035,.005,r*.035)
        }
      }
    }else{
      // The coaxial upper shaft passes inside the lower bearing, with one
      // swashplate per rotor. Nothing fixed reaches into either swept disk.
      const base=id==='gunship'?(hand<0?.394:.31):.214
      part(root,barrel,'steel',x,(h+base)/2,z,.019,h-base,.019)
      part(root,barrel,'trim',x,h-.035,z,.033,.009,.033)
      part(root,barrel,'recess',x,h-.047,z,.03,.01,.03)
      if(!far){
        // Three stationary servo jacks push the nonrotating race. Leave
        // a radial gap between the jack cylinders and the pitch links.
        part(root,barrel,'steel',x,h-.056,z,.036,.009,.036)
        part(root,barrel,'armor',x,h-.063,z,.026,.008,.026)
        for(let j=0;j<3;j++){
          const a=j*Math.PI*2/3
          const u=x+.029*Math.cos(a),v=z+.029*Math.sin(a)
          part(root,barrel,'steel',u,h-.067,v,.006,.023,.006)
          part(root,barrel,'trim',u,h-.055,v,.003,.016,.003)
        }
      }
      if(!far)for(let k=0;k<blades;k++){
        const a=phase+k*2*Math.PI/blades
        part(spindle,barrel,'steel',.033*Math.cos(a),-.018,-.033*Math.sin(a),.003,.038,.003)
      }
    }
    part(spindle,barrel,'steel',0,0,0,bearing,.035,bearing)
    part(spindle,barrel,'trim',0,.02,0,bearing*.69,.01,bearing*.69)
    if(id!=='gunship'||hand<0)part(spindle,barrel,'armor',0,.028,0,bearing*.56,.011,bearing*.56)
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
    const blade=new T.ExtrudeGeometry(profile,{depth:.004,bevelEnabled:false}).rotateX(Math.PI/2+hand*.2)
    for(let k=0;k<blades;k++){
      const p=new T.Group()
      p.rotation.y=phase+k*2*Math.PI/blades
      spindle.add(p)
      part(p,cube,'steel',.16*r,0,0,.21*r,.012,chord*.46)
      part(p,blade,'steel',0,0,0)
      if(id==='gunship'){
        part(p,cube,'armor',.499*r,-.001,-.295*chord,.6*r,.006,chord*.28).rotation.x=hand*.2
        part(p,cube,'team',.938*r,-.003,.16*chord,.076*r,.006,chord*.61).rotation.x=hand*.2
      }else if(!duct)part(p,cube,'team',.96*r,-.003,.16*chord,.024*r,.006,chord*.6).rotation.x=hand*.2
      if(!far){
        part(p,barrel,'trim',.224*r,.008,0,.009,.007,.009)
        if(!duct){
          part(p,cube,'armor',.186*r,.001,0,.094*r,.017,chord*.727)
          part(p,barrel,'steel',.14*r,.003,0,.012,.019,.012)
          part(p,barrel,'trim',.14*r,.014,0,.007,.004,.007)
        }
      }
    }
  }
  if(id==='drone') for(const s of [-1,1])lift(.012,s*.31,.15,.172,5,true)
  else if(id==='bomberhull'){
    // Opposite corners share a torque direction, as on a quadrotor.
    for(const s of [-1,1])for(const x of (s<0?[-.221,.192]:[.192,-.221]))lift(x,s*.314,.162,.161,7,true)
  }
  else if(id==='gunship'){
    // Coaxial mast replaces the exposed tail fan.
    lift(.025,0,.386,.622,3)
    lift(.025,0,.471,.622,3)
  }else if(id==='heavyheli')for(const s of [-1,1])lift(.069,s*.334,.334,.277,4)
  else{
    // Fixed ventral arrestor rail below the central bay.
    part(root,cube,'steel',-.031/beam,.058,0,.127/beam,.036,.031)
    part(root,cube,'recess',-.073/beam,.039,0,.057/beam,.008,.018)
  }
  return root
}

type Rib=[span:number,aft:number,fore:number,height:number,depth:number]
export function airframe(id:string,far:boolean,racks:readonly FlightStation[],{loft,shell,disc,block,grille,jet}:Tooling){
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
        // Aft spar, inset hinge line and separate flaperons. Shoes follow
        // both sweep and twist rather than projecting flat along a world axis.
        panel('steel',path,0,.157)
        panel('recess',path,.157,.174,.003)
        const [start,end]=path
        // A spanwise transition between spars is a joint, not a continuous
        // sheet. Span the load path with a separate flush leading-edge slat
        // and break the trailing plane into two independently hinged leaves.
        if(end[0]-start[0]>.081 && start[2]-start[1]>.15){
          const slice=(f:number)=>start.map((v,i)=>v+(end[i]-v)*f) as Rib
          panel('recess',[slice(.482),slice(.508)],.012,.149,-.001)
          panel('steel',[slice(.085),slice(.914)],.815,.874,-.003)
          panel(finish,[slice(.102),slice(.896)],.825,.863,-.005)
          for(const f of [.136,.863]){
            const [x,y,z]=skin(slice(f),.843)
            disc('trim',x,y+.003,z,.0027,.003,6,side)
          }
        }
        if(end[0]-start[0]>.083&&start[2]-start[1]>.175){
          const rib=(q:number)=>start.map((v,j)=>v+(end[j]-v)*q) as Rib
          const hinge=rib(.39)
          const [x,y,z]=skin(hinge,.165)
          const w=Math.min(.021,.12*(hinge[2]-hinge[1]))
          loft('armor',[[x-w*2,y-.009,y+.002,.002,z],[x,y-.012,y+.012,.009,z],[x+w,y-.009,y+.009,.007,z]],side)
          block('steel',x,y+.01,z,w*.49,.004,.018,side)
          panel('steel',[rib(.972),rib(.994)],.033,.157,-.002)
        }
        if(channel&&i>1&&i<rows.length-1){
          // Cut a trough through each successive rib. The internal rail
          // follows both the changing chord and the airfoil curvature.
          panel(finish,path,.174,.525)
          panel('recess',path,.525,.769,.011)
          panel(finish,path,.769,.89)
          shell(id==='deltawing'?'trim':'steel',path.map(rib=>{
            const [x,h,z]=skin(rib,.647)
            return Array.from({length:10},(_,j):Point=>[x+.013*Math.cos(j*Math.PI/5),h+.002+.014*Math.sin(j*Math.PI/5),z])
          }),side)
          const [x,h,z]=skin(path[0],.647)
          block('brass',x,h-.011,z,.029,.029,.011,side,.35)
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
  // A continuous cambered spar across the cranked trailing edge. Skin
  // joints, split elevons and the leading lip follow the actual airfoil
  // at every rib. The wingtip folds upward into an electronic-warfare pod.
  function flyingWing(s:number){
    const ribs:Rib[]=[
      [.009,-.398,.43,.119,.095],[.081,-.253,.302,.132,.096],
      [.144,-.305,.249,.131,.087],[.203,-.178,.194,.124,.077],
      [.263,-.243,.128,.118,.063],[.322,-.146,.067,.117,.054],
      [.371,-.197,.016,.117,.045],[.444,-.12,-.061,.114,.032],
      [.502,-.171,-.119,.128,.018],[.526,-.186,-.144,.142,.009],
    ]
    if(far){foil(ribs,s,false);return}
    for(let i=1;i<ribs.length;i++){
      const a=ribs[i-1],b=ribs[i]
      const point=(t:number,q:number,upper:boolean,offset:number):Point=>{
        const span=(n:number)=>a[n]+(b[n]-a[n])*t
        const depth=span(4)*(.085+.915*Math.sin(Math.PI*q))
        return [span(1)*(1-q)+span(2)*q,span(3)+(upper?depth:-depth*.58)+offset,span(0)]
      }
      function skin(tag:Surface,lo:number,hi:number,steps:number,from=0,to=1,rise=0){
        const edge=(t:number):Point[]=>{
          const row:Point[]=[]
          for(let j=0;j<=steps;j++)row.push(point(t,lo+(hi-lo)*j/steps,false,0))
          for(let j=steps;j>=0;j--)row.push(point(t,lo+(hi-lo)*j/steps,true,rise))
          return row
        }
        shell(tag,[edge(from),edge(to)],s)
      }
      skin('steel',0,.155,2)
      skin('recess',.155,.176,1,0,1,-.003)
      skin('armor',.176,.872,8)
      skin(i===7?'team':'steel',.872,1,2)
      if(i<3||i>7)continue
      // The access strip spans only one bay. Its straight aft edge is
      // parallel to the hinge even on the reverse-swept sections.
      skin('steel',.203,.327,2,.058,.93,.003)
      skin('armor',.219,.311,2,.099,.899,.005)
      skin('recess',.025,.132,2,.462,.506,.002)
      const [x,y,z]=point(.48,.161,true,0)
      loft('steel',[[x-.022,y-.021,y-.007,.003,z],[x-.003,y-.012,y+.008,.009,z],
        [x+.018,y-.009,y+.011,.004,z]],s,0)
      disc('trim',x,y+.007,z,.0035,.004,6,s)
    }
  }
  function vane(z:number,x:number,y:number,root:number,h:number,sweep:number,cant:number,s:number){
    function edge(k:number):Point[]{
      const a=x-sweep*k,b=a+root*(1-k*.69),t=.012-k*.007,u=z+cant*k
      return [[a,y+h*k,u-t],[a,y+h*k,u+t],[b,y+h*k,u+t*.18],[b,y+h*k,u-t*.18]]
    }
    shell('armor',[edge(0),edge(.87)],s)
    shell('steel',[edge(.87),edge(1)],s)
    if(!far){
      block('light',x-sweep+.008,y+h,z+cant,.014,.004,.006,s)
      // Rudder hinge fairing with separate fixed-end and moving-end shoes.
      for(const u of [.13,.62]){
        const f=x-sweep*u+root*(1-u*.69)*.22
        block('steel',f,y+h*u,z+cant*u,.026,.012,.026,s,.18)
      }
    }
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
    if(!far){
      for(const k of [.403,.707]){
        const bow=(f:number):Frame=>{
          const [a,b,t,d]=pane(f)
          return id==='gunship'?[a,b-.004,t+.006,d+.005,z]:[a,b,t+.003,d+.002,z]
        }
        if(id==='gunship')loft('armor',[bow(k-.027),bow(k+.027)],s,.38)
        else loft('steel',[bow(k-.017),bow(k+.017)],s,.38)
      }
      for(const d of [-1,1]){
        loft('armor',[[x+.031*l,y-h*.44,y,.007,z+d*w*.39],[x+.43*l,y-h*.44,y+.009,.008,z+d*w],[x+.756*l,y-h*.39,y+.007,.007,z+d*w*.91],[x+.952*l,y-h*.34,y,.005,z+d*w*.52]],s)
      }
    }
  }
  function motor(z:number,a:number,b:number,y:number,r:number,s:number){
    const n=far?10:id==='strikejet'?34:22
    const tube=(mat:Surface,path:number[][])=>shell(mat,path.map(([x,k])=>Array.from({length:n},(_,j):Point=>{
      const theta=j*2*Math.PI/n
      return [x,y+Math.cos(theta)*r*k,z+Math.sin(theta)*r*k]
    })),s)
    tube('steel',far
      ? [[a,.72],[a+r,.86],[b-r*.43,1],[b,.89],[b,.765],[b-r*.36,.732]]
      : [[a,.72],[a+r,.86],[b-r*.43,1],[b-r*.12,.953],[b,.88],[b,.806],[b-r*.09,.761],[b-r*.36,.732]])
    tube('armor',[[a+r,.88],[a+(b-a)*.62,1.039],[b-r*.43,1.01]])
    jet(a-.035,y,z,r*.7,s)
    disc('recess',b-r*.32,y,z,r*.75,.003,n,s,true)
    disc('trim',b-r*.31,y,z,r*.235,r*.27,n,s,true)
    if(!far)for(let i=0;i<22;i++){
      const f=i*Math.PI*2/22
      const at=(rad:number,t:number):Point=>[b-r*.28,y+r*rad*Math.cos(f+t),z+r*rad*Math.sin(f+t)]
      shell('steel',[[at(.23,0),at(.76,.32),at(.76,.45),at(.23,.13)],[at(.23,0),at(.76,.32),at(.76,.45),at(.23,.13)].map(([x,p,q]):Point=>[x+.003,p,q])],s)
    }
  }
  const pair=(f:(s:number)=>void)=>{f(-1);f(1)}
  // A beveled intake surrounds a setback plenum with turning vanes.
  // Width and height are independent on the flattened stealth engines.
  function intake(x:number,y:number,z:number,w:number,h:number,s:number){
    const ring=(u:number,k:number):Point[]=>[
      [u,y+h*k*.64,z-w*k],[u,y+h*k,z-w*k*.63],[u,y+h*k,z+w*k*.63],[u,y+h*k*.64,z+w*k],
      [u,y-h*k*.64,z+w*k],[u,y-h*k,z+w*k*.63],[u,y-h*k,z-w*k*.63],[u,y-h*k*.64,z-w*k],
    ]
    shell('recess',[ring(x-.008,.95),ring(x+.005,.94)],s)
    if(far)return
    // Build the lip as separate side walls to keep its throat open.
    const sections=[ring(x-.014,1),ring(x+.021,1.06),ring(x+.026,.934),ring(x+.004,.837)]
    for(let i=0;i<8;i++)shell(i===0||i===2?'trim':'steel',[i,(i+1)%8].map(j=>sections.map(row=>row[j])),s)
    for(let k=-2;k<=2;k++){
      const v=1-(k/4)**2
      block('steel',x+.008,y+k*h*.291-.002,z,.012,.004,w*1.64*v,s)
    }
    block('trim',x+.013,y-h*.89,z,.014,h*1.78,.004,s)
  }
  // Superfortress turbine face. Build the intake from an uncapped rolled
  // lip and a duct that transitions from the slab cowl to the axial fan.
  function bypass(x:number,z:number,s:number,outer:boolean){
    const y=.105,r=outer?.042:.045
    if(far){intake(x,y,z,r,.064,s);return}
    const point=(u:number,a:number,w:number,h:number,power:number):Point=>{
      const curve=(k:number)=>Math.sign(k)*Math.abs(k)**power
      return [x+u,y+h*curve(Math.cos(a)),z+w*curve(Math.sin(a))]
    }
    const section=(a:number):Point[]=>[
      point(-.016,a,r+.004,.065,.51),point(.027,a,r+.002,.069,.58),
      point(.034,a,r-.001,.066,.62),point(.034,a,r-.005,.059,.76),
      point(.005,a,r-.008,.051,1),point(-.016,a,r-.007,.055,.63),
    ]
    const count=20
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count,b=(i+1)*Math.PI*2/count
      shell(i===0||i===count-1?'trim':'steel',[section(b),section(a)],s)
    }
    const throat=(u:number)=>Array.from({length:count},(_,i)=>point(u,i*Math.PI*2/count,r-.006,.053,1))
    shell('recess',[throat(.002),throat(.007)],s)
    // A deeply set inlet guide stage, with each vane twisted toward the
    // outer ring. Keep the centrebody set back from the leading lip.
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      const vane=(k:number):Point[]=>{
        const edge=(u:number,t:number)=>point(u,a+t+k*.25,(r-.007)*k,.052*k,1)
        return [edge(.009,0),edge(.018,.123),edge(.018,.255),edge(.009,.118)]
      }
      shell('steel',[vane(.99),vane(.22)],s)
    }
    disc('steel',x+.005,y,z,.011,.017,12,s,true)
    disc('trim',x+.021,y,z,.007,.005,10,s,true)
    disc('recess',x+.025,y,z,.004,.003,8,s,true)
  }
  // A stand-off laminate on an engine's outboard wall. The backing
  // extends past the removable tile, with a folded return below and
  // paired hinge shoes above. Stations follow the taper of the casing.
  function cheek(s:number,x:number,a:number,len:number,b:number,y:number,h:number){
    const station=(q:number,lo:number,hi:number,t:number):Frame=>
      [x+q*len,y+h*lo,y+h*hi,t,a+(b-a)*q]
    loft('steel',[station(0,.29,.71,.008),station(.13,0,1,.011),
      station(.86,0,1,.011),station(1,.23,.69,.008)],s,.12)
    loft('armor',[station(.04,.32,.69,.012),station(.16,.1,.91,.017),
      station(.82,.1,.91,.017),station(.956,.28,.67,.012)],s,.15)
    if(far)return
    for(const q of [.23,.72]){
      const z=a+(b-a)*q
      block('steel',x+q*len,y+.78*h,z+.014,.017,.25*h,.011,s,.14)
      disc('trim',x+q*len-.012,y+.96*h,z+.017,.004,.024,8,s,true)
    }
    // Finger recess for the flush cam latch.
    block('recess',x+.51*len,y+.21*h,(a+b)*.5+.017,.03,.013,.004,s)
    block('steel',x+.51*len,y+.215*h,(a+b)*.5+.019,.021,.006,.003,s)
  }
  // A flush maintenance panel on the crown, just proud of the skin.
  function hatch(s:number,x:number,y:number,z:number,l:number,w:number){
    if(far)return
    block('recess',x,y-.023,z,l,.026,w,s,.16)
    block('armor',x,y+.002,z,l-.009,.007,w-.009,s,.14)
    block('steel',x+l*.31,y+.008,z,.006,.004,w*.4,s)
    for(const d of [-1,1])disc('steel',x-l*.31,y+.009,z+d*w*.27,.003,.002,8,s)
  }
  switch(id){
    case 'drone':
      loft('armor',[[-.341,.118,.148,.033],[-.239,.079,.191,.072],[-.102,.042,.23,.106],[.071,.024,.256,.121],[.178,.042,.232,.098],[.256,.098,.189,.074],[.283,.138,.164,.054]],1,.43)
      loft('steel',[[-.315,.133,.158,.033],[-.185,.164,.22,.049],[.01,.223,.265,.061],[.168,.209,.246,.054],[.283,.161,.173,.053]])
      grille(-.104,.24,0,.069,.048,1)
      hatch(1,.023,.265,0,.092,.072)
      // Retractable data vane between the rudders.
      loft('steel',[[-.25,.184,.286,.006],[-.231,.181,.292,.008],[-.191,.19,.21,.012]])
      loft('armor',[[-.266,.168,.212,.012],[-.228,.181,.282,.018],[-.182,.158,.224,.019]])
      loft('steel',[[-.296,.277,.298,.01],[-.253,.269,.314,.023],[-.211,.276,.311,.018],[-.19,.288,.299,.007]])
      if(!far)block('glass',-.19,.288,0,.008,.011,.017,1,.17)
      disc('steel',.229,.094,0,.065,.078,22,1,true)
      disc('recess',.307,.094,0,.053,.009,24,1,true)
      disc('glass',.315,.1,0,.033,.012,22,1,true)
      disc('trim',.327,.1,0,.021,.004,18,1,true)
      disc('glass',.33,.1,0,.017,.005,18,1,true)
      disc('light',.335,.109,-.003,.005,.002,10,1,true)
      pair(s=>{
        // Long rangefinder baselines flank the central gimbal. Rigid
        // cheek rails return the optical benches to the front fan spar.
        loft('steel',[[.022,.135,.231,.026,.091],[.126,.116,.235,.046,.097],
          [.234,.069,.203,.058,.129],[.332,.062,.153,.042,.144],[.392,.079,.133,.026,.14]],s,.28)
        loft('armor',[[.052,.179,.239,.028,.101],[.146,.147,.248,.046,.109],
          [.229,.108,.221,.057,.136],[.321,.115,.18,.048,.146],[.388,.122,.146,.027,.139]],s,.19)
        disc('recess',.372,.103,.141,.027,.026,far?8:16,s,true)
        disc('glass',.398,.103,.141,.02,.008,far?8:16,s,true)
        if(!far){
          cheek(s,.157,.157,.136,.189,.158,.048)
          grille(.118,.247,.106,.052,.042,s)
          disc('trim',.404,.103,.141,.012,.004,14,s,true)
          disc('glass',.407,.103,.141,.01,.004,14,s,true)
          loft('steel',[[.204,.185,.217,.009,.119],[.272,.169,.211,.018,.133],
            [.369,.14,.162,.012,.143]],s)
          block('glass',.369,.151,.143,.008,.011,.018,s)
          // Thermal isolation channel below the brow.
          loft('recess',[[.211,.138,.152,.006,.183],[.277,.122,.134,.007,.191],
            [.328,.114,.127,.006,.185]],s)
        }
        for(const d of [-1,1]){
          // Two independent load paths around the fan opening.
          foil([[.063,d*.115-.064,d*.115+.064,.145,.058],[.12,d*.119-.034,d*.119+.034,.153,.042],[.175,d*.139-.021,d*.139+.025,.185,.029]],s,false,'steel')
          loft('steel',[[d*.13-.036,.036,.13,.021,.079],[d*.13,-.043,.052,.016,.133],[d*.13+.028,-.095,-.038,.013,.171]],s)
          disc('trim',d*.13,.021,.128,.013,.018,12,s)
          if(!far){
            // Fold links terminate in broad clamps so the thin sprung
            // runners have a visible hinge and pickup point.
            const toe=d*.13+.026
            loft('armor',[[toe-.034,-.039,.019,.012,.139],
              [toe,-.087,-.034,.017,.161],[toe+.023,-.092,-.073,.016,.17]],s)
            // Nested oleo sleeves in their retracted flight pose.
            // Leave room to deploy below the projecting chin gun.
            disc('steel',toe,-.013,.154,.016,.101,12,s)
            disc('armor',toe,-.018,.154,.018,.019,12,s)
            disc('trim',toe,-.067,.154,.011,.049,12,s)
            disc('steel',toe,-.085,.154,.008,.018,10,s)
            block('steel',toe,-.104,.17,.048,.027,.036,s,.16)
            disc('trim',toe-.025,-.084,.17,.009,.052,10,s,true)
            disc('steel',toe+.027,-.084,.17,.005,.004,8,s,true)
          }
        }
        loft('steel',[[-.223,-.078,-.067,.007,.17],[-.152,-.102,-.083,.013,.17],[.174,-.102,-.083,.013,.17],[.232,-.073,-.062,.005,.17]],s)
        foil([[.029,-.339,-.145,.141,.037],[.096,-.385,-.213,.153,.029],
          [.222,-.461,-.354,.244,.015],[.262,-.469,-.416,.289,.009]],s)
        loft('steel',[[-.461,.239,.259,.006,.221],[-.369,.166,.218,.015,.15],
          [-.236,.137,.198,.024,.073],[-.116,.135,.177,.018,.057]],s)
        if(!far){
          disc('steel',-.457,.246,.224,.014,.073,12,s,true)
          disc('light',-.462,.246,.224,.008,.006,10,s,true)
        }
        block('light',.191,.187,.089,.017,.008,.006,s)
      })
      break
    case 'gunship':
      loft('armor',[[-.183,.094,.212,.066],[-.074,.027,.278,.117],[.078,-.004,.243,.133],[.248,.016,.204,.106],[.392,.039,.14,.077],[.489,.062,.097,.023]],1,.39)
      loft('steel',[[-.11,.22,.272,.062],[.026,.232,.31,.083],[.159,.17,.255,.079],[.29,.112,.182,.069]])
      // Staggered crew stations share a continuous armored tub. The
      // raised transverse bulkhead supports the pilot's windscreen and
      // steps down into the narrower gunner station ahead of it.
      loft('armor',[[.056,.171,.252,.081,.018],[.128,.166,.248,.091,.019],
        [.211,.152,.237,.089,.018],[.239,.14,.242,.077,.011],
        [.278,.119,.179,.081,-.009],[.354,.091,.147,.08,-.012],
        [.434,.08,.124,.047,-.006]],1,.19)
      canopy(.069,.184,.027,.234,.102,.071)
      canopy(.24,.209,-.014,.139,.089,.067)
      pair(s=>{
        // Follow the centerline offset of each seat through the step.
        loft('steel',[[.061,.225,.249,.011,.069+s*.02],[.154,.225,.255,.014,.083+s*.021],
          [.219,.208,.238,.013,.086+s*.015],[.254,.174,.224,.012,.08+s*.002],
          [.293,.133,.176,.012,.084-s*.011],[.366,.117,.152,.011,.079-s*.011],
          [.431,.101,.129,.007,.047-s*.006]],s,.16)
        if(!far){
          loft('armor',[[.078,.216,.243,.011,.082+s*.019],[.167,.201,.246,.014,.09+s*.019],
            [.223,.194,.229,.013,.092+s*.015],[.267,.15,.2,.01,.092-s*.002],
            [.308,.123,.162,.01,.092-s*.01],[.391,.107,.136,.009,.067-s*.009]],s,.18)
          loft('trim',[[.219,.228,.236,.004,.092+s*.014],[.255,.21,.219,.004,.086+s*.002],
            [.284,.177,.185,.004,.089-s*.009]],s)
        }
      })
      disc('steel',.025,.262,0,.069,.063,24)
      disc('armor',.025,.32,0,.052,.021,20)
      // Duct the exhaust down the centerline between two splayed booms.
      loft('steel',[[-.271,.088,.197,.062],[-.214,.059,.231,.079],
        [-.118,.041,.248,.089],[-.042,.06,.201,.093]],1,.42)
      loft('armor',[[-.235,.155,.221,.037],[-.137,.192,.268,.086],[-.043,.194,.267,.093]],1,.31)
      jet(-.292,.141,0,.057,1)
      if(!far)grille(-.171,.258,0,.064,.081,1)
      disc('steel',.397,.036,0,.039,.071,far?8:18,1,true)
      disc('recess',.468,.036,0,.034,.011,far?8:18,1,true)
      disc('glass',.479,.036,0,.024,.007,far?8:18,1,true)
      pair(s=>{
        // Separate compressor cowls flank the coaxial shaft. The
        // outer lips and the stub wing carry the pod's recoil into the spine.
        loft('steel',[[-.185,.139,.222,.018,.189],[-.081,.122,.252,.059,.183],[.025,.134,.247,.051,.186],[.081,.152,.218,.032,.168]],s)
        loft('armor',[[-.169,.193,.237,.019,.181],[-.074,.212,.274,.051,.192],[.036,.187,.252,.041,.185],[.087,.199,.223,.023,.167]],s)
        intake(.078,.183,.172,.034,.029,s)
        cheek(s,-.129,.227,.14,.233,.151,.065)
        // Fences and a small outboard passive receiver on the stub tip.
        vane(.358,-.089,.119,.104,.078,.027,.034,s)
        if(!far){
          disc('steel',-.138,.214,.187,.017,.067,12,s,true)
          hatch(s,-.067,.27,.195,.065,.039)
        }
        foil([[.064,-.119,.161,.166,.055],[.191,-.116,.131,.171,.034],[.308,-.107,.051,.148,.023],[.391,-.098,.019,.104,.015]],s)
        // The H-tail connects both booms and leaves the jet wash clear.
        foil([[0,-.524,-.427,.198,.023],[.169,-.501,-.385,.197,.022],
          [.26,-.496,-.424,.192,.014]],s,false)
        loft('steel',[[-.526,.177,.201,.012,.226],[-.437,.151,.219,.03,.222],
          [-.312,.116,.181,.032,.2],[-.161,.094,.216,.046,.158],[-.087,.093,.201,.056,.142]],s)
        loft('armor',[[-.474,.191,.216,.02,.22],[-.408,.167,.228,.037,.223],
          [-.292,.139,.196,.031,.195],[-.149,.161,.233,.042,.156]],s)
        loft('armor',[[-.209,.13,.205,.031,.154],[-.119,.113,.267,.06,.151],[-.019,.119,.275,.066,.144],[.081,.141,.217,.043,.121]],s)
        vane(.224,-.511,.185,.15,.143,.047,.069,s)
        vane(.219,-.48,.174,.101,-.089,.024,.035,s)
        if(!far){
          disc('steel',-.531,.186,.224,.022,.092,14,s,true)
          disc('glass',-.537,.186,.224,.014,.009,12,s,true)
          loft('steel',[[-.382,.171,.188,.007,.25],[-.292,.144,.165,.01,.225],[-.177,.135,.159,.013,.191]],s)
          hatch(s,-.414,.224,.219,.052,.036)
        }
        if(!far){
          grille(-.071,.271,.143,.076,.056,s)
          block('recess',.079,.151,.123,.008,.051,.061,s,.33)
          loft('steel',[[-.08,-.022,.08,.018,.079],[-.029,-.103,-.039,.012,.148],[.012,-.105,-.089,.014,.153]],s)
          loft('steel',[[.21,-.098,-.081,.014,.108],[.27,-.072,.066,.016,.073]],s)
          loft('steel',[[-.089,-.105,-.092,.006,.159],[-.023,-.114,-.092,.013,.148],[.228,-.106,-.084,.012,.107],[.294,-.089,-.079,.005,.093]],s)
          loft('trim',[[-.029,-.087,-.051,.009,.145],[.057,.012,.049,.011,.103]],s)
          loft('armor',[[.079,.057,.199,.033,.108],[.256,.061,.156,.023,.086],[.387,.074,.122,.007,.066]],s)
          grille(.166,.181,.106,.067,.027,s)
          // Stand-off side armor, an integrated warning receiver and a
          // recessed laser window below the stepped tandem cockpit.
          cheek(s,.12,.134,.128,.115,.064,.085)
          loft('steel',[[.236,.048,.132,.016,.106],[.322,.057,.118,.028,.092],[.402,.065,.099,.011,.07]],s)
          loft('armor',[[.248,.088,.146,.012,.108],[.321,.074,.131,.023,.098],[.387,.081,.104,.009,.077]],s)
          loft('trim',[[.182,.151,.162,.004,.127],[.272,.133,.142,.004,.109],[.348,.112,.123,.003,.093]],s)
          disc('steel',.337,.081,.086,.017,.056,14,s,true)
          disc('glass',.393,.081,.086,.012,.006,12,s,true)
          disc('trim',.268,.142,.107,.005,.006,6,s)
          block('recess',.315,.085,.123,.04,.021,.006,s,.18)
          block('glass',.318,.09,.127,.028,.011,.003,s)
          loft('steel',[[.371,.029,.082,.009,.055],[.433,.011,.084,.015,.034],[.478,.046,.081,.009,.023]],s)
          loft('armor',[[.391,.071,.103,.013,.059],[.47,.064,.095,.007,.024]],s)
        }
        // Each visible pod is the actual weapon on its ejector rack.
        // Keep the outer wing clear rather than duplicating the rockets.
        loft('armor',[[-.116,.107,.145,.022,.258],[-.023,.086,.161,.038,.257],[.075,.088,.146,.031,.257],[.115,.099,.125,.012,.255]],s)
        block('glass',.108,.109,.255,.014,.013,.027,s)
        block('light',.116,.114,.255,.004,.005,.013,s)
      })
      break
    case 'deltawing':
      loft('armor',[[-.303,.087,.169,.11],[-.227,.062,.211,.148],[-.038,.043,.247,.156],[.129,.056,.208,.114],[.329,.093,.173,.085],[.401,.101,.152,.052],[.442,.116,.134,.019]],1,.34)
      loft('steel',[[-.329,.13,.178,.042],[-.187,.194,.241,.071],[.012,.222,.258,.058],[.364,.126,.167,.032],[.446,.122,.132,.014]])
      // High, tapered electronic warfare radome on a conforming gasket.
      loft('steel',[[-.203,.216,.247,.02],[-.052,.216,.283,.058],[.139,.198,.268,.062],[.327,.147,.186,.018]],1,.28)
      loft('armor',[[-.145,.228,.256,.011],[.024,.239,.311,.044],[.149,.221,.294,.051],[.242,.186,.245,.032],[.307,.168,.19,.014]],1,.37)
      pair(s=>{
        // Conformal camera apertures below a separate chine rail.
        loft('armor',[[.012,.19,.249,.017,.074],[.108,.199,.237,.041,.072],[.211,.145,.212,.026,.059],[.364,.119,.165,.008,.037]],s,.17)
        loft('glass',[[.121,.187,.226,.015,.09],[.195,.159,.213,.016,.07],[.232,.161,.19,.008,.067]],s,.27)
        // Broad tailless lifting body with an unbroken outer chine,
        // swept tips and a scallop either side of the exhaust apron.
        // Drag rudders split the outboard trailing edge for yaw control.
        foil([[.038,-.312,.438,.127,.095],[.133,-.347,.37,.126,.109],
          [.251,-.26,.224,.121,.085],[.336,-.288,.124,.124,.067],
          [.463,-.398,-.067,.137,.043],[.548,-.453,-.24,.167,.021],
          [.586,-.458,-.369,.211,.012]],s)
        for(const d of [-1,1]){
          foil([[.331,-.308,-.25,.117,.016],[.416,-.427,-.299,.13+d*.029,.014],
            [.536,-.496,-.408,.16+d*.043,.008]],s,false,d<0?'steel':'armor')
        }
        loft('steel',[[-.424,.141,.164,.017,.525],[-.347,.122,.197,.026,.514],
          [-.264,.162,.187,.012,.516]],s)
        loft('armor',[[-.394,.166,.189,.012,.523],[-.336,.161,.21,.017,.516],
          [-.256,.173,.192,.008,.517]],s)
        // Buried twin engines, flat jet outlets and broad dorsal ducts.
        loft('steel',[[-.33,.113,.188,.045,.136],[-.167,.124,.237,.079,.14],
          [.031,.113,.263,.086,.162],[.109,.181,.274,.067,.177]],s,.16)
        loft('armor',[[-.315,.154,.194,.031,.147],[-.213,.143,.237,.061,.157],
          [-.032,.155,.269,.077,.178],[.114,.225,.284,.061,.178]],s,.22)
        // Aerodynamic fences keep the slower boundary layer air out of
        // both dorsal intakes. Their roots blend back into the chines.
        loft('steel',[[.065,.206,.254,.009,.113],[.158,.175,.246,.012,.116],
          [.271,.14,.196,.008,.093],[.357,.123,.156,.004,.068]],s)
        loft('armor',[[.023,.176,.225,.016,.243],[.101,.18,.251,.015,.244],
          [.209,.149,.192,.008,.214],[.286,.137,.166,.008,.177]],s)
        loft('recess',[[.139,.193,.216,.057,.178],[.177,.193,.216,.044,.177],
          [.248,.146,.19,.019,.153]],s)
        if(!far){
          disc('steel',-.394,.166,.519,.016,.122,14,s,true)
          block('light',-.408,.207,.581,.018,.005,.006,s)
          hatch(s,-.11,.258,.18,.094,.058)
          grille(-.226,.23,.143,.081,.051,s)
          // Recessed lower engine access doors and aft heat shields
          // break at the exhaust seam. Keep clear of the ejector rail.
          loft('steel',[[-.304,.071,.139,.027,.138],[-.225,.049,.118,.053,.143],
            [-.064,.039,.102,.056,.147],[.101,.055,.098,.043,.143],[.213,.08,.125,.022,.111]],s,.18)
          loft('armor',[[-.184,.046,.065,.035,.149],[-.066,.034,.06,.045,.148],
            [.083,.05,.081,.035,.145],[.169,.069,.101,.023,.119]],s,.18)
          for(const x of [-.108,.022]){
            const y=x<0?.036:.04
            block('recess',x,y,.162,.027,.009,.018,s,.11)
            block('trim',x,y-.002,.162,.017,.006,.006,s)
          }
          // Lower flaperon drive fairings aligned with the broken spar.
          for(const [x,y,z] of [[-.211,.086,.32],[-.302,.113,.449]]){
            loft('steel',[[x-.094,y+.019,y+.045,.004,z],[x-.036,y-.007,y+.034,.016,z],
              [x+.05,y-.005,y+.029,.012,z],[x+.104,y+.009,y+.027,.004,z]],s,.22)
            disc('trim',x-.087,y+.016,z,.006,.037,12,s,true)
          }
          // Outboard hinge blisters and conformal surveillance windows.
          for(const [x,y,z] of [[-.23,.136,.334],[-.329,.156,.455]]){
            loft('steel',[[x-.081,y-.014,y+.016,.007,z],[x,y-.021,y+.031,.015,z],
              [x+.063,y,y+.025,.008,z]],s)
            disc('trim',x-.084,y+.009,z,.007,.056,10,s,true)
          }
          loft('glass',[[.277,.137,.161,.008,.196],[.333,.134,.148,.008,.15],
            [.389,.126,.138,.006,.103]],s)
        }
        loft('steel',[[-.328,.076,.179,.055,.057],[-.248,.057,.198,.061,.057]],s,.13)
        block('recess',-.331,.084,.057,.006,.087,.095,s,.14)
        block('heat',-.334,.115,.057,.004,.014,.091,s)
        if(!far)for(let j=0;j<5;j++)block('steel',-.336,.083,.015+.021*j,.02,.082,.005,s)
        intake(.116,.24,.178,.063,.042,s)
        loft('recess',[[.173,.169,.202,.016,.1],[.279,.136,.163,.008,.068]],s)
      })
      break
    case 'interceptor':
      loft('armor',[[-.37,.112,.147,.023],[-.238,.071,.217,.073],[-.06,.041,.241,.112],[.127,.053,.214,.093],[.331,.089,.169,.052],[.532,.121,.13,.003]])
      loft('steel',[[-.358,.132,.16,.031],[-.103,.184,.262,.053],[.157,.159,.225,.044],[.374,.134,.161,.025]])
      canopy(.121,.241,0,.195,.072,.056)
      pair(s=>{
        // The cranked foreplanes sweep forward outside their pivot.
        // Droop the outer ribs and leave open air between the trailing
        // edge and the compressor inlet, even in the tactical silhouette.
        foil([[.062,.178,.28,.178,.026],[.139,.163,.248,.203,.025],
          [.241,.206,.295,.216,.018],[.326,.271,.334,.203,.012],
          [.363,.31,.337,.168,.008]],s,false)
        loft('steel',[[.044,.147,.202,.016,.108],[.189,.14,.213,.031,.094],
          [.266,.152,.192,.013,.077]],s)
        disc('steel',.204,.185,.111,.032,.035,far?8:18,s)
        disc('armor',.204,.218,.111,.024,.009,far?8:18,s)
        if(!far){
          disc('trim',.204,.226,.111,.011,.004,10,s)
          loft('steel',[[.14,.181,.21,.009,.14],[.191,.195,.226,.011,.14],[.259,.197,.211,.005,.14]],s)
          loft('armor',[[.248,.185,.203,.007,.316],[.306,.185,.216,.013,.327],[.348,.188,.203,.006,.332]],s)
          disc('glass',.342,.196,.332,.006,.011,10,s,true)
          hatch(s,-.057,.244,.148,.066,.047)
          // Dorsal strakes protect the hot section between both fins.
          loft('steel',[[-.346,.151,.203,.006,.061],[-.268,.161,.26,.012,.064],[-.095,.22,.264,.006,.067]],s)
        }
        // Forward-swept mainplanes transfer lift into the rear engine
        // cradle. The deep gap aft of the foreplane stays open at the tip.
        foil([[.073,-.364,.063,.135,.067],[.191,-.32,.018,.143,.059],
          [.311,-.217,.039,.149,.043],[.486,-.042,.129,.169,.029],
          [.59,.079,.193,.186,.021],[.628,.145,.213,.226,.011]],s,true,'armor',true)
        loft('steel',[[.004,.157,.183,.007,.549],[.099,.152,.208,.019,.584],
          [.226,.183,.206,.016,.591],[.291,.191,.2,.003,.576]],s)
        loft('armor',[[.061,.173,.194,.008,.576],[.145,.183,.217,.019,.587],
          [.235,.187,.209,.008,.588]],s)
        if(!far){
          disc('steel',.2,.195,.589,.009,.067,10,s,true)
          disc('glass',.266,.195,.589,.007,.006,10,s,true)
          // Upper load webs return into each motor saddle.
          loft('armor',[[-.282,.162,.191,.024,.16],[-.202,.174,.226,.041,.196],
            [-.129,.164,.218,.038,.259],[-.026,.164,.191,.012,.341]],s)
        }
        motor(.137,-.381,.037,.147,.076,s)
        loft('armor',[[-.326,.143,.214,.061,.137],[-.227,.124,.241,.079,.137],[-.021,.121,.245,.072,.134],[.084,.147,.21,.049,.112]],s)
        vane(.168,-.326,.194,.194,.231,.114,-.085,s)
        foil([[.128,-.383,-.171,.151,.026],[.269,-.451,-.312,.167,.021],
          [.392,-.494,-.441,.201,.011]],s,false)
        if(!far){
          grille(-.157,.244,.135,.092,.041,s)
          block('light',.189,.223,.628,.017,.005,.007,s)
          intake(.087,.173,.127,.047,.053,s)
        }
      })
      break
    case 'strikejet':
      loft('armor',[[-.364,.081,.175,.082],[-.203,.053,.239,.124],[.023,.021,.261,.137],[.238,.038,.219,.117],[.359,.056,.181,.074],[.483,.096,.123,.014]])
      canopy(.068,.321,0,.204,.094,.075)
      // The two wing-mounted turbines leave room for a raised tail
      // bridge and a stern sensor overlooking the rear quadrant.
      loft('steel',[[-.532,.154,.197,.029],[-.442,.121,.218,.07],
        [-.324,.083,.194,.072],[-.268,.083,.167,.066]])
      loft('armor',[[-.481,.186,.224,.032],[-.375,.145,.241,.058],[-.151,.158,.226,.067]])
      disc('steel',-.553,.177,0,.027,.064,far?8:18,1,true)
      disc('glass',-.559,.177,0,.021,.009,far?8:18,1,true)
      grille(-.056,.255,0,.119,.061,1)
      pair(s=>{
        // Sill returns into a forward pitot root and two small
        // electro-optical windows below the pilot's sight line.
        loft('steel',[[.067,.138,.247,.016,.124],[.194,.073,.226,.023,.111],[.304,.072,.211,.031,.081],
          [.403,.079,.161,.016,.052],[.486,.092,.125,.009,.013]],s,.22)
        loft('armor',[[.117,.151,.243,.012,.126],[.215,.118,.226,.018,.117],
          [.323,.097,.193,.023,.084],[.395,.111,.159,.012,.055]],s,.22)
        loft('steel',[[.265,.113,.187,.033,.035],[.359,.072,.201,.039,.023],[.445,.08,.152,.022,.019],[.502,.105,.123,.006,.009]],s,.31)
        if(!far){
          loft('glass',[[.308,.119,.152,.007,.106],[.36,.107,.136,.009,.086],[.385,.099,.116,.005,.067]],s)
          loft('trim',[[.222,.199,.209,.004,.128],[.306,.181,.19,.005,.1],[.378,.151,.161,.003,.066]],s)
          disc('steel',.384,.108,.053,.007,.079,10,s,true)
          disc('trim',.462,.108,.053,.004,.033,8,s,true)
          cheek(s,.159,.129,.111,.114,.085,.091)
        }
        // The cranked wing tips carry independent split air brakes
        // ahead of two aft-facing infrared receivers.
        loft('steel',[[-.381,.118,.139,.009,.548],[-.239,.105,.151,.025,.537],[-.119,.109,.141,.018,.525],[-.073,.122,.127,.003,.517]],s)
        vane(.55,-.321,.119,.141,.113,.047,.031,s)
        if(!far){
          disc('glass',-.39,.128,.548,.009,.018,10,s,true)
          cheek(s,.032,.316,.22,.315,.108,.051)
          disc('steel',.243,.141,.312,.011,.062,10,s,true)
          disc('glass',.302,.141,.312,.009,.008,10,s,true)
        }
        foil([[.082,-.284,.173,.144,.081],[.238,-.24,.146,.164,.061],
          [.401,-.219,.118,.199,.044],[.54,-.229,.039,.131,.03],
          [.611,-.244,-.023,.095,.019],[.646,-.193,-.073,.081,.009]],s)
        // Widely spaced fans sit high enough for clearance above the
        // stores. Each pylon turns down to an outboard engine keel.
        loft('steel',[[-.409,.139,.274,.023,.184],[-.334,.107,.298,.063,.167],
          [-.134,.096,.273,.081,.153],[.084,.1,.194,.062,.155]],s)
        motor(.19,-.426,-.072,.292,.109,s)
        loft('armor',[[-.39,.151,.244,.017,.15],[-.286,.184,.26,.074,.162],
          [-.082,.139,.232,.061,.145],[.098,.14,.201,.046,.141]],s)
        foil([[.028,-.516,-.353,.181,.039],[.162,-.528,-.412,.178,.022],
          [.341,-.515,-.452,.196,.014]],s,false)
        vane(.307,-.532,.183,.144,.218,.021,.061,s)
        if(!far){
          // Stiffening band either side of the inlet clamshell.
          disc('steel',-.167,.292,.19,.113,.015,34,s,true)
          // The outboard thrust reverser track nests in a long pressure
          // fairing. Terminate it behind the rolled induction lip.
          loft('steel',[[-.389,.274,.305,.012,.257],[-.294,.26,.331,.028,.279],
            [-.196,.268,.324,.022,.292],[-.124,.284,.31,.011,.296]],s)
          loft('armor',[[-.362,.279,.303,.01,.273],[-.294,.274,.325,.017,.298],
            [-.199,.28,.313,.015,.305],[-.137,.286,.302,.006,.305]],s)
          disc('trim',-.323,.294,.31,.006,.118,10,s,true)
          for(const x of [-.276,-.216]){
            block('steel',x,.281,.313,.013,.026,.012,s,.17)
          }
          hatch(s,-.227,.401,.19,.076,.057)
          disc('steel',-.498,.204,.308,.029,.099,14,s,true)
          disc('glass',-.504,.204,.308,.022,.01,12,s,true)
        }
        loft('steel',[[-.221,.075,.154,.021,.269],[-.104,.065,.213,.063,.269],[.08,.065,.212,.062,.269],[.162,.093,.175,.043,.269]],s)
        loft('armor',[[-.11,.078,.191,.048,.269],[.186,.069,.191,.051,.269],[.314,.083,.171,.043,.269],[.375,.101,.151,.026,.269]],s,.35)
        disc('steel',.374,.126,.269,.023,.014,16,s,true)
        disc('glass',.388,.126,.269,.018,.011,16,s,true)
        if(!far){
          grille(-.293,.393,.193,.062,.045,s)
          grille(-.167,.216,.347,.061,.054,s)
          block('team',.276,.083,.269,.013,.096,.094,s,.37)
          for(let d=0;d<3;d++)block('steel',.167+d*.038,.172,.302,.006,.014,.038,s)
        }
      })
      break
    case 'bomberhull':
      // The keel hangs below the fan plane. Four forked carry-through
      // arms terminate in the duct rims, clear of the blade paths.
      loft('steel',[[-.473,.076,.149,.018],[-.356,.011,.195,.074],[-.229,-.061,.232,.108],[.191,-.062,.218,.109],[.353,-.024,.197,.077],[.457,.058,.129,.028]])
      loft('armor',[[-.431,.137,.166,.033],[-.182,.164,.261,.094],[.072,.153,.26,.135],[.234,.119,.224,.107],[.407,.077,.158,.071],[.474,.085,.109,.023]])
      canopy(.239,.169,0,.191,.046,.068)
      loft('steel',[[-.424,.149,.176,.019],[-.204,.233,.286,.046],[.104,.226,.27,.051],[.221,.211,.234,.027]])
      grille(-.145,.284,0,.126,.039,1)
      pair(s=>{
        // Two suspended lift spars on each side bridge adjacent duct
        // housings at roof height, above the turning blades.
        loft('steel',[[-.21,.188,.231,.021,.153],[-.101,.214,.244,.021,.221],[.086,.215,.244,.02,.221],[.19,.188,.233,.021,.153]],s)
        loft('armor',[[-.152,.22,.248,.015,.239],[-.081,.219,.263,.028,.221],[.053,.22,.257,.028,.221],[.135,.216,.245,.014,.244]],s)
        foil([[.105,-.104,.044,.211,.031],[.225,-.062,.026,.222,.025]],s,false,'steel')
        if(!far){
          hatch(s,-.013,.262,.223,.061,.035)
          for(const x of [-.106,.073])disc('steel',x,.205,.226,.018,.046,12,s)
        }
        for(const x of [-.221,.192])for(const d of [-1,1]){
          const a=x+.089*d
          foil([[.057,a-.057,a+.052,.176,.072],[.142,a-.031,a+.027,.192,.053],[.178,a-.023,a+.02,.202,.032]],s,false,'steel')
          if(!far)disc('trim',a,.23,.143,.012,.015,12,s)
        }
        loft('steel',[[-.103,.184,.207,.017,.275],[-.025,.165,.219,.046,.279],[.072,.181,.208,.024,.278]],s)
        loft('armor',[[-.326,.017,.168,.023,.084],[-.182,-.038,.194,.042,.105],[.132,-.033,.165,.041,.106],[.347,.012,.169,.052,.081],[.443,.04,.096,.024,.052]],s)
        cheek(s,-.16,.146,.259,.145,.005,.124)
        cheek(s,.105,.144,.224,.132,.022,.112)
        loft('steel',[[.248,.046,.117,.014,.11],[.339,.045,.13,.022,.119],[.435,.055,.096,.01,.079]],s,.14)
        if(!far){
          // Recessed chin cooling slits behind the forward light cluster.
          loft('recess',[[.341,.067,.117,.005,.139],[.403,.07,.094,.004,.111]],s,0)
          for(let i=0;i<4;i++)block('steel',.35+i*.014,.068,.137-i*.0065,.005,.046-i*.005,.009,s)
        }
        vane(.063,-.355,.184,.133,.133,.024,.057,s)
        loft('armor',[[-.309,.121,.23,.023,.069],[-.162,.18,.245,.036,.078],[.077,.173,.282,.044,.091],[.16,.185,.259,.034,.086]],s)
        grille(.054,.281,.091,.058,.041,s)
        if(!far){
          for(let k=0;k<6;k++)block('armor',-.231+.078*k,-.071,.081,.073,.091,.076,s,.26)
          block('glass',.429,.086,.055,.019,.036,.04,s,.23)
          block('light',.446,.079,.056,.009,.008,.011,s)
          for(const x of [-.097,-.042,.013,.068])block('steel',x,.207,.269,.016,.018,.071,s)
        }
      })
      break
    case 'stratobomber':
      loft('steel',[[-.144,.099,.171,.024],[-.018,.038,.202,.054],[.106,.031,.208,.055],[.226,.079,.192,.046],[.293,.127,.144,.008]])
      canopy(.136,.124,0,.181,.047,.034)
      pair(s=>{
        // Integral tip outriggers turn down under the drooped wing.
        // A steerable optical window occupies each forward fairing.
        loft('steel',[[.077,.129,.198,.014,.289],[.159,.07,.163,.033,.281],[.241,.062,.14,.031,.262],[.29,.09,.124,.013,.249]],s)
        foil([[.192,.061,.218,.123,.051],[.248,.052,.222,.126,.041],[.281,.092,.18,.121,.024]],s,false)
        disc('glass',.275,.102,.249,.016,.022,12,s,true)
        if(!far){
          cheek(s,.116,.314,.119,.295,.1,.041)
          hatch(s,-.021,.219,.137,.073,.043)
        }
        foil([[.011,-.125,.279,.135,.086],[.084,-.081,.229,.139,.074],[.183,-.101,.193,.151,.069],[.291,-.131,.132,.146,.056],[.376,-.179,.054,.123,.045],[.465,-.243,-.064,.081,.031],[.518,-.295,-.177,.02,.024],[.546,-.352,-.292,-.048,.012],[.555,-.392,-.389,-.156,.005]],s,false)
        // An outboard drag rudder follows the drooping wing and extends
        // behind the shallow crescent. Keep the air gap at the elbow.
        foil([[.301,-.115,-.061,.149,.024],[.355,-.238,-.139,.122,.021],[.416,-.315,-.259,.083,.012],[.452,-.336,-.302,.067,.008]],s,false,'steel')
        loft('armor',[[-.296,.071,.099,.009,.414],[-.218,.079,.138,.025,.367],[-.129,.129,.164,.017,.33]],s,.16)
        if(!far){
          disc('steel',-.226,.113,.368,.012,.065,12,s,true)
          loft('steel',[[-.09,.178,.199,.012,.267],[.064,.178,.209,.027,.246],[.14,.166,.194,.011,.23]],s)
          hatch(s,.051,.207,.247,.068,.024)
        }
        // Spear-point inlet with a high spine and two sloping cheeks.
        loft('steel',[[-.136,.091,.167,.014,.194],[-.027,.044,.213,.048,.194],[.181,.04,.214,.05,.194],[.219,.057,.198,.044,.194]],s,.41)
        loft('armor',[[-.081,.164,.209,.023,.194],[.111,.172,.252,.042,.194],[.205,.139,.214,.041,.194],[.316,.114,.137,.006,.194]],s,.42)
        intake(.224,.122,.194,.039,.059,s)
        // Separate the inlet splitter from the lifting skin. Leave
        // the central intake vanes clear from the front.
        loft('armor',[[-.084,.067,.119,.011,.237],[.023,.039,.134,.019,.244],
          [.165,.037,.143,.018,.248],[.236,.073,.124,.007,.236]],s,.18)
        loft('steel',[[.071,.048,.072,.016,.243],[.179,.034,.059,.017,.251],[.224,.055,.067,.012,.238]],s)
        hatch(s,.146,.239,.194,.047,.038)
        jet(-.155,.126,.194,.031,s)
        if(!far){
          grille(.067,.244,.191,.071,.038,s)
          for(let k=0;k<4;k++)block('steel',.015+k*.045,.042,.078,.042,.047,.053,s,.22)
          block('light',-.221,.063,.491,.019,.008,.009,s)
        }
      })
      break
    case 'strategic':
      loft('armor',[[-.554,.119,.128,.003],[-.324,.071,.174,.048],[-.191,.046,.202,.073],[.046,.018,.224,.114],[.27,.079,.196,.073],[.441,.118,.129,.007]],1,.41)
      loft('steel',[[-.494,.124,.142,.009],[-.196,.168,.222,.031],[.116,.186,.243,.053],[.351,.134,.171,.032]])
      canopy(.226,.132,0,.175,.043,.044)
      // Faceted chin radome and recessed targeting window. Keep the
      // keel shallow above the weapon stations and follow the nose rake.
      loft('steel',[[.168,.061,.089,.028],[.221,.042,.079,.046],
        [.301,.065,.101,.048],[.372,.097,.125,.023],[.427,.115,.128,.009]],1,.33)
      loft('glass',[[.246,.046,.077,.04],[.277,.042,.077,.046],[.327,.073,.09,.032]],1,.4)
      if(!far){
        loft('steel',[[.271,.041,.056,.041],[.277,.04,.057,.042]],1,0)
        loft('steel',[[.277,.041,.054,.003],[.327,.072,.086,.003]],1,0)
        for(const s of [-1,1]){
          loft('armor',[[.018,.022,.054,.023,.086],[.099,.018,.054,.025,.079],
            [.19,.049,.082,.021,.072],[.283,.073,.102,.013,.056]],s)
          loft('steel',[[.064,.027,.045,.014,.046],[.189,.039,.067,.018,.044],
            [.268,.06,.088,.011,.046]],s)
          loft('recess',[[.098,.02,.026,.012,.085],[.175,.046,.053,.013,.08]],s,0)
          for(let j=0;j<4;j++)block('steel',.105+j*.019,.019+j*.0065,.082,.006,.009,.026,s)
          loft('steel',[[.104,.068,.11,.013,.098],[.239,.079,.132,.016,.076],[.373,.109,.131,.009,.031]],s)
          block('glass',.177,.085,.1,.046,.015,.007,s)
          block('light',.188,.09,.104,.016,.004,.004,s)
        }
      }
      pair(s=>{
        // Remote wingtip arrays intersect the serrated trailing edge.
        loft('steel',[[-.269,.116,.126,.003,.358],[-.191,.099,.151,.014,.352],[-.038,.091,.163,.028,.346],[.021,.117,.132,.008,.342]],s)
        loft('armor',[[-.213,.123,.143,.011,.352],[-.124,.129,.173,.022,.347],[-.029,.129,.169,.017,.343]],s,.13)
        if(!far){
          block('glass',-.155,.145,.364,.052,.01,.005,s)
          hatch(s,-.106,.169,.344,.051,.024)
        }
        flyingWing(s)
        loft('steel',[[-.219,.132,.148,.004,.514],[-.18,.123,.155,.015,.514],
          [-.124,.129,.146,.011,.511],[-.089,.136,.141,.002,.509]],s)
        if(!far){
          block('glass',-.145,.135,.521,.027,.008,.006,s)
          block('light',-.147,.138,.525,.014,.004,.003,s)
        }
        loft('steel',[[-.334,.108,.169,.034,.093],[-.212,.117,.218,.055,.093],[-.035,.166,.248,.063,.093],[.069,.162,.223,.051,.093]],s)
        block('recess',-.338,.115,.093,.009,.049,.054,s,.14)
        if(!far){
          // Apron along the edge of the recessed slot nozzle.
          loft('steel',[[-.367,.089,.105,.026,.093],[-.31,.078,.132,.045,.093],[-.252,.073,.153,.034,.093]],s)
          for(const d of [-1,1])loft('trim',[[-.352,.102,.141,.003,.093+d*.029],[-.298,.112,.174,.004,.093+d*.038]],s)
        }
        // Broad shielded flat exhaust, with a separate cooler cover and
        // an inspection port aft of the high-pressure compressor.
        loft('armor',[[-.273,.161,.199,.026,.096],[-.198,.196,.229,.037,.094],
          [-.064,.224,.251,.036,.094],[.009,.216,.243,.017,.093]],s,.18)
        hatch(s,-.031,.249,.093,.047,.041)
        loft('steel',[[-.342,.098,.131,.004,.141],[-.268,.104,.176,.011,.151],
          [-.164,.131,.197,.008,.147]],s,.15)
        block('heat',-.344,.134,.093,.004,.007,.042,s)
        // A swept dorsal inlet feeds each buried turbine. Split the
        // roof from its ramp so the opening is legible at low angles.
        loft('steel',[[-.051,.191,.244,.039,.113],[.04,.177,.259,.056,.127],
          [.113,.168,.248,.055,.135],[.147,.178,.211,.046,.138]],s)
        loft('recess',[[.094,.206,.248,.046,.138],[.16,.192,.238,.045,.138]],s,.18)
        loft('armor',[[-.061,.224,.25,.019,.099],[.042,.233,.273,.046,.124],
          [.127,.237,.262,.06,.138],[.183,.231,.239,.043,.139]],s)
        loft('steel',[[.109,.189,.22,.05,.139],[.174,.17,.207,.051,.139],
          [.212,.139,.17,.031,.138]],s)
        for(const d of [-1,1]){
          loft('armor',[[.019,.171,.241,.011,.121+.041*d],
            [.132,.166,.25,.013,.138+.049*d],[.179,.171,.235,.006,.139+.044*d]],s)
        }
        if(!far){
          for(const z of [.118,.14,.162])block('steel',.163,.203,z,.014,.037,.003,s)
          for(const y of [.209,.222])block('steel',.163,y,.139,.012,.003,.079,s)
          // Thermal barrier and vectoring vanes inside the slot nozzle.
          for(let j=0;j<5;j++)block('steel',-.344,.117,.071+j*.011,.006,.038,.003,s)
          for(const y of [.121,.149])block('trim',-.345,y,.093,.007,.003,.058,s)
        }
        if(!far){
          grille(-.121,.237,.094,.079,.043,s)
          for(let k=0;k<4;k++)block('steel',-.299+.033*k,.166+k*.01,.093,.019,.011,.068,s)
        }
      })
      break
    case 'superfortress':
      // Suspended command carrier. Two cross spars preserve four deep
      // windows between the independent long turbine casings.
      loft('steel',[[-.489,.121,.205,.024],[-.271,.054,.262,.058],[-.066,-.019,.292,.083],[.186,.012,.277,.062],[.382,.078,.25,.054],[.467,.124,.213,.031]])
      loft('armor',[[-.447,.173,.218,.021],[-.235,.204,.272,.051],[.013,.228,.314,.077],[.289,.213,.316,.046],[.445,.177,.26,.036],[.511,.196,.236,.022]])
      loft('steel',[[.028,.28,.315,.039],[.179,.258,.352,.046],[.37,.229,.326,.036],[.454,.214,.279,.023]])
      loft('glass',[[.299,.269,.341,.044],[.381,.249,.312,.042],[.417,.252,.297,.035]])
      loft('armor',[[.086,.301,.341,.029],[.268,.324,.367,.042],[.415,.292,.31,.036]],1,.32)
      // Dorsal conformal radar canoe and the flight crew's lower
      // navigation blister. Route the receiver back into the main spar.
      loft('steel',[[.034,.301,.331,.029],[.103,.327,.367,.042],
        [.183,.331,.376,.037],[.257,.34,.363,.024]])
      loft('armor',[[.054,.333,.341,.014],[.088,.349,.378,.026],
        [.156,.351,.386,.033],[.231,.357,.373,.017]],1,.38)
      loft('steel',[[.355,.103,.19,.041],[.452,.112,.194,.051],
        [.523,.158,.222,.025],[.553,.187,.209,.011]])
      loft('glass',[[.414,.121,.166,.042],[.473,.116,.177,.042],[.511,.147,.195,.026]])
      if(!far){
        block('steel',.476,.117,0,.011,.038,.087)
        block('steel',.497,.139,0,.019,.038,.071)
        for(const s of [-1,1]){
          block('steel',.455,.138,.042,.051,.014,.009,s)
          block('light',.471,.141,.047,.014,.005,.003,s)
          disc('steel',.099,.369,.016,.005,.026,8,s)
          disc('trim',.099,.394,.016,.002,.054,6,s)
          loft('steel',[[.298,.271,.332,.005,.046],[.348,.26,.33,.005,.044],
            [.431,.251,.312,.004,.033]],s)
          block('glass',.359,.278,.046,.058,.022,.005,s)
          for(const x of [.338,.358,.378])block('steel',x,.276,.049,.003,.028,.004,s)
        }
      }
      pair(s=>{
        // The dorsal navigation deck carries two isolated mast roots
        // and laddered cooling ducts over the aft reactor.
        loft('steel',[[-.293,.205,.264,.017,.047],[-.16,.23,.318,.035,.049],[-.063,.251,.321,.028,.056],[.035,.243,.291,.019,.067]],s,.18)
        grille(-.126,.317,.05,.083,.033,s)
        vane(.052,-.198,.301,.084,.084,.049,.019,s)
        // Outrigger flow fence divides the outer nacelle from the hot wake.
        foil([[.393,-.352,-.041,.153,.029],[.443,-.395,-.123,.183,.017],[.494,-.475,-.348,.217,.007]],s,false)
        if(!far){
          hatch(s,.264,.357,.016,.061,.026)
          disc('steel',-.041,.281,.056,.016,.046,14,s)
          disc('trim',-.041,.325,.056,.008,.037,8,s)
        }
        foil([[.05,-.21,.078,.218,.071],[.147,-.144,.006,.216,.06],[.372,-.152,-.029,.229,.047],[.451,-.176,-.083,.194,.042],[.521,-.222,-.175,.094,.022]],s)
        foil([[.041,.137,.262,.075,.038],[.347,.115,.223,.088,.031]],s,false,'steel')
        vane(.051,-.427,.189,.212,.139,.042,.082,s)
        // Outer engines trail the inner engines. Diagonal carry-through
        // pylons feed the forward pair under the high command spine.
        foil([[.043,.036,.173,.239,.035],[.124,.122,.229,.231,.022],[.184,.198,.281,.196,.016]],s,false,'steel')
        foil([[.194,.098,.191,.134,.034],[.288,.019,.136,.129,.024],[.375,-.025,.071,.123,.016]],s,false)
        vane(.364,-.49,.167,.209,.136,.091,.074,s)
        for(const z of [.173,.363]){
          const outer=z>.3
          const a=outer?-.486:-.397,b=outer?.326:.551
          if(outer){
            loft('armor',[[-.522,.082,.138,.021,z],[-.417,.111,.237,.034,z],[-.293,.138,.218,.048,z]],s)
            // Splitter lip over the forward intake. A narrow outrigger
            // carries the aft sensor clear of the engine plume.
            loft('steel',[[-.323,.046,.166,.014,.432],[-.161,.041,.197,.033,.421],[.118,.072,.181,.03,.432],[.287,.103,.158,.009,.419]],s)
            if(!far){
              grille(-.169,.194,.43,.068,.027,s)
              block('team',-.082,.171,.437,.043,.019,.024,s)
            }
          }
          loft('steel',[[a,.046,.164,.042,z],[a+.161,.014,.213,.054,z],[.152,-.02,.229,.059,z],[b-.096,.016,.203,.049,z],[b,.042,.168,.035,z]],s,.38)
          loft('armor',[[a+.058,.123,.187,.041,z],[-.158,.136,.242,.047,z],[.124,.131,.248,.052,z],[b-.081,.143,.214,.046,z],[b+.011,.136,.175,.034,z]],s,.41)
          bypass(b+.012,z,s,outer)
          if(!outer){
            // Inner pair carry the hotter core. A raised bypass fairing
            // bleeds air from the intake ramp along its inboard side.
            loft('steel',[[.12,.179,.237,.019,z-.012],[.251,.204,.268,.032,z-.01],
              [.385,.193,.257,.031,z],[.507,.148,.204,.012,z]],s)
            loft('armor',[[.172,.212,.253,.011,z-.012],[.264,.231,.277,.028,z-.009],
              [.404,.216,.262,.019,z],[.483,.17,.221,.013,z]],s)
            if(!far){
              grille(.305,.272,z-.009,.072,.032,s)
              loft('trim',[[.292,.247,.259,.004,z+.019],[.41,.222,.238,.003,z+.019]],s)
            }
          }
          // The cowl shoulders project forward of the open throat.
          for(const d of [-1,1]){
            loft('armor',[[b-.184,.087,.221,.013,z+d*.039],[b-.053,.077,.196,.016,z+d*.043],[b+.019,.114,.167,.008,z+d*.039]],s)
            if(!far)loft('steel',[[b-.098,.089,.117,.005,z+d*.058],[b+.014,.086,.123,.005,z+d*.044]],s)
          }
          jet(a-.039,.106,z,.052,s)
          // The four turbines are distinct serviceable machines.
          // Segmented side shields break up the long slab below the spar.
          cheek(s,a+.113,z+.054,-a-.227,z+.059,.038,.119)
          cheek(s,-.111,z+.059,.208,z+.059,.011,.136)
          cheek(s,.105,z+.059,b-.145,z+.054,.025,.113)
          hatch(s,-.217,.235,z,.079,.051)
          if(!far){
            // External bypass bleeds between the side armour hinges.
            // The outboard port is aft to clear the swept tip fence.
            const x=outer?-.067:.198
            block('steel',x,.049,z+.074,.114,.067,.011,s)
            block('recess',x,.058,z+.08,.099,.049,.005,s)
            for(let j=0;j<6;j++){
              const u=x-.044+j*.016
              loft('steel',[[u,.061,.104,.005,z+.081],
                [u+.008,.064,.101,.004,z+.087]],s,0)
            }
            for(const u of [x-.053,x+.053])block('armor',u,.043,z+.079,.011,.081,.017,s)
            // Insulated fuel return along the lower lip of the service bay.
            disc('steel',x-.071,.033,z+.075,.006,.141,8,s,true)
            for(const u of [x-.056,x+.046])
              disc('trim',u,.033,z+.075,.008,.01,6,s,true)
          }
          loft('steel',[[b-.157,.009,.073,.035,z],[b-.073,.003,.061,.043,z],
            [b+.02,.033,.054,.028,z]],s,.12)
          if(!far){
            for(const d of [-1,1]){
              loft('trim',[[b-.131,.058,.067,.003,z+d*.051],[b+.012,.058,.065,.003,z+d*.039]],s,0)
            }
            for(const x of [.18,.241,.302])if(x<b-.067)block('steel',x,.221,z,.013,.017,.079,s,.17)
            for(const d of [-1,1]){
              loft('steel',[[a+.067,.079,.122,.007,z+d*.052],[a+.173,.092,.153,.009,z+d*.056],[-.113,.094,.169,.008,z+d*.054]],s,.21)
              disc('trim',a+.073,.157,z+d*.047,.006,.128,8,s,true)
            }
          }
          grille(.083,.248,z,.121,.046,s)
          if(!far){
            for(let j=0;j<5;j++)block('armor',-.129+j*.057,-.046,z,.053,.062,.093,s,.36)
            for(const d of [-1,1])loft('steel',[[-.178,.092,.116,.008,z+d*.054],[.136,.063,.122,.012,z+d*.059],[b-.086,.097,.126,.007,z+d*.048]],s)
            for(let k=0;k<3;k++){
              const x=.161+k*(outer?.033:.061)
              loft('armor',[[x,.105,.238-.005*k,.054,z],[x+(outer?.028:.053),.122,.234-.005*k,.051,z]],s,.32)
            }
            block('light',b+.016,.169,z+.033,.009,.005,.009,s)
          }
        }
      })
      break
    case 'heavyheli':
      loft('armor',[[-.368,.059,.123,.034],[-.246,.001,.163,.086],[-.034,-.033,.222,.116],[.174,-.028,.208,.121],[.337,.003,.146,.088],[.453,.027,.092,.042]],1,.38)
      loft('steel',[[-.275,.132,.187,.04],[-.096,.174,.255,.061],[.027,.188,.275,.071],[.178,.149,.216,.079],[.298,.099,.154,.057]])
      canopy(.012,.186,0,.228,.074,.06)
      canopy(.159,.169,0,.173,.071,.067)
      // Twin keel doors close around the ventral equipment pallet.
      // The plated sill ends just aft of the lower chin bearing.
      if(!far)pair(s=>{
        loft('steel',[[-.222,-.007,.04,.011,.021],[-.137,-.033,.02,.031,.037],
          [.126,-.045,.022,.043,.046],[.281,-.016,.038,.021,.033]],s,.14)
        loft('armor',[[-.16,-.035,-.018,.018,.031],[-.063,-.045,-.02,.032,.041],
          [.129,-.049,-.026,.035,.045],[.234,-.03,-.012,.021,.035]],s,.18)
        for(const x of [-.113,.08,.174]){
          const y=x<0?-.039:x>.12?-.044:-.051
          block('recess',x,y,.049,.021,.008,.017,s,.12)
          block('trim',x,y-.002,.049,.013,.006,.005,s)
        }
        loft('steel',[[-.193,.025,.067,.004,.087],[-.084,-.012,.046,.008,.14],
          [.072,-.003,.032,.009,.156],[.137,.013,.041,.005,.155]],s)
      })
      // Chin sensor and armored eyebrow under a staggered tandem cockpit.
      loft('armor',[[.26,.091,.154,.062],[.351,.084,.147,.072],[.44,.063,.093,.041]])
      disc('steel',.398,.052,0,.047,.054,16,1,true)
      disc('glass',.451,.052,0,.037,.012,16,1,true)
      disc('trim',.46,.052,0,.018,.007,14,1,true)
      disc('light',.467,.057,0,.009,.002,12,1,true)
      grille(-.134,.244,0,.088,.046,1)
      pair(s=>{
        // Split stabilizers on the tail booms clear the rear cargo hatch.
        // The swept cheek pods carry the outer cameras offset from the
        // central rangefinder. The upper coaming returns into the sill.
        loft('steel',[[.129,.025,.146,.018,.122],[.212,.016,.133,.036,.126],[.319,.011,.116,.035,.097],[.413,.042,.086,.014,.064]],s)
        loft('armor',[[.166,.077,.145,.021,.125],[.247,.062,.143,.039,.118],[.322,.067,.127,.031,.097],[.381,.058,.104,.016,.078]],s)
        if(!far){
          loft('trim',[[.239,.135,.141,.004,.141],[.313,.12,.129,.005,.117],[.37,.096,.106,.003,.092]],s)
          loft('steel',[[.223,.017,.074,.011,.147],[.279,.027,.087,.013,.141],[.345,.044,.075,.008,.111]],s)
          cheek(s,.195,.156,.113,.137,.043,.073)
          disc('steel',.338,.069,.099,.021,.05,16,s,true)
          disc('glass',.388,.069,.099,.015,.007,12,s,true)
          disc('light',.395,.072,.099,.006,.002,8,s,true)
          block('steel',.362,.128,.027,.03,.009,.019,s,.14)
          // Bracketed blade fold joint on the outboard wing.
          loft('steel',[[.022,.06,.165,.009,.412],[.083,.073,.175,.015,.401],[.142,.099,.164,.009,.391]],s)
          block('trim',.077,.172,.404,.021,.005,.011,s)
        }
        foil([[.084,-.409,-.288,.119,.019],[.167,-.455,-.341,.138,.027],[.278,-.429,-.328,.15,.023],[.363,-.484,-.397,.158,.013]],s,false)
        loft('steel',[[-.453,.136,.171,.013,.236],[-.374,.112,.189,.026,.229],[-.316,.124,.166,.011,.227]],s)
        if(!far){
          hatch(s,-.383,.19,.228,.047,.031)
          cheek(s,-.111,.114,.154,.13,.057,.077)
          intake(.127,.107,.136,.021,.034,s)
        }
        foil([[.069,-.119,.193,.166,.061],[.209,-.026,.159,.202,.048],[.349,-.048,.101,.173,.046],[.434,-.034,.069,.12,.024],[.503,-.043,.038,.022,.018]],s)
        loft('steel',[[-.483,.126,.166,.021,.281],[-.208,.087,.159,.031,.319],[-.019,.041,.209,.048,.331],[.115,.066,.215,.043,.332]],s)
        loft('armor',[[-.238,.089,.161,.037,.319],[-.144,.058,.213,.042,.331],[.035,.017,.247,.061,.334],[.106,.007,.229,.058,.334],[.169,.049,.182,.046,.334]],s)
        cheek(s,-.191,.366,.152,.389,.123,.074)
        loft('armor',[[.038,.029,.154,.014,.381],[.115,.02,.182,.023,.385],[.182,.054,.159,.009,.373]],s,.14)
        if(!far){
          // Lower intake cheek and fasteners outside the blade plane.
          loft('steel',[[.056,.039,.071,.01,.393],[.113,.034,.074,.015,.395],[.172,.055,.082,.009,.378]],s,.14)
          for(const x of [.093,.128])disc('trim',x,.172,.386,.005,.008,8,s)
        }
        intake(.172,.115,.334,.04,.066,s)
        loft('armor',[[-.466,.139,.155,.018,.282],[-.367,.119,.174,.032,.296],[-.207,.098,.174,.039,.318],[-.119,.084,.183,.041,.331]],s)
        if(!far)loft('trim',[[-.416,.151,.157,.003,.307],[-.261,.149,.155,.005,.346]],s)
        disc('steel',.069,.213,.334,.051,.041,22,s)
        disc('armor',.069,.248,.334,.039,.018,18,s)
        vane(.281,-.461,.135,.124,.106,.034,.068,s)
        vane(.281,-.461,.143,.11,-.112,.022,-.059,s)
        loft('steel',[[-.112,.079,.124,.014,.209],[.011,.052,.192,.032,.213],[.116,.047,.191,.031,.209],[.147,.063,.105,.014,.209]],s)
        if(!far)grille(.037,.236,.216,.063,.036,s)
        loft('armor',[[-.171,.019,.129,.034,.097],[.008,-.012,.16,.051,.115],[.176,.014,.127,.04,.118],[.264,.041,.113,.026,.09]],s)
        if(!far){
          grille(-.096,.223,.332,.068,.043,s)
          grille(.027,.156,.126,.078,.046,s)
          block('light',.401,.081,.057,.019,.01,.017,s)
        }
      })
      break
  }
  for(const station of racks){
    const {x,y,z,rootY,top,fixed}=station
    const sign=top?1:-1
    const seat=y-sign*(fixed?.012:.044)
    if(id==='heavyheli' && top && z!==0){
      // The fixed inner shaft passes up the hollow rotor spindle. The
      // thrust collar and locking bolts sit above the entire swept disk.
      disc('steel',x,rootY,z,.014,seat-rootY,far?10:16)
      disc('armor',x,seat-.026,z,.026,.023,far?10:20)
      disc('steel',x,seat-.009,z,.037,.018,far?10:20)
      if(!far){
        disc('trim',x,seat-.018,z,.028,.005,18)
        disc('recess',x,seat+.009,z,.032,.006,18)
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3
          disc('steel',x+.033*Math.cos(a),seat+.008,z+.033*Math.sin(a),.0028,.004,6)
        }
      }
      continue
    }
    // A tapered load path, buried at one end in an actual spar or
    // nacelle. The terminal rib meets a bearing or a fixed ejector rack.
    const rib=(dx:number,a:number,b:number,w:number):Frame=>
      [x+dx,Math.min(a,b),Math.max(a,b),w,z]
    const middle=(rootY+seat)*.5
    // Box spar fillets carry the overturning load on a raised mount.
    // Finish with an exposed inspection plate and two transverse pins.
    if (Math.abs(seat-rootY)>.14) {
      const shoulder=seat*.38+rootY*.62
      loft('armor',[rib(-.104,rootY,shoulder,.014),rib(-.033,rootY,middle,.033),
        rib(.033,rootY,middle,.033),rib(.098,rootY,shoulder,.012)],1,.18)
      if(!far){
        for(const side of [-1,1]){
          const rail=z+.032*side
          block('recess',x,Math.min(middle,shoulder),rail,.061,Math.abs(middle-shoulder),.006,1,.12)
          for(const direction of [-1,1])
            disc('trim',x+direction*.019,shoulder,rail,.004,.008,8)
        }
        const collar=middle*.38+seat*.62
        block('steel',x,collar-.008,z,.072,.016,.057,1,.17)
      }
    }
    loft('steel',[rib(-.072,rootY,middle,.011),rib(-.031,rootY,seat,.02),
      rib(.031,rootY,seat,.02),rib(.079,rootY,middle,.009)])
    loft('armor',[rib(-.054,rootY,middle,.016),rib(-.017,rootY,seat-sign*.004,.026),
      rib(.024,rootY,seat-sign*.005,.025),rib(.063,rootY,middle,.013)])
    if(fixed){
      // Two ejector heads under a common rail, with a short piston and a
      // fixed keeper over each lug. The mobile payload starts below both.
      block('steel',x,y+.006,z,.137,.016,.047)
      for(const d of [-1,1]){
        const at=x+d*.043
        block('armor',at,y+.002,z,.027,.025,.064,1,.15)
        disc('steel',at,y-.013,z,.011,.017,far?8:16)
        if(!far){
          disc('trim',at,y-.017,z,.009,.009,12)
          for(const side of [-1,1]) {
            block('recess',at,y-.006,z+side*.024,.017,.013,.008)
            disc('trim',at,y-.009,z+side*.024,.004,.008,8)
          }
        }
      }
    }else{
      disc('steel',x,seat-.009,z,.038,.018,far?8:16)
      if(!far){
        disc('recess',x,seat+sign*.009-.003,z,.032,.006,16)
        for(const d of [-1,1]){
          block('steel',x,Math.min(middle,seat),z+d*.023,.026,Math.abs(middle-seat),.006)
          disc('trim',x-.016,middle,z+d*.023,.004,.032,6,1,true)
        }
      }
    }
  }
}

// Seats lie on load-bearing surfaces, separately surveyed for each rig.
// The two heights are the buried end of the pylon and its pitch axis.
// 'single' is the forward chin (or dorsal station). Paired weapons fan
// out symmetrically, alternating port and starboard in firing order.
type Seat=[x:number,z:number,rootY:number,pivotY:number]
interface Deck {single:Seat; pairs:Seat[]}
interface Rig {length:number; scale:number; lower:Deck; upper:Deck}
const stations:Record<string,Rig>={
  drone:{length:.31,scale:.52,
    lower:{single:[.157,0,.078,-.152],pairs:[]},
    upper:{single:[.12,0,.215,.339],pairs:[]}},
  gunship:{length:.278,scale:.435,
    lower:{single:[.349,0,.085,-.086],pairs:[[.006,.262,.153,-.138]]},
    // Dorsal tail stations sit aft of the swept coaxial rotor disk.
    upper:{single:[-.464,0,.194,.381],pairs:[[-.454,.219,.179,.374]]}},
  deltawing:{length:.275,scale:.378,
    lower:{single:[.221,0,.11,-.036],pairs:[[-.034,.26,.129,-.022]]},
    upper:{single:[.079,0,.249,.388],pairs:[[-.059,.303,.154,.293]]}},
  interceptor:{length:.269,scale:.405,
    lower:{single:[.214,0,.116,-.076],pairs:[[-.071,.219,.134,-.080]]},
    upper:{single:[-.094,0,.199,.455],pairs:[[-.096,.259,.154,.447]]}},
  strikejet:{length:.295,scale:.394,
    lower:{single:[.199,0,.088,-.072],pairs:[[.035,.27,.11,-.091]]},
    // Bolt the intercept pods to the two nacelle crowns. No tall
    // outriggers across the pilot's sight lines or the intake faces.
    upper:{single:[-.04,0,.208,.467],pairs:[[-.192,.19,.366,.49]]}},
  bomberhull:{length:.288,scale:.345,
    lower:{single:[.279,0,.021,-.131],pairs:[[-.056,.119,.033,-.135]]},
    upper:{single:[.113,0,.207,.355],pairs:[[-.028,.217,.23,.351]]}},
  stratobomber:{length:.211,scale:.273,
    lower:{single:[.104,0,.082,-.048],pairs:[[.034,.118,.124,-.025],[-.055,.284,.129,-.011]]},
    upper:{single:[.006,0,.17,.309],pairs:[[-.013,.139,.166,.31],[-.064,.309,.145,.276]]}},
  strategic:{length:.233,scale:.264,
    lower:{single:[.153,0,.084,-.052],pairs:[[.021,.124,.114,-.049],[-.073,.251,.11,-.025],[-.095,.36,.126,-.009]]},
    upper:{single:[.035,0,.201,.334],pairs:[[-.051,.106,.21,.337],[-.08,.245,.14,.279],[-.091,.349,.127,.247]]}},
  superfortress:{length:.223,scale:.282,
    lower:{single:[.294,0,.084,-.119],pairs:[[.11,.173,.027,-.179],[-.067,.363,.027,-.179]]},
    upper:{single:[.115,0,.303,.467],pairs:[[.218,.173,.211,.455],[.031,.363,.201,.357]]}},
  heavyheli:{length:.266,scale:.407,
    // The simulator numbers the tiltrotor's starboard launcher first.
    lower:{single:[.327,0,.052,-.095],pairs:[[.05,-.211,.127,-.106]]},
    // Single centreline dorsal station, or a mount atop each rotor hub.
    upper:{single:[-.093,0,.203,.433],pairs:[[.069,-.334,.213,.463]]}},
}
export interface FlightStation {
  x:number; y:number; z:number; length:number; scale:number
  rootY:number; top:boolean; fixed:boolean
}
export function flightStation(id:string,i:number,count:number,top=false,fixed=false):FlightStation{
  const rig=stations[id],deck=top?rig.upper:rig.lower
  const single=count%2===1 && i===count-1
  const [x,lateral,rootY,y]=single?deck.single:deck.pairs[Math.floor(i/2)]??deck.single
  return {x,y,z:single?0:i%2?lateral:-lateral,rootY,top,fixed,
    length:rig.length*(top?.83:1),scale:rig.scale*(top?.85:1)}
}

// Resolve each deck independently. Pair identical stores before filling
// unequal stations, preserving the simulator's gun indices throughout.
export function flightStations(id:string,arms:readonly ModuleDef[]){
  const result:FlightStation[]=[]
  for(const top of [false,true]){
    const slots=arms.map((_,i)=>i).filter(i=>(!!arms[i].targetsAir&&!arms[i].targetsGround)===top)
    const pairs:number[]=[],singletons:number[]=[]
    for(const i of slots){
      const mate=singletons.findIndex(j=>arms[i].id===arms[j].id)
      if(mate<0)singletons.push(i)
      else pairs.push(singletons.splice(mate,1)[0],i)
    }
    // On an odd mixed load the forward centreline position goes to
    // a gun. Bombs occupy any remaining pair of wing racks first.
    singletons.sort((i,j)=>Number(!!arms[j].resupply)-Number(!!arms[i].resupply))
    const ordered=pairs.concat(singletons)
    ordered.forEach((slot,i)=>{
      const mod=arms[slot]
      result[slot]=flightStation(id,i,ordered.length,top,mod.projectile==='arc'&&!!mod.resupply)
    })
  }
  return result
}

// This fork turns with the train joint. Aiming and recoil share the cross
// pin's exact centre, so a full yaw cycle cannot swing a pod off its shoe.
export function flightBearing(station:FlightStation,height:number,breadth:number,far:boolean){
  const group=new T.Group()
  const sign=station.top?-1:1
  const pin=(tag:string,geo:T.BufferGeometry,y:number,z=0)=>{
    const mesh=new T.Mesh(geo)
    mesh.name=tag;mesh.position.set(0,y*sign,z);group.add(mesh)
    return mesh
  }
  const y=height*.034,r=Math.max(.031*height,breadth*.255),n=far?8:16
  // Recessed thrust race and counter-rotating bearing spacer. Gap below
  // the pylon is fixed in hull coordinates, cheek spacing follows caliber.
  if(!far){
    pin('recess',new T.CylinderGeometry(r*.94,r*.94,.005*height,n),height*.023)
    pin('trim',new T.CylinderGeometry(r*.79,r*.79,.004*height,n),height*.019)
  }
  pin('steel',new T.CylinderGeometry(r,r,.018*height,n),y)
  pin('steel',new T.CylinderGeometry(r*.28,r*.28,r*1.8,n),0).rotation.x=Math.PI/2
  for(const d of [-1,1]){
    const z=d*r*.89
    pin('armor',new T.BoxGeometry(r*1.09,y*1.15,r*.29),y*.53,z)
    if(!far){
      pin('recess',new T.CylinderGeometry(r*.52,r*.52,r*.18,n),0,z*1.10).rotation.x=Math.PI/2
      pin('steel',new T.CylinderGeometry(r*.13,r*.13,r*.09,8),0,z*1.36).rotation.x=Math.PI/2
    }
    pin('steel',new T.CylinderGeometry(r*.42,r*.42,r*.45,n),0,z).rotation.x=Math.PI/2
    if(!far)pin('trim',new T.CylinderGeometry(r*.218,r*.218,r*.12,8),0,z*1.24).rotation.x=Math.PI/2
  }
  return group
}
