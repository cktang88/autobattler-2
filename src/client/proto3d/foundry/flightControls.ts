import type {Group} from 'three'
import type {ModuleDef} from '../../../shared/types.ts'
import {makeShell} from './hulls.ts'
import {hinge,slide} from './actuator.ts'
import {rotaryTools} from './rotaryTools.ts'

type Input=Parameters<typeof hinge>[1]
type Tool=ReturnType<typeof makeShell>['tools']

// The power unit and its exhaust duct stay put when a store changes.
// The linkage is driven from the magazine on a gravity rack, the radar
// sequencer on a sky mount, and the recoil recuperator on a gun mount.
export function flightControls(hull:Group,id:string,arms:readonly ModuleDef[]){
  // Single rockets have no mechanical magazine stroke. Cycle the
  // exhaust door on prelaunch demand even on purely AA missile fits.
  const release:Input=arms.some(m=>m.resupply||m.projectile==='rocket'||m.projectile==='beam')?'charge'
    :arms.some(m=>m.targetsAir&&!m.targetsGround)?'feed':'recoil'
  const base=makeShell(false),t=base.tools
  const {shaft}=rotaryTools(t,false)

  function part(draw:(p:Tool)=>void){
    const shell=makeShell(false)
    draw(shell.tools)
    return shell.finish()
  }

  // An armoured spill door sits on its own axle above the heat
  // exchanger. Leave a gap for the louvres and expose the wedge of
  // dark inner skin between cheek plates at full extension.
  function cowl(x:number,y:number,z:number,length:number,w:number,s:number,input:Input,a:number){
    const axis=y+.016
    const end=x-length*.55,front=x+length*.49
    for(const d of [-1,1]){
      const at=z+d*w*.52
      t.loft('steel',[[end,y+.002,axis-.003,.004,at],
        [x,y-.004,axis,.005,at],[front,y-.004,axis+.003,.006,at]],s)
      shaft('trim',[front,axis,at-.007],[front,axis,at+.007],.005,s,8)
    }
    hull.add(hinge(part(p=>{
      p.loft('recess',[[end,axis-.002,axis+.003,w*.34,z],
        [front,axis-.003,axis+.002,w*.45,z]],s,.22)
      p.loft('armor',[[end,axis+.001,axis+.004,w*.32,z],[x-length*.29,axis+.001,axis+.009,w*.437,z],
        [x+length*.32,axis+.002,axis+.01,w*.443,z],[front+.002,axis,axis+.006,w*.408,z]],s,.25)
      p.block('trim',end+.003,axis+.004,z,.004,.002,w*.57,s)
      p.block('steel',x+length*.16,axis+.009,z,length*.36,.003,w*.18,s,.15)
    }),input,'xy',front,axis,-a))
  }

  // Paired laminae over a deep rectangular duct. Cam slots follow the
  // long edge, so each panel opens in its original lane on the deck.
  function split(x:number,y:number,z:number,l:number,w:number,s:number,input:Input,a:number){
    const h=y+.017
    for(const d of [-1,1]){
      const outer=z+d*w*.52,at=z+d*w*.26
      const lo=x-l*.5,hi=x+l*.5
      t.block('steel',x,y+.006,outer,l,.011,.007,s,.18)
      shaft('trim',[lo-.004,h,outer],[hi+.004,h,outer],.0044,s,8)
      hull.add(hinge(part(p=>{
        p.loft('steel',[[lo,h-.003,h+.006,w*.197,at],[x,h-.004,h+.008,w*.231,at],
          [hi,h-.003,h+.006,w*.2,at]],s,.19)
        p.loft('armor',[[lo+.003,h+.004,h+.008,w*.145,at],[x,h+.006,h+.011,w*.2,at],
          [hi-.009,h+.004,h+.008,w*.166,at]],s)
        for(const i of [-1,1])p.block('trim',x+l*.31*i,h+.009,at,.004,.0015,w*.224,s)
      }),input,'yz',h,s*outer,d*s*a))
    }
  }

  switch(id){
    case 'drone':
      split(-.153,.261,0,.052,.052,1,'vent',.87)
      // A sight hood advances along the survey lens to shield it from
      // the chin gun. Its return clears both of the smaller optics.
      hull.add(slide(part(p=>{
        p.loft('steel',[[.344,.116,.138,.038,-.015],[.384,.109,.126,.039,-.016],[.409,.103,.108,.034,-.016]])
        p.block('trim',.405,.102,-.016,.008,.003,.058)
      }),release,.021,0,0))
      break
    case 'gunship':
      for(const s of [-1,1])cowl(-.094,.304,.167,.048,.048,s,release,.42)
      break
    case 'heavyheli':
      for(const s of [-1,1])cowl(-.094,.245,.334,.055,.052,s,'vent',.54)
      // The two slats in the recessed rear pressure door open on a
      // release. Keep the lower cargo threshold closed in flight.
      for(const y of [.096,.111])hull.add(hinge(part(p=>
        p.block('steel',-.408,y,0,.006,.013,.087,1,.19)),release,'xy',-.405,y+.013,-.85))
      break
    case 'strikejet':
      cowl(-.182,.249,0,.052,.045,1,release,.32)
      break
    case 'interceptor':
      for(const s of [-1,1])cowl(-.203,.246,.128,.066,.046,s,release,.36)
      break
    case 'carrier':
      split(-.283,.246,0,.084,.116,1,release,.66)
      for(const s of [-1,1])cowl(-.013,.247,.326,.092,.067,s,'vent',.3)
      break
    case 'dreadnought':
      split(-.055,.248,0,.071,.113,1,'vent',.69)
      for(const s of [-1,1])split(.133,.221,.229,.059,.092,s,release,.54)
      break
    default:return
  }
  hull.add(base.finish())
}
