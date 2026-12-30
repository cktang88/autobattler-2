// One battle cell is five metres. The machinery and personnel stay in metres
// regardless of the width of the service bay or the orbit camera's fit.
import * as T from 'three';
import { hangarCrew } from './hangarCrew.ts';
import { hangarTools } from './hangarTools.ts';
import { hoist } from './hoist.ts';

// Flatten static, individually painted pieces into one vertex-colour mesh.
// Keep independent transforms only for items that move between bays.
function batch(root:T.Object3D, lit=true) {
  const positions:number[]=[], normals:number[]=[], colors:number[]=[], indices:number[]=[];
  const finish:number[]=[];
  let varied=false;
  const v=new T.Vector3(), normal=new T.Matrix3();
  const byte=(x:number)=>Math.round(255*T.MathUtils.clamp(x,0,1));
  const meshes = new Set<T.BufferGeometry>(), materials = new Set<T.Material>();
  root.updateWorldMatrix(true,true);
  const inv = new T.Matrix4();
  if(root.parent) inv.copy(root.parent.matrixWorld).invert();
  root.traverse(o=>{
    if (!(o instanceof T.Mesh)) return;
    const geo=o.geometry as T.BufferGeometry, mat=o.material as T.MeshStandardMaterial;
    const matrix=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld);
    normal.getNormalMatrix(matrix);
    const a=geo.attributes;
    if(!a.normal) geo.computeVertexNormals();
    // Store each part's response once per vertex, without material groups.
    // Unlit architecture can still use HDR vertex colours for practicals.
    const color=mat.color, tint=a.color;
    const r=byte(mat.roughness??.69), m=byte(mat.metalness??.27), e=byte((mat.userData.luminous??0)/4);
    if(mat.isMeshStandardMaterial||e) varied=true;
    const offset=positions.length/3;
    for(let i=0;i<(geo.index?.count ?? a.position.count);i++) indices.push(offset+(geo.index?.getX(i) ?? i));
    for(let j=0;j<a.position.count;j++){
      v.fromBufferAttribute(a.position,j).applyMatrix4(matrix);
      positions.push(v.x,v.y,v.z);
      v.fromBufferAttribute(a.normal,j).applyNormalMatrix(normal);
      normals.push(Math.round(32767*v.x),Math.round(32767*v.y),Math.round(32767*v.z));
      if(tint) colors.push(color.r*tint.getX(j),color.g*tint.getY(j),color.b*tint.getZ(j));
      else colors.push(color.r,color.g,color.b);
      if(lit) finish.push(r,m,e);
    }
    meshes.add(geo);materials.add(mat);
  });
  meshes.forEach(g=>g.dispose());
  materials.forEach(m=>m.dispose());
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new T.Int16BufferAttribute(normals,3,true));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  const m=lit?new T.MeshStandardMaterial({vertexColors:true,roughness:.69,metalness:.27})
    :new T.MeshBasicMaterial({vertexColors:true});
  if(lit&&varied){
    g.setAttribute('finish',new T.Uint8BufferAttribute(finish,3,true));
    m.onBeforeCompile=sh=>{
      sh.vertexShader='attribute vec3 finish; varying vec3 vFinish;\n'+sh.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;');
      sh.fragmentShader='varying vec3 vFinish;\n'+sh.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (4.0 * vFinish.z);');
    };
  }
  const result=new T.Mesh(g,m);
  result.castShadow=result.receiveShadow=lit;
  return result;
}

