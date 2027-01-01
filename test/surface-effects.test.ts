import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InstancedMesh, Matrix4, Mesh, Vector3 } from 'three';
import { STANDARD_FIELD } from '../src/shared/grid.ts';
import { FieldSurface } from '../src/client/render3d/fieldSurface.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';

function effects(check: (fx: Fx3D, surface: FieldSurface) => void) {
  const globals = globalThis as { document?: unknown };
  const saved = globals.document;
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  globals.document ??= { createElement: () => ({ getContext: () => ctx }) };
  const fx = new Fx3D();
  const surface = new FieldSurface('plains', STANDARD_FIELD);
  try {
    fx.setSurface(surface);
    check(fx,surface);
  } finally {
    fx.dispose();
    surface.texture.dispose();
    if (saved === undefined) delete globals.document; else globals.document = saved;
  }
}

const close = (a: number,b: number) => assert.ok(Math.abs(a-b)<1e-5, a+' vs '+b);

test('the lift wake, splashed fuel and reaction dust start on the actual slope', () => effects((fx,surface) => {
  const {alpha,fire,add} = fx.emitters;
  const x=74,z=47;
  fx.liftDust(x,z,1.2,1,1);
  fx.crush(x,z,1,0,64);
  fx.fireSplash(x,z,1);
  alpha.update(0);
  fire.update(0);
  const dust=alpha.mesh.geometry.attributes.iPos;
  assert.ok(alpha.n>2 && fire.n>0);
  close(dust.getY(0),surface.height(dust.getX(0),dust.getZ(0))+.066);
  close(dust.getY(1),surface.height(x,z)+.052);
  close(fire.mesh.geometry.attributes.iPos.getY(0),surface.height(x,z)+.2);
  fx.syncGroundFire([{x,y:z,r:.3,t:1,rad:false}]);
  const plate=new Vector3(x-1,surface.height(x,z)+1.4,z);
  fx.fuelRunoff(plate,x,z);
  add.update(0);
  const {iPos,iVel}=add.mesh.geometry.attributes;
  close(iPos.getY(0),plate.y);
  close(iVel.getX(0)*Math.sqrt(2*1.4/14),1);
}));

test('a ridge does not turn a ground blast into an airburst or raise an elevated hit twice', () => effects((fx,surface) => {
  const x=68,z=47,y=surface.height(x,z);
  assert.ok(y>.6);
  const rings=fx.group.getObjectByName('pressure-front');
  const fuel=fx.group.getObjectByName('fuel-bed');
  assert.ok(rings instanceof InstancedMesh && rings.geometry.drawRange.start>0);
  assert.ok(fuel instanceof Mesh && fuel.geometry.drawRange.start>0);
  for (const elevated of [false,true]) {
    fx.clear();
    fx.explosion(x,z,.45,'fire',elevated ? y+1.2 : 0);
    fx.update(0);
    assert.equal(rings.count,elevated ? 0 : 1);
    close(fx.emitters.fire.mesh.geometry.attributes.iPos.getY(0),y+(elevated ? 1.2 : 0)+.1+.45*.3);
  }
  const {uniforms}=fx.thermal.mesh.material;
  assert.equal(uniforms.fieldHeights.value,surface.texture);
  fx.thermal.head(x,y+.4,z,1,0,0,.15,.4);
  fx.thermal.flush(.1,1);
  const from=fx.thermal.mesh.geometry.attributes.iFrom;
  close(from.getW(1),.38+1.52*from.getW(0)+.63*.4);
  fx.setSurface(null);
  assert.equal(uniforms.fieldHeights.value,null);
  assert.equal(rings.geometry.drawRange.count,6);
  assert.equal(fuel.geometry.drawRange.count,48);
  assert.equal(fx.thermal.mesh.geometry.drawRange.count,6);
  fx.clear();
  fx.explosion(x,z,.45);
  fx.update(0);
  close(fx.emitters.fire.mesh.geometry.attributes.iPos.getY(0),.1+.45*.3);
}));

test('falling shrapnel and permanent armour land at the slope under each fragment', () => effects((fx,surface) => {
  const {debris,scrap}=fx.emitters;
  const x=68,z=47,y=surface.height(x,z);
  debris.add(x,y+.12,z,6,1,0,.1,.3,1);
  scrap.add(x,y+.4,z,0,7,.22,.2,true);
  for (let i=0;i<85;i++) {
    debris.update(1/60);
    scrap.update(1/60);
  }
  for (const mesh of [scrap.mesh,debris.mesh]) {
    assert.equal(mesh.count,1);
    const m=new Matrix4();
    mesh.getMatrixAt(0,m);
    const p=new Vector3().setFromMatrixPosition(m);
    const height=p.y-surface.height(p.x,p.z);
    assert.ok(p.x>x+1 && height>0 && height<.03);
  }
}));
