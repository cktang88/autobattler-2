import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Rig } from '../src/client/render3d/units-adapter.ts';
import { obstacle } from '../src/client/render3d/bore-clearance.ts';

const ctx2d: unknown = new Proxy({}, {
  get(_t, k) {
    if (k === 'getImageData') return (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) });
    if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => ({ addColorStop() {} });
    if (k === 'measureText') return () => ({ width: 10 });
    return () => {};
  },
  set() { return true; },
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d }) };

const THREE = await import('three');
const { UnitLayer } = await import('../src/client/render3d/units-adapter.ts');
import { setFoundryEnabled } from '../src/client/foundry-mode.ts';
import { shoeAt, trackRadius } from '../src/client/proto3d/foundry/rolling.ts';
import { STARTER_DESIGNS } from '../src/shared/starters.ts';
import { MeshoptSimplifier } from 'meshoptimizer';

test('shoe centers follow one continuous, equal-speed circuit',()=>{
  for(const half of [.061,.193,.464]){
    const loop=half*4+2*Math.PI*trackRadius;
    const pitch=loop/240;
    const start=shoeAt(0,half);
    for(let i=0;i<240;i++){
      const a=shoeAt(i*pitch,half),b=i===239?start:shoeAt((i+1)*pitch,half);
      assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y)/pitch-1)<.001);
      assert.ok(Math.cos(b.angle-a.angle)>.99);
    }
  }
});

test('tactical batches retain moving attachments without borrowing the full close-up mesh',async()=>{
  setFoundryEnabled(true);
  await MeshoptSimplifier.ready;
  for(const [id,names] of [
    ['monitor',['repulsor0','repulsor1','repulsor2','repulsor3']],
    ['jackal',['scanner']],
    ['warlord',['barrel1','plunger1','1rotary']],
  ] as const){
    const layer=new UnitLayer();
    const unit=layer.acquire(STARTER_DESIGNS.find(d=>d.id==='starter-'+id)!,0);
    const parts=names.map(name=>{
      const j=unit.tpl.meshes.findIndex(m=>m.name===name);
      assert.ok(j>=0,id+'/'+name);
      const g=unit.tpl.meshes[j].geometry;
      return {j,name,g,index:g.index,position:g.attributes.position};
    });
    for(const far of [true,false]){
      layer.setFar(far);
      unit.update(.07);
      layer.submit(unit,'normal');
      layer.flush();
      for(const {j,name,g,index,position} of parts){
        const label=id+'/'+name;
        assert.equal(g.index,index,label+' near index changed');
        assert.equal(g.attributes.position,position,label+' near vertices changed');
        const lo=unit.tpl.lo?.[j];
        assert.ok(lo?.index && index && lo.index.count>0 && lo.index.count<index.count/2,label+' high detail at distance');
        assert.ok(layer.group.children.some(o=>o instanceof THREE.InstancedMesh && o.visible &&
          o.geometry.attributes.position===(far?lo.attributes.position:position)),label+' missing from live pool');
      }
    }
    layer.dispose();
  }
});

