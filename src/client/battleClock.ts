import { TICK_RATE } from '../shared/sim/types.ts';
import type { Battle } from '../shared/sim/battle.ts';
import type { BattleView } from './render/view.ts';

/** Fractional time is in simulation ticks. Drawing only reads this sample. */
export interface Playback {
  time: number;
  /** Simulation ticks per real second, zero during a pause. */
  rate: number;
  /** Simulation seconds since the previous sample, across speed changes. */
  elapsed: number;
  liveTicks: number;
}

interface State { readonly tick:number; readonly done:boolean }

// A 5 Hz display may combine sixteen releases at 4×. Budget a short
// interval of wall time, allowing for occasional irregular frame pacing.
export const liveWindowTicks=(speed:number)=>Math.max(2,Math.ceil(.30*TICK_RATE*speed));

interface Timer {
  now():number;
  after(ms:number, callback:()=>void):()=>void;
}

const wall:Timer = {
  now:()=>performance.now(),
  after(ms, callback) {
    const id=setTimeout(callback,ms);
    return ()=>clearTimeout(id);
  },
};

/** Each deadline is measured from the last speed change. A late callback
 * owes every intervening step, even if no frames have been drawn. Limit
 * work per task to leave room for input, then resume with the same debt. */
export class BattleClock {
  private timer:Timer;
  private state?:State;
  private step?:()=>void;
  private server?:(now:number)=>number;
  private cancel?:()=>void;
  private anchor=0;
  private base=0;
  private speed=1;
  private peak=1;
  private hidden=false;
  private shown=0;
  private finalFrame?:Playback;

  constructor(timer:Timer=wall) { this.timer=timer; }

  play(battle:Battle, view:Pick<BattleView,'pushEvents'>, speed:number) {
    this.start(battle,()=>{
      battle.step();
      view.pushEvents(battle.events,battle);
    },speed);
  }

  start(state:State, step:()=>void, speed=1, server?:(now:number)=>number) {
    this.stop();
    if (state.done) return;
    this.state=state;
    this.step=step;
    this.server=server;
    this.speed=this.peak=speed;
    this.base=this.shown=state.tick;
    this.anchor=this.timer.now();
    if (typeof document!=='undefined') {
      this.hidden=document.hidden;
      document.addEventListener('visibilitychange',this.visibility);
    }
    this.schedule();
  }

  stop() {
    this.cancel?.();
    this.cancel=undefined;
    if (typeof document!=='undefined') document.removeEventListener('visibilitychange',this.visibility);
    this.state=this.step=this.server=undefined;
    this.finalFrame=undefined;
    this.hidden=false;
  }

  private goal(now:number) {
    return this.server ? this.server(now) :
      this.base + (this.hidden ? 0 : (now-this.anchor)*this.speed*TICK_RATE/1000);
  }

  private rebase() {
    const now=this.timer.now();
    this.base=this.goal(now);
    this.anchor=now;
  }

  setSpeed(speed:number) {
    if (this.speed===speed || this.server) return;
    this.rebase();
    this.peak=Math.max(speed,this.peak);
    this.speed=speed;
    this.schedule();
  }

  // Local time stops in a hidden tab. A network match resumes from
  // the server's order frontier, including orders sent while away.
  private visibility=()=>{
    this.rebase();
    this.hidden=document.hidden;
    this.schedule();
  };

  private schedule() {
    this.cancel?.();
    this.cancel=undefined;
    if (!this.state || this.hidden || !this.speed) return;
    const due=Math.min(1,this.state.tick+1-this.goal(this.timer.now()));
    const ms=Math.ceil(due*1000/(this.speed*TICK_RATE)-1e-7);
    this.cancel=this.timer.after(Math.max(0,ms),this.run);
  }

  private run=()=>{
    this.cancel=undefined;
    const state=this.state;
    if (!state || !this.step || this.hidden || !this.speed) return;
    const now=this.timer.now(), until=Math.min(state.tick+32,Math.floor(this.goal(now)+1e-9));
    while (state.tick<until && !state.done) {
      this.step();
      if (this.state!==state) return;
      if (this.timer.now()-now>=8) break;
    }
    if (state.done) {
      // Preserve all events in the last partial interval. A manual skip
      // calls stop() directly and must not replay a backlog of flashes.
      const final=this.sample()!;
      this.stop();
      this.finalFrame={...final,time:state.tick+1};
    }
    else this.schedule();
  };

  sample():Playback | undefined {
    if (!this.state) {
      const final=this.finalFrame;
      this.finalFrame=undefined;
      return final;
    }
    // A frame may race an expired timer, or the network estimate may
    // move back. Interpolate only between available states, monotonically.
    const tick=this.state.tick, previous=this.shown;
    this.shown=Math.max(this.shown,tick,Math.min(tick+1,this.goal(this.timer.now())));
    const liveTicks=liveWindowTicks(this.peak);
    this.peak=this.speed;
    return {time:this.shown,rate:this.speed*TICK_RATE,elapsed:(this.shown-previous)/TICK_RATE,liveTicks};
  }
}
