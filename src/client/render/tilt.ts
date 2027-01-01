// Approximate projected height for battlefield HUD picking.
export const TILT_SIN = Math.sin(28 * Math.PI / 180);

/** Hull body height (cells) of a ground unit of chassis size S: used by the pick tolerance. */
export const hullHeight = (S: number): number => 0.38 * Math.pow(Math.max(0.5, S), 0.85);
export { flyHeight } from '../../shared/sim/flightBank.ts';
