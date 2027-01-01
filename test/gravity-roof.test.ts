import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoxGeometry, Matrix4, Mesh, Vector3 } from 'three';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';

// A low deck leaves less than the usual explosion offset above the road.
// Test the real vertical ray and the delayed magazine ignitions.
function impact(moduleId:string, surface:'deck'|'shield'|'road', kill=false) {
  const mesh=new Mesh(new BoxGeometry(1,.08,1));
  const rig={
    W:2,L:2,S:2,radius:1,midY:.04,height:.08,inFormation:true,
    root:{position:new Vector3()},tpl:{solids:{meshes:[mesh],owner:[-1]}},
    meshMatrix:(_:number,m:Matrix4)=>m.makeTranslation(0,.04,0),
  };
  const noop=()=>{}, heat={at:()=>0,add:noop}, later:{fn:()=>void}[]=[];
  const bursts:boolean[]=[], flashes:number[]=[], rings:number[]=[], soil:string[]=[];
  const fx={
    time:1,hdr:1,heat,later,lodN:Math.ceil,
    emitters:{heat,lodN:Math.ceil,windX:0,windZ:0,spill:noop,lights:{pulse:noop},
      fire:{emit:noop},alpha:{emit:noop},add:{emit:(...p:number[])=>{
        if(p[12]===4||p[12]===10)flashes.push(p[1]);
      }}},
    aoeRing:(_x:number,_y:number,_z:number,r:number)=>rings.push(r),
    warheadHit:(_x:number,y:number)=>flashes.push(y),
    explosion:(...a:Parameters<Fx3D['explosion']>)=>bursts.push(!!a[8]),
    bigExplosion:Fx3D.prototype.bigExplosion,
    scorchMark:()=>soil.push('scorch'),dirtGeyser:()=>soil.push('geyser'),
    lightning:noop,scatter:noop,
  };
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx,time:1,rt:20,layer:{release:noop},wrecks:[],paintOf:noop,
    offscreen:()=>false,victimOutside:()=>false,bu:new Map([[1,{posed:true,rig}]]),
    projRec:new Map([[7,{side:0,drop:{intercepted:surface==='shield'?[1]:undefined}}]]),
  });
  const units=new Map([[1,{id:1,side:1,alive:!kill,shield:0,auraShield:0}]]);
  const def=MODULE_BY_ID.get(moduleId)!;
  view.handleEvent({t:'explode',moduleId,x:surface==='deck'?0:.9,y:0,radius:def.splash,
    energy:def.damage,splashRound:7},units);
  if(kill){
    view.handleEvent({t:'death',moduleId,unit:1,x:0,y:0,kind:'explosive',flying:false,wreck:3,size:2},units);
    for(const event of later)event.fn();
  }
  assert.deepEqual(rings,[def.splash]);
  const point=view.detonations?.get(7);
  mesh.geometry.dispose();
  return {bursts,flashes,soil,point};
}

test('a roof or a spent shield intercepts every store without marking the pavement',()=>{
  for(const id of ['bombs','heavybomb','clusterbombs','empbomb','stunbomb','stuncluster']){
    for(const surface of ['deck','shield'] as const){
      const {flashes,bursts,soil,point}=impact(id,surface,true);
      assert.equal(point.unit,1,id);
      assert.equal(point.plate?.mesh,surface==='deck'?0:undefined,id);
      assert.deepEqual(flashes,[point.y],id);
      assert.ok(surface==='deck'?point.y<.1:point.y>.1,id);
      assert.ok(bursts.length>1 && bursts.every(Boolean),id);
      assert.deepEqual(soil,[],id);
    }
  }
});

test('a real miss beside armor still moves dirt and leaves a ground mark',()=>{
  for(const id of ['bombs','heavybomb']){
    const {point,soil,bursts}=impact(id,'road');
    assert.equal(point,undefined);
    assert.deepEqual(bursts,[false]);
    assert.deepEqual(soil,['geyser']);
  }
  assert.deepEqual(impact('clusterbombs','road').soil,['scorch']);
  assert.deepEqual(impact('empbomb','road').soil,[]);
});
