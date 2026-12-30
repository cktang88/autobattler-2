import test from 'node:test';
import assert from 'node:assert/strict';
import { CHASSIS, MODULES, MODULE_BY_ID, weaponCap } from '../src/shared/parts.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { frameDrive, frameErrors, frameGuns, refitFrame, weaponGauge } from '../src/shared/frames.ts';
import { validateDeck } from '../src/shared/match.ts';
import { validateRoster } from '../src/shared/tug.ts';

test('every production station can fire each listed weapon and the whole arsenal is reachable', () => {
  const used = new Set<string>(), gauges = new Set<string>();
  for (const c of CHASSIS) {
    const d = refitFrame({...STARTER_DESIGNS[0],mounts:[]},c.id);
    assert.deepEqual(frameErrors(d),[],c.id);
    assert.ok(c.mounts.filter((_,i)=>frameGuns(c.id,i).length).length <= weaponCap(c));
    for (const [i] of c.mounts.entries()) {
      const ids = frameGuns(c.id,i);
      // Riot also carries a dedicated air-defense battery alongside its six ground kits.
      assert.ok(ids.length <= (c.id === 'riot' ? 7 : 6));
      assert.ok(ids.filter(id => MODULE_BY_ID.get(id)?.targetsGround).length <= 6);
      for (const id of ids) {
        const m = MODULE_BY_ID.get(id)!;
        assert.equal(m.kind,'weapon');
        assert.deepEqual(frameErrors({...d,mounts:c.mounts.map((_,k)=>k===i?id:null)}),[],c.id+' '+id);
        used.add(id);
        gauges.add(weaponGauge(m));
      }
    }
  }
  assert.deepEqual(MODULES.filter(m=>m.kind==='weapon'&&!m.retired&&!used.has(m.id)),[]);
  assert.equal(gauges.size,5);
});

test('standard designs use their own integrated drives and survive refitting unchanged', () => {
  for (const d of STARTER_DESIGNS) {
    assert.equal(frameDrive(d.chassis),d.mobility);
    assert.deepEqual(frameErrors(d),[],d.id);
    assert.deepEqual(refitFrame(d),d);
  }
});

test('rosters and decks enforce the same equipment bays and fixed drive as the garage', () => {
  const d = STARTER_DESIGNS.find(x=>x.name==='Bulwark')!;
  for (const changed of [{mobility:'wheels'},{mounts:['hmg','hmg']},{mounts:['plateM','sensor']},{mounts:['howitzer',null]}]) {
    const bad = {...d,...changed};
    assert.ok(validateDeck([bad]).length);
    assert.ok(validateRoster([bad]).length);
    assert.deepEqual(frameErrors(refitFrame(bad)),[]);
  }
});
