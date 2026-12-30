import { test } from 'node:test'
import { exerciseMachinery } from './helpers/actuators.ts'

for(const [chassis,guns,extra] of [
  ['goliath','avenger,heavyflak',''],
  ['leviathan','siege240,siege240','feed spin'],
  ['broodmother','siege240,cannon',''],
  ['titan','annihilator,siegeplasma,cannon','load'],
  ['citadel','annihilator,annihilator,cannon,cannon',''],
  ['arachne','stormcore,stormtower,stormtower',''],
  ['lance','massdriver,heavyflak','feed'],
  ['monolith','stormtower,heavyflak','spin'],
  ['warlord',',twin30,twin30','feed'],
])test(chassis+' deployed machinery clears the bore walls on a moving chassis',()=>{
  exerciseMachinery(chassis,guns,'vent idle recoil '+extra)
})
