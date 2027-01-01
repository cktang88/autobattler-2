import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { buildGun } from '../src/client/proto3d/foundry/guns.ts';
import { Booster } from '../src/client/render3d/booster.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { BlastExposure } from '../src/client/render3d/combatTiming.ts';
import { batteryLane, doomsdayBlast, lightMotor, payloadWake, rocketMotor, spreadSalvo } from '../src/client/render3d/heavyPayload.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';
import { MODULE_BY_ID } from '../src/shared/parts.ts';

test('the sixteen battery paths separate after the tube and meet at the actual target', () => {
  const lanes=new Set<string>();
  for (let i=0;i<16;i++) {
    const lane=batteryLane(i,.6,.8);
    const tip=new Vector3(4,3,7), nose=tip.clone();
    spreadSalvo(nose,lane,0,.15);
    assert.ok(nose.equals(tip));
    spreadSalvo(nose,lane,5,.44);
    assert.ok(nose.distanceTo(tip)>.1 && nose.distanceTo(tip)<2);
    assert.ok(Math.abs(lane.x*.6+lane.z*.8)<1e-6);
    lanes.add(nose.toArray().join(','));
    nose.copy(tip);
    spreadSalvo(nose,lane,4,1);
    assert.ok(nose.equals(tip));
  }
  assert.equal(lanes.size,16);
});

function recorder() {
  const samples:number[][]=[], flames:number[][]=[], stains:number[][]=[], jets:number[][]=[], bands:number[][]=[];
  const stages:(()=>void)[]=[];
  const noop=()=>{};
  const fx={
    lod:1,hdr:1,trauma:0,flashA:0,glow:noop,eye:new Vector3(),
    proj:{exhaust:(...data:number[])=>jets.push(data),round:(...data:number[])=>jets.push(data),begin:noop,end:noop,shell:noop},
    aoeRing:(...data:number[])=>bands.push(data),
    scorchMark:(...data:number[])=>stains.push(data),
    launch:noop,shockwave:noop,shadow:noop,explosion:noop,dirtGeyser:noop,
    emitters:{
      alpha:{emit:(...data:number[])=>samples.push(data)},add:{emit:noop},fire:{emit:(...data:number[])=>flames.push(data)},
      tongue:(...data:number[])=>jets.push(data),
      lights:{pulse:noop},debris:{add:noop},heat:new BlastExposure(),lodN:Math.round,windX:0,windZ:0,
      spill:(...data:number[])=>stains.push(data),later:(_:number,fn:()=>void)=>stages.push(fn),
    },
  } as unknown as Fx3D;
  return {fx,samples,flames,stains,jets,bands,stages};
}

test('Doomsday vents through the open brake windows and clears the neighboring tube',()=>{
  const gun=buildGun('doomsday',0,false);
  gun.updateMatrixWorld(true);
  const tips=gun.getObjectsByProperty('name','muzzle').map(m=>m.getWorldPosition(new Vector3()));
  const axis=new Vector3(1,0,0), diameter=gun.userData.boreDiameter*.84;
  for(const tube of [0,1]){
    const tip=tips[tube], {fx,jets,samples,flames}=recorder();
    doomsdayBlast(fx,tip.x,tip.y,tip.z,axis,diameter,tube,4,4);
    assert.equal(jets.length,7);
    assert.equal(flames.length,0,'no detached fireball ahead of the shot');
    assert.ok(samples.length<=24);
    const [axial,...vents]=jets;
    assert.ok(new Vector3().fromArray(axial).equals(tip));
    assert.ok(new Vector3().fromArray(axial,3).normalize().equals(axis));
    assert.ok(axial[6]<4.4*diameter,'axial flash fits within one shell length');
    for(const vent of vents){
      const origin=new Vector3().fromArray(vent);
      const dir=new Vector3().fromArray(vent,3).normalize();
      const lateral=Math.sign(origin.z-tip.z);
      assert.ok(dir.x<0 && origin.x<tip.x);
      // A ray from the liner to the jet root must clear every brake
      // vane. From there its full bright axis must also miss the gun.
      const slot=new Raycaster(new Vector3(origin.x,tip.y,tip.z),new Vector3(0,0,lateral),0,Math.abs(origin.z-tip.z));
      assert.equal(slot.intersectObject(gun).length,0);
      assert.equal(new Raycaster(origin,dir,0,vent[6]*1.2).intersectObject(gun).length,0);
      if(lateral===Math.sign(tip.z))assert.ok(dir.z*lateral>.9);
      else assert.ok(dir.y>.9);
    }
    const hot=recorder();
    doomsdayBlast(hot.fx,tip.x,tip.y,tip.z,axis,diameter,tube,6,6);
    assert.ok(hot.jets[0][6]>axial[6]);
    assert.deepEqual(hot.jets[1].slice(0,3),vents[0].slice(0,3));
  }
});

