import {test,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {InstancedMesh,Matrix4,Vector3} from 'three';
import {MeshoptSimplifier} from 'meshoptimizer';
import {UnitLayer,type Rig} from '../src/client/render3d/units-adapter.ts';
import {foundryEnabled,setFoundryEnabled} from '../src/client/foundry-mode.ts';

// A knee and an ankle are independently submitted instances. Read the
// matrices that the batch uses, including the angle of the planted shoe.
function legs(rig:Rig) {
  const matrix=new Matrix4();
  return [-1,1].map(side=>{
    const point=(name:string,x=0,y=0)=>{
      const index=rig.tpl.meshes.findIndex(m=>m.name===name+side);
      assert.ok(index>=0,name);
      return ()=>{
        rig.meshMatrix(index,matrix);
        return new Vector3(x,y,0).applyMatrix4(matrix);
      };
    };
    const hip=point('thigh'), knee=point('shin'), ankle=point('shoe');
    const toe=point('shoe',.13,-.1),heel=point('shoe',-.09,-.1);
    const length=hip().distanceTo(knee());
    let a=toe(),b=heel();
    return ()=>{
      const t=toe(),h=heel();
      assert.ok(Math.abs(hip().distanceTo(knee())-length)<1e-6);
      assert.ok(Math.abs(knee().distanceTo(ankle())-length)<1e-6);
      assert.ok(t.y>=-1e-6 && Math.abs(t.y-h.y)<1e-6);
      const down=t.y<1e-6;
      const slip=down && a.y<1e-6 ? Math.max(a.distanceTo(t),b.distanceTo(h)) : 0;
      a=t;b=h;
      return {down,slip,toe:t,heel:h};
    };
  });
}

function foundryLayer(ctx:TestContext){
  const globals=globalThis as {document?:unknown},old=globals.document;
  const canvas=new Proxy({}, {get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>canvas})};
  const previous=foundryEnabled();
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{
    layer.dispose();
    setFoundryEnabled(previous);
    if(old===undefined)delete globals.document;
  });
  return layer;
}

test('both ends of a light biped shoe stay planted through a pivot and walking turn',ctx=>{
  const layer=foundryLayer(ctx);
  for(const [chassis,mounts] of Object.entries({
    raider:['laser','laser'],mantis:['buzzsaw','buzzsaw'],hunter:['sniper'],strider:['atgm','atgm'],
  })){
    const design={id:chassis,name:chassis,chassis,mobility:'legs',mounts};
    for(const hz of [20,40,60]){
      // The two drivers pivot in opposite directions on one template.
      const pair=[-1,1].map(side=>{
        const rig=layer.acquire(design,0);
        // Only these joints can be driven by the biped step in place of
        // the preview animation. Weapons have their own live controls.
        const nodes=rig.tpl.animated.map(i=>rig.tpl.nodes[i].src.name);
        assert.deepEqual(nodes.sort(),['boot','boot','knee','knee','limb','limb']);
        rig.locomote(0,false,0,0);
        rig.update(0);
        return {rig,side,read:legs(rig),lift:[0,0]};
      });
      const dt=1/hz;
      for(let i=0;i<hz*3;i++)for(const {rig,side,read,lift} of pair){
        const translating=i>=hz*2,turn=side*(translating?3:4)*dt;
        const travel=translating?.8*dt:0;
        rig.root.rotation.y-=turn;
        rig.root.position.x+=travel*Math.cos(rig.root.rotation.y);
        rig.root.position.z-=travel*Math.sin(rig.root.rotation.y);
        rig.locomote(travel,translating,i*dt,dt,travel,0,turn);
        rig.update(dt);
        const feet=read.map(sample=>sample());
        assert.ok(feet.some(p=>p.down),chassis+' airborne');
        for(const [j,p] of feet.entries()){
          if(!p.down)lift[j]++;
          assert.ok(p.slip<1e-6,chassis+' shoe slid '+p.slip+' at '+hz+' Hz');
        }
      }
      for(const {rig,lift} of pair){
        assert.ok(lift.every(count=>count>hz/2),chassis+' failed to step');
        layer.release(rig);
      }
    }
  }
});

test('a pivot settles in place through detail changes and a recycled driver starts at rest',async ctx=>{
  await MeshoptSimplifier.ready;
  const layer=foundryLayer(ctx);
  const design={id:'hunter',name:'Hunter',chassis:'raider',mobility:'legs',mounts:['atgm','atgm']};
  const rig=layer.acquire(design,1), dt=1/40;
  rig.update(0);
  const read=legs(rig),rest=read.map(sample=>sample().toe);
  for(let i=0;i<12;i++){
    rig.root.rotation.y+=.1;
    rig.locomote(0,false,i*dt,dt,0,0,-.1);
    rig.update(dt);
  }
  const stop=read.map(sample=>sample());
  assert.ok(stop.some(p=>!p.down));
  const second=layer.acquire(design,1);
  second.update(0);
  assert.deepEqual(legs(second).map(sample=>sample().toe),rest);
  const j=rig.tpl.meshes.findIndex(m=>m.name==='shoe1');
  for(let i=0;i<26;i++){
    rig.locomote(0,false,(i+12)*dt,dt);
    rig.update(dt);
    for(const [k,sample] of read.entries()){
      const p=sample();
      for(const name of ['toe','heel'] as const){
        assert.equal(p[name].x,stop[k][name].x);
        assert.equal(p[name].z,stop[k][name].z);
      }
      if(i===25)assert.ok(p.down);
    }
    if(i>2)continue;
    const far=i===1;
    layer.submit(rig,'normal',far);
    layer.flush();
    const geo=far?rig.tpl.lo![j]:rig.tpl.meshes[j].geometry;
    const mesh=layer.group.children.find(o=>o instanceof InstancedMesh && o.visible &&
      o.geometry.attributes.position===geo.attributes.position);
    assert.ok(mesh instanceof InstancedMesh);
    const world=new Matrix4(),upload=new Matrix4();
    mesh.getMatrixAt(0,upload);
    rig.meshMatrix(j,world);
    assert.deepEqual(upload.elements,world.elements.map(Math.fround));
  }
  layer.release(rig);
  const next=layer.acquire(design,1);
  next.locomote(0,false,0,dt);
  next.update(0);
  assert.deepEqual(legs(next).map(sample=>sample().toe),rest);
});
