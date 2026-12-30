// Inspect the meshes that actually reach the battle batches, including
// integrated and paired weapons that bypass a standalone gun builder.
// node scripts/3d/muzzle-audit.ts [chassis...]
import * as T from 'three';
import {MODULE_BY_ID} from '../../src/shared/parts.ts';
import {buildFoundryUnit} from '../../src/client/proto3d/foundry/index.ts';
import {serviceFits} from './service-fits.ts';

const modes=process.argv.slice(2);
for(const ch of modes){
  if(!serviceFits.some(d=>d.chassis===ch))throw new Error('No fitted weapons for '+ch);
}
const seen=new Set<string>(),guns=new Set<string>();
const hit=new T.Vector3(),world=new T.Vector3(),axis=new T.Vector3();
const report=new Map<string,Set<string>>();
const inspected=new Set<string>(),blocked=new Map<string,string>();
const closest:T.Intersection[]=[],ray=new T.Raycaster();
let checked=0,probes=0;
for(const d of serviceFits){
  if(modes.length && !modes.includes(d.chassis))continue;
  const slots=d.mounts.flatMap((id,i)=>id?[i]:[]);
  const count=slots.length;
  // A gun can lead a formation or share a support. Probe each
  // occupancy separately, retaining gaps in the original station IDs.
  const keys=d.mounts.map((id,i)=>[d.chassis,i,id,count].join('/'));
  if(!d.mounts.some((id,i)=>id&&!seen.has(keys[i])))continue;
  for(const far of [true,false]){
    const u=buildFoundryUnit(d,0,far,()=>new T.Mesh());
    u.root.updateMatrixWorld(true);
    const parts:T.Mesh[]=[];
    u.root.traverse(o=>{if(o instanceof T.Mesh&&o.geometry.attributes.uv)parts.push(o);});
    for(const [i,t] of u.turrets.entries()){
      const slot=slots[i];
      if(!t?.muzzles.length)continue;
      const id=d.mounts[slot]!;
      if(!id)continue;
      guns.add(id);
      seen.add(keys[slot]);
      const pins=t.muzzles.map(m=>{
        const p=m.getWorldPosition(new T.Vector3());
        const a=new T.Vector3().setFromMatrixColumn(m.matrixWorld,0).normalize();
        return {p,a,length:Math.abs(world.setFromMatrixPosition(t.pitch.matrixWorld).sub(p).dot(a))};
      });
      const train:T.Mesh[]=[];
      let light=0,hot=0;
      for(const part of parts){
        // Only this gun's pitch train, excluding the livery and the hull.
        let parent:T.Object3D|null=part.parent;
        while(parent && parent!==t.pitch && parent!==t.yaw)parent=parent.parent;
        if(parent!==t.pitch)continue;
        train.push(part);
        const {uv,position:p,machine}=part.geometry.attributes;
        for(let j=0;j<p.count;j++){
          if(uv.getY(j)<=1 && machine?.getX(j)!==2)continue;
          hit.fromBufferAttribute(p,j).applyMatrix4(part.matrixWorld);
          for(const pin of pins){
            if(axis.subVectors(pin.p,hit).dot(pin.a)>.116*pin.length)continue;
            if(uv.getY(j)>1)light++;
            else hot++;
            break;
          }
        }
      }
      if(light){
        const key=id+' '+(far?'far':'near')+(hot?' powered':' fixed');
        let frames=report.get(key);
        if(!frames)report.set(key,frames=new Set());
        frames.add(d.chassis);
      }
      const mod=MODULE_BY_ID.get(id)!;
      // Check the exit axially as well as around its throat. Use the
      // actual world matrix and diameter so twin tubes, ventral guns and
      // yawed wrists have the same test. A clear sightline *ahead* of a
      // plugged tube would pass the deployment and fire-lane tests.
      if(mod.category!=='bomb' && mod.category!=='melee' && !['lightning','missile','rocket'].includes(mod.projectile??'')){
        inspected.add(id);
        for(const {p,a,length} of pins){
          const min=Math.max(.00002,length*.002);
          const radius=(t.boreDiameter??0)*.5;
          const vertical=new T.Vector3().setFromMatrixColumn(t.pitch.matrixWorld,1);
          const across=new T.Vector3().crossVectors(a,vertical).normalize();
          vertical.crossVectors(across,a);
          const lead=.04*length;
          ray.ray.direction.copy(a).negate();
          ray.far=lead+Math.max(.09*length,2*radius);
          let worst=Infinity;
          for(let k=-1;k<(radius?6:0);k++){
            const angle=.13+k*Math.PI/3;
            // Offset slightly to avoid hitting the central vertex
            // common to every triangle of a closing disk.
            const r=k<0 ? Math.max(radius,length*.003)*.001 : radius*.56;
            ray.ray.origin.copy(p).addScaledVector(a,lead)
              .addScaledVector(across,r*Math.cos(angle)).addScaledVector(vertical,r*Math.sin(angle));
            closest.length=0;
            ray.intersectObjects(train,false,closest);
            probes++;
            if(closest.length)worst=Math.min(worst,closest[0].distance-lead);
          }
          if(worst<min){
            const label=id+' '+(far?'far':'near')+' '+d.chassis+' station '+slot;
            const msg='depth '+worst.toFixed(5)+' radius '+radius.toFixed(5)+' length '+length.toFixed(4);
            blocked.set(label,msg);
          }
        }
      }
      checked++;
    }
  }
}
for(const [issue,frames] of [...report].sort())console.log(issue,[...frames].join(','));
console.log(guns.size,'weapons,',checked,'fitted stations with locators,',report.size,'groups with static light near an exit');
for(const [label,msg] of [...blocked].sort())console.log(label,msg);
console.log(inspected.size,'barrel weapons,',probes,'triangle probes,',blocked.size,'blocked');
if(!checked||report.size||blocked.size)process.exitCode=1;
