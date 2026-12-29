// One battle cell is five metres. The machinery and personnel stay in metres
// regardless of the width of the service bay or the orbit camera's fit.
import * as T from 'three';
import { hangarCrew } from './hangarCrew.ts';
import { hangarTools } from './hangarTools.ts';
import { DEFAULT_YAW } from './stage-math.ts';

// Flatten static, individually painted pieces into one vertex-colour mesh.
// Keep independent transforms only for items that move between bays.
function batch(root:T.Object3D, lit=true) {
  const positions:number[]=[], normals:number[]=[], colors:number[]=[];
  const v=new T.Vector3(), normal=new T.Matrix3();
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
    const color=mat.color;
    for(let i=0;i<(geo.index?.count ?? a.position.count);i++){
      const j=geo.index?.getX(i) ?? i;
      v.fromBufferAttribute(a.position,j).applyMatrix4(matrix);
      positions.push(v.x,v.y,v.z);
      v.fromBufferAttribute(a.normal,j).applyNormalMatrix(normal);
      normals.push(v.x,v.y,v.z);
      colors.push(color.r,color.g,color.b);
    }
    meshes.add(geo);materials.add(mat);
  });
  meshes.forEach(g=>g.dispose());
  materials.forEach(m=>m.dispose());
  const g=new T.BufferGeometry();
  for (const [name,values] of [['position',positions],['normal',normals],['color',colors]] as const)
    g.setAttribute(name,new T.Float32BufferAttribute(values,3));
  const m=lit?new T.MeshStandardMaterial({vertexColors:true,roughness:.69,metalness:.27})
    :new T.MeshBasicMaterial({vertexColors:true});
  const result=new T.Mesh(g,m);
  result.castShadow=result.receiveShadow=lit;
  return result;
}

// Repeat one full-height structural bay. Braces, cable runs, lamp troughs,
// wall panels and the mezzanine are aligned with the same column spacing.
function gantry() {
  const structure=new T.Group(), lamps=new T.Group();
  const cube=new T.BoxGeometry();
  const graphite=0x151e27, steel=0x33414a, deck=0x52626b, paint=0xc0802d;
  function block(col:number,x:number,y:number,z:number,l:number,h:number,d:number,glow=false) {
    const mesh=new T.Mesh(cube,new T.MeshBasicMaterial({color:col}));
    mesh.scale.set(l,h,d);mesh.position.set(x,y,z);
    (glow?lamps:structure).add(mesh);
    return mesh;
  }
  block(graphite,0,24,-.32,6,48,.48);
  for(let level=0;level<6;level++){
    const y=8*level;
    for(const s of [-1,1]){
      block(steel,1.38*s,y+3.9,-.04,2.66,7.74,.12);
      block(graphite,1.38*s,y+1.66,.08,2.48,2.92,.18);
      for(let j=0;j<9;j++) block(steel,1.38*s,y+.33+j*.308,.16,2.37,.252,.11);
      block(deck,1.44*s,y+5.7,.17,.18,4.42,.21).rotation.z=s*.63;
    }
    block(steel,-2.84,y+4,.2,.33,8,.57);
    block(deck,-2.84,y+4,.51,.49,8,.09);
    block(paint,-2.84,y+1,.57,.38,1.98,.05);
    block(graphite,0,y+3.52,.58,6,.29,1.43);
    block(deck,0,y+3.38,1.24,6,.16,.11);
    for(let i=0;i<5;i++)block(paint,-2.95+1.2*i,y+4.2,1.24,.045,1.06,.045);
    for(const offset of [3.86,4.26,4.73])block(paint,0,y+offset,1.24,6,.04,.04);
    for(let i=0;i<3;i++){
      block(i===1?0x885130:graphite,0,y+7.05+i*.26,.36,6,.14,.19);
      block(deck,1.97,y+7.05+i*.26,.36,.13,.19,.22);
    }
    block(graphite,0,y+3.14,1.17,3.95,.28,.24);
    for(const s of [-1,1])block(0xbce6ff,.89*s,y+3.12,1.308,1.67,.085,.028,true);
    block(0xff8436,-2.84,y+2.53,.61,.166,.15,.08,true);
    block(graphite,0,y+6.04,.46,4.68,1.47,.41);
    for(let n=0;n<6;n++){
      block(n%3===1?0x233542:0x3c5563,-1.87+n*.75,y+6.05,.68,.692,1.18,.062);
      block(0xacd9f6,-1.87+n*.75,y+6.49,.72,.48,.04,.04,true);
    }
  }
  return [batch(structure),batch(lamps,false)];
}


