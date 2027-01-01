import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Fx3D, RAMPS } from '../src/client/render3d/fx3d.ts';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { ordnanceScale } from '../src/client/render3d/ordnance.ts';
import { contactPower } from '../src/client/render3d/impactScale.ts';

interface Point {
  x:number; y:number; z:number; vx:number; vy:number; vz:number;
  life:number; width:number; end:number; gravity:number; ramp:unknown;
}

function capture() {
  const points:Point[]=[];
  const batch={emit(x:number,y:number,z:number,vx:number,vy:number,vz:number,life:number,
    width:number,end:number,_spin:number,_drag:number,gravity:number,_tile:number,ramp:unknown){
    points.push({x,y,z,vx,vy,vz,life,width,end,gravity,ramp});
  }};
  const fx=Object.assign(Object.create(Fx3D.prototype),{proj:{hdr:1,lod:1},add:batch,alpha:batch,lod:1}) as Fx3D;
  return {fx,points};
}

function charge(id:string,boost:number) {
  const gun=MODULE_BY_ID.get(id)!;
  const {size,blast}=ordnanceScale(gun,gun.damage!*boost);
  return Math.max(size*blast,contactPower(size,blast));
}

test('the two coating effects shed material out of the struck face and scale without extra particles',()=>{
  for(const cold of [true,false]){
    const shot=(boost:number)=>{
      const {fx,points}=capture();
      fx.stripPlate(6,1,0,2,1,0,charge(cold?'slowbeam':'entropy',boost),cold);
      return points;
    };
    const low=shot(1),high=shot(1.6);
    assert.equal(low.length,high.length);
    assert.ok(low.length>=3);
    for(const [i,p] of low.entries()){
      assert.ok(p.x>2 && p.vx>0);
      assert.ok(high[i].width>p.width);
      assert.ok(p.ramp===(cold?RAMPS.frost:RAMPS.etchant) ||
        p.ramp===(cold?RAMPS.condensate:RAMPS.oxides));
    }
    const vapor=low.find(p=>p.ramp===(cold?RAMPS.condensate:RAMPS.oxides))!;
    assert.ok(cold ? vapor.gravity<0 : vapor.gravity>0);
    assert.ok(high[low.indexOf(vapor)].end>vapor.end);
  }
});

test('a vertical shot or coincident apertures cannot give fragments a non-finite velocity',()=>{
  const {fx,points}=capture();
  for(const h of [0,-4,7])fx.stripPlate(3,h,3,3,0,3,.8,true);
  assert.ok(points.length>0);
  for(const p of points)for(const n of [p.x,p.y,p.z,p.vx,p.vy,p.vz])assert.ok(Number.isFinite(n));
});

test('jammer motes expire at the receiver even at point blank range',()=>{
  const {fx,points}=capture();
  for(const distance of [.03,.18,.48,1,4]){
    points.length=0;
    fx.beamMotes(0,0,0,0,distance,0,RAMPS.jam,charge('disarm',1));
    for(const p of points)assert.ok(p.y+p.vy*p.life<=distance+1e-6);
  }
});
