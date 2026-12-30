import {laneLayer} from '../src/shared/sim/lanes.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';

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
import {trainLane,trainSeats} from '../src/shared/mountgeo.ts';
import {buildFoundryUnit,foundryScale} from '../src/client/proto3d/foundry/index.ts';
import {carriage} from '../src/client/proto3d/foundry/chassis.ts';
import {trackY} from '../src/client/proto3d/foundry/rolling.ts';
import {rocketPitch} from '../src/client/render3d/fireControl.ts';

const design={id:'train',name:'Landtrain',chassis:'centipede',mobility:'treads',mounts:['mlrs','mlrs',null,null]};

test('Centipede keeps all four couplers closed and both rotating batteries seated through a curve',()=>{
  for(const far of [false,true]){
    const u=buildFoundryUnit(design,0,far,()=>new THREE.Mesh());
    u.root.scale.setScalar(foundryScale(u.S));
    const cars=Array.from({length:5},(_,i)=>u.body.getObjectByName('car'+i)!);
    const trucks=Array.from({length:5},(_,i)=>u.root.getObjectByName('truck'+i)!);
    const tracks=trucks.map((t,i)=>t.getObjectByName('gear'+(i||'')) as InstanceType<typeof THREE.Mesh>);
    const bogies=carriage(design.chassis,design.mobility);
    const scale=u.root.scale.x;
    const half=trainSeats[0]*u.L/2;
    for(const angle of [-.14,-.08,0,.08,.14]){
      u.animate(0,.05,1,angle);
      u.root.updateMatrixWorld(true);
      for(const [i,car] of cars.entries()){
        const truck=trucks[i];
        assert.equal(car.matrixWorld.equals(truck.matrixWorld),true,'truck detached');
        if(i){
          const a=new THREE.Vector3(-half,0,0).applyMatrix4(cars[i-1].matrixWorld);
          const b=new THREE.Vector3(half,0,0).applyMatrix4(car.matrixWorld);
          assert.ok(a.distanceTo(b)<1e-6,'open kingpin');
        }
        const sole=new THREE.Box3().setFromObject(truck,true);
        assert.ok(Math.abs(sole.min.y)<1e-4,'floating drive belt '+i+' y='+sole.min.y);
        if(!angle){
          // The upper run is reflected about the sprocket axle. Probe
          // both edges under each fender, with the pilot last in carriage().
          const height=2*tracks[i].localToWorld(new THREE.Vector3(0,trackY,0)).y;
          const [aft,bow,span,width]=bogies[(i+4)%5];
          for(const side of [-1,1])for(const edge of [-.92,.92])for(const t of [.25,.5,.75]){
            const origin=new THREE.Vector3((aft+(bow-aft)*t)*u.L,0,side*(span+edge*width)*u.W).multiplyScalar(scale);
            const ray=new THREE.Raycaster(origin,new THREE.Vector3(0,1,0),0,height);
            assert.equal(ray.intersectObject(car).length,0,'truck '+i+' return fouls its fender');
          }
        }else if(i && Math.abs(angle)>.13){
          // Even at full lock there must be daylight between the inner
          // idler of one car and the next car's drive sprocket.
          const along=trucks[i-1].position.clone().sub(truck.position).normalize();
          const p=new THREE.Vector3();
          const reach=(j:number,sign:number)=>{
            const m=tracks[j],points=m.geometry.attributes.position;
            let out=-Infinity;
            for(let k=0;k<points.count;k++)
              out=Math.max(out,sign*p.fromBufferAttribute(points,k).applyMatrix4(m.matrixWorld).dot(along));
            return out;
          };
          assert.ok(reach(i,1)+reach(i-1,-1)<0,'overlapping trucks at joint '+i);
        }
      }
      for(const [i,t] of u.turrets.entries()){
        const p=new THREE.Vector3(0,t.yaw.position.y,trainLane(i)*u.W).applyMatrix4(cars[i+1].matrixWorld);
        assert.ok(t.yaw.getWorldPosition(new THREE.Vector3()).distanceTo(p)<1e-6,'gun wandered off the deck');
      }
    }
  }
});

