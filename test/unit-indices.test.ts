import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import { indexBatch } from '../src/client/render3d/unitIndices.ts';

await MeshoptSimplifier.ready;

function fitting() {
  const g = new T.BufferGeometry();
  const n = 96;
  // Identical triangles with seams in six independent vertex channels.
  const fields = ['normal', 'alloy', 'uv', 'stamping', 'machine', 'drive'];
  g.setAttribute('position', new T.Float32BufferAttribute(
    Array.from({length:n/3}, () => [0,0,0, 1,0,0, 0,1,0]).flat(), 3));
  for (const [i,key] of fields.entries()) {
    const attr = new T.Float32BufferAttribute(new Float32Array(n*3), 3);
    for (let j = 3*(i+1); j < n; j += 3*(fields.length+1)) attr.setZ(j, .000001);
    g.setAttribute(key, attr);
  }
  g.setAttribute('cycleState', new T.InstancedBufferAttribute(new Uint8Array(8), 4, true));
  g.setIndex(Array.from({length:n}, (_,i) => i));
  return g;
}

function draw(mesh: T.InstancedMesh, depth?: T.MeshDepthMaterial, camera?: T.Camera) {
  const g = mesh.geometry, original = g.index;
  if (depth) mesh.onBeforeShadow(null!, null!, null!, camera!, g, depth, null!);
  else mesh.onBeforeRender(null!, null!, null!, g, null!, null!);
  const index = g.index!;
  if (depth) mesh.onAfterShadow(null!, null!, null!, camera!, g, depth, null!);
  else mesh.onAfterRender(null!, null!, null!, g, null!, null!);
  assert.equal(g.index, original, 'template indices survive every pass');
  return index;
}

test('field batches share exact vertices and reuse only positions during ordinary shadow draws', () => {
  const g = fitting(), mesh = new T.InstancedMesh(g, new T.MeshStandardMaterial(), 2);
  const depth = new T.MeshDepthMaterial();
  indexBatch(mesh, () => { mesh.count = 2; }, () => { mesh.count = 1; });
  const paint = draw(mesh), cast = draw(mesh, depth);
  assert.equal(mesh.count, 1);
  assert.equal(new Set(paint.array).size, 9);
  assert.equal(new Set(cast.array).size, 3);
  for (let i = 0; i < g.index!.count; i++) {
    for (const [key, attr] of Object.entries(g.attributes)) {
      if ('isInstancedBufferAttribute' in attr) continue;
      const point = (j: number) => new T.Vector3().fromBufferAttribute(attr,j);
      assert.deepEqual(point(paint.array[i]), point(i), key);
      if (key === 'position') assert.deepEqual(point(cast.array[i]), point(i));
    }
  }
  mesh.geometry = fitting();
  assert.notEqual(draw(mesh), paint);
  mesh.geometry = g;
  assert.equal(draw(mesh, depth), cast);
  assert.equal(draw(mesh), paint);
});

test('cutouts, displacement, custom depth and deformation keep their original shadow vertices', () => {
  const g = fitting(), mesh = new T.InstancedMesh(g, new T.MeshStandardMaterial(), 1);
  indexBatch(mesh, () => {}, () => {});
  for (const options of [{alphaTest:.5}, {alphaMap:new T.Texture()}, {displacementMap:new T.Texture()}]) {
    assert.equal(draw(mesh, new T.MeshDepthMaterial(options)), g.index);
  }
  const depth = new T.MeshDepthMaterial();
  mesh.customDepthMaterial = depth;
  assert.equal(draw(mesh, depth), g.index);
  for (const kind of ['skin', 'morph']) {
    const shape = fitting();
    if (kind === 'skin') shape.setAttribute('skinIndex', new T.Uint16BufferAttribute([0,0,0,0], 4));
    else shape.morphAttributes.position = [shape.attributes.position];
    const moving = new T.InstancedMesh(shape, mesh.material, 1);
    indexBatch(moving, () => {}, () => {});
    assert.equal(draw(moving, depth), shape.index);
    assert.equal(draw(moving), shape.index);
  }
});

