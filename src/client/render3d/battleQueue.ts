import { DT, type BattleEvent } from '../../shared/sim/types.ts'

/** One push per simulation tick, even when it has no events. Don't turn
 * a stalled frame into several seconds of simultaneous fire and sound. */
export class BattleQueue {
  private batches: BattleEvent[][] = []
  private old: { event: BattleEvent; tick: number }[] = []
  private ticks = 0
  push(events: BattleEvent[]) {
    // The simulator may reuse the event array on the next step.
    this.ticks++
    this.batches.push(events.slice())
    if(this.batches.length<=2)return
    for(const e of this.batches.shift()!){
      if(e.t==='death'||e.t==='smoke'||e.t==='fireField'||e.t==='end') this.old.push({event:e,tick:this.ticks-2})
    }
    if(this.old.length>6000)this.old.splice(0,this.old.length-6000)
  }
  drain(catchUp:(event:BattleEvent)=>void){
    for(const {event,tick} of this.old){
      if(event.t==='smoke'||event.t==='fireField'){
        const duration=event.duration-(this.ticks-tick)*DT
        if(duration>0)catchUp({...event,duration})
      }else catchUp(event)
    }
    this.ticks=0
    this.old.length=0
    const [a,b]=this.batches
    this.batches.length=0
    return b?a.concat(b):a??[]
  }
}
