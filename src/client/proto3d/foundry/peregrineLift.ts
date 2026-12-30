import {makeShell,type Surface,type Point} from './hulls.ts'
import {peregrinePads,peregrineRest} from './repulsors.ts'

// Field restraints surround the propulsors. The larger aft rings flare
// up to meet the fan stators, leaving a real hole for the cooling flow.
// The two smaller lift bells bear directly on the swept nose beams.
export function peregrineLift(far:boolean) {
  const {tools,finish}=makeShell(far)
  const tau=2*Math.PI
  for(const s of [-1,1])for(const p of peregrinePads){
    const {x,y,z,r}=p
    const h=y-peregrineRest
    const bell=x>0
    function band(tag:Surface,path:number[][],start=0,arc=tau,n=far?14:36){
      tools.shell(tag,Array.from({length:n+1},(_,i)=>{
        const a=start+arc*i/n
        return path.map(([d,v]):Point=>[x+r*d*Math.cos(a),h+v,z+r*d*Math.sin(a)])
      }),s)
    }
    const top=bell?.084:.111
    band('steel',[[.89,.007],[.925,.001],[1.055,.002],[1.124,.021],
      [1.046,top-.024],[.984,top],[.916,top],[.886,.062]])
    band('light',[[.862,.013],[.916,-.003],[.986,-.003],[1.016,.005],[.953,.013]])
    if(bell){
      tools.disc('recess',x,h+.011,z,.099,.068,far?10:26,s)
      tools.disc('steel',x,h+.004,z,.068,.027,far?9:24,s)
      tools.disc('light',x,h+.002,z,.037,.011,far?8:21,s)
    }
    if(far)continue
    band('recess',[[1.084,.011],[1.136,.018],[1.092,.056],[1.012,.06]])
    band('trim',[[1.071,.001],[1.109,.003],[1.139,.008],[1.123,.014],[1.088,.009]])
    band('light',[[1.101,.015],[1.129,.012],[1.145,.019],[1.127,.023],[1.094,.023]])
    for(let i=0;i<3;i++){
      const v=.027+i*.009,d=1.138-i*.008
      band('brass',[[d-.05,v],[d,v-.002],[d+.011,v],[d,v+.003],[d-.05,v+.003]])
    }
    const count=bell?6:8
    for(let i=0;i<count;i++){
      const a=(i+.125)*tau/count
      band('armor',[[1.033,-.005],[1.105,-.003],[1.199,.014],[1.175,.057],
        [1.053,top],[.991,top],[1.023,.033]],a-.161,.322,5)
      band('steel',[[1.167,.014],[1.211,.017],[1.202,.039],[1.16,.045]],a-.092,.184,3)
      band('trim',[[1.192,.02],[1.22,.023],[1.218,.029],[1.195,.032]],a-.066,.132,3)
    }
  }
  return finish()
}
