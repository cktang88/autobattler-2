// Matriarch. All castings in design metres. The fixed tub spans the four
// hip journals. The gun rotates on the circular race above their swept volume.
import * as T from 'three'
import {hinge,slide as stroke} from './actuator.ts'

export const linerRadius = .339

type Rib = [x:number, floor:number, roof:number, inner:number, outer:number]
function machine(far:boolean) {
  const group = new T.Group()
  function fit(tag:string,g:T.BufferGeometry,x:number,y:number,z:number) {
    const m=new T.Mesh(g)
    m.name=tag
    m.position.set(x,y,z)
    group.add(m)
    return m
  }
  const box=(tag:string,x:number,y:number,z:number,l:number,h:number,w:number)=>
    fit(tag,new T.BoxGeometry(l,h,w),x,y,z)
  function shaft(tag:string,x:number,y:number,z:number,r:number,length:number,axis='x',tip=r,n=far?10:32) {
    const m=fit(tag,new T.CylinderGeometry(tip,r,length,n),x,y,z)
    if(axis==='x')m.rotation.z=-Math.PI/2
    if(axis==='z')m.rotation.x=Math.PI/2
  }
  // Chamfered bulkheads lofted along the vehicle, with independently raked
  // edges. Duplicate vertices at the folds for flat, rolled metal highlights.
  function shell(tag:string,sign:number,...ribs:Rib[]) {
    const p:number[]=[],ix:number[]=[]
    for(const [x,b,t,i,o] of ribs) {
      const a=p.length/3,d=Math.min(.16,(t-b)*.22,(o-i)*.22)
      for(const [y,z] of [[b,i+d],[b+d,i],[t-d,i],[t,i+d],[t,o-d],[t-d,o],[b+d,o],[b,o-d]])p.push(x,y,z*sign)
      if(a)for(let j=0;j<8;j++) {
        const u=a+j,v=a+(j+1)%8
        ix.push(u-8,v-8,u,v-8,v,u)
      }
    }
    const e=p.length/3-8
    for(let j=1;j<7;j++)ix.push(0,j,j+1,e,e+j+1,e+j)
    if(sign<0)ix.reverse()
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setIndex(ix)
    const s=g.toNonIndexed()
    s.computeVertexNormals()
    fit(tag,s,0,0,0)
  }
  function fasteners(x:number,y:number,z:number,r:number,axis='x',n=8) {
    if(far)return
    for(let j=0;j<n;j++){
      const a=Math.PI*2*(j+.5)/n,c=r*Math.cos(a),s=r*Math.sin(a)
      shaft('steel',x+(axis==='x'?0:c),y+(axis==='y'?0:s),z+(axis==='z'?0:axis==='y'?s:c),.035,.035,axis,.034,6)
    }
  }
  return {group,box,shell,shaft,fasteners}
}

