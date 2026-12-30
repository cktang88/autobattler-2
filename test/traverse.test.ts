import { test } from 'node:test';
import assert from 'node:assert/strict';
import { raceBearing, slewRace } from '../src/shared/sim/fireControl.ts';
import type { Sweep } from '../src/shared/sim/lanes.ts';

const sweep:Sweep=[-1.75,2.04,.61,-.24,.16];

test('an outboard gun sees the same tangent after rolling past a world heading wrap',()=>{
  for(const heading of [0,-3.1,3.1,6.28,-16]) for(const bearing of [-3.14,-1.9,-1,0,.3,1.5,3.14]) {
    const fore=sweep[2]+.85*Math.cos(bearing)-sweep[4]*Math.sin(bearing);
    const side=sweep[3]+.85*Math.sin(bearing)+sweep[4]*Math.cos(bearing);
    const dx=Math.cos(heading)*fore-Math.sin(heading)*side;
    const dy=Math.sin(heading)*fore+Math.cos(heading)*side;
    assert.ok(Math.abs(raceBearing(sweep,dx,dy,heading)-bearing)<1e-7);
  }
});

test('traverse goes through the front between flanks and does not hunt across the rear blind sector',()=>{
  let angle=2;
  for(const target of [3.13,-3.12,Math.PI,-3.14]) {
    angle=slewRace(sweep,angle,target,.1);
    assert.equal(angle,sweep[1]);
  }
  for(let i=0;i<40;i++){
    const next=slewRace(sweep,angle,-1.7,.1);
    assert.ok(next<=angle && next>=angle-.100001 && next>=-1.7);
    angle=next;
  }
  assert.equal(angle,-1.7);
  // A sudden hull turn can carry the ring underneath the current lay.
  assert.equal(slewRace(sweep,-2.4,-2.6,.1),sweep[0]);
});
