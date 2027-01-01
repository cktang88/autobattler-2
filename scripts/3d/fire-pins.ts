// node scripts/3d/fire-pins.ts --stops src/shared/sim/stops.generated.ts > src/shared/sim/pins.generated.ts
// Export rest pivots after applying the battlefield scale. Keep this
// independent of the generated module. Empty slots still have indices.
import * as T from 'three';
import { writeFileSync } from 'node:fs';
import { buildFoundryUnit, foundryScale } from '../../src/client/proto3d/foundry/index.ts';
import { eccentricBore } from '../../src/client/render3d/fireControl.ts';
import { shieldRadius } from '../../src/client/render3d/shields.ts';
import { flyHeight } from '../../src/client/render/tilt.ts';
import { MODULE_BY_ID } from '../../src/shared/parts.ts';
import { groundAimHeight, pinKey, type MountStops, type Saddle, type Elevation } from '../../src/shared/sim/lanes.ts';
import { serviceFits } from './service-fits.ts';

const rows = new Map<string,number[]>();
const p = new T.Vector3(), tmp = new T.Vector3();
const contact = new Map<string,[armor:number,shield:number]>();
const stops = new Map<string,MountStops>(), cams = new Map<string,number>();
const stopFile = process.argv[2]==='--stops' ? process.argv[3] : undefined;
const mm = (x:number)=>Math.round(x*1000)/1000;
// Elevation cams are smooth and symmetric about the centerline. Export
// slopes across 5 degree intervals. Constant stops need just one value.
function cam(limit:(c:number)=>number) {
  const slope = (i:number)=>Math.tan(limit(Math.cos(i*Math.PI/36)));
  const samples = Array.from({length:36},(_,i)=>mm(Math.min(slope(i),slope(i+.5),slope(i+1))));
  if(samples.every(x=>x===samples[0])) samples.length=1;
  const key=samples.join(',');
  if(!cams.has(key))cams.set(key,cams.size);
  return cams.get(key)!;
}
for (const design of serviceFits) {
  // Thunderhead retains its authored anchors. Melee uses the hull center.
  if (design.chassis === 'longarm') continue;
  const slots = design.mounts;
  if (slots.every(id=>!id || MODULE_BY_ID.get(id)?.projectile==='melee')) continue;
  const key = pinKey(design.chassis,design.mobility,slots);
  const rig = buildFoundryUnit(design,0,true,()=>new T.Mesh());
  rig.root.scale.setScalar(foundryScale(rig.S));
  rig.root.updateMatrixWorld(true);
  const row:number[] = [];
  const limits:MountStops={};
  const altitude = rig.flying ? flyHeight(rig.S,design.mobility==='jet')+.4 : 0;
  if(stopFile){
    const L=rig.L*rig.root.scale.x,W=rig.W*rig.root.scale.x;
    contact.set(design.chassis,[mm(.42*Math.min(L,W)),mm(shieldRadius({L,W,flying:rig.flying,height:0,midY:0}))]);
    const box=new T.Box3().setFromObject(rig.root);
    limits.section=[mm(Math.max(0,altitude+box.min.y)),mm(altitude+box.max.y)];
    limits.height=mm(rig.flying ? altitude+Math.max(.2*rig.root.scale.x,(box.min.y+box.max.y)/2) :
      groundAimHeight(Math.max(.4*rig.root.scale.x,box.max.y)));
    // An unarmed support fit still has an aim point at the hull's height.
    const empty=pinKey(design.chassis,design.mobility,[]);
    if(!stops.has(empty))stops.set(empty,{height:limits.height,section:limits.section});
  }
  const populated=slots.flatMap((id,index)=>id?[index]:[]);
  let i=0;
  for (const [index,id] of slots.entries()) {
    if (!id) continue;
    const t=rig.turrets[i++];
    if (!t) throw Error(key+' missing station '+index);
    if (MODULE_BY_ID.get(id)?.projectile==='melee') continue;
    if (t.fixed || t.muzzles[0]?.parent===t.yaw || !t.pitch.parent) {
      // A gravity rack releases stores from several rails. Its origin
      // is the mean release point. A discharge crown uses its emitter.
      p.set(0,0,0);
      for (const m of t.muzzles) p.add(tmp.setFromMatrixPosition(m.matrixWorld));
      p.divideScalar(t.muzzles.length);
    } else p.setFromMatrixPosition(t.pitch.matrixWorld);
    if (!Number.isFinite(p.x+p.z)) throw Error(key+' invalid pin '+index);
    while (row.length < index*2) row.push(0);
    row.push(+p.x.toFixed(7),+p.z.toFixed(7));
    if(!stopFile)continue;
    if(MODULE_BY_ID.get(id)?.projectile==='rail')(limits.rail??={})[index]=mm(p.y+altitude);
    if(MODULE_BY_ID.get(id)?.category==='bomb'){
      const rails=t.muzzles.map(m=>tmp.setFromMatrixPosition(m.matrixWorld).z);
      (limits.bay??={})[index]=[mm(p.y+altitude),mm(Math.max(...rails)-Math.min(...rails))];
    }
    // Shared trunnions traverse together. A free secondary ring has
    // its own arc and must never inherit the main battery's blind spot.
    const carrier=t.host!==undefined && (t.coupled || t.shoulderArc) ? rig.turrets[t.host] : t;
    if (carrier.sweep) {
      const [min,max]=carrier.sweep;
      if (!(min<=0 && max>=0 && min>=-Math.PI && max<=Math.PI && min<max))
        throw Error(key+' invalid race limits on '+index);
      const seat=tmp.setFromMatrixPosition(carrier.yaw.matrixWorld);
      const offset=carrier.shoulderArc ? 0 : carrier.pitch.position.z*rig.root.scale.x;
      (limits.sweep??={})[index]=[+min.toFixed(7),+max.toFixed(7),mm(seat.x),mm(seat.z),mm(offset)];
    }
    // Preserve original slot numbers even if the heavier weapon on a
    // mixed saddle is built first, or an equipment bay precedes the pair.
    if(t.shoulderArc && t.host!==undefined) {
      const host=rig.turrets[t.host];
      const pivot=tmp.setFromMatrixPosition(host.yaw.matrixWorld).x;
      const link:Saddle=[populated[t.host],index,t.shoulderArc,mm(pivot),!!host.shoulderArc];
      // The pitch bearing may be ahead of its traverse axis. Measure
      // that distance in world units along the resting barrel.
      const lead=mm(p.x-tmp.setFromMatrixPosition(t.yaw.matrixWorld).x);
      if(lead || t.sweep)link[5]=lead;
      if(t.sweep)link[6]=t.sweep;
      (limits.pairs??=[]).push(link);
    }
    if(eccentricBore(t) && MODULE_BY_ID.get(id)?.projectile!=='arc'){
      // Use the outermost firing tube during a burst. A rotary bank
      // can present any flute at discharge, independent of tick phase.
      const side=t.pitch.position.z;
      let radius=0;
      for(const tip of t.muzzles){
        const z=t.spin && tip.parent===t.spin
          ? Math.abs(side+t.spin.position.z)+Math.hypot(tip.position.y,tip.position.z)
          : Math.abs(side+tip.position.z);
        radius=Math.max(radius,z);
      }
      tmp.setFromMatrixPosition(t.yaw.matrixWorld);
      (limits.orbit??={})[index]=[mm(tmp.x),mm(tmp.z),Math.ceil(radius*rig.root.scale.x*1000)/1000];
    }
    const stopCam=t.elevation ?? (rig.flying && t.exitPitch===undefined ? t.depression : undefined);
    if(stopCam && (rig.flying || MODULE_BY_ID.get(id)?.targetsAir)){
      let y=p.y, reach=0;
      for(const tip of t.muzzles){
        tmp.setFromMatrixPosition(tip.matrixWorld);
        y=t.elevation ? Math.min(y,tmp.y) : Math.max(y,tmp.y);
        reach=Math.max(reach,tmp.distanceTo(p));
      }
      const stop:Elevation=[mm(y+altitude),cam(stopCam)];
      if(rig.flying || t.rocker || id==='prism')stop[2]=mm(reach);
      if(t.rocker){
        const unit=rig.root.scale.x;
        stop[3]=false;
        stop[4]=[mm(p.z),limits.orbit?.[index]?.[2]??0,mm(unit*t.rocker.arm)];
      }
      if(!t.elevation)stop[3]=true;
      (limits.up??={})[index]=stop;
    }
  }
  rows.set(key,row);
  if(Object.keys(limits).length)stops.set(key,limits);
}
if(stopFile)writeFileSync(stopFile,[
  '// Generated with the rest pivots by scripts/3d/fire-pins.ts --stops.',
  "import type { MountStops } from './lanes.ts';",
  'export const airContacts:Record<string,[armor:number,shield:number]> = {',
  ...Array.from(contact,([key,value])=>'  "'+key+'": '+JSON.stringify(value)+','),
  '};',
  'export const slopes:number[][] = [',
  ...Array.from(cams.keys(),key=>'  ['+key+'],'),
  '];',
  'export const stops:Record<string,MountStops> = {',
  ...Array.from(stops,([key,value])=>'  "'+key+'": '+JSON.stringify(value)+','),
  '};','',
].join('\n'));
console.log('// Generated by scripts/3d/fire-pins.ts. Scaled forward and right coordinates by mount slot.');
console.log('export const pins: Record<string,number[]> = {');
for(const [k,v] of rows) console.log('  "'+k+'": ['+v.join(',')+'],');
console.log('};');
