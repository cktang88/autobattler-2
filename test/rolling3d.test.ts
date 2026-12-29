import { test } from 'node:test';
import assert from 'node:assert/strict';

const ctx2d: unknown = new Proxy({}, {
  get(_t, k) {
    if (k === 'getImageData') return (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) });
    if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => ({ addColorStop() {} });
    if (k === 'measureText') return () => ({ width: 10 });
    return () => {};
  },
  set() { return true; },
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d }) };

const THREE = await import('three');
const { UnitLayer } = await import('../src/client/render3d/units-adapter.ts');
import { setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { shoeAt, trackRadius } from '../src/client/proto3d/foundry/rolling.ts';

test('shoe centers follow one continuous, equal-speed circuit',()=>{
  for(const half of [.061,.193,.464]){
    const loop=half*4+2*Math.PI*trackRadius;
    const pitch=loop/240;
    const start=shoeAt(0,half);
    for(let i=0;i<240;i++){
      const a=shoeAt(i*pitch,half),b=i===239?start:shoeAt((i+1)*pitch,half);
      assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y)/pitch-1)<.001);
      assert.ok(Math.cos(b.angle-a.angle)>.99);
    }
  }
});

test('live running gear has independent travel, turn and reverse while tactical geometry remains static',()=>{
  setFoundryEnabled(true);
  for(const [chassis,mobility] of [['carriage','wheels'],['aegis','halftrack'],['longarm','treads']]){
    const layer=new UnitLayer();
    const design={id:chassis,name:chassis,chassis,mobility,mounts:['mg']};
    const a=layer.acquire(design,0), b=layer.acquire(design,0);
    a.locomote(.5,true,0,.1,.5,0,.125);
    b.locomote(.25,true,0,.1,-.25,0,-.25);
    a.update(.1);b.update(.1);
    layer.submit(a,'normal');layer.submit(b,'normal');layer.flush();
    const batch=layer.group.children.find(o=>o instanceof THREE.InstancedMesh&&o.geometry.attributes.drive);
    assert.ok(batch instanceof THREE.InstancedMesh);
    const {drive,odometer}=batch.geometry.attributes;
    assert.equal(batch.count,2);
    assert.equal(drive.count,batch.geometry.attributes.position.count);
    assert.deepEqual([odometer.getX(0),odometer.getY(0),odometer.getX(1),odometer.getY(1)],[.5,.125,-.25,-.25]);
    assert.equal(odometer.getZ(0)>0,mobility!=='treads');
    assert.equal(odometer.getZ(1)>0,mobility!=='treads');
    assert.equal(drive.array.some((v:number,i:number)=>i%4===2&&v<0),mobility!=='wheels');
    assert.ok(drive.array.some((v:number,i:number)=>i%4===2&&v>0));
    layer.release(a);
    const reuse=layer.acquire(design,0);
    layer.setFar(true);layer.submit(reuse,'normal');layer.flush();
    assert.equal(batch.geometry.attributes.odometer,undefined);
    layer.setFar(false);layer.submit(reuse,'normal');layer.flush();
    assert.equal(batch.geometry.attributes.odometer,odometer);
    assert.deepEqual(Array.from(odometer.array.slice(0,3)),[0,0,0]);
    layer.dispose();
  }
});
