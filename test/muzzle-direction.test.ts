import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, Object3D, Vector3 } from 'three';
import { fragmentation } from '../src/client/render3d/fragmentation.ts';
import { PressureFronts } from '../src/client/render3d/pressureFront.ts';
import { BeamProfile } from '../src/client/render3d/beamChannels.ts';
import { MODULE_BY_ID } from '../src/shared/parts.ts';
import { ordnanceScale } from '../src/client/render3d/ordnance.ts';
import { Fx3D, type MuzzleKind } from '../src/client/render3d/fx3d.ts';

// Tile 6 stores the flame's direction in iVel and its fixed port in iPos.
// Inspect what the shader actually receives, including secondary brake jets.
function jets(fx: Fx3D, tip: Vector3, label: string): Vector3[] {
  const directions: Vector3[] = [];
  fx.group.traverse(o => {
    if (!(o instanceof Mesh) || !(o.geometry instanceof InstancedBufferGeometry)) return;
    const { iTex, iVel, iPos } = o.geometry.attributes;
    if (!iTex || !iVel || !iPos) return;
    for (let i = 0; i < o.geometry.instanceCount; i++) {
      if (Math.floor(iTex.getX(i)) !== 6) continue;
      const origin = new Vector3().fromBufferAttribute(iPos, i);
      assert.ok(origin.distanceTo(tip) < 1e-5, label + ' flash left the firing tube');
      const direction = new Vector3().fromBufferAttribute(iVel, i).normalize();
      assert.ok(Math.abs(direction.length() - 1) < 1e-5, label + ' invalid jet axis');
      directions.push(direction);
    }
  });
  return directions;
}

function withEffects(check: (fx: Fx3D) => void) {
  // Only the fallback sprite atlas needs a canvas for this CPU-side check.
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
  const globals = globalThis as { document?: unknown };
  const saved = globals.document;
  globals.document ??= { createElement: () => ({ getContext: () => ctx }) };
  const fx = new Fx3D();
  try {
    check(fx);
  } finally {
    fx.dispose();
    if (saved === undefined) delete globals.document;
    else globals.document = saved;
  }
}

test('muzzle flames follow posed barrels and opposing brake ports through elevation', () => withEffects(fx => {
  const kinds: MuzzleKind[] = ['gun', 'gatling', 'smoothbore', 'concussion', 'grenade', 'cannon', 'ordnance', 'he', 'ac', 'gauss', 'mortar', 'sniper', 'flak', 'inferno', 'siegeplasma'];
  const braked = new Set<MuzzleKind>(['concussion', 'cannon', 'ordnance', 'he', 'ac', 'sniper', 'flak']);
  const tip = new Vector3(1, 2, 3);
  const axes = [
    new Vector3(.54, .67, .4).normalize(), new Vector3(0, 1, 0), new Vector3(0, -1, 0),
    new Vector3(.3, -.7, .2).normalize(), new Vector3(1, 0, 0),
  ];
  for (const axis of axes) for (const kind of kinds) {
    fx.clear();
    // Deliberately disagree with the horizontal fallback firing angle.
    fx.muzzleFx(tip.x, tip.y, tip.z, 0, -1, .75, kind, 1, axis);
    fx.update(.016);
    const label = kind + ' at ' + axis.toArray();
    const all = jets(fx, tip, label);
    const ports = all.filter(v => v.dot(axis) < .9999);
    assert.equal(all.length - ports.length, 1, label + ' missing axial jet');
    if (kind==='smoothbore') assert.equal(ports.length,0,'plain tube has no lateral brake ports');
    if (!braked.has(kind)) continue;
    assert.equal(ports.length, 2, label);
    assert.ok(ports.every(v => v.dot(axis) < 0), label + ' brake exhaust must point back');
    const lateral = ports.map(v => v.projectOnPlane(axis).normalize());
    assert.ok(lateral[0].dot(lateral[1]) < -.9999, label + ' brake jets must oppose each other');
  }
}));

