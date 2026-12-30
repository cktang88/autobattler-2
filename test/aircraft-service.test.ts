// AIRFRAME_AUDIT=1 node --test test/aircraft-service.test.ts checks every
// legal combination, including one-sided stores. The ordinary suite exercises
// every airframe and the awkward central packs with an offset camera.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { serviceFits } from '../scripts/3d/service-fits.ts';
import { CHASSIS, MOBILITY_BY_ID } from '../src/shared/parts.ts';
import { frameDrive } from '../src/shared/frames.ts';
import { Hangar } from '../src/client/render3d/hangar.ts';
import { setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { toolStop } from '../src/client/render3d/bore-clearance.ts';
import type { Rig } from '../src/client/render3d/units-adapter.ts';

const canvas = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
const globals=globalThis as {document?:unknown};
globals.document ??= {createElement:()=>({getContext:()=>canvas})};
setFoundryEnabled(true);
const {UnitLayer}=await import('../src/client/render3d/units-adapter.ts');

// Three conservative boxes enclose the full pad, sloping braces and
// projecting feet. A clear vertical ray alone could miss a missile fin.
function checkPost(rig:Rig,stand:T.Matrix4) {
  const from = new T.Vector3().applyMatrix4(stand);
  const contact = new T.Vector3(0,1,0).applyMatrix4(stand);
  const stop = contact.clone().setY(rig.root.position.y+rig.hull[3]+1);
  assert.ok(Math.abs(from.y)<1e-6);
  const parts=rig.tpl.solids;
  assert.ok(toolStop(parts,rig,from,stop));
  assert.ok(contact.distanceTo(stop)<.0002,'saddle meets the underside');
  const local=stand.clone().invert();
  const bands=[[1.11,.30],[.69,.54],[.39,1.001]].map(([w,y])=>
    new T.Box3(new T.Vector3(-w,0,-w),new T.Vector3(w,y,w)));
  const matrix=new T.Matrix4(),box=new T.Box3(),tri=new T.Triangle();
  for(const [i,mesh] of parts.meshes.entries()){
    if(parts.owner[i]===-1 || (mesh.material as T.Material).transparent)continue;
    rig.meshMatrix(i,matrix);
    matrix.premultiply(local);
    const g=mesh.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    box.copy(g.boundingBox!).applyMatrix4(matrix);
    if(!bands.some(b=>b.intersectsBox(box)))continue;
    const idx=g.index?.array,p=g.attributes.position;
    for(let t=0;t<(idx?.length??p.count);t+=3){
      tri.a.fromBufferAttribute(p,idx?idx[t]:t).applyMatrix4(matrix);
      tri.b.fromBufferAttribute(p,idx?idx[t+1]:t+1).applyMatrix4(matrix);
      tri.c.fromBufferAttribute(p,idx?idx[t+2]:t+2).applyMatrix4(matrix);
      if(bands.some(b=>b.intersectsTriangle(tri)))assert.fail('stand touches '+mesh.name);
    }
  }
}

const cases:Record<string,string[]> = {
  drone:['rocketL'], gunship:['ac40','ac40'], deltawing:['clusterbombs'],
  bomberhull:['heavybomb','heavybomb'], strikejet:['guidedrocket'], stratobomber:['bombs','bombs'],
  strategic:['bombs','','heavybomb'], superfortress:['ac40','heavybomb'],
  heavyheli:['rockets','rockets'], carrier:['avenger','sam'], dreadnought:['siegeplasma','cannon']
};
for(const ch of CHASSIS){
  const mobility=frameDrive(ch.id);
  if(MOBILITY_BY_ID.get(mobility)?.kind!=='air')continue;
  const fits=serviceFits.filter(f=>f.chassis===ch.id);
  const sample=fits.find(f=>cases[ch.id]?.every((m,i)=>(f.mounts[i]??'')===m))??fits[0];
  const empty={id:ch.id,name:ch.name,chassis:ch.id,mobility,mounts:[]};
  for(const d of process.env.AIRFRAME_AUDIT?[empty,...fits]:[sample]){
    test(ch.id+' '+d.mounts.join('/')+' seats all four jacks clear of the installed weapons',()=>{
      const layer=new UnitLayer();
      try{
        const rig=layer.acquire(d,0),hangar=new Hangar();
        const yaw=1.347;
        rig.root.rotation.y=yaw;
        rig.root.position.y=(ch.id==='drone'?.132:.24)-rig.hull[2];
        rig.update(0);
        const [w,l]=ch.footprint??[ch.size,ch.size];
        hangar.fit(Math.max(.68,Math.hypot(w,l)*.55),.3,1,rig);
        const lift=hangar.root.getObjectByName('Wing and keel service tripods') as T.InstancedMesh;
        assert.equal(lift.count,4);
        for(const angle of [yaw,-.467]){
          hangar.update(false,angle);
          hangar.root.updateMatrixWorld(true);
          rig.root.rotation.y=angle;
          rig.dirty=true;
          rig.update(0);
          for(let i=0;i<4;i++){
            const m=new T.Matrix4();
            lift.getMatrixAt(i,m);
            checkPost(rig,m.premultiply(lift.matrixWorld));
          }
        }
      }finally{layer.dispose();}
    });
  }
}
