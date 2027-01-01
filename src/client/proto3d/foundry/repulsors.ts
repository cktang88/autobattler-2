// The centre of each exit plane is given in units of the installed
// dimensions. X follows length. Height, radius and Z follow beam.
export const monitorPads=[
  {x:.316,y:.066,z:.335,r:.127},
  {x:-.295,y:.066,z:.341,r:.139}
] as const

// The turret and fork put the fitted mass centre ahead of both fan
// disks. The spar-mounted field shoes carry the forward reaction.
export const petrelPads=[
  {x:-.32,y:.094,z:.253,r:.191},
  {x:.246,y:.094,z:.223,r:.118}
] as const

// The Peregrine's fans are aft of the mass centre. The bow shoes are
// smaller to hold pitch when the driver is backing away under fire.
export const peregrineRest=.2
export const peregrinePads=[
  {x:.219,y:.061,z:.221,r:.108},
  {x:-.283,y:.096,z:.382,r:.154}
] as const

export function liftPads(chassis:string) {
  return chassis==='petrel'?petrelPads:chassis==='monitor'?monitorPads:
    chassis==='saucer'?peregrinePads:undefined
}
