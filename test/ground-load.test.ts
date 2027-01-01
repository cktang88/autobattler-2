import {test, type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {MeshoptSimplifier} from 'meshoptimizer';
import {foundryEnabled, setFoundryEnabled} from '../src/client/foundry-mode.ts';
import {UnitLayer, type Rig} from '../src/client/render3d/units-adapter.ts';
import {CHASSIS, CHASSIS_BY_ID} from '../src/shared/parts.ts';
import {frameDrive, frameGuns} from '../src/shared/frames.ts';

function setup(ctx:TestContext) {
  const before=foundryEnabled(), globals=globalThis as {document?:unknown};
  const old=globals.document, canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>canvas})};
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>{
    layer.dispose();
    setFoundryEnabled(before);
    if(old===undefined) delete globals.document;
  });
  const make=(chassis:string)=>{
    const mounts=CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>frameGuns(chassis,i)[0]??null);
    const r=layer.acquire({id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts},0);
    r.update(.05);
    return r;
  };
  const draw=(...rigs:Rig[])=>{
    for (const r of rigs) layer.submit(r,'normal');
    layer.flush();
    return (layer.group.children as T.InstancedMesh[]).filter(m=>m.count>0);
  };
  return {make,draw,layer};
}

test('ground pickup follows distance and local moisture, never a clock, hover pad or recycled unit',ctx=>{
  const {make,layer}=setup(ctx);
  for (const chassis of ['longarm','petrel','drone','carrier']) {
    const rig=make(chassis);
    rig.collectSoil('steppe',20);
    assert.equal(rig.soil,0,chassis);
  }
  const wet=make('jackal'), dry=make('jackal'), continuous=make('jackal');
  wet.collectSoil('plains',0);
  dry.collectSoil('bastion',10,0);
  assert.equal(wet.soil+dry.soil,0);
  for (let i=0;i<200;i++) wet.collectSoil('plains',.05,1);
  continuous.collectSoil('plains',10,1);
  dry.collectSoil('plains',10,0);
  assert.ok(Math.abs(continuous.soil-wet.soil)<1e-9);
  assert.ok(0<dry.soil && dry.soil<wet.soil && wet.soil<1);
  layer.release(wet);
  const next=make('jackal');
  assert.equal(next,wet);
  assert.equal(next.soil+next.soilWord,0);
});

test('all production bogies preserve suspension travel with packed soil at the WebGL2 input limit',ctx=>{
  const {make,draw}=setup(ctx);
  for (const {id} of CHASSIS) {
    if (!['wheels','treads','halftrack','megatracks'].includes(frameDrive(id))) continue;
    const clean=make(id), dirty=make(id);
    dirty.collectSoil('bastion',1000,1);
    assert.equal(dirty.soilWord,511);
    const gears=draw(clean,dirty).filter(m=>m.geometry.attributes.drive);
    assert.ok(gears.length,id);
    for (const g of gears) {
      const {odometer,soilWord}=g.geometry.attributes;
      assert.equal(soilWord,undefined,'no extra input on scarred drives');
      const pivot=odometer.getW(0), packed=odometer.getW(1);
      assert.ok(pivot>0 && pivot<1,id+' '+pivot);
      assert.equal(Math.floor(packed),dirty.soilWord,id);
      assert.ok(Math.abs(packed%1-pivot)<1.54e-5,id);
    }
  }
});

test('snow stays on moving feet through culling and LOD swaps and never enters the hangar template',async ctx=>{
  await MeshoptSimplifier.ready;
  const {make,draw,layer}=setup(ctx);
  const a=make('warlord'), b=make('warlord');
  a.collectSoil('steppe',12);
  const boots=draw(a,b).filter(m=>m.geometry.attributes.pickup);
  assert.equal(boots.length,4);
  const stream=boots[0].geometry.attributes.soilWord;
  for(const m of boots){
    const {pickup,soilWord}=m.geometry.attributes;
    assert.equal(soilWord,stream);
    assert.equal(m.material,boots[0].material);
    assert.ok(pickup.array.some((v:number)=>v>0));
    assert.equal(pickup.count,m.geometry.attributes.position.count);
  }
  assert.ok(a.tpl.meshes.every(m=>!m.geometry.attributes.pickup));
  assert.equal(stream.getX(0),a.soilWord);
  assert.equal(stream.getX(1),0);
  layer.setFar(true);
  assert.ok(draw(a,b).every(m=>!m.geometry.attributes.pickup));
  a.collectSoil('steppe',20);
  layer.setFar(false);
  const back=draw(b,a);
  assert.ok(back.includes(boots[0]));
  assert.equal(boots[0].geometry.attributes.soilWord,stream);
  assert.equal(stream.getX(0),0);
  assert.equal(stream.getX(1),a.soilWord);
  assert.equal(a.soilWord%4,2);
  const mesh=a.tpl.soles![0].mesh, pose=new T.Matrix4();
  a.meshMatrix(mesh,pose);
  const point=new T.Vector3().fromBufferAttribute(a.tpl.meshes[mesh].geometry.attributes.position,0).applyMatrix4(pose);
  a.scars=[{mesh,point,radius:.11,strength:1,heat:.8,burn:true}];
  const hit=draw(a,b).find(m=>m.geometry.attributes.scarA)!;
  assert.equal(hit.geometry.attributes.soilWord,stream);
  assert.equal(stream.getX(0),a.soilWord);
  assert.equal(stream.getX(1),0);
  // The scar, boots and instancing must share WebGL2's guaranteed 16 slots.
  assert.ok(Object.keys(hit.geometry.attributes).length+5<=16);
});
