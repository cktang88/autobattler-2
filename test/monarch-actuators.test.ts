import {test} from 'node:test'
import {exerciseMachinery} from './helpers/actuators.ts'

for(const gun of ['arclance','voidlance','railgun','twin120']) {
  test('Colossus '+gun+' can fire over its scanning head, rammer and intercoolers',()=>{
    exerciseMachinery('colossus',gun,gun==='twin120'?'feed recoil vent idle spin':'feed recoil charge vent idle spin')
  })
}
