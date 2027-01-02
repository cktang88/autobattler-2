import { artBox, fireOffsets } from './mountgeo.ts';
import { CHASSIS_BY_ID, MOBILITY_BY_ID, MODULE_BY_ID } from './parts.ts';
import { titanBalance } from './titanJoints.ts';
import type { Design } from './types.ts';

// Fitted longitudinal first moment and radius of gyration about the
// payload's own centre. Units are chassis widths, per installed fit.
// A receiver moves aft by its first moment to balance the elevation pin.
const siegePayloads:Record<string,{setback:number;gyration:number}>={
  massdriver:   {setback:.145,gyration:.262},
  annihilator:  {setback:.135,gyration:.218},
  doomsday:     {setback:.037,gyration:.240},
  avenger:      {setback:.046,gyration:.134},
  siegeplasma:  {setback:.122,gyration:.159},
  cannon:       {setback:.025,gyration:.078},
  heavyflak:    {setback:0,gyration:.055},
  stormtower:   {setback:0,gyration:.038},
};

// An auxiliary fitted alone uses the much larger main cradle. Its barrel
// and breech grow along the bore, so its wrist setting would be nose-heavy.
const lone={
  lance:{cannon:{setback:.033,gyration:.104},heavyflak:{setback:0,gyration:.089}},
  monolith:{cannon:{setback:.043,gyration:.133},heavyflak:{setback:0,gyration:.114}},
};
export function siegePayload(hull:string,id:string,main:boolean){
  if(main && (hull==='lance'||hull==='monolith') && (id==='cannon'||id==='heavyflak'))return lone[hull][id];
  return siegePayloads[id];
}

// The unladen rotating assemblies, measured in W about the lumbar joint.
// The game gives a total frame weight, so the share on the waist and
// actuator torque are tuning parameters. Running gear stays below it.
const frames={
  warlord:  { x:-.094, z:0,    radius:.28,  share:.60, torque:.96 },
  titan:    { x:-.017, z:.002, radius:.268, share:.61, torque:.56 },
  lance:    { x:-.069, z:.019, radius:.282, share:.66, torque:.81 },
  monolith: { x:-.018, z:.009, radius:.284, share:.63, torque:.60 },
};
export const warlordPin={lead:.168,height:.234,span:.286};
const warlordLoads:Record<string,readonly [number,number]>={
  cannon:[.005,.118],autocannon:[-.021,.082],twin30:[-.015,.080],plasma:[.013,.127],
};

export interface MechLoad {
  /** Station driving the lumbar joint. Indices follow the design. */
  lead:number;
  /** Body-space offset of the complete load, in chassis widths. */
  x:number; z:number;
  /** Polar moment about the waist in weight * W², and empty moment. */
  inertia:number; bare:number;
  /** Per-mount angular acceleration in radians/s² and low-ready angle. */
  accel:number[]; rest:number[];
}

export function mechLoad(d:Design):MechLoad|undefined {
  if(d.mobility!=='titanlegs')return;
  const frame=frames[d.chassis as keyof typeof frames];
  const ch=CHASSIS_BY_ID.get(d.chassis);
  if(!frame||!ch)return;
  const [width]=artBox(ch), pins=fireOffsets(d);
  const body=ch.weight*frame.share;
  const bare=body*frame.radius**2;
  let mass=ch.weight+MOBILITY_BY_ID.get(d.mobility)!.weight*ch.size;
  let x=frame.x*body, z=frame.z*body, inertia=bare, lead=-1;
  const accel:number[]=[],rest:number[]=[];
  for(let i=0;i<d.mounts.length;i++){
    const id=d.mounts[i], mod=id&&MODULE_BY_ID.get(id);
    if(!mod)continue;
    mass+=mod.weight;
    if(mod.kind!=='weapon')continue;
    const main=lead===-1;
    if(main)lead=i;
    const war=d.chassis==='warlord';
    const [offset,rg]=war ? warlordLoads[mod.id]??[0,.11]
      : [0, (d.chassis==='titan' ? titanBalance(mod.id) : siegePayload(d.chassis,mod.id,main))?.gyration??.07];
    const px=war ? warlordPin.lead+offset : pins[i].x/width;
    const pz=war ? (main ? -1 : 1)*warlordPin.span : pins[i].y/width;
    x+=px*mod.weight;
    z+=pz*mod.weight;
    // Parallel-axis theorem. A compact gun well off the centre line
    // can cost more to turn than a longer one nearer the drive.
    const local=mod.weight*(rg*rg+offset*offset);
    inertia+=mod.weight*(px*px+pz*pz+rg*rg);
    accel[i]=Math.min(32, 4.8/Math.max(.08,local+.06));
    rest[i]=mod.id==='heavyflak' ? .24 : mod.id==='stormtower' ? 0
      : -(main||war ? .066+.58*rg : .244);
  }
  if(lead===-1)return;
  accel[lead]=ch.weight*frame.torque/inertia;
  return {lead,x:x/mass,z:z/mass,inertia,bare,accel,rest};
}

/** Integrate the drive in angular displacement per tick. Start braking
 * before the goal and let a reversal consume the current momentum. */
export function slewStep(delta:number, before:number, top:number, acceleration:number) {
  const d=Math.abs(delta);
  // Brake in whole simulation steps. A continuous stopping distance can
  // overshoot a stationary bearing and then snap back on the next tick.
  // n steps starting at v cover n*v - acceleration*n*(n-1)/2.
  let braking=d;
  if (d>acceleration && acceleration>0) {
    const n=Math.ceil(Math.sqrt(2*d/acceleration+.25)-.5);
    braking=d/n + .5*acceleration*(n-1);
  }
  const desired=Math.sign(delta)*Math.min(top,braking);
  const next=Math.max(before-acceleration,Math.min(before+acceleration,desired));
  // A change of direction must unload the drive through zero first.
  return before*next<0 ? 0 : next;
}