export const raceHeight=4.15
// The cheek journals share a single permanent axle. The two angular
// windows look over the glacis and between the knees on either beam.
export const siegeAxle={x:.79,y:1.69}
export function matriarchDepression(c:number){
  const a=Math.abs(c)
  return .222+.275*(T.MathUtils.smoothstep(a,.776,.932)+1-T.MathUtils.smoothstep(a,.227,.482))
}
export function matriarchTub(far:boolean,chin:boolean) {
  const {group,shell,shaft,box,fasteners}=machine(far)
  shell('steel',1,[-3.1,2.94,3.61,-1.47,1.47],[-2.3,2.31,3.88,-2.1,2.1],
    [2.15,2.34,3.87,-2.12,2.12],[2.98,2.81,3.61,-1.53,1.53])
  shell('recess',1,[-2.35,2.4,2.69,-1.58,1.58],[0,2.03,2.41,-1.35,1.35],[2.38,2.44,2.85,-1.59,1.59])
  for(const side of [-1,1]){
    for(const fore of [-1,1]){
      const x=fore*1.99
      shaft('recess',x,3.22,side*2.02,.69,.61,'z')
      shaft('steel',x,3.22,side*2.29,.58,.28,'z')
      shell('armor',side,[x-.81,2.99,3.77,1.6,2.09],[x-.43,2.68,3.98,1.54,2.31],
        [x+.46,2.71,3.98,1.52,2.33],[x+.76,2.98,3.61,1.62,2.14])
    }
    // Sloped glacis modules leave the tow clevises and sight ports exposed.
    shell('armor',side,[2.24,2.62,3.84,.025,1.53],[2.86,2.53,3.76,.025,1.24],[3.23,2.76,3.41,.025,1.06])
    shell('steel',side,[-1.37,2.86,3.67,1.71,2.09],[-.91,2.49,3.91,1.74,2.45],[.85,2.49,3.91,1.75,2.45],[1.25,2.82,3.68,1.7,2.1])
    box('recess',0,3.21,side*2.449,1.47,.91,.055)
    box('recess',-3.11,3.28,side*.74,.125,.53,1.15)
    if(!far) {
      for(let j=-3;j<=3;j++){
        const vane=box('steel',0,3.21+j*.114,side*2.49,1.36,.064,.17)
        hinge(vane,'vent','yz',-.017,side*.053,side*.98)
        const fin=box('steel',-3.18,3.27,side*(.74+j*.14),.16,.45,.075)
        hinge(fin,'idle','xz',.04,0,side*.77)
      }
      for(const z of [.19,.93])for(const y of [2.97,3.23])shaft('steel',3.241,y,z*side,.042,.038,'x',.041,6)
      box('steel',3.23,3.21,.53*side,.075,.16,.48)
      box('glass',3.275,3.21,.53*side,.021,.115,.4)
      box('light',3.29,3.24,.56*side,.014,.032,.27)
      shaft('steel',-2.18,2.61,side*.98,.24,1.56,'x',.185)
      shaft('recess',-2.963,2.61,side*.98,.144,.025)
    }
  }
  // Suspended differential case and two removable covers over the nose.
  shell('steel',1,[1.16,2.03,2.8,-1.41,1.41],[2.61,2.15,2.86,-1.74,1.74],[3.18,2.55,2.85,-1.51,1.51])
  for (const side of [-1,1]) {
    shell('armor',side,[1.5,2.24,3.44,1.26,1.95],[2.43,2.28,3.7,1.19,2.19],
      [3.08,2.5,3.49,1.09,1.91],[3.27,2.76,3.29,1.08,1.61])
    if(!far){
      box('recess',3.26,3.06,1.36*side,.075,.32,.33)
      for(let j=-1;j<=1;j++)box('steel',3.31,3.06+j*.085,1.36*side,.07,.035,.29)
      box('steel',3.27,2.941,.53*side,.117,.23,.77)
      for(const z of [.26,.8])shaft('trim',3.34,2.94,z*side,.036,.045,'x',.036,6)
      shaft('steel',2.97,2.52,side*.64,.104,.36,'z')
      for(const z of [.51,.77])box('steel',2.95,2.54,side*z,.34,.27,.08)
    }
  }
  if(chin) {
    // Deep keel girder under the glacis. The bearing clears both the
    // incoming knee and the forward sweep of the long recoil slide.
    shell('steel',1,[1.65,2.24,2.83,-.99,.99],[3.03,2.11,2.85,-.79,.79],
      [4.17,2.22,2.73,-.583,.583],[4.61,2.35,2.61,-.33,.33])
    for(const side of [-1,1]){
      shell('armor',side,[2.02,2.38,2.93,.647,.92],[3.17,2.16,2.82,.511,.847],
        [4.27,2.33,2.69,.415,.631])
      if(!far){
        shaft('recess',3.39,2.452,side*.59,.094,1.354)
        shaft('trim',3.838,2.47,side*.604,.051,.527)
        shaft('steel',3.47,2.464,side*.71,.128,.104,'z')
        fasteners(3.47,2.464,side*.79,.083,'z',4)
        box('glass',4.418,2.5,side*.395,.041,.084,.162)
      }
    }
    shaft('recess',4.06,2.214,0,.611,.243,'y',.656)
    shaft('trim',4.06,2.11,0,.554,.043,'y')
    fasteners(4.06,2.125,0,.562,'y',18)
  }
  shaft('recess',0,3.86,0,2.055,.29,'y')
  shaft('trim',0,3.99,0,2.103,.076,'y')
  shaft('steel',0,4.078,0,1.955,.148,'y')
  if(!far)for(let j=0;j<64;j++){
    const a=Math.PI*j/32
    box('steel',1.988*Math.sin(a),4.099,1.988*Math.cos(a),.09,.118,.088).rotation.y=a
  }
  fasteners(0,4.031,0,2.05,'y',40)
  return group
}

