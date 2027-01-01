import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { BlastExposure } from '../src/client/render3d/combatTiming.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';

function ejecta(moduleId:string, air:boolean, roof:boolean, angle:number) {
  const def=MODULE_BY_ID.get(moduleId)!;
  const round=def.cluster??def;
  const travel=roof?.45:1, dx=travel*Math.cos(angle), dz=travel*Math.sin(angle);
  const pos={x:10,y:air ? 5 : 1.3,z:9};
  const rec={dx,dz,dy:roof?-.89:0,approach:{target:1,contact:()=>pos},
    imp:{...pos,nx:dx,nz:dz,top:roof,unit:1}};
  const parts:{kind:string;outward:number}[]=[];
  const observe=(kind:string)=>(x:number,y:number,z:number,vx:number,vy:number,vz:number)=>{
    if(vx || vy || vz)parts.push({kind,outward:roof ? vy : -vx*dx-vz*dz});
  };
  const fx={
    hdr:1,trauma:0,aoeRing:()=>{},
    emitters:{
      add:{emit:observe('spark')},fire:{emit:observe('flame')},debris:{add:observe('chip')},
      alpha:{emit:observe('smoke')},windX:0,windZ:0,heat:new BlastExposure(),lodN:Math.round,
      lights:{pulse:()=>{}},spill:()=>{},
    },
  };
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx,offscreen:()=>false,posedRig:()=>({root:{position:pos}}),projRec:new Map([[3,rec]]),
  });
  // Missiles resolve the guided approach. Arcing rounds retain the point
  // where their previous visible flight entered the armour.
  const trace=moduleId==='missilebattery' ? {round:3,unit:1} : {splashRound:3};
  view.handleEvent({t:'explode',moduleId,air,x:9,y:8,radius:round.splash,
    energy:round.damage!*1.6,...trace},new Map([[1,{x:10,y:9}]]));
  return parts;
}

test('grenades, bomblets and direct missiles shed visible material out of the entry face',()=>{
  for(const id of ['grenade','clusterhow','missilebattery']){
    for(const air of id==='missilebattery' ? [true,false] : [false]){
      for(const roof of [true,false]){
        for(const angle of [0,.71,1.8,3.2,4.9,5.6]){
          const pieces=ejecta(id,air,roof,angle);
          assert.ok(pieces.some(p=>p.kind==='spark') && pieces.some(p=>p.kind==='chip'));
          for(const p of pieces)assert.ok(p.outward>0,
            id+' '+p.kind+' enters the '+(roof?'roof':'side')+' at '+angle);
        }
      }
    }
  }
});
