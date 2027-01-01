import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Matrix4, Vector3 } from 'three';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { shoeLead } from '../src/client/render3d/shoe-contact.ts';
import type { Rig } from '../src/client/render3d/units-adapter.ts';

function walker() {
  const root=new Group();
  root.position.x=10;
  return {
    root,S:5,wodo:.5,wsign:1,mv:1,
    tpl:{phaseK:.25,soles:[2,7].map(mesh=>({mesh,local:new Matrix4(),lift:1}))},
    meshMatrix(i:number,out:Matrix4){out.makeTranslation(8,i===2 ? 0 : .34,0);},
  } as unknown as Rig;
}

test('a planted sole stays put while its partner swings past the moving hull',()=>{
  const rig=walker(),pin=new Vector3(),p=new Vector3(8,.2,0);
  const lead=(mesh:number)=>shoeLead(rig,mesh,pin,p,0,1);
  assert.ok(lead(2)<1e-6);
  assert.ok(lead(7)>1 && lead(7)<3);
  assert.equal(lead(10),1);
  assert.equal(shoeLead(rig,2,pin,p,0,0),1);
  rig.wsign=-1;
  rig.wodo=-.5;
  assert.ok(lead(2)<1e-6);
  assert.ok(lead(7)>1);
  rig.root.position.y=2;
  assert.equal(lead(2),1);
});

test('only the predicted translation is removed from a planted foot shot',()=>{
  const rig=walker(),socket={point:new Vector3(8,.2,0),mesh:2};
  const source={posed:true,gunOnly:true,rig:{nextBarrel:()=>0}};
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    lastBarrel:new Map(),shotBarrels:new Map(),bu:new Map<number,unknown>([[0,source],[1,{rig}]]),
    nearPlate:()=>socket,offscreen:()=>true,time:1,
    battle:{trackingLead(_id:number,_slot:number,_target:number,_x:number,_z:number,p:{y:number}){p.y+=.5;}},
  });
  const units=new Map([[1,{id:1,alive:true,x:10,y:0}]]);
  for(const moduleId of ['mg','cannon75']){
    const event={t:'fire',unit:0,mount:0,moduleId,shot:4,x:0,y:0,target:1,aimX:10.04,aimY:.57,aimHeight:.2};
    view.handleEvent(event,units);
    const order=view.bu.get(0).fireLines[0];
    assert.ok(order.point.distanceTo(new Vector3(8.04,.2,.07))<1e-6);
    assert.ok(Math.abs(event.aimY+order.release.dz-order.point.z)<1e-6);
    assert.equal(event.aimY,.57);
  }
});

test('a glancing contact cannot turn a straight tracer in the final frame',()=>{
  const strokes:number[][]=[];
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    drawBullet:(_round:unknown,_rec:unknown,_st:unknown,_width:number,...p:number[])=>strokes.push(p),
  });
  const record={px:3,lastH:2,py:1,dx:.8,dy:-.6,dz:0,diameter:.025,release:{}};
  const flight={round:{id:2},record,st:{},x:3.8,y:1.4,z:1.04};
  view.finishFlight(flight);
  assert.equal(strokes.length,1);
  assert.ok(new Vector3(...strokes[0].slice(0,3)).distanceTo(new Vector3(3.8,1.4,1))<1e-6);
  assert.ok(new Vector3(...strokes[0].slice(3,6)).distanceTo(new Vector3(.8,-.6,0))<1e-6);
  view.finishFlight({...flight,z:1.63});
  assert.equal(strokes.length,1);
});
