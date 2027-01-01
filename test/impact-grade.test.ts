import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { MODULE_BY_ID } from '../src/shared/parts.ts';

function strike(elevation:number, clearance:number, shieldHit=false) {
  const shell=MODULE_BY_ID.get('siege240')!;
  let result:{air:boolean,y:number} | undefined;
  const face={x:12,y:elevation+clearance,z:7,nx:-1,nz:0};
  const discard=()=>{};
  const fx={trauma:0,aoeRing:discard,dirtGeyser:discard, explosion:(_x:number,_z:number,_r:number,_kind:string,y:number,
    _shock:boolean,_gain:number,_dust:unknown,air:boolean)=>{result={air,y};}};
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx, offscreen:()=>false, surface:{height:(x:number)=>x===face.x?elevation:0},
    // The HE shell contacts a sloping plate upslope from the splash centre.
    impactFor:()=>face,
  });
  view.handleEvent({t:'explode',x:10,y:6,moduleId:shell.id,energy:shell.damage,radius:shell.splash,
    shieldHit},new Map());
  assert.ok(result);
  return result;
}
test('a siege blast on a slope is classified relative to the plate, including spent shields',()=>{
  const flat=Array.from({length:32},(_,i)=>strike(0,.08+i*.17));
  assert.ok(flat.some(b=>b.air) && flat.some(b=>!b.air));
  for(const height of [0,.37,.71]){
    for (const [i,base] of flat.entries()){
      const raised=strike(height,.08+i*.17);
      assert.equal(raised.air,base.air);
      assert.ok(Math.abs(raised.y-base.y-height)<1e-6);
    }
    const one=strike(height,.24);
    assert.equal(one.air,false);
    assert.ok(one.y>=height);
    assert.equal(strike(height,6).air,true);
    assert.equal(strike(height,.2,true).air,true);
  }
});
