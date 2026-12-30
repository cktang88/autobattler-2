import * as T from 'three';
import { toolStop } from './bore-clearance.ts';
import type { Rig } from './units-adapter.ts';

// Stations on bulkheads and wing carry-through spars. Longitudinal and
// lateral offsets are fractions of the bare airframe, independent of stores.
// [rear X, rear half-span, front X, front half-span], local +X forward.
const stations:Record<string,readonly [number,number,number,number]> = {
  drone:         [-.15,.134, .218,.177],
  gunship:       [-.16,.125, .141,.098],
  deltawing:     [-.18,.254, .158,.154],
  interceptor:   [-.21,.199, .146,.112],
  bomberhull:    [-.21,.310, .157,.305],
  strikejet:     [-.18,.154, .185,.137],
  stratobomber:  [-.19,.159, .142,.253],
  strategic:     [-.21,.228, .113,.266],
  superfortress: [-.18,.184, .227,.071],
  heavyheli:     [-.16,.118, .174,.082],
  carrier:       [-.24,.232, .163,.461],
  dreadnought:   [-.21,.267, .210,.263],
};

// Transform nearby moving parts into stand space once per refit. A
// vertical ray would miss a winglet grazing a brace beside the ram.
// The three bands enclose the feet, staying bars and full saddle.
const bounds = [[1.11,.30],[.69,.54],[.39,1.001]].map(([w,y])=>
  new T.Box3(new T.Vector3(-w,0,-w),new T.Vector3(w,y,w)));

function clearance(rig:Rig){
  const {meshes,owner}=rig.tpl.solids;
  const weapons=meshes.flatMap((mesh,i)=>{
    const g=mesh.geometry;
    if(owner[i]===-1 || (mesh.material as T.Material).transparent||!g.attributes.position)return [];
    if(!g.boundingBox)g.computeBoundingBox();
    const world=new T.Matrix4();
    rig.meshMatrix(i,world);
    return [{world,g}];
  });
  const inverse=new T.Matrix4(),matrix=new T.Matrix4(),box=new T.Box3(),tri=new T.Triangle();
  return (stand:T.Matrix4)=>{
    inverse.copy(stand).invert();
    for(const {world,g} of weapons){
      matrix.multiplyMatrices(inverse,world);
      box.copy(g.boundingBox!).applyMatrix4(matrix);
      if(!bounds.some(b=>b.intersectsBox(box)))continue;
      const idx=g.index?.array,p=g.attributes.position;
      for(let t=0;t<(idx?.length??p.count);t+=3){
        tri.a.fromBufferAttribute(p,idx?idx[t]:t).applyMatrix4(matrix);
        tri.b.fromBufferAttribute(p,idx?idx[t+1]:t+1).applyMatrix4(matrix);
        tri.c.fromBufferAttribute(p,idx?idx[t+2]:t+2).applyMatrix4(matrix);
        if(bounds.some(b=>b.intersectsTriangle(tri)))return false;
      }
    }
    return true;
  };
}

// Fit the two ends independently to the bulkheads. Move both legs of
// each pair to the same service station so the load stays centred.
export function jackStands(rig:Rig,radius:number):T.Matrix4[] {
  const {unit,design,solids}=rig.tpl;
  const fit=stations[design.chassis]??[-.15,.12,.15,.12];
  const yaw=rig.root.rotation.y, c=Math.cos(yaw), s=Math.sin(yaw);
  const scale=rig.root.scale.x, clear=clearance(rig);
  const table=new T.Matrix4().makeRotationY(yaw);
  const from=new T.Vector3(),to=new T.Vector3(),size=new T.Vector3();
  const mount=new T.Matrix4(),world=new T.Matrix4(),points:T.Matrix4[]=[];
  function place(x:number,z:number){
    from.set(x*c+z*s,0,z*c-x*s);
    to.set(from.x,rig.root.position.y+rig.hull[3]+.04,from.z);
    if(!toolStop(solids,rig,from,to)||to.y<.04)return false;
    const width=Math.min(Math.abs(z)*.92,Math.max(.075,Math.min(radius*.083,to.y*.384)));
    mount.makeRotationY(Math.atan2(-z,x)).scale(size.set(width,to.y,width)).setPosition(x,0,z);
    return clear(world.multiplyMatrices(table,mount));
  }
  for(const i of [0,2]){
    station: for(const step of [0,.046,-.047,.086,-.086]){
      const x=(fit[i]+step)*unit.L*scale;
      for(const offset of [0,.023,-.026,.052,-.055,.083,-.091,.121,.166]){
        const half=fit[i+1]+offset;
        if(half<.042||half>.49)continue;
        const z=half*unit.W*scale;
        if(!place(x,-z))continue;
        const port=mount.clone();
        if(!place(x,z))continue;
        points.push(port,mount.clone());
        break station;
      }
    }
  }
  return points;
}

// A service tripod with a telescoping ram and a compliant saddle. One
// shared mesh for all four jacks. Height is fitted independently of spread.
export function aircraftJack(){
  const parts=new T.Group();
  const paint=(color:number,roughness:number,metalness:number)=>
    new T.MeshStandardMaterial({color,roughness,metalness});
  const boot=paint(0x171e26,.72,.09), steel=paint(0x505d64,.41,.76),
    chrome=paint(0xafbcc0,.235,.92), safety=paint(0xd18827,.49,.21);
  const cube=new T.BoxGeometry();
  function ring(mat:T.Material,y:number,top:number,bottom:number,end:number){
    const p=new T.Mesh(new T.CylinderGeometry(top,bottom,end-y,12,1,true),mat);
    p.position.y=(y+end)*.5;
    parts.add(p);
  }
  // Telescoping sections meet on the same radius so a grazing view
  // never sees the back of an open tube.
  ring(steel,0,.33,.51,.11);
  ring(safety,.11,.25,.33,.51);
  ring(boot,.51,.28,.25,.54);
  ring(steel,.54,.152,.28,.586);
  ring(chrome,.586,.152,.152,.874);
  ring(steel,.874,.36,.152,.92);
  ring(boot,.92,.36,.36,1);
  for(let i=0;i<3;i++){
    const foot=new T.Group();
    foot.rotation.y=i*2*Math.PI/3;
    const base=new T.Mesh(cube,steel),sole=new T.Mesh(cube,boot),stay=new T.Mesh(cube,safety);
    base.position.set(.619,.072,0);base.scale.set(.813,.068,.238);
    sole.position.set(.897,.022,0);sole.scale.set(.36,.044,.341);
    stay.position.set(.562,.278,0);stay.scale.set(.828,.077,.153);
    stay.rotation.z=-.492;
    foot.add(base,sole,stay);
    parts.add(foot);
  }
  return parts;
}