test('sun pass skips only faces culled on every instance and preserves vertex order',()=>{
  const g=new T.SphereGeometry(1,48,28);
  g.setAttribute('alloy',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3),3));
  const camera=new T.OrthographicCamera(-10,10,10,-10,.1,100);
  camera.position.set(-3,9,5);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  for(const side of [T.BackSide,T.FrontSide] as const)for(const mirrored of [false,true]){
    const shape=g.clone(),im=new T.InstancedMesh(shape,new T.MeshStandardMaterial(),2);
    const depth=new T.MeshDepthMaterial({side});
    im.count=1;im.scale.x=mirrored?-1:1;im.updateMatrixWorld();
    const setup=(angle:number)=>im.setMatrixAt(1,new T.Matrix4().makeRotationY(angle).scale(new T.Vector3(1.05,.97,1.1)));
    setup(.13);
    indexBatch(im,()=>{im.count=2;},()=>{im.count=1;});
    const paint=draw(im),full=draw(im,depth);
    const compact=draw(im,depth,camera);
    assert.ok(compact.count<full.count*.8);
    assert.equal(im.count,1);
    assert.equal(draw(im),paint);
    const pos=shape.attributes.position;
    for(const k of [0,1]){
      const transform=new T.Matrix4();
      im.getMatrixAt(k,transform);
      transform.premultiply(im.matrixWorld).premultiply(camera.matrixWorldInverse).premultiply(camera.projectionMatrix);
      const point=(i:number)=>new T.Vector3().fromBufferAttribute(pos,full.getX(i)).applyMatrix4(transform);
      let j=0;
      for(let i=0;i<full.count;i+=3){
        if(j<compact.count && [0,1,2].every(d=>full.getX(i+d)===compact.getX(j+d))){
          j+=3;
          continue;
        }
        const a=point(i),b=point(i+1).sub(a),c=point(i+2).sub(a);
        const ccw=b.x*c.y-b.y*c.x>0;
        assert.equal(ccw,(side===T.BackSide)!==mirrored);
      }
      assert.equal(j,compact.count);
    }
    // The light sees a second caster outside the camera. A turn in that
    // instance must restore the full depth stream for the entire batch.
    setup(Math.PI);
    assert.equal(draw(im,depth,camera),full);
    setup(.13);
    assert.equal(draw(im,depth,camera),compact);
    assert.equal(draw(im,depth,new T.PerspectiveCamera()),full);
    assert.equal(draw(im,new T.MeshDepthMaterial({side:T.DoubleSide}),camera),full);
    assert.equal(draw(im,new T.MeshDepthMaterial({side,wireframe:true}),camera),full);
    shape.setDrawRange(6,120);
    assert.equal(draw(im,depth,camera),full);
  }
});

test('a sun caster keeps its shape at texel precision and restores the full paint and near shadows',()=>{
  const shell=new T.BoxGeometry(2,1,.5,7,7,7);
  shell.setAttribute('alloy',new T.Float32BufferAttribute(new Float32Array(shell.attributes.position.count*3),3));
  const im=new T.InstancedMesh(shell,new T.MeshStandardMaterial(),2);
  const light=new T.OrthographicCamera(),depth=new T.MeshDepthMaterial({side:T.DoubleSide});
  im.count=1;
  indexBatch(im,()=>{im.count=2},()=>{im.count=1});
  const paint=draw(im),full=draw(im,depth,light);
  light.userData.casterTexel=.027;
  assert.equal(draw(im,depth,light),full,'separately indexed material groups must be preserved');
  shell.clearGroups();
  const reduced=draw(im,depth,light);
  assert.ok(reduced.count<full.count*.5);
  assert.equal(draw(im),paint);
  assert.equal(draw(im,depth,light),reduced);
  for(const [x,y,z] of [[1,.5,.25],[-1,-.5,-.25],[1,-.5,.25],[-1,.5,-.25]]){
    const p=new T.Vector3(x,y,z);
    assert.ok(reduced.array.some(i=>new T.Vector3().fromBufferAttribute(shell.attributes.position,i).distanceTo(p)<1e-6));
  }
  // A second caster outside the camera may be larger than the first.
  im.setMatrixAt(1,new T.Matrix4().makeScale(1,12,1));
  assert.equal(draw(im,depth,light),full);
  assert.equal(im.count,1);
  im.setMatrixAt(1,new T.Matrix4());
  assert.equal(draw(im,depth,light),reduced);
  light.userData.casterTexel=.002;
  assert.equal(draw(im,depth,light),full);
  assert.equal(draw(im),paint);
});