// Twin recuperators absorb the kick and expose their polished shafts
// on the rear cheeks. The extractor vanes fold upward on the return.
function turretPumps(deck:T.Group,far:boolean){
  for(const s of [-1,1]){
    const q=machine(far),p=machine(far)
    q.shell('steel',s,[-2.97,1.08,1.47,.82,1.34],[-2.68,.81,1.69,1.09,1.46],[-2.39,.9,1.44,1.15,1.47])
    q.shaft('steel',-2.98,1.29,s*1.12,.207,.54)
    q.shaft('recess',-3.22,1.29,s*1.12,.219,.101)
    p.shaft('trim',-3.23,1.29,s*1.12,.121,.56)
    p.shaft('steel',-3.41,1.29,s*1.12,.18,.21)
    p.shaft('armor',-3.47,1.29,s*1.12,.19,.11,'x',.152)
    p.shaft('recess',-3.528,1.29,s*1.12,.09,.017)
    q.box('recess',-2.79,1.99,s*.86,.55,.09,.39)
    for(let j=0;j<3;j++){
      const flap=q.box('steel',-2.96+j*.158,2.055,s*.86,.149,.072,.362)
      hinge(flap,'vent','xy',.059,0,-1.1)
    }
    deck.add(q.group,stroke(p.group,'recoil',-.282,0,0))
  }
}

