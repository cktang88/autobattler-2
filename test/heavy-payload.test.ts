import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Booster } from '../src/client/render3d/booster.ts';
import { FieldView3D } from '../src/client/render3d/FieldView3D.ts';
import { BlastExposure } from '../src/client/render3d/combatTiming.ts';
import { batteryLane, lightMotor, rocketMotor, spreadSalvo } from '../src/client/render3d/heavyPayload.ts';
import { Fx3D } from '../src/client/render3d/fx3d.ts';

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
      lights:{pulse:noop},debris:{add:noop},heat:new BlastExposure(),lodN:Math.round,windX:0,windZ:0,
      spill:(...data:number[])=>stains.push(data),later:(_:number,fn:()=>void)=>stages.push(fn),
    },
  } as unknown as Fx3D;
  return {fx,samples,flames,stains,jets,bands,stages};
}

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
