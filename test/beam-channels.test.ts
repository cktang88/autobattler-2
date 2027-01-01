import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Color, Vector3, type Mesh, type InstancedBufferGeometry} from 'three';
import {BeamChannels, BeamProfile, fieldOnly} from '../src/client/render3d/beamChannels.ts';
import {irisCatch,voidArrival} from '../src/client/render3d/fieldOptics.ts';

test('one collapse at the moving receiver as the void pulse arrives, none on a field or masked path',()=>{
  for(const mode of ['open','shield','blocked','lost','live'] as const){
    const fx=new BeamChannels({value:.002});
    const plate=new Vector3(7,3,1);
    let strikes=0, scars=0, clear=true;
    const advance=(dt:number)=>fx.update(dt,1,undefined,undefined,(from,to,size)=>{
      assert.ok(Math.abs(size-1.2)<1e-6);
      assert.ok(to.equals(plate) && from.equals(new Vector3(1,2,0)));
      strikes++;
    });
    fx.ignite(1,2,0,6,2,0,new Color(),.22,.225,1.8,undefined,{
      profile:BeamProfile.Void,aperture:.11,focusScale:.8,output:2.25,
      contact:(_,arrival)=>{if(arrival)scars++;return plate;},
      tail:.29,openEnd:mode==='open',intercepted:mode==='shield',blocked:()=>!clear,
    });
    advance(.018);
    advance(voidArrival-.021);
    advance(0);
    assert.equal(strikes,0);
    assert.equal(scars,0);
    if(mode==='lost')fx.clear();
    if(mode==='blocked')clear=false;
    plate.x+=.18;
    advance(.037);
    const expected=mode==='live'?1:0;
    assert.equal(strikes,expected);
    for(const dt of [0,.017,.054,.18,.38])advance(dt);
    assert.equal(strikes,expected);
    assert.equal(scars,expected);
    fx.dispose();
  }
});

test('tractor gets one quick double return and the siphon receives a slower stream',()=>{
  for(const tractor of [false,true]){
    const fx=new BeamChannels({value:.002});
    const profile=tractor?BeamProfile.Tractor:BeamProfile.Drain;
    const lens=fx.mesh.geometry.getAttribute('iPower');
    const ignite=()=>fx.ignite(0,2,0,10,2,0,new Color(),.09,.18,1.8,undefined,
      {profile,aperture:.06,key:1,target:12,interval:tractor?undefined:.2,tail:.2});
    ignite();
    const samples:number[]=[];
    for(let frame=1;frame<=410;frame++){
      if(!tractor && frame===201)ignite();
      fx.update(.001,1);
      samples[frame]=fx.mesh.geometry.instanceCount?lens.getZ(0):0;
    }
    const first=tractor?82:158, second=tractor?117:219;
    assert.equal(irisCatch(0,tractor),0);
    for(const time of [first,second]){
      assert.ok(samples[time]>1.29*samples[time-15]);
      assert.ok(samples[time]>1.29*samples[time+15]);
    }
    if(tractor)assert.equal(samples[182],0);
    else assert.ok(samples[358]>1.5*samples[335]);
    fx.dispose();
  }
});

test('support emitters keep distinct channels through repeated activation and shield transfer',()=>{
  const fx=new BeamChannels({value:.002});
  const profiles=[BeamProfile.Tractor,BeamProfile.Corrosion,BeamProfile.Frost,BeamProfile.Jammer];
  const emit=(intercepted:boolean)=>profiles.forEach((profile,key)=>{
    assert.equal(fieldOnly(profile),true);
    fx.ignite(0,key,0,5,key,0,new Color(),.09,.16,1.8,undefined,
      {profile,key,interval:.2,target:key,intercepted,tail:.21});
  });
  const g=fx.mesh.geometry,phase=g.getAttribute('iPhase');
  emit(true);
  fx.update(.016,1);
  fx.update(.165,1);
  for(let i=0;i<profiles.length;i++){
    assert.equal(phase.getZ(i),profiles[i]);
    assert.ok(phase.getW(i)<0);
  }
  emit(false);
  fx.update(.02,1);
  assert.equal(g.instanceCount,profiles.length);
  assert.equal(fieldOnly(BeamProfile.Void),false);
  for(let i=0;i<profiles.length;i++){
    assert.ok(phase.getX(i)>.2);
    assert.equal(phase.getW(i),0);
    assert.ok(g.getAttribute('iPower').getZ(i)>0);
  }
  fx.dispose();
});