test('a hotter round produces a longer axial jet through the same liner across muzzle families',ctx=>withEffects(fx=>{
  ctx.mock.method(Math,'random',()=>.5);
  const tip=new Vector3(1,2,3), axis=new Vector3(.7,-.36,.19).normalize();
  const reach=(kind:MuzzleKind,load:number,diameter:number)=>{
    fx.clear();
    fx.muzzleFx(tip.x,tip.y,tip.z,0,1,load,kind,1,axis,0,diameter);
    fx.update(.012);
    const {iTex,iVel,iSR}=fx.emitters.add.mesh.geometry.attributes;
    for(let i=0;i<fx.emitters.add.n;i++){
      if(Math.floor(iTex.getX(i))!==6)continue;
      if(new Vector3().fromBufferAttribute(iVel,i).normalize().dot(axis)>.99999)return iSR.getX(i);
    }
    throw new Error(kind+' missing axial jet');
  };
  for(const kind of ['gun','ac','gatling','blast','darts','cannon','he','ordnance','concussion',
    'smoothbore','gauss','sniper','grenade','flak','mortar','inferno','siegeplasma'] as const){
    assert.ok(reach(kind,.47,.018)>reach(kind,.28,.018),kind);
  }
  // Warden's two AP guns have different brakes and slightly different
  // liner diameters. The lighter auto-loader must read as the smaller gun.
  const shot=(id:string,kind:MuzzleKind,diameter:number)=>{
    const {size,flash}=ordnanceScale(MODULE_BY_ID.get(id));
    return reach(kind,size*flash,diameter);
  };
  const light=shot('cannon75','cannon',.023);
  assert.ok(shot('cannon','smoothbore',.028)>light*1.24);
  assert.ok(shot('flak','flak',.021)<light);
  assert.ok(shot('hmg','gun',.007)>shot('mg','gun',.005));
}));

test('the corona stays on the firing barrel with paired AC20s and the Scout HMG',()=>withEffects(fx=>{
  const tip = new Vector3(1,.42,3);
  for (const [kind,diameter] of [['ac',.005], ['gun',.007]] as const) {
    for (const axis of [new Vector3(1,0,0), new Vector3(.5,.71,-.5).normalize()]) {
      fx.clear();
      fx.muzzleFx(tip.x,tip.y,tip.z,0,1,.31,kind,1,axis,0,diameter);
      fx.update(.016);
      assert.equal(fx.emitters.fire.n,0,'small arms left a detached fireball');
      const particles=fx.emitters.add;
      const {iPos,iTex,iSR}=particles.mesh.geometry.attributes;
      let count=0;
      for(let i=0;i<particles.n;i++){
        if(Math.floor(iTex.getX(i))!==9) continue;
        const offset=new Vector3().fromBufferAttribute(iPos,i).sub(tip);
        assert.ok(offset.dot(axis)>0 && offset.cross(axis).length()<1e-5,'corona left the jet');
        assert.ok(iSR.getX(i)<.39,'halo exceeds the space between the Raider arms');
        count++;
      }
      assert.equal(count,2,'ignition and scattered light');
    }
  }
  fx.clear();
  fx.muzzleFx(tip.x,tip.y,tip.z,1,0,.69,'ac',1,undefined,0,.039);
  assert.equal(fx.emitters.fire.n,1,'a full-size autocannon lost its flare');
}));

test('the muzzle glow and reflected light agree on the firing axis and propellant',()=>withEffects(fx=>{
  const tip = new Vector3(2,1,3);
  const axis = new Vector3(.4,.68,-.53).normalize();
  const {add,lights}=fx.emitters;
  const check=(kind:string,blue:boolean)=>{
    fx.update(.016);
    const lamp=lights.lights.find(l=>l.intensity>0);
    assert.ok(lamp,kind);
    const {iPos,iCol,iTex}=add.mesh.geometry.attributes;
    // The first particle scatters the muzzle light. Check the shader
    // payload, independently of any additional sparks or brake wisps.
    assert.equal(Math.floor(iTex.getX(0)),9,kind);
    const p=new Vector3().fromBufferAttribute(iPos,0);
    assert.ok(p.distanceTo(lamp.position)<1e-5,kind+' scattering shifted off the light');
    assert.ok(p.sub(tip).cross(axis).length()<1e-5,kind+' scattering left the bore');
    assert.equal(iCol.getZ(0)>iCol.getX(0),blue,kind);
    assert.equal(lamp.color.b>lamp.color.r,blue,kind);
    if(kind==='sniper'){
      assert.ok(lamp.position.distanceTo(tip)>.024);
      fx.update(.115);
      assert.equal(lamp.intensity,0);
      for(let i=0;i<add.n;i++)assert.notEqual(Math.floor(iTex.getX(i)),9,'lingering halo');
    }
  };
  for(const kind of ['sniper','gauss','smoothbore','flak','ac','blast','concussion','mortar'] as const){
    fx.clear();
    fx.muzzleFx(tip.x,tip.y,tip.z,0,-1,.58,kind,1,axis,kind==='flak' ? .096 : 0,.024);
    check(kind,kind==='gauss');
  }
  const target=tip.clone().addScaledVector(axis,17);
  for(const load of ['rifle','heavy','driver'] as const){
    fx.clear();
    fx.railShot(tip.x,tip.y,tip.z,target.x,target.y,target.z,.72,load,.05);
    check(load,load==='rifle');
  }
}));

