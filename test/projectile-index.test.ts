import assert from 'node:assert/strict';
import {test} from 'node:test';
import {FieldView3D} from '../src/client/render3d/FieldView3D.ts';

test('local projectile candidates give the same first contact as a complete sweep across the battlefield',()=>{
  const units=new Map(), bu=new Map();
  const view=Object.assign(Object.create(FieldView3D.prototype),{bu,curTick:1,
    hullBox:(u:{id:number})=>bu.get(u.id).hull,
  });
  const direct=Object.assign(Object.create(view),{aimCandidates:()=>units.values()});
  function add(id:number,x:number,y:number,s:number,air=false){
    const angle=.79*id, lo=air ? 3 : 0;
    const rig={L:s,W:id%2 ? .58*s : s,radius:s*.62};
    const hull={x,z:y,ca:Math.cos(angle),sa:Math.sin(angle),cx:0,cz:0,
      hx:.40*rig.L,hz:.42*rig.W,y0:lo,y1:lo+s*.6};
    bu.set(id,{rig,hull});
    units.set(id,{id,x,y,alive:true,flying:air,side:1});
  }
  for(let i=0;i<546;i++){
    add(i,(i*3.1415)%96,(i*7.905)%92,.86+(i%33===0 ? 5 : i%4),i%7===0);
    if(i%3===0)units.get(i).side=0;
    if(i%5===0)units.get(i).alive=false;
  }
  let contacts=0,ground=0,air=0;
  for(const u of units.values()){
    const height=u.flying ? 3.42 : .42;
    for(const [x,z] of [[u.x,u.y],[u.x+.85,u.y-.8],[8*Math.round(u.x/8),8*Math.round(u.y/8)]]){
      const shot={px:x-4,lastH:height+.21,py:z+.24,air:u.flying,side:0,kind:'shell'};
      const expected=direct.boxHit(shot,x,height,z,units);
      if(expected){
        contacts++;
        if(u.flying)air++;else ground++;
      }
      assert.deepEqual(view.boxHit(shot,x,height,z,units),expected);
    }
  }
  assert.ok(contacts>400 && ground>360 && air>36);
  const local=view.aimCandidates(48,48,units,true);
  assert.ok(local.length>0 && local.length<units.size/6);
  // A long hull can cover the next bin while its angular rail
  // footprint is still entirely in the previous one.
  const before=view.aimCandidates(16,16,units,true);
  add(620,10,16,7);
  assert.ok(!before?.includes(units.get(620)));
  assert.ok(view.aimCandidates(16,16,units,true).includes(units.get(620)));
  assert.ok(!view.aimCandidates(16,16,units)?.includes(units.get(620)));
  view.curTick++;
  units.get(620).x=40;
  assert.ok(!view.aimCandidates(16,16,units,true)?.includes(units.get(620)));
  assert.ok(view.aimCandidates(40,16,units,true).includes(units.get(620)));
});

test('a tie across a grid boundary keeps roster order even when neither hull owns the current cell',()=>{
  const units=new Map(), bu=new Map();
  const view=Object.assign(Object.create(FieldView3D.prototype),{bu,curTick:1,
    hullBox:()=>({x:7,z:7,ca:1,sa:0,cx:0,cz:0,hx:2,hz:2,y0:0,y1:2}),
  });
  for(let i=40;i>=0;i--){
    units.set(i,{id:i,x:7,y:7,alive:true,flying:false,side:1});
    bu.set(i,{rig:{L:6,W:5,radius:3.4}});
  }
  const shot={px:8,lastH:3,py:8,air:false,side:0,kind:'shell'};
  const hit=view.boxHit(shot,8,1,8,units);
  assert.equal(hit.unit,40);
  assert.equal(hit.top,true);
  units.get(40).alive=false;
  assert.equal(view.boxHit(shot,8,1,8,units).unit,39);
});
