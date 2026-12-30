import * as THREE from 'three';

type Point = [x: number, y: number, z: number];
type Section = [y: number, halfWidth: number, halfDepth: number, offsetZ?: number, shade?: number];
type Cloth = THREE.MeshStandardMaterial;
const v = (p: Point) => new THREE.Vector3(...p);

// The dark side of each cuff, hem and compression fold is baked into the
// cloth. Tilt alternate seams across the limb instead of a stack of rings.
function shell(rows: Section[], n: number, fabric: boolean) {
  const positions: number[] = [], indices: number[] = [], tint: number[] = [];
  function ring([y,w,d,z=0,shade=1]:Section, i:number) {
    const crease=fabric&&i>0&&i<rows.length-1;
    const size=crease?Math.min(.008, .31*(y-rows[i-1][0]), .31*(rows[i+1][0]-y)):0;
    for(let j=0;j<n;j++){
      const a=j*2*Math.PI/n;
      const fold=crease?Math.cos(3*a+i*.77)*.044:0;
      const c=shade*(1+fold*3.6);
      positions.push(Math.sin(a)*w*(1+fold),y+size*Math.cos(a+i*1.92),z+Math.cos(a)*d*(1+fold));
      tint.push(c,c,c);
    }
  }
  rows.forEach((row,i)=>{
    ring(row,i);
    if(!i)return;
    const base=n*(i-1);
    for(let j=0;j<n;j++){
      const a=base+j,b=base+(j+1)%n;
      indices.push(a,b,a+n,a+n,b,b+n);
    }
  });
  const lo=n*rows.length,hi=lo+n;
  ring(rows[0],0);
  ring(rows[rows.length-1],rows.length-1);
  for(let j=1;j<n-1;j++)indices.push(lo,lo+j+1,lo+j,hi,hi+j,hi+j+1);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Three independently placeable, +Z-facing deck crew. Dimensions in metres. */
export function hangarCrew(): THREE.Group {
  const crew=new THREE.Group();
  const paint=(color:number,roughness=.8,metalness=.02)=>
    new THREE.MeshStandardMaterial({color,roughness,metalness});
  const suit=paint(0x384552), panels=paint(0x59636a), gloves=paint(0x2b3234,.73);
  const vest=paint(0xc37b2b), helmet=paint(0xd39336,.39), tape=paint(0xbcbfb1,.45,.16);
  const visor=paint(0x183244,.14,.42), edging=paint(0x171b22,.56), display=paint(0x4b8c96,.31);
  const boneWhite=paint(0xb0b5af,.4), coating=paint(0x434d53,.39,.41);
  const steel=paint(0x899194,.31,.73), zip=paint(0x292d30,.71), rubber=paint(0x222326,.83);
  display.userData.luminous=.56;
  const box=new THREE.BoxGeometry(), ball=new THREE.SphereGeometry(1,8,5);
  function part(parent: THREE.Group, geo: THREE.BufferGeometry, cloth: Cloth, p: Point, size?: Point) {
    const m=new THREE.Mesh(geo,cloth);
    m.position.set(...p);
    if(size)m.scale.set(...size);
    parent.add(m);
    return m;
  }
  function section(parent: THREE.Group, cloth: Cloth, rows: Section[], p: Point=[0,0,0], n=10) {
    return part(parent,shell(rows,n,cloth.roughness>.69),cloth,p);
  }
  // +Y runs from the proximal to the distal joint. Keep the palm normal
  // independent so that all four fingertips close against the intended grip.
  function bone(parent: THREE.Group, a: Point, b: Point, face:Point=[0,0,1]) {
    const g=new THREE.Group();
    g.position.set(...a);
    const axis=v(b).sub(g.position), length=axis.length();
    axis.normalize();
    const lateral=axis.clone().cross(v(face)).normalize();
    const forward=lateral.clone().cross(axis);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(lateral,axis,forward));
    parent.add(g);
    return {g,length};
  }
  function bar(parent:THREE.Group,m:Cloth,a:Point,b:Point,w:number,d=w){
    const {g,length}=bone(parent,a,b,a[0]===b[0]&&a[1]===b[1]?[0,1,0]:[0,0,1]);
    part(g,box,m,[0,length/2,0],[w,length,d]);
  }
  function band(g: THREE.Group, m: Cloth, y:number,h:number,w:number,d=w,n=8){
    section(g,m,[[y,w,d,0,.64],[y+h,w,d]],undefined,n);
  }
  function glove(parent:THREE.Group,side:number,wrist:Point,toward:Point,cup:Point,curl:number){
    const {g}=bone(parent,wrist,toward,cup);
    section(g,gloves,[[-.021,.034,.026],[.038,.042,.027],[.087,.044,.019]],undefined,7);
    part(g,box,panels,[0,.055,-.023],[.058,.041,.008]);
    for(let j=0;j<4;j++){
      const x=side*(j-1.5)*.021, l=[.069,.074,.069,.057][j];
      const p:Point=[x,.079,0];
      // The knuckles rest on the handle. The terminal joint curls
      // around it, including on the two fingers against the tablet.
      section(g,gloves,[[0,.011,.014],[.52*l,.011,.012,.009*curl],
        [l*(1-.26*curl),.008,.009,.035*curl,.74]],p,5);
    }
    const thumb=bone(g,[-side*.03,.019,.006],[-side*.049,.082,.035]);
    section(thumb.g,gloves,[[0,.018,.018],[.04,.016,.016],[.072,.011,.011,.012]],undefined,6);
  }

  for(const pose of ['marshal','inspector','mechanic']){
    const directing=pose==='marshal', reading=pose==='inspector', walking=pose==='mechanic';
    const figure=new THREE.Group(), body=new THREE.Group();
    figure.name=pose;
    figure.add(body);
    crew.add(figure);
    const jacket=walking?panels:vest;
    const hat=reading?boneWhite:helmet;
    section(body,suit,[[.829,.153,.109,0,.56],[.912,.176,.131],[.997,.171,.119],[1.073,.154,.115]]);
    section(body,jacket,[[1.033,.165,.13,0,.54],[1.061,.178,.136],[1.111,.166,.124,0,.77],
      [1.158,.169,.131],[1.181,.163,.125,0,.71],[1.29,.198,.148,.007],
      [1.398,.211,.128],[1.449,.165,.104,0,.7],[1.487,.085,.074,0,.54]],undefined,12);
    band(body,zip,.978,.059,.18,.135,10);
    part(body,box,coating,[0,1.008,.136],[.075,.043,.015]);
    band(body,tape,1.085,.031,.178,.14,12);
    section(body,suit,[[1.407,.113,.104],[1.464,.12,.106],[1.503,.101,.094,0,.48]]);
    band(body,gloves,1.49,.086,.067,.069);
    bar(body,zip,[0,1.04,.132],[0,1.295,.156],.014,.012);
    bar(body,zip,[0,1.295,.156],[0,1.458,.112],.014,.012);
    part(body,box,steel,[0,1.321,.163],[.012,.026,.009]);

    // A brim with an undercut, separate hearing protectors, boom mic
    // and smoked face shield. Keep the chin and neck in deep shadow.
    const head=new THREE.Group();
    body.add(head);
    head.position.set(0,1.538,.024);
    head.rotation.set(reading?.596:directing?-.113:.055,directing?-.115:walking?.279:.083,0,'YXZ');
    section(head,gloves,[[-.012,.044,.057,.044],[.023,.072,.082,.034],
      [.061,.088,.093,.017],[.122,.091,.102,.009],[.163,.083,.089]]);
    // Filtered half-mask sits under the glasses. Leave the chin
    // narrower than the respirator seals and the cups over the ears.
    section(head,panels,[[-.007,.044,.028,.104],[.021,.067,.033,.107],
      [.043,.062,.037,.109],[.063,.033,.021,.118]],undefined,8);
    for(const s of [-1,1]){
      const vent=part(head,box,coating,[s*.045,.031,.136],[.037,.034,.019]);
      vent.rotation.y=s*.56;
      for(const y of [.024,.035])
        part(head,box,edging,[s*.048,y,.146],[.029,.005,.005]).rotation.y=s*.56;
    }
    part(head,box,coating,[0,.092,.127],[.019,.056,.009]);
    section(head,visor,[[.059,.085,.088,.031],[.081,.1,.097,.034],[.143,.101,.097,.03],
      [.156,.09,.086,.021]],undefined,12);
    section(head,hat,[[.131,.111,.132,0,.73],[.147,.112,.128],[.19,.106,.12],
      [.226,.086,.097],[.251,.047,.063]],undefined,14);
    section(head,hat,[[.126,.119,.155,.017,.54],[.139,.121,.159,.017],
      [.147,.111,.139,.009]],undefined,12);
    part(head,box,hat,[0,.245,-.008],[.039,.025,.135]);
    for(const s of [-1,1]){
      part(head,ball,edging,[s*.101,.089,-.012],[.025,.059,.044]);
      part(head,box,coating,[s*.117,.09,-.014],[.025,.077,.062]);
      bar(head,zip,[s*.116,.154,.002],[s*.132,.083,-.021],.014,.016);
      part(head,box,hat,[s*.058,.226,.006],[.018,.021,.109]).rotation.z=-s*.428;
      part(head,box,tape,[s*.058,.184,-.094],[.037,.026,.012]).rotation.y=-s*.58;
    }
    bar(head,edging,[-.113,.075,.012],[-.095,.031,.121],.007);
    bar(head,edging,[-.095,.031,.121],[-.034,.026,.131],.007);
    part(head,box,gloves,[-.034,.026,.131],[.024,.017,.018]);

    // Sew the reflective strips over the shoulder and around the back.
    for(const s of [-1,1]){
      for(const face of [-1,1]){
        const a:Point=[s*.104,1.1,face*.102], b:Point=[s*.122,1.325,face*.121+.004];
        const c:Point=[s*.122,1.456,face*.075];
        const web=walking?vest:tape;
        bar(body,web,a,b,.03,.018);
        bar(body,web,b,c,.03,.018);
        bar(body,web,c,[s*.116,1.462,0],.03,.018);
      }
      part(body,box,zip,[s*.175,.971,-.038],[.054,.118,.099]);
      part(body,box,panels,[s*.19,1.001,-.038],[.031,.048,.106]);
      part(body,box,steel,[s*.207,.986,-.038],[.009,.016,.021]);
    }
    part(body,box,suit,[-.079,1.304,.15],[.063,.094,.035]).rotation.y=-.31;
    part(body,box,edging,[-.102,1.394,.145],[.008,.099,.008]);
    part(body,box,tape,[.071,1.33,.141],[.059,.022,.014]).rotation.y=.28;
    part(body,box,zip,[0,1.313,-.144],[.133,.047,.009]);
    part(body,box,tape,[0,1.315,-.15],[.095,.022,.006]);
    part(body,box,gloves,[.082,.967,-.13],[.086,.123,.06]).rotation.y=-.31;

    for(const s of [-1,1]){
      const step=walking?s*.219:s*(reading?.056:.087);
      const width=walking?.117:reading?.143:.182;
      const hip:Point=[s*.088,.903,0], knee:Point=[s*width*.9,.519,.048+step*.56];
      const foot:Point=[s*width,.151,step];
      const thigh=bone(body,hip,knee),t=thigh.length;
      section(thigh.g,suit,[[-.036,.085,.094,0,.52],[.079,.094,.106],[t-.131,.072,.085],
        [t-.096,.079,.087],[t-.075,.067,.077,0,.57],[t-.035,.075,.078],[t+.031,.064,.068]]);
      part(thigh.g,box,panels,[-s*.077,.168,.006],[.038,.14,.118]);
      part(thigh.g,box,zip,[-s*.095,.119,.005],[.008,.028,.12]);
      const shin=bone(body,knee,foot), l=shin.length;
      section(shin.g,suit,[[-.029,.071,.07,0,.68],[.082,.075,.081],[.148,.066,.079],
        [l-.067,.063,.066],[l-.043,.071,.078],[l-.02,.058,.063,0,.56],[l+.035,.068,.066]]);
      band(shin.g,tape,l-.112,.027,.073,.078);
      part(body,ball,gloves,[knee[0],.52,knee[2]+.061],[.066,.086,.038]);
      section(body,panels,[[-.051,.028,.015],[-.022,.049,.023],
        [.034,.051,.018],[.059,.036,.012]],[knee[0],.519,knee[2]+.088],7);
      part(body,box,zip,[knee[0],.529,knee[2]+.107],[.053,.009,.006]);
      const boot=new THREE.Group();
      body.add(boot);
      boot.position.set(foot[0],0,step);
      boot.rotation.y=s*(walking?.057:.208);
      if(walking&&s<0){
        boot.rotation.x=.308;
        boot.position.y=.06;
      }
      section(boot,edging,[[0,.067,.144,.051],[.034,.075,.148,.051]],undefined,10);
      section(boot,rubber,[[.03,.072,.144,.051],[.069,.071,.14,.048],
        [.102,.063,.095,.022],[.154,.062,.077],[.193,.068,.076]],undefined,10);
      part(boot,box,zip,[0,.122,.094],[.061,.092,.024]).rotation.x=-.504;
      for(const h of [.108,.132])part(boot,box,gloves,[0,h,.104+(h-.132)*-.5],[.065,.012,.01]);
      part(boot,box,coating,[0,.059,-.086],[.073,.043,.017]);

      const headset=directing&&s<0, signal=directing&&s>0;
      const shoulder:Point=[s*.192,1.385,.004];
      const elbow:Point=headset?[-.367,1.25,.198]:signal?[.42,1.314,.197]:
        reading?[s*.254,1.116,.097]:s>0?[.274,1.101,-.087]:[-.239,1.108,.146];
      const wrist:Point=headset?[-.186,1.526,.064]:signal?[.486,1.488,.381]:
        reading?[s*.152,s<0?1.163:1.276,.335]:s>0?[.287,.843,.012]:[-.242,.887,.277];
      const upper=bone(body,shoulder,elbow), lower=bone(body,elbow,wrist), u=upper.length,f=lower.length;
      part(body,ball,suit,shoulder,[.078,.074,.089]);
      section(upper.g,suit,[[-.047,.074,.081],[.013,.082,.089],[.097,.078,.084],[.173,.073,.076],
        [u-.063,.061,.065,0,.74],[u-.04,.069,.075],[u-.019,.056,.061,0,.59],[u+.01,.058,.06]]);
      band(upper.g,walking?vest:tape,.111,.028,.08,.086);
      part(body,ball,suit,elbow,[.064,.061,.061]);
      section(lower.g,suit,[[0,.06,.063,0,.69],[.036,.066,.07],[.053,.058,.068,0,.61],[.074,.068,.071],[f-.091,.054,.057],
        [f-.07,.058,.06],[f-.058,.049,.047,0,.54],[f-.037,.048,.046]]);
      band(lower.g,gloves,f-.048,.061,.047);
      if(headset)glove(body,s,wrist,[-.161,1.649,-.013],[1,0,0],.45);
      else if(signal)glove(body,s,wrist,[.499,1.625,.419],[0,0,1],.055);
      else if(reading)glove(body,s,wrist,s<0?[-.113,1.266,.39]:[.066,1.264,.383],[0,0,-1],.68);
      else glove(body,s,wrist,[wrist[0],wrist[1]-.12,wrist[2]+.014],[-s,0,0],s>0?1:.64);
    }
    if(reading){
      const tablet=new THREE.Group();
      body.add(tablet);
      tablet.position.set(.012,1.212,.384);
      tablet.rotation.x=.913;
      part(tablet,box,edging,[0,0,0],[.275,.19,.021]);
      part(tablet,box,display,[0,0,-.012],[.251,.161,.004]);
      part(tablet,box,panels,[0,0,.013],[.082,.066,.01]);
      for(const s of [-1,1])part(tablet,box,coating,[s*.135,0,0],[.012,.195,.029]);
      bar(body,steel,[.039,1.237,.391],[.141,1.341,.337],.009);
    }
    if(walking){
      // A hard case hung by its handle, clear of the swinging knee.
      const c=new THREE.Group();
      body.add(c);
      c.position.set(.282,.546,.023);
      part(c,box,edging,[0,0,0],[.133,.262,.398]);
      part(c,box,panels,[0,.111,0],[.142,.067,.409]);
      for(const s of [-1,1]){
        part(c,box,gloves,[0,.169,s*.074],[.025,.071,.021]);
        part(c,box,coating,[0,0,s*.16],[.145,.263,.026]);
        part(c,box,steel,[.075,.081,s*.116],[.013,.039,.031]);
      }
      part(c,box,gloves,[0,.205,0],[.026,.024,.178]);
      part(c,box,vest,[.068,.004,.035],[.008,.048,.113]);
    }
    const bounds=new THREE.Box3().setFromObject(body,true);
    body.scale.setScalar(1.8/bounds.max.y);
  }
  return crew;
}
