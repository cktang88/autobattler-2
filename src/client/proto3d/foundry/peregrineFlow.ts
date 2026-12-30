import { hinge, slide } from './actuator.ts'
import { forge } from './walkingPress.ts'
import { peregrineDuct } from './impeller.ts'
import type { Tooling } from './platforms.ts'
import type { Point, Surface } from './hulls.ts'

// An annular swirl collector, not a solid wing over the impeller. The
// inside land is outside the rotor swept circle even at full deflection.
// The broad outboard quadrant splits into a fixed nose fairing and an
// aft thrust reverser travelling on two fore-and-aft rails.
export function peregrineVectoring(t:Tooling,s:number){
  const {x,z,r}=peregrineDuct
  const fairing=forge(false,s),shoe=forge(false,s),brake=forge(false,s)
  function arc(tag:Surface,a:number,b:number,path:number[][]){
    t.shell(tag,Array.from({length:11},(_,i)=>{
      const u=a+(b-a)*i/10
      return path.map(([k,v]):Point=>[x+r*k*Math.cos(u),v,z+r*k*Math.sin(u)])
    }),s)
  }
  arc('recess',.292,2.912,[[1.046,.043],[1.144,.05],[1.151,.112],[1.119,.141],[1.039,.129]])
  arc('steel',.351,2.861,[[1.113,.053],[1.171,.059],[1.166,.074],[1.123,.08]])
  for(const [a,b] of [[.374,1.096],[1.164,1.918],[1.986,2.789]]){
    arc('steel',a,b,[[.928,.141],[1.178,.095],[1.196,.118],[1.104,.157],[.986,.173],[.931,.167]])
    arc('armor',a+.037,b-.033,[[1.017,.161],[1.183,.114],[1.198,.12],[1.106,.169],[1.031,.176]])
  }
  fairing.cast('steel',[-296,53,113,18,569],[-215,67,133,31,571],
    [-144,48,126,47,534],[-71,29,102,55,454],[29,12,69,24,398])
  fairing.sheet('armor',28,[-264,557,595,132,114],[-187,521,593,154,126],
    [-99,448,521,138,102],[-14,397,441,87,68])
  fairing.pipe(7,[-295,69,584],[-209,85,596],[-97,62,519],[-29,54,439])
  fairing.turn('steel',[-193,109,488],[-193,109,583],19,21,13)
  fairing.turn('trim',[-193,109,581],[-193,109,592],14,13,12)
  fairing.turn('steel',[-376,103,563],[-248,103,563],22,19,13)
  fairing.turn('steel',[-396,93,535],[-313,93,535],18,18,12)
  for(const [w,h] of [[535,93],[563,103]])shoe.turn('trim',[-429,h,w],[-297,h,w],11,12,12)
  shoe.cast('steel',[-511,34,105,14,454],[-469,26,138,43,489],
    [-419,38,133,69,512],[-366,62,118,39,561],[-336,63,102,23,563])
  shoe.sheet('armor',27,[-505,444,465,118,101],[-473,433,518,146,137],
    [-418,481,585,162,149],[-361,538,594,141,122],[-332,561,587,123,104])
  shoe.sheet('team',8,[-464,459,532,156,146],[-438,482,563,165,153])
  shoe.pipe(8,[-474,84,518],[-429,107,574],[-366,99,591])
  // The lower trim tab opens on the fixed aft clevis. Its two split
  // vanes have a common hinge axis, separate from the sliding fairing.
  fairing.turn('steel',[-492,93,276],[-492,93,436],18,16,16)
  fairing.turn('trim',[-492,93,432],[-492,93,449],13,12,12)
  brake.sheet('steel',23,[-582,257,415,43,58],[-546,246,433,63,81],
    [-501,281,439,102,104],[-477,311,405,107,102])
  for(const w of [299,368]){
    brake.sheet('armor',15,[-574,w-28,w+19,56,57],[-536,w-33,w+30,92,89],
      [-493,w-28,w+29,114,109])
  }
  t.attach(fairing.finish())
  t.attach(slide(shoe.finish(),'travel',-.062,0,0))
  t.attach(hinge(brake.finish(),'vent','xy',-.492,.093,.718))
}