// Relative to the turntable. The cheek boxes stay stationary in elevation,
// giving the recoil rails an unobstructed path even when tracking downhill.
export function matriarchTurret(far:boolean,roof:boolean) {
  const {group:deck,shell,shaft,box,fasteners}=machine(far)
  // The thrust bearing sits flush on the hull ring.
  // Four split retainers carry the cheek loads into the annular teeth.
  shaft('steel',0,.012,0,1.914,.098,'y')
  shaft('recess',0,.036,0,2.021,.058,'y')
  shaft('trim',0,.078,0,2.053,.036,'y')
  if(!far)for(const s of [-1,1])for(const fore of [-1,1]){
    const x=fore*1.2,z=s*1.646
    const shoe=box('steel',x,.197,z,.571,.29,.252)
    shoe.rotation.y=s*fore*.637
    for(const sign of [-1,1])shaft('trim',x+sign*.138,.347,z-sign*s*fore*.101,.048,.037,'y',.048,6)
  }
  // The forward quadrant has a relieved throat. A solid circular
  // cap here cuts through the bottom of the liner at close depression.
  for(const upper of [false,true]){
    const r=upper?2.18:2.035
    const outline=new T.Shape()
    outline.absarc(0,0,r,.51,Math.PI*2-.51,false)
    outline.lineTo(1.43,-.68)
    outline.lineTo(1.43,.68)
    outline.closePath()
    const cap=new T.Mesh(new T.ExtrudeGeometry(outline,{
      depth:upper?.15:.12,curveSegments:far?8:23,
      bevelThickness:.015,bevelSize:.029,bevelSegments:1,
    }))
    cap.name=upper?'steel':'recess'
    cap.position.y=upper?.14:.011
    cap.rotation.x=-Math.PI/2
    deck.add(cap)
  }
  shell('steel',1,[-3.01,.57,1.71,-1.36,1.36],[-2.42,.34,1.92,-1.89,1.89],[-1.44,.28,1.89,-1.97,1.97],[-.89,.26,.59,-1.54,1.54])
  for(const side of [-1,1]){
    // Side skirts overlap the race without enclosing the elevation channel.
    shell('steel',side,[-1.63,.19,.81,1.2,1.81],[-.8,.116,.79,1.16,2.15],
      [.73,.145,.75,1.14,2.1],[1.75,.31,.84,1.16,1.83])
    // Split wedge cheek. One contiguous IFF panel wraps over the shoulder.
    shell('armor',side,[-2.81,.65,1.71,1.19,1.79],[-2.28,.32,1.98,1.14,2.24],[-.57,.27,1.96,.88,2.41])
    shell('team',side,[-.55,.27,1.96,.88,2.41],[.45,.34,1.91,.91,2.36])
    shell('armor',side,[.47,.34,1.91,.91,2.36],[1.1,.4,1.85,.91,2.24],[2.09,.64,1.07,.95,1.83])
    shell('steel',side,[1.41,.51,1.44,.72,1.17],[1.93,.54,1.49,.78,1.2],[2.25,.74,1.12,.81,1.13])
    // The open-topped trunnion saddle wraps over the pin and runs
    // downhill into a replaceable glacis shoe. The inboard faces leave
    // the two recoil cylinders exposed throughout their stroke.
    const {x:pin,y:h}=siegeAxle
    shell('steel',side,[-.24,1.49,1.921,.891,1.332],[.33,1.217,2.107,.876,1.456],
      [.914,1.03,2.193,.861,1.524],[1.43,.883,1.978,.821,1.437],[2.244,.759,1.113,.807,1.16])
    shell('armor',side,[.127,1.745,1.984,1.021,1.54],[.498,1.857,2.251,.987,1.641],
      [.954,1.854,2.241,.976,1.659],[1.422,1.417,2.023,.928,1.517],[2.133,.981,1.308,.944,1.244])
    shaft('recess',pin,h,side*.934,.531,.413,'z')
    shaft('steel',pin,h,side*.764,.421,.191,'z')
    if(!far){
      shaft('trim',pin,h,side*.803,.458,.041,'z')
      shaft('steel',pin,h,side*1.534,.398,.128,'z')
      shaft('recess',pin,h,side*1.637,.337,.084,'z')
      shaft('steel',pin,h,side*1.692,.242,.077,'z')
      fasteners(pin,h,side*1.723,.278,'z',10)
      for(const x of [.512,.927])shaft('steel',x,2.235,side*1.283,.059,.077,'y',.059,6)
    }
    box('recess',-1.57,1.14,side*2.335,1.38,.83,.17)
    box('steel',-2.67,1.88,side*1.31,.54,.46,.71)
    shaft('recess',-2.65,2.2,side*1.34,.139,.23,'y')
    // Stow the port whip when the director has the left shoulder.
    if(roof&&side<0)shaft('trim',-2.65,2.352,side*1.34,.087,.115,'y')
    else shaft('steel',-2.65,2.87,side*1.34,.036,1.22,'y',.014,8)
    if(!far) {
      // Replaceable NERA packs follow the glacis rake. Each has two
      // retainers and a lift bar rather than a single uninterrupted face.
      shell('steel',side,[.56,.68,1.57,1.51,2.37],[1.06,.65,1.49,1.48,2.31],[1.82,.83,1.17,1.4,2.03])
      shell('armor',side,[.61,.76,1.49,1.77,2.396],[1.08,.73,1.43,1.74,2.35],[1.68,.84,1.19,1.69,2.144])
      for(const y of [.89,1.27])for(const x of [.72,1.13])shaft('steel',x,y,side*(x<1?2.4:2.35),.038,.051,'z',.038,6)
      shaft('steel',.824,1.887,side*1.97,.075,.58)
      for(const x of [.64,1.02])box('steel',x,1.864,side*1.97,.084,.23,.15)
      for(const z of [1.23,1.73]){
        box('steel',1.52,1.527,side*z,.92,.078,.413).rotation.z=-.658
        box('armor',1.555,1.562,side*z,.848,.075,.34).rotation.z=-.658
        for(const x of [1.31,1.78])shaft('steel',x,1.659-.77*(x-1.55),side*z,.032,.08,'y',.032,6)
      }
      for(const x of [-2.56,-2.19])shaft('steel',x,2.087,side*1.59,.071,.63,'z')
      for(let j=0;j<9;j++)box('steel',-2.14+j*.143,1.14,side*2.45,.071,.7,.116).rotation.y=.36
      for(const x of [-.41,.33])for(const y of [.57,1.66])shaft('steel',x,y,side*(2.385-.05*x),.044,.048,'z',.04,6)
      for(const z of [1.21,1.79])for(const x of [-1.99,-.71,.29,.62])
        shaft('steel',x,1.95-.044*x,z*side,.044,.044,'y',.04,6)
      for(let j=0;j<3;j++)shaft('steel',-.82,2.05,side*(1.36+j*.14),.064,.57,'x')
      box('glass',2.246,.93,side*.964,.04,.207,.177)
    }
  }
  // Independent panoramic sight with recessed amber objective and second ruby aperture.
  shell('steel',1,[-1.6,1.84,2.114,1.04,1.97],[-1.09,1.86,2.204,.92,2.12],[-.16,1.83,2.15,1.01,2.08])
  shaft('recess',-.79,2.17,1.57,.411,.152,'y')
  shaft('trim',-.79,2.225,1.57,.39,.044,'y')
  const scope=deck.children.length
  box('steel',-.84,2.47,1.57,1.02,.62,.932)
  box('steel',-.79,2.48,2.046,.683,.42,.045)
  if(!far)for(const x of [-1.04,-.54])for(const y of [2.35,2.611])shaft('trim',x,y,2.074,.026,.025,'z',.024,6)
  box('steel',-.79,2.47,1.57,.89,.53,.81)
  box('recess',-.338,2.49,1.57,.034,.41,.67)
  shaft('trim',-.286,2.49,1.65,.202,.098)
  shaft('glass',-.24,2.49,1.65,.16,.037)
  shaft('heat',-.211,2.49,1.65,.108,.033)
  shaft('ink',-.19,2.51,1.67,.045,.012)
  box('armor',-.75,2.779,1.57,1.07,.087,.899)
  if(!far){
    const sight=new T.Group()
    sight.add(...deck.children.slice(scope))
    deck.add(hinge(sight,'idle','xz',-.79,1.57,.82))
    turretPumps(deck,far)
  }
  if(roof)defensePedestal(deck,far)
  else {
    shaft('steel',-.28,2.03,-1.39,.202,.29,'y')
    box('steel',-.28,2.29,-1.39,.49,.23,.52)
    box('glass',-.03,2.29,-1.39,.044,.147,.435)
  }
  shaft('steel',-1.99,1.94,0,.68,.14,'y')
  shaft('armor',-1.99,2.031,0,.605,.065,'y')
  fasteners(-1.99,2.072,0,.52,'y',12)
  if(!far){
    for(const z of [-.27,0,.27])box('steel',-1.99,2.086,z,.684,.058,.041)
    for(const z of [-.21,.21])shaft('trim',-2.58,2.06,z,.069,.26,'z')
    box('recess',-1.54,2.089,0,.131,.054,.38)
  }
  const fixed=machine(far),slide=machine(far)
  fixed.shaft('steel',.13,0,0,.733,1.84)
  fixed.shaft('recess',1.087,0,0,.674,.162)
  for(const side of [-1,1]){
    // Leave room for the full .80 m stroke. The bright piston is
    // captive to the moving yoke, not the fixed pressure housing.
    fixed.box('steel',.467,.484,side*.488,1.654,.24,.28)
    fixed.shaft('steel',.454,.662,side*.486,.129,1.608)
    slide.shaft('trim',1.564,.662,side*.486,.071,1.18)
    slide.shaft('steel',2.225,.662,side*.486,.119,.24)
    slide.box('steel',2.223,.49,side*.451,.234,.393,.18)
    if(!far)for(const x of [.07,.916,1.18])fixed.shaft('trim',x,.662,side*.486,.146,.053)
  }
  // Turned barrel sections. The brake is hollow and the ports open all
  // the way through its wall. Only the sleeve and rams ride the slide.
  for(const [a,b,r,t,tag] of [
    [.49,1.61,.575,.552,'steel'],[1.61,1.73,.591,.591,'trim'],[1.73,2.58,.581,.555,'steel'],
    [2.58,2.75,.569,.521,'steel'],[2.75,4.13,.498,.461,'steel'],[4.13,4.24,.497,.497,'recess'],
    [4.24,5.88,.46,.408,'steel'],[5.88,6.01,.459,.459,'trim'],[6.01,6.67,.432,.427,'steel'],
    [6.67,6.83,.461,.488,'steel']
  ] as const)slide.shaft(tag,(a+b)/2,0,0,r,b-a,'x',t,far?12:48)
  if(!far)for(const x of [2.98,3.96,4.44,5.69,6.48])slide.shaft('steel',x,0,0,x<4?.507:x<5?.479:.445,.064)
  slide.shaft('recess',6.835,0,0,.387,.026)
  // Interrupted liner. The side windows go all the way into the bore
  // between the baffles, including the opening behind the departing shell.
  const sector=(tag:string,x0:number,x1:number,r:number,t:number,start=0,arc=2*Math.PI)=>{
    const part=new T.LatheGeometry([new T.Vector2(r,x0),new T.Vector2(t,x0),new T.Vector2(t,x1),
      new T.Vector2(r,x1),new T.Vector2(r,x0)],Math.ceil((far?12:48)*arc/(2*Math.PI)),start,arc)
    part.rotateZ(-Math.PI/2)
    slide.group.add(Object.assign(new T.Mesh(part),{name:tag}))
  }
  for(const [a,b] of [[6.8,6.93],[7.156,7.244],[7.496,7.584],[7.81,7.99]])
    sector('recess',a,b,linerRadius,.361)
  for(const a of [1.571,4.712]){
    sector('recess',6.93,7.81,linerRadius,.359,a-1.04,2.08)
  }
  for(const [a,b] of [[6.82,6.92],[7.82,7.98],[7.98,8.02]]) {
    const profile=[new T.Vector2(.348,a),new T.Vector2(.488,a),new T.Vector2(.507,a+.03),new T.Vector2(.504,b),new T.Vector2(.348,b),new T.Vector2(.348,a)]
    const rim=new T.LatheGeometry(profile,far?12:48)
    rim.rotateZ(-Math.PI/2)
    slide.group.add(Object.assign(new T.Mesh(rim),{name:a>7.9?'trim':'steel'}))
  }
  for(const a of [-1.57,1.57]){
    const panel=new T.LatheGeometry([new T.Vector2(.358,6.91),new T.Vector2(.501,6.91),new T.Vector2(.5,7.83),new T.Vector2(.358,7.83),new T.Vector2(.358,6.91)],far?6:20,a-1.04,2.08)
    panel.rotateZ(-Math.PI/2)
    slide.group.add(Object.assign(new T.Mesh(panel),{name:'steel'}))
  }
  for(const x of [7.2,7.54]){
    for(const a of [0,Math.PI])sector('steel',x-.045,x+.045,.36,.494,a-.536,1.072)
  }
  slide.fasteners(8.024,0,0,.431,'x',12)
  if(!far)siegeWorks(fixed,slide,sector)
  return {deck,receiver:fixed.group,barrel:slide.group}
}

