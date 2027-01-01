import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts';
import {pinKey} from '../src/shared/sim/lanes.ts';
import {stops} from '../src/shared/sim/stops.generated.ts';
import {pins} from '../src/shared/sim/pins.generated.ts';

test('Viper clears the entire moving upper receiver at both elevation stops and through recoil',()=>{
  // A central vertical probe and a clear muzzle ray both missed the
  // AC40 feed entering the front of the race at full broadside lift.
  for(const weapon of ['ac40','tesla','cannon75','rockets'])for(const paired of [false,true]) {
    const mounts=[weapon,paired?weapon:null];
    const key=pinKey('gunship','rotor',mounts);
    for(const far of [true,false]) {
      const u=buildFoundryUnit({id:key,name:key,chassis:'gunship',mobility:'rotor',mounts},0,far,()=>new T.Mesh());
      u.root.scale.setScalar(foundryScale(u.S));
      u.root.updateMatrixWorld(true);
      for(const [index,t] of u.turrets.entries()) {
        const pivot=t.pitch.getWorldPosition(new T.Vector3());
        const reach=Math.max(...t.muzzles.map(m=>m.getWorldPosition(new T.Vector3()).distanceTo(pivot)));
        assert.equal(+reach.toFixed(3),stops[key].up![index][2],key+' muzzle moved');
        assert.deepEqual([+pivot.x.toFixed(7),+pivot.z.toFixed(7)],pins[key].slice(index*2,index*2+2));
        // The rocket cassette has a different drop fork, covered by the
        // suspended-store and launch tests. It shares the reach check.
        if(weapon==='rockets')continue;
        const bearing=t.yaw.getObjectByName('bearing'+index)!;
        const box=new T.Box3().setFromObject(bearing,true);
        // Probe from just above the trunnion bosses. The clipped steel
        // shoe overhead must clear the top contour of the swept breech.
        const floor=pivot.y+(box.max.y-pivot.y)*.51;
        const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,1,0));
        const p=new T.Vector3();
        const crown=new Map<string,T.Vector3>();
        const high=Math.max(...Array.from({length:37},(_,j)=>t.elevation!(Math.cos(Math.PI*j/36))));
        for(const pull of [0,-.225*t.r])for(let j=0;j<=24;j++){
          t.pitch.rotation.z=high-(high+Math.PI/2)*j/24;
          t.recoil.position.x=pull;
          t.yaw.updateMatrixWorld(true);
          t.pitch.traverse(obj=>{
            if(!(obj instanceof T.Mesh))return;
            const vertices=obj.geometry.attributes.position;
            for(let i=0;i<vertices.count;i++){
              p.fromBufferAttribute(vertices,i).applyMatrix4(obj.matrixWorld);
              if(p.y<floor || p.x<box.min.x || p.x>box.max.x || p.z<box.min.z || p.z>box.max.z)continue;
              const cell=Math.round(p.x*500)+','+Math.round(p.z*500);
              const old=crown.get(cell);
              if(!old)crown.set(cell,p.clone());
              else if(old.y<p.y)old.copy(p);
            }
          });
        }
        assert.ok(crown.size,key+' empty receiver sweep');
        for(const v of crown.values()){
          ray.ray.origin.set(v.x,floor,v.z);
          ray.far=v.y-floor+.001;
          assert.equal(ray.intersectObject(bearing,false).length,0,key+' clips the rotating race at '+v.toArray());
        }
      }
    }
  }
});