test('small automatic weapons vent a thin wisp that clears before heavy-gun smoke',()=>withEffects(fx=>{
  const dir=new Vector3(1,0,0);
  fx.ventBore(1,.32,0,dir,1,.007,true);
  fx.ventBore(3,.32,0,dir,1,.091);
  fx.update(.033);
  const particles=fx.emitters.alpha;
  const {iCol,iSR,iPos}=particles.mesh.geometry.attributes;
  assert.equal(particles.n,2);
  assert.ok(iPos.getX(0)>1 && iPos.getX(0)<1.1);
  assert.ok(iCol.getW(0)<.17 && iCol.getW(1)>.2);
  assert.ok(iSR.getX(0)<.083);
  fx.update(.42);
  assert.equal(particles.n,1);
  assert.ok(iPos.getX(0)>2);
}));

test('a sweeping rotary peels off a short filament, separate from the cannon plume',()=>withEffects(fx=>{
  const dir=new Vector3(1,.26,-.14).normalize();
  fx.ventBore(1,1,0,dir,1,.04779,true,1);
  fx.ventBore(3,1,0,dir,1,.04779,true,0);
  fx.ventBore(5,1,0,dir,1,.091);
  fx.update(.033);
  const p=fx.emitters.alpha;
  const {iCol,iVel,iTex}=p.mesh.geometry.attributes;
  for(let i=0;i<3;i++){
    assert.equal(Math.floor(iTex.getX(i)),11);
    const drift=new Vector3().fromBufferAttribute(iVel,i);
    assert.ok(drift.dot(dir)>0);
    assert.ok(drift.angleTo(dir)<.6);
  }
  assert.ok(iCol.getW(0)<.17 && iCol.getW(1)<iCol.getW(2));
  fx.update(.21);
  assert.equal(p.n,2,'discard gas from the fast swing first');
  fx.update(.17);
  assert.equal(p.n,1,'leave the larger shell plume to disperse');
}));

test('scatter pressure fans stay forward and centred on the posed tube', () => withEffects(fx => {
  const tip = new Vector3(1,2,3);
  for (const axis of [new Vector3(.43,-.7,.21).normalize(), new Vector3(0,1,0)]) {
    let width = 0;
    for (const kind of ['darts','blast'] as const) {
      fx.clear();
      fx.muzzleFx(1,2,3,0,-1,.54,kind,1,axis,0,.06);
      fx.update(.016);
      const fan = jets(fx, tip, kind);
      assert.equal(fan.length,3);
      assert.ok(fan.every(v => v.dot(axis) > 0));
      assert.ok(fan.reduce((v,n) => v.add(n), new Vector3()).normalize().dot(axis) > .9999);
      const aperture = Math.max(...fan.map(v => v.angleTo(axis)));
      assert.ok(aperture > width, 'shot must expand wider than darts');
      if(kind==='blast'){
        fx.update(.05);
        const after=jets(fx,tip,kind);
        assert.equal(after.length,3,'all three lobes need to persist through the next replay frame');
        assert.equal(after.filter(v=>v.angleTo(axis)>.7).length,2);
      }
      width = aperture;
    }
  }
}));

