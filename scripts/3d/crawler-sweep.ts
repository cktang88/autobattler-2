// node scripts/3d/crawler-sweep.ts
// The normal test suite exercises representative loadouts. This expands
// every ranged station in the garage and checks the full cross product.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as T from 'three';
import { CHASSIS_BY_ID, MODULE_BY_ID } from '../../src/shared/parts.ts';
import { frameDrive, frameGuns } from '../../src/shared/frames.ts';
import { buildFoundryUnit, foundryScale } from '../../src/client/proto3d/foundry/index.ts';
import { layGun } from '../../src/client/render3d/fireControl.ts';
import { obstacle, solidsFor } from '../../src/client/render3d/bore-clearance.ts';

// A held shot still needs room for the physical tube. Leviathan also
// has a rolling rear magazine designed to leave every firing lane open.
export function sweepCrawler(chassis:string,guns:string[]) {
  const mounts=CHASSIS_BY_ID.get(chassis)!.mounts.map((_,i)=>guns[i]??null);
  const radius=chassis==='titan'?8:6;
  const point=new T.Vector3(), tip=new T.Vector3(), axis=new T.Vector3(), start=new T.Vector3();
  const checkSeat=chassis==='leviathan';
  let checks=0;
  for (const far of [false,true]) {
    const rig=buildFoundryUnit({id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),mounts},0,far,()=>new T.Mesh());
    assert.equal(rig.turrets.length,guns.length,chassis+' missing station');
    rig.root.scale.setScalar(foundryScale(rig.S));
    rig.root.updateMatrixWorld(true);
    const meshes:T.Mesh[]=[];
    rig.root.traverse(part=>{if (part instanceof T.Mesh) meshes.push(part);});
    const parts=solidsFor(rig,meshes);
    // Both halves of a shared saddle can foul the outer cells of the
    // launch rack. Include its steel pins, even on the master station.
    if(checkSeat)for(const [i,m] of meshes.entries())if(m.name.startsWith('bearing'))parts.owner[i]=-1;
    const order=rig.turrets.map((gun,i)=>({gun,i,weapon:MODULE_BY_ID.get(guns[i])!}))
      .sort((a,b)=>Number(a.gun.host!==undefined)-Number(b.gun.host!==undefined));
    for (const {gun,i,weapon} of order) {
      const heights:number[]=[];
      if (weapon.targetsGround) heights.push(.42);
      if (weapon.targetsAir) heights.push(2.3);
      assert.ok(heights.length && gun.muzzles.length,weapon.id+' has no target or aperture');
      const skip=!checkSeat&&gun.host!==undefined&&gun.pitch.position.lengthSq()===0?'bearing'+gun.host:undefined;
      for (const y of heights) for (const [tube,muzzle] of gun.muzzles.entries()) {
        for (let degrees=-180;degrees<180;degrees+=5) {
          const a=degrees*Math.PI/180;
          // Keep the other stations trained on a legal target at this
          // bearing, moving the parent first when two share a saddle.
          for (const {gun:other,i:j,weapon:w} of order) {
            const used=i===j?tube:0;
            const h=!w.targetsGround ? 2.3 : !w.targetsAir ? .42 : y;
            point.set(radius*Math.cos(a),h,radius*Math.sin(a));
            // Vary rotor phase independently of the 60° barrel spacing.
            if (other.spin) other.spin.rotation.x=degrees*.213;
            const rotor=other.spin&&other.muzzles[used].parent===other.spin?other.spin:undefined;
            layGun(other,other.yaw.parent!.matrixWorld,point,used,false,rotor);
            other.yaw.updateMatrixWorld(true);
          }
          tip.setFromMatrixPosition(muzzle.matrixWorld);
          axis.setFromMatrixColumn(muzzle.matrixWorld,0).normalize();
          start.setFromMatrixPosition(gun.pitch.matrixWorld).sub(tip);
          const back=Math.min(0,start.dot(axis));
          start.copy(tip).addScaledVector(axis,back);
          const hit=obstacle(parts,undefined,i,start,tip,skip);
          if (hit) assert.fail(chassis+' '+guns.join('/')+' '+weapon.id+' tube '+tube+
            ' buried in '+hit.name+' at '+degrees+'°, y='+y+', far='+far);
          if(checkSeat){
            // At a mechanical stop there is no shot toward the original
            // order. Test the actual forward aperture, including its seat.
            if(gun.atStop) point.copy(tip).addScaledVector(axis,.25);
            else point.set(radius*Math.cos(a),y,radius*Math.sin(a));
            const mask=obstacle(parts,undefined,i,tip,point);
            if(mask)assert.fail(chassis+' '+guns.join('/')+' '+weapon.id+' tube '+tube+
              ' masked by '+mask.name+' at '+degrees+'°, y='+y+', far='+far);
          }
          checks++;
        }
      }
    }
  }
  return checks;
}

if (process.argv[1]===fileURLToPath(import.meta.url)) {
  let checks=0, fits=0;
  for (const chassis of ['goliath','leviathan','titan']) {
    let kits:string[][]=[[]];
    for (const i of CHASSIS_BY_ID.get(chassis)!.mounts.keys()) {
      const choices=frameGuns(chassis,i).filter(id=>MODULE_BY_ID.get(id)!.category!=='melee');
      if (choices.length) kits=kits.flatMap(kit=>choices.map(id=>[...kit,id]));
    }
    assert.ok(kits.length&&kits[0].length,chassis+' has no ranged loadouts');
    for (const guns of kits) checks+=sweepCrawler(chassis,guns);
    fits+=kits.length;
    console.log(chassis, kits.length, 'loadouts passed');
  }
  console.log(fits,'loadouts at both detail levels,',checks,'clear bore samples');
}