test('Landtrain reverses through a heading wrap without resetting aim or leaving a stopped belt',()=>{
  setFoundryEnabled(true);
  const layer=new UnitLayer(),a=layer.acquire(design,0),b=layer.acquire(design,0);
  const dt=1/20;
  const point=new THREE.Vector3(21,.42,-7);
  const yaw=a.all[0].yaw;
  yaw.rotation.y=.38;
  for(let i=0;i<10;i++){
    a.locomote(.1,true,i*dt,dt,.1,0,.026-(i===0?2*Math.PI:0));
    b.locomote(.1,true,i*dt,dt,-.1,0,.026);
    assert.ok(Math.abs(a.steer+b.steer)<1e-6);
    assert.ok(a.steer>0 && b.steer<0);
    assert.equal(yaw.rotation.y,.38);
    a.update(dt);
    b.update(dt);
  }
  assert.ok(Math.abs(a.driveTurn-.26)<1e-5);
  assert.ok(a.steer>.12);
  const c=layer.acquire(design,0);
  assert.equal(c.all[0].yaw.position.z,trainLane(0)*c.tpl.unit.W,'new vehicle inherited curved pose');
  layer.release(c);
  for(const [i,t] of a.all.entries()){
    a.elevate(i,rocketPitch(point.length()),1);
    a.lay(i,point,t.muzzles.length-1,true);
  }
  a.update(dt);
  for(const [i,t] of a.all.entries()){
    const mesh=a.tpl.meshes.findIndex(m=>m.name==='hull'+(i+1));
    const transform=new THREE.Matrix4();
    a.meshMatrix(mesh,transform);
    const p=new THREE.Vector3(0,t.yaw.position.y/a.tpl.unit.W,trainLane(i)).applyMatrix4(transform);
    assert.ok(p.distanceTo(a.turretWorld(i,new THREE.Vector3())!)<1e-5);
    assert.equal(a.blocked(i),false,'loaded forward path obstructed');
  }
  layer.submit(a,'normal');layer.submit(b,'normal');layer.flush();
  const drives=layer.group.children.filter(m=>m instanceof THREE.InstancedMesh && m.geometry.attributes.drive);
  assert.equal(drives.length,5);
  const stream=(drives[0] as InstanceType<typeof THREE.InstancedMesh>).geometry.attributes.odometer;
  assert.ok(stream.getZ(0)>0 && stream.getZ(1)<0);
  assert.ok(stream.getX(0)>0 && stream.getX(1)<0);
  for(const far of [true,false]){
    layer.setFar(far);layer.submit(a,'normal');layer.flush();
    for(const m of drives){
      assert.ok(m instanceof THREE.InstancedMesh);
      assert.equal(m.geometry.attributes.odometer,far?undefined:stream);
    }
  }
  for(let i=0;i<24;i++)a.locomote(0,false,i*dt,dt,0,0,0);
  assert.equal(a.steer,0);
  assert.equal(a.all[0].yaw.position.x,trainSeats[0]*a.tpl.unit.L);
  assert.equal(a.all[0].yaw.position.z,trainLane(0)*a.tpl.unit.W);
  layer.dispose();
});

test('a Landtrain opens both rocket banks on approach to a single target',async()=>{
  const {Battle}=await import('../src/shared/sim/battle.ts');
  const {frameDrive}=await import('../src/shared/frames.ts');
  const {CHASSIS_BY_ID}=await import('../src/shared/parts.ts');
  const {FIELD_W,FIELD_H}=await import('../src/shared/grid.ts');
  const {computeStats}=await import('../src/shared/stats.ts');
  const mounts=CHASSIS_BY_ID.get('goliath')!.mounts.map((_,i,a)=>i===a.length-1?'sensor':null);
  const foe={id:'foe',name:'Goliath',chassis:'goliath',mobility:frameDrive('goliath'),mounts};
  const range=computeStats(design).range;
  for(const side of [0,1] as const)for(const offset of [-2,0,2]){
    const b=new Battle({seed:5,sides:[{designs:[],units:[]},{designs:[],units:[]}]});
    const dy=(side?-1:1)*(range+12)/2;
    b.spawnBlock(side,1,design,1,[{x:FIELD_W/2,y:FIELD_H/2+dy}]);
    b.spawnBlock(side?0:1,2,foe,3,[{x:FIELD_W/2+offset,y:FIELD_H/2-dy}],90);
    const shots=new Set<number>(),rockets=new Set<number>();
    while(!b.done && b.tick<250 && rockets.size<24){
      b.step();
      for(const e of b.events)if(e.t==='fire'&&e.unit===0)shots.add(e.mount);
      for(const p of b.projectiles)if(p.src===0)rockets.add(p.id);
    }
    assert.deepEqual([...shots].sort(),[0,1],'one bank screened the other');
    assert.equal(rockets.size,24,'two full ripples');
  }
});

