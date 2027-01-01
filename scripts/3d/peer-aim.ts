// node scripts/3d/peer-aim.ts > /tmp/peer-sights.json
// Static sight survey. Keep it separate from the live roster replays:
// a neutral pin cannot account for recoil or an intervening stride.
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { setFoundryEnabled } from '../../src/client/foundry-mode.ts';
import { surfaceStop } from '../../src/client/render3d/bore-clearance.ts';
import { PlateTarget } from '../../src/client/render3d/plateTarget.ts';
import { UnitLayer } from '../../src/client/render3d/units-adapter.ts';
import { MODULE_BY_ID } from '../../src/shared/parts.ts';
import { rangeRig } from './arsenal.ts';

const canvas=new Proxy({},{get:()=>()=>({addColorStop(){}})});
(globalThis as {document?:unknown}).document??={createElement:()=>({getContext:()=>canvas})};
setFoundryEnabled(true);

const layer=new UnitLayer();
const fits=readFileSync(new URL('../../docs/wip/roster.txt',import.meta.url),'utf8').trim().split(/\s+/);
const rigs=fits.map(fit=>{
  const [chassis,slots]=fit.split(':');
  const rig=layer.acquire(rangeRig(chassis,slots.split(',').map(id=>id||null)),0);
  rig.update(0);
  return rig;
}).filter(rig=>!rig.flying);
const point=new Vector3(), pin=new Vector3();
function survey(mixed:boolean){
  let pairs=0, poses=0, contacts=0, walkers=0, low=0, screened=0;
  const inspect=[];
  for(const target of rigs)for(const source of rigs){
    if (mixed ? target===source : target!==source) continue;
    if(source.height<.82*target.height || source.height>1.25*target.height)continue;
    pairs++;
    for(const [slot,gun] of source.turrets.entries()){
      const id=source.tpl.design.mounts[slot];
      if(!gun?.pitch || gun.fixed || gun.coupled || !id || MODULE_BY_ID.get(id)?.kind!=='weapon')continue;
      const y=pin.setFromMatrixPosition(gun.pitch.matrixWorld).y;
      const close=mixed ? 1.75*Math.max(source.L,target.L)+1 : 2.5*source.L;
      for(const distance of [close,22])for(let i=0;i<32;i++){
        poses++;
        const alpha=i*Math.PI/16;
        pin.set(distance*Math.cos(alpha),y,distance*Math.sin(alpha));
        const lock=new PlateTarget().track(0,target,pin,1,undefined,0,0,gun,Math.PI-alpha,source);
        if(!lock)continue;
        contacts++;
        const walker=!!target.tpl.walks;
        if(walker)walkers++;
        const fraction=(lock.point.y-target.root.position.y)/target.height;
        const below=fraction<(walker ? .46 : .26);
        point.copy(lock.point);
        const blocked=surfaceStop(target.tpl.solids,target,pin,point,false)>=0 && point.distanceTo(lock.point)>.05;
        if(below)low++;
        if(blocked)screened++;
        if(below||blocked)inspect.push({source:source.tpl.design.chassis,target:target.tpl.design.chassis,
          id,slot,angle:i*11.25,distance,fraction,blocked});
      }
    }
  }
  return {pairs,poses,contacts,walkers,low,screened,inspect};
}
try {
  console.log(JSON.stringify({same:survey(false),mixed:survey(true)},null,2));
} finally {
  layer.dispose();
}