type Workshop=ReturnType<typeof machine>

/** The upper recoil cylinders are stationary. The evacuator, thermal
 * jacket, pressure line and reference mirror all recoil with the tube. */
function siegeWorks(fixed:Workshop,slide:Workshop,
  sector:(tag:string,x0:number,x1:number,r:number,t:number,start?:number,arc?:number)=>void) {
  function line(work:Workshop,tag:string,r:number,...points:number[][]) {
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    const mesh=new T.Mesh(new T.TubeGeometry(curve,points.length*3,r,9,false))
    mesh.name=tag
    work.group.add(mesh)
    for(const t of [.052,.948]){
      const ferrule=work.box('steel',0,0,0,4.1*r,2.68*r,2.68*r)
      ferrule.position.copy(curve.getPointAt(t))
      ferrule.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),curve.getTangentAt(t))
    }
  }
  // Split injector gate. The latch carriage travels the center
  // race as the receiver re-arms between shots.
  fixed.box('recess',.266,.727,0,1.419,.084,.372)
  for(const s of [-1,1]){
    fixed.box('steel',.238,.738,s*.196,1.364,.116,.084)
    fixed.shaft('trim',.242,.806,s*.159,.029,1.273,'x',.029,12)
    fixed.box('steel',.828,.764,s*.126,.158,.147,.229)
    const latch=fixed.box('steel',.036,.79,s*.102,.334,.126,.219)
    const stop=fixed.box('trim',.134,.852,s*.085,.056,.027,.128)
    latch.userData.machine=stop.userData.machine=[4,.458,0,0]
    const z=s*.486
    for(const [x,r,l,tag] of [[-.251,.161,.106,'steel'],[.126,.143,.037,'recess'],
      [.994,.151,.124,'steel'],[1.245,.129,.071,'steel'],[1.282,.101,.026,'rubber']] as const)
      fixed.shaft(tag,x,.662,z,r,l)
    for(const x of [.133,.986]){
      fixed.box('steel',x,.479,z,.128,.391,.316)
      fixed.shaft('steel',x,.568,s*.65,.079,.045,'z',.069,14)
      fixed.shaft('trim',x,.568,s*.688,.044,.04,'z',.043,6)
    }
    fixed.shaft('steel',.481,.631,s*.648,.046,.863)
    for(const x of [.188,.817])fixed.shaft('trim',x,.631,s*.648,.063,.059,'x',.064,12)
    line(fixed,'steel',.029,[.801,.634,s*.648],[.919,.717,s*.645],[.992,.766,s*.593],[1.079,.753,z])
    line(fixed,'rubber',.041,[-.27,.638,z],[-.277,.497,s*.639],[-.168,.424,s*.682],[.099,.448,s*.602])
    // The crown bears on the yoke before the seal reaches its stop.
    slide.shaft('steel',2.176,.662,z,.143,.117)
    slide.shaft('trim',2.31,.662,z,.125,.032)
    slide.shaft('recess',2.35,.662,z,.093,.035)
    slide.shaft('steel',2.377,.662,z,.056,.034,'x',.047,8)
    slide.shell('steel',s,[2.11,.262,.749,.28,.541],[2.311,.248,.753,.262,.552],[2.478,.271,.432,.249,.437])
    slide.shaft('steel',2.234,.494,s*.55,.077,.063,'z',.074,20)
    slide.shaft('trim',2.234,.494,s*.592,.048,.041,'z',.04,6)
  }
  // Pressure vessel around the bore. Two high shoulders with an
  // exposed center seam keep a clear sightline to the reference head.
  slide.shaft('steel',3.045,0,0,.504,.397,'x',.619,48)
  slide.shaft('steel',3.574,0,0,.619,.665,'x',.601,48)
  slide.shaft('steel',4.003,0,0,.601,.199,'x',.47,48)
  for(const [a,b,r] of [[3.197,3.278,.634],[3.88,3.924,.623],[4.203,4.278,.52],[5.84,5.901,.47]])
    sector('steel',a,b,r-.045,r)
  for(const s of [-1,1]) {
    const angle=s>0?0:Math.PI
    sector('armor',3.301,3.849,.588,.636,angle-1.273,2.546)
    for(const [a,b,r,q] of [[4.266,4.968,.498,.469],[4.993,5.845,.473,.45],[6.041,6.616,.455,.453]]){
      // A tapered two-piece blanket reaches the carrier rings at
      // each end. The clamps break at the horizontal split line.
      const outer=new T.LatheGeometry([
        new T.Vector2(r-.042,a),new T.Vector2(r-.014,a),new T.Vector2(r,a+.034),
        new T.Vector2(q,b-.024),new T.Vector2(q-.013,b),new T.Vector2(q-.043,b),
        new T.Vector2(r-.042,a)
      ],24,angle-1.478,2.956).rotateZ(-Math.PI/2)
      const shell=new T.Mesh(outer)
      shell.name='steel'
      slide.group.add(shell)
      slide.box('steel',(a+b)*.5,.023,s*(r+q)*.493,b-a-.044,.059,.056)
      for(const x of [a+.117,b-.115]){
        const z=(r+(q-r)*(x-a)/(b-a))*s
        slide.box('recess',x,.023,z,.084,.128,.069)
        slide.shaft('trim',x,.083,z,.022,.083,'y',.022,8)
        slide.shaft('steel',x,-.027,z,.028,.061,'y',.027,6)
      }
    }
    // The windowed brake uses separate lips on its three jets.
    for(const x of [6.966,7.263,7.612]) {
      for(const d of [-1,1]) {
        sector('steel',x,x+.151,.488,.516,angle+d*.64-.092,.184)
        const y=d*.317, z=s*.408
        slide.shaft('trim',x+.076,y,z,.021,.043,'z',.02,6)
      }
    }
  }
  // Solenoid, return hose and clamps on the evacuator.
  slide.shaft('steel',3.512,.507,.374,.091,.493)
  for(const x of [3.326,3.685]){
    slide.shaft('trim',x,.507,.374,.108,.042)
    slide.box('steel',x,.452,.374,.074,.136,.194)
  }
  line(slide,'steel',.033,[3.71,.493,.389],[3.884,.492,.416],[4.18,.42,.405],
    [4.323,.311,.418],[4.409,.187,.453])
  line(slide,'rubber',.042,[2.25,.523,.491],[2.45,.505,.528],
    [2.72,.478,.47],[3.146,.491,.416],[3.32,.507,.375])
  // Rear-facing optical head, clamped to the muzzle reference band.
  slide.box('steel',6.191,.447,-.127,.396,.142,.302)
  slide.shell('steel',-1,[5.942,.478,.711,.01,.234],[6.213,.453,.728,.008,.263],[6.431,.449,.537,.02,.196])
  slide.shaft('recess',5.932,.603,-.127,.104,.059)
  slide.shaft('trim',5.899,.603,-.127,.089,.042)
  slide.shaft('glass',5.869,.603,-.127,.068,.032)
  slide.box('armor',6.079,.722,-.127,.28,.033,.261)
  for(const x of [6.016,6.154])slide.shaft('steel',x,.746,-.127,.019,.016,'y',.019,6)
}