test('AA ejection gas peels off the two sides of the cell without hiding the seeker',()=>withEffects(fx=>{
  for(const d of [.04,.085]){
    fx.clear();
    const dx=d<.06?.8:0;
    fx.launch(1,2,3,dx,0,d,'split',.62,dx?.6:1);
    fx.update(.05);
    const alpha=fx.emitters.alpha;
    const {iCol,iPos}=alpha.mesh.geometry.attributes;
    assert.equal(alpha.n,2);
    assert.equal(fx.emitters.add.n,0,'motor light before clearance');
    assert.ok(iPos.getZ(0)<3-d*.5 && iPos.getZ(1)>3+d*.5);
    for(let i=0;i<alpha.n;i++){
      assert.ok(iCol.getW(i)>.22 && iCol.getW(i)<.6);
      assert.ok(iPos.getY(i)>2,'vent should follow the raised cell');
    }
    fx.update(.18);
    assert.equal(alpha.n,0);
  }
}));

test('cannon and raised blast light pools stay under the moving tire sidewall', () => withEffects(fx => {
  fx.muzzleFx(1, .65, 3, 1, 0, .8, 'cannon');
  fx.explosion(2, 3, 1.1, 'fire', .61);
  fx.update(.016);
  const pool = fx.group.getObjectByName('ground-lights');
  assert.ok(pool instanceof InstancedMesh && pool.count >= 2);
  const m = new Matrix4();
  for (let i = 0; i < pool.count; i++) {
    pool.getMatrixAt(i, m);
    assert.ok(m.elements[13] > 0 && m.elements[13] < .005);
  }
}));

test('a short pressure brake lights the two side ports behind the actual crown', () => withEffects(fx=>{
  const tip = new Vector3(2,1,3);
  const dir = new Vector3(.1,.3,-.9).normalize();
  fx.muzzleFx(tip.x,tip.y,tip.z,1,0,.75,'concussion',1,dir,0,.08);
  fx.update(.016);
  const ports:number[]=[];
  fx.group.traverse(o=>{
    if (!(o instanceof Mesh) || !(o.geometry instanceof InstancedBufferGeometry)) return;
    const {iTex,iPos}=o.geometry.attributes;
    if (!iTex || !iPos) return;
    for(let i=0;i<o.geometry.instanceCount;i++) if(Math.floor(iTex.getX(i))===6) {
      ports.push(new Vector3().fromBufferAttribute(iPos,i).sub(tip).dot(dir));
    }
  });
  ports.sort((a,b)=>a-b);
  assert.equal(ports.length,3);
  assert.ok(Math.abs(ports[2])<1e-5);
  for(const delta of ports.slice(0,2)) assert.ok(Math.abs(delta+.62*.08)<1e-5);
}));

test('a single concussion front expands to the precise splash edge, decelerates and clears', () => withEffects(fx=>{
  const fronts = new PressureFronts();
  const radii:number[]=[];
  const sink={pressure(x:number,z:number,r:number,strength:number) {
    assert.ok(strength>0);
    assert.equal(x,5); assert.equal(z,6);
    radii.push(r);
  }};
  fronts.strike(fx,5,6,2,10,{x:4.9,y:.33,z:6,nx:1,nz:0});
  for(const dt of [0,.1,.2,.3,.4,1]) fronts.submit(sink,10+dt);
  assert.equal(radii.length,4);
  assert.ok(radii[0]>.1 && radii[3]>1.99 && radii[3]<=2);
  assert.ok(radii[1]-radii[0]>radii[2]-radii[1] && radii[2]-radii[1]>radii[3]-radii[2]);
  for(let i=0;i<200;i++) fronts.strike(fx,5,6,2,11,null);
  fronts.submit(sink,11);
  assert.equal(radii.length,4+64);
  fronts.clear();
  fronts.submit(sink,11.1);
  assert.equal(radii.length,4+64);
}));

test('Quake grit travels with the pressure front within the original dust budget',()=>withEffects(fx=>{
  const fronts=new PressureFronts(), alpha=fx.emitters.alpha;
  for(const fps of [30,60]){
    fx.clear();
    fronts.clear();
    const saved=Math.random;
    Math.random=()=>.5;
    try { fronts.strike(fx,0,0,2,0,null); } finally { Math.random=saved; }
    fx.update(0);
    for(let j=0;j<fps/10;j++)fx.update(1/fps);
    let radius=0;
    fronts.submit({pressure(_x,_z,r){radius=r;}},.1);
    const {iPos,iCol}=alpha.mesh.geometry.attributes;
    let bands=0;
    assert.ok(alpha.n<=21);
    for(let j=0;j<alpha.n;j++){
      // Warm smoke at the detonation is separate from the cold dust.
      if(iCol.getW(j)<.28||iCol.getZ(j)<.39)continue;
      const reach=Math.hypot(iPos.getX(j),iPos.getZ(j));
      assert.ok(Math.abs(reach-radius)<.2 && iPos.getY(j)<.14,fps+' fps');
      bands++;
    }
    assert.ok(bands>0 && bands<=7);
  }
}));