test('live running gear has independent travel, turn and reverse while tactical geometry remains static',()=>{
  setFoundryEnabled(true);
  for(const [chassis,mobility] of [['scout','wheels'],['carriage','wheels'],['aegis','halftrack'],['longarm','treads']]){
    const layer=new UnitLayer();
    const design={id:chassis,name:chassis,chassis,mobility,mounts:['mg']};
    const a=layer.acquire(design,0), b=layer.acquire(design,0);
    a.locomote(.5,true,0,.1,.5,0,.125);
    b.locomote(.25,true,0,.1,-.25,0,-.25);
    a.update(.1);b.update(.1);
    layer.submit(a,'normal');layer.submit(b,'normal');layer.flush();
    const batch=layer.group.children.find(o=>o instanceof THREE.InstancedMesh&&o.geometry.attributes.drive);
    assert.ok(batch instanceof THREE.InstancedMesh);
    const {drive,odometer,springPose}=batch.geometry.attributes;
    assert.equal(batch.count,2);
    assert.equal(drive.count,batch.geometry.attributes.position.count);
    assert.deepEqual([odometer.getX(0),odometer.getY(0),odometer.getX(1),odometer.getY(1)],[.5,.125,-.25,-.25]);
    assert.equal(odometer.getZ(0)>0,mobility!=='treads');
    assert.equal(odometer.getZ(1)>0,mobility!=='treads');
    assert.equal(drive.array.some((v:number,i:number)=>i%4===2&&v<0),mobility!=='wheels');
    assert.ok(drive.array.some((v:number,i:number)=>i%4===2&&v>0));
    assert.ok(drive.array.some((v:number,i:number)=>i%4===2&&v===0&&drive.array[i-1]>0&&drive.array[i+1]===1),
      'each close gear mesh carries links with a sprung and an unsprung end');
    assert.ok(odometer.getW(0)>0,'pivot height is expressed in wheel coordinates');
    assert.ok(springPose.getX(0)<0 && springPose.getX(1)>0,'acceleration and reverse compress opposite ends');
    layer.release(a);
    const reuse=layer.acquire(design,0);
    layer.setFar(true);layer.submit(reuse,'normal');layer.flush();
    assert.equal(batch.geometry.attributes.odometer,undefined);
    assert.equal(batch.geometry.attributes.springPose,undefined);
    layer.setFar(false);layer.submit(reuse,'normal');layer.flush();
    assert.equal(batch.geometry.attributes.odometer,odometer);
    assert.deepEqual(Array.from(odometer.array.slice(0,3)),[0,0,0]);
    assert.deepEqual(Array.from(springPose.array.slice(0,4)),[0,0,0,0]);
    layer.dispose();
  }
});

test('braking compresses the leading axle and tips a lift fan back without moving the ground contact',ctx=>{
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  ctx.after(()=>layer.dispose());
  for(const hover of [false,true])for(const reverse of [false,true]){
    const chassis=hover?'petrel':'scout';
    const rig=layer.acquire({id:chassis,name:chassis,chassis,mobility:hover?'hover':'wheels',
      mounts:[hover?'laser':'hmg']},0);
    const sign=reverse?-1:1, dt=1/60, speed=sign*4;
    const pose=new THREE.InstancedBufferAttribute(new Float32Array(4),4);
    const step=(v:number|null,travel=0)=>{
      rig.locomote(Math.abs(travel),v!==0,0,dt,travel,0,0,v);
      rig.update(dt);
      rig.writeSuspension(pose,0,rig.height);
      return pose.getX(0);
    };
    // Warm up after a seek. The camera can present the same transform
    // twice and then cover two frames of travel at the same speed.
    step(null);
    for(let i=0;i<24;i++)assert.equal(step(speed,i%2 ? 2*speed*dt : 0),0);
    const root=rig.root.matrix.clone(), travel=rig.driveDistance;
    let peak=0,first=0;
    for(let i=0;i<12;i++){
      const weight=step(0)*sign*(hover?-1:1);
      if(!i)first=weight;
      peak=Math.max(peak,weight);
      assert.deepEqual(rig.root.matrix,root);
      assert.equal(rig.driveDistance,travel);
    }
    assert.ok(peak>.041 && peak<.09,chassis+' '+peak);
    assert.ok(first>0 && first<peak*.24,'braking must build through the stroke');
    for(let i=0;i<72;i++)step(0);
    assert.ok(Math.abs(pose.getX(0))<.0002);
    layer.release(rig);
  }
});

