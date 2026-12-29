// Matriarch. All castings in design metres. The fixed tub spans the four
// hip journals. The gun rotates on the circular race above their swept volume.
import * as T from 'three'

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
        box('steel',0,3.21+j*.114,side*2.49,1.36,.052,.14).rotation.x=side*.38
        box('steel',-3.18,3.27,side*(.74+j*.14),.14,.45,.067).rotation.y=.3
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
    shell('steel',1,[2.4,2.69,3.56,.62,1.64],[3.83,2.9,3.52,.87,1.6],[4.09,3.02,3.35,.91,1.56])
    shaft('steel',3.72,2.95,1.28,.41,.2,'y')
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

// Relative to the turntable. The cheek boxes stay stationary in elevation,
// giving the recoil rails an unobstructed path even when tracking downhill.
export function matriarchTurret(far:boolean,roof:boolean) {
  const {group:deck,shell,shaft,box,fasteners}=machine(far)
  shaft('recess',0,.07,0,2.035,.148,'y')
  shaft('steel',0,.216,0,2.145,.184,'y',2.21)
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
    shaft('recess',.79,1.29,side*.93,.51,.48,'z')
    shaft('steel',.79,1.29,side*.737,.433,.21,'z')
    box('recess',-1.57,1.14,side*2.335,1.38,.83,.17)
    box('steel',-2.67,1.88,side*1.31,.54,.46,.71)
    shaft('recess',-2.65,2.2,side*1.34,.139,.23,'y')
    shaft('steel',-2.65,2.87,side*1.34,.036,1.22,'y',.014,8)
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
  shaft('steel',-.28,2.03,-1.39,.202,.29,'y')
  box('steel',-.28,2.29,-1.39,.49,.23,.52)
  box('glass',-.03,2.29,-1.39,.044,.147,.435)
  shaft('steel',-1.99,1.94,0,.68,.14,'y')
  if(roof)shaft('steel',-1.99,2.09,0,.52,.24,'y')
  else {
    shaft('armor',-1.99,2.031,0,.605,.065,'y')
    fasteners(-1.99,2.072,0,.52,'y',12)
    if(!far){
      for(const z of [-.27,0,.27])box('steel',-1.99,2.086,z,.684,.058,.041)
      for(const z of [-.21,.21])shaft('trim',-2.58,2.06,z,.069,.26,'z')
      box('recess',-1.54,2.089,0,.131,.054,.38)
    }
  }
  const fixed=machine(far),slide=machine(far)
  fixed.shaft('steel',.13,0,0,.733,1.84)
  fixed.shaft('recess',1.087,0,0,.674,.162)
  for(const side of [-1,1]){
    fixed.box('steel',.69,.484,side*.488,2.1,.24,.28)
    fixed.shaft('steel',.67,.662,side*.486,.129,2.04)
    fixed.shaft('trim',1.97,.662,side*.486,.071,.65)
    slide.shaft('steel',2.225,.662,side*.486,.119,.24)
    slide.box('steel',2.223,.49,side*.451,.234,.393,.18)
    if(!far)for(const x of [.07,1.16,1.56])fixed.shaft('trim',x,.662,side*.486,.146,.053)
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
    sector('recess',a,b,.339,.361)
  for(const a of [1.571,4.712]){
    sector('recess',6.93,7.81,.339,.359,a-1.04,2.08)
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
  return {deck,receiver:fixed.group,barrel:slide.group}
}
