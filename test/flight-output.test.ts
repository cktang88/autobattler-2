import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Texture, Vector3 } from 'three';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';
import { ThermalJets } from '../src/client/render3d/thermalJets.ts';
import type { SimProjectile } from '../src/shared/sim/types.ts';

// Record the real submission from one horizontal tube. Each exposure
// uses a fresh rig so belt phase and the pellet marker are identical.
function fly(kind:SimProjectile['kind'],moduleId:string,dmg:number,posed=true,boreDiameter=.07) {
  const samples:number[][]=[], shells:number[][]=[];
  const noop=()=>{};
  const record=(...args:number[])=>samples.push(args);
  const thermal=new ThermalJets(new Texture(),{value:.001});
  const fx={thermal,lod:0,hdr:1,trail:noop,launch:noop,glow:noop,shadow:noop,
    emitters:{tongue:noop,alpha:{emit:noop},lights:{pulse:noop},lodN:()=>0},
    proj:{begin:noop,end:noop,round:record,exhaust:record,body:noop,
      shell:(_:string,...args:number[])=>shells.push(args)}};
  const rig={
    root:{position:new Vector3(),scale:new Vector3(1,1,1)},
    turrets:[{boreDiameter,store:{diameter:.059,length:.47}}],
    muzzleWorld:(_:number,out:Vector3)=>out.set(1,4,0),
    muzzleDir:(_:number,out:Vector3)=>out.set(1,0,0),
  };
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx,time:1,_lastFrameDt:1/60,bu:new Map([[1,{rig,posed}]]),
    curP:new Map(),prevP:new Map(),projRec:new Map(),lastBarrel:new Map(),
    shotBarrels:new Map([[8,0]]),shotN:new Map(),clusterPts:[],
    unitHeight:()=>4,teamOf:()=>0,offscreen:()=>false,
  });
  const p:SimProjectile={id:8,shot:8,moduleId,kind,dmg,side:0,src:1,mount:0,
    x:1,y:0,z:0,tx:11,ty:0,progress:0,angle:0,aimUnit:2};
  const draw=()=>{
    view.syncProjectiles([p],new Map());
    thermal.flush(view.time,1);
  };
  draw();
  if(kind==='shell'||kind==='arc'||kind==='rocket')assert.equal(samples.length,0,'lit inside the liner');
  const head=thermal.mesh.geometry.getAttribute('iFrom'),tail=thermal.mesh.geometry.getAttribute('iTo');
  let aperture=head.getW(0);
  samples.length=shells.length=0;
  // The first nonzero flame interval is still attached to its live valve.
  p.progress=kind==='flame' ? .09 : .6;
  p.x=1+10*p.progress;
  view.time+=.06;
  draw();
  if(kind==='flame')aperture=head.getW(0);
  const packet=tail.getW(0);
  thermal.dispose();
  return {view,rec:view.projRec.get(8),samples,shell:shells[0],aperture,packet};
}

test('shot energy changes the luminous wake without moving the shell, driving band or rack',()=>{
  for(const [kind,id] of [['bullet','mg'],['bullet','shotgun'],['bullet','sniper'],
      ['shell','cannon'],['shell','twin120'],['shell','siege240'],['arc','grenade'],
      ['arc','doomsday'],['rocket','rockets'],['missile','missilebattery']] as const){
    const low=fly(kind,id,24), high=fly(kind,id,380);
    assert.equal(high.rec.st.energy,380);
    assert.equal(low.rec.st.energy,24);
    assert.equal(low.rec.diameter,high.rec.diameter);
    assert.deepEqual(low.shell?.slice(0,8),high.shell?.slice(0,8));
    assert.ok(high.samples[0][6]>low.samples[0][6],id);
    if(kind!=='shell' && kind!=='arc')continue;
    for(const sample of high.samples){
      const [x,y,z,hx,hy,hz]=sample;
      const base=new Vector3().fromArray(high.shell).addScaledVector(
        new Vector3().fromArray(high.shell,3),-.5*high.shell[6]);
      assert.ok(base.distanceTo(new Vector3(hx,hy,hz))<1e-6,id);
      // The ribbon shader may lengthen subpixel tails by at most this much.
      assert.ok(sample[10]>=0 && sample[10]<Math.hypot(x-1,y-4,z)+.01,id);
    }
  }
  const motor=fly('rocket','rockets',84,false).rec.motor;
  assert.equal(motor.length,.47);
  assert.equal(motor.diameter,.059);
});

