import type {ModuleDef} from '../types.ts';

type Tube=Pick<ModuleDef,'id'|'projectileSpeed'>;

/** Gravity stores use a common fall time to lead, release and land. */
export const BOMB_FALL = .5;

/** Guided strike profile shared by collision samples and in-between
 * render frames. Both joins have horizontal tangents. */
export function cruiseLoft(k:number) {
  return k<.3 ? Math.sin(k/.3*Math.PI/2) :
    k<.65 ? 1 : Math.cos((k-.65)/.35*Math.PI/2);
}

// The simulation leads a target using the round's horizontal velocity.
// A parabola of duration t rises g*t²/8 above its chord. Differentiating
// it at launch gives a slope of 4*rise/range. No constant height term:
// a nearby contact needs the shallowest shot, even inside minimum range
// while the gun slews past it. Distances are in five-metre cells.
const gravity=9.81/5;
export function artillerySlope(tube:Tube,distance:number,speed=tube.projectileSpeed??15) {
  // Indirect-fire mortar charges clear the front rank with extra loft.
  // Preserve the existing lead time. The low-velocity grenade launcher
  // shares its UI icon with a mortar but has a direct-fire trajectory.
  const loft=tube.id==='mortar'||tube.id==='firebomb'?3.6:1;
  return Math.min(1.30,Math.max(0,distance)*gravity*loft/(2*speed*speed));
}

export function artilleryPitch(tube:Tube,distance:number,speed?:number){
  return Math.atan(artillerySlope(tube,distance,speed));
}

export function artilleryRise(tube:Tube,distance:number){
  return distance*.25*artillerySlope(tube,distance);
}
