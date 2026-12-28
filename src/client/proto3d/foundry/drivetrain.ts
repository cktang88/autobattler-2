// Local axes are nose, elevation and starboard. All dimensions in hull lengths.
import * as T from 'three';

export function runningGear(drive: string, seed: number, far: boolean, variant = ''): T.Group {
  const root = new T.Group();
  const cube = new T.BoxGeometry();
  const cyl = new T.CylinderGeometry(1, 1, 1, far ? 8 : 20);
  function part(parent: T.Group, g: T.BufferGeometry, tag: string, x: number, y: number, z: number, a: number, b: number, c: number) {
    const m = new T.Mesh(g);
    m.name = tag;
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
  const wheeled=drive==='wheels';
  const ground=!['rotor','jet','hover','legs','spider'].includes(drive);
  if(ground){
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
    part(root,facets,'steel',0,0,0,1,1,1);
    part(root,cube,'recess',0,-.087,0,.688,.019,.38);
    for(const sign of [-1,1]){
      part(root,cube,'recess',0,-.004,sign*.294,.814,.108,.072);
      part(root,cube,'steel',0,.033,sign*.323,.858,.043,.08);
      const guard=part(root,cube,'armor',sign*.415,-.046,0,.101,.024,.411);
      guard.rotation.z=sign*.525;
      if(!far){
        part(root,cube,'rubber',sign*.461,.003,0,.015,.039,.378);
        for(const side of [-1,1]){
          part(root,cube,'steel',sign*.462,.003,side*.173,.026,.046,.066);
          part(root,cube,'trim',sign*.476,.003,side*.173,.005,.012,.042);
        }
      }
    }
  }
  // A hollow rounded shoulder leaves a recessed wheel centre and a visible bead.
  function tireProfile(){
    const profile=[[.063,-.062],[.081,-.062],[.095,-.051],[.098,-.036],
      [.098,.036],[.095,.051],[.081,.062],[.063,.062],[.063,-.062]];
    return new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),24).rotateX(Math.PI/2);
  }
  const tire=wheeled&&!far?tireProfile():null;
  function roadWheel(x:number,y:number,s:number){
    const z=s*.419;
    // Lower wishbone, upper link and a telescopic shock behind the knuckle.
    pin(root,x,y,s*.312,.029,.155,'steel');
    for(const dir of [-1,1]){
      link(root,[x+dir*.065,-.054,s*.244],[x,y-.015,s*.357],.029,.024,'steel');
      if(!far)link(root,[x+dir*.05,.017,s*.298],[x,y+.029,s*.357],.019,.022,'armor');
    }
    const dir=x>0?-1:1;
    link(root,[x+dir*.077,.041,s*.33],[x,y,s*.364],.016,.016,'trim',true);
    if(!far){
      link(root,[x+dir*.077,.04,s*.33],[x+dir*.029,-.033,s*.35],.022,.022,'recess',true);
      pin(root,x+dir*.077,.032,s*.342,.026,.045,'steel');
      part(root,cube,'recess',x,y,s*.352,.056,.084,.033);
    }
    // Formed steel mudguard follows the tyre with clearance at full droop.
    part(root,cube,'steel',x,.049,z,.135,.018,.142);
    for(const side of [-1,1]){
      const guard=part(root,cube,'armor',x+side*.088,.032,z,.06,.015,.141);
      guard.rotation.z=-side*.69;
    }
    if(!tire){
      pin(root,x,y,z,.104,.121,'rubber');
      pin(root,x,y,z+s*.06,.064,.013,'steel');
      pin(root,x,y,z+s*.071,.032,.017,'armor');
      return;
    }
    part(root,tire,'rubber',x,y,z,1,1,1);
    for(let j=0;j<22;j++)for(const flank of [-1,1]){
      const angle=(j+flank*.14)*Math.PI/11;
      const tread=part(root,cube,'rubber',x+.099*Math.cos(angle),y+.099*Math.sin(angle),
        z+flank*.029,.011,.019,.058);
      tread.rotation.set(flank*.31,0,angle,'ZXY');
    }
    pin(root,x,y,z,.065,.118,'steel');
    pin(root,x,y,z+s*.06,.058,.008,'recess');
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4,u=Math.cos(a),v=Math.sin(a);
      part(root,cube,'steel',x+u*.043,y+v*.043,z+s*.064,.033,.014,.009).rotation.z=a;
      part(root,cube,'trim',x+u*.024,y+v*.024,z+s*.077,.007,.007,.008).rotation.z=a;
    }
    pin(root,x,y,z+s*.067,.032,.015,'armor');
    pin(root,x,y,z+s*.076,.018,.013,'steel');
    pin(root,x,y,z+s*.083,.011,.005,'trim');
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
      for(const x of jet?[-.27]:[-.251,.251]) {
        const engine=new T.Group()
        const z=s*(jet?.307:.353)
        engine.position.set(x,jet?.06:.014,z)
        engine.rotation.z=jet?Math.PI/2:Math.PI
        root.add(engine)
        if(jet) link(root,[x,.116,s*.154],[x,.083,z],.176,.111,'steel')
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
    const light=/^(scout|raider|mantis|hunter|carriage)$/.test(variant);
    const titan=/^(titan|monolith|lance|arachne|citadel)$/.test(variant);
    const heavy=titan||/^(warlord|goliath|broodmother|leviathan|centipede|bastion|colossus|juggernaut)$/.test(variant);
    if(drive==='spider'){
      const count=variant==='centipede'?5:heavy||variant==='arachnid'?4:3;
      const w=heavy?.107:light?.079:.094;
      const reach=variant==='crab'?.51:heavy?.478:.437;
      // A fixed socket links the inboard frame to each swivelling hip.
      part(root,cube,'recess',0,.023,s*.287,.794,.099,.167);
      for(const x of [-.289,.289])part(root,cube,'steel',x,.026,s*.113,.124,.092,.27);
      for(let i=0;i<count;i++){
        const t=i/(count-1)-.5;
        const p=new T.Group();
        p.name='limb';
        p.position.set(t*.712,0,s*.352);
        p.rotation.y=s*t*(count===5?.95:variant==='crab'?1.06:1.36);
        root.add(p);
        const hip=[0,.033,0];
        const knee=[t*.084,(light?.153:.185)+.025*Math.abs(t),s*reach*.575];
        const foot=[t*.049,heavy?-.247:-.223,s*reach];
        const inset=(a:number[],b:number[],f:number,dx=0,dy=0,dz=0)=>
          a.map((v,j)=>v+(b[j]-v)*f+(j===0?dx:j===1?dy:s*dz));
        const upper=(f:number,h=0)=>inset(hip,knee,f,0,h);
        const lower=(f:number,z=0,x=0)=>inset(knee,foot,f,x,0,z);
        part(p,cyl,'steel',0,.035,0,w*.83,w*1.46,w*.83);
        part(p,cyl,'armor',0,.035+w*.65,0,w*.72,w*.27,w*.72);
        link(p,hip,knee,w*.88,w*.8,'recess');
        link(p,upper(.13,.014),upper(.79,.014),w*1.28,w*.85,'armor');
        link(p,upper(.27,.016),upper(.41,.016),w*1.3,w*.88,'team');
        link(p,knee,foot,w*.73,w*.67,'steel');
        link(p,lower(.06,w*.09),lower(.52,w*.09),w*1.02,w*.86,'armor');
        link(p,lower(.46,w*.19),lower(.81,w*.19),w*.77,w*.42,'armor');
        // Horizontal hinge shafts are perpendicular to the plane of each leg.
        for(const [j,v] of [knee,foot].entries()){
          const radius=w*(j===0?.64:.45);
          part(p,cyl,'recess',v[0],v[1],v[2],radius,w*1.23,radius).rotation.z=Math.PI/2;
          if(!far)for(const face of [-1,1]){
            part(p,cyl,'steel',v[0]+face*w*.61,v[1],v[2],radius*.79,w*.14,radius*.79).rotation.z=Math.PI/2;
            part(p,cyl,'trim',v[0]+face*w*.69,v[1],v[2],radius*.36,w*.05,radius*.36).rotation.z=Math.PI/2;
          }
        }
        const [x,y,z]=foot;
        part(p,cube,'steel',x,y-w*.26,z+s*w*.13,w*1.57,w*.48,w*1.76);
        part(p,cube,'rubber',x,y-w*.53,z+s*w*.17,w*1.73,w*.18,w*1.97);
        if(far)continue;
        for(const sign of [-1,1]){
          link(p,lower(.2,-w*.44,w*.32*sign),lower(.93,-w*.18,w*.32*sign),w*.086,w*.086,'trim',true);
          link(p,lower(.13,-w*.44,w*.32*sign),lower(.53,-w*.31,w*.32*sign),w*.14,w*.14,'recess',true);
          part(p,cube,'armor',x+w*.423*sign,y-w*.201,z+s*w*.62,w*.709,w*.35,w*1.16).rotation.x=s*.24;
        }
        part(p,cyl,'steel',0,.035+w*.812,0,w*.43,w*.078,w*.43);
        link(p,lower(.25,w*.105),lower(.31,w*.105),w*1.04,w*.885,'team');
      }
      continue;
    }
    if(drive==='legs'){
      const reverse=variant==='mantis'||variant==='hunter';
      const w=titan?.207:heavy?.185:light?.134:.162;
      const height=titan?.625:heavy?.574:variant==='mantis'?.397:light?.479:.525;
      const stance=titan?.268:heavy?.249:light?.179:.213;
      const step=s*(variant==='hunter'?.123:light?.088:heavy?.039:.057);
      const p=new T.Group();
      p.name='limb';
      p.position.set(0,0,s*stance);
      p.rotation.y=-s*(light?.14:.075);
      root.add(p);
      const hip=[0,.016,0],knee=[(reverse?-.143:titan?.109:light?.152:.134)+step*.46,-height*.437,s*(heavy?.083:.063)];
      const foot=[(reverse?.068:-.041)+step,-height,s*(heavy?.14:.097)];
      pin(root,0,.024,s*stance*.54,w*.69,stance*1.12,'steel');
      part(p,cube,'armor',0,.018,s*w*.38,w*1.44,w*1.09,w*.84).rotation.z=-.18;
      if(heavy){
        part(p,cube,'steel',knee[0]+w*.457,knee[1],knee[2],w*.56,w*1.19,w*1.18).rotation.z=.19;
        part(p,cube,'armor',knee[0]+w*.67,knee[1]+w*.107,knee[2],w*.34,w*.83,w*1.26).rotation.z=.19;
        if(titan)part(p,cube,'team',knee[0]+w*.853,knee[1]+w*.084,knee[2],w*.045,w*.183,w*1.27).rotation.z=.19;
      }
      link(p,hip,knee,w*.74,w*.76,'steel');
      link(p,knee,foot,w*.78,w*.72,'recess');
      const upper=(f:number,front:number,z=0)=>hip.map((a,k)=>a+(knee[k]-a)*f+(k===0?front:k===2?z:0))
      link(p,upper(.06,w*.11),upper(.77,w*.11),w*.91,w*.99,'armor')
      link(p,upper(.36,w*.12),upper(.49,w*.12),w*.935,w*1.01,'team')
      if(!far) {
        link(p,upper(.22,-w*.35),upper(.82,-w*.43),w*.24,w*.69,'recess')
        link(p,upper(.09,w*.14,s*w*.51),upper(.61,w*.14,s*w*.51),w*.35,w*.055,'steel')
        link(p,upper(.16,w*.16,s*w*.54),upper(.45,w*.16,s*w*.54),w*.12,w*.03,'trim')
      }
      const toe=part(p,cube,'steel',foot[0]+w*.23,foot[1]-w*.244,foot[2],w*(light?2.09:1.92),w*.42,w*(heavy?1.75:1.44));
      toe.rotation.z=-.052
      part(p,cube,'rubber',foot[0]+w*.27,foot[1]-w*.5,foot[2],w*(light?2.36:2.14),w*.18,w*(heavy?1.78:1.49))
      part(p,cube,'armor',foot[0]-w*.51,foot[1]-w*.12,foot[2],w*.48,w*.54,w*.9).rotation.z=.21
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
      link(p,between(.27,w*.37),between(.91,w*.46),w*.45,w*.94,'armor');
      link(p,between(.56,w*.18),between(.94,w*.23),w*.82,w*1.03,'armor')
      if(far)continue;
      link(p,between(.17,w*.3),between(.33,w*.45),w*.3,w*.77,'steel');
      link(p,between(.67,w*.61),between(.83,w*.64),w*.13,w*.83,'team');
      for(const z of [-w*.36,w*.36]){
        link(p,between(.12,-w*.3,z),between(.92,-w*.56,z),w*.09,w*.09,'trim',true);
        link(p,between(.46,-w*.42,z),between(.96,-w*.56,z),w*.15,w*.15,'steel',true);
        part(p,cube,'armor',foot[0]+w*.81,foot[1]-w*.169,foot[2]+z,w*(light?1.2:1.07),w*.36,w*(heavy?.72:.622)).rotation.z=-.22;
      }
      continue;
    }
    const n=(wheeled?3:5)+Math.abs(seed%2);
    if(wheeled){
      for(let i=0;i<n;i++)roadWheel((i/(n-1)-.5)*.743,-.077,s);
      continue;
    }
    const r=.061,z=s*.416,y=-.093;
    for(let i=0;i<n;i++){
      const x=(i/(n-1)-.5)*.634;
      pin(root,x,y,s*.322,.026,.142,'steel');
      link(root,[x-.042,.014,s*.311],[x,y,s*.364],.043,.053,'steel');
      pin(root,x,y,z,r,.134,'rubber');
      pin(root,x,y,z+s*.067,r*.74,.014,'steel');
      if(far)continue;
      pin(root,x,y,z+s*.078,r*.57,.012,'recess');
      pin(root,x,y,z+s*.087,r*.32,.017,'trim');
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3;
        part(root,cube,'armor',x+.029*Math.cos(a),y+.029*Math.sin(a),z+s*.085,.017,.008,.006).rotation.z=a;
      }
    }
    for(const end of [-1,1]) {
      const x=.426*end,h=-.037
      pin(root,x,h,z,.055,.14,'steel')
      pin(root,x,h,z+s*.07,.044,.014,'recess')
      pin(root,x,h,z+s*.082,.019,.019,'trim')
      if(!far)for(let i=0;i<10;i++) {
        const a=i*Math.PI*.2,u=Math.cos(a),v=Math.sin(a)
        part(root,cube,'steel',x+u*.055,h+v*.055,z,.016,.019,.144).rotation.z=a
        part(root,cube,'armor',x+u*.03,h+v*.03,z+s*.078,.03,.01,.009).rotation.z=a
      }
    }
    // Continuous belts with raised idlers, pitched shoes and linked hinge pins.
    const outline=[[-.49,-.03],[-.418,-.148],[-.369,-.164],[.373,-.164],[.424,-.145],[.493,-.031],[.465,.027],[-.461,.027]];
    for(let i=0;i<outline.length;i++){
      const [x0,y0]=outline[i], [x1,y1]=outline[(i+1)%outline.length];
      const dx=x1-x0,dy=y1-y0, len=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
      part(root,cube,'rubber',x0+dx/2,y0+dy/2,z,len+.006,.022,.16).rotation.z=a;
      if(far)continue;
      const steps=Math.ceil(len/.044);
      for(let j=0;j<steps;j++){
        const f=(j+.5)/steps;
        part(root,cube,'steel',x0+f*dx,y0+f*dy,z,len/steps*.78,.029,.173).rotation.z=a;
        part(root,cube,'trim',x0+f*dx,y0+f*dy,z+s*.087,.012,.011,.005).rotation.z=a;
      }
    }
    part(root,cube,'recess',0,-.03,z,.83,.083,.117)
    part(root,cube,'steel',0,.045,z,.81,.022,.169)
    for(const end of [-1,1])
      part(root,cube,'armor',end*.438,.047,z,.085,.024,.175).rotation.z=-end*.19
  }
  return root;
}
