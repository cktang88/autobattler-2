// node scripts/3d/mech-load.ts [--far] [--all | titan:,avenger,cannon lance:massdriver ...]
// Each JSON line describes a neutral, fitted Foundry model. W is the hull
// width in model units. Distances use W (+X forward, +Y up, +Z across),
// volume W³ and moments game weight × W². Pins and waist CG are relative
// to the waist, weapon CG to its pin. Frame mass share and torque remain
// tuning parameters in mechLoad.ts. Rendered metal cannot determine either.
import * as T from 'three';
import { buildFoundryUnit } from '../../src/client/proto3d/foundry/index.ts';
import { frameDrive, frameErrors } from '../../src/shared/frames.ts';
import { mechLoad } from '../../src/shared/mechLoad.ts';
import { CHASSIS_BY_ID, MODULE_BY_ID } from '../../src/shared/parts.ts';
import { computeStats } from '../../src/shared/stats.ts';
import type { Design } from '../../src/shared/types.ts';
import { serviceFits } from './service-fits.ts';

// Integrate each tapered solid as signed tetrahedra with apex at the
// measurement origin. Uniform density within a package approximates solid
// castings. Intersecting parts count twice and open sheets can bias results.
export function solidMoments(meshes:T.Mesh[], origin:T.Object3D, width:number) {
  const frame=origin.matrixWorld.clone().invert();
  const a=new T.Vector3(), b=a.clone(), c=a.clone(), n=a.clone(), sum=a.clone();
  const center=new T.Vector3(), second=new T.Vector3();
  let volume=0;
  for(const mesh of meshes){
    const m=new T.Matrix4().multiplyMatrices(frame,mesh.matrixWorld);
    const {index,attributes:{position}}=mesh.geometry;
    const vertex=(v:T.Vector3,i:number)=>v.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(m).divideScalar(width);
    const first=new T.Vector3(), square=new T.Vector3();
    let size=0;
    for(let i=0;i<(index?.count??position.count);i+=3){
      vertex(a,i); vertex(b,i+1); vertex(c,i+2);
      const v=a.dot(n.crossVectors(b,c))/6;
      size+=v;
      sum.copy(a).add(b).add(c);
      first.addScaledVector(sum,v/4);
      sum.multiply(sum).add(a.multiply(a)).add(b.multiply(b)).add(c.multiply(c));
      square.addScaledVector(sum,v/20);
    }
    // Mirroring reverses a whole mesh. Keep individual face signs intact.
    volume+=Math.abs(size);
    center.addScaledVector(first,Math.sign(size));
    second.addScaledVector(square,Math.sign(size));
  }
  if(!(volume>0))throw Error('Missing solid volume');
  center.divideScalar(volume);
  const variance=second.divideScalar(volume).sub(center.clone().multiply(center));
  return {volume,center,variance};
}

// Contact bounds at double stance, including the tread just above ground.
// This rectangle alone cannot establish stability during a stride.
function dimensions(root:T.Object3D,width:number) {
  const bounds=new T.Box3(),feet=new T.Box3(),point=new T.Vector3();
  root.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    const pos=o.geometry.attributes.position;
    const sole=o.name.startsWith('shoe');
    for(let i=0;i<pos?.count;i++){
      point.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).divideScalar(width);
      bounds.expandByPoint(point);
      if(sole&&point.y<.016)feet.expandByPoint(point);
    }
  });
  if(feet.isEmpty())throw Error('No standing contacts');
  return {size:bounds.getSize(point).toArray(),feet:{x:[feet.min.x,feet.max.x],z:[feet.min.z,feet.max.z]}};
}

export function measureFit(d:Design,far=false) {
  const load=mechLoad(d);
  if(!load)throw Error('Expected an armed biped');
  const rig=buildFoundryUnit(d,0,far,()=>new T.Mesh());
  rig.root.updateMatrixWorld(true);
  const {W,turrets}=rig;
  // Empty sockets disappear in the renderer, equipment bays do not.
  const slots=d.mounts.flatMap((id,i)=>id?[i]:[]);
  const waist=turrets[slots.indexOf(load.lead)].yaw;
  const frame:T.Mesh[]=[], packages=turrets.map(()=>[] as T.Mesh[]);
  waist.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    // fitGun prefixes every moving casting with its turret index. This
    // also finds the fixed Storm Tower receiver carried directly by yaw.
    const id=/^\d+/.exec(o.name);
    (id?packages[+id[0]]:frame).push(o);
  });
  const torso=solidMoments(frame,waist,W);
  const radius=Math.sqrt(torso.variance.x+torso.variance.z+torso.center.x**2+torso.center.z**2);
  let payload=0;
  const guns=slots.flatMap((slot,i)=>{
    const id=d.mounts[slot]!, mod=MODULE_BY_ID.get(id)!;
    if(mod.kind!=='weapon')return [];
    const pitch=turrets[i].pitch;
    const pin=waist.worldToLocal(pitch.getWorldPosition(new T.Vector3())).divideScalar(W);
    const {volume,center,variance}=solidMoments(packages[i],pitch,W);
    // At neutral aim each bore is parallel to X. axialRg corresponds to
    // the calibration in mechLoad. Pitch also includes the vertical spread.
    const axialRg=Math.sqrt(variance.x);
    const pitchRg=Math.sqrt(variance.x+variance.y+center.x**2+center.y**2);
    payload+=mod.weight*((pin.x+center.x)**2+(pin.z+center.z)**2+variance.x+variance.z);
    return [{slot,id,weight:mod.weight,volume,pin:pin.toArray(),cg:center.toArray(),axialRg,pitchRg}];
  });
  return {fit:d.chassis+':'+d.mounts.join(',').replace(/,+$/,''),far,W,weight:computeStats(d).weight,
    ...dimensions(rig.root,W),waist:{volume:torso.volume,cg:torso.center.toArray(),radius},guns,payload,
    runtime:{cg:[load.x,load.z],bare:load.bare,payload:load.inertia-load.bare,inertia:load.inertia}};
}

const samples:Record<string,string>={
  warlord:',cannon,cannon',titan:'massdriver,avenger,cannon',lance:'massdriver,cannon',monolith:'avenger,cannon',
};

function design(spec:string):Design {
  const [chassis,fit=samples[chassis],extra]=spec.split(':');
  if(!Object.hasOwn(samples,chassis)||extra!==undefined)throw Error('Unknown fit '+spec);
  const ch=CHASSIS_BY_ID.get(chassis)!, ids=fit.split(',');
  if(ids.length>ch.mounts.length)throw Error('Too many stations on '+spec);
  const d={chassis,name:chassis,id:chassis,mobility:frameDrive(chassis),mounts:ch.mounts.map((_,i)=>ids[i]||null)};
  const errors=frameErrors(d);
  if(errors.length)throw Error(spec+' '+errors.join(', '));
  return d;
}

if(import.meta.main){
  const args=process.argv.slice(2);
  const fits=args.filter(a=>a!=='--far');
  const designs=fits.length===1&&fits[0]==='--all'
    ? serviceFits.filter(d=>Object.hasOwn(samples,d.chassis))
    : (fits.length?fits:Object.keys(samples)).map(design);
  for(const d of designs){
    const result=measureFit(d,args.includes('--far'));
    console.log(JSON.stringify(result,(_,n)=>typeof n==='number'?+n.toFixed(6):n));
  }
}