test('recoil loads the firing side and transfers more weight down when the barrel is elevated', () => {
  setFoundryEnabled(true);
  const layer = new UnitLayer();
  const ironclad = { id: 'pair', name: 'pair', chassis: 'bastion', mobility: 'treads',
    mounts: ['autocannon', 'plateM', 'autocannon'] };
  const shot = (mount: number, pitch: number, design = ironclad) => {
    const r = layer.acquire(design, 0);
    r.root.rotation.y = .92;
    r.root.position.set(5, 0, -3);
    r.elevate(mount, pitch, 1);
    r.update(0);
    const rest = r.root.matrix.clone();
    r.rock(0, .85, mount);
    r.update(.08);
    assert.deepEqual(r.root.matrix, rest);
    layer.submit(r, 'normal');
    return r;
  };
  const left = shot(0, 0), right = shot(2, 0);
  const highLeft = shot(0, .8), highRight = shot(2, .8);
  layer.flush();
  const gear = layer.group.children.find(o => o instanceof THREE.InstancedMesh && o.geometry.attributes.drive);
  assert.ok(gear instanceof THREE.InstancedMesh);
  const { springPose } = gear.geometry.attributes;
  assert.ok(springPose.getZ(0) * springPose.getZ(1) < 0, 'opposite mounts impart opposite twist');
  assert.ok(springPose.getY(2) * springPose.getY(3) < 0, 'elevated shots compress the firing side');
  assert.ok(springPose.getW(2) < springPose.getW(0), 'larger vertical impulse');
  const heavyPitch = springPose.getX(0);
  for (const rig of [left, right, highLeft, highRight]) {
    rig.update(4);
    layer.submit(rig, 'normal');
  }
  layer.flush();
  assert.deepEqual(Array.from(springPose.array.slice(0,16)), Array(16).fill(0));
  shot(0, 0, { ...ironclad, id: 'medium', chassis: 'warden', mounts: ['autocannon'] });
  layer.flush();
  const lighter = layer.group.children.find(o => o.visible && o instanceof THREE.InstancedMesh && o.geometry.attributes.drive);
  assert.ok(lighter instanceof THREE.InstancedMesh);
  assert.ok(lighter.geometry.attributes.springPose.getX(0) < heavyPitch, 'lighter hull rocks further for the same gun');
  layer.dispose();
});

// A gun on a common saddle can pitch independently but cannot slew through
// its partner. A refused shot must still pose a clear tube at the hard stop.
function assertTraverseHold(r:Rig,mount:number,sign:1|-1){
  const gun=r.turrets[mount]!;
  assert.ok(gun.host!==undefined && gun.shoulderArc!==undefined);
  assert.equal(gun.atStop,true);
  assert.equal(r.blocked(mount),true);
  assert.ok(Math.abs(gun.yaw.rotation.y-sign*gun.shoulderArc)<1e-6);
  assertFreeTube(r,mount);
}
function assertFreeTube(r:Rig,mount:number){
  const gun=r.turrets[mount]!;
  const tip=r.muzzleWorld(mount,new THREE.Vector3())!;
  const axis=r.muzzleDir(mount,new THREE.Vector3())!;
  const start=new THREE.Vector3().setFromMatrixPosition(gun.pitch.matrixWorld);
  const distance=start.sub(tip).dot(axis);
  assert.ok(distance<0);
  start.copy(tip).addScaledVector(axis,distance);
  assert.equal(obstacle(r.tpl.solids,r,r.tpl.mountTurret[mount],start,tip)?.name,undefined);
}

test('a banked jet tracks from its wing before the trigger, with the next tube still loaded',()=>{
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  for(const chassis of ['interceptor','strikejet'])for(const side of [-1,1]){
    const r=layer.acquire({id:chassis,name:chassis,chassis,mobility:'jet',mounts:['aamissile','aamissile']},0);
    r.root.rotation.x=side*.56;
    const target=new THREE.Vector3(2,0,side*13);
    const tube=r.peekBarrel(0);
    for(let i=0;i<10;i++){
      r.trackBearing(0,target,1/60);
      r.update(1/60);
    }
    assert.equal(r.peekBarrel(0),tube);
    assert.ok(r.turrets[0]!.pitch.rotation.z>.47,chassis+' pre-aim ignores the bank');
    const bore=r.muzzleDir(0,new THREE.Vector3(),tube)!;
    r.lay(0,target,tube);
    r.update(1/60);
    assert.ok(bore.angleTo(r.muzzleDir(0,new THREE.Vector3(),tube)!)<.001,chassis+' changes axis at launch');
    assert.equal(r.blocked(0),false);
    layer.release(r);
  }
  layer.dispose();
});

