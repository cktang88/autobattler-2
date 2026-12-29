// Normalized chassis hard points, shared by the structural shell and suspension.
// The first two values locate the ends of each independently driven bogie.
export type Bogie=[rear:number,front:number,span:number,radius:number,roof:number]
export const trucks:Record<string,Bogie[]>={
  warden:[[-.477,.453,.386,.104,.164]],
  riot:[[-.423,.391,.353,.119,.155]],
  aegis:[[-.509,.032,.421,.109,.229]],
  longarm:[[-.48,-.017,.383,.104,.175],[.067,.448,.325,.082,.119]],
  bastion:[[-.494,-.146,.416,.118,.247],[-.037,.542,.372,.122,.164]],
  colossus:[[-.492,.446,.425,.124,.199]],
  siegeplat:[[-.461,-.068,.37,.105,.203],[.068,.461,.37,.105,.203]],
  juggernaut:[[-.449,-.112,.329,.086,.157],[-.062,.504,.421,.138,.231]],
  centipede:[[-.534,-.214,.351,.084,.185],[-.17,.129,.396,.09,.209]],
  goliath:[[-.494,-.096,.457,.132,.251],[.022,.5,.415,.129,.195]],
  leviathan:[[-.557,-.103,.363,.111,.191],[.076,.551,.49,.123,.218]],
  citadel:[[-.518,-.191,.451,.144,.257],[-.151,.144,.381,.101,.142],[.186,.504,.451,.144,.257]],
  lance:[[-.531,-.059,.454,.104,.211],[.043,.528,.31,.093,.131]],
  monolith:[[-.435,-.041,.428,.123,.184],[.041,.435,.428,.123,.184]],
}

export const wheelStops:Record<string,number[]>={
  scout:[-.354,.008,.361],carriage:[-.383,-.162,.135,.361],
  centipede:[.314],aegis:[.185,.4],
}

export function carriage(id:string,drive:string):Bogie[] {
  if(drive==='halftrack')return (id==='centipede'||id==='aegis')?trucks[id]:trucks.aegis
  if(id==='centipede'||id==='aegis')return trucks.warden
  return trucks[id]??trucks.warden
}