test('Tesla primer and strike spots stay on the live contacts, including a moving receiver',()=>withEffects(fx=>{
  const mesh=fx.group.getObjectByName('arc-ribbons');
  assert.ok(mesh instanceof Mesh && mesh.geometry instanceof InstancedBufferGeometry);
  const geo=mesh.geometry as InstancedBufferGeometry;
  const spots=(electrode=false)=>{
    const points:Vector3[]=[];
    const {iB}=geo.attributes;
    // Primer and receiver glints encode -2. Live electrode flares
    // store their own direction and a negative spread below -3.
    for(let i=0;i<geo.instanceCount;i++)if (electrode ? iB.getW(i)<-3 : iB.getW(i)===-2)
      points.push(new Vector3().fromBufferAttribute(iB,i));
    return points;
  };
  const tip=new Object3D(),fork=[new Vector3(0,0,-.12),new Vector3(0,0,.12)];
  tip.rotation.y=.75;
  tip.position.set(11,2,5);
  tip.updateMatrixWorld(true);
  const gun={muzzles:[tip],electrodes:fork};
  fx.primeTesla(gun,0);
  fx.update(.016);
  assert.equal(spots().length,0);
  fx.primeTesla(gun,1);
  fx.update(.016);
  const live=spots();
  assert.equal(live.length,2);
  for(let i=0;i<2;i++)assert.ok(live[i].distanceTo(fork[i].clone().applyMatrix4(tip.matrixWorld))<1e-5);
  fx.update(.016);
  assert.equal(spots().length,0);
  const victim=new Vector3(9,1,4);
  fx.eye.set(12,4,9);
  fx.lightning(11,2,5,9,1,4,new Color(0x3c6cff),.012,.19,.13,{
    link:{target:victim.clone(),delay:0},contact:()=>victim,
    emitter:()=>tip.position,electrodes:(pins,dir)=>{
      dir.set(1,0,0).transformDirection(tip.matrixWorld);
      for(let i=0;i<2;i++)pins[i].copy(fork[i]).applyMatrix4(tip.matrixWorld);
      return 2;
    },
  });
  for(let frame=0;frame<6;frame++){
    victim.x-=.06;
    tip.position.z+=.043;
    tip.updateMatrixWorld(true);
    fx.update(.016);
    const points=spots();
    assert.equal(points.length,1);
    const pins=spots(true);
    assert.equal(pins.length,2);
    const {iA,iB}=geo.attributes;
    for(let i=0;i<geo.instanceCount;i++)if(iB.getW(i)<-3)
      assert.ok(new Vector3().fromBufferAttribute(iA,i).angleTo(new Vector3(1,0,0).transformDirection(tip.matrixWorld))<1e-5);
    assert.ok(points[0].distanceTo(victim)<1e-5);
    for(let i=0;i<2;i++)assert.ok(pins[i].distanceTo(fork[i].clone().applyMatrix4(tip.matrixWorld))<1e-5);
  }
  // Once the gap falls below one pixel the two tiny discharges share
  // one glint at the true midpoint. The receiver is still independent.
  fx.eye.set(0,240,0);
  fx.update(.016);
  assert.equal(spots(true).length,1);
  assert.ok(spots(true)[0].distanceTo(tip.position)<1e-5);
  assert.ok(spots()[0].distanceTo(victim)<1e-5);
  fx.update(.25);
  assert.equal(spots().length,0);
  assert.equal(spots(true).length,0);
}));

test('chain strikes step between moving contacts with each flash occurring only once',()=>withEffects(fx=>{
  const first=new Vector3(1,1,0), second=new Vector3(2,1,0), color=new Color(0x5088ff);
  const strikes:number[][]=[];
  let x=1;
  fx.arcStrike=(tx,_y,_z,source)=>{strikes.push([tx,source.x]);};
  fx.lightning(0,1,0,1,1,0,color,.021,.2,.1,{
    link:{target:first,delay:0}, contact:()=>new Vector3(x,1,0),
  });
  fx.lightning(1,1,0,2,1,0,color,.01,.16,.07,{
    link:{source:first,target:second,delay:.034},
  });
  fx.update(.017);
  fx.update(.017);
  assert.deepEqual(strikes,[[1,0]]);
  x=1.2;
  fx.update(.017);
  fx.update(.017);
  assert.deepEqual(strikes,[[1,0],[2,1.2]]);
  fx.update(.23);
  assert.equal(fx['bolts'].length,0);
}));

