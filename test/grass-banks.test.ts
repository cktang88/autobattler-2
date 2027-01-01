import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, Raycaster, Vector3 } from 'three';
import { GRASS_BANKS_NAME, grassBanks, paintGrassBanks } from '../src/client/proto3d/grassBanks.ts';
import { haulRoad } from '../src/client/proto3d/haulRoad.ts';
import { gradedField } from '../src/client/proto3d/terrain3d.ts';
import { FieldSurface } from '../src/client/render3d/fieldSurface.ts';
import { STANDARD_FIELD } from '../src/shared/grid.ts';
import { TUG } from '../src/shared/tug.ts';

const pen=new Proxy({}, {get:()=>()=>({addColorStop(){}})});
(globalThis as {document?:unknown}).document??={createElement:()=>({getContext:()=>pen})};
const pad=12, seed=304;

test('Plains banks stay below the sightline, leave the haul cuts clear and follow the graded berms',()=>{
  const ray=new Raycaster(), down=new Vector3(0,-1,0);
  for (const f of [STANDARD_FIELD,TUG.field]) {
    const w=f.h,h=f.w, surface=new FieldSurface('plains',f);
    const field=new Mesh(gradedField(w,h,pad,seed,true,surface));
    const grass=grassBanks(w,h,seed,field);
    assert.equal(grass.name,GRASS_BANKS_NAME);
    assert.ok(!grass.castShadow && !grass.material.transparent && grass.material.alphaTest>0);
    assert.ok(grass.material.alphaToCoverage);
    assert.equal(grass.geometry.groups.length,0);
    assert.ok(grass.geometry.index!.count/3<=12000);
    const p=grass.geometry.attributes.position;
    let tall=0, short=0, sampled=0;
    for(let i=0;i<p.count;i+=12) {
      const x=.5*(p.getX(i)+p.getX(i+1)), z=.5*(p.getZ(i)+p.getZ(i+1));
      assert.ok(Math.abs(x-haulRoad(z,h,w,true,'plains'))>2.7);
      assert.ok(Math.abs(z-haulRoad(x,w,h,false,'plains'))>2.7);
      const over=Math.max(Math.abs(x)-w/2,Math.abs(z)-h/2);
      const height=p.getY(i+2)-p.getY(i);
      if (over<0) {
        assert.ok(height<.13);
        short++;
      } else if (height>.16) tall++;
      // Sample both ends of all three fans on real, nonuniform terrain.
      if (i%(257*12)===0) for (const j of [i,i+1,i+4,i+5,i+8,i+9]) {
        ray.set(new Vector3(p.getX(j),16,p.getZ(j)),down);
        const hit=ray.intersectObject(field,false)[0];
        assert.ok(hit);
        const depth=hit.point.y-p.getY(j);
        assert.ok(depth>0 && depth<(p.getY(j+2)-p.getY(j))*.09);
        if (hit.point.y>.2) sampled++;
      }
    }
    assert.ok(tall>short*.5 && short>150 && sampled>3);
  }
});

test('the distant grass stain preserves road alpha and matches rendered roots through the compressed rim',()=>{
  const w=STANDARD_FIELD.h,h=STANDARD_FIELD.w,ppc=14;
  const grass=grassBanks(w,h,seed,new Mesh(gradedField(w,h,pad,seed,true)));
  const p=grass.geometry.attributes.position;
  const saved:string[]=[];
  let composite='source-over', count=0;
  const project=(x:number,size:number)=>{
    const d=Math.max(0,Math.abs(x)-size/2);
    return ppc*(size/2+pad+Math.sign(x)*(Math.abs(x)-d+d/(1+d/pad)));
  };
  const paint={
    set globalCompositeOperation(s:string){composite=s;},
    createRadialGradient:()=>({addColorStop(){}}),
    save(){saved.push(composite);}, restore(){composite=saved.pop()!;},
    rotate(){}, scale(){},
    translate(x:number,z:number) {
      const i=count*12;
      assert.ok(Math.abs(x-project(.5*(p.getX(i)+p.getX(i+1)),w))<.001);
      assert.ok(Math.abs(z-project(.5*(p.getZ(i)+p.getZ(i+1)),h))<.001);
    },
    fillRect(){assert.equal(composite,'source-atop'); count++;},
  };
  paintGrassBanks(paint as unknown as CanvasRenderingContext2D,w,h,pad,ppc,seed);
  assert.equal(count,p.count/12);
  assert.equal(composite,'source-over');
  assert.equal(saved.length,0);
});