// The air director occupies the port cheek, opposite the sight. A short
// cantilever gives the outer half of the sky a clear line past the cheek.
export const matriarchRoof = [-1.37,2.641,-2.296] as const
function defensePedestal(deck:T.Group,far:boolean){
  const {group,shell,shaft,fasteners}=machine(far)
  const [x,h,z]=matriarchRoof
  shell('steel',-1,[x-.944,1.361,h-.343,1.165,2.138],[x-.156,1.166,h-.146,1.15,2.764],
    [x+.443,1.264,h-.186,1.125,2.618],[x+.841,1.461,h-.443,1.144,2.318])
  shaft('recess',x,h-.177,z,.683,.289,'y',.608)
  shaft('armor',x,h-.095,z,.65,.091,'y')
  shaft('trim',x,h-.027,z,.554,.071,'y')
  fasteners(x,h-.035,z,.609,'y',16)
  deck.add(group)
}

// Separate fork halves leave the centre open for a diving barrel or
// the bottom row of a missile rack. Dimensions are in design metres.
export function matriarchFork(far:boolean,chin:boolean,rack:boolean){
  const {group,shell,shaft,box,fasteners}=machine(far)
  const width=chin?(rack?.467:.307):.503
  const h=chin?.681:.741
  shaft('steel',0,.065,0,.537,.138,'y',.46)
  shaft('recess',0,.146,0,.473,.073,'y')
  for(const s of [-1,1]){
    shell('steel',s,[-.45,.095,.253,.12,width+.051],[-.137,.08,.417,.174,width+.172],[.292,.095,.212,.14,width+.131])
    shell('armor',s,[-.328,.177,.436,width,width+.091],[-.052,.149,h+.14,width,width+.194],
      [.24,.171,h+.178,width,width+.199],[.416,h-.134,h+.065,width,width+.134])
    shaft('recess',.151,h,s*(width+.049),.211,.394,'z')
    shaft('steel',.151,h,s*(width+.214),.17,.122,'z')
    shaft('trim',.151,h,s*(width+.279),.089,.027,'z')
    fasteners(.151,h,s*(width+.281),.131,'z',6)
    if(!far){
      box('steel',-.121,.31,s*(width+.193),.174,.113,.054)
      shaft('trim',-.116,.197,s*(width+.212),.044,.17,'y')
      shaft('recess',.388,h-.046,s*(width+.118),.095,.116)
      shaft('glass',.451,h-.046,s*(width+.118),.068,.023)
    }
  }
  if(chin)group.rotation.x=Math.PI
  return group
}

