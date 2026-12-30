// Rest trunnions measured from the lumbar pivot, in fractions of span.
// The service arm carries a normal gun at the wrist. A flak gun gets
// the high socket over the visor, clear of both shoulder drives.
export const TITAN_AXES = {
  right:[.264,.103,-.357],
  left:[.331,.038,.367],
  chin:[.335,.119,0],
  flak:[.252,.427,0],
} as const;

export function titanJoint(slot:number,id:string) {
  return slot===0 ? TITAN_AXES.right : slot===1 ? TITAN_AXES.left
       : id==='heavyflak' ? TITAN_AXES.flak : TITAN_AXES.chin;
}
