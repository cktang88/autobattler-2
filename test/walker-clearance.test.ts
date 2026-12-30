import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { CHASSIS } from '../src/shared/parts.ts';
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts';
import { layGun } from '../src/client/render3d/fireControl.ts';

for (const [chassis, mobility, ...guns] of [
  ['arachne', 'spider', 'annihilator', 'avenger'],
  ['monolith', 'titanlegs', 'avenger', 'cannon'],
  ['lance', 'titanlegs', 'massdriver', 'cannon'],
  ['lance', 'titanlegs', 'annihilator', 'cannon'],
  ['titan', 'titanlegs', 'massdriver', 'avenger'],
  ['titan', 'titanlegs', 'annihilator', 'siegeplasma', 'cannon'],
  ['titan', 'titanlegs', 'massdriver', 'avenger', 'cannon'],
  ['goliath', 'megatracks', 'avenger', 'cannon'],
  ['goliath', 'megatracks', 'inferno', 'tesla'],
  ['leviathan', 'megatracks', 'siege240', 'siege240'],
  ['leviathan', 'megatracks', 'missilebattery', 'siege240'],
  ['broodmother', 'spider', 'missilebattery', 'cannon'],
  ['citadel', 'titanlegs', 'annihilator', 'annihilator', 'cannon', 'cannon'],
]) test(chassis + ' ' + mobility + ' ' + guns.join('/') + ' main and auxiliary guns clear their chassis and one another on approach', () => {
  const mounts = CHASSIS.find(c => c.id === chassis)!.mounts.map((_, i) => guns[i] ?? null);
  for (const far of [false, true]) {
    const rig = buildFoundryUnit({ id: chassis, name: chassis, chassis, mobility, mounts }, 0, far, () => new T.Mesh());
    rig.root.scale.setScalar(foundryScale(rig.S));
    rig.root.updateMatrixWorld(true);
    assert.equal(rig.turrets.length, guns.length);
    const obstructions = rig.turrets.map((gun, index) => {
      const self = new Set<T.Object3D>();
      gun.yaw.traverse(part => self.add(part));
      // An independently aimed roof gun rides in the host yaw group.
      // Its barrel and receiver must still count as obstructions.
      for (const other of rig.turrets) if (other.host === index) other.yaw.traverse(part => self.delete(part));
      const others: T.Mesh[] = [];
      rig.root.traverse(part => {
        if (part instanceof T.Mesh && !self.has(part)) others.push(part);
      });
      return others;
    });
    // A low, moving target passing across the nose. Aim all guns first,
    // so the other barrel is in its firing pose during collision checks.
    const gunsByHost = [...rig.turrets].sort((a, b) => Number(a.host !== undefined) - Number(b.host !== undefined));
    const ranges = chassis === 'citadel' || chassis === 'titan'
      ? [8, 11, 16] : [6, 8, 11, 16];
    const headings=[-.6,-.45,0,.45,.6];
    if(guns[0]==='inferno')headings.push(.3);
    for (const range of ranges) for (const yaw of headings) {
      const target = new T.Vector3(range * Math.cos(yaw), .42, range * Math.sin(yaw));
      for (const gun of gunsByHost) {
        layGun(gun, gun.yaw.parent!.matrixWorld, target, 0);
        gun.yaw.updateMatrixWorld(true);
      }
      for (const [i, gun] of rig.turrets.entries()) {
        const tip = gun.muzzles[0].matrixWorld;
        const axis = new T.Vector3().setFromMatrixColumn(tip, 0).normalize();
        const muzzle = new T.Vector3().setFromMatrixPosition(tip);
        const label=mounts[i]+' '+range+' '+yaw+' '+far;
        if(chassis==='goliath' && gun.atStop){
          // The low rotary cannot depress through a track, and the
          // opposite defensive weapon cannot cross the burner. Require
          // the exact physical limit, even on the coarse tactical rig.
          const az=gun.yaw.rotation.y;
          if(guns[i]==='avenger'){
            assert.ok(range<=8 && Math.abs(yaw)>=.45,label);
            assert.equal(gun.pitch.rotation.z,-gun.depression!(Math.cos(az)),label);
            assert.ok(target.y<muzzle.y && target.clone().sub(muzzle).normalize().y < axis.y-1e-5,label);
          }else{
            assert.equal(guns[i],'tesla',label);
            // This side gun sits outboard of the burner. The hull angle
            // alone understates the required inward slew at close range.
            assert.ok(yaw>0 && (range<16 || yaw>=.45),label);
            assert.equal(gun.sweep![1],31*(Math.PI/180),label);
            assert.equal(az,-gun.sweep![1],label);
            const pin=gun.yaw.getWorldPosition(new T.Vector3());
            assert.ok(Math.atan2(target.z-pin.z,target.x-pin.x)>gun.sweep![1]+1e-6,label);
          }
        }else{
          assert.ok(target.clone().sub(muzzle).normalize().dot(axis) > .99999,label);
        }
        // Trace from the trunnion plane through the actual bore. Starting
        // at the muzzle alone would miss a barrel buried in a deck plate.
        const pivot = gun.pitch.getWorldPosition(new T.Vector3());
        const start = muzzle.clone().addScaledVector(axis, pivot.sub(muzzle).dot(axis));
        const ray = new T.Raycaster(start, axis, 0, start.distanceTo(target));
        const hit = ray.intersectObjects(obstructions[i], false)[0];
        assert.ok(!hit, `${mounts[i]} through ${hit?.object.name}, range ${range}, yaw ${yaw}, far ${far}`);
      }
    }
  }
});

test('Titan carries the capital gun below the shoulder, defense at the wrist and flak above the visor', () => {
  const chassis='titan', mobility='titanlegs';
  for (const weapons of [['massdriver','avenger','heavyflak'], ['annihilator','siegeplasma','cannon'], ['stormcore','siegeplasma','heavyflak']]) {
    const mounts=CHASSIS.find(c=>c.id===chassis)!.mounts.map((_,i)=>weapons[i]??null);
    const rig=buildFoundryUnit({id:chassis,name:chassis,chassis,mobility,mounts},0,false,()=>new T.Mesh());
    const [first]=rig.turrets;
    const height=(gun:typeof first)=>gun.pitch.getWorldPosition(new T.Vector3()).y;
    assert.ok(height(first)>rig.W*.85 && height(first)<rig.W);
    assert.equal(first.yaw.parent,rig.body);
    for(const i of [1,2]){
      const gun=rig.turrets[i];
      const sky=weapons[i]==='heavyflak';
      assert.ok(sky?height(gun)>rig.W*1.15:height(gun)<rig.W,weapons[i]);
      assert.equal(gun.host,0,weapons[i]);
      assert.equal(gun.yaw.parent,first.yaw,weapons[i]);
    }
  }
});
