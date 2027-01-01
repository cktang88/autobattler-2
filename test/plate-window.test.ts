import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, Matrix4, Mesh, Vector3} from 'three';
import {nearestPlate} from '../src/client/render3d/bore-clearance.ts';
import {exposedPlate,withinStops} from '../src/client/render3d/plateTarget.ts';
import type {Rig} from '../src/client/render3d/units-adapter.ts';

function armor(...meshes:Mesh[]) {
  const root=new Group();
  root.add(...meshes);
  root.updateMatrixWorld(true);
  return {root,tpl:{solids:{meshes,owner:meshes.map(()=>-1)}},
    meshMatrix(i:number,m:Matrix4){m.copy(meshes[i].matrixWorld);}
  } as unknown as Rig;
}

test('elevation stops cut the actual triangle, including an exact edge or a single corner',()=>{
  for(const indexed of [true,false]){
    const geo=new BufferGeometry().setAttribute('position',new Float32BufferAttribute([
      0,0,-2, 0,0,2, 2,4,0
    ],3));
    if(indexed)geo.setIndex([0,1,2]);
    const mesh=new Mesh(geo);
    mesh.scale.set(1.5,1,-.5);
    const rig=armor(mesh),hit=new Vector3();
    const surface=(y:number,top:number,base?:number)=>nearestPlate(rig.tpl.solids,rig,new Vector3(5,y,.07),hit,-1,top,base);
    assert.equal(surface(5,2),0);
    assert.ok(hit.distanceTo(new Vector3(1.5,2,.07))<1e-7);
    assert.equal(surface(-5,4,1),0);
    assert.ok(hit.distanceTo(new Vector3(.75,1,.07))<1e-7);
    assert.equal(surface(-5,4,4),0);
    assert.deepEqual(hit.toArray(),[3,4,0]);
    assert.equal(surface(5,0),0);
    assert.ok(hit.distanceTo(new Vector3(0,0,.07))<1e-7);
    assert.equal(surface(2,5,4.01),-1);
    assert.equal(surface(2,-.01),-1);
  }
});

test('a low gun sees below the shoulder and a high turret can clear the skirt',()=>{
  for(const side of [-1,1])for(const high of [false,true]){
    const near=new Mesh(new BoxGeometry(2,1,1)), far=new Mesh(new BoxGeometry(1,5,2));
    near.position.set(3*side,high ? .5 : 5,.9);
    far.position.set(0,2.5,1);
    const victim=armor(near,far),pin=new Vector3(8*side,high ? 4.9 : .1,.86);
    const gun={elevation:()=>.36,depression:()=>.36,muzzles:[]} as unknown as Rig['turrets'][number];
    const shooter={root:new Group(),turrets:[gun]} as unknown as Rig;
    const nearest=exposedPlate(victim,pin)!;
    assert.equal(nearest.mesh,0);
    assert.equal(withinStops(shooter,0,pin,nearest.point),false);
    const sight=exposedPlate(victim,pin,undefined,gun)!;
    assert.equal(sight.mesh,1);
    assert.ok(withinStops(shooter,0,pin,sight.point));
    assert.ok(sight.point.distanceTo(new Vector3(.5*side,pin.y,pin.z))<1e-6);
  }
});

test('a gun checks its pitch relative to the deck along its actual bearing',()=>{
  const gun={elevation:()=>.05,depression:()=>.05,muzzles:[]} as unknown as Rig['turrets'][number];
  const shooter={root:new Group(),turrets:[gun],height:4} as unknown as Rig;
  const hull=new Mesh(new BoxGeometry(1,2,1));
  hull.position.y=2.6;
  const victim=Object.assign(armor(hull),{L:2,W:2,height:4});
  const pin=new Vector3(10,2.1,0), axis=new Vector3(0,1,0);
  for(const [x,z] of [[.07,0],[-.07,0],[0,.07],[0,-.07]]){
    shooter.root.quaternion.setFromUnitVectors(axis,new Vector3(x,1,z).normalize());
    // A flat shot exceeds the stops either way along a seven percent
    // grade. Turning ninety degrees across that grade is fine.
    assert.equal(withinStops(shooter,0,pin,new Vector3(0,pin.y,0)),x===0);
    const hit=exposedPlate(victim,pin,undefined,gun,Math.PI,shooter)!;
    assert.ok(hit && withinStops(shooter,0,pin,hit.point));
    const rise=(hit.point.y-pin.y)/(pin.x-hit.point.x);
    assert.ok(Math.abs(rise-x)<.033);
  }
});
