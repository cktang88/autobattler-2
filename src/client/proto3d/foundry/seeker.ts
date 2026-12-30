import {turn, type Bench} from './storeMachining.ts'

/** The ceramic radome carries the load to a dark insulating gasket.
 * A small optical window sits in the nose ferrule on guided rounds.
 * x0 is the shoulder, x1 the actual point of the installed round. */
export function seeker(t:Bench,far:boolean,x0:number,x1:number,y:number,z:number,r:number,
                       type:'strategic'|'cruise'|'guided'|'rocket'|'incendiary'){
  const long=type==='strategic'||type==='cruise'
  const guided=long||type==='guided'
  const x=(u:number)=>x0+(x1-x0)*u
  const n=far?8:long?28:14
  const skin=type==='incendiary'?'copper':guided?'ceramic':'titanium'
  const cap=type==='strategic'?.32:guided?.39:.19
  if(far){
    turn(t,skin,y,z,n,[x0,r],[x(.62),r*.684],[x1,r*cap],[x1,0])
    return
  }
  turn(t,skin,y,z,n,[x0,r],[x(.13),r*.979],[x(.39),r*.871],[x(.65),r*.704],
    [x(.88),r*cap*1.161],[x(.936),r*cap],[x(.936),0])
  turn(t,'carbide',y,z,n,[x(.067),r*1.007],[x(.122),r*.996],[x(.137),r*.974])
  turn(t,'machined',y,z,n,[x(.854),r*cap*1.32],[x(.914),r*cap*1.133],[x(.938),r*cap*.86])
  const tip=guided&&type!=='strategic'?'glass':'blued'
  turn(t,tip,y,z,n,[x(.926),r*cap],[x(.979),r*cap*.744],[x1,r*cap*.38],[x1,0])
  if(!long)return
  // Split tension band and recessed fasteners on the large aerials.
  turn(t,'titanium',y,z,n,[x0,r*.994],[x(.014),r*1.033],[x(.051),r*1.021],[x(.067),r])
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    const p=t.tube('blued',x(.032)-r*.02,x(.032)+r*.02,
      y+r*1.021*Math.cos(a),z+r*1.021*Math.sin(a),r*.023,r*.022,7)
    p.rotation.x=a
  }
}