test('simultaneous shots leave the correct independent bore on a moving rig',()=>{
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  for (const [chassis,mobility,mounts] of [
    ['bastion','treads',['railgun','railgun']],
    ['bastion','treads',['cannon75','cannon75']],
    ['gunship','rotor',['cannon','cannon']],
    ['gunship','rotor',['cannon75','cannon75']],
    ['leviathan','megatracks',['siege240','', 'cannon','cannon']],
    ['leviathan','megatracks',['siege240','siege240']],
  ] as const) {
    const r=layer.acquire({id:chassis,name:chassis,chassis,mobility,mounts:[...mounts]},0);
    r.root.position.set(13,1,17);
    r.root.rotation.y=-1.7;
    r.update(0);
    const targets=mounts.map((_,i)=>new THREE.Vector3(i%2?7:22,i%2?3:.2,i>1?25:10));
    // Request child shots first, before the parent's turn changes its frame.
    const fire=()=>{
      for(let i=mounts.length-1;i>=0;i--){
        if(!mounts[i])continue;
        r.kick(i);
        r.lay(i,targets[i]);
      }
      r.rock(.4,.55,0);
      r.update(.036);
    };
    if(chassis==='bastion'||chassis==='leviathan'){
      // At this hull heading the first target is aft of the service arc.
      // Turning the hull alone should recover it. A second gun still
      // cannot swing more than a hundred degrees clear of its partner.
      const main=r.turrets[0]!;
      fire();
      assert.ok(main.atStop && r.blocked(0));
      assert.ok(main.sweep && Math.abs(main.yaw.rotation.y+main.sweep[0])<1e-6);
      assertFreeTube(r,0);
      if(mounts[1])assertTraverseHold(r,1,1);
      r.root.rotation.y=-.95;
      fire();
      assert.equal(r.blocked(0),false);
      if(mounts[1])assertTraverseHold(r,1,1);
      targets[1].set(23,3,11);
    }
    fire();
    for(let i=0;i<mounts.length;i++){
      if(!mounts[i])continue;
      const tip=r.muzzleWorld(i,new THREE.Vector3())!;
      const bore=r.muzzleDir(i,new THREE.Vector3())!;
      const angle=bore.angleTo(targets[i].clone().sub(tip));
      assert.ok(angle<.001,chassis+' barrel '+i+' off by '+angle+' rad');
      assert.equal(r.blocked(i),false,chassis+' blocked barrel '+i);
    }
    layer.release(r);
  }
  layer.dispose();
});

test('mixed Leviathan guns keep their own elevations when only one fires',()=>{
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  try {
    for (const mounts of [
      ['clusterhow','missilebattery'], ['missilebattery','siege240'],
      ['siege240','clusterhow'], // arc and direct fire both use the shell visual
    ]) {
      const r=layer.acquire({id:mounts.join('-'),name:'train',chassis:'leviathan',mobility:'megatracks',mounts},0);
      r.update(0);
      const guns=r.turrets.map(g=>g!);
      assert.equal(guns.filter(g=>g.host!==undefined).length,1);
      const points=guns.map(g=>new THREE.Vector3(18,g.host===undefined?.7:5,g.host===undefined?-3:2));
      for (const i of [0,1]) {
        const idle=guns[1-i];
        guns[i].pitch.rotation.z=.75;
        idle.pitch.rotation.z=.11;
        r.lay(i,points[i],0,mounts[i]==='clusterhow');
        r.update(0);
        assert.equal(idle.pitch.rotation.z,.11,mounts[i]+' changed the other elevation');
      }
      // The initial split asks for about 15 degrees of relative traverse.
      // The 240 mm gun and the missile pack both stop short of that.
      const sibling=guns.findIndex(g=>g.host!==undefined);
      const fireBoth=()=>{
        for(const i of [1,0])r.lay(i,points[i]);
        r.update(0);
      };
      fireBoth();
      assertTraverseHold(r,sibling,-1);
      assert.equal(r.blocked(1-sibling),false);
      // At a feasible split the held weapon must resume immediately. Keep
      // separate 3D targets so copying the host's pitch or yaw still fails.
      points[sibling].z=-.5;
      if(mounts[sibling]==='siege240'){
        // The gun can now traverse to the contact, but a five-cell
        // high contact remains outside its +.128 rad elevation stop.
        fireBoth();
        const gun=guns[sibling];
        assert.equal(r.blocked(sibling),true);
        assert.equal(gun.atStop,true);
        assert.ok(Math.abs(gun.yaw.rotation.y)<gun.shoulderArc!);
        assert.equal(gun.pitch.rotation.z,gun.elevation!(Math.cos(guns[1-sibling].yaw.rotation.y)));
        assertFreeTube(r,sibling);
        points[sibling].y=2.6;
      }
      fireBoth();
      for (const i of [0,1]) {
        const tip=r.muzzleWorld(i,new THREE.Vector3())!;
        const bore=r.muzzleDir(i,new THREE.Vector3())!;
        assert.ok(bore.angleTo(points[i].clone().sub(tip))<.001,mounts[i]+' missed its own target');
        assert.equal(r.blocked(i),false,mounts[i]+' intersects the other installation');
      }
      layer.release(r);
    }
  } finally {
    layer.dispose();
  }
});

