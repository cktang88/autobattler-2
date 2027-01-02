import { angleDiff } from '../render/camera.ts';
import type { Shot } from './director.ts';

/** Two cascaded dampers. Integrate the straight line between successive
 * display samples exactly. A step response applied at each draw assumes
 * the target was already there for the whole frame, which puts a visible
 * pulse in a steady pan when short and long frames alternate. */
class Axis {
  input=0;
  private first=0;
  private value=0;

  sample(target:number, step:number, decay:number, cut:boolean) {
    if(cut)return this.input=this.first=this.value=target;
    if(step<1e-6)return this.value;
    const slope=(target-this.input)/step;
    const memory=this.first-this.input+slope;
    this.value=target-2*slope+decay*(this.value-this.input+2*slope+step*memory);
    this.first=target-slope+decay*memory;
    this.input=target;
    return this.value;
  }
}

/** The director owns the composition. This is the final camera motion
 * after framing constraints, with no manual camera snap thresholds. */
export class ActionLens {
  private x=new Axis();
  private y=new Axis();
  private zoom=new Axis();
  private yaw=new Axis();
  private pitch=new Axis();
  private lift=new Axis();
  private first=true;

  /** The menu's opening follows the already visible wide shot. */
  open(point:{x:number;y:number},yaw:number,zoom:number) {
    this.sample({...point,yaw,zoom,lift:0,field:0,minField:0,minPitch:0,cut:true},zoom,0);
  }

  sample(shot:Shot,zoom:number,dt:number) {
    const cut=this.first || shot.cut;
    this.first=false;
    // Two stages at 26/s retain the old pan's ~77 ms tracking delay.
    // Let a shell drive the vertical response up on a steep ascent.
    const step=dt*26, decay=Math.exp(-step);
    const vertical=dt*Math.max(11,2*(shot.liftRate??0));
    const yaw=cut ? shot.yaw : this.yaw.input+angleDiff(shot.yaw,this.yaw.input);
    return {
      x:this.x.sample(shot.x,step,decay,cut),
      y:this.y.sample(shot.y,step,decay,cut),
      yaw:this.yaw.sample(yaw,step,decay,cut),
      pitch:this.pitch.sample(shot.pitch??shot.minPitch,step,decay,cut),
      zoom:Math.exp(this.zoom.sample(Math.log(zoom),step,decay,cut)),
      lift:this.lift.sample(shot.lift,vertical,Math.exp(-vertical),cut),
    };
  }
}