test('the raised Landtrain bank clears the whole traverse of the forward one',async()=>{
  const {solidsFor,obstruction}=await import('../src/client/render3d/bore-clearance.ts');
  const {stationLanes,laneOpen}=await import('../src/shared/sim/fireControl.ts');
  const {layGun}=await import('../src/client/render3d/fireControl.ts');
  const [low,high]=stationLanes(design);
  for(const far of [true,false]){
    const u=buildFoundryUnit(design,0,far,()=>new THREE.Mesh());
    u.root.scale.setScalar(foundryScale(u.S));
    const [fore,aft]=u.turrets;
    const meshes:InstanceType<typeof THREE.Mesh>[]=[];
    u.root.traverse(o=>{if(o instanceof THREE.Mesh)meshes.push(o)});
    const parts=solidsFor(u,meshes);
    const at=new THREE.Vector3(),axis=new THREE.Vector3(),aim=new THREE.Vector3();
    const width=u.W*u.root.scale.x;
    u.root.updateMatrixWorld(true);
    // Worst case across independent bearings. Project the entire forward
    // assembly into a circular cone at the shallowest MLRS launch slope.
    // Its support is the maximum y + slope * radius over its vertices.
    const slope=.18, maxPitch=rocketPitch(1);
    const nose=fore.pitch.getWorldPosition(new THREE.Vector3());
    const origin=aft.pitch.getWorldPosition(new THREE.Vector3());
    let limit=0,radius=0,bottom=0,outside=0;
    for(let k=0;k<=8;k++){
      fore.pitch.rotation.z=maxPitch*k/8;
      fore.yaw.updateMatrixWorld(true);
      fore.yaw.traverse(m=>{
        if(!(m instanceof THREE.Mesh))return;
        const points=m.geometry.attributes.position;
        for(let i=0;i<points.count;i++){
          at.fromBufferAttribute(points,i).applyMatrix4(m.matrixWorld).sub(nose).divideScalar(width);
          const r=Math.hypot(at.x,at.z);
          limit=Math.max(limit,at.y+slope*r);
          radius=Math.max(radius,r);
        }
      });
    }
    for(const muzzle of aft.muzzles){
      muzzle.getWorldPosition(at).sub(origin).divideScalar(width);
      bottom=Math.min(bottom,at.y);
      outside=Math.max(outside,Math.abs(at.z));
    }
    // Even fully extended vanes must pass above the cone. Include the
    // widest blade, not just the rocket body's constant-diameter section.
    const {motorGeometry}=await import('../src/client/render3d/motorBody.ts');
    const motor=motorGeometry(),points=motor.attributes.position;
    let vane=0;
    for(let i=0;i<points.count;i++)vane=Math.max(vane,Math.hypot(points.getY(i),points.getZ(i)));
    const fin=vane*aft.store!.diameter/u.W;
    motor.dispose();
    assert.ok(radius<.49&&outside<.08&&fin<.04,'over-width trains invalidate the low bank stop');
    // Point the front cassette directly at the incoming rail, sweep it
    // across that line, then turn it broadside. Vary steering and check
    // all twelve bores, including both outer tubes of the bottom row.
    for(const steer of [-.136,0,.136]){
      u.animate(0,.05,1,steer);
      u.root.updateMatrixWorld(true);
      const pivot=fore.pitch.getWorldPosition(new THREE.Vector3());
      aft.pitch.getWorldPosition(origin);
      const d=Math.hypot(pivot.x-origin.x,pivot.z-origin.z)/width;
      const path=(origin.y-pivot.y)/width+bottom/Math.cos(maxPitch)+slope*(d-outside);
      // Extra .008 includes interpolation between pitch samples and
      // the small tracking error through a continuous steering turn.
      assert.ok(path>limit+fin*Math.hypot(1,slope)+.008,'low row clips a traversing forebank');
      const head=Math.atan2(pivot.z-origin.z,pivot.x-origin.x);
      for(const radius of [6,26]){
        assert.ok(!laneOpen(low,laneLayer(.42),Math.PI,radius),'low rack would fire into high rack');
        for(const angle of [0,head,head+.25,head-.25]){
          assert.ok(laneOpen(high,laneLayer(.42),angle,radius));
          aim.set(Math.cos(angle)*radius,.42,Math.sin(angle)*radius);
          for(const turn of [0,Math.PI/2,Math.PI-head,Math.PI,Math.PI+.4]){
            fore.yaw.rotation.y=turn;
            fore.pitch.rotation.z=rocketPitch(1);
            fore.yaw.updateMatrixWorld(true);
            for(let j=0;j<aft.muzzles.length;j++){
              aft.pitch.rotation.z=rocketPitch(radius);
              layGun(aft,aft.yaw.parent!.matrixWorld,aim,j,true);
              aft.yaw.updateMatrixWorld(true);
              assert.equal(obstruction(parts,undefined,1,aft,j,aim,true),null,'blocked launch '+j);
              at.setFromMatrixPosition(aft.muzzles[j].matrixWorld);
              axis.setFromMatrixColumn(aft.muzzles[j].matrixWorld,0).normalize();
              const t=(pivot.x-at.x)/axis.x;
              assert.ok(at.y+t*axis.y>pivot.y+.39*width,'insufficient height over fore trunnion');
            }
          }
        }
      }
    }
  }
});
