import type {Group} from 'three'
import type {Tooling} from './platforms.ts'
import {bipedShell} from './bipedShell.ts'
import {drive,type Bake} from './lightDrive.ts'
import {hunter,hunterLeg} from './hunter.ts'
import {mantis,mantisLeg} from './mantis.ts'
import {raider,raiderLeg} from './raider.ts'
import {strider,striderLeg} from './strider.ts'

export {raiderCradle} from './raider.ts'

const kits={hunter:hunterLeg,mantis:mantisLeg,raider:raiderLeg,strider:striderLeg}
export const lightWalker=(id:string):id is keyof typeof kits=>Object.hasOwn(kits,id)

export function lightChest(h:Tooling,id:keyof typeof kits,far:boolean,weapons:number,system:string){
  switch(id){
    case 'raider':return raider(bipedShell(h,far,1/.78,.92))
    case 'mantis':return mantis(bipedShell(h,far,1.65,.86),weapons===2&&system==='buzzsaw')
    case 'hunter':return hunter(bipedShell(h,far,2/1.28,.95))
    case 'strider':return strider(bipedShell(h,far,1.25,1.07),weapons===1)
  }
}

export function walkingDrive(id:string,gear:Group,base:Group,bake:Bake,far:boolean){
  const name=id as keyof typeof kits
  return drive(name,gear,base,bake,far,kits[name])
}
