import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {nearestPlate, surfaceStop, type Solids} from '../src/client/render3d/bore-clearance.ts';

function poseOf(parts:Solids) {
  return {meshMatrix(i:number,out:T.Matrix4){out.copy(parts.meshes[i].matrixWorld);}};
}

// Independent reference path. Clip the whole polygon against each stop
// before finding its closest point. No boxes or local distance estimates.
function clip(poly:T.Vector3[], height:number, above:boolean) {
  const result:T.Vector3[]=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i], b=poly[(i+1)%poly.length];
    if(above ? a.y>=height : a.y<=height)result.push(a);
    if(Math.min(a.y,b.y)<height && height<Math.max(a.y,b.y)){
      const cut=a.clone().lerp(b,(height-a.y)/(b.y-a.y));
      cut.y=height;
      result.push(cut);
    }
  }
  return result;
}

function brute(parts:Solids,p:T.Vector3,owner:number|undefined,lo:number,hi:number) {
  let best=Infinity, mesh=-1;
  const point=new T.Vector3(), q=new T.Vector3(), tri=new T.Triangle(), line=new T.Line3();
  function consider(i:number,v:T.Vector3) {
    const d=p.distanceToSquared(v);
    if(d<best){best=d;mesh=i;point.copy(v);}
  }
  parts.meshes.forEach((m,i)=>{
    if(owner!==undefined && parts.owner[i]!==owner)return;
    const attr=m.geometry.getAttribute('position'), ix=m.geometry.index;
    const vertex=(j:number)=>new T.Vector3().fromBufferAttribute(attr,ix ? ix.getX(j) : j).applyMatrix4(m.matrixWorld);
    for(let j=0;j<(ix?.count??attr.count);j+=3){
      const poly=clip(clip([vertex(j),vertex(j+1),vertex(j+2)],lo,true),hi,false);
      if(poly.length===1)consider(i,poly[0]);
      if(poly.length===2)consider(i,line.set(poly[0],poly[1]).closestPointToPoint(p,true,q));
      for(let k=2;k<poly.length;k++)
        consider(i,tri.set(poly[0],poly[k-1],poly[k]).closestPointToPoint(p,q));
    }
  });
  return {mesh,point};
}

test('group search agrees with all world triangles on moving, mirrored and sheared armor',()=>{
  const box=new T.BoxGeometry(2.4,1.8,1.3,7,6,5);
  const parts={meshes:[new T.Mesh(box),new T.Mesh(box.toNonIndexed()),new T.Mesh(box)],owner:[-1,-1,1]};
  const pose=poseOf(parts), out=new T.Vector3();
  const bands=[[-Infinity,Infinity],[.1,1.25],[.3,.3],[-Infinity,-.25],[.9,Infinity],[7,9]];
  for(let k=0;k<48;k++){
    const angle=k*2.39996;
    parts.meshes.forEach((m,i)=>{
      m.rotation.set(.3*i,angle+i,.24);
      m.position.set(2.1*(i-1),.1*i,.4-i*.27);
      m.scale.set(i===1 ? -1.9 : .9,.75+.34*i,1.27);
      m.updateMatrixWorld(true);
      if(i===2)m.matrixWorld.multiply(new T.Matrix4().makeShear(.4,-.7,.3,.2,-.1,-.2));
    });
    const [lo,hi]=bands[k%bands.length], owner=[undefined,-1,1][Math.floor(k/6)%3];
    const p=new T.Vector3(5*Math.cos(angle),2*Math.sin(k),4*Math.sin(angle));
    const expected=brute(parts,p,owner,lo,hi);
    out.set(42,43,44);
    assert.equal(nearestPlate(parts,pose,p,out,owner,hi,lo),expected.mesh,'pose '+k);
    if(expected.mesh<0)assert.deepEqual(out.toArray(),[42,43,44]);
    else assert.ok(out.distanceTo(expected.point)<1e-8,'pose '+k);
  }
});

test('equidistant plates keep the original mesh and face even when visited later',()=>{
  const face=(x:number)=>[x,-1,-1,x,1,-1,x,0,1];
  const mesh=(xs:number[])=>new T.Mesh(new T.BufferGeometry()
    .setAttribute('position',new T.Float32BufferAttribute(xs.flatMap(face),3)));
  // The loose box around +1 and -3 includes the origin, so it wins
  // the coarse search. The actual closest face ties the one at -1.
  for(const meshes of [[mesh([-1]),mesh([1,-3])],[mesh([...Array(192).fill(-1),1,-3])]]){
    const parts={meshes,owner:meshes.map(()=>-1)}, out=new T.Vector3();
    assert.equal(nearestPlate(parts,poseOf(parts),new T.Vector3(),out),0);
    assert.deepEqual(out.toArray(),[-1,0,0]);
  }
});

test('rays starting inside a coarse block still reach the last partial group',()=>{
  const positions:number[]=[];
  // One extra full leaf makes the final block extend beyond the ray.
  for(let i=0;i<225;i++){
    const x=i<224 ? 8 : .1;
    positions.push(x,-1,-1,x,1,-1,x,0,1);
  }
  positions.push(-2,-1,-1,-2,1,-1,-2,0,1);
  const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const parts={meshes:[new T.Mesh(geo)],owner:[-1]}, to=new T.Vector3(.2,0,0);
  assert.equal(surfaceStop(parts,poseOf(parts),new T.Vector3(),to,true),0);
  assert.ok(Math.abs(to.x-.1)<1e-7);
});
