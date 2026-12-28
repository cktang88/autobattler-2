// Local axes are nose, elevation and starboard. All dimensions in hull lengths.
import * as T from 'three';

export function runningGear(drive: string, seed: number, far: boolean): T.Group {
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
      const count=3+Math.abs(seed%2)
      for(let i=0;i<count;i++) {
        const blade=new T.Group()
        blade.rotation.y=2*Math.PI*i/count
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
    const walking=drive==='legs'||drive==='spider';
    const n=walking?(drive==='legs'?1:3+Math.abs(seed%2)):drive==='wheels'?3+Math.abs(seed%2):5+Math.abs(seed%2);
    if(walking) {
      for(let i=0;i<n;i++){
        const p=new T.Group(), t=n===1?0:i/(n-1)-.5;
        p.name='limb';
        p.position.set(t*.69,0,s*(n===1?.20:.33));
        p.rotation.y=s*t*1.1;
        root.add(p);
        const hip=[0,.04,0], knee=n===1?[.12,-.21,s*.052]:[-.015,.103,s*.218];
        const foot=n===1?[-.055,-.52,s*.08]:[.047,-.226,s*.342];
        const w=n===1?.164:.09;
        link(p,hip,knee,w*.74,w*.76,'steel');
        link(p,knee,foot,w*.78,w*.72,'recess');
        const biped=n===1
        const upper=(f:number,front:number,z=0)=>hip.map((a,k)=>a+(knee[k]-a)*f+(k===0?front:k===2?z:0))
        link(p,upper(.06,w*.11),upper(.77,w*.11),w*.91,w*.99,'armor')
        link(p,upper(.36,w*.12),upper(.49,w*.12),w*.935,w*1.01,'team')
        if(!far) {
          link(p,upper(.22,-w*.35),upper(.82,-w*.43),w*.24,w*.69,'recess')
          link(p,upper(.09,w*.14,s*w*.51),upper(.61,w*.14,s*w*.51),w*.35,w*.055,'steel')
          link(p,upper(.16,w*.16,s*w*.54),upper(.45,w*.16,s*w*.54),w*.12,w*.03,'trim')
        }
        const toe=part(p,cube,'steel',foot[0]+w*.23,foot[1]-w*.244,foot[2],w*(biped?1.92:1.42),w*.42,w*1.22);
        toe.rotation.z=-.052
        part(p,cube,'rubber',foot[0]+w*.27,foot[1]-w*.5,foot[2],w*(biped?2.13:1.6),w*.18,w*1.23)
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
        for(const z of [-w*.31,w*.31]){
          link(p,between(.12,-w*.3,z),between(.92,-w*.56,z),w*.09,w*.09,'trim',true);
          link(p,between(.46,-w*.42,z),between(.96,-w*.56,z),w*.15,w*.15,'steel',true);
          part(p,cube,'armor',foot[0]+w*.81,foot[1]-w*.169,foot[2]+z,w*1.07,w*.36,w*.53).rotation.z=-.22;
        }
      }
      continue;
    }
    const tracked=drive!=='wheels';
    const r=tracked?.061:.099;
    const z=s*.416, y=tracked?-.093:-.077;
    for(let i=0;i<n;i++){
      const x=(i/(n-1)-.5)*(tracked?.634:.77)
      link(root,[x-.042,.068,s*.298],[x,y,z],.081,.097,'steel')
      if(!far)link(root,[x-.075,.045,z+s*.034],[x,y,z+s*.034],.042,.046,'armor')
      pin(root,x,y,z,r,.134,'rubber');
      pin(root,x,y,z+s*.067,r*.74,.014,'steel');
      if(far) continue;
      pin(root,x,y,z+s*.078,r*.57,.012,'recess');
      pin(root,x,y,z+s*.087,r*.32,.017,'trim');
      if(!tracked)for(let j=0;j<18;j++){
        const a=j*Math.PI/9;
        part(root,cube,'rubber',x+Math.sin(a)*r,y+Math.cos(a)*r,z,.027,.009,.129).rotation.z=-a;
      }
    }
    if(!tracked)continue;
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
