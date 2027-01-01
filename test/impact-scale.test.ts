import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODULES, MODULE_BY_ID } from '../src/shared/parts.ts';
import { ordnanceScale } from '../src/client/render3d/ordnance.ts';
import { burstRadius, contactPower, opticalScar, plateCharge, projectileScar } from '../src/client/render3d/impactScale.ts';

test('armor shows individual penetrators, never hot holes from an electrical field',()=>{
  function mark(id:string, energy?:number, fragment=false) {
    const def=MODULE_BY_ID.get(id)!;
    return projectileScar(def,ordnanceScale(def).size,energy??def.damage!,fragment);
  }
  for(const id of ['stuncluster','stunbomb','empbomb','empcannon'])assert.equal(mark(id),0,id);
  assert.ok(mark('mortar')>0); // blast stun is still a physical hit
  assert.ok(mark('mg')<mark('autocannon'));
  assert.ok(mark('avenger')>mark('autocannon'));
  assert.ok(mark('avenger')<.70*mark('cannon'));
  assert.ok(mark('siege240')>mark('cannon'));
  assert.ok(mark('heavybomb')>mark('bombs'));
  assert.ok(mark('clusterbombs')<mark('barrage'));
  assert.ok(mark('clusterhow',60,true)<.7*mark('cannon'));
  assert.ok(mark('clusterhow',60,true)<mark('clusterhow',60,false));
  assert.ok(mark('flechette')<.75*mark('autocannon'));
  assert.ok(mark('tactnuke',2500)>mark('tactnuke',1500));
  assert.equal(mark('cannon',0),0);
});

test('a focusing cutter deepens its burn and field effects cannot punch molten holes',()=>{
  const scar=(id:string,charge=0,hp=7000)=>opticalScar(MODULE_BY_ID.get(id)!,hp,charge);
  for(const id of ['gravity','slowbeam','disarm','entropy'])assert.equal(scar(id),0,id);
  assert.ok(scar('laser')>0 && scar('laser')<scar('annihilator'));
  assert.ok(scar('annihilator',1)>2*scar('annihilator'));
  assert.ok(scar('twinlaser',1)<scar('annihilator',1));
  assert.ok(scar('voidlance')>scar('voidlance',0,150));
  assert.ok(scar('stormcore')>scar('tesla'));
});

test('scars use the work on this link, counting ramp and target HP just once',()=>{
  const coil=MODULE_BY_ID.get('tesla')!, cutter=MODULE_BY_ID.get('annihilator')!;
  const voidGun=MODULE_BY_ID.get('voidlance')!;
  assert.ok(opticalScar(coil,800,0,15)<opticalScar(coil,800,0,60));
  assert.ok(opticalScar(coil,800,0,120)>opticalScar(coil,800,0,60));
  assert.equal(opticalScar(coil,800,0,0),0);
  assert.equal(opticalScar(cutter,800,1,cutter.damage!*cutter.ramp!),opticalScar(cutter,800,1));
  assert.equal(opticalScar(voidGun,800,0,voidGun.damage!+800*voidGun.pctHp!),opticalScar(voidGun,800));
  assert.equal(opticalScar(MODULE_BY_ID.get('entropy')!,800,0,120),0);
});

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
