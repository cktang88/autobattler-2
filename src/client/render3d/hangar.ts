// One battle cell is five metres. The machinery and personnel stay in metres
// regardless of the width of the service bay or the orbit camera's fit.
import * as T from 'three';
import { hangarCrew } from './hangarCrew.ts';
import { hangarTools } from './hangarTools.ts';
import { maintenanceHall } from './maintenanceHall.ts';
import { hoist } from './hoist.ts';
import { accessBridge } from './accessBridge.ts';
import { hangarScatter } from './hangarScatter.ts';
import { aircraftJack, jackStands } from './hangarJacks.ts';
import type { Rig } from './units-adapter.ts';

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

function lift(){
  const leg=batch(aircraftJack());
  const stand=new T.InstancedMesh(leg.geometry,leg.material,4);
  stand.name='Wing and keel service tripods';
  stand.castShadow=stand.receiveShadow=true;
  return stand;
}

export class Hangar {
  readonly root=new T.Group();
  // Small contact shadows stay at the feet of the stationary ground crew.
  readonly shade=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`varying vec2 q;
        void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 q;
        void main(){float f=max(0.,1.-dot(q,q));gl_FragColor=vec4(.004,.006,.008,.78*f*f);}`,
    }),6);
  readonly scatter=hangarScatter();
  private readonly hall:ReturnType<typeof maintenanceHall>;
  private crane:T.Mesh;
  readonly cranePose = {value:new T.Vector2(-1.26,1)};
  get maps(){ return this.hall.maps; }
  private props:T.Mesh[];
  private cradle=lift();
  private bridge=batch(accessBridge());
  private bridgeBase:Float32Array;
  constructor(redraw:()=>void=()=>{}){
    this.hall=maintenanceHall(redraw);
    const bay=this.hall.group;
    this.root.scale.setScalar(.2);
    this.bridge.name='Port gallery access arm';
    this.bridge.castShadow=false;
    this.bridgeBase=new Float32Array(this.bridge.geometry.attributes.position.array);
    bay.add(this.bridge);
    const crane=this.crane=batch(hoist());
    crane.name='Double girder service crane';
    crane.position.z=-1.26;
    crane.castShadow=crane.receiveShadow=false;
    bay.add(crane,this.scatter);
    this.props=[...hangarCrew().children,...hangarTools().children].map(o=>batch(o));
    for(const p of this.props) p.castShadow=false;
    this.root.add(bay,...this.props,this.cradle,this.shade);
  }
  fit(radius:number, liftHeight:number, vehicleHeight=0, rig?:Rig){
    const r=radius*5;
    this.hall.group.scale.setScalar(Math.max(4,r));
    // The tall inspection bay has longer uprights. Leave clearance
    // above the aerials while keeping both footings on the concrete.
    const tall=T.MathUtils.smoothstep(vehicleHeight/Math.max(.8,radius),1.02,1.41);
    this.crane.scale.y=1+tall*.168;
    this.crane.position.z=-1.26-.26*tall;
    this.scatter.position.copy(this.crane.position);
    this.scatter.scale.copy(this.crane.scale);
    this.cranePose.value.set(this.crane.position.z,this.crane.scale.y);
    this.cradle.visible=liftHeight>0;
    if(this.cradle.visible){
      const mounts=rig?jackStands(rig,radius):[new T.Matrix4().makeScale(.1,liftHeight,.1)];
      const metres=new T.Matrix4().makeScale(5,5,5);
      this.cradle.count=mounts.length;
      mounts.forEach((m,i)=>this.cradle.setMatrixAt(i,m.premultiply(metres)));
      this.cradle.instanceMatrix.needsUpdate=true;
      this.cradle.computeBoundingBox();
      this.cradle.computeBoundingSphere();
    }else if(this.cradle.count){
      this.cradle.count=0;
      this.cradle.computeBoundingBox();
      this.cradle.computeBoundingSphere();
    }
    const flank=r+.32;
    const contact=new T.Matrix4();
    const place=(i:number,x:number,z:number,yaw:number,deck=0)=>{
      this.props[i].position.set(x,deck+.014,z);
      this.props[i].rotation.y=yaw;
      contact.makeRotationY(yaw).scale(i===3?new T.Vector3(5,1,3.2):i===5?new T.Vector3(4,1,1.85):new T.Vector3(1.32,1,1.53));
      this.shade.setMatrixAt(i,contact.setPosition(x,deck+.017,z));
    };
    place(0,-flank*.88,flank*.57,2.16);
    // Large bays have a retractable gallery instead of a tiny set
    // of steps. Keep the handrail and the technician in actual metres.
    const raised=this.bridge.visible=r>=14;
    this.props[5].visible=!raised;
    if(raised){
      const high=vehicleHeight*5>r*.88, deck=high?.709:.374;
      this.bridge.position.set(0,deck,-.114);
      this.bridge.scale.z=Math.min(1,21/r);
      const g=this.bridge.geometry,p=g.attributes.position;
      for(let j=0;j<p.count;j++){
        const h=this.bridgeBase[3*j+1];
        p.setY(j,h>0?h/r:h);
      }
      p.needsUpdate=true;
      g.computeBoundingBox();
      g.computeBoundingSphere();
      place(1,-1.261*r,-.115*r,1.25,deck*r);
    }else place(1,-flank*.88-.89,flank*.57-.45,1.07);
    place(2,flank*.85,flank*.61,-1.83);
    place(3,Math.max(r+1.18,flank*1.22),-flank*.238,-1.17);
    place(4,-flank-.69,-flank*.13,1.32);
    if(raised)this.shade.setMatrixAt(5,contact.makeScale(0,0,0));
    else place(5,-flank*.85,-flank*.80,.544);
    this.shade.instanceMatrix.needsUpdate=true;
    this.shade.computeBoundingSphere();
  }
  update(range:boolean,yaw=0,eyeHeight=0){
    this.hall.setEyeHeight(eyeHeight/this.root.scale.y);
    this.cradle.rotation.y=yaw;
    this.root.visible=!range;
  }
}
