import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { CHASSIS_BY_ID } from '../src/shared/parts.ts';
import { buildFoundryUnit, foundryScale } from '../src/client/proto3d/foundry/index.ts';
import { layGun } from '../src/client/render3d/fireControl.ts';
import { obstacle, solidsFor } from '../src/client/render3d/bore-clearance.ts';

// A held shot must still have room for the occupied barrel. An outgoing
// ray may be masked by the hull, but no tube can traverse through a truck,
// recovery boom, loading drum or another independently aimed station.
for (const [chassis,...guns] of [
  ['goliath','avenger','cannon'], ['goliath','inferno','tesla'],
  ['leviathan','siege240','siege240'], ['leviathan','missilebattery','siege240'],
  ['titan','annihilator','siegeplasma','cannon'], ['titan','massdriver','avenger','heavyflak'],
  ['titan','stormcore','missilebattery','cannon'],
]) test(chassis+' '+guns.join('/')+' barrels clear the deck through a full turn',()=>{
  const mounts=CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>guns[i]??null);
  const radius=chassis==='titan'?8:6;
  for (const far of [false,true]) {
    const rig=buildFoundryUnit({id:chassis,name:chassis,chassis,mobility:'megatracks',mounts},0,far,()=>new T.Mesh());
    rig.root.scale.setScalar(foundryScale(rig.S));
    rig.root.updateMatrixWorld(true);
    const meshes:T.Mesh[]=[];
    rig.root.traverse(part=>{if (part instanceof T.Mesh) meshes.push(part);});
    const parts=solidsFor(rig,meshes);
    const order=[...rig.turrets].sort((a,b)=>Number(a.host!==undefined)-Number(b.host!==undefined));
    for (let degrees=-180;degrees<180;degrees+=5) {
      const a=degrees*Math.PI/180;
      const point=new T.Vector3(radius*Math.cos(a),.42,radius*Math.sin(a));
      for (const gun of order) {
        layGun(gun,gun.yaw.parent!.matrixWorld,point,0);
        gun.yaw.updateMatrixWorld(true);
      }
      for (const [i,gun] of rig.turrets.entries()) {
        const tip=gun.muzzles[0].getWorldPosition(new T.Vector3());
        const axis=new T.Vector3().setFromMatrixColumn(gun.muzzles[0].matrixWorld,0).normalize();
        const pivot=gun.pitch.getWorldPosition(new T.Vector3());
        const start=tip.clone().addScaledVector(axis,pivot.sub(tip).dot(axis));
        const skip=gun.host!==undefined&&gun.pitch.position.lengthSq()===0?'bearing'+gun.host:undefined;
        const hit=obstacle(parts,undefined,i,start,tip,skip);
        assert.ok(!hit,guns[i]+' buried in '+hit?.name+' at '+degrees+'°, far '+far);
      }
    }
  }
});