test('a slow first frame preserves the strike, then the contact cools independently', () => {
  const fx = new BeamChannels({value:.002});
  const g = fx.mesh.geometry, power = g.getAttribute('iPower'), phase = g.getAttribute('iPhase');
  const a = new Vector3(2,3,4), b = new Vector3(9,2,1);
  fx.ignite(1,0,0,7,1,0,new Color(),.05,.15,1.8,()=>a,
    {contact:()=>b,tail:.20,profile:BeamProfile.Thermal});
  fx.update(1,1);
  assert.ok(phase.getX(0) <= .021 && power.getX(0) > 1);
  assert.equal(phase.getZ(0),BeamProfile.Thermal);
  const lens = power.getZ(0);
  a.x++; b.z++;
  fx.update(.045,1);
  assert.ok(power.getZ(0) < lens && power.getX(0) > .9);
  assert.equal(g.getAttribute('iA').getX(0),a.x);
  assert.equal(g.getAttribute('iB').getZ(0),b.z);
  fx.update(.155,1);
  assert.equal(power.getX(0),0);
  assert.equal(power.getZ(0),0);
  assert.ok(power.getW(0) > 0 && phase.getW(0) > 0);
  fx.update(.14,1);
  assert.equal(g.instanceCount,0);
  fx.dispose();
});

test('an illuminated traverse follows one moving muzzle, with no weld or stale spot in the gap',()=>{
  const fx=new BeamChannels({value:.002});
  const g=fx.mesh.geometry,power=g.getAttribute('iPower'),tip=g.getAttribute('iA'),end=g.getAttribute('iB');
  const lens=new Vector3(0,2,0),pilot=new Vector3(6,0,0);
  let moving=false,welds=0;
  const fire=(target:number)=>fx.ignite(0,2,0,6,1,target,new Color(),.1,.17,1.8,()=>lens,{
    key:0,target,interval:.2,tail:.21,profile:BeamProfile.Frost,
    guide:()=>moving ? pilot : undefined,heldFocus:()=>0,
    contact:()=>{ welds++; return new Vector3(6,1,target); },
  });
  fire(1);
  fx.update(.016,1);
  assert.ok(power.getW(0)>0);
  moving=true;
  for(let i=0;i<=8;i++){
    lens.x=i*.125;
    pilot.z=1+i*.125;
    fx.update(i===4 ? 0 : .016,1);
    assert.equal(g.instanceCount,1);
    assert.equal(tip.getX(0),lens.x);
    assert.equal(end.getZ(0),pilot.z);
    assert.ok(power.getX(0)>0 && power.getX(0)<1);
    assert.equal(power.getW(0),0);
  }
  assert.equal(welds,1);
  moving=false;
  fire(2);
  fx.update(.016,1);
  assert.equal(g.instanceCount,1);
  assert.equal(end.getZ(0),2);
  assert.ok(power.getW(0)>0);
  assert.equal(welds,2);
  fx.dispose();
});

test('a repeating lens maintains one path and leaves only a cooling spot on retarget', () => {
  const fx = new BeamChannels({value:.002});
  const g = fx.mesh.geometry, power = g.getAttribute('iPower');
  const shot = (target:number,key=0) => fx.ignite(1,0,0,target,1,0,new Color(),.04,.1,2,undefined,
    {key,target,interval:.15,tail:.18,profile:BeamProfile.Focus});
  for (let i=0;i<8;i++) {
    shot(8);
    fx.update(.015,1);
    fx.update(.135,1);
    assert.equal(g.instanceCount,1);
    assert.ok(power.getX(0) > .99);
  }
  shot(9);
  fx.update(.015,1);
  assert.equal(g.instanceCount,2);
  assert.equal(power.getX(0),0);
  assert.ok(power.getW(0) > 0 && power.getX(1) > 0);
  for(let i=1;i<650;i++) shot(8,i);
  fx.update(.016,1);
  assert.equal(g.instanceCount,power.count);
  fx.clear();
  assert.equal(g.instanceCount,0);
  shot(8);
  fx.update(.016,1);
  assert.equal(g.instanceCount,1);
  fx.dispose();
});

test('concentrated fire shares a halo budget without dimming other targets', () => {
  const fx = new BeamChannels({value:.002});
  for(const target of [0,0,0,0,1])
    fx.ignite(1,0,0,7,1,0,new Color(),.05,.15,1.8,undefined,{target,profile:BeamProfile.Thermal});
  fx.update(.02,1);
  const g = fx.mesh.geometry, b = g.getAttribute('iB'), p=g.getAttribute('iPower');
  assert.equal(b.getW(0),.5);
  assert.equal(b.getW(4),0);
  assert.equal(p.getX(0),p.getX(4));
  fx.dispose();
});

