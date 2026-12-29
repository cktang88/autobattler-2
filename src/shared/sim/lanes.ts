// Measured at the production rig. Values are center-to-center in field cells.
// Angular spacing is 22.5 degrees around the hull, starting at its nose.
export const distances = [.5,1,1.5,2,2.5,3,4,5,6,7,8,10,12,16,24,36];
export const sectors = 16;
export const laneKey = (chassis:string,guns:string[],first:number)=>{
  // Land-train stations stay with their individual cars when a car is empty.
  const offset=chassis==='centipede' && first===1 ? '-/' : '';
  return chassis+'/'+offset+guns.join('/');
};
