import { test } from 'node:test'
import { exerciseMachinery } from './helpers/actuators.ts'

for(const gun of ['autocannon','twin120','cannon75','plasma']){
  test('Bastion '+gun+' clears the pressure doors and exposed transfer gear',()=>{
    for(const fit of [gun,gun+','+gun])
      exerciseMachinery('bastion',fit,'idle vent feed recoil')
  })
}