// Short primary guns and launchers share the hip ring with the siege
// carriage. Twin magazine shoulders straddle the full elevation well.
export function matriarchMantle(far:boolean,rack:boolean,roof:boolean){
  const {group,shell,shaft,box,fasteners}=machine(far)
  const inner=rack?1.026:.968
  if(!far)turretPumps(group,far)
  shaft('steel',0,.077,0,2.048,.175,'y')
  shaft('trim',0,.159,0,1.914,.072,'y')
  shell('steel',1,[-3.064,.642,1.746,-.84,.84],[-2.39,.324,1.965,-1.514,1.514],[-1.636,.144,1.514,-1.68,1.68])
  shell('armor',1,[-2.943,1.611,1.907,-.954,.954],[-2.4,1.694,2.077,-1.29,1.29],[-1.863,1.521,1.912,-1.265,1.265])
  if(roof)defensePedestal(group,far)
  shaft('recess',-2.421,2.024,0,.548,.13,'y')
  shaft('armor',-2.421,2.099,0,.469,.064,'y')
  fasteners(-2.421,2.136,0,.417,'y',12)
  box('steel',-2.438,2.154,0,.437,.086,.134)
  for(const s of [-1,1]){
    shell('steel',s,[-2.486,.314,1.244,.86,1.695],[-.416,.114,1.499,inner,2.102],[1.88,.392,.948,inner,1.68])
    shell('armor',s,[-2.947,.772,1.634,1.026,1.41],[-2.334,.489,2.013,inner,1.911],
      [-1.243,.343,2.18,inner,2.217],[-.476,.316,2.111,inner,2.127])
    shell('team',s,[-.454,.392,2.1,inner,2.128],[.253,.498,2.012,inner,2.052])
    shell('armor',s,[.276,.504,2.018,inner,2.04],[.954,.491,1.919,inner,1.892],[1.82,.613,1.36,inner,1.725],[2.114,.734,1.048,inner,1.466])
    shaft('steel',.377,1.629,s*inner,.441,.584,'z')
    shaft('recess',.377,1.629,s*1.934,.514,.22,'z')
    shaft('steel',.377,1.629,s*2.043,.443,.156,'z')
    shaft('trim',.377,1.629,s*2.125,.224,.043,'z')
    fasteners(.377,1.629,s*2.134,.342,'z',12)
    shell('steel',s,[-2.45,1.915,2.173,1.155,1.745],[-1.26,2.041,2.246,1.113,1.964],[-.724,2.034,2.14,1.18,1.886])
    box('recess',-1.532,2.211,s*1.531,.887,.1,.534)
    shell('steel',s,[1.091,1.337,1.855,1.233,1.771],[1.747,1.161,1.733,1.196,1.688])
    box('recess',1.751,1.528,s*1.435,.063,.266,.395)
    box('glass',1.787,1.546,s*1.435,.024,.129,.301)
    if(!far){
      for(let i=0;i<7;i++){
        const vane=box('steel',-1.895+i*.12,2.277,s*1.531,.109,.067,.49)
        hinge(vane,'load','xy',-.047,0,.96)
      }
      for(const z of [1.158,1.919])shaft('trim',-1.455,2.232,s*z,.038,1.038)
      box('steel',-1.218,1.235,s*2.139,1.018,.838,.183)
      box('recess',-1.219,1.235,s*2.238,.906,.69,.054)
      for(let i=0;i<4;i++)box('steel',-1.224,.984+i*.17,s*2.274,.83,.12,.076).rotation.x=s*.34
      for(const z of [.284,.688])shaft('steel',-3.063,1.212,s*z,.166,.147)
      shaft('trim',-1.114,.467,s*2.019,.082,1.184)
      for(const x of [-1.711,-1.024,-.454])box('steel',x,.457,s*2.031,.114,.233,.224)
    }
  }
  return group
}
