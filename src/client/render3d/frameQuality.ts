/** Automatic quality uses the interval between presented frames. At 60 Hz
 * even an idle GPU takes 16.67 ms between animation callbacks. */
export type GraphicsQuality = 'auto' | 0 | 1 | 2 | 3;

const recoverMs=9000;
export class FrameQuality {
  meanMs=16;
  private level=0;
  private severe=0;
  private slow=0;
  private fast=0;
  private trial=0;
  private wait=recoverMs;

  sample(quality:GraphicsQuality, dt:number, visible:boolean, load:number) {
    // A single compilation or tab-resume gap says little about throughput.
    // Repeated multi-second frames on a visible board are genuine stalls.
    this.severe=visible && dt>145 ? this.severe+1 : 0;
    const valid=visible && dt>0 && (dt<1000 || this.severe>1);
    if(valid)this.meanMs+=(Math.min(dt,150)-this.meanMs)*.08;
    if(quality!=='auto'){
      this.slow=this.fast=this.trial=this.severe=0;
      this.wait=recoverMs;
      return this.level=quality;
    }
    if(!valid){
      this.slow=this.fast=0;
      return this.level;
    }

    if(this.trial>0){
      this.trial-=dt;
      if(this.trial<=0)this.wait=recoverMs;
    }
    const stall=this.severe>=2 && load>120;
    this.slow=this.meanMs>26 ? this.slow+dt : 0;
    // Count sustained near-vsync delivery. A short missed refresh
    // costs a little progress instead of restarting a nine-second wait.
    this.fast=this.meanMs<18 ? this.fast+dt : Math.max(0,this.fast-dt*3);
    if(stall || (this.slow>1500 && this.level<3)){
      // A quick reversal means the extra pass exceeded the frame budget.
      // Back off on that boundary rather than repeatedly reallocating it.
      if(this.trial>0)this.wait=Math.min(4*recoverMs,2*this.wait);
      this.level=stall ? 3 : this.level+1;
      this.slow=this.fast=this.trial=0;
      if(!stall)this.meanMs=16;
    }else if(this.fast>=this.wait && this.level>0){
      this.level--;
      this.trial=5000;
      this.fast=0;
    }
    return this.level;
  }
}
