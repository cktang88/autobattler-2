import type { BattleEvent } from '../../shared/sim/types.ts'

/** One push per simulation tick, even when it has no events. Don't turn
 * a stalled frame into several seconds of simultaneous fire and sound. */
export class BattleQueue {
  private batches: BattleEvent[][] = []
  private old: BattleEvent[] = []
  push(events: BattleEvent[]) {
    // The simulator may reuse the event array on the next step.
    this.batches.push(events.slice())
    if(this.batches.length<=2)return
    for(const e of this.batches.shift()!){
      if(e.t==='death'||e.t==='smoke'||e.t==='fireField'||e.t==='end') this.old.push(e)
    }
    if(this.old.length>6000)this.old.splice(0,this.old.length-6000)
  }
  drain(catchUp:(event:BattleEvent)=>void){
    for(const e of this.old)catchUp(e)
    this.old.length=0
    const [a,b]=this.batches
    this.batches.length=0
    return b?a.concat(b):a??[]
  }
}
