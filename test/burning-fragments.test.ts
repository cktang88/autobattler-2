import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Mesh} from 'three';
import {Fx3D} from '../src/client/render3d/fx3d.ts';

function withEffects(check:(fx:Fx3D)=>void) {
  const globals=globalThis as {document?:unknown};
  const saved=globals.document;
  const ctx=new Proxy({}, {get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>ctx})};
  const fx=new Fx3D();
  try { check(fx); }
  finally {
    fx.dispose();
    if(saved===undefined)delete globals.document;
    else globals.document=saved;
  }
}

test('equal-size spills respond to the local draft without moving the damage footprint',()=>{
  const sample=(hz:number)=>{
    const heats:number[]=[];
    withEffects(fx=>{
      // Same-size light burner patches, laid along the advancing formation.
      const patches=Array.from({length:159},(_,i)=>({x:14+i%25*.61,y:41+Math.floor(i/25)*.57,r:.7,t:1.5,rad:false}));
      fx.setWind(.9,-.7);
      fx.lod=.35;
      fx.syncGroundFire(patches);
      for(const [i,f] of fx['fields'].entries())f.seed=(i+.5)/patches.length;
      for(let i=0;i<hz/2;i++){
        fx.update(1/hz);
        if(i+1===hz/10){
          const {n}=fx.emitters.fire;
          assert.ok(n>0 && n<patches.length/3,'simultaneous spills ejected their first wisps in lockstep');
        }
      }
      const bed=fx.group.getObjectByName('fuel-bed');
      assert.ok(bed instanceof Mesh);
      const {iA,iB}=bed.geometry.attributes;
      assert.equal(bed.geometry.instanceCount,patches.length);
      for(const [i,p] of patches.entries()){
        assert.ok(Math.abs(iA.getX(i)-p.x)<1e-5 && Math.abs(iA.getY(i)-p.y)<1e-5);
        assert.ok(Math.abs(iA.getZ(i)-p.r)<1e-5);
        heats.push(iB.getX(i));
      }
      const lo=Math.min(...heats),hi=Math.max(...heats);
      assert.ok(lo>.25 && hi<.8 && hi-lo>.2,'separate hot pockets and low, still visible fuel');
      fx.syncGroundFire(patches.reverse());
      fx.update(0);
      assert.deepEqual(heats,heats.map((_,i)=>iB.getX(heats.length-1-i)));
      fx.syncGroundFire([]);
      fx.update(0);
      assert.equal(bed.geometry.instanceCount,0);
    });
    return heats;
  };
  assert.deepEqual(sample(20),sample(60));
});

test('a hot fragment leaves a swept wake on its flight path, independent of smoke drift and frame rate',()=>withEffects(fx=>{
  const {add,alpha,fire}=fx.emitters;
  const {iTex,iVel,iPos}=alpha.mesh.geometry.attributes;
  for(const hz of [20,60,120])for(const lod of [1,.35]){
    fx.clear();
    fx.setWind(-1,1);
    fx.lod=lod;
    // Isolate one burning fragment before the first bounce.
    fx['brands'].push([10,3,20,8,3,-4,1,1,.16,0]);
    for(let i=0;i<hz/5;i++)fx.update(1/hz);
    assert.ok(Math.abs(alpha.n-.2*36*lod)<1);
    assert.ok(add.n>0 && add.n<=Math.ceil(.042*hz)+1);
    assert.equal(fire.n,0,'trailing smoke must not relight as a chain of separate fireballs');
    for(let i=0;i<alpha.n;i++){
      assert.equal(Math.floor(iTex.getX(i)),11);
      assert.ok(iVel.getX(i)>0 && iVel.getZ(i)<0);
      assert.ok(Math.abs(iVel.getX(i)+2*iVel.getZ(i))<1e-5);
      assert.ok(iPos.getX(i)>9.9 && iPos.getX(i)<11.61);
    }
    const n=fx.particleCount;
    for(let i=0;i<8;i++)fx.update(0);
    assert.equal(fx.particleCount,n,'paused footage accumulated duplicate fragment heads');
  }
}));