test('Doomsday leaves wind-driven vapor behind the heel and no wake across a camera cut',()=>{
  const {fx,samples}=recorder();
  const wake={ex:0,ey:2,ez:0,dx:.6,dy:0,dz:.8,seed:1};
  payloadWake(fx,wake,.6,2,.8,'incendiary');
  assert.ok(samples.length>2);
  for(const row of samples){
    assert.equal(row[12],11);
    const tangent=new Vector3().fromArray(row,15).normalize();
    assert.ok(tangent.dot(new Vector3(.6,0,.8))>.999);
    assert.ok(Math.hypot(row[0],row[2])<1);
  }
  samples.length=0;
  payloadWake(fx,wake,8,2,14,'incendiary');
  assert.equal(samples.length,0);
});

test('cold ejection scales with pressure and bore without a hot particle on the rail', () => {
  const gas=(load:number,diameter:number)=>{
    const samples:number[][]=[];
    const rig={lod:1,windX:0,windZ:0,alpha:{emit:(...args:number[])=>samples.push(args)}};
    Fx3D.prototype.launch.call(rig as unknown as Fx3D,4,1,2,.6,0,diameter,'standard',load,.8);
    const [leading,collar,left,right]=samples;
    assert.deepEqual(leading.slice(0,3),[4,1,2]);
    assert.ok(leading[4]>0 && leading[4]>collar[4]);
    assert.ok(left[5]<0 && right[5]>0);
    return leading[8];
  };
  assert.ok(gas(.9,.055)>gas(.3,.055));
  assert.ok(gas(.9,.12)>gas(.9,.055));
});

test('the ignition transient follows the separating motor and does not replay downrange',()=>{
  const sample=(expansion:number,d:number)=>{
    const {fx}=recorder(), glows:number[][]=[], lights:number[][]=[];
    fx.glow=(x,y,z,size)=>{glows.push([x,y,z,size]);};
    fx.emitters.lights.pulse=(_eye,x,y,z,r)=>{lights.push([x,y,z,r]);};
    const motor=new Booster(undefined,0,0,new Vector3(),new Vector3(1,0,0),1,d);
    for(const [gap,age] of [[0,.02],[.4*d,.03],[.6,.07],[.8,.09],[1,.26],[3,.5]]){
      motor.plumeLimit=gap;
      lightMotor(fx,motor,gap,2,3,age,1/60,expansion);
    }
    assert.deepEqual(glows.map(g=>g.slice(0,3)),[[.6,2,3],[.8,2,3]]);
    assert.equal(lights.length,1);
    assert.equal(lights[0][0],.6);
    assert.ok(glows[0][3]>glows[1][3]);
    return glows[0][3];
  };
  assert.ok(sample(1.27,.1)>sample(.85,.1));
  assert.ok(sample(1.1,.1)>sample(1.1,.05));
});

test('both powered plumes and hot cores terminate at the moving nozzle and respect separation', () => {
  for(const strategic of [true,false]){
    const {fx,jets}=recorder(), nose=new Vector3(1,2,3);
    const motor=new Booster(undefined,0,0,nose,new Vector3(1,0,0),1,.1);
    const rec={ex:1,ey:2,ez:3,dx:1,dy:0,dz:0,seed:0};
    for(const gap of [0,.02,.3,.7,4]){
      motor.plumeLimit=gap;
      jets.length=0;
      rocketMotor(fx,rec,motor,strategic,4,2,3,.3,.18,1/60);
      assert.equal(jets.length,gap ? 2 : 0);
      for(const jet of jets){
        assert.deepEqual(jet.slice(3,6),[3,2,3]);
        assert.ok(jet[0]>=3-gap && jet[0]<3);
      }
    }
  }
});

test('a strategic launch viewed from the target retains the fitted store dimensions without posing the shooter',()=>{
  const {fx}=recorder();
  const rig={root:{scale:new Vector3(2,2,2)},turrets:[{store:{length:1.3,diameter:.16,exposed:true}}]};
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx, time:1,_lastFrameDt:1/60,bu:new Map([[1,{posed:false,rig}]]),clusterPts:[],
    curP:new Map(),prevP:new Map(),projRec:new Map(),lastBarrel:new Map(),shotBarrels:new Map(),shotN:new Map(),
    offscreen:()=>true,unitHeight:()=>1.5,teamOf:()=>0,
  });
  view.syncProjectiles([{id:1,kind:'missile',moduleId:'tactnuke',side:0,src:1,mount:0,shot:1,
    x:8,y:9,z:0,angle:0,progress:0,tx:10,ty:8}],new Map());
  const {motor}=view.projRec.get(1);
  assert.equal(motor.diameter,.32);
  assert.equal(motor.length,2.6);
});