test('pulsed lens flashes before the contact and its shaft dies before the hot mark', () => {
  const fx=new BeamChannels({value:.002});
  fx.ignite(0,1,0,7,1,0,new Color(),.036,.148,1.8,undefined,{profile:BeamProfile.Pulse,tail:.16});
  const power=fx.mesh.geometry.getAttribute('iPower');
  fx.update(.016,1);
  const first=power.getW(0);
  assert.ok(first<power.getZ(0));
  fx.update(.062,1);
  assert.ok(power.getW(0)>first*3);
  fx.update(.10,1);
  assert.equal(power.getX(0),0);
  assert.ok(power.getW(0)>0);
  fx.dispose();
});

test('a slewing gun cuts off a live beam including its afterglow', () => {
  const fx=new BeamChannels({value:.002});
  let masked=false;
  fx.ignite(0,1,0,7,1,0,new Color(),.08,.24,1.8,undefined,
    {blocked:()=>masked,tail:.25,key:7});
  fx.update(.01,1);
  assert.equal(fx.mesh.geometry.instanceCount,1);
  masked=true;
  fx.update(.01,1);
  assert.equal(fx.mesh.geometry.instanceCount,0);
  masked=false;
  fx.update(.01,1);
  assert.equal(fx.mesh.geometry.instanceCount,0);
});

test('the focus sheath builds on a continuous channel and resets on a fresh target',()=>{
  const fx=new BeamChannels({value:.002});
  const g=fx.mesh.geometry, drive=g.getAttribute('iDrive');
  const phase=g.getAttribute('iPhase');
  const fire=(target:number,focus:number)=>fx.ignite(0,1,0,9,1,0,new Color(),.17,.24,1.8,undefined,
    {interval:.2,tail:.17,key:42,target,profile:BeamProfile.Focus,focus});
  fire(1,0);
  fx.update(.02,1);
  fx.update(.18,1);
  assert.equal(drive.getX(0),0);
  const seed=phase.getY(0);
  fire(1,1);
  fx.update(1/60,1);
  assert.equal(g.instanceCount,1);
  assert.ok(drive.getX(0)>0 && drive.getX(0)<.5);
  assert.equal(drive.getY(0),phase.getX(0));
  assert.ok(drive.getY(0)>.21);
  assert.equal(phase.getY(0),seed);
  fx.update(.15,1);
  assert.ok(drive.getX(0)>.95);
  fire(7,0);
  fx.update(1/60,1);
  assert.equal(g.instanceCount,2);
  assert.equal(drive.getX(1),0);
  assert.equal(g.getAttribute('iPower').getX(0),0);
  fx.dispose();
});

test('a live cutter holds between damage ticks and through slow playback without re-igniting',()=>{
  const fx=new BeamChannels({value:.002});
  const g=fx.mesh.geometry;
  let lock:number|undefined=0;
  const fire=()=>fx.ignite(0,1,0,9,1,0,new Color(),.17,.24,1.8,undefined,
    {interval:.2,tail:.22,key:7,target:3,profile:BeamProfile.Focus,focus:lock,heldFocus:()=>lock});
  fire();
  let last=0;
  for(let i=0;i<150;i++){
    lock=Math.min(1,i/100);
    if(i%40===39)fire(); // two seconds of wall time per damage tick
    fx.update(.05,1);
    assert.equal(g.instanceCount,1);
    assert.ok(g.getAttribute('iPower').getX(0)>.95);
    const drive=g.getAttribute('iDrive');
    assert.ok(drive.getY(0)>last);
    last=drive.getY(0);
  }
  lock=undefined;
  fx.update(.05,1);
  fx.update(.05,1);
  assert.equal(g.getAttribute('iPower').getX(0),0);
  assert.ok(g.getAttribute('iPower').getW(0)>0);
  fx.update(.3,1);
  assert.equal(g.instanceCount,0);
  fx.dispose();
});


