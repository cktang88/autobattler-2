import * as T from 'three';

// The breech rides between the two trunnion housings. The rear overhang
// counterbalances the barrel and encloses the feed drive or capacitor bank.
export function station(system: string, width:number, paired:boolean, far:boolean, auxiliary=0) {
  const g=new T.Group();
  const launcher=/rocket|missile|sam|pod|bomb|rack|mlrs|swarm/.test(system);
  const electric=/plasma|ion|beam|rail|laser|gauss|tesla|energy/.test(system);
  const recon=system==='recon', torso=system==='torso';
  const end=recon?-.32:launcher?-.36:electric?-.55:torso?-.405:-.455;
  function piece(geo:T.BufferGeometry,tag:string,x=0,y=0,z=0) {
    const m=new T.Mesh(geo);m.position.set(x,y,z);m.name=tag;g.add(m);return m;
  }
  function ring(y:number,r:number,h:number,tag:string) {
    piece(new T.CylinderGeometry(r,r+.004,h,far?12:40),tag,0,y,0);
  }
  // Stations are defined by successive bulkheads, with raked sidewalls
  // and a cutout along the bore for the gun's recoil stroke.
  function skin(rows:number[][],s:number,tag:string) {
    const p:number[]=[], ix:number[]=[];
    for (const [x,low,top,inner,outer] of rows){
      const b=p.length/3;
      for(const [y,z] of [[low,inner],[low,outer-.025],[low+.042,outer],[top-.034,outer-.027],[top,outer-.075],[top,inner]])p.push(x,y,z*s);
      if(b)for(let i=0;i<6;i++){
        const u=b+i,v=b+(i+1)%6;
        ix.push(u-6,u,v,v,v-6,u-6);
      }
    }
    const last=p.length/3-6;
    for(let i=1;i<5;i++)ix.push(0,i,i+1,last,last+i+1,last+i);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setIndex(s===1?ix:ix.reverse());
    const flat=geo.toNonIndexed(); flat.computeVertexNormals();piece(flat,tag);
  }
  const gap=width*.5;
  if(system==='yoke'){
    ring(.032,gap+.019,.078,'steel');
    ring(.08,gap,.03,'recess');
    for(const s of [-1,1]){
      skin([[-.26,.04,.115,0,gap*.82],[-.14,.026,.174,0,gap+.046],[.13,.044,.147,0,gap+.057],[.18,.088,.132,0,gap]],s,'steel');
      skin([[-.17,.075,.191,gap-.028,gap+.068],[.018,.053,.264,gap-.012,gap+.092],[.122,.112,.213,gap-.02,gap+.087]],s,'armor');
      piece(new T.CylinderGeometry(.057,.057,.044,far?8:24),'steel',.04,.169,s*(gap+.075)).rotation.x=Math.PI/2;
    }
    return g;
  }
  ring(.026,.246,.067,'recess');
  ring(.068,.218,.037,'steel');
  ring(.094,.225,.012,'steel');
  ring(.122,.219,.046,'recess');
  if(system==='manipulator'){
    // Forked forearms on a turning crossbeam keep the cutting planes
    // outside the cheeks. A single tool uses a central extending ram.
    for(const s of [-1,1]){
      skin([[-.28,.127,.25,0,.161],[-.135,.091,.31,0,.312],[.079,.122,.295,0,.325],[.196,.145,.257,0,.239]],s,'steel');
      skin([[-.217,.173,.305,0,.128],[-.071,.194,.389,0,.167],[.127,.176,.327,0,.13],[.199,.211,.291,0,.101]],s,'armor');
      piece(new T.BoxGeometry(.015,.044,.087),'glass',.198,.255,s*.046);
      piece(new T.BoxGeometry(.013,.012,.077),'light',.206,.261,s*.046);
      const edge=paired?.404:.176;
      skin([[-.161,.167,.318,edge-.183,edge+.019],[.01,.115,.338,edge-.164,edge+.084],[.187,.069,.231,edge-.144,edge+.064]],s,'armor');
      skin([[.072,.097,.201,edge-.11,edge+.054],[.259,.041,.18,edge-.098,edge+.047],[.42,.066,.189,edge-.097,edge+.038]],s,'steel');
      piece(new T.CylinderGeometry(.094,.094,.07,far?10:32),'recess',.106,.163,s*(edge+.045)).rotation.x=Math.PI/2;
      piece(new T.CylinderGeometry(.065,.065,.019,far?10:28),'team',.106,.163,s*(edge+.081)).rotation.x=Math.PI/2;
      if(!far)for(const z of [-.07,.012])
        piece(new T.CylinderGeometry(.017,.017,.292,12),'trim',.281,.189,s*(edge+z)).rotation.z=1.39;
    }
    return g;
  }
  const span=gap+(paired?.11:torso?.212:recon?.096:.145);
  // A common cooling plenum across the back, capped by the traverse rail.
  if(auxiliary>0){
    const half=auxiliary===2?.28:.196;
    for(const s of [-1,1])skin([[-.391,.24,.315,0,half*.83],[-.34,.198,.353,0,half],[-.163,.23,.354,0,half]],s,'steel');
  }
  for (const s of [-1,1]){
    skin([[end,.125,.247,0,span*.74],[-.25,.095,.298,0,span*.97],[-.16,.1,.313,0,span],[.06,.105,.29,0,span*.94],[.234,.147,.234,0,span*.74]],s,'steel');
    skin([[end-.015,.165,.285,0,span*.76],[end+.06,.154,.32,0,span*.96],[-.18,.16,.34,0,span]],s,'armor');
    const rear=end-.019;
    piece(new T.BoxGeometry(.013,.078,span*.56),'recess',rear,.218,s*span*.35);
    if(!far)for(let j=0;j<4;j++)
      piece(new T.BoxGeometry(.017,.007,span*.52),'steel',rear-.007,.19+.018*j,s*span*.35).rotation.z=.23;
    skin([[end-.02,.247,.286,span*.48,span*.76],[end+.055,.25,.325,span*.53,span*.86],[-.18,.285,.346,span*.58,span*.88]],s,'team');
    if(torso){
      skin([[-.265,.12,.31,.24,.37],[-.158,.07,.401,.24,.447],[.043,.101,.38,.23,.482],[.227,.17,.295,.22,.374]],s,'armor');
      skin([[-.142,.302,.408,.294,.406],[.043,.297,.387,.302,.431],[.15,.274,.34,.28,.382]],s,'team');
    }
    if(launcher){
      skin([[-.198,.093,.189,gap-.045,span],[.126,.127,.24,gap-.05,span+.023],[.4,.154,.212,gap-.045,span-.021]],s,'armor');
    }else if(electric){
      skin([[end,.163,.237,span*.72,span*.87],[-.21,.126,.286,span*.72,span+.038],[.143,.149,.287,span*.75,span+.006],[.371,.184,.263,gap,span-.037]],s,'steel');
    }
    skin([[-.164,.124,.35,gap,span],[.006,.128,.385,gap,span+.014],[.148,.145,.343,gap,span-.006],[.27,.18,.27,gap,span-.026]],s,'armor');
    piece(new T.CylinderGeometry(.079,.079,.058,far?10:28),'recess',.07,.264,s*(span-.013)).rotation.x=Math.PI/2;
    piece(new T.CylinderGeometry(.06,.062,.019,far?10:28),'steel',.07,.264,s*(span+.021)).rotation.x=Math.PI/2;
    if(far)continue;
    const y=.253;
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      piece(new T.CylinderGeometry(.006,.006,.009,6),'trim',.07+.043*Math.cos(a),.264+.043*Math.sin(a),s*(span+.032)).rotation.x=Math.PI/2;
    }
    const n=electric?8:4;
    for(let j=0;j<n;j++){
      const x=end+.071+(-.254-end)*j/n;
      piece(new T.BoxGeometry(.012,.091,.038),electric?'trim':'recess',x,y,s*(span-.025)).rotation.x=-s*.19;
    }
    piece(new T.BoxGeometry(.11,.032,.026),'team',-.096,.281,s*(span-.008)).rotation.x=-s*.19;
    piece(new T.BoxGeometry(.092,.043,.073),'recess',-.085,.366,s*(gap+.032));
    piece(new T.BoxGeometry(.009,.019,.052),'glass',-.037,.37,s*(gap+.032));
  }
  if(recon||launcher){
    g.scale.y=.76;g.position.y=.0192;
  }
  return g;
}