test('airborne missiles leave no ground light, shock ring or scorch mark',()=>{
  const {fx,flames,stains,bands}=recorder();
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx,offscreen:()=>false,airBurstAt:()=>({x:9,y:6,z:3}),
  });
  view.handleEvent({t:'explode',x:8,y:4,moduleId:'missilebattery',radius:.5,air:true},new Map());
  assert.ok(flames.length>0 && flames.every(f=>f[0]===9 && f[1]>=6 && f[2]===3));
  assert.equal(stains.length+bands.length,0);
});

test('low armor catches artillery and battery charges while genuine misses still break the ground',()=>{
  for(const moduleId of ['mortar','howitzer','barrage','firebomb','grenade','clusterhow','missilebattery','doomsday']){
    const def=MODULE_BY_ID.get(moduleId)!;
    const radius=def.cluster?.splash??def.splash!;
    for(const surface of ['roof','side','soil']){
      const {fx,stages,bands}=recorder();
      const plate=surface==='soil'?null:{x:7,y:.08,z:4,nx:1,nz:0,top:surface==='roof',unit:1};
      let scorch=0,geysers=0;
      fx.scorchMark=()=>{scorch++};
      fx.dirtGeyser=()=>{geysers++};
      fx.warheadHit=()=>{};
      fx.explosion=(...args)=>{if(!args[8])scorch++};
      fx.pop=(_x,_y,_z,_r,_ramp,mark=true)=>{if(mark)scorch++};
      const view=Object.assign(Object.create(FieldView3D.prototype),{
        fx,offscreen:()=>false,impactFor:()=>plate,directImpact:()=>plate,
      });
      view.handleEvent({t:'explode',moduleId,x:8,y:4,radius,
        ...(plate && moduleId==='missilebattery'?{round:7,unit:1}:{splashRound:7})},new Map());
      for(const stage of stages)stage();
      assert.equal(scorch>0,!plate,moduleId+' '+surface);
      if(plate)assert.equal(geysers,0,moduleId);
      if(moduleId!=='grenade')assert.deepEqual(bands[0].slice(0,4),[8,0,4,radius]);
    }
  }
});

test('a strategic strike anchors on armour while the danger zone retains its true position and radius',()=>{
  const {fx,stages,flames,bands}=recorder();
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx,offscreen:()=>false,impactFor:()=>({x:12,y:2.9,z:7}),
  });
  view.handleEvent({t:'explode',x:10,y:6,radius:5,moduleId:'tactnuke'},new Map());
  assert.deepEqual(bands,[[10,0,6,5]]);
  assert.ok(flames.length>0 && flames.every(f=>f[0]===12 && f[1]>=2.9 && f[2]===7));
  const first=flames.length;
  for(const stage of stages)stage();
  assert.ok(flames.length>first);
});

test('cluster fragments open at the visible contact and return to their assigned points',()=>{
  const {fx}=recorder();
  const view=Object.assign(Object.create(FieldView3D.prototype),{
    fx, time:1,_lastFrameDt:1/60,bu:new Map(),
    clusterPts:[{x:10,y:10,ex:12,ez:11,h:1.5,t:1}],
    curP:new Map(),prevP:new Map(),projRec:new Map(),lastBarrel:new Map(),shotBarrels:new Map(),shotN:new Map(),
    offscreen:()=>false,unitHeight:()=>1.5,teamOf:()=>0,aimHeightAlong:()=>1.5,
  });
  fx.proj.body=()=>{};
  const p={id:1,kind:'arc',moduleId:'clusterhow',side:0,bomblet:true,sx:10,sy:10,
    x:10.2,y:9.9,z:.5,angle:0,progress:.1,tx:12,ty:9};
  view.syncProjectiles([p],new Map());
  const rec=view.projRec.get(1);
  assert.deepEqual([rec.px,rec.py],[12,11]);
  p.x=p.tx;p.y=p.ty;p.progress=1;p.z=0;
  view.syncProjectiles([p],new Map());
  assert.deepEqual([rec.px,rec.py],[12,9]);
});
