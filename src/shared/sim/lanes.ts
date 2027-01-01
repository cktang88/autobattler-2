// Measured at the production rig. Values are center-to-center in field cells.
// Angular spacing is 22.5 degrees around the hull, starting at its nose.
export const distances = [.5,1,1.5,2,2.5,3,4,5,6,7,8,10,12,16,24,36];
export const sectors = 16;
// A low, broad crawler and a tall walker can occupy the same grid
// footprint. Sample the line each gun would actually use at each height.
export const laneHeights = [.21,.42,.7,1.04,1.56,2.3,3.05,4.2] as const;
export function laneLayer(height:number){
  for(let i=1;i<laneHeights.length;i++){
    if(2*height<laneHeights[i-1]+laneHeights[i])return i-1;
  }
  return laneHeights.length-1;
}
/** Normal line of aim through a grounded hull, shared by the rig bake and view. */
export const groundAimHeight=(height:number)=>Math.min(height*.6,Math.max(.7,height*.35));

/** Resting contact and bore heights in cells. Only linked shoulders
 * have a pair. Independent turrets can still fire on opposite bearings. */
export type Saddle = [host:number,sister:number,travel:number,pivot:number,centered:boolean,lead?:number,limits?:readonly [number,number]];
/** Dorsal stores use the opposite limit, measured downward. */
export type Elevation = [bore:number,cam:number,reach?:number,down?:boolean,cradle?:Cradle];
/** Trunnion offset from the saddle, leading bore sweep (zero for a
 * following gun), and aft fulcrum distance. */
type Cradle = [side:number,sweep:number,arm:number];
/** Turntable centre and swept lateral bore radius in field cells. */
export type BoreOrbit = [x:number,y:number,radius:number];
/** Slew limits, the fixed race centre and firing line offset. Positive
 * bearings point to starboard. A paired drive shares its leading axis. */
export type Sweep = readonly [min:number,max:number,x:number,y:number,side:number];
export interface MountStops {
  sweep?:Record<number,Sweep>;
  height?:number;
  /** Vertical armor envelope at rest and trunnion heights of ray weapons.
   * Airframes include cruise altitude. Apply live flight lift separately. */
  section?:[bottom:number,top:number];
  rail?:Record<number,number>;
  /** Resting ejector height above the road and separation of the
   * outermost loaded stores. The horizontal station is in pins. */
  bay?:Record<number,[height:number,span:number]>;
  /** One pair per limited secondary. A single waist can carry both an
   * arm and a chin turret, each with a different azimuth stop. */
  pairs?:Saddle[];
  up?:Record<number,Elevation>;
  orbit?:Record<number,BoreOrbit>;
}
export const laneKey = (chassis:string,guns:string[],first:number)=>{
  // Land-train stations stay with their individual cars when a car is empty.
  const offset=chassis==='centipede' && first===1 ? '-/' : '';
  return chassis+'/'+offset+guns.join('/');
};

// A single gun can occupy either shoulder. Keep empty leading and
// interior stations, including the equipment bay between two weapons.
export function pinKey(chassis:string, drive:string, slots:(string|null)[]) {
  return chassis+'/'+drive+'/'+slots.join(',').replace(/,+$/,'');
}
