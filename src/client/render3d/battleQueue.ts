import { DT, type BattleEvent } from '../../shared/sim/types.ts'
import {liveWindowTicks} from '../battleClock.ts'

const MAX_LIVE_TICKS = liveWindowTicks(4)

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
    if(this.batches.length>MAX_LIVE_TICKS)this.expire()
  }
  private expire(){
    const batch=this.batches.shift()!
    const tick=this.ticks-this.batches.length
    for(const e of batch){
      if(e.t==='death'||e.t==='smoke'||e.t==='fireField'||e.t==='end') this.old.push({event:e,tick})
    }
    if(this.old.length>6000)this.old.splice(0,this.old.length-6000)
  }
  // Only regular playback extends the window. A seek or a long stall still
  // takes the last two ticks even if more recent batches were buffered.
  drain(catchUp:(event:BattleEvent)=>void,liveTicks=2){
    const keep=Math.max(2,Math.min(MAX_LIVE_TICKS,Math.floor(liveTicks)||2))
    while(this.batches.length>keep)this.expire()
    for(const {event,tick} of this.old){
      if(event.t==='smoke'||event.t==='fireField'){
        const duration=event.duration-(this.ticks-tick)*DT
        if(duration>0)catchUp({...event,duration})
      }else catchUp(event)
    }
    this.ticks=0
    this.old.length=0
    const events=this.batches.length>1 ? this.batches.shift()!.concat(...this.batches) : this.batches[0]??[]
    this.batches.length=0
    return events
  }
}