test('grenade fragments reflect away from armor and scatter all around a ground hit', () => withEffects(fx => {
  for (const normal of [new Vector3(.6, 0, -.8), new Vector3(0, 1, 0)]) {
    fx.clear();
    fragmentation(fx, 1, normal.y ? 0 : .6, 3, 1.6, normal.x, normal.z);
    fx.update(.01);
    const fan: Vector3[] = [];
    fx.group.traverse(o => {
      if (!(o instanceof Mesh) || !(o.geometry instanceof InstancedBufferGeometry)) return;
      const { iTex, iVel } = o.geometry.attributes;
      if (!iTex || !iVel) return;
      for (let i = 0; i < o.geometry.instanceCount; i++) {
        if (Math.floor(iTex.getX(i)) === 3) fan.push(new Vector3().fromBufferAttribute(iVel, i));
      }
    });
    assert.ok(fan.length >= 4);
    assert.ok(fan.every(v => v.dot(normal) > 0));
    if (normal.y) for (const axis of ['x', 'z'] as const) {
      assert.ok(fan.some(v => v[axis] > 0) && fan.some(v => v[axis] < 0));
    }
  }
}));

test('each rail load releases axially without firing brake jets through the poles', () => withEffects(fx => {
  const tip=new Vector3(0,2,-3);
  const axis=new Vector3(.55,-.22,.76).normalize();
  const target=tip.clone().addScaledVector(axis,4);
  const rail=fx.group.getObjectByName('rail-channels');
  assert.ok(rail instanceof Mesh && rail.geometry instanceof InstancedBufferGeometry);
  const {iA,iB,iAge}=rail.geometry.attributes;
  let width=0,life=0;
  for(const [load,code,scale,bore] of [
    ['rifle',-1,.41,.042],['heavy',0,.57,.057],['driver',1,1.67,.11],
  ] as const){
    fx.clear();
    fx.railShot(tip.x,tip.y,tip.z,target.x,target.y,target.z,scale,load,bore);
    fx.update(.016);
    const ports=jets(fx,tip,load);
    assert.equal(ports.length,1);
    assert.ok(ports[0].dot(axis)>.99999);
    assert.equal(rail.geometry.instanceCount,1);
    assert.equal(iAge.getY(0),code);
    assert.ok(new Vector3().fromBufferAttribute(iA,0).distanceTo(tip)<1e-6);
    assert.ok(new Vector3().fromBufferAttribute(iB,0).distanceTo(target)<1e-6);
    assert.ok(iA.getW(0)>width && iB.getW(0)>life);
    width=iA.getW(0);
    life=iB.getW(0);
    if(load==='rifle')assert.ok(life<.32);
  }
}));

test('charge light is seated inside the optic, but exactly on electrical contacts',()=>withEffects(fx=>{
  const mesh=fx.group.getObjectByName('arc-ribbons');
  assert.ok(mesh instanceof Mesh && mesh.geometry instanceof InstancedBufferGeometry);
  const geo=mesh.geometry as InstancedBufferGeometry;
  const pin=new Object3D();
  pin.position.set(7,3,-1);
  pin.rotation.y=1.23;
  pin.updateMatrixWorld(true);
  const spectrum=new Color(0x6a9aff);
  fx.primeProjector({muzzles:[pin]},1,spectrum,.12,false);
  fx.update(.016);
  assert.equal(geo.instanceCount,1);
  const {iB,iC}=geo.attributes;
  const source=new Vector3().fromBufferAttribute(iB,0).applyMatrix4(pin.matrixWorld.clone().invert());
  assert.ok(source.x<0 && source.x>-.06 && Math.hypot(source.y,source.z)<1e-6);
  assert.ok(iC.getX(0)<iC.getZ(0));
  fx.primeTesla({muzzles:[pin]},.96,.12);
  fx.update(.016);
  assert.equal(geo.instanceCount,1);
  const plasma=new Vector3().fromBufferAttribute(iB,0);
  assert.ok(plasma.applyMatrix4(pin.matrixWorld.clone().invert()).distanceTo(source)<1e-6);
  const posts=[new Vector3(0,.08,0),new Vector3(0,-.04,.08),new Vector3(0,-.04,-.08)];
  fx.primeProjector({muzzles:[pin],electrodes:posts},.93,spectrum,0,true);
  fx.update(.016);
  assert.equal(geo.instanceCount,3);
  for(const [i,post] of posts.entries()){
    const p=new Vector3().fromBufferAttribute(iB,i);
    assert.ok(p.distanceTo(post.clone().applyMatrix4(pin.matrixWorld))<1e-6);
  }
  fx.update(.016);
  assert.equal(geo.instanceCount,0,'no light left where the gun used to be');
}));

