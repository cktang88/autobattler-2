// Find legal single installations for the firing range. The preview and
// the simulation checks must agree on which bearing actually fires.
import { frameDrive, frameErrors, frameGuns } from '../../src/shared/frames.ts';
import { CHASSIS, CHASSIS_BY_ID, MODULES } from '../../src/shared/parts.ts';
import type { Design } from '../../src/shared/types.ts';

export const arsenal=MODULES.filter(m=>m.kind==='weapon'&&!m.retired);

export function rangeRig(chassis:string,slots:(string|null)[]):Design {
  const frame=CHASSIS_BY_ID.get(chassis);
  if(!frame)throw Error('Unknown frame '+chassis);
  return {id:chassis,name:chassis,chassis,mobility:frameDrive(chassis),
    mounts:frame.mounts.map((_,i)=>slots[i]??null)};
}

export function installation(id:string,preferred?:string):Design {
  for(const c of CHASSIS){
    if(preferred && c.id!==preferred)continue;
    for(let i=0;i<c.mounts.length;i++){
      if(!frameGuns(c.id,i).includes(id))continue;
      const design=rangeRig(c.id,c.mounts.map((_,j)=>i===j?id:null));
      if(!frameErrors(design).length)return design;
    }
  }
  throw Error('No legal installation for '+id+(preferred?' on '+preferred:''));
}

export function rangeTarget(air:boolean){
  // Both targets can take a hit without putting return fire in the camera.
  return air ? rangeRig('heavyheli',[null,null,'sensor']) : rangeRig('titan',[null,null,null,'reactive']);
}
