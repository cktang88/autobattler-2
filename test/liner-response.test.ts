import assert from 'node:assert/strict';
import {test, type TestContext} from 'node:test';
import {installation} from '../scripts/3d/arsenal.ts';
import {foundryEnabled, setFoundryEnabled} from '../src/client/foundry-mode.ts';
import {FieldView3D} from '../src/client/render3d/FieldView3D.ts';
import {UnitLayer} from '../src/client/render3d/units-adapter.ts';
import {MODULE_BY_ID} from '../src/shared/parts.ts';

function range(ctx: TestContext) {
  const globals = globalThis as {document?: unknown}, old = globals.document;
  const canvas = new Proxy({}, {get: () => () => ({addColorStop(){}})});
  globals.document ??= {createElement: () => ({getContext: () => canvas})};
  const previous = foundryEnabled();
  setFoundryEnabled(true);
  const layer = new UnitLayer();
  ctx.after(() => {
    layer.dispose();
    setFoundryEnabled(previous);
    if (old === undefined) delete globals.document;
  });
  return (moduleId: string, hull?: string) => {
    const design = installation(moduleId, hull), mount = design.mounts.indexOf(moduleId);
    const rig = layer.acquire(design, 0), gun = rig.turrets[mount]!;
    rig.update(0);
    const view = Object.assign(Object.create(FieldView3D.prototype), {
      bu: new Map([[1, {rig, posed:true}]]), curTick:0, spin:new Map(), lastBarrel:new Map(),
      muzzleQueue:[], offscreen:() => false, fx:{},
    });
    function fire(gain: number) {
      view.curTick++;
      const energy = MODULE_BY_ID.get(moduleId)!.damage! * gain;
      view.handleEvent({t:'fire', unit:1, mount, moduleId, x:0, y:0, angle:0, energy}, new Map());
      return view.muzzleQueue.at(-1).barrel;
    }
    function packedHeat() {
      layer.submit(rig, 'normal');
      layer.flush();
      return Math.max(...rig.tpl.pool[0]!.meshes.map(m => m.geometry.attributes.cycleState?.getW(0) ?? 0));
    }
    return {rig, gun, mount, fire, packedHeat};
  };
}

test('a hotter Avenger burst reaches the steel material without changing the feed or tube order', ctx => {
  const install = range(ctx);
  const stock = install('avenger'), boosted = install('avenger');
  for (let i = 0; i < 60; i++) {
    for (const [bank, gain] of [[stock, 1], [boosted, 1.6]] as const) {
      if (i) bank.rig.update(bank.gun.rate);
      assert.equal(bank.fire(gain), i % 7);
      if (i === 11) assert.ok(bank.gun.boreHeat! < .25, 'a short burst leaves the bank dark');
    }
  }
  const a = stock.packedHeat(), b = boosted.packedHeat();
  assert.ok(.41 < a && a < b && b < .8, `three seconds of fire: ${a} and ${b}`);
  assert.equal(boosted.gun.heat, stock.gun.heat);
  assert.equal(boosted.gun.feedLeft, stock.gun.feedLeft);
  assert.equal(boosted.gun.cycle!.duration, stock.gun.cycle!.duration);
});

test('the same shell heats a narrower liner more and an unmeasured slide keeps its old response', ctx => {
  const install = range(ctx);
  const small = install('cannon', 'warden'), large = install('cannon', 'titan');
  assert.ok(small.gun.boreDiameter! * small.rig.root.scale.x < large.gun.boreDiameter! * large.rig.root.scale.x);
  small.fire(1);
  large.fire(1);
  assert.ok(small.packedHeat() > large.packedHeat());
  const legacy = install('howitzer'), custom = install('howitzer');
  legacy.rig.kick(legacy.mount);
  custom.fire(1.6);
  assert.equal(custom.gun.boreHeat, legacy.gun.boreHeat);
});

test('one scatter cartridge heats its barrel once, with a shared propellant charge', ctx => {
  const install = range(ctx), shot = install('shotgun'), reference = install('shotgun');
  const shell = MODULE_BY_ID.get('shotgun')!;
  shot.fire(1);
  reference.rig.kick(reference.mount, 1, 9, 0, shell.damage! * Math.sqrt(shell.pellets!));
  assert.equal(shot.gun.boreHeat, reference.gun.boreHeat);
  assert.ok(shot.gun.boreHeat! > 0 && shot.gun.boreHeat! < .41);
});