test('the fast rifle leaves a longer streak but a dimmer tip than the larger Gauss slug',()=>{
  // Carriage and Longarm apertures at 20 pixels per cell. The head
  // of each ribbon adds to the same pixel, including the blue team tint.
  function profile({samples}:ReturnType<typeof fly>){
    let tip=0, length=0;
    for(const [x,y,z,a,b,c,w,r,g,blue,,exposure] of samples){
      length=Math.max(length,Math.hypot(a-x,b-y,c-z));
      const peak=r>g && g>blue ? 1.28*r : Math.max(r,g,blue);
      const width=Math.max(w,2.42*Math.sqrt(exposure)/20);
      tip+=peak*Math.sqrt(exposure*w/width);
    }
    return {tip,length};
  }
  const rifle=profile(fly('bullet','sniper',224,true,.0236));
  const boosted=profile(fly('bullet','sniper',224*1.6,true,.0236));
  const slug=profile(fly('shell','gauss',384,true,.0579));
  assert.ok(rifle.length>slug.length);
  assert.ok(rifle.tip>0 && rifle.tip<boosted.tip && boosted.tip<slug.tip);
});

test('flame and orb expansion starts outside the aperture',()=>{
  for(const id of ['flamer','napalm','inferno','plasmaorb','empcannon','siegeplasma']){
    const kind=id.includes('plasma')||id==='empcannon' ? 'orb' : 'flame';
    const low=fly(kind,id,8), high=fly(kind,id,280);
    assert.ok(low.aperture>0,id);
    assert.equal(low.aperture,high.aperture,id);
    assert.ok(low.packet>0 && high.packet>low.packet,id);
  }
});

test('a terminal shotgun exposure keeps one marked pellet even on a short flight',()=>{
  const {view,rec,samples}=fly('bullet','shotgun',9);
  samples.length=0;
  for(let id=8;id<16;id++){
    const round={id,src:1,shot:8};
    view.finishFlight({round,record:rec,st:rec.st,x:8,y:4,z:0});
  }
  assert.equal(samples.length,8);
  const widths=samples.map(s=>s[6]).sort((a,b)=>b-a);
  assert.ok(widths[0]>1.5*widths[1]);
  assert.equal(widths[1],widths[7]);
});

test('the hot tracer moves with the shell and only vapour is left in the swept interval',()=>{
  const vapor:number[][]=[];
  const fx=Object.assign(Object.create(Fx3D.prototype),{
    windX:.4,windZ:0,alpha:{emit:(...args:number[])=>vapor.push(args)},
    add:{emit:()=>assert.fail('incandescent beads behind the shell')},
  });
  for(const size of [.5,1.2]){
    for(const pitch of [.19,.7])fx.trail(4,2,1,'shell',size,pitch,pitch,0,0);
  }
  assert.equal(vapor.length,4);
  for(const p of vapor){
    assert.equal(p[12],11);
    assert.equal(p[0]+p[15]*.5,4);
    assert.ok(p[3]>0 && p[8]>p[7]);
  }
  assert.equal(vapor[0][7],vapor[1][7]);
  assert.ok(vapor[0][7]<vapor[2][7] && vapor[0][6]<vapor[2][6]);
});

test('skipped frames cannot enlarge a sniper wake and unlit rocket exhaust cools immediately',()=>{
  const scales:number[]=[], fx=Object.assign(Object.create(Fx3D.prototype),{
    windX:0,windZ:0,alpha:{emit:(...a:number[])=>scales.push(a[7])},
    fire:{emit:()=>assert.fail('fireball detached from a conventional rocket')},
  });
  for(const spacing of [.1,.4,1.3])fx.trail(4,2,1,'contrail',.55,spacing);
  assert.ok(scales.every(d=>d<.14));
  for(let i=0;i<20;i++)fx.trail(i*.1,2,1,'rocket',.65,.1);
});

test('the incendiary mortar burns from the tail and only sheds soot and flecks',()=>{
  const low=fly('arc','firebomb',19), high=fly('arc','firebomb',235);
  assert.equal(high.shell[6],low.shell[6]);
  assert.equal(high.shell[7],low.shell[7]);
  for(const record of [low,high]){
    const tail=new Vector3().fromArray(record.shell).addScaledVector(
      new Vector3().fromArray(record.shell,3),-.5*record.shell[6]);
    assert.equal(record.samples.length,1);
    assert.ok(tail.distanceTo(new Vector3().fromArray(record.samples[0],3))<1e-6);
  }
  assert.ok(high.samples[0][6]>low.samples[0][6]);
  const fx={
    windX:.1,windZ:.2,alpha:{emit:()=>{}},add:{emit:()=>{}},lod:1,hdr:1,
    fire:{emit:()=>assert.fail('inflamed payload fell off an intact canister')},
  } as unknown as Fx3D;
  for(let i=0;i<10;i++)Fx3D.prototype.trail.call(fx,i*.1,2,1,'firebomb',.6,.1,.1,0,0);
});
