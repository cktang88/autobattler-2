// Close assault replaces gun feeds and stowage with a short drive and
// forward plates. Stations start at the nose or outboard wrists. A gun
// near the rim of a heavy turret does not make that turret a striking arm.
export interface AssaultRig {
  drive: string;
  // Reference formations price the time under fire that a tool on
  // this drive actually faces. This also determines squad size.
  price: number;
  stations: number;
  tools: readonly string[];
  speed: number; // multiplier before the normal load penalty and pursuit sprint
  armor: number;
  turn: number;
  arc: number; // either side of the nose, radians
  travel: number; // conservative hull centre to fully extended tool tip, cells
}

const rigs = new Map<string, AssaultRig>([
  ['scout',    {drive:'wheels', price:2.24,  stations:1, tools:['ram'], speed:1.10, armor:2, turn:1, arc:.28, travel:.59}],
  ['mantis',   {drive:'legs', price:1,    stations:2, tools:['buzzsaw','shockprod','ram'], speed:1.75, armor:4, turn:1, arc:.62, travel:1.41}],
  ['arachnid', {drive:'spider', price:1.50,  stations:2, tools:['chainsaw','plasmablade'], speed:1.80, armor:3, turn:1.2, arc:.74, travel:1.60}],
  ['crab',     {drive:'treads', price:1.57,  stations:1, tools:['claw','drill','hammer'], speed:1.55, armor:2, turn:1.9, arc:.35, travel:1.78}],
]);

export const assaultRig = (chassis: string) => rigs.get(chassis);
export const MELEE_SPRINT = 1.35;
