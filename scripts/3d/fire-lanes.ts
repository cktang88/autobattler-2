import {trainStep} from '../../src/client/proto3d/foundry/train.ts';
import {artilleryPitch} from '../../src/shared/sim/artillery.ts';
// node scripts/3d/fire-lanes.ts > src/shared/sim/lanes.generated.ts
// Keep this independent of the generated module (including via the sim).
import { distances, sectors, laneKey, laneHeights } from '../../src/shared/sim/lanes.ts';
import * as T from 'three';
import { buildFoundryUnit, foundryScale } from '../../src/client/proto3d/foundry/index.ts';
import { MODULE_BY_ID } from '../../src/shared/parts.ts';
import { flyHeight } from '../../src/client/render/tilt.ts';
import { solidsFor, obstruction } from '../../src/client/render3d/bore-clearance.ts';
import { layGun, rocketPitch } from '../../src/client/render3d/fireControl.ts';
import { serviceFits } from './service-fits.ts';

const at=new T.Vector3(), pastTip=new T.Vector3();
const route=new T.Line3(), nearest=new T.Vector3(), neighbor=new T.Vector3();
function crossesCar(t:T.Group, other:T.Group, width:number) {
  // A neighbouring car can be independently slewing while the rack
  // discharges. Reserve its swept width, even if it is facing us now.
  // The raised second bank has an unobstructed cone above every pose
  // of the first. Keep the opposite direction closed across that taller
  // bank's full sweep, including articulation and the outboard tubes.
  route.start.setFromMatrixPosition(t.matrixWorld);
  neighbor.setFromMatrixPosition(other.matrixWorld);
  if (route.start.y-neighbor.y >= trainStep*width-1e-6) return false;
  // .49 turntable envelope, .08 axle movement, .08 outer row,
  // .04 including the opened fins. See the geometric sweep in landtrain3d.
  const radius=width*.69;
  route.start.y=neighbor.y=0;
  route.end.copy(at); route.end.y=0;
  route.closestPointToPoint(neighbor,true,nearest);
  return neighbor.distanceToSquared(nearest)<radius*radius;
}
// A ventral wing gun can pass under its neighbour on a steep dive but
// intersects the traversing receiver on a shallow crossing. Reserve the
// receiver at hull contact height as well as at the sampled aim point.
function crossesBattery(t:T.Group, other:T.Group, radius:number) {
  route.start.setFromMatrixPosition(t.matrixWorld);
  route.end.copy(at);
  route.end.y=at.y<1 ? .7 : 1.25;
  neighbor.setFromMatrixPosition(other.matrixWorld);
  route.closestPointToPoint(neighbor,true,nearest);
  return neighbor.distanceToSquared(nearest)<radius*radius;
}
const rows = new Map<string,number[]>();
const unique = new Map<string,number>();
function encode(values:number[]) {
  const profile=values.map(v=>v.toString(16).padStart(4,'0')).join('');
  if(!unique.has(profile)) unique.set(profile,unique.size);
  return unique.get(profile)!;
}
const modes = process.argv.slice(2);
for(const d of serviceFits) {
  if(modes.length && !modes.includes(d.chassis))continue;
  const key=laneKey(d.chassis,d.mounts.filter((id):id is string=>!!id),d.mounts.findIndex(Boolean));
  if(rows.has(key))continue;
  const rig=buildFoundryUnit(d,0,true,()=>new T.Mesh());
  rig.root.scale.setScalar(foundryScale(rig.S));
  if (rig.flying) rig.root.position.y=flyHeight(rig.S,d.mobility==='jet')+.4;
  rig.root.updateMatrixWorld(true);
  const meshes:T.Mesh[]=[];
  rig.root.traverse(o=>{if(o instanceof T.Mesh)meshes.push(o)});
  const parts=solidsFor(rig,meshes);
  const mods=d.mounts.flatMap(id=>id?[MODULE_BY_ID.get(id)!]:[]);
  const order=rig.turrets.map((t,i)=>({t,i,m:mods[i]})).sort((a,b)=>Number(a.t.host!==undefined)-Number(b.t.host!==undefined));
  const marks=mods.map(()=>laneHeights.map(()=>Array<number>(sectors).fill(0)));
  for (const [layer,height] of laneHeights.entries()) {
    for(let j=0;j<sectors;j++){
      const yaw=j*Math.PI*2/sectors;
      for(let k=0;k<distances.length;k++){
        const r=distances[k];
        at.set(r*Math.cos(yaw),height,r*Math.sin(yaw));
        for(const {t,m} of order){
          if(m.projectile==='melee'||t.fixed)continue;
          const arc=(m.projectile==='arc'||m.projectile==='rocket')&&!rig.flying;
          if(arc)t.pitch.rotation.z=m.projectile==='rocket'?rocketPitch(r):artilleryPitch(m,r);
          // The offset bore's point-blank limit is checked continuously
          // from the baked orbit, not rounded down to a whole range bin.
          layGun(t,t.yaw.parent!.matrixWorld,at,0,arc,undefined,'survey');
          t.yaw.updateMatrixWorld(true);
        }
        for (const {t,i,m} of order){
          const arc=(m.projectile==='arc'||m.projectile==='rocket')&&!rig.flying;
          if (d.chassis==='centipede' && order.length===2 && m.projectile==='rocket' &&
              crossesCar(t.yaw,rig.turrets[1-i].yaw,rig.W*rig.root.scale.x)) continue;
          if (d.chassis==='dreadnought' && m.targetsGround && order.some(o=>
              o.i!==i && o.m.targetsGround && crossesBattery(t.pitch,o.t.pitch,o.m.mount==='L'?.43:.29))) continue;
          // The second gun can fire one tick after its partner kicks
          // the suspension back. Leave room for that pitch excursion on
          // a fixed saddle, including a follower riding the same race.
          const table=t.host===undefined ? t : rig.turrets[t.host];
          if (!arc && table.sweep && t.depression && m.projectile!=='melee') {
            const reserve=order.length>1 ? .06 : .024;
            const down=t.depression(Math.cos((t.table??t.yaw).rotation.y));
            if (-t.pitch.rotation.z+reserve>down || table.atStop) continue;
          }
          let hit=m.projectile==='melee'?null:obstruction(parts,undefined,i,t,0,at,arc);
          // A target behind the muzzle at the near end of a bin can clear
          // it within that same bin. Survey the metal to just beyond the
          // crown. aboveStop checks the actual slant range at each tick.
          if(height>=1.5 && t.rocker && m.targetsAir && hit==='behind muzzle'){
            pastTip.set(.1,0,0).applyMatrix4(t.muzzles[0].matrixWorld);
            hit=obstruction(parts,undefined,i,t,0,pastTip);
          }
          if (!hit) marks[i][layer][j]|=1<<k;
        }
      }
    }
  }
  rows.set(key,marks.flatMap(layers=>layers.map(encode)));
  if(rows.size%50===0)console.error(rows.size,key);
}
console.log('// Generated by scripts/3d/fire-lanes.ts. One 16-bit range mask per sector.');
console.log('export const profiles: string[] = [');
for(const p of unique.keys()) console.log('  "'+p+'",');
console.log('];\nexport const lanes: Record<string,number[]> = {');
for(const [k,v] of rows)console.log('  "'+k+'": ['+v.join(',')+'],');
console.log('};');
