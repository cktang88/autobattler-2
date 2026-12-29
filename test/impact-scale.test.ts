import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODULES, MODULE_BY_ID } from '../src/shared/parts.ts';
import { ordnanceScale } from '../src/client/render3d/ordnance.ts';
import { burstRadius, contactPower, plateCharge } from '../src/client/render3d/impactScale.ts';

function impact(id: string) {
  const m = MODULE_BY_ID.get(id)!;
  const {size, blast} = ordnanceScale(m);
  return {
    strike: contactPower(size, blast),
    charge: plateCharge(m.damage ?? 0, blast),
    radius: burstRadius(m.splash ?? 0, blast),
  };
}

test('rifle chips, heavy AP and rail entry flashes stay distinct at the same camera scale', () => {
  const chain = ['twinmg', 'mg', 'hmg', 'cannon75', 'cannon', 'railgun', 'siege240', 'massdriver'];
  for (let i = 1; i < chain.length; i++) {
    const a = impact(chain[i - 1]), b = impact(chain[i]);
    assert.ok(b.strike > a.strike && b.charge > a.charge, chain[i]);
  }
  assert.ok(impact('hmg').strike < .4);
  assert.ok(impact('ac20').charge < .32 && impact('ac40').charge > .32);
  assert.ok(impact('massdriver').strike > impact('cannon').strike * 2);
});

test('burst radius responds to the individual warhead and stays bounded across the arsenal', () => {
  assert.ok(impact('autocannon').radius < impact('cannon').radius);
  assert.ok(impact('heavybomb').radius > impact('bombs').radius);
  assert.ok(impact('tactnuke').radius > impact('doomsday').radius);
  for (const m of MODULES) if (m.kind === 'weapon') {
    const {strike, charge, radius} = impact(m.id);
    assert.ok(strike > 0 && strike <= 2.8 && charge > 0 && charge <= 1.8, m.id);
    assert.ok(radius > .1 && radius <= 6.4, m.id);
  }
});
