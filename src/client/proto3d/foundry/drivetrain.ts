import { lanceLegs } from './lanceLegs.ts'
import { warlordLegs } from './warlordLegs.ts'
import {rallyGear} from './rally.ts'
import { shoeAt, trackRadius, type Drive } from './rolling.ts'
import { heavyLegs, rockerFoot } from './heavywalker.ts'
import { walkers, bipeds } from './walkers.ts'
import { carriage, wheelStops } from './chassis.ts'
// Local axes are nose, elevation and starboard. All dimensions in hull lengths.
import * as T from 'three';

export function runningGear(drive: string, seed: number, far: boolean, variant = '', longitudinalScale=1): T.Group {
  if(variant==='scout' && drive==='wheels')return rallyGear(far,longitudinalScale)
  if(drive==='legs'&&variant==='lance')return lanceLegs(far)
  if(drive==='legs'&&variant==='warlord')return warlordLegs(far)
  if(drive==='legs'&&variant==='titan')return heavyLegs(far)
  const root = new T.Group();
  const cube = new T.BoxGeometry();
  const cyl = new T.CylinderGeometry(1, 1, 1, far ? 8 : 20);
  // Forged shoes on the capital chassis. The stepped grouser and two
  // replaceable pads share one animated link, including on the return arc.
  const heavy=!far && (drive==='megatracks'||variant==='colossus'||variant==='bastion'||variant==='juggernaut');
  const shoe=heavy ? new T.ExtrudeGeometry(new T.Shape([
    [-.46,-.19],[-.38,-.34],[-.17,-.34],[-.12,-.50],[.12,-.50],
    [.19,-.34],[.4,-.34],[.46,-.15],[.41,.29],[-.37,.29],
  ].map(([x,y])=>new T.Vector2(x,y))),{depth:1,bevelEnabled:false}).translate(0,0,-.5) : cube;
  const boss=heavy ? new T.CylinderGeometry(1,1,1,8) : cyl;
  const cap=new T.CylinderGeometry(1,1,1,far?6:10)
  const nut=new T.CylinderGeometry(1,1,1,6)
  // Lathed flanges and dished covers share a section across each truck.
  // Local radius and depth are fractions of the underlying road wheel.
  const flange=new T.LatheGeometry([[.46,-.01],[.65,.085],[.79,.134],[.89,.1],[.924,-.056]]
    .reverse().map(([r,w])=>new T.Vector2(r,w)),heavy?24:18)
  const bell=new T.LatheGeometry([[.05,.247],[.34,.247],[.436,.166],[.453,.033],[.53,.011],[.547,-.08]]
    .reverse().map(([r,w])=>new T.Vector2(r,w)),heavy?18:14)
  let motion:Drive|undefined
  // Radius zero tags the sprung frame. A nonzero span blends each arm
  // from full load at its inboard pivot to the fixed outboard knuckle.
  const sprung: Drive = [0,0,0,1]
  function part(parent: T.Group, g: T.BufferGeometry, tag: string, x: number, y: number, z: number, a: number, b: number, c: number) {
    const m = new T.Mesh(g);
    m.name = tag;
    if(motion&&!far)m.userData.drive=motion;
    m.position.set(x,y,z);
    m.scale.set(a,b,c);
    parent.add(m);
    return m;
  }
  function pin(p:T.Group,x:number,y:number,z:number,r:number,width:number,tag:string) {
    const m=part(p,cyl,tag,x,y,z,r,width,r);
    m.rotation.x=Math.PI/2;
  }
  function link(p:T.Group,a:number[],b:number[],w:number,h:number,tag:string,rod=false) {
    const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const m=part(p,rod?cyl:cube,tag,a[0]+v.x/2,a[1]+v.y/2,a[2]+v.z/2,w,v.length(),h);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
  }
  // Tapered shin and thigh shells are aligned to the actual paired joints.
  function gaiter(parent:T.Group,a:number[],b:number[],w:number,d:number,tag:string,band=false){
    const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const cross=[[-.38,-.43],[-.49,-.27],[-.49,.29],[-.31,.49],[.34,.49],[.5,.23],[.5,-.26],[.36,-.43]]
    const vertices:number[]=[],indices:number[]=[],paint:number[]=[]
    // Divide the tapered casting itself at the paint boundary. The band
    // shares its edges with both adjoining faces, including the chamfers.
    const rows=[[-.5,.7,0],[-.32,1.07,.025],[.24,.94,0],[.5,.54,-.075]]
    if(band)rows.splice(2,0,...[.14,.33].map(t=>[-.32+.56*t,1.07-.13*t,.025*(1-t)]))
    for(const [i,[y,k,offset]] of rows.entries()){
      for(const [x,z] of cross)vertices.push(x*k+offset,y,z*k)
      if(i)for(let j=0;j<8;j++){
        const u=i*8+j,t=i*8+(j+1)%8
        const faces=band&&i===3?paint:indices
        faces.push(u-8,t-8,t,u-8,t,u)
      }
    }
    const last=(rows.length-1)*8
    for(let i=1;i<7;i++)indices.push(0,i+1,i,last,last+i,last+i+1)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setIndex(indices)
    const g=geo.toNonIndexed();g.computeVertexNormals()
    const m=part(parent,g,tag,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,w,v.length(),d)
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
    if(band){
      geo.setIndex(paint)
      const stripe=geo.toNonIndexed()
      stripe.computeVertexNormals()
      part(parent,stripe,'team',m.position.x,m.position.y,m.position.z,w,m.scale.y,d).quaternion.copy(m.quaternion)
    }
  }
  // Horizontal cuts through a swept shield, expressed in the hinge plane.
  // The broad cap overhangs the exposed actuator and narrows at the ankle.
  type Cut=[y:number,rear:number,lip:number,mid:number,radius:number]
  function shield(parent:T.Group,tag:string,rows:Cut[],outward=0){
    const vertices:number[]=[],indices:number[]=[]
    const n=far?4:8
    for(const [i,[y,a,b,c,w]] of rows.entries()){
      const d=Math.min(w*.37,(b-a)*.23)
      const ring=far?[[a,-w],[a,w],[b,w],[b,-w]]:
        [[a,d-w],[a,w-d],[a+d,w],[b-d,w],[b,w-d],[b,d-w],[b-d,-w],[a+d,-w]]
      for(const [j,[u,l]] of ring.entries()){
        if(outward)vertices.push(c+l,y,u*outward)
        else vertices.push(u,y,c+l)
        if(i){
          const p=i*n+j,q=i*n+(j+1)%n
          indices.push(p-n,q-n,q,p-n,q,p)
        }
      }
      if(!i||i===rows.length-1)for(let j=1;j<n-1;j++){
        const k=i*n
        if(i)indices.push(k,k+j,k+j+1)
        else indices.push(0,j+1,j)
      }
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.setIndex(outward===1?indices.reverse():indices)
    const g=geometry.toNonIndexed()
    g.computeVertexNormals()
    part(parent,g,tag,0,0,0,1,1,1)
  }
  const wheeled=drive==='wheels';
  const ground=!['rotor','jet','hover','legs','spider'].includes(drive);
  if(ground&&variant!=='aegis'&&variant!=='carriage'&&variant!=='centipede'){
    motion=sprung
    // Load-bearing tub with sloping lower sides, a kick-up at either end and a
    // continuous sill behind each wheel well. The deck sits inside the hull.
    const sections=[
      [-.462,.038,-.032,.241],[-.38,.057,-.089,.291],
      [.343,.057,-.089,.291],[.46,.038,-.022,.214],
    ];
    const v:number[]=[],indices:number[]=[];
    sections.forEach(([x,top,bottom,w],i)=>{
      for(const [y,z] of [[top,w],[bottom+.027,w],[bottom,w-.069],
        [bottom,.069-w],[bottom+.027,-w],[top,-w]])v.push(x,y,z);
      if(!i)return;
      for(let j=0;j<6;j++){
        const a=i*6+j,b=i*6+(j+1)%6;
        indices.push(a-6,b-6,a,b-6,b,a);
      }
    });
    for(let j=1;j<5;j++)indices.push(0,j+1,j,18,18+j,19+j);
    const tub=new T.BufferGeometry();
    tub.setAttribute('position',new T.Float32BufferAttribute(v,3));
    tub.setIndex(indices);
    const facets=tub.toNonIndexed();
    facets.computeVertexNormals();
    const open=carriage(variant,drive).length>1||wheeled||drive==='halftrack'
    const l=open?.66:variant==='riot'?.81:.92, w=open?.592:.837
    part(root,facets,'steel',0,0,0,l,1,w)
    part(root,cube,'recess',0,-.087,0,.688*l,.019,.38*w)
    if(!far && ['crab','juggernaut','colossus','siegeplat','goliath','leviathan','titan'].includes(variant)){
      // Recessed transmission sump between two sacrificial skids. Keep
      // the drain and fasteners above the skids even under compression.
      for(const side of [-1,1]){
        part(root,cube,'steel',0,-.101,side*.161*w,.657*l,.023,.038*w)
        for(const x of [-.33,.33]){
          part(root,cube,'trim',x*l,-.099,side*.161*w,.039*l,.017,.033*w).rotation.z=Math.sign(x)*.41
        }
      }
      for(const x of [-.242,-.053,.171]){
        const length=x<-.2?.141:x>0?.248:.212
        part(root,cube,'armor',x*l,-.097,0,length*l,.011,.253*w)
        for(const end of [-1,1])for(const side of [-1,1])
          part(root,boss,'trim',(x+end*(length/2-.017))*l,-.104,side*.099*w,.006,.005,.006)
      }
      part(root,cyl,'recess',-.06*l,-.103,0,.049,.005,.049)
      part(root,boss,'steel',-.06*l,-.106,0,.035,.006,.035)
    }
    for(const sign of [-1,1]){
      part(root,cube,'recess',0,-.004,sign*.264*w,.814*l,.108,.072)
      part(root,cube,'steel',0,.033,sign*.296*w,.858*l,.043,.08)
      part(root,cube,'armor',sign*.415*l,-.046,0,.101*l,.024,.411*w).rotation.z=sign*.525
    }
  }
  motion=undefined
  // A hollow rounded shoulder leaves a recessed wheel centre and a visible bead.
  function tireProfile(){
    const profile=[[.063,-.062],[.081,-.062],[.095,-.051],[.098,-.036],
      [.098,.036],[.095,.051],[.081,.062],[.063,.062],[.063,-.062]];
    return new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),24).rotateX(Math.PI/2);
  }
  const tire=(wheeled||drive==="halftrack")&&!far?tireProfile():null;
  // Build wheels and bogies in suspension units, then map their local X
  // back to the hull. The train is much longer than a single suspension.
  const ratio=longitudinalScale
  const suspension=new T.Group()
  suspension.scale.x=1/ratio
  root.add(suspension)
  function roadWheel(x:number,y:number,s:number){
    const z=s*.419;
    // Lower wishbone, upper link and a telescopic shock behind the knuckle.
    motion=[.24,.354,0,1]
    pin(suspension,x,y,s*.312,.029,.155,'steel');
    for(const dir of [-1,1]){
      link(suspension,[x+dir*.065,-.054,s*.244],[x,y-.015,s*.357],.029,.024,'steel');
      if(!far)link(suspension,[x+dir*.05,.017,s*.298],[x,y+.029,s*.357],.019,.022,'armor');
    }
    const dir=x>0?-1:1;
    motion=[.33,.364,0,1]
    link(suspension,[x+dir*.077,.041,s*.33],[x,y,s*.364],.016,.016,'trim',true);
    if(!far){
      link(suspension,[x+dir*.077,.04,s*.33],[x+dir*.029,-.033,s*.35],.022,.022,'recess',true);
      pin(suspension,x+dir*.077,.032,s*.342,.026,.045,'steel');
      part(suspension,cube,'recess',x,y,s*.352,.056,.084,.033);
    }
    motion=undefined
    // Formed steel mudguard follows the tyre with clearance at full droop.
    part(suspension,cube,'steel',x,.049,z,.135,.018,.142);
    for(const side of [-1,1]){
      const guard=part(suspension,cube,'armor',x+side*.088,.032,z,.06,.015,variant==='centipede'?.112:.141);
      guard.rotation.z=-side*.69;
    }
    motion=[x,y,.104,z]
    wheelHub(suspension,x,y,z,s)
    motion=undefined
  }
  const armoredAxle = (variant==='carriage' || variant==='aegis') && drive==='halftrack'
  function wheelHub(hub:T.Group,x:number,y:number,z:number,s:number){
    if(!tire){
      pin(hub,x,y,z,.104,.121,'rubber');
      pin(hub,x,y,z+s*.06,.064,.013,'steel');
      pin(hub,x,y,z+s*.071,.032,.017,'armor');
      return;
    }
    part(hub,tire,'rubber',x,y,z,1,1,1);
    for(let j=0;j<22;j++)for(const flank of [-1,1]){
      const angle=(j+flank*.14)*Math.PI/11;
      const tread=part(hub,cube,'rubber',x+.099*Math.cos(angle),y+.099*Math.sin(angle),
        z+flank*.029,.011,.019,.058);
      tread.rotation.set(flank*.31,0,angle,'ZXY');
    }
    if(armoredAxle){
      const rim=new T.TorusGeometry(.076,.0024,4,28)
      part(hub,rim,'rubber',x,y,z+s*.062,1,1,1)
      for(let i=0;i<22;i++){
        const a=i*Math.PI/11
        const lug=part(hub,cube,'rubber',x+.092*Math.cos(a),y+.092*Math.sin(a),z+s*.054,.018,.016,.015)
        lug.rotation.set(.29,s*.43,a,'ZXY')
        if(i%2) continue
        part(hub,cube,'steel',x+.048*Math.cos(a),y+.048*Math.sin(a),z+s*.066,.021,.011,.008).rotation.z=a+.17
      }
      pin(hub,x,y,z+s*.074,.045,.006,'steel')
      pin(hub,x,y,z+s*.079,.033,.006,'recess')
      for(let i=0;i<10;i++){
        const a=i*.2*Math.PI
        pin(hub,x+.039*Math.cos(a),y+.039*Math.sin(a),z+s*.08,.003,.008,'trim')
      }
    }
    pin(hub,x,y,z,.065,.118,'steel');
    pin(hub,x,y,z+s*.06,.058,.008,'recess');
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4,u=Math.cos(a),v=Math.sin(a);
      part(hub,cube,j===0?'trim':'steel',x+u*.043,y+v*.043,z+s*.064,.033,.014,.009).rotation.z=a;
      part(hub,cube,'trim',x+u*.024,y+v*.024,z+s*.077,.007,.007,.008).rotation.z=a;
    }
    pin(hub,x,y,z+s*.067,.032,.015,'armor');
    // Bead lock counterbore and reduction hub with a service cap.
    pin(hub,x,y,z+s*.076,.018,.013,'steel');
    part(hub,new T.TorusGeometry(.062,.0028,4,24),armoredAxle?'steel':'armor',x,y,z+s*.063,1,1,1)
    for(let j=0;j<8;j++){
      const a=(j+.5)*Math.PI/4
      part(hub,cube,j===0?'brass':'steel',x+Math.cos(a)*.061,y+Math.sin(a)*.061,z+s*.066,.006,.005,j===0?.013:.005).rotation.z=a
    }
    pin(hub,x,y,z+s*.083,.011,.005,'trim');
  }
  for (const side of [-1,1]) {
    const s=side;
    if (drive==='rotor') {
      // Outboard gearboxes keep the disc clear of the centreline station.
      const x=-.086,z=s*.492
      link(root,[x-.054,.115,s*.188],[x,.158,z],.147,.08,'armor')
      part(root,cyl,'steel',x,.142,z,.079,.156,.079)
      part(root,cyl,'armor',x,.137,z,.085,.085,.085)
      part(root,cyl,'recess',x,.068,z,.069,.025,.069)
      if(!far) {
        part(root,cyl,'team',x,.108,z,.086,.013,.086)
        for(let i=0;i<12;i++) {
          const a=i*Math.PI/6
          part(root,cube,'recess',x+.084*Math.cos(a),.147,z+.084*Math.sin(a),.008,.036,.01).rotation.y=-a
        }
      }
      part(root,cyl,'armor',x,.216,z,.061,.062,.061)
      part(root,cyl,'recess',x,.26,z,.026,.079,.026)
      const rotor=new T.Group()
      rotor.name='rotor'
      rotor.position.set(x,.303,z)
      rotor.rotation.y=s*.32
      root.add(rotor)
      part(rotor,cyl,'steel',0,0,0,.044,.033,.044)
      part(rotor,cyl,'team',0,.022,0,.026,.018,.026)
      const span=variant==='heavyheli'?1.31:variant==='gunship'?1.23:1.16
      if(variant==='gunship'||variant==='bomberhull'){
        // The duct remains fixed. Only the inner blade carrier follows the rotor rig.
        const radius=.269*span+.018
        const section=[[radius,-.028],[radius+.021,-.025],[radius+.032,.009],
          [radius+.027,.023],[radius+.011,.029],[radius,.021],[radius,-.028]]
        const duct=new T.LatheGeometry(section.map(([r,h])=>new T.Vector2(r,h)),far?16:44)
        part(root,duct,'armor',x,.303,z,1,1,1)
        if(!far) {
          for(let i=0;i<5;i++){
            const a=i*Math.PI*2/5
            const ux=Math.cos(a),uz=Math.sin(a)
            link(root,[x+.054*ux,.195,z+.054*uz],[x+(radius+.011)*ux,.284,z+(radius+.011)*uz],.018,.014,'steel')
          }
          for(const dir of [-1,1]){
            const edge=new T.LatheGeometry([[radius+.01,.024],[radius+.03,.025],[radius+.035,.008],[radius+.031,-.017],[radius+.017,-.024]].map(([r,h])=>new T.Vector2(r,h)),6,dir*1.57-.21,.42)
            part(root,edge,'team',x,.303,z,1,1,1)
          }
        }else{
          for(const dir of [-1,1])link(root,[x,.194,z],[x+radius*dir,.284,z],.027,.027,'steel')
        }
      }
      const count=3+Math.abs(seed%2)
      for(let i=0;i<count;i++) {
        const blade=new T.Group()
        blade.rotation.y=2*Math.PI*i/count
        blade.scale.set(span,1,1.08)
        rotor.add(blade)
        part(blade,cube,'trim',.05,0,0,.053,.013,.017)
        const foil=part(blade,cube,'recess',.163,0,s*.009,.21,.009,.038)
        foil.rotation.set(s*.135,0,0)
        foil.rotation.y=-s*.09
        if(!far) {
          part(blade,cube,'team',.244,0,s*.016,.023,.01,.039).rotation.copy(foil.rotation)
          part(blade,cube,'trim',.264,0,s*.018,.01,.011,.038).rotation.copy(foil.rotation)
        }
      }
      continue
    }
    if (drive==='jet'||drive==='hover') {
      const jet=drive==='jet'
      if(!jet&&variant==='saucer'){
        // Ventral thrusters support the forward vanes and define hover clearance.
        part(root,cyl,'steel',.042,-.079,s*.095,.078,.09,.078)
        part(root,cyl,'recess',.042,-.128,s*.095,.065,.014,.065)
        part(root,cyl,'heat',.042,-.139,s*.095,.047,.009,.047)
        continue
      }
      if(!jet&&['carrier','dreadnought'].includes(variant))continue
      for(const x of jet?[-.27]:[-.251,.251]) {
        const engine=new T.Group()
        const z=s*(jet?.307:variant==="saucer"?.246:.353)
        engine.position.set(x,jet?.06:-.018,z)
        engine.rotation.z=jet?Math.PI/2:Math.PI
        root.add(engine)
        if(jet) link(root,[x,.116,s*.154],[x,.083,z],.176,.111,'steel')
        else link(root,[x*.49,.063,s*.096],[x,.026,z],.102,.066,'steel')
        for(const [y,r,h,tag] of [[-.014,.091,.197,'armor'],[.061,.096,.025,'team'],[.094,.092,.03,'steel'],[.117,.084,.018,'recess'],[.13,.073,.014,'heat'],[.138,.049,.008,'recess']] as const)
          part(engine,cyl,tag,0,y,0,r,h,r)
        if(far)continue
        part(engine,cyl,'trim',0,.146,0,.027,.02,.027)
        if(jet) {
          part(engine,cyl,'steel',0,-.117,0,.087,.018,.087)
          part(engine,cyl,'recess',0,-.129,0,.071,.007,.071)
          part(engine,cyl,'trim',0,-.137,0,.031,.024,.031)
        }
        for(let i=0;i<14;i++){
          const a=i*Math.PI/7, u=Math.cos(a),v=Math.sin(a)
          part(engine,cube,'steel',.084*u,.124,.084*v,.01,.054,.029).rotation.y=-a
          if(jet)part(engine,cube,'steel',.05*u,-.133,.05*v,.039,.007,.01).rotation.y=.33-a
        }
      }
      continue
    }
    const titan=/^(titan|monolith|lance|arachne|citadel)$/.test(variant);
    const heavy=titan||/^(warlord|goliath|broodmother|leviathan|centipede|bastion|colossus|juggernaut)$/.test(variant);
    if(drive==='spider'){
      const {clearance,stations}=walkers[variant]??walkers.striker
      const crab=variant==='crab', swarm=variant==='broodmother', tower=variant==='arachne'
      const battering=variant==='striker', siege=variant==='scorpion'
      const first=stations[0][0],last=stations[stations.length-1][0]
      part(root,cube,'recess',(first+last)*.5,.022,s*.231,last-first+.081,.11,.129)
      for(const x of [first,last])part(root,cube,'steel',x,.031,s*.126,.127,.111,.271)
      if(swarm){
        // Rails below the three lateral pressure vessels carry the hips.
        link(root,[first,.045,s*.426],[last,.045,s*.426],.081,.077,'steel')
      } else if(siege){
        // A pair of compressed dampers on either side of the rear power unit.
        gaiter(root,[-.167,.076,s*.241],[-.372,.206,s*.343],.122,.121,'armor')
        link(root,[-.287,.162,s*.315],[-.47,.252,s*.453],.046,.046,'steel',true)
        link(root,[-.439,.237,s*.434],[-.508,.269,s*.479],.031,.031,'trim',true)
      }else if(battering){
        gaiter(root,[-.273,.091,s*.293],[.22,.091,s*.295],.139,.174,'armor')
        for(let i=0;i<4;i++)part(root,cube,'steel',-.161+i*.085,.141,s*.345,.044,.039,.094).rotation.z=.33
      }else if(crab){
        gaiter(root,[-.152,.066,s*.35],[.192,.109,s*.41],.151,.229,'armor')
        gaiter(root,[-.113,.071,s*.463],[.125,.073,s*.477],.114,.082,'team')
      }else if(tower) {
        for(const dir of [-1,1]) {
          gaiter(root,[dir*.026,.108,s*.199],[dir*.24,.201,s*.438],.171,.151,'armor')
          part(root,cyl,'steel',dir*.208,.238,s*.417,.08,.065,.08)
          part(root,cyl,'recess',dir*.208,.272,s*.417,.064,.011,.064)
          part(root,cyl,'team',dir*.208,.282,s*.417,.042,.015,.042)
        }
      }else if(variant==='arachnid'){
        gaiter(root,[-.122,.071,s*.199],[-.43,.102,s*.37],.112,.127,'armor')
        link(root,[-.243,.083,s*.306],[-.473,.106,s*.393],.036,.036,'steel',true)
      }
      for(const [i,[x,span,angle,rise,kneeSpan,reach,w]] of stations.entries()){
        const outer=i===0||i===stations.length-1
        const fork=crab&&i===stations.length-1
        const massive=swarm||battering||tower||fork||siege&&i===0
        const p=new T.Group()
        p.name='limb'
        p.position.set(x,0,s*span)
        p.rotation.y=s*angle
        root.add(p)
        const hip=[0,.041,0],knee=[0,rise,s*kneeSpan],foot=[0,-clearance+w*.45,s*reach]
        const inset=(a:number[],b:number[],f:number,dx=0,dy=0,dz=0)=>
          a.map((v,j)=>v+(b[j]-v)*f+(j===0?dx:j===1?dy:s*dz))
        const upper=(f:number,h=0,dx=0)=>inset(hip,knee,f,dx,h)
        const lower=(f:number,z=0,x=0)=>inset(knee,foot,f,x,0,z)
        // A transverse truss seats a vertical slewing ring at every limb.
        link(root,[x*.83,.096,s*.129],[x,.054,s*span],w*1.38,w*1.18,'armor')
        part(p,cyl,'recess',0,.046,0,w*.871,w*1.36,w*.871)
        part(p,cyl,'steel',0,.046+w*.651,0,w*.786,w*.32,w*.786)
        part(p,cyl,'team',0,.046+w*.823,0,w*.359,w*.12,w*.359)
        link(p,hip,knee,w*.82,w*.87,'recess')
        const broad=swarm?1.673:battering?1.827:tower?1.397:fork?1.495:1.225
        gaiter(p,upper(.064,.022),upper(.964,.022),w*broad,w*1.16,'armor')
        if(crab){
          // Fork cylinders ride each moving hip. Exposed rods lead to
          // a pinned transverse saddle at the knee.
          const crown=rise+.022+w*.55
          part(p,cyl,'steel',0,crown,s*kneeSpan,w*.518,w*.48,w*.518)
          part(p,cyl,'recess',0,crown+w*.25,s*kneeSpan,w*.39,w*.061,w*.39)
          part(p,cyl,'armor',0,crown+w*.31,s*kneeSpan,w*.25,w*.074,w*.25)
          if(!far)for(const dir of [-1,1]){
            const rod=(t:number)=>upper(t,w*.64+.019,w*.36*dir)
            link(p,rod(.12),rod(.56),w*.135,w*.135,'steel',true)
            link(p,rod(.54),rod(.88),w*.083,w*.083,'trim',true)
            link(p,rod(.46),rod(.53),w*.153,w*.153,'recess',true)
            link(p,rod(.88),upper(.99,w*.44,w*.3*dir),w*.13,w*.13,'steel',true)
          }
        }
        if(tower||swarm||battering){
          // Split over-centre shield follows the pitch of the upper link.
          gaiter(p,upper(.124,w*.51),upper(.845,w*.696),w*(swarm?1.576:1.87),w*.653,'armor')
          link(p,upper(.272,w*.841),upper(.436,w*.86),w*.799,w*.077,'team')
        }else{
          link(p,upper(.276,w*.19),upper(.417,w*.19),w*1.313,w*1.127,'team')
        }
        const shin=swarm?new T.Group():p,shoe=swarm?new T.Group():p
        if(swarm){
          shin.name='shin'
          shoe.name='shoe'
          p.userData.knee=new T.Vector3(...knee)
          p.userData.ankle=new T.Vector3(...foot)
          p.add(shin,shoe)
        }
        link(shin,knee,foot,w*.73,w*.67,'steel')
        const radius=w*(massive?.823:.719)
        const panel=(f:number,heel:number,lip:number,width:number):Cut=>{
          const [,y,z]=lower(f)
          return [y,s*z+w*heel,s*z+w*lip,0,radius*width]
        }
        shield(shin,'armor',[panel(.883,.086,.523,.37),panel(.798,.083,.59,.441),
          panel(.433,-.087,.751,.781),panel(.346,-.103,.789,.849)],s)
        shield(shin,'armor',[panel(.369,.042,.794,.817),panel(.255,-.147,.885,1.036),
          panel(.06,-.296,.821,.964),panel(-.101,-.501,.461,.741),panel(-.119,-.382,.37,.563)],s)
        shield(shin,'armor',[panel(.057,-.105,.664,.81),panel(-.069,-.372,.553,.862),
          panel(-.137,-.577,.269,.723),panel(-.164,-.465,.013,.432)],s)
        for(const sign of [-1,1]){
          const dx=w*.483*sign
          link(shin,lower(.16,-w*.112,dx),lower(.894,-w*.091,dx),w*.116,w*.116,'trim',true)
          link(shin,lower(.533,-w*.107,dx),lower(.929,-w*.111,dx),w*.161,w*.161,'steel',true)
          if(!far){
            link(p,upper(.126,w*.433,dx),upper(.819,w*.417,dx),.011,.011,'trim',true)
            link(p,upper(.148,w*.427,dx),upper(.483,w*.418,dx),.016,.016,'steel',true)
          }
        }
        if(swarm&&!far){
          // Split shin shield around the exposed hydraulic return.
          // Both cradles travel with the leg, below the knee pivot.
          shield(shin,'recess',[panel(.712,.414,.688,.249),panel(.315,.471,.897,.366),panel(.128,.49,.913,.444)],s)
          link(shin,lower(.236,w*.91),lower(.629,w*.766),w*.109,w*.125,'trim',true)
          link(shin,lower(.142,w*.929),lower(.341,w*.874),w*.203,w*.203,'steel',true)
          for(const [u,d] of [[.34,.857],[.608,.767]]){
            link(shin,lower(u,w*d,-w*.295),lower(u,w*d,w*.295),w*.112,w*.128,'steel')
          }
          link(p,upper(.377,w*.995),upper(.728,w*1.043),w*.381,w*.093,'steel')
        }
        if(fork){
          // The outriggers terminate in an inward curling pincer.
          const hook=[.265,.099,s*(reach-.049)]
          const hinge=[.131,.087,s*(reach-.112)]
          gaiter(p,lower(.109,.018),hook,.127,.115,'armor',true)
          gaiter(p,hook,[.375,.067,s*(reach-.212)],.082,.061,'steel')
          part(p,cyl,'steel',hinge[0],hinge[1],hinge[2],.051,.108,.051)
          part(p,cyl,'trim',hinge[0],hinge[1]+.056,hinge[2],.026,.009,.026)
          gaiter(p,hinge,[.254,.066,s*(reach-.237)],.059,.061,'armor')
        }
        for(const [j,v] of [knee,foot].entries()){
          const radius=w*(j===0?.652:.409)
          part(j?shoe:shin,cyl,'recess',v[0],v[1],v[2],radius,w*1.27,radius).rotation.z=Math.PI/2
          if(!far)for(const face of [-1,1]){
            part(j?shoe:shin,cyl,'steel',v[0]+face*w*.628,v[1],v[2],radius*.8,w*.15,radius*.8).rotation.z=Math.PI/2
            part(j?shoe:shin,cyl,'trim',v[0]+face*w*.715,v[1],v[2],radius*.41,w*.05,radius*.41).rotation.z=Math.PI/2
          }
        }
        const [,y,z]=foot
        const pad=battering?1.92:swarm?1.562:tower?1.219:1.431
        const floor=y-w*.45
        shield(shoe,'rubber',[[floor,reach-w*.77,reach+w*.59,0,w*.554],[y-w*.228,reach-w*.659,reach+w*.518,0,w*.607]],s)
        shield(shoe,'steel',[[floor+.004,reach-w*.926,reach+w*.426,0,w*.643],[y-w*.119,reach-w*.602,reach+w*.471,0,w*.663],[y+w*.204,reach-w*.29,reach+w*.264,0,w*.586]],s)
        for(const sign of [-1,1]){
          const v=w*pad*.268*sign, t=w*pad*.217
          shield(shoe,'steel',[[floor,reach-w*.21,reach+w*1.412,v,t],[floor+w*.136,reach-w*.237,reach+w*1.255,v,t*1.07],
            [y+w*.093,reach-w*.312,reach+w*.557,v,t],[y+w*.156,reach-w*.153,reach+w*.238,v,t*.754]],s)
        }
        if(battering||tower||siege&&i===0){
          gaiter(p,lower(.623,-w*.018),[0,y-w*.123,z-s*w*.815],w*.733,w*.58,'steel')
          part(p,cube,'armor',0,y-w*.251,z-s*w*.841,w*.963,w*.395,w*.519)
        }
        if(far)continue
        for(const sign of [-1,1]){
          link(shin,lower(.2,-w*.427,w*.34*sign),lower(.938,-w*.183,w*.34*sign),w*.083,w*.083,'trim',true)
          link(shin,lower(.117,-w*.467,w*.34*sign),lower(.493,-w*.322,w*.34*sign),w*.139,w*.139,'recess',true)
          link(p,upper(.11,0,sign*w*.59),upper(.819,.011,sign*w*.593),.014,.016,'steel')
        }
        part(p,cyl,'steel',0,.046+w*.892,0,w*.332,w*.113,w*.332)
      }
      continue
    }
    if(drive==='legs'){
      const mantis=variant==='mantis', hunter=variant==='hunter'
      const reverse=mantis||hunter, raider=variant==='raider',guard=variant==='strider'
      const [w,height,stance,offset,kneeX,kneeY,spread,toeOut]=bipeds[variant]??bipeds.strider
      const step=s*offset
      const p=new T.Group()
      p.name='limb'
      p.position.set(0,0,s*stance)
      p.rotation.y=-s*toeOut
      root.add(p)
      const hip=[0,.016,0],knee=[kneeX+step*.446,-height*kneeY,s*spread*.6]
      const ankle=[(reverse?.046:raider?.014:-.049)+step,-height,s*spread]
      // The running and breaching frames stand on a separate sprung hock.
      const sprung=raider||mantis
      const foot=sprung?[ankle[0]+(mantis?.054:-.123),-height*.748,s*spread*.86]:ankle
      pin(root,0,.024,s*stance*.54,w*.69,stance*1.12,'steel')
      gaiter(root,[-.102,.059,s*.084],[.036,-.027,s*stance],w*1.35,w*1.072,'armor')
      if(hunter){
        // Hunter balances on a pair of open parallel linkages. The visible
        // nickel rods slide inside the dark cylinders under each thigh.
        knee[0]=kneeX+step*.59
        ankle[0]=step
        for(const [j,node] of [hip,knee,ankle].entries()){
          const [x,y,z]=node,r=j===0?.047:.032
          pin(p,x,y,z,r,.078,'steel')
          pin(p,x,y,z+s*.042,r*.86,.011,'brass')
          if(!far){
            pin(p,x,y,z+s*.048,r*.69,.009,'recess')
            pin(p,x,y,z+s*.053,r*.38,.006,'trim')
          }
        }
        for(const [a,b] of [[hip,knee],[knee,ankle]]){
          const t=(f:number,d:number,z:number)=>[
            a[0]+(b[0]-a[0])*f+d,a[1]+(b[1]-a[1])*f,
            a[2]+(b[2]-a[2])*f+s*z]
          link(p,t(.01,-.008,0),t(.98,-.008,0),.028,.04,'steel')
          gaiter(p,t(.057,-.011,0),t(.48,-.011,0),.042,.054,'armor')
          for(const z of [-.028,.028]){
            link(p,t(.109,.012,z),t(.94,.014,z),.009,.009,'trim',true)
            link(p,t(.084,.012,z),t(.557,.013,z),.016,.016,'steel',true)
            if(!far)link(p,t(.523,.013,z),t(.58,.013,z),.018,.018,'brass',true)
          }
        }
        const [x,y,z]=ankle
        for(const d of [-1,1]){
          const toe=z+d*.036
          shield(p,'armor',[[y-.061,x+.008,x+.155,toe,.007],
            [y-.047,x-.009,x+.112,toe,.017],[y-.016,x-.013,x+.044,toe,.022],
            [y+.002,x-.008,x+.015,toe,.017]])
          pin(p,x+.036,y-.031,toe,.014,.046,'steel')
        }
        shield(p,'steel',[[y-.061,x-.084,x-.037,z,.029],
          [y-.037,x-.07,x+.011,z,.036],[y-.01,x-.026,x+.019,z,.026]])
        continue
      }
      const pelvic=s*(stance+w*.305)
      if(titan) {
        // A triangular truss braces the deep hip disc and aft power pack.
        gaiter(root,[-.203,.171,s*.241],[.097,-.075,pelvic],.229,.193,'armor')
        gaiter(root,[-.213,-.096,s*.308],[.117,-.124,pelvic],.156,.177,'steel')
        pin(root,-.033,-.061,pelvic,.137,.199,'recess')
        pin(root,-.033,-.061,pelvic+s*.103,.107,.028,'armor')
        pin(root,-.033,-.061,pelvic+s*.121,.067,.022,'team')
        pin(root,-.033,-.061,pelvic+s*.137,.049,.019,'steel')
        if(!far&&(variant==='lance'||variant==='monolith')){
          pin(root,-.033,-.061,pelvic+s*.15,.039,.014,'recess')
          pin(root,-.033,-.061,pelvic+s*.159,.027,.013,'trim')
          for(let j=0;j<10;j++){
            const a=j*Math.PI/5
            pin(root,-.033+.086*Math.cos(a),-.061+.086*Math.sin(a),pelvic+s*.119,.009,.015,'steel')
          }
        }
        gaiter(root,[-.273,.125,s*.218],[-.361,-.092,s*.179],.173,.143,'armor')
        if(!far)for(let j=0;j<4;j++)
          part(root,cube,'steel',-.396,.066-j*.026,s*.193,.054,.014,.114).rotation.z=-.375
      }else if(heavy) {
        // The lower skirt is carried on the pelvis, free of the knee's travel.
        for(let i=0;i<3;i++){
          const x=-.161+.118*i
          gaiter(root,[x,.098,s*.284],[x+.039,-.139,s*.398],.143,.091,i===1?'team':'armor')
        }
        pin(root,-.069,-.004,s*.357,.069,.039,'steel')
      }else if(guard) {
        gaiter(root,[-.185,.163,s*.195],[-.22,-.137,s*.237],.162,.143,'steel')
        gaiter(root,[-.179,.106,s*.266],[-.097,-.139,s*.318],.187,.091,'armor')
        pin(root,-.112,-.048,s*.327,.061,.037,'team')
      }else if(mantis) {
        pin(root,-.064,.021,pelvic,.092,.127,'steel')
        pin(root,-.064,.021,pelvic+s*.066,.069,.023,'armor')
        gaiter(root,[-.127,.098,s*.223],[-.243,.013,s*.308],.093,.106,'team')
      }else{
        gaiter(root,[-.155,.131,s*.171],[-.197,-.073,s*.224],.143,.124,'armor')
        part(root,cyl,'steel',-.197,-.068,s*.224,.058,.068,.058)
        part(root,cyl,'heat',-.197,-.102,s*.224,.039,.007,.039)
      }
      // The Raider intakes and Hunter rangefinder are part of the deck.
      if(guard){
        gaiter(root,[-.129,.102,s*.149],[-.37,.18,s*.157],.142,.163,'armor')
        for(let i=0;i<3;i++){
          const x=-.307+i*.036
          part(root,cube,'steel',x,.225-i*.007,s*.154,.018,.046,.119).rotation.z=-.28
        }
      }else if(heavy&&variant!=='warlord'&&variant!=='titan') {
        if(titan) {
          gaiter(root,[-.218,.124,s*.19],[-.381,.194,s*.177],.144,.188,'armor')
          for(const sign of [-1,1]){
            const z=s*(.17+sign*.043)
            part(root,cyl,'steel',-.347,.237,z,.044,.084,.044)
            part(root,cyl,'recess',-.347,.276,z,.036,.012,.036)
            part(root,cyl,'trim',-.347,.283,z,.019,.008,.019)
          }
        }else {
          gaiter(root,[-.087,.089,s*.294],[-.159,-.094,s*.487],.177,.228,'steel')
          gaiter(root,[-.17,.105,s*.489],[.114,-.064,s*.539],.182,.136,'armor')
          pin(root,-.018,.015,s*.565,.068,.034,'recess')
          pin(root,-.018,.015,s*.583,.042,.017,'team')
        }
      }
      if(sprung){
        link(p,foot,ankle,w*.507,w*.583,'steel')
        gaiter(p,foot,ankle,w*.779,w*.91,'armor')
        const [x,y,z]=foot
        shield(p,'armor',[[y-w*.354,x-.032,x+.043,z,w*.406],
          [y+w*.119,x-w*.576,x+w*.631,z,w*.528],[y+w*.459,x-w*.413,x+w*.48,z,w*.416]])
        pin(p,ankle[0],ankle[1],ankle[2],w*.366,w*.941,'recess')
        pin(p,ankle[0],ankle[1],ankle[2]+s*w*.467,w*.227,w*.101,'trim')
      }
      if(mantis){
        const x=knee[0],y=knee[1],z=knee[2]
        gaiter(p,[x+.02,y+.043,z],[x-.064,y-.067,z],w*.81,w*1.088,'armor')
        pin(p,x,y,z+s*w*.593,w*.419,w*.287,'steel')
        pin(p,x,y,z+s*w*.744,w*.191,w*.051,'team')
      }
      if(!reverse){
        const [x,y,z]=knee
        const f=heavy?1.19:1
        shield(p,'armor',[[y-w*.421,x+w*.198,x+w*.644,z,w*.391*f],
          [y-w*.139,x-w*.087,x+w*.776,z,w*.571*f],
          [y+w*.339,x-w*.29,x+w*.612,z,w*.58*f],
          [y+w*.632,x-w*.288,x+w*.218,z,w*.377*f]])
        if(!far){
          const duct=part(p,cube,'recess',x+w*.634,y+w*.264,z+s*w*.202,w*.071,w*.261,w*.113)
          duct.rotation.z=.322
          for(let j=0;j<4;j++)part(p,cube,'steel',x+w*(.69-j*.02),y+w*(.17+j*.063),z+s*w*.202,w*.054,w*.025,w*.101).rotation.z=.322
        }
      }
      link(p,hip,knee,w*.74,w*.76,'steel');
      link(p,knee,foot,w*.78,w*.72,'recess');
      const upper=(f:number,front:number,z=0)=>hip.map((a,k)=>a+(knee[k]-a)*f+(k===0?front:k===2?z:0))
      gaiter(p,upper(.02,w*.11),upper(.84,w*.11),w*1.021,w*1.161,'armor')
      link(p,upper(.36,w*.12),upper(.49,w*.12),w*.935,w*1.01,'steel')
      if(!far) {
        link(p,upper(.22,-w*.35),upper(.82,-w*.43),w*.24,w*.69,'recess')
        link(p,upper(.09,w*.14,s*w*.51),upper(.61,w*.14,s*w*.51),w*.35,w*.055,'steel')
        link(p,upper(.16,w*.16,s*w*.54),upper(.45,w*.16,s*w*.54),w*.12,w*.03,'trim')
      }
      if(variant==='lance'||variant==='monolith'){
        rockerFoot(p,s,far,variant,ankle,w)
        const wide=variant==='monolith', beam=wide?.552:.477
        const [x,y,z]=knee
        // A floated shin plate runs on two forked webs. Their curvature
        // follows the knee-to-ankle line even with staggered foot positions.
        const station=(t:number,f:number,out=0)=>ankle.map((c,j)=>
          c+(knee[j]-c)*t+(j===0?f*w:j===2?out*s*w:0))
        const row=(t:number,a:number,b:number,r:number,out=0):Cut=>{
          const [x,y,z]=station(t,0,out)
          return [y,x+a*w,x+b*w,z,w*r]
        }
        shield(p,'steel',[row(.04,-.305,.18,.28),row(.24,-.334,.28,.32),
          row(.75,-.392,.394,.334),row(.98,-.258,.324,.405)])
        for(const d of [-1,1]){
          shield(p,'armor',[row(.032,-.207,.141,.068,d*.361),
            row(.224,-.259,.23,.094,d*.365),row(.398,-.206,.276,.066,d*.38),
            row(.793,-.295,.373,.08,d*.39),row(.95,-.375,.387,.088,d*.397)])
        }
        shield(p,'steel',[row(.162,.074,.404,.238),row(.296,.131,.487,.39),
          row(.754,.126,.509,beam-.034),row(.924,.079,.508,beam*.715)])
        shield(p,'armor',[row(.21,.282,.364,.18),row(.316,.269,.531,.346),
          row(.476,.272,.603,beam*.829),row(.762,.228,.621,beam),
          row(.877,.147,.551,beam*.795)])
        // Bearing keepers and knee cooling intake.
        pin(p,x,y,z,w*.479,w*1.147,'recess')
        pin(p,x,y,z+s*.578*w,w*.377,w*.169,'steel')
        pin(p,x,y,z+s*.678*w,w*.293,w*.092,'armor')
        pin(p,x,y,z+s*.729*w,w*.137,w*.081,'steel')
        shield(p,'steel',[[y-w*.28,x+w*.56,x+w*.75,z,w*.337],
          [y-w*.12,x+w*.67,x+w*.848,z,w*.492],[y+w*.23,x+w*.558,x+w*.725,z,w*.463],
          [y+w*.39,x+w*.481,x+w*.64,z,w*.347]])
        part(p,cube,'recess',x+.783*w,y+.035*w,z,.065*w,.34*w,.651*w).rotation.z=.34
        for(const d of [-1,1]){
          // The heel jack takes the initial impact and arrests toe-down roll.
          const a=[ankle[0]-w*(wide?1.003:.873),ankle[1]-.22*w,ankle[2]+s*d*w*(wide?.341:.271)]
          const b=station(.855,-.422,d*.322)
          const at=(t:number)=>a.map((v,j)=>v+(b[j]-v)*t)
          link(p,a,b,w*.061,w*.061,'trim',true)
          link(p,at(.39),b,w*.103,w*.103,'steel',true)
          link(p,at(.38),at(.436),w*.12,w*.12,'recess',true)
          if(!far)link(p,at(.371),at(.388),w*.104,w*.104,'brass',true)
        }
        if(far)continue
        // Recessed intake, carried on two angled stand-offs above the
        // crown of the knee. The fasteners follow the slope of the cover.
        for(let j=0;j<4;j++)part(p,cube,'steel',x+w*(.853-.03*j),y+w*(j*.083-.09),z,.093*w,.034*w,.617*w).rotation.z=-.22
        const cover=(h:number,l:number,r:number):Cut=>[y+h*w,x+(l-.365*h)*w,x+(.884-.365*h)*w,z,r*w]
        shield(p,'armor',[cover(.166,.716,.34),cover(.191,.632,.439),
          cover(.244,.652,.404),cover(.272,.714,.336)])
        shield(p,'steel',[cover(-.212,.702,.34),cover(-.184,.691,.377),cover(-.145,.696,.369)])
        for(const sign of [-1,1]){
          for(const h of [-.148,.183]){
            const u=x+w*(.842-.365*h),v=y+w*h,c=z+sign*.36*w
            link(p,[u-w*.075,v-w*.026,c],[u+w*.042,v+w*.016,c],w*.045,w*.045,'recess',true)
            link(p,[u+w*.041,v+w*.015,c],[u+w*.052,v+w*.019,c],w*.025,w*.025,'steel',true)
          }
        }
        // A cheek inspection panel sits between the axle and the intake.
        const cheek=(h:number,a:number,b:number,c:number,r:number):Cut=>[y+h*w,x+a*w,x+b*w,z+s*c*w,r*w]
        shield(p,'recess',[cheek(-.178,.351,.507,.642,.029),cheek(-.077,.292,.551,.647,.042),
          cheek(.21,.308,.494,.641,.051),cheek(.264,.36,.438,.641,.042)])
        shield(p,'armor',[cheek(-.152,.36,.482,.675,.023),cheek(-.058,.33,.519,.682,.036),
          cheek(.17,.34,.472,.685,.038),cheek(.224,.374,.433,.682,.026)])
        for(const h of [-.067,.136]){
          pin(p,x+w*.407,y+w*h,z+s*w*.718,w*.039,w*.02,'recess')
          pin(p,x+w*.407,y+w*h,z+s*w*.731,w*.021,w*.018,'trim')
        }
        pin(p,x,y,z+s*.765*w,w*.098,w*.023,'recess')
        pin(p,x,y,z+s*.784*w,w*.054,w*.035,'steel')
        for(const d of [-1,1]){
          link(p,[x+.857*w,y-.13*w,z+d*.363*w],[x+.716*w,y+.273*w,z+d*.363*w],w*.067,w*.071,'armor')
          link(p,station(.334,.393,d*.361),station(.693,.509,d*(beam-.026)),w*.043,w*.046,'steel')
        }
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4
          pin(p,x+w*.22*Math.cos(a),y+w*.22*Math.sin(a),z+s*.727*w,w*.026,w*.042,'steel')
        }
        // Outboard hydraulic return and its recessed inspection gallery.
        const outside=(t:number,v:number)=>station(t,-.058,v)
        link(p,outside(.111,.538),outside(.838,.544),w*.062,w*.062,'trim',true)
        link(p,outside(.139,.538),outside(.441,.54),w*.105,w*.105,'steel',true)
        link(p,outside(.411,.54),outside(.461,.54),w*.117,w*.117,'brass',true)
        for(const t of [.125,.84]){
          const [x,y,z]=outside(t,.46)
          pin(p,x,y,z,w*.128,w*.331,'steel')
          pin(p,x,y,z+s*w*.169,w*.084,w*.041,'recess')
          pin(p,x,y,z+s*w*.191,w*.042,w*.036,'trim')
        }
        if(wide){
          shield(p,'armor',[row(.196,.122,.203,.042,.454),row(.296,.089,.306,.079,.481),
            row(.68,.064,.378,.084,.506),row(.838,.144,.294,.09,.488)])
          for(const t of [.35,.65]){
            const [x,y,z]=station(t,.208,.582)
            pin(p,x,y,z,.031*w,.023*w,'steel')
          }
        }
        continue
      }
      // A narrow rocker carries the ankle between the heel and two spread toes.
      const [ax,ay,az]=ankle;
      part(p,cube,'steel',ax,ay-w*.22,az,w*1.14,w*.42,w*.92);
      part(p,cube,'rubber',ax-w*.48,ay-w*.5,az,w*.82,w*.18,w*1.07);
      gaiter(p,[ax-w*.86,ay-w*.35,az],[ax,ay-w*.11,az],w*.53,w*1.14,'armor');
      for(const side of [-1,1]){
        const spread=side*(titan?.56:mantis?.484:heavy?.49:.39);
        const digit=new T.Group();
        digit.position.set(ax+w*.32,ay,az+w*spread*.69);
        digit.rotation.y=-side*(mantis?.437:raider?.259:titan?.085:heavy?.21:.17);
        p.add(digit);
        const reach=mantis?1.197:raider?1.574:guard?.965:1.08;
        const width=titan?.928:heavy?.814:guard?.751:mantis?.454:.571;
        shield(digit,'steel',[[-w*.59,-w*.36,w*reach*1.127,0,w*width*.447],[-w*.464,-w*.341,w*reach*1.038,0,w*width*.543],
          [-w*.187,-w*.267,w*reach*.682,0,w*width*.527],[-w*.069,-w*.173,w*reach*.313,0,w*width*.387]])
        gaiter(digit,[-w*.14,-w*.11,0],[w*reach,-w*.37,0],w*.55,w*width*1.12,'armor');
        if(!far){
          pin(digit,w*.14,-w*.19,side*w*width*.46,w*.19,w*.12,'steel');
          pin(digit,w*.14,-w*.19,side*w*width*.53,w*.09,w*.05,'trim');
          part(digit,cube,'steel',w*reach*.93,-w*.39,0,w*.25,w*.19,w*width*.84).rotation.z=-.24;
          for(const f of [.5,.68])part(digit,cube,'recess',w*reach*f,w*(.16-.26*f),0,w*.052,w*.042,w*width*.56).rotation.z=-.21;
        }
      }
      if(titan||guard) {
        const length=titan?1.4:1.17
        gaiter(p,[ax-.022,ay,az],[ax-w*length,ay-w*.338,az],w*.628,w*1.152,'armor')
        part(p,cube,'rubber',ax-w*.853,ay-w*.498,az,w*1.131,w*.18,w*1.165)
      }
      if(raider||mantis){
        gaiter(p,[ax,ay-.012,az],[ax-w*1.15,ay-w*.405,az],w*.352,w*.393,'steel')
      }
      for(const [j,v] of [hip,knee,foot].entries()){
        pin(p,v[0],v[1],v[2],w*.53,w*1.12,'recess');
        if(!far||j===1) pin(p,v[0],v[1],v[2]+s*w*.56,w*.395,w*.16,j===1?'trim':'steel');
        if(!far) pin(p,v[0],v[1],v[2]+s*w*.65,w*.23,w*.065,'recess');
      }
      if (!far) {
        pin(p,knee[0],knee[1],knee[2]-s*w*.56,w*.38,w*.13,'steel')
        pin(p,knee[0],knee[1],knee[2]+s*w*.69,w*.137,w*.053,'steel')
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3
          part(p,cube,'recess',knee[0]+w*.306*Math.cos(a),knee[1]+w*.306*Math.sin(a),knee[2]+s*w*.647,w*.05,w*.05,w*.024)
        }
      }
      const between=(f:number,front:number,z=0)=>foot.map((a,k)=>a+(knee[k]-a)*f+(k===0?front:k===2?z:0));
      const greave=(f:number,a:number,b:number,r:number):Cut=>{
        const [x,y,z]=between(f,0)
        return [y,x+a*w,x+b*w,z,w*r]
      }
      shield(p,'armor',[greave(.084,.12,.539,.286),greave(.171,.042,.638,.365),greave(.634,.078,.763,.607),
        greave(.851,-.237,.747,.636),greave(.998,-.286,.46,.434)])

      gaiter(p,between(.94,w*.07),between(.19,w*.066),w*.81,w*.899,'steel')
      if(titan||guard) {
        const width=titan?1.439:1.236
        gaiter(p,between(.821,w*.439),between(.082,w*.426),w*.621,w*width,'armor')
        link(p,between(.521,w*.747),between(.647,w*.747),w*.076,w*width*.779,'team')
      }
      if(far)continue;
      link(p,between(.17,w*.3),between(.33,w*.45),w*.3,w*.77,'steel');
      link(p,between(.67,w*.61),between(.83,w*.64),w*.13,w*.83,'team');
      for(const z of [-w*.36,w*.36]){
        link(p,between(.12,-w*.3,z),between(.92,-w*.56,z),w*.09,w*.09,'trim',true);
        link(p,between(.46,-w*.42,z),between(.96,-w*.56,z),w*.15,w*.15,'steel',true);
      }
      continue;
    }
    if((variant==='carriage'||variant==='aegis')&&(wheeled||drive==='halftrack')){
      // The rear tandem carries the magazine. A half-track retains only
      // the steering axle and puts a powered track in place of the tandem.
      for(const axle of wheelStops[variant]){
        const x=axle*ratio
        if(!wheeled&&x<0)continue
        const size=wheeled?1.18:variant==='aegis'?1.434:1.36
        const y=wheeled?-.064:(far?-.186:-.178)+.104*size
        const hub=new T.Group()
        hub.position.set(x,y,s*.392)
        hub.scale.set(size,size,1.16)
        suspension.add(hub)
        motion=[x,y,.104*size,s*.392]
        wheelHub(hub,0,0,0,s)
        motion=[.18,.30,0,1]
        pin(suspension,x,y,s*.166,.036,.349,'steel')
        pin(suspension,x,y,s*.29,.056,.059,'recess')
        pin(suspension,x,y,s*.274,.062,.018,'armor')
        for(const d of [-1,1]){
          link(suspension,[x,y,s*.279],[x+d*.096,.014,s*.184],.033,.031,'steel')
          if(far)continue
          pin(suspension,x+d*.096,.014,s*.187,.021,.069,'trim')
          link(suspension,[x+d*.07,.073,s*.216],[x,y,s*.316],.012,.012,'trim',true)
          link(suspension,[x+d*.07,.073,s*.216],[x+d*.034,.009,s*.263],.019,.019,'steel',true)
        }
      }
      motion=undefined
      if(wheeled)continue
    }else if(wheeled||drive==='halftrack'){
      const stops=wheelStops[variant]??(drive==='halftrack'?wheelStops.aegis:wheelStops.scout)
      for(const x of stops) roadWheel(x*ratio,-.077,s)
      if(wheeled)continue
    }
    for(const [start,endX,span,width] of carriage(variant,drive)){
      const aft=start*ratio,bow=endX*ratio
      const len=bow-aft,mid=(aft+bow)/2,z=s*span
      // Resolve the largest road-wheel radius whose rim clears both end
      // sprockets even on the short split bogies. Space further wheels on
      // pitch, leaving the rubber tire clear of the neighboring roller.
      const half=len*.5-trackRadius
      const r=Math.min(armoredAxle?.046:.06, (half*half+.08**2-.078**2)/.316)
      const usable=Math.max(0,half-Math.sqrt((r+.078)**2-(.08-r)**2))
      const n=r<.025?0:1+Math.floor(2*usable/(2*r+.005))
      // Half shafts and dampers spring each truck separately off the keel.
      // On the open Monarch the chain runs above the bogie frame. A
      // full-width mudguard would hide the moving shoes in the cutaways.
      const openRun=variant==='colossus'
      const spine=openRun?Math.max(.05,half*2-.073):len-.08
      part(suspension,cube,'recess',mid,openRun?-.049:-.017,z,spine,openRun?.064:.109,width*1.32)
      part(suspension,cube,'steel',mid,openRun?-.01:.038,z,openRun?spine:len-.044,.027,width*1.71)
      motion=[.17,span,0,1]
      pin(suspension,mid,openRun?-.052:.003,s*(span+.126)*.5,.053,span-.089,'steel')
      for(const dir of [-1,1]){
        const x=mid+dir*len*.237
        link(suspension,[mid,-.021,s*.168],[x,openRun?-.03:.021,z],.046,.056,'armor')
        if(!far)link(suspension,[mid,.036,s*.172],[x,openRun?-.013:.052,z],.012,.012,'trim',true)
      }
      motion=undefined
      // Recessed road wheels carry the load. At the ends only the rear
      // sprocket has drive teeth. The front drum is a smooth tensioner.
      function hub(x:number,y:number,rad:number,at:number,kind:'load'|'drive'|'idler') {
        const powered=kind==='drive', bearing=kind==='load'
        const seat=at+s*.002
        function plug(shape:T.BufferGeometry,tag:string,a:number,d:number,offset:number,r:number,w:number){
          part(suspension,shape,tag,x+Math.cos(a)*d*rad,y+Math.sin(a)*d*rad,
            seat+s*offset*rad,r*rad,w*rad,r*rad).rotation.x=s*Math.PI/2
        }
        plug(cyl,'recess',0,0,0,.922,.085)
        // On the siege train only the removable hubcap is painted.
        const forged=variant==='leviathan'||variant==='goliath'||armoredAxle
        plug(flange,bearing||forged?'steel':'armor',0,0,0,1,1)
        plug(bell,powered||forged?'steel':'armor',0,0,0,powered?1.18:.82,powered?.98:.74)
        plug(cap,forged?'armor':'steel',0,0,powered?.243:.182,powered?.31:.211,.063)
        plug(nut,'recess',0,0,powered?.277:.218,powered?.145:.116,.039)
        // Roller covers are deliberately quieter than the inspection
        // sockets around the final drive. Keep a dark annulus on all three.
        const count=powered?8:6
        for(let i=0;i<count;i++){
          const a=i*2*Math.PI/count+.081
          if(!bearing)plug(nut,powered?'steel':'recess',a,.71,.102,powered?.067:.114,.082)
          if(powered||heavy)plug(nut,powered?'trim':'steel',a,powered?.465:.29,powered?.198:.185,.048,.068)
        }
      }
      for(let i=0;i<n;i++){
        const x=mid+(n>1?2*i/(n-1)-1:0)*usable, y=-.15+r
        if(!far)link(suspension,[x-.029,openRun?-.02:.008,z-s*width*.68],[x,y,z-s*width*.61],.034,.041,'steel')
        motion=[x,y,r,z]
        pin(suspension,x,y,z,r,width*1.36,'rubber')
        if(far)pin(suspension,x,y,z+s*width*.698,r*.8,.015,'armor')
        else hub(x,y,r,z+s*width*.68,'load')
        motion=undefined
      }
      for(const end of [-1,1]){
        const x=mid+half*end,h=-.07,powered=end<0,rad=powered?.069:.079
        motion=[x,h,trackRadius,z]
        pin(suspension,x,h,z,rad,width*1.44,powered?'steel':'rubber')
        if(!far){
          hub(x,h,rad,z+s*width*.72,powered?'drive':'idler')
          if(powered)for(let i=0;i<12;i++){
            const a=i*Math.PI/6
            part(suspension,cube,'steel',x+.074*Math.cos(a),h+.074*Math.sin(a),z,.017,.016,width*1.52).rotation.z=a
          }
        }
        motion=undefined
      }
      // A closed loop of equal pitch links runs over both sprockets.
      // The flexible inner belt stays continuous behind the steel shoes.
      const loop=4*half+2*Math.PI*trackRadius
      const count=Math.ceil(loop/(far?.098:.05)), pitch=loop/count
      for(let i=0;i<count;i++){
        const d=(i+.5)*pitch
        const {x,y,angle}=shoeAt(d,half)
        part(suspension,cube,'rubber',mid+x,y,z,pitch*1.09,.019,width*1.77).rotation.z=angle
        if(far)continue
        motion=[mid,half,-d,z]
        part(suspension,shoe,i===0?'armor':'steel',mid+x,y,z,pitch*(heavy?1:.79),.029,width*1.89).rotation.z=angle
        if(heavy){
          const u=Math.cos(angle),v=Math.sin(angle)
          // Two contact pads either side of the guide gap, and the
          // recessed end connector that carries the hinge pin.
          for(const side of [-1,1])
            part(suspension,cube,'rubber',mid+x+v*.009,y-u*.009,z+side*width*.45,
              pitch*.67,.009,width*.61).rotation.z=angle
          const cx=mid+x+u*pitch*.31, cy=y+v*pitch*.31
          part(suspension,boss,'steel',cx,cy,z+s*(width*.953-.006),.009,.011,.009).rotation.x=Math.PI/2
          part(suspension,nut,'recess',cx,cy,z+s*width*.953,.0048,.004,.0048).rotation.x=Math.PI/2
        }else {
          const u=Math.cos(angle),v=Math.sin(angle)
          part(suspension,nut,'steel',mid+x+u*pitch*.31,y+v*pitch*.31,
            z+s*width*.914,.008,.011,.008).rotation.x=Math.PI/2
          part(suspension,cube,'rubber',mid+x+v*.011,y-u*.011,z,pitch*.59,.009,width*1.38).rotation.z=angle
        }
        motion=undefined
      }
    }
  }
  return root;
}