// One open-front maintenance nave. Local dimensions are multiples of the
// table radius. The clear aisle is wider than the full swept gun envelope.
// Keep the detailed foreground tools and people in actual metres.
function hall(){
  const scene=new T.Group(), solids=new T.Group(), lamps=new T.Group();
  const cube=new T.BoxGeometry();
  const mats=new Map<number,T.MeshBasicMaterial>();
  const dark=0x171f26, blue=0x354854, steel=0x536067, rail=0xba751f, black=0x11161b;
  function block(c:number,x:number,y:number,z:number,w:number,h:number,d:number,glow=0){
    const key=c+0x1000000*glow;
    let mat=mats.get(key);
    if(!mat){
      mat=new T.MeshBasicMaterial({color:c});
      if(glow) mat.color.multiplyScalar(glow);
      mats.set(key,mat);
    }
    const mesh=new T.Mesh(cube,mat);
    mesh.scale.set(w,h,d);
    mesh.position.set(x,y,z);
    (glow?lamps:solids).add(mesh);
    return mesh;
  }
  // Daylight through parted doors, yard cranes barely visible in the haze.
  block(0xa3bdce,0,1.1,-5.5,4,3,.05,1.5);
  for(const s of [-1,1]){
    block(blue,2.2*s,1.8,-3.75,2.8,3.65,.15);
    block(dark,.77*s,1.52,-3.62,.13,3.04,.19);
    block(rail,.713*s,1.52,-3.5,.022,3.04,.032);
    block(0xa4bbc6,.44*s,.66,-4.85,.06,1.32,.05,1);
    block(0xa4bbc6,.56*s,1.22,-4.89,.67,.029,.03,1).rotation.z=s*.16;
    for(let i=0;i<4;i++)block(0xb9cdd7,(.13+i*.38)*s,.04,-4.93,.43,.65+.28*Math.sin(i*6.7+s),.11,1);
    block(steel,1.03*s,1.54,-3.55,.36,3.08,.12);
    for(let i=0;i<6;i++)block(dark,1.03*s,.21+.48*i,-3.47,.35,.017,.06);

    // Recessed lateral service aisles, trusses, cable trays and crane guides.
    block(dark,s*2.89,1.8,-.4,.09,3.6,6.7);
    block(blue,s*2.75,.32,-.4,.15,.64,6.7);
    for(const y of [.64,1.74,2.8])block(steel,s*2.69,y,-.4,.18,.058,6.7);
    for(let i=0;i<6;i++){
      const z=-3.25+i*1.05;
      block(blue,2.55*s,1.7,z,.16,3.4,.105);
      block(steel,2.46*s,1.7,z,.03,3.4,.17);
      block(rail,2.44*s,.26,z,.025,.52,.15);
      block(blue,2.72*s,1.21,z+.47,.06,1.53,.043).rotation.x=.71;
      block(0x8aa4b8,2.78*s,2.25,z+.52,.08,.63,.93,1);
      for(let k=0;k<4;k++)block(black,2.65*s,2.25,z+.21+.21*k,.07,.66,.02);
    }
    // Dockside loading platforms. Foreground left open for the dolly.
    for(let i=0;i<2;i++){
      const x=(1.58+i*.51)*s;
      for(const z of [-2.94,-1.92,-.9]){
        block(steel,x,1.42,z,.073,2.84,.09);
        block(dark,x,.13,z,.093,.26,.12);
        block(rail,x,.34,z,.08,.17,.102);
      }
    }
    for(let i=0;i<3;i++){
      const y=.51+i*.73;
      block(black,1.84*s,y,-1.92,.62,.068,2.12);
      block(rail,1.52*s,y,-1.92,.046,.078,2.12);
      for(const h of [.13,.21])block(rail,1.53*s,y+h,-1.92,.009,.01,2.06);
      for(let j=0;j<9;j++)block(rail,1.53*s,y+.112,-2.94+j*.255,.011,.224,.011);
      block(steel,1.84*s,y,-.9,.62,.062,.071);
      block(0xffcc84,1.84*s,y-.048,-.855,.49,.018,.02,2.2);
      block(0xffdfb2,1.51*s,y-.045,-1.84,.022,.021,1.83,2.1);
    }
    for(let j=0;j<4;j++){
      const z=-2.58+j*.46;
      block(0x30434b,1.92*s,.187,z,.46,.37,.39);
      for(const y of [.04,.32])block(dark,1.92*s,y,z,.48,.035,.42);
    }
    for(let i=0;i<3;i++)block(i===1?rail:steel,2.35*s,1.36+i*.088,-.56,.074,.069,6.2);
    block(0xffcc86,1.36*s,1.97,-3.4,.25,.04,.035,6);
    for(let j=0;j<3;j++){
      block(0xffcb8c,1.33*s+j*.055,.235,-2.67,.038,.038,.035,6);
    }
  }
  block(steel,0,3.2,-3.65,7.3,.47,.24);
  const frame=batch(solids), practicals=batch(lamps,false);
  frame.castShadow=frame.receiveShadow=false;
  practicals.material.fog=false;
  // Bake daylight, warm spill and high-bay dust into the wall colours.
  // The glow is confined to architecture, leaving steel silhouettes crisp.
  frame.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 hallPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nhallPos=position;');
    shader.fragmentShader='varying vec3 hallPos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 q=vec3(abs(hallPos.x),hallPos.yz);
      vec3 b=q-vec3(1.34,1.4,-3.4);
      float shaft=exp(-dot(b.xz,b.xz)*8.)*smoothstep(0.,1.,q.y);
      vec2 lamp = vec2(mod(q.y-.095,.73)-.365,q.z+.87);
      float pool=exp(-dot(lamp,lamp)*19.)*smoothstep(1.26,1.64,q.x);
      outgoingLight+=vec3(.73,.37,.105)*(.22*shaft+.24*pool);
      outgoingLight+=vec3(.07,.12,.17)*smoothstep(1.5,3.6,-q.z);
      #include <opaque_fragment>
    `);
  };
  scene.add(frame,practicals);
  return scene;
}

// Hydraulic service cradle. The y axis stretches to the fuselage centre.
function lift(){
  const parts=new T.Group();
  for(const [y,h,r,c] of [[.054,.108,.93,0x293543],[.262,.32,.58,0xc0802d],
    [.45,.092,.6,0x19242e],[.65,.31,.39,0x788890],[.8,.092,.47,0x1f2936],
    [.92,.16,.65,0x374452]]){
    const cylinder=new T.Mesh(new T.CylinderGeometry(r,r,h,32),new T.MeshBasicMaterial({color:c}));
    cylinder.position.y=y;
    parts.add(cylinder);
  }
  return batch(parts);
}

export class Hangar {
  readonly root=new T.Group();
  // Small contact shadows stay at the feet of the stationary ground crew.
  private shade=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`varying vec2 q;
        void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 q;
        void main(){float f=max(0.,1.-dot(q,q));gl_FragColor=vec4(.004,.006,.008,.78*f*f);}`,
    }),6);
  private bay=hall();
  private props:T.Mesh[];
  private cradle=lift();
  constructor(){
    this.root.scale.setScalar(.2);
    const crane=batch(hoist());
    crane.position.z=-1.26;
    crane.castShadow=crane.receiveShadow=false;
    this.bay.add(crane);
    this.props=[...hangarCrew().children,...hangarTools().children].map(o=>batch(o));
    for(const p of this.props) p.castShadow=false;
    this.root.add(this.bay,...this.props,this.cradle,this.shade);
  }
  fit(radius:number, liftHeight:number){
    const r=radius*5;
    this.bay.scale.setScalar(Math.max(4,r));
    this.cradle.visible=liftHeight>0;
    const width=Math.max(.62,r*.15);
    this.cradle.scale.set(width,liftHeight*5,width);
    const flank=r+.32;
    const contact=new T.Matrix4();
    const place=(i:number,x:number,z:number,yaw:number)=>{
      this.props[i].position.set(x,.014,z);
      this.props[i].rotation.y=yaw;
      contact.makeRotationY(yaw).scale(i===3?new T.Vector3(5,1,3.2):i===5?new T.Vector3(4,1,1.85):new T.Vector3(1.32,1,1.53));
      this.shade.setMatrixAt(i,contact.setPosition(x,.017,z));
    };
    place(0,-flank*.88,flank*.57,2.16);
    place(1,-flank*.88-.89,flank*.57-.45,1.07);
    place(2,flank*.85,flank*.61,-1.83);
    place(3,flank*(r<5?1.09:1.26),-flank*.12,-1.13);
    place(4,-flank-.69,-flank*.13,1.32);
    place(5,-flank*.85,-flank*.78,.24);
    this.shade.instanceMatrix.needsUpdate=true;
    this.shade.computeBoundingSphere();
  }
  update(range:boolean){
    this.root.visible=!range;
  }
}
