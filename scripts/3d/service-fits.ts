// Enumerate stations with empty slots intact. Utility modules cannot
// displace a production gun, so only the armament varies here.
import { CHASSIS } from '../../src/shared/parts.ts';
import { frameDrive, frameGuns, frameErrors } from '../../src/shared/frames.ts';
import type { Design } from '../../src/shared/types.ts';

export const serviceFits:Design[]=[];
for(const ch of CHASSIS) {
  const d:Design={id:ch.id,name:ch.id,chassis:ch.id,mobility:frameDrive(ch.id),mounts:[]};
  function visit(i:number) {
    if(i===ch.mounts.length) {
      if(d.mounts.some(Boolean) && !frameErrors(d).length) serviceFits.push({...d,mounts:[...d.mounts]});
      return;
    }
    for(const id of [null,...frameGuns(ch.id,i)]) { d.mounts[i]=id;visit(i+1); }
  }
  visit(0);
}