test('paired optics light both retaining rings and share a single reflection when tracking',()=>withEffects(fx=>{
  const spectrum=new Color(0x477dff),axis=new Vector3(.7,-.19,-.5).normalize();
  const a=new Vector3(1,2,3),b=new Vector3(-axis.z,0,axis.x).setLength(.46).add(a);
  const pins=[a,b].map(p=>{
    const pin=new Object3D();
    pin.position.copy(p);
    pin.quaternion.setFromUnitVectors(new Vector3(1,0,0),axis);
    pin.updateMatrixWorld(true);
    return pin;
  });
  fx.primeProjector({muzzles:pins},1,spectrum,.2,false);
  fx.update(.016);
  const geo=(fx.group.getObjectByName('arc-ribbons') as Mesh<InstancedBufferGeometry>).geometry;
  assert.equal(geo.instanceCount,2);
  for(const [i,pin] of pins.entries()){
    const point=new Vector3().fromBufferAttribute(geo.getAttribute('iB'),i);
    const delta=point.sub(pin.position);
    assert.ok(delta.dot(axis)<0 && delta.length()<.1 && delta.cross(axis).length()<1e-6);
  }
  const end=a.clone().addScaledVector(axis,9);
  fx.beam(a.x,a.y,a.z,end.x,end.y,end.z,spectrum,.17,.24,0,1.8,()=>a,{
    profile:BeamProfile.Focus,aperture:.2,heldFocus:()=>.6,twin:t=>t.copy(b),contact:()=>end,
  });
  for(let i=0;i<6;i++){
    a.z+=.05;b.z+=.05;end.z+=.05;
    fx.update(.016);
    const lights=fx.emitters.lights.lights.filter(l=>l.intensity>0);
    assert.equal(lights.length,2);
    const cold=lights.find(l=>l.color.b>l.color.r)!;
    const offset=cold.position.clone().sub(a.clone().lerp(b,.5));
    assert.ok(offset.dot(axis)>.2 && offset.dot(axis)<.4,'reflection should fall one to two apertures ahead');
    assert.ok(offset.cross(axis).length()<1e-6,'reflection drifted off the twin axis');
    const warm=lights.find(l=>l.color.b<l.color.r)!;
    assert.ok(warm.position.distanceTo(end)<.6);
  }
}));

test('motor wake keeps the flight tangent through crosswind and particle compaction',()=>withEffects(fx=>{
  // The short-lived particle owns the first slot. Its removal swaps
  // the wake into that slot, including its stored nozzle tangent.
  fx.emitters.alpha.emit(0,1,2,0,0,0,.05,.08,.1,0,0,0,1,[1,1,1,1,1,1,1,1,1,1,1,0]);
  const tangent=new Vector3(.04,.02,-.06);
  fx.trail(3,2,1,'rocket',.5,tangent.length(),tangent.x,tangent.y,tangent.z);
  const slots:number[]=[];
  for(const dt of [.016,.085]){
    fx.update(dt);
    fx.group.traverse(o=>{
      if(!(o instanceof Mesh) || !(o.geometry instanceof InstancedBufferGeometry))return;
      const {iTex,iVel}=o.geometry.attributes;
      if(!iTex || !iVel)return;
      for(let i=0;i<o.geometry.instanceCount;i++){
        if(Math.floor(iTex.getX(i))!==11)continue;
        slots.push(i);
        assert.ok(new Vector3().fromBufferAttribute(iVel,i).distanceTo(tangent)<1e-6);
      }
    });
  }
  assert.deepEqual(slots,[1,0]);
}));