test('the two real collimators move together and the weld cools without a new flash',()=>{
  const fx=new BeamChannels({value:.002});
  const spray=fx.mesh.getObjectByName('cutter-spray') as Mesh<InstancedBufferGeometry>;
  assert.equal(spray.visible,false);
  const src=new Vector3(1,4,3), dest=new Vector3(14,1,2);
  let lock:number|undefined=0;
  const ignite=()=>fx.ignite(0,0,0,14,0,0,new Color(),.17,.24,1.8,()=>src,{
    interval:.2,tail:.62,key:3,target:42,profile:BeamProfile.Focus,aperture:.144,
    heldFocus:()=>lock,contact:()=>dest,twin:t=>t.copy(src).setZ(src.z+.32),
  });
  const g=spray.geometry;
  const light:number[]=[], vent:number[]=[];
  for (let i=0;i<120;i++) {
    lock=i/120;
    src.y-=.01;
    dest.x+=.032;
    if (i%12===0) ignite();
    fx.update(1/60,.65,(a,b,charge,energy,puff,_size,twin)=>{
      if (puff) vent.push(i);
      assert.deepEqual(twin,src.clone().setZ(src.z+.32));
      assert.ok(charge<=lock!);
      assert.deepEqual(a,src);
      assert.deepEqual(b,dest);
      if (i>30) assert.ok(Math.abs(energy-1)<1e-5);
      light.push(energy);
    });
    assert.equal(g.instanceCount,1);
    assert.equal(fx.mesh.geometry.getAttribute('iDrive').getW(0),Math.fround(.144));
    assert.equal(g.getAttribute('iGun').getY(0),Math.fround(src.y));
    assert.equal(g.getAttribute('iTwin').getZ(0),Math.fround(src.z+.32));
    assert.equal(g.getAttribute('iPlate').getX(0),Math.fround(dest.x));
    assert.ok(Math.abs(g.getAttribute('iPlate').getW(0)-(i+1)/60)<1e-6);
    assert.equal(g.getAttribute('iTwin').getW(0),0);
    assert.equal(g.getAttribute('iPhase').getZ(0),Math.fround(.65));
  }
  assert.equal(light.length,120);
  assert.equal(vent.length,32);
  lock=undefined;
  fx.update(.016,1);
  fx.update(.19,1,()=>assert.fail('illumination after release'));
  assert.ok(g.getAttribute('iTwin').getW(0)>0);
  assert.equal(g.getAttribute('iPhase').getY(0),0);
  fx.clear();
  assert.equal(g.instanceCount,0);
  assert.equal(spray.visible,false);
  fx.dispose();
});

test('a small focusing optic keeps its continuous line with a smaller weld and light',()=>{
  const fx=new BeamChannels({value:.002});
  for (const size of [.46,1]) fx.ignite(0,1,0,9,1,0,new Color(),size*.14,.24,1.8,undefined,
    {profile:BeamProfile.Focus,focusScale:size,focus:.74,heldFocus:()=>.74});
  const samples:number[]=[];
  fx.update(.02,1,(_a,_b,_q,_energy,_vent,k)=>samples.push(k));
  assert.deepEqual(samples,[.46,1]);
  const power=fx.mesh.geometry.getAttribute('iPower');
  assert.equal(power.getX(0),power.getX(1));
  assert.ok(power.getW(0)<.5*power.getW(1));
  const spray=fx.mesh.getObjectByName('cutter-spray') as Mesh<InstancedBufferGeometry>;
  assert.equal(spray.geometry.getAttribute('iPhase').getW(0),Math.fround(.46));
  fx.dispose();
});

test('a physical emitter uses its aperture even on a broad beam and the split has no second muzzle',()=>{
  const fx=new BeamChannels({value:.002});
  const g=fx.mesh.geometry, drive=g.getAttribute('iDrive'), power=g.getAttribute('iPower');
  const launch=(aperture:number,split=false)=>fx.ignite(0,1,0,8,1,0,new Color(0xaa32ff),
    .19,.21,1.8,undefined,{profile:BeamProfile.Plasma,aperture,split,tail:.2});
  launch(.033);
  launch(.121);
  launch(0,true);
  fx.update(.016,1);
  assert.equal(drive.getW(0),Math.fround(.033));
  assert.equal(drive.getW(1),Math.fround(.121));
  assert.equal(power.getX(0),power.getX(1));
  assert.ok(power.getZ(0)>0 && power.getZ(1)>0);
  assert.equal(power.getZ(2),0);
  assert.ok(power.getW(2)>0,'a branch still leaves a point of impact');
  fx.update(.202,1);
  assert.equal(power.getZ(1),0);
  assert.ok(power.getW(1)>0);
  fx.dispose();
});

test('a held cutter keeps its optical path on the shield without spraying metal until it reaches armor',()=>{
  const fx=new BeamChannels({value:.002});
  const spray=fx.mesh.getObjectByName('cutter-spray') as Mesh<InstancedBufferGeometry>;
  const origin=new Vector3(1,3,4), point=new Vector3(8,3,4);
  let burns=0;
  const fire=(intercepted:boolean)=>{
    fx.ignite(1,3,4,8,3,4,new Color(),.15,.2,1.8,()=>origin,{
      profile:BeamProfile.Focus,key:3,target:12,interval:.18,focus:.7,intercepted,contact:()=>point,
    });
    fx.update(.05,1,()=>{burns++});
    assert.equal(fx.mesh.geometry.instanceCount,1);
    assert.equal(fx.mesh.geometry.getAttribute('iB').getX(0),point.x);
  };
  fire(true);
  assert.equal(spray.visible,false);
  assert.equal(burns,0);
  point.x=12;
  fire(false);
  assert.equal(spray.visible,true);
  assert.equal(burns,1);
  fx.dispose();
});

