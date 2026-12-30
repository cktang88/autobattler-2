import { carriageAxles, trainSeats } from '../../../shared/mountgeo.ts'
// Normalized chassis hard points, shared by the structural shell and suspension.
// The first two values locate the ends of each independently driven bogie.
export type Bogie=[rear:number,front:number,span:number,radius:number,roof:number]
export const trucks:Record<string,Bogie[]>={
  warden:[[-.477,.317,.382,.104,.164]],
  riot:[[-.423,.391,.353,.119,.155]],
  aegis:[[-.509,.032,.421,.109,.229]],
  carriage:[[-.488,.076,.388,.106,.217]],
  longarm:[[-.48,-.017,.383,.104,.175],[.067,.448,.325,.082,.119]],
  // Keep the front idlers beneath the taper, inside the depressed firing arc.
  bastion:[[-.494,-.146,.416,.118,.247],[-.037,.473,.372,.122,.164]],
  colossus:[[-.492,.446,.425,.124,.199]],
  siegeplat:[[-.503,.472,.368,.113,.189]],
  // Long enough for a road wheel between the rear sprockets. The nose
  // track is wider to counteract the overhanging projector.
  juggernaut:[[-.502,-.102,.411,.096,.157],[.074,.496,.462,.105,.213]],
  // Wide four-roller trucks under the offset races, compact reload bogie,
  // then the power car. Leave room at both ends for the adjacent idler
  // to sweep inward through a bend. The pilot has a narrower front track.
  centipede:trainSeats.map((x,i)=>i<2?[x-.084,x+.084,.368,.114,.168]:
    i===2?[x-.075,x+.075,.334,.099,.162]:[x-.084,x+.08,.352,.104,.168]),
  // Each of Warhulk’s six independent runs needs a load roller between
  // the end sprockets. The shorter old trucks were riding on empty belt.
  goliath:[[-.566,-.218,.437,.119,.193],[-.178,.17,.462,.122,.191],[.21,.558,.38,.108,.168]],
  // The outboard rear pair carries the two side magazines. Keep the
  // forward pair inside the taper of the turntable duckbill.
  leviathan:[[-.557,-.119,.423,.111,.191],[.079,.477,.346,.118,.211]],
  // Main battery outriggers demand a wider front axle, with a longer
  // and more closely-spaced pair of drive packs under the aft bridge.
  citadel:[[-.553,-.104,.381,.144,.257],[.071,.497,.447,.144,.257]],
  lance:[[-.531,-.059,.454,.104,.211],[.043,.528,.31,.093,.131]],
  // Split the workshop into four loaded crawlers. The broad bow
  // straddles the two underslung weapons and their service passage.
  titan:[[-.543,-.112,.341,.132,.172],[.008,.406,.378,.108,.191]],
  monolith:[[-.435,-.041,.428,.123,.184],[.041,.435,.428,.123,.184]],
}

export const wheelStops:Record<string,number[]>={
  scout:[-.316,.309],carriage:carriageAxles,
  centipede:[.324,.388,.452],aegis:[.293],
}

const standardTrack:Bogie[]=[[-.477,.453,.386,.104,.164]]

export function carriage(id:string,drive:string):Bogie[] {
  if(drive==='halftrack')return (id==='centipede'||id==='aegis'||id==='carriage')?trucks[id]:trucks.aegis
  if(id==='centipede')return [...trucks.centipede,[.309,.483,.322,.096,.153]]
  if(id==='aegis')return standardTrack
  return trucks[id]??standardTrack
}