// The doors span several structural bays. Their face is forward of the
// catwalks so the entire painted opening stays clear at any viewing angle.
function door() {
  const parts=new T.Group(), cube=new T.BoxGeometry();
  function plate(col:number,x:number,y:number,z:number,w:number,h:number,d:number){
    const mesh=new T.Mesh(cube,new T.MeshBasicMaterial({color:col}));
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
    parts.add(mesh);
  }
  plate(0x101821,0,.5,1.38,1,1,.1);
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      plate(0x2a3944,.222*side,.096+.185*i,1.46,.428,.178,.08);
      plate(0x43515b,.222*side,.176+.185*i,1.53,.428,.006,.08);
    }
    for(const x of [.02,.397,.45]){
      plate(0x19242e,x*side,.46,1.55,.013,.92,.12);
    }
    plate(0x43515b,.471*side,.47,1.06,.052,.94,1.5);
    plate(0x9e6626,.464*side,.131,1.82,.028,.261,.04);
    plate(0x9e6626,.033*side,.46,1.52,.006,.91,.03);
    plate(0x43515b,.14*side,.47,1.52,.1,.008,.034);
    plate(0x43515b,.14*side,.51,1.52,.1,.008,.034);
    plate(0x738d96,.28*side,.963,1.73,.35,.009,.03);
  }
  plate(0x33454f,0,.947,1.52,.99,.041,.36);
  const gate=batch(parts);
  gate.castShadow=false;
  return gate;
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
  private walls:T.Group[]=[];
  private props:T.Mesh[];
  private half=0;
  private cradle=lift();
  private eye=new T.Vector3();
  constructor(){
    this.root.scale.setScalar(.2);
    this.root.rotation.y=-DEFAULT_YAW;
    const panel=gantry(), gate=door();
    for(let i=0;i<4;i++){
      const wall=new T.Group();
      wall.rotation.y=i*Math.PI/2;
      for(const part of panel){
        const row=new T.InstancedMesh(part.geometry,part.material,36);
        row.receiveShadow=false;
        wall.add(row);
      }
      wall.add(gate.clone());
      this.root.add(wall);this.walls.push(wall);
    }
    this.props=[...hangarCrew().children,...hangarTools().children].map(o=>batch(o));
    this.root.add(...this.props,this.cradle);
  }
  fit(radius:number, liftHeight:number) {
    const r=radius*5;
    this.cradle.visible=liftHeight>0;
    const width=Math.max(.62,r*.13);
    this.cradle.scale.set(width,liftHeight*5,width);
    this.half=Math.max(7,Math.ceil((r*1.24+3.7)/3)*3);
    const bays=this.half/3;
    const m=new T.Matrix4();
    for(const wall of this.walls) for(const piece of wall.children){
      if(!(piece instanceof T.InstancedMesh)){
        piece.position.z=-this.half;
        piece.scale.set(this.half*1.04,Math.min(47,this.half*.83),1);
        continue;
      }
      const row=piece;
      row.count=Math.min(bays,row.instanceMatrix.count);
      for(let i=0;i<row.count;i++)row.setMatrixAt(i,m.makeTranslation(6*(i-(row.count-1)/2),0,-this.half));
      row.instanceMatrix.needsUpdate=true;
      row.computeBoundingSphere();
    }
    // Ground crews approach the flank, keeping clear of the moving lift.
    const flank=liftHeight>0?r*.76:r+.36;
    const place=(i:number,x:number,z:number,yaw:number)=>{
      this.props[i].position.set(x,.014,z);
      this.props[i].rotation.y=yaw;
    };
    place(0,-flank*.86,flank*.58,2.16);
    place(1,-flank*.86-.89,flank*.58-.45,1.07);
    place(2,flank*.74,flank*.76,-1.83);
    place(3,flank+.87,-flank*.28,-1.28);
    place(4,-flank-.81,flank*.19-.7,1.32);
    place(5,-flank*.86,-flank*.78,.24);
  }
  update(camera:T.Camera,range:boolean) {
    this.root.visible=!range;
    if(range)return;
    this.root.worldToLocal(this.eye.copy(camera.position));
    // Cut away the camera-facing walls on orbit. Keep the far gantry
    // visible under steep inspection angles without enclosing the camera.
    const {x,z}=this.eye;
    const cut=this.half*.8;
    this.walls[0].visible=-z<cut;
    this.walls[1].visible=-x<cut;
    this.walls[2].visible=z<cut;
    this.walls[3].visible=x<cut;
  }
}