test('paired lenses light real sockets on shield and plate, without a second ignition on transfer',()=>{
  const fx=new BeamChannels({value:.002});
  const spray=fx.mesh.getObjectByName('cutter-spray') as Mesh<InstancedBufferGeometry>;
  const g=fx.mesh.geometry;
  const a=new Vector3(7,4,5), b=new Vector3(20,2,7), axis=new Vector3(.25,.15,-.0625);
  const shot=(shield:boolean)=>fx.ignite(a.x,a.y,a.z,b.x,b.y,b.z,new Color(),.173,.19,1.8,()=>a,{
    key:1,target:2,profile:BeamProfile.Focus,contact:()=>b,twin:out=>out.copy(a).add(axis),
    aperture:.192,output:1.5,interval:.2,tail:.6,intercepted:shield,
  });
  shot(true);
  const p=g.getAttribute('iPower'), lens=g.getAttribute('iOptic');
  fx.update(1/60,.8,()=>assert.fail('cannot cut shield'));
  const peak=p.getZ(0);
  assert.equal(lens.getW(0),1.5);
  assert.equal(spray.visible,true);
  assert.ok(spray.geometry.getAttribute('iTwin').getW(0)<0,'shield cannot shed fragments');
  for(const shield of [true,false,false]){
    a.x+=.125;
    axis.setY(axis.y+.125);
    fx.update(.183,.8);
    shot(shield);
    fx.update(1/60,.8);
    assert.equal(g.instanceCount,1);
    assert.ok(p.getZ(0)<peak*.5);
    assert.equal(lens.getX(0),Math.fround(axis.x));
    assert.equal(lens.getY(0),Math.fround(axis.y));
    assert.equal(lens.getZ(0),Math.fround(axis.z));
    assert.equal(spray.geometry.getAttribute('iTwin').getW(0)<0,shield);
  }
  fx.update(.35,.8);
  assert.equal(p.getZ(0),0);
  assert.equal(lens.getX(0),0);
  assert.ok(p.getW(0)>0);
  fx.dispose();
});

test('optical output and the flash setting scale the flare without widening the glass',()=>{
  const fx=new BeamChannels({value:.002});
  const shot=(output:number)=>fx.ignite(7,4,5,20,2,7,new Color(),.073,.16,1.8,undefined,
    {profile:BeamProfile.Thermal,aperture:.08,output});
  const g=fx.mesh.geometry, p=g.getAttribute('iPower');
  shot(.68);
  shot(1.46);
  fx.update(1/60,1);
  assert.ok(p.getZ(0)<p.getZ(1));
  const full=p.getZ(1);
  assert.equal(g.getAttribute('iDrive').getW(1),Math.fround(.08));
  fx.update(0,.35);
  assert.ok(Math.abs(p.getZ(1)/full-.35)<1e-5);
  fx.dispose();
});

test('barrel reflections follow a held projector, stay on through a shield and stop at release',()=>{
  const fx=new BeamChannels({value:.002});
  const tip=new Vector3(1,4,1);
  const shot=(split:boolean)=>fx.ignite(1,4,1,11,7,2,new Color(),.11,.22,1.8,()=>tip,{
    key:split?9:10,profile:BeamProfile.Thermal,interval:.2,aperture:.12,output:.9,tail:.21,
    target:1,intercepted:true,split,
  });
  let calls=0,vented=0;
  const levels:number[]=[];
  for(let frame=0;frame<48;frame++){
    tip.x+=.02;
    if(frame%12===0){shot(false);shot(true);}
    fx.update(1/60,.7,undefined,({a,options},_,k,vent)=>{
      calls++;
      assert.equal(options.split,false);
      assert.deepEqual(a,tip);
      if(vent)vented++;
      levels.push(k);
    });
  }
  assert.equal(calls,48);
  assert.equal(vented,5);
  assert.ok(levels.slice(12).every(k=>k<levels[0]*.5));
  const dark=()=>assert.fail('paused or ended discharge relit a point light');
  fx.update(0,.7,undefined,dark);
  fx.update(.24,.7,undefined,dark);
  assert.equal(fx.mesh.geometry.instanceCount,2);
  fx.dispose();
});
