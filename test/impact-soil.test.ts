import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { Group, Matrix4, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { STANDARD_FIELD } from '../src/shared/grid.ts';
import { FieldSurface } from '../src/client/render3d/fieldSurface.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';

function effects(ctx: TestContext) {
  const globals = globalThis as { document?: unknown };
  const saved = globals.document;
  const proxy = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  globals.document ??= { createElement: () => ({ getContext: () => proxy }) };
  const fx = new Fx3D();
  ctx.after(() => { fx.dispose(); if (saved === undefined) delete globals.document; });
  return fx;
}

test('a buried charge lifts fans of earth from the actual slope, with longer suspension in dust', ctx => {
  const fx = effects(ctx), { alpha, debris } = fx.emitters;
  const x = 38, z = 70;
  for (const map of ['plains','basin','steppe','bastion'] as const) {
    fx.clear();
    const surface = map === 'bastion' ? null : new FieldSurface(map, STANDARD_FIELD);
    ctx.after(() => surface?.texture.dispose());
    fx.setSurface(surface);
    fx.setGround([.52,.46,.34],map);
    fx.dirtGeyser(x,z,1.7);
    fx.update(0);
    const { iPos, iVel, iTex, iCol } = alpha.mesh.geometry.attributes;
    assert.ok(alpha.n > 8 && alpha.n <= 28 && debris.mesh.count > 0);
    let grains = 0;
    for (let i = 0; i < alpha.n; i++) {
      const px = iPos.getX(i), pz = iPos.getZ(i);
      const floor = surface?.height(px,pz) ?? 0;
      assert.ok(Math.abs(iPos.getY(i) - floor - .06) < 1e-5);
      assert.ok(iVel.getY(i) > 0 && (px-x)*iVel.getX(i) + (pz-z)*iVel.getZ(i) > 0);
      if (Math.floor(iTex.getX(i)) === 12) {
        grains++;
        if (map === 'steppe') assert.ok(iCol.getZ(i) > .95);
        if (map === 'plains') assert.ok(iCol.getZ(i) < .1);
      }
    }
    assert.ok(grains > 0);
    for (let i = 0; i < 22; i++) fx.update(.05);
    if (map === 'basin') assert.ok(alpha.n > 0);
    if (map === 'plains' || map === 'bastion') assert.equal(alpha.n,0);
    if (map === 'bastion') assert.ok(debris.mesh.count > 0);
  }
});

test('each collapsing knee drives spray off its own contact rim and spares distant views', ctx => {
  const fx=effects(ctx), {alpha,debris}=fx.emitters;
  const lens=new PerspectiveCamera(32,16/9,.1,420);
  fx.viewFrom(lens,720);
  const x=38,z=70;
  for(const map of ['bastion','plains','steppe','basin'] as const) {
    const surface=map==='bastion'?null:new FieldSurface(map,STANDARD_FIELD);
    ctx.after(()=>surface?.texture.dispose());
    fx.setSurface(surface);
    fx.setGround([.52,.46,.34],map);
    for(const height of [4,36,76]) {
      const near=height<76;
      fx.clear();
      fx.eye.set(x,height,z+4);
      fx.dustPuff(x,z,1.55,'landing');
      fx.update(0);
      const {iTex,iCol,iVel,iPos}=alpha.mesh.geometry.attributes;
      assert.equal(alpha.n,near?40:8);
      assert.equal(debris.mesh.count,0);
      const grains=[];
      let mist=0;
      for(let i=0;i<alpha.n;i++) {
        const px=iPos.getX(i), pz=iPos.getZ(i);
        assert.ok(Math.abs(iPos.getY(i)-(surface?.height(px,pz)??0)-.043)<1e-5);
        assert.ok(iVel.getY(i)>0 && (px-x)*iVel.getX(i)+(pz-z)*iVel.getZ(i)>0);
        const tile=Math.floor(iTex.getX(i));
        if(tile===12)grains.push(iCol.getW(i));
        if(map==='bastion' && (tile===14 || tile===15))mist++;
        if(map==='bastion')assert.notEqual(tile,7,'the wet apron ejected streaks of solid dirt');
      }
      assert.equal(grains.length,near?24:0);
      if(map==='bastion'){
        assert.equal(mist,8);
        assert.ok(grains.every(a=>a<.5));
      }
      for(let i=0;i<16;i++)fx.update(.05);
      if(map==='bastion')assert.equal(alpha.n,0);
      if(map==='basin')assert.ok(alpha.n>0);
    }
  }
});

test('a fast clod reaches the bed and stays where it landed', ctx => {
  const { debris } = effects(ctx).emitters;
  const m = new Matrix4(), p = new Vector3();
  debris.add(0,.06,0,5,8,0,.1,.3,0,false,true);
  for (let i = 0; i < 73; i++) debris.update(1/60);
  assert.equal(debris.mesh.count,1);
  debris.mesh.getMatrixAt(0,m);
  p.setFromMatrixPosition(m);
  assert.ok(p.x > 5.5 && p.y > 0 && p.y < .03);
  debris.update(.1);
  debris.mesh.getMatrixAt(0,m);
  assert.ok(p.equals(new Vector3().setFromMatrixPosition(m)));
});

test('each crater cools in its own material, and airbursts and deck hits leave no crater', ctx => {
  const fx = effects(ctx);
  const mesh = fx.group.getObjectByName('blast-scars');
  assert.ok(mesh instanceof Mesh);
  const { geometry } = mesh;
  for (const map of ['plains','steppe','basin'] as const) {
    fx.clear();
    const surface = new FieldSurface(map, STANDARD_FIELD);
    ctx.after(() => surface.texture.dispose());
    fx.setSurface(surface);
    fx.setGround([.52,.46,.34],map);
    const x = 68, z = 47, bed = surface.height(x,z);
    fx.explosion(x,z,1.1,'fire',bed+.21,true,1,undefined,true,{y:bed+.26,top:true,nx:0,nz:0});
    fx.explosion(x,z,1.1,'fire',bed+2.4);
    fx.pop(x,bed+.07,z,.31,undefined,false);
    assert.equal(geometry.instanceCount,0);
    fx.explosion(x,z,1.1);
    fx.pop(38,0,70,.31);
    assert.equal(geometry.instanceCount,2);
    const dry = geometry.attributes.params.getZ(0), loose = geometry.attributes.params.getZ(1);
    if (map === 'basin') assert.equal(dry + loose,0);
    else assert.ok(loose > dry + .4);
  }
});

test('a lethal laser and delayed cook-offs share one hull-sized patch without shrinking ground impacts', ctx => {
  const fx=effects(ctx);
  const mesh=fx.group.getObjectByName('blast-scars');
  assert.ok(mesh instanceof Mesh);
  const { geometry }=mesh;
  const {origin,params}=geometry.attributes;
  for (const wreck of [0,1,2]) {
    fx.clear();
    const rig={root:new Group(),tpl:{walks:false},S:1,W:.7,L:.7,height:.25,all:[],update() {}};
    const view=Object.assign(Object.create(FieldView3D.prototype),{
      fx, bu:new Map([[1,{rig,posed:true,strikeAngle:.4}]]), cam:{k:60}, wrecks:[], rt:510,
      offscreen:()=>false, paintOf:()=>[1,1,1],
    });
    view.handleEvent({t:'death',unit:1,x:53,y:51,size:1,kind:'energy',moduleId:'laser',flying:false,wreck},
      new Map([[1,{side:1,angle:.37}]]));
    for(let i=0;i<24;i++)fx.update(1/30);
    assert.equal(geometry.instanceCount,1);
    assert.equal(origin.getX(0),53);
    assert.equal(origin.getZ(0),51);
    assert.ok(Math.hypot(params.getX(0),params.getY(0))<=rig.W*.5);
    fx.explosion(58,54,1.6,'plasma');
    assert.equal(geometry.instanceCount,2);
    assert.ok(params.getX(1)>1);
  }
});

test('loaded tyres and tracks spread powder low while the longest tail belongs to Basin treads', ctx => {
  const fx = effects(ctx);
  fx.viewFrom(new PerspectiveCamera(40),900);
  fx.eye.set(64,180,30);
  const wake = fx.group.getObjectByName('battle-wake');
  assert.ok(wake instanceof Mesh);
  const g = wake.geometry;
  let roll = .04;
  ctx.mock.method(Math,'random',() => roll);
  for (const map of ['basin','steppe'] as const) {
    fx.setGround([.5,.48,.41],map);
    for (const [source, radius, sheet] of [
      ['belt',.13,true],['belt',0,false],['tyre',.14,true],['sole',.35,false],
    ] as const) {
      fx.clear();
      fx.trackDust(64,30,-1,0,3,1,source,radius);
      fx.update(0);
      assert.equal(g.instanceCount,1);
      const life=g.attributes.params.getW(0);
      assert.equal(life < 0, sheet);
      if (sheet) assert.equal(Math.abs(life)>1.3,map==='basin' && source==='belt');
      assert.equal(fx.emitters.alpha.n,1);
      const tile = fx.emitters.alpha.mesh.geometry.attributes.iTex.getX(0);
      assert.equal(tile >= 14, sheet);
      const firstX = g.attributes.origin.getX(0);
      fx.trackDust(65,31,0,-1,3,1,source,radius);
      fx.update(.05);
      assert.equal(g.instanceCount,2);
      assert.equal(g.attributes.origin.getX(0),firstX);
      assert.ok(g.attributes.params.getY(0) < 0 && g.attributes.params.getZ(1) < 0);
    }
  }
  // At low density the second track may have no lingering particle.
  roll = .96;
  fx.clear();
  fx.setGround([.5,.48,.41],'basin');
  fx.trackDust(65,31,1,0,3,1,'belt',.13);
  fx.update(0);
  assert.equal(g.instanceCount,0);
  assert.equal(fx.emitters.alpha.n,1);
  assert.ok(fx.emitters.alpha.mesh.geometry.attributes.iTex.getX(0) >= 14);
});
