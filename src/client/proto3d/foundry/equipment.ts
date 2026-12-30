import * as T from 'three'
import { cast } from './metal.ts'
import { bench, type Bench } from './equipmentWorks.ts'
import { sensorKits } from './equipmentSensors.ts'
import { armorKits } from './equipmentPlates.ts'
import { serviceKits } from './equipmentService.ts'
import { driveKits } from './equipmentDrive.ts'
import { storeKits } from './equipmentStores.ts'
import { fieldKits } from './equipmentFields.ts'
import { electronicKits } from './equipmentElectronics.ts'

const kits:Record<string,(tools:Bench)=>void>={
  ...sensorKits,
  ...armorKits,
  ...serviceKits,
  ...driveKits,
  ...storeKits,
  ...fieldKits,
  ...electronicKits,
}

// Standalone hangar assemblies. The atlas and an interactive inspection
// share one high-detail, one-draw mesh and the same finish as deployed units.
export function equipment(id:string,team:number):T.Mesh {
  if(!Object.hasOwn(kits,id))throw new RangeError('Unknown equipment '+id)
  const f=bench()
  kits[id](f)
  const body=f.assemble()
  const box=new T.Box3().setFromObject(body,true)
  body.position.copy(box.getCenter(new T.Vector3())).negate()
  const mesh=cast(body,team,false,'equipment',0x899399)!
  mesh.name=id
  return mesh
}
