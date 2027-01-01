// Rest trunnions measured from the lumbar pivot, in fractions of span.
// The service arm carries a normal gun at the wrist. A flak gun gets
// the high socket over the visor, clear of both shoulder drives.
export const TITAN_AXES = {
  right:[.264,.048,-.357],
  left:[.331,.021,.367],
  chin:[.335,.119,0],
  flak:[.252,.427,0],
} as const;

// Axial centroid and RMS distance about that centroid, relative to the
// original gun datum, in fractions of chassis width. Estimated from the
// signed volumes of the assembled receiver and moving parts at rest.
// Move the package back by the first moment to balance it on the axle.
const packages: Record<string, {setback: number; gyration: number}> = {
  massdriver:     {setback: .091, gyration: .163},
  annihilator:    {setback: .095, gyration: .155},
  stormcore:      {setback: .109, gyration: .147},
  avenger:        {setback: .040, gyration: .114},
  missilebattery: {setback: .030, gyration: .101},
  siegeplasma:    {setback: .095, gyration: .124},
  cannon:         {setback: .020, gyration: .064},
  heavyflak:      {setback: 0, gyration: .061},
};

const standard = {setback: 0, gyration: .07};
export function titanBalance(id:string) {
  return packages[id] ?? standard;
}

export function titanJoint(slot:number,id:string) {
  return slot===0 ? TITAN_AXES.right : slot===1 ? TITAN_AXES.left
       : id==='heavyflak' ? TITAN_AXES.flak : TITAN_AXES.chin;
}
