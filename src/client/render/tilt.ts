// Approximate projected height for battlefield HUD picking.
export const TILT_SIN = Math.sin(28 * Math.PI / 180);

/** Hull body height (cells) of a ground unit of chassis size S: used by the pick tolerance. */
export const hullHeight = (S: number): number => 0.38 * Math.pow(Math.max(0.5, S), 0.85);
/** Flight height (cells) of a flyer of chassis size S: jets (fighters, bombers) cruise well above helicopters and
 *  grav-lifters, which hover low over the fight. */
export const flyHeight = (S: number, jet = false): number => (jet ? 1.6 + 0.45 * S : 0.7 + 0.3 * S);