test('the instanced Monolith trains a wrist-mounted vertical crown once, without a second pitch offset',()=>{
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  const r=layer.acquire({id:'crown',name:'crown',chassis:'monolith',mobility:'titanlegs',mounts:['stormtower']},0);
  const gun=r.turrets[0]!;
  r.root.rotation.y=.65;
  r.root.position.set(15,0,2);
  assert.equal(gun.muzzles[0].parent,gun.yaw);
  for(const a of [-2.95,-1.64,-.17,1.38,2.63]){
    const target=new THREE.Vector3(18*Math.cos(a),.42,18*Math.sin(a)).add(r.root.position);
    r.lay(0,target);
    r.update(.05);
    const local=target.clone().applyMatrix4(gun.yaw.matrixWorld.clone().invert());
    assert.ok(Math.abs(local.z-gun.muzzles[0].position.z)<1e-6);
    assert.ok(local.x>gun.muzzles[0].position.x);
    assert.equal(r.blocked(0),false);
  }
  layer.dispose();
});

test('a firing wrist can call for a waist turn while its capital gun reloads',()=>{
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  const r=layer.acquire({id:'wrist',name:'wrist',chassis:'lance',mobility:'titanlegs',mounts:['massdriver','cannon']},0);
  const mark=new THREE.Vector3(-14,.42,1);
  r.lay(1,mark);
  r.update(.05);
  assert.ok(Math.abs(r.turrets[0]!.yaw.rotation.y)>2,'the shoulder must turn first');
  assert.equal(r.blocked(1),false);
  const axis=r.muzzleDir(1,new THREE.Vector3())!;
  const tip=r.muzzleWorld(1,new THREE.Vector3())!;
  assert.ok(axis.dot(mark.sub(tip).normalize())>.999999);
  layer.dispose();
});

test('a walking Titan stays seated on its pelvis during recoil and waist traverse',()=>{
  setFoundryEnabled(true);
  const layer=new UnitLayer();
  const r=layer.acquire({id:'lumbar',name:'lumbar',chassis:'titan',mobility:'titanlegs',mounts:['annihilator','siegeplasma','cannon']},0);
  const shaft=r.turrets[0]!.yaw;
  const mount=r.tpl.meshes.findIndex(m=>m.name==='hull' && m.parent===r.tpl.unit.body.parent);
  assert.ok(mount>=0);
  const pose=new THREE.Matrix4(), hip=new THREE.Vector3(), socket=new THREE.Vector3();
  for(let i=0;i<40;i++){
    const a=i*.164;
    r.animate(i/30,1/30,1,a);
    r.lay(0,new THREE.Vector3(13*Math.cos(a),.42,13*Math.sin(a)));
    if(i%6===1)r.rock(a,.9,0);
    r.update(1/30);
    r.meshMatrix(mount,pose);
    hip.setFromMatrixPosition(pose);
    socket.setFromMatrixPosition(shaft.matrixWorld);
    assert.ok(hip.distanceTo(socket)<r.W*.055,'lumbar joint separated from loaded pelvis');
    assert.equal(r.blocked(0),false);
  }
  layer.dispose();
});
