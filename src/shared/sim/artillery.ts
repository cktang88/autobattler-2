import type {ModuleDef} from '../types.ts';

type Tube=Pick<ModuleDef,'id'|'projectileSpeed'>;

/** The rack kicks a store down at 3.5 m/s. Motion in the ground plane
 * comes from the aircraft at release. Nothing here follows a target. */
const ejection=.7;
export const gravity=9.81/5;
export const DISPENSER_SPLIT=.31;
/** Playback fallback for a sample without a recorded rack. */
export const BOMB_FALL=.5;

export interface BombFlight {
  height:number;
  time:number;
  vx:number;
  vy:number;
  heading:number;
}

export function fallTime(drop:number) {
  // Positive root of drop = eject * t + 1/2 * g * t².
  return (Math.sqrt(ejection*ejection+2*gravity*Math.max(.12,drop))-ejection)/gravity;
}

export function descent(seconds:number) {
  return seconds*(ejection+.5*gravity*seconds);
}

// An intact case has a little aerodynamic drift. A dispenser keeps a
// single trajectory right up to the instant the charges kick apart.
export function bombDrift(q:number,cluster:boolean) {
  return cluster ? Math.max(0,q-DISPENSER_SPLIT)/(1-DISPENSER_SPLIT) : q*q;
}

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
