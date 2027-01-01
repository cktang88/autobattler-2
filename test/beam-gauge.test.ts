import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color } from 'three';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { BeamChannels, BeamProfile } from '../src/client/render3d/beamChannels.ts';
import { beamGauge, chargedWidth } from '../src/client/render3d/beamGauge.ts';
import { ordnanceScale } from '../src/client/render3d/ordnance.ts';

function fit(id:string,aperture:number,energy?:number,lock?:number) {
  const gun=MODULE_BY_ID.get(id)!;
  return beamGauge(gun,ordnanceScale(gun).size,aperture,energy,lock);
}

test('more work or a larger optical train increases the physical diameter',()=>{
  const base=fit('laser',.022).width;
  const titan=fit('annihilator',.2562);
  const siphon=fit('leech',.061);
  const thermal=fit('heatray',.08);
  assert.ok(base<thermal.width && siphon.width<thermal.width);
  assert.ok(titan.width>thermal.width*2);
  assert.ok(chargedWidth(titan.width,titan.gain,1)>base*6);
  const standard=fit('voidlance',.082,35);
  assert.ok(fit('voidlance',.082,365).width>standard.width*2);
  assert.ok(fit('voidlance',.053,35).width<standard.width);
  assert.ok(fit('voidlance',.082,58).width>standard.width);
  assert.ok(beamGauge(undefined,.6,.08,40).width<beamGauge(undefined,.92,.08,40).width);
  assert.ok(fit('repairM',0).width>fit('repair',0).width);
  assert.ok(fit('pointdef',0).width>0);
});

test('equal sustained work at different tick intervals gives the same diameter',()=>{
  const def=MODULE_BY_ID.get('heatray')!;
  assert.equal(beamGauge({...def,cooldown:.1},.6,.08,25).width,
               beamGauge({...def,cooldown:.2},.6,.08,50).width);
});

test('a continuous charge changes the actual draw between hits without double-counting damage',()=>{
  for(const id of ['annihilator','twinlaser']){
    const gun=MODULE_BY_ID.get(id)!;
    const fx=new BeamChannels({value:.002});
    const d=id==='annihilator'?.256:.036;
    const a=fx.mesh.geometry.getAttribute('iA'), col=fx.mesh.geometry.getAttribute('iColor');
    let lock=0;
    const sample=()=>{
      const energy=gun.damage!*(1+lock*(gun.ramp!-1));
      const {width,gain}=fit(id,d,energy,lock);
      fx.ignite(0,1,2,10,1,2,new Color(),width,.15,1.8,undefined,
        {profile:BeamProfile.Focus,interval:gun.cooldown,aperture:d,focus:lock,
          gain,key:1,target:2,heldFocus:()=>lock});
    };
    const radius=()=>a.getW(0)*col.getW(0);
    sample();
    fx.update(1/60,1);
    const cold=radius();
    lock=.5;
    fx.update(.22,1);
    const half=radius();
    assert.ok(half>cold*1.2);
    sample();
    fx.update(0,1);
    assert.equal(radius(),half);
    lock=1;
    fx.update(.35,1);
    assert.ok(radius()>half*1.15);
    const full=radius();
    sample();
    fx.update(0,.35);
    assert.equal(radius(),full);
    assert.equal(fx.mesh.geometry.instanceCount,1);
    fx.dispose();
  }
});
