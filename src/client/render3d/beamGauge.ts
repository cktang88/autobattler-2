import type { ModuleDef } from '../../shared/types.ts';

// Visible cross-section rises with energy. Diameter therefore grows
// close to the square root, with a little compression for capital guns.
const diameterExponent=.435;

/** A 40-damage discharge through an 0.08-cell medium objective is the
 * reference. Compare sustained weapons over the same 200 ms exposure.
 * A pulse dumps its full energy at once. Armor, HP left on the victim
 * and the number of victims pierced cannot resize the outgoing shaft. */
export function beamGauge(def:ModuleDef|undefined,size:number,aperture:number,
                          energy?:number,lock=0) {
  const ramp=Math.max(0,(def?.ramp??1)-1);
  // Decompose the sample so held beams can track a continuous charge
  // between damage ticks without multiplying by the ramp twice.
  const base=energy===undefined ? def?.damage??(def?.heal??30)*.2 : energy/(1+ramp*lock);
  const interval=def?.cooldown??1;
  const work=Math.max(0,base)*(interval>0 && interval<=.26 ? .2/interval : 1);
  // At low detail a real iris may not exist. Use the nominal objective
  // of the same receiver. Limit outliers such as a wide cooling shroud.
  const receiver=Math.max(.1,size)/.6;
  const standard=.08*receiver**.8;
  const bore=aperture>0 ? Math.min(aperture,standard*2.1) : standard;
  const hardware=receiver**.45*(bore/.08)**.3;
  const width=.092*hardware*((work+8)/48)**diameterExponent;
  const gain=ramp*work/(work+8);
  return {width,gain};
}

export function chargedWidth(width:number,gain:number,focus:number){
  return gain>0 && focus>0 ? width*(1+gain*focus)**diameterExponent : width;
}
