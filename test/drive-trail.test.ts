import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { BufferAttribute, Group, Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { foundryEnabled, setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { driveContact, driveTrail } from '../src/client/render3d/driveTrail.ts';
import { FieldSurface } from '../src/client/render3d/fieldSurface.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';
import { Ruts } from '../src/client/render3d/ruts.ts';
import { footfallDust } from '../src/client/render3d/shoe-contact.ts';
import { UnitLayer } from '../src/client/render3d/units-adapter.ts';
import { STANDARD_FIELD } from '../src/shared/grid.ts';
import { frameDrive } from '../src/shared/frames.ts';
import { CHASSIS_BY_ID } from '../src/shared/parts.ts';

function canvas(ctx: TestContext) {
  const globals=globalThis as {document?:unknown}, old=globals.document;
  const proxy=new Proxy({},{get:()=>()=>({addColorStop(){}})});
  globals.document??={createElement:()=>({getContext:()=>proxy})};
  ctx.after(()=>{if(old===undefined)delete globals.document;});
}

test('the ejecting end stays on the loaded wheels and belts, including the last articulated car',ctx=>{
  canvas(ctx);
  const foundry=foundryEnabled();
  setFoundryEnabled(true);
  const layer=new UnitLayer(), ruts=new Ruts();
  ctx.after(()=>{layer.dispose();ruts.dispose();setFoundryEnabled(foundry);});
  const matrix=new Matrix4(), p=new Vector3();
  for(const chassis of ['scout','jackal','riot','carriage','goliath','centipede']) {
    const mounts=CHASSIS_BY_ID.get(chassis)!.mounts.map(()=>null);
    const rig=layer.acquire({id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts},0);
    const angle=1.37;
    rig.root.rotation.y=-angle;
    rig.root.position.set(18,0,32);
    for(let t=0;t<12;t++)rig.locomote(.06,true,t*.05,.05,.06,0,.045);
    rig.update(.05);
    const actor={rig,dustAcc:.99};
    const shots:Parameters<Fx3D['trackDust']>[]=[];
    const fx={lod:1,trackDust(...args:Parameters<Fx3D['trackDust']>){shots.push(args);}};
    for(const reverse of [false,true]){
      const a=driveContact(rig,reverse,angle), nearest=[Infinity,Infinity];
      rig.tpl.meshes.forEach((mesh,j)=>{
        if(!mesh.name.startsWith('gear'))return;
        rig.meshMatrix(j,matrix);
        const points=mesh.geometry.attributes.position;
        for(let k=0;k<points.count;k++) {
          p.fromBufferAttribute(points,k).applyMatrix4(matrix);
          if(p.y>rig.W*.02) continue;
          for(let i=0;i<2;i++){
            const z=a.span*(i?1:-1);
            nearest[i]=Math.min(nearest[i],Math.hypot(p.x-a.x+a.s*z,p.z-a.z-a.c*z));
          }
        }
      });
      assert.ok(Math.max(...nearest)<rig.W*.09,chassis+' '+nearest);
      actor.dustAcc=.99;
      const sign=reverse?-1:1;
      driveTrail(actor,ruts,fx,angle,sign*.08*a.c,sign*.08*a.s,0,.04,150);
      const [x,z,bx,bz,,,,radius]=shots.at(-1)!;
      assert.ok((bx*a.c+bz*a.s)*sign<-.95,chassis);
      assert.ok(Math.abs((x-a.x)*a.c+(z-a.z)*a.s)<radius!,chassis);
      assert.ok(Math.abs(Math.abs((z-a.z)*a.c-(x-a.x)*a.s)-a.span)<.23*radius!,chassis);
    }
    driveTrail(actor,ruts,fx,angle,0,0,0,.05,150);
    driveTrail(actor,ruts,fx,angle,3,0,0,.05,150);
    driveTrail(actor,ruts,fx,angle,.4,0,0,0,150);
    assert.equal(shots.length,2);
    if (chassis==='scout') {
      const radius=driveContact(rig,false,angle).radius;
      function count(pxRadius:number, hz:number) {
        shots.length=0;
        actor.dustAcc=.05;
        for (let i=0;i<hz;i++) driveTrail(actor,ruts,fx,angle,5/hz,0,0,1/hz,pxRadius/radius);
        return shots.length;
      }
      for (const hz of [20,60,120]) {
        assert.equal(count(1,hz),2);
        assert.equal(count(4,hz),13);
        assert.equal(count(8,hz),24);
      }
    }
    layer.release(rig);
  }
});

test('a loaded sole compresses the slope once and cannot split the next axle on wrap',()=>{
  const surface=new FieldSurface('steppe',STANDARD_FIELD), ruts=new Ruts();
  ruts.surface=surface;
  ruts.update(3,false,'steppe');
  const root=new Group(), height=surface.height(51,43);
  root.position.set(51,height,43);
  const pose=new Matrix4().makeRotationY(.57).scale(new Vector3(6,1,3)).setPosition(51,height,43);
  const rig={root,surface,S:5,meshMatrix(_i:number,m:Matrix4){m.copy(pose);}};
  const soles=[0,1].map(mesh=>({mesh,lift:1,local:new Matrix4(),rim:.22}));
  const pulses:number[][]=[];
  const fx={trackDust(x:number,z:number,bx:number,bz:number){pulses.push([x,z,bx,bz]);}};
  const g=ruts.mesh.geometry;
  const fall=(raised:number)=>footfallDust(rig,soles,raised,fx,ruts);
  assert.equal(fall(0),0);
  assert.equal(g.drawRange.count,0);
  assert.equal(fall(1),0);
  const count=g.drawRange.count, p=g.attributes.position, m=g.attributes.mark;
  assert.ok(count>12);
  assert.equal(pulses.length,2);
  for(const [x,z,bx,bz] of pulses) assert.ok((x-51)*bx+(z-43)*bz>.6);
  for(let i=0;i<count/6*4;i++) {
    assert.ok(Math.abs(p.getY(i)-.012-surface.height(p.getX(i),p.getZ(i)))<1e-5);
    assert.ok(m.getX(i)>=11 && m.getX(i)<=13);
  }
  fall(0);
  assert.equal(g.drawRange.count,count);
  const axle=ruts.stamp(undefined,0,0,0,1);
  for(let i=0;i<500;i++) {
    ruts.sole(pose,.22);
    ruts.stamp(axle,.5,0,0,1);
  }
  assert.equal(g.drawRange.count,g.index!.count);
  assert.ok(p instanceof BufferAttribute);
  assert.ok(p.updateRanges.every(r=>r.start+r.count<=p.array.length));
  ruts.surface=null;
  ruts.sole(pose,.22);
  assert.equal(g.drawRange.count,0);
  ruts.dispose();surface.texture.dispose();
});

test('loose material arcs through the air, while pavement sheds only mist and distant views skip grit',ctx=>{
  canvas(ctx);
  const fx=new Fx3D(), surface=new FieldSurface('steppe',STANDARD_FIELD);
  ctx.after(()=>{fx.dispose();surface.texture.dispose();});
  fx.setSurface(surface);
  fx.viewFrom(new PerspectiveCamera(40),900);
  const {alpha,debris}=fx.emitters;
  function land(x:number,z:number,far=false) {
    fx.clear();
    fx.eye.set(x,far?180:4,z);
    fx.trackDust(x,z,1,0,5,.65,'sole');
    fx.update(0);
    return debris.mesh.count;
  }
  fx.setGround([.5,.5,.5],'steppe');
  const loose=land(38,70);
  assert.ok(loose>0);
  const pos=alpha.mesh.geometry.attributes.iPos;
  const tex=alpha.mesh.geometry.attributes.iTex;
  let index=-1;
  for(let i=0;i<alpha.n;i++) if(Math.floor(tex.getX(i))===12)index=i;
  assert.ok(index>=0);
  const begin=pos.getY(index);
  fx.update(.05);
  assert.ok(pos.getX(index)>38 && pos.getY(index)>begin);
  fx.update(1.25);
  assert.equal(debris.mesh.count,0);
  assert.equal(alpha.n,0);
  assert.equal(land(38,70,true),0);
  assert.ok(land(64,43)<loose);
  fx.setSurface(null);
  fx.setGround([.5,.5,.5],'bastion');
  assert.equal(land(38,70),0);
  assert.ok(alpha.n>0);
  assert.equal(land(38,70,true),0);
  assert.equal(alpha.n,0);
});
